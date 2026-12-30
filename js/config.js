// 想改遊戲，先看這個檔案：版本、人物圖、鏡頭、手感、怪物都在這裡
// 改完存檔，重新整理就看得到；進度存檔不會因為改數值而壞掉

export const VERSION = '2026-12-30 e'; // 顯示在開始畫面，用來確認手機上是不是最新版

/* ========== 主角的圖：三層紙娃娃，換圖時改成 public/sprites/ 裡的新檔名 ========== */
export const HERO = { name: '見習劍士', layers: { body: 'hero_body', head: 'hero_head', weapon: 'hero_sword' } };

/* ========== 鏡頭：pitch = 往下看的角度，fov = 視野（越大看得越廣） ========== */
export const VIEW = { pitch: 46, fovPortrait: 24, fovLandscape: 18 };

/* ========== 計步：threshold = 晃動多大才算一步，越小越敏感 ========== */
export const STEPS = { threshold: 1.0, minGap: 280, maxGap: 1500, warmup: 4 };

/* ========== 走路速度 → 生怪速度：under = 時速低於多少公里算這一級，perEnemy = 走幾步出一隻怪 ==========
   坐車：時速超過 carKmh；或超過 carNoStepKmh 但每分鐘不到 carCadence 步。carHold = 停下幾秒後才解除 */
export const PACE = {
  window: 6, carKmh: 18, carNoStepKmh: 7, carCadence: 60, carHold: 5,
  levels: [{ id: 'slow', name: '慢走', under: 4, perEnemy: 9 }, { id: 'walk', name: '快走', under: 7, perEnemy: 6 }, { id: 'run', name: '跑步', under: 1e9, perEnemy: 4 }],
  stride: c => c < 110 ? .6 : c < 140 ? .75 : .95, // 每分鐘步數 → 一步幾公尺（沒有 GPS 時用來估距離）
};
/* ========== 測試面板的模擬走法：kmh = 時速，cadence = 每分鐘幾步 ========== */
export const SIM = [{ name: '慢走', kmh: 3.2, cadence: 90 }, { name: '快走', kmh: 5.4, cadence: 120 }, { name: '跑步', kmh: 9, cadence: 160 }, { name: '坐車', kmh: 40, cadence: 0 }];

/* ========== GPS：reach = 離定點幾公尺算抵達，again = 同一個定點隔幾秒才能再觸發，mapSize = 一次載入多寬的地圖（公尺） ========== */
export const GPS = { reach: 25, again: 600, mapSize: 440 };
// 示範地圖：公開地標，讓你不開定位也能試真實地圖
export const DEMO = { name: '台北市區', lat: 25.0408, lon: 121.5215 };

/* ========== 虛構街區的定點（真實地圖的定點由 osm.js 從附近的公園、車站、廟、超商自動挑）：node = map-data.js 裡的地點，event 可填 boss（王）、dungeon（副本）、treasure（特殊事件） ========== */
export const PLACES = [
  { node: 'park', name: '公園', label: '王出現', where: '中央大道往西', event: 'boss' },
  { node: 'station', name: '車站', label: '副本', where: '鐘樓街往北再往東', event: 'dungeon', count: 10, atOnce: 4 },
  { node: 'temple', name: '小廟', label: '特殊事件', where: '鐘樓街往南', event: 'treasure', exp: 60 },
];

/* ========== 手感參數：要調打擊感，改這裡 ========== */
export const TUNE = {
  speed: 5, maxEnemies: 13, hp: 600,
  // ms = 每一格停留毫秒；stop = 命中停頓秒數，shake = 震動，knock = 擊退，pop = 浮空
  combo: [
    { anim: 'atk1', ms: [55, 45, 40, 50, 50, 55, 110], range: 2.7, arc: 1.5, dmg: 1, knock: 4.5, pop: 0, stop: .06, shake: .2, tilt: .22, dir: 1 },
    { anim: 'atk2', ms: [50, 45, 40, 50, 50, 55, 110], range: 2.7, arc: 1.5, dmg: 1.1, knock: 4.5, pop: 0, stop: .065, shake: .22, tilt: -.2, dir: -1 },
    { anim: 'atk3', ms: [55, 45, 40, 50, 50, 60, 120], range: 2.8, arc: 1.6, dmg: 1.25, knock: 6, pop: 2.5, stop: .075, shake: .28, tilt: .5, dir: -1 },
    { anim: 'atk4', ms: [80, 70, 60, 50, 60, 60, 80, 150], range: 3.3, arc: 1.9, dmg: 2.4, knock: 10, pop: 6, stop: .14, shake: .6, slam: true },
  ],
  spin: { cd: 5, time: 1.5, tick: .15, range: 3.1, dmg: .75 }, dash: { cd: 3, dist: 6, time: .22, dmg: 1.9 }, ult: { range: 6.5, dmg: 7 },
  run: 75, idle: 120, // 走路 / 站立每格毫秒
};
export const KINDS = [ // 怪物
  { img: 'slime', name: '芽芽凍', hp: 230, speed: 2, dmg: 14, exp: 7, r: .5, hop: true, col: [.35, .95, .85], w: 5, sight: 6 },
  { img: 'shroom', name: '金帽菇', hp: 330, speed: 1.7, dmg: 19, exp: 10, r: .5, col: [1, .65, .25], w: 4, sight: 6 },
  { img: 'skeleton', name: '小骷髏', hp: 420, speed: 2.4, dmg: 24, exp: 15, r: .48, col: [.95, .9, .78], w: 3, sight: 9, bone: true },
  { img: 'captain', name: '骷髏隊長', hp: 2600, speed: 2, dmg: 46, exp: 90, r: .8, col: [.95, .9, .78], w: 0, sight: 12, bone: true, boss: true },
];
