import Foundation
import UIKit
import Capacitor
import CoreMotion
import CoreLocation

/// 遊戲需要、但網頁做不好的事：iPhone 系統計步、定位、螢幕保持亮著、可靠的存檔。
/// JavaScript 那一半在 app/src/boot.js。位置只交給遊戲使用，不存檔也不上傳。
@objc(WalkPlugin)
public class WalkPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    public let identifier = "WalkPlugin"
    public let jsName = "Walk"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "startSteps", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopSteps", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startLocation", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopLocation", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "loadSave", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "storeSave", returnType: CAPPluginReturnPromise)
    ]

    // 以下狀態都只在主執行緒讀寫
    private let pedometer = CMPedometer()
    private var stepsWanted = false
    private var stepSession = 0
    private lazy var location: CLLocationManager = {
        let m = CLLocationManager()
        m.delegate = self
        m.desiredAccuracy = kCLLocationAccuracyBest
        m.activityType = .fitness
        m.pausesLocationUpdatesAutomatically = false
        return m
    }()
    private var locationWanted = false
    private static let saveKey = "walk-rpg-save"

    override public func load() {
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(enteredBackground), name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(enteringForeground), name: UIApplication.willEnterForegroundNotification, object: nil)
    }

    // MARK: - 計步

    @objc func startSteps(_ call: CAPPluginCall) {
        guard CMPedometer.isStepCountingAvailable() else { return call.resolve(["status": "unavailable"]) }
        // 第一次查詢時，iPhone 會跳出「動作與健身」的詢問；使用者回答後才會回來
        let now = Date()
        pedometer.queryPedometerData(from: now.addingTimeInterval(-1), to: now) { [weak self] _, _ in
            DispatchQueue.main.async {
                guard let self else { return }
                switch CMPedometer.authorizationStatus() {
                case .denied, .restricted:
                    call.resolve(["status": "denied"])
                default:
                    self.stepsWanted = true
                    self.beginSteps()
                    call.resolve(["status": "ok"])
                }
            }
        }
    }

    @objc func stopSteps(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.stepsWanted = false
            self.endSteps()
            call.resolve()
        }
    }

    private func beginSteps() {
        endSteps()
        let session = stepSession, start = Date()
        var counted = 0, last = start
        // iPhone 每隔幾秒回報一次「從 start 到現在的總步數」，這裡換算成新增的步數
        pedometer.startUpdates(from: start) { [weak self] data, _ in
            DispatchQueue.main.async {
                guard let self, let data, session == self.stepSession else { return }
                let n = data.numberOfSteps.intValue - counted
                guard n > 0 else { return }
                var event: [String: Any] = ["n": n, "seconds": max(0, data.endDate.timeIntervalSince(last))]
                if let cadence = data.currentCadence { event["cadence"] = cadence.doubleValue }
                counted += n
                last = data.endDate
                self.notifyListeners("steps", data: event)
            }
        }
    }

    private func endSteps() {
        stepSession += 1
        pedometer.stopUpdates()
    }

    // 放口袋、鎖螢幕時走的步數目前不算進遊戲。要不要補算成遇怪是新玩法，擁有者還沒決定
    @objc private func enteredBackground() { endSteps() }
    @objc private func enteringForeground() { if stepsWanted { beginSteps() } }

    // MARK: - 定位（只在使用 app 期間）

    @objc func startLocation(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.locationWanted = true
            self.beginLocation()
            call.resolve()
        }
    }

    @objc func stopLocation(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.locationWanted = false
            self.location.stopUpdatingLocation()
            call.resolve()
        }
    }

    private func beginLocation() {
        guard locationWanted else { return }
        switch location.authorizationStatus {
        case .notDetermined: location.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways: location.startUpdatingLocation()
        default: notifyListeners("locationError", data: ["code": 1])
        }
    }

    public func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus != .notDetermined { beginLocation() }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        for l in locations where l.horizontalAccuracy >= 0 && abs(l.timestamp.timeIntervalSinceNow) < 15 {
            var event: [String: Any] = [
                "latitude": l.coordinate.latitude, "longitude": l.coordinate.longitude,
                "accuracy": l.horizontalAccuracy, "timestamp": l.timestamp.timeIntervalSince1970 * 1000
            ]
            if l.speed >= 0 { event["speed"] = l.speed }
            notifyListeners("location", data: event)
        }
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        let denied = (error as? CLError)?.code == .denied
        notifyListeners("locationError", data: ["code": denied ? 1 : 2])
    }

    // MARK: - 螢幕保持亮著

    @objc func keepAwake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve()
        }
    }

    // MARK: - 存檔（網頁的 localStorage 可能被 iPhone 清掉，這裡多存一份在 app 裡）

    @objc func loadSave(_ call: CAPPluginCall) {
        let json = UserDefaults.standard.string(forKey: Self.saveKey)
        call.resolve(json.map { ["json": $0] } ?? [:])
    }

    @objc func storeSave(_ call: CAPPluginCall) {
        guard let json = call.getString("json") else { return call.reject("沒有存檔內容") }
        UserDefaults.standard.set(json, forKey: Self.saveKey)
        call.resolve()
    }
}
