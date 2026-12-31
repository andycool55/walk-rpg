// 手指操作：自動走路時推搖桿會馬上聽你的、放開後接回自動；轉鏡頭跟得上手指；從螢幕左邊推不會變成上一頁；縮放會記住。node touch.cjs
const { open } = require('./lib.cjs');
(async () => {
  const { b, c, p } = await open({ url: process.env.URL2, ctx: { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true } }), ok = (n, v, x = '') => console.log(v ? '✓' : '✗', n, x), cdp = await c.newCDPSession(p);
  const touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  // 自己一格一格推進，結果不受電腦快慢影響
  await p.evaluate(() => { const g = game; g.hold = true; g.renderer.render = () => { }; g.input.auto = true; self.run = s => { for (let i = 0; i < Math.round(s * 60); i++) g.step(1 / 60); }; run(.5); self.tap = []; for (const id of ['zone', 'cam']) document.getElementById(id).addEventListener('touchstart', e => setTimeout(() => tap.push(e.defaultPrevented))); });
  const at = () => p.evaluate(() => ({ x: game.P.pos.x, z: game.P.pos.z, auto: game.P.auto, toast: document.getElementById('toast')?.textContent || '' }));
  const a = await at(); ok('先是自動', a.auto); await touch('touchStart', [6, 560]); await touch('touchMove', [66, 560]); await p.evaluate(() => run(.05)); const h = await at(); ok('一推搖桿，下一格就改成手動', !h.auto);
  await p.evaluate(() => { for (const e of game.enemies) e.st = 'dead'; run(.6); }); const m = await at(); ok('往推的方向走', m.x - h.x > 1.2 && Math.abs(m.z - h.z) < 1, `右 ${(m.x - h.x).toFixed(2)}、下 ${(m.z - h.z).toFixed(2)} 單位`);
  await touch('touchEnd'); await p.evaluate(() => run(.8)); ok('剛放開先站著', !(await at()).auto); await p.evaluate(() => run(.6)); ok('放開 1.4 秒內接回自動', (await at()).auto);
  const yaw = () => p.evaluate(() => game.camYaw); const y0 = await yaw(); await touch('touchStart', [230, 330]); await touch('touchMove', [130, 330]); await p.evaluate(() => run(.1)); const y1 = await yaw(); await p.evaluate(() => run(.6)); const y2 = await yaw(); await touch('touchEnd');
  ok('轉鏡頭：0.1 秒內跟上 9 成', Math.abs(y1 - y0) > .9 * Math.abs(y2 - y0) && Math.abs(y2 - y0) > .5, `${((y1 - y0) / (y2 - y0) * 100).toFixed(0)}%，共 ${((y2 - y0) * 57.3).toFixed(0)} 度`);
  ok('碰到搖桿和鏡頭區時擋掉瀏覽器手勢', await p.evaluate(() => tap.length >= 2 && tap.every(Boolean)));
  await touch('touchStart', [150, 260], [210, 260]); await touch('touchMove', [140, 260], [220, 260]); await touch('touchMove', [130, 260], [230, 260]); await touch('touchEnd'); const z = await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); return [game.input.zoom, JSON.parse(localStorage.getItem('walk-rpg-view')).zoom]; }); ok('兩指縮放會記住', z[0] !== 1 && Math.abs(z[0] - z[1]) < .01, z.map(v => v?.toFixed(2)).join(' → '));
  if (p.errs.length) console.log('✗', p.errs.join()); await b.close();
})();
