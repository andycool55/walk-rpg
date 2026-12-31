// 量測順暢度和耗電相關的數字：node perf.cjs [遊戲資料夾] [load|run|all]。改之前和改之後各跑一次來比較
// 電腦上的「畫一格」用軟體繪圖，跟手機的絕對時間不同，只能看前後比例
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../..')), what = process.argv[3] || 'all', out = {};
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, r) => { // 照 GitHub Pages 的樣子：文字檔壓縮、快取 10 分鐘、有 ETag
  let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const s = fs.statSync(f), tag = `"${s.size}-${s.mtimeMs}"`, x = path.extname(f); if (q.headers['if-none-match'] === tag) { r.writeHead(304, { ETag: tag, 'Cache-Control': 'max-age=600' }); return r.end(); }
  let b = fs.readFileSync(f); const h = { 'Content-Type': types[x] || 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: tag }; if (/html|js|json/.test(x)) { b = zlib.gzipSync(b); h['Content-Encoding'] = 'gzip'; } r.writeHead(200, h); r.end(b);
});
const hook = () => { // 記下繪圖卡用了多少記憶體
  const G = self.GPU = { tex: new Map(), buf: new Map(), up: 0, draws: 0, frames: 0 }, W = WebGL2RenderingContext.prototype, wrap = (n, f) => { const o = W[n]; W[n] = function (...a) { f.call(this, a); return o.apply(this, a); }; }; let bound = {}, bb = {}, unit = 0;
  wrap('activeTexture', a => unit = a[0]); wrap('bindTexture', a => bound[unit + ':' + a[0]] = a[1]); wrap('deleteTexture', a => G.tex.delete(a[0])); wrap('bindBuffer', a => bb[a[0]] = a[1]); wrap('deleteBuffer', a => G.buf.delete(a[0]));
  wrap('texStorage2D', a => G.tex.set(bound[unit + ':' + a[0]], a[3] * a[4] * 4 * (a[1] > 1 ? 1.333 : 1))); wrap('texImage2D', a => { const t = bound[unit + ':' + a[0]]; if (a[1] === 0 && a.length === 9 && t) G.tex.set(t, a[3] * a[4] * 4); });
  wrap('bufferData', a => { const n = typeof a[1] === 'number' ? a[1] : a[1]?.byteLength || 0; G.buf.set(bb[a[0]], n); G.up += n; }); wrap('bufferSubData', a => G.up += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : a[2].byteLength);
};
const saveData = { rate: 2, lv: 25, exp: 0, job: 'sword', prog: { novice: { lv: 10, exp: 0 }, sword: { lv: 25, exp: 0 } }, steps: 5000 };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const page = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...o }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.addInitScript(hook); await p.addInitScript(s => { if (!localStorage.getItem('walk-rpg-save')) localStorage.setItem('walk-rpg-save', JSON.stringify(s)); }, saveData); return { c, p }; };
  const ready = p => p.waitForFunction(() => /點一下開始/.test(document.querySelector('#go span')?.textContent), null, { timeout: 180000, polling: 50 });
  if (what !== 'run') for (const [name, again] of [['第一次開', 0], ['十分鐘後再開', 1]]) {
    const { c, p } = again ? out._ : await page(); out._ = { c, p }; const s = await c.newCDPSession(p); let bytes = 0, reqs = 0; await s.send('Network.enable'); s.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; reqs++; });
    await s.send('Network.emulateNetworkConditions', { offline: false, latency: 70, downloadThroughput: 1.2e6, uploadThroughput: 5e5 }); await s.send('Emulation.setCPUThrottlingRate', { rate: 3 });
    const t = Date.now(); if (again) await p.reload({ waitUntil: 'commit' }); else await p.goto(url, { waitUntil: 'commit' }); await ready(p); out[name] = { 秒: (Date.now() - t) / 1000, 下載KB: Math.round(bytes / 1024), 檔案數: reqs, 主執行緒最長卡住ms: await p.evaluate(() => new Promise(r => { let m = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) m = Math.max(m, e.duration); }).observe({ type: 'longtask', buffered: true }); setTimeout(() => r(Math.round(m)), 100); })) };
    await s.detach(); if (again) await c.close(); }
  delete out._;
  if (what !== 'load') { const { c, p } = await page(); await p.goto(url); await ready(p); await p.evaluate(() => { game.hold = true; document.getElementById('start').click(); }); await p.waitForTimeout(1500);
    out.執行 = await p.evaluate(async () => { let s = 7; Math.random = () => ((s = s * 16807 % 2147483647) / 2147483647); const g = game, gl = g.renderer.getContext(), px = new Uint8Array(4), r = {}, real = g.renderer.render.bind(g.renderer), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
      g.setSim({ name: 'x', kmh: 5.4, cadence: 120 }); for (let i = 0; i < 600; i++) { g.renderer.render = () => { }; g.step(1 / 60); } gc(); await new Promise(q => setTimeout(q, 300));
      const h0 = performance.memory.usedJSHeapSize; let t = performance.now(); for (let i = 0; i < 1800; i++) g.step(1 / 60); r['每格程式運算ms'] = (performance.now() - t) / 1800; r['每格產生垃圾KB'] = (performance.memory.usedJSHeapSize - h0) / 1800 / 1024;
      g.renderer.render = real; g.renderer.setPixelRatio(.1); for (let i = 0; i < 40; i++) g.step(1 / 60); g.renderer.setPixelRatio(2); r['地面還沒存的塊'] = g.street.bake?.todo.length; const calls = [], tris = [], ms = [], sub = []; g.step(1 / 60); const u0 = GPU.up; for (let i = 0; i < 40; i++) { t = performance.now(); g.step(1 / 60); sub.push(performance.now() - t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms.push(performance.now() - t); calls.push(g.renderer.info.render.calls); tris.push(g.renderer.info.render.triangles); }
      ms.sort((a, b) => a - b); r['畫一格ms（軟體繪圖，取中位）'] = ms[20]; r['送出繪圖指令ms'] = avg(sub); r['繪圖指令數'] = avg(calls); r['三角形數'] = Math.round(avg(tris)); r['每格上傳KB'] = (GPU.up - u0) / 40 / 1024; r['貼圖MB'] = [...GPU.tex.values()].reduce((x, y) => x + y, 0) / 1e6; r['模型MB'] = [...GPU.buf.values()].reduce((x, y) => x + y, 0) / 1e6; gc(); r['程式記憶體MB'] = performance.memory.usedJSHeapSize / 1e6; r['解開的圖MB'] = Object.values(g.atlas).reduce((x, a) => x + (a.im?.width ? a.w * a.h * 4 : 0), 0) / 1e6;
      r.info = JSON.stringify(g.info()); for (const k in r) if (typeof r[k] === 'number') r[k] = +r[k].toFixed(2); return r; }); await c.close(); }
  console.log(JSON.stringify(out, null, 1)); await b.close(); srv.close();
})();
