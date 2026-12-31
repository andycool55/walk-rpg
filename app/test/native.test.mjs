// 執行：cd app && npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Drip } from '../src/drip.js';
import { makeGeolocation, makeNative, restore, KEY } from '../src/native.js';
import { pageForApp } from '../build-www.mjs';
globalThis.self = globalThis; globalThis.isSecureContext = false; // walk.js 是寫給瀏覽器的
const { Pace } = await import('../../js/walk.js');

function fakeWalk(o = {}) {
  const L = {}, calls = []; const f = n => (a) => { calls.push([n, a]); return Promise.resolve(o[n]); };
  return { calls, addListener: (n, cb) => { L[n] = cb; }, send: (n, e) => L[n](e), ...Object.fromEntries(['startSteps', 'stopSteps', 'startLocation', 'stopLocation', 'keepAwake', 'loadSave', 'storeSave'].map(n => [n, f(n)])) };
}
const store = (o = {}) => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = v; }, o });

// 模擬真人走路：iPhone 每 gap 秒回報一次，回傳遊戲判斷出的狀態
function walkFor(cadence, gap, secs, gps) {
  const pace = new Pace(), modes = {}; let t = 0, total = 0, sent = 0; const drip = new Drip(n => { total += n; pace.add(n, n * .7, t); });
  for (let i = 1; i <= secs * 10; i++) { t = i / 10; if (gps) pace.setGps(gps, t); if (i % (gap * 10) === 0) { const n = Math.floor(t * cadence) - sent; sent += n; drip.push(n, gap, cadence); } drip.tick(.1); if (t > gap + 6) modes[pace.state(t).mode] = (modes[pace.state(t).mode] || 0) + 1; }
  return { modes, total, sent };
}
test('系統幾秒才回報一次步數，仍判斷成平順的走路，總步數不多不少', () => {
  for (const gap of [2.5, 5]) { const r = walkFor(1.9, gap, 120); assert.deepEqual(Object.keys(r.modes), ["walk"]); assert.ok(r.sent - r.total <= 1.9 * gap + 2 && r.total <= r.sent, JSON.stringify(r)); }
});
test('跑步判斷成跑步，坐車（GPS 很快）不算走路', () => {
  assert.deepEqual(Object.keys(walkFor(2.8, 2.5, 60, 9).modes), ['run']); assert.deepEqual(Object.keys(walkFor(.2, 2.5, 60, 40).modes), ['car']);
});
test('第一次回報一大批步數，不會被當成坐車或跑步', () => {
  const pace = new Pace(), seen = new Set(); let t = 0, n = 0; const d = new Drip(k => { n += k; pace.add(k, k * .7, t); }); d.push(20, 11, 1.8); for (let i = 0; i < 150; i++) { t += .1; d.tick(.1); seen.add(pace.state(t).mode); } assert.equal(n, 20); assert.ok(!seen.has('car') && !seen.has('run'), [...seen].join());
});
test('存檔：app 裡的優先，沒有才沿用網頁那份', async () => {
  let s = store({ [KEY]: '{"lv":1}' }); await restore(fakeWalk({ loadSave: { json: '{"lv":9}' } }), s); assert.equal(s.o[KEY], '{"lv":9}');
  s = store({ [KEY]: '{"lv":3}' }); const w = fakeWalk({ loadSave: {} }); await restore(w, s); assert.deepEqual(w.calls.at(-1), ['storeSave', { json: '{"lv":3}' }]);
});
test('計步：沒有權限時回報原因，不會假裝在計步', async () => {
  const w = fakeWalk({ startSteps: { status: 'denied' } }); let n = 0; assert.equal(await makeNative(w).startSteps(() => n++), 'denied'); w.send('steps', { n: 5, seconds: 2 }); await new Promise(r => setTimeout(r, 300)); assert.equal(n, 0);
});
test('定位：格式和網頁一樣，停止後不再通知', () => {
  const w = fakeWalk(), g = makeGeolocation(w), got = []; const id = g.watchPosition(p => got.push(p)); w.send('location', { latitude: 1, longitude: 2, accuracy: 5, timestamp: 9 }); assert.equal(got[0].coords.speed, null); assert.equal(got[0].coords.latitude, 1); g.clearWatch(id); w.send('location', { latitude: 1, longitude: 2, accuracy: 5, timestamp: 9 }); assert.equal(got.length, 1); assert.equal(w.calls.at(-1)[0], 'stopLocation');
  let once = 0; g.getCurrentPosition(() => once++); w.send('locationError', { code: 2 }); w.send('location', { latitude: 1, longitude: 2, accuracy: 5, timestamp: 9 }); w.send('location', { latitude: 1, longitude: 2, accuracy: 5, timestamp: 9 }); assert.equal(once, 1);
  let code = 0; g.watchPosition(() => { }, e => { code = e.code; }); w.send('locationError', { code: 1 }); assert.equal(code, 1);
});
test('index.html 能換成 app 用的版本', () => { const h = pageForApp(fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8')); assert.match(h, /app\/boot\.js/); assert.doesNotMatch(h, /src="\.\/js\/main\.js"/); });
