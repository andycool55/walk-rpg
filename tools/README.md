# 點陣圖工具和原始素材

解壓到 walk-rpg 儲存庫最上層。需要 Node.js 和瀏覽器；第 5 步需要 Python 和 Pillow。

1. `node tools/strip-glb.mjs`
2. `node tools/bake-server.mjs`
3. 開 http://localhost:5174/tools/bake2.html ，等到顯示「完成」（會覆蓋 `sprites/`，手修過的圖先備份）。這頁是怪物；四個職業開 http://localhost:5174/tools/bake-hero.html
4. `node tools/pack-sprites.mjs`
5. `python3 tools/pack-webp.py`（把 PNG 壓成無損 webp，遊戲只讀 webp）
6. 檢查：http://localhost:5174/tools/sheet.html?who=hero&anims=idle,atk1

穿在身上的裝備和裝備小圖：看 [TECH-NOTES.md](../TECH-NOTES.md) 的「穿在身上的裝備」。

預覽遊戲：`node server.mjs`，開 http://localhost:5173

## 自動試玩

先執行 `node server.mjs`，再到 `tools/playtest/` 執行。需要 Playwright 和 Chromium。遊戲不會載入這些檔案。

- `node plan.mjs 10000 40 1,1,1 6`：不用瀏覽器，幾秒算出幾天轉職、幾天練滿、材料夠不夠。改經驗或掉落後先跑這個。前面加 `SECOND=blade` 會在一轉練滿後二轉，繼續算下去
- `node career.cjs sword normal 10000 41 6`：職業、玩法、每天步數、最高等級、天數。看升級速度、倒下次數和材料
- `node manual.cjs sword 8 30 boss`：用新手、普通、熟練三種反應手動打副本和王（後面兩個可以不寫：等級、只打王或副本）。會躲王的招式
- `node road.cjs sword 11:4,18:21`（角色等級:職業等級）：路上每 1,000 步倒下幾次
- `node spot.cjs`：據點冷卻（打贏、離開、重開遊戲）和跳級挑戰自動退級。`LEAP=20` 放在 `manual.cjs`、`road.cjs` 前面可以試跳級的難度
- `node second.cjs boss 45 6 blade,guard`：二轉試打，也可以用 `dungeon`、`road`，或 `all` 檢查每一招都放得出來
- `node monkey.cjs 1 30 390 664 blade`：亂按測試（種子、秒、寬、高、職業），按畫面上看得到的按鈕幾千次，看有沒有程式錯誤、NaN 或負的材料
- `node looks.cjs`：重做技能頁選路線用的二轉樣子（`sprites/gear/looks2.webp`）
- `node offroad.cjs`：在公開地點用假的定位走過校園草地、馬路和吊橋，都要出怪（要能連到地圖伺服器）
- `node recall.cjs`：離開戰鬥圈的怪要馬上回到角色旁邊；坐車和副本不套用
- `node mech.cjs`：卡片和被動技能的實際效果是否等於說明
- `node power.cjs`：省電功能，走路時的格數、省電畫面有沒有照樣計步和打怪
- `node ground.cjs [截圖資料夾]`：街道地面存起來重複用的版本，跟每格重畫的比對是不是一樣
- `node offline.cjs`：斷線、訊號差、換版、存檔壞掉時能不能開（自己開小伺服器，不用先 npm start）
- `node gearpage.cjs`：背包快滿時，打開裝備頁會卡多久
- `node gps.cjs`：用有誤差的假定位走路，看角色會不會走走停停、站著亂走
- `node touch.cjs`：手指操作：自動時推搖桿接手、轉鏡頭、兩指縮放、擋掉瀏覽器手勢
- `node remap.cjs [截圖資料夾]`：走路途中換地圖有沒有閃、怪有沒有留著（要能連到 OpenFreeMap）
- `node long.cjs [步數]`：快轉走一萬步，看記憶體和速度有沒有越來越差
- `node perf.cjs [資料夾] [load|run|all]`：量開啟時間、下載量、每格繪圖量和記憶體。改效能前後各跑一次比較；繪圖時間是用軟體算的，只看比例
- `node save.cjs`：舊存檔、壞存檔、匯出和匯入。每一行都要是 ✓
- `node shots.cjs`：各種手機尺寸的截圖和按鈕重疊（圖存在目前的資料夾，不要提交）
- `node pace.mjs`：走路、跑步、公車、塞車的判斷

## 來源和授權

- `assets-src/Knight.glb`：KayKit Character Pack: Adventurers 1.0，Kay Lousberg，CC0（`licenses/LICENSE-KayKit-Adventurers.txt`）
- `assets-src/Skeleton_*.glb`：KayKit Character Pack: Skeletons 1.0，Kay Lousberg，CC0（`licenses/LICENSE-KayKit-Skeletons.txt`）
- `vendor/addons/`：Three.js 0.188.0，MIT（`vendor/LICENSE`）
- `tools/`、`server.mjs`：本專案自己寫的
