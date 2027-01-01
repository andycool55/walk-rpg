// 裝備的全部設定和規則：要改名稱、數值、掉落機率，改這個檔案就好（這裡只有資料和規則，不碰畫面）
import { JOBS, isSecond, root, routes } from './jobs.js';
import { JOBS2 } from './jobs2.js';
import { CARDS, addTo, toBag } from './cards.js';

/* ========== 部位 ==========  stat：atk 攻擊、def 防禦、hp 體力、walk 走路加成 */
export const SLOTS = {
  weapon: { name: '武器', stat: 'atk', icon: 'blade1' }, head: { name: '頭飾', stat: 'def', icon: 'helm' }, armor: { name: '鎧甲', stat: 'def', icon: 'armor' },
  cloak: { name: '披風', stat: 'def', icon: 'cloak' }, shoes: { name: '鞋子', stat: 'hp', icon: 'shoe' }, charm: { name: '飾品', stat: 'walk', icon: 'charm' },
};
// 每個職業拿的武器；boost = 攻擊乘幾倍（法師出手慢，法杖多五成）
export const WEAPONS = { novice: { name: '短刀', icon: 'knife1' }, sword: { name: '長劍', icon: 'blade1' }, thief: { name: '雙匕', icon: 'twin' }, mage: { name: '法杖', icon: 'staff', boost: 1.5 } };
// 二轉拿二轉套裝的武器時叫什麼名字。武器只記一轉的職業，所以同一把在兩條路線之間換著用，名字和樣子會跟著變
export const WEAPONS2 = { blade: '大劍', guard: '劍盾', shade: '拳刃', drifter: '彎刀', star: '星杖', scholar: '魔導書' };

/* ========== 套裝 ==========
   stage = 哪個階段的職業才會掉：0 初心者、1 一轉、2 二轉（每個二轉職業各有自己的樣子）；lv = 同一階段裡幾級開始掉、開始能穿（每階段的第一套，一轉職就能穿）；safe = 強化的安全等級，到這一級前一定成功；rate = 之後每一級的成功率；下面都是 [+0 的數值, 每強化 1 級加多少]
   exp、mat、heal = 飾品的加成：打怪經驗、材料掉落、每走 10 步回復幾成體力。col = 圖示的 [亮, 中, 暗] 三色 */
export const SETS = [
  { id: 'travel', name: '行旅', stage: 0, lv: 1, safe: 7, rate: { 8: .85, 9: .65, 10: .35 }, weapon: [10, 2], armor: [3, 1], head: [1, 1], cloak: [1, 1], shoes: [40, 5], exp: .05, mat: .1, heal: .002, col: ['#d9b27c', '#a8743f', '#6b4526'] },
  { id: 'stone', name: '石殼', stage: 1, lv: 10, safe: 6, rate: { 7: .85, 8: .65, 9: .35, 10: .35 }, weapon: [30, 4], armor: [6, 1], head: [3, 1], cloak: [3, 1], shoes: [90, 10], exp: .06, mat: .12, heal: .0025, col: ['#d6d2c4', '#918c80', '#57534d'] },
  { id: 'wolf', name: '灰狼', stage: 1, lv: 20, safe: 5, rate: { 6: .85, 7: .75, 8: .35, 9: .35, 10: .35 }, weapon: [70, 7], armor: [10, 1], head: [5, 1], cloak: [5, 1], shoes: [180, 15], exp: .07, mat: .14, heal: .003, col: ['#c3d3ea', '#6f87ad', '#3f4f70'] },
  { id: 'rock', name: '岩魂', stage: 1, lv: 30, safe: 4, rate: { 5: .85, 6: .65, 7: .65, 8: .35, 9: .35, 10: .2 }, weapon: [120, 11], armor: [15, 1], head: [8, 1], cloak: [8, 1], shoes: [300, 25], exp: .08, mat: .16, heal: .0035, col: ['#f0b49a', '#b8583f', '#6e2c27'] },
  { id: 'dragon', name: '龍鱗', stage: 1, lv: 40, safe: 4, rate: { 5: .85, 6: .65, 7: .65, 8: .35, 9: .35, 10: .2 }, weapon: [190, 16], armor: [22, 1], head: [11, 1], cloak: [11, 1], shoes: [450, 35], exp: .09, mat: .18, heal: .004, col: ['#a5ecc6', '#2f9c78', '#17594f'] },
  { id: 'dawn', name: '曙光', stage: 2, lv: 42, safe: 4, rate: { 5: .85, 6: .65, 7: .65, 8: .35, 9: .35, 10: .2 }, weapon: [235, 20], armor: [27, 1], head: [13, 1], cloak: [13, 1], shoes: [580, 45], exp: .1, mat: .2, heal: .0045, col: ['#fff0b8', '#dca848', '#744a24'] },
  { id: 'comet', name: '星隕', stage: 2, lv: 58, safe: 4, rate: { 5: .85, 6: .65, 7: .65, 8: .35, 9: .35, 10: .2 }, weapon: [330, 27], armor: [35, 2], head: [17, 1], cloak: [17, 1], shoes: [800, 60], exp: .11, mat: .22, heal: .005, col: ['#a4ccf4', '#3c5c8c', '#14243c'] },
];
const pc = v => Math.round(v * 1000) / 10 + '%';
export const CHARMS = { exp: { name: '學徒', text: v => `打怪經驗 +${pc(v)}` }, mat: { name: '拾荒', text: v => `材料掉落 +${pc(v)}` }, heal: { name: '健步', text: v => `每走 10 步回復 ${pc(v)} 體力` } };
export const MATS = { blade: { name: '煉刃石', about: '強化武器用', icon: 'blade' }, plate: { name: '煉甲石', about: '強化防具用', icon: 'plate' } };

/* ========== 掉落 ==========
   other = 掉武器時，有幾成是同階段別的職業的（只有路上，副本和王必得的一定是自己的）
   road = 路上每隻怪的機率，再乘 early：[角色幾級為止, 幾倍]，剛開始掉得多；dungeon、boss = 完成時必得，每天各 perDay 次。mats 是必得的材料數量
   cards = 卡片格的機率：[0 格, 1 格, 2 格, 3 格]，武器和其他部位分開算 */
export const DROP = {
  other: .3,
  road: { gear: .01, blade: .01, plate: .02, early: [[3, 1], [9, .35], [1e9, .15]], cards: { weapon: [.8, .15, .05, 0], other: [.85, .15] } },
  dungeon: { mats: { blade: 1, plate: 2 }, cards: { weapon: [0, .7, .3, 0], other: [0, 1] } },
  boss: { mats: { blade: 2, plate: 3 }, cards: { weapon: [0, 0, .7, .3], other: [0, 1] } },
  perDay: 3,
};
export const BAG = 80; // 背包最多放幾件（穿著的也算）

/* ========== 一件裝備 ==========
   { id, slot, set, n 卡片格, r 強化, used 強化用掉的材料, job 武器的職業, kind 飾品的加成, c 插的卡, lock 上鎖 } 只存編號和等級，不存算好的數值 */
const setOf = p => SETS.find(s => s.id === p.set), tier = p => SETS.findIndex(s => s.id === p.set);
export const stageOf = job => job === 'novice' ? 0 : isSecond(job) ? 2 : 1;
export const setAt = (lv, job) => SETS.findLast(s => s.lv <= lv && s.stage <= Math.max(1, stageOf(job))) || SETS[0]; // 只看等級：第一次送的整套、試玩等級
const setsFor = job => { for (let n = stageOf(job); n > 0; n--) { const l = SETS.filter(s => s.stage === n); if (l.length) return l; } return SETS.filter(s => !s.stage); };
export const setFor = (job, lv) => { const l = setsFor(job); return l.findLast(s => s.lv <= lv) || l[0]; }; // 這個職業、這個等級會掉的那一套
const peers = job => Object.keys(WEAPONS).filter(j => j !== root(job) && stageOf(j) === stageOf(root(job))); // 同階段的別的職業
let me = 'novice'; export const setWearer = job => { me = job; }; // 現在是哪個職業在用，只影響二轉武器的名字
const wearer = (p, job) => p.slot === 'weapon' && root(job) !== p.job ? routes(p.job)[0] : isSecond(job) ? job : 'blade'; // 二轉套裝要畫成、叫做哪個職業的
const weaponName = p => setOf(p).stage === 2 && WEAPONS2[wearer(p, me)] || WEAPONS[p.job].name;
export const nameOf = p => (p.c.length ? CARDS[p.c[0]].title + '的' : '') + setOf(p).name + (p.slot === 'weapon' ? weaponName(p) : p.slot === 'charm' ? CHARMS[p.kind].name + '墜飾' : p.slot === 'shoes' ? '鞋' : SLOTS[p.slot].name) + (p.r ? ` +${p.r}` : '');
export const lookOf = (p, job) => ({ icon: p.slot === 'weapon' ? WEAPONS[p.job].icon : SLOTS[p.slot].icon, col: setOf(p).col, ...(setOf(p).stage === 2 ? { sheet: ICON2, at: [(tier(p) - FIRST2) * WHO2.length + WHO2.indexOf(wearer(p, job)), ROWS2.indexOf(p.slot === 'charm' ? `charm/${p.kind}` : p.slot)] } : { sheet: ICON, at: [tier(p), ROWS.indexOf(p.slot === 'charm' ? `charm/${p.kind}` : p.slot + '/' + (p.slot === 'cloak' || p.slot === 'shoes' ? 'hero' : p.slot === 'armor' ? DRESS[root(job)]?.armor : DRESS[p.job || root(job)]?.id))] }) }); // icon、col = 圖還沒載好時的 16×16 小圖；at = 在 sheet 那張小圖的 [第幾欄, 第幾列]

/* ========== 穿在身上的樣子 ==========  圖由 tools/bake-hero.html?gear=… 產生。id = 圖檔的職業代號、head = 頭飾款式、armor = 鎧甲小圖用哪一款。新職業沒寫在這裡就只換數值、不換外觀 */
export const DRESS = { novice: { id: 'novice', head: 'war', armor: 'hero' }, sword: { id: 'hero', head: 'war', armor: 'hero' }, thief: { id: 'thief', head: 'thief', armor: 'thief' }, mage: { id: 'mage', head: 'mage', armor: 'mage' } };
const ROWS = ['weapon/novice', 'weapon/hero', 'weapon/thief', 'weapon/mage', 'head/novice', 'head/hero', 'head/thief', 'head/mage', 'armor/hero', 'armor/thief', 'armor/mage', 'cloak/hero', 'shoes/hero', 'charm/exp', 'charm/mat', 'charm/heal'];
export const ICON = { url: './sprites/gear/icons.webp', size: 72, cols: SETS.filter(s => s.stage < 2).length, rows: ROWS.length };
const WHO2 = Object.keys(JOBS2), FIRST2 = SETS.findIndex(s => s.stage === 2), ROWS2 = ['weapon', 'head', 'armor', 'cloak', 'shoes', 'charm/exp', 'charm/mat', 'charm/heal'];
export const ICON2 = { url: './sprites/gear/icons2.webp', size: 72, cols: SETS.filter(s => s.stage === 2).length * WHO2.length, rows: ROWS2.length }; // 二轉套裝的小圖：每一欄是「套裝 × 職業」
export function outfit(g, job) { // 目前穿著要疊的圖：{ 圖層: 圖名 }。行旅套就是職業原本的衣服，只有披風和劍行者的頭帶另外有圖
  const J = root(job), D = DRESS[J], o = {}; if (!D) return o; for (const s of ['weapon', 'head', 'armor', 'cloak', 'shoes']) { const p = wornOf(g, s); if (!p || (s === 'weapon' && p.job !== J) || (p.set === 'travel' && s !== 'cloak' && !(s === 'head' && J === 'sword'))) continue; if (setOf(p).stage === 2) { if (isSecond(job)) o[s] = `${s}_${p.set}_${job}`; continue; } o[s] = `${s}_${p.set}_${s === 'head' ? D.head : D.id}`; } return o;
}
export const levelOf = (p, job) => { const s = setOf(p); return s.stage && s.stage <= stageOf(job) && SETS.find(x => x.stage === s.stage) === s ? 1 : s.lv; }; // 這個職業幾級能穿
export const matOf = p => p.slot === 'weapon' ? 'blade' : 'plate';
export function valueOf(p) { // 這件的主要數值
  const s = setOf(p); if (p.slot === 'charm') return s[p.kind]; const [a, b] = s[p.slot]; return Math.round((a + b * (p.r + Math.max(0, p.r - s.safe) * .5)) * (WEAPONS[p.job]?.boost || 1));
}
export const textOf = p => p.slot === 'charm' ? CHARMS[p.kind].text(valueOf(p)) : `${p.slot === 'weapon' ? (JOBS[p.job].magic ? '法術攻擊' : '物理攻擊') : p.slot === 'shoes' ? '體力' : '防禦'} +${valueOf(p)}`;

/* ========== 背包 ==========  g = { bag: [裝備], worn: { 部位: 編號 }, mats: { blade, plate }, day: { d, dungeon, boss }, gift 送過幾次材料, cards 還沒插的卡, dex 圖鑑, hunt 副本要打的怪, king 定點要打的王, pull 可以拆卡到什麼時候, next } */
export const wornOf = (g, slot) => g.bag.find(p => p.id === g.worn[slot]);
export const isWorn = (g, p) => g.worn[p.slot] === p.id;
export const canWear = (p, job, lv) => levelOf(p, job) <= lv && (p.slot !== 'weapon' || p.job === root(job));
export const NONE = { atk: 0, def: 0, hp: 0, exp: 0, mat: 0, heal: 0, crit: 0, critDmg: 0, phys: 0, magic: 0, all: 0, foe: 0, sp: 0, cool: 0, hpUp: 0, guard: 0, foeGuard: 0, dodge: 0 };
export function total(g, job) { // 穿著的加起來；別的職業的武器不算
  const t = { ...NONE }; for (const s in SLOTS) { const p = wornOf(g, s); if (!p || (s === 'weapon' && p.job !== root(job))) continue; t[s === 'charm' ? p.kind : SLOTS[s].stat] += valueOf(p); addTo(t, p.c); } return t;
}
export const taken = def => 100 / (100 + def); // 防禦換成受到幾成傷害
function make(g, slot, set, job, n, kind) { const p = { id: g.next++, slot, set, n, r: 0, used: 0, c: [] }; if (slot === 'weapon') p.job = root(job); if (slot === 'charm') p.kind = kind; return p; }
export function wear(g, p, job, lv) { if (!p || !canWear(p, job, lv)) return false; g.worn[p.slot] = p.id; return true; }
// 比穿著的好：數值比較高，或一樣高但卡片格比較多。飾品只和同一種加成比
export function better(g, p, job, lv) {
  if (!canWear(p, job, lv) || isWorn(g, p)) return false; let w = wornOf(g, p.slot); if (w && !canWear(w, job, lv)) w = null; if (!w) return true; if (p.slot === 'charm' && p.kind !== w.kind) return false; const a = valueOf(p), b = valueOf(w); return a > b || (a === b && p.n > w.n);
}
// 現在的數值沒有比較高，但是強化到安全等級後會比穿著的好（高一套的 +0 常常這樣）。回傳要升到 +幾；不是就回傳 0
export function promising(g, p, job, lv) {
  if (p.slot === 'charm' || !canWear(p, job, lv) || isWorn(g, p) || better(g, p, job, lv)) return 0; const w = wornOf(g, p.slot), at = (q, r) => valueOf({ ...q, r }); if (!w || !canWear(w, job, lv) || at(p, Math.max(p.r, safeOf(p))) <= at(w, Math.max(w.r, safeOf(w)))) return 0;
  for (let r = p.r + 1; r <= safeOf(p); r++) if (at(p, r) > valueOf(w)) return r; return 0;
}
export function wearBest(g, job, lv) { let n = 0; for (const s in SLOTS) { let best = null; for (const p of g.bag) if (p.slot === s && better(g, p, job, lv) && (!best || (p.kind === best.kind && (valueOf(p) - valueOf(best) || p.n - best.n) > 0))) best = p; if (best && wear(g, best, job, lv)) n++; } return n; }

/* ---------- 強化 ---------- */
export const MAX = 10; // 最高 +10
export const canRefine = p => p.slot !== 'charm' && p.r < MAX;
export const safeOf = p => setOf(p).safe;
export const chance = p => p.r < safeOf(p) ? 1 : setOf(p).rate[p.r + 1]; // 升到下一級的成功率
export function refine(g, p, rnd = Math.random) { // 用 1 顆材料；失敗退 1 級，最多退到安全等級。材料不夠回傳 null
  const m = matOf(p); if (!canRefine(p) || !(g.mats[m] > 0)) return null; g.mats[m]--; p.used++; const ok = rnd() < chance(p); p.r = ok ? p.r + 1 : Math.max(safeOf(p), p.r - 1); return ok;
}
export const next = p => ({ ...p, r: p.r + 1 }); // 下一級的樣子，用來顯示數值

/* ---------- 分解 ---------- */
export const worth = p => ({ [matOf(p)]: 1 + Math.floor(p.used / 2) }); // 1 顆材料，加上強化用掉的一半
export function addMats(g, m) { for (const k in m) g.mats[k] = (g.mats[k] || 0) + m[k]; }
export function salvage(g, p) { if (!g.bag.includes(p) || isWorn(g, p) || p.lock) return null; g.bag.splice(g.bag.indexOf(p), 1); const m = worth(p); addMats(g, m); toBag(g, p); return m; }
// 可以放心一次分解的：沒穿、沒鎖、沒強化過、沒插卡，數值和卡片格都沒有比穿著的好，別的職業的武器只算比較舊的那幾套
export function junk(g, job, lv) {
  const keep = new Set(); for (const s in SLOTS) { const l = g.bag.filter(p => p.slot === s && promising(g, p, job, lv)).sort((a, b) => tier(b) - tier(a) || b.n - a.n); if (l[0]) keep.add(l[0]); } // 強化後會更好的，每個部位留一件
  return g.bag.filter(p => { if (keep.has(p)) return false; if (isWorn(g, p) || p.lock || p.r || p.c.length) return false; if (p.slot === 'weapon' && p.job !== root(job)) return stageOf(p.job) < stageOf(root(job)) || tier(p) < SETS.indexOf(setFor(job, lv)); const w = wornOf(g, p.slot); if (!w || !canWear(w, job, lv) || !canWear(p, job, lv)) return false; return (p.slot !== 'charm' || p.kind === w.kind) && valueOf(p) <= valueOf(w) && p.n <= w.n; });
}

/* ---------- 掉落 ---------- */
const roll = (w, rnd) => { let r = rnd(), i = 0; while (i < w.length - 1 && (r -= w[i]) >= 0) i++; return i; }, pick = (l, rnd) => l[Math.floor(rnd() * l.length)];
function put(g, p, job) { // 放進背包；滿了就分解最差的一件，先挑別的職業的武器。回傳 { got, broke }
  g.bag.push(p); if (g.bag.length <= BAG) return { got: p }; const off = q => q.slot === 'weapon' && q.job !== root(job), free = g.bag.filter(q => !isWorn(g, q) && !q.lock && !q.r && !q.c.length).sort((a, b) => off(b) - off(a) || tier(a) - tier(b) || a.n - b.n || a.id - b.id)[0] || p; const m = worth(free); g.bag.splice(g.bag.indexOf(free), 1); addMats(g, m); return { got: free === p ? null : p, broke: free };
}
function dropGear(g, D, job, lv, rnd) {
  const slot = pick(Object.keys(SLOTS), rnd), others = D === DROP.road && slot === 'weapon' ? peers(job) : [], who = others.length && rnd() < DROP.other ? pick(others, rnd) : job;
  return put(g, make(g, slot, setFor(job, lv).id, who, roll(slot === 'weapon' ? D.cards.weapon : D.cards.other, rnd), pick(Object.keys(CHARMS), rnd)), job);
}
// 路上打倒一隻：回傳 null 或 { got, broke, mats }
export function roadDrop(g, job, lv, rnd = Math.random) {
  const D = DROP.road, f = D.early.find(e => lv <= e[0])[1], up = (1 + total(g, job).mat) * f, mats = {}; for (const k in MATS) if (rnd() < D[k] * up) mats[k] = 1; const gear = rnd() < D.gear * f ? dropGear(g, D, job, lv, rnd) : null;
  addMats(g, mats); return gear || Object.keys(mats).length ? { ...gear, mats } : null;
}
// 穿著的裝備有空格，而且手上有插得進去的卡
export const canSlot = (g, p) => p.c.length < p.n && Object.keys(CARDS).some(k => CARDS[k].slot === p.slot && g.cards[k] > 0);
export const today = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const left = (g, kind, d = today()) => DROP.perDay - (g.day.d === d ? g.day[kind] : 0); // 今天還能領幾次
// 副本、王：每天前幾次必得；領完了回傳 null
export function prize(g, kind, job, lv, rnd = Math.random, d = today()) {
  if (g.day.d !== d) g.day = { d, dungeon: 0, boss: 0 }; if (g.day[kind] >= DROP.perDay) return null; g.day[kind]++; const D = DROP[kind], mats = { ...D.mats }; addMats(g, mats); return { ...dropGear(g, D, job, lv, rnd), mats };
}
export const give = (g, { slot, n = 0 }, job, lv) => put(g, make(g, slot, setFor(job, lv).id, job, n, 'exp'), job); // 目標的獎勵：指定部位和卡片格
export const sample = (g, kind, job, lv) => { const mats = { ...DROP[kind].mats }; addMats(g, mats); return { ...dropGear(g, DROP[kind], job, lv, Math.random), mats }; }; // 測試面板用，不算每天的次數

/* ---------- 送裝備、讀存檔 ---------- */
export const STONES = { blade: 5, plate: 10 }; // 強化上線時，每個人送一次的材料
export function fresh(job, lv, ready) { // ready：試玩等級用，直接強化到安全等級
  const g = { bag: [], worn: {}, mats: { blade: 0, plate: 0 }, day: { d: '', dungeon: 0, boss: 0 }, gift: 0, cards: {}, dex: {}, hunt: '', king: '', pull: 0, next: 1 }; for (const s in SLOTS) { const p = make(g, s, setAt(lv, job).id, job, 0, 'exp'); if (ready && canRefine(p)) p.r = p.used = safeOf(p); g.bag.push(p); g.worn[s] = p.id; } return g; }
// 換職業後手上的武器不能用：先找背包裡能用的，都沒有就送一把。回傳送的那把
export function fitWeapon(g, job, lv) {
  const w = wornOf(g, 'weapon'); if (w && canWear(w, job, lv)) return null; const own = g.bag.filter(p => p.slot === 'weapon' && canWear(p, job, lv)).sort((a, b) => valueOf(b) - valueOf(a) || b.n - a.n)[0]; if (own) { g.worn.weapon = own.id; return null; }
  const p = make(g, 'weapon', setFor(job, lv).id, job, 0); g.bag.push(p); g.worn.weapon = p.id; return p;
}
const int = (v, a, b) => Math.min(b, Math.max(a, Math.floor(+v) || 0));
export function restore(old, job, lv) { // 讀存檔；沒有裝備的舊存檔送一套，怪怪的資料修正或丟掉
  if (!Array.isArray(old?.bag)) return { gear: fresh(job, lv), gift: true }; const g = { bag: [], worn: {}, mats: {}, day: { d: String(old.day?.d || ''), dungeon: int(old.day?.dungeon, 0, 99), boss: int(old.day?.boss, 0, 99) }, gift: int(old.gift, 0, 99), cards: {}, dex: {}, hunt: Object.hasOwn(CARDS, old.hunt || '') ? old.hunt : '', king: Object.hasOwn(CARDS, old.king || '') ? old.king : '', pull: int(old.pull, 0, 9e15), next: 1 }, ids = new Set();
  for (const o of old.bag) {
    if (!o || !Object.hasOwn(SLOTS, o.slot) || !SETS.some(s => s.id === o.set) || (o.slot === 'weapon' && !Object.hasOwn(WEAPONS, o.job)) || (o.slot === 'charm' && !Object.hasOwn(CHARMS, o.kind))) continue; const id = int(o.id, 0, 1e9); if (!id || ids.has(id)) continue; ids.add(id);
    const p = { id, slot: o.slot, set: o.set, n: int(o.n, 0, o.slot === 'weapon' ? 3 : 1), r: o.slot === 'charm' ? 0 : int(o.r, 0, 10), used: int(o.used, 0, 1e6), c: [] }; if (Array.isArray(o.c)) p.c = o.c.filter(k => Object.hasOwn(CARDS, k) && CARDS[k].slot === p.slot).slice(0, p.n); if (p.slot === 'weapon') p.job = o.job; if (p.slot === 'charm') p.kind = o.kind; if (o.lock) p.lock = true; g.bag.push(p); g.next = Math.max(g.next, id + 1);
  }
  for (const s in SLOTS) if (g.bag.some(p => p.slot === s && p.id === old.worn?.[s])) g.worn[s] = old.worn[s]; for (const k in MATS) g.mats[k] = int(old.mats?.[k], 0, 1e7); for (const k in CARDS) { const n = int(old.cards?.[k], 0, 1e6), d = old.dex?.[k]; if (n) g.cards[k] = n; if (d) g.dex[k] = { k: int(d.k, 0, 1e9), s: int(d.s, 0, 1e6), n: int(d.n, 0, 1e6) }; } return { gear: g, gift: false };
}
export const pack = g => ({ bag: g.bag, worn: g.worn, mats: g.mats, day: g.day, gift: g.gift, cards: g.cards, dex: g.dex, hunt: g.hunt, king: g.king, pull: g.pull }); // 存檔要存的欄位
