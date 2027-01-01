const { chromium } = require('playwright');
exports.open = async (o = {}) => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
  const c = await b.newContext({ viewport: { width: 200, height: 320 }, ...(o.ctx || {}) }), p = await c.newPage(); p.errs = [];
  p.on('pageerror', e => { p.errs.push(e.message); console.log('ERR', (e.stack || e.message).split('\n').slice(0, 4).join(' ◂ ')); }); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!/GPU stall|GL Driver/.test(t)) console.log(m.type(), t.slice(0, 200)); } });
  if (o.init) await p.addInitScript(o.init, o.arg);
  await p.goto(o.url || 'http://localhost:5173'); await Promise.race([p.waitForFunction(() => self.game?.info, null, { timeout: 90000 }), new Promise((_, no) => p.on('pageerror', e => no(e)))]); // 程式壞掉就馬上停，不用等到逾時
  await p.waitForTimeout(600);
  if (o.go !== false) { await p.evaluate(() => document.getElementById('start').click()); await p.waitForTimeout(700); }
  return { b, c, p };
};
