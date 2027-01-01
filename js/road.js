// 路上的驚喜：菁英怪、寶箱、走路召喚據點。機率、強度和獎勵都在這裡（只有資料和規則，不碰畫面）
import { KINDS } from './config.js';
import { give, addMats } from './gear.js';
import { canHunt } from './cards.js';

/* ========== 菁英怪 ==========  走在路上，每打倒 every 隻左右出一隻。hp、dmg、speed = 普通同種怪的幾倍，exp = 經驗幾倍，card = 圖鑑上算打倒幾隻，gear = 掉裝備的機率 */
export const ELITE = {
  from: 5, every: [150, 240], size: 1.45, exp: 5, card: 10,
  kinds: [
    { id: 'swift', name: '疾風', w: 30, hp: 3, dmg: 1, speed: 1.35, col: [.4, 1, .78], mats: { blade: 1 }, gear: .1 },
    { id: 'stone', name: '堅岩', w: 30, hp: 4.8, dmg: .95, speed: .9, col: [1, .74, .4], mats: { plate: 1 }, gear: .1 },
    { id: 'wild', name: '狂暴', w: 30, hp: 3.3, dmg: 1.2, speed: 1.1, col: [1, .36, .32], mats: { blade: 1 }, gear: .1 },
    { id: 'gold', name: '黃金', w: 10, hp: 4, dmg: 1, speed: 1.1, col: [1, .86, .3], mats: { blade: 2, plate: 2 }, gear: 1 },
  ],
};
/* ========== 寶箱 ==========  每走 every 步左右出現一個，走過去就打開 */
export const CHEST = { every: [1400, 2400], mats: [{ blade: 1 }, { plate: 1 }, { plate: 2 }], gear: .25, slots: [0, 0, 1], card: .06, near: 12, xp: 8 };
/* ========== 召喚據點 ==========  每走 steps 步存 1 次，最多存 max 次。附近沒有定點、或不能走遠時用 */
export const CALL = { steps: 3000, max: 2, spots: { boss: { event: 'boss', name: '召喚的祭壇', label: '王' }, dungeon: { event: 'dungeon', name: '召喚的墓穴', label: '副本', count: 14, atOnce: 6 } } };

const between = ([a, b], rnd) => Math.round(a + rnd() * (b - a)), int = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(b, Math.max(a, Math.floor(+v))) : d;
/* r = { elite 再打幾隻出菁英怪, chest 再走幾步出寶箱, call 召喚存了幾步 } */
export function restore(old, rnd = Math.random) { const o = old && typeof old === 'object' ? old : {}; return { elite: int(o.elite, 0, ELITE.every[1], between(ELITE.every, rnd)), chest: int(o.chest, 0, CHEST.every[1], Math.round(CHEST.every[0] * .4)), call: int(o.call, 0, CALL.steps * CALL.max, 0) }; }
export const calls = r => Math.floor(r.call / CALL.steps);
// 走了 n 步：回傳 { chest 該出寶箱了, call 剛好又存滿一次 }
export function walk(r, n) { const c0 = calls(r); r.call = Math.min(CALL.steps * CALL.max, r.call + n); r.chest = Math.max(0, r.chest - n); return { chest: r.chest === 0, call: calls(r) > c0 }; }
export const useCall = r => calls(r) > 0 && (r.call -= CALL.steps, true);
export const backCall = r => { r.call = Math.min(CALL.steps * CALL.max, r.call + CALL.steps); }; // 沒打完就還你
export const nextChest = (r, rnd = Math.random) => { r.chest = between(CHEST.every, rnd); };
export const killed = r => { if (r.elite > 0) r.elite--; };
export const due = (r, lv) => lv >= ELITE.from && r.elite === 0;
export function pickElite(rnd = Math.random) { let x = rnd() * ELITE.kinds.reduce((n, k) => n + k.w, 0); return ELITE.kinds.find(k => (x -= k.w) < 0) || ELITE.kinds[0]; }
// 打倒菁英怪：放進背包，回傳 { got, mats }
export function eliteLoot(r, g, k, job, lv, rnd = Math.random) { r.elite = between(ELITE.every, rnd); addMats(g, k.mats); const d = rnd() < k.gear ? give(g, { slot: slot(rnd), n: k.id === 'gold' ? 1 : 0 }, job, lv) : {}; return { ...d, mats: { ...k.mats } }; }
const SLOT = ['weapon', 'head', 'armor', 'cloak', 'shoes', 'charm'], pick = (a, rnd) => a[Math.min(a.length - 1, rnd() * a.length | 0)], slot = rnd => pick(SLOT, rnd);
// 打開寶箱：回傳 { got, mats, card }
export function openChest(r, g, job, lv, rnd = Math.random) {
  nextChest(r, rnd); const mats = { ...pick(CHEST.mats, rnd) }; addMats(g, mats); const d = rnd() < CHEST.gear ? give(g, { slot: slot(rnd), n: pick(CHEST.slots, rnd) }, job, lv) : {}, out = { ...d, mats };
  if (rnd() < CHEST.card) { const L = KINDS.filter(K => canHunt(K.img, lv) && K.lv >= Math.min(lv, 72) - CHEST.near), K = pick(L.length ? L : [KINDS[0]], rnd); g.cards[K.img] = (g.cards[K.img] || 0) + 1; g.dex[K.img] ??= { k: 0, s: 0, n: 0 }; g.dex[K.img].n++; out.card = K.img; } return out;
}
