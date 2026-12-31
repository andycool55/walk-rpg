// node career.cjs job mode stepsPerDay maxLv
const { open } = require('./lib.cjs'); const [job = 'sword', mode = 'normal', spd = 3000, maxLv = 41, maxDays = 60] = process.argv.slice(2);
const ORDER = { novice: ['n_combo', 'n_body', 'n_aid'],
 sword: [['s_heavy', 3], ['s_spin', 5], ['s_heavy', 5], ['s_ult', 1], ['s_dash', 1], ['s_master', 10], ['s_ult', 5], ['s_body', 9], ['s_heavy', 10], ['s_march', 5]],
 thief: [['t_blink', 3], ['t_poison', 5], ['t_blink', 5], ['t_ult', 1], ['t_knife', 1], ['t_double', 10], ['t_ult', 5], ['t_dodge', 8], ['t_poison', 10], ['t_light', 5]],
 mage: [['m_fire', 3], ['m_bolt', 5], ['m_fire', 5], ['m_ult', 1], ['m_ice', 3], ['m_master', 10], ['m_ult', 5], ['m_guard', 5], ['m_fire', 10], ['m_calm', 5], ['m_bolt', 10]] }[job] ;
(async () => {
  const { b, p } = await open();
  await p.evaluate(({ job, mode, ORDER }) => {
    const g = game; g.hold = true; g.renderer.render = () => {}; const Q = self.Q = { rows: [], steps: 0, roadDead: 0, t: 0, day: 0, log: [], drops: { gear: 0, card: 0 }, mats: 0 };
    const O = Array.isArray(ORDER) ? ORDER : [];
    Q.learn = () => { const h = g.hero; let ch = false; for (const id of ['n_combo', 'n_body', 'n_aid']) while (g.J.canLearn(h, id)) { g.J.learn(h, id); ch = true; } for (const [id, n] of O) { while (g.J.level(h, id) < n && g.J.canLearn(h, id)) { g.J.learn(h, id); ch = true; } if (g.J.level(h, id) < n && g.J.canLearn(h, id) === false && g.J.left(h, job) <= 0) break; } if (ch) { g.refresh(); g.buttons(); } };
    const RANK = { sword: ['wolf', 'skeleton', 'bee', 'boar', 'captain'], thief: ['wolf', 'skeleton', 'bee', 'boar', 'captain'], mage: ['ghost', 'skeleton', 'bee', 'boar', 'captain'] }[job];
    Q.gear = () => { if (mode === 'lazy') return; const G = g.G, B = g.gear, P = g.P; G.wearBest(B, g.hero.job, P.lv); for (const j of G.junk(B, g.hero.job, P.lv)) G.salvage(B, j);
      for (const q of [...B.bag]) { const r = G.promising?.(B, q, g.hero.job, P.lv); if (r && B.mats[G.matOf(q)] >= r - q.r) { while (q.r < r) if (G.refine(B, q) === null) break; } } G.wearBest(B, g.hero.job, P.lv); const w = Object.keys(G.SLOTS).map(s => G.wornOf(B, s)).filter(Boolean); for (const s of ['weapon', 'armor', 'shoes', 'head', 'cloak']) { const q = G.wornOf(B, s); if (!q || !G.canWear(q, g.hero.job, P.lv)) continue; const goal = mode === 'hard' ? 10 : G.safeOf(q); while (q.r < goal && B.mats[G.matOf(q)] > 0) G.refine(B, q); }
      for (const q of w) for (const k of [...RANK, ...Object.keys(g.C.CARDS)]) while (q.c.length < q.n && g.C.fits(q, k) && B.cards[k] > 0) if (!g.C.insert(B, q, k)) break; g.refresh(); };
    Q.run = (n, stop) => { const P = g.P; for (let i = 0; i < n; i++) { const was = P.st; g.step(.033); Q.t += .033; if (P.st === 'dead' && was !== 'dead') { if (g.where() === 'street') Q.roadDead++; else Q.qDead++; } if (stop && stop()) return true; } return false; };
    Q.fight = async ev => { const t = Q.t; let d = 0, done = false, tries = 0; while (!done && tries < 5) { tries++; Q.qDead = 0; let q0; g.arrive({ event: ev, name: 'x', node: 0, count: 14, atOnce: 6, exp: 180 }); if (tries === 1) g.F.count(g.feat, 'spots'); if (ev === 'treasure') return null; q0 = g.quest(); if (ev === 'boss') await g.loadBoss?.(); Q.run(12000, () => !g.quest()); done = q0.kills >= q0.total; d += Q.qDead; Q.run(130, () => g.where() === 'street'); } return { s: Math.round(Q.t - t), d, done, tries }; };
  }, { job, mode, ORDER });
  let mark = 0; const rows = []; let next = 1;
  for (let day = 1; day <= +maxDays; day++) {
    const r = await p.evaluate(async ({ job, spd }) => {
      const g = game, Q = self.Q, P = g.P, out = { lv0: P.lv }; Q.day++; g.gear.day.d = g.feat.day.d = ''; await g.loadKinds(); g.setSim({ name: 'q', kmh: 5.4, cadence: 120 }); g.input.auto = true; g.autoSpot = true; const rd0 = Q.roadDead, k0 = g.info().kills, t0 = Q.t;
      let n = Math.round(spd / 120 * 60 / .033), half = Math.floor(n / 6); out.minHp = 1; out.levels = [];
      for (let k = 0; k < 6; k++) { let lv = P.lv; for (let c = 0; c < half; c += 600) { Q.run(600); out.minHp = Math.min(out.minHp, P.hp / P.maxHp); Q.learn(); Q.gear(); if (P.lv !== lv) { lv = P.lv; out.levels.push([lv, Math.round((Q.day - 1) * spd + (k * half + c + 600) * .033 * 2)]); await g.loadKinds(); } }
        if (k === 1) { if (g.J.ready(g.hero)) { g.takeTrial(job); Q.run(9200); g.reached({ event: 'dungeon' }); g.reached({ event: 'treasure' }); } Q.fight('treasure'); if (g.hero.job === 'novice' && g.hero.pass) { await g.changeJob(job); out.changed = [P.lv, Q.day]; } Q.learn(); Q.gear(); }
        if (k === 2) out.dungeon = await Q.fight('dungeon'); if (k === 4) out.boss = await Q.fight('boss'); await new Promise(r => setTimeout(r, 5)); }
      Q.gear(); out.kills = g.info().kills - k0; out.rd = Q.roadDead - rd0; out.lv = P.lv; out.job = g.hero.prog[g.hero.job].lv; out.mats = { ...g.gear.mats }; out.gear = Object.keys(g.G.SLOTS).map(s => { const q = g.G.wornOf(g.gear, s); return q ? q.set[0] + q.r + (q.c.length ? '*' + q.c.length : '') : '-'; }).join(' '); out.cards = Object.values(g.gear.dex).reduce((a, d) => a + d.n, 0); out.hp = P.maxHp; out.atk = +P.atk.toFixed(2); out.bag = g.gear.bag.length; out.un = g.J.points(g.hero); return out;
    }, { job, spd: +spd });
    console.log(`${job}/${mode} D${day} Lv${r.lv0}→${r.lv} job${r.job} kills${r.kills} 路倒${r.rd} minHP${Math.round(r.minHp * 100)}% 副本${r.dungeon.s}s死${r.dungeon.d}試${r.dungeon.tries}${r.dungeon.done ? '' : '!!未完'} 王${r.boss.s}s死${r.boss.d}試${r.boss.tries}${r.boss.done ? '' : '!!未完'} 刃${r.mats.blade}甲${r.mats.plate} 卡${r.cards} [${r.gear}] atk${r.atk} hp${r.hp} bag${r.bag} 剩點${r.un}${r.changed ? ' 轉職@Lv' + r.changed[0] : ''}`);
    if (r.lv >= +maxLv) break;
  }
  if (p.errs.length) console.log('ERRS', p.errs); await b.close();
})();
