// 街道地面先畫好存起來的版本，跟每格重畫的版本比對，兩張應該幾乎一樣。node ground.cjs [截圖資料夾]
const { open } = require('./lib.cjs'), dir = process.argv[2];
(async () => { const { b, p } = await open({ url: process.env.URL2, ctx: { viewport: { width: 200, height: 420 }, deviceScaleFactor: 2 } }), ok = (n, r) => console.log(r.mean < 1 && r.miss < .005 ? '✓' : '✗', n, JSON.stringify(r));
  await p.evaluate(() => { const g = game, r = g.renderer, real = r.render; g.hold = true; self.quick = n => { r.setPixelRatio(.1); for (let i = 0; i < n; i++) g.step(.033); r.setPixelRatio(2); };
    self.compare = () => { const gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, U = g.street.bake.U.gbMin.value, keep = U.clone(), shot = () => { g.step(.00001); const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }, a = shot(); U.set(1e6, 1e6); const c = shot(); U.copy(keep); g.step(.00001);
      // 用 8×8 點的平均來比，不受影子顆粒影響；miss = 差很多的格子比例
      let mean = 0, max = 0, miss = 0, n = 0; for (let y = 0; y + 8 <= h; y += 8) for (let x = 0; x + 8 <= w; x += 8) { let d = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const k = ((y + j) * w + x + i) * 4; d += a[k + 1] - c[k + 1]; } d = Math.abs(d / 64); mean += d; if (d > max) max = d; if (d > 12) miss++; n++; } const B = g.street.bake; return { mean: +(mean / n).toFixed(2), max: +max.toFixed(1), miss: +(miss / n).toFixed(4), 已存: B.ok.filter(v => v).length, 還沒存: B.todo.length }; }; });
  const go = (n, f) => p.evaluate(f).then(() => p.evaluate(() => compare())).then(r => ok(n, r)).then(() => dir && p.screenshot({ path: `${dir}/${n}.png` }));
  await go('剛開始', () => quick(40)); await go('跑步 60 秒', () => { game.setSim({ name: 'x', kmh: 9, cadence: 160 }); game.input.auto = true; quick(1800); }); await go('轉鏡頭', () => { game.turn(2.3); quick(3); });
  await go('拉遠', () => { game.input.zoom = 1.7; quick(30); }); await p.evaluate(() => { game.input.zoom = 1; });
  await go('走到池塘邊', () => { game.setSim(null); const s = game.street; s.nav.jump('park'); game.P.pos.set(s.nav.pos.x, 0, s.nav.pos.z); quick(60); });
  await go('打王回來', () => { game.arrive({ event: 'boss', name: 'x', label: 'x', node: 'park' }); quick(20); document.getElementById('leave').click(); document.getElementById('leave').click(); quick(30); });
  if (!process.env.OFFLINE) { const real = await p.evaluate(() => game.loadMap(25.0408, 121.5215)); if (real) await go('真實地圖', () => { quick(60); }); else console.log('－ 真實地圖載入失敗，略過'); }
  if (p.errs.length) console.log('✗', p.errs.join()); await b.close(); })();
