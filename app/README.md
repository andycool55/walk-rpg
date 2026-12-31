# iPhone app

把上一層的網頁遊戲包成 iPhone app。遊戲只有一份，改 `js/` 之後，網頁和 app 都會更新。

現況（2026-12-31）：能編譯，也在模擬的 iPhone 17（iOS 27.2）上自動試玩過：載入、定位、真實地圖、走路出怪、存檔還原都通過；**還沒裝到真的 iPhone**，系統計步也還沒在真機上驗證。還沒付 Apple 年費，也沒有上架。

## 和網頁版的差別

| | 網頁版 | app |
|---|---|---|
| 計步 | 手機晃動，自己判斷 | iPhone 系統計步器（`CMPedometer`） |
| 定位 | 瀏覽器 | iPhone 定位，只在使用 app 時 |
| 螢幕 | 盡量不熄滅 | 按「走路」後不熄滅 |
| 存檔 | 瀏覽器裡，清除網站資料會消失 | 另外存一份在 app 裡，開啟時自動還原 |
| 遊戲檔案 | 每次從網站下載 | 全部放在 app 裡；只有真實地圖需要網路 |

放口袋或鎖螢幕時走的步數，目前**不會**算進遊戲。iPhone 查得到這些步數，但「補算成遇怪」是新玩法，要擁有者先試過再決定。

## 檔案

| 檔案 | 用途 |
|---|---|
| `build-www.mjs` | 把遊戲複製成 `www/`，並換成 app 用的開頭 |
| `src/boot.js` | 先還原存檔、接好 iPhone 功能，再載入遊戲 |
| `src/native.js` | 計步、定位、存檔的 JavaScript 那一半 |
| `src/drip.js` | 系統每隔幾秒才回報一批步數，這裡照走路節奏一步一步放給遊戲 |
| `ios/App/App/WalkPlugin.swift` | 上面那些功能的 iPhone 那一半 |
| `ios/App/App/Info.plist` | app 名稱、詢問動作和定位權限時的說明文字 |
| `test/native.test.mjs` | 計步節奏、存檔、定位的自動測試 |
| `test/simulator.sh`、`test/simulator.js` | 在模擬 iPhone 上自動試玩和截圖 |

遊戲用 `self.appNative` 判斷自己在 app 裡，相關程式只在 `js/steps.js`、`js/save.js`、`js/walk.js`。

## 編譯

不需要自己的 Mac。推送到 GitHub 時，`.github/workflows/iphone-app.yml` 會用 GitHub 的雲端 Mac 編譯、試玩，並產生未簽章的 `walk-rpg-unsigned.ipa`（在 Actions 該次執行的 Artifacts，保留 30 天）。儲存庫是公開的，用標準機器不收費。

在自己的電腦：`npm ci`、`npm test`、`npm run sync`（Node.js 24 以上）。要開啟專案另外需要 Mac 和 Xcode 27。

## 裝到真的 iPhone

| 方法 | 費用 | 限制 |
|---|---|---|
| Sideloadly 加免費 Apple 帳號 | 0 | Windows 可用，要接傳輸線；7 天後要重裝；iPhone 要開「開發者模式」。這是第三方工具，要輸入 Apple 帳號密碼，建議用另外申請的帳號 |
| TestFlight | Apple 每年 99 美元 | 官方做法，可以給朋友試；要先得到擁有者同意 |

不管哪種方法，**簽章金鑰和 Apple 帳號都不能放進這個公開儲存庫**。

## 送審前還要做的事

- 真機測試：步數準確度、第一次回報要等幾秒、耗電和發熱、權限詢問、來電後聲音會不會恢復。
- 決定正式名稱和 app 代號。目前是暫定的「行走 RPG」和 `io.github.andycool55.walkrpg`，代號上架後不能改。
- 正式圖示。目前是遊戲畫面。
- 拿掉「測試」面板。
- 隱私政策網頁，以及 App Store 的隱私問卷：載入地圖時，OpenFreeMap 會知道玩家在哪一格地圖（約 2 公里寬）。`PrivacyInfo.xcprivacy` 目前填「不蒐集」，送審前要依當時的規定重新確認。
