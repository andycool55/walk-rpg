# 同類遊戲評價研究與改善建議

整理日期：2026-12-31，對應遊戲版本 `2026-12-31 f`。這是建議，遊戲還沒改。給擁有者看的版本：[Claude 文件](https://claude.ai/artifact/3Ue7NfJ91LsdvPC5qxnsXw)（只有擁有者能開）。

## 結論

目前最需要改善的不是再加系統，而是讓人每天願意走、走路時不必盯著手機。裝備、卡片和二轉的規劃方向，和玩家喜歡 RO 的原因一致，可以照做。

最該先補的三件事：

1. **放口袋走的步數也要有收穫。** 耗電是玩家放棄 Pokémon GO 的第一名原因，而我們的遊戲現在必須亮著螢幕才算步數。
2. **到定點不要直接開打。** 現在走到 25 公尺內就自動進入王戰，人可能正在過馬路。改成出現「挑戰」按鈕，站好再按。
3. **每次走完要有結算和當天目標。** 現在只有總步數，看不到今天走了多少、打到什麼、離下一個目標多遠。

組隊和公會已確定之後要做。建議從不用同時在線、不用在同一個地方的組隊開始，人少時也玩得起來。

## 真正缺少的，依優先順序

「現況」是 2026-12-31 f 版的程式和電腦模擬結果，還沒有真的 iPhone 上路資料。

| 順序 | 要改善的地方 | 現況 | 建議做法 | 哪裡能做 |
| --- | --- | --- | --- | --- |
| 1 | 放口袋的步數沒有收穫 | 鎖螢幕或放口袋就不算 | 打開遊戲時，把這段步數換成打怪結果，設每日上限；王和副本仍要到現場打 | iPhone app |
| 2 | 到定點自動開打，不安全 | 25 公尺內直接切到王戰 | 改成「挑戰」按鈕，提醒先停下來；離開前都能按 | 網站就能做 |
| 3 | 沒有結算和每日目標 | 只有累計總步數 | 走完顯示步數、打倒幾隻、升級進度；每天一個小目標，漏掉不處罰 | 網站就能做 |
| 4 | 打王時走的步數浪費掉 | 打一次王 27 秒，期間約 55 步都沒有出怪 | 先存起來，回到街道再出怪 | 網站就能做 |
| 5 | 重複感 | 王只有 1 種；1 級走 3,000 步打倒 418 隻怪，只遇到 5 種，也沒有其他事件 | 每 10 級一種新王；路上加少見的菁英怪、寶箱 | 網站就能做 |
| 6 | 附近沒地點、不能出門時沒事做 | 每張地圖只有 3 個定點；沒有合適地點時用路口代替 | 走滿一定步數可以召喚一個定點；裝備做好後，在家可以整理和強化 | 網站就能做 |
| 7 | 第一次玩不知道要按什麼 | 開始後畫面沒有動靜，「走路」和其他 5 顆按鈕一樣大，「測試」也在裡面 | 放大「走路」，第一次玩用三步帶過；正式版藏起「測試」 | 網站就能做 |
| 8 | 進度可能不見 | 網頁版只存在手機瀏覽器，沒有備份 | 把裝備規劃裡的「匯出和匯入進度」提前做 | 網站就能做 |

## 已經規劃好、評價也支持的

| 規劃 | 玩家評價怎麼說 | 要注意的 |
| --- | --- | --- |
| 裝備、強化、卡片 | DQ Walk 玩家喜歡的前五名，就有收集怪物之心、深度養成、收集裝備 | 照規劃保留「失敗只退 1 級」和「打滿次數一定拿到卡」，這正好避開 RO 手遊常被罵的精煉和低掉率 |
| 二轉和技能分配 | RO 的轉職任務和職業路線，被評為同類最好的職業系統 | 轉職試煉要像一段故事，不只是打滿數量 |
| 換裝外觀 | Artale 靠紙娃娃和玩家創作在社群傳開 | 目前排在裝備的最後一步，可以考慮提前 |
| 先賣外觀、不賣步數和抽卡 | DQ Walk 和 RO 手遊的低分評論，多半在罵抽卡和課金 | 維持這個方向 |

坐車不出怪、沒有地點時用路口代替，也都對應到常見抱怨，建議保留。

## GPS 走路遊戲的評價

玩家離開的主因是耗電、在家沒事做和一直重複。[日本 2016 年的調查](https://soranews24.com/2016/09/17/survey-reveals-why-japanese-players-quit-pokemon-go-and-its-likely-not-for-the-reason-you-think/)問了 295 位已經不玩 Pokémon GO 的人，可以複選：

| 不玩的原因 | 比例 | 我們的遊戲 |
| --- | --- | --- |
| 太耗電 | 42% | 同樣問題，而且必須亮著螢幕 |
| 在家沒什麼事做 | 38.3% | 同樣問題 |
| 一直做同樣的事 | 37.6% | 同樣問題，目前只有打怪和升級 |
| 總是遇到同樣的怪 | 31.5% | 有 15 種，但低等時集中在幾種 |
| 邊走邊玩危險 | 23.4% | 自動戰鬥有幫助，自動進王戰有風險 |
| 附近沒有補給站 | 13.6% | 有路口代替，但定點還是少 |

- **新鮮感約六週就退。** [美國一項 1,182 人的研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC5154977)發現，玩家第一週每天多走 955 步，第六週就回到原本的步數。
- **DQ Walk：最接近我們的對手。** [GAME Watch](https://game.watch.impress.co.jp/docs/kikaku/1213459.html) 稱讚走路時自動戰鬥、手機朝下就變暗省電，但也說仍然耗電、裝備太靠抽卡。[日本 App Store](https://apps.apple.com/jp/app/id1439417234) 約 11 萬則評分，平均 3.7，頁面上的評論多半在罵抽卡機率。[2025 年的讀者票選](https://dengekionline.com/article/202510/54452)中，最受喜愛的是 DQ 世界觀、邊玩邊健康、收集怪物之心。
- **Pikmin Bloom：壓力低才走得久。** [Engadget 的作者](https://www.engadget.com/pikmin-bloom-has-been-helping-me-meet-my-outdoor-walking-goals-for-years-000025214.html?src=rss/)玩了好幾年，因為走路時不太需要看手機。[數位時代](https://www.bnext.com.tw/article/90135/pikminbloom-viral-reason-2026)報導，2025 年是它上線以來最好的一年，原因包括角色可愛、競爭壓力低。缺點是[戰鬥幾乎沒有玩法](https://massivelyop.com/2021/11/28/massively-on-the-go-pikmin-bloom-began-with-nintendos-vibes-drifted-to-niantics-void/)，這正是我們的機會。
- **Orna：GPS 加 MMORPG。** [美國 App Store](https://apps.apple.com/us/app/orna-a-geo-rpg/id1451775309) 平均 4.7。[MassivelyOP](https://massivelyop.com/2022/01/21/massively-on-the-go-ornas-a-definitive-mmoarg-but-it-keeps-you-at-home/) 稱讚職業搭配自由，但在家就能一直打，反而沒有出門的理由，附近也很難遇到其他玩家。
- **WalkScape：只算步數，不用 GPS。** [開發者](https://www.gamesradar.com/games/mmo/staying-mtx-and-advertisement-free-is-absolutely-key-almost-20-years-later-runescape-fan-turns-his-mmo-love-into-an-old-school-rpg-where-fitness-is-the-grind/)認為 GPS 遊戲耗電，又需要一直看著。
- **Monster Hunter Now：後期卡材料。** 玩家抱怨[家附近的採集點太少](https://dexerto.com/monster-hunter-now/monster-hunter-now-players-highlight-major-problem-stopping-progress-2343712)，以及[要重複打同一隻怪幾百次](https://dexerto.com/monster-hunter-now/monster-hunter-now-players-label-8-star-grind-as-least-fun-content-so-far-2399218)。
- **城鄉差距很大。** [美國的研究](https://arxiv.org/pdf/1903.12041)發現，都市核心每平方公里的補給站約是最鄉下地區的 97 倍。同一份研究中，33% 的受訪玩家曾撞到或差點撞到東西。
- **有名的 IP 也會失敗。** 哈利波特的 GPS 遊戲關閉，[評論](https://www.pocketgamer.biz/comment-and-opinion/76443/harry-potter-wizards-unite-failed-magic/)認為是太像 Pokémon GO，也沒有形成社群。

## MMORPG 的評價

玩家喜歡 RO 的職業和養成，討厭的是課金、掉落率和不穩定。

- **職業是 RO 最強的地方。** [MeinMMO](https://mein-mmo.de/en/mmorpg-ragnarok-online-bestes-klassen-system,1511506) 認為它的職業系統無人能比：先當初心者、轉職要解任務、之後還能選路線，前期升級快，很有進步感。
- **RO 手遊的抱怨很一致。**
  - [初心之戰](https://apps.apple.com/tw/app/id6480158002)：台灣平均 2.1，1,645 則評分，有人批評不花錢就難變強。
  - [新世代的誕生](https://apps.apple.com/tw/app/ro%E4%BB%99%E5%A2%83%E5%82%B3%E8%AA%AA-%E6%96%B0%E4%B8%96%E4%BB%A3%E7%9A%84%E8%AA%95%E7%94%9F/id1545808948?see-all=reviews&platform=iphone)：平均 3.7，122 則評分，抱怨卡片掉落率太低、閃退、角色不見。
  - [世界之旅](https://apps.apple.com/tw/app/ro%E4%BB%99%E5%A2%83%E5%82%B3%E8%AA%AC-%E4%B8%96%E7%95%8C%E4%B9%8B%E6%97%85/id6749527002?see-all=reviews&platform=ipad)：平均 4.4，6,121 則評分。有人喜歡和家人一起打副本，也有人抱怨閃退、時裝太貴、封號。
  - [愛如初見測試](https://www.233leyuan.com/post-detail/2072018599600902144)：玩家嫌精煉成功率低、材料太多。
- **只有懷舊不夠。** [愛范兒 2017 年的評論](https://www.ifanr.com/app/806408)認為，RO 手遊的社交靠獎勵撐著，每天要花的時間也太長，休閒玩家跟不上。
- **慢慢練也可以紅。** [今周刊](https://www.businesstoday.com.tw/article/category/183015/post/202505150036/)分析 Artale 爆紅，提到懷舊、紙娃娃、玩家自嘲練功像「坐牢」，以及手機和電腦都能玩。
- **離開 MMO 的原因**，來自 [2019 年 2,845 人的調查](https://mein-mmo.de/en/we-now-know-why-you-stopped-playing-your-favorite-mmos,448706)，最多選 4 項：新內容不吸引人 33%、玩到疲乏 33%、朋友不玩了 29%、沒時間 27%、花錢才能變強 22%。

對我們的意思是：每日目標要短、漏掉不處罰，並且固定有新東西可以期待。

## 組隊和公會怎麼做

走路遊戲的組隊，最常失敗在附近湊不到人。所以先做「各走各的、一起算」，即時一起打王放最後。

- **要在附近才能組隊，人少的地方就玩不到。** [Monster Hunter Now 論壇](https://community.monsterhunternow.com/t/i-have-no-friends-for-the-group-event/11091)有人說，鎮上幾乎沒有其他玩家。[獨自玩的人也抱怨](https://dexerto.com/monster-hunter-now/solo-monster-hunter-now-players-furious-over-impossible-hunt-a-thons-2433199)，團體活動的怪不管幾個人打，體力都一樣多。
- **各走各的可行。** [Pikmin Bloom 的每週挑戰](https://www.pikminwiki.com/Weekly_challenge)最多 5 人一組，一起累積 3 萬或 10 萬步，湊不滿可以配 4 位隨機玩家。
- **組隊要有實際好處，限制要少。** Pokémon GO 的組隊被批評[一小時就解散](https://dexerto.com/pokemon/pokemon-go-players-slam-pointless-party-play-time-limit-2339956)、[獎勵不夠吸引人](https://www.sportskeeda.com/pokemon/everything-wrong-pokemon-go-party-play-so-far)。
- **公會通常很小，真正一起玩的更少。** [魔獸世界 2005 年的研究](https://scispace.com/pdf/alone-together-exploring-the-social-dynamics-of-massively-2199ib5pkn.pdf)中，公會人數的中位數是 6 人，只有約一成成員真的一起活動。等級差太多也會組不起來。
- **不要用陣營把朋友分開。** Orna 在 2025 年 11 月[取消公會的陣營限制](https://blog.ornarpg.com/fellowship-across-factions-phase-1-of-our-kingdom-evolution-releases-tomorrow/)，因為新玩家常因此不能和朋友同一個公會。
- **友善競賽的效果可能更持久。** [美國 602 位過重成人的實驗](https://pmc.ncbi.nlm.nih.gov/articles/PMC6735420)中，競賽組每天多走 920 步，合作組多 637 步；結束後 12 週，合作組的效果幾乎消失。

建議的製作順序：

| 步驟 | 玩家看到什麼 | 人少時怎麼辦 | 需要什麼 |
| --- | --- | --- | --- |
| 1 | 分享今天的走路成果圖 | 一個人也能用 | 不用伺服器 |
| 2 | 帳號、雲端存檔、好友碼 | 換手機進度還在 | 伺服器和帳號 |
| 3 | 2 到 5 人的每週組隊目標，步數一起算 | 自動配隨機玩家；目標跟著人數調整 | 步數防作弊 |
| 4 | 公會，先定 20 人；一週一隻公會王，各自打、傷害累加 | 王的體力看上週活躍人數；公會內有每週步數榜 | 公會管理功能 |
| 5 | 即時一起打王或副本 | 可以找好友遠端加入，或帶好友角色的分身 | 即時連線，最難也最貴 |

規則先定好，之後比較不會重做：

- 組隊目標用步數算，不看等級，1 級和 40 級的朋友才能一起玩。
- 獎勵每人各拿一份，沒有人會被搶怪。
- 不顯示隊友的即時位置，也不存走過的路線。
- 先用固定的短句和表情，不做自由聊天。公會名稱和暱稱也算玩家自創內容，[Apple 規定](https://developer.apple.com/app-store/review/guidelines/)要能過濾、檢舉和封鎖，有帳號就要能在 app 內刪除。

## 還沒決定的事

- **什麼時候開始做多人？** 組隊和公會需要伺服器，也會開始有每月費用。建議等 10 到 20 位朋友試玩一週、看有幾個人留下來，再動工。成果圖不受影響，可以先做。
- **口袋裡的步數要不要換成打怪？** 這會讓「拿著手機走才有怪」變寬鬆。建議換到的經驗比邊走邊玩少，這樣拿著手機走仍然比較划算。

## 這份研究的限制

- 玩家調查多半是 2016 到 2019 年的日本、美國和德國資料，台灣玩家的比例可能不同。
- App Store 頁面只顯示少數評論，最能反映不滿的人，不代表所有玩家。評分是查到的頁面版本，可能和今天略有出入。
- 巴哈姆特的討論串打不開，沒有納入。
- 優先順序是依這些評價和目前程式做的判斷，還沒有我們自己的玩家資料。

公會 20 人、組隊 5 人、公會王一週一隻，都是起始建議，還沒有測試過。
