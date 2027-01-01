// 二轉規則的測試：node --test tools/second.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../js/jobs.js';
import { JOBS2, SKILLS2, TRIAL2 } from '../js/jobs2.js';

const D = '2027-1-5', first = (job = 'sword', lv = 40, o) => J.restore({ job, prog: { novice: { lv: 10 }, [job]: { lv, exp: 0 } }, sk: {}, ...o }), again = h => J.restore(JSON.parse(JSON.stringify(h)));
for (const j in JOBS2) JOBS2[j].open = true; // 規則六個職業都測
const road = h => { J.march(h, TRIAL2.steps, false, D); for (let i = 0; i < TRIAL2.boss; i++) J.won(h, 'boss', false, D); let r; for (let i = 0; i < TRIAL2.dungeon; i++) r = J.won(h, 'dungeon', false, D); return r; };
const SOLVE = { // 每條路線的專屬試煉怎麼做完
  blade: h => { for (let i = 0; i < 4; i++) J.won(h, 'dungeon', false, D); J.won(h, 'dungeon', false, '2027-1-6'); assert.equal(h.trial.n, 1, '換天重算'); let r; for (let i = 0; i < 4; i++) r = J.won(h, 'dungeon', false, '2027-1-6'); return r; },
  guard: h => { J.won(h, 'boss', false, D); assert.equal(h.trial.n, 0, '有倒下不算'); let r; for (let i = 0; i < 3; i++) r = J.won(h, 'boss', true, D); return r; },
  shade: h => { J.march(h, 9000, false, D); assert.equal(h.trial.n, 0, '慢走不算'); J.march(h, 7000, true, D); J.march(h, 7000, true, '2027-1-6'); assert.equal(h.trial.n, 7000); return J.march(h, 1000, true, '2027-1-6'); },
  drifter: h => { for (let i = 0; i < 20; i++) assert.equal(J.visit(h, 'boss', D), ''); for (let i = 0; i < 3; i++) J.visit(h, 'treasure', D); J.visit(h, 'dungeon', D); assert.equal(J.visit(h, 'dungeon', D, true), '', '還站在原地不重複算'); J.visit(h, 'dungeon', D); assert.equal(h.trial.n, 14); return J.visit(h, 'dungeon', D); },
  star: h => { let r; for (const d of ['2027-1-6', '2027-1-7', '2027-1-8']) { J.visit(h, 'boss', d); J.visit(h, 'dungeon', d); r = J.visit(h, 'treasure', d); if (d < '2027-1-8') J.visit(h, 'treasure', d); } return r; },
  scholar: h => { let r; for (const d of ['2027-1-6', '2027-1-7', '2027-1-8']) { J.march(h, 7999, false, d); r = J.march(h, 1, false, d); J.march(h, 9000, false, d); } return r; },
};

test('36 級才能接，先看得到路線', () => { assert.equal(J.trialView(first('sword', 35)), null); assert.equal(J.accept(first('sword', 35), 'blade'), false); const h = first('sword', 36); assert.equal(J.trialView(h).open, 'skill'); assert.equal(J.accept(h, 'shade'), false); assert.ok(J.accept(h, 'blade')); });
for (const j in JOBS2) test(`${JOBS2[j].name}：三關、特殊事件、滿級，都做完才能轉`, () => {
  const h = first(JOBS2[j].from, 39); assert.ok(J.accept(h, j)); if (j === 'blade' || j === 'guard') { J.won(h, 'dungeon', true, D); assert.equal(h.trial.n, 0, '前兩關沒做完不算'); h.trial.dungeon = 0; }
  assert.equal(road(h), 'part'); assert.deepEqual(again(h), h); assert.equal(SOLVE[j](h), 'part'); assert.equal(h.trial.n, JOBS2[j].trial.need); assert.deepEqual(again(h), h); assert.equal(J.visit(h, 'boss', D), ''); assert.equal(J.visit(h, 'treasure', D), 'part'); assert.equal(h.pass, false); assert.equal(J.change(h, j), false);
  h.prog[h.job] = { lv: 40, exp: 0 }; assert.equal(J.march(h, 0, false, D), 'pass'); assert.deepEqual(again(h), h); assert.equal(J.trialView(h).open, 'skill'); assert.ok(J.change(h, j)); assert.equal(h.job, j); assert.equal(h.trial, null); assert.equal(h.prog[j].lv, 1); assert.deepEqual(again(h), h);
});
test('換路線：前兩關留著；轉完再做另一條，兩邊等級和技能都在，可以換來換去', () => {
  const h = first(); J.accept(h, 'blade'); road(h); J.won(h, 'dungeon', true, D); assert.ok(J.accept(h, 'guard')); assert.ok(J.opened(h.trial)); assert.equal(h.trial.n, 0); SOLVE.guard(h); J.visit(h, 'treasure', D); assert.ok(J.change(h, 'guard'));
  h.prog.guard.lv = 10; assert.ok(J.learn(h, 'g_block')); assert.ok(J.accept(h, 'blade')); assert.ok(J.opened(h.trial)); SOLVE.blade(h); J.visit(h, 'treasure', D); assert.ok(h.pass); assert.ok(J.change(h, 'blade')); assert.equal(h.sk.g_block, 1); assert.equal(J.value(h, 'g_block'), 0); assert.ok(J.change(h, 'guard')); assert.equal(h.prog.guard.lv, 10); assert.ok(J.value(h, 'g_block') > 0); assert.equal(J.change(h, 'shade'), false);
});
test('帶的技能：轉職後帶著一轉的，學新的會補空格，可以換', () => {
  const h = first('sword', 40, { sk: { s_heavy: 5, s_spin: 5, s_ult: 1 } }); h.trial = { to: 'blade' }; h.pass = true; J.change(h, 'blade'); assert.deepEqual([h.load, h.ult], [['s_heavy', 's_spin', null], 's_ult']); h.prog.blade.lv = 40; h.sk.s_master = 1;
  J.learn(h, 'b_quick'); assert.deepEqual(h.load, ['s_heavy', 's_spin', 'b_quick']); J.learn(h, 'b_pierce'); assert.ok(!h.load.includes('b_pierce')); assert.ok(J.carry(h, 'b_pierce', 0)); assert.deepEqual(h.load, ['b_pierce', 's_spin', 'b_quick']); assert.ok(J.carry(h, 'b_quick', 0)); assert.deepEqual(h.load, ['b_quick', 's_spin', 'b_pierce']); assert.equal(J.carry(h, 'b_wave', 0), false); assert.equal(J.carry(h, 'b_crit', 0), false);
  h.sk.b_quick = 3; while (J.learn(h, 'b_wave')); assert.ok(J.learn(h, 'b_ult')); assert.equal(h.ult, 'b_ult'); assert.ok(J.carry(h, 's_ult')); assert.equal(h.ult, 's_ult'); assert.deepEqual(again(h), h);
  J.reset(h, 'sword'); assert.equal(Object.keys(h.sk).length, 0); assert.deepEqual([h.load, h.ult], [[null, null, null], null]); assert.equal(J.value(h, h.load[0]), 0); // 空著的格子也要算得出來，不然自動打怪會停住
});
test('先決技能寫出是哪個職業的；每個技能都點得到', () => {
  const h = first(); h.job = 'blade'; h.prog.blade = { lv: 40, exp: 0 }; assert.equal(J.lack(h, 'b_pierce'), '要先學 重斬 5 級（劍行者）');
  for (const j in JOBS2) for (const id of JOBS2[j].skills) { const s = SKILLS2[id], own = [...J.JOBS[JOBS2[j].from].skills, ...JOBS2[j].skills]; assert.ok(s, id); for (const [k, l] of Object.entries(s.req || {})) { assert.ok(own.includes(k), `${id} 的先決 ${k}`); assert.ok(l <= J.SKILLS[k].max); } assert.ok(!/NaN|undefined/.test(J.textAt(id, 1) + J.textAt(id, s.max)), id); }
});
test('壞掉的存檔會修好', () => {
  for (const t of [{ to: 'blade', steps: 'x', got: 5 }, { to: 'blade', at: true, n: 99 }, { to: 'nope' }, 7]) { const h = first('sword', 40, { trial: t, pass: true }); assert.equal(h.pass, false); if (h.trial) assert.equal(h.trial.steps, 0); }
  const h = J.restore({ job: 'blade', prog: { blade: { lv: 5 } }, sk: { b_ult: 5, s_heavy: 3 }, load: ['x', 's_heavy', 's_heavy'], ult: 'b_ult' }); assert.equal(h.prog.sword.lv, 40); assert.equal(h.sk.b_ult, undefined); assert.deepEqual([h.load, h.ult], [[null, 's_heavy', null], null]);
});
test('偷師：能帶劍行者或術行者的一招，威力看偷師等級；換招、重置、換路線都不會留下怪東西', () => {
  const h = J.restore({ job: 'drifter', prog: { thief: { lv: 40 }, drifter: { lv: 40 }, shade: { lv: 3 } }, sk: { t_blink: 5, t_dodge: 3 }, copy: 'b_ult' }); assert.equal(h.copy, null); assert.equal(J.copy(h, 'm_fire'), false, '沒學偷師不能選');
  for (const [id, n] of [['r_back', 2], ['r_raid', 3], ['r_copy', 1]]) for (let i = 0; i < n; i++) assert.ok(J.learn(h, id), id); assert.equal(J.rank(h, J.copied(h)), 2); assert.ok(!h.load.includes(J.copied(h)), '三格都滿了不會自己換掉'); assert.ok(J.carry(h, J.copied(h), 0)); assert.ok(J.copy(h, 'm_fire')); assert.equal(h.load[0], 'm_fire');
  while (J.learn(h, 'r_copy')); assert.equal(J.value(h, 'm_fire'), J.valueAt('m_fire', 10)); assert.equal(J.value(h, 'm_ice'), 0); assert.equal(J.copy(h, 's_ult'), false); assert.deepEqual(again(h), h);
  assert.ok(J.change(h, 'shade')); assert.ok(!h.load.includes('m_fire')); assert.equal(J.value(h, 'm_fire'), 0); assert.ok(J.change(h, 'drifter')); J.reset(h, 'drifter'); assert.equal(J.copied(h), null); assert.ok(!h.load.includes('m_fire'));
});
