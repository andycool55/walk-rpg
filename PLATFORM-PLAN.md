# 上架規劃：只做手機 app，或 Steam 加手機同步

整理日期：2026-12-31。**擁有者已決定先做手機 app（2026-12-31）**，Steam 之後再看。iPhone app 的專案已建好（[app/README.md](app/README.md)），還沒付任何費用。
費率和規定會變，動手前要重新查證。給擁有者看的版本：[上架比較](https://claude.ai/artifact/3uX4p53jBiMP7MegHx64Qt)（只有擁有者能開）。

## 決定

先只做手機 app，從 iPhone 開始；有人持續在玩，再考慮加 Steam。

- Steam 路線本來就需要手機 app 傳步數，所以先做手機不會白做。
- 「走路出怪、走越快怪越多、走到定點打王」只有手機做得到。
- 只做手機第一版不用伺服器和帳號。

## 比較

| | 只做手機 app | Steam 加手機同步 |
|---|---|---|
| 玩法 | 邊走邊打，或走完打開手機打 | 白天存步數，回家用電腦打（提案，擁有者未同意） |
| 現實地圖和定點 | 保留 | 手機記下定點，換成挑戰券在電腦打（提案，擁有者未同意） |
| 要做的東西 | 手機 app | 手機 app、電腦版、帳號和同步後端 |
| 第一年固定費用 | 約 124 美元 | 約 524 美元 |
| 平台抽成 | 15% | Steam 30%，手機內購 15% |
| 難度 | 中 | 高 |

費用明細（美元）：Apple 開發者每年 99、Google Play 一次 25、Steam 每款一次 100（賣到 1,000 後退回）、Supabase Pro 每年 300。沒有算美術、廣告、稅和雲端 Mac。

## 手機 app 的做法

- 用 Capacitor 包現有的網頁遊戲，檔案放在 app 內，iPhone 和 Android 共用。
- iPhone 計步：Core Motion 的 `CMPedometer`，可往回查 7 天，需要 `NSMotionUsageDescription`。用它取代 `js/steps.js` 的 `devicemotion` 計步。
- Android 計步：Recording API（`LocalRecordingClient`），保留 10 天，需要 `ACTIVITY_RECOGNITION`，不用 Google 帳號。
- 第一版不接 HealthKit 和 Health Connect：少一道審查，步數也不能手動輸入；代價是讀不到手錶另外記的步數。
- 打開 app 時，用上次結算時間到現在的步數補算遇怪（新玩法，要先給擁有者試）。
- 定點維持在前景觸發，先不要求「永遠允許」定位。
- 存檔要從 localStorage 換成 app 的儲存空間，避免被系統清掉。
- Apple 審查指南 4.2 不收只是包起來的網站，所以系統計步要先做好再送審。
- 編譯 iPhone app 需要 macOS 和 Xcode，沒有 Mac 可以用雲端 Mac。簽章金鑰不能放進這個公開儲存庫。

## 之後的多人功能

擁有者的方向（2026-12-31）：之後要像 MMORPG 一樣做組隊、公會等系統。**現在不做**，但會影響後面的安排：

- 組隊、公會都需要帳號、伺服器和持續的主機費。「第一版不用伺服器和帳號」只適用於第一版。
- 多人後，等級、裝備、戰利品要由伺服器記帳，手機上的存檔不能直接當真，否則改存檔就能作弊。
- 走路遊戲的組隊會碰到位置。預設不讓別人看到玩家的位置，要不要顯示、多精確，做之前先問擁有者。
- App Store 對聊天和玩家自訂名稱有要求：檢舉、封鎖、過濾不當內容，以及在 app 內刪除帳號。

現在寫程式時要留的路：

- 讀寫存檔只經過 `js/save.js` 的 `load()` 和 `save()`，之後才能在這一處接上伺服器。
- 存檔只存等級、經驗、職業、技能等「結果」，不存算出來的攻擊力，也不存位置。
- 單人存檔之後要能帶進新帳號，所以不要隨意改掉現有欄位的意思。

## 加上 Steam 的做法

- 電腦版：Electron 包 Windows 版。鍵盤滑鼠操作已經有，介面要配合大螢幕調整。Steam 遊戲內選單要另外接，例如 `steamworks-ffi-node`。
- 登入：電腦版用 `GetAuthTicketForWebApi` 取得票證，由伺服器呼叫 `AuthenticateUserTicket` 驗證。發行商金鑰只能放在伺服器。
- 配對：電腦版顯示短期有效的配對碼，在手機輸入一次。
- 步數帳本：手機上傳每小時的步數，伺服器依「帳號＋時段」去重複；存入和花費都由伺服器記帳，存檔不能直接改餘額。
- 防灌水：每分鐘和每天設上限。搖手機無法完全擋住，第一版不做排行榜和交易。
- 隱私：伺服器只存步數、進度和挑戰券種類，不存座標和地點名稱。app 內要能刪除帳號。
- 後端建議 Supabase。免費方案一週沒人用會暫停，正式上線用 Pro。

## 收費方向

免費下載，先賣外觀，之後再加月票。不賣步數，先不做付費抽卡。步數資料不能拿去做廣告（Apple 審查指南 5.1.3）。

## 順序

1. 用現在的網頁版在真的 iPhone 上走一次，確認計步、定位和坐車判斷。
2. 做 iPhone 測試版，用 TestFlight 給朋友試。開始前要擁有者同意付 99 美元。
3. 免費上架 iPhone，看有沒有人連續幾週回來走。
4. 做換裝和收費，同時找 12 個人做 Android 的 14 天測試。
5. 再決定要不要加 Steam。付上架費後至少等 21 天，商店頁要先公開兩週。

收費前另外要決定：儲存庫要不要改成不公開、商店名稱和圖片（不能用仙境傳說的名字宣傳）、主角美術。

## 查證來源

- Steam：[上架費](https://partner.steamgames.com/doc/gettingstarted/appfee)、[等待期](https://partner.steamgames.com/doc/gettingstarted/onboarding)、[身分驗證](https://partner.steamgames.com/doc/features/auth)、[稅](https://partner.steamgames.com/doc/finance/taxfaq)
- Apple：[小型企業計畫](https://developer.apple.com/app-store/small-business-program/)、[加入條件和年費](https://developer.apple.com/help/account/membership/program-enrollment/)、[審查指南](https://developer.apple.com/app-store/review/guidelines/)、[計步器](https://developer.apple.com/documentation/coremotion/cmpedometer.md)
- Google：[註冊費](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en)、[抽成](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)、[12 人測試](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)、[Recording API](https://developer.android.com/health-and-fitness/recording-api)
- 其他：[Supabase 價格](https://supabase.com/pricing.md)、[Capacitor 環境需求](https://capacitorjs.com/docs/getting-started/environment-setup)
