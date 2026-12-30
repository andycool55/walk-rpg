// 把地圖資料（道路、公園、建築）蓋成 RO 風格的街道，並負責「你在地圖上的位置」
import * as THREE from 'three';
import { tex, paint, stone, grass, grain, mix3, vn, clamp01, canvas, solver, COB, RED, ORANGE, BLUE, TEAL, WINE } from './town.js';

export const SCALE = .5; // 1 公尺 = 遊戲裡 0.5 單位
const FACE = { S: 0, E: Math.PI / 2, W: -Math.PI / 2, N: Math.PI };

export function buildStreet(scene, map, town, renderer) {
  const root = new THREE.Group(); scene.add(root); const { kit, sun } = town, { R } = kit, K = SCALE, H = map.size / 2 * K, B = new kit.Builder(), circles = [], boxes = []; kit.begin(B, circles, boxes);
  const nodes = Object.fromEntries(Object.entries(map.nodes).map(([k, [x, z]]) => [k, { id: k, x: x * K, z: z * K, to: [] }])), edges = [];
  for (const r of map.roads) for (let i = 1; i < r.path.length; i++) { const a = nodes[r.path[i - 1]], b = nodes[r.path[i]], len = Math.hypot(b.x - a.x, b.z - a.z), e = { a, b, len, name: r.name, hw: r.width * K / 2 }; edges.push(e); a.to.push({ n: b, e }); b.to.push({ n: a, e }); }
  // 離路邊多遠：路上為正，路外為負
  const near = (x, z) => { let d = -99, m = null; for (const e of edges) { const t = clamp01(((x - e.a.x) * (e.b.x - e.a.x) + (z - e.a.z) * (e.b.z - e.a.z)) / (e.len * e.len)), q = e.hw - Math.hypot(x - e.a.x - (e.b.x - e.a.x) * t, z - e.a.z - (e.b.z - e.a.z) * t); if (q > d) { d = q; m = e; } } return { d, e: m }; };
  const parks = map.parks.map(p => ({ x0: p.x0 * K, x1: p.x1 * K, z0: p.z0 * K, z1: p.z1 * K })), ponds = map.ponds.map(p => ({ x: p.x * K, z: p.z * K, r: p.r * K })), inPark = (x, z, m = 0) => parks.some(p => x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m);
  const { collide, free } = solver({ x0: -H + 1, x1: H - 1, z0: -H + 1, z1: H - 1 }, circles, boxes);

  /* ---------- 建築、公園、樹 ---------- */
  for (const l of map.landmarks) kit.house(l.x * K, l.z * K, l.w * K, l.d * K, l.floors, FACE[l.face], l.floors > 2 ? BLUE : WINE);
  for (const p of ponds) { B.at(p.x, 0, p.z); B.disc('water', p.r, .04, 18, [1, 1, 1]); circles.push({ x: p.x, z: p.z, r: p.r }); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; B.at(p.x + Math.cos(a) * p.r, 0, p.z + Math.sin(a) * p.r, R(0, 6), R(.3, .5)); B.ring('stone', .7, 0, .42, .62, 5, [.9, .9, .95]); B.disc('stone', .42, .62, 5, [1, 1, 1]); } }
  const roofs = [ORANGE, TEAL, BLUE, WINE, ORANGE]; // 沿著每條路兩旁蓋房子，正面朝路
  for (const e of edges) {
    const dx = (e.b.x - e.a.x) / e.len, dz = (e.b.z - e.a.z) / e.len; if (Math.abs(dx * dz) > .01) continue; // 斜的路先只種樹
    for (let s = 4.5; s < e.len - 3; s += 7.2) for (const k of [-1, 1]) {
      const nx = -dz * k, nz = dx * k, o = e.hw + 1 + 2.5, x = e.a.x + dx * s + nx * o, z = e.a.z + dz * s + nz * o, w = dx ? 6 : 5, d = dx ? 5 : 6; if (Math.abs(x) > H - 3 || Math.abs(z) > H - 3 || inPark(x, z, 3)) continue;
      if (boxes.some(b => x + w / 2 + .7 > b.x0 && x - w / 2 - .7 < b.x1 && z + d / 2 + .7 > b.z0 && z - d / 2 - .7 < b.z1)) continue;
      let ok = true; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) if (near(x + u * w / 2, z + v * d / 2).d > -.7) ok = false; if (!ok) continue;
      if (R(0, 1) < .12) { kit.tree(x, z, R(.9, 1.1), R(0, 1) < .4 ? 1 : 0); continue; } kit.house(x, z, 6, 5, R(0, 1) < .7 ? 2 : 1, nz < 0 ? FACE.S : nz > 0 ? FACE.N : nx > 0 ? FACE.W : FACE.E, roofs[R(0, 5) | 0]);
    }
    for (let s = 9; s < e.len - 3; s += 15) { const k = (s / 15 | 0) % 2 ? 1 : -1, x = e.a.x + dx * s - dz * k * (e.hw + .45), z = e.a.z + dz * s + dx * k * (e.hw + .45); if (free(x, z, .4) && near(x, z).d < -.2) kit.lampAt(x, z); }
  }
  const plant = (n, box, gap, pink) => { for (let i = 0; i < n; i++) { const x = R(box.x0, box.x1), z = R(box.z0, box.z1); if (near(x, z).d < -1.3 && free(x, z, gap)) kit.tree(x, z, R(.8, 1.15), R(0, 1) < pink ? 1 : 0); } };
  for (const p of parks) plant(46, p, 1.5, .4); plant(230, { x0: -H, x1: H, z0: -H, z1: H }, 1.1, .1);
  for (let i = 0; i < 500; i++) { const x = R(-H, H), z = R(-H, H); if (near(x, z).d > -.5 || !free(x, z, .4)) continue; const f = R(0, 1) < .35 ? 3 : 2, s = R(.55, .9), r = R(0, 3); B.at(0, 0, 0); B.card(x, z, -.02, s, s * .85, f, r); B.card(x, z, -.02, s, s * .85, f, r + 1.5); }
  for (let i = -H; i < H; i += 2.6) for (const k of [-1, 1]) { for (const [x, z] of [[i, k * (H + 1.5)], [k * (H + 1.5), i]]) if (near(x, z).d < -1) kit.tree(x + R(-.6, .6), z + R(-.6, .6), R(1, 1.4), 0, false); }
  let tris = 0; for (const k in B.b) { root.add(kit.mesh(B.b[k], kit.mats[k])); tris += B.b[k].p.length / 9; }

  /* ---------- 地面：一張「離路多遠」的圖，加上可重複的石板、草地貼圖 ---------- */
  const N = 512, mask = tex(paint(N, N, (x, y) => { const wx = (x + .5) / N * 2 * H - H, wz = (y + .5) / N * 2 * H - H, e = near(wx, wz), v = clamp01(.5 + e.d / 8) * 255; return [v, inPark(wx, wz) ? 255 : 0, 0]; }), false); mask.colorSpace = THREE.NoColorSpace; mask.minFilter = THREE.LinearFilter; mask.generateMipmaps = false; mask.flipY = false;
  const noise = tex(paint(256, 256, (x, y) => { const a = vn(x / 32, y / 32, 8) * .6 + vn(x / 8, y / 8, 32) * .4, b = vn(x / 4, y / 4, 64); return [a * 255, b * 255, 0]; })); noise.colorSpace = THREE.NoColorSpace;
  const cob = tex(paint(256, 256, (x, y) => grain(stone(x, y, 256 / 24, COB[0], COB[1], 24), x, y, 13))), red = tex(paint(256, 256, (x, y) => grain(stone(x, y, 256 / 28, RED[0], RED[1], 28), x, y, 13))), dirt = tex(paint(256, 256, (x, y) => grain(mix3([139, 113, 70], [196, 170, 118], vn(x / 8, y / 4, 32) * .6 + vn(x / 32, y / 32, 8) * .4), x, y, 12)));
  const gm = new THREE.MeshLambertMaterial({ map: tex(paint(256, 256, (x, y) => grass(x, y))) }); gm.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uMask: { value: mask }, uNoise: { value: noise }, uCob: { value: cob }, uRed: { value: red }, uDirt: { value: dirt }, uH: { value: H } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW; uniform sampler2D uMask, uNoise, uCob, uRed, uDirt; uniform float uH;').replace('#include <map_fragment>', `
      vec2 t = vW / 7.11; vec4 m = texture2D(uMask, vW / uH * .5 + .5); float n = texture2D(uNoise, vW * .05).r - .5, n2 = texture2D(uNoise, vW * .31).g - .5;
      float d = (m.r - .5) * 8. + n2 * .3 + n * .3, park = m.g;
      vec3 g = texture2D(map, t).rgb * (1. + n * .7), dr = texture2D(uDirt, t).rgb, c = mix(g, dr, (1. - park) * smoothstep(.02, .1, n * .8 + n2 * .35 + max(0., .3 + d * .22)));
      c *= 1. - .28 * smoothstep(-.4, -.02, d); vec3 p = mix(texture2D(uRed, t).rgb, texture2D(uCob, t).rgb, smoothstep(.5, .56, d)) * (1. + n * .45); p *= .72 + .28 * smoothstep(0., .22, d);
      diffuseColor.rgb *= mix(c, p, smoothstep(-.02, .06, d));`); };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2).rotateX(-Math.PI / 2), gm); ground.receiveShadow = true; root.add(ground);
  const og = tex(paint(256, 256, (x, y) => grass(x, y))); og.repeat.set(H * 4 / 7.11, H * 4 / 7.11); const outer = new THREE.Mesh(new THREE.PlaneGeometry(H * 4, H * 4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: og })); outer.position.y = -.05; root.add(outer);
  const flat = (r0, r1, col, o) => { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o, depthWrite: false })); q.position.y = .05; root.add(q); return q; };
  const you = flat(.62, .78, 0x3d8dff, .9), goalRing = flat(1.3, 1.6, 0xffd24a, .9); goalRing.visible = false;

  /* ---------- 小地圖：每單位 2 像素 ---------- */
  const mp = 2, mini = canvas(H * 2 * mp, H * 2 * mp), g = mini.getContext('2d'); g.fillStyle = '#a9b98a'; g.fillRect(0, 0, mini.width, mini.height); const X = v => (v + H) * mp;
  g.fillStyle = '#6fae52'; for (const p of parks) g.fillRect(X(p.x0), X(p.z0), (p.x1 - p.x0) * mp, (p.z1 - p.z0) * mp); g.fillStyle = '#c98a68'; for (const b of boxes) g.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * mp, (b.z1 - b.z0) * mp); g.fillStyle = '#4aa6d8'; for (const p of ponds) { g.beginPath(); g.arc(X(p.x), X(p.z), p.r * mp, 0, 7); g.fill(); }
  g.lineCap = 'round'; for (const [col, add] of [['#8d8468', 2], ['#fff6dc', 0]]) for (const e of edges) { g.strokeStyle = col; g.lineWidth = e.hw * 2 * mp + add; g.beginPath(); g.moveTo(X(e.a.x), X(e.a.z)); g.lineTo(X(e.b.x), X(e.b.z)); g.stroke(); }

  /* ---------- 你在地圖上的位置：沿著路前進。之後接 GPS 時改成直接設定 pos ---------- */
  const first = nodes[map.start], nav = { pos: { x: first.x, z: first.z }, yaw: 0, road: '', a: first, b: null, e: null, s: 0, route: [], goal: null };
  const sync = () => { const { a, b, e, s } = nav, t = s / e.len; nav.pos.x = a.x + (b.x - a.x) * t; nav.pos.z = a.z + (b.z - a.z) * t; nav.yaw = Math.atan2(b.x - a.x, b.z - a.z); nav.road = e.name; };
  const enter = (a, l) => { nav.a = a; nav.b = l.n; nav.e = l.e; nav.s = 0; };
  const roam = (at, from) => { let l = at.to.filter(q => q.n !== from && q.n.to.length > 1); if (!l.length) l = at.to; return l[Math.random() * l.length | 0]; };
  const path = (from, to) => { const D = new Map([[from, 0]]), P = new Map(), Q = new Set([from]); while (Q.size) { let u = null; for (const q of Q) if (!u || D.get(q) < D.get(u)) u = q; Q.delete(u); if (u === to) break; for (const l of u.to) { const v = D.get(u) + l.e.len; if (v < (D.get(l.n) ?? 1e9)) { D.set(l.n, v); P.set(l.n, u); Q.add(l.n); } } } const r = []; for (let n = to; n !== from; n = P.get(n)) r.unshift(n); return { len: D.get(to), r }; };
  enter(first, first.to.find(l => l.n.id === 'temple') || first.to[0]); sync();
  Object.assign(nav, {
    setGoal(id) { const G = nodes[id], f = path(nav.b, G), k = path(nav.a, G); if (nav.s + k.len < nav.e.len - nav.s + f.len) { [nav.a, nav.b] = [nav.b, nav.a]; nav.s = nav.e.len - nav.s; nav.route = k.r; } else nav.route = f.r; nav.goal = G; goalRing.visible = true; goalRing.position.set(G.x, .05, G.z); sync(); },
    left() { return nav.goal ? (nav.e.len - nav.s + nav.route.reduce((q, n, i) => { const p = i ? nav.route[i - 1] : nav.b; return q + p.to.find(l => l.n === n).e.len; }, 0)) / K : 0; }, // 公尺
    clear() { nav.goal = null; nav.route = []; goalRing.visible = false; },
    jump(id) { const n = nodes[id]; nav.clear(); enter(n, roam(n)); sync(); },
    advance(m) { // 前進 m 公尺；抵達定點時停在那裡並回傳 true
      let u = m * K; while (u > 0) { const rem = nav.e.len - nav.s; if (u < rem) { nav.s += u; break; } u -= rem; if (nav.goal === nav.b && !nav.route.length) { nav.s = nav.e.len; sync(); return true; } const nx = nav.route.shift(), at = nav.b; enter(at, nx ? at.to.find(l => l.n === nx) : roam(at, nav.a)); } sync(); return false;
    },
  });

  let lx = 1e9, lz = 1e9;
  return {
    root, nav, collide, free, mini, tris, zoom: 1.3, U: town.U, miniOf: (x, z) => [X(x), X(z)], nodes, leash: 9,
    canSpawn: (x, z, r) => near(x, z).d > .4 && free(x, z, r),
    update(t, dt, p) { town.water.offset.set(t * .06, t * .035); you.position.set(nav.pos.x, .05, nav.pos.z); const k = 1 + Math.sin(t * 4) * .08; goalRing.scale.set(k, 1, k); if (Math.hypot(p.x - lx, p.z - lz) > 6) { lx = p.x; lz = p.z; sun.position.set(lx - 20, 34, lz + 18); sun.target.position.set(lx, 0, lz); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; } },
    enter() { lx = 1e9; },
  };
}
