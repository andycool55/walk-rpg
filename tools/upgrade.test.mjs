// 舊存檔換算的測試：node --test tools/upgrade.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { RATE, upgrade } from '../js/upgrade.js';
import { TUNE } from '../js/config.js';
import * as J from '../js/jobs.js';
import * as F from '../js/goals.js';

const old = { lv: 12, exp: 900, steps: 9000, job: 'sword', prog: { novice: { lv: 10, exp: 0 }, sword: { lv: 20, exp: 90 } }, sk: { s_heavy: 10 }, dex: { slime: { k: 90, s: 100, n: 1 }, wolf: { k: 5, s: 500, n: 0 }, captain: { k: 3, s: 7, n: 0 } } };
test('等級、職業、技能不變，經驗條的比例不變', () => { const o = upgrade(old), h = J.restore(o); assert.equal(o.lv, 12); assert.ok(Math.abs(o.exp / TUNE.need(12) - .5) < .001); assert.equal(h.prog.sword.lv, 20); assert.ok(Math.abs(h.prog.sword.exp / J.JOBS.sword.need(20) - .5) < .001); assert.equal(h.sk.s_heavy, 10); assert.equal(old.exp, 900); });
test('卡片累積換算，王的不變', () => { const { dex } = upgrade(old); assert.deepEqual([dex.slime.s, dex.wolf.s, dex.captain.s, dex.slime.k], [200, 1300, 7, 90]); });
test('只換算一次；全新玩家不動', () => { const o = upgrade(old); assert.equal(o.rate, RATE); assert.equal(upgrade(o), o); assert.deepEqual(upgrade({}), {}); });
test('壞資料不會當機，也不會因為換算而升級', () => { for (const o of [{ lv: 'x' }, { lv: 5, exp: 1e9, job: 'novice', prog: { novice: 3 } }, { lv: 99, exp: 14849, prog: [], dex: 5 }, { lv: 3, prog: { novice: { lv: 9, exp: 1e9 } }, dex: { slime: null } }]) { const u = upgrade(o), lv = Math.min(99, Math.max(1, +o.lv || 1)); assert.ok(u.exp < TUNE.need(lv)); J.restore(u); } });
test('新手任務換了順序：做過的不會重領，也不會跳過沒做的', () => {
  const s = (task, extra) => { const o = { ...old, feat: { task, day: {}, got: {}, n: {} } }; return { lv: 12, hero: J.restore(o), gear: { bag: [], dex: {} }, steps: 0, f: F.restore(o, 'd'), ...extra }; };
  const a = s(10); assert.ok(a.f.did.includes('change') && !a.f.did.includes('dungeon')); assert.equal(F.TASKS[a.f.task].id, 'dungeon'); const b = s(13); const got = F.check(b).filter(x => x.kind === 'task').map(x => x.name); assert.ok(!got.includes('轉職')); assert.ok(!got.some(n => n.includes('旅人職業升到 10')));
  const f = F.restore({ feat: JSON.parse(JSON.stringify(b.f)) }, 'd'); assert.deepEqual(f.did, F.TASKS.map(T => T.id).filter(k => b.f.did.includes(k))); assert.equal(f.task, b.f.task);
});
test('經驗需求一直變多，不會有升得越來越快的地方', () => { for (let l = 2; l < 99; l++) assert.ok(TUNE.need(l) >= TUNE.need(l - 1)); for (const j of ['novice', 'sword']) for (let l = 2; l < J.JOBS[j].max; l++) assert.ok(J.JOBS[j].need(l) > J.JOBS[j].need(l - 1)); });
