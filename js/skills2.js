// 二轉技能怎麼發動、被動怎麼生效。名稱、數值、冷卻在 jobs2.js；main.js 開機時呼叫 initSecond()，在戰鬥的幾個地方問它
// c = main.js 交進來的東西：P 主角、enemies、sk(id, k) 技能數值、area() 打一圈、hurtEnemy() 打一隻、startAttack/startSpin/startCast() 出招…
import * as THREE from 'three';
import { GLOW, STAR, SMOKE, STREAK, BURST, CHIP, RING, SLASH, CIRCLE, CRACK, SWIRL } from './fx.js';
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
  const spikes = (col, ...a) => { fx.sp.m.uniforms.uC.value.setRGB(...col); fx.sp.burst(...a); };
  const lance = (yaw, len, rgb, side = 0) => { // 往前刺的一道光
    const s = Math.sin(yaw), k = Math.cos(yaw), x = me().x + k * side, z = me().z - s * side; for (let i = 0; i < 5; i++) fx.p.add({ x: x + s * (.5 + i * .12), z: z + k * (.5 + i * .12), y: 1 + R(-.08, .08), vx: s * R(16, 24), vz: k * R(16, 24), drag: 5, s0: i ? .07 : .16, s1: .03, len: R(.7, 1.3) * len / 3, life: R(.12, .2), type: STREAK, r: rgb[0], gr: rgb[1], b: rgb[2] });
    fx.p.add({ x: x + s * len, z: z + k * len, y: 1, s0: .4, s1: 1.2, life: .12, type: BURST, r: rgb[0], gr: rgb[1], b: rgb[2] });
  };
  const slash = (x, z, yaw, size, color, roll = 0, o) => fx.pl.add({ mode: SLASH, x, z, y: .95, size, life: .26, color, gain: 1, sweep: 2, yaw, roll, dir: roll < 0 ? -1 : 1, ...o });
  const zap = (x0, z0, x1, z1) => { E.S.add({ id: 'cut', mode: LINE, x: x0, y: 1, z: z0, to: [x1 - x0, 0, z1 - z0], h: .42, life: .16, add: .7, col: [.75, .8, 1] }); E.S.add({ id: 'hitcold', x: x1, y: .9, z: z1, w: 1.7, life: .2, add: .4, near: .6, rot: R(0, PI2) }); }; // 兩點之間的電弧
  const swirl = (n, x, z, r, rgb, up = 3, type = GLOW) => { for (let i = 0; i < n; i++) { const a = i / n * PI2, q = r * R(.8, 1.1); fx.p.add({ x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, y: R(.1, .6), vx: -Math.sin(a) * 4, vz: Math.cos(a) * 4, vy: R(up * .5, up), drag: 2, s0: .14, s1: .04, life: R(.4, .8), type: i % 5 ? type : STAR, r: rgb[0], gr: rgb[1], b: rgb[2] }); } };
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
    b_quick: () => { start('b_quick', 20); sfx.charge(); const { x, z } = me(); ring(x, z, 2.6, 0x9ff5e8, .5, { follow: me() }); fx.pl.add({ mode: SWIRL, x, z, y: .5, size: 1.9, life: .9, color: 0x6ff0dc, gain: 1, follow: me() }); swirl(26, x, z, 1, [.55, 1, .9]); },
    b_pierce: v => melee(v, 3, .1, { arc: .8, range: 3.2, each: i => { lance(P.yaw, 3, [1, .8, .55], (i - 1) * .3); sfx.swing(1.3); } }) ? undefined : false,
    b_wave: v => { startSpin({ time: .5, hits: 1, range: 4.2, dmg: v, knock: 11, pop: 7, heavy: true, colors: [0x8fe8ff, 0xffffff] }); const { x, z } = me(); ring(x, z, 5.2, 0x9fe4ff, .45); for (let i = 0; i < 4; i++) slash(x, z, P.yaw + i * 1.57, 4.3, 0x9fe4ff, R(-.15, .15), { life: .34, grow: .25 }); dust(x, z, 14, 6, 1); sfx.boom(); shake(.4); },
    b_ult: v => { P.inv = 1.8; c.slow(.18); sfx.charge(); startSpin({ time: 1.35, hits: 12, range: 5.5, dmg: v * .8 / 12, flurry: true, colors: [0x7ff0dc, 0xffffff], each: i => { const a = i * 2.4, { x, z } = me(); slash(x, z, a, 5.2, i % 2 ? 0x9ff5e8 : 0xffffff, (i % 3 - 1) * .45, { life: .3, grow: .15 }); lance(a, 4.5, [.6, 1, .92]); }, fin: () => { const { x, z } = me(); sfx.boom(); sfx.crit(); shake(.8); c.stop(.12); ring(x, z, 7.5, 0xaffff0, .55); spikes([.45, 1, .85], x, z, 1.6, 2.6, 16, 1.8); spikes([.45, 1, .85], x, z, 3.6, 4.8, 24, 2.1, .06); area(x, z, 5.8, blowAt(v * .2, { knock: 11, pop: 7, gain: .3 })); } }); },

    g_bash: v => melee(v, 1, 0, { stun: 1, knock: 8, base: 0, arc: 1.2, each: () => { const s = Math.sin(P.yaw), k = Math.cos(P.yaw), x = me().x + s * 1.3, z = me().z + k * 1.3; pop(x, .9, z, [1, .85, .4], 1.6); ring(x, z, 2.2, 0xffd97a, .3); for (let i = 0; i < 6; i++) fx.p.add({ x, z, y: 1.5, vx: s * 3 + R(-3, 3), vz: k * 3 + R(-3, 3), vy: R(1, 4), g: 9, s0: .16, s1: .06, life: .6, type: STAR, r: 1, gr: .9, b: .4 }); sfx.boom(); } }) ? undefined : false,
    g_shield: v => wantOne(8, () => cast(8, t => { if (!t) return; const s = shield(); s.position.set(me().x, 1, me().z); flying.push({ s, t, done: new Set(), left: 3, v, age: 0 }); sfx.dash(); }, { anim: 'dash', ms: THROW, end: .16 })),
    g_cross: v => melee(v, 2, .13, { knock: 4, base: 0, each: i => { slash(me().x + Math.sin(P.yaw) * .5, me().z + Math.cos(P.yaw) * .5, P.yaw, 3.2, 0xffe27a, i ? -.85 : .85, { life: .34 }); if (i) { const x = me().x + Math.sin(P.yaw) * 1.7, z = me().z + Math.cos(P.yaw) * 1.7; pop(x, 1, z, [1, .9, .5], 1.7); swirl(10, x, z, .5, [1, .92, .5], 4); sfx.crit(); } } }) ? undefined : false,
    g_ult: v => { P.inv = 1.2; start('g_ult', 5.7); c.slow(.2); sfx.charge(); const { x, z } = me(); fx.pl.add({ mode: CIRCLE, x, z, size: 4.6, life: 1, color: 0xffe27a, gain: 1 }); startSpin({ time: .7, hits: 1, range: .1, dmg: 0, flurry: true, wait: true, colors: [0xffe27a, 0xffffff], fin: () => {
      const { x, z } = me(); sfx.boom(); sfx.crit(); shake(1); c.stop(.15); c.flash(.4); fx.pl.add({ mode: CRACK, x, z, y: .03, size: 5, life: 2.4, color: 0xffd060 }); ring(x, z, 8, 0xffe27a, .6); for (let a = 0; a < 4; a++) for (let i = 1; i < 6; i++) spikes([1, .82, .3], x + Math.sin(a * 1.571) * i * 1.15, z + Math.cos(a * 1.571) * i * 1.15, .05, .4, 4, 2.6 - i * .2, i * .035); dust(x, z, 18, 9, 1.4);
      area(x, z, 6.5, blowAt(v, { knock: 9, pop: 6, stop: .14, shake: .8, crit: .4, gain: .3 })); } }); },

    a_sonic: v => { const s = Math.random() < sk('a_sonic', 'w'), e = melee(v / 8, 8, .055, { heavy: false, stop: .02, shake: .1, gain: 1, knock: 1, each: i => slash(me().x + Math.sin(P.yaw) * .6, me().z + Math.cos(P.yaw) * .6, P.yaw + R(-.4, .4), 2.4, i % 2 ? 0xc9a4ff : 0x8fffe4, R(-1.2, 1.2), { life: .18 }) }); if (!e) return false; if (s) later.push({ t: P.hitAt + .45, f: () => e.st !== 'dead' && (hurtEnemy(e, .1, { x: me().x, z: me().z, ...blowAt(.1), stun: 1 }), pop(e.pos.x, 1.4, e.pos.z, [1, .9, .3], 1.2)) }); },
    a_fog: v => wantOne(6, () => cast(6, t => { const [x, z] = ahead(t, 2.5); sfx.pop(); fx.pl.add({ mode: CIRCLE, x, z, size: 2.9, life: 1.2, color: 0x8ae05a, gain: 1 }); zone('a_fog', x, z, 2.8, 6, .5, l => l.forEach(e => { e.fogT = now() + .8; hurtEnemy(e, v * .5, { x, z, knock: 0, stop: 0, shake: 0, gain: .4, quiet: true }); }), q => { if (Math.random() < .45) { const a = R(0, PI2), r = R(0, 2.6); fx.p.add({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: R(.1, .5), vy: R(.15, .5), vx: R(-.3, .3), s0: .5, s1: 1.1, life: R(.7, 1.1), type: SMOKE, r: .45, gr: .85, b: .3, a: .5 }); } }); }, { anim: 'dash', ms: THROW })),
    a_burst: v => { const t = near(me().x, me().z, 6).filter(poisoned).sort((a, b) => Math.hypot(a.pos.x - me().x, a.pos.z - me().z) - Math.hypot(b.pos.x - me().x, b.pos.z - me().z))[0]; if (!t) return false; cast(7, () => { const { x, z } = t.pos; sfx.boom(); pop(x, .9, z, [.6, 1, .3], 2.4); ring(x, z, 3.2, 0xa4ff6a, .4); for (let i = 0; i < 14; i++) fx.p.add({ x, z, y: .7, vx: R(-6, 6), vz: R(-6, 6), vy: R(1, 7), g: 12, drag: 2, s0: .2, s1: .06, life: R(.4, .8), type: GLOW, r: .55, gr: 1, b: .25 }); area(x, z, 2.6, blowAt(v)); }, { anim: 'dash', ms: THROW }); },
    a_ult: v => { P.inv = 1.6; c.slow(.2); sfx.charge(); fx.pl.add({ mode: CIRCLE, x: me().x, z: me().z, size: 5.6, life: .9, color: 0x8a5ae0, gain: 1 }); startSpin({ time: .75, hits: 1, range: .1, dmg: 0, flurry: true, wait: true, colors: [0x6a4ab0, 0xb48cff], fin: () => { const { x, z } = me(); sfx.boom(); shake(.9); c.stop(.13); spikes([.55, .3, .95], x, z, 1.2, 2, 14, 2.3); spikes([.55, .3, .95], x, z, 2.8, 3.8, 22, 2.8, .06); spikes([.55, .3, .95], x, z, 4.6, 5.6, 28, 2.2, .12); ring(x, z, 7, 0xa070ff, .5); const bad = near(x, z, 5.8).filter(poisoned); area(x, z, 5.8, blowAt(v, { pop: 8, knock: 4, stop: .13, shake: .7, crit: .4, gain: .3 })); for (const e of bad) later.push({ t: .25, f: () => e.st !== 'dead' && hurtEnemy(e, v * .2, { x, z, ...blowAt(0), gain: 0 }) }); } }); },

    r_back: v => c.blink(v),
    r_strip: v => { const e = melee(v, 1, 0, { base: 1, each: () => { if (e.st === 'dead') return; pop(e.pos.x, 1, e.pos.z, [1, .6, .3], 1.2); for (let i = 0; i < 9; i++) fx.p.add({ x: e.pos.x, z: e.pos.z, y: 1, vx: R(-4, 4), vz: R(-4, 4), vy: R(3, 7), g: 16, s0: R(.1, .17), s1: .08, rot: R(0, 6), vr: R(-14, 14), life: .8, type: CHIP, r: .85, gr: .6, b: .35, bounce: true }); weak(e, sk('r_strip', 'w'), 8); } }); return e ? undefined : false; },
    r_raid: v => { startSpin({ time: .42, hits: 1, range: 3, dmg: v, stun: 1, heavy: true, colors: [0xff9a70, 0xffd9a0] }); const { x, z } = me(); for (let i = 0; i < 3; i++) slash(x, z, P.yaw + i * 2.1, 3, 0xffb080, R(-.3, .3), { life: .28 }); ring(x, z, 3.4, 0xffa060, .35); },
    r_ult: v => { P.inv = 1.7; c.slow(.15); const w = Math.max(sk('r_strip', 'w'), .08); startSpin({ time: 1.2, hits: 8, range: 5.5, dmg: v / 8, flurry: true, colors: [0xffc070, 0xff8a70], each: () => { for (const e of near(me().x, me().z, 5.5)) weak(e, w, 5); } }); },

    w_ball: v => wantOne(8.5, () => cast(8.5, t => { if (!t) return; volley(6, .08, i => { if (t.st === 'dead') return; const a = i * 1.05; zap(me().x, me().z, t.pos.x + Math.cos(a) * .2, t.pos.z + Math.sin(a) * .2); fx.p.add({ x: t.pos.x, y: .9, z: t.pos.z, s0: 1.3, s1: .7, life: .12, type: GLOW, r: .65, gr: .6, b: 1 }); hurtEnemy(t, v / 6, { x: me().x, z: me().z, ...blowAt(0), knock: 3, stop: .02, shake: .12, gain: 1 }); }); })),
    w_storm: v => wantOne(8, () => cast(8, t => { const [x, z] = ahead(t); sfx.crit(); fx.pl.add({ mode: CIRCLE, x, z, size: 4.2, life: 3, color: 0x9be8ff, gain: 1 }); zone('w_storm', x, z, 4, 3, .5, (l, q) => { const first = !q.k; spikes([.45, .85, 1], x, z, .3, 3.8, 9, 1.5); sfx.swing(1.5); l.forEach(e => { e.slow = 1.2; hurtEnemy(e, v / 6, { x, z, knock: .5, stop: 0, shake: .08, gain: .7, many: l.length > 2, heavy: first, stun: first ? 1 : 0 }); }); }, () => { for (let i = 0; i < 2; i++) { const a = R(0, PI2), r = R(0, 4); fx.p.add({ x: x + Math.cos(a) * r + 1, z: z + Math.sin(a) * r, y: R(2, 4), vx: R(-5, -3), vy: -7, vz: R(-1, 1), s0: R(.06, .12), s1: .05, rot: R(0, 6), vr: 8, life: .45, type: i ? CHIP : STAR, r: .85, gr: .96, b: 1 }); } }); })),
    w_mire: v => wantOne(8, () => cast(8, t => { const [x, z] = ahead(t); sfx.pop(); fx.pl.add({ mode: CIRCLE, x, z, size: 4.1, life: 8, color: 0x9a7a3a, gain: 1, alpha: .8 }); zone('w_mire', x, z, 4, 8, .3, l => l.forEach(e => { e.atkCd += .15; e.slow = Math.max(e.slow, .5); e.mire = v; e.mireT = now() + .5; }), () => { if (Math.random() < .35) { const a = R(0, PI2), r = R(0, 3.8); fx.p.add({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: .08, vy: R(.3, 1), s0: .12, s1: .3, life: .6, type: GLOW, r: .7, gr: .55, b: .25, a: .8 }); } }); }, { ms: CAST.map(m => m / 2) })),
    w_ult: v => { P.inv = 1.8; sfx.charge(); fx.pl.add({ mode: CIRCLE, x: me().x, z: me().z, size: 2.6, life: 1, color: 0xb09aff, gain: 1 }); cast(9, t => { const [x, z] = ahead(t, 5); fx.pl.add({ mode: CIRCLE, x, z, size: 6.5, life: 1.6, color: 0xa08cff, gain: 1 }); volley(8, .16, () => { const l = near(x, z, 6.5), spots = l.length ? l.slice(0, 4).map(e => [e.pos.x, e.pos.z]) : [[x + R(-4, 4), z + R(-4, 4)]]; for (const [a, b] of spots) { bolt(a, b); } sfx.boom(); shake(.35); l.forEach(e => hurtEnemy(e, v / 8, { x, z, ...blowAt(0), knock: 1, stop: .02, shake: .3, gain: .2, many: l.length > 2 })); }); }, { ms: [120, 110, 100, 90, 90, 90, 90, 120], end: .5 }); },

    e_endow: () => { start('e_endow', 20); sfx.charge(); const col = HUE[best()]; ring(me().x, me().z, 2.4, new THREE.Color(...col).getHex(), .5, { follow: me() }); swirl(26, me().x, me().z, .9, col); },
    e_quake: v => wantOne(8, () => cast(8, t => { const [x, z] = ahead(t); sfx.boom(); shake(.4); fx.pl.add({ mode: CRACK, x, z, y: .03, size: 2.8, life: 1.6, color: 0xffd9a0 }); spikes([.8, .62, .38], x, z, .1, 1, 9, 2.1); spikes([.8, .62, .38], x, z, 1.4, 2.3, 14, 1.6, .06); dust(x, z, 12, 5); area(x, z, 2.5, blowAt(v, { pop: 6 })); })),
    e_break: v => wantOne(8, () => cast(8, t => { if (!t) return; if (t.st === 'atk') { endWarn(t); t.grit = 0; } P.sp = Math.min(100, P.sp + 8); fx.pl.add({ mode: CIRCLE, x: t.pos.x, z: t.pos.z, size: 1.7, life: .7, color: 0xc79aff, gain: 1 }); pop(t.pos.x, 1.1, t.pos.z, [.8, .6, 1], 1.6); sfx.crit(); hurtEnemy(t, v, { x: me().x, z: me().z, ...blowAt(v) }); }, { anim: 'atk1' })),
    e_ult: v => { P.inv = 1.4; sfx.charge(); cast(9, t => { const [x, z] = ahead(t); start('e_ult', 8); fx.pl.add({ mode: CIRCLE, x, z, size: 5.2, life: 8, color: 0xffe9b0, gain: 1 }); ring(x, z, 7, 0xffe9b0, .6); sfx.boom(); shake(.5); zone('e_ult', x, z, 5, 8, .5, (l, q) => { spikes(Object.values(HUE)[q.k % 3], x, z, .5, 4.5, 8, 1.5); l.forEach(e => { e.slow = 1; hurtEnemy(e, v / 16, { x, z, knock: 0, stop: 0, shake: .04, gain: .2, quiet: true }); }); }); }, { ms: [120, 110, 100, 90, 90, 90, 90, 120], end: .4 }); },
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
      if (Math.random() < sk('w_nova')) { ring(x, z, 3.4, 0x9be8ff, .4); spikes([.45, .85, 1], x, z, 1.2, 2.8, 14, 1.2); for (const q of near(x, z, 3)) { q.slow = 1.5; hurtEnemy(q, .5, { x, z, knock: 1, stop: 0, shake: .1, heavy: true, stun: 1.5 }); } }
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
