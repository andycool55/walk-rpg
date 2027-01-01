// 把地圖資料（道路、公園、建築）蓋成 RO 風格的街道，並負責「你在地圖上的位置」
import * as THREE from 'three';
import { tex, paint, put, stone, grass, grain, mix3, vn, clamp01, canvas, solver, COB, RED, ORANGE, BLUE, TEAL, WINE } from './town.js';
import { GroundBake } from './ground-bake.js';
import { hash } from './ground-paint.js';

let tiles = null; // 地面貼圖只做一次，換地圖時重複使用
export const getTiles = () => tiles; // 據點的場地（arena.js）也用這些貼圖
export const SCALE = .5; // 1 公尺 = 遊戲裡 0.5 單位
const FACE = { S: 0, E: Math.PI / 2, W: -Math.PI / 2, N: Math.PI };

// calm = true：走路途中換地圖時用，分成很多小段慢慢蓋，蓋的時候遊戲照常跑；蓋好才顯示
export async function buildStreet(scene, map, town, renderer, calm) {
  let t0 = performance.now(); const tired = () => calm && performance.now() - t0 > 5, rest = () => new Promise(r => setTimeout(() => { t0 = performance.now(); r(); }, 11)); // 每做 5 毫秒就讓畫面先跑
  const real = !!map.real, root = new THREE.Group(); root.visible = false; scene.add(root); const { kit, sun } = town, { R } = kit, K = SCALE, H = map.size / 2 * K, B = new kit.Builder(), circles = [], boxes = [], spots = kit.begin(B, circles, boxes, (map.org || [0, 0]).map(v => v * K));
  const nodes = Object.fromEntries(Object.entries(map.nodes).map(([k, [x, z]]) => [k, { id: k, x: x * K, z: z * K, to: [] }])), edges = [];
  const CS = 8, CM = 3, CN = Math.ceil(2 * H / CS) + CM * 2, cells = Array.from({ length: CN * CN }, () => []), ci = v => Math.floor((v + H) / CS) + CM; // 分格索引，路很多時才不會慢
  for (const r of map.roads) for (let i = 1; i < r.path.length; i++) { const a = nodes[r.path[i - 1]], b = nodes[r.path[i]], len = Math.hypot(b.x - a.x, b.z - a.z), e = { a, b, len, name: r.name, hw: real ? Math.max(1.5, r.width * K * .6) : r.width * K / 2, walk: r.walk !== false }; if (len < .001) continue; edges.push(e); if (e.walk) { a.to.push({ n: b, e }); b.to.push({ n: a, e }); }
    const m = e.hw + 8 + CS, x = a.x, z = a.z, dx = b.x - x, dz = b.z - z, k = 1 / (len * len), q = { e, x, z, dx, dz, k, hw: e.hw }; for (let i = Math.max(0, ci(Math.min(x, b.x) - m)); i <= Math.min(CN - 1, ci(Math.max(x, b.x) + m)); i++) for (let j = Math.max(0, ci(Math.min(z, b.z) - m)); j <= Math.min(CN - 1, ci(Math.max(z, b.z) + m)); j++) { // 只放真的夠近的格子，斜的長路才不會塞滿一整片
      const cx = (i - CM + .5) * CS - H, cz = (j - CM + .5) * CS - H, t = clamp01(((cx - x) * dx + (cz - z) * dz) * k); if (Math.hypot(cx - x - dx * t, cz - z - dz * t) < e.hw + 8 + CS * .71) cells[j * CN + i].push(q); } }
  // 離路邊多遠：路上為正，路外為負。蓋一次街道要問幾十萬次，所以寫成直的
  const dist = (x, z) => { const i = ci(x), j = ci(z); hit = null; if (i < 0 || j < 0 || i >= CN || j >= CN) return -99; let d = -99; const l = cells[j * CN + i]; for (let n = 0; n < l.length; n++) { const e = l[n], ux = x - e.x, uz = z - e.z; let t = (ux * e.dx + uz * e.dz) * e.k; t = t < 0 ? 0 : t > 1 ? 1 : t; const vx = ux - e.dx * t, vz = uz - e.dz * t, q = e.hw - Math.sqrt(vx * vx + vz * vz); if (q > d) { d = q; hit = e; } } return d; }; let hit = null;
  const near = (x, z) => { const d = dist(x, z); return { d, e: hit && hit.e }; };
  const org = map.org || [0, 0], parks = (map.parks || []).map(p => ({ x0: p.x0 * K, x1: p.x1 * K, z0: p.z0 * K, z1: p.z1 * K })), ponds = (map.ponds || []).map(p => ({ x: p.x * K, z: p.z * K, r: p.r * K }));
  // 綠地和水域先畫成一張小圖，要查某一點是不是公園或水面就看這張圖
  const AN = 512, areaPx = (list, base) => { const c = canvas(AN, AN), g = c.getContext('2d', { willReadFrequently: true }), S = v => (v * K + H) / (2 * H) * AN; g.fillStyle = '#fff'; for (const a of list || []) { const [x0, y0, x1, y1] = a.box; g.save(); g.beginPath(); g.rect(S(x0), S(y0), S(x1) - S(x0), S(y1) - S(y0)); g.clip(); g.beginPath(); for (const r of a.rings) { r.forEach((q, i) => i ? g.lineTo(S(q[0]), S(q[1])) : g.moveTo(S(q[0]), S(q[1]))); g.closePath(); } g.fill('evenodd'); g.restore(); } return g.getImageData(0, 0, AN, AN).data; };
  const greenPx = areaPx(map.green), waterPx = areaPx(map.water), at = (d, x, z) => { const i = Math.floor((x + H) / (2 * H) * AN), j = Math.floor((z + H) / (2 * H) * AN); return i < 0 || j < 0 || i >= AN || j >= AN ? 0 : d[(j * AN + i) * 4 + 3]; }, wet = (x, z) => at(waterPx, x, z) > 100;
  const inPark = (x, z, m = 0) => at(greenPx, x, z) > 100 || parks.some(p => x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m);
  const { collide, free } = solver({ x0: -H + 1, x1: H - 1, z0: -H + 1, z1: H - 1 }, circles, boxes);

  /* ---------- 建築、公園、樹 ---------- */
  const seedAt = (x, z, n) => kit.seed(hash(Math.round(x / K + org[0]) + n * 7919, Math.round(z / K + org[1]) - n * 104729)); // 照真實位置重設隨機，換地圖後同一個地方蓋出來的東西一樣
  for (const l of map.landmarks || []) kit.house(l.x * K, l.z * K, l.w * K, l.d * K, l.floors, FACE[l.face], l.floors > 2 ? BLUE : WINE);
  for (const p of ponds) { B.at(p.x, 0, p.z); B.disc('water', p.r, .04, 18, [1, 1, 1]); circles.push({ x: p.x, z: p.z, r: p.r }); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; B.at(p.x + Math.cos(a) * p.r, 0, p.z + Math.sin(a) * p.r, R(0, 6), R(.3, .5)); B.ring('stone', .7, 0, .42, .62, 5, [.9, .9, .95]); B.disc('stone', .42, .62, 5, [1, 1, 1]); } }
  for (const b of map.buildings || []) { // 真實建築：位置、方向和大小照地圖，外觀換成 RO 風格。壓到路時縮小
    if (tired()) await rest(); const x = b.x * K, z = b.z * K; let w = b.w * K, d = b.d * K, ok = false; if (Math.abs(x) > H - 2 || Math.abs(z) > H - 2) continue; const c = Math.cos(b.ry), s = Math.sin(b.ry), P = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    for (let i = 0; i < 9 && !ok; i++) { ok = true; for (let a = -2; a <= 2 && ok; a++) for (let q = -2; q <= 2 && ok; q++) if (near(...P(a / 4 * w, q / 4 * d)).d > -.8) ok = false; if (!ok) { w *= .9; d *= .9; } } if (!ok || w < 1.8 || d < 1.8) continue;
    let ry = b.ry, best = -1e9; for (let i = 0; i < 4; i++) { const u = [0, 1, 0, -1][i], v = [1, 0, -1, 0][i], q = near(...P(u * (w / 2 + 1.5), v * (d / 2 + 1.5))).d - ((i % 2 ? w > d * 1.6 : d > w * 1.6) ? 3 : 0); if (q > best) { best = q; ry = b.ry + i * Math.PI / 2; } } // 正面朝最近的路
    const turn = Math.abs(Math.sin(ry - b.ry)) > .5; if (real) seedAt(x, z, 7); kit.house(x, z, turn ? d : w, turn ? w : d, b.h > 9 ? 2 : 1, ry, [ORANGE, TEAL, BLUE, WINE, ORANGE][hash(Math.round(b.x + org[0]), Math.round(b.z + org[1])) * 5 | 0]); // 屋頂顏色照真實位置決定，換地圖後不變
  }
  const sparse = !real || (map.buildings || []).length < 25, cap = 260; let built = 0; // 地圖上建築很少時，沿路補一些房子當裝飾
  const roofs = [ORANGE, TEAL, BLUE, WINE, ORANGE]; // 沿著每條路兩旁蓋房子，正面朝路
  let lamps = 0; for (const e of edges) { if (tired()) await rest(); if (real) seedAt(e.a.x, e.a.z, 8);
    const dx = (e.b.x - e.a.x) / e.len, dz = (e.b.z - e.a.z) / e.len; const ang = Math.atan2(dx, dz);
    if (sparse && (real ? e.hw > 1.5 : Math.abs(dx * dz) < .01)) for (let s = 4.5; s < e.len - 3; s += 7.2) for (const k of [-1, 1]) {
      const nx = -dz * k, nz = dx * k, o = e.hw + 1 + 2.5, x = e.a.x + dx * s + nx * o, z = e.a.z + dz * s + nz * o, w = real ? 6.6 : dx ? 6 : 5, d = real ? 6.6 : dx ? 5 : 6; if (built > cap) break; if (Math.abs(x) > H - 3 || Math.abs(z) > H - 3 || inPark(x, z, 3)) continue;
      if (wet(x, z) || boxes.some(b => b.hw ? Math.hypot(b.x - x, b.z - z) < b.R + 4.2 : x + w / 2 + .7 > b.x0 && x - w / 2 - .7 < b.x1 && z + d / 2 + .7 > b.z0 && z - d / 2 - .7 < b.z1)) continue;
      let ok = true; for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) if (near(x + u * w / 2, z + v * d / 2).d > -.7) ok = false; if (!ok) continue;
      if (R(0, 1) < .12) { kit.tree(x, z, R(.9, 1.1), R(0, 1) < .4 ? 1 : 0); continue; } built++; kit.house(x, z, 6, 5, R(0, 1) < .7 ? 2 : 1, real ? Math.atan2(-nx, -nz) : nz < 0 ? FACE.S : nz > 0 ? FACE.N : nx > 0 ? FACE.W : FACE.E, roofs[R(0, 5) | 0]);
    }
    if (e.hw > 1.6 && lamps < 90) for (let s = Math.min(9, e.len / 2); s < e.len - (real ? 1 : 3); s += 15) { const k = (s / 15 | 0) % 2 ? 1 : -1, x = e.a.x + dx * s - dz * k * (e.hw + .45), z = e.a.z + dz * s + dx * k * (e.hw + .45); if (free(x, z, .4) && near(x, z).d < -.2 && (!real || R(0, 1) < .6)) { kit.lampAt(x, z); lamps++; } }
  }
  // 樹、草、花叢：真實地圖照「真實位置的格子」決定每一格長什麼，換地圖後同一個地方長出來的東西一樣；虛構街區隨機撒
  const G = 7.11, all = { x0: -H, x1: H, z0: -H, z1: H };
  const scatter = async (n, id, box, fn) => { if (!real) { for (let i = 0; i < n; i++) { if (tired()) await rest(); fn(R(box.x0, box.x1), R(box.z0, box.z1)); } return; }
    const M = Math.round(2 * H / G), per = n / (M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { if (tired()) await rest(); const x = i * G - H, z = j * G - H; seedAt(x, z, id); for (let k = Math.floor(per + R(0, 1)); k > 0; k--) fn(x + R(0, G), z + R(0, G)); } };
  const plant = (n, id, box, gap, pink, park) => scatter(n, id, box, (x, z) => { const s = R(.8, 1.15), p = R(0, 1) < pink ? 1 : 0; if (near(x, z).d < -1.3 && !wet(x, z) && (!park || inPark(x, z)) && free(x, z, gap)) kit.tree(x, z, s, p); });
  if (!real) for (const p of parks) await plant(46, 0, p, 1.5, .4); if (real) await plant(1100, 1, all, 1.4, .3, true); await plant(real ? 420 : 230, 2, all, 1.1, .1);
  await scatter(real ? 1200 : 500, 3, all, (x, z) => { const f = R(0, 1) < .35 ? 3 : 2, s = R(.55, .9), r = R(0, 3); if (near(x, z).d > -.5 || wet(x, z) || !free(x, z, .4)) return; B.at(0, 0, 0); B.card(x, z, -.02, s, s * .85, f, r); B.card(x, z, -.02, s, s * .85, f, r + 1.5); });
  // 花叢、灌木、房子邊的盆栽和路邊的雜物
  const off = (x, z) => near(x, z).d < -.35 && !wet(x, z) && free(x, z, .15); await scatter(real ? 190 : 90, 4, all, (x, z) => { if (off(x, z)) kit.patch(x, z, off, R(.7, 1.15)); }); await scatter(real ? 260 : 120, 5, all, (x, z) => { if (off(x, z)) kit.bush(x, z, R(.75, 1.25)); });
  for (const b of [...boxes]) { const hw = b.hw ?? (b.x1 - b.x0) / 2, hd = b.hd ?? (b.z1 - b.z0) / 2, cx = b.x ?? (b.x0 + b.x1) / 2, cz = b.z ?? (b.z0 + b.z1) / 2, c = b.c ?? 1, s = b.s ?? 0; if (real) seedAt(cx, cz, 6); for (let i = 0; i < (hw + hd) * 1.1; i++) { if (tired()) await rest(); const u = R(-1, 1), side = R(0, 4) | 0, lx = side < 2 ? u * hw : (side < 3 ? 1 : -1) * (hw + .32), lz = side < 2 ? (side ? 1 : -1) * (hd + .32) : u * hd, x = cx + lx * c + lz * s, z = cz - lx * s + lz * c; if (near(x, z).d > -.3 || !free(x, z, .1)) continue; if (R(0, 1) < .55) kit.bush(x, z, R(.65, 1)); else kit.patch(x, z, off, .5); } }
  // 沿路的花叢和雜物有數量上限。真實地圖先列出所有候選，再照各自的籤號挑，換地圖後大多挑到同一批
  const along = async (id, cap, wide, first, gap, side, fn) => { const l = []; for (const e of edges) { if (tired()) await rest(); if (e.hw <= wide) continue; if (real) seedAt(e.a.x, e.a.z, id); const dx = (e.b.x - e.a.x) / e.len, dz = (e.b.z - e.a.z) / e.len; for (let s = R(...first); s < e.len - 1.5; s += R(...gap)) { const k = R(0, 1) < .5 ? 1 : -1, o = e.hw + R(...side); l.push({ v: R(0, 1), x: e.a.x + dx * s - dz * k * o, z: e.a.z + dz * s + dx * k * o, f: Math.atan2(dz * k, -dx * k) }); } }
    if (real) l.sort((a, b) => a.v - b.v); let n = 0; for (const q of l) { if (n >= cap) break; if (tired()) await rest(); if (real) seedAt(q.x, q.z, id + 1); if (fn(q.x, q.z, q.f)) n++; } };
  await along(10, 170, 0, [1, 4], [2.6, 5.5], [.6, 1.3], (x, z) => { if (!off(x, z)) return false; if (R(0, 1) < .25) kit.bush(x, z, R(.7, 1.05)); else kit.patch(x, z, off, .55); return true; });
  await along(12, 60, 1.3, [3, 8], [9, 16], [.7, .95], (x, z, f) => { if (near(x, z).d > -.6 || wet(x, z) || !free(x, z, .75)) return false; const t = R(0, 1);
    if (t < .34) kit.bench(x, z, f); else if (t < .6) { kit.barrel(x, z); if (free(x + .75, z + .2, .35) && near(x + .75, z + .2).d < -.5) kit.barrel(x + .75, z + .2); } else if (t < .86) { kit.crate(x, z, R(.55, .8), R(0, 1.5)); if (R(0, 1) < .5) kit.crate(x, z, .45, R(0, 1.5), .7); } else kit.rock(x, z, R(.6, .9)); return true; });
  if (!real) for (let i = -H; i < H; i += 2.6) for (const k of [-1, 1]) { for (const [x, z] of [[i, k * (H + 1.5)], [k * (H + 1.5), i]]) if (near(x, z).d < -1) kit.tree(x + R(-.6, .6), z + R(-.6, .6), R(1, 1.4), 0, false); }
  let tris = 0; for (const k in B.b) { if (calm) await rest(); root.add(kit.mesh(B.b[k], kit.mats[k])); tris += B.b[k].p.length / 9; }

  /* ---------- 地面：一張「離路多遠」的圖，加上可重複的石板、草地貼圖 ---------- */
  const N = 512, md = new Uint8ClampedArray(N * N * 4); for (let y = 0, k = 0; y < N; y++) { if (tired()) await rest(); const wz = (y + .5) / N * 2 * H - H; for (let x = 0; x < N; x++, k += 4) { const wx = (x + .5) / N * 2 * H - H; md[k] = clamp01(.5 + dist(wx, wz) / 8) * 255; md[k + 1] = inPark(wx, wz) ? 255 : 0; md[k + 2] = wet(wx, wz) ? 255 : 0; md[k + 3] = 255; } } const mask = tex(put(N, N, md), false); mask.colorSpace = THREE.NoColorSpace; mask.minFilter = THREE.LinearFilter; mask.generateMipmaps = false; mask.flipY = false;
  const T = tiles ||= (() => {
  const noise = tex(paint(256, 256, (x, y) => { const a = vn(x / 32, y / 32, 8) * .6 + vn(x / 8, y / 8, 32) * .4, b = vn(x / 4, y / 4, 64); return [a * 255, b * 255, 0]; })); noise.colorSpace = THREE.NoColorSpace;
  const cob = tex(paint(256, 256, (x, y) => grain(stone(x, y, 256 / 24, COB[0], COB[1], 24), x, y, 13))), red = tex(paint(256, 256, (x, y) => grain(stone(x, y, 256 / 28, RED[0], RED[1], 28), x, y, 13))), dirt = tex(paint(256, 256, (x, y) => grain(mix3([139, 113, 70], [196, 170, 118], vn(x / 8, y / 4, 32) * .6 + vn(x / 32, y / 32, 8) * .4), x, y, 12))), green = tex(paint(256, 256, (x, y) => grass(x, y))), wat = tex(town.waterC);
  return { noise, cob, red, dirt, green, wat }; })(), { noise, cob, red, dirt } = T;
  const gm = new THREE.MeshLambertMaterial({ map: T.green }), uTime = { value: 0 }; gm.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uMask: { value: mask }, uNoise: { value: noise }, uCob: { value: cob }, uRed: { value: red }, uDirt: { value: dirt }, uWat: { value: T.wat }, uTime, uH: { value: H }, uOrg: { value: new THREE.Vector4(...[.05, .31].flatMap(f => map.org ? map.org.map(v => (v * K * f) % 1) : [0, 0])) } }); // uOrg：地圖中心的真實位置，讓雜色在換地圖後接得起來
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW; uniform sampler2D uMask, uNoise, uCob, uRed, uDirt, uWat; uniform float uH, uTime; uniform vec4 uOrg;').replace('#include <map_fragment>', `
      vec2 t = vW / 7.11; vec4 m = texture2D(uMask, vW / uH * .5 + .5); float n = texture2D(uNoise, vW * .05 + uOrg.xy).r - .5, n2 = texture2D(uNoise, vW * .31 + uOrg.zw).g - .5;
      float d = (m.r - .5) * 8. + n2 * .3 + n * .3, park = m.g;
      vec3 g = texture2D(map, t).rgb * (1. + n * .7), dr = texture2D(uDirt, t).rgb, c = mix(g, dr, (1. - park) * smoothstep(.02, .1, n * .8 + n2 * .35 + max(0., .3 + d * .22)));
      c *= 1. - .28 * smoothstep(-.4, -.02, d); vec3 p = mix(texture2D(uRed, t).rgb, texture2D(uCob, t).rgb, smoothstep(.5, .56, d)) * (1. + n * .45); p *= .72 + .28 * smoothstep(0., .22, d);
      float w = m.b + n2 * .25; c = mix(c, vec3(.55, .5, .42), smoothstep(.3, .36, w)); c = mix(c, texture2D(uWat, vW * .35 + uTime * vec2(.03, .02)).rgb, smoothstep(.5, .54, w));
      diffuseColor.rgb *= mix(c, p, smoothstep(-.02, .06, d));`); };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2, 16, 16).rotateX(-Math.PI / 2), gm); ground.receiveShadow = true; root.add(ground); const bake = new GroundBake({ renderer, scene, ground, size: 7.11, water: 'texture2D(uMask, vW / uH * .5 + .5).b > .2', reach: 26.5 }); // 地面先畫好存起來；地面或光線會變時要 bake.reset()
  if (tired()) await rest(); const og = T.green.clone(); og.repeat.set(H * 4 / 7.11, H * 4 / 7.11); const outer = new THREE.Mesh(new THREE.PlaneGeometry(H * 4, H * 4, 24, 24).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: og })); outer.position.y = -.05; root.add(outer);
  const flat = (r0, r1, col, o) => { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o, depthWrite: false })); q.position.y = .05; root.add(q); return q; };
  const you = flat(.62, .78, 0x3d8dff, .9), goalRing = flat(1.3, 1.6, 0xffd24a, .9); goalRing.visible = false;

  /* ---------- 小地圖：每單位 2 像素 ---------- */
  const mp = 2, mini = canvas(H * 2 * mp, H * 2 * mp), g = mini.getContext('2d'); g.fillStyle = '#a9b98a'; g.fillRect(0, 0, mini.width, mini.height); const X = v => (v + H) * mp;
  g.fillStyle = '#6fae52'; for (const p of parks) g.fillRect(X(p.x0), X(p.z0), (p.x1 - p.x0) * mp, (p.z1 - p.z0) * mp); for (let j = 0; j < mini.height; j += 2) { if (tired()) await rest(); for (let i = 0; i < mini.width; i += 2) { const x = i / mp - H, z = j / mp - H; if (wet(x, z)) { g.fillStyle = '#4aa6d8'; g.fillRect(i, j, 2, 2); } else if (real && inPark(x, z)) { g.fillStyle = '#6fae52'; g.fillRect(i, j, 2, 2); } } } g.fillStyle = '#c98a68'; for (const b of boxes) if (b.hw) { g.save(); g.translate(X(b.x), X(b.z)); g.rotate(-Math.atan2(b.s, b.c)); g.fillRect(-b.hw * mp, -b.hd * mp, b.hw * 2 * mp, b.hd * 2 * mp); g.restore(); } else g.fillRect(X(b.x0), X(b.z0), (b.x1 - b.x0) * mp, (b.z1 - b.z0) * mp); g.fillStyle = '#4aa6d8'; for (const p of ponds) { g.beginPath(); g.arc(X(p.x), X(p.z), p.r * mp, 0, 7); g.fill(); }
  g.lineCap = 'round'; for (const [col, add] of [['#8d8468', 2], ['#fff6dc', 0]]) for (const e of edges) { g.strokeStyle = col; g.lineWidth = e.hw * 2 * mp + add; g.beginPath(); g.moveTo(X(e.a.x), X(e.a.z)); g.lineTo(X(e.b.x), X(e.b.z)); g.stroke(); }

  /* ---------- 你在地圖上的位置：沒有 GPS 時沿著路前進，有 GPS 時跟著真實位置 ---------- */
  const first = nodes[map.start], nav = { pos: { x: first.x, z: first.z }, yaw: 0, road: '', v: 0 /* 最近的移動速度 */, target: null, a: first, b: null, e: null, s: 0, route: [], goal: null };
  let fixT = 0, ox = 0, oz = 0, est = null; // est：過濾掉定位飄移後，估計的位置和速度
  const sync = () => { nav.target = est = null; const { a, b, e, s } = nav, t = s / e.len; nav.pos.x = a.x + (b.x - a.x) * t; nav.pos.z = a.z + (b.z - a.z) * t; nav.yaw = Math.atan2(b.x - a.x, b.z - a.z); nav.road = e.name; };
  const enter = (a, l) => { nav.a = a; nav.b = l.n; nav.e = l.e; nav.s = 0; };
  const roam = (at, from) => { let l = at.to.filter(q => q.n !== from && q.n.to.length > 1); if (!l.length) l = at.to; return l[Math.random() * l.length | 0]; };
  const path = (from, to) => { const D = new Map([[from, 0]]), P = new Map(), Q = new Set([from]); while (Q.size) { let u = null; for (const q of Q) if (!u || D.get(q) < D.get(u)) u = q; Q.delete(u); if (u === to) break; for (const l of u.to) { const v = D.get(u) + l.e.len; if (v < (D.get(l.n) ?? 1e9)) { D.set(l.n, v); P.set(l.n, u); Q.add(l.n); } } } const r = []; for (let n = to; n !== from; n = P.get(n)) r.unshift(n); return { len: D.get(to), r }; };
  enter(first, first.to.find(l => l.n.id === 'temple') || first.to[0]); sync();
  // 把任意一點拉到最近、走得到的路上（GPS 會飄，偏離不遠時貼回路面）
  const onRoad = (x, z, max = 1e9) => { let best = null, bd = max; for (const e of edges) { if (!e.walk) continue; const t = clamp01(((x - e.a.x) * (e.b.x - e.a.x) + (z - e.a.z) * (e.b.z - e.a.z)) / (e.len * e.len)), X = e.a.x + (e.b.x - e.a.x) * t, Z = e.a.z + (e.b.z - e.a.z) * t, d = Math.hypot(x - X, z - Z) - e.hw; if (d < bd) { bd = d; best = { e, t, x: X, z: Z, d }; } } return best; };
  Object.assign(nav, {
    snap(x, z) { const q = onRoad(x, z); nav.a = q.e.a; nav.b = q.e.b; nav.e = q.e; nav.s = q.t * q.e.len; sync(); }, // 從 GPS 位置改成沿路模擬時用
    follow(x, z, kmh = 5, acc = 6) { const q = onRoad(x, z, 9); if (q && q.d > -.4) { const l = Math.hypot(x - q.x, z - q.z) || 1, k = Math.max(0, q.e.hw - .4) / l; x = q.x + (x - q.x) * k; z = q.z + (z - q.z) * k; } const now = uTime.value, gap = Math.min(5, Math.max(.2, now - fixT)); fixT = now; if (est) { est.x += est.vx * gap; est.z += est.vz * gap; } const rx = est ? x - est.x : 0, rz = est ? z - est.z : 0; if (!est || Math.hypot(rx, rz) > 25) est = { x, z, vx: 0, vz: 0 }; else { const big = Math.hypot(rx, rz) > Math.min(7, Math.max(3, acc * K)), A = big ? .6 : kmh < 1 ? .1 : .25, V = (big ? .3 : .03) / gap; /* 差很多就快點追上（跑步、坐車），差一點就當成飄移 */ est.x += rx * A; est.z += rz * A; est.vx += rx * V; est.vz += rz * V; if (kmh < 1) { est.vx *= .4; est.vz *= .4; } } nav.target = { x, z }; if (q) nav.road = q.e.name; if (Math.hypot(x - nav.pos.x, z - nav.pos.z) > 25) { nav.pos.x = x; nav.pos.z = z; } },
    shift(o, dx, dz) { const e = o.est(); if (e) { est = { ...e, x: e.x + dx, z: e.z + dz }; fixT = uTime.value = o.now(); } }, est: () => est, now: () => uTime.value, // 換地圖時接著上一張的估計
    settle() { if (nav.target) { nav.pos.x = nav.target.x; nav.pos.z = nav.target.z; } },
    dist: id => Math.hypot(nodes[id].x - nav.pos.x, nodes[id].z - nav.pos.z) / K, // 直線公尺
    setGoal(id) { if (nav.target) nav.snap(nav.pos.x, nav.pos.z); const G = nodes[id], f = path(nav.b, G), k = path(nav.a, G); if (nav.s + k.len < nav.e.len - nav.s + f.len) { [nav.a, nav.b] = [nav.b, nav.a]; nav.s = nav.e.len - nav.s; nav.route = k.r; } else nav.route = f.r; nav.goal = G; goalRing.visible = true; goalRing.position.set(G.x, .05, G.z); sync(); },
    left() { return nav.goal ? (nav.e.len - nav.s + nav.route.reduce((q, n, i) => { const p = i ? nav.route[i - 1] : nav.b; return q + p.to.find(l => l.n === n).e.len; }, 0)) / K : 0; }, // 公尺
    clear() { nav.goal = null; nav.route = []; goalRing.visible = false; },
    jump(id) { const n = nodes[id]; nav.clear(); enter(n, roam(n)); sync(); },
    advance(m) { // 前進 m 公尺；抵達定點時停在那裡並回傳 true
      if (nav.target) nav.snap(nav.pos.x, nav.pos.z); let u = m * K; while (u > 0) { const rem = nav.e.len - nav.s; if (u < rem) { nav.s += u; break; } u -= rem; if (nav.goal === nav.b && !nav.route.length) { nav.s = nav.e.len; sync(); return true; } const nx = nav.route.shift(), at = nav.b; enter(at, nx ? at.to.find(l => l.n === nx) : roam(at, nav.a)); } sync(); return false;
    },
  });

  let lx = 1e9, lz = 1e9; ox = nav.pos.x; oz = nav.pos.z; root.visible = true;
  return {
    root, nav, spots, collide, free, mini, tris, bake, zoom: 1.3, places: map.places, proj: map.proj, raw: map.nodes, half: map.size / 2, org: map.org,
    toLocal(lat, lon) { const [x, z] = map.proj.to(lat, lon); return [x * K, z * K]; },
    dispose() { scene.remove(root); root.traverse(o => o.geometry?.dispose()); mask.dispose(); gm.dispose(); bake.dispose(); outer.material.dispose(); og.dispose(); }, U: town.U, miniOf: (x, z) => [X(x), X(z)], nodes, leash: 9,
    canSpawn: (x, z, r, off) => (near(x, z).d > .3 || (off && !wet(x, z))) && Math.abs(x) < H && Math.abs(z) < H && free(x, z, r), // 路面可以出怪，橋上也算；off：附近沒有路時（公園、校園），草地也可以，水裡不行
    update(t, dt, p) { town.water.offset.set(t * .06, t * .035); uTime.value = t; if (nav.target && est) { const a = Math.min(2, t - fixT), k = 1 - Math.exp(-1.2 * dt), v = t - fixT < 2 ? dt : 0; nav.pos.x += est.vx * v + (est.x + est.vx * a - nav.pos.x) * k; nav.pos.z += est.vz * v + (est.z + est.vz * a - nav.pos.z) * k; } /* 兩次定位之間照估計的速度繼續走，才不會一頓一頓 */ if (dt > 0) { const v = Math.hypot(nav.pos.x - ox, nav.pos.z - oz) / dt; if (v < 40) nav.v += (v - nav.v) * Math.min(1, dt / .8); ox = nav.pos.x; oz = nav.pos.z; } you.position.set(nav.pos.x, .05, nav.pos.z); const k = 1 + Math.sin(t * 4) * .08; goalRing.scale.set(k, 1, k); if (Math.hypot(p.x - lx, p.z - lz) > 6) { lx = p.x; lz = p.z; sun.position.set(lx - 20, 34, lz + 18); sun.target.position.set(lx, 0, lz); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; bake.move(lx, lz); } },
    after() { bake.step(); }, // 主畫面畫完後
    enter(keep) { town.U.uCut.value = 3.8; lx = 1e9; if (!keep) nav.settle(); },
  };
}
