// 四個職業的角色圖（旅人、劍行者、影行者、術行者）：把動作輸出成 8 方向點陣圖。怪物在 bake2.js。
// 身體 / 頭 / 武器分成不同圖層，之後可以單獨換裝（紙娃娃）。服裝、頭髮、武器全部原創。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gearArt, GEAR_SETS } from './gear-art.js';
import { gearArt2, SETS2, JOBS2 } from './gear-art2.js';

const GROW = 1.07; // 角色在遊戲裡再放大一點，站在怪物旁邊才不會太瘦小
const CELL = 368, SS = 4, PPU = 81, AX = 184, AY = 262, PITCH = 30 * Math.PI / 180; // 每公尺 81 像素（怪物是 54），腳底錨點 (184,262)
const log = t => document.getElementById('log').textContent = t, V = (x, y, z) => new THREE.Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(CELL * SS, CELL * SS, false); renderer.setClearColor(0, 0);
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-AX / PPU, (CELL - AX) / PPU, AY / PPU, -(CELL - AY) / PPU, .1, 60); scene.add(cam, cam);
const key = new THREE.DirectionalLight(0xfff4e0, 2.5); key.position.set(-3, 5, 4); cam.add(key, key.target); key.target.position.set(0, 0, -4); scene.add(new THREE.HemisphereLight(0xe8ecff, 0x8d7fa8, 1.75));
const setDir = d => { const a = -d * Math.PI / 4; cam.position.set(Math.sin(a) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(a) * Math.cos(PITCH)).multiplyScalar(20); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); };
const proj = p => { const q = p.clone().project(cam); return [Math.round((q.x * .5 + .5) * CELL), Math.round((-q.y * .5 + .5) * CELL)]; };
const hex = c => { c = c >>> 0; return new THREE.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); };

// 每種材質給三個顏色（暗/中/亮），像點陣畫師的色階。wr＝布料皺褶、spec＝金屬反光、streak＝髮流
// pat＝花紋：1 一圈圈綁帶、2 菱格縫線、3 鎖子甲、4 直條紋；ps＝花紋密度
const paint = (d, m, l, { wr = 0, spec = 0, streak = 0, pat = 0, ps = 20 } = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { d: { value: hex(d) }, m: { value: hex(m) }, l: { value: hex(l) }, wr: { value: wr }, spec: { value: spec }, streak: { value: streak }, pat: { value: pat }, ps: { value: ps } }, vertexShader: `varying vec3 vN, vP; attribute float tt; varying float vT; attribute float pid; varying float vI; void main(){ vN = normalMatrix * normal; vP = position; vT = tt; vI = pid; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 d, m, l; uniform float wr, spec, streak, pat, ps; varying vec3 vN, vP; varying float vT, vI;
  void main(){ vec3 n = normalize(vN); float back = 0.; if (!gl_FrontFacing) { n = -n; back = .16; } float k = dot(n, normalize(vec3(-.5, .72, .5))) * .5 + .5; k = pow(k, 1.3); float a = atan(vP.x, vP.z), u = a * .12, v = vP.y;
    k += wr * (sin(v * 34. + a * 1.6 + sin(a * 2.) * 1.3) * .5 + sin(v * 71. - a * 2.3) * .22);
    if (pat > .5 && pat < 1.5) { float f = fract((v + u * .35) * ps); k += f < .2 ? -.34 : f > .72 ? .14 : 0.; }
    else if (pat > 1.5 && pat < 2.5) { float f = min(abs(fract((u + v) * ps) - .5), abs(fract((u - v) * ps) - .5)); k += f < .09 ? -.26 : .05; }
    else if (pat > 2.5 && pat < 3.5) { k += sin(u * ps * 6.28) * sin(v * ps * 6.28) > 0. ? .16 : -.2; }
    else if (pat > 3.5) { float f = fract(u * ps); k += f < .3 ? -.24 : 0.; }
    k += spec * (smoothstep(.84, .95, dot(n, normalize(vec3(-.42, .55, .75)))) * .75 - smoothstep(.35, .0, abs(n.y + .28)) * .22 + smoothstep(.86, .97, dot(n, normalize(vec3(.75, -.25, .5)))) * .4);
    if (streak > 0.) k += streak * (smoothstep(.12, .28, vT) - smoothstep(.34, .58, vT)) * .95 - streak * .3 + (fract(vI * .618) - .5) * streak * .8 - smoothstep(.7, 1., vT) * .12;
    k = clamp(k - back, 0., 1.); k = floor(k * 9. + .5) / 9.; vec3 c = k < .5 ? mix(d, m, k * 2.) : mix(m, l, k * 2. - 1.); float rim = smoothstep(.5, 0., n.z) * step(0., n.x); c = mix(c, c * .82 + vec3(.1, .08, .17), rim * .5); gl_FragColor = vec4(c, 1.); }` });
const idMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute float pid; varying float vI, vZ; void main(){ vI = pid; vec4 p = modelViewMatrix * vec4(position, 1.); vZ = (-p.z - 14.) / 12.; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float vI, vZ; void main(){ float z = clamp(vZ, 0., .999) * 255.; gl_FragColor = vec4(floor(vI + .5) / 255., floor(z) / 255., fract(z), 1.); }' });
let PID = 0; const tag = (g, id) => { const n = g.attributes.position.count; id ??= PID = PID % 254 + 1; g.setAttribute('pid', new THREE.Float32BufferAttribute(new Float32Array(n).fill(id), 1)); if (!g.attributes.tt) g.setAttribute('tt', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); return g; };
const mask = new THREE.MeshBasicMaterial({ colorWrite: false });

/* ---------- 每一格：縮圖 → 陰影 → 內描線 → 描邊 → 限色 ---------- */
const buf = new Uint8Array(CELL * SS * CELL * SS * 4), buf2 = new Uint8Array(buf.length), gl = renderer.getContext();
function shot() { // 縮圖＋部位之間的內描線
  const W = CELL * SS, vis = []; scene.traverseVisible(o => { if (o.isMesh) vis.push(o); });
  renderer.render(scene, cam); gl.readPixels(0, 0, W, W, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  const mats = vis.map(o => o.material); vis.forEach(o => { if (o.material !== mask) o.material = idMat; }); renderer.render(scene, cam); gl.readPixels(0, 0, W, W, gl.RGBA, gl.UNSIGNED_BYTE, buf2); vis.forEach((o, i) => o.material = mats[i]);
  const o = new Uint8ClampedArray(CELL * CELL * 4), I = new Uint8Array(CELL * CELL), Z = new Float32Array(CELL * CELL);
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
    const c = ((W - 1 - (y * SS + 2)) * W + x * SS + 2) * 4, id = buf2[c + 3] > 127 ? buf2[c] : 0; let r = 0, g = 0, b = 0, n = 0, a = 0;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const k = ((W - 1 - (y * SS + j)) * W + x * SS + i) * 4; if (buf[k + 3] > 127) { a++; if (!id || buf2[k] === id) { r += buf[k]; g += buf[k + 1]; b += buf[k + 2]; n++; } } }
    if (a >= SS * SS * .45 && n) { const k = (y * CELL + x) * 4; o[k] = r / n; o[k + 1] = g / n; o[k + 2] = b / n; o[k + 3] = 255; I[k / 4] = id; Z[k / 4] = (buf2[c + 1] + buf2[c + 2] / 255) / 255 * 12; }
  }
  // 接觸陰影：左上方有更靠近鏡頭的部位，就在底下壓一層暗色（下巴、肩甲、手臂、披風邊緣）
  for (let y = 6; y < CELL; y++) for (let x = 3; x < CELL; x++) { const q = y * CELL + x; if (!I[q]) continue; let e = 0; for (const [i, j, w] of [[0, 2, 1], [1, 3, 1], [2, 5, .55]]) { const p = q - i - j * CELL, z = Z[q] - Z[p]; if (I[p] && I[p] !== I[q] && z > .018 && z < .4) e = Math.max(e, w); } if (e) { const k = q * 4; o[k] *= 1 - .16 * e; o[k + 1] *= 1 - .27 * e; o[k + 2] *= 1 - .25 * e; } }
  // 手繪感：像點陣畫師一樣，每一塊的左上緣點亮、右下緣壓暗
  { const s = o.slice(); for (let y = 2; y < CELL - 2; y++) for (let x = 2; x < CELL - 2; x++) { const q = y * CELL + x; if (!I[q]) continue; const k = q * 4, off = p => I[p] !== I[q] && !(I[p] && Z[p] - Z[q] > -.002 && Z[p] - Z[q] < .002), up = off(q - CELL) || off(q - 1), dn = off(q + CELL) || off(q + 1); if (up === dn) { if (up) continue; const dn2 = off(q + 2 * CELL) || off(q + 2); if (dn2) for (let c = 0; c < 3; c++) o[k + c] = s[k + c] * [.86, .8, .84][c] + [6, 3, 8][c]; continue; } for (let c = 0; c < 3; c++) o[k + c] = up ? s[k + c] + ([255, 246, 222][c] - s[k + c]) * .3 : s[k + c] * [.7, .6, .66][c] + [14, 6, 16][c]; } }
  const s = o.slice(); for (let y = 1; y < CELL - 1; y++) for (let x = 1; x < CELL - 1; x++) { const q = y * CELL + x; if (!I[q]) continue; let e = 0; for (const p of [q - 1, q + 1, q - CELL, q + CELL]) if (I[p] && I[p] !== I[q] && Z[q] - Z[p] > .012) e = Math.max(e, Z[q] - Z[p] > .05 ? 1 : .55); if (e) { const k = q * 4, f = 1 - .62 * e; o[k] = s[k] * f + 10 * e; o[k + 1] = s[k + 1] * f; o[k + 2] = s[k + 2] * f + 12 * e; } }
  return o;
}
function outline(d, dark = .26) {
  const o = d.slice(), at = (x, y) => x < 0 || y < 0 || x >= CELL || y >= CELL ? 0 : (y * CELL + x) * 4;
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const k = at(x, y); if (d[k + 3]) continue; let r = 0, g = 0, b = 0, n = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (x + i < 0 || y + j < 0 || x + i >= CELL || y + j >= CELL) continue; const q = at(x + i, y + j); if (d[q + 3]) { r += d[q]; g += d[q + 1]; b += d[q + 2]; n++; } } if (n) { o[k] = r / n * dark + 14; o[k + 1] = g / n * dark + 6; o[k + 2] = b / n * dark + 16; o[k + 3] = 255; } }
  return o;
}
// 存成索引色 PNG（顏色本來就限制在一張調色盤裡），檔案比全彩小很多；0 號色是透明
async function indexed(W, H, ix, P) {
  const crc = b => { let c = -1; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
  const chunk = (t, d) => { const b = new Uint8Array(d.length + 12), v = new DataView(b.buffer); v.setUint32(0, d.length); b.set(new TextEncoder().encode(t), 4); b.set(d, 8); v.setUint32(d.length + 8, crc(b.subarray(4, d.length + 8))); return b; };
  const raw = new Uint8Array((W + 1) * H); for (let y = 0; y < H; y++) raw.set(ix.subarray(y * W, (y + 1) * W), y * (W + 1) + 1); const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const head = new Uint8Array(13), v = new DataView(head.buffer); v.setUint32(0, W); v.setUint32(4, H); head.set([8, 3, 0, 0, 0], 8);
  return new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', new Uint8Array([0, 0, 0, ...P.flatMap(p => p.map(Math.round))])), chunk('tRNS', new Uint8Array([0])), chunk('IDAT', z), chunk('IEND', new Uint8Array(0))], { type: 'image/png' });
}
class Sheet {
  constructor(name, colors) { this.name = name; this.colors = colors; this.cells = []; this.meta = { ppu: Math.round(PPU / GROW * 10) / 10, anims: {} }; }
  add(id, d) { // 先裁掉空白再留著，省記憶體
    let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1; for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (d[(y * CELL + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return this.cells.push({ id, d: new Uint8ClampedArray(0), x0: 0, y0: 0, w: 0, h: 0 }); const w = x1 - x0 + 1, h = y1 - y0 + 1, o = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) { const k = ((j + y0) * CELL + x0) * 4; o.set(d.subarray(k, k + w * 4), j * w * 4); } this.cells.push({ id, d: o, x0, y0, w, h });
  }
  async save() {
    // 限色（k-means），讓整張圖像手工調色盤
    let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, S = []; for (const c of this.cells) for (let k = 0; k < c.d.length; k += 4) if (c.d[k + 3] && rnd() < .12) S.push([c.d[k], c.d[k + 1], c.d[k + 2]]);
    const P = [S[0].slice()]; while (P.length < this.colors) { let bd = -1, bs; for (let i = 0; i < 700; i++) { const s = S[rnd() * S.length | 0]; let m = 1e9; for (const p of P) m = Math.min(m, (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 * 1.5 + (p[2] - s[2]) ** 2); if (m > bd) { bd = m; bs = s; } } P.push(bs.slice()); }
    const near = (r, g, b) => { let m = 1e9, j = 0; for (let i = 0; i < P.length; i++) { const p = P[i], e = (p[0] - r) ** 2 + (p[1] - g) ** 2 * 1.5 + (p[2] - b) ** 2; if (e < m) { m = e; j = i; } } return j; };
    for (let it = 0; it < 7; it++) { const A = P.map(() => [0, 0, 0, 0]); for (let i = 0; i < S.length; i += 3) { const s = S[i], a = A[near(...s)]; a[0] += s[0]; a[1] += s[1]; a[2] += s[2]; a[3]++; } A.forEach((a, i) => { if (a[3]) P[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; }); }
    const R = this.cells.map(c => ({ c, x0: c.x0, y0: c.y0, w: c.w, h: c.h })); // 排進一張大圖
    const W = 2048; let x = 1, y = 1, sh = 0; for (const r of [...R].sort((a, b) => b.h - a.h)) { if (x + r.w + 1 > W) { x = 1; y += sh + 1; sh = 0; } r.x = x; r.y = y; x += r.w + 1; sh = Math.max(sh, r.h); }
    const H = Math.ceil((y + sh + 1) / 4) * 4, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), F = {}, ix = new Uint8Array(W * H);
    for (const r of R) { F[r.c.id] = [r.x, r.y, r.w, r.h, r.x0 - AX, r.y0 - AY]; for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { const k = (j * r.w + i) * 4; if (!r.c.d[k + 3]) continue; const pi = near(r.c.d[k], r.c.d[k + 1], r.c.d[k + 2]), p = P[pi], q = ((j + r.y) * W + i + r.x) * 4; ix[q / 4] = pi + 1; im.data[q] = p[0]; im.data[q + 1] = p[1]; im.data[q + 2] = p[2]; im.data[q + 3] = 255; } }
    g.putImageData(im, 0, 0); if (this.gear) { // 裝備圖：無損 webp，位置照順序排成一串數字（順序 = 身體圖的動作 → 第幾格 → 方向）
      const wp = await new Promise(q => cv.toBlob(q, 'image/webp', 1)), js = JSON.stringify({ w: W, h: H, ...this.extra, f: R.flatMap(r => F[r.c.id]) }); for (const [n, b] of [[this.name + '.webp', wp], [this.name + '.json', js]]) { const q = await fetch('/save/gear/' + n, { method: 'POST', body: b }); if (!q.ok) throw Error('存檔失敗 ' + n); } return `${this.name} ${W}x${H} ${wp.size / 1024 | 0}KB`; }
    this.meta.w = W; this.meta.h = H; this.meta.frames = F;
    const png = await indexed(W, H, ix, P); for (const [n, b] of [[this.name + '.png', png], [this.name + '.json', JSON.stringify(this.meta)]]) { const q = await fetch('/save/' + n, { method: 'POST', body: b }); if (!q.ok) throw Error('存檔失敗 ' + n); }
    document.getElementById('view').append(cv); return `${this.name}: ${W}x${H} ${R.length} 格 ${(png.size / 1024) | 0}KB`;
  }
}
const put = (d, x, y, c) => { if (x < 0 || y < 0 || x >= CELL || y >= CELL) return; const k = (y * CELL + x) * 4, n = parseInt(c, 16); d[k] = n >> 16; d[k + 1] = n >> 8 & 255; d[k + 2] = n & 255; d[k + 3] = 255; };

/* ---------- 頭部（原創）：約四頭身，HR = 頭的半徑、DIM = 身體各段長度（公尺） ---------- */
const HR = .17, DIM = { thigh: .36, shin: .36, ankle: .1, up: .235, fore: .225, sh: .18, hipW: .086, waist: .14, torso: .34, neck: .055 };
const GIRTH = { chest: [1.38, 1.28], cape: [1.2, 1.1], hips: [1.2, 1.2], front: [1.2, 1.2], back: [1.2, 1.2], sidel: [1.2, 1.2], sider: [1.2, 1.2], ua: [1.42, 1.42], fa: [1.4, 1.4], ha: [1.28, 1.28], th: [1.38, 1.32], sh: [1.3, 1.26], ft: [1.16, 1.12], head: [1.3, 1.2] }; // 身形的壯度：每個部位左右、前後加寬的倍數
const SKIN = () => paint(0xc88874, 0xf4cdb2, 0xffeede);
function makeHead(hat) { // hat = 戴帽子，頭頂的頭髮要收掉才不會穿出來
  const G = new THREE.Group(), r = HR, f = new THREE.SphereGeometry(r, 28, 22), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r; if (y < .05) { const t = (.05 - y) / 1.05; p.setX(i, p.getX(i) * (1 - t * t * .6)); p.setZ(i, p.getZ(i) * (1 - t * .22) + t * .03); } p.setY(i, p.getY(i) * 1.08); } f.computeVertexNormals(); G.add(new THREE.Mesh(tag(f), SKIN()));
  const L = []; let sd = 11; const R = (a, z) => a + ((sd = sd * 16807 % 2147483647) / 2147483647) * (z - a);
  const cap = new THREE.SphereGeometry(r * 1.07, 26, 14, 0, 6.2832, 0, 1.6).rotateX(-.72).toNonIndexed(); L.push(tag(cap));
  // 薄而順的髮束：貼著頭往下梳，髮尾收尖
  const lock = (a, e0, e1, w, rr, out, sway) => { const N = 10, P = [], T = [], idx = [], at = t => { const e = e0 + (e1 - e0) * t, u = a + sway * t * t, q = r * rr * (1 + .06 * Math.sin(Math.min(1, t * 1.3) * 2.6) + out * t * t * t); return V(Math.sin(u) * Math.cos(e), Math.sin(e) * 1.06, Math.cos(u) * Math.cos(e) * 1.02).multiplyScalar(q).applyAxisAngle(V(1, 0, 0), -.25 * (1 - t)); };
    for (let i = 0; i <= N; i++) { const t = i / N, c = at(t), tg = at(t + .02).sub(at(t - .02)).normalize(), nn = c.clone().normalize(), si = V(0, 0, 0).crossVectors(tg, nn).normalize(), h = r * w * (t < .4 ? .5 + t * 1.25 : Math.pow(1 - (t - .4) / .6, .85)) + .0008; for (let k = 0; k < 5; k++) { const q = k / 5 * 6.2832; P.push(...c.clone().addScaledVector(si, Math.cos(q) * h).addScaledVector(nn, Math.sin(q) * h * .4).toArray()); T.push(t); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < 5; k++) { const x = i * 5 + k, y = i * 5 + (k + 1) % 5; idx.push(x, y, x + 5, y, y + 5, x + 5); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tt', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(idx); g.computeVertexNormals(); L.push(tag(g.toNonIndexed())); };
  // 後面：三層長短不一的髮束，髮尾往外翹；鬢角比後面長
  for (const [n, rr, dn, o] of [[11, 1.03, 0, .2], [10, 1.12, .3, .34], [8, 1.18, .66, .42]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832 + R(-.16, .16), c = Math.cos(a); if (c > .3) continue; lock(a, 1.4, -.8 + (c + 1) * .16 + dn + R(-.24, .24), R(.32, .42), rr, o + R(-.1, .14), R(-.4, .4)); }
  // 瀏海：從左邊分線，往右斜掃，長短交錯，露出額頭一角
  for (const [a, e, w, sw, o] of [[-1.42, -.85, .3, .0, .1], [-1.18, -.45, .3, -.12, .2], [-.72, .1, .28, -.36, .2], [-.5, .3, .26, -.2, .2], [-.36, .2, .28, .16, .16], [-.16, .1, .28, .3, .14], [.08, .16, .28, .34, .18], [.3, .04, .28, .34, .14], [.56, .12, .28, .36, .2], [.86, -.3, .3, .24, .18], [1.18, -.55, .3, .16, .2], [1.4, -.9, .28, .05, .12]]) lock(a, 1.3, e, w, 1.1, o, sw);
  // 頭頂往上翹的幾撮
  for (const [a, e, o, w, sw] of [[.4, .92, .42, .24, .5], [-.7, .8, .4, .24, -.5], [1.5, .6, .44, .26, .4], [-1.6, .5, .46, .26, -.4], [2.5, .7, .44, .26, .5], [3.8, .62, .46, .26, -.5]]) lock(a, 1.42, e, w, 1.14, o, sw);
  for (const g of L) { g.deleteAttribute('uv'); } let g = mergeGeometries(L); if (hat) { const P = g.attributes.position, keep = []; for (let i = 0; i < P.count; i += 3) if ((P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3 < .085 + P.getZ(i) * .2) keep.push(i, i + 1, i + 2); g.setIndex(keep); g = g.toNonIndexed(); }
  G.add(new THREE.Mesh(g, paint(0x94502f, 0xecb468, 0xfff4c8, { streak: .2 }))); return G;
}
// 五官：上眼線粗、瞳孔有反光、眉尾上揚，看起來才有精神。正面 4 格寬，側面 3 格寬
const EYE = { front: ['.LLL', 'LLDL', 'WDDL', 'WID.', '.CI.'], side: ['LLL', 'LLL', 'DDL', 'IDW', 'CI.'], pal: { L: '34141c', D: '1c2a56', I: '3a78c0', C: '92d4f0', H: 'ffffff', W: 'fffaf2' } };
function face(d, head, mood) {
  const c = head.getWorldPosition(V(0, 0, 0)), q = head.getWorldQuaternion(new THREE.Quaternion()), view = cam.getWorldDirection(V(0, 0, 0)).negate(), right = V(1, 0, 0).applyQuaternion(cam.quaternion), spot = (x, y, z) => { const w = V(x, y, z).normalize().applyQuaternion(q); return { k: w.dot(view), p: proj(w.multiplyScalar(HR).add(c)) }; }, hurt = mood === 'hurt';
  for (const s of [-1, 1]) { let { k, p: [x, y] } = spot(Math.sin(s * .42), -.17, Math.cos(s * .42)); if (k < .28) continue; const wide = k > .64, sx = V(s, 0, 0).applyQuaternion(q).dot(right) > 0 ? 1 : -1, rows = wide ? EYE.front : EYE.side, W = wide ? 4 : 3, X = i => x + (sx > 0 ? i - 1 : W - 2 - i); if (!wide) x -= Math.sign(x - proj(c)[0]);
    if (hurt) { for (const [i, j] of [[0, -1], [1, 0], [2, 1], [1, 1], [0, 2]]) put(d, x + (i - 1) * sx, y + j, EYE.pal.L); continue; }
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== 'H' && EYE.pal[ch]) put(d, X(i), y + j - 2, EYE.pal[ch]); })); put(d, Math.min(X(wide ? 1 : 0), X(wide ? 2 : 1)), y, 'ffffff');
    for (let i = 0; i < W; i++) put(d, X(i), y - 4 - (i > 1 ? 1 : 0), '7a3c28'); }
  const m = spot(0, -.7, .8); if (m.k > .3) { const [x, y] = m.p; for (const i of hurt ? [-1, 0, 1] : [0, 1]) put(d, x + i, y, hurt ? '7a2c30' : 'a0504a'); if (hurt) put(d, x, y + 1, '7a2c30'); }
}

/* ---------- 人形骨架：動作方向取自原本的動作檔，長度用自己的 ---------- */
const Q = () => new THREE.Quaternion(), lathe = (P, sx = 1, sz = 1, n = 14) => new THREE.LatheGeometry(P.map(([y, r]) => new THREE.Vector2(Math.max(r, .0005), y)), n).scale(sx, 1, sz);
class Doll {
  constructor(src) {
    this.src = src; this.D = DIM; this.root = new THREE.Group(); this.b = {}; for (const n of ['hips', 'chest', 'head', 'ual', 'uar', 'fal', 'far', 'hal', 'har', 'thl', 'thr', 'shl', 'shr', 'ftl', 'ftr', 'front', 'back', 'sidel', 'sider', 'cape']) { this.b[n] = new THREE.Group(); this.root.add(this.b[n]); const [x, z] = GIRTH[n] || GIRTH[n.slice(0, 2)]; this.b[n].scale.set(x, n.startsWith('ha') ? 1.15 : 1, z); }
    src.updateMatrixWorld(true); this.rq = {}; this.rp = {}; for (const n of ['hips', 'chest', 'head', 'footl', 'footr', 'upperarml', 'upperlegl']) { const o = src.getObjectByName(n); this.rq[n] = o.getWorldQuaternion(Q()).invert(); this.rp[n] = o.getWorldPosition(V(0, 0, 0)); } this.sg = Math.sign(this.rp.upperarml.x) || 1; this.k = (this.D.thigh + this.D.shin) / (this.rp.upperlegl.y - this.rp.footl.y);
  }
  add(bone, g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(tag(g), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); this.b[bone].add(m); return m; }
  aim(o, p, dir, fwd, up) { const y = dir.clone().negate(), z = fwd.clone().addScaledVector(up, 1.2 * dir.dot(fwd)); z.addScaledVector(y, -z.dot(y)).normalize(); const x = V(0, 0, 0).crossVectors(y, z); o.position.copy(p); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }
  solve({ dead = false, grip = null, wind = 0, stand = null, calm = 0 } = {}) { // stand = 自然站立（0~1 呼吸週期），calm = 手臂往身體收多少
    const { D, b, src, sg, k } = this, wp = n => src.getObjectByName(n).getWorldPosition(V(0, 0, 0)), rel = n => src.getObjectByName(n).getWorldQuaternion(Q()).multiply(this.rq[n]), dir = (a, c) => wp(c).sub(wp(a)).normalize();
    const br = stand === null ? 0 : Math.sin(stand * 6.2832), hq = stand === null ? rel('hips') : Q(), cq = stand === null ? rel('chest') : Q().setFromEuler(new THREE.Euler(.03 + br * .012, -sg * .05, 0)), H = stand === null ? V(wp('hips').x * k * .8, 0, wp('hips').z * k * .8) : V(0, 0, 0), F = V(0, 0, 1).applyQuaternion(hq), U = V(0, 1, 0).applyQuaternion(hq), CF = V(0, 0, 1).applyQuaternion(cq), CU = V(0, 1, 0).applyQuaternion(cq);
    const J = {}, off = (v, x, y, z, q) => V(x, y, z).applyQuaternion(q).add(v); J.chest = off(H, 0, D.waist, 0, hq); J.neck = off(J.chest, 0, D.torso, 0, cq); const DR = {};
    for (const [c, s] of [['l', sg], ['r', -sg]]) { J['s' + c] = off(J.chest, s * D.sh, D.torso - .05, 0, cq); DR['ua' + c] = dir('upperarm' + c, 'lowerarm' + c); DR['fa' + c] = dir('lowerarm' + c, 'wrist' + c); if (stand !== null) { DR['ua' + c] = V(s * (.2 + br * .015), -1, -.08).normalize(); DR['fa' + c] = V(s * .02, -1, c === 'r' ? .55 : .3).normalize(); } else if (calm && !dead) { DR['ua' + c].lerp(V(s * .12, -1, 0).applyQuaternion(cq), calm * .6).normalize(); } J['h' + c] = off(H, s * D.hipW, -.03, 0, hq); const t = DR['th' + c] = stand === null ? dir('upperleg' + c, 'lowerleg' + c) : V(s * .09, -1, .06).normalize(), n = DR['sh' + c] = stand === null ? dir('lowerleg' + c, 'foot' + c) : V(s * .03, -1, -.06).normalize(); J['k' + c] = J['h' + c].clone().addScaledVector(t, D.thigh); J['a' + c] = J['k' + c].clone().addScaledVector(n, D.shin); J['e' + c] = J['s' + c].clone().addScaledVector(DR['ua' + c], D.up); J['w' + c] = J['e' + c].clone().addScaledVector(DR['fa' + c], D.fore); }
    let dy; if (dead) { const lo = Math.min(...Object.values(J).map(v => v.y), H.y); dy = .09 - lo; } else { const lift = Math.max(0, Math.min(wp('footl').y, wp('footr').y) - this.rp.footl.y) * k * .4; dy = D.ankle + lift - Math.min(J.al.y, J.ar.y); } H.y += dy; for (const n in J) J[n].y += dy;
    if (grip) { const T = grip(J.wr), S = J.sl, a = D.up, f = D.fore, v = T.clone().sub(S), L = Math.min(v.length(), a + f - .005); v.normalize(); const A = Math.acos(Math.max(-1, Math.min(1, (a * a + L * L - f * f) / (2 * a * L)))), pole = CU.clone().multiplyScalar(-1).add(V(sg * .5, 0, 0).applyQuaternion(cq)); pole.addScaledVector(v, -pole.dot(v)).normalize(); J.el = S.clone().addScaledVector(v, Math.cos(A) * a).addScaledVector(pole, Math.sin(A) * a); J.wl = S.clone().addScaledVector(v, L); DR.ual = J.el.clone().sub(S).normalize(); DR.fal = J.wl.clone().sub(J.el).normalize(); }
    b.hips.position.copy(H); b.hips.quaternion.copy(hq); b.chest.position.copy(J.chest); b.chest.quaternion.copy(cq); b.head.position.copy(J.neck); b.head.quaternion.copy(cq); if (stand === null) b.head.quaternion.slerp(rel('head'), .8); else b.head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(-.16, 0, 0)));
    let fa = 0, ba = 0; for (const c of ['l', 'r']) { this.aim(b['ua' + c], J['s' + c], DR['ua' + c], CF, CU); this.aim(b['fa' + c], J['e' + c], DR['fa' + c], CF, CU); this.aim(b['ha' + c], J['w' + c], DR['fa' + c], CF, CU); this.aim(b['th' + c], J['h' + c], DR['th' + c], F, U); this.aim(b['sh' + c], J['k' + c], DR['sh' + c], F, U); b['ft' + c].position.copy(J['a' + c]); b['ft' + c].quaternion.copy(stand === null ? rel('foot' + c) : Q().setFromEuler(new THREE.Euler(0, (c === 'l' ? sg : -sg) * .38, 0))); const t = DR['th' + c], an = Math.atan2(t.dot(F), -t.dot(U)); fa = Math.max(fa, an); ba = Math.min(ba, an); }
    for (const [n, r] of [['front', -(fa * .85 + .06)], ['back', -(ba * .85 - .08 - wind)], ['sidel', 0], ['sider', 0]]) { b[n].position.copy(H); b[n].quaternion.copy(hq).multiply(Q().setFromEuler(new THREE.Euler(r, 0, n === 'sidel' ? sg * .14 : n === 'sider' ? -sg * .14 : 0))); }
    // 披風：掛在肩膀後面，比胸口更想垂直往下，跑步時被風吹起
    b.cape.position.copy(off(J.chest, 0, D.torso - .04, -.03, cq)); b.cape.quaternion.copy(cq).slerp(Q().setFromEuler(new THREE.Euler(0, new THREE.Euler().setFromQuaternion(cq, 'YXZ').y, 0)), dead ? 0 : .6).multiply(Q().setFromEuler(new THREE.Euler(.1 + wind, 0, 0)));
    this.J = J; this.root.updateMatrixWorld(true);
  }
}

/* ---------- 做衣服的零件 ---------- */
const torus = (r, t, n = 28) => new THREE.TorusGeometry(r, t, 7, n), ball = (r, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 14, 10).scale(x, y, z), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), FLAT = Math.PI / 2;
// 布片：上窄下寬、下襬有波浪皺褶。a = 朝哪個方向（0 正面），w = 包住的角度，amp / n = 皺褶深度和數量
function cloth(rt, rb, h, a, w, { y = 0, amp = .012, n = 7, t0 = 0, t1 = 1, a0 = 0, a1 = 1, out = 0, cut = 0, sz = .78 } = {}) {
  const A = 40, T = 10, P = [], idx = []; for (let j = 0; j <= T; j++) for (let i = 0; i <= A; i++) { const t = t0 + (t1 - t0) * j / T, q = a0 + (a1 - a0) * i / A, b = a - w / 2 + w * q, r = rt + (rb - rt) * t + amp * t * Math.cos(b * n) + out, dn = h * t * (1 - cut * Math.abs(q * 2 - 1)); P.push(Math.sin(b) * r, y - dn, Math.cos(b) * r * sz); }
  for (let j = 0; j < T; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i; idx.push(p, p + A + 1, p + 1, p + 1, p + A + 1, p + A + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// 有滾邊的布片：band = 下襬滾邊寬，side = 兩側滾邊寬，line = 下襬上方再加一條細線
function hem(d, bone, mat, trim, rt, rb, h, a, w, o = {}, { band = .035, side = .02, line = 0, pos = [0, 0, 0], rot = [0, 0, 0] } = {}) {
  const add = (g, m) => d.add(bone, g, m, ...pos, ...rot); add(cloth(rt, rb, h, a, w, o), mat); const O = { ...o, out: (o.out || 0) + .005 };
  if (band) add(cloth(rt, rb, h, a, w, { ...O, t0: 1 - band / h }), trim); if (line) add(cloth(rt, rb, h, a, w, { ...O, t0: 1 - (band + line + .016) / h, t1: 1 - (band + line) / h }), trim);
  if (side) { const q = side / (w * (rt + rb) / 2); add(cloth(rt, rb, h, a, w, { ...O, a1: q }), trim); add(cloth(rt, rb, h, a, w, { ...O, a0: 1 - q }), trim); }
}
// 小徽章：平面圖形，貼在衣服外面。star = 四角星、drop = 菱形
const badge = (kind, s) => { const g = new THREE.Shape(), P = kind === 'star' ? [[0, 1], [.24, .24], [.8, 0], [.24, -.24], [0, -1.2], [-.24, -.24], [-.8, 0], [-.24, .24]] : [[0, 1], [.6, 0], [0, -1], [-.6, 0]]; P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * s, y * s)); return new THREE.ExtrudeGeometry(g, { depth: .01, bevelEnabled: false }); };
const DARKHIDE = () => paint(0x2c1a20, 0x6a4236, 0xb8845c);
function buckle(d, bone, x, y, z, s, m, rz = 0) { d.add(bone, box(.07 * s, .06 * s, .016), m, x, y, z, 0, 0, rz); d.add(bone, box(.036 * s, .028 * s, .02), DARKHIDE(), x, y, z + .003, 0, 0, rz); }
function belt(d, y, r, mat, metal, tilt = 0) { d.add('hips', lathe([[-.026, r - .006], [-.02, r + .004], [.02, r + .003], [.026, r - .008]], 1.05, .84, 28), mat, 0, y, 0, 0, 0, tilt); if (metal) buckle(d, 'hips', 0, y, r * .84 + .008, 1.1, metal, tilt); }
function pouch(d, x, y, z, s, mat, lid, metal, ry = 0) { d.add('hips', box(.1 * s, .1 * s, .06 * s), mat, x, y, z, 0, ry); d.add('hips', box(.108 * s, .045 * s, .068 * s), lid, x, y + .032 * s, z, 0, ry); d.add('hips', ball(.012), metal, x + Math.sin(ry) * .04 * s, y + .008, z + Math.cos(ry) * .04 * s); }
/* ---------- 四個職業的服裝（全部原創） ---------- */
// 腿和靴子：四個職業共用版型，換顏色。cuff = 靴口翻邊，knee = 護膝
function legs(d, c, { pants, hide, dark, cuff, brass, knee, strap = hide }) {
  d.add('th' + c, lathe([[.05, .02], [.03, .06], [-.1, .064], [-.28, .05], [-.38, .044]], 1, 1.05, 16), pants); d.add('th' + c, torus(.058, .008, 18), strap, 0, -.2, 0, FLAT); d.add('sh' + c, lathe([[.03, .03], [.0, .046], [-.08, .05], [-.2, .046]], 1, 1.06, 16), pants); if (knee) d.add('sh' + c, ball(.044, 1, 1.15, .7), knee, 0, -.005, .022);
  d.add('sh' + c, lathe([[-.12, .05], [-.18, .056], [-.3, .048], [-.39, .05]], 1, 1.08, 16), hide); d.add('sh' + c, lathe([[-.1, .052], [-.11, .064], [-.15, .062], [-.16, .052]], 1, 1.08, 18), cuff); for (const y of [-.21, -.275, -.335]) d.add('sh' + c, torus(.054 + (y + .21) * .05, .0075, 18).scale(1, 1.08, 1), y < -.25 && y > -.3 ? brass : dark, 0, y, 0, FLAT);
  d.add('ft' + c, ball(.062, .9, .85, 1.85), hide, 0, -.045, .05); d.add('ft' + c, ball(.064, .92, .36, 1.9), dark, 0, -.082, .052); d.add('ft' + c, ball(.05, 1, .75, .8), cuff, 0, -.045, .118); d.add('ft' + c, cloth(.052, .06, .02, 0, 3.2, { y: -.005, amp: 0, sz: 1.5 }), dark, 0, 0, .03);
}
function hand(d, c, s, m) { d.add('ha' + c, ball(.034, .8, 1.25, 1), m, 0, -.03, 0); d.add('ha' + c, ball(.014, 1, 1.6, 1), m, -s * .02, -.028, .024); }
function neck(d) { d.add('head', lathe([[-.07, .04], [.04, .036], [.07, .036]]), paint(0x9a5c50, 0xdca488, 0xf6cfb0)); }
const TORSO = [[-.07, .082], [.02, .09], [.13, .112], [.23, .116], [.29, .092], [.33, .05]], HIPS = [[-.08, .05], [-.05, .096], [.04, .1], [.12, .088], [.16, .084]], UPARM = [[.03, 0], [.02, .042], [-.08, .046], [-.2, .036], [-.24, .034]];
function dressHero(d) { // 劍行者：米色長外套、短甲、鐵鏽色裙甲、綁帶靴
  const coat = paint(0x8a6a66, 0xdcc6a8, 0xfff8e4, { wr: .04 }), lining = paint(0x5a2428, 0xb0583a, 0xf0a878), sleeve = paint(0x2a2a48, 0x5c6488, 0xaab4cc, { wr: .08 }), cream = paint(0xa07c68, 0xf0dcb8, 0xfffcec, { wr: .05 }), rust = paint(0x742c24, 0xc8643a, 0xffb47c, { wr: .08 }), dark = paint(0x28223e, 0x504c6c, 0x9494b0, { wr: .1 }), hide = paint(0x5c2c24, 0xac6a40, 0xf0c088), plateM = paint(0x666278, 0xc4c0c4, 0xffffff, { spec: .3 }), pants = paint(0x4c465c, 0x8c8894, 0xd0ccc8, { wr: .12 }), brass = paint(0x6c4028, 0xc89a50, 0xffeeb0, { spec: .3 }), S = d.sg;
  d.add('head', lathe([[-.07, .04], [.04, .036], [.07, .036]]), paint(0x9a5c50, 0xdca488, 0xf6cfb0));
  // 上身：米色短甲、深色內衫、立領、斜皮帶
  d.add('chest', lathe([[-.07, .082], [.02, .09], [.13, .112], [.23, .116], [.29, .092], [.33, .05]], 1.08, .78, 24), dark); d.add('chest', cloth(.134, .108, .21, 0, 2.7, { y: .25, amp: 0, sz: .84 }), plateM); d.add('chest', cloth(.112, .108, .022, 0, 2.7, { y: .062, amp: 0, sz: .87 }), brass); d.add('chest', cloth(.137, .112, .19, 0, .16, { y: .245, amp: 0, sz: .86 }), hide); d.add('chest', cloth(.128, .122, .016, 0, 2.6, { y: .165, amp: 0, sz: .87 }), hide);
  d.add('chest', torus(.066, .024).scale(1.15, 1, 1), cream, 0, .305, .004, FLAT - .15); d.add('chest', cloth(.03, .06, .11, 0, 1.6, { amp: .005, n: 6 }), cream, S * .01, .3, .062, -.2); d.add('chest', torus(.13, .012, 26).scale(1, 1.05, 1), hide, 0, .12, .004, FLAT - .1, S * .72, 0);
  // 腰：兩條皮帶、扣環、小包
  d.add('hips', lathe([[-.08, .05], [-.05, .096], [.04, .1], [.12, .088], [.16, .084]], 1.08, .82, 24), dark); belt(d, .085, .102, hide, brass); belt(d, .035, .108, rust, null, S * .16); pouch(d, -S * .1, -.01, .06, .62, hide, dark, brass, -S * .6);
  // 前擺：米色長條配褐色滾邊；兩側鐵鏽色裙甲
  for (const s of [-1, 1]) d.add('front', cloth(.106, .142, .27, s * .82, .85, { y: .05, amp: .008, n: 9 }), rust); hem(d, 'front', cream, hide, .11, .15, .5, 0, .86, { y: .05, amp: .008, n: 10 }, { band: .02, side: .013 }); d.add('front', cloth(.116, .156, .46, 0, .14, { y: .045, amp: .006, n: 10 }), rust);
  // 長外套：兩側和背後長到小腿，前面打開
  const long = (bone, a, w, h) => { hem(d, bone, coat, lining, .115, .2, h, a, w, { y: .06, amp: .016, n: 9 }, { band: .022, side: .014 }); d.add(bone, cloth(.115, .2, h, a, w, { y: .06, amp: .016, n: 9, out: -.007 }), dark); }; long('back', Math.PI, 2.5, .68); for (const s of [-1, 1]) long(s * S > 0 ? 'sidel' : 'sider', s * 1.5, 1.1, .66);
  d.add('chest', cloth(.128, .112, .33, Math.PI, 3.3, { y: .27, amp: .003, sz: .84 }), coat); d.add('chest', cloth(.07, .15, .1, Math.PI, 3.7, { y: .325, amp: .006, n: 8, sz: .86 }), coat); d.add('chest', cloth(.145, .152, .018, Math.PI, 3.7, { y: .245, amp: .006, n: 8, sz: .86 }), lining);
  for (const [c, s] of [['l', S], ['r', -S]]) {
    // 袖子貼身、小肩甲、皮手套和護腕
    d.add('ua' + c, lathe([[.03, 0], [.02, .042], [-.08, .046], [-.2, .036], [-.24, .034]], 1, 1, 16), sleeve); d.add('ua' + c, new THREE.SphereGeometry(.062, 16, 10, 0, 6.2832, 0, 1.6).scale(1, .95, 1.05), plateM, s * .006, .0, 0, 0, 0, s * .3); d.add('ua' + c, lathe([[-.05, .058], [-.02, .058], [.0, .045]], 1, 1.05, 16), plateM, s * .004, -.012); d.add('ua' + c, torus(.06, .006, 18), hide, s * .008, -.058, 0, FLAT); d.add('ua' + c, torus(.043, .008, 16), hide, 0, -.13, 0, FLAT);
    d.add('fa' + c, lathe([[.03, .02], [0, .036], [-.1, .036], [-.2, .028]], 1, 1, 16), cream); d.add('fa' + c, lathe([[-.05, .038], [-.06, .046], [-.18, .037], [-.19, .032]], 1, 1, 16), hide); for (const y of [-.085, -.15]) d.add('fa' + c, torus(.043 + (y + .085) * .08, .005, 16), brass, 0, y, 0, FLAT); d.add('ha' + c, ball(.034, .8, 1.25, 1), hide, 0, -.03, 0); d.add('ha' + c, ball(.014, 1, 1.6, 1), hide, -s * .02, -.028, .024);
    legs(d, c, { pants, hide, dark, cuff: cream, brass, knee: plateM });
  }
}
function dressNovice(d) { // 旅人：米色襯衫、綠背心、橘圍巾、背包和鋪蓋捲
  const linen = paint(0xa07c68, 0xf0dcb8, 0xfffcec, { wr: .08 }), vest = paint(0x34402c, 0x708a4e, 0xc0cc84, { wr: .05 }), trim = paint(0x6c4028, 0xc0904c, 0xf6dc9c), hide = paint(0x5c2c24, 0xac6a40, 0xf0c088), dark = paint(0x3a2028, 0x6a4438, 0xac7c5c), tan = paint(0x5c4038, 0x9c7c5c, 0xdcbc90, { wr: .12 }), scarf = paint(0x8a2c20, 0xdc7038, 0xffc488, { wr: .08 }), brass = paint(0x6c4028, 0xc89a50, 0xffeeb0, { spec: .3 }), roll = paint(0x344460, 0x6888a4, 0xb8d4dc, { pat: 4, ps: 14 }), skin = SKIN(), S = d.sg; neck(d);
  d.add('hips', lathe(HIPS, 1.08, .82, 24), tan); belt(d, .06, .104, hide, brass); pouch(d, -S * .1, -.0, .055, .68, hide, dark, brass, -S * .7); pouch(d, S * .11, .0, .03, .6, dark, hide, brass, S * 1.1);
  d.add('chest', lathe(TORSO, 1.08, .78, 24), linen); for (const s of [-1, 1]) { hem(d, 'chest', vest, trim, .13, .112, .3, s * 1.12, 1.5, { y: .28, amp: .003, sz: .84 }, { band: .016, side: .012 }); d.add('chest', box(.032, .03, .01), trim, s * .07, .06, .092, 0, s * .6); for (const y of [.1, .15]) d.add('chest', ball(.008), brass, s * .034, y, .103); } d.add('chest', cloth(.13, .112, .3, Math.PI, 2.6, { y: .28, amp: .003, sz: .84 }), vest);
  d.add('chest', torus(.068, .03).scale(1.15, 1, 1), scarf, 0, .3, .006, FLAT - .12); d.add('chest', torus(.06, .02).scale(1.15, 1, 1), scarf, 0, .33, .008, FLAT - .2); d.add('chest', ball(.026, 1.1, 1, .9), scarf, S * .036, .28, .084); for (const [o, m] of [[{}, scarf], [{ out: .004, t0: .74, t1: .86 }, linen]]) d.add('chest', cloth(.03, .058, .17, 0, 1.5, { amp: .006, n: 6, ...o }), m, S * .04, .275, .062, -.14, 0, S * .14);
  // 背包：主袋、上蓋、鋪蓋捲、水壺，和兩條肩帶
  d.add('chest', box(.2, .22, .1), tan, 0, .09, -.155); d.add('chest', box(.212, .08, .112), hide, 0, .175, -.155); d.add('chest', box(.11, .075, .036), hide, 0, .04, -.215); for (const s of [-1, 1]) { d.add('chest', box(.016, .12, .012), dark, s * .062, .135, -.213); d.add('chest', box(.022, .018, .014), brass, s * .062, .11, -.218); d.add('chest', ball(.038, .7, 1.4, 1), hide, s * .112, .06, -.15); d.add('chest', torus(.1, .011).scale(.72, 1.15, 1), dark, s * .076, .17, .003, 0, FLAT); }
  d.add('chest', new THREE.CylinderGeometry(.046, .046, .26, 16).rotateZ(FLAT), roll, 0, .262, -.155); for (const s of [-1, 1]) { d.add('chest', torus(.048, .008, 18), dark, s * .068, .262, -.155, 0, FLAT); d.add('chest', torus(.022, .007, 14), linen, s * .131, .262, -.155, 0, FLAT); } d.add('chest', ball(.034, 1, 1.25, 1), brass, S * .12, -.02, -.14);
  for (const [c, s] of [['l', S], ['r', -S]]) {
    d.add('ua' + c, lathe([[.032, 0], [.022, .05], [-.08, .054], [-.18, .047], [-.24, .042]], 1, 1, 16), linen); d.add('fa' + c, lathe([[.03, .02], [.01, .045], [-.035, .048], [-.05, .043]], 1, 1, 16), linen); d.add('fa' + c, lathe([[-.03, .044], [-.035, .052], [-.058, .051], [-.064, .04]], 1, 1, 16), trim); d.add('fa' + c, lathe([[-.04, .033], [-.21, .026]]), skin); d.add('fa' + c, lathe([[-.1, .034], [-.108, .042], [-.18, .037], [-.19, .03]], 1, 1, 16), hide); d.add('fa' + c, torus(.041, .005, 16), brass, 0, -.145, 0, FLAT); hand(d, c, s, skin);
    legs(d, c, { pants: tan, hide, dark, cuff: linen, brass, strap: dark }); if (c === 'l') d.add('th' + c, cloth(.064, .062, .06, 0, 1, { y: -.1, amp: 0, sz: 1.08, out: .003 }), vest);
  }
  for (const [n, a, w] of [['front', 0, 2.7], ['back', Math.PI, 2.9]]) hem(d, n, linen, trim, .108, .142, .15, a, w, { y: .04, amp: .009, n: 9 }, { band: .013, side: 0 }); for (const s of [-1, 1]) hem(d, 'front', vest, trim, .112, .15, .13, s * 1.0, .8, { y: .045, amp: .006, n: 9 }, { band: .013, side: .01 });
}
function dressThief(d) { // 影行者：深色緊身衣、紫皮背心、交叉皮帶和飛刀、青色長圍巾
  const suit = paint(0x28223e, 0x504c6c, 0x9494b0, { wr: .1 }), plum = paint(0x4c1c38, 0x8c4464, 0xdc98a4, { wr: .05 }), hide = paint(0x5c2c24, 0xa4643c, 0xecb880), dark = paint(0x2c1a24, 0x5c3c38, 0x9c705c), wrap = paint(0x806460, 0xd0bca0, 0xfff4dc, { pat: 1, ps: 34 }), steel = paint(0x666278, 0xc4c0c4, 0xffffff, { spec: .3 }), brass = paint(0x6c4028, 0xc89a50, 0xffeeb0, { spec: .3 }), teal = paint(0x1c4450, 0x3c9490, 0xa4e0c8, { wr: .08 }), glow = paint(0x806040, 0xdcc480, 0xfff8d0), S = d.sg; neck(d);
  d.add('hips', lathe(HIPS, 1.08, .8, 24), suit); belt(d, .085, .1, dark, null); belt(d, .045, .106, hide, brass); belt(d, .005, .11, dark, null, S * .22); for (const s of [-1, 1]) pouch(d, s * .094, -.015, .045, .6, hide, dark, brass, s * .8);
  d.add('chest', lathe(TORSO, 1.08, .75, 24), suit); for (const s of [-1, 1]) hem(d, 'chest', plum, brass, .13, .106, .27, s * .86, 1.56, { y: .27, amp: .002, sz: .84 }, { band: .013, side: .01 }); d.add('chest', cloth(.13, .106, .27, Math.PI, 3.1, { y: .27, amp: .002, sz: .84 }), plum); d.add('chest', cloth(.136, .114, .16, Math.PI, .16, { y: .24, amp: 0, sz: .85 }), hide);
  d.add('chest', torus(.13, .013, 26).scale(1, 1.05, 1), hide, 0, .12, .004, FLAT - .1, S * .74, 0); for (let i = 0; i < 3; i++) { const x = S * (.056 - i * .044), y = .182 - i * .044; d.add('chest', box(.015, .048, .01), steel, x, y - .01, .115 - i * .003, 0, 0, -S * .78); d.add('chest', box(.019, .019, .013), dark, x + S * .012, y + .012, .117 - i * .003, 0, 0, -S * .78); }
  d.add('chest', torus(.072, .034).scale(1.18, 1, 1), teal, 0, .3, .006, FLAT - .12); d.add('chest', torus(.064, .024).scale(1.18, 1, 1), teal, 0, .335, .008, FLAT - .22);
  for (const [x, h, rx, rz] of [[S * .05, .56, .14, S * .16], [-S * .025, .46, .26, -S * .08]]) { const g = (o = {}) => cloth(.034, .07, h, Math.PI, 1.8, { amp: .009, n: 6, ...o }); d.add('cape', g(), teal, x, .02, -.06, rx, 0, rz); for (const [a, b] of [[.76, .81], [.86, .95]]) d.add('cape', g({ out: .004, t0: a, t1: b }), glow, x, .02, -.06, rx, 0, rz); }
  for (const [c, s] of [['l', S], ['r', -S]]) {
    d.add('ua' + c, lathe(UPARM, 1, 1, 16), suit); d.add('ua' + c, new THREE.SphereGeometry(.06, 16, 10, 0, 6.2832, 0, 1.6).scale(1, .9, 1.05), c === 'l' ? hide : plum, s * .006, 0, 0, 0, 0, s * .3); d.add('ua' + c, torus(.059, .006, 18), brass, s * .008, -.01, 0, FLAT, s * .3); d.add('ua' + c, torus(.043, .008, 16), hide, 0, -.13, 0, FLAT);
    d.add('fa' + c, lathe([[.03, .02], [0, .036], [-.1, .036], [-.2, .028]], 1, 1, 16), suit); d.add('fa' + c, lathe([[-.03, .037], [-.04, .044], [-.18, .036], [-.19, .03]], 1, 1, 16), wrap); d.add('fa' + c, cloth(.046, .041, .1, 0, 2.4, { y: -.06, amp: 0, sz: 1.05, out: .003 }), hide); hand(d, c, s, dark);
    legs(d, c, { pants: suit, hide, dark, cuff: wrap, brass, knee: hide }); d.add('th' + c, torus(.061, .008, 18), hide, 0, -.15, 0, FLAT); d.add('th' + c, box(.026, .1, .024), dark, s * .064, -.16, .01); d.add('th' + c, box(.014, .04, .014), steel, s * .066, -.095, .01);
  }
  for (const [a, w, h] of [[Math.PI - S * .4, 1.5, .4], [Math.PI + S * .75, 1.1, .32]]) hem(d, 'back', plum, brass, .108, .17, h, a, w, { y: .045, amp: .011, n: 8, cut: .25 }, { band: .016, side: .011 }); for (const s of [-1, 1]) hem(d, 'front', plum, brass, .108, .142, .2, s * 1.05, .75, { y: .045, amp: .005, n: 8, cut: .2 }, { band: .013, side: .01 });
}
function dressMage(d) { // 術行者：靛藍長袍、米色前襟、酒紅短斗篷、寬袖、魔導書
  const robe = paint(0x2a2a50, 0x5c5c98, 0xb0b0dc, { wr: .06 }), deep = paint(0x201c3c, 0x40406c, 0x7c7ca8), cream = paint(0xa07c68, 0xf0dcb8, 0xfffcec, { wr: .05 }), gold = paint(0x74442c, 0xd0a050, 0xfff0b4, { spec: .3 }), cape = paint(0x581c30, 0xa8444c, 0xf0a48c, { wr: .05 }), hide = paint(0x5c2c24, 0xa4643c, 0xecb880), dark = paint(0x2c1a24, 0x5c3c38, 0x9c705c), gem = paint(0x1c4c78, 0x48b0d8, 0xe8ffff, { spec: .5 }), page = paint(0x9a7a68, 0xf0e0b8, 0xfffff0, { pat: 1, ps: 60 }), skin = SKIN(), S = d.sg; neck(d);
  d.add('hips', lathe([[-.09, .08], [-.03, .108], [.05, .102], [.12, .09], [.16, .086]], 1.08, .84, 24), robe); belt(d, .075, .106, hide, gold); d.add('hips', torus(.109, .007).scale(1.06, .85, 1), gold, 0, .04, 0, FLAT);
  d.add('hips', box(.085, .11, .04), hide, S * .13, -.05, .04, 0, S * .9); d.add('hips', box(.09, .098, .026), page, S * .132, -.05, .042, 0, S * .9); d.add('hips', badge('drop', .022), gold, S * .146, -.05, .057, 0, S * .9); for (const [x, m] of [[-.078, gem], [-.108, cape]]) { d.add('hips', ball(.02, 1, 1.15, 1), m, S * x, -.0, .092 + (x + .078) * .8); d.add('hips', box(.013, .019, .013), gold, S * x, .028, .092 + (x + .078) * .8); }
  d.add('chest', lathe(TORSO, 1.08, .78, 24), robe); d.add('chest', cloth(.119, .098, .31, 0, .72, { y: .28, amp: 0, sz: .84 }), cream); for (const s of [-1, 1]) d.add('chest', cloth(.124, .101, .31, s * .4, .1, { y: .28, amp: 0, sz: .84 }), gold); for (let i = 0; i < 2; i++) d.add('chest', badge('drop', .013), gold, 0, .03 + i * .055, .088 + i * .01, -.15);
  hem(d, 'chest', cape, gold, .08, .188, .21, Math.PI, 5.1, { y: .315, amp: .011, n: 11, sz: .84 }, { band: .016, side: .012, line: .014 }); d.add('chest', lathe([[.28, .08], [.31, .074], [.345, .084], [.35, .076]], 1.1, .95, 24), cape); d.add('chest', torus(.083, .007).scale(1.1, .95, 1), gold, 0, .347, 0, FLAT); d.add('chest', badge('star', .038), gold, 0, .262, .095); d.add('chest', ball(.017), gem, 0, .262, .107); d.add('chest', badge('star', .042), gold, 0, .2, -.14, .4, Math.PI);
  for (const [c, s] of [['l', S], ['r', -S]]) {
    d.add('ua' + c, lathe([[.03, 0], [.02, .046], [-.08, .05], [-.2, .046], [-.24, .044]], 1, 1, 16), robe); d.add('fa' + c, lathe([[-.02, .036], [-.21, .027]]), cream); const w = [.045, .088, .195, 0, 6.2832], o = { y: .025, amp: .006, n: 6, sz: 1.05 }; d.add('fa' + c, cloth(...w, o), robe); d.add('fa' + c, cloth(...w, { ...o, out: .004, t0: .88 }), gold); d.add('fa' + c, cloth(...w, { ...o, out: -.005 }), deep); hand(d, c, s, skin); legs(d, c, { pants: deep, hide, dark, cuff: cream, brass: gold });
  }
  for (const [n, a, w] of [['back', Math.PI, 2.6], ['sidel', S * FLAT, 1.6], ['sider', -S * FLAT, 1.6]]) { hem(d, n, robe, gold, .106, .205, .66, a, w, { y: .06, amp: .015, n: 13, sz: .86 }, { band: .022, side: 0, line: .016 }); d.add(n, cloth(.106, .205, .65, a, w, { y: .06, amp: .015, n: 13, sz: .86, out: -.007 }), deep); }
  for (const s of [-1, 1]) hem(d, 'front', robe, gold, .106, .2, .64, s * .74, .95, { y: .06, amp: .012, n: 13, sz: .86 }, { band: .022, side: .011, line: .016 }); d.add('front', cloth(.1, .18, .58, 0, 1.2, { y: .06, amp: .008, n: 10, sz: .86 }), deep); hem(d, 'front', cream, gold, .111, .19, .52, 0, .5, { y: .05, amp: .005, n: 10, sz: .86, cut: .12 }, { band: .018, side: .011 }); for (const y of [-.12, -.22, -.32]) d.add('front', badge('drop', .016), cape, 0, y, .112 - y * .13, -.13);
}

/* ---------- 頭飾 ---------- */
const part = (G, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(tag(g), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); G.add(o); return o; };
const band = (r, h, t = .008) => lathe([[-h, r - .003], [-h * .8, r + t], [h * .8, r + t], [h, r - .003]], 1, 1.02, 32);
function noviceGoggles(h) { // 推到頭頂的護目鏡
  const G = new THREE.Group(), brass = paint(0x6c4028, 0xc89a50, 0xffeeb0, { spec: .3 }), dk = paint(0x3a2028, 0x6a4438, 0xac7c5c), lens = paint(0x245068, 0x64b0c0, 0xf0ffff, { spec: .7 }), r = HR * 1.2; part(G, band(r, .015), dk); for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * .05, .006, r * .97); g.rotation.set(-.2, s * .32, 0); part(g, new THREE.CylinderGeometry(.042, .045, .034, 20).rotateX(FLAT), brass); part(g, new THREE.CylinderGeometry(.03, .03, .04, 20).rotateX(FLAT), lens); G.add(g); } part(G, box(.026, .015, .02), brass, 0, .008, r * 1.06); G.position.set(0, .082, -.008); G.rotation.x = -.34; h.add(G);
}
function thiefBand(h) { // 青色頭巾和額前鐵片，後面打結垂兩條
  const t = paint(0x1c4450, 0x3c9490, 0xa4e0c8), st = paint(0x666278, 0xc4c0c4, 0xffffff, { spec: .3 }), G = new THREE.Group(), r = HR * 1.2; part(G, band(r, .021, .01), t); part(G, box(.085, .03, .01), st, 0, 0, r * 1.07, -.05); part(G, ball(.026), t, 0, -.005, -r * 1.06); for (const s of [-1, 1]) part(G, cloth(.015, .042, .25 + s * .03, Math.PI, 2.2, { amp: .006, n: 5 }), t, s * .024, -.005, -r * 1.03, .5 + s * .12, 0, s * .24); G.position.set(0, .06, -.006); G.rotation.x = -.2; h.add(G);
}
function mageHat(h, X = {}) { // X = 換裝用的顏色和裝飾。大尖帽：金邊、皮帶扣、羽毛、彎帽尖掛星星
  const m = paint(0x2a2a50, 0x5c5c98, 0xb0b0dc, { wr: .07 }), red = paint(0x581c30, 0xa8444c, 0xf0a48c), g = paint(0x74442c, 0xd0a050, 0xfff0b4, { spec: .3 }), f = paint(0x907c80, 0xf0e4d8, 0xffffff, { pat: 1, ps: 40 }), G = new THREE.Group(), $m = X.m || m, $r = X.red || red, $g = X.g || g;
  const br = lathe([[-.014, .2], [-.03, .33], [-.02, .42], [-.004, .425], [.012, .33], [.03, .22]], 1, 1, 36), p = br.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + (r / .42) ** 3 * .035 * Math.cos(Math.atan2(p.getX(i), p.getZ(i)) * 2 + Math.PI)); } br.computeVertexNormals(); part(G, br, $m); const e = new THREE.TorusGeometry(.42, .012, 7, 48).rotateX(FLAT), q = e.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - .012 + .035 * Math.cos(Math.atan2(q.getX(i), q.getZ(i)) * 2 + Math.PI)); part(G, e, $g);
  part(G, lathe([[0, .262], [.1, .22], [.2, .155], [.28, .1]], 1, 1, 26), $m); part(G, lathe([[.005, .264], [.01, .272], [.07, .252], [.075, .24]], 1, 1, 30), $r); part(G, torus(.256, .009, 36), $g, 0, .076, 0, FLAT); if (!X.plain) { part(G, box(.085, .075, .018), $g, 0, .042, .264, -.35); part(G, box(.045, .038, .022), $r, 0, .042, .267, -.35); }
  const t = part(G, lathe([[-.02, .104], [.1, .07], [.26, .012]], 1, 1, 18), $m, 0, .28, 0, -.7, 0, .25); if (!X.plain) part(t, badge('star', .05), $g, 0, .29, -.005); if (!X.plain) { const fe = part(G, new THREE.SphereGeometry(.05, 12, 14).scale(.28, 2.9, 1), f, -.255, .15, -.05, -.65, 0, .35); part(fe, box(.01, .28, .012), $g, -.012, 0, 0); } X.deco?.(G); G.scale.setScalar(.76); G.position.set(0, .1, -.014); G.rotation.x = -.24; h.add(G);
}

/* ---------- 武器 ---------- */
const EDGE = () => paint(0x6c6878, 0xc8c4c4, 0xfffdf4, { spec: .2 }), HILT = () => paint(0x5c3428, 0xb48448, 0xfce4a0, { spec: .3 });
function blade(G, len, w, y0, m) { const s = new THREE.Shape(); [[-w, y0], [-w * .92, len * .82], [0, len], [w * .92, len * .82], [w, y0]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); part(G, new THREE.ExtrudeGeometry(s, { depth: .012, bevelSize: .012, bevelThickness: .018, bevelSegments: 1 }).translate(0, 0, -.006), m); }
function mkSword() { // 細長劍：暖灰劍身、褐色護手
  const G = new THREE.Group(), gd = HILT(); blade(G, .98, .032, .07, EDGE()); part(G, box(.01, .6, .046), paint(0x5c5866, 0x98929c, 0xd0ccca), 0, .42); part(G, box(.17, .026, .04), gd, 0, .06); for (const k of [-1, 1]) part(G, ball(.02), gd, k * .085, .066); part(G, new THREE.CylinderGeometry(.015, .015, .15, 10), paint(0x40202a, 0x8a5040, 0xc88c6c, { pat: 1, ps: 36 }), 0, -.02); part(G, ball(.025), gd, 0, -.1); return G;
}
function mkBlade(len, w, guard, grip) { // 短劍、匕首：握柄在原點，刀尖朝 +Y
  const G = new THREE.Group(), gd = HILT(); blade(G, len, w, .05, EDGE()); part(G, box(.01, len * .55, .046), paint(0x5c5866, 0x98929c, 0xd0ccca), 0, len * .42); part(G, box(guard, .024, .04), gd, 0, .045); for (const k of [-1, 1]) part(G, ball(.016), gd, k * guard / 2, .05); part(G, new THREE.CylinderGeometry(.015, .015, .1, 10), grip, 0, 0); part(G, ball(.021), gd, 0, -.055); return G;
}
function mkStaff() { // 法杖：手握在中段，彎月托著水晶，兩側小翼
  const G = new THREE.Group(), wood = paint(0x4c2c2c, 0x94603f, 0xdcac78, { pat: 1, ps: 9 }), gold = HILT(), gem = paint(0x1c4c88, 0x48b0d8, 0xf0ffff, { spec: .5 }); part(G, new THREE.CylinderGeometry(.02, .016, 1.3, 10), wood, 0, .02); part(G, new THREE.CylinderGeometry(.023, .023, .14, 10), paint(0x581c30, 0xa8444c, 0xf0a48c, { pat: 1, ps: 34 }), 0, 0); for (const y of [-.08, .08, .52]) part(G, torus(.024, .008, 14), gold, 0, y, 0, FLAT);
  part(G, new THREE.TorusGeometry(.092, .018, 8, 26, 4.7).rotateZ(-.78), gold, 0, .76); for (const s of [-1, 1]) part(G, new THREE.ConeGeometry(.02, .11, 8).scale(1, 1, .6), gold, s * .07, .64, 0, 0, 0, -s * 1.1); part(G, new THREE.CylinderGeometry(.036, .022, .06, 12), gold, 0, .65); part(G, new THREE.OctahedronGeometry(.056, 0).scale(1, 1.4, 1), gem, 0, .76); part(G, ball(.026), gold, 0, -.62); part(G, new THREE.ConeGeometry(.017, .06, 8), gold, 0, -.66, 0, Math.PI); return G;
}

const load = n => new GLTFLoader().loadAsync(`/assets-src/stripped/${n}.glb`);
const showOnly = (all, on, occ = []) => { for (const m of all) { m.visible = on.includes(m) || occ.includes(m); m.material = occ.includes(m) ? mask : m.userData.mat; } };

const rigOf = async (file, clipFile = file) => { const g = await load(file), c = clipFile === file ? g : await load(clipFile); g.scene.traverse(o => { if (o.isMesh) o.visible = false; }); return { src: g.scene, clips: Object.fromEntries(c.animations.map(a => [a.name, a])), mix: new THREE.AnimationMixer(g.scene) }; };

function preview(id, body, hd, wpn) { // 把三層疊起來直接畫在網頁上
  const z = 3, by = s => Object.fromEntries(s.cells.map(c => [c.id, c])), H = by(hd), W = by(wpn), rows = Object.entries(body.meta.anims).flatMap(([n, a]) => (a.hit ? [0, a.hit] : [0]).map(i => [n, i])), cv = document.createElement('canvas'), g = cv.getContext('2d'), w = 170, h = 200; cv.width = w * 8; cv.height = h * rows.length; cv.id = id; cv.style.width = w * 8 * z + 'px';
  const t = document.createElement('canvas'); t.width = t.height = CELL; const tg = t.getContext('2d'), draw = (d, x, y) => { if (!d) return; tg.clearRect(0, 0, CELL, CELL); if (d.w) tg.putImageData(new ImageData(d.d, d.w, d.h), d.x0, d.y0); g.drawImage(t, x, y); };
  rows.forEach(([n, i], r) => { for (let q = 0; q < 8; q++) { const k = `${n}/${q}/${i}`, x = q * w + w / 2 - AX, y = r * h + h - 30 - AY, o = body.meta.head[k]; g.save(); g.beginPath(); g.rect(q * w, r * h, w, h); g.clip(); draw(body.cells.find(c => c.id === k), x, y); n === 'dead' ? draw(H[k], x, y) : draw(H[`${n === 'hurt' ? 'hurt' : 'idle'}/${q}/0`], x + o[0], y + o[1]); draw(W[k], x, y); g.restore(); } }); document.getElementById('view').append(cv); return id;
}

/* ---------- 每個職業要輸出的動作（職業名稱同 js/jobs.js） ---------- */
const cut = (c, a) => ({ c, t: a });
const JOBS = {
  hero: { dress: dressHero, right: ['2H_Sword', mkSword], anims: h => ({ idle: h.loop('2H_Melee_Idle', 6), run: h.loop('Running_A', 8), atk1: h.hit('2H_Melee_Attack_Slice', .06, -3, 3), atk2: h.hit('1H_Melee_Attack_Slice_Horizontal', .06, -3, 3), atk3: h.hit('1H_Melee_Attack_Slice_Diagonal', .06, -3, 3), atk4: h.hit('2H_Melee_Attack_Chop', .075, -4, 3), spin: h.loop('2H_Melee_Attack_Spinning', 8), dash: cut('2H_Melee_Attack_Stab', [.02, .1, .2, .34]) }) },
  novice: { dress: dressNovice, hat: noviceGoggles, right: ['1H_Sword', () => mkBlade(.58, .028, .13, paint(0x5c2c24, 0xac6a40, 0xf0c088))], anims: h => ({ idle: h.loop('Idle', 6), run: h.loop('Running_A', 8), atk1: h.hit('1H_Melee_Attack_Slice_Diagonal', .06, -3, 3), atk2: h.hit('1H_Melee_Attack_Slice_Horizontal', .06, -3, 3) }) },
  thief: { dress: dressThief, hat: thiefBand, right: ['1H_Sword', () => mkBlade(.44, .03, .11, paint(0x1c4450, 0x3c9490, 0xa4e0c8, { pat: 1, ps: 40 }))], left: ['1H_Sword_Offhand', () => mkBlade(.44, .03, .11, paint(0x1c4450, 0x3c9490, 0xa4e0c8, { pat: 1, ps: 40 }))], anims: h => ({ idle: h.loop('Idle', 6), run: h.loop('Running_B', 8), atk1: h.hit('1H_Melee_Attack_Slice_Diagonal', .06, -3, 3), atk2: h.hit('Dualwield_Melee_Attack_Slice', .06, -3, 3), atk3: h.hit('1H_Melee_Attack_Stab', .06, -3, 3), atk4: h.hit('Dualwield_Melee_Attack_Chop', .07, -4, 3), spin: h.loop('2H_Melee_Attack_Spinning', 8), dash: cut('Dualwield_Melee_Attack_Stab', [.08, .2, .32, .45]) }) },
  mage: { upright: ['Idle', 'Running_A', 'Hit_A'], dress: dressMage, hat: mageHat, right: ['1H_Sword', mkStaff], anims: h => ({ idle: h.loop('Idle', 6), run: h.loop('Running_A', 8), atk1: { ...cut('Spellcast_Shoot', h.span('Spellcast_Shoot', 7, 0, .8)), hit: 3 }, atk4: { ...cut('Spellcast_Raise', h.span('Spellcast_Raise', 8, .05, .75)), hit: 4 } }) },
};
for (const j in JOBS2) JOBS[j] = { ...JOBS[JOBS2[j]], as: JOBS2[j] }; // 二轉：身體、動作和一轉一樣，只輸出二轉套裝（?only=blade&gear=dawn）
const GEAR = new URLSearchParams(location.search).get('gear')?.split(','); // ?gear=stone,wolf 只輸出這幾套裝備的圖層
const kitOf = sg => ({ paint, lathe, torus, ball, box, cloth, part, blade, badge, tag, makeHead, mageHat, HR, FLAT, sg }), STYLE = { hero: 'war', novice: 'war', thief: 'thief', mage: 'mage' };
function dressGear(id, d, arms, hold, headPid) { // 每一件裝備自己一組，畫的時候才打開
  const kit = { ...kitOf(d.sg), makeHead: hat => { const p = PID; PID = headPid; const h = makeHead(hat); PID = Math.max(p, PID); return h; } }, A1 = gearArt(kit), two = JOBS2[id], A = two ? gearArt2(kit, A1.H) : A1, out = [], mk = (kind, set, name, roots) => { const sheet = new Sheet(name, kind === 'head' ? 72 : kind === 'weapon' ? 32 : 48); sheet.gear = true; sheet.extra = kind === 'cloak' ? { top: '' } : {}; out.push({ kind, set, roots, sheet }); };
  for (const set of GEAR) {
    for (const kind of ['cloak', 'armor', 'shoes']) { if (set === 'travel' && kind !== 'cloak') continue; const G = {}; A[kind]((bone, g, m, ...r) => { G[bone] ??= new THREE.Group(); d.b[bone].add(G[bone]); const o = part(G[bone], g, m, ...r.slice(0, 6)); if (r[6]) o.rotation.order = r[6]; return o; }, set, id); mk(kind, set, `${kind}_${set}_${id}`, Object.values(G)); }
    if (set !== 'travel') mk('weapon', set, `weapon_${set}_${id}`, [...arms.map((a, i) => { const g = new THREE.Group(); A.weapon(g, set, id, i); a.o.add(g); return g; }), ...(id === 'guard' ? [shieldOn(d, A, set)] : [])]);
    if (two) { const h = A.head(set, id); hold.add(h); mk('head', set, `head_${set}_${id}`, [h]); } else if (id === 'hero' || (id !== 'novice' && set !== 'travel')) { const h = A.head(set, STYLE[id]); hold.add(h); mk('head', set, `head_${set}_${STYLE[id]}`, [h]); }
  } return out;
}
const shieldOn = (d, A, set) => { const g = new THREE.Group(); A.shield(g, set); g.position.set(d.sg * .075, -.12, .02); g.rotation.set(.1, d.sg * 1.15, 0); d.b.fal.add(g); return g; }; // 盾掛在左前臂外側
const BACK = [3, 4, 5]; // 背對鏡頭的方向，披風蓋在最外面（同 js/sprites.js）
function previewGear(id, body, hd, wpn, gear) {
  const by = s => Object.fromEntries(s.cells.map(c => [c.id, c])), B = by(body), H = by(hd), W = by(wpn), rows = GEAR.flatMap(set => Object.entries(body.meta.anims).flatMap(([n, a]) => (a.hit ? [0, a.hit] : n === 'run' ? [2] : [a.n - 1]).map(i => [set, n, i]))), cv = document.createElement('canvas'), g = cv.getContext('2d'), w = 190, h = 210; cv.width = w * 8; cv.height = h * rows.length; cv.id = id; const L = {}; for (const v of gear) (L[v.set] ??= {})[v.kind] = { ...by(v.sheet), top: v.sheet.extra.top }; const keys = body.cells.map(c => c.id), t = document.createElement('canvas'); t.width = t.height = CELL; const tg = t.getContext('2d');
  rows.forEach(([set, n, i], r) => { for (let q = 0; q < 8; q++) { const k = `${n}/${q}/${i}`, x = q * w + w / 2 - AX, y = r * h + h - 34 - AY, o = body.meta.head[k], S = L[set], hk = n === 'dead' ? k : `${n === 'hurt' ? 'hurt' : 'idle'}/${q}/0`, dx = n === 'dead' ? [0, 0] : o, draw = (d, a = 0, b = 0) => { if (!d?.w) return; tg.clearRect(0, 0, CELL, CELL); tg.putImageData(new ImageData(d.d, d.w, d.h), d.x0, d.y0); g.drawImage(t, x + a, y + b); }, hh = () => draw((S.head || H)[hk], ...dx), ww = () => draw((S.weapon || W)[k]), top = S.cloak.top[keys.indexOf(k)] === '1'; g.save(); g.beginPath(); g.rect(q * w, r * h, w, h); g.clip(); draw(B[k]); draw(S.shoes?.[k]); if (BACK.includes(q)) { draw(S.armor?.[k]); if (!top) ww(); draw(S.cloak[k]); hh(); if (top) ww(); } else { draw(S.cloak[k]); draw(S.armor?.[k]); hh(); ww(); } g.restore(); } }); document.getElementById('view').append(cv); return id;
}
// ?icons=1：裝備頁的小圖。每一欄一套、每一列一種（順序同 js/gear.js 的 ICON_ROWS）
const ICON = 72, ICON_ROWS = ['weapon/novice', 'weapon/hero', 'weapon/thief', 'weapon/mage', 'head/novice', 'head/hero', 'head/thief', 'head/mage', 'armor/hero', 'armor/thief', 'armor/mage', 'cloak/hero', 'shoes/hero', 'charm/exp', 'charm/mat', 'charm/heal'];
const ICON_JOBS2 = Object.keys(JOBS2), ICON_ROWS2 = ['weapon', 'head', 'armor', 'cloak', 'shoes', 'charm/exp', 'charm/mat', 'charm/heal']; // ?icons=2：二轉套裝的小圖，每一欄是「套裝 × 職業」（順序同 js/gear.js 的 ICON2）
async function bakeIcons(second) {
  const { src } = await rigOf('Knight'), d = new Doll(src), A1 = gearArt(kitOf(d.sg)), A = second ? gearArt2(kitOf(d.sg), A1.H) : A1, ROWS = second ? ICON_ROWS2 : ICON_ROWS, COLS = second ? SETS2.flatMap(s => ICON_JOBS2.map(j => [s, j])) : GEAR_SETS.map(s => [s]), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = ICON * COLS.length; cv.height = ICON * ROWS.length; d.solve({ stand: 0 });
  const view = (yaw, pitch) => { cam.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(20); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); };
  for (const [r, row] of ROWS.entries()) for (const [c, [set, wearer]] of COLS.entries()) {
    log(`${row} ${set}`); const [kind, sort] = row.split('/'), who = kind === 'charm' ? sort : wearer || sort, first = JOBS2[who] || who, root = new THREE.Group(), old = set === 'travel'; let yaw = .35, pitch = .2, tilt = 0;
    const doll = f => { f((bone, geo, m, ...a) => { if (kind === 'armor' && /^fa/.test(bone)) return part(new THREE.Group(), geo, m); const b = new THREE.Group(); b.position.copy(d.b[bone].position); b.quaternion.copy(d.b[bone].quaternion); b.scale.copy(d.b[bone].scale); if (kind === 'armor' && /^(hips|front|side|back)/.test(bone)) b.position.y += first === 'mage' ? 0 : .045; /* 裡面沒有衣服，腰的部分往上收 */ root.add(b); const o = part(b, geo, m, ...a.slice(0, 6)); if (a[6]) o.rotation.order = a[6]; return o; }, set, who); };
    if (kind === 'weapon') { const one = (G, i) => old ? G.add(JOBS[who].right[1]()) : A.weapon(G, set, who, i); yaw = .3; pitch = 0; if (who === 'scholar') { const G = new THREE.Group(); one(G); root.add(G); yaw = .25; pitch = .1; } else if (who === 'guard') { const G = new THREE.Group(); one(G); G.position.set(-.02, -.42, -.12); G.rotation.z = -.5; G.scale.set(1.3, 1.25, 1.2); root.add(G); const H = new THREE.Group(); A.shield(H, set); H.position.set(.1, .0, .05); root.add(H); } else if (first === 'thief') for (const s of [-1, 1]) { const G = new THREE.Group(); one(G, s > 0 ? 1 : 0); G.position.set(-s * .15, -.18, s * .04); G.rotation.z = -s * .62; root.add(G); } else { const G = new THREE.Group(); one(G); root.add(G); tilt = first === 'mage' ? -.6 : -.78; G.rotation.y = .1; } if (first !== 'thief' && !['scholar', 'guard'].includes(who)) root.children[0].scale.set(who === 'novice' ? 1.25 : 1.7, 1, 1.6); }
    if (kind === 'head') { let h; if (old && who !== 'hero') { h = makeHead(true); JOBS[who].hat(h); } else h = A.head(set, second ? who : STYLE[who]); h.children.slice(0, 2).forEach(o => o.removeFromParent()); root.add(h); pitch = .3; yaw = .45; }
    if (kind === 'charm') A1.charm(root, second ? A.P[set][wearer] : set, who); if (kind === 'armor') { doll(A.armor); if (first === 'mage') doll(add => { const M = second ? A.P[set][who] : A.P[set]; add('chest', lathe(TORSO, 1.08, .78, 24), M.b); add('hips', cloth(.105, .19, .5, 0, 6.2832, { y: .16, amp: .012, n: 12, sz: .86 }), M.b); add('hips', cloth(.105, .19, .5, 0, 6.2832, { y: .16, amp: .012, n: 12, sz: .86, out: .004, t0: .94 }), M.t); }); } if (kind === 'shoes') { doll(A.shoes); yaw = .75; pitch = .4; } if (kind === 'cloak') { doll(A.cloak); yaw = Math.PI + .5; }
    scene.add(root); view(yaw, pitch); const box3 = () => { root.updateMatrixWorld(true); let a = 1e9, b = -1e9, e = 1e9, f = -1e9; const v = V(0, 0, 0); root.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).project(cam); const x = (v.x * .5 + .5) * CELL, y = (-v.y * .5 + .5) * CELL; a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, y); f = Math.max(f, y); } }); return [a, b, e, f]; };
    if (tilt) root.rotation.z = tilt; let [x0, x1, y0, y1] = box3(); root.scale.setScalar((ICON - 6) / Math.max(x1 - x0, y1 - y0)); [x0, x1, y0, y1] = box3(); const ox = Math.round((x0 + x1) / 2 - ICON / 2), oy = Math.round((y0 + y1) / 2 - ICON / 2), all = []; root.traverse(o => o.isMesh && all.push(o)); const o = outline(shot(), .3).map((v, i) => i % 4 === 3 ? v : v & 240 | 8); if (ox < 0 || oy < 0 || ox + ICON > CELL || oy + ICON > CELL) console.error('超出畫面', row, set, ox, oy);
    g.putImageData(new ImageData(o, CELL, CELL), c * ICON - ox, r * ICON - oy, ox, oy, ICON, ICON); root.removeFromParent(); await new Promise(q => setTimeout(q));
  }
  document.getElementById('view').append(cv); const b = await new Promise(q => cv.toBlob(q, 'image/webp', 1)); if (!(await fetch(`/save/gear/icons${second ? 2 : ''}.webp`, { method: 'POST', body: b })).ok) throw Error('存檔失敗'); return [`icons ${b.size / 1024 | 0}KB`];
}
async function bakeHero(id = 'hero') {
  const J = JOBS[id], quick = new URLSearchParams(location.search).get('quick'); // ?quick=idle,atk1 只在網頁上預覽，不存檔
  const { src, clips, mix } = await rigOf('Knight'), d = new Doll(src); J.dress(d); scene.add(d.root); let act;
  // 武器跟著原本模型的武器節點轉；左右手各一把
  const arms = [['r', J.right], ['l', J.left]].filter(a => a[1]).map(([side, [node, make]]) => { const o = make(), old = src.getObjectByName(node), bb = new THREE.Box3().setFromBufferAttribute(old.geometry.attributes.position); scene.add(o); return { o, side, old, flip: Math.abs(bb.min.y) > bb.max.y }; }), sword = arms[0].o;
  const place = (a, p) => { a.o.position.copy(p); a.old.getWorldQuaternion(a.o.quaternion); if (a.flip) a.o.rotateZ(Math.PI); if (J.upright?.includes(act.getClip().name)) a.o.quaternion.copy(d.b.chest.quaternion).multiply(Q().setFromEuler(new THREE.Euler(-.1, 0, d.sg * .03))); a.o.updateMatrixWorld(true); }; // upright：平常把法杖直立拿著
  const pose = (n, t, dead = false, wind = 0, stand = null) => { if (!act || act.getClip().name !== n) { mix.stopAllAction(); act = mix.clipAction(clips[n]); act.play(); } act.time = Math.max(0, Math.min(t, clips[n].duration - .001)); mix.update(0); src.updateMatrixWorld(true); d.solve({ dead, wind, stand, calm: J.upright ? .25 : .45, grip: stand === null && n.startsWith('2H') && (J.as || id) === 'hero' ? w => { place(arms[0], w); return sword.localToWorld(V(0, -.13, 0)); } : null }); for (const a of arms) place(a, V(0, -.035, 0).applyQuaternion(d.b['ha' + a.side].quaternion).add(d.J['w' + a.side])); if (stand !== null && !J.upright) for (const a of arms) { a.o.quaternion.setFromUnitVectors(V(0, 1, 0), V((a.side === 'r' ? -1 : 1) * d.sg * .2, -.78, -.6).normalize()); a.o.updateMatrixWorld(true); } };
  const headPid = PID, head = makeHead((J.as || id) === 'mage'), hold = new THREE.Group(); J.hat?.(head); hold.add(head); scene.add(hold);
  const gear = GEAR ? dressGear(id, d, arms, hold, headPid) : []; scene.updateMatrixWorld(true);
  const all = []; scene.traverse(o => { if (o.isMesh) { o.userData.mat = o.material; o.frustumCulled = false; all.push(o); } }); const inside = p => all.filter(m => { let q = m; while (q) { if (q === p) return true; q = q.parent; } }), HM = inside(head), GM = new Set(gear.flatMap(v => v.on = v.roots.flatMap(inside))), WM = arms.flatMap(a => inside(a.o)).filter(m => !GM.has(m)), BM = all.filter(m => !HM.includes(m) && !WM.includes(m) && !GM.has(m)), HO = HR * .95 + .05;
  const peak = n => { let best = 0, bt = 0, p = null; const L = clips[n].duration; for (let i = 0; i <= 90; i++) { pose(n, L * i / 90); const q = sword.localToWorld(V(0, 1, 0)); if (p && q.distanceTo(p) > best) { best = q.distanceTo(p); bt = L * i / 90; } p = q; } return bt; };
  const h = { span: (c, n, a, b) => Array.from({ length: n }, (_, i) => clips[c].duration * (a + (b - a) * i / (n - 1))), loop: (c, n) => ({ c, t: Array.from({ length: n }, (_, i) => clips[c].duration * i / n), loop: true }), hit: (c, dt, a, z) => { const p = peak(c); return { c, t: Array.from({ length: z - a + 1 }, (_, i) => p + (i + a) * dt + (i + a > 0 ? dt * .5 : 0)), hit: -a }; } };
  const A = { ...J.anims(h), hurt: { c: 'Hit_A', t: [.08, .2, .4] }, dead: { c: 'Death_A', t: [.05, .2, .35, .5, .65, .79] } };
  const body = new Sheet(id + '_body', 128), wpn = new Sheet(id === 'hero' ? 'hero_sword' : id + '_weapon', 32), hd = new Sheet(id + '_head', 72); body.meta.head = {};
  hold.rotation.set(-.12, 0, 0); hold.updateMatrixWorld(true); for (const v of gear) if (v.kind === 'head') { showOnly(all, v.on); for (const mood of ['idle', 'hurt']) for (let q = 0; q < 8; q++) { setDir(q); const o = outline(shot()); face(o, head, mood); v.sheet.add(`${mood}/${q}/0`, o); } }
  showOnly(all, HM); if (!GEAR || quick) { for (const mood of ['idle', 'hurt']) for (let q = 0; q < 8; q++) { setDir(q); const o = outline(shot()); face(o, head, mood); hd.add(`${mood}/${q}/0`, o); } hd.meta.anims = { idle: { n: 1 }, hurt: { n: 1 } }; }
  for (const [name, a] of Object.entries(A)) { if (quick && !quick.split(',').includes(name)) continue; log(id + ' ' + name); body.meta.anims[name] = { n: a.t.length, hit: a.hit, loop: a.loop }; const dead = name === 'dead';
    for (let i = 0; i < a.t.length; i++) { pose(a.c, a.t[i], dead, name === 'run' ? .45 + Math.sin(i * 1.57) * .1 : name === 'dash' ? .7 : a.loop ? .05 + Math.sin(i / a.t.length * 6.2832) * .05 : dead ? 0 : .22, name === 'idle' ? i / a.t.length : null); if (dead) d.b.head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.65 * Math.min(1, i / 2), 0, 0))); /* 倒下時收下巴，才看得到臉 */ const hp = V(0, HO, 0).applyQuaternion(d.b.head.quaternion).add(d.J.neck); hold.position.copy(hp); hold.quaternion.copy(d.b.head.quaternion); hold.updateMatrixWorld(true);
      for (let q = 0; q < 8; q++) { setDir(q); const k = `${name}/${q}/${i}`, c = proj(hp); body.meta.head[k] = [c[0] - AX, c[1] - AY]; if (GEAR) { // 只畫裝備：被身體擋住的地方先挖掉，遊戲裡直接疊在身體上
        for (const v of gear) { if (v.kind === 'head') { if (dead) { showOnly(all, v.on); const o = outline(shot()); face(o, head, 'hurt'); v.sheet.add(k, o); } continue; } showOnly(all, v.on, v.kind === 'weapon' ? [...BM, ...HM] : v.kind === 'cloak' ? BM.filter(m => m.parent !== d.b.cape) : BM); v.sheet.add(k, outline(shot(), v.kind === 'weapon' ? .42 : .3)); if (v.kind === 'cloak') { const u = cam.getWorldDirection(V(0, 0, 0)).negate(); v.sheet.extra.top += sword.localToWorld(V(0, .4, 0)).sub(d.J.chest).dot(u) > .38 ? 1 : 0; } }
        if (!quick) continue; }
        showOnly(all, BM); body.add(k, outline(shot())); showOnly(all, WM, [...BM, ...HM]); wpn.add(k, outline(shot(), .42)); if (dead) { showOnly(all, HM); const o = outline(shot()); face(o, head, 'hurt', J.masked); hd.add(k, o); } } await new Promise(r => setTimeout(r)); } }
  scene.remove(d.root, hold, ...arms.map(a => a.o)); const out = []; if (GEAR) { if (quick) return [previewGear(id, body, hd, wpn, gear)]; for (const v of gear) out.push(await v.sheet.save()); return out; } if (quick) return [preview(id, body, hd, wpn)]; for (const s of [body, wpn, hd]) out.push(await s.save()); return out;
}

try {
  const only = (new URLSearchParams(location.search).get('only') || Object.keys(JOBS).filter(j => !JOBS[j].as).join()).split(','), out = [];
  const icons = new URLSearchParams(location.search).get('icons'); if (icons) out.push(...await bakeIcons(icons === '2')); else for (const j of only) if (JOBS[j]) out.push(...await bakeHero(j));
  log('完成：' + out.join('　'));
} catch (e) { log('錯誤：' + e.message); console.error(e); }
