// 據點冷卻和跳級挑戰：node spot.cjs。打贏、打輸、重開後的冷卻，路上一直倒下會自動退級
const { open } = require('./lib.cjs');
(async () => {
  const { b, p } = await open(); let bad = 0; const ok = (t, v) => { if (!v) bad++; console.log(v ? '✓' : '✗', t); };
  const r = await p.evaluate(async () => {
    const g = game, { P, places } = g, out = {}; g.hold = true; g.renderer.render = () => { }; g.input.auto = true; const run = s => { for (let t = 0; t < s; t += .033) g.step(.033); }, toasts = () => document.getElementById('toast')?.textContent || '';
    P.lv = 12; g.refresh(true); await g.loadKinds(); const L = () => places.list(true), at = n => L().find(q => q.p.name === n), home = () => { for (let i = 0; i < 400 && g.where() !== 'street'; i++) g.step(.033); };
    const meet = n => { const q = at(n); g.street.nav.jump(q.p.node); places.near('walk'); return places.face()?.name; };
    out.face = meet('公園'); places.accept(); out.fight = g.quest()?.p.event; out.start = Math.round(at('公園').wait); await g.loadBoss(); run(2.5);
    for (let i = 0; i < 2 && g.quest(); i++) document.getElementById('leave').click(); home(); out.lose = Math.round(at('公園').wait); out.again = meet('公園') || '沒有'; out.goal = document.getElementById('goal').textContent;
    g.autoSpot = true; out.face2 = meet('車站'); const e0 = P.exp + 0, j0 = g.hero.prog[g.hero.job].exp, l0 = P.lv; places.accept(); for (let i = 0; i < 9000 && g.quest(); i++) { g.step(.033); P.hp = P.maxHp; for (const e of g.enemies) if (e.st !== 'dead' && e.alpha >= .5) e.hp = Math.min(e.hp, 1); } out.done = g.feat.n.dungeon; out.exp = [l0, e0, P.lv, P.exp, g.hero.prog[g.hero.job].exp - j0]; home(); out.win = Math.round(at('車站').wait); places.go(at('車站').p); out.raw = localStorage.getItem('walk-rpg-cd');
    g.goalPage.open(true); out.btn = [...document.querySelectorAll('#goalrows .spots ~ .item')].map(x => x.textContent); g.goalPage.open(false);
    g.setLeap('road', 20); await g.loadKinds(); run(.5); g.setSim({ name: 'x', kmh: 5.4, cadence: 120 }); out.leap = []; for (let t = 0; t < 400; t += .033) { g.step(.033); if (out.leap.at(-1) !== g.road.leap.road) out.leap.push(g.road.leap.road); } g.setSim(null); out.mob = Math.max(...g.enemies.map(e => e.lv), 0); return out;
  }); console.log(JSON.stringify(r, null, 1));
  ok('走到據點會出現挑戰', r.face === '公園' && r.fight === 'boss' && r.face2 === '車站'); ok('離開後冷卻 5 分鐘，不能馬上再打', r.lose > 290 && r.lose <= 300 && r.again === '沒有' && /冷卻中/.test(r.goal)); ok('打贏後冷卻 30 分鐘', r.win > 1700 && r.win <= 1800); ok('存檔裡沒有地點名稱', r.raw && !/公園|車站/.test(r.raw)); ok('路上一直倒下會自動退級', r.leap.length > 1 && r.leap[1] === 15);
  await p.reload(); await p.waitForFunction(() => self.game?.info); const w = await p.evaluate(() => game.places.list(true).map(q => [q.p.name, Math.round(q.wait)])); console.log(JSON.stringify(w)); ok('重開遊戲後冷卻還在', w.find(q => q[0] === '車站')[1] > 1700); ok('沒有錯誤', !p.errs.length); await b.close(); process.exit(bad ? 1 : 0);
})();
