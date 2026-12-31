// 目標的全部設定和規則：新手任務、每日目標、成就和稱號。要改內容、數量、獎勵，改這個檔案就好（這裡只有資料和規則，不碰畫面）
import { KINDS } from './config.js';
import { MATS, SLOTS, today } from './gear.js';
import { cardName, seen } from './cards.js';
import { trialView } from './jobs.js';

/* ========== 獎勵的寫法 ==========  mats 材料 { blade 煉刃石, plate 煉甲石 }，gear 裝備 { slot 部位, n 卡片格 }（等級照角色目前的），card 卡片 */
const sumDex = (g, f) => KINDS.reduce((n, K) => n + f(seen(g, K.img), K), 0);
const kills = s => sumDex(s.gear, d => d.k), top = s => s.gear.bag.reduce((n, p) => Math.max(n, p.r), 0), bosses = s => seen(s.gear, 'captain').k;

/* ========== 新手任務 ==========
   照順序一個一個來。now(s) = 目前的數量，need = 要多少；how = 怎麼做；open = 「去做」按鈕打開哪一頁（skill、gear），spot 是捲到附近的定點
   s = { lv, hero 職業進度, gear 背包, steps 計步器的總步數, f 目標的存檔 } */
export const TASKS = [
  { id: 'walk', name: '走 30 步', how: '按「開始走路」，拿著手機走。走路時會自動戰鬥。', need: 30, now: s => s.f.n.steps, gift: { mats: { plate: 2 } } },
  { id: 'kill', name: '打倒 10 隻怪', how: '走路怪物才會出現，走越快出越多。', need: 10, now: kills, gift: { mats: { blade: 2 } } },
  { id: 'learn', name: '學會 1 個技能', how: '職業升級會拿到技能點，到「技能」按 ＋。', need: 1, now: s => Object.values(s.hero.sk).some(v => v > 0) ? 1 : 0, open: 'skill', gift: { mats: { blade: 3 } } },
  { id: 'refine', name: '把一件裝備強化到 +3', how: '到「裝備」點一件，再按「強化」。+7 以前一定成功。', need: 3, now: top, open: 'gear', gift: { mats: { plate: 4 } } },
  { id: 'lv3', name: '角色升到 3 級', how: '邊走邊打怪，經驗滿了就升級。', need: 3, now: s => s.lv, gift: { gear: { slot: 'armor', n: 1 }, card: 'slime' } },
  { id: 'card', name: '插上 1 張卡片', how: '到「裝備」點有 ◇ 的那件，再按「插卡」。', need: 1, now: s => s.gear.bag.some(p => p.c.length) ? 1 : 0, open: 'gear', gift: { mats: { plate: 3 } } },
  { id: 'spot', name: '走到任何一個定點', how: '小地圖上的黃點就是。下面「附近的定點」有距離。', need: 1, now: s => s.f.n.spots, open: 'spot', gift: { gear: { slot: 'head', n: 1 } } },
  { id: 'lv5', name: '角色升到 5 級', how: '等級越高，會遇到新的怪。', need: 5, now: s => s.lv, gift: { mats: { blade: 2, plate: 3 } } },
  { id: 'job10', name: '旅人職業升到 10 級', how: '每打倒一隻怪給 1 點職業經驗。滿 10 級就能接轉職任務。', need: 10, now: s => s.hero.job === 'novice' ? s.hero.prog.novice.lv : 10, gift: { mats: { blade: 3, plate: 3 } } },
  { id: 'change', name: '轉職', how: '做完轉職任務，再到「技能」轉職。', need: 1, now: s => s.hero.job === 'novice' ? 0 : 1, open: 'skill', gift: { gear: { slot: 'weapon', n: 1 } } },
  { id: 'dungeon', name: '完成 1 次副本', how: '走到「副本」定點，站好再按「挑戰」。', need: 1, now: s => s.f.n.dungeon, open: 'spot', gift: { mats: { blade: 2, plate: 4 } } },
  { id: 'boss', name: '打倒 1 次王', how: '走到「王出現」定點，站好再按「挑戰」。', need: 1, now: bosses, open: 'spot', gift: { mats: { blade: 4, plate: 4 } } },
  { id: 'lv10', name: '角色升到 10 級', how: '等級越高，攻擊和體力越高，也會遇到新的怪。', need: 10, now: s => s.lv, gift: { gear: { slot: 'weapon', n: 1 } } },
];

/* ========== 每日目標 ==========  手機的日期換天就重來，漏掉不處罰。三個都完成再給 ALL */
export const DAILY = [
  { id: 'kills', name: '打倒 100 隻怪', need: 100, gift: { mats: { blade: 1 } } },
  { id: 'spots', name: '走到 1 個定點', need: 1, gift: { mats: { blade: 1, plate: 1 } } },
  { id: 'steps', name: '走 2,000 步', need: 2000, gift: { mats: { plate: 2 } } },
];
export const ALL = { mats: { blade: 1, plate: 1 } };
/* 走路印章：每天走滿步數蓋 1 個，集滿 of 個送一次。不用連續，中間休息也不會歸零 */
export const STAMP = { of: 7, gift: { gear: { slot: 'weapon', n: 2 }, mats: { blade: 3, plate: 3 } } };

/* ========== 成就 ==========  at = 每一階要多少，title = 那一階的稱號。第 n 階送 n 顆煉刃石和 n 顆煉甲石 */
export const FEATS = [
  { id: 'steps', name: '累計步數', unit: '步', now: s => s.steps, at: [1000, 5000, 20000, 50000, 100000, 300000], title: ['散步者', '健行者', '遠行者', '長征者', '踏遍街巷', '走不停的人'] },
  { id: 'kills', name: '打倒怪物', unit: '隻', now: kills, at: [50, 300, 1000, 3000, 10000], title: ['見習獵人', '街道獵人', '老練獵人', '千怪斬', '萬怪斬'] },
  { id: 'kinds', name: '遇過的怪物', unit: '種', now: s => sumDex(s.gear, d => d.k ? 1 : 0), at: [3, 6, 10, 16], title: ['好奇的人', '觀察家', '怪物通', '怪物博士'] },
  { id: 'cards', name: '收集卡片', unit: '種', now: s => sumDex(s.gear, d => d.n ? 1 : 0), at: [3, 8, 16], title: ['卡片新手', '卡片玩家', '卡片大師'] },
  { id: 'boss', name: '打倒王', unit: '次', now: bosses, at: [1, 5, 20, 50], title: ['初戰告捷', '隊長剋星', '王者獵人', '不敗戰士'] },
  { id: 'dungeon', name: '完成副本', unit: '次', now: s => s.f.n.dungeon, at: [1, 5, 20, 50], title: ['副本新兵', '副本常客', '副本專家', '副本之主'] },
  { id: 'spots', name: '走到定點', unit: '次', now: s => s.f.n.spots, at: [3, 10, 30, 100], title: ['街坊鄰居', '在地嚮導', '地圖達人', '活地圖'] },
  { id: 'refine', name: '最高強化', unit: '', plus: true, now: top, at: [5, 7, 10], title: ['鐵匠學徒', '鐵匠', '傳說鐵匠'] },
  { id: 'combo', name: '最高連擊', unit: '下', now: s => s.f.n.combo, at: [30, 100, 300], title: ['連擊好手', '停不下來', '狂風暴雨'] },
];
export const featGift = i => ({ mats: { blade: i + 1, plate: i + 1 } });

/* ---------- 存檔：feat = { task 做到第幾個, day 今天, stamp 印章總數, got 成就領到第幾階, title 稱號, n 累計 } ---------- */
const int = (v, b = 1e9) => Math.min(b, Math.max(0, Math.floor(+v) || 0)), newDay = d => ({ d, steps: 0, kills: 0, spots: 0, done: [], all: false });
export const titleOf = t => { const [id, i] = String(t || '').split(':'), F = FEATS.find(x => x.id === id); return F?.title[i] || ''; };
export function restore(old, d = today()) { // old = 整份存檔。以前沒有這個欄位的人，用舊進度推算
  const o = old?.feat, f = { task: 0, day: newDay(d), stamp: 0, got: Object.fromEntries(FEATS.map(F => [F.id, 0])), title: '', n: { steps: 0, spots: 0, dungeon: 0, combo: 0 } };
  if (!o || typeof o !== 'object') { const dex = Object.values(old?.dex || {}); f.n.steps = Math.max(int(old?.steps), dex.length ? 30 : 0); f.n.spots = (old?.job && old.job !== 'novice') || old?.pass || old?.dex?.captain ? 1 : 0; return f; }
  f.task = int(o.task, TASKS.length); f.stamp = int(o.stamp); for (const k in f.n) f.n[k] = int(o.n?.[k]); for (const F of FEATS) f.got[F.id] = int(o.got?.[F.id], F.at.length); if (titleOf(o.title)) f.title = o.title;
  if (o.day?.d === d) f.day = { d, steps: int(o.day.steps), kills: int(o.day.kills), spots: int(o.day.spots), done: DAILY.map(x => x.id).filter(x => o.day.done?.includes?.(x)), all: !!o.day.all }; return f;
}
export function rollDay(f, d = today()) { if (f.day.d === d) return false; f.day = newDay(d); return true; }
export function count(f, k, n = 1) { if (k in f.n) f.n[k] += n; if (k in f.day) f.day[k] += n; } // steps、kills、spots、dungeon

/* ---------- 檢查有沒有完成 ----------  回傳這次完成的：[{ kind, name, gift, title }]，並記下已經領過 */
export function check(s) {
  const f = s.f, out = []; for (let T; (T = TASKS[f.task]) && T.now(s) >= T.need;) { f.task++; out.push({ kind: 'task', name: T.name, gift: T.gift }); }
  for (const D of DAILY) if (!f.day.done.includes(D.id) && f.day[D.id] >= D.need) { f.day.done.push(D.id); out.push({ kind: 'day', name: D.name, gift: D.gift }); if (D.id === 'steps' && ++f.stamp % STAMP.of === 0) out.push({ kind: 'stamp', name: `集滿 ${STAMP.of} 個走路印章`, gift: STAMP.gift }); }
  if (!f.day.all && f.day.done.length === DAILY.length) { f.day.all = true; out.push({ kind: 'day', name: '今天的目標全部完成', gift: ALL }); }
  for (const F of FEATS) for (let i; (i = f.got[F.id]) < F.at.length && F.now(s) >= F.at[i];) { f.got[F.id] = i + 1; const t = `${F.id}:${i}`; f.title ||= t; out.push({ kind: 'feat', name: `${F.name} ${featAt(F, i)}`, gift: featGift(i), title: F.title[i] }); }
  return out;
}
const num = n => Math.floor(n).toLocaleString('en-US'); export { num };
export const featAt = (F, i) => F.plus ? '+' + F.at[i] : `${num(F.at[i])} ${F.unit}`;
/* ---------- 畫面左邊要顯示的下一個目標 ----------  能轉職時先顯示轉職任務（內容在 jobs.js），再來是新手任務；做完後換成今天最接近完成的；今天也做完了，就換最接近的成就 */
export function next(s) {
  const f = s.f, T = TASKS[f.task], near = l => l.sort((a, b) => b.now / b.need - a.now / a.need)[0]; const J = trialView(s.hero); if (J) return J; if (T) return { tag: `新手任務 ${f.task + 1} / ${TASKS.length}`, name: T.name, how: T.how, open: T.open, now: Math.min(T.now(s), T.need), need: T.need, gift: T.gift };
  return near(DAILY.filter(D => !f.day.done.includes(D.id)).map(D => ({ tag: '今日目標', name: D.name, now: f.day[D.id], need: D.need, gift: D.gift })))
    || near(FEATS.filter(F => (f.got[F.id]) < F.at.length).map(F => { const i = f.got[F.id]; return { tag: '成就', name: `${F.name} ${featAt(F, i)}`, now: F.now(s), need: F.at[i], gift: featGift(i) }; }));
}
export const giftText = g => [...Object.entries(g.mats || {}).map(([k, n]) => `${MATS[k].name} ×${n}`), ...(g.gear ? [`${SLOTS[g.gear.slot].name}${g.gear.n ? '（有卡片格）' : ''}`] : []), ...(g.card ? [cardName(g.card)] : [])].join('、');
