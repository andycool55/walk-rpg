// 四個職業的角色圖（旅人、劍行者、影行者、術行者）：把動作輸出成 8 方向點陣圖。怪物在 bake2.js。
// 身體 / 頭 / 武器分成不同圖層，之後可以單獨換裝（紙娃娃）。服裝、頭髮、武器全部原創。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
let SHARP = false; // true = 俐落畫法：平面打光、三階硬邊色塊、深色描邊（劍行者新版）
const paint = (d, m, l, o = {}) => SHARP ? cel(d, m, l, o) : soft(d, m, l, o);
const soft = (d, m, l, { wr = 0, spec = 0, streak = 0, pat = 0, ps = 20 } = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { d: { value: hex(d) }, m: { value: hex(m) }, l: { value: hex(l) }, wr: { value: wr }, spec: { value: spec }, streak: { value: streak }, pat: { value: pat }, ps: { value: ps } }, vertexShader: `varying vec3 vN, vP; attribute float tt; varying float vT; attribute float pid; varying float vI; void main(){ vN = normalMatrix * normal; vP = position; vT = tt; vI = pid; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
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

// facet = 1 每個面一個顏色（金屬、頭髮），0 = 照圓滑表面打光（皮膚）；gloss = 金屬的反光條；band = 頭髮的光圈
const cel = (d, m, l, { facet = 1, gloss = 0, band = 0 } = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { d: { value: hex(d) }, m: { value: hex(m) }, l: { value: hex(l) }, facet: { value: facet }, gloss: { value: gloss }, band: { value: band } }, vertexShader: `varying vec3 vN, vW; attribute float tt; varying float vT; attribute float pid; varying float vI; void main(){ vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vW = p.xyz; vT = tt; vI = pid; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform vec3 d, m, l; uniform float facet, gloss, band; varying vec3 vN, vW; varying float vT, vI;
  void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 f = normalize(cross(dFdx(vW), dFdy(vW))); if (f.z < 0.) f = -f; n = normalize(mix(n, f, facet)); float k = dot(n, normalize(vec3(-.45, .56, .7)));
    if (gloss > 0.) { float g = dot(n, normalize(vec3(-.3, .1, .95))); k += gloss * (step(.93, g) * .55 - step(.62, g) * step(g, .78) * .3); }
    if (band > 0.) k += band * (step(.2, vT) * step(vT, .36) * .5 - step(.72, vT) * .35);
    if (!gl_FrontFacing) k -= .5; vec3 c = k < -.3 ? d * .75 : k < .16 ? d : k < .7 ? m : k < .9 ? mix(m, l, .55) : l; gl_FragColor = vec4(c, 1.); }` });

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
    if (SHARP && n) { let bc = 0, bk = 0; for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) { const k = ((W - 1 - (y * SS + j)) * W + x * SS + i) * 4; if (buf[k + 3] < 128 || (id && buf2[k] !== id)) continue; let q = 0; for (let v = 0; v < SS; v++) for (let u = 0; u < SS; u++) { const p = ((W - 1 - (y * SS + v)) * W + x * SS + u) * 4; if (buf[p] === buf[k] && buf[p + 1] === buf[k + 1] && buf[p + 2] === buf[k + 2]) q++; } if (q > bc) { bc = q; bk = k; } } r = buf[bk] * n; g = buf[bk + 1] * n; b = buf[bk + 2] * n; } // 取最多的顏色，不混色，邊緣才利
    if (a >= SS * SS * .45 && n) { const k = (y * CELL + x) * 4; o[k] = r / n; o[k + 1] = g / n; o[k + 2] = b / n; o[k + 3] = 255; I[k / 4] = id; Z[k / 4] = (buf2[c + 1] + buf2[c + 2] / 255) / 255 * 12; }
  }
  // 接觸陰影：左上方有更靠近鏡頭的部位，就在底下壓一層暗色（下巴、肩甲、手臂、披風邊緣）
  for (let y = 6; y < CELL; y++) for (let x = 3; x < CELL; x++) { const q = y * CELL + x; if (!I[q]) continue; let e = 0; for (const [i, j, w] of [[0, 2, 1], [1, 3, 1], [2, 5, .55]]) { const p = q - i - j * CELL, z = Z[q] - Z[p]; if (I[p] && I[p] !== I[q] && z > .018 && z < .4) e = Math.max(e, w); } if (e) { const k = q * 4, f = 1 - (SHARP ? .36 : .3) * e; o[k] *= f; o[k + 1] *= f * .97; o[k + 2] = o[k + 2] * f + 8 * e; } }
  const s = o.slice(); for (let y = 1; y < CELL - 1; y++) for (let x = 1; x < CELL - 1; x++) { const q = y * CELL + x; if (!I[q]) continue; let e = 0; for (const p of [q - 1, q + 1, q - CELL, q + CELL]) if (I[p] && I[p] !== I[q] && Z[q] - Z[p] > .012) e = Math.max(e, Z[q] - Z[p] > .05 ? 1 : .55); if (e) { const k = q * 4, f = 1 - (SHARP ? .72 : .5) * e; o[k] = s[k] * f + 10 * e; o[k + 1] = s[k + 1] * f; o[k + 2] = s[k + 2] * f + 12 * e; } }
  return o;
}
function outline(d, dark = .3) { if (SHARP) dark *= .5;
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
  constructor(name, colors) { this.name = name; this.colors = colors; this.cells = []; this.meta = { ppu: PPU, anims: {} }; }
  add(id, d) { this.cells.push({ id, d }); }
  async save() {
    // 限色（k-means），讓整張圖像手工調色盤
    let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, S = []; for (const c of this.cells) for (let k = 0; k < c.d.length; k += 4) if (c.d[k + 3] && rnd() < .12) S.push([c.d[k], c.d[k + 1], c.d[k + 2]]);
    const P = [S[0].slice()]; while (P.length < this.colors) { let bd = -1, bs; for (let i = 0; i < 700; i++) { const s = S[rnd() * S.length | 0]; let m = 1e9; for (const p of P) m = Math.min(m, (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 * 1.5 + (p[2] - s[2]) ** 2); if (m > bd) { bd = m; bs = s; } } P.push(bs.slice()); }
    const near = (r, g, b) => { let m = 1e9, j = 0; for (let i = 0; i < P.length; i++) { const p = P[i], e = (p[0] - r) ** 2 + (p[1] - g) ** 2 * 1.5 + (p[2] - b) ** 2; if (e < m) { m = e; j = i; } } return j; };
    for (let it = 0; it < 7; it++) { const A = P.map(() => [0, 0, 0, 0]); for (let i = 0; i < S.length; i += 3) { const s = S[i], a = A[near(...s)]; a[0] += s[0]; a[1] += s[1]; a[2] += s[2]; a[3]++; } A.forEach((a, i) => { if (a[3]) P[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; }); }
    // 裁掉空白後排進一張大圖
    const R = this.cells.map(c => { let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1; for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (c.d[(y * CELL + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return x1 < 0 ? { c, w: 0, h: 0, x0: 0, y0: 0 } : { c, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; });
    const W = 2048; let x = 1, y = 1, sh = 0; for (const r of [...R].sort((a, b) => b.h - a.h)) { if (x + r.w + 1 > W) { x = 1; y += sh + 1; sh = 0; } r.x = x; r.y = y; x += r.w + 1; sh = Math.max(sh, r.h); }
    const H = Math.ceil((y + sh + 1) / 4) * 4, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), F = {}, ix = new Uint8Array(W * H);
    for (const r of R) { F[r.c.id] = [r.x, r.y, r.w, r.h, r.x0 - AX, r.y0 - AY]; for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { const k = ((j + r.y0) * CELL + i + r.x0) * 4; if (!r.c.d[k + 3]) continue; const pi = near(r.c.d[k], r.c.d[k + 1], r.c.d[k + 2]), p = P[pi], q = ((j + r.y) * W + i + r.x) * 4; ix[q / 4] = pi + 1; im.data[q] = p[0]; im.data[q + 1] = p[1]; im.data[q + 2] = p[2]; im.data[q + 3] = 255; } }
    g.putImageData(im, 0, 0); this.meta.w = W; this.meta.h = H; this.meta.frames = F;
    const png = await indexed(W, H, ix, P); for (const [n, b] of [[this.name + '.png', png], [this.name + '.json', JSON.stringify(this.meta)]]) { const q = await fetch('/save/' + n, { method: 'POST', body: b }); if (!q.ok) throw Error('存檔失敗 ' + n); }
    document.getElementById('view').append(cv); return `${this.name}: ${W}x${H} ${R.length} 格 ${(png.size / 1024) | 0}KB`;
  }
}
const put = (d, x, y, c) => { if (x < 0 || y < 0 || x >= CELL || y >= CELL) return; const k = (y * CELL + x) * 4, n = parseInt(c, 16); d[k] = n >> 16; d[k + 1] = n >> 8 & 255; d[k + 2] = n & 255; d[k + 3] = 255; };

/* ---------- 頭部（原創） ---------- */
const HR = .25, SKIN = () => paint(0xc98074, 0xf8cdae, 0xffeedd), HAIR = () => paint(0x43222c, 0xa0603f, 0xf6c88a, { streak: .36 });
function makeHead(hat) { // hat = 戴帽子，頭頂的頭髮要收掉才不會穿出來
  const G = new THREE.Group(), skin = SKIN(), f = new THREE.SphereGeometry(HR, 32, 24), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / HR; if (y < 0) { p.setX(i, p.getX(i) * (1 + y * .36)); p.setZ(i, p.getZ(i) * (1 + y * .16) - y * .03); } p.setY(i, p.getY(i) * 1.03); } f.computeVertexNormals(); G.add(new THREE.Mesh(tag(f), skin));
  for (const s of [-1, 1]) { const e = new THREE.Mesh(tag(new THREE.SphereGeometry(.05, 10, 8).scale(.6, 1.2, .9)), skin); e.position.set(s * HR * .97, -.04, -.01); G.add(e); }
  const L = []; let s = 23; const R = (a, z) => a + ((s = s * 16807 % 2147483647) / 2147483647) * (z - a), r = HR;
  const cap = new THREE.SphereGeometry(r * 1.06, 28, 16, 0, 6.2832, 0, 1.6).rotateX(-.55).toNonIndexed(); L.push(tag(cap));
  // 髮束沿著頭皮往下梳，髮尾微翹；a = 方位（0 是正面），e0→e1 = 從頭頂到髮尾的仰角
  const strand = (a, e0, e1, w, rr, flick, sway) => { const N = 11, K = 6, P = [], T = [], idx = [], at = t => { const e = e0 + (e1 - e0) * t, u = a + sway * t * t, q = rr * (1 + .08 * Math.sin(Math.min(1, t * 1.4) * 2.6) + flick * t * t * t), v = V(Math.sin(u) * Math.cos(e), Math.sin(e) * 1.02, Math.cos(u) * Math.cos(e) * 1.02).multiplyScalar(q); v.applyAxisAngle(V(1, 0, 0), -.22 * (1 - t)); return v; };
    for (let i = 0; i <= N; i++) { const t = i / N, c = at(t), tg = at(t + .02).sub(at(t - .02)).normalize(), nn = c.clone().normalize(), sd = V(0, 0, 0).crossVectors(tg, nn).normalize(), h = w * (t < .45 ? .45 + t * 1.25 : Math.pow(1 - (t - .45) / .55, .75)) + .001; for (let k = 0; k < K; k++) { const q = k / K * 6.2832; P.push(...c.clone().addScaledVector(sd, Math.cos(q) * h).addScaledVector(nn, Math.sin(q) * h * .45).toArray()); T.push(t); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const p = i * K + k, q = i * K + (k + 1) % K; idx.push(p, q, p + K, q, q + K, p + K); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tt', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(idx); g.computeVertexNormals(); L.push(tag(g.toNonIndexed())); };
  // 後面和兩側：三層，越外層越短
  for (const [n, rr, dn] of [[17, 1.0, 0], [15, 1.06, .16], [12, 1.11, .38]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832 + R(-.08, .08), f = Math.cos(a); if (f > .45) continue; const e1 = -.66 + (f + 1) * .1 + dn * 1.1 + R(-.16, .16); strand(a, 1.45, e1, r * R(.2, .27), r * rr, R(.06, .2) + .08, R(-.12, .12)); }
  // 瀏海：往一側梳，中間留出額頭和眼睛
  for (const [a, e, w] of [[-1.12, -.62, .2], [-.98, -.3, .2], [-.74, .0, .22], [-.5, .2, .22], [-.24, .3, .22], [.04, .24, .22], [.3, .3, .2], [.56, .16, .22], [.82, -.04, .2], [1.02, -.34, .2], [1.16, -.64, .19]]) strand(a - .3, 1.36, e, r * w, r * 1.08, .12, .34);
  for (const [a, e] of [[-.62, .34], [-.12, .44], [.42, .4], [.9, .22]]) strand(a - .3, 1.36, e, r * .15, r * 1.14, .16, .4);
  // 翹起來的髮尾和呆毛
  for (const [a, e, f, w] of [[1.75, .35, .42, .3], [-1.75, .4, .42, -.3], [2.9, .1, .4, .2], [3.4, -.1, .38, -.2], [2.1, -.15, .42, .2], [-2.1, -.1, .42, -.2]]) strand(a, 1.35, e, r * .16, r * 1.1, f, w); if (!hat) strand(2.7, 1.5, .9, r * .1, r * 1.1, .42, .7);
  for (const g of L) { g.deleteAttribute('color'); g.deleteAttribute('uv'); } let g = mergeGeometries(L);
  if (hat) { const P = g.attributes.position, keep = []; for (let i = 0; i < P.count; i += 3) if ((P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3 < .13 + P.getZ(i) * .15) keep.push(i, i + 1, i + 2); g.setIndex(keep); g = g.toNonIndexed(); } G.add(new THREE.Mesh(g, HAIR())); return G;
}
// 五官用點的：正面 5 格寬、側面 3 格寬，畫在頭髮上面
const EYE = { front: ['.LLLL', 'LLLLL', 'DDDDL', 'WDDDW', 'WMDMW', 'WICIM', '.ICI.'], side: ['.LL', 'LLL', 'DDD', 'WDD', 'WMD', 'WIM', '.IC'], pal: { L: '3a1a26', D: '1e2348', H: 'ffffff', M: '2c4f96', I: '4a90d8', C: '9fe0f4', W: 'fff8f0' } };
function face(d, head, mood, masked) { if (SHARP) return faceSharp(d, head, mood);
  const c = head.getWorldPosition(V(0, 0, 0)), q = head.getWorldQuaternion(new THREE.Quaternion()), view = cam.getWorldDirection(V(0, 0, 0)).negate(), S = head.getWorldScale(V(0, 0, 0)).x, right = V(1, 0, 0).applyQuaternion(cam.quaternion);
  const spot = (x, y, z) => { const w = V(x, y, z).normalize().applyQuaternion(q); return { k: w.dot(view), p: proj(w.multiplyScalar(HR * S).add(c)) }; };
  for (const s of [-1, 1]) { let { k, p: [x, y] } = spot(Math.sin(s * .42) * .97, -.2, Math.cos(s * .42)); if (k < .26) continue;
    const wide = k > .66, sx = V(s, 0, 0).applyQuaternion(q).dot(right) > 0 ? 1 : -1, W = wide ? 5 : 3; if (!wide) x -= Math.sign(x - proj(c)[0]) * 2;
    if (mood === 'hurt') { for (const [i, j] of wide ? [[-3, -3], [-2, -3], [-2, -2], [-1, -2], [-1, -1], [0, -1], [0, 0], [1, 0], [-1, 1], [0, 1], [-2, 2], [-1, 2], [-3, 3], [-2, 3]] : [[-1, -2], [0, -1], [1, 0], [0, 1], [-1, 2], [0, 0]]) put(d, x + i * sx, y + j, EYE.pal.L); }
    else { const rows = wide ? EYE.front : EYE.side; rows.forEach((row, j) => [...row].forEach((ch, i) => { if (EYE.pal[ch]) put(d, x + (sx > 0 ? i : W - 1 - i) - (W >> 1), y + j - 3, EYE.pal[ch]); })); put(d, x - (wide ? 1 : 0), y - 1, 'ffffff'); if (wide) put(d, x - 1, y, 'c8ecff'); if (wide) for (let i = 0; i < 4; i++) put(d, x + sx * (i - 1), y - 6 + (i === 0 || i === 3 ? 1 : 0), '6a3a2e'); }
    if (wide && !masked) for (let i = 0; i < 3; i++) put(d, x + sx * (i + 0), y + 5, 'f0a08e'); }
  if (masked) return; const m = spot(0, -.6, .87); if (m.k > .3) { const [x, y] = m.p; if (mood === 'hurt') for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(d, x + i, y + j, '8a3038'); else { put(d, x - 1, y, 'b0605a'); put(d, x, y, '8e3f44'); put(d, x + 1, y, 'b0605a'); } }
}

/* ---------- 人形骨架：動作方向取自原本的動作檔，長度用自己的 ---------- */
const Q = () => new THREE.Quaternion(), lathe = (P, sx = 1, sz = 1, n = 14) => new THREE.LatheGeometry(P.map(([y, r]) => new THREE.Vector2(Math.max(r, .0005), y)), n).scale(sx, 1, sz);
class Doll {
  constructor(src, dim) {
    this.src = src; this.D = { thigh: .37, shin: .35, ankle: .1, up: .27, fore: .25, sh: .185, hipW: .085, waist: .15, torso: .36, neck: .07, ...dim }; this.root = new THREE.Group(); this.b = {}; for (const n of ['hips', 'chest', 'head', 'ual', 'uar', 'fal', 'far', 'hal', 'har', 'thl', 'thr', 'shl', 'shr', 'ftl', 'ftr', 'front', 'back', 'sidel', 'sider', 'cape']) { this.b[n] = new THREE.Group(); this.root.add(this.b[n]); }
    src.updateMatrixWorld(true); this.rq = {}; this.rp = {}; for (const n of ['hips', 'chest', 'head', 'footl', 'footr', 'upperarml', 'upperlegl']) { const o = src.getObjectByName(n); this.rq[n] = o.getWorldQuaternion(Q()).invert(); this.rp[n] = o.getWorldPosition(V(0, 0, 0)); } this.sg = Math.sign(this.rp.upperarml.x) || 1; this.k = (this.D.thigh + this.D.shin) / (this.rp.upperlegl.y - this.rp.footl.y);
  }
  add(bone, g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(tag(g), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); this.b[bone].add(m); return m; }
  aim(o, p, dir, fwd, up) { const y = dir.clone().negate(), z = fwd.clone().addScaledVector(up, 1.2 * dir.dot(fwd)); z.addScaledVector(y, -z.dot(y)).normalize(); const x = V(0, 0, 0).crossVectors(y, z); o.position.copy(p); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }
  solve({ dead = false, grip = null, wind = 0 } = {}) {
    const { D, b, src, sg, k } = this, wp = n => src.getObjectByName(n).getWorldPosition(V(0, 0, 0)), rel = n => src.getObjectByName(n).getWorldQuaternion(Q()).multiply(this.rq[n]), dir = (a, c) => wp(c).sub(wp(a)).normalize();
    const hq = rel('hips'), cq = rel('chest'), H = V(wp('hips').x * k * .8, 0, wp('hips').z * k * .8), F = V(0, 0, 1).applyQuaternion(hq), U = V(0, 1, 0).applyQuaternion(hq), CF = V(0, 0, 1).applyQuaternion(cq), CU = V(0, 1, 0).applyQuaternion(cq);
    const J = {}, off = (v, x, y, z, q) => V(x, y, z).applyQuaternion(q).add(v); J.chest = off(H, 0, D.waist, 0, hq); J.neck = off(J.chest, 0, D.torso, 0, cq); const DR = {};
    for (const [c, s] of [['l', sg], ['r', -sg]]) { J['s' + c] = off(J.chest, s * D.sh, D.torso - .05, 0, cq); DR['ua' + c] = dir('upperarm' + c, 'lowerarm' + c); DR['fa' + c] = dir('lowerarm' + c, 'wrist' + c); J['h' + c] = off(H, s * D.hipW, -.03, 0, hq); const t = DR['th' + c] = dir('upperleg' + c, 'lowerleg' + c), n = DR['sh' + c] = dir('lowerleg' + c, 'foot' + c); J['k' + c] = J['h' + c].clone().addScaledVector(t, D.thigh); J['a' + c] = J['k' + c].clone().addScaledVector(n, D.shin); J['e' + c] = J['s' + c].clone().addScaledVector(DR['ua' + c], D.up); J['w' + c] = J['e' + c].clone().addScaledVector(DR['fa' + c], D.fore); }
    let dy; if (dead) { const lo = Math.min(...Object.values(J).map(v => v.y), H.y); dy = .09 - lo; } else { const lift = Math.max(0, Math.min(wp('footl').y, wp('footr').y) - this.rp.footl.y) * k * .4; dy = D.ankle + lift - Math.min(J.al.y, J.ar.y); } H.y += dy; for (const n in J) J[n].y += dy;
    if (grip) { const T = grip(J.wr), S = J.sl, a = D.up, f = D.fore, v = T.clone().sub(S), L = Math.min(v.length(), a + f - .005); v.normalize(); const A = Math.acos(Math.max(-1, Math.min(1, (a * a + L * L - f * f) / (2 * a * L)))), pole = CU.clone().multiplyScalar(-1).add(V(sg * .5, 0, 0).applyQuaternion(cq)); pole.addScaledVector(v, -pole.dot(v)).normalize(); J.el = S.clone().addScaledVector(v, Math.cos(A) * a).addScaledVector(pole, Math.sin(A) * a); J.wl = S.clone().addScaledVector(v, L); DR.ual = J.el.clone().sub(S).normalize(); DR.fal = J.wl.clone().sub(J.el).normalize(); }
    b.hips.position.copy(H); b.hips.quaternion.copy(hq); b.chest.position.copy(J.chest); b.chest.quaternion.copy(cq); b.head.position.copy(J.neck); b.head.quaternion.copy(cq).slerp(rel('head'), .8);
    let fa = 0, ba = 0; for (const c of ['l', 'r']) { this.aim(b['ua' + c], J['s' + c], DR['ua' + c], CF, CU); this.aim(b['fa' + c], J['e' + c], DR['fa' + c], CF, CU); this.aim(b['ha' + c], J['w' + c], DR['fa' + c], CF, CU); this.aim(b['th' + c], J['h' + c], DR['th' + c], F, U); this.aim(b['sh' + c], J['k' + c], DR['sh' + c], F, U); b['ft' + c].position.copy(J['a' + c]); b['ft' + c].quaternion.copy(rel('foot' + c)); const t = DR['th' + c], an = Math.atan2(t.dot(F), -t.dot(U)); fa = Math.max(fa, an); ba = Math.min(ba, an); }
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
const GOLD = () => paint(0x74402c, 0xd8a04a, 0xfff0b4, { spec: .45 }), STEEL = () => paint(0x3c3c5c, 0x9296b2, 0xf6f8ff, { spec: .42 }), HIDE = () => paint(0x42242a, 0x945c3c, 0xe2ae76), DARKHIDE = () => paint(0x2c1a20, 0x6a4236, 0xb8845c);
function buckle(d, bone, x, y, z, s, m, rz = 0) { d.add(bone, box(.07 * s, .06 * s, .016), m, x, y, z, 0, 0, rz); d.add(bone, box(.036 * s, .028 * s, .02), DARKHIDE(), x, y, z + .003, 0, 0, rz); }
function belt(d, y, r, mat, metal, tilt = 0) { d.add('hips', lathe([[-.026, r - .006], [-.02, r + .004], [.02, r + .003], [.026, r - .008]], 1.05, .84, 28), mat, 0, y, 0, 0, 0, tilt); if (metal) buckle(d, 'hips', 0, y, r * .84 + .008, 1.1, metal, tilt); }
function pouch(d, x, y, z, s, mat, lid, metal, ry = 0) { d.add('hips', box(.1 * s, .1 * s, .06 * s), mat, x, y, z, 0, ry); d.add('hips', box(.108 * s, .045 * s, .068 * s), lid, x, y + .032 * s, z, 0, ry); d.add('hips', ball(.012), metal, x + Math.sin(ry) * .04 * s, y + .008, z + Math.cos(ry) * .04 * s); }
function neck(d) { d.add('head', lathe([[-.08, .056], [.05, .05], [.09, .05]]), paint(0x9a5450, 0xd89a80, 0xf6cdae)); }
// 手和手指；s = 左右
function hand(d, c, s, m) { d.add('ha' + c, ball(.05, .82, 1.1, 1), m, 0, -.035, 0); for (let i = 0; i < 3; i++) d.add('ha' + c, ball(.019, .9, 1.5, .9), m, s * .008, -.078 + (i === 1 ? -.006 : 0), -.026 + i * .026); d.add('ha' + c, ball(.02, 1, 1.6, 1), m, -s * .032, -.035, .036); }
function shoe(d, c, m, sole, toe) { d.add('ft' + c, ball(.072, .92, .92, 1.75), m, 0, -.042, .055); d.add('ft' + c, ball(.074, .95, .38, 1.8), sole, 0, -.082, .057); if (toe) d.add('ft' + c, ball(.062, 1, .75, .75), toe, 0, -.045, .135); }

/* ---------- 四個職業的服裝（全部原創） ---------- */
function dressHero(d) { // 劍行者：層疊肩甲、胸甲、鎖子甲、短披風
  const steel = STEEL(), gold = GOLD(), blue = paint(0x1e2856, 0x4668b0, 0x9cc4ee, { wr: .1 }), white = paint(0x8a7484, 0xe8dcc8, 0xfffdf2), red = paint(0x58142e, 0xc03a40, 0xff9a78), mail = paint(0x35364e, 0x7c8098, 0xd4d8e4, { pat: 3, ps: 36 }), pants = paint(0x262038, 0x55506c, 0x9490aa, { wr: .12 }), boot = HIDE(), dk = DARKHIDE(), gem = paint(0x0c3a78, 0x2c9ae0, 0xe0ffff, { spec: .5 }), S = d.sg; neck(d);
  // 腰：鎖子甲下襬、皮帶、小包、兩側腰甲
  d.add('hips', lathe([[-.1, .05], [-.07, .138], [.04, .138], [.12, .12], [.18, .112]], 1.05, .82, 28), mail); belt(d, .075, .147, boot, gold); belt(d, .02, .152, dk, null, .16); pouch(d, S * .15, -.015, .045, .85, boot, dk, gold, S * .9);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { d.add(s > 0 ? 'sidel' : 'sider', cloth(.158 + i * .008, .172 + i * .008, .075, s * S * FLAT, 1.25 - i * .08, { y: .055 - i * .06, amp: 0, sz: .86 }), steel); d.add(s > 0 ? 'sidel' : 'sider', cloth(.158 + i * .008, .172 + i * .008, .075, s * S * FLAT, 1.25 - i * .08, { y: .055 - i * .06, amp: 0, sz: .86, out: .005, t0: .8 }), gold); }
  // 胸：上衣、胸甲（中線、金邊、胸口寶石）、護頸
  d.add('chest', lathe([[-.06, .108], [.04, .125], [.16, .162], [.27, .168], [.33, .13], [.37, .07]], 1.06, .76, 28), blue); d.add('chest', lathe([[.0, .13], [.03, .136], [.1, .156], [.19, .19], [.25, .19], [.31, .148]], 1.04, .82, 32), steel); for (const s of [-1, 1]) d.add('chest', ball(.078, 1, .9, .55), steel, s * .07, .2, .115);
  d.add('chest', torus(.137, .012).scale(1.04, .82, 1), gold, 0, .012, 0, FLAT); d.add('chest', torus(.152, .011).scale(1.04, .8, 1), gold, 0, .312, 0, FLAT); d.add('chest', box(.02, .13, .02), gold, 0, .085, .132, -.18); d.add('chest', badge('star', .05), gold, 0, .19, .152); d.add('chest', ball(.02), gem, 0, .19, .168);
  d.add('chest', lathe([[.29, .118], [.33, .108], [.385, .1], [.392, .09]], 1.1, .95, 28), steel); d.add('chest', torus(.1, .01).scale(1.1, .95, 1), gold, 0, .388, 0, FLAT);
  // 披風：紅底金邊，背後有星徽
  hem(d, 'cape', red, gold, .165, .285, .7, Math.PI, 2.5, { amp: .022, n: 9, sz: .8, y: .02 }, { band: .03, side: .018, line: .022 }); d.add('cape', badge('star', .085), gold, 0, -.25, -.195, .13, Math.PI); for (const s of [-1, 1]) { d.add('chest', ball(.03), gold, s * .12, .315, .085); d.add('chest', ball(.014), gem, s * .12, .318, .112); }
  for (const [c, s] of [['l', S], ['r', -S]]) {
    d.add('ua' + c, lathe([[.03, 0], [.02, .058], [-.1, .06], [-.24, .048], [-.29, .044]]), mail);
    for (let i = 2; i >= 0; i--) { const y = -.005 - i * .045, r = .108 - i * .008, dome = i ? lathe([[-.062, r + .002], [-.03, r - .002], [.0, r * .8]], 1, 1.05, 22) : new THREE.SphereGeometry(r, 20, 12, 0, 6.2832, 0, 1.75).scale(1, .92, 1.05); d.add('ua' + c, dome, steel, s * (.018 - i * .004), y, 0, 0, 0, s * .36); d.add('ua' + c, torus(r + .002, .0095, 26).scale(1, 1.05, 1), gold, s * (.034 - i * .008), y - (i ? .058 : .022), 0, FLAT, s * .36); } d.add('ua' + c, ball(.018), gold, s * .055, .062, .05);
    d.add('fa' + c, lathe([[.03, .03], [0, .05], [-.1, .052], [-.24, .038]]), blue); d.add('fa' + c, lathe([[-.03, .064], [-.045, .078], [-.12, .06], [-.21, .054], [-.222, .046]], 1, 1, 20), steel); d.add('fa' + c, torus(.074, .0085, 22), gold, 0, -.045, 0, FLAT); d.add('fa' + c, torus(.055, .0085, 20), gold, 0, -.205, 0, FLAT); d.add('fa' + c, ball(.045, 1, 1.1, 1), steel, 0, .01, -.022); hand(d, c, s, boot);
    d.add('th' + c, lathe([[.05, .02], [.03, .086], [-.1, .09], [-.28, .068], [-.38, .058]], 1, 1.05, 20), pants); d.add('th' + c, cloth(.092, .078, .16, 0, 2.4, { y: -.13, amp: 0, sz: 1.08 }), steel); d.add('th' + c, cloth(.092, .078, .16, 0, 2.4, { y: -.13, amp: 0, sz: 1.08, out: .005, t0: .86 }), gold);
    d.add('sh' + c, lathe([[.04, .02], [.02, .056], [-.06, .062], [-.16, .068], [-.28, .052], [-.37, .05]], 1, 1.08), boot); d.add('sh' + c, cloth(.07, .06, .25, 0, 3.4, { y: -.06, amp: 0, sz: 1.12 }), steel); d.add('sh' + c, box(.014, .22, .014), gold, 0, -.18, .076, .04); d.add('sh' + c, ball(.066, 1, 1.15, .8), steel, 0, 0, .036); d.add('sh' + c, torus(.05, .009, 18), gold, 0, 0, .062); d.add('sh' + c, torus(.066, .011, 20).scale(1, 1.1, 1), dk, 0, -.3, 0, FLAT);
    shoe(d, c, boot, dk, steel); d.add('ft' + c, cloth(.058, .068, .07, 0, 3, { y: .015, amp: 0, sz: 1.2 }), steel);
  }
  // 前後戰袍：白底、藍色中線、金邊和徽章
  hem(d, 'front', white, gold, .15, .205, .43, 0, 1.0, { y: .05, amp: .006, n: 8, cut: .12 }, { band: .024, side: .014 }); d.add('front', cloth(.158, .212, .38, 0, .42, { y: .045, amp: .006, n: 8, out: .006, cut: .1 }), blue); d.add('front', badge('drop', .034), gold, 0, -.24, .158, -.1);
}
function dressNovice(d) { // 旅人：綁繩上衣、皮背心、圍巾、大背包和鋪蓋捲
  const linen = paint(0x94705e, 0xeedcb8, 0xfffdf0, { wr: .12 }), vest = paint(0x2e4c3a, 0x6c9c56, 0xc6e08c), vtrim = paint(0x5a4024, 0xc09a54, 0xf6e2a2), brown = HIDE(), dk = DARKHIDE(), tan = paint(0x5c4038, 0xb48c62, 0xeed6a4, { wr: .13 }), scarf = paint(0x8a2c20, 0xe8783a, 0xffd088, { wr: .1 }), brass = GOLD(), roll = paint(0x2c4668, 0x5c8cb4, 0xb8e0ec, { pat: 4, ps: 14 }), skin = SKIN(), S = d.sg; neck(d);
  d.add('hips', lathe([[-.1, .05], [-.07, .13], [.04, .138], [.12, .125], [.18, .118]], 1.05, .82, 28), tan); belt(d, .075, .147, brown, brass); pouch(d, -S * .135, .0, .065, 1, brown, dk, brass, -S * .7); pouch(d, S * .15, .01, .02, .8, dk, brown, brass, S * 1.2);
  d.add('chest', lathe([[-.06, .112], [.04, .13], [.16, .158], [.27, .164], [.33, .128], [.37, .07]], 1.06, .78, 28), linen); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) d.add('chest', box(.05, .01, .01), dk, 0, .13 + i * .04, .132 + i * .003, -.12, 0, s * .6);
  for (const s of [-1, 1]) { hem(d, 'chest', vest, vtrim, .186, .168, .33, s * 1.12, 1.62, { y: .31, amp: .003, sz: .82 }, { band: .02, side: .016 }); d.add('chest', box(.045, .04, .012), vtrim, s * .105, .06, .128, 0, s * .6); d.add('chest', ball(.011), brass, s * .058, .11, .146); d.add('chest', ball(.011), brass, s * .06, .17, .15); } d.add('chest', cloth(.186, .168, .33, Math.PI, 2.6, { y: .31, amp: .003, sz: .82 }), vest);
  d.add('chest', torus(.092, .042).scale(1.15, 1, 1), scarf, 0, .34, .01, FLAT - .12); d.add('chest', torus(.086, .028).scale(1.15, 1, 1), scarf, 0, .378, .012, FLAT - .2); d.add('chest', ball(.036, 1.1, 1, .9), scarf, S * .05, .315, .115); d.add('chest', cloth(.045, .085, .2, 0, 1.5, { amp: .008, n: 6 }), scarf, S * .055, .31, .085, -.16, 0, S * .14); d.add('chest', cloth(.045, .085, .2, 0, 1.5, { amp: .008, n: 6, out: .005, t0: .72, t1: .86 }), linen, S * .055, .31, .085, -.16, 0, S * .14);
  // 背包：主袋、上蓋、側袋、鋪蓋捲、水壺
  d.add('chest', box(.27, .27, .14), tan, 0, .11, -.215); d.add('chest', box(.285, .1, .155), brown, 0, .22, -.215); d.add('chest', box(.15, .1, .05), brown, 0, .05, -.3); d.add('chest', box(.155, .035, .056), dk, 0, .095, -.3); for (const s of [-1, 1]) { d.add('chest', box(.022, .15, .016), dk, s * .085, .17, -.296); d.add('chest', box(.03, .025, .02), brass, s * .085, .14, -.303); d.add('chest', ball(.055, .7, 1.4, 1), brown, s * .155, .07, -.21); d.add('chest', torus(.128, .0145).scale(.7, 1.15, 1), dk, s * .105, .19, .005, 0, FLAT); }
  d.add('chest', new THREE.CylinderGeometry(.062, .062, .34, 16).rotateZ(FLAT), roll, 0, .325, -.215); for (const s of [-1, 1]) { d.add('chest', torus(.064, .011, 18), dk, s * .09, .325, -.215, 0, FLAT); d.add('chest', torus(.03, .009, 14), linen, s * .172, .325, -.215, 0, FLAT); } d.add('chest', ball(.045, 1, 1.25, 1), brass, S * .17, -.02, -.2); d.add('chest', new THREE.CylinderGeometry(.018, .018, .03, 8), dk, S * .17, .045, -.2);
  for (const [c, s] of [['l', S], ['r', -S]]) {
    d.add('ua' + c, lathe([[.035, 0], [.025, .07], [-.08, .072], [-.2, .062], [-.27, .058]], 1, 1, 18), linen); d.add('fa' + c, lathe([[.04, .03], [.02, .06], [-.03, .064], [-.055, .06]], 1, 1, 18), linen); d.add('fa' + c, lathe([[-.045, .058], [-.05, .068], [-.075, .068], [-.082, .056]], 1, 1, 18), paint(0x94705e, 0xe0c89c, 0xfff4d8));
    d.add('fa' + c, lathe([[-.05, .045], [-.24, .036]]), skin); d.add('fa' + c, lathe([[-.115, .048], [-.125, .056], [-.21, .05], [-.222, .042]], 1, 1, 18), brown); for (const y of [-.14, -.19]) d.add('fa' + c, torus(.054, .007, 18), y < -.15 ? vtrim : dk, 0, y, 0, FLAT); hand(d, c, s, skin);
    d.add('th' + c, lathe([[.05, .02], [.03, .09], [-.1, .096], [-.28, .078], [-.38, .068]], 1, 1.05, 20), tan); if (c === 'l') d.add('th' + c, cloth(.094, .088, .085, 0, .9, { y: -.17, amp: 0, sz: 1.08, out: .003 }), vtrim); d.add('sh' + c, lathe([[.04, .03], [.02, .068], [-.06, .074], [-.09, .066]], 1, 1.05, 18), tan);
    d.add('sh' + c, lathe([[-.05, .056], [-.16, .068], [-.28, .054], [-.37, .052]], 1, 1.08, 18), brown); d.add('sh' + c, lathe([[-.07, .066], [-.075, .084], [-.125, .08], [-.135, .066]], 1, 1.08, 20), paint(0x7a5648, 0xd8b484, 0xfff0cc)); for (let i = 0; i < 3; i++) d.add('sh' + c, box(.055, .011, .012), vtrim, 0, -.18 - i * .05, .068 - i * .006, 0, 0, i % 2 ? .3 : -.3); d.add('sh' + c, torus(.06, .01, 18).scale(1, 1.08, 1), dk, 0, -.325, 0, FLAT);
    shoe(d, c, brown, dk, dk);
  }
  const under = paint(0x94705e, 0xeedcb8, 0xfffdf0); hem(d, 'front', under, vtrim, .146, .185, .17, 0, 2.7, { y: .05, amp: .012, n: 9 }, { band: .016, side: 0 }); hem(d, 'back', under, vtrim, .146, .185, .17, Math.PI, 2.9, { y: .05, amp: .012, n: 9 }, { band: .016, side: 0 });
}
function dressThief(d) { // 影行者：皮背心、交叉皮帶、飛刀、綁帶、雙尾長圍巾
  const dark = paint(0x171630, 0x3e4068, 0x868cb4, { wr: .11 }), plum = paint(0x341032, 0x84346c, 0xe088b4), quilt = paint(0x2a1230, 0x6c3264, 0xc47aac, { pat: 2, ps: 15 }), hide = HIDE(), dk = DARKHIDE(), wrap = paint(0x6a5a58, 0xcabca0, 0xfff8e0, { pat: 1, ps: 26 }), steel = STEEL(), gold = GOLD(), teal = paint(0x083e4a, 0x209c94, 0x92f4d4, { wr: .08 }), glow = paint(0x7a5a28, 0xe6d070, 0xffffd8), S = d.sg; neck(d);
  d.add('hips', lathe([[-.1, .05], [-.07, .128], [.04, .132], [.12, .112], [.18, .106]], 1.05, .8, 28), dark); belt(d, .08, .138, dk, null); belt(d, .045, .146, hide, steel); belt(d, .0, .15, dk, null, S * .22); for (const s of [-1, 1]) pouch(d, s * .13, -.02, .06, .85, hide, dk, gold, s * .8);
  d.add('chest', lathe([[-.06, .102], [.04, .12], [.16, .152], [.27, .16], [.33, .124], [.37, .066]], 1.06, .75, 28), dark); d.add('chest', lathe([[-.02, .12], [.04, .131], [.16, .164], [.25, .168], [.3, .15]], 1.05, .78, 32), quilt); d.add('chest', torus(.126, .01).scale(1.05, .78, 1), gold, 0, -.015, 0, FLAT); d.add('chest', box(.014, .24, .012), gold, 0, .13, .124, -.1);
  // 斜背帶和三把飛刀
  d.add('chest', torus(.166, .017, 32).scale(1.04, 1.02, 1), hide, 0, .15, .003, FLAT - .1, S * .78, 0); for (let i = 0; i < 3; i++) { const x = S * (.075 - i * .058), y = .225 - i * .058; d.add('chest', box(.02, .06, .012), steel, x, y - .012, .15 - i * .004, 0, 0, -S * .78); d.add('chest', box(.024, .024, .016), dk, x + S * .015, y + .015, .152 - i * .004, 0, 0, -S * .78); }
  // 圍巾和兩條長尾，尾端有條紋
  d.add('chest', torus(.096, .05).scale(1.18, 1, 1), teal, 0, .335, .01, FLAT - .12); d.add('chest', torus(.09, .034).scale(1.18, 1, 1), teal, 0, .385, .012, FLAT - .22); for (const [x, h, rx, rz] of [[S * .07, .58, .16, S * .16], [-S * .03, .48, .28, -S * .08]]) { const g = (o = {}) => cloth(.05, .098, h, Math.PI, 1.8, { amp: .012, n: 6, ...o }); d.add('cape', g(), teal, x, .02, -.09, rx, 0, rz); for (const [a, b] of [[.74, .8], [.85, .95]]) d.add('cape', g({ out: .005, t0: a, t1: b }), glow, x, .02, -.09, rx, 0, rz); }
  for (const [c, s] of [['l', S], ['r', -S]]) {
    d.add('ua' + c, lathe([[.03, 0], [.02, .06], [-.1, .06], [-.24, .048], [-.29, .044]], 1, 1, 18), dark); d.add('ua' + c, torus(.06, .011, 18), hide, 0, -.15, 0, FLAT); d.add('ua' + c, torus(.057, .008, 18), gold, 0, -.175, 0, FLAT);
    for (let i = 1; i >= 0; i--) { d.add('ua' + c, i ? lathe([[-.055, .092], [-.02, .09], [.01, .07]], 1, 1.04, 20) : new THREE.SphereGeometry(.09, 18, 12, 0, 6.2832, 0, 1.65).scale(1, .9, 1.04), c === 'l' ? hide : plum, s * .012, -.008 - i * .04, 0, 0, 0, s * .38); d.add('ua' + c, torus(.092, .008, 22), c === 'l' ? steel : gold, s * .02, -.014 - i * .076, 0, FLAT, s * .38); }
    d.add('fa' + c, lathe([[.03, .03], [0, .05], [-.08, .052], [-.24, .038]]), dark); d.add('fa' + c, lathe([[-.035, .053], [-.045, .062], [-.21, .052], [-.222, .044]], 1, 1, 18), wrap); d.add('fa' + c, cloth(.064, .058, .13, 0, 2.2, { y: -.07, amp: 0, sz: 1.05, out: .004 }), hide); for (const y of [-.095, -.17]) d.add('fa' + c, torus(.061, .0075, 18), steel, 0, y, 0, FLAT); hand(d, c, s, dk);
    d.add('th' + c, lathe([[.05, .02], [.03, .086], [-.1, .09], [-.28, .068], [-.38, .058]], 1, 1.05, 20), dark); for (const y of [-.16, -.22]) d.add('th' + c, torus(.088 - (y < -.2 ? .006 : 0), .0105, 20).scale(1, 1.05, 1), hide, 0, y, 0, FLAT); d.add('th' + c, box(.036, .12, .03), dk, s * .09, -.17, .015); d.add('th' + c, box(.018, .05, .018), steel, s * .092, -.09, .015); d.add('th' + c, ball(.014), gold, s * .092, -.06, .015);
    d.add('sh' + c, lathe([[.04, .02], [.02, .056], [-.06, .058]], 1, 1.08), dark); d.add('sh' + c, ball(.062, 1, 1.1, .75), hide, 0, 0, .034); d.add('sh' + c, lathe([[-.07, .062], [-.08, .078], [-.14, .076], [-.28, .055], [-.37, .053]], 1, 1.08, 20), hide); d.add('sh' + c, lathe([[-.06, .066], [-.07, .082], [-.1, .08], [-.108, .068]], 1, 1.08, 20), wrap); for (const y of [-.17, -.235, -.3]) { d.add('sh' + c, torus(.073 + (y + .17) * .13, .009, 20).scale(1, 1.08, 1), dk, 0, y, 0, FLAT); d.add('sh' + c, box(.022, .024, .012), steel, s * .025, y, .076 + (y + .17) * .13); }
    shoe(d, c, hide, dk, dk);
  }
  hem(d, 'back', plum, gold, .142, .22, .42, Math.PI - S * .35, 1.5, { y: .045, amp: .014, n: 8, cut: .25 }, { band: .02, side: .014 }); hem(d, 'back', plum, gold, .15, .225, .34, Math.PI + S * .75, 1.1, { y: .045, amp: .014, n: 8, cut: .25 }, { band: .02, side: .014 });
}
function dressMage(d) { // 術行者：百褶長袍、金線下襬、星星短斗篷、寬袖、魔導書
  const robe = paint(0x1e1a52, 0x5650b4, 0xb4b4fa), deep = paint(0x140f38, 0x34307c, 0x7c78cc), inner = paint(0x867490, 0xeae2e0, 0xffffff), gold = GOLD(), cape = paint(0x4c1034, 0xb43a62, 0xff9c98), brown = HIDE(), dk = DARKHIDE(), gem = paint(0x0c4a78, 0x30c4ec, 0xe8ffff, { spec: .5 }), skin = SKIN(), page = paint(0x9a7a68, 0xf0e0b8, 0xfffff0, { pat: 1, ps: 60 }), S = d.sg; neck(d);
  d.add('hips', lathe([[-.1, .1], [-.03, .148], [.06, .14], [.14, .118], [.18, .115]], 1.05, .86, 28), robe); belt(d, .08, .15, dk, gold); d.add('hips', torus(.151, .009).scale(1.05, .85, 1), gold, 0, .108, 0, FLAT); d.add('hips', torus(.153, .009).scale(1.05, .85, 1), gold, 0, .05, 0, FLAT);
  // 腰上掛魔導書和藥水
  d.add('hips', box(.12, .15, .055), brown, S * .175, -.06, .055, 0, S * .9); d.add('hips', box(.125, .135, .035), page, S * .178, -.06, .058, 0, S * .9); d.add('hips', badge('drop', .03), gold, S * .196, -.06, .078, 0, S * .9); for (const [x, m] of [[-.11, gem], [-.155, cape]]) { d.add('hips', ball(.028, 1, 1.15, 1), m, S * x, -.005, .13 + (x + .11) * .8); d.add('hips', box(.018, .026, .018), gold, S * x, .034, .13 + (x + .11) * .8); }
  d.add('chest', lathe([[-.06, .114], [.04, .126], [.16, .154], [.27, .16], [.33, .124], [.37, .07]], 1.06, .78, 28), robe); d.add('chest', cloth(.166, .134, .34, 0, .74, { y: .33, amp: 0 }), inner); for (const s of [-1, 1]) d.add('chest', cloth(.172, .138, .34, s * .4, .1, { y: .33, amp: 0 }), gold); for (let i = 0; i < 3; i++) d.add('chest', badge('drop', .018), gold, 0, .02 + i * .065, .108 + i * .012, -.15);
  // 短斗篷：前面打開，金邊加星星扣
  hem(d, 'chest', cape, gold, .115, .255, .24, Math.PI, 5.15, { y: .36, amp: .014, n: 11 }, { band: .022, side: .016, line: .018 }); d.add('chest', lathe([[.33, .112], [.36, .106], [.41, .12], [.415, .11]], 1.1, .95, 28), cape); d.add('chest', torus(.118, .009).scale(1.1, .95, 1), gold, 0, .41, 0, FLAT); d.add('chest', badge('star', .055), gold, 0, .305, .125); d.add('chest', ball(.024), gem, 0, .305, .142); d.add('chest', badge('star', .06), gold, 0, .22, -.182, .4, Math.PI);
  for (const [c, s] of [['l', S], ['r', -S]]) {
    d.add('ua' + c, lathe([[.03, 0], [.02, .064], [-.1, .068], [-.24, .064], [-.29, .06]], 1, 1, 18), robe); d.add('fa' + c, lathe([[-.02, .05], [-.24, .036]]), inner); d.add('fa' + c, cloth(.062, .115, .225, 0, 6.2832, { y: .03, amp: .008, n: 6, sz: 1.05 }), robe); d.add('fa' + c, cloth(.062, .115, .225, 0, 6.2832, { y: .03, amp: .008, n: 6, sz: 1.05, out: .005, t0: .87 }), gold); d.add('fa' + c, cloth(.062, .115, .225, 0, 6.2832, { y: .03, amp: .008, n: 6, sz: 1.05, out: .004, t0: .72, t1: .78 }), gold); d.add('fa' + c, torus(.046, .01, 16), gold, 0, -.215, 0, FLAT); hand(d, c, s, skin);
    d.add('th' + c, lathe([[.05, .02], [.03, .085], [-.1, .088], [-.28, .066], [-.38, .056]], 1, 1.05), inner); d.add('sh' + c, lathe([[.04, .02], [.02, .055], [-.06, .058], [-.16, .066], [-.28, .054], [-.37, .052]], 1, 1.08, 18), brown); d.add('sh' + c, lathe([[-.1, .066], [-.11, .08], [-.15, .078], [-.16, .066]], 1, 1.08, 20), gold); d.add('sh' + c, torus(.06, .01, 18).scale(1, 1.08, 1), dk, 0, -.29, 0, FLAT); shoe(d, c, brown, dk, dk);
  }
  for (const [n, a, w] of [['back', Math.PI, 2.6], ['sidel', S * FLAT, 1.6], ['sider', -S * FLAT, 1.6]]) hem(d, n, robe, gold, .147, .27, .62, a, w, { y: .06, amp: .02, n: 13, sz: .86 }, { band: .03, side: 0, line: .02 });
  for (const s of [-1, 1]) hem(d, 'front', robe, gold, .147, .27, .62, s * .72, .95, { y: .06, amp: .016, n: 13, sz: .86 }, { band: .03, side: .014, line: .02 }); d.add('front', cloth(.142, .25, .6, 0, 1.2, { y: .06, amp: .01, n: 10, sz: .86 }), deep); hem(d, 'front', inner, gold, .152, .262, .5, 0, .46, { y: .05, amp: .006, n: 10, sz: .86, cut: .12 }, { band: .022, side: .013 }); for (const y of [-.13, -.24, -.35]) d.add('front', badge('drop', .022), cape, 0, y, .162 - y * .17 - .012, -.17);
}

/* ---------- 頭飾 ---------- */
const part = (G, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(tag(g), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); G.add(o); return o; };
const band = (r, h, t = .012) => lathe([[-h, r - .004], [-h * .8, r + t], [h * .8, r + t], [h, r - .004]], 1, 1.02, 32);
function heroBand(h) { // 銀額飾，中間一顆藍寶石
  const G = new THREE.Group(); part(G, band(HR * 1.15, .016), STEEL()); part(G, badge('drop', .055), GOLD(), 0, .012, HR * 1.18, -.1); part(G, ball(.024), paint(0x0c3a78, 0x2c9ae0, 0xe0ffff, { spec: .5 }), 0, .012, HR * 1.18 + .014); for (const s of [-1, 1]) { part(G, badge('drop', .045), GOLD(), s * HR * 1.16, 0, .0, 0, s * FLAT); } G.position.set(0, .1, -.01); G.rotation.x = -.14; h.add(G);
}
function noviceGoggles(h) { // 推到額頭上的護目鏡
  const G = new THREE.Group(), brass = GOLD(), lens = paint(0x145068, 0x58c0d0, 0xf0ffff, { spec: .7 }); part(G, band(HR * 1.15, .022), DARKHIDE()); for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * .078, .012, HR * 1.12); g.rotation.set(-.2, s * .34, 0); part(g, new THREE.CylinderGeometry(.064, .068, .045, 20).rotateX(FLAT), brass); part(g, new THREE.CylinderGeometry(.047, .047, .052, 20).rotateX(FLAT), lens); part(g, torus(.055, .009, 20), DARKHIDE(), 0, 0, .024); G.add(g); } part(G, box(.04, .022, .03), brass, 0, .012, HR * 1.24); G.position.set(0, .125, -.01); G.rotation.x = -.24; h.add(G);
}
function thiefBand(h) { // 頭巾、額前鐵片和面罩
  const t = paint(0x083e4a, 0x209c94, 0x92f4d4), m = paint(0x171630, 0x3e4068, 0x868cb4), st = STEEL(), G = new THREE.Group(), b = new THREE.Group(); part(b, band(HR * 1.14, .032, .016), t); part(b, box(.13, .045, .014), st, 0, 0, HR * 1.22, -.05); for (const s of [-1, 1]) part(b, ball(.01), DARKHIDE(), s * .048, 0, HR * 1.22 + .01); b.position.set(0, .095, -.01); b.rotation.x = -.16; G.add(b);
  part(G, ball(.038), t, 0, .05, -HR * 1.24); for (const s of [-1, 1]) part(G, cloth(.022, .06, .34 + s * .04, Math.PI, 2.2, { amp: .008, n: 5 }), t, s * .035, .05, -HR * 1.2, .5 + s * .12, 0, s * .24); part(G, new THREE.SphereGeometry(HR * 1.045, 28, 14, 0, 6.2832, 1.93, 1.2), m, 0, 0, .01); part(G, torus(HR * .985, .008, 32), paint(0x342c50, 0x6c64a0, 0xb8b4e0), 0, -.088, .01, FLAT); h.add(G);
}
function mageHat(h) { // 大尖帽：金邊、皮帶扣、羽毛、彎帽尖掛星星
  const m = paint(0x1e1a52, 0x5650b4, 0xb4b4fa, { wr: .07 }), red = paint(0x4c1034, 0xb43a62, 0xff9c98), g = GOLD(), f = paint(0x8a7c98, 0xf0ecf0, 0xffffff, { pat: 1, ps: 40 }), G = new THREE.Group();
  const br = lathe([[-.014, .2], [-.03, .33], [-.02, .44], [-.004, .445], [.012, .33], [.03, .22]], 1, 1, 36), p = br.attributes.position; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) + (r / .44) ** 3 * .035 * Math.cos(Math.atan2(p.getX(i), p.getZ(i)) * 2 + Math.PI)); } br.computeVertexNormals(); part(G, br, m); const e = new THREE.TorusGeometry(.44, .011, 7, 48).rotateX(FLAT), q = e.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) - .012 + .035 * Math.cos(Math.atan2(q.getX(i), q.getZ(i)) * 2 + Math.PI)); part(G, e, g);
  part(G, lathe([[0, .262], [.1, .22], [.2, .155], [.28, .1]], 1, 1, 26), m); part(G, lathe([[.005, .264], [.01, .272], [.07, .252], [.075, .24]], 1, 1, 30), red); part(G, torus(.256, .008, 36), g, 0, .076, 0, FLAT); part(G, box(.085, .075, .018), g, 0, .042, .264, -.35); part(G, box(.045, .038, .022), red, 0, .042, .267, -.35);
  const t = part(G, lathe([[-.02, .104], [.08, .066], [.2, .012]], 1, 1, 18), m, 0, .28, 0, -.7, 0, .25); part(t, badge('star', .045), g, 0, .235, -.005); part(G, badge('star', .035), g, .13, .15, .135, -.5, .75); const fe = part(G, new THREE.SphereGeometry(.05, 12, 14).scale(.28, 2.9, 1), f, -.255, .15, -.05, -.65, 0, .35); part(fe, box(.01, .28, .012), g, -.012, 0, 0); G.position.set(0, .135, -.02); G.rotation.x = -.18; h.add(G);
}

/* ---------- 武器 ---------- */
const ST = () => paint(0x5a5e88, 0xb8c0dc, 0xffffff, { spec: .3 });
function blade(G, len, w, y0, m) { const s = new THREE.Shape(); [[-w, y0], [-w * .92, len * .82], [0, len], [w * .92, len * .82], [w, y0]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); part(G, new THREE.ExtrudeGeometry(s, { depth: .012, bevelSize: .012, bevelThickness: .018, bevelSegments: 1 }).translate(0, 0, -.006), m); }
function mkSword() { // 大劍：藍色血槽、翼形護手、寶石
  const G = new THREE.Group(), gd = GOLD(), gem = paint(0x0c3a78, 0x2c9ae0, 0xe0ffff, { spec: .5 }); blade(G, 1.06, .046, .08, ST()); part(G, box(.022, .66, .056), paint(0x24407c, 0x5c94d4, 0xc4ecff), 0, .45); part(G, box(.036, .13, .06), gd, 0, .15); part(G, badge('drop', .035).translate(0, 0, -.005), gd, 0, .8);
  for (const k of [-1, 1]) { part(G, new THREE.ConeGeometry(.034, .17, 10).scale(1, 1, .9), gd, k * .085, .085, 0, 0, 0, -k * 1.2); part(G, new THREE.ConeGeometry(.02, .09, 8), gd, k * .06, .125, 0, 0, 0, -k * .8); } part(G, ball(.036, 1, 1, 1.05), gd, 0, .07); part(G, ball(.024, 1, 1, 1.9), gem, 0, .07); part(G, new THREE.CylinderGeometry(.021, .021, .2, 10), paint(0x3a1820, 0x8a3c38, 0xd88868, { pat: 1, ps: 34 }), 0, -.04); part(G, ball(.036), gd, 0, -.15); part(G, ball(.018, 1, 1, 2.1), gem, 0, -.15); return G;
}
function mkBlade(len, w, guard, grip, gem) { // 短劍、匕首：握柄在原點，刀尖朝 +Y
  const G = new THREE.Group(), gd = GOLD(); blade(G, len, w, .07, ST()); part(G, box(.014, len * .55, .05), paint(0x4c4e72, 0x9498ba, 0xdce0f4), 0, len * .42); part(G, box(guard, .03, .05), gd, 0, .06); for (const k of [-1, 1]) part(G, ball(.022), gd, k * guard / 2, .066); part(G, new THREE.CylinderGeometry(.019, .019, .12, 10), grip, 0, 0); part(G, ball(.028), gd, 0, -.07); if (gem) part(G, ball(.016, 1, 1, 2), gem, 0, .06); return G;
}
function mkStaff() { // 法杖：手握在中段偏下，彎月托著水晶，兩側小翼
  const G = new THREE.Group(), wood = paint(0x3a1c2a, 0x8c5240, 0xdca070, { pat: 1, ps: 9 }), gold = GOLD(), gem = paint(0x0c4a90, 0x30c4ec, 0xf0ffff, { spec: .5 }); part(G, new THREE.CylinderGeometry(.024, .019, 1.18, 10), wood, 0, .16); part(G, new THREE.CylinderGeometry(.028, .028, .16, 10), paint(0x3a1830, 0x9a3c5c, 0xf08c94, { pat: 1, ps: 34 }), 0, 0); for (const y of [-.09, .09, .62]) part(G, torus(.029, .009, 14), gold, 0, y, 0, FLAT);
  part(G, new THREE.TorusGeometry(.108, .021, 8, 26, 4.7).rotateZ(-.78), gold, 0, .87); for (const s of [-1, 1]) { part(G, new THREE.ConeGeometry(.022, .1, 8), gold, s * .1, .98, 0, 0, 0, -s * .25); part(G, new THREE.ConeGeometry(.024, .13, 8).scale(1, 1, .6), gold, s * .085, .72, 0, 0, 0, -s * 1.1); } part(G, new THREE.CylinderGeometry(.042, .026, .07, 12), gold, 0, .735); part(G, new THREE.OctahedronGeometry(.066, 0).scale(1, 1.4, 1), gem, 0, .87); part(G, ball(.032), gold, 0, -.44); part(G, new THREE.ConeGeometry(.02, .07, 8), gold, 0, -.49, 0, Math.PI); return G;
}

const load = n => new GLTFLoader().loadAsync(`/assets-src/stripped/${n}.glb`);
const showOnly = (all, on, occ = []) => { for (const m of all) { m.visible = on.includes(m) || occ.includes(m); m.material = occ.includes(m) ? mask : m.userData.mat; } };

const rigOf = async (file, clipFile = file) => { const g = await load(file), c = clipFile === file ? g : await load(clipFile); g.scene.traverse(o => { if (o.isMesh) o.visible = false; }); return { src: g.scene, clips: Object.fromEntries(c.animations.map(a => [a.name, a])), mix: new THREE.AnimationMixer(g.scene) }; };

function preview(id, body, hd, wpn) { // 把三層疊起來直接畫在網頁上
  const z = 3, by = s => Object.fromEntries(s.cells.map(c => [c.id, c.d])), H = by(hd), W = by(wpn), rows = Object.entries(body.meta.anims).flatMap(([n, a]) => (a.hit ? [0, a.hit] : [0]).map(i => [n, i])), cv = document.createElement('canvas'), g = cv.getContext('2d'), w = 170, h = 200; cv.width = w * 8; cv.height = h * rows.length; cv.id = id; cv.style.width = w * 8 * z + 'px';
  const t = document.createElement('canvas'); t.width = t.height = CELL; const tg = t.getContext('2d'), draw = (d, x, y) => { if (!d) return; tg.putImageData(new ImageData(d, CELL, CELL), 0, 0); g.drawImage(t, x, y); };
  rows.forEach(([n, i], r) => { for (let q = 0; q < 8; q++) { const k = `${n}/${q}/${i}`, x = q * w + w / 2 - AX, y = r * h + h - 30 - AY, o = body.meta.head[k]; g.save(); g.beginPath(); g.rect(q * w, r * h, w, h); g.clip(); draw(body.cells.find(c => c.id === k).d, x, y); n === 'dead' ? draw(H[k], x, y) : draw(H[`${n === 'hurt' ? 'hurt' : 'idle'}/${q}/0`], x + o[0], y + o[1]); draw(W[k], x, y); g.restore(); } }); document.getElementById('view').append(cv); return id;
}

/* ---------- 俐落畫法的劍行者：身形修長、盔甲有稜有角、頭髮是尖的 ---------- */
const HR2 = .2, DIM2 = { thigh: .43, shin: .42, up: .28, fore: .26, sh: .195, hipW: .082, waist: .15, torso: .37, neck: .075 };
// 多邊形管：P = [高度, x 半徑, z 半徑, z 位移]，n 邊形；尖角朝前，正面會有一條稜線
function prism(P, n = 6, turn = 0) {
  const pos = [], idx = []; P.forEach(([y, rx, rz = rx, oz = 0]) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28318 + turn; pos.push(Math.sin(a) * rx, y, Math.cos(a) * rz + oz); } });
  for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } for (const [j, f] of [[0, 1], [P.length - 1, 0]]) for (let i = 1; i < n - 1; i++) idx.push(j * n, j * n + (f ? i + 1 : i), j * n + (f ? i : i + 1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// 立體板：平面輪廓加厚度，中間隆起成一條稜；pts 從上到下只寫右半邊 [x, y]
function plate(pts, bulge = .03, thick = .012) {
  const pos = [], idx = []; for (const [x, y] of pts) pos.push(-x, y, 0, 0, y, bulge, x, y, 0, 0, y, -thick); for (let j = 0; j < pts.length - 1; j++) for (let k = 0; k < 4; k++) { const a = j * 4 + k, b = j * 4 + (k + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const SK2 = () => cel(0xeaae90, 0xfcd6b6, 0xffecd4, { facet: 0 });
function sharpHead() {
  const G = new THREE.Group(), r = HR2, f = new THREE.SphereGeometry(r, 28, 22), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / r, z = p.getZ(i) / r; if (y < .1) { const t = (.1 - y) / 1.1; p.setX(i, p.getX(i) * (1 - t * t * .75)); p.setZ(i, p.getZ(i) * (1 - t * .3) + t * .045); } p.setY(i, p.getY(i) * 1.1); } f.computeVertexNormals(); G.add(new THREE.Mesh(tag(f), SK2())); // 下巴收尖
  for (const s of [-1, 1]) { const e = new THREE.Mesh(tag(new THREE.SphereGeometry(.036, 8, 6).scale(.5, 1.3, .8)), SK2()); e.position.set(s * r * .96, -.02, -.01); G.add(e); }
  const L = [], cap = new THREE.SphereGeometry(r * 1.08, 14, 9, 0, 6.2832, 0, 1.75).rotateX(-.5).toNonIndexed(); cap.deleteAttribute('uv'); cap.setAttribute('tt', new THREE.Float32BufferAttribute(new Float32Array(cap.attributes.position.count).fill(.5), 1)); L.push(tag(cap));
  // 一大束一大束的尖髮：菱形斷面，髮尾直線收尖。from/to = [方位, 仰角, 離頭皮倍數]
  const spike = (A, B, w, lift = .1, th = .42) => { const N = 6, P = [], T = [], idx = [], pt = ([a, e, q]) => V(Math.sin(a) * Math.cos(e), Math.sin(e) * 1.08, Math.cos(a) * Math.cos(e)).multiplyScalar(r * q), a0 = pt(A), b0 = pt(B), mid = a0.clone().add(b0).multiplyScalar(.5).normalize().multiplyScalar(r * (Math.max(A[2], 1.06) + lift)), at = t => a0.clone().multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(b0, t * t);
    for (let i = 0; i <= N; i++) { const t = i / N, c = at(t), tg = at(Math.min(1, t + .03)).sub(at(Math.max(0, t - .03))).normalize(), nn = c.clone().normalize(), sd = V(0, 0, 0).crossVectors(tg, nn).normalize(), h = r * w * (t < .35 ? .6 + t * 1.14 : (1 - t) / .65) + .0008; for (const [u, v] of [[1, 0], [0, th * 1.5], [-1, 0], [0, -th * .6]]) { P.push(...c.clone().addScaledVector(sd, u * h).addScaledVector(nn, v * h).toArray()); T.push(t); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const x = i * 4 + k, y = i * 4 + (k + 1) % 4; idx.push(x, y, x + 4, y, y + 4, x + 4); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('tt', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(idx); g.computeVertexNormals(); L.push(tag(g.toNonIndexed())); };
  // 後腦：三層往後往下刺；側邊：鬢角；上面：往後梳的短刺；前面：斜瀏海
  for (const [a, e, q] of [[3.14, -.55, 1.45], [2.6, -.5, 1.5], [3.7, -.5, 1.5], [2.1, -.42, 1.45], [4.18, -.42, 1.45]]) spike([a, .5, 1.02], [a, e, q * 1.08], .52, .12);
  for (const [a, e, q] of [[2.85, .02, 1.62], [3.45, .02, 1.62], [2.3, .1, 1.6], [3.98, .1, 1.6], [1.8, .0, 1.5], [4.48, .0, 1.5]]) spike([a, .95, 1.02], [a + (a > 3.14 ? .12 : -.12), e, q * 1.14], .52, .14);
  for (const [a, e, q] of [[3.14, .55, 1.9], [2.35, .62, 1.82], [3.95, .5, 1.85], [1.6, .55, 1.66], [4.68, .62, 1.7]]) spike([a * .3 + 2.2, 1.35, 1.02], [a, e, q], .5, .1);
  for (const s of [-1, 1]) { spike([s * 1.25, .7, 1.03], [s * 1.12, -.72, 1.1], .3, .1); spike([s * 1.55, .7, 1.03], [s * 1.5, -.5, 1.28], .32, .12); }
  for (const [a, b, e, q, w] of [[-.55, -1.02, -.3, 1.2, .36], [-.3, -.56, .06, 1.26, .4], [-.02, -.04, .04, 1.3, .4], [.25, .5, .16, 1.28, .38], [.6, 1.0, -.24, 1.2, .36]]) spike([a, 1.15, 1.04], [b, e, q], w, .16);
  spike([.3, 1.3, 1.05], [-.8, .8, 1.62], .36, .22); spike([-.1, 1.35, 1.05], [.75, .95, 1.6], .36, .22); spike([.1, 1.4, 1.05], [-.05, .98, 1.5], .32, .3);
  for (const g of L) { g.deleteAttribute('uv'); if (g.index) throw Error('index'); } G.add(new THREE.Mesh(mergeGeometries(L), cel(0x74352c, 0xbc6c3c, 0xffcf84, { band: .42 }))); return G;
}
// 眼睛細長、眼尾上揚；正面 6 格寬
const EYE2 = { front: ['...LLL', 'LLLLLL', 'LWDDWL', '.WIDW.', '.WCIW.'], side: ['..LL', 'LLLL', 'WDDL', 'WID.', 'WCI.'], pal: { L: '2a0f1c', D: '14204c', I: '2c78d0', C: '8ce0ff', W: 'fff4ea' } };
function faceSharp(d, head, mood) {
  const r = HR2, c = head.getWorldPosition(V(0, 0, 0)), q = head.getWorldQuaternion(new THREE.Quaternion()), view = cam.getWorldDirection(V(0, 0, 0)).negate(), right = V(1, 0, 0).applyQuaternion(cam.quaternion), spot = (x, y, z) => { const w = V(x, y, z).normalize().applyQuaternion(q); return { k: w.dot(view), p: proj(w.multiplyScalar(r).add(c)) }; };
  for (const s of [-1, 1]) { let { k, p: [x, y] } = spot(Math.sin(s * .45), -.14, Math.cos(s * .45)); if (k < .26) continue; const wide = k > .66, sx = V(s, 0, 0).applyQuaternion(q).dot(right) > 0 ? 1 : -1; if (!wide) x -= Math.sign(x - proj(c)[0]) * 2;
    if (mood === 'hurt') { for (const [i, j] of [[-2, -2], [-1, -1], [0, 0], [1, 0], [-1, 1], [-2, 2]]) put(d, x + i * sx, y + j, EYE2.pal.L); continue; }
    const rows = wide ? EYE2.front : EYE2.side, W = rows[0].length; rows.forEach((row, j) => [...row].forEach((ch, i) => { if (EYE2.pal[ch]) put(d, x + (sx > 0 ? i : W - 1 - i) - (W >> 1), y + j - 2, EYE2.pal[ch]); })); for (let i = 0; i < (wide ? 4 : 3); i++) put(d, x + sx * (i - 1), y - 4 - (i > 1 ? 1 : 0), '6a3028'); }
  const m = spot(0, -.62, .8); if (m.k > .3) { const [x, y] = m.p; for (const i of mood === 'hurt' ? [-1, 0, 1] : [0, 1]) put(d, x + i, y, '9c4a44'); }
}
function dressSharp(d) {
  const steel = cel(0x5c6692, 0xb2bedc, 0xffffff, { gloss: 1 }), dkst = cel(0x2c3154, 0x6a769e, 0xc8d4ec, { gloss: .8 }), gold = cel(0x7a3c1c, 0xdc9c34, 0xfff4a0, { gloss: .8 }), red = cel(0x6a1028, 0xc42c34, 0xff7a50), redin = cel(0x3c0a20, 0x74182c, 0xa82c38), white = cel(0x8c7c98, 0xece4dc, 0xffffff), blue = cel(0x182458, 0x3458b0, 0x78b0f0), cloth2 = cel(0x20223e, 0x414872, 0x7480ae), hide = cel(0x34181c, 0x744030, 0xc08050), gem = cel(0x0c3a8c, 0x28a0f0, 0xe0ffff, { gloss: 1 }), S = d.sg, T = Math.PI / 6;
  d.add('head', prism([[-.09, .05], [.06, .045]], 8), SK2()); d.add('chest', prism([[.33, .1, .085], [.4, .075, .07]], 8), cloth2);
  // 軀幹：倒三角胸甲、收緊的腰、V 形腰甲
  d.add('chest', prism([[-.07, .1, .075], [.0, .098, .075], [.08, .125, .09], [.2, .172, .118, .012], [.29, .168, .1], [.35, .09, .07]], 8, Math.PI / 8), dkst); d.add('chest', plate([[.03, .31], [.13, .3], [.158, .22], [.12, .1], [.05, .03], [0, -.01]], .075), steel, 0, 0, .075); d.add('chest', plate([[.05, .3], [.13, .28], [.15, .16], [.09, .02], [0, -.02]], .05), steel, 0, 0, -.07, 0, Math.PI);
  for (const s of [-1, 1]) { d.add('chest', box(.15, .016, .02), gold, s * .085, .272, .118, 0, s * .45, s * -.28); d.add('chest', box(.135, .014, .016), gold, s * .055, .045, .12, 0, s * .45, s * .72); } d.add('chest', plate([[0, .06], [.032, 0], [0, -.075]], .022), gold, 0, .19, .145); d.add('chest', plate([[0, .028], [.016, 0], [0, -.034]], .016), gem, 0, .19, .164);
  d.add('hips', prism([[-.09, .06, .05], [-.05, .118, .085], [.05, .118, .085], [.13, .098, .075], [.17, .098, .075]], 8, Math.PI / 8), cloth2); d.add('hips', prism([[.055, .124, .09], [.1, .118, .088]], 8, Math.PI / 8), hide); d.add('hips', plate([[.02, .04], [.045, .02], [.03, -.03], [0, -.045]], .02), gold, 0, .08, .092);
  // 護頸
  for (const s of [-1, 1]) d.add('chest', plate([[.02, .09], [.07, .06], [.075, 0], [0, -.03]], .02), steel, s * .075, .34, .03, -.15, s * .95, s * -.2);
  // 腰側三片尖裙甲，前後長戰袍
  for (const s of [-1, 1]) { const b = s * S > 0 ? 'sidel' : 'sider'; for (const [a, h, o] of [[.9, .2, 0], [1.6, .24, .012], [2.3, .2, 0]]) { d.add(b, plate([[.06, .05], [.078, -.05], [.06, -h + .05], [0, -h]], .03), steel, Math.sin(s * a) * (.13 + o), .04, Math.cos(a) * (.1 + o), .0, s * a, 0); d.add(b, plate([[.05, .0], [.052, -.02], [.0, -.045]], .012), gold, Math.sin(s * a) * (.152 + o), .04 - h + .075, Math.cos(a) * (.122 + o), 0, s * a, 0); } }
  d.add('front', plate([[.055, .05], [.085, -.3], [.0, -.44]], .012, .004), gold, 0, 0, .118, -.08); d.add('front', plate([[.045, .05], [.071, -.295], [.0, -.415]], .014, .004), white, 0, 0, .124, -.08); d.add('front', plate([[.018, .05], [.03, -.28], [.0, -.34]], .012, .003), blue, 0, 0, .132, -.08);
  d.add('back', plate([[.075, .05], [.11, -.28], [.0, -.42]], .012, .004), white, 0, 0, -.105, .06, Math.PI);
  // 披風：大塊摺面、鋸齒下襬
  const cape = (o, m) => { const n = 9, P = [], idx = []; for (let j = 0; j <= 5; j++) for (let i = 0; i < n; i++) { const t = j / 5, q = i / (n - 1) * 2 - 1, zig = i % 2 ? 1 : -1; P.push(q * (.15 + t * .17), .02 - t * (.82 - Math.abs(q) * .1 + (j === 5 ? zig * .035 : 0)), -.1 - t * .1 - (1 - q * q) * .05 + zig * t * .028 + o); } for (let j = 0; j < 5; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); d.add('cape', g, m); }; cape(0, red); cape(.012, redin); d.add('cape', plate([[0, .1], [.03, .03], [.08, 0], [.03, -.03], [0, -.13]], .012), gold, 0, -.32, -.225, .12, Math.PI);
  for (const [c, s] of [['l', S], ['r', -S]]) {
    // 手：上臂窄、前臂甲外翻成尖角、拳頭是方的
    d.add('ua' + c, prism([[.03, .035], [-.06, .054, .05], [-.16, .046, .044], [-.28, .036]], 6), cloth2);
    // 肩甲：外翻的六角尖殼，分三層疊下來；最上層跟著身體，不會隨手臂亂轉
    const P3 = (k, y, m, e = 0) => prism([[y - .05 * k, .118 * k + e, .125 * k + e], [y + .01 * k, .11 * k + e, .115 * k + e], [y + .06 * k, .06 * k + e, .07 * k + e, 0], [y + .078 * k, .008, .01]], 6, T);
    d.add('chest', P3(1.02, 0, steel), steel, s * .228, .318, 0, 0, 0, s * -.42); d.add('chest', prism([[-.062, .126, .133], [-.04, .125, .132]], 6, T), gold, s * .228, .318, 0, 0, 0, s * -.42); d.add('chest', plate([[0, .085], [.034, .03], [.026, -.02], [0, -.06]], .03), gold, s * .3, .36, 0, 0, s * Math.PI / 2, s * -.5);
    d.add('ua' + c, prism([[-.115, .092, .092], [-.05, .084, .086], [-.01, .06, .062]], 6, T), steel, s * .012); d.add('ua' + c, prism([[-.175, .076, .078], [-.115, .068, .07]], 6, T), steel, s * .008); for (const [y, q] of [[-.115, .096], [-.175, .08]]) d.add('ua' + c, prism([[y - .004, q, q], [y + .012, q - .002, q - .002]], 6, T), gold, s * .01);
    d.add('fa' + c, prism([[.03, .036], [-.05, .044], [-.2, .032], [-.24, .03]], 6), cloth2); d.add('fa' + c, prism([[.015, .066, .06], [-.03, .062, .058], [-.13, .05, .046], [-.215, .038, .036]], 6, T), steel); d.add('fa' + c, plate([[0, .1], [.034, .02], [.028, -.1], [0, -.15]], .024), dkst, s * .052, -.03, 0, 0, s * Math.PI / 2, 0); d.add('fa' + c, prism([[-.198, .046, .044], [-.222, .046, .044]], 6, T), gold);
    d.add('ha' + c, box(.058, .07, .07), hide, 0, -.04, 0); d.add('ha' + c, plate([[.03, .04], [.032, -.01], [0, -.045]], .02), steel, s * .03, -.025, 0, 0, s * Math.PI / 2, 0); d.add('ha' + c, box(.024, .05, .028), hide, -s * .03, -.03, .03);
    // 腿：大腿甲、尖膝甲、脛甲、尖頭鐵靴
    d.add('th' + c, prism([[.04, .05], [-.03, .08, .078], [-.2, .066, .066], [-.4, .044, .046], [-.45, .044]], 7), cloth2); d.add('th' + c, plate([[.05, .06], [.066, -.03], [.05, -.16], [0, -.2]], .035), steel, 0, -.13, .058, .03); d.add('th' + c, plate([[.03, .06], [.045, -.02], [0, -.13]], .02), dkst, s * .066, -.14, 0, 0, s * Math.PI / 2);
    d.add('sh' + c, prism([[.02, .044], [-.1, .056, .06, -.01], [-.24, .042, .044], [-.42, .034, .036]], 7), hide); d.add('sh' + c, prism([[-.06, .062, .066], [-.14, .062, .066, -.004], [-.28, .048, .05], [-.4, .044, .046]], 6), steel); d.add('sh' + c, prism([[-.055, .068, .072], [-.08, .067, .071]], 6), gold); d.add('sh' + c, plate([[0, .085], [.045, .03], [.05, -.02], [0, -.1]], .04), steel, 0, .0, .045); d.add('sh' + c, plate([[0, .03], [.02, 0], [0, -.04]], .02), gold, 0, .01, .078);
    d.add('ft' + c, prism([[-.085, .046, .13, .06], [-.055, .05, .12, .05], [-.01, .042, .062, .0], [.04, .038, .042, -.01]], 6), steel); d.add('ft' + c, prism([[-.1, .05, .136, .062], [-.082, .05, .136, .062]], 6), dkst); d.add('ft' + c, plate([[.03, .05], [.035, 0], [0, -.075]], .02), dkst, 0, -.04, .1, -1.0);
  }
}
function sharpSword() { // 大劍：菱形斷面劍身，兩面一亮一暗
  const G = new THREE.Group(), gd = cel(0x7a3c1c, 0xdc9c34, 0xfff4a0, { gloss: .8 }), st = cel(0x565c88, 0xc0cce8, 0xffffff), gem = cel(0x0c3a8c, 0x28a0f0, 0xe0ffff), b = (p, z, t, m, y = 0) => part(G, plate(p, z, t), m, 0, y);
  b([[0, 1.14], [.05, .98], [.046, .3], [.062, .2], [.045, .1]], .022, .022, st); b([[0, .84], [.017, .76], [.02, .2]], .034, .034, cel(0x243c80, 0x4c84d8, 0xa8dcff)); for (const s of [-1, 1]) { part(G, plate([[0, .17], [.028, .05], [.022, -.02], [0, -.04]], .026, .026), gd, s * .05, .085, 0, 0, 0, -s * 1.25); part(G, plate([[0, .1], [.018, .02], [0, -.02]], .02, .02), gd, s * .04, .12, 0, 0, 0, -s * .7); }
  b([[0, .05], [.034, 0], [0, -.05]], .036, .036, gd, .08); b([[0, .026], [.017, 0], [0, -.026]], .046, .046, gem, .08); part(G, prism([[-.15, .017], [.05, .02]], 6), cel(0x34101c, 0x842c34, 0xd06048)); b([[0, .035], [.032, 0], [0, -.045]], .034, .034, gd, -.17); return G;
}

/* ---------- 每個職業要輸出的動作（職業名稱同 js/jobs.js） ---------- */
const cut = (c, a) => ({ c, t: a });
const JOBS = {
  hero: { dress: dressHero, hat: heroBand, right: ['2H_Sword', mkSword], anims: h => ({ idle: h.loop('2H_Melee_Idle', 6), run: h.loop('Running_A', 8), atk1: h.hit('2H_Melee_Attack_Slice', .06, -3, 3), atk2: h.hit('1H_Melee_Attack_Slice_Horizontal', .06, -3, 3), atk3: h.hit('1H_Melee_Attack_Slice_Diagonal', .06, -3, 3), atk4: h.hit('2H_Melee_Attack_Chop', .075, -4, 3), spin: h.loop('2H_Melee_Attack_Spinning', 8), dash: cut('2H_Melee_Attack_Stab', [.02, .1, .2, .34]) }) },
  hero2: { sharp: true, dim: DIM2, r: HR2, dress: dressSharp, head: sharpHead, right: ['2H_Sword', sharpSword], anims: h => JOBS.hero.anims(h) },
  novice: { dress: dressNovice, hat: noviceGoggles, right: ['1H_Sword', () => mkBlade(.64, .034, .16, HIDE())], anims: h => ({ idle: h.loop('Idle', 6), run: h.loop('Running_A', 8), atk1: h.hit('1H_Melee_Attack_Slice_Diagonal', .06, -3, 3), atk2: h.hit('1H_Melee_Attack_Slice_Horizontal', .06, -3, 3) }) },
  thief: { masked: true, dress: dressThief, hat: thiefBand, right: ['1H_Sword', () => mkBlade(.5, .038, .13, paint(0x083e4a, 0x209c94, 0x92f4d4, { pat: 1, ps: 40 }), paint(0x4c1034, 0xc43a72, 0xffc0d0))], left: ['1H_Sword_Offhand', () => mkBlade(.5, .038, .13, paint(0x083e4a, 0x209c94, 0x92f4d4, { pat: 1, ps: 40 }), paint(0x4c1034, 0xc43a72, 0xffc0d0))], anims: h => ({ idle: h.loop('Idle', 6), run: h.loop('Running_B', 8), atk1: h.hit('1H_Melee_Attack_Slice_Diagonal', .06, -3, 3), atk2: h.hit('Dualwield_Melee_Attack_Slice', .06, -3, 3), atk3: h.hit('1H_Melee_Attack_Stab', .06, -3, 3), atk4: h.hit('Dualwield_Melee_Attack_Chop', .07, -4, 3), spin: h.loop('2H_Melee_Attack_Spinning', 8), dash: cut('Dualwield_Melee_Attack_Stab', [.08, .2, .32, .45]) }) },
  mage: { upright: ['Idle', 'Running_A', 'Hit_A'], dress: dressMage, hat: mageHat, right: ['1H_Sword', mkStaff], anims: h => ({ idle: h.loop('Idle', 6), run: h.loop('Running_A', 8), atk1: { ...cut('Spellcast_Shoot', h.span('Spellcast_Shoot', 7, 0, .8)), hit: 3 }, atk4: { ...cut('Spellcast_Raise', h.span('Spellcast_Raise', 8, .05, .75)), hit: 4 } }) },
};
async function bakeHero(id = 'hero') {
  const J = JOBS[id]; SHARP = !!J.sharp; const quick = new URLSearchParams(location.search).get('quick'); // ?quick=idle,atk1 只在網頁上預覽，不存檔
  const { src, clips, mix } = await rigOf('Knight'), d = new Doll(src, J.dim); J.dress(d); scene.add(d.root); let act;
  // 武器跟著原本模型的武器節點轉；左右手各一把
  const arms = [['r', J.right], ['l', J.left]].filter(a => a[1]).map(([side, [node, make]]) => { const o = make(), old = src.getObjectByName(node), bb = new THREE.Box3().setFromBufferAttribute(old.geometry.attributes.position); scene.add(o); return { o, side, old, flip: Math.abs(bb.min.y) > bb.max.y }; }), sword = arms[0].o;
  const place = (a, p) => { a.o.position.copy(p); a.old.getWorldQuaternion(a.o.quaternion); if (a.flip) a.o.rotateZ(Math.PI); if (J.upright?.includes(act.getClip().name)) a.o.quaternion.copy(d.b.chest.quaternion).multiply(Q().setFromEuler(new THREE.Euler(.12, 0, d.sg * .1))); a.o.updateMatrixWorld(true); }; // upright：平常把法杖直立拿著
  const pose = (n, t, dead = false, wind = 0) => { if (!act || act.getClip().name !== n) { mix.stopAllAction(); act = mix.clipAction(clips[n]); act.play(); } act.time = Math.max(0, Math.min(t, clips[n].duration - .001)); mix.update(0); src.updateMatrixWorld(true); d.solve({ dead, wind, grip: n.startsWith('2H') && id.startsWith('hero') ? w => { place(arms[0], w); return sword.localToWorld(V(0, -.13, 0)); } : null }); for (const a of arms) place(a, V(0, -.035, 0).applyQuaternion(d.b['ha' + a.side].quaternion).add(d.J['w' + a.side])); };
  const head = J.head ? J.head() : makeHead(id === 'mage'), hold = new THREE.Group(); J.hat?.(head); hold.add(head); scene.add(hold); scene.updateMatrixWorld(true);
  const all = []; scene.traverse(o => { if (o.isMesh) { o.userData.mat = o.material; o.frustumCulled = false; all.push(o); } }); const inside = p => all.filter(m => { let q = m; while (q) { if (q === p) return true; q = q.parent; } }), HM = inside(head), WM = arms.flatMap(a => inside(a.o)), BM = all.filter(m => !HM.includes(m) && !WM.includes(m)), HO = (J.r || HR) * .95 + .05;
  const peak = n => { let best = 0, bt = 0, p = null; const L = clips[n].duration; for (let i = 0; i <= 90; i++) { pose(n, L * i / 90); const q = sword.localToWorld(V(0, 1, 0)); if (p && q.distanceTo(p) > best) { best = q.distanceTo(p); bt = L * i / 90; } p = q; } return bt; };
  const h = { span: (c, n, a, b) => Array.from({ length: n }, (_, i) => clips[c].duration * (a + (b - a) * i / (n - 1))), loop: (c, n) => ({ c, t: Array.from({ length: n }, (_, i) => clips[c].duration * i / n), loop: true }), hit: (c, dt, a, z) => { const p = peak(c); return { c, t: Array.from({ length: z - a + 1 }, (_, i) => p + (i + a) * dt + (i + a > 0 ? dt * .5 : 0)), hit: -a }; } };
  const A = { ...J.anims(h), hurt: { c: 'Hit_A', t: [.08, .2, .4] }, dead: { c: 'Death_A', t: [.05, .2, .35, .5, .65, .79] } };
  const body = new Sheet(id + '_body', 128), wpn = new Sheet(id === 'hero' ? 'hero_sword' : id + '_weapon', 32), hd = new Sheet(id + '_head', 72); body.meta.head = {};
  hold.rotation.set(-.12, 0, 0); hold.updateMatrixWorld(true); showOnly(all, HM); { for (const mood of ['idle', 'hurt']) for (let q = 0; q < 8; q++) { setDir(q); const o = outline(shot()); face(o, head, mood, J.masked); hd.add(`${mood}/${q}/0`, o); } hd.meta.anims = { idle: { n: 1 }, hurt: { n: 1 } }; }
  for (const [name, a] of Object.entries(A)) { if (quick && !quick.split(',').includes(name)) continue; log(id + ' ' + name); body.meta.anims[name] = { n: a.t.length, hit: a.hit, loop: a.loop }; const dead = name === 'dead';
    for (let i = 0; i < a.t.length; i++) { pose(a.c, a.t[i], dead, name === 'run' ? .45 + Math.sin(i * 1.57) * .1 : name === 'dash' ? .7 : a.loop ? .05 + Math.sin(i / a.t.length * 6.2832) * .05 : dead ? 0 : .22); if (dead) d.b.head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.65 * Math.min(1, i / 2), 0, 0))); /* 倒下時收下巴，才看得到臉 */ const hp = V(0, HO, 0).applyQuaternion(d.b.head.quaternion).add(d.J.neck); hold.position.copy(hp); hold.quaternion.copy(d.b.head.quaternion); hold.updateMatrixWorld(true);
      for (let q = 0; q < 8; q++) { setDir(q); const k = `${name}/${q}/${i}`, c = proj(hp); body.meta.head[k] = [c[0] - AX, c[1] - AY]; showOnly(all, BM); body.add(k, outline(shot())); showOnly(all, WM, [...BM, ...HM]); wpn.add(k, outline(shot(), .42)); if (dead) { showOnly(all, HM); const o = outline(shot()); face(o, head, 'hurt', J.masked); hd.add(k, o); } } await new Promise(r => setTimeout(r)); } }
  scene.remove(d.root, hold, ...arms.map(a => a.o)); const out = []; if (quick) return [preview(id, body, hd, wpn)]; for (const s of [body, wpn, hd]) out.push(await s.save()); return out;
}

try {
  const only = (new URLSearchParams(location.search).get('only') || 'hero,novice,thief,mage').split(','), out = [];
  for (const j of only) if (JOBS[j]) out.push(...await bakeHero(j));
  log('完成：' + out.join('　'));
} catch (e) { log('錯誤：' + e.message); console.error(e); }
