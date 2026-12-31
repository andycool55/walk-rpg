import UIKit
import WebKit
import Capacitor

/// 顯示遊戲的畫面，並把 WalkPlugin 接給遊戲用
class GameViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WalkPlugin())
        #if DEBUG
        installTestScript()
        #endif
    }
}

#if DEBUG
/// 雲端 Mac 自動測試用，正式版（Release）不含這段。
/// 把 app/test/simulator.js 塞進頁面，並讓它能要求截圖（雲端的 simctl 截圖會卡住，所以由 app 自己拍）
extension GameViewController: WKScriptMessageHandler {
    private func installTestScript() {
        let env = ProcessInfo.processInfo.environment
        guard let script = env["WALK_TEST_JS"], let content = webView?.configuration.userContentController else { return }
        setlinebuf(stdout) // 每一行記錄立刻寫出，不然測試腳本會等不到
        content.add(self, name: "walkShot")
        content.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let name = message.body as? String, let folder = ProcessInfo.processInfo.environment["WALK_SHOT_DIR"] else { return }
        webView?.takeSnapshot(with: nil) { image, error in
            let file = URL(fileURLWithPath: folder).appendingPathComponent("\(name).png")
            do {
                guard let png = image?.pngData() else { throw error ?? CocoaError(.fileWriteUnknown) }
                try png.write(to: file)
                print("WALKTEST PASS 截圖 \(name)")
            } catch { print("WALKTEST NOTE 截圖失敗 \(name) \(error)") }
        }
    }
}
#endif
