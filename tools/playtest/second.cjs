// 二轉試打。node second.cjs [boss|dungeon|road|all] [角色等級] [次數] [職業,職業] [二轉職業等級]
// 環境變數 SP=1 可以試不同的大招集氣倍數（TUNE.sp.gain）。
// all：技能全部點滿，輪流帶，確認每一招都放得出來、沒有錯誤。其他：照 BUILD 的點法，用自動戰鬥比快慢和倒下次數
const { open } = require('./lib.cjs'), [mode = 'boss', lv = 45, runs = 6, only = '', jl = 40] = process.argv.slice(2);
const N = { n_combo: 5, n_body: 4 }, SW = { s_heavy: 5, s_spin: 5, s_master: 10, s_body: 10, s_ult: 5, s_march: 4 }, SG = { s_heavy: 10, s_master: 10, s_body: 10, s_spin: 5, s_march: 4 }, TH = { t_blink: 5, t_poison: 10, t_double: 10, t_dodge: 10, t_light: 4 }, TR = { t_blink: 5, t_poison: 5, t_double: 10, t_dodge: 10, t_light: 2, t_knife: 2, t_ult: 5 }, MW = { m_fire: 5, m_bolt: 5, m_ice: 5, m_master: 10, m_guard: 5, m_calm: 5, m_ult: 4 }, MS = { m_fire: 10, m_ice: 6, m_bolt: 3, m_master: 10, m_guard: 5, m_calm: 5 };
// 職業: [一轉點法, 二轉點法, 帶的三招, 大招]，每種都是 39 點
const BUILD = {
  sword: [{ s_heavy: 10, s_spin: 5, s_master: 10, s_body: 9, s_ult: 5 }], thief: [{ t_blink: 10, t_poison: 10, t_double: 10, t_dodge: 4, t_ult: 5 }], mage: [{ m_fire: 10, m_bolt: 10, m_ice: 4, m_master: 10, m_ult: 5 }],
  blade: [SW, { b_quick: 10, b_pierce: 7, b_wave: 5, b_crit: 7, b_march: 5, b_ult: 5 }, ['b_quick', 'b_pierce', 'b_wave'], 'b_ult'], guard: [SG, { g_block: 10, g_bash: 5, g_shield: 3, g_cross: 10, g_reflect: 5, g_march: 1, g_ult: 5 }, ['g_bash', 'g_cross', 's_heavy'], 'g_ult'],
  shade: [TH, { a_katar: 10, a_sonic: 10, a_vital: 5, a_fog: 5, a_cloak: 4, a_ult: 5 }, ['a_sonic', 't_poison', 'a_fog'], 'a_ult'], drifter: [TR, { r_back: 10, r_strip: 10, r_raid: 5, r_loot: 4, r_stalk: 5, r_ult: 5 }, ['r_back', 'r_strip', 'r_raid'], 'r_ult'],
  star: [MW, { w_ball: 10, w_storm: 10, w_focus: 10, w_march: 4, w_ult: 5 }, ['w_storm', 'w_ball', 'm_fire'], 'w_ult'], scholar: [MS, { e_endow: 9, e_quake: 5, e_auto: 10, e_free: 5, e_break: 5, e_ult: 5 }, ['e_endow', 'm_fire', 'e_quake'], 'e_ult'],
};
(async () => {
  const { b, p } = await open(process.env.URL2 ? { url: process.env.URL2 } : {}); let bad = 0;
  await p.evaluate(async ([lv, sp]) => { const g = game; if (sp) g.TUNE.sp.gain = +sp; g.hold = true; g.renderer.render = () => { }; g.testLv(lv); await g.loadKinds(); }, [+lv, process.env.SP]);
  for (const j of only ? only.split(',') : Object.keys(BUILD)) {
    if (mode === 'all' && !BUILD[j][1]) continue; await p.evaluate(j => game.testJob(j), j); await p.waitForTimeout(300); if (await p.evaluate(j => game.hero.job !== j, j)) { console.log(j, '還沒開放'); continue; }
    const out = []; for (let k = 0; k < +runs; k++) out.push(await p.evaluate(async ({ B: [a, two, load, ult], N, lv, mode, jl, k }) => {
      const g = game, { J, P } = g, h = g.hero, S = J.SKILLS, all = mode === 'all'; for (const q in h.sk) delete h.sk[q]; h.prog[h.job] = { lv: all ? 40 : jl, exp: 0 };
      if (all) for (const j of J.active(h)) for (const q of J.JOBS[j].skills) h.sk[q] = S[q].max; else { Object.assign(h.sk, N, a); for (let go = true; go;) { go = false; for (const q in two) if (J.level(h, q) < two[q] && J.canLearn(h, q)) { h.sk[q] = J.level(h, q) + 1; go = true; } } }
      const acts = all ? J.JOBS[h.job].skills.filter(q => S[q].type === 'active') : load; J.pack(h, acts, ult || null); g.testLv(lv); g.refresh(true); g.buttons();
      for (let i = 0; i < 600 && (g.where() !== 'street' || P.st === 'dead'); i++) g.step(.033); g.enemies.length = 0; P.tired = false; P.hp = P.maxHp; P.sp = 40; P.cd = {}; P.aid = 0;
      g.autoSpot = true; g.setSim({ name: '快走', kmh: 5.4, cadence: 120 }); g.input.auto = true; const road = mode === 'road', used = new Set(), k0 = g.info().kills; let ults = 0, t = 0, t0 = null, dead = 0, was = false, hits = 0, hp = P.hp, sp = P.sp;
      if (!road) g.arrive({ event: mode === 'boss' || (all && k % 2) ? 'boss' : 'dungeon', name: 'x', node: 0, count: 14, atOnce: 6 }); await g.loadBoss?.(); const q0 = g.quest(); if (q0) q0.lives = 99;
      while (road ? t < 90 : g.quest() && t < 300) { g.step(.033); t += .033; P.exp = 0; if (sp - P.sp > 50) { used.add(h.ult); ults++; } sp = P.sp; for (const q in P.cd) used.add(q); if (t0 === null && g.enemies.some(e => e.hp < e.maxHp)) t0 = t; const d = P.st === 'dead'; if (d && !was) dead++; was = d; if (P.hp < hp - 1) hits++; hp = P.hp; }
      return { ults, t: t - (road ? 0 : t0), dead, hits, kills: g.info().kills - k0, used: [...used], miss: all ? [...acts, h.ult].filter(q => !used.has(q)) : [] };
    }, { B: BUILD[j], N, lv: +lv, mode, jl: +jl, k })); const avg = k => (out.reduce((s, o) => s + o[k], 0) / out.length).toFixed(1), miss = out[0].miss.filter(q => out.every(o => o.miss.includes(q))); if (miss.length) bad++;
    console.log(`${j} Lv${lv} ${mode}：${avg('t')} 秒（${Math.min(...out.map(o => o.t)).toFixed(0)} 到 ${Math.max(...out.map(o => o.t)).toFixed(0)}），倒下 ${avg('dead')}，被打中 ${avg('hits')}，打倒 ${avg('kills')}，大招 ${avg('ults')} 次${mode === 'all' ? miss.length ? `，✗ 沒放出來：${miss}` : '，✓ 每一招都放得出來' : ''}`);
  }
  if (p.errs.length) { console.log('✗ 有錯誤'); bad++; } await b.close(); process.exit(bad ? 1 : 0);
})();
