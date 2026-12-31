// 目標規則的測試：node --test tools/goals.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/goals.js';
import * as G from '../js/gear.js';
import * as J from '../js/jobs.js';

const D = '2026-12-31', fresh = old => { const hero = J.restore(old || {}), lv = old?.lv || 1; return { lv, hero, gear: G.restore(old || {}, hero.job, lv).gear, steps: old?.steps || 0, f: F.restore(old || {}, D) }; };
const kill = (s, k, n) => { s.gear.dex[k] = { k: n, s: 0, n: 0 }; };

test('全新玩家什麼都沒完成，第一個目標是走路', () => { const s = fresh(); assert.deepEqual(F.check(s), []); assert.equal(F.next(s).name, '走 30 步'); });
test('新手任務照順序完成，每個只領一次', () => {
  const s = fresh(); kill(s, 'slime', 10); assert.deepEqual(F.check(s), []); F.count(s.f, 'steps', 30); assert.deepEqual(F.check(s).filter(x => x.kind === 'task').map(x => x.name), ['走 30 步', '打倒 10 隻怪']); assert.deepEqual(F.check(s), []); assert.equal(F.next(s).open, 'skill');
});
test('每日目標：各領一次，三個都完成再送，換天重來', () => {
  const s = fresh(); F.count(s.f, 'kills', 100); F.count(s.f, 'spots'); F.count(s.f, 'steps', 2000); assert.equal(F.check(s).filter(x => x.kind === 'day').length, 4); assert.equal(F.check(s).length, 0); assert.equal(s.f.stamp, 1);
  assert.equal(F.rollDay(s.f, D), false); assert.equal(F.rollDay(s.f, '2027-1-1'), true); assert.equal(s.f.day.steps, 0); assert.equal(s.f.stamp, 1); assert.equal(s.f.n.steps, 2000);
});
test('第 7 個印章送裝備，不用連續', () => { const s = fresh(); let n = 0; for (let i = 1; i <= 14; i++) { F.rollDay(s.f, '2027-1-' + i * 2); F.count(s.f, 'steps', 2000); n += F.check(s).filter(x => x.kind === 'stamp').length; } assert.equal(n, 2); });
test('成就一次跨過好幾階會全部給', () => { const s = fresh(); s.steps = 6000; assert.deepEqual(F.check(s).filter(x => x.kind === 'feat').map(x => x.title), ['散步者', '健行者']); assert.equal(F.titleOf(s.f.title), '散步者'); });
test('舊玩家用原本的進度推算，存檔來回不變，也不會重領', () => {
  const old = { lv: 12, steps: 8000, job: 'sword', prog: { novice: { lv: 10, exp: 0 }, sword: { lv: 5, exp: 0 } }, sk: { s_heavy: 2 }, dex: { slime: { k: 400, s: 0, n: 2 } } }, s = fresh({ ...old, ...G.pack(G.fresh('sword', 12, true)), dex: old.dex }); assert.ok(F.check(s).length > 3); assert.equal(F.TASKS[s.f.task].id, 'card');
  const back = F.restore({ feat: JSON.parse(JSON.stringify(s.f)) }, D); assert.deepEqual(back, s.f); s.f = back; assert.deepEqual(F.check(s), []);
});
test('壞掉的存檔不會當機', () => { for (const feat of [null, 5, [], { task: 'x', day: { d: D, done: 'steps' }, got: { steps: 99 }, title: 'a:9', n: null }, { task: 999, day: null }]) { const s = fresh({ feat }); F.check(s); F.next(s); } });
test('獎勵都發得出來，也寫得出名字', () => { const s = fresh(); for (const g of [...F.TASKS, ...F.DAILY, F.STAMP].map(x => x.gift)) { assert.ok(F.giftText(g)); if (g.gear) { const { got } = G.give(s.gear, g.gear, 'novice', 1); assert.equal(got.n, g.gear.n); assert.equal(got.slot, g.gear.slot); } } });
test('全部做完後沒有下一個目標', () => { const s = fresh(); s.f.task = F.TASKS.length; s.f.day.done = F.DAILY.map(d => d.id); for (const x of F.FEATS) s.f.got[x.id] = x.at.length; assert.equal(F.next(s), undefined); });
