// 二轉技能怎麼發動、被動怎麼生效。名稱、數值、冷卻在 jobs2.js；main.js 開機時呼叫 initSecond()，在戰鬥的幾個地方問它
// c = main.js 交進來的東西：P 主角、enemies、sk(id, k) 技能數值、area() 打一圈、hurtEnemy() 打一隻、startAttack/startSpin/startCast() 出招…
import * as THREE from 'three';
import { GLOW, STAR, SMOKE, STREAK, BURST, CHIP, RING, SLASH, SWIRL } from './fx.js';
import { LINE } from './fx-sprites.js';
import { sfx } from './audio.js';
import { drawIcon } from './icons.js';
const R = (a, b) => a + Math.random() * (b - a), PI2 = 6.283, angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const BOSS_HALF = .5; // 削弱類的效果，王只受幾成
const NO_BOOST = ['b_quick', 'e_endow', 'w_mire']; // 不打傷害的招，不會用掉走路存的加成

export function initSecond(c) {
  const { enemies, later, sk, hurtEnemy, area, nearest, want, startAttack, startSpin, startCast, E, shake, dust, endWarn, scene, CAST, THROW, COMBO } = c, zones = [], flying = [];
  const P = c.P, fx = c.fx, now = () => c.time(), me = () => P.pos, blowAt = (v, o) => ({ dmg: v, knock: 5, stop: .06, shake: .3, heavy: true, ...o });
  const buff = P.buff = {}, on = k => (buff[k] || 0) > now(), start = (k, t) => { buff[k] = now() + t; }; // 限時加成：重放只會重新計時
  const near = (x, z, r) => enemies.filter(e => e.st !== 'dead' && e.alpha >= .5 && Math.hypot(e.pos.x - x, e.pos.z - z) < r + e.r);
  const ahead = (t, d = 4) => t ? [t.pos.x, t.pos.z] : [me().x + Math.sin(P.yaw) * d, me().z + Math.cos(P.yaw) * d];
  const volley = (n, gap, f, from = 0) => { for (let i = 0; i < n; i++) later.push({ t: from + i * gap, f: () => f(i) }); };
  const weak = (e, v, t) => { e.weak = v; e.weakT = now() + t; };
  const poisoned = e => e.poison || (e.fogT || 0) > now(), boosted = () => (P.boostT || 0) > now();

  /* ---------- 特效 ---------- */
  const ring = (x, z, size, color, life = .4, o) => fx.pl.add({ mode: RING, x, z, y: .1, size, life, color, gain: 1, ...o });
  const slash = (x, z, yaw, size, color, roll = 0, o) => fx.pl.add({ mode: SLASH, x, z, y: .95, size, life: .26, color, gain: 1, sweep: 2, yaw, roll, dir: roll < 0 ? -1 : 1, ...o });
  const zap = (x0, z0, x1, z1) => { E.S.add({ id: 'cut', mode: LINE, x: x0, y: 1, z: z0, to: [x1 - x0, 0, z1 - z0], h: .42, life: .16, add: .7, col: [.75, .8, 1] }); E.S.add({ id: 'hitcold', x: x1, y: .9, z: z1, w: 1.7, life: .2, add: .4, near: .6, rot: R(0, PI2) }); }; // 兩點之間的電弧
  const pop = (x, y, z, rgb, s = 1) => { fx.p.add({ x, y, z, s0: .3 * s, s1: 1.3 * s, life: .15, type: BURST, r: rgb[0], gr: rgb[1], b: rgb[2] }); fx.p.add({ x, y, z, s0: 1.2 * s, s1: .2, life: .2, type: STAR, r: 1, gr: 1, b: 1 }); };
  function cast(reach, fire, { anim = 'atk4', ms = CAST, end } = {}) { startCast({ anim, ms, reach, end, fire }); }
  const wantOne = (reach, f) => nearest(reach, want()) ? f() : false;
  // 近身連打：第一下照普通攻擊的動作，後面的跟著補。o.each(i) 每一下的特效
  function melee(v, n, gap, o = {}) {
    const e = nearest(3.4, want()); if (!e) return false; const { each, base = 2, ...hit } = o; startAttack({ ...COMBO()[base], ...blowAt(v, hit), slam: false, range: Math.max(COMBO()[base].range, 2.9) }); if (each) later.push({ t: P.hitAt, f: () => each(0) });
    for (let i = 1; i < n; i++) later.push({ t: P.hitAt + i * gap, f: () => { each?.(i); sfx.swing(1.2); area(me().x, me().z, 2.9, { ...blowAt(v, hit), knock: 1.5, stop: .03, shake: .14, gain: 1 }, q => q === e || Math.abs(angDiff(Math.atan2(q.pos.x - me().x, q.pos.z - me().z), P.yaw)) < .9); } }); return e;
  }
  /* 地上的範圍：每 every 秒對裡面的怪做一次 f(怪, 範圍)，draw 每幀畫一點 */
  const zone = (id, x, z, r, dur, every, f, draw) => { for (const q of zones) if (q.id === id) q.end = 0; zones.push({ id, x, z, r, end: now() + dur, every, n: 0, k: 0, f, draw }); };
  /* 飛盾：一面會轉的盾，在怪之間彈 */
  let shieldTex = null; const shield = () => { if (!shieldTex) { const v = document.createElement('canvas'); drawIcon(v, 'shield'); shieldTex = new THREE.CanvasTexture(v); shieldTex.magFilter = shieldTex.minFilter = THREE.NearestFilter; shieldTex.generateMipmaps = false; } const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: shieldTex, transparent: true, alphaTest: .4 })); s.scale.setScalar(.95); s.renderOrder = 7; scene.add(s); return s; };
  const drop = q => { q.s.removeFromParent(); q.s.material.dispose(); };

  /* ---------- 三招和大招 ---------- */
  const DO = {
    b_quick: () => { start('b_quick', 20); sfx.charge(); E.gale(me()); },
    b_pierce: v => melee(v, 3, .1, { arc: .8, range: 3.2, each: i => { E.lance(me().x, me().z, P.yaw + (i - 1) * .16, 3.4, [1, .78, .45], (i - 1) * .35); sfx.swing(1.3); } }) ? undefined : false,
    b_wave: v => { startSpin({ time: .5, hits: 1, range: 4.2, dmg: v, knock: 11, pop: 7, heavy: true, alpha: .5, colors: [0x58b8e0, 0xbfeaff] }); const { x, z } = me(); E.wave(x, z, 10, [.62, .9, 1], .45); E.gust(me(), 3.2, .5, [.75, .95, 1]); E.puffs(x, z, 10, 1.4, { w: 1.3, v: 6, col: [.85, .96, 1] }); for (let i = 0; i < 4; i++) slash(x, z, P.yaw + i * 1.57, 4.3, 0x9fe4ff, R(-.15, .15), { life: .34, grow: .25 }); dust(x, z, 14, 6, 1); sfx.boom(); shake(.4); },
    b_ult: v => { P.inv = 1.8; c.slow(.18); sfx.charge(); startSpin({ time: 1.35, hits: 12, range: 5.5, dmg: v * .8 / 12, flurry: true, alpha: .42, colors: [0x3fae98, 0x9fe8d8], each: i => { const a = i * 2.4, { x, z } = me(); if (i % 2) slash(x, z, a, 5.2, 0x7fdcc8, (i % 3 - 1) * .45, { life: .26, grow: .15 }); E.lance(x, z, a, 4.6, [.6, 1, .88]); if (i % 4 === 1) E.gust({ x: x + Math.cos(a) * 2.8, z: z + Math.sin(a) * 2.4 }, 2.6, .8, [.65, 1, .9]); }, fin: () => { const { x, z } = me(); sfx.boom(); sfx.crit(); shake(.8); c.stop(.12); E.wave(x, z, 15, [.6, 1, .88], .6); E.wave(x, z, 9, [1, 1, 1], .4, .05); E.gust({ x, z }, 6, .9, [.7, 1, .92]); E.mark('crack', x, z, 9, 2.4); E.puffs(x, z, 14, 2, { w: 1.8, v: 8, col: [.8, 1, .94] }); for (let i = 0; i < 8; i++) E.lance(x, z, i * .785, 5, [.6, 1, .88]); area(x, z, 5.8, blowAt(v * .2, { knock: 11, pop: 7, gain: .3 })); } }); },

    g_bash: v => melee(v, 1, 0, { stun: 1, knock: 8, base: 0, arc: 1.2, each: () => { const s = Math.sin(P.yaw), k = Math.cos(P.yaw), x = me().x + s * 1.3, z = me().z + k * 1.3; E.bash(x, z); for (let i = 0; i < 6; i++) fx.p.add({ x, z, y: 1.5, vx: s * 3 + R(-3, 3), vz: k * 3 + R(-3, 3), vy: R(1, 4), g: 9, s0: .16, s1: .06, life: .6, type: STAR, r: 1, gr: .9, b: .4 }); sfx.boom(); } }) ? undefined : false,
    g_shield: v => wantOne(8, () => cast(8, t => { if (!t) return; const s = shield(); s.position.set(me().x, 1, me().z); flying.push({ s, t, done: new Set(), left: 3, v, age: 0 }); sfx.dash(); }, { anim: 'dash', ms: THROW, end: .16 })),
    g_cross: v => melee(v, 2, .13, { knock: 4, base: 0, each: i => { E.dawn(me().x + Math.sin(P.yaw) * 1.5, me().z + Math.cos(P.yaw) * 1.5, i); if (i) sfx.crit(); } }) ? undefined : false,
    g_ult: v => { P.inv = 1.2; start('g_ult', 5.7); c.slow(.2); sfx.charge(); const { x, z } = me(); E.ring('choly', x, z, 9, 1.1, [1, .85, .42], { s0: .4 }); E.ring('cstar', x, z, 5.4, 1, [1, .93, .65], { vr: -1.6 }); E.glints(x, z, 16, 3, [1, .85, .42], { spread: .7 }); startSpin({ time: .7, hits: 1, range: .1, dmg: 0, flurry: true, wait: true, colors: [0xffe27a, 0xffffff], fin: () => {
      const { x, z } = me(); sfx.boom(); sfx.crit(); shake(1); c.stop(.15); c.flash(.4); E.bulwark(x, z);
      area(x, z, 6.5, blowAt(v, { knock: 9, pop: 6, stop: .14, shake: .8, crit: .4, gain: .3 })); } }); },

    a_sonic: v => { const s = Math.random() < sk('a_sonic', 'w'), e = melee(v / 8, 8, .055, { heavy: false, stop: .02, shake: .1, gain: 1, knock: 1, each: i => slash(me().x + Math.sin(P.yaw) * .6, me().z + Math.cos(P.yaw) * .6, P.yaw + R(-.4, .4), 2.4, i % 2 ? 0xc9a4ff : 0x8fffe4, R(-1.2, 1.2), { life: .18 }) }); if (!e) return false; if (s) later.push({ t: P.hitAt + .45, f: () => e.st !== 'dead' && (hurtEnemy(e, .1, { x: me().x, z: me().z, ...blowAt(.1), stun: 1 }), pop(e.pos.x, 1.4, e.pos.z, [1, .9, .3], 1.2)) }); },
    a_fog: v => wantOne(6, () => cast(6, t => { const [x, z] = ahead(t, 2.5); sfx.pop(); E.fog(x, z, 2.9, 6.2); zone('a_fog', x, z, 2.8, 6, .5, l => l.forEach(e => { e.fogT = now() + .8; hurtEnemy(e, v * .5, { x, z, knock: 0, stop: 0, shake: 0, gain: .4, quiet: true }); }), () => { if (Math.random() < .3) E.mist(x, z, 2.5); }); }, { anim: 'dash', ms: THROW })),
    a_burst: v => { const t = near(me().x, me().z, 6).filter(poisoned).sort((a, b) => Math.hypot(a.pos.x - me().x, a.pos.z - me().z) - Math.hypot(b.pos.x - me().x, b.pos.z - me().z))[0]; if (!t) return false; cast(7, () => { const { x, z } = t.pos; sfx.boom(); E.toxic(x, z); area(x, z, 2.6, blowAt(v)); }, { anim: 'dash', ms: THROW }); },
    a_ult: v => { P.inv = 1.6; c.slow(.2); sfx.charge(); E.shadow(me().x, me().z); startSpin({ time: .75, hits: 1, range: .1, dmg: 0, flurry: true, wait: true, colors: [0x6a4ab0, 0xb48cff], fin: () => { const { x, z } = me(); sfx.boom(); shake(.9); c.stop(.13); E.thorns(x, z); const bad = near(x, z, 5.8).filter(poisoned); area(x, z, 5.8, blowAt(v, { pop: 8, knock: 4, stop: .13, shake: .7, crit: .4, gain: .3 })); for (const e of bad) later.push({ t: .25, f: () => e.st !== 'dead' && hurtEnemy(e, v * .2, { x, z, ...blowAt(0), gain: 0 }) }); } }); },

    r_back: v => c.blink(v),
    r_strip: v => { const e = melee(v, 1, 0, { base: 1, each: () => { if (e.st === 'dead') return; E.strip(e.pos.x, e.pos.z); weak(e, sk('r_strip', 'w'), 8); } }); return e ? undefined : false; },
    r_raid: v => { startSpin({ time: .42, hits: 1, range: 3, dmg: v, stun: 1, heavy: true, alpha: .5, colors: [0xc86a3c, 0xe8b070] }); const { x, z } = me(); E.raid(x, z); },
    r_ult: v => { P.inv = 1.7; c.slow(.15); const w = Math.max(sk('r_strip', 'w'), .08); startSpin({ time: 1.2, hits: 8, range: 5.5, dmg: v / 8, flurry: true, alpha: .42, colors: [0xc8863c, 0xc8583c], each: i => { const a = i * 2.4, { x, z } = me(); E.lance(x, z, a, 4.4, [1, .72, .42]); if (i % 3 === 1) E.raid(x, z); E.puffs(x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.4, 3, .3, { w: 1.1, v: 2, col: [.46, .38, .6] }); for (const e of near(me().x, me().z, 5.5)) weak(e, w, 5); } }); },

    w_ball: v => wantOne(8.5, () => cast(8.5, t => { if (!t) return; volley(6, .08, i => { if (t.st === 'dead') return; const a = i * 1.05; zap(me().x, me().z, t.pos.x + Math.cos(a) * .2, t.pos.z + Math.sin(a) * .2); fx.p.add({ x: t.pos.x, y: .9, z: t.pos.z, s0: 1.3, s1: .7, life: .12, type: GLOW, r: .65, gr: .6, b: 1 }); hurtEnemy(t, v / 6, { x: me().x, z: me().z, ...blowAt(0), knock: 3, stop: .02, shake: .12, gain: 1 }); }); })),
    w_storm: v => wantOne(8, () => cast(8, t => { const [x, z] = ahead(t); sfx.crit(); E.blizzard(x, z, 3.1); zone('w_storm', x, z, 4, 3, .5, (l, q) => { const first = !q.k; E.hail(x, z, 3.7); sfx.swing(1.5); l.forEach(e => { e.slow = 1.2; hurtEnemy(e, v / 6, { x, z, knock: .5, stop: 0, shake: .08, gain: .7, many: l.length > 2, heavy: first, stun: first ? 1 : 0 }); }); }, () => { for (let i = 0; i < 2; i++) { const a = R(0, PI2), r = R(0, 4); fx.p.add({ x: x + Math.cos(a) * r + 1, z: z + Math.sin(a) * r, y: R(2, 4), vx: R(-5, -3), vy: -7, vz: R(-1, 1), s0: R(.06, .12), s1: .05, rot: R(0, 6), vr: 8, life: .45, type: i ? CHIP : STAR, r: .85, gr: .96, b: 1 }); } }); })),
    w_mire: v => wantOne(8, () => cast(8, t => { const [x, z] = ahead(t); sfx.pop(); E.mire(x, z, 8.2); zone('w_mire', x, z, 4, 8, .3, l => l.forEach(e => { e.atkCd += .15; e.slow = Math.max(e.slow, .5); e.mire = v; e.mireT = now() + .5; }), () => { if (Math.random() < .22) E.blop(x, z, 3.7); }); }, { ms: CAST.map(m => m / 2) })),
    w_ult: v => { P.inv = 1.8; sfx.charge(); E.ring('cstar', me().x, me().z, 5.2, 1.1, [.72, .68, 1], { vr: 2.4 }); E.glints(me().x, me().z, 12, 1.6, [.72, .7, 1], { spread: .6 }); cast(9, t => { const [x, z] = ahead(t, 5); E.ring('cstar', x, z, 13, 1.9, [.68, .6, 1], { s0: .4, vr: 1 }); volley(8, .16, () => { const l = near(x, z, 6.5), spots = l.length ? l.slice(0, 4).map(e => [e.pos.x, e.pos.z]) : [[x + R(-4, 4), z + R(-4, 4)]]; for (const [a, b] of spots) { bolt(a, b); } sfx.boom(); shake(.35); l.forEach(e => hurtEnemy(e, v / 8, { x, z, ...blowAt(0), knock: 1, stop: .02, shake: .3, gain: .2, many: l.length > 2 })); }); }, { ms: [120, 110, 100, 90, 90, 90, 90, 120], end: .5 }); },

    e_endow: () => { start('e_endow', 20); sfx.charge(); E.endow(me(), best()); },
    e_quake: v => wantOne(8, () => cast(8, t => { const [x, z] = ahead(t); sfx.boom(); shake(.4); E.uplift(x, z); area(x, z, 2.5, blowAt(v, { pop: 6 })); })),
    e_break: v => wantOne(8, () => cast(8, t => { if (!t) return; if (t.st === 'atk') { endWarn(t); t.grit = 0; } P.sp = Math.min(100, P.sp + 8); E.seal(t.pos.x, t.pos.z); sfx.crit(); hurtEnemy(t, v, { x: me().x, z: me().z, ...blowAt(v) }); }, { anim: 'atk1' })),
    e_ult: v => { P.inv = 1.4; sfx.charge(); cast(9, t => { const [x, z] = ahead(t); start('e_ult', 8); E.domain(x, z, 8.2); sfx.boom(); shake(.5); zone('e_ult', x, z, 5, 8, .5, (l, q) => { E.element(q.k % 3, x, z, 4.6); l.forEach(e => { e.slow = 1; hurtEnemy(e, v / 16, { x, z, knock: 0, stop: 0, shake: .04, gain: .2, quiet: true }); }); }); }, { ms: [120, 110, 100, 90, 90, 90, 90, 120], end: .4 }); },
  };
  const HUE = { m_fire: [1, .55, .2], m_ice: [.4, .85, 1], m_bolt: [.75, .65, 1] }, best = () => ['m_fire', 'm_ice', 'm_bolt'].reduce((a, b) => sk(b) && c.level(b) > c.level(a) ? b : a); // 你點最高的那一系魔法
  const bolt = (x, z) => E.thunder(x, z);

  /* ---------- 飛盾和地上範圍，每幀更新 ---------- */
  function tick(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const q = flying[i], p = q.s.position; q.age += dt; q.s.material.rotation += dt * 22; const tx = q.t ? q.t.pos.x : me().x, tz = q.t ? q.t.pos.z : me().z, d = Math.hypot(tx - p.x, tz - p.z), s = Math.min(d, 19 * dt); if (d > .01) { p.x += (tx - p.x) / d * s; p.z += (tz - p.z) / d * s; }
      fx.p.add({ x: p.x, y: p.y, z: p.z, s0: .4, s1: .1, life: .16, type: GLOW, r: 1, gr: .85, b: .4 });
      if (q.t && (q.t.st === 'dead' || d < q.t.r + .25)) { const e = q.t; q.done.add(e); if (e.st !== 'dead') { hurtEnemy(e, q.v, { x: p.x - (tx - p.x), z: p.z - (tz - p.z), ...blowAt(q.v) }); q.left--; } q.t = q.left > 0 ? near(p.x, p.z, 5).filter(o => !q.done.has(o)).sort((a, b) => Math.hypot(a.pos.x - p.x, a.pos.z - p.z) - Math.hypot(b.pos.x - p.x, b.pos.z - p.z))[0] || null : null; }
      else if (!q.t && d < .6 || q.age > 3) { drop(q); flying.splice(i, 1); }
    }
    for (let i = zones.length - 1; i >= 0; i--) { const q = zones[i]; if (now() >= q.end) { zones.splice(i, 1); continue; } q.draw?.(q); if (now() >= q.n) { q.n = now() + q.every; q.f(near(q.x, q.z, q.r), q); q.k++; } }
    if (dt && on('b_quick') && Math.random() < .5) { const a = R(0, PI2); fx.p.add({ x: me().x + Math.cos(a) * .8, z: me().z + Math.sin(a) * .8, y: R(.2, 1.6), vx: -Math.sin(a) * 5, vz: Math.cos(a) * 5, s0: .05, s1: .02, len: .4, life: .2, type: STREAK, r: .6, gr: 1, b: .9 }); }
    if (dt && on('g_ult') && Math.random() < .5) { const a = R(0, PI2); fx.p.add({ x: me().x + Math.cos(a) * 1.1, z: me().z + Math.sin(a) * 1.1, y: .1, vy: 2.4, s0: .13, s1: .05, life: .7, type: GLOW, r: 1, gr: .85, b: .4 }); }
    if (dt && on('e_endow') && Math.random() < .35) { const h = HUE[best()], a = R(0, PI2); fx.p.add({ x: me().x + Math.cos(a) * .6, z: me().z + Math.sin(a) * .6, y: R(.5, 1.4), vy: 1.2, s0: .15, s1: .04, life: .5, type: GLOW, r: h[0], gr: h[1], b: h[2] }); }
    if (dt && (P.next || 0) > 0 && Math.random() < .2) fx.p.add({ x: me().x + R(-.5, .5), z: me().z + R(-.5, .5), y: .2, vy: 1.8, s0: .12, s1: .04, life: .6, type: STAR, r: 1, gr: .9, b: .5 }); // 走路存了加成
  }

  return {
    DO, tick,
    move(dx, dz) { for (const q of zones) { q.x += dx; q.z += dz; } for (const q of flying) { q.s.position.x += dx; q.s.position.z += dz; } }, // 走路途中換地圖，跟著大家一起搬
    clear() { zones.length = 0; for (const q of flying) drop(q); flying.length = 0; }, // 換場景
    rest() { for (const k in buff) delete buff[k]; P.guard = P.next = 0; P.nextSure = false; P.boostT = 0; }, // 換職業
    /* 出手 */
    haste: () => (on('b_quick') ? sk('b_quick') : 0) + sk('e_free'),
    power: o => (c.fast() ? sk('b_march') : 0) + (o.normal && on('e_endow') ? sk('e_endow') : 0) + (on('e_ult') ? .15 : 0) + (o.many ? sk('w_focus') : 0) + (!o.normal && boosted() ? P.boost : 0),
    crit: o => sk('a_katar') + (!o.normal && boosted() && P.sure ? 1 : 0),
    critDmg: () => sk('b_crit') + sk('a_vital'),
    many: () => sk('w_focus') > 0, // 要不要數一招打中幾隻
    taken: e => 1 + ((e.weakT || 0) > now() ? e.weak * (e.K.boss ? BOSS_HALF : 1) : 0) + ((e.mireT || 0) > now() ? e.mire * (e.K.boss ? BOSS_HALF : 1) : 0), // 怪物多受幾成傷害
    used(id) { if (P.next && !NO_BOOST.includes(id)) { P.boost = P.next; P.sure = !!P.nextSure; P.boostT = now() + 2.5; P.next = 0; P.nextSure = false; } }, // 放了一招：用掉走路存的加成
    onHit(e, mul, o) { // 普通攻擊打中：屬性附魔、自動唱咒
      if (!o.normal) return; const { x, z } = me();
      if (on('e_endow')) { const b = best(); if (b === 'm_fire') e.poison ||= { v: .15, t: 3, n: .5, fire: true }; else if (b === 'm_ice') e.slow = Math.max(e.slow, 2); else { const q = near(e.pos.x, e.pos.z, 4).find(q => q !== e); if (q) { zap(e.pos.x, e.pos.z, q.pos.x, q.pos.z); hurtEnemy(q, mul * .5, { x, z, knock: 1, stop: 0, shake: 0, gain: .5 }); } } }
      if (Math.random() < sk('e_auto')) { const b = best(), v = sk(b) * .5, h = HUE[b]; if (v) later.push({ t: .12, f: () => { if (e.st === 'dead') return; pop(e.pos.x, .9, e.pos.z, h, 1.5); ring(e.pos.x, e.pos.z, 2, new THREE.Color(...h).getHex(), .3); area(e.pos.x, e.pos.z, 1.8, { dmg: v, knock: 2, stop: .03, shake: .15, gain: 1 }); } }); }
    },
    /* 挨打：擋下 → 閃避 → 減傷 → 護盾 → 扣體力 → 反擊 */
    foeDmg: e => (e.weakT || 0) > now() ? 1 - e.weak * (e.K.boss ? BOSS_HALF : 1) : 1,
    dodge: () => c.walking() ? sk('r_stalk') : 0,
    block(e) { // 舉盾：完全擋下；反射盾：擋下時反擊
      if (Math.random() >= Math.min(.5, sk('g_block'))) return false; P.inv = .35; sfx.forge(); const a = e ? Math.atan2(e.pos.x - me().x, e.pos.z - me().z) : P.yaw; pop(me().x + Math.sin(a) * .7, 1.1, me().z + Math.cos(a) * .7, [1, .9, .5], 1.3); fx.pl.add({ mode: SLASH, x: me().x, z: me().z, y: .9, size: 1.3, life: .3, color: 0xffe9a0, gain: 1, sweep: 1.1, yaw: a });
      const v = sk('g_reflect'); if (e && v && Math.hypot(e.pos.x - me().x, e.pos.z - me().z) < 5) hurtEnemy(e, v, { x: me().x, z: me().z, knock: 5, stop: .05, shake: .25, heavy: true, stun: .5 }); return true;
    },
    soak(d) { if (on('g_ult')) d *= .5; if (P.guard > 0) { const u = Math.min(P.guard, d); P.guard -= u; d -= u; ring(me().x, me().z, 1.6, 0x8fc8ff, .3); } return d; },
    struck(e) { // 被打中之後：反擊架式、冰霜反噬
      if (!e || P.hp <= 0) return; const { x, z } = me();
      if (Math.random() < sk('b_counter') && Math.hypot(e.pos.x - x, e.pos.z - z) < 5) { const a = Math.atan2(e.pos.x - x, e.pos.z - z); slash(x, z, a, 3, 0xffb070, .4); hurtEnemy(e, 2, { x, z, knock: 5, stop: .08, shake: .3, heavy: true }); }
      if (Math.random() < sk('w_nova')) { E.wave(x, z, 6.4, [.62, .9, 1], .4); E.mark('frost', x, z, 5.4, 1.6); for (let i = 0; i < 7; i++) E.crystal(x + Math.cos(i * .9) * 1.8, z + Math.sin(i * .9) * 1.6, R(.9, 1.3), i * .01, .5); for (const q of near(x, z, 3)) { q.slow = 1.5; hurtEnemy(q, .5, { x, z, knock: 1, stop: 0, shake: .1, heavy: true, stun: 1.5 }); } }
    },
    /* 現實走路 n 步（坐車不算） */
    steps(n) {
      const every = (id, k, f) => { const v = sk(id); if (!v) return; P[id] = (P[id] || 0) + n; while (P[id] >= k) { P[id] -= k; f(v); } };
      every('g_march', 200, v => { P.guard = Math.round(P.maxHp * v); ring(me().x, me().z, 1.8, 0x8fc8ff, .5, { follow: me() }); }); every('a_cloak', 100, v => { P.next = v; P.nextSure = true; }); every('w_march', 50, v => { P.next = Math.min(v * 5, (P.next || 0) + v); }); every('e_march', 10, v => { P.sp = Math.min(100, P.sp + v); });
    },
    loot: () => Math.random() < sk('r_loot') ? 2 : 1, // 順手牽羊：角色經驗幾份
    left: k => Math.max(0, (buff[k] || 0) - now()), // 加成還剩幾秒，按鈕上顯示用
    /* 自動戰鬥什麼時候用：d = 離目標多遠，close = 身邊幾隻，crowd(r) = 目標旁邊幾隻，e = 目標 */
    auto: (d, close, crowd, e) => ({ b_quick: () => d < 4 && !on('b_quick'), b_pierce: () => d < 3.2, b_wave: () => close >= 2 || d < 3, g_bash: () => d < 3, g_shield: () => d < 7, g_cross: () => d < 3, a_sonic: () => d < 3, a_fog: () => d < 5, a_burst: () => d < 6 && poisoned(e), r_back: () => d > 1 && d < 7, r_strip: () => d < 3 && !((e.weakT || 0) > now()), r_raid: () => close >= 2 || d < 2.6, w_ball: () => d < 8, w_storm: () => d < 7.5, w_mire: () => d < 7.5 && (e.K.boss || crowd(4) >= 3), e_endow: () => d < 8 && !on('e_endow'), e_quake: () => d < 7.5, e_break: () => d < 7.5 && (e.st === 'atk' || e.K.boss || crowd(3) < 2) }),
  };
}
