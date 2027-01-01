// 目標的全部設定和規則：新手任務、每日目標、成就和稱號。要改內容、數量、獎勵，改這個檔案就好（這裡只有資料和規則，不碰畫面）
import { KINDS } from './config.js';
import { MATS, SLOTS, today } from './gear.js';
import { KINGS, bossKills, cardName, seen } from './cards.js';
import { SKILLS, JOBS, root, isSecond, trialView } from './jobs.js';

/* ========== 獎勵的寫法 ==========  mats 材料 { blade 煉刃石, plate 煉甲石 }，gear 裝備 { slot 部位, n 卡片格 }（等級照角色目前的），card 卡片，xp 經驗：抵打倒幾隻怪（職業經驗 +xp，角色經驗 +xp × 10） */
const sumDex = (g, f) => KINDS.reduce((n, K) => n + f(seen(g, K.img), K), 0);
const kills = s => sumDex(s.gear, d => d.k), top = s => s.gear.bag.reduce((n, p) => Math.max(n, p.r), 0), bosses = s => bossKills(s.gear);

const novice = s => s.hero.job === 'novice' ? s.hero.prog.novice.lv : 10, knows = (s, type) => Object.keys(SKILLS).some(k => SKILLS[k].type === type && s.hero.sk[k] > 0) ? 1 : 0;
/* ========== 新手任務 ==========
   照順序一個一個來；做過的用 id 記，所以可以改順序或在中間加新的。now(s) = 目前的數量，need = 要多少；how = 怎麼做；open = 「去做」按鈕打開哪一頁（skill、gear），spot 是捲到附近的定點
   s = { lv, hero 職業進度, gear 背包, steps 計步器的總步數, f 目標的存檔 } */
export const TASKS = [
  { id: 'walk', name: '走 30 步', how: '按「開始走路」，拿著手機走。走路時會自動戰鬥。', need: 30, now: s => s.f.n.steps, gift: { mats: { plate: 2 } } },
  { id: 'kill', name: '打倒 10 隻怪', how: '走路怪物才會出現，走越快出越多。', need: 10, now: kills, gift: { mats: { blade: 2 } } },
  { id: 'refine', name: '把一件裝備強化到 +3', how: '到「裝備」點一件，再按「強化」。+7 以前一定成功。', need: 3, now: top, open: 'gear', gift: { xp: 20, mats: { plate: 4 } } },
  { id: 'learn', name: '學會 1 個技能', how: '職業升級會拿到技能點，到「技能」按 ＋。', need: 1, now: s => Object.values(s.hero.sk).some(v => v > 0) ? 1 : 0, open: 'skill', gift: { xp: 20, mats: { blade: 3 } } },
  { id: 'lv3', name: '角色升到 3 級', how: '邊走邊打怪，經驗滿了就升級。', need: 3, now: s => s.lv, gift: { xp: 30, gear: { slot: 'armor', n: 1 }, card: 'slime' } },
  { id: 'card', name: '插上 1 張卡片', how: '到「裝備」點有 ◇ 的那件，再按「插卡」。', need: 1, now: s => s.gear.bag.some(p => p.c.length) ? 1 : 0, open: 'gear', gift: { xp: 30, mats: { plate: 3 } } },
  { id: 'spot', name: '走到任何一個定點', how: '小地圖上的黃點就是。下面「附近的定點」有距離。', need: 1, now: s => s.f.n.spots, open: 'spot', gift: { xp: 40, gear: { slot: 'head', n: 1 } } },
  { id: 'lv5', name: '角色升到 5 級', how: '等級越高，會遇到新的怪。', need: 5, now: s => s.lv, gift: { xp: 40, mats: { blade: 2, plate: 3 } } },
  { id: 'dungeon', name: '完成 1 次副本', how: '走到「副本」定點，站好再按「挑戰」。', need: 1, now: s => s.f.n.dungeon, open: 'spot', gift: { xp: 60, mats: { blade: 2, plate: 4 } } },
  { id: 'boss', name: '打倒 1 次王', how: '走到「王出現」定點，站好再按「挑戰」。', need: 1, now: bosses, open: 'spot', gift: { xp: 60, mats: { blade: 4, plate: 4 } } },
  { id: 'job5', name: '旅人職業升到 5 級', how: '打怪、每日目標、副本和王都會給職業經驗。', need: 5, now: novice, gift: { xp: 60, mats: { blade: 3, plate: 3 } } },
  { id: 'daily', name: '完成 3 次今天的全部目標', how: '每天三個小目標都做完算一次，不用連續。', need: 3, now: s => s.f.n.full, gift: { xp: 120, gear: { slot: 'cloak', n: 1 } } },
  { id: 'lv10', name: '角色升到 10 級', how: '等級越高，攻擊和體力越高，也會遇到新的怪。', need: 10, now: s => s.lv, gift: { xp: 80, gear: { slot: 'shoes', n: 1 } } },
  { id: 'job10', name: '旅人職業升到 10 級', how: '滿 10 級就能接轉職任務。每日目標、副本和王給的經驗很多。', need: 10, now: novice, gift: { mats: { blade: 3, plate: 3 } } },
  { id: 'change', name: '轉職', how: '做完轉職任務，再到「技能」轉職。', need: 1, now: s => s.hero.job === 'novice' ? 0 : 1, open: 'skill', gift: { xp: 100, gear: { slot: 'weapon', n: 1 } } },
  { id: 'active', name: '學會 1 個主動技能', how: '新職業有自己的技能點，到「技能」按 ＋。', need: 1, now: s => knows(s, 'active'), open: 'skill', gift: { xp: 100, mats: { blade: 4, plate: 4 } } },
  { id: 'ult', name: '學會大招', how: '「技能」裡會寫要先學什麼。', need: 1, now: s => knows(s, 'ult'), open: 'skill', gift: { xp: 200, gear: { slot: 'weapon', n: 2 } } },
  { id: 'lv20', name: '角色升到 20 級', how: '20 級可以穿灰狼裝備。', need: 20, now: s => s.lv, gift: { xp: 300, gear: { slot: 'armor', n: 1 }, mats: { blade: 5, plate: 5 } } },
];

/* ========== 每日目標 ==========  手機的日期換天就重來，漏掉不處罰。前三個都完成再給 ALL；more 是走得多的人的加碼，不算在三個裡。of = 看哪個數字（沒寫就是 id） */
export const DAILY = [
  { id: 'kills', name: '打倒 100 隻怪', need: 100, gift: { xp: 40, mats: { blade: 1 } } },
  { id: 'spots', name: '走到 1 個定點', need: 1, gift: { xp: 40, mats: { blade: 1, plate: 1 } } },
  { id: 'steps', name: '走 2,000 步', need: 2000, gift: { xp: 40, mats: { plate: 2 } } },
  { id: 's5000', of: 'steps', more: true, name: '走 5,000 步', need: 5000, gift: { xp: 80, mats: { plate: 1 } } },
  { id: 's10000', of: 'steps', more: true, name: '走 10,000 步', need: 10000, gift: { xp: 120, mats: { blade: 1, plate: 1 } } },
];
export const ALL = { xp: 80, mats: { blade: 1, plate: 1 } };
export const BASE = DAILY.filter(D => !D.more), dayNow = (f, D) => f.day[D.of || D.id];
/* 走路印章：每天走滿步數蓋 1 個，集滿 of 個送一次。不用連續，中間休息也不會歸零 */
export const STAMP = { of: 7, gift: { xp: 300, gear: { slot: 'weapon', n: 2 }, mats: { blade: 3, plate: 3 } } };

/* ========== 每週挑戰 ==========  每週一重新開始，三個都完成再給 all。steps 每週一樣；wanted 通緝一種你這個等級打得到的怪；extra 每週輪流一種。gift 兩週輪一次部位 */
export const WEEK = {
  steps: { id: 'steps', name: '這週走 40,000 步', need: 40000, how: '分幾天走都可以。', gift: { xp: 200, mats: { blade: 2, plate: 2 } } },
  wanted: { id: 'wanted', need: 150, far: 12, how: '路上和副本都算。到「裝備」的「卡片圖鑑」可以讓副本只出牠。', gift: { xp: 120, mats: { blade: 2, plate: 2 } } },
  extra: [
    { id: 'elite', name: '打倒 15 隻菁英怪', need: 15, how: '路上會出現體型比較大、有光環的怪。', from: 5 }, { id: 'boss', name: '打倒 5 次王', need: 5, how: '走到「王出現」定點，或用走路存的步數召喚。' },
    { id: 'chest', name: '打開 12 個寶箱', need: 12, how: '走路時路邊會出現，走過去就打開。' }, { id: 'dungeon', name: '完成 5 次副本', need: 5, how: '走到「副本」定點，或用走路存的步數召喚。' },
  ].map(x => ({ ...x, gift: { xp: 120, mats: { blade: 2, plate: 2 } } })),
  all: n => ({ xp: 300, gear: { slot: ['weapon', 'armor', 'charm', 'cloak', 'head', 'shoes'][n % 6], n: 2 }, mats: { blade: 5, plate: 5 } }),
};
export function weekOf(d) { const t = new Date(...String(d).split('-').map((v, i) => i === 1 ? v - 1 : +v)); if (Number.isNaN(+t) || String(d).split('-').length !== 3) return String(d); t.setDate(t.getDate() - (t.getDay() + 6) % 7); return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`; } // 那一週的星期一
const weekNo = w => { const [y, m, d] = w.split('-'), t = Date.UTC(y, m - 1, d); return Number.isNaN(t) ? 0 : Math.round(t / 6048e5); };
function newWeek(w, lv) { const L = KINDS.filter(K => !K.boss && K.lv <= lv && K.lv >= Math.min(lv, 72) - WEEK.wanted.far), n = weekNo(w), E = WEEK.extra.filter(x => !x.from || lv >= x.from); return { w, want: (L.length ? L : [KINDS[0]])[(n * 7 + 3) % (L.length || 1)].img, extra: E[n % E.length].id, steps: 0, wanted: 0, elite: 0, boss: 0, chest: 0, dungeon: 0, done: [], all: false }; }
export const weekList = f => f.week ? [WEEK.steps, { ...WEEK.wanted, name: `通緝：打倒 ${WEEK.wanted.need} 隻${KINDS.find(K => K.img === f.week.want).name}` }, WEEK.extra.find(x => x.id === f.week.extra)] : [];
export const weekGift = f => WEEK.all(weekNo(f.week.w));
export function hunted(f, k) { if (!f.week) return; if (k === f.week.want) f.week.wanted++; if (KINDS.find(K => K.img === k)?.boss) f.week.boss++; } // 打倒一隻怪

/* ========== 成就 ==========  at = 每一階要多少，title = 那一階的稱號。第 n 階送 n 顆煉刃石和 n 顆煉甲石 */
export const FEATS = [
  { id: 'steps', name: '累計步數', unit: '步', now: s => s.steps, at: [1000, 5000, 20000, 50000, 100000, 300000, 600000, 1000000], title: ['散步者', '健行者', '遠行者', '長征者', '踏遍街巷', '走不停的人', '萬里旅人', '百萬步傳說'] },
  { id: 'kills', name: '打倒怪物', unit: '隻', now: kills, at: [50, 300, 1000, 3000, 10000, 30000, 60000], title: ['見習獵人', '街道獵人', '老練獵人', '千怪斬', '萬怪斬', '三萬斬', '無盡斬'] },
  { id: 'lv', name: '角色等級', unit: '級', now: s => s.lv, at: [10, 15, 20, 25, 30, 35, 40, 50, 60, 80, 99], title: ['初出茅廬', '小有名氣', '身經百戰', '獨當一面', '名震一方', '一代高手', '頂尖強者', '超凡強者', '街頭英雄', '英雄之王', '活傳說'] },
  { id: 'job', name: '一轉職業等級', unit: '級', now: s => s.hero.job === 'novice' ? 0 : s.hero.prog[root(s.hero.job)].lv, at: [5, 10, 15, 20, 25, 30, 35, 40], title: ['職業新人', '職業好手', '熟練好手', '職業老手', '職業菁英', '職業高手', '職業大師', '登峰造極'] },
  { id: 'job2', name: '二轉職業等級', unit: '級', now: s => Math.max(0, ...Object.keys(JOBS).filter(isSecond).map(j => s.hero.prog[j]?.lv || 0)), at: [1, 10, 20, 30, 40], title: ['二轉達成', '進階好手', '進階高手', '進階大師', '獨步天下'] },
  { id: 'kinds', name: '遇過的怪物', unit: '種', now: s => sumDex(s.gear, d => d.k ? 1 : 0), at: [3, 6, 10, 16, 20, 24, 26], title: ['好奇的人', '觀察家', '怪物通', '怪物博士', '怪物學者', '圖鑑之主', '萬怪全書'] },
  { id: 'cards', name: '收集卡片', unit: '種', now: s => sumDex(s.gear, d => d.n ? 1 : 0), at: [3, 8, 16, 24, 26], title: ['卡片新手', '卡片玩家', '卡片大師', '卡片之王', '全卡收藏家'] },
  { id: 'boss', name: '打倒王', unit: '次', now: bosses, at: [1, 5, 20, 50], title: ['初戰告捷', '隊長剋星', '王者獵人', '不敗戰士'] },
  { id: 'kings', name: '打倒過的王', unit: '種', now: s => KINGS.filter(K => seen(s.gear, K.img).k).length, at: [2, 3, 4], title: ['挑戰者', '王者剋星', '四王征服者'] },
  { id: 'frost', name: '打倒霜翼龍王', unit: '次', now: s => seen(s.gear, 'frostking').k, at: [1, 10, 30], title: ['屠龍者', '龍之剋星', '冰原霸主'] },
  { id: 'dungeon', name: '完成副本', unit: '次', now: s => s.f.n.dungeon, at: [1, 5, 20, 50], title: ['副本新兵', '副本常客', '副本專家', '副本之主'] },
  { id: 'elite', name: '打倒菁英怪', unit: '隻', now: s => s.f.n.elite, at: [1, 10, 50, 200], title: ['菁英獵手', '菁英剋星', '硬骨頭專家', '菁英終結者'] },
  { id: 'chest', name: '打開寶箱', unit: '個', now: s => s.f.n.chest, at: [1, 10, 50, 200], title: ['尋寶新手', '尋寶人', '寶箱鑑定師', '寶藏之王'] },
  { id: 'weeks', name: '完成每週挑戰', unit: '週', now: s => s.f.n.weeks, at: [1, 4, 12, 26, 52], title: ['有始有終', '月月達標', '一季不輟', '半年行者', '全年無休'] },
  { id: 'spots', name: '走到定點', unit: '次', now: s => s.f.n.spots, at: [3, 10, 30, 100, 300], title: ['街坊鄰居', '在地嚮導', '地圖達人', '活地圖', '街道之王'] },
  { id: 'refine', name: '最高強化', unit: '', plus: true, now: top, at: [5, 7, 10], title: ['鐵匠學徒', '鐵匠', '傳說鐵匠'] },
  { id: 'combo', name: '最高連擊', unit: '下', now: s => s.f.n.combo, at: [30, 100, 300], title: ['連擊好手', '停不下來', '狂風暴雨'] },
];
export const featGift = i => ({ mats: { blade: i + 1, plate: i + 1 } });

/* ---------- 存檔：feat = { did 做過的新手任務 [id], task 現在是第幾個, day 今天, stamp 印章總數, got 成就領到第幾階, title 稱號, n 累計 } ---------- */
const OLD = ['walk', 'kill', 'learn', 'refine', 'lv3', 'card', 'spot', 'lv5', 'job10', 'change', 'dungeon', 'boss', 'lv10'] /* o 版以前只記做到第幾個，照這個順序換算 */, int = (v, b = 1e9) => Math.min(b, Math.max(0, Math.floor(+v) || 0)), newDay = d => ({ d, steps: 0, kills: 0, spots: 0, done: [], all: false });
export const titleOf = t => { const [id, i] = String(t || '').split(':'), F = FEATS.find(x => x.id === id); return F?.title[i] || ''; };
export function restore(old, d = today()) { // old = 整份存檔。以前沒有這個欄位的人，用舊進度推算
  const o = old?.feat, f = { did: [], task: 0, day: newDay(d), stamp: 0, got: Object.fromEntries(FEATS.map(F => [F.id, 0])), title: '', n: { steps: 0, spots: 0, dungeon: 0, combo: 0, full: 0, elite: 0, chest: 0, weeks: 0 }, week: null };
  if (!o || typeof o !== 'object') { const dex = Object.values(old?.dex || {}); f.n.steps = Math.max(int(old?.steps), dex.length ? 30 : 0); f.n.spots = (old?.job && old.job !== 'novice') || old?.pass || old?.dex?.captain ? 1 : 0; return f; }
  f.did = Array.isArray(o.did) ? TASKS.map(T => T.id).filter(k => o.did.includes(k)) : OLD.slice(0, int(o.task, OLD.length)); seek(f); f.stamp = int(o.stamp); for (const k in f.n) f.n[k] = int(o.n?.[k]); for (const F of FEATS) f.got[F.id] = int(o.got?.[F.id], F.at.length); if (titleOf(o.title)) f.title = o.title;
  const q = o.week; if (q && typeof q === 'object' && q.w === weekOf(d) && KINDS.some(K => !K.boss && K.img === q.want) && WEEK.extra.some(x => x.id === q.extra)) f.week = { w: q.w, want: q.want, extra: q.extra, ...Object.fromEntries(['steps', 'wanted', 'elite', 'boss', 'chest', 'dungeon'].map(k => [k, int(q[k])])), done: ['steps', 'wanted', q.extra].filter(x => q.done?.includes?.(x)), all: !!q.all };
  if (o.day?.d === d) f.day = { d, steps: int(o.day.steps), kills: int(o.day.kills), spots: int(o.day.spots), done: DAILY.map(x => x.id).filter(x => o.day.done?.includes?.(x)), all: !!o.day.all }; return f;
}
const seek = f => { const i = TASKS.findIndex(T => !f.did.includes(T.id)); f.task = i < 0 ? TASKS.length : i; }; // 第一個還沒做的
export function rollDay(f, d = today()) { if (f.day.d === d) return false; f.day = newDay(d); return true; }
export function count(f, k, n = 1) { if (k in f.n) f.n[k] += n; if (k in f.day) f.day[k] += n; if (f.week && k in f.week) f.week[k] += n; } // steps、kills、spots、dungeon

/* ---------- 檢查有沒有完成 ----------  回傳這次完成的：[{ kind, name, gift, title }]，並記下已經領過 */
export function check(s) {
  const f = s.f, out = []; for (let T; (T = TASKS[f.task]) && T.now(s) >= T.need;) { f.did.push(T.id); seek(f); out.push({ kind: 'task', name: T.name, gift: T.gift }); }
  for (const D of DAILY) if (!f.day.done.includes(D.id) && dayNow(f, D) >= D.need) { f.day.done.push(D.id); out.push({ kind: 'day', name: D.name, gift: D.gift }); if (D.id === 'steps' && ++f.stamp % STAMP.of === 0) out.push({ kind: 'stamp', name: `集滿 ${STAMP.of} 個走路印章`, gift: STAMP.gift }); }
  if (!f.day.all && BASE.every(D => f.day.done.includes(D.id))) { f.day.all = true; f.n.full++; out.push({ kind: 'day', name: '今天的目標全部完成', gift: ALL }); }
  const w = weekOf(f.day.d); if (f.week?.w !== w) f.week = newWeek(w, s.lv);
  for (const x of weekList(f)) if (!f.week.done.includes(x.id) && f.week[x.id] >= x.need) { f.week.done.push(x.id); out.push({ kind: 'week', name: x.name, gift: x.gift }); }
  if (!f.week.all && f.week.done.length === 3) { f.week.all = true; f.n.weeks++; out.push({ kind: 'week', name: '三個都完成', gift: weekGift(f) }); }
  for (const F of FEATS) for (let i; (i = f.got[F.id]) < F.at.length && F.now(s) >= F.at[i];) { f.got[F.id] = i + 1; const t = `${F.id}:${i}`; f.title ||= t; out.push({ kind: 'feat', name: `${F.name} ${featAt(F, i)}`, gift: featGift(i), title: F.title[i] }); }
  return out;
}
const num = n => Math.floor(n).toLocaleString('en-US'); export { num };
export const featAt = (F, i) => F.plus ? '+' + F.at[i] : `${num(F.at[i])} ${F.unit}`;
/* ---------- 畫面左邊要顯示的下一個目標 ----------  能轉職時先顯示轉職任務（內容在 jobs.js；二轉任務要做好幾天，今天的三個目標做完才換它），再來是新手任務；做完後換成今天最接近完成的；今天也做完了，就換最接近的成就 */
export function next(s) {
  const f = s.f, T = TASKS[f.task], near = l => l.sort((a, b) => b.now / b.need - a.now / a.need)[0]; const J = trialView(s.hero), long = J && s.hero.trial && isSecond(s.hero.trial.to) && !s.hero.pass; if (J && !(long && !f.day.all)) return J; if (T) return { tag: `新手任務 ${f.task + 1} / ${TASKS.length}`, name: T.name, how: T.how, open: T.open, now: Math.min(T.now(s), T.need), need: T.need, gift: T.gift };
  return near(DAILY.filter(D => !f.day.done.includes(D.id)).map(D => ({ tag: '今日目標', name: D.name, now: dayNow(f, D), need: D.need, gift: D.gift })))
    || near(weekList(f).filter(x => !f.week.done.includes(x.id)).map(x => ({ tag: '本週挑戰', name: x.name, now: f.week[x.id], need: x.need, gift: x.gift })))
    || near(FEATS.filter(F => (f.got[F.id]) < F.at.length).map(F => { const i = f.got[F.id]; return { tag: '成就', name: `${F.name} ${featAt(F, i)}`, now: F.now(s), need: F.at[i], gift: featGift(i) }; }));
}
export const xpOf = g => g.xp ? { exp: g.xp * 10, job: g.xp } : null, xpText = g => g.xp ? [`經驗 +${num(g.xp * 10)}`, `職業經驗 +${num(g.xp)}`] : [];
export const giftText = g => [...xpText(g), ...Object.entries(g.mats || {}).map(([k, n]) => `${MATS[k].name} ×${n}`), ...(g.gear ? [`${SLOTS[g.gear.slot].name}${g.gear.n ? '（有卡片格）' : ''}`] : []), ...(g.card ? [cardName(g.card)] : [])].join('、');
