// 產生技能頁用的二轉職業樣子 sprites/gear/looks2.webp（穿曙光套裝）：改了二轉的造型後重跑。node looks.cjs
const { open } = require('./lib.cjs'), fs = require('fs'), path = require('path');
(async () => {
  const { b, p } = await open(process.env.URL2 ? { url: process.env.URL2 } : {}); const l = await p.evaluate(async () => {
    const g = game, out = []; g.hold = true; g.testLv(45); for (const j of Object.keys(g.J.JOBS).filter(g.J.isSecond)) { await g.testJob(j); g.testLv(45); g.refresh(true); for (let i = 0; i < 60 && !Object.values(g.doll.layers).some(n => n.includes('dawn')); i++) await new Promise(r => setTimeout(r, 100)); const c = document.createElement('canvas'); c.width = 228; c.height = 252; await g.portrait(j, c); out.push(c); }
    const c = document.createElement('canvas'); c.width = 228 * out.length; c.height = 252; out.forEach((q, i) => c.getContext('2d').drawImage(q, i * 228, 0)); return c.toDataURL('image/webp', 1); });
  const f = path.join(__dirname, '../../sprites/gear/looks2.webp'); fs.writeFileSync(f, Buffer.from(l.split(',')[1], 'base64')); console.log(f, fs.statSync(f).size, p.errs); await b.close();
})();
