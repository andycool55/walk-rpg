import test from 'node:test'; import assert from 'node:assert/strict'; import { Quality } from '../js/quality.js';
// cost(秒) = 全解析度畫一格要幾毫秒；vs = 螢幕多久更新一次。畫不完就等下一次更新
const run = (Q, secs, cost, vs = 1000 / 60, gap = 1000 / 60) => { let t = 0, fps = 60, n = 0; while (t < secs) { const ms = Math.max(Math.ceil(cost * Q.q * Q.q / vs - .01), 1) * vs, raw = Math.max(ms, gap) / 1000; t += raw; fps += (1 / raw - fps) * .05; if (Q.step(raw, gap, fps)) n++; } return n; };
test('跑得動就不降', () => { const Q = new Quality(); assert.equal(run(Q, 600, 10), 0); assert.equal(Q.q, 1); });
test('跑不動會降到跑得動，不會一直上上下下', () => { const Q = new Quality(); run(Q, 20, 21); assert.ok(Q.q < .9 && Q.q >= .55); const n = run(Q, 1800, 21); assert.ok(n <= 12, `半小時換了 ${n} 次`); });
test('手機涼下來後會調回來', () => { const Q = new Quality(); run(Q, 30, 24); assert.ok(Q.q < .9); run(Q, 400, 10); assert.equal(Math.round(Q.q * 100), 100); });
test('被系統鎖在 30 格時恢復全解析度，之後不再試', () => { const Q = new Quality(); run(Q, 30, 8, 1000 / 30); assert.equal(Q.q, 1); assert.equal(run(Q, 300, 8, 1000 / 30), 0); });
test('很慢的手機會降到最低，不會因為降一次不夠就放棄', () => { const Q = new Quality(); run(Q, 30, 45); assert.equal(Q.q, .55); });
