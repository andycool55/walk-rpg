// 職業和技能的全部設定：要改名稱、數值、升級速度，改這個檔案就好（這裡只有資料和規則，不碰畫面）
import { TUNE } from './config.js';
import { JOBS2, SKILLS2, TRIAL2, NEED2 } from './jobs2.js';
const C = TUNE.combo;

/* ========== 職業 ==========
   max = 職業等級上限；need(L) = 從 L 級升下一級要多少職業經驗；layers = 三層圖；combo = 普通攻擊
   magic = 全部傷害都算法術（沒寫就是物理）
   skills 的前三個主動技能依序放在三個按鈕上，自動戰鬥也會用。keep = 自動戰鬥時和怪保持的距離 */
const FIRST_NEED = l => Math.round(65 + 55 * l + 1.43 * l * l); // 一轉三個職業共用
export const JOBS = {
  novice: { name: '旅人', tag: '初心者', max: 10, need: l => 25 * l * l + 95 * l - 60, layers: { body: 'novice_body', head: 'novice_head', weapon: 'novice_weapon' }, keep: 1.8, about: '剛出門的新手，先把基本功練好。',
    combo: [{ ...C[0], range: 2.4 }, { ...C[1], range: 2.4 }], skills: ['n_combo', 'n_body', 'n_aid'] },
  sword: { name: '劍行者', tag: '劍士', max: 40, need: FIRST_NEED, layers: { body: 'hero_body', head: 'hero_head', weapon: 'hero_sword' }, keep: 2.1, about: '近身四連擊，體力多，最穩定。',
    combo: C, skills: ['s_heavy', 's_spin', 's_dash', 's_master', 's_body', 's_march', 's_ult'] },
  thief: { name: '影行者', tag: '盜賊', max: 40, need: FIRST_NEED, layers: { body: 'thief_body', head: 'thief_head', weapon: 'thief_weapon' }, keep: 1.8, about: '雙匕首出手快，會閃避、會下毒。',
    combo: [ // 每下比劍士輕，但是快很多
      { anim: 'atk1', ms: [36, 32, 30, 40, 40, 45, 90], range: 2.3, arc: 1.4, dmg: .72, knock: 2.6, pop: 0, stop: .035, shake: .14, tilt: .3, dir: 1, end: .1 },
      { anim: 'atk2', ms: [36, 32, 30, 40, 40, 45, 90], range: 2.4, arc: 1.7, dmg: .78, knock: 2.6, pop: 0, stop: .035, shake: .15, tilt: -.2, dir: -1, end: .1 },
      { anim: 'atk3', ms: [36, 32, 30, 40, 40, 45, 90], range: 2.5, arc: 1.2, dmg: .85, knock: 3, pop: 0, stop: .04, shake: .16, tilt: 0, dir: 1, end: .1 },
      { anim: 'atk4', ms: [45, 40, 38, 36, 45, 50, 60, 110], range: 2.6, arc: 1.8, dmg: 1.5, knock: 6, pop: 3, stop: .08, shake: .3, tilt: .4, dir: -1, end: .2 }],
    skills: ['t_blink', 't_poison', 't_knife', 't_double', 't_dodge', 't_light', 't_ult'] },
  mage: { name: '術行者', tag: '法師', magic: true, max: 40, need: FIRST_NEED, layers: { body: 'mage_body', head: 'mage_head', weapon: 'mage_weapon' }, keep: 5.6, about: '遠遠地放魔法，打一群最快，但體力少。', hp: .8,
    combo: [{ anim: 'atk1', ms: [55, 55, 55, 60, 60, 70, 100], bolt: true, range: 7.5, dmg: 1.1, end: .2 }], skills: ['m_fire', 'm_ice', 'm_bolt', 'm_master', 'm_guard', 'm_calm', 'm_ult'] },
};
for (const j in JOBS2) JOBS[j] = { ...JOBS[JOBS2[j].from], hp: 1, max: 40, need: NEED2, ...JOBS2[j] }; // 二轉：沒寫的都沿用一轉
export const FIRST = ['sword', 'thief', 'mage']; // 旅人可以轉的職業
export const isSecond = j => !!JOBS[j]?.from, root = j => JOBS[j].from || j, routes = j => Object.keys(JOBS2).filter(k => JOBS2[k].from === root(j) && JOBS2[k].open); // root：二轉是從哪個一轉來的（裝備、武器看這個）；routes：可以走的二轉路線
export const JOB_EXP = { kill: 1, boss: 90, dungeon: 60, treasure: 30 }; // 職業經驗從哪裡來。王和副本的加成每天各前 3 次（和必得獎勵一樣）；每日目標和任務給的寫在 goals.js 的 xp

/* ========== 技能 ==========
   v = [1 級的數值, 每升一級加多少]；type：active 主動、passive 被動、ult 大招
   req = 要先學到的技能等級（全部都要）；any = 其中一項達到就好；cd = 冷卻秒數；text 裡的 % 是顯示用 */
const pc = v => Math.round(v * 1000) / 10 + '%';
export const SKILLS = {
  n_combo: { name: '連擊練習', max: 5, type: 'passive', v: [.04, .04], text: v => `普通攻擊傷害 +${pc(v)}`, icon: 'sword' },
  n_body: { name: '旅行體力', max: 5, type: 'passive', v: [.02, .02], text: v => `最大體力 +${pc(v)}`, icon: 'heart' },
  n_aid: { name: '急救', max: 5, type: 'passive', v: [.14, .04], text: v => `體力低於 30% 時，自動回復 ${pc(v)}（60 秒一次）`, icon: 'cross' },

  s_heavy: { name: '重斬', max: 10, type: 'active', cd: 4, v: [2, .2], text: v => `用力劈下，傷害 ${pc(v)}`, icon: 'heavy', color: '#c8503a' },
  s_spin: { name: '旋風斬', max: 10, type: 'active', cd: 5, v: [.48, .03], req: { s_heavy: 3 }, text: v => `打周圍 10 下，每下 ${pc(v)}，最後再一記重擊`, icon: 'spin', color: '#3b7fd0' },
  s_dash: { name: '衝刺斬', max: 5, type: 'active', cd: 3, v: [1.3, .15], text: v => `向前衝，傷害 ${pc(v)}，停下時再一擊 ${Math.round(v * 68)}%`, icon: 'dash', color: '#3d9a6a' },
  s_master: { name: '劍術修練', max: 10, type: 'passive', v: [.02, .02], text: v => `所有傷害 +${pc(v)}`, icon: 'sword' },
  s_body: { name: '強健體魄', max: 10, type: 'passive', v: [.02, .02], text: v => `最大體力 +${pc(v)}`, icon: 'heart' },
  s_march: { name: '行軍步伐', max: 5, type: 'passive', v: [.005, .005], any: { s_body: 3, s_spin: 5 }, text: v => `每走 10 步回復體力 ${pc(v)}，戰鬥中也算`, icon: 'boot' },
  s_ult: { name: '裂地怒斬', max: 5, type: 'ult', v: [5, .5], req: { s_heavy: 5, s_spin: 5 }, text: v => `大範圍傷害 ${pc(v)}`, icon: 'ult' },

  t_blink: { name: '影襲', max: 10, type: 'active', cd: 4, v: [1.6, .2], text: v => `瞬間移到怪物背後，傷害 ${pc(v)}`, icon: 'blink', color: '#5a4a9a' },
  t_poison: { name: '淬毒刃', max: 10, type: 'active', cd: 6, v: [1.2, .1], req: { t_blink: 3 }, text: v => `傷害 ${pc(v)}，再中毒 5 秒，每秒 ${pc(poisonOf(v))}`, icon: 'poison', color: '#3f8a3c' },
  t_knife: { name: '飛刀', max: 5, type: 'active', cd: 5, v: [.8, .15], text: v => `射出 3 把飛刀，每把 ${pc(v)}`, icon: 'knife', color: '#2f8a92' },
  t_double: { name: '雙刃連擊', max: 10, type: 'passive', v: [.05, .05], text: v => `普通攻擊有 ${pc(v)} 機會多打一下`, icon: 'double' },
  t_dodge: { name: '靈巧閃避', max: 10, type: 'passive', v: [.03, .03], text: v => `${pc(v)} 機會閃開攻擊`, icon: 'feather' },
  t_light: { name: '輕身疾行', max: 5, type: 'passive', v: [.02, .02], req: { t_dodge: 3 }, text: v => `現實中快走時，爆擊機率 +${pc(v)}`, icon: 'boot' },
  t_ult: { name: '千影亂舞', max: 5, type: 'ult', v: [5, .5], req: { t_blink: 5, t_poison: 5 }, text: v => `連打周圍 8 下，合計 ${pc(v)}`, icon: 'flurry' },

  m_fire: { name: '火球', max: 10, type: 'active', cd: 4, v: [2, .2], text: v => `命中後爆炸，傷害 ${pc(v)}`, icon: 'fire', color: '#c8502a' },
  m_ice: { name: '冰錐', max: 10, type: 'active', cd: 5, v: [1.5, .15], text: v => `傷害 ${pc(v)}，怪物變慢 3 秒`, icon: 'ice', color: '#2f7fc0' },
  m_bolt: { name: '閃雷鏈', max: 10, type: 'active', cd: 6, v: [1.2, .15], req: { m_fire: 3 }, text: v => `連續電 3 隻怪，傷害 ${pc(v)}`, icon: 'bolt', color: '#7a5ac0' },
  m_master: { name: '魔力修練', max: 10, type: 'passive', v: [.02, .02], text: v => `所有傷害 +${pc(v)}`, icon: 'gem' },
  m_guard: { name: '魔力護罩', max: 5, type: 'passive', v: [.03, .03], req: { m_ice: 3 }, text: v => `受到的傷害 −${pc(v)}`, icon: 'shield' },
  m_calm: { name: '冥想步伐', max: 5, type: 'passive', v: [.02, .02], req: { m_master: 3 }, text: v => `現實中走路時，技能冷卻加快 ${pc(v)}`, icon: 'boot' },
  m_ult: { name: '隕火', max: 5, type: 'ult', v: [5, .5], req: { m_fire: 5, m_bolt: 5 }, text: v => `隕石砸下，大範圍傷害 ${pc(v)}`, icon: 'meteor' },
  ...SKILLS2,
};
export const poisonOf = v => .12 + (v - 1.2) * .2; // 淬毒刃：跟著技能等級從每秒 12% 到 30%
export const valueAt = (id, lv, k = 'v') => { const a = SKILLS[id][k]; return a && lv > 0 ? a[0] + a[1] * (lv - 1) : 0; }; // k = 'w' 是第二個數值
export const textAt = (id, lv) => SKILLS[id].text(valueAt(id, lv), valueAt(id, lv, 'w'));

/* ========== 轉職任務 ==========  旅人 10 級後在技能頁接。每個職業一件事，再加上「走到特殊事件定點」，順序不拘，都做完就能轉職
   kind：steps 走路（快慢都算）、fast 快走或跑步、spot 走到王或副本定點（到了就算，不用打）；need = 要多少 */
export const TRIALS = {
  sword: { name: '踏實的腳步', kind: 'steps', need: 600, text: '走 600 步，快慢都可以' },
  thief: { name: '輕快的腳步', kind: 'fast', need: 300, text: '快走或跑步 300 步' },
  mage: { name: '尋找魔力', kind: 'spot', need: 1, text: '走到「王出現」或「副本」定點，不用打' },
};
export const TEMPLE = '走到「特殊事件」定點';

/* 二轉任務：三關。第一關走路和第二關據點可以同時做，做完才開始第三關（jobs2.js 每個職業的 trial），最後走到「特殊事件」定點。一轉滿級才能轉
   存檔只記次數和日期，不記地點。SOLO = 第三關每種考題怎麼算：t.n 做了多少，t.k、t.got 今天做了多少（d 換天就重來），o = 發生了什麼 */
export const DAY_WALK = 8000;
const EVENTS = ['boss', 'dungeon', 'treasure'], once = (t, d) => { if (t.last !== d) { t.last = d; t.n++; } };
const SOLO = {
  dungeonDay: (t, o) => { if (o.win === 'dungeon') t.n = Math.max(t.n, ++t.k); }, // 同一天完成幾次副本
  bossClean: (t, o) => { if (o.win === 'boss' && o.clean) t.n++; }, // 沒倒下打贏王
  fastDay: (t, o) => { if (o.steps && o.fast) t.n = Math.max(t.n, t.k += o.steps); }, // 同一天快走幾步
  visits: (t, o) => { if (o.at) { t.n = Math.min(t.n + 1, 14); t.got[o.at]++; if (t.got.boss + t.got.dungeon + t.got.treasure >= 15 && EVENTS.every(e => t.got[e] >= 3)) t.n = 15; } }, // 走到定點幾次，三種都要
  ringDays: (t, o, d) => { if (o.at) { t.got[o.at] = 1; if (EVENTS.every(e => t.got[e])) once(t, d); } }, // 幾天把三種定點都走到
  walkDays: (t, o, d) => { if (o.steps && (t.k += o.steps) >= DAY_WALK) once(t, d); }, // 幾天各走滿 DAY_WALK 步
};
const DAILY_KIND = ['dungeonDay', 'fastDay', 'ringDays', 'walkDays'], zero = () => ({ boss: 0, dungeon: 0, treasure: 0 });
const newTrial2 = (to, t) => ({ to, steps: t?.steps || 0, boss: t?.boss || 0, dungeon: t?.dungeon || 0, n: 0, k: 0, d: '', last: '', got: zero(), at: false });
export const opened = t => t.steps >= TRIAL2.steps && t.boss >= TRIAL2.boss && t.dungeon >= TRIAL2.dungeon; // 前兩關做完，可以做專屬試煉
export { TRIAL2 };

/* ========== 進度 ==========  h = { job, prog: { 職業: { lv, exp } }, sk: { 技能: 等級 }, pass 可以轉職了, trial 轉職任務, load 帶的三個主動技能, ult 帶的大招（load、ult 二轉才有）, copy 浪跡客「偷師」選的招式 }
   一轉的 trial = { to 職業, n 做了多少, at 到過特殊事件 }；二轉的看 newTrial2 */
export const fresh = () => ({ job: 'novice', prog: { novice: { lv: 1, exp: 0 } }, sk: {}, pass: false, trial: null, load: null, ult: null, copy: null });
const int = (v, a, b) => Math.min(b, Math.max(a, Math.floor(+v) || 0));
export function restore(old) { // 讀存檔；怪怪的資料一律修正，點數不夠的技能清掉
  const h = fresh(); if (!old || !Object.hasOwn(JOBS, old.job)) return h; h.job = old.job; h.copy = COPY.includes(old.copy) ? old.copy : null; h.pass = !!old.pass;
  for (const j in JOBS) if (old.prog?.[j]) h.prog[j] = { lv: int(old.prog[j].lv, 1, JOBS[j].max), exp: Math.max(0, +old.prog[j].exp || 0) };
  for (const j of active(h)) if (j !== h.job) h.prog[j] = { lv: JOBS[j].max, exp: 0 }; h.prog[h.job] ??= { lv: 1, exp: 0 };
  for (const id in SKILLS) if (old.sk?.[id]) h.sk[id] = int(old.sk[id], 0, SKILLS[id].max);
  const t = old.trial; if (ready(h) && t && Object.hasOwn(TRIALS, t.to)) { h.trial = { to: t.to, n: int(t.n, 0, TRIALS[t.to].need), at: !!t.at }; h.pass = passed(h); } // 沒有任務但 pass 是 true：舊版已經到過定點的人，直接選職業
  if (h.job !== 'novice') { h.pass = false; if (t && Object.hasOwn(JOBS2, t.to) && t.to !== h.job && canAsk(h, t.to)) {
    const q = h.trial = newTrial2(t.to, {}), T = JOBS2[t.to].trial, s = v => /^\d{4}-\d{1,2}-\d{1,2}$/.test(v) ? v : ''; q.steps = int(t.steps, 0, TRIAL2.steps); q.boss = int(t.boss, 0, TRIAL2.boss); q.dungeon = int(t.dungeon, 0, TRIAL2.dungeon); if (opened(q)) { q.n = int(t.n, 0, T.need); q.k = int(t.k, 0, 1e6); q.d = s(t.d); q.last = s(t.last); for (const e of EVENTS) q.got[e] = int(t.got?.[e], 0, 999); q.at = !!t.at && q.n >= T.need; } h.pass = passed(h); } }
  for (const j in JOBS) if (left(h, j) < 0) reset(h, j); for (const j of active(h)) for (const id of JOBS[j].skills) if (isSecond(j) && h.sk[id] && lack(h, id)) delete h.sk[id]; pack(h, old.load, old.ult); return h;
}
export const level = (h, id) => h.sk[id] || 0;
export const active = h => h.job === 'novice' ? ['novice'] : isSecond(h.job) ? ['novice', root(h.job), h.job] : ['novice', h.job]; // 目前有效的職業（旅人和一轉的技能轉職後還在）
export const COPY = ['sword', 'mage'].flatMap(j => JOBS[j].skills.filter(id => SKILLS[id].type === 'active')); // 「偷師」可以選的招式
export const copied = h => h.job === 'drifter' && level(h, 'r_copy') ? h.copy || COPY[0] : null; // 現在偷學的是哪一招
export const rank = (h, id) => active(h).some(j => JOBS[j].skills.includes(id)) ? level(h, id) : id === copied(h) ? valueAt('r_copy', level(h, 'r_copy')) : 0; // 這招現在有幾級的威力
export const value = (h, id, k) => id ? valueAt(id, rank(h, id), k) : 0; // 空著的格子（null）就是 0
export function copy(h, id) { if (!copied(h) || !COPY.includes(id)) return false; const i = h.load.indexOf(copied(h)); h.copy = id; if (i >= 0) h.load[i] = id; else pack(h); return true; } // 換一招偷學，原本帶著的那格直接換掉
export const left = (h, j) => (h.prog[j]?.lv ?? 1) - 1 - JOBS[j].skills.reduce((n, id) => n + level(h, id), 0); // 還沒用的點數，各職業分開算
export const points = h => active(h).reduce((n, j) => n + left(h, j), 0);
export function lack(h, id) { // 還缺什麼先決技能；空字串表示可以學
  const s = SKILLS[id], own = jobOf(id), t = o => Object.entries(o).map(([k, l]) => `${SKILLS[k].name} ${l} 級${jobOf(k) === own ? '' : `（${JOBS[jobOf(k)].name}）`}`); if (s.req && Object.entries(s.req).some(([k, l]) => level(h, k) < l)) return '要先學 ' + t(s.req).join('、');
  if (s.any && Object.entries(s.any).every(([k, l]) => level(h, k) < l)) return '要先學 ' + t(s.any).join('，或 '); return '';
}
export const jobOf = id => Object.keys(JOBS).find(j => JOBS[j].skills.includes(id));
export const canLearn = (h, id) => active(h).includes(jobOf(id)) && left(h, jobOf(id)) > 0 && level(h, id) < SKILLS[id].max && !lack(h, id);
export function learn(h, id) { if (!canLearn(h, id)) return false; h.sk[id] = level(h, id) + 1; if (id === 'r_copy') pack(h); if (h.load && h.sk[id] === 1) { const i = h.load.indexOf(null); if (SKILLS[id].type === 'active' && i >= 0) h.load[i] = id; if (SKILLS[id].type === 'ult' && (!h.ult || isSecond(jobOf(id)))) h.ult = id; } return true; }
export function reset(h, j) { for (const k of [j, ...Object.keys(JOBS2).filter(k => JOBS2[k].from === j)]) for (const id of JOBS[k].skills) delete h.sk[id]; if (h.load) pack(h, h.load, h.ult); } // 重置一轉時，二轉也一起，不然會留下不符合先決條件的技能

/* ---------- 二轉：帶哪三招、哪個大招 ---------- */
export const own = (h, type) => [...active(h).flatMap(j => JOBS[j].skills), ...(copied(h) ? [copied(h)] : [])].filter(id => SKILLS[id].type === type && rank(h, id) > 0); // 可以帶的技能
export function pack(h, load = h.load, ult = h.ult) { // 整理帶的技能：沒學的拿掉，有空格就補上學過的（二轉的先）
  if (!isSecond(h.job)) { h.load = h.ult = null; return; } const a = own(h, 'active'), u = own(h, 'ult'), l = Array.isArray(load) ? [0, 1, 2].map(i => a.includes(load[i]) && load.indexOf(load[i]) === i ? load[i] : null) : [null, null, null]; for (const id of a.reverse()) { const i = l.indexOf(null); if (i >= 0 && !l.includes(id)) l[i] = id; } h.load = l; h.ult = u.includes(ult) ? ult : u.at(-1) || null;
}
export function carry(h, id, i) { // 把技能放到第 i 格；已經在別格就對調。大招不用給 i
  if (!h.load || !own(h, SKILLS[id].type).includes(id)) return false; if (SKILLS[id].type === 'ult') { h.ult = id; return true; } if (!(i >= 0 && i < 3)) return false; const was = h.load.indexOf(id); if (was >= 0) h.load[was] = h.load[i]; h.load[i] = id; return true;
}
export const skillsOf = (h, type) => h.load && type === 'active' ? h.load : h.load && type === 'ult' ? (h.ult ? [h.ult] : []) : JOBS[h.job].skills.filter(id => SKILLS[id].type === type);

export function addExp(h, n) { // 回傳升了幾級
  const p = h.prog[h.job], J = JOBS[h.job]; let up = 0; if (p.lv >= J.max) return 0; p.exp += n; while (p.lv < J.max && p.exp >= J.need(p.lv)) { p.exp -= J.need(p.lv); p.lv++; up++; } if (p.lv >= J.max) p.exp = 0; return up;
}

/* ---------- 轉職任務 ---------- */
export const ready = h => h.job === 'novice' && h.prog.novice.lv >= JOBS.novice.max; // 旅人等級夠了，可以接一轉任務
export const known = (h, j) => !!h.prog[j] && isSecond(j); // 這條二轉路線走過了，可以隨時換回去
const canAsk = (h, j) => h.job !== 'novice' && routes(h.job).includes(j) && j !== h.job && !known(h, j) && h.prog[root(h.job)].lv >= TRIAL2.from;
export const ready2 = h => h.job !== 'novice' && !isSecond(h.job) && routes(h.job).length > 0 && h.prog[h.job].lv >= TRIAL2.from; // 可以接二轉任務了
const passed = h => { const t = h.trial; return isSecond(t.to) ? t.at && t.n >= JOBS2[t.to].trial.need && h.prog[root(t.to)].lv >= JOBS[root(t.to)].max : t.at && t.n >= TRIALS[t.to].need; };
export function accept(h, j) { // 接任務，也可以換一個。一轉：職業那件事重算，到過特殊事件的會留著；二轉：前兩關留著，專屬試煉重算
  if (isSecond(j)) { if (!canAsk(h, j) || h.trial?.to === j) return false; h.trial = newTrial2(j, isSecond(h.job) ? { ...TRIAL2 } : h.trial); h.pass = false; return true; } // 已經二轉的人換路線，只做專屬試煉
  if (!ready(h) || (h.pass && !h.trial) || !FIRST.includes(j) || h.trial?.to === j) return false; h.trial = { to: j, n: 0, at: !!h.trial?.at }; h.pass = false; return true;
}
function gain(h, f) { if (!h.trial || h.pass || isSecond(h.trial.to)) return ''; const t = h.trial, a = t.n, b = t.at, T = TRIALS[t.to]; f(t, T); if (t.n > T.need) t.n = T.need; h.pass = passed(h); return h.pass ? 'pass' : (a < T.need && t.n >= T.need) || t.at !== b ? 'part' : ''; }
function gain2(h, o, d) { // 二轉任務：o = { steps 步數, fast 快走, at 走到哪種定點, win 打贏什麼, clean 沒倒下 }
  const t = h.trial; if (!t || h.pass || !isSecond(t.to)) return ''; const T = JOBS2[t.to].trial, was = opened(t), done = t.n >= T.need;
  if (!was) { if (o.steps) t.steps = Math.min(TRIAL2.steps, t.steps + o.steps); if (o.win) t[o.win] = Math.min(TRIAL2[o.win], t[o.win] + 1); return opened(t) ? 'part' : ''; }
  if (!done) { if (DAILY_KIND.includes(T.kind) && t.d !== d) { t.d = d; t.k = 0; t.got = zero(); if (T.kind === 'dungeonDay' || T.kind === 'fastDay') t.n = 0; } SOLO[T.kind](t, o, d); if (t.n > T.need) t.n = T.need; return t.n >= T.need ? 'part' : ''; }
  if (o.at === 'treasure' || (t.at && !o.at)) { const b = t.at; t.at = true; h.pass = passed(h); return h.pass ? 'pass' : b ? '' : 'part'; } return '';
}
export const march = (h, n, fast, d) => h.trial && isSecond(h.trial.to) ? gain2(h, { steps: n, fast }, d) : gain(h, (t, T) => { if (T.kind === 'steps' || (T.kind === 'fast' && fast)) t.n += n; }); // 走了 n 步，d = 今天的日期。回傳 part 做完一件、pass 全部做完、空字串沒變
export const visit = (h, event, d, again) => h.trial && isSecond(h.trial.to) ? again && event !== 'treasure' ? '' : again && h.trial.n < JOBS2[h.trial.to].trial.need ? '' : gain2(h, { at: event }, d) : gain(h, (t, T) => { if (event === 'treasure') t.at = true; else if (T.kind === 'spot') t.n++; }); // 走到定點；again = 還站在剛才算過的定點
export function wantSpot(h) { // 任務現在需要哪種定點，GPS 導引時優先顯示
  const t = h.trial; if (!t || h.pass) return ''; if (!isSecond(t.to)) return !t.at ? 'treasure' : TRIALS[t.to].kind === 'spot' ? 'dungeon' : ''; const T = JOBS2[t.to].trial; if (!opened(t)) return t.boss < TRIAL2.boss ? 'boss' : t.dungeon < TRIAL2.dungeon ? 'dungeon' : '';
  if (t.n >= T.need) return t.at ? '' : 'treasure'; return { dungeonDay: 'dungeon', bossClean: 'boss', visits: EVENTS.find(e => t.got[e] < 3), ringDays: EVENTS.find(e => !t.got[e]) }[T.kind] || '';
}
export const won = (h, win, clean, d) => gain2(h, { win, clean }, d); // 打贏王或副本
export function steps2(h) { // 二轉任務的清單：[{ name, now, need, unit, ok, open 做什麼 }]
  const t = h.trial, T = JOBS2[t.to].trial, on = opened(t), J = JOBS[root(t.to)], lv = h.prog[root(t.to)].lv, l = (name, now, need, unit, open) => ({ name, now: Math.min(need, now), need, unit, ok: now >= need, open });
  return [l(`走 ${TRIAL2.steps.toLocaleString('en-US')} 步，快慢都可以`, t.steps, TRIAL2.steps, '步'), l(`打倒 ${TRIAL2.boss} 次王`, t.boss, TRIAL2.boss, '次', 'spot'), l(`完成 ${TRIAL2.dungeon} 次副本`, t.dungeon, TRIAL2.dungeon, '次', 'spot'), { ...l(T.text, t.n, T.need, T.unit, ['fastDay', 'walkDays'].includes(T.kind) ? undefined : 'spot'), wait: !on }, { ...l(TEMPLE, +t.at, 1, '次', 'spot'), wait: t.n < T.need }, l(`${J.name}職業練滿 ${J.max} 級`, lv, J.max, '級')];
}
export function trialView(h) { // 目標框、目標頁、技能頁共用：現在該做什麼
  const t = h.trial; if (t && isSecond(t.to)) { const tag = '二轉任務', name = JOBS[t.to].name; if (h.pass) return { tag, name: '任務完成，去轉職', how: `到「技能」轉職成${name}。`, open: 'skill', now: 1, need: 1 }; const l = steps2(h).filter(x => !x.ok && !x.wait).sort((a, b) => a.now / a.need - b.now / b.need)[0]; return l && { tag, name: l.name, how: `成為${name}的任務。全部的進度在「技能」裡。`, open: l.open, now: l.now, need: l.need }; }
  if (ready2(h)) return { tag: '二轉任務', name: '選一條二轉路線', how: `到「技能」選${routes(h.job).map(j => JOBS[j].name).join('或')}。`, open: 'skill', now: 0, need: 1 };
  if (!ready(h)) return null; const T = t && TRIALS[t.to], tag = '轉職任務'; if (h.pass) return { tag, name: '任務完成，去轉職', how: t ? `到「技能」轉職成${JOBS[t.to].name}。` : '到「技能」選職業。', open: 'skill', now: 1, need: 1 };
  if (!t) return { tag, name: '選一個職業接任務', how: '到「技能」選劍士、盜賊或法師。', open: 'skill', now: 0, need: 1 }; if (t.n < T.need) return { tag, name: T.kind === 'spot' ? '走到王或副本定點' : T.text.split('，')[0], how: `${T.text}。${t.at ? '' : '另外也要' + TEMPLE + '。'}`, open: T.kind === 'spot' ? 'spot' : undefined, now: t.n, need: T.need };
  return { tag, name: TEMPLE, how: '走到就能轉職。', open: 'spot', now: 0, need: 1 };
}
export function change(h, j) { // 轉職。二轉走過的路線可以隨時換回去
  const back = known(h, j) && j !== h.job && isSecond(h.job) && root(j) === root(h.job); if (isSecond(j) ? !back && !(h.pass && h.trial?.to === j) : !ready(h) || !h.pass || !FIRST.includes(j) || (h.trial && h.trial.to !== j)) return false;
  const load = h.load || JOBS[h.job].skills.filter(id => SKILLS[id].type === 'active' && level(h, id)), ult = h.ult; h.job = j; h.prog[j] ??= { lv: 1, exp: 0 }; h.pass = false; if (!back) h.trial = null; pack(h, load, ult); return true;
}
