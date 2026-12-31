// 二轉技能的試作：sim.cjs 測試時把這段文字插進 js/main.js 的 useSkill() 前面，遊戲本身不會載入。
// 特效都先借用一轉的，正式開發時再換；這裡要驗證的是數值、範圍、時間和自動戰鬥能不能用。
const zones = [], S2 = id => SKILLS[id], walking = () => ['walk', 'run'].includes(pace.state(time).level?.id);
const buff = (k, t) => { (P.buff ??= {})[k] = time + t; }, on = k => (P.buff?.[k] || 0) > time;
const near2 = (x, z, r) => enemies.filter(e => e.st !== 'dead' && e.alpha >= .5 && Math.hypot(e.pos.x - x, e.pos.z - z) < r + e.r);
const zone = (x, z, r, dur, every, f) => { zones.push({ x, z, r, end: time + dur, every, n: 0, f }); fx.pl.add({ mode: CIRCLE, x, z, size: r, life: dur, color: 0x9b8cff, gain: 1 }); };
const at = t => t ? [t.pos.x, t.pos.z] : [P.pos.x + Math.sin(P.yaw) * 4, P.pos.z + Math.cos(P.yaw) * 4];
const volley = (n, gap, f) => { for (let i = 0; i < n; i++) later.push({ t: i * gap, f }); };
const best = () => ['m_fire', 'm_ice', 'm_bolt'].reduce((a, b) => J.level(hero, b) > J.level(hero, a) ? b : a);
const X2 = {
  haste: () => (on('b_quick') ? sk('b_quick') : 0) + sk('e_free'),
  power: o => (walking() ? sk('b_march') : 0) + (o.normal && on('e_endow') ? sk('e_endow') : 0) + (on('e_ult') ? .15 : 0) + (o.many ? sk('w_focus') : 0) + (!o.normal && (P.boostT || 0) > time ? P.boost : 0),
  taken: e => 1 + ((e.weakT || 0) > time ? e.weak * (e.K.boss ? .5 : 1) : 0) + ((e.mireT || 0) > time ? e.mire * (e.K.boss ? .5 : 1) : 0),
  foeDmg: e => (e.weakT || 0) > time ? 1 - e.weak * (e.K.boss ? .5 : 1) : 1,
  crit: o => sk('a_katar') + (!o.normal && (P.boostT || 0) > time && P.sure ? 1 : 0),
  onHit(e, mul, o) {
    if (!o.normal) return; const x = P.pos.x, z = P.pos.z;
    if (on('e_endow')) { const b = best(); if (b === 'm_fire') e.poison = { v: .15, t: 3, n: .5 }; else if (b === 'm_ice') e.slow = 2; else { const q = near2(e.pos.x, e.pos.z, 4).find(q => q !== e); if (q) hurtEnemy(q, mul * .5, { x, z, knock: 1, stop: 0, shake: 0, gain: .5 }); } }
    if (Math.random() < sk('e_auto')) { const v = sk(best()) * .5; if (v) later.push({ t: .12, f: () => e.st !== 'dead' && area(e.pos.x, e.pos.z, 1.8, { dmg: v, knock: 2, stop: .03, shake: .15, gain: 1 }) }); }
  },
  block(e) { // 舉盾：完全擋下；反射盾：擋下時反擊
    if (Math.random() >= sk('g_block')) return false; P.inv = .35; sfx.hit(true); if (e && sk('g_reflect')) hurtEnemy(e, sk('g_reflect'), { x: P.pos.x, z: P.pos.z, knock: 5, stop: .05, shake: .25, heavy: true, stun: .5 }); return true;
  },
  soak(d) { if (on('g_ult')) d *= .5; if (P.guard > 0) { const u = Math.min(P.guard, d); P.guard -= u; d -= u; } return d; },
  struck(e) {
    if (!e || P.hp <= 0) return; const x = P.pos.x, z = P.pos.z;
    if (Math.random() < sk('b_counter')) hurtEnemy(e, 2, { x, z, knock: 5, stop: .08, shake: .3, heavy: true });
    if (Math.random() < sk('w_nova')) for (const q of near2(x, z, 3)) { q.slow = 1.5; hurtEnemy(q, .5, { x, z, knock: 1, stop: 0, shake: .1, heavy: true, stun: 1.5 }); }
  },
  steps(n) {
    const every = (id, k, f) => { if (!sk(id)) return; P[id] = (P[id] || 0) + n; while (P[id] >= k) { P[id] -= k; f(sk(id)); } };
    every('g_march', 200, v => P.guard = P.maxHp * v); every('a_cloak', 100, v => { P.next = v; P.nextSure = true; }); every('w_march', 50, v => P.next = Math.min(v * 5, (P.next || 0) + v)); every('e_march', 10, v => P.sp = Math.min(100, P.sp + v));
  },
  used(id) { if (P.next && !['b_quick', 'e_endow', 'w_mire'].includes(id)) { P.boost = P.next; P.sure = !!P.nextSure; P.boostT = time + 2.5; P.next = 0; P.nextSure = false; } },
  tick() { for (let i = zones.length - 1; i >= 0; i--) { const q = zones[i]; if (time >= q.end) { zones.splice(i, 1); continue; } if (time >= q.n) { q.n = time + q.every; q.f(near2(q.x, q.z, q.r), q); } } },
  auto: (d, near, crowd, e) => ({ b_quick: () => d < 4, b_pierce: () => d < 3.2, b_wave: () => near >= 2 || d < 3, g_bash: () => d < 3, g_shield: () => d < 7, g_cross: () => d < 3, a_sonic: () => d < 3, a_fog: () => d < 5, a_burst: () => d < 6 && (e.poison || (e.fogT || 0) > time), r_back: () => d > 1 && d < 7, r_strip: () => d < 3, r_raid: () => near >= 2 || d < 2.6, w_ball: () => d < 8, w_storm: () => d < 7.5, w_mire: () => d < 7.5 && (e.K.boss || crowd(4) >= 3), e_endow: () => d < 8, e_quake: () => d < 7.5, e_break: () => d < 7.5 && (e.st === 'atk' || e.K.boss || crowd(3) < 2) }),
};
const blow = (v, o = {}) => ({ dmg: v, knock: 5, stop: .06, shake: .3, heavy: true, ...o }), cast2 = (reach, fire, anim = 'atk4', ms = CAST) => startCast({ anim, ms, reach, fire });
const melee = (v, n, gap, o = {}) => { if (!nearest(3.4, want())) return false; startAttack({ ...TUNE.combo[2], ...blow(v, o), n: undefined }); const e = nearest(4, want()); if (n > 1) for (let i = 1; i < n; i++) later.push({ t: P.hitAt + i * gap, f: () => area(P.pos.x, P.pos.z, 2.9, { ...blow(v, o), knock: 1, stop: .02, shake: .12, gain: 1 }, q => q === e || Math.abs(angDiff(Math.atan2(q.pos.x - P.pos.x, q.pos.z - P.pos.z), P.yaw)) < .9) }); };
const DO2 = {
  b_quick: () => { buff('b_quick', S2('b_quick').dur); levelFx(); }, b_pierce: v => melee(v, 3, .09), b_wave: v => startSpin({ time: .5, hits: 1, range: 4.2, dmg: v, colors: [0x8fd0ff, 0xffffff] }),
  b_ult: v => { P.inv = 1.6; startSpin({ time: 1.3, hits: 12, range: 5.5, dmg: v / 12, flurry: true, colors: [0x9fe0ff, 0xffffff] }); },
  g_bash: v => melee(v, 1, 0, { stun: 1, knock: 7 }), g_cross: v => melee(v, 2, .12),
  g_shield: v => { if (!nearest(8, want())) return false; cast2(8, t => { const done = new Set(); let e = t; for (let k = 0; k < 3 && e; k++) { const b = e; done.add(b); later.push({ t: k * .12, f: () => b.st !== 'dead' && hurtEnemy(b, v, { x: P.pos.x, z: P.pos.z, ...blow(v) }) }); e = near2(b.pos.x, b.pos.z, 5).find(q => !done.has(q)); } }, 'dash', THROW); },
  g_ult: v => { P.inv = 1; buff('g_ult', S2('g_ult').dur + 1); startSpin({ time: .7, hits: 1, range: 6.5, dmg: v, flurry: true, colors: [0xffe27a, 0xffffff] }); },
  a_sonic: v => { const e = nearest(3.2, want()); if (!e) return false; const w = SKILLS.a_sonic.w, s = Math.random() < w[0] + w[1] * (J.level(hero, 'a_sonic') - 1); melee(v / 8, 8, .05, { heavy: false, stop: .02, shake: .1, gain: 1 }); if (s) later.push({ t: P.hitAt + .4, f: () => e.st !== 'dead' && hurtEnemy(e, .1, { x: P.pos.x, z: P.pos.z, ...blow(0), stun: 1 }) }); },
  a_fog: v => { const [x, z] = at(nearest(5, want())); zone(x, z, 2.8, 6, .5, l => l.forEach(e => { e.fogT = time + .8; hurtEnemy(e, v * .5, { x, z, knock: 0, stop: 0, shake: 0, gain: .5 }); })); },
  a_burst: v => { const t = near2(P.pos.x, P.pos.z, 6).find(e => e.poison || (e.fogT || 0) > time); if (!t) return false; cast2(7, () => { sfx.boom(); area(t.pos.x, t.pos.z, 2.6, blow(v)); }, 'dash', THROW); },
  a_ult: v => { P.inv = 1.4; startSpin({ time: .8, hits: 1, range: 5.8, dmg: v, flurry: true, colors: [0x6a4ab0, 0xb48cff] }); for (const e of near2(P.pos.x, P.pos.z, 5.8)) if (e.poison || (e.fogT || 0) > time) later.push({ t: .3, f: () => e.st !== 'dead' && hurtEnemy(e, v * .2, { x: P.pos.x, z: P.pos.z, ...blow(v) }) }); },
  r_back: v => DO.t_blink(v), r_strip: v => { const e = nearest(3.2, want()); if (!e || melee(v, 1, 0) === false) return false; const w = SKILLS.r_strip.w; e.weak = w[0] + w[1] * (J.level(hero, 'r_strip') - 1); e.weakT = time + 8; },
  r_raid: v => startSpin({ time: .4, hits: 1, range: 3, dmg: v, stun: 1, colors: [0xb48cff, 0x7fffe0] }),
  r_ult: v => { P.inv = 1.5; startSpin({ time: 1.2, hits: 8, range: 5.5, dmg: v / 8, flurry: true, colors: [0xffc070, 0xff8a70] }); const w = SKILLS.r_strip.w; for (const e of near2(P.pos.x, P.pos.z, 5.5)) { e.weak = w[0] + w[1] * (Math.max(1, J.level(hero, 'r_strip')) - 1); e.weakT = time + 5; } },
  w_ball: v => { if (!nearest(8.5, want())) return false; cast2(8.5, t => t && volley(6, .08, () => t.st !== 'dead' && hurtEnemy(t, v / 6, { x: P.pos.x, z: P.pos.z, ...blow(0), knock: 2.5, stop: .02, shake: .12, gain: 1 }))); },
  w_storm: v => { if (!nearest(8, want())) return false; cast2(8, t => { const [x, z] = at(t); zone(x, z, 4, 3, .5, (l, q) => { const first = !q.hit; q.hit = true; l.forEach(e => { e.slow = 1; hurtEnemy(e, v / 6, { x, z, knock: .5, stop: 0, shake: .08, gain: .8, many: l.length > 2, heavy: first, stun: first ? 1 : 0 }); }); }); }); },
  w_mire: v => { if (!nearest(8, want())) return false; cast2(8, t => { const [x, z] = at(t); zone(x, z, 4, S2('w_mire').dur, .3, l => l.forEach(e => { e.atkCd += .15; e.slow = .5; e.mire = v; e.mireT = time + .5; })); }, 'atk4', CAST.map(m => m / 2)); },
  w_ult: v => { P.inv = 1.6; startCast({ anim: 'atk4', ms: [120, 110, 100, 90, 90, 90, 90, 120], reach: 9, end: .5, fire: t => { const [x, z] = at(t); volley(8, .16, () => { const l = near2(x, z, 6.5); sfx.boom(); l.forEach(e => hurtEnemy(e, v / 8, { x, z, ...blow(0), knock: 1, stop: .02, shake: .3, gain: .2, many: l.length > 2 })); }); } }); },
  e_endow: () => { buff('e_endow', S2('e_endow').dur); levelFx(); }, e_quake: v => { if (!nearest(8, want())) return false; cast2(8, t => { const [x, z] = at(t); area(x, z, 2.5, blow(v, { pop: 6 })); }); },
  e_break: v => { if (!nearest(8, want())) return false; cast2(8, t => { if (!t) return; if (t.st === 'atk') { endWarn(t); t.grit = 0; } P.sp = Math.min(100, P.sp + 8); hurtEnemy(t, v, { x: P.pos.x, z: P.pos.z, ...blow(v) }); }, 'atk1'); },
  e_ult: v => { P.inv = 1.2; buff('e_ult', 8); startCast({ anim: 'atk4', ms: [120, 110, 100, 90, 90, 90, 90, 120], reach: 9, end: .4, fire: t => { const [x, z] = at(t); zone(x, z, 5, 8, .5, l => l.forEach(e => { e.slow = 1; hurtEnemy(e, v / 16, { x, z, knock: 0, stop: 0, shake: .05, gain: .2 }); })); } }); },
};
Object.assign(DO, DO2);
