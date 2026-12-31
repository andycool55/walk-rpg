const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 200, height: 320 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.route('**/js/main.js', r => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: fs.readFileSync(__dirname + '/../../js/main.js', 'utf8').replace('self.game = {', 'self.X = { hurtEnemy, hurtPlayer, critUp, cardUp, power, gainExp, killEnemy, get worn() { return worn; }, DO, get skillIds() { return skillIds; } }; self.game = {') }));
  await p.goto('http://localhost:5173'); await p.waitForFunction(() => self.game?.info); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById('start').click()); await p.waitForTimeout(500);
  const out = await p.evaluate(async () => {
    const g = game, { P, G, C, J } = g, res = []; g.hold = true; g.renderer.render = () => {}; const R0 = Math.random, ok = (n, a, e, tol = .02) => res.push(`${Math.abs(a - e) <= Math.abs(e) * tol + 1e-9 ? 'ok  ' : 'BAD '} ${n}: 實測 ${+a.toFixed(4)} 應為 ${+e.toFixed(4)}`);
    g.testLv(20); await g.loadKinds(); const clear = () => { for (const s in G.SLOTS) { const q = G.wornOf(g.gear, s); q.c = []; q.n = s === 'weapon' ? 3 : 1; } g.refresh(); };
    const set = async (job, k, times = 1) => { clear(); const q = G.wornOf(g.gear, C.CARDS[k].slot); g.gear.cards[k] = times; for (let i = 0; i < times; i++) if (!C.insert(g.gear, q, k)) res.push('BAD insert ' + k); g.refresh(); };
    const dummy = () => { const s = Math.random; Math.random = R0; let e; for (let i = 0; i < 50 && !e; i++) e = g.spawnEnemy(); Math.random = s; e.hp = e.maxHp = 1e9; e.alpha = 1; e.st = 'chase'; return e; };
    const hit = (o = {}, eo = {}) => { Math.random = () => .5; const e = Object.assign(dummy(), eo), h = e.hp; X.hurtEnemy(e, 10, { x: 0, z: 0, knock: 0, stop: 0, shake: 0, crit: 0, ...o }); Math.random = R0; g.enemies.length = 0; return h - e.hp; };
    const critHit = () => { Math.random = () => .5; const e = dummy(), h = e.hp; X.hurtEnemy(e, 10, { x: 0, z: 0, knock: 0, stop: 0, shake: 0, crit: 1 }); Math.random = R0; g.enemies.length = 0; return h - e.hp; };
    const hurt = () => { Math.random = () => .99; P.inv = 0; P.hp = P.maxHp; P.st = 'move'; X.hurtPlayer(1000, 0, 0); Math.random = R0; return P.maxHp - P.hp; };
    for (const job of ['sword', 'thief', 'mage']) {
      await g.testJob(job); const phys = job !== 'mage'; clear(); const base = hit(), b2 = critHit(), hp0 = P.maxHp, h0 = hurt(), atk0 = P.atk;
      ok(job + ' 爆擊倍數', b2 / base, 1.9); for (const [k, m] of [['wolf', phys ? 1.08 : 1], ['ghost', phys ? 1 : 1.08], ['dragon', 1.06]]) { await set(job, k); ok(`${job} ${k}`, hit() / base, m, .005); } await set(job, 'wolf', 3); ok(job + ' wolf x3', hit() / base, phys ? 1.24 : 1, .005); await set(job, 'skeleton'); ok(job + ' skeleton', P.atk - atk0, .15); await set(job, 'boar'); ok(job + ' boar', critHit() / base, 2.1, .005); await set(job, 'bee'); ok(job + ' bee', X.critUp(), .04); await set(job, 'captain'); ok(job + ' captain 路上', hit() / base, 1, .005); ok(job + ' captain 副本', hit({}, { quest: {} }) / base, 1.15, .005);
      await set(job, 'slime'); ok(job + ' slime', P.maxHp / hp0, 1.05); await set(job, 'frog'); ok(job + ' frog', P.maxHp / hp0, 1.08); await set(job, 'golem'); ok(job + ' golem', hurt() / h0, .94, .005); await set(job, 'stump'); ok(job + ' stump 路上', hurt() / h0, 1, .005);
      await set(job, 'shroom'); P.sp = 0; hit(); ok(job + ' shroom', P.sp, 2.2 * 1.15); 
    }
    await set('mage', 'bat'); { let n = 0; for (let i = 0; i < 4000; i++) { P.inv = 0; P.hp = P.maxHp; P.st = 'move'; X.hurtPlayer(100, 0, 0); if (P.hp === P.maxHp) n++; } ok('bat 閃避', n / 4000, .04, .3); }
    await set('mage', 'chestnut'); { clear; P.st = 'move'; P.hp = 1; g.setSim(null); g.pace.reset(); g.P.tired = false; const paceSteps = () => { g.input.auto = false; let add = 0; for (let i = 0; i < 20; i++) { g.enemies.length = 0; for (let k = 0; k < 15; k++) g.step(.033); g.enemies.length = 0; P.hp = 1; P.st = 'move'; g.walked(1); if (i >= 10) add += P.hp - 1; } return add; }; self.PS = paceSteps; P.hp = 1 + paceSteps(); ok('chestnut 每10步(含飾品 exp)', (P.hp - 1) / P.maxHp, .003, .01); }
    await set('mage', 'imp'); { P.cd = { m_fire: 4 }; g.enemies.length = 0; g.pace.reset(); g.input.auto = false; for (let i = 0; i < 10; i++) g.step(.033); ok('imp 冷卻', (4 - P.cd.m_fire) / .33, 1.06, .1); }
    await set('mage', 'crab'); ok('crab mat', X.worn.mat, .2);
    // 飾品 exp
    { clear(); P.exp = 0; const e = dummy(); e.K = { ...e.K, exp: 100 }; e.lv = P.lv; X.killEnemy(e, 0, 1, { knock: 1 }); ok('飾品經驗', P.exp, 100 * (1 + X.worn.exp)); g.enemies.length = 0; }
    // 副本 stump
    // 被動技能
    const sk = (id, lv) => { for (const q in g.hero.sk) delete g.hero.sk[q]; g.hero.sk[id] = lv; g.refresh(); };
    clear(); await g.testJob('sword'); sk('x', 0); let base = hit(), bn = hit({ normal: true }), hp0 = P.maxHp, h0 = hurt(); sk('n_combo', 5); ok('n_combo', hit({ normal: true }) / bn, (P.atk * 1.2) / P.atk, .005); ok('n_combo 非普攻', hit() / base, 1, .005); sk('n_body', 5); ok('n_body', P.maxHp / hp0, 1.1); sk('s_master', 10); ok('s_master', hit() / base, 1.2, .005); sk('s_body', 10); ok('s_body', P.maxHp / hp0, 1.2); sk('n_aid', 5); { P.aid = 0; Math.random = () => .99; P.inv = 0; P.st = 'move'; P.hp = P.maxHp * .35; X.hurtPlayer(P.maxHp * .15, 0, 0); Math.random = R0; ok('n_aid', P.hp / P.maxHp, .35 - .15 * G.taken(X.worn.def) + .3, .02); }
    sk('s_march', 5); { g.pace.reset(); P.hp = 1 + PS(); ok('s_march', (P.hp - 1) / P.maxHp, .025, .01); }
    await g.testJob('mage'); sk('x', 0); base = hit(); h0 = hurt(); sk('m_master', 10); ok('m_master', hit() / base, 1.2, .005); sk('m_guard', 5); ok('m_guard', hurt() / h0, .85, .005); sk('m_calm', 5); { P.cd = { m_fire: 4 }; g.enemies.length = 0; g.setSim({ name: 'x', kmh: 5.4, cadence: 120 }); g.input.auto = false; for (let i = 0; i < 60; i++) g.step(.033); g.enemies.length = 0; P.cd.m_fire = 4; for (let i = 0; i < 10; i++) g.step(.033); ok('m_calm', (4 - P.cd.m_fire) / .33, 1.1, .05); g.setSim(null); }
    await g.testJob('thief'); sk('t_dodge', 10); { let n = 0; for (let i = 0; i < 4000; i++) { P.inv = 0; P.hp = P.maxHp; P.st = 'move'; X.hurtPlayer(100, 0, 0); if (P.hp === P.maxHp) n++; } ok('t_dodge', n / 4000, .3, .1); } sk('t_light', 5); g.setSim({ name: 'x', kmh: 5.4, cadence: 120 }); for (let i = 0; i < 60; i++) g.step(.033); ok('t_light 快走', X.critUp(), .1); g.setSim({ name: 'x', kmh: 3.2, cadence: 90 }); for (let i = 0; i < 60; i++) g.step(.033); ok('t_light 慢走(不該有)', X.critUp(), 0); g.setSim(null);
    sk('t_double', 10); { let h = 0; for (let i = 0; i < 3000; i++) { const s = R0; const e = dummy(); const a = g.info().combo; X.hurtEnemy(e, 1, { x: 0, z: 0, knock: 0, stop: 0, shake: 0, crit: 0, normal: true }); h += g.info().combo - a; g.enemies.length = 0; } ok('t_double', h / 3000 - 1, .5, .1); }
    return res;
  });
  console.log(out.join('\n')); await b.close();
})();
