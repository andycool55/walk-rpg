// 目標頁（任務、每日、附近的定點、成就）和走路結算。規則都在 goals.js
import * as F from './goals.js';
import { GPS } from './config.js';
import { MATS } from './gear.js';
import { drawIcon } from './icons.js';
import { JOBS, TRIALS, TEMPLE, trialView, isSecond, steps2 } from './jobs.js';
const $ = id => document.getElementById(id), { num } = F;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, f, cls) => { const b = el('button', cls, text); b.addEventListener('click', f); return b; };
const meter = (now, need) => { const m = el('div', 'meter'), i = el('i'); i.style.transform = `scaleX(${Math.min(1, now / need)})`; m.append(i); return m; };
const head = (a, b = '', c = '') => { const h = el('div', 'jobhd'); h.append(el('b', '', a), el('span', '', b), el('strong', '', c)); return h; };
const own = p => { for (const t of ['touchmove', 'contextmenu', 'dblclick']) p.addEventListener(t, e => e.stopPropagation(), { passive: true }); };

// state() = goals.js 的 s；spots() = 附近的定點；onOpen(頁)、onGo(定點)、onTitle(稱號) 由 main.js 處理
export function initGoals({ state, spots, onOpen, onGo, onTitle, call, onCall }) {
  const panel = $('goals'), body = $('goalrows'), box = $('quest'), [tag, name, bar, day] = box.children; let feats = false; own(panel);
  const open = v => { panel.hidden = !v; feats = false; if (v) { draw(); body.scrollTop = 0; } };
  const row = (title, now, need, gift, done, extra) => { const r = el('div', 'item goal' + (done ? ' done' : '')), t = el('div', 'txt'); t.append(el('b', '', (done ? '✓ ' : '') + title)); if (!done) { t.append(el('small', '', `${num(Math.min(now, need))} / ${num(need)}`), meter(now, need)); if (gift) t.append(el('small', 'gift', '獎勵：' + F.giftText(gift))); } r.append(t); if (extra) r.append(extra); return r; };
  function drawFeats(s) {
    const n = F.FEATS.reduce((a, x) => a + (s.f.got[x.id] || 0), 0), all = F.FEATS.reduce((a, x) => a + x.at.length, 0); body.append(head('成就', '', `${n} / ${all}`), el('p', 'tipbox', '每完成一階就送材料和一個稱號。點稱號可以換上，會顯示在左上角。'));
    for (const x of F.FEATS) { const i = s.f.got[x.id] || 0, full = i >= x.at.length, r = full ? row(x.name + ' 全部完成', 1, 1, null, true) : row(`${x.name} ${F.featAt(x, i)}`, x.now(s), x.at[i], F.featGift(i)), l = el('div', 'titles'); for (let k = 0; k < i; k++) { const t = `${x.id}:${k}`, b = btn(x.title[k], () => { onTitle(s.f.title === t ? '' : t); draw(); }, s.f.title === t ? 'go' : ''); b.setAttribute('aria-pressed', s.f.title === t); l.append(b); } if (i) r.append(l); body.append(r); }
  }
  function draw() {
    if (panel.hidden) return; const s = state(), f = s.f, y = body.scrollTop, tabs = el('div', 'tabs'); for (const [t, v] of [['目標', false], ['成就和稱號', true]]) tabs.append(btn(t, () => { feats = v; draw(); body.scrollTop = 0; }, feats === v ? 'on' : '')); body.replaceChildren(tabs); if (feats) { drawFeats(s); body.scrollTop = y; return; }
    const doIt = o => o ? btn(o === 'spot' ? '看地點' : '去做', () => { if (o === 'spot') { body.querySelector('.spots')?.scrollIntoView({ block: 'start' }); return; } open(false); onOpen(o); }, 'go') : null, how = (r, t) => { r.firstChild.children[0].after(el('small', '', t)); return r; };
    const V = trialView(s.hero), t = s.hero.trial; if (V) { const two = t ? isSecond(t.to) : s.hero.job !== 'novice'; body.append(head(two ? '二轉任務' : '轉職任務', t ? two ? `成為${JOBS[t.to].name}` : TRIALS[t.to].name : '')); if (!t || s.hero.pass) body.append(how(row(V.name, V.now, V.need), V.how)), body.lastChild.append(doIt(V.open)); else if (two) { for (const x of steps2(s.hero)) if (!x.wait) body.append(row(x.name, x.now, x.need, null, x.ok, x.ok || !x.open ? null : doIt(x.open))); body.append(el('p', 'soon', steps2(s.hero).some(x => x.wait) ? '前面的做完，會出現下一關。沒有時間限制。' : '')); } else { const K = TRIALS[t.to]; body.append(row(K.text, t.n, K.need, null, t.n >= K.need, t.n < K.need && K.kind === 'spot' ? doIt('spot') : null), row(TEMPLE, +t.at, 1, null, t.at, t.at ? null : doIt('spot')), el('p', 'soon', '兩件都做完就能轉職，順序不拘。')); } }
    const T = F.TASKS[f.task]; if (T) { const now = Math.min(T.now(s), T.need), r = how(row(T.name, now, T.need, T.gift, false, V && T.id === 'change' ? null : doIt(T.open)), T.how); body.append(head('新手任務', '', `${f.task} / ${F.TASKS.length}`), r); const later = F.TASKS.slice(f.task + 1, f.task + 3).map(t => t.name).join('、'); if (later) body.append(el('p', 'soon', '接下來：' + later)); }
    body.append(head('今天的目標', '每天重新開始，漏掉沒關係', `${F.BASE.filter(D => f.day.done.includes(D.id)).length} / ${F.BASE.length}`)); const day = D => body.append(row(D.name, F.dayNow(f, D), D.need, D.gift, f.day.done.includes(D.id))); F.BASE.forEach(day); body.append(el('p', 'soon', f.day.all ? '✓ 三個都完成了' : '三個都完成，再送：' + F.giftText(F.ALL)), head('走更多，拿更多', '沒走到也沒關係')); F.DAILY.filter(D => D.more).forEach(day);
    const have = f.stamp % F.STAMP.of, st = el('div', 'stamps'); for (let i = 0; i < F.STAMP.of; i++) st.append(el('i', i < have ? 'on' : '', i < have ? '✓' : String(i + 1))); body.append(head('走路印章', '一天走滿 2,000 步蓋一個', `${have} / ${F.STAMP.of}`), st, el('p', 'soon', `集滿 ${F.STAMP.of} 個送：${F.giftText(F.STAMP.gift)}。不用連續。`));
    const c = call?.(); if (c) { const r = row(c.have ? `可以召喚 ${c.have} 次` : '再走一段就能召喚', c.have >= c.max ? c.need : c.now, c.need, null, false), b = el('div', 'acts'); r.firstChild.append(el('small', '', c.have >= c.max ? `最多存 ${c.max} 次，先用掉再繼續存` : '')); for (const [k, t] of [['boss', '召喚王'], ['dungeon', '召喚副本']]) { const q = btn(t, () => { open(false); onCall(k); }, c.have ? 'go' : ''); q.disabled = !c.have; b.append(q); } r.append(b); body.append(head('召喚據點', `每走 ${num(c.need)} 步存 1 次，在哪裡都能打`), r); }
    const l = spots(); if (l.length) { const h = head('附近的定點', '小地圖上的黃點'); h.classList.add('spots'); body.append(h); } for (const p of l) { const r = el('div', 'item'), t = el('div', 'txt'), b = p.go ? btn(p.on ? '前往中' : '前往', () => { open(false); onGo(p.p); }, 'go') : null; t.append(el('b', '', `${p.p.name}：${p.p.label}`), el('small', '', p.wait > 0 ? `剛來過，${Math.ceil(p.wait / 60)} 分鐘後可以再來` : `直線約 ${num(p.m)} 公尺${p.go ? '' : `，走到 ${GPS.reach} 公尺內`}`)); if (b) b.disabled = p.on; r.append(t); if (b) r.append(b); body.append(r); } body.scrollTop = y;
  }
  box.addEventListener('click', () => open(panel.hidden)); $('goalx').addEventListener('click', () => open(false));
  const set = (e, t) => { if (e._t !== t) e.textContent = e._t = t; };
  return { open, draw, mark() { const s = state(), q = F.next(s), D = F.DAILY.find(d => d.id === 'steps'), st = s.f.day; if (!q) { box.hidden = true; return; } box.hidden = false; set(tag, q.tag); set(name, q.need > 1 ? `${q.name}（${num(Math.min(q.now, q.need))}）` : q.name); bar.firstElementChild.style.transform = `scaleX(${Math.min(1, q.now / q.need)})`; set(day, st.steps >= D.need ? `今天 ${num(st.steps)} 步 ✓` : `今天 ${num(st.steps)} / ${num(D.need)} 步`); } };
}

/* ---------- 走路結算 ----------  r = { sim, steps, meters, sec, kills, combo, lv [前, 後], job [前, 後], loot { 名稱: 數量 }, done [完成的目標], next 下一個目標, day 今天步數 } */
const scenery = cv => { // 標題後面的小風景：天空、遠山、草地和一條路
  cv.width = 180; cv.height = 64; const g = cv.getContext('2d'), h = new Date().getHours(), t = h < 5 || h > 18 ? 2 : h < 7 || h > 16 ? 1 : 0, sky = [['#5fa8ea', '#cdeaff'], ['#8a78c8', '#ffd0a0'], ['#1c2858', '#5a6cb0']][t], s = g.createLinearGradient(0, 0, 0, 44); s.addColorStop(0, sky[0]); s.addColorStop(1, sky[1]); g.fillStyle = s; g.fillRect(0, 0, 180, 64);
  const hill = (c, y, a, f, o) => { g.fillStyle = c; for (let x = 0; x < 180; x++) { const q = Math.round(y - Math.sin(x * f + o) * a - Math.sin(x * f * 2.3 + o * 2) * a * .4); g.fillRect(x, q, 1, 64 - q); } }, N = (d, m, n) => [d, m, n][t];
  if (t === 2) { g.fillStyle = '#ffffffc0'; for (let i = 0; i < 26; i++) g.fillRect(i * 73 % 180, i * 37 % 30, 1, 1); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(152, 12, 6, 0, 7); g.fill(); } else { g.fillStyle = '#ffffffd0'; for (const [x, y, w] of [[18, 12, 22], [96, 7, 16], [140, 16, 26]]) { g.fillRect(x, y, w, 3); g.fillRect(x + 4, y - 2, w - 10, 2); g.fillRect(x + 3, y + 3, w - 4, 1); } }
  hill(N('#7fb0c8', '#8a80a8', '#39477e'), 34, 6, .05, 1); hill(N('#6cab62', '#8a9468', '#2f4a62'), 42, 4, .07, 3); hill(N('#8ccc58', '#a8b058', '#3a6456'), 50, 2, .09, 0); g.fillStyle = N('#e2cb96', '#dcb084', '#6a6a86'); for (let y = 50; y < 64; y++) { const w = (y - 46) * 5; g.fillRect(Math.round(52 - w / 2 + Math.sin(y * .25) * 3), y, w, 1); }
  for (const [x, y] of [[8, 47], [88, 48], [112, 45], [168, 49]]) { g.fillStyle = '#5a4230'; g.fillRect(x - 1, y, 2, 5); for (const [c, r, d] of [[N('#2f7a3c', '#5a6a38', '#1e3e48'), 6, 0], [N('#4c9c48', '#7a8444', '#2c5450'), 4, -1]]) { g.fillStyle = c; g.beginPath(); g.arc(x + d, y - 4 + d, r, 0, 7); g.fill(); } }
};
const chip = (text, icon) => { const d = el('span', 'chip'); if (icon) { const c = el('canvas'); drawIcon(c, icon, icon === 'card' ? ['#d9ccff', '#9a7be8', '#5f45b0'] : undefined); d.append(c); } d.append(text); return d; }, iconOf = k => Object.values(MATS).find(m => m.name === k)?.icon || (/卡$/.test(k) ? 'card' : 'shield');
export function initResult({ portrait, job, calm } = {}) {
  const panel = $('result'), body = $('resultrows'); own(panel); $('resultx').addEventListener('click', () => panel.hidden = true); $('resultok').addEventListener('click', () => panel.hidden = true);
  return r => {
    const big = el('div', 'big trip'), view = el('canvas', 'view'), me = el('canvas', 'me'), count = el('b', '', num(r.steps)), grid = el('div', 'stats'), add = (k, v) => { const d = el('div'); d.append(el('b', '', v), el('small', '', k)); grid.append(d); }; scenery(view); if (portrait) { me.width = 246; me.height = 408; portrait(job(), me, 1.62); } const text = el('div'); text.append(count, el('span', '', '步')); big.append(view, me, text); body.replaceChildren(big);
    if (!calm) { const t0 = performance.now(), f = t => { const k = Math.min(1, Math.max(0, (t - t0) / 900)); count.textContent = num(Math.round(r.steps * (1 - (1 - k) ** 3))); if (k < 1 && !panel.hidden) requestAnimationFrame(f); else count.textContent = num(r.steps); }; requestAnimationFrame(f); } // 數字往上跳
    if (r.sim) body.append(el('p', 'soon', '這是模擬走路，不算進累計步數')); const min = Math.max(1, Math.round(r.sec / 60)); add('走了多久', `${min} 分`); add('大約距離', r.meters >= 1000 ? `${(r.meters / 1000).toFixed(1)} 公里` : `${Math.round(r.meters / 10) * 10} 公尺`); add('打倒', `${num(r.kills)} 隻`); add('最高連擊', `${num(r.combo)} 下`); body.append(grid);
    const list = (t, l) => { if (!l.length) return; body.append(head(t)); const u = el('ul'); for (const x of l) u.append(el('li', '', x)); body.append(u); }, up = []; if (r.lv[1] > r.lv[0]) up.push(`角色 Lv ${r.lv[0]} → Lv ${r.lv[1]}`); if (r.job[1] > r.job[0]) up.push(`職業 ${r.job[0]} 級 → ${r.job[1]} 級`);
    const chips = (t, l, cls) => { if (!l.length) return; const d = el('div', 'chips ' + cls); d.append(...l); body.append(head(t), d); };
    chips('升級', up.map(x => chip(x)), 'up'); list('完成的目標', r.done); chips('撿到', Object.entries(r.loot).map(([k, n]) => chip(`${k}${n > 1 ? ` ×${n}` : ''}`, iconOf(k))), 'loot'); const D = F.DAILY.find(d => d.id === 'steps'); body.append(head('今天', '', `${num(r.day)} / ${num(D.need)} 步`), meter(r.day, D.need));
    if (r.next) body.append(head('下一個目標', r.next.tag), el('p', 'soon', `${r.next.name}${r.next.need > 1 ? `（${num(Math.min(r.next.now, r.next.need))} / ${num(r.next.need)}）` : ''}。${r.next.gift ? '獎勵：' + F.giftText(r.next.gift) : r.next.how}`)); panel.hidden = false; body.scrollTop = 0;
  };
}
