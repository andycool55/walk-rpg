// 在真的戰鬥程式裡試打二轉：node server.mjs 開著，再執行 node tools/second-jobs/sim.cjs [boss|dungeon|road|trial|all] [角色等級] [次數] [二轉點數]
// 不改遊戲檔案：瀏覽器載入時，把 proto.js 和 jobs2.js 臨時接進 js/main.js、js/jobs.js。需要 Playwright。
// 只跑某幾個職業：ONLY='星火|烈風' node …；trial 是用一轉滿級試打副本，看專屬試煉做不做得到
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), root = path.join(__dirname, '../..');
const [mode = 'boss', lv = 60, runs = 6, pts = 39] = process.argv.slice(2), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const swap = (s, list) => list.reduce((t, [a, b]) => { if (!t.includes(a)) throw Error('主程式改過了，接不上：' + a); return t.replace(a, () => b); }, s);
const jobs = swap(read('js/jobs.js'), [
  ["h.job === 'novice' ? ['novice'] : ['novice', h.job]", "h.job === 'novice' ? ['novice'] : JOBS[h.job].from ? ['novice', JOBS[h.job].from, h.job] : ['novice', h.job]"],
  ['export const value = (h, id) =>', "export const value = (h, id) => id === h.copy ? valueAt(id, valueAt('r_copy', level(h, 'r_copy'))) :"],
  ['export const skillsOf = (h, type) =>', "export const skillsOf = (h, type) => h.load ? (type === 'ult' ? [h.ult] : type === 'active' ? h.load : []) :"],
]) + "\nimport { JOBS2, SKILLS2, NEED2 } from '/tools/second-jobs/jobs2.js'; Object.assign(SKILLS, SKILLS2); for (const j in JOBS2) JOBS[j] = { ...JOBS[JOBS2[j].from], ...JOBS2[j], max: 40, need: NEED2 };";
const main = swap(read('js/main.js'), [
  ["(MASTER[hero.job] ? sk(MASTER[hero.job]) : 0)", "sk('s_master') + sk('m_master') + X2.power(o)"], ["(BODY[hero.job] ? sk(BODY[hero.job]) : 0)", "sk('s_body')"],
  ["hero.job === 'thief' && ['walk'", "['walk'"], ['(o.crit ?? .2) + critUp()', '(o.crit ?? .2) + critUp() + X2.crit(o)'], ['(crit ? 1.9 : 1))', "(crit ? 1.9 + sk('b_crit') + sk('a_vital') : 1) * X2.taken(e))"],
  ['e.stun = o.heavy ? .7 : .38', 'e.stun = o.stun || (o.heavy ? .7 : .38)'], ["if (e.st !== 'dead') { if (o.slow)", "if (e.st !== 'dead') { X2.onHit(e, mul, o); if (o.slow)"],
  ['hurtPlayer(Math.round(e.dmg * R(.85, 1.15)), e.pos.x, e.pos.z)', 'hurtPlayer(Math.round(e.dmg * X2.foeDmg(e) * R(.85, 1.15)), e.pos.x, e.pos.z, e)'], ['function hurtPlayer(dmg, x, z) {', 'function hurtPlayer(dmg, x, z, by) {'],
  ["if (Math.random() < sk('t_dodge'))", "if (X2.block(by)) return; if (Math.random() < sk('t_dodge') + (walking() ? sk('r_stalk') : 0))"], ["dmg = Math.round(dmg * (1 - sk('m_guard'))); P.hp -= dmg;", "dmg = Math.round(X2.soak(dmg * (1 - sk('m_guard')))); P.hp -= dmg; self.hits = (self.hits || 0) + 1; X2.struck(by);"],
  ['autoPlay(); P.t += dt;', "autoPlay(); X2.tick(); P.t += dt * (P.st === 'atk' || P.st === 'cast' ? 1 + X2.haste() : 1);"], ['if (DO[id](v) === false) return false;', 'if (DO[id](v) === false) return false; X2.used(id);'],
  ["stop: .024, shake: .18, gain: 1.2 })", "stop: .024, shake: .18, gain: o.hits === 1 ? 3 : 1.2, stun: o.stun, heavy: o.hits === 1 })"],
  ['m_bolt: () => d < 7.5 && (crowd(5) >= 2 || P.cd.m_fire > 0) })', 'm_bolt: () => d < 7.5 && (crowd(5) >= 2 || P.cd.m_fire > 0), ...X2.auto(d, near, crowd, e) })'],
  ['if (!running) return; pace.add(n, meters, time);', 'if (!running) return; X2.steps(n); pace.add(n, meters, time);'], ['function useSkill(id)', read('tools/second-jobs/proto.js') + '\nfunction useSkill(id)'],
]);
const N = { n_combo: 5, n_body: 4 }, SW = { s_heavy: 5, s_spin: 5, s_master: 10, s_body: 10, s_ult: 5, s_march: 4 }, SG = { s_heavy: 10, s_master: 10, s_body: 10, s_spin: 5, s_march: 4 }, TH = { t_blink: 5, t_poison: 10, t_double: 10, t_dodge: 10, t_light: 4 }, TR = { t_blink: 5, t_poison: 5, t_double: 10, t_dodge: 10, t_light: 2, t_knife: 2, t_ult: 5 }, MW = { m_fire: 5, m_bolt: 5, m_ice: 5, m_master: 10, m_guard: 5, m_calm: 5, m_ult: 4 }, MS = { m_fire: 10, m_ice: 6, m_bolt: 3, m_master: 10, m_guard: 5, m_calm: 5 };
// [職業, 一轉點法, 二轉點法, 帶的三個主動技能, 大招]；每種點法都用掉 39 點
const BUILD = {
  '劍行者（對照）': ['sword', { s_heavy: 10, s_spin: 5, s_master: 10, s_body: 9, s_ult: 5 }, {}, null], '影行者（對照）': ['thief', { t_blink: 10, t_poison: 10, t_double: 10, t_dodge: 4, t_ult: 5 }, {}, null], '術行者（對照）': ['mage', { m_fire: 10, m_bolt: 10, m_ice: 4, m_master: 10, m_ult: 5 }, {}, null],
  烈風劍豪: ['blade', SW, { b_quick: 10, b_pierce: 7, b_wave: 5, b_crit: 7, b_march: 5, b_ult: 5 }, ['b_quick', 'b_pierce', 'b_wave'], 'b_ult'], 磐石守衛: ['guard', SG, { g_block: 10, g_bash: 5, g_shield: 3, g_cross: 10, g_reflect: 5, g_march: 1, g_ult: 5 }, ['g_bash', 'g_cross', 's_heavy'], 'g_ult'],
  無影刺: ['shade', TH, { a_katar: 10, a_sonic: 10, a_vital: 5, a_fog: 5, a_cloak: 4, a_ult: 5 }, ['a_sonic', 't_poison', 'a_fog'], 'a_ult'], '無影刺（毒）': ['shade', TH, { a_fog: 10, a_burst: 10, a_katar: 5, a_vital: 4, a_sonic: 5, a_ult: 5 }, ['t_poison', 'a_fog', 'a_burst'], 'a_ult'],
  浪跡客: ['drifter', TR, { r_back: 10, r_strip: 10, r_raid: 5, r_loot: 4, r_stalk: 5, r_ult: 5 }, ['r_back', 'r_strip', 'r_raid'], 'r_ult'], '浪跡客（偷師）': ['drifter', TR, { r_back: 10, r_strip: 10, r_raid: 4, r_copy: 5, r_stalk: 5, r_ult: 5 }, ['r_back', 'r_strip', 's_heavy'], 'r_ult', 's_heavy'],
  星火術師: ['star', MW, { w_ball: 10, w_storm: 10, w_focus: 10, w_march: 4, w_ult: 5 }, ['w_storm', 'w_ball', 'm_fire'], 'w_ult'], '星火術師（泥沼）': ['star', MW, { w_ball: 9, w_storm: 10, w_mire: 5, w_focus: 10, w_ult: 5 }, ['w_mire', 'w_storm', 'w_ball'], 'w_ult'], 秘文學者: ['scholar', MS, { e_endow: 9, e_quake: 5, e_auto: 10, e_free: 5, e_break: 5, e_ult: 5 }, ['e_endow', 'm_fire', 'e_quake'], 'e_ult'],
};
for (const [n, [j, a, b]] of Object.entries(BUILD)) for (const o of [a, b]) { const s = Object.values(o).reduce((x, y) => x + y, 0); if (s && s !== 39) throw Error(`${n} 用了 ${s} 點`); }
if (mode === 'all') { // 全部技能都點滿、輪流帶，確認每一招都放得出來（不看平衡）
  const { execFileSync } = require('child_process'), d = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', "import('./jobs2.js').then(m => console.log(JSON.stringify([m.JOBS2, m.SKILLS2])))"], { cwd: __dirname }));
  for (const k in BUILD) delete BUILD[k]; for (const [j, J] of Object.entries(d[0])) { const a = J.skills.filter(q => d[1][q].type === 'active'); BUILD[J.name] = [j, null, Object.fromEntries(J.skills.map(q => [q, d[1][q].max])), a, J.skills.at(-1)]; }
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 200, height: 320 } });
  p.on('pageerror', e => { console.log('錯誤：' + e.message); process.exitCode = 1; });
  for (const [f, body] of [['jobs.js', jobs], ['main.js', main]]) await p.route('**/js/' + f, r => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body }));
  await p.goto('http://localhost:5173'); await p.waitForFunction(() => self.game?.info, null, { timeout: 60000 }); await p.waitForTimeout(1000); await p.evaluate(() => document.getElementById('go').click()); await p.waitForTimeout(1000);
  await p.evaluate(async lv => { const g = self.game; g.hold = true; g.renderer.render = () => {}; g.P.lv = lv; await g.loadKinds(); }, +lv); // 一定要載入這個等級的怪物圖，不然只會抽到低等怪
  for (const [n, B] of Object.entries(BUILD)) {
    if ((mode === 'trial' && B[3]) || !n.match(process.env.ONLY || '')) continue; await p.evaluate(j => self.game.testJob(j), B[0]); await p.waitForTimeout(350); const out = [];
    for (let k = 0; k < +runs; k++) out.push(await p.evaluate(({ B: [job, a, b, load, ult, copy], N, lv, mode, pts }) => {
      const g = self.game, h = g.hero, P = g.P; h.job = job; h.prog[job] = { lv: 40, exp: 0 }; for (const q in h.sk) delete h.sk[q]; a ??= Object.fromEntries(g.J.JOBS[g.J.JOBS[job].from].skills.map(q => [q, g.J.SKILLS[q].max])); if (mode === 'all') pts = 99; const used = new Set(); Object.assign(h.sk, N, a); for (let left = pts, go = true; go && left > 0;) { go = false; for (const q in b) if (left > 0 && (h.sk[q] || 0) < b[q] && !g.J.lack(h, q)) { h.sk[q] = (h.sk[q] || 0) + 1; left--; go = true; } } h.copy = copy || null; if (load) { const ok = load.filter(q => h.sk[q] || q === copy), rest = Object.keys(a).filter(q => g.J.SKILLS[q].type === 'active' && !ok.includes(q)).sort((x, y) => a[y] - a[x]); load = [...ok, ...rest].slice(0, 3); if (!h.sk[ult]) ult = Object.keys(a).find(q => q.endsWith('_ult')); } h.load = load; h.ult = ult || null; for (const q in h.sk) if (g.J.lack(h, q) || h.sk[q] > g.J.SKILLS[q].max) throw Error(q + '：' + g.J.lack(h, q)); P.lv = lv; P.exp = 0; g.refresh(true); g.buttons(); P.sp = 0; P.cd = {}; P.buff = {}; P.next = P.guard = 0;
      for (let i = 0; i < 600 && (g.where() !== 'street' || P.st === 'dead'); i++) g.step(.033); g.enemies.length = 0; self.alt ??= 0; P.tired = false; P.hp = P.maxHp; self.hits = 0;
      g.autoSpot = true; let t = 0, t0 = null, dead = 0, was = false, combo = 0, low = 1, multi = 0, ultT = -9; const k0 = g.info().kills, road = mode === 'road'; g.setSim({ name: '快走', kmh: 5.4, cadence: 120 }); if (road) g.input.auto = true; else g.arrive({ event: mode === 'boss' || mode === 'all' && self.alt++ % 2 ? 'boss' : 'dungeon', name: 'x', count: 14, atOnce: 6 });
      while (road ? t < 90 : g.quest() && t < 300) { const hp = new Map(g.enemies.map(e => [e, e.hp])), sp = P.sp; g.step(.033); if (P.sp < sp - 50) { ultT = t; if (h.ult) used.add(h.ult); } for (const q in P.cd) used.add(q); if (t - ultT < 2.2) multi = Math.max(multi, g.enemies.filter(e => hp.has(e) && e.hp < hp.get(e)).length); t += .033; P.lv = lv; if (t0 === null && g.enemies.some(e => e.hp < e.maxHp)) t0 = t; const d = P.st === 'dead'; if (d && !was) dead++; was = d; combo = Math.max(combo, g.info().combo); if (!d) low = Math.min(low, P.hp / P.maxHp); }
      return { t: t - (road ? 0 : t0), dead, combo, kills: g.info().kills - k0, low, multi, all: t, hits: self.hits, used: [...used].map(q => g.J.SKILLS[q].name) };
    }, { B, N, lv: +lv, mode, pts: +pts }));
    const avg = k => out.reduce((s, o) => s + o[k], 0) / out.length, f = (v, d = 1) => v.toFixed(d);
    console.log(`${n}\t${lv} 級\t${mode}\t秒 ${f(avg('t'))}（${f(Math.min(...out.map(o => o.t)))}–${f(Math.max(...out.map(o => o.t)))}）\t倒下 ${f(avg('dead'))}\t被打中 ${f(avg('hits'))}\t最低體力 ${f(avg('low') * 100, 0)}%\t連擊 ${f(avg('combo'), 0)}\t大招最多打中 ${out.map(o => o.multi)}\t含進場 ${f(Math.max(...out.map(o => o.all)))} 秒\t打倒 ${f(avg('kills'))}\t用過 ${[...new Set(out.flatMap(o => o.used))].join('、')}`);
  }
  await b.close();
})();
