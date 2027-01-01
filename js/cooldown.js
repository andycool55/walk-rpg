// 據點的冷卻：打過的據點要等一陣子才能再打，每支手機（每位玩家）各算各的。關掉遊戲再開也照算
/* win = 打贏（或特殊事件拿過）後幾秒，lose = 離開或失敗後幾秒 */
export const CD = { win: 1800, lose: 300 };
const KEY = 'walk-rpg-cd', MAX = 60;
/* 存檔不能看得出你去過哪裡，所以不存名稱：只存「一個亂數 s」和「名稱加亂數算出來的 0–255」，世界上很多地方都會算出同一個數字。時間到就刪掉，也不在匯出的存檔裡 */
export function mark(name, s) { let h = 2166136261 ^ s; for (const c of String(name)) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ h >>> 13) & 255; }
export function createCooldown(store = globalThis.localStorage, clock = Date.now, rnd = Math.random) {
  const live = new Map(); let old = []; // live：這次開遊戲打過的，記名稱；old：上次存的，只有亂數
  const fresh = l => l.filter(e => e && Number.isFinite(e.t) && e.t > clock() && e.t <= clock() + CD.win * 1000);
  try { const l = JSON.parse(store.getItem(KEY)); if (Array.isArray(l)) old = fresh(l); } catch { /* 沒有或壞了就當作沒有 */ }
  const keep = () => { old = fresh(old); for (const [n, e] of live) if (e.t <= clock()) live.delete(n); try { const l = [...old, ...live.values()].slice(-MAX); l.length ? store.setItem(KEY, JSON.stringify(l)) : store.removeItem(KEY); } catch { /* 不能存就只記在記憶體 */ } };
  const api = {
    hit(name, sec) { const s = rnd() * 2 ** 31 | 0; api.clear(name); live.set(name, { t: clock() + sec * 1000, s, h: mark(name, s) }); keep(); },
    left(name) { const now = clock(), e = live.get(name), t = e ? e.t : Math.max(0, ...old.filter(o => mark(name, o.s) === o.h).map(o => o.t)); return Math.min(CD.win, Math.max(0, (t - now) / 1000)); },
    clear(name) { live.delete(name); old = old.filter(o => mark(name, o.s) !== o.h); keep(); },
  };
  return api;
}
export const waitText = s => s > 90 ? `${Math.ceil(s / 60)} 分鐘` : `${Math.ceil(s)} 秒`;
