// 戰鬥的特效演出：每種技能、擊中、倒下、掉寶、升級長什麼樣子。這裡只管好不好看，傷害和規則在 main.js、jobs.js
// S = 手繪特效圖（fx-sprites.js），p = 小粒子，pl = 平面特效，sp = 光刺（fx.js）
import { STAND, FLAT, LINE } from './fx-sprites.js';
import { GLOW, STREAK, CHIP } from './fx.js';
const R = (a, b) => a + Math.random() * (b - a), TAU = 6.2832;
const GOLD = [1, .85, .42], ICE = [.62, .9, 1], FIRE = [1, .62, .28], VIOLET = [.76, .56, 1], GREEN = [.62, 1, .42], WHITE = [1, 1, 1];
const DIRT = [.86, .74, .55];

export function effects(fx) {
  const S = fx.s, { p } = fx;
  // ---------- 零件 ----------
  const puffs = (x, z, n, r, o = {}) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-.3, .3), v = o.v ?? 2.4; S.add({ id: 'puff', x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: o.y ?? .3, vx: Math.cos(a) * v * R(.6, 1.1), vz: Math.sin(a) * v * R(.6, 1.1), vy: R(.2, .9), drag: 4, w: R(.7, 1.15) * (o.w ?? 1), rot: R(-.5, .5), life: R(.42, .7), col: DIRT, a: .85, flip: Math.random() < .5, t: -(o.t || 0), ...(o.col && { col: o.col }) }); } };
  const chips = (x, z, n, f, v = 6, y = .3) => { for (let i = 0; i < n; i++) { const a = R(0, TAU), s = R(.35, 1) * v; S.add({ id: 'shard', f: f + (i & 1), x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: R(.6, 1.25) * v, g: 19, w: R(.2, .44), rot: R(0, TAU), vr: R(-14, 14), life: R(.55, .95), fade: .75, bounce: .08 }); } };
  const mark = (id, x, z, w, life, o = {}) => S.add({ id, mode: FLAT, x, z, y: .035, w, rot: R(0, TAU), life, fade: .5, ...o }); // 留在地上的痕跡
  const ring = (id, x, z, w, life, col, o = {}) => S.add({ id, mode: FLAT, x, z, y: .05, w, col, life, fade: .55, s0: .25, vr: .9, add: .55, ...o }); // 法陣
  const wave = (x, z, w, col = WHITE, life = .42, t = 0) => S.add({ id: 'shock', mode: FLAT, x, z, y: .06, w, col, life, t: -t, s0: .15, fade: .25, add: .35, rot: R(0, TAU) }); // 往外推的衝擊波
  const glints = (x, z, n, r, col, o = {}) => { for (let i = 0; i < n; i++) { const a = R(0, TAU), q = Math.sqrt(Math.random()) * r; S.add({ id: 'glint', x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, y: R(.1, .6), vy: R(1.2, 3), w: R(.25, .55), col, add: .8, life: R(.5, .95), t: -R(0, o.spread ?? .5) }); } };
  const beam = (x, z, w, h, col, life, t = 0) => S.add({ id: 'pillar', mode: STAND, x, z, y: 0, w, h, col, life, t: -t, s0: .7, fade: .3, add: .75, a: .85, near: -1 }); // 在角色後面，不會把人蓋住
  const boom = (x, y, z, w, t = 0, o = {}) => S.add({ id: 'boom', x, y, z, w, life: .5, t: -t, rot: R(-.6, .6), flip: Math.random() < .5, s0: .8, fade: .85, add: .12, near: .6, ...o });
  const fires = (x, z, n, r, life = 1.2) => { for (let i = 0; i < n; i++) { const a = R(0, TAU), q = Math.sqrt(Math.random()) * r; S.add({ id: 'flame', mode: STAND, x: x + Math.cos(a) * q, z: z + Math.sin(a) * q, w: R(.32, .62), fps: 14, life: life * R(.6, 1), t: -R(0, .15), s0: .5, s1: 1, fade: .6, add: .3, flip: Math.random() < .5 }); } };
  // 從地上竄出來的冰柱（ice）或石柱（rock），停一下再碎掉
  const crystal = (x, z, w, t = 0, life = .95, id = 'ice') => { const o = { id, mode: STAND, x, z, y: -.06, w, fade: 1, flip: Math.random() < .5 }, rock = id === 'rock'; S.add({ ...o, life: .13, t: -t, end: () => { S.add({ ...o, f: 3, life, on: q => { const u = q.t / q.life; q.f = u > .3 && u < .42 ? 4 : u > .88 ? 5 : 3; }, end: () => { chips(x, z, rock ? 3 : 4, rock ? 2 : 0, 4.5, w * .3); puffs(x, z, 2, .2, { col: rock ? DIRT : ICE, w: .7, v: 1.2 }); } }); } }); };

  const ELEM = { fire: ['hit', FIRE], ice: ['hitcold', ICE], bolt: ['hitcold', [.75, .8, 1]], dark: ['hitdark', VIOLET], steel: ['hit', [1, .92, .66]], magic: ['hitcold', ICE], venom: ['hitdark', GREEN] };
  return {
    S, puffs, glints, boom, wave, fires, mark,
    /* 打中一下：火花、刀痕、碎屑。el = 屬性，col = 怪物的顏色 */
    hit(x, y, z, dx, dz, heavy, crit, col = [1, .95, .7], el = 'steel') {
      if (el === 'venom') this.venom(x, z); const [id, tint] = ELEM[el] || ELEM.steel, w = (heavy ? 1.9 : 1.25) * (crit ? 1.3 : 1);
      S.add({ id, x, y, z, w, rot: R(0, TAU), life: heavy ? .24 : .19, s0: .7, fade: .8, add: .25, near: .5 });
      if (el === 'steel' || el === 'dark') S.add({ id: 'cut', x, y, z, w: heavy ? 3 : 2.1, h: heavy ? .5 : .34, rot: R(-.9, .9) + (Math.random() < .5 ? 0 : Math.PI), life: .15, fade: .6, add: .6, near: .6, col: el === 'dark' ? [.9, .78, 1] : WHITE });
      const a0 = Math.atan2(dx, dz); for (let i = 0, n = heavy ? 7 : 4; i < n; i++) { const a = a0 + R(-1, 1), s = R(5, heavy ? 15 : 10); p.add({ x, y, z, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: R(-1, 6), g: 12, drag: 5, s0: .055, s1: .03, len: R(.25, .55), life: R(.14, .28), type: STREAK, r: tint[0], gr: tint[1], b: tint[2] }); }
      for (let i = 0; i < (heavy ? 5 : 2); i++) { const a = a0 + R(-1.2, 1.2), s = R(2, 5); p.add({ x, y, z, vx: Math.sin(a) * s, vz: Math.cos(a) * s, vy: R(2, 6), g: 17, s0: R(.06, .1), s1: .05, rot: R(0, 6), vr: R(-14, 14), life: R(.5, .9), type: CHIP, r: col[0], gr: col[1], b: col[2], bounce: true }); }
    },
    claw(x, y, z) { S.add({ id: 'claw', x, y, z, w: 1.7, life: .3, fade: .8, near: .8, flip: Math.random() < .5 }); for (let i = 0; i < 4; i++) p.add({ x, y, z, vx: R(-3, 3), vz: R(-3, 3), vy: R(1, 5), g: 16, s0: .08, s1: .05, life: .5, type: CHIP, r: 1, gr: .35, b: .3, bounce: true }); },
    /* 怪物出現和倒下 */
    spawn(x, z, boss) { puffs(x, z, boss ? 12 : 5, .35, { w: boss ? 1.7 : .9, v: boss ? 4 : 1.8 }); if (boss) { ring('cfire', x, z, 5.4, 1.5, [1, .3, .24]); beam(x, z, 2.6, 7, [1, .35, .28], .9); wave(x, z, 8, [1, .6, .5], .6, .1); chips(x, z, 10, 2, 7); } else ring('cstar', x, z, 2.1, .7, VIOLET, { a: .75 }); },
    die(x, z, K) {
      puffs(x, z, K.boss ? 14 : 5, .2, { w: K.boss ? 1.6 : .85, v: K.boss ? 4.5 : 2, col: [.6 + K.col[0] * .4, .6 + K.col[1] * .4, .6 + K.col[2] * .4], y: .45 });
      S.add({ id: 'wisp', x, z, y: .7, vy: 1.7, w: K.boss ? 1 : .42, fps: 10, life: 1.05, t: -.3, s0: .6, add: .6, col: [.55 + K.col[0] * .45, .55 + K.col[1] * .45, .55 + K.col[2] * .45] }); glints(x, z, K.boss ? 16 : 3, .5, [1, .95, .7], { spread: .3 });
      if (K.bone) chips(x, z, 4, 2, 4.5); if (K.boss) { wave(x, z, 9, GOLD, .7); beam(x, z, 3, 8, GOLD, 1.3, .15); boom(x, 1, z, 4.5); boom(x + .8, 1.6, z, 2.6, .16); boom(x - .8, .7, z, 3, .3); }
    },
    /* 掉寶：東西從怪身上彈出來、落地，再飛到角色手上。kind = bag、card、blade、plate */
    drop(x, z, kind, to, rare, delay = 0) {
      const f = { bag: 0, card: 1, blade: 2, plate: 3, coin: 4 }[kind] ?? 0, a = R(0, TAU), v = R(.9, 1.7), col = rare ? [1, .82, .35] : kind === 'plate' ? ICE : kind === 'blade' ? FIRE : GOLD;
      S.add({ id: 'drop', f, x, y: .6, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: R(5.5, 7), g: 18, w: .78, life: .95, t: -delay, fade: 1, bounce: .3, near: .3, end() {
        const q = this; beam(q.x, q.z, rare ? 1.1 : .55, rare ? 4.6 : 2, col, rare ? .9 : .5); const x0 = q.x, y0 = q.y, z0 = q.z;
        S.add({ id: 'drop', f, x: x0, y: y0, z: z0, w: .78, s1: .55, life: rare ? .8 : .42, fade: 1, near: .3, on: k => { const u = Math.max(0, (k.t / k.life - (rare ? .5 : .1)) / (rare ? .5 : .9)), e = u * u; k.x = x0 + (to.x - x0) * e; k.z = z0 + (to.z - z0) * e; k.y = y0 + (1 - y0) * e + Math.sin(u * Math.PI) * .9; }, end: () => { S.add({ id: 'glint', x: to.x, y: 1, z: to.z, w: 1.1, life: .3, add: .8, col, near: .6 }); } }); } });
    },
    /* ---------- 劍行者 ---------- */
    slam(x, z) { mark('crack', x, z, 4.6, 1.9); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .6; crystal(x + Math.cos(a) * 1.25, z + Math.sin(a) * 1.05, R(.8, 1.15), i * .015, .42, 'rock'); } wave(x, z, 6.2, [1, .92, .7]); puffs(x, z, 9, .7, { w: 1.25, v: 4 }); chips(x, z, 9, 2, 7); S.add({ id: 'hit', x, y: .5, z, w: 4.2, life: .26, s0: .6, add: .4, near: .6, rot: R(0, TAU) }); },
    spinEnd(x, z) { wave(x, z, 9, [.72, .9, 1], .45); puffs(x, z, 10, 1.4, { w: 1.2, v: 4.5 }); chips(x, z, 7, 2, 6); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; S.add({ id: 'cut', mode: LINE, x: x + Math.cos(a) * .8, y: .7, z: z + Math.sin(a) * .8, to: [Math.cos(a) * 3.2, .3, Math.sin(a) * 3.2], w: 3.2, h: .5, life: .24, add: .6, col: [.75, .92, 1] }); } },
    dash(x, z, yaw) { const c = Math.sin(yaw), s = Math.cos(yaw); puffs(x, z, 6, .2, { w: 1, v: 2.4 }); for (let i = 0; i < 5; i++) S.add({ id: 'cut', mode: LINE, x: x + R(-.5, .5), y: R(.35, 1.4), z: z + R(-.5, .5), to: [c * 5.4, 0, s * 5.4], h: R(.08, .2), life: R(.2, .34), t: -i * .02, add: .6, a: .85, col: [.78, .92, 1] }); },
    charge(x, z) { ring('cstar', x, z, 8.6, 1.25, GOLD, { s0: .4, vr: 1.6, a: 1 }); ring('choly', x, z, 4.6, 1.1, [1, .95, .7], { s0: .2, vr: -2.4 }); beam(x, z, 2.4, 6.5, GOLD, 1); glints(x, z, 14, 3.4, GOLD, { spread: .7 }); },
    quake(x, z) { // 裂地怒斬落地
      mark('crack', x, z, 11, 3, { rot: 0 }); mark('scorch', x, z, 6.5, 2.4, { a: .8 }); wave(x, z, 15, GOLD, .6); wave(x, z, 9, [1, .97, .8], .4, .06); beam(x, z, 5, 9, GOLD, .55); S.add({ id: 'hit', x, y: 1, z, w: 9, life: .3, s0: .5, add: .5, near: 1 });
      puffs(x, z, 14, 2, { w: 1.9, v: 8 }); chips(x, z, 20, 2, 10); for (const [r, n, t] of [[1.9, 5, 0], [3.7, 8, .08], [5.5, 11, .17]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + r, q = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; crystal(q.x, q.z, R(1.1, 1.8), t + R(0, .05), R(.5, .8), 'rock'); }
    },
    /* ---------- 影行者 ---------- */
    blink(x, z, x1, z1) { puffs(x, z, 7, .2, { w: 1.1, v: 1.8, col: [.52, .42, .72], y: .7 }); S.add({ id: 'cut', mode: LINE, x, y: .9, z, to: [x1 - x, 0, z1 - z], h: .7, life: .26, add: .5, col: VIOLET }); puffs(x1, z1, 5, .2, { w: .8, v: 1.4, col: [.52, .42, .72], y: .6 }); },
    cross(x, z, col = [.86, .72, 1], w = 3.4) { for (const [r, t] of [[.75, 0], [-.75, .05]]) S.add({ id: 'cut', x, y: .9, z, w, h: w * .17, rot: r, life: .24, t: -t, add: .5, near: .8, col }); S.add({ id: 'hitdark', x, y: .9, z, w: w * .7, life: .26, t: -.04, near: .7, rot: R(0, TAU), add: .2 }); },
    venom(x, z) { mark('venom', x, z, 2.7, 2.2, { a: .8, s0: .4 }); this.cross(x, z, [.74, 1, .5], 2.8); this.bubbles(x, z, 7); puffs(x, z, 4, .3, { col: [.56, .9, .36], w: .9, v: 1.2, y: .5 }); },
    bubbles(x, z, n) { for (let i = 0; i < n; i++) S.add({ id: 'bubble', x: x + R(-.45, .45), z: z + R(-.45, .45), y: R(.2, .8), vy: R(.7, 1.6), vx: R(-.3, .3), w: R(.16, .4), life: R(.5, .95), t: -R(0, .35), s0: .4, fade: .95, near: .5, on: q => { q.f = q.t / q.life > .86 ? 2 : (q.t * 6 | 0) & 1; } }); },
    flurry(x, z, col) { const a = R(0, TAU); S.add({ id: 'cut', x: x - Math.cos(a) * .3, y: R(.6, 1.2), z, w: R(2.4, 3.6), h: R(.25, .42), rot: a, life: .17, add: .55, near: .8, col }); },
    shadow(x, z) { ring('cstar', x, z, 10.5, 1.35, VIOLET, { s0: .3, vr: 2.2, a: .85 }); puffs(x, z, 12, 1.2, { w: 1.7, v: 5, col: [.42, .34, .62], y: .5 }); },
    knife(s, vx, vz) { return S.add({ id: 'knife', mode: LINE, x: s.x, y: s.y, z: s.z, vx, vz, w: .95, h: .27, life: 9 }); },
    /* ---------- 術行者 ---------- */
    cast(pos, el) { const [id, col] = { fire: ['cfire', FIRE], ice: ['cice', ICE], bolt: ['cstar', [.72, .7, 1]] }[el]; ring(id, pos.x, pos.z, 2.9, .75, col, { follow: pos, vr: 2 }); glints(pos.x, pos.z, 5, .8, col, { spread: .25 }); },
    orb(s, vx, vz) { return S.add({ id: 'orb', x: s.x, y: s.y, z: s.z, vx, vz, w: .85, fps: 16, life: 9, add: .5, near: .3 }); },
    fireball(s, vx, vz) { return S.add({ id: 'meteor', mode: LINE, x: s.x - vx * .07, y: s.y, z: s.z - vz * .07, vx, vz, w: 2.1, h: 1.05, fps: 14, life: 9, add: .2 }); },
    trail(s, el) { if (el === 'fire') { S.add({ id: 'puff', x: s.x, y: s.y + .1, z: s.z, vy: .8, w: R(.35, .6), life: .4, col: [.42, .34, .32], a: .55 }); p.add({ x: s.x + R(-.2, .2), y: s.y + R(-.2, .2), z: s.z + R(-.2, .2), vy: R(0, 1.4), s0: .16, s1: .03, life: R(.2, .4), type: GLOW, r: 1, gr: .5, b: .12 }); } else S.add({ id: 'glint', x: s.x + R(-.12, .12), y: s.y + R(-.12, .12), z: s.z + R(-.12, .12), w: R(.2, .4), life: .26, col: ICE, add: .8 }); },
    explode(x, z, r) { boom(x, .95, z, r * 2.5); boom(x + R(-.7, .7), 1.3, z + .2, r * 1.3, .07); mark('scorch', x, z, r * 2, 2.6); wave(x, z, r * 3.2, [1, .75, .45], .36); fires(x, z, 6, r * .6, 1.25); chips(x, z, 5, 2, 6.5); for (let i = 0; i < 9; i++) { const a = R(0, TAU), v = R(3, 9); p.add({ x, y: .7, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: R(2, 7), g: 12, drag: 2, s0: .12, s1: .04, life: R(.4, .8), type: GLOW, r: 1, gr: R(.4, .8), b: .15 }); } },
    freeze(x, z) { ring('cice', x, z, 4.4, 1.3, ICE, { s0: .5, vr: .6 }); mark('frost', x, z, 3.9, 2.4, { s0: .5 }); crystal(x, z - .1, 2.5); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5; crystal(x + Math.cos(a) * 1.3, z + Math.sin(a) * .95, R(1, 1.4), .05 + i * .03, .75); } glints(x, z, 9, 1.4, ICE); puffs(x, z, 6, .5, { col: [.8, .95, 1], w: 1, v: 2.6 }); },
    thunder(x, z, x0, z0) { // 天上劈下來；有上一隻怪就再拉一條電弧
      S.add({ id: 'bolt', mode: STAND, f: Math.random() * 4 | 0, x, z, y: 0, w: 2.5, h: 7.2, life: .1, fade: 1, add: .5, near: .3, flip: Math.random() < .5, end: () => S.add({ id: 'bolt', mode: STAND, f: Math.random() * 4 | 0, x, z, y: 0, w: 2.1, h: 7.2, life: .16, fade: .3, add: .5, near: .3 }) });
      S.add({ id: 'hitcold', x, y: .6, z, w: 2.6, life: .22, add: .4, near: .6, rot: R(0, TAU) }); mark('scorch', x, z, 1.9, 1.5, { a: .85 }); wave(x, z, 3.4, [.75, .8, 1], .3); if (x0 !== undefined) for (const t of [0, .07]) S.add({ id: 'zap', mode: LINE, x: x0, y: 1, z: z0, to: [x - x0, -.1, z - z0], h: .85, f: Math.random() * 3 | 0, life: .12, t: -t, fade: .5, add: .5 });
      for (let i = 0; i < 6; i++) { const a = R(0, TAU), v = R(3, 8); p.add({ x, y: .3, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: R(2, 6), g: 14, s0: .05, s1: .03, len: .4, life: R(.2, .4), type: STREAK, r: .8, gr: .85, b: 1 }); }
    },
    summon(pos) { ring('cfire', pos.x, pos.z, 5.4, 1.15, FIRE, { follow: pos, vr: 2.4 }); glints(pos.x, pos.z, 12, 2, FIRE, { spread: .6 }); beam(pos.x, pos.z, 2, 5.5, FIRE, .9); },
    meteors(x, z) { ring('cfire', x, z, 10, 1.1, [1, .5, .22], { s0: .5, vr: -1.4, a: .9 }); for (let k = 0; k < 7; k++) { const a = k * 2.4, r = k ? 1.4 + k * .42 : 0, mx = x + Math.cos(a) * r, mz = z + Math.sin(a) * r, w = k ? R(2.4, 3.4) : 5.2, t = k * .02; S.add({ id: 'meteor', mode: LINE, x: mx - 6.4 * .48, y: .5 + 16.5 * .48, z: mz, vx: 6.4, vy: -16.5, w, h: w * .52, fps: 14, life: .44, t: -t, fade: 1, add: .2, end: () => { boom(mx, .9, mz, w * .85); fires(mx, mz, 2, .5, 1.6); chips(mx, mz, 2, 2, 7); } }); } },
    impact(x, z) { boom(x, 1.7, z, 8.5, 0, { life: .7 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; boom(x + Math.cos(a) * 3.6, 1, z + Math.sin(a) * 3.4, R(2.2, 3.2), .06 + i * .02); } mark('crack', x, z, 9.5, 3); mark('scorch', x, z, 9.5, 3.4); wave(x, z, 15, [1, .75, .45], .6); fires(x, z, 16, 4, 2); puffs(x, z, 12, 2.4, { w: 2, v: 7, col: [.5, .42, .38] }); chips(x, z, 16, 2, 10); },
    /* ---------- 角色 ---------- */
    /* 王登場：法陣張開、四道雷、光柱、石柱從地上冒出來。大約 1.3 秒，王在第 0.75 秒左右現身 */
    entrance(x, z) { ring('cfire', x, z, 8, 2.4, [.75, .4, 1], { s0: .1 }); ring('cstar', x, z, 5, 2.2, [1, .35, .4], { vr: -1.4, t: -.15 }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .6; S.add({ id: 'glint', x, z, w: .1, life: .01, t: -.2 - i * .14, end: () => this.thunder(x + Math.cos(a) * 3.1, z + Math.sin(a) * 2.8) }); }
      beam(x, z, 3.4, 9, [.8, .4, 1], 1.1, .72); beam(x, z, 1.6, 9.5, [1, .8, .95], .8, .78); wave(x, z, 11, [.85, .65, 1], .7, .75); S.add({ id: 'boom', x, y: 1, z, w: 4.4, life: .5, t: -.74, col: [.9, .7, 1], near: -.4 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; crystal(x + Math.cos(a) * 2.5, z + Math.sin(a) * 2.2, R(.8, 1.3), .76 + (i % 3) * .05, .7, 'rock'); } puffs(x, z, 14, .6, { w: 1.7, v: 6, t: .76 }); mark('crack', x, z, 6, 6, { t: -.76 }); glints(x, z, 30, 3, [.8, .55, 1], { spread: 1.6 }); },
    level(pos) { ring('choly', pos.x, pos.z, 4.6, 1.9, GOLD, { follow: pos, s0: .2 }); beam(pos.x, pos.z, 2.2, 7.5, GOLD, 1.5); beam(pos.x, pos.z, 1, 8.5, [1, 1, .9], 1.1, .1); wave(pos.x, pos.z, 6, GOLD, .6); glints(pos.x, pos.z, 26, 1.7, GOLD, { spread: 1.1 }); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; S.add({ id: 'petal', f: i & 1, x: pos.x + Math.cos(a) * 1.2, z: pos.z + Math.sin(a) * 1.2, y: 3.4 + R(-.4, .6), vx: -Math.sin(a) * 1.1, vz: Math.cos(a) * 1.1, vy: -1.25, w: .4, vr: R(-3, 3), life: 2.2, t: -.3 - i * .05, col: [1, .95, .7] }); } },
    heal(pos) { ring('choly', pos.x, pos.z, 3.2, 1.2, GREEN, { follow: pos }); beam(pos.x, pos.z, 1.8, 4.5, GREEN, .9); glints(pos.x, pos.z, 12, .9, GREEN, { spread: .6 }); },
    revive(x, z) { ring('choly', x, z, 7, 1.4, [1, .92, .65], { s0: .2 }); wave(x, z, 11, GOLD, .6); beam(x, z, 2.6, 7, GOLD, 1.1); glints(x, z, 16, 2, GOLD); },
    bossHit(x, z) { mark('crack', x, z, 5.2, 1.8); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; crystal(x + Math.cos(a) * 1.7, z + Math.sin(a) * 1.5, R(.9, 1.3), i * .01, .4, 'rock'); } wave(x, z, 6.6, [1, .75, .55]); puffs(x, z, 9, .9, { w: 1.3, v: 4.4 }); chips(x, z, 8, 2, 7); },
    step(x, z) { S.add({ id: 'puff', x, y: .16, z, vy: .35, w: .42, life: .4, col: DIRT, a: .6, flip: Math.random() < .5 }); },
  };
}
