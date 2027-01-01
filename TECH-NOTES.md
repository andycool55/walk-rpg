# 技術說明（對應版本 2027-01-01 aa）

純網頁遊戲：Three.js 0.188.0＋ES modules，沒有打包步驟，不需要 `npm install`（Three.js 已放在 `vendor/`）。遊戲讀的 `vendor/three.min.js` 是原始檔壓縮成一個檔，內容全部保留；換 Three.js 版本時重做：`npx esbuild vendor/three.module.js --bundle --minify --format=esm --legal-comments=inline --target=safari15 --outfile=vendor/three.min.js`。新增 `js/` 檔案時，`index.html` 的 `modulepreload` 要補一行（`tools/preload.test.mjs` 會檢查）。
下面的路徑以儲存庫最上層為準。開發電腦上，這些檔案放在 `public/` 底下，工具兩種排法都認得。

## 執行

- 預覽遊戲：`node server.mjs`，開 http://localhost:5173 。只聽本機。
- 手機要測計步和 GPS，必須用 HTTPS 網站，本機網址不行。

## 檔案

| 檔案 | 內容 |
|---|---|
| `js/config.js` | 所有好改的數值，先看這裡 |
| `js/jobs.js` | 職業、技能、職業經驗、先決技能、存檔修正。純資料和規則，可以在 Node.js 裡直接測 |
| `js/cards.js` | 卡片效果、掉落、插卡和拆卡。純資料和規則 |
| `js/gear.js` | 裝備、掉落、分解、存檔修正。純資料和規則，可以在 Node.js 裡直接測 |
| `js/gear-ui.js` | 裝備頁和進度備份頁 |
| `js/goals.js` | 新手任務、每日目標、印章、成就、稱號、存檔修正。純資料和規則，可以在 Node.js 裡直接測：`node --test tools/goals.test.mjs` |
| `js/goal-ui.js` | 左邊的目標框、目標頁、走路結算 |
| `js/skill-ui.js`、`js/icons.js` | 技能頁；16×16 圖示；裝備圖用 `sprites/gear/icons.webp`，還沒載好時先用 16×16 的（1、2、3 代表套裝的亮、中、暗色） |
| `js/main.js` | 主迴圈、戰鬥、生怪、王和副本、GPS 接線、測試地圖切換 |
| `js/walk.js` | `Pace`（速度、坐車判斷）、`Gps`（定位） |
| `js/steps.js` | 計步、權限詢問、螢幕保持亮著 |
| `js/osm.js` | 抓 OpenFreeMap 圖磚、解碼、轉成街道資料、挑定點 |
| `js/street.js` | 把街道資料蓋成 3D 街道，`nav` 是玩家在地圖上的位置 |
| `js/map-data.js` | 虛構街區，格式和 `osm.js` 的輸出相同 |
| `js/town.js` | 打王和副本用的草原，也提供房子、樹、路燈等零件 |
| `js/places.js` | 定點和測試面板 |
| `js/sprites.js`、`js/sprite-data.js` | 立牌角色；後者自動產生，不要手改 |
| `js/skill-fx.js` | **每種技能、擊中、倒下、掉寶、升級的特效長什麼樣子**。只管畫面，`main.js` 呼叫 `E.名稱()` |
| `js/fx-sprites.js`、`js/fx-data.js` | 顯示手繪特效圖（`sprites/fx.webp`），全部只用兩次繪圖；位置表自動產生，不要手改 |
| `js/fx.js` | 小粒子、刀光、紅圈、旋風、光刺（即時算的特效） |
| `js/hud.js`、`js/audio.js`、`js/save.js` | 傷害數字和操作、即時合成音效、存檔 |

## 改設定（`js/config.js`）

| 名稱 | 用途 |
|---|---|
| `VERSION` | 開始畫面顯示的版本，每次更新都要改 |
| `VIEW` | 鏡頭角度、視野和遠近（`near` 越小越近） |
| `STEPS` | 計步靈敏度；`threshold` 越小越敏感 |
| `PACE` | 走路分級、幾步出一隻怪、坐車判斷 |
| `SIM` | 測試面板的模擬走法 |
| `GPS` | 抵達距離、再次觸發的間隔、地圖大小 |
| `DEMO` | 測試用示範地圖（公開地點，不要換成私人位置） |
| `PLACES` | 虛構街區的定點 |
| `TUNE`、`KINDS` | 打擊手感、角色升級公式（`need`、`atk`、`hpUp`）、怪物數值 |

存檔在 localStorage 的 `walk-rpg-save`：`lv`、`exp`、`steps`、`job`、`prog`（各職業的等級和經驗）、`sk`（技能等級）、`pass`（可以轉職了）、`trial`（轉職任務 `{ to 職業, n 做了多少, at 到過特殊事件 }`，沒接就是 `null`；不存定點名稱）。`pass` 是 `true` 但沒有 `trial`，表示舊版已經到過定點，直接讓他選職業。讀檔時由 `restore()` 修正超出範圍的資料。沒有職業的舊存檔會保留角色等級，職業從旅人 1 級開始。

裝備另外有 `bag`（每件的部位、套裝、卡片格、強化等級）、`worn`（各部位穿著的編號）、`mats`（材料數量）、`day`（今天領過幾次必得獎勵）、`gift`（送過幾次材料）、`cards`（還沒插的卡）、`dex`（圖鑑：`k` 打倒幾隻、`s` 離上次拿到卡算幾隻、`n` 拿過幾張）、`hunt`（副本選的怪）、`pull`（可以拆卡到什麼時候）；插著的卡在每件裝備的 `c`。由 `gear.js` 的 `restore()` 修正。沒有 `bag` 的舊存檔會送一套目前等級的裝備。只存編號，不存算好的數值。

`rate` 是升級步調的版本（`js/upgrade.js`）：讀檔時比目前舊，就把各種經驗照比例換算一次。

目標另外存在 `feat`：`did`（做過的新手任務 id，所以可以改順序或加新任務）、`task`（現在是第幾個，由 `did` 算出來）、`day`（今天的步數、打倒數、定點數、領過哪些）、`stamp`（印章總數）、`got`（每種成就領到第幾階）、`title`、`n`（累計）。能從圖鑑、等級、背包算出來的不另外存。`main.js` 每 0.4 秒用 `checkGoals()` 檢查一次，完成就發獎勵並存檔；打王和試玩等級時不檢查。

匯出的備份是 `WALKRPG1.` 加上整份存檔的 base64 和檢查碼（`js/save.js`），匯入前的存檔留在 `walk-rpg-save-old`。

轉職任務的規則都在 `js/jobs.js`（`TRIALS`、`accept`、`march`、`visit`、`trialView`），測試是 `node --test tools/trial.test.mjs`。`main.js` 在 `walked()` 算步數，在 `places.js` 的 `onReach` 和 GPS 模式的 `nearTrial()` 算定點；`onReach` 不管 10 分鐘的冷卻，所以剛來過的定點也算。

加新職業時，`gear.js` 的 `WEAPONS` 也要有那個職業，不然讀檔時武器會被當成壞資料丟掉。`main.js` 傳給 `gear.js` 的都是真的職業（`hero.job`），階段由 `stageOf()` 判斷；武器的 `job` 記的是一轉職業，所以兩條路線共用一把，名字和圖照目前的職業顯示（`setWearer`、`WEAPONS2`）；規則測試是 `node tools/drop.test.mjs`。

## 加技能或職業

1. 在 `js/jobs.js` 的 `SKILLS` 加技能，並放進 `JOBS` 的 `skills`。前三個 `active` 對應三個按鈕。
2. 主動技能和大招的動作寫在 `js/main.js` 的 `DO`，自動戰鬥的使用時機寫在 `autoPlay()`。
3. 被動技能用 `sk('技能代號')` 取得目前數值，在需要的地方套用。
4. 新職業的圖在 `tools/bake-hero.js` 的 `JOBS` 加服裝、頭飾、武器和動作。每個職業有自己的 `_body`、`_head`、`_weapon` 三張圖。遊戲只載入目前職業的圖，選職業時才載入其他職業。

二轉的規劃看 [docs/JOB2-PLAN.md](docs/JOB2-PLAN.md)。資料在 `js/jobs2.js`，`jobs.js` 載入時把一轉的普攻、站位和圖補上去；技能怎麼發動在 `js/skills2.js`，`main.js` 開機時用 `initSecond()` 接上（變數 `X`），在出手、挨打、走路和每幀的地方各問它一次。不是二轉時，`sk()` 都是 0，那些地方等於沒作用。帶的三招存在 `hero.load`，大招存在 `hero.ult`。規則測試是 `node --test tools/second.test.mjs`，試打是 `node tools/playtest/second.cjs`。

加新怪時，也要在 `js/cards.js` 的 `CARDS` 加一張卡，並重跑 `python3 tools/make-dex.py` 產生圖鑑用的 `sprites/dex.png`。

## 規則和數值

**瞬移**：街道上的怪離 `street.nav.pos` 超過 `street.leash + 1` 就由 `recall()` 移到角色旁（`main.js`）；被打飛的先落地才移。坐車時不移，離角色 26 以上刪除。生怪和瞬移共用 `spot()` 找位置。

**生怪**：只有走路才出怪，停下就不出。最近 6 秒的速度決定級別：

| 級別 | 時速 | 幾步一隻 |
|---|---|---|
| 慢走 | 低於 4 公里 | 9 |
| 快走 | 4–7 公里 | 6 |
| 跑步 | 7 公里以上 | 4 |

- 時速低於 0.8 公里算停下。場上最多 13 隻。角色 10 級起一次出 2 隻、25 級起一次出 3 隻，步數也跟著乘 2、乘 3，平均怪量不變。
- 強度：路上看 `TUNE.foe.road` 表，照怪物自己的等級；副本用 `spot`、王用 `bossUp`，照角色等級。最後都再乘 `harder`（有裝備以後調強的倍數）。副本和王的怪被地形擋住 8 秒會移到主角旁邊。
- 金帽菇角色 3 級起、小骷髏 7 級起才在路上出現；副本不限。
- 遇到哪種怪：`main.js` 的 `odds()`，以角色等級為中心的常態分布，寬度看 `TUNE.foe.spread`；怪物等級在 `KINDS` 的 `lv`。`game.odds(25)` 可以看 25 級的機率。王只在定點出現，打哪一隻由 `cards.js` 的 `kingOf()` 決定（存檔欄位 `king`，沒選就是能打的裡面最後一隻）。有寫 `moves` 的王會用 `js/boss.js` 的招式：`start()` 放紅圈（`e.zones`），`step()` 每格檢查時間到了沒，被打斷時 `endWarn()` 會一起清掉。招式有三種寫法：`at()` 一次畫好所有圈、`leap` 王跳到第一圈、`chase` 一圈接一圈追著你；`tools/boss.test.mjs` 會檢查每一招都走得掉。加新王：`KINDS` 加一行 `boss: true` 和 `lv`，卡片也要加。
- 路上的驚喜：`road.js` 只有規則，進度存在存檔的 `road`（`elite` 再打幾隻、`chest` 再走幾步、`call` 召喚存了幾步）。畫面和時機在 `main.js` 的 `makeElite`、`dropChest`、`updateChest`、`callSpot`。寶箱的圖也是用 `tools/monsters.js` 產生的（`idle` 關著、`dead` 打開），不在 `KINDS` 裡。試的時候用 `game.road.elite = 0` 或 `game.road.chest = 0`，再走幾步就會出現。
- 跳級挑戰：選的級數存在 `road.leap`（`road`、`spot`）。`main.js` 的 `roadLv()`、`spotLv()` 決定出哪種怪和王，`tough()` 先照平常的等級算強度，再乘 `leapOf()`，所以每個等級的難度差不多。打到一半不能改，進場時記在 `quest.gap`。用 `LEAP=20 GEAR=safe,top node tools/playtest/manual.cjs sword 4 20,40` 和 `LEAP=20 node tools/playtest/road.cjs sword 20,40` 重測。
- 據點冷卻：`cooldown.js` 存在 `walk-rpg-cd`，不在主要存檔和匯出裡。為了不留下去過哪裡，只存亂數和 0 到 255 的雜湊，時間到就刪。代價是重開遊戲後，約每 256 個別的定點會有 1 個被誤認成冷卻中。整套流程用 `node tools/playtest/spot.cjs` 測。
- 怪物圖只載入目前和下一級遇得到的（機率 0.2% 以上），升級時補載；還沒載好的怪不會出現。
- 加新怪：在 `tools/monsters.js` 加造型 → 用 `bake2.html?only=名字` 產圖 → `python3 tools/pack-webp.py 名字` → 在 `KINDS` 和 `cards.js` 的 `CARDS` 各加一行 → `node tools/pack-sprites.mjs` → `python3 tools/make-dex.py`。改造型時用 `bake2.html?see=名字,名字` 先看幾格，不會存檔。
- 計步要連續 4 步才開始算（會補算），避免拿起手機也被算。
- 有 GPS 時，速度取「GPS」和「步數估計」中較大的。沒有動作感應時，用 GPS 移動距離每 0.7 公尺換算一步，這些步數不計入畫面上的總步數。

**坐車**：時速超過 18 公里，或時速超過 7 公里但每分鐘不到 60 步，就算坐車，不出怪也不觸發定點。條件消失滿 `carHold`（5 秒）而且又走了 `carSteps`（8 步）才解除，所以停在站牌或紅燈前仍算在車上。

**速度視窗**：第一批步數也要算進經過的時間，不然剛開始走的前 8 秒會高估成跑步。

**定點**：直線 25 公尺內且不在車上算抵達。特殊事件直接觸發；王和副本先記在 `places.face()`，畫面出現「挑戰」，按下 `#cta` 才呼叫 `arrive()`，距離超過 50 公尺才取消，避免 GPS 飄移讓按鈕閃爍。`quest.lives` 從 `TUNE.foe.lives` 倒數，歸零後由 `quitQuest()` 結束（和「離開據點」同一條路）；倒地期間怪剛好被毒或飛行物打死仍算過關。據點裡 `P.auto` 一律是 false（開發測試可設 `game.autoSpot = true`）。同名定點 600 秒內不會再觸發（只在 GPS 模式，重新整理會清除）。

| 事件 | 真實地點 | 內容 |
|---|---|---|
| 王 | 公園、花園、體育場 | 打倒 1 隻骷髏隊長 |
| 副本 | 鐵路車站、公車站、學校 | 打倒 14 隻，同時最多 6 隻 |
| 特殊事件 | 宗教場所、圖書館、博物館、超商 | 補滿體力，經驗 +60 |

- 每類優先選有名字的，再選最近的；只選離地圖中心 40 公尺以上、離邊界 60 公尺以上的地點。沒有就用路口代替，名稱會寫「（路口代替）」。
- 規則在 `osm.js` 的 `KIND`。
- 走動中重新載入地圖時，`places.now()` 把目前的定點（`keep`）和還在冷卻的（`skip`）交給 `fetchMap()`：還在範圍內的定點沿用，打過的不再挑；最短距離從 40 放寬到 25 公尺。少了這步，走到一半目標會換掉。

**定位飄移**：`nav.follow()` 不直接走到定位點，先估計「位置和速度」（`street.js` 的 `est`）：每次定位只修正四分之一，兩次定位之間照估計的速度繼續走；差超過定位誤差就快點追上（跑步、坐車），速度低於 1 公里就幾乎不動。自動走路時角色跟在你後面 0.6 單位，速度跟你一樣。用 `gps.cjs` 量。

**照位置長東西**：真實地圖的房子細節、樹、草、花叢、盆栽和路邊雜物，都先用 `seedAt(x, z, 編號)` 照真實位置重設隨機再決定，換地圖後才會留在原位。往街道加新東西時要照做（`scatter` 撒在地上、`along` 沿路放），不要直接用沒重設過的 `R()`。

**地圖**：一次載入 455 公尺見方（中心對齊 14.22 公尺的格子，地面花紋換地圖後才接得上），1 公尺＝0.5 遊戲單位，x 往東、z 往南。離中心約 117 公尺就在背景蓋下一張，蓋好把角色和怪一起搬過去，看不出換過（`main.js` 的 `glide`）；坐車、打王或副本時不載入。失敗就保留舊地圖，15 秒後再試。GPS 誤差超過 80 公尺的資料不用。

**隱私與授權**：定位只留在記憶體，不存檔。OpenFreeMap 會從圖磚請求知道大概區域（約 2 公里寬）。使用真實地圖時，畫面上的 OpenFreeMap／OpenMapTiles／OpenStreetMap 來源標示不可移除。

## 點陣圖怎麼產生

程式把 3D 骨架的動作拍成 8 方向小圖，再縮小、限色、描邊、點五官。怪物寫在 `tools/bake2.js`（每公尺 54 像素），四個職業寫在 `tools/bake-hero.js`（每公尺 81 像素，手機直拿時約等於螢幕的 1 個實體像素），動作取自 KayKit 模型。主角分成身體、頭、武器三層，裝備另外疊上去。角色的身長在 `DIM`、壯度在 `GIRTH`、在遊戲裡的放大倍數在 `GROW`（寫進圖檔的 `ppu`，所以是 75.7）。

1. 在儲存庫最上層執行 `node tools/strip-glb.mjs`，從 `assets-src/` 產生 `assets-src/stripped/`（只需一次）。
2. 執行 `node tools/bake-server.mjs`。
3. 用瀏覽器開 http://localhost:5174/tools/bake2.html ，等到顯示「完成」，約一分鐘，分頁要保持在前景。只做一部分可加 `?only=slime,shroom,skel,captain`，或 `tools/monsters.js` 裡的名字（例如 `bee,wolf`）。**會直接覆蓋 `sprites/`，手修過的圖要先備份。**
   四個職業是另一頁 http://localhost:5174/tools/bake-hero.html ，約兩分半鐘，可加 `?only=hero,novice,thief,mage`。改造型時先用 `?quick=idle,atk1` 預覽，不會存檔。
4. 執行 `node tools/pack-sprites.mjs`，更新 `js/sprite-data.js`。
   再執行 `python3 tools/pack-webp.py`（需要 Pillow），把新的 PNG 壓成無損 webp 並刪掉 PNG。遊戲只讀 webp。
5. 檢查：http://localhost:5174/tools/sheet.html?who=hero&anims=idle,atk1

已在乾淨的資料夾試跑過這整套流程。不同電腦的顯示卡算出來會有小差異：在另一台機器重跑時，圖的尺寸、動作和格數都相同，部分格位差 1 像素，PNG 顏色也略有不同，遊戲照樣能跑。所以第 3 步之後一定要做第 4 步，讓 `js/sprite-data.js` 跟新圖一致。

要換成別人畫的圖：保持 `sprites/*.json` 的格位格式，或換掉圖檔但不動格位。

### 據點的場地

- 每隻王的場地寫在 `js/arena.js` 的 `VENUE`（哪隻王去哪）和 `THEME`（石柱、火盆、光點、霧、小地圖的顏色）。新的王沒寫就用古代祭壇；要做新的場地，加一組 `THEME`、`LIGHT` 和地面的著色器片段。
- 打霜翼龍王時用「冰霜祭壇」（`buildArena('frost')`）：和古代祭壇同一個形狀，換成雪、冰柱、古龍的肋骨，`life.js` 會飄雪（`world.frost`）。
- `js/arena.js` 的 `buildArena('boss' 或 'dungeon')` 第一次進據點時才蓋（很快），之後重複用。材質和零件用 `town.js` 的 `kit`，地面貼圖用 `street.js` 的 `getTiles()`，只多一張地牢石板。
- 場地有自己的光線 `world.light`，不看現在幾點。火把、法陣、霧氣由 `js/life.js` 的 `arena()` 畫；火把照亮地面用 `js/lamps.js`。
- 王固定在祭壇中央（`world.throne`）登場，演出在 `skill-fx.js` 的 `entrance()`，約 0.75 秒後現身，這段時間打不到也不會出手。
- 原本的南門小鎮（廣場、大教堂、草原）玩家已經看不到，2027-01-01 拿掉了，開遊戲時不用再蓋。`town.js` 只剩零件、材質和太陽。要找回小鎮：看 2027-01-01 o 版的 `js/town.js`。

### 介面外觀

- 視窗、按鈕的顏色集中在 `index.html` 最上面的變數：`--win` 視窗底、`--btn` 藍白按鈕、`--gold` 金色按鈕、`--up` 按鈕立體感。新的視窗加 `class="win"`、標題用 `.tt`，就會有一樣的外框和標題小菱形。
- 右邊的按鈕是兩欄四排（橫放手機是四欄兩排），圖示寫在 `<canvas data-i="圖名">`，由 `icons.js` 的 `drawAll()` 畫。改按鈕文字時改裡面的 `.t`，不要直接改整顆按鈕，圖示會不見。
- 改完用 `tools/playtest/shots.cjs` 看小手機和橫放有沒有重疊。

### 光線和場景小東西

- 光線只看手機的時間（`js/daylight.js`，日出日落用台灣月份概算，不看位置），每分鐘在 `main.js` 的 `setLight()` 套用一次：太陽、環境光、霧、窗戶亮度、路燈，還有角色圖和特效圖要乘的顏色 `shared.uTint`。改了之後要叫 `street.bake?.reset()` 和更新陰影，地面才會跟著變。
- 晚上刻意不暗：走在戶外要看得清楚。玩家可以在測試頁選「永遠白天」。測試時用 `game.setClock(20.5)` 固定時間，`game.setClock()` 恢復。
- 路燈的光（`js/lamps.js`）用「乘」的方式把地面調亮，只有晚上才畫，兩次繪圖。
- 花叢、灌木、路邊雜物都合在原本的網格裡，不增加繪圖次數。葉子圖是上下兩排各四格，`card()` 的格號 0 到 7。草和花隨風搖、被主角撥開都在 vertex shader 做。
- 地圖要提供 `spots`（路燈、花、樹、煙囪的位置），`js/life.js` 用它決定蝴蝶和炊煙出現在哪裡。

### 特效圖

爆炸、火、冰柱、石柱、閃電、法陣、裂痕、煙、爪痕、掉落物等，全部由 `tools/bake-fx.py` 畫成一張 `sprites/fx.webp`，同時更新 `js/fx-data.js`。

- 重畫：`python3 tools/bake-fx.py 預覽.png`，兩秒完成，需要 numpy 和 Pillow。亂數種子固定，重跑結果相同。
- 加一種圖：寫一個回傳畫格的函式，放進 `SETS`。
- 二轉技能的演出也在 `js/skill-fx.js`（「二轉」那一段：`gale`、`bulwark`、`toxic`、`mire`、`blizzard`、`seal`、`domain` 等），`js/skills2.js` 只管傷害和時間，畫面一律呼叫 `E.名稱()`。大範圍的旋風底色要用暗一點的顏色，`alpha` 不超過 .5，不然角色和怪物會被蓋成一片白。
- 頭上的表情泡泡：`E.emote(名稱, 位置, 頭頂高度)`，名稱有 `bang`（發現你）、`ask`（跟丟了）、`angry`、`sweat`（累了）、`dots`、`sleep`（發呆）、`note`（打贏你）、`heart`（撿到好東西）。圖是自己畫的，不要換成 RO 原本的表情。怪物的表情由 `main.js` 的 `feel()` 控制，一次只冒一個。
- 王的血條在 `js/hud.js` 的 `boss()`：王在角色前面時放腳下，在角色後面時放頭上，才不會蓋住角色。王剩一半體力時會「生氣」，只是樣子，不會變強。
- 使用：在 `js/skill-fx.js` 用 `S.add({ id: '名稱', ... })`，參數說明在 `js/fx-sprites.js`。貼地的用 `FLAT`，站在地上的用 `STAND`，拉長的用 `LINE`。

### 穿在身上的裝備

- 造型寫在 `tools/gear-art.js`：每一套的材質顏色在 `P`，`cloak`、`armor`、`shoes`、`head`、`weapon`、`charm` 各畫一種部位，職業不同畫法也不同。
- 產圖：`bake-hero.html?only=hero&gear=stone,wolf`，存到 `sprites/gear/部位_套裝_職業.webp` 和同名 json（四個職業五套約 7 分鐘）。頭飾檔名最後是款式 `war`、`thief`、`mage`。加 `&quick=idle,run` 只預覽不存檔。裝備小圖是 `?icons=1`。之後跑 `python3 tools/pack-webp.py`，全部約 5 分鐘。
- 每一格都先挖掉被身體擋住的部分，所以遊戲裡直接疊在身體上。改了身體造型或動作，裝備圖也要重產。
- json 的 `f` 是位置表，每 6 個數字一格 `[x, y, 寬, 高, 位移 x, 位移 y]`，順序是動作 → 第幾格 → 方向；披風的 `top` 記錄哪幾格武器比披風更靠近鏡頭。
- 疊的順序在 `js/sprites.js` 的 `FRONT`、`BACK`、`BACKTOP`；穿什麼對應哪張圖在 `js/gear.js` 的 `DRESS` 和 `outfit()`；載圖和換上在 `js/main.js` 的 `suit()`。沒穿的圖會從記憶體收掉。
- 二轉的造型在 `tools/gear-art2.js`，檔名是 `部位_套裝_二轉職業`（頭飾也是每個職業一張）。產圖 `?only=blade&gear=dawn,comet`，小圖 `?icons=2`（存成 `icons2.webp`），技能頁選路線用的樣子跑 `node tools/playtest/looks.cjs`（存成 `looks2.webp`）。一個職業兩套約 7 分鐘。
- 加新套裝：`SETS` 加一套 → `GEAR_SETS` 和 `gear-art.js` 加造型 → 產圖和小圖。加新職業：`DRESS`、`ROWS`（小圖的列）和 `bake-hero.js` 的 `STYLE`、`ICON_ROWS` 都要加。
- 一套穿齊約 0.6 到 1.5 MB，只下載穿著的。

## 素材來源和授權

| 項目 | 來源 | 授權 |
|---|---|---|
| `assets-src/Knight.glb` | KayKit Character Pack: Adventurers 1.0，Kay Lousberg（github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0） | CC0 |
| `assets-src/Skeleton_*.glb` | KayKit Character Pack: Skeletons 1.0，Kay Lousberg（github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0） | CC0 |
| `vendor/` | Three.js 0.188.0 | MIT |
| 角色圖、場景貼圖、音效 | 本專案程式產生 | 專案自有 |
| App 圖示 | 遊戲畫面截圖 | 專案自有 |
| 地圖資料（執行時下載） | OpenStreetMap 貢獻者，經 OpenFreeMap | ODbL，需標示來源 |

**素材原則**：畫面風格參考早期 RO，但不可放入、描摹或餵給 AI 改作原版 RO 的圖檔。新素材要先確認授權允許公開散布。

## 手機 app 和網頁共用一份遊戲

`app/build-www.mjs` 把 `index.html`、`js/`、`sprites/`、`vendor/` 複製進 app。改 `index.html` 裡載入 `js/main.js` 或 `manifest.json` 的那兩行時，要一起改 `build-www.mjs`，否則測試會失敗。

app 會先設好 `self.appNative`（計步、螢幕、存檔）並換掉 `navigator.geolocation`，再載入遊戲。網頁版沒有 `self.appNative`，走原本的做法。

## 測試方法

- 在家：按「測試」，選地圖和模擬走法。「出發」會走過去，王和副本要按「挑戰」；「直接到」立刻觸發。
- 開發者主控台有 `game`：`game.hold = true` 停住主迴圈，`game.step(.03)` 手動推進，`game.info()` 看狀態，`game.loadMap(lat, lon)` 載入地圖。背景分頁的動畫會停，自動測試請用這個方式。
- 版本 e 在電腦瀏覽器用模擬定位測過：走路、停下、坐車、抵達定點、換地圖、斷網、拒絕定位。

## 已知問題

- **還沒在真的 iPhone 上驗證**：計步準不準、GPS 飄移、權限視窗、流暢度和耗電都未知。
- 網頁在鎖定螢幕或切到背景時不能計步和定位。app 查得到鎖螢幕時的步數，但目前刻意不算進遊戲。
- app 的系統計步要隔幾秒才回報，開始走後會慢一點才出怪；實際慢多少要在真的 iPhone 上量。
- 騎腳踏車時，如果踩踏的晃動每分鐘 60 次以上，會被當成跑步。
- 手機拿得很穩、晃動很小時會少算步數。戶外由 `walk.js` 的 `Missed` 用 GPS 距離補回約七成（模擬結果），沒有 GPS 的室內補不了。要在真的 iPhone 上走 100 步對照。
- 搖手機會被當成走路。坐車時若每分鐘晃動 60 次以上且時速低於 18 公里，也可能被當成走路或跑步。
- 建築是用長方形近似，會縮小以免壓到路；複雜外形會失真。隧道和地下道不畫。
- 路名是用附近的名稱比對，常顯示「小路」。
- claude.ai 的試玩頁不能定位，也不能抓地圖，只有虛構街區。
- 進度只存在該手機的瀏覽器，清除網站資料就會消失。

## 未完成

- 依 iPhone 實測結果調整計步、GPS 和定點距離。
- 正式 iPhone App：專案在 `app/`，看 [app/README.md](app/README.md)。上架需要 Apple 開發者帳號（每年 99 美元），尚未付費。
- 弓手、商店等都還沒做；目前有四個基本職業、六個二轉、22 種怪和四隻王。
