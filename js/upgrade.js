// 升級步調改過時，把舊存檔換算成新的：等級、職業和技能都不動，只讓「這一級練到幾成」維持一樣，經驗條不會倒退
import { TUNE } from './config.js';
import { JOBS } from './jobs.js';
import { CARDS, rateOf } from './cards.js';
export const RATE = 2; // 存檔裡的 rate。1（或沒有）= 2026-12-31 o 以前；2 = 一天 1 萬步、5 天一轉、再 30 天二轉
const OLD = { need: l => 150 * l, job: (j, l) => j === 'novice' ? 8 + 3 * l : 20 + 8 * l, card: { 200: 400, 500: 1300, 1000: 2600 } }; // 以前的公式；card：以前最多打幾隻拿到卡
const part = (exp, was, now) => Math.floor(Math.min(.999, Math.max(0, +exp || 0) / was) * now);
export function upgrade(old) {
  if (!old || !Object.keys(old).length || old.rate >= RATE) return old; const o = structuredClone(old), lv = Math.min(TUNE.maxLv, Math.max(1, Math.floor(+o.lv) || 1)); o.rate = RATE;
  o.exp = part(o.exp, OLD.need(lv), TUNE.need(lv)); if (o.prog && typeof o.prog === 'object') for (const j in JOBS) { const p = o.prog[j]; if (p && typeof p === 'object') { const l = Math.min(JOBS[j].max, Math.max(1, Math.floor(+p.lv) || 1)); p.exp = l >= JOBS[j].max ? 0 : part(p.exp, OLD.job(j, l), JOBS[j].need(l)); } }
  if (o.dex && typeof o.dex === 'object') for (const k in CARDS) { const d = o.dex[k], max = rateOf(k)[1], was = Object.keys(OLD.card).find(x => OLD.card[x] === max); if (d && was) d.s = part(d.s, +was, max); } return o;
}
