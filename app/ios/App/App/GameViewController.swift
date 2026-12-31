import UIKit
import WebKit
import Capacitor

/// 顯示遊戲的畫面，並把 WalkPlugin 接給遊戲用
class GameViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WalkPlugin())
        #if DEBUG
        // 雲端 Mac 自動測試用：把 app/test/simulator.js 塞進頁面。正式版（Release）不含這段
        if let script = ProcessInfo.processInfo.environment["WALK_TEST_JS"] {
            setlinebuf(stdout) // 每一行記錄立刻寫出，不然測試腳本會等不到
            webView?.configuration.userContentController.addUserScript(
                WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif
    }
}
