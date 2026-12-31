// 轉職任務規則的測試：node --test tools/trial.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../js/jobs.js';
import * as F from '../js/goals.js';

const N10 = { job: 'novice', prog: { novice: { lv: 10, exp: 0 } }, sk: { n_combo: 5 } }, hero = o => J.restore({ ...N10, ...o }), again = h => J.restore(JSON.parse(JSON.stringify(h)));

test('沒滿 10 級不能接，也不顯示任務', () => { const h = J.restore({ job: 'novice', prog: { novice: { lv: 9, exp: 0 } } }); assert.equal(J.accept(h, 'sword'), false); assert.equal(J.trialView(h), null); });
test('劍士：走 600 步加特殊事件，慢走也算，做完才能轉', () => {
  const h = hero(); assert.ok(J.accept(h, 'sword')); assert.equal(J.accept(h, 'guard'), false); for (let i = 0; i < 599; i++) assert.equal(J.march(h, 1, false), ''); assert.equal(J.change(h, 'sword'), false); assert.equal(J.march(h, 1, false), 'part'); assert.equal(J.visit(h, 'boss'), ''); assert.equal(h.pass, false); assert.equal(J.visit(h, 'treasure'), 'pass');
  assert.equal(J.change(h, 'mage'), false); assert.ok(J.change(h, 'sword')); assert.equal(h.trial, null); assert.equal(h.pass, false); assert.equal(h.sk.n_combo, 5); assert.equal(J.trialView(h), null);
});
test('盜賊：慢走不算，先去定點也可以', () => { const h = hero(); J.accept(h, 'thief'); J.march(h, 500, false); assert.equal(h.trial.n, 0); assert.equal(J.visit(h, 'treasure'), 'part'); assert.equal(J.visit(h, 'treasure'), ''); assert.equal(J.march(h, 299.5, true), ''); assert.equal(J.march(h, 5, true), 'pass'); assert.equal(h.trial.n, 300); });
test('法師：走路不算，要王或副本定點，再加特殊事件', () => { for (const e of ['boss', 'dungeon']) { const h = hero(); J.accept(h, 'mage'); J.march(h, 9999, true); assert.equal(J.visit(h, 'treasure'), 'part'); assert.equal(J.visit(h, 'treasure'), ''); assert.equal(J.visit(h, e), 'pass'); assert.ok(J.change(h, 'mage')); } });
test('換任務：步數重算，到過特殊事件的留著', () => { const h = hero(); J.accept(h, 'sword'); J.march(h, 600, true); J.visit(h, 'treasure'); assert.ok(h.pass); assert.equal(J.accept(h, 'sword'), false); assert.ok(J.accept(h, 'thief')); assert.deepEqual([h.pass, h.trial], [false, { to: 'thief', n: 0, at: true }]); });
test('存檔來回不變；做到一半重開會接著做', () => { const h = hero(); J.accept(h, 'sword'); J.march(h, 123, true); assert.deepEqual(again(h), h); J.march(h, 600, true); J.visit(h, 'treasure'); assert.deepEqual(again(h), h); });
test('舊存檔：已經轉職的不受影響；已經到過定點的直接選職業', () => {
  const s = { job: 'mage', prog: { novice: { lv: 10, exp: 0 }, mage: { lv: 30, exp: 5 } }, sk: { m_fire: 10 }, pass: false }, h = J.restore(s); assert.equal(h.trial, null); assert.equal(h.prog.mage.lv, 30); assert.equal(h.sk.m_fire, 10); assert.equal(J.trialView(h), null);
  const o = hero({ pass: true }); assert.ok(o.pass); assert.equal(J.accept(o, 'sword'), false); assert.ok(J.change(o, 'thief')); const w = hero(); assert.equal(w.pass, false); assert.equal(J.trialView(w).open, 'skill');
});
test('壞掉的任務存檔會修好', () => { for (const t of [5, 'x', [], { to: 'constructor' }, { to: 'novice', n: 9 }]) assert.equal(hero({ trial: t }).trial, null); assert.deepEqual(hero({ trial: { to: 'sword', n: 'q' } }).trial, { to: 'sword', n: 0, at: false }); const h = hero({ pass: true, trial: { to: 'sword', n: 1e9, at: false } }); assert.deepEqual([h.pass, h.trial.n], [false, 600]); assert.equal(J.restore({ ...N10, job: 'sword', trial: { to: 'thief', n: 1 } }).trial, null); });
test('目標框：能轉職時先顯示轉職任務，轉完回到新手任務', () => {
  const h = hero(), s = { lv: 6, hero: h, gear: { bag: [], dex: {} }, steps: 0, f: F.restore({}, '2026-12-31') }; s.f.task = 3; assert.equal(F.next(s).name, '選一個職業接任務'); J.accept(h, 'sword'); J.march(h, 100, true); assert.deepEqual([F.next(s).name, F.next(s).now, F.next(s).need], ['走 600 步', 100, 600]); J.march(h, 500, true); assert.equal(F.next(s).open, 'spot'); J.visit(h, 'treasure'); assert.equal(F.next(s).open, 'skill'); J.change(h, 'sword'); assert.equal(F.next(s).name, F.TASKS[3].name);
});
