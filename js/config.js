// 想改遊戲，先看這個檔案：版本、人物圖、鏡頭、手感、怪物都在這裡
// 改完存檔，重新整理就看得到；進度存檔不會因為改數值而壞掉

export const VERSION = '2027-01-01 bb'; // 顯示在開始畫面，用來確認手機上是不是最新版

/* 職業、技能、主角的圖：看 js/jobs.js */

/* ========== 鏡頭：pitch = 往下看的角度，fov = 視野（越大看得越廣），near = 鏡頭遠近（越小越近，1 是 2026-12-31 e 以前的距離） ========== */
export const VIEW = { pitch: 46, fovPortrait: 24, fovLandscape: 18, near: .65 };

/* ========== 計步：threshold = 晃動多大才算一步，越小越敏感 ========== */
export const STEPS = { threshold: 1.0, minGap: 280, maxGap: 1500, warmup: 4 };

/* ========== 走路速度 → 生怪速度：under = 時速低於多少公里算這一級，perEnemy = 走幾步出一隻怪 ==========
   坐車：時速超過 carKmh；或超過 carNoStepKmh 但每分鐘不到 carCadence 步。停下來後要過 carHold 秒，而且走了 carSteps 步，才算下車 */
export const PACE = {
  window: 6, carKmh: 18, carNoStepKmh: 7, carCadence: 60, carHold: 5, carSteps: 8,
  levels: [{ id: 'slow', name: '慢走', under: 4, perEnemy: 9 }, { id: 'walk', name: '快走', under: 7, perEnemy: 6 }, { id: 'run', name: '跑步', under: 1e9, perEnemy: 4 }],
  missed: { from: 2, to: 7, acc: 30, after: 15, lag: 20, stride: .85, offCar: 60 }, // 手機拿太穩會漏算步數：GPS 連續 after 秒都是走路的速度（時速 from 到 to，誤差 acc 公尺內），腳步卻少了 lag 步以上，就用移動距離補（一步算 stride 公尺，寧可少補）；這樣走滿 offCar 秒也算下車
  stride: c => c < 105 ? .6 : c < 140 ? .75 : .95, // 每分鐘步數 → 一步幾公尺（沒有 GPS 時用來估距離）
};
/* ========== 測試面板的模擬走法：kmh = 時速，cadence = 每分鐘幾步 ========== */
export const SIM = [{ name: '慢走', kmh: 3.2, cadence: 90 }, { name: '快走', kmh: 5.4, cadence: 120 }, { name: '跑步', kmh: 9, cadence: 160 }, { name: '坐車', kmh: 40, cadence: 0 }];

/* ========== GPS：reach = 離定點幾公尺算抵達，again = 同一個定點隔幾秒才再算一次「走到定點」（再打一次要等多久在 cooldown.js），mapSize = 一次載入多寬的地圖（公尺，要是 14.22 的整數倍，換地圖時地面才接得起來） ========== */
export const GPS = { reach: 25, again: 600, mapSize: 455.04 };
// 示範地圖：公開地標，讓你不開定位也能試真實地圖
export const DEMO = { name: '台北市區', lat: 25.0408, lon: 121.5215 };

/* ========== 虛構街區的定點（真實地圖的定點由 osm.js 從附近的公園、車站、廟、超商自動挑）：node = map-data.js 裡的地點，event 可填 boss（王）、dungeon（副本）、treasure（特殊事件） ========== */
export const PLACES = [
  { node: 'park', name: '公園', label: '王出現', where: '中央大道往西', event: 'boss' },
  { node: 'station', name: '車站', label: '副本', where: '鐘樓街往北再往東', event: 'dungeon', count: 14, atOnce: 6 },
  { node: 'temple', name: '小廟', label: '特殊事件', where: '鐘樓街往南', event: 'treasure', exp: 180 },
];

/* ========== 手感參數：要調打擊感，改這裡 ========== */
export const TUNE = {
  speed: 5, maxEnemies: 13, hp: 600,
  recall: [3, 5], // 路上的怪離開戰鬥圈（離你的位置 10）時，馬上瞬移到離角色多遠的地方：[最近, 最遠]
  // ms = 每一格停留毫秒；stop = 命中停頓秒數，shake = 震動，knock = 擊退，pop = 浮空
  sp: { gain: .4, king: 30, event: 50 }, // 大招集氣：gain = 每一下打中的集氣乘幾倍，king = 打倒王、event = 特殊事件直接給多少（滿是 100）
  combo: [
    { anim: 'atk1', ms: [55, 45, 40, 50, 50, 55, 110], range: 2.7, arc: 1.5, dmg: 1, knock: 4.5, pop: 0, stop: .06, shake: .2, tilt: .22, dir: 1 },
    { anim: 'atk2', ms: [50, 45, 40, 50, 50, 55, 110], range: 2.7, arc: 1.5, dmg: 1.1, knock: 4.5, pop: 0, stop: .065, shake: .22, tilt: -.2, dir: -1 },
    { anim: 'atk3', ms: [55, 45, 40, 50, 50, 60, 120], range: 2.8, arc: 1.6, dmg: 1.25, knock: 6, pop: 2.5, stop: .075, shake: .28, tilt: .5, dir: -1 },
    { anim: 'atk4', ms: [80, 70, 60, 50, 60, 60, 80, 150], range: 3.3, arc: 1.9, dmg: 2.4, knock: 10, pop: 6, stop: .14, shake: .6, slam: true },
  ],
  // 傷害和冷卻跟著技能等級走，寫在 js/jobs.js；這裡是招式的時間和範圍
  spin: { time: 1.5, hits: 10, range: 3.1 }, dash: { dist: 6, time: .22 }, ult: { range: 6.5 },
  // 步調（擁有者訂的，2026-12-31）：一天走 1 萬步，加上每日目標、任務和據點，約 5 天能一轉、再 30 天能二轉。改這裡、jobs.js 的 need 或 goals.js 的 xp 後，用 node tools/playtest/plan.mjs 重算天數
  // 角色等級：need = 升下一級要多少經驗，atk = 每級多起始攻擊的幾成，hpUp = 每級多幾點體力，maxLv = 最高等級
  need: lv => 10 * Math.min(30 * lv * (lv + 1), 1900 + 15 * lv), atk: .1, hpUp: 50, maxLv: 99,
  // 難度。road = 路上的怪，看「怪物自己的等級」：[怪物等級, 體力, 傷害]，中間的等級自動平均；形狀參考 RO（前面很弱，後面越來越快變強），再乘下面的 harder
  // spot = 副本的怪，看角色等級；王只用 bossUp。exp = 副本的怪給的經驗是路上的幾倍，clear = 打完副本再給多少經驗
  foe: {
    road: [[1, 230, 16], [5, 410, 24], [10, 720, 38], [20, 2640, 137], [31, 4660, 210], [45, 7460, 315], [60, 11200, 440]],
    // 遇到哪種怪：等級跟你最接近的最常出現，差越多越少。spread = 分散程度：[1 級時, 每級加多少, 最多]，數字越大，越常遇到等級差很多的怪
    spread: [1.1, .14, 4.5],
    expDiff: [.06, .4, 1.6], // 怪物每比你高 1 級，經驗多幾成（比你低就變少）；後面是最少和最多幾倍
    spot: { hp: 560, dmg: 50, hpUp: .32, dmgUp: .16, exp: 3, clear: 600 }, bossUp: { hpUp: .32, dmgUp: .16 },
    // grit = 被輕攻擊打斷後幾秒內不會再被打斷（bossGrit 是王，重擊也算）；restCd = 出手後休息幾秒（最短、最長）
    grit: 2, bossGrit: 6, restCd: [.7, 1.6],
    // harder = 有了裝備和強化以後，怪物再乘幾倍：[等級, 倍數]，中間自動平均。road 看怪物等級（體力和傷害都乘），hp、dmg 是副本和王，看角色等級
    harder: { road: [[10, 1], [20, 1.1], [30, 1.2], [40, 1.3]], hp: [[1, 1], [10, 1.2], [20, 1.35], [30, 1.45], [40, 1.55]], dmg: [[1, 1], [10, 1.3], [20, 1.5], [30, 1.7], [40, 1.9]] },
    heal: .02, // 附近沒有怪在追你時，每秒回復體力的幾成
    lives: 3, // 在王和副本倒下幾次就失敗，回到街道、沒有獎勵（擁有者決定的）
    tired: { start: .1, heal: .03, until: .5 }, // 在路上倒下：剩幾成體力起來、每秒回幾成、回到幾成才再出怪
    packAt: [10, 25], // 角色幾級開始一次出 2 隻、3 隻（平均每步怪量不變）
  },
  run: 75, idle: 120, // 走路 / 站立每格毫秒
};
/* ========== 怪物 ==========
   lv = 怪物等級，決定什麼時候遇到、有多強。角色超過最高等的怪以後，所有怪會跟著一起升級
   hp、dmg = 跟同等級的標準比是幾倍（王是直接寫數值）。造型在 tools/monsters.js */
export const KINDS = [
  { img: 'slime', name: '芽芽凍', lv: 1, hp: 1, dmg: 1, speed: 2, exp: 7, r: .5, hop: true, col: [.35, .95, .85], sight: 6 },
  { img: 'shroom', name: '金帽菇', lv: 3, hp: 1.05, dmg: 1, speed: 1.8, exp: 9, r: .5, col: [1, .65, .25], sight: 6 },
  { img: 'chestnut', name: '栗刺球', lv: 5, hp: .95, dmg: 1.1, speed: 2, exp: 10, r: .48, col: [.8, .5, .25], sight: 6 },
  { img: 'bee', name: '嗡嗡蜂', lv: 8, hp: .8, dmg: 1.1, speed: 3, exp: 10, r: .42, col: [1, .8, .25], sight: 8 },
  { img: 'skeleton', name: '小骷髏', lv: 10, hp: 1.05, dmg: 1.05, speed: 2.5, exp: 10, r: .48, col: [.95, .9, .78], sight: 9, bone: true },
  { img: 'crab', name: '石背蟹', lv: 13, hp: 1.25, dmg: .85, speed: 1.7, exp: 10, r: .55, col: [.9, .45, .3], sight: 6, bone: true },
  { img: 'bat', name: '夜翼蝠', lv: 16, hp: .8, dmg: 1.05, speed: 3.2, exp: 10, r: .42, col: [.65, .4, .85], sight: 9 },
  { img: 'boar', name: '獠牙豬', lv: 19, hp: 1.1, dmg: 1.05, speed: 2.8, exp: 10, r: .55, col: [.65, .4, .25], sight: 7 },
  { img: 'frog', name: '泡泡蛙', lv: 22, hp: 1, dmg: .95, speed: 2.2, exp: 10, r: .55, hop: true, col: [.4, .85, .4], sight: 7 },
  { img: 'wolf', name: '灰影狼', lv: 25, hp: .9, dmg: 1.15, speed: 3.3, exp: 10, r: .5, col: [.6, .7, .85], sight: 10 },
  { img: 'stump', name: '老樹樁', lv: 28, hp: 1.25, dmg: .95, speed: 1.6, exp: 10, r: .6, col: [.6, .42, .28], sight: 6, bone: true },
  { img: 'ghost', name: '提燈幽靈', lv: 31, hp: .85, dmg: 1.15, speed: 2.5, exp: 10, r: .48, col: [.6, .8, 1], sight: 10 },
  { img: 'golem', name: '岩塊巨人', lv: 34, hp: 1.35, dmg: 1, speed: 1.6, exp: 10, r: .7, col: [.65, .62, .6], sight: 7, bone: true },
  { img: 'imp', name: '赤角鬼', lv: 37, hp: 1, dmg: 1.15, speed: 2.7, exp: 10, r: .52, col: [.95, .35, .3], sight: 9 },
  { img: 'dragon', name: '翠鱗幼龍', lv: 40, hp: 1.15, dmg: 1.1, speed: 2.5, exp: 10, r: .65, col: [.25, .75, .6], sight: 10 },
  { img: 'scorpion', name: '赤沙蠍', lv: 44, hp: 1.05, dmg: 1.15, speed: 2.6, exp: 10, r: .55, col: [.9, .45, .3], sight: 8, bone: true },
  { img: 'scarecrow', name: '夜稻草人', lv: 48, hp: .95, dmg: 1.2, speed: 2.4, exp: 10, r: .5, col: [.5, .4, .7], sight: 10 },
  { img: 'flytrap', name: '吞吞花', lv: 52, hp: 1.2, dmg: 1.05, speed: 2.1, exp: 10, r: .55, hop: true, col: [.95, .45, .65], sight: 7 },
  { img: 'lizard', name: '晶背蜥', lv: 56, hp: 1.3, dmg: 1, speed: 2.3, exp: 10, r: .6, col: [.4, .7, .95], sight: 8 },
  { img: 'griffin', name: '雲羽獅鷲', lv: 61, hp: .9, dmg: 1.2, speed: 3.3, exp: 10, r: .55, col: [.85, .9, 1], sight: 10 },
  { img: 'armor', name: '空甲騎士', lv: 66, hp: 1.2, dmg: 1.15, speed: 2.3, exp: 10, r: .52, col: [.55, .95, .9], sight: 9, bone: true },
  { img: 'lava', name: '熔岩獸', lv: 72, hp: 1.35, dmg: 1.15, speed: 2.2, exp: 10, r: .65, col: [1, .55, .2], sight: 9, bone: true },
  // 王：lv = 角色幾級才會來，moves = 會用的招式（js/boss.js）
  { img: 'captain', name: '骷髏隊長', lv: 1, hp: 7500, dmg: 95, speed: 2.5, exp: 270, r: .8, col: [.95, .9, .78], sight: 12, bone: true, boss: true },
  { img: 'sporequeen', name: '毒蕈女王', lv: 22, hp: 8200, dmg: 92, speed: 2.1, exp: 330, r: .85, col: [.95, .5, .75], sight: 13, boss: true, moves: ['leap', 'spore', 'bloom'] },
  { img: 'frostking', name: '霜翼龍王', lv: 45, hp: 10500, dmg: 100, speed: 2.4, exp: 420, r: .95, col: [.6, .85, 1], sight: 14, boss: true, moves: ['breath', 'rain', 'nova'] },
  { img: 'emberlord', name: '焰獄魔君', lv: 68, hp: 11800, dmg: 100, speed: 2.7, exp: 520, r: .9, col: [1, .45, .25], sight: 14, boss: true, moves: ['rift', 'chase', 'hoop'] },
];
