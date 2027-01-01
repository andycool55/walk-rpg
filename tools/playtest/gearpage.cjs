// 裝備頁打開會不會卡：背包放 78 件，電腦放慢 4 倍，看最長卡多久。node gearpage.cjs [截圖檔]
const { open } = require('./lib.cjs');
(async () => {
  const save = { rate: 2, lv: 45, exp: 0, job: 'blade', prog: { novice: { lv: 10, exp: 0 }, sword: { lv: 40, exp: 0 }, blade: { lv: 20, exp: 0 } }, steps: 5000 };
  const { b, c, p } = await open({ url: process.env.URL2, ctx: { viewport: { width: 390, height: 664 }, deviceScaleFactor: 2 }, init: s => localStorage.setItem('walk-rpg-save', JSON.stringify(s)), arg: save }), cdp = await c.newCDPSession(p);
  await p.evaluate(() => { const g = game; g.hold = true; g.renderer.render = () => { }; for (let i = 0; i < 400 && g.gear.bag.length < 78; i++) g.G.sample(g.gear, i % 2 ? 'boss' : 'dungeon', 'sword', 45); self.LT = []; new PerformanceObserver(l => { for (const e of l.getEntries()) LT.push(Math.round(e.duration)); }).observe({ entryTypes: ['longtask'] }); });
  await p.waitForTimeout(500); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  for (const k of ['第一次打開', '再打開']) {
    const t = await p.evaluate(async () => { LT.length = 0; const t = performance.now(); document.getElementById('gearb').click(); await new Promise(r => requestAnimationFrame(() => setTimeout(r))); return Math.round(performance.now() - t); }); await p.waitForTimeout(1000);
    const { m, drawn, icons } = await p.evaluate(() => { const d = document.querySelector('.doll>canvas'), a = d.getContext('2d').getImageData(0, 0, d.width, d.height).data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i]) n++; return { m: Math.max(0, ...LT), drawn: n > 5000, icons: document.querySelectorAll('#gearrows .ic.art').length }; });
    console.log(m < 250 && drawn && icons > 78 ? '✓' : '✗', k, `${t} 毫秒出現，最長卡 ${m} 毫秒，角色${drawn ? '有' : '沒'}畫出來，裝備圖 ${icons} 張`); if (process.argv[2]) await p.screenshot({ path: process.argv[2] }); await p.evaluate(() => game.bagPage.open(false)); await p.waitForTimeout(200);
  }
  if (p.errs.length) console.log('✗', p.errs.join()); await b.close();
})();
