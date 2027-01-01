// 升級步調的試算，不用瀏覽器：node plan.mjs [每天幾步] [天數] [每天去幾次副本、王、特殊事件，例如 1,1,1] [每幾步一隻]
// SECOND=blade：一轉練滿後直接二轉，繼續算到第幾天
// 用遊戲真正的規則（經驗、掉落、卡片、任務、每日目標），只有戰鬥當成「出一隻就打倒一隻」。看幾天轉職、幾天練滿、材料夠不夠
import { KINDS, TUNE } from '../../js/config.js';
import * as J from '../../js/jobs.js';
import * as G from '../../js/gear.js';
import * as C from '../../js/cards.js';
import * as F from '../../js/goals.js';
import * as RD from '../../js/road.js';
const [STEPS = 10000, DAYS = 40, SPOTS = '1,1,1', PER = 6] = process.argv.slice(2), [nD, nB, nT] = SPOTS.split(',').map(Number), JOB = process.env.JOB || 'sword', QUIET = !!process.env.QUIET;
const ROAD = KINDS.filter(K => !K.boss), TOP = Math.max(...ROAD.map(K => K.lv)), KINGS = KINDS.filter(K => K.boss), king = () => KINGS.filter(K => K.lv <= S.lv).at(-1), EXP = { treasure: 180 };
const ORDER = { novice: ['n_combo', 'n_body', 'n_aid'], sword: ['s_heavy', 's_heavy', 's_heavy', 's_spin', 's_spin', 's_spin', 's_spin', 's_spin', 's_heavy', 's_heavy', 's_ult'] };
const odds = lv => { const [a, b, m] = TUNE.foe.spread, s = Math.min(m, a + b * (lv - 1)), w = ROAD.map(k => Math.exp(-((k.lv - Math.min(lv, TOP)) ** 2) / (2 * s * s))), n = w.reduce((x, y) => x + y); return w.map(x => x / n); };
const h = J.fresh(), g = G.fresh('novice', 1), S = { lv: 1, hero: h, gear: g, steps: 0, f: F.restore({}, '1') }, road = RD.restore(); G.addMats(g, G.STONES); let exp = 0, table = odds(1), day = 0, log = [], stat = { gear: 0, cards: 0, blade: 0, plate: 0, xp: 0 }, change = 0;
const say = s => log.push(s), have = m => { for (const k in m || {}) stat[k] += m[k]; };
function gainExp(n) { exp += n; while (exp >= TUNE.need(S.lv)) { exp -= TUNE.need(S.lv); S.lv++; table = odds(S.lv); say(`Lv${S.lv}`); } }
function gainJob(n) { if (J.addExp(h, n)) say(`${h.job === 'novice' ? '旅人' : J.isSecond(h.job) ? '二轉' : '一轉'}${h.prog[h.job].lv}`); for (const id of ORDER[h.job] || []) if (J.canLearn(h, id)) J.learn(h, id); }
function kill(spot) { const el = !spot && false, m = el ? RD.ELITE.exp : 1; let r = Math.random(), i = 0; while (i < table.length - 1 && (r -= table[i]) > 0) i++; const K = ROAD[i], [k, a, b] = TUNE.foe.expDiff; if (C.cardDrop(g, K.img, spot || el)) stat.cards++; S.f.day.kills++; gainExp(Math.round(K.exp * Math.min(b, Math.max(a, 1 + k * (K.lv + Math.max(0, S.lv - TOP) - S.lv)))) * m * (1 + G.total(g, h.job).exp)); gainJob(J.JOB_EXP.kill); if (!spot) { if (!el) RD.killed(road); const d = el ? RD.eliteLoot(road, g, RD.pickElite(), h.job, S.lv) : G.roadDrop(g, h.job, S.lv); have(d?.mats); if (d?.got) stat.gear++; } }
function goals() { for (const x of F.check(S)) { if (x.gift.gear) G.give(g, x.gift.gear, h.job, S.lv), stat.gear++; if (x.gift.mats) { G.addMats(g, x.gift.mats); have(x.gift.mats); } if (x.gift.card) g.cards[x.gift.card] = (g.cards[x.gift.card] || 0) + 1; const e = F.xpOf(x.gift); if (e) { stat.xp += e.job; gainExp(e.exp); gainJob(e.job); } if (x.kind === 'task') say('任務:' + x.name); } }
function dress() { G.wearBest(g, h.job, S.lv); for (const p of G.junk(g, h.job, S.lv)) G.salvage(g, p); for (const s of ['weapon', 'armor', 'shoes', 'head', 'cloak']) { const p = G.wornOf(g, s); while (p && p.r < G.safeOf(p) && g.mats[G.matOf(p)] > 0) G.refine(g, p); for (const k in C.CARDS) if (p) C.insert(g, p, k); } if (!g.bag.some(p => p.c.length)) for (const p of g.bag) for (const k in C.CARDS) C.insert(g, p, k); }
function spot(kind) { S.f.day.spots++; S.f.n.spots++; if (kind === 'treasure') { gainExp(EXP.treasure); gainJob(J.JOB_EXP.treasure); if (h.trial) J.visit(h, 'treasure'); return; } const first = G.left(g, kind, String(day)) > 0; if (kind === 'dungeon') { for (let i = 0; i < 14; i++) kill(true); if (first) gainJob(J.JOB_EXP.dungeon); S.f.n.dungeon++; } else { C.cardDrop(g, king().img, true); gainExp(king().exp); gainJob(J.JOB_EXP.kill + (first ? J.JOB_EXP.boss : 0)); if (h.trial) J.visit(h, 'boss'); } const d = G.prize(g, kind, h.job, S.lv, Math.random, String(day)); if (d) { have(d.mats); stat.gear++; } }
const visits = [...Array(nD).fill('dungeon'), ...Array(nB).fill('boss'), ...Array(nT).fill('treasure')], out = { change: 0, full: 0, lv: 0 };
for (day = 1; day <= DAYS; day++) {
  F.rollDay(S.f, String(day)); log = []; Object.keys(stat).forEach(k => stat[k] = 0); let bank = 0, v = 0; for (let n = 0; n < STEPS; n += 10) {
    S.steps += 10; if (RD.walk(road, 10).chest) { const d = RD.openChest(road, g, h.job, S.lv); have(d.mats); if (d.got) stat.gear++; if (d.card) stat.cards++; gainExp(RD.CHEST.xp * 10); gainJob(RD.CHEST.xp); } F.count(S.f, 'steps', 10); if (h.trial) J.march(h, 10, true); for (bank += 10 / PER; bank >= 1; bank--) kill(false); if (v < visits.length && n >= (v + 1) * STEPS / (visits.length + 1)) spot(visits[v++]); if (n % 200 === 0) { dress(); goals(); }
    if (J.ready(h) && !h.trial) J.accept(h, JOB); if (h.pass) { J.change(h, JOB); G.fitWeapon(g, JOB, S.lv); out.change = +(day - 1 + n / STEPS).toFixed(1); out.lv = S.lv; say('== 轉職 =='); } if (!out.full && h.job !== 'novice' && h.prog[h.job].lv >= 40) { out.full = +(day - 1 + n / STEPS).toFixed(1); out.lv2 = S.lv; say('== 可以二轉 =='); }
  } goals(); if (!QUIET) console.log(`第${day}天 Lv${S.lv} ${h.job === 'novice' ? '旅人' : J.isSecond(h.job) ? '二轉' : '一轉'}${h.prog[h.job].lv}｜裝備${stat.gear} 卡${stat.cards} 刃+${stat.blade} 甲+${stat.plate} 目標經驗${stat.xp}｜剩 刃${g.mats.blade} 甲${g.mats.plate}｜${log.filter(x => !/^一轉\d+$/.test(x) || day < 8).join(' ')}`); if (out.full && !process.env.SECOND) break; if (out.full && !J.isSecond(h.job)) { h.trial = { to: process.env.SECOND }; h.pass = true; J.change(h, process.env.SECOND); say('== 二轉 =='); }
}
console.log(`每天 ${STEPS} 步、每 ${PER} 步一隻、副本/王/特殊 ${SPOTS}：第 ${out.change || '—'} 天一轉（Lv${out.lv}），再 ${out.full ? (out.full - out.change).toFixed(1) : '—'} 天練滿（Lv${out.lv2 || S.lv}）`);
