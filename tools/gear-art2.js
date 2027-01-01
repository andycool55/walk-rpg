// 二轉套裝的外觀設計（全部原創）：六個二轉職業各有自己的樣子，每一套換材質和裝飾。用法和 gear-art.js 一樣，由 bake-hero.js 載入
// 烈風劍豪 = 輕甲、長披巾、大劍；磐石守衛 = 重甲、方盾；無影刺 = 緊身皮甲、面罩、拳刃；浪跡客 = 長外套、破斗篷、短劍配小刀；星火術師 = 星星長袍、高帽；秘文學者 = 學者袍、單邊眼鏡、大書
import * as THREE from 'three';

export const SETS2 = ['dawn', 'comet'], JOBS2 = { blade: 'hero', guard: 'hero', shade: 'thief', drifter: 'thief', star: 'mage', scholar: 'mage' };
export function gearArt2(kit, H) {
  const { paint, lathe, torus, ball, box, cloth, part, blade: bladeOf, badge, makeHead, HR, FLAT } = kit, { cone, gemG, horn, plate, ring, capOf } = H, PI = Math.PI, S = kit.sg, HH = HR * 1.2;
  const mats = (a, b, t, m, g, c, s, e) => ({ a: paint(...a), b: paint(...b), t: paint(...t), m: paint(...m, { spec: .3 }), g: paint(...g, { spec: .5 }), c: paint(...c, { wr: .07 }), s: paint(...s), e: paint(...e, { spec: .25 }), page: paint(0x9a7a68, 0xf6e8c8, 0xfffff4, { pat: 1, ps: 60 }) });
  const GOLD = [0x744a24, 0xdca848, 0xfff6b8], SILVER = [0x5c6078, 0xb8c0d0, 0xffffff], HIDE = [0x3a2028, 0x74483c, 0xb88868], DARK = [0x241820, 0x4c3438, 0x8c6c64];
  // 顏色順序：主體、襯底、滾邊、金屬、發光、披風布、皮帶、刀刃
  const P = {
    dawn: {
      blade: mats([0x1c5c60, 0x48b0a4, 0xd0fff0, { spec: .15 }], [0x14303c, 0x2c5c68, 0x70a4a8], [0x8c94a0, 0xe4ece8, 0xffffff], SILVER, [0x1c8c7c, 0x60f0cc, 0xf0fff8], [0x0f6a62, 0x38b89c, 0xb8fbe0], HIDE, [0x5c8088, 0xc0e4e0, 0xffffff]),
      guard: mats([0x6c4a24, 0xcc9c4c, 0xffeeb4, { spec: .15 }], [0x3c2c28, 0x74583c, 0xb49468], [0x8c7c6c, 0xf0e6d0, 0xffffff], GOLD, [0x1c4c98, 0x58a8f4, 0xecf8ff], [0x8c8078, 0xe8e0d0, 0xffffff], HIDE, [0x6c6c80, 0xc8ccd8, 0xffffff]),
      shade: mats([0x281c48, 0x604898, 0xb8a0f0], [0x16121e, 0x342c44, 0x706084], [0x64205c, 0xc8509c, 0xffbce0], [0x3c3c50, 0x9498b0, 0xf0f4ff], [0x7c1cb0, 0xd878ff, 0xfff0ff], [0x1c1430, 0x443470, 0x8c78c0], DARK, [0x54406c, 0xbca8e4, 0xffffff]),
      drifter: mats([0x541828, 0xac3c4c, 0xf4a498], [0x30181c, 0x643438, 0xa06c68], [0x7c5c3c, 0xd8b070, 0xfff4c8], GOLD, [0xb04818, 0xffa040, 0xfff4c0], [0x4c342c, 0x94705c, 0xd8b494], HIDE, [0x6c6878, 0xc8c4c4, 0xfffdf4]),
      star: mats([0x141c50, 0x3854b0, 0x9cc0fc], [0x0c1030, 0x242f70, 0x6078b8], [0x94702c, 0xf4d468, 0xfffce0], GOLD, [0xc88c18, 0xffec70, 0xffffff], [0x101848, 0x2c4298, 0x80a0ec], HIDE, SILVER),
      scholar: mats([0x94806c, 0xf2e8d2, 0xffffff], [0x54382c, 0x94705c, 0xd4b094], [0x1c4c44, 0x3c9480, 0xa8e4c8], GOLD, [0x2c8c5c, 0x74e4a4, 0xf4fff4], [0x24544c, 0x4c9484, 0xace0cc], HIDE, SILVER),
    },
    comet: { // 星隕：黑藍底、亮邊，發光的顏色跟職業走
      blade: mats([0x14243c, 0x3c5c8c, 0xa4ccf4, { spec: .2 }], [0x0c1424, 0x243448, 0x5c7490], [0x2c8cac, 0x7cecfc, 0xffffff], SILVER, [0x20a0c0, 0x80fcff, 0xffffff], [0x101c3c, 0x2c4c90, 0x80acf0], DARK, [0x3c64a0, 0xa4e0fc, 0xffffff]),
      guard: mats([0x302420, 0x705c50, 0xccb49c, { spec: .2 }], [0x1c1418, 0x403034, 0x7c686c], [0xb05c1c, 0xffb448, 0xfff8c4], GOLD, [0xd05c10, 0xffb03c, 0xffffcc], [0x3c1418, 0x8c2c30, 0xe07868], DARK, [0x746058, 0xe4d0b0, 0xffffff]),
      shade: mats([0x18141c, 0x443c50, 0x908498], [0x100c14, 0x28222e, 0x5c5264], [0x8c1c34, 0xf04c60, 0xffc4c4], [0x44404c, 0xa8a4b4, 0xffffff], [0xb01838, 0xff5c74, 0xfff0e8], [0x200c14, 0x5c1c2c, 0xb45060], DARK, [0x5c2c3c, 0xdc8c98, 0xffffff]),
      drifter: mats([0x1c3830, 0x3c7c60, 0xa0dcb4], [0x18201c, 0x384c40, 0x748c7c], [0x7c6434, 0xe4c878, 0xfffcd0], GOLD, [0x20944c, 0x74fc9c, 0xf4fff0], [0x24302c, 0x547064, 0xa0c0ac], HIDE, [0x54746c, 0xb4e0cc, 0xffffff]),
      star: mats([0x30184c, 0x7440a4, 0xd0a4f8], [0x180c2c, 0x3c2464, 0x7c60a8], [0x6c7c9c, 0xdce8ff, 0xffffff], SILVER, [0x7c3cd0, 0xd49cff, 0xffffff], [0x20103c, 0x542c84, 0xac7ce0], HIDE, SILVER),
      scholar: mats([0x2c3040, 0x606880, 0xb8c4dc], [0x181820, 0x343848, 0x707890], [0x945c1c, 0xf4b850, 0xfff4c0], GOLD, [0xc07418, 0xffcc54, 0xfffff0], [0x20242c, 0x48506c, 0x949cbc], HIDE, SILVER),
    },
  };
  const star5 = (s, d = .014) => { const g = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, r = i % 2 ? .42 : 1; g[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r * s, Math.cos(a) * r * s); } return new THREE.ExtrudeGeometry(g, { depth: d, bevelEnabled: false }); };
  const crossG = (s, d = .014) => plate([[-.18, -.75], [-.18, -.18], [-.62, -.18], [-.62, .18], [-.18, .18], [-.18, .7], [.18, .7], [.18, .18], [.62, .18], [.62, -.18], [.18, -.18], [.18, -.75]].map(([x, y]) => [x * s, y * s]), d, .004);
  const quad = (w, h, d, y = 0) => plate([[-w, y - h], [w, y - h], [w, y + h], [-w, y + h]], d, .006);
  const each = f => { for (const [c, s] of [['l', S], ['r', -S]]) f(c, s); }, side = s => s * S > 0 ? 'sidel' : 'sider';
  const wrap = (r0, r1, h, a, w, y, x = {}) => cloth(r0, r1, h, a, w, { y, amp: 0, sz: .87, ...x });
  // 有滾邊的布：band = 下緣寬度，edge = 兩側寬度
  const trimmed = (add, bone, m, t, args, o, { band = .025, edge = .05, pos = [0, 0, 0], rot = [0, 0, 0], back } = {}) => { const h = args[2], g = x => cloth(...args, { ...o, ...x }); add(bone, g({}), m, ...pos, ...rot); if (back) add(bone, g({ out: (o.out || 0) - .008 }), back, ...pos, ...rot); if (band) add(bone, g({ out: (o.out || 0) + .005, t0: 1 - band / h }), t, ...pos, ...rot); if (edge) for (const [a0, a1] of [[0, edge], [1 - edge, 1]]) add(bone, g({ out: (o.out || 0) + .005, a0, a1 }), t, ...pos, ...rot); };

  /* ---------- 披風 ---------- */
  const CLOAK = {
    blade(add, M, set) { // 長披巾：脖子繞兩圈，兩條長尾巴垂到小腿
      add('chest', torus(.082, .036).scale(1.25, 1, 1.05), M.c, 0, .3, .004, FLAT - .12); add('chest', torus(.072, .028).scale(1.25, 1, 1.05), M.c, 0, .34, .006, FLAT - .2); trimmed(add, 'chest', M.c, M.t, [.08, .19, .1, PI, 3.6], { y: .325, amp: .006, n: 8, sz: .86 }, { band: .016, edge: 0 });
      for (const [x, h, rx, rz] of [[.06, .92, .1, .13], [-.06, .8, .2, -.1]]) { const o = { amp: .013, n: 6 }, g = q => cloth(.045, .115, h, PI, 1.7, { ...o, ...q }), at = [S * x, .03, -.07, rx, 0, S * rz]; add('cape', g({}), M.c, ...at); add('cape', g({ out: -.007 }), M.b, ...at); for (const [a, b] of [[.72, .75], [.8, .9], [.95, 1]]) add('cape', g({ out: .005, t0: a, t1: b }), M.t, ...at); if (set === 'comet') add('cape', gemG(.03, 1.5), M.g, S * x * 1.6, -.5 - x, -.2); }
      add('chest', gemG(.032, 1.2), M.g, S * .05, .29, .115); add('chest', torus(.036, .009, 14), M.m, S * .05, .29, .108);
    },
    guard(add, M, set) { // 白色大披風和十字，高領
      const a = [.135, .33, .82, PI, 2.8], o = { y: .02, amp: .016, n: 8, sz: .82 }; trimmed(add, 'cape', M.c, M.m, a, o, { band: .03, edge: .045, back: M.b }); add('cape', cloth(...a, { ...o, out: .006, t0: .86, t1: .89 }), M.m);
      add('cape', crossG(.15), M.t === M.c ? M.m : M.a, 0, -.36, -.232, .2, PI, 0); add('chest', wrap(.085, .2, .13, PI, 4.6, .345), M.c); add('chest', wrap(.085, .2, .13, PI, 4.6, .345, { out: .005, t0: .84 }), M.m); add('chest', wrap(.125, .09, .085, PI, 3.6, .425), M.a); add('chest', wrap(.128, .124, .016, PI, 3.6, .43), M.m);
      for (const s of [-1, 1]) add('chest', ball(.026, 1, 1, .7), M.m, s * .075, .28, .112); if (set === 'comet') for (const s of [-1, 1]) add('chest', gemG(.034, 1.8), M.g, s * .15, .36, -.05, 0, 0, -s * .5);
    },
    shade(add, M, set) { // 高領和分岔的兩片長尾，尾端是尖的
      add('chest', wrap(.14, .1, .12, PI, 4.2, .4), M.b); add('chest', wrap(.143, .138, .014, PI, 4.2, .403), M.t); add('chest', torus(.085, .03).scale(1.2, 1, 1), M.c, 0, .3, .006, FLAT - .1);
      for (const s of [-1, 1]) { const o = { y: .02, amp: .01, n: 6, sz: .82, cut: .32 }, a = [.12, .22, .84, PI + s * .62, 1.05]; trimmed(add, 'cape', M.c, M.t, a, o, { band: 0, edge: .07, back: M.b }); }
      for (const s of [-1, 1]) add('chest', cone(set === 'comet' ? .03 : .022, .12, 4), M.m, s * .1, .37, -.075, -.5, 0, -s * .5);
    },
    drifter(add, M, set) { // 破斗篷：偏一邊披著，下襬破破爛爛
      const edge = q => 1 - .26 * Math.abs((q * 6.3 + .2) % 1 - .5) * 2 * (.55 + .45 * Math.sin(q * 31)), cut = (g, y0) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, y0 - (y0 - p.getY(i)) * edge((i % 41) / 40)); g.computeVertexNormals(); return g; };
      add('cape', cut(cloth(.13, .29, .72, PI - S * .15, 2.9, { y: .02, amp: .022, n: 7, sz: .82 }), .02), M.c); add('cape', cut(cloth(.13, .29, .72, PI - S * .15, 2.9, { y: .02, amp: .022, n: 7, sz: .82, out: -.01 }), .02), M.b); add('cape', box(.08, .07, .012), M.a, S * .06, -.32, -.225, .16, .2, .2); add('cape', box(.06, .08, .012), M.t, -S * .09, -.45, -.235, .16, -.2, -.3);
      add('chest', cut(cloth(.08, .215, .2, PI + S * .5, 5.2, { y: .345, amp: .012, n: 9, sz: .86 }), .345), M.c); add('chest', torus(.088, .03).scale(1.2, 1, 1), M.a, 0, .31, .004, FLAT - .15); add('chest', torus(.035, .01, 14), M.m, -S * .085, .27, .1); if (set === 'comet') add('chest', gemG(.024, 1.2), M.g, -S * .085, .27, .105);
    },
    star(add, M, set) { // 長披風，灑滿星星，高領
      const a = [.13, .37, .86, PI, 2.9], o = { y: .02, amp: .016, n: 9, sz: .82 }; trimmed(add, 'cape', M.c, M.t, a, o, { band: .03, edge: .03, back: M.b }); for (const [q, y, k] of [[-.5, -.3, .045], [.45, -.22, .034], [0, -.48, .06], [-.75, -.56, .036], [.7, -.55, .046], [.2, -.68, .03]]) { const u = PI + q, r = .135 + (.24) * (-y / .86); add('cape', star5(k), M.t, Math.sin(u) * (r + .012), y, Math.cos(u) * (r + .012) * .82, 0, u, q, 'YXZ'); }
      add('chest', wrap(.165, .1, .14, PI, 3.5, .45), M.a); add('chest', wrap(.168, .16, .016, PI, 3.5, .454), M.t); add('chest', star5(.05, .02), M.m, 0, .27, .118); add('chest', ball(.02), M.g, 0, .27, .136); if (set === 'comet') for (const s of [-1, 1]) add('chest', star5(.05), M.t, s * .165, .42, -.02, 0, s * 1.2, s * .3);
    },
    scholar(add, M, set) { // 短斗篷，背後垂一條長長的帶子
      trimmed(add, 'cape', M.c, M.t, [.13, .26, .46, PI, 3.0], { y: .02, amp: .012, n: 9, sz: .82 }, { band: .022, edge: .025, back: M.b }); trimmed(add, 'cape', M.a, M.m, [.1, .2, .78, PI, .62], { y: .02, amp: .004, n: 6, sz: .9, out: .05 }, { band: .03, edge: .1 }); add('cape', star5(.045), M.m, 0, -.55, -.235, .15, PI);
      add('chest', wrap(.085, .2, .13, PI, 4.9, .34), M.c); add('chest', wrap(.085, .2, .13, PI, 4.9, .34, { out: .005, t0: .84 }), M.m); add('chest', ball(.028, 1, 1, .7), M.m, 0, .262, .118); if (set === 'comet') add('chest', gemG(.03, 1.3), M.g, 0, .262, .13);
    },
  };

  /* ---------- 鎧甲 ---------- */
  const cap = (r, y = .92) => new THREE.SphereGeometry(r, 14, 9, 0, 6.2832, 0, 1.75).scale(1.05, y, 1.12);
  const bracer = (add, M, c, k = 1) => { const b = 'fa' + c; add(b, lathe([[-.04, .04], [-.05, .054 * k], [-.17, .043 * k], [-.19, .036]], 1, 1.05, 14), M.a); for (const y of [-.055, -.17]) add(b, torus((y > -.1 ? .055 : .045) * k, .006, 16), M.m, 0, y, 0, FLAT); };
  const belt = (add, M) => { add('hips', lathe([[.05, .108], [.056, .116], [.1, .113], [.106, .104]], 1.07, .85, 26), M.s); };
  const robe = (add, M, { w = 5.5, slit = .5 } = {}) => { // 長袍外層：前面打開，兩側和背後蓋到小腿，寬袖口
    const long = (bone, a, ww, h) => trimmed(add, bone, M.a, M.t, [.122, .215, h, a, ww], { y: .055, amp: .013, n: 11, sz: .87 }, { band: .03, edge: .04 }); long('back', PI, 2.5, .64); for (const s of [-1, 1]) { long(side(s), s * 1.5, 1.35, .64); long('front', s * (slit + .32), .72, .62); }
    add('chest', wrap(.132, .118, .28, PI, w, .28), M.a); each(c => { add('fa' + c, cloth(.05, .104, .2, 0, 6.2832, { y: .02, amp: .007, n: 6, sz: 1.05 }), M.a); add('fa' + c, cloth(.05, .104, .2, 0, 6.2832, { y: .02, amp: .007, n: 6, sz: 1.05, out: .005, t0: .85 }), M.t); add('ua' + c, lathe([[.03, .02], [.02, .058], [-.1, .06], [-.24, .054]], 1, 1, 16), M.a); });
  };
  const ARMOR = {
    blade(add, M, set) { // 貼身胸甲、V 形銀線、翅膀形肩甲、三片長下襬
      for (const a of [0, PI]) { add('chest', wrap(.139, .114, .25, a, 2.9, .272), M.a); add('chest', wrap(.118, .116, .022, a, 2.9, .042, { out: .005 }), M.t); } for (const s of [-1, 1]) add('chest', plate([[0, -.06], [.1, .08], [.085, .1], [0, -.02]].map(([x, y]) => [x * s, y]), .012), M.t, 0, .175, .128, -.08); add('chest', gemG(.026, 1.35), M.g, 0, .15, .138); add('chest', wrap(.142, .13, .16, PI, .3, .26, { out: .006 }), M.t);
      belt(add, M); add('hips', plate([[-.05, .02], [0, .045], [.05, .02], [0, -.05]]), M.m, 0, .078, .108);
      for (const s of [-1, 1]) { trimmed(add, 'front', M.a, M.t, [.122, .16, .2, s * .75, .68], { y: .045, amp: 0, sz: .86, cut: .45 }, { band: 0, edge: .09 }); trimmed(add, side(s), M.a, M.t, [.122, .18, .34, s * 1.6, .85], { y: .045, amp: .006, n: 8, sz: .86, cut: .35 }, { band: 0, edge: .07 }); trimmed(add, 'back', M.b, M.t, [.12, .2, .6, PI + s * .5, .85], { y: .045, amp: .01, n: 8, sz: .86, cut: .3 }, { band: 0, edge: .06 }); }
      each((c, s) => { const b = 'ua' + c, T = s * .32; add(b, cap(.078), M.a, s * .01, 0, 0, 0, 0, T); add(b, torus(.079, .007, 20).scale(1.05, 1.12, 1), M.t, s * .014, -.014, 0, FLAT, T); for (const [k, y] of [[1, .04], [.74, .0]]) add(b, plate([[0, -.03], [.07, .01], [.17, .1], [.09, .075], [.02, .06]].map(([x, q]) => [x * s * k, q * k]), .014), k === 1 ? M.t : M.m, s * .035, y, 0, 0, 0, 0); if (set === 'comet') add(b, gemG(.022, 1.6), M.g, s * .07, .05, .05); bracer(add, M, c); add('fa' + c, plate([[0, -.05], [.022, .0], [0, .09], [-.022, .0]]), M.t, 0, -.11, .05); });
    },
    guard(add, M, set) { // 厚重胸甲、大圓肩甲、長裙甲
      for (const a of [0, PI]) { add('chest', wrap(.152, .134, .26, a, 3.0, .282), M.a); for (const y of [.285, .03]) add('chest', wrap(y > .1 ? .156 : .139, y > .1 ? .155 : .138, .024, a, 3.0, y + .012, { out: .004 }), M.m); } add('chest', ball(.09, 1.25, 1.15, .5), M.a, 0, .185, .09); add('chest', crossG(.085, .016), M.t, 0, .185, .142, -.06); add('chest', gemG(.02, 1.1), M.g, 0, .188, .156);
      add('hips', lathe([[.04, .114], [.05, .126], [.108, .122], [.116, .11]], 1.07, .87, 26), M.m); add('hips', quad(.04, .032, .02), M.a, 0, .078, .116); add('hips', gemG(.018, 1), M.g, 0, .078, .13);
      const tas = (bone, a, w, h) => { for (let i = 0; i < 2; i++) { const g = x => cloth(.128 + i * .014, .15 + i * .022, h * (.55 + i * .5), a, w, { y: .045 - i * .003, amp: 0, sz: .87, out: -.006 * i, ...x }); add(bone, g({}), i ? M.b : M.a); add(bone, g({ out: .005 - .006 * i, t0: 1 - .022 / (h * (.55 + i * .5)) }), M.m); } }; for (const s of [-1, 1]) { tas('front', s * .72, .78, .26); tas(side(s), s * 1.6, .95, .27); } tas('back', PI, 1.9, .27);
      trimmed(add, 'front', M.t, M.m, [.118, .15, .46, 0, .6], { y: .045, amp: .003, n: 6, sz: .87 }, { band: .025, edge: .08 }); add('front', crossG(.055), M.a, 0, -.2, .147, -.06);
      each((c, s) => { const b = 'ua' + c, T = s * .3; for (const [r, y] of [[.085, -.07], [.098, -.03], [.108, .012]]) { add(b, cap(r, .86), y === -.03 ? M.t : M.a, s * .016, y, 0, 0, 0, T); add(b, torus(r * 1.03, .009, 22).scale(1.05, 1.12, 1), M.m, s * .018, y - .012, 0, FLAT, T); } add(b, crossG(.045, .012), M.t, s * .09, .055, .06, -.3, s * .9, 0, 'YXZ'); if (set === 'comet') add(b, gemG(.036, 2), M.g, s * .06, .11, -.02, 0, 0, -s * .5); bracer(add, M, c, 1.22); add('fa' + c, ball(.05, .9, 1, .7), M.a, 0, -.015, -.02); });
    },
    shade(add, M, set) { // 緊身皮甲、交叉皮帶、單邊尖肩甲、側邊裙片
      for (const a of [0, PI]) add('chest', wrap(.134, .108, .26, a, 2.95, .275), M.a); for (const s of [-1, 1]) add('chest', wrap(.137, .114, .24, s * .52, .16, .27), M.b); add('chest', torus(.135, .012, 26).scale(1, 1.05, 1), M.t, 0, .12, .004, FLAT - .1, S * .74, 0); add('chest', torus(.135, .012, 26).scale(1, 1.05, 1), M.s, 0, .12, .004, FLAT - .1, -S * .74, 0); add('chest', gemG(.026, 1.3), M.g, 0, .13, .126); add('chest', torus(.034, .008, 14), M.m, 0, .13, .12);
      belt(add, M); add('hips', torus(.114, .01).scale(1.06, .85, 1), M.t, 0, .03, 0, FLAT, S * .16); add('hips', plate([[-.04, .015], [0, .04], [.04, .015], [0, -.045]]), M.m, 0, .078, .108); for (const s of [-1, 1]) { trimmed(add, side(s), M.c, M.t, [.118, .18, .44, s * 1.6, .95], { y: .045, amp: .008, n: 7, sz: .86, cut: .4 }, { band: 0, edge: .07, back: M.b }); add('front', wrap(.12, .15, .13, s * .6, .6, .045, { cut: .4 }), M.a); }
      each((c, s) => { const b = 'ua' + c; if (c === 'l') { add(b, cap(.084), M.a, s * .012, 0, 0, 0, 0, s * .32); add(b, torus(.085, .007, 20).scale(1.05, 1.12, 1), M.t, s * .015, -.014, 0, FLAT, s * .32); for (const [z, l] of [[-.04, .1], [.0, .14], [.04, .1]]) add(b, cone(.02, l, 4), M.m, s * .055, .045, z, z * 3, 0, -s * .75); } else { add(b, cap(.066), M.b, s * .008, 0, 0, 0, 0, s * .3); add(b, torus(.066, .006, 18), M.t, s * .01, -.01, 0, FLAT, s * .3); } add(b, torus(.052, .008, 16), M.t, 0, -.15, 0, FLAT); bracer(add, M, c, .98); for (const y of [-.07, -.13]) add('fa' + c, cone(.014, set === 'comet' ? .09 : .065, 4), M.m, 0, y, -.045, -1.9); });
      each(c => add('th' + c, torus(.074, .009, 18), M.t, 0, -.17, 0, FLAT));
    },
    drifter(add, M, set) { // 酒紅長外套，翻領、斜背帶、腰包
      const long = (bone, a, w, h) => trimmed(add, bone, M.a, M.t, [.122, .205, h, a, w], { y: .055, amp: .015, n: 9, sz: .87 }, { band: .024, edge: .04, back: M.b }); long('back', PI + .42, 1.2, .62); long('back', PI - .42, 1.2, .62); for (const s of [-1, 1]) { long(side(s), s * 1.55, 1.2, .58); }
      add('chest', wrap(.138, .122, .27, PI, 5.0, .278), M.a); for (const s of [-1, 1]) add('chest', plate([[0, .1], [.055, .09], [.075, .0], [.015, -.09]].map(([x, y]) => [x * s, y]), .012), M.t, s * .012, .185, .118, -.1, s * .18); add('chest', torus(.14, .014, 26).scale(1, 1.05, 1), M.s, 0, .12, .004, FLAT - .1, S * .74, 0); for (let i = 0; i < 3; i++) add('chest', new THREE.CylinderGeometry(.012, .012, .05, 8), i === 1 ? M.g : M.m, S * (.05 - i * .045), .175 - i * .045, .13, 0, 0, -S * .8);
      belt(add, M); add('hips', box(.06, .05, .018), M.m, 0, .078, .106); for (const s of [-1, 1]) { add('hips', box(.07, .075, .045), M.s, s * .105, .01, .055, 0, s * .8); add('hips', box(.075, .03, .05), M.t, s * .106, .04, .056, 0, s * .8); }
      each((c, s) => { const b = 'ua' + c; add(b, lathe([[.03, .02], [.022, .056], [-.1, .058], [-.24, .05]], 1, 1, 16), M.a); if (c === 'r') { add(b, cap(.08), M.s, s * .01, .0, 0, 0, 0, s * .32); add(b, torus(.081, .007, 20).scale(1.05, 1.12, 1), M.m, s * .013, -.014, 0, FLAT, s * .32); for (const z of [-.035, .035]) add(b, ball(.012), M.m, s * .075, .02, z); } add('fa' + c, lathe([[.02, .05], [-.06, .054], [-.075, .066], [-.12, .066], [-.125, .05]], 1, 1.05, 16), M.a); add('fa' + c, torus(.066, .008, 18), M.t, 0, -.118, 0, FLAT); add('fa' + c, lathe([[-.12, .045], [-.19, .038]], 1, 1, 14), M.s); });
      if (set === 'comet') { for (const s of [-1, 1]) add('chest', gemG(.02, 1.3), M.g, s * .085, .245, .112); }
    },
    star(add, M, set) { // 深藍星袍，胸前大星，肩上小斗篷
      robe(add, M, { slit: .42 }); trimmed(add, 'chest', M.c, M.t, [.09, .215, .17, PI, 5.7], { y: .33, amp: .01, n: 10, sz: .88 }, { band: .018, edge: 0 }); add('chest', star5(.055, .018), M.t, 0, .16, .118); add('chest', ball(.02), M.g, 0, .16, .138); for (const s of [-1, 1]) { add('chest', star5(.03), M.t, s * .13, .225, .12, -.4, s * .8); }
      trimmed(add, 'front', M.b, M.t, [.124, .2, .54, 0, .56], { y: .045, amp: .004, n: 8, sz: .87 }, { band: .025, edge: .08 }); for (const [y, k] of [[-.14, .034], [-.27, .044], [-.4, .034]]) add('front', star5(k), M.t, 0, y, .126 - y * .14, -.13); belt(add, { ...M, s: M.m }); add('hips', star5(.045, .02), M.g, 0, .078, .108);
      if (set === 'comet') for (const s of [-1, 1]) add('ua' + (s * S > 0 ? 'l' : 'r'), star5(.07, .02), M.t, s * .07, .04, .03, 0, s * .9, 0);
    },
    scholar(add, M, set) { // 米白學者袍，兩條長披帶，腰間掛卷軸
      robe(add, M, { slit: .5 }); for (const s of [-1, 1]) { add('chest', wrap(.142, .128, .28, s * .42, .3, .29), M.t); add('chest', wrap(.145, .131, .28, s * .42, .06, .29), M.m); trimmed(add, 'front', M.t, M.m, [.13, .215, .56, s * .42, .3], { y: .05, amp: .002, sz: .87 }, { band: .035, edge: .14 }); add('front', star5(.026), M.m, s * .088, -.38, .175, -.13, s * .4); }
      trimmed(add, 'front', M.b, M.m, [.12, .19, .5, 0, .42], { y: .045, amp: .003, n: 6, sz: .87 }, { band: .02, edge: 0 }); belt(add, M); add('hips', ball(.032, 1.1, 1, .5), M.m, 0, .078, .108); add('hips', gemG(.018), M.g, 0, .078, .124); add('hips', new THREE.CylinderGeometry(.026, .026, .16, 12), M.page, S * .13, -.02, .03, .1, 0, .15); for (const y of [-.075, .035]) add('hips', torus(.028, .007, 14), M.m, S * (.13 - y * .15), y, .03, FLAT);
      if (set === 'comet') for (const s of [-1, 1]) add('chest', gemG(.024, 1.5), M.g, s * .07, .2, .13);
    },
  };

  /* ---------- 鞋子 ---------- */
  function shoes(add, set, job) {
    const M = P[set][job], heavy = job === 'guard', soft = job === 'star' || job === 'scholar'; for (const c of ['l', 'r']) {
      const b = 'sh' + c, f = 'ft' + c, k = heavy ? 1.14 : soft ? .94 : 1; add(b, lathe([[-.08, .056 * k], [-.1, .066 * k], [-.2, .066 * k], [-.32, .057 * k], [-.39, .06 * k]], 1, 1.1, 16), soft || heavy ? M.b : M.a); add(f, ball(.069 * k, .94, .86, 1.85), soft ? M.b : M.a, 0, -.044, .05); add(f, ball(.071 * k, .96, .36, 1.9), M.s, 0, -.083, .052); add(b, lathe([[-.075, .06 * k], [-.085, .075 * k], [-.112, .074 * k], [-.122, .062 * k]], 1, 1.1, 16), M.t);
      if (job === 'blade') { add(b, plate([[0, .1], [.034, .03], [.02, -.1], [0, -.15], [-.02, -.1], [-.034, .03]]), M.t, 0, -.2, .072, -.03); for (const s of [-1, 1]) add(b, plate([[0, 0], [.06, .06], [.1, .15], [.04, .1]].map(([x, y]) => [x * s, y]), .01), M.m, s * .055, -.14, -.02, 0, s * .5); }
      if (heavy) { for (const y of [-.17, -.25, -.33]) add(b, torus(.07, .009, 18).scale(1, 1.12, 1), M.m, 0, y, 0, FLAT); add(b, ball(.056, 1.05, 1.1, .7), M.a, 0, -.075, .05); add(b, crossG(.036), M.t, 0, -.075, .092); add(f, ball(.056, 1.2, .85, .9), M.m, 0, -.045, .12); }
      if (job === 'shade') { for (const y of [-.18, -.26, -.34]) add(b, torus(.063, .007, 16).scale(1, 1.1, 1), M.t, 0, y, 0, FLAT); add(f, cone(.022, .08, 4).rotateX(1.7), M.m, 0, -.055, .15); }
      if (job === 'drifter') { add(b, lathe([[-.12, .064], [-.13, .08], [-.17, .078], [-.18, .064]], 1, 1.1, 16), M.s); add(b, box(.03, .026, .012), M.m, S * (c === 'l' ? .06 : -.06), -.25, .035, 0, c === 'l' ? S : -S); add(b, torus(.063, .008, 16).scale(1, 1.1, 1), M.s, 0, -.25, 0, FLAT); }
      if (job === 'star') { add(b, star5(.032), M.t, 0, -.2, .066); add(f, horn(.03, .1, 1.4).rotateY(-PI / 2), M.t, 0, -.05, .15, 1.2); } if (job === 'scholar') { for (const y of [-.18, -.26]) add(b, torus(.06, .006, 16).scale(1, 1.1, 1), M.m, 0, y, 0, FLAT); }
      if (set === 'comet') add(b, gemG(.02, 1.4), M.g, 0, -.1, .08 * k);
    }
  }

  /* ---------- 頭飾：回傳戴好的整顆頭 ---------- */
  const HEAD = {
    blade(M, set) { // 額冠和兩側往後的翅膀，馬尾緞帶
      const h = makeHead(false), G = new THREE.Group(), r = HH; part(G, ring(r, .015, .01), M.t); part(G, plate([[-.055, 0], [-.02, .04], [0, .11], [.02, .04], [.055, 0], [0, -.05]]), M.m, 0, .008, r * 1.08, -.1); part(G, gemG(.024, 1.4), M.g, 0, .02, r * 1.13); for (const s of [-1, 1]) for (const [k, y, m] of [[1.05, .0, M.t], [.74, -.03, M.a]]) { const f = part(G, plate([[0, -.045], [.07, .0], [.2, .11], [.1, .085], [.07, .15], [0, .06]].map(([x, q]) => [x * s * k, q * k]), .01), m, s * r * .99, y, -.01, 0, s * 1.05); f.rotation.order = 'YXZ'; }
      part(G, ball(.028), M.c, 0, .0, -r * 1.06); for (const s of [-1, 1]) part(G, cloth(.02, .06, .42 + s * .06, PI, 2, { amp: .008, n: 5 }), M.c, s * .03, 0, -r * 1.03, .4 + s * .1, 0, s * .2); if (set === 'comet') for (const s of [-1, 1]) part(G, gemG(.024, 1.8), M.g, s * r * .8, .05, r * .72); G.position.set(0, .06, -.006); G.rotation.x = -.2; h.add(G); return h;
    },
    guard(M, set) { // 大頭盔：開臉、頂上一道羽冠、兩側護頰
      const h = makeHead(true), G = new THREE.Group(), r = HH; part(G, capOf(r * 1.05, 1.04), M.a); part(G, ring(r * 1.07, .02, .014), M.m); for (const s of [-1, 1]) { part(G, ball(.058, .42, 1.6, 1.05), M.a, s * r * 1.0, -.075, .02); part(G, ball(.026, .8, 1, 1), M.m, s * r * 1.06, -.01, .02); } part(G, plate([[-.016, .1], [.016, .1], [.022, -.05], [0, -.075], [-.022, -.05]]), M.m, 0, .02, r * 1.07, -.05); part(G, new THREE.CylinderGeometry(.2, .2, .03, 24, 1, false, 0, PI).rotateZ(FLAT).rotateX(-FLAT), M.m, 0, .035, -.01); // 頂上的脊
      for (let i = 0; i < 9; i++) { const a = -.75 + i * .27; part(G, ball(.034, .55, 1.5, 1.2), M.t, 0, .02 + Math.cos(a) * (r * 1.05 + .045), -.01 - Math.sin(a) * (r * 1.05 + .045), -a); } part(G, crossG(.05), M.t, 0, .085, r * .98, -.35); if (set === 'comet') part(G, gemG(.03, 1.4), M.g, 0, .1, r * 1.0); G.position.set(0, .03, -.008); G.rotation.x = -.12; h.add(G); return h;
    },
    shade(M, set) { // 兜帽和面罩，只露出眼睛
      const h = makeHead(true), G = new THREE.Group(), r = HH, hood = new THREE.SphereGeometry(r * 1.1, 28, 18, PI / 2 + .95, 6.2832 - 1.9, 0, 2.25), top = capOf(r * 1.1, 1.05); part(G, hood, M.c, 0, .0, -.012); part(G, top, M.c, 0, .0, -.012, -.5); part(G, cone(.09, .16, 10), M.c, 0, .1, -r * .95, -1.9); part(G, cloth(HR * 1.02, HR * .82, .14, 0, 2.9, { y: -.055, amp: .003, n: 9, sz: 1.06 }), M.b, 0, .0, .012); part(G, cloth(HR * 1.02, HR * .82, .02, 0, 2.9, { y: -.055, amp: .003, n: 9, sz: 1.06, out: .005 }), M.t, 0, .0, .012);
      part(G, plate([[-.05, .0], [0, .05], [.05, .0], [0, -.03]]), M.m, 0, .12, r * .97, -.5); part(G, gemG(.018, 1.2), M.g, 0, .125, r * 1.02); if (set === 'comet') for (const s of [-1, 1]) part(G, horn(.028, .17, s * -.6), M.m, s * .1, .13, .06, -.2, 0, -s * .5); h.add(G); return h;
    },
    drifter(M, set) { // 寬邊帽，一邊折起來，插一根羽毛
      const h = makeHead(true), G = new THREE.Group(); const br = lathe([[-.01, .2], [-.024, .3], [-.012, .36], [.0, .362], [.012, .3], [.026, .22]], 1, 1, 36), p = br.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), a = Math.atan2(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + (r / .36) ** 3 * (.03 * Math.cos(a * 2 + PI) + .13 * Math.max(0, Math.cos(a - S * 1.6)) ** 2)); } br.computeVertexNormals(); part(G, br, M.b);
      part(G, lathe([[0, .245], [.08, .222], [.15, .195], [.185, .13], [.17, .06], [.175, 0]], 1, 1.05, 26), M.b); part(G, lathe([[.005, .248], [.01, .256], [.055, .244], [.06, .23]], 1, 1.05, 30), M.t); part(G, torus(.036, .01, 14), M.m, S * .2, .03, .14, 0, S * .95); const fe = part(G, new THREE.SphereGeometry(.045, 12, 14).scale(.28, 3.6, 1), M.t, S * .27, .2, -.02, -.6, 0, -S * .4); part(fe, box(.01, .3, .012), M.m); if (set === 'comet') { const f2 = part(G, new THREE.SphereGeometry(.036, 12, 14).scale(.28, 3.2, 1), M.g, S * .28, .15, -.07, -1, 0, -S * .6); f2.renderOrder = 0; } G.scale.setScalar(.84); G.position.set(0, .09, -.012); G.rotation.x = -.2; h.add(G); return h;
    },
    star(M, set) { // 高尖帽，帽簷滾金邊，掛滿星星
      const h = makeHead(true); kit.mageHat(h, { m: M.a, red: M.t, g: M.t, f: M.g, plain: true, deco: G => { const tip = G.children.at(-1); for (const [a, y, k] of [[-.5, .12, .045], [.55, .16, .036], [1.5, .1, .04], [-1.6, .14, .045], [2.7, .12, .05]]) part(G, star5(k), M.t, Math.sin(a) * (.265 - y * .42), y, Math.cos(a) * (.265 - y * .42), 0, a); part(G, star5(.075, .02), M.m, 0, .055, .28, -.2); part(G, ball(.026), M.g, 0, .055, .305); part(tip, star5(.075, .025), M.g, 0, .28, -.012); for (const s of set === 'comet' ? [-1, 1] : []) part(G, torus(.13, .008, 24), M.t, s * .02, .3, -.12, 1.1 + s * .3); } }); return h;
    },
    scholar(M, set) { // 方帽、流蘇、單邊眼鏡
      const h = makeHead(true), G = new THREE.Group(), r = HH; part(G, capOf(r * 1.03, .8), M.c); part(G, ring(r * 1.04, .018, .01), M.t); part(G, box(.4, .02, .4), M.c, 0, .165, -.01, 0, PI / 4); part(G, box(.41, .008, .41), M.t, 0, .156, -.01, 0, PI / 4); part(G, ball(.022), M.m, 0, .182, -.01); part(G, box(.2, .008, .01), M.m, S * .1, .18, .09, 0, -S * .75); part(G, new THREE.CylinderGeometry(.007, .007, .12, 6), M.m, S * .19, .12, .185); part(G, cone(.024, .08, 8), M.t, S * .19, .0, .185); G.position.set(0, .04, -.01); G.rotation.x = -.14; h.add(G);
      const E = new THREE.Group(); part(E, torus(.047, .009, 18), M.m, S * .072, -.035, HR * .99, .04, S * .3); part(E, new THREE.CylinderGeometry(.004, .004, .14, 5), M.m, S * .125, -.1, HR * .8, 0, 0, S * .1); if (set === 'comet') part(E, gemG(.024, 1.4), M.g, 0, .11, HR * 1.18); h.add(E); return h;
    },
  };

  /* ---------- 武器：握柄在原點，朝 +Y；i = 第幾隻手（0 右手、1 左手） ---------- */
  const grip = (G, M, l = .1, y = 0) => { part(G, new THREE.CylinderGeometry(.016, .016, l, 10), M.s, 0, y); for (const q of [-.3, .1]) part(G, torus(.018, .004, 12), M.m, 0, y + q * l, 0, FLAT); part(G, gemG(.026, 1.1), M.m, 0, y - l / 2 - .02); };
  const WEAPON = {
    blade(G, M, set) { // 比人還長的大劍
      const L = 1.36, w = .062; part(G, plate([[-w * .75, .1], [-w * 1.15, .22], [-w, .3], [-w, 1.02], [-w * .7, 1.2], [0, L], [w * 1.15, 1.12], [w, .95], [w, .3], [w * 1.15, .22], [w * .75, .1]], .016, .014), M.e); part(G, plate([[-w * .32, .14], [-w * .4, 1.0], [0, 1.16], [w * .4, 1.0], [w * .32, .14]], .05, .002), M.a); for (const y of [.42, .6, .78]) part(G, gemG(.018, 1.8), M.g, 0, y, .026); for (const s of [-1, 1]) part(G, plate([[0, -.03], [.08, -.01], [.17, .07], [.09, .05], [.1, .1], [0, .05]].map(([x, y]) => [x * s, y + .08]), .024), M.t); part(G, gemG(.032, 1.2), M.g, 0, .09, .026); grip(G, M, .19, -.03); if (set === 'comet') for (const s of [-1, 1]) part(G, plate([[0, 0], [.05, .06], [.03, .14], [0, .1]].map(([x, y]) => [x * s, y]), .02), M.g, s * w, .36);
    },
    guard(G, M, set) { // 單手劍：寬、短、護手像十字
      const w = .044; part(G, plate([[-w, .07], [-w, .62], [0, .82], [w, .62], [w, .07]], .014, .013), M.e); part(G, plate([[-w * .35, .1], [-w * .35, .55], [0, .66], [w * .35, .55], [w * .35, .1]], .05, .002), M.m); part(G, box(.21, .032, .05), M.m, 0, .06); for (const s of [-1, 1]) part(G, ball(.024), M.a, s * .108, .06); part(G, gemG(.024, 1), M.g, 0, .06, .032); grip(G, M, .11); if (set === 'comet') for (const s of [-1, 1]) part(G, cone(.02, .1, 4), M.g, s * .06, .08);
    },
    shade(G, M, set) { // 拳刃：握把橫在拳頭裡，刀從手背伸出去
      for (const s of [-1, 1]) part(G, box(.014, .2, .02), M.m, s * .038, -.02); part(G, box(.08, .02, .022), M.s, 0, -.0); part(G, plate([[-.055, .07], [-.075, .13], [-.04, .16], [-.034, .34], [0, .56], [.034, .34], [.04, .16], [.075, .13], [.055, .07]], .014, .012), M.e); part(G, plate([[-.014, .1], [-.012, .32], [0, .42], [.012, .32], [.014, .1]], .048, .002), M.a); part(G, gemG(.02, 1.3), M.g, 0, .1, .03); if (set === 'comet') for (const s of [-1, 1]) part(G, plate([[0, 0], [.05, .06], [.06, .2], [.02, .1]].map(([x, y]) => [x * s, y]), .012), M.e, s * .05, .09);
    },
    drifter(G, M, set, i) { // 右手彎刀，左手小刀
      if (i) { part(G, plate([[-.022, .05], [-.026, .2], [0, .32], [.022, .2], [.022, .05]], .01, .01), M.e); part(G, box(.09, .02, .036), M.m, 0, .045); grip(G, M, .09); return; } part(G, plate([[-.03, .06], [-.045, .3], [-.02, .52], [.05, .72], [.055, .5], [.03, .28], [.03, .06]], .012, .012), M.e); part(G, plate([[-.008, .08], [-.02, .3], [.01, .5], [.024, .5], [.008, .28], [.01, .08]], .046, .002), M.a); part(G, torus(.06, .01, 18, ).scale(.75, 1, 1), M.m, .034, .0, 0); part(G, box(.11, .024, .045), M.m, 0, .05); part(G, gemG(.02, 1), M.g, 0, .05, .028); grip(G, M, .1); if (set === 'comet') part(G, cloth(.012, .03, .2, 0, 2, { amp: .004 }), M.t, 0, -.07, 0, .2);
    },
    star(G, M, set) { // 長杖：頂端一顆大星，外圈一道環
      part(G, new THREE.CylinderGeometry(.02, .016, 1.36, 9), M.b, 0, .04); part(G, new THREE.CylinderGeometry(.024, .024, .14, 10), M.t, 0, 0); for (const y of [-.08, .08, .4, .56]) part(G, torus(.025, .009, 14), M.m, 0, y, 0, FLAT); part(G, gemG(.03, 1.8), M.m, 0, -.66); part(G, lathe([[.6, .022], [.68, .05], [.71, .03]]), M.m); part(G, new THREE.TorusGeometry(.14, .013, 8, 30, 5).rotateZ(-.93), M.m, 0, .86); const s = part(G, star5(.105, .045), M.g, 0, .85, -.022); part(G, ball(.04), M.e, 0, .85, .02); for (const k of [-1, 1]) part(G, star5(.032), M.t, k * .15, .76); part(G, gemG(.028, 1.7), M.t, 0, 1.03); if (set === 'comet') part(G, torus(.19, .008, 30), M.t, 0, .86, 0, 1.1, .3);
    },
    scholar(G, M, set) { // 打開的大書，浮在手上，書頁發光
      const B = new THREE.Group(); B.position.set(0, .16, 0); B.rotation.set(-.95, 0, 0); G.add(B); for (const s of [-1, 1]) { const g = new THREE.Group(); g.rotation.y = -s * .3; B.add(g); part(g, box(.2, .3, .02), M.c, s * .1, 0, -.02); part(g, box(.185, .275, .035), M.page, s * .095, 0, .006); for (const y of [-.13, .13]) part(g, box(.04, .04, .026), M.m, s * .185, y, -.018); part(g, box(.11, .008, .04), M.b, s * .095, .07, .007); part(g, box(.12, .008, .04), M.b, s * .095, .035, .007); part(g, star5(.036, .042), s > 0 ? M.g : M.m, s * .095, -.05, -.008); } part(B, box(.03, .31, .03), M.m, 0, 0, -.03); part(B, cloth(.01, .02, .22, 0, 2, { amp: .003 }), M.t, 0, -.14, .01, -.5); part(B, gemG(.05, 1.4), M.g, 0, .02, .2); if (set === 'comet') for (const s of [-1, 1]) part(B, gemG(.028, 1.6), M.m, s * .13, .06, .2); part(G, new THREE.CylinderGeometry(.018, .018, .12, 8), M.s, 0, .02);
    },
  };
  function shield(G, M, set) { // 大方盾：掛在左手前臂外側，正面朝 +X
    const face = [[-.17, .27], [0, .31], [.17, .27], [.18, -.1], [0, -.36], [-.18, -.1]]; const g = new THREE.Group(); part(g, plate(face, .03, .01), M.m); part(g, plate(face.map(([x, y]) => [x * .84, y * .86]), .05, .006), M.c); part(g, crossG(.17, .07), M.a, 0, .01, 0); part(g, gemG(.045, 1.1), M.g, 0, .01, .045); for (const [x, y] of [[-.13, .2], [.13, .2], [0, -.26]]) part(g, ball(.018), M.m, x, y, .03); if (set === 'comet') for (const s of [-1, 1]) part(g, cone(.03, .12, 4), M.g, s * .15, .27, 0, 0, 0, -s * .4); G.add(g); return g;
  }
  const by = T => (add, set, job) => T[job](add, P[set][job], set);
  return { P, cloak: by(CLOAK), armor: by(ARMOR), shoes, head: (set, job) => HEAD[job](P[set][job], set), weapon: (G, set, job, i = 0) => WEAPON[job](G, P[set][job], set, i), shield: (G, set) => shield(G, P[set].guard, set) };
}
