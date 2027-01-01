// 怪物：把動作輸出成 8 方向點陣圖（縮小、限色、描邊，存成 PNG）。四個職業的角色圖在 bake-hero.js。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { monsters } from './monsters.js';

const CELL = 224, SS = 4, PPU = 54, AX = 112, AY = 164, PITCH = 30 * Math.PI / 180; // 每公尺 54 像素，腳底錨點 (112,164)
const log = t => document.getElementById('log').textContent = t, V = (x, y, z) => new THREE.Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(CELL * SS, CELL * SS, false); renderer.setClearColor(0, 0);
const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-AX / PPU, (CELL - AX) / PPU, AY / PPU, -(CELL - AY) / PPU, .1, 60); scene.add(cam, cam);
const key = new THREE.DirectionalLight(0xfff4e0, 2.5); key.position.set(-3, 5, 4); cam.add(key, key.target); key.target.position.set(0, 0, -4); scene.add(new THREE.HemisphereLight(0xe8ecff, 0x8d7fa8, 1.75));
const setDir = d => { const a = -d * Math.PI / 4; cam.position.set(Math.sin(a) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(a) * Math.cos(PITCH)).multiplyScalar(20); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); };
const proj = p => { const q = p.clone().project(cam); return [Math.round((q.x * .5 + .5) * CELL), Math.round((-q.y * .5 + .5) * CELL)]; };

// 每種材質給三個顏色（暗/中/亮），像點陣畫師的色階；g 有值＝皺褶、s 有值＝金屬反光
const hex = c => { c = c >>> 0; return new THREE.Vector3((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); };
const paint = (d, m, l, { fold = 0, spec = 0, vc = false, streak = 0 } = {}) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { d: { value: hex(d) }, m: { value: hex(m) }, l: { value: hex(l) }, fold: { value: fold }, spec: { value: spec }, streak: { value: streak } }, vertexShader: `varying vec3 vN, vP; attribute float tt; varying float vT; attribute float pid; varying float vI; void main(){ vN = normalMatrix * normal; vP = position; vT = tt; vI = pid; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `uniform vec3 d, m, l; uniform float fold, spec, streak; varying vec3 vN, vP; varying float vT, vI; void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; float k = dot(n, normalize(vec3(-.5, .72, .5))) * .5 + .5; k = pow(k, 1.25);
    k += fold * sin(vP.y * 46. + sin(vP.x * 21. + vP.z * 17.) * 1.9) * .5; k += spec * (smoothstep(.86, .97, dot(n, normalize(vec3(-.42, .55, .75)))) * .7 + sin(n.y * 7. + n.x * 4.) * .14); if (streak > 0.) k += streak * (smoothstep(.12, .3, vT) - smoothstep(.36, .62, vT)) * .8 - streak * .35 + (fract(vI * .618) - .5) * streak * .7;
    k = clamp(k, 0., 1.); k = floor(k * 6. + .5) / 6.; vec3 c = k < .5 ? mix(d, m, k * 2.) : mix(m, l, k * 2. - 1.); float rim = smoothstep(.55, 0., n.z) * step(0., n.x); c = mix(c, c * .8 + vec3(.12, .08, .16), rim * .5); gl_FragColor = vec4(c, 1.); }` });
const toon = o => { const c = new THREE.Color(o.color ?? 0xffffff), h = c.getHex(); const M = f => new THREE.Color(h).multiplyScalar(1).getHex(); const v = hex(h), dk = [v.x * .42 + .06, v.y * .36 + .02, v.z * .45 + .08], lt = [v.x + (1 - v.x) * .6, v.y + (1 - v.y) * .58, v.z + (1 - v.z) * .45], H = a => (Math.round(a[0] * 255) << 16) | (Math.round(a[1] * 255) << 8) | Math.round(a[2] * 255); return paint(H(dk), h, H(lt), { spec: o.spec || 0 }); };
const idMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'attribute float pid; varying float vI, vZ; void main(){ vI = pid; vec4 p = modelViewMatrix * vec4(position, 1.); vZ = (-p.z - 14.) / 12.; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float vI, vZ; void main(){ float z = clamp(vZ, 0., .999) * 255.; gl_FragColor = vec4(floor(vI + .5) / 255., floor(z) / 255., fract(z), 1.); }' });
let PID = 0; const tag = (g, id) => { const n = g.attributes.position.count; id ??= PID = PID % 254 + 1; g.setAttribute('pid', new THREE.Float32BufferAttribute(new Float32Array(n).fill(id), 1)); if (!g.attributes.tt) g.setAttribute('tt', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); return g; };
const mask = new THREE.MeshBasicMaterial({ colorWrite: false });

/* ---------- 每一格：縮圖 → 限色 → 描邊 ---------- */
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
  const s = o.slice(); for (let y = 1; y < CELL - 1; y++) for (let x = 1; x < CELL - 1; x++) { const q = y * CELL + x; if (!I[q]) continue; let e = 0; for (const p of [q - 1, q + 1, q - CELL, q + CELL]) if (I[p] && I[p] !== I[q] && Z[q] - Z[p] > .012) e = Math.max(e, Z[q] - Z[p] > .05 ? 1 : .55); if (e) { const k = q * 4, f = 1 - .5 * e; o[k] = s[k] * f + 10 * e; o[k + 1] = s[k + 1] * f; o[k + 2] = s[k + 2] * f + 12 * e; } }
  return o;
}
function outline(d, dark = .3) {
  const o = d.slice(), at = (x, y) => x < 0 || y < 0 || x >= CELL || y >= CELL ? 0 : (y * CELL + x) * 4;
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const k = at(x, y); if (d[k + 3]) continue; let r = 0, g = 0, b = 0, n = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (x + i < 0 || y + j < 0 || x + i >= CELL || y + j >= CELL) continue; const q = at(x + i, y + j); if (d[q + 3]) { r += d[q]; g += d[q + 1]; b += d[q + 2]; n++; } } if (n) { o[k] = r / n * dark + 14; o[k + 1] = g / n * dark + 6; o[k + 2] = b / n * dark + 16; o[k + 3] = 255; } }
  return o;
}
class Sheet {
  constructor(name, colors) { this.name = name; this.colors = colors; this.cells = []; this.meta = { ppu: PPU, anims: {} }; }
  add(id, d) { this.cells.push({ id, d }); }
  async save() {
    // 限色（k-means），讓整張圖像手工調色盤
    const S = []; for (const c of this.cells) for (let k = 0; k < c.d.length; k += 4) if (c.d[k + 3] && Math.random() < .12) S.push([c.d[k], c.d[k + 1], c.d[k + 2]]);
    const P = [S[0].slice()]; while (P.length < this.colors) { let bd = -1, bs; for (let i = 0; i < 700; i++) { const s = S[Math.random() * S.length | 0]; let m = 1e9; for (const p of P) m = Math.min(m, (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 * 1.5 + (p[2] - s[2]) ** 2); if (m > bd) { bd = m; bs = s; } } P.push(bs.slice()); }
    const near = (r, g, b) => { let m = 1e9, j = 0; for (let i = 0; i < P.length; i++) { const p = P[i], e = (p[0] - r) ** 2 + (p[1] - g) ** 2 * 1.5 + (p[2] - b) ** 2; if (e < m) { m = e; j = i; } } return j; };
    for (let it = 0; it < 7; it++) { const A = P.map(() => [0, 0, 0, 0]); for (let i = 0; i < S.length; i += 3) { const s = S[i], a = A[near(...s)]; a[0] += s[0]; a[1] += s[1]; a[2] += s[2]; a[3]++; } A.forEach((a, i) => { if (a[3]) P[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; }); }
    // 裁掉空白後排進一張大圖
    const R = this.cells.map(c => { let x0 = CELL, y0 = CELL, x1 = -1, y1 = -1; for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (c.d[(y * CELL + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return x1 < 0 ? { c, w: 0, h: 0, x0: 0, y0: 0 } : { c, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; });
    const W = 2048; let x = 1, y = 1, sh = 0; for (const r of [...R].sort((a, b) => b.h - a.h)) { if (x + r.w + 1 > W) { x = 1; y += sh + 1; sh = 0; } r.x = x; r.y = y; x += r.w + 1; sh = Math.max(sh, r.h); }
    const H = Math.ceil((y + sh + 1) / 4) * 4, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), F = {};
    for (const r of R) { F[r.c.id] = [r.x, r.y, r.w, r.h, r.x0 - AX, r.y0 - AY]; for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { const k = ((j + r.y0) * CELL + i + r.x0) * 4; if (!r.c.d[k + 3]) continue; const p = P[near(r.c.d[k], r.c.d[k + 1], r.c.d[k + 2])], q = ((j + r.y) * W + i + r.x) * 4; im.data[q] = p[0]; im.data[q + 1] = p[1]; im.data[q + 2] = p[2]; im.data[q + 3] = 255; } }
    g.putImageData(im, 0, 0); this.meta.w = W; this.meta.h = H; this.meta.frames = F;
    const png = await new Promise(r => cv.toBlob(r)); for (const [n, b] of [[this.name + '.png', png], [this.name + '.json', JSON.stringify(this.meta)]]) { const q = await fetch('/save/' + n, { method: 'POST', body: b }); if (!q.ok) throw Error('存檔失敗 ' + n); }
    document.getElementById('view').append(cv); return `${this.name}: ${W}x${H} ${R.length} 格 ${(png.size / 1024) | 0}KB`;
  }
}
const put = (d, x, y, c) => { if (x < 0 || y < 0 || x >= CELL || y >= CELL) return; const k = (y * CELL + x) * 4, n = parseInt(c, 16); d[k] = n >> 16; d[k + 1] = n >> 8 & 255; d[k + 2] = n & 255; d[k + 3] = 255; };

/* ---------- 修長的人形骨架：動作方向取自原本的動作檔，長度用自己的 ---------- */
const Q = () => new THREE.Quaternion(), lathe = (P, sx = 1, sz = 1, n = 14) => new THREE.LatheGeometry(P.map(([y, r]) => new THREE.Vector2(Math.max(r, .0005), y)), n).scale(sx, 1, sz);
class Doll {
  constructor(src, dim) {
    this.src = src; this.D = { thigh: .4, shin: .38, ankle: .1, up: .27, fore: .25, sh: .185, hipW: .085, waist: .15, torso: .36, neck: .07, ...dim }; this.root = new THREE.Group(); this.b = {}; for (const n of ['hips', 'chest', 'head', 'ual', 'uar', 'fal', 'far', 'hal', 'har', 'thl', 'thr', 'shl', 'shr', 'ftl', 'ftr', 'front', 'back', 'sidel', 'sider']) { this.b[n] = new THREE.Group(); this.root.add(this.b[n]); }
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
    this.J = J; this.root.updateMatrixWorld(true);
  }
}
const flap = (rt, rb, h, a, w, y = 0) => new THREE.CylinderGeometry(rt, rb, h, 8, 4, true, a - w / 2, w).translate(0, y - h / 2, 0).scale(1, 1, .78);
const load = n => new GLTFLoader().loadAsync(`/assets-src/stripped/${n}.glb`);
const showOnly = (all, on, occ = []) => { for (const m of all) { m.visible = on.includes(m) || occ.includes(m); m.material = occ.includes(m) ? mask : m.userData.mat; } };

const rigOf = async (file, clipFile = file) => { const g = await load(file), c = clipFile === file ? g : await load(clipFile); g.scene.traverse(o => { if (o.isMesh) o.visible = false; }); return { src: g.scene, clips: Object.fromEntries(c.animations.map(a => [a.name, a])), mix: new THREE.AnimationMixer(g.scene) }; };
/* ---------- 怪物 ---------- */
function dressBones(d, boss) { // 骷髏：一根一根的骨頭
  const bone = paint(0x6a4a50, 0xcdb494, 0xfff4d6), dk = paint(0x1a0c14, 0x2c1820, 0x4a2c30), cloth = boss ? paint(0x4a1a30, 0x93383e, 0xd88468, { fold: .35 }) : paint(0x4a3230, 0x8a684c, 0xc8a478, { fold: .35 }), iron = paint(0x3e3440, 0x857c80, 0xe0d6c8, { spec: .5 }), gold = paint(0x6a3e2a, 0xb98a48, 0xffe0a0, { spec: .4 }), S = d.sg, B = (n, g, m, ...a) => d.add(n, g, m, ...a), long = (L, r) => lathe([[.03, 0], [.02, r * 1.5], [-.02, r * 1.6], [-.06, r * .8], [-L * .5, r * .7], [-L + .05, r * .8], [-L + .01, r * 1.5], [-L - .02, r * 1.3], [-L - .03, 0]], 1, 1, 10);
  B('hips', new THREE.TorusGeometry(.085, .035, 8, 16).scale(1.25, .8, 1), bone, 0, .0, 0, Math.PI / 2 - .25); for (let i = 0; i < 7; i++) B(i < 3 ? 'hips' : 'chest', new THREE.SphereGeometry(.036, 8, 6).scale(1, .7, 1), bone, 0, i < 3 ? .04 + i * .055 : (i - 3) * .075, -.03);
  for (let i = 0; i < 5; i++) B('chest', new THREE.TorusGeometry([.1, .125, .135, .125, .095][i], .0165, 6, 22).scale(1.08, .8, 1), bone, 0, .04 + i * .062, .015, Math.PI / 2 + .22); B('chest', new THREE.BoxGeometry(.035, .24, .02), bone, 0, .17, .125, -.05); B('chest', lathe([[-.16, .03], [-.13, .04], [.13, .04], [.16, .03]], 1, 1, 8), bone, 0, .335, .02, 0, 0, Math.PI / 2);
  const r = .175; B('head', new THREE.SphereGeometry(r, 22, 16).scale(.95, 1, 1.08), bone, 0, r + .06, 0); B('head', new THREE.BoxGeometry(.15, .07, .13, 2, 1, 2), bone, 0, .06, .085); B('head', new THREE.BoxGeometry(.13, .018, .14), dk, 0, .085, .09); for (const s of [-1, 1]) { B('head', new THREE.SphereGeometry(.052, 10, 8).scale(1, 1.05, .5), dk, s * .066, r + .045, .158); B('head', new THREE.SphereGeometry(.017, 6, 6), new THREE.MeshBasicMaterial({ color: boss ? 0xffc040 : 0xff5a3a }), s * .066, r + .045, .188); } B('head', new THREE.ConeGeometry(.02, .045, 4), dk, 0, r - .02, .18);
  for (const [c, s] of [['l', S], ['r', -S]]) { B('ua' + c, long(d.D.up, .026), bone); B('fa' + c, long(d.D.fore, .021), bone, .016); B('fa' + c, long(d.D.fore, .016), bone, -.022); B('ha' + c, new THREE.SphereGeometry(.045, 8, 6).scale(.8, 1.2, 1), bone, 0, -.04, 0); B('th' + c, long(d.D.thigh, .033), bone); B('sh' + c, long(d.D.shin, .028), bone); B('ft' + c, new THREE.SphereGeometry(.055, 10, 6).scale(.85, .65, 1.9), bone, 0, -.06, .06);
    if (boss) { B('ua' + c, new THREE.SphereGeometry(.125, 14, 10, 0, 6.2832, 0, 1.7), iron, 0, -.01, 0, 0, 0, s * .35); B('ua' + c, new THREE.TorusGeometry(.125, .014, 6, 18), gold, s * .015, -.02, 0, Math.PI / 2, s * .35, 0); B('ua' + c, new THREE.ConeGeometry(.03, .14, 6), bone, s * .06, .13, 0, 0, 0, -s * .4); B('fa' + c, lathe([[-.05, .05], [-.07, .066], [-.2, .05]]), iron); B('sh' + c, lathe([[.02, .05], [-.03, .07], [-.2, .062], [-.32, .046]]), iron); } }
  B('hips', lathe([[.05, .115], [.065, .125], [.1, .12]], 1.05, .82), boss ? gold : cloth); B('front', flap(.12, .16, .34, 0, 1.05, .07), cloth); B('back', flap(.12, .18, .38, Math.PI, 1.8, .07), cloth); if (boss) { B('head', new THREE.SphereGeometry(r * 1.1, 20, 10, 0, 6.2832, 0, 1.35).rotateX(-.15), iron, 0, r + .08, 0); B('head', new THREE.TorusGeometry(r * 1.07, .018, 6, 22), gold, 0, r + .115, .015, Math.PI / 2 - .15); for (const s of [-1, 1]) B('head', new THREE.ConeGeometry(.045, .26, 8), bone, s * .2, r + .24, 0, 0, 0, -s * .6); B('chest', flap(.17, .3, .75, Math.PI, 2.3), cloth, 0, .36, -.02, .1); }
}
async function bakeSkeleton(file, name, scale, boss) {
  const { src, clips, mix } = await rigOf('Skeleton_Minion'), d = new Doll(src, boss ? { sh: .21 } : { sh: .165 }), root = new THREE.Group(); dressBones(d, boss); root.add(d.root); root.scale.setScalar(scale); scene.add(root); const w = new THREE.Group(), slot = src.getObjectByName('handslotr'), add = (g, m, x, y, rz = 0) => { const o = new THREE.Mesh(tag(g), m); o.position.set(x, y, 0); o.rotation.z = rz; w.add(o); }, wood = paint(0x3e2428, 0x80563c, 0xbc8c5c), iron = paint(0x4a4250, 0x9a9498, 0xf4ecdc, { spec: .5 }); d.root.add(w);
  if (boss) { add(new THREE.CylinderGeometry(.024, .024, 1.15, 8), wood, 0, .3); add(new THREE.CylinderGeometry(.26, .26, .035, 16, 1, false, .3, 2.54).rotateX(Math.PI / 2), iron, .0, .72, -Math.PI / 2 + 1.57); add(new THREE.CylinderGeometry(.16, .16, .035, 12, 1, false, 3.44, 2.54).rotateX(Math.PI / 2), iron, 0, .72); } else { const s = new THREE.Shape(); s.moveTo(-.04, .06); s.lineTo(-.045, .62); s.lineTo(.0, .74); s.lineTo(.045, .6); s.lineTo(.03, .42); s.lineTo(.045, .3); s.lineTo(.04, .06); add(new THREE.ExtrudeGeometry(s, { depth: .015, bevelEnabled: false }), iron, 0, 0); add(new THREE.BoxGeometry(.18, .035, .05), wood, 0, .06); add(new THREE.CylinderGeometry(.018, .018, .18, 6), wood, 0, -.03); }
  scene.traverse(o => { o.frustumCulled = false; }); const S = new Sheet(name, 48); let act; const lp = (c, n) => ({ c, loop: true, t: Array.from({ length: n }, (_, i) => clips[c].duration * i / n) }), A = { idle: lp('Idle_Combat', 4), move: lp('Walking_D_Skeletons', 8), atk: { c: '1H_Melee_Attack_Chop', t: [.1, .25, .38, .48, .6, .8], hit: 3 }, hurt: { c: 'Hit_A', t: [.1, .3] }, dead: { c: 'Death_A', t: [.05, .2, .35, .5, .65, .79] } };
  for (const [n, a] of Object.entries(A)) { log(name + ' ' + n); S.meta.anims[n] = { n: a.t.length, hit: a.hit, loop: a.loop }; mix.stopAllAction(); act = mix.clipAction(clips[a.c]); act.play(); for (let i = 0; i < a.t.length; i++) { act.time = a.t[i]; mix.update(0); src.updateMatrixWorld(true); d.solve({ dead: n === 'dead' }); w.position.copy(V(0, -.04, 0).applyQuaternion(d.b.har.quaternion).add(d.J.wr)); slot.getWorldQuaternion(w.quaternion); root.position.z = n === 'dead' ? i / 5 * scale * .7 : 0; root.updateMatrixWorld(true); for (let q = 0; q < 8; q++) { setDir(q); S.add(`${n}/${q}/${i}`, outline(shot())); } await new Promise(r => setTimeout(r)); } }
  scene.remove(root); return S.save();
}
function eyes(d, at, col, big) { for (const s of [-1, 1]) { const p = at(s), view = cam.getWorldDirection(V(0, 0, 0)).negate(); if (p.n.dot(view) < .28) continue; const [x, y] = proj(p.p); const h = 4, w = 2; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (w < 3 || (j && j < h - 1) || i === 1) put(d, x + i, y + j - 2, col); put(d, x + (w > 2 ? 1 : 0), y - 1, 'ffffff'); } if (big > 1) { const m = at(0); if (m.n.dot(cam.getWorldDirection(V(0, 0, 0)).negate()) > .4) { const [x, y] = proj(m.p); for (const [i, j] of [[-2, 2], [-1, 3], [0, 3], [1, 3], [2, 2]]) put(d, x + 1 + i, y + j, col); } } }
async function bakeCritter(name, build) {
  const { root, pose, at, eye, big, scale = .8, colors = 36, anims } = build(), S = new Sheet(name, colors); root.scale.setScalar(scale); scene.add(root);
  const A = anims || { idle: { n: 6, loop: true }, move: { n: 8, loop: true }, atk: { n: 6, hit: 3 }, hurt: { n: 2 }, dead: { n: 5 } };
  for (const [n, a] of Object.entries(A)) { log(name + ' ' + n); S.meta.anims[n] = a; for (let i = 0; i < a.n; i++) { pose(n, i / a.n, i); root.updateMatrixWorld(true); for (let d = 0; d < 8; d++) { setDir(d); const o = outline(shot(), .45); if (eye && !(n === 'dead' && i > 2)) eyes(o, at, n === 'hurt' || n === 'dead' ? '7a1f2b' : eye, big); S.add(`${n}/${d}/${i}`, o); } } await new Promise(r => setTimeout(r)); }
  scene.remove(root); return S.save();
}
const mesh = (g, c, p, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(tag(g), c.isMaterial ? c : toon({ color: c })); m.position.set(x, y, z); m.frustumCulled = false; p.add(m); return m; };
const squash = (n, k, i) => n === 'idle' ? [1 + Math.sin(k * 6.283) * .05, 0, 0] : n === 'move' ? [k < .2 ? .78 : k < .75 ? 1.14 : .84, Math.max(0, Math.sin((k - .15) / .65 * Math.PI)) * .42 * (k > .15 && k < .8 ? 1 : 0), 0] : n === 'atk' ? [[.8, .72, 1.2, 1.05, .85, 1][i], [0, 0, .35, .12, 0, 0][i], [-.08, -.14, .25, .45, .2, 0][i]] : n === 'hurt' ? [[.8, 1.12][i], [.1, .05][i], [-.12, -.06][i]] : [[.75, .5, .3, .16, .08][i], 0, 0];
const slime = () => { // 芽芽凍：頭上長嫩芽的果凍（原創）
  const root = new THREE.Group(), b = new THREE.Group(); root.add(b); const g = new THREE.SphereGeometry(.52, 26, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) p.setY(i, y * .72); const q = 1 + Math.max(0, -y) * .22; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); } g.computeVertexNormals(); mesh(g, paint(0x2b6f80, 0x5fc0ae, 0xd4f6e0, { spec: .5 }), b, 0, .38); 
  mesh(new THREE.CylinderGeometry(.03, .04, .2, 5), 0x4d8a34, b, 0, .98); const l = s => { const m = mesh(new THREE.SphereGeometry(.17, 10, 6).scale(1, .3, .55), 0x8fd04a, b, s * .15, 1.1); m.rotation.z = s * .5; }; l(1); l(-1);
  return { root, eye: '14323a', big: 2, pose: (n, k, i) => { const [s, y, z] = squash(n, k, i), w = n === 'dead' ? 1 + (1 - s) * .35 : 1 / Math.sqrt(s); b.scale.set(w, s, w); b.position.set(0, y, z); }, at: s => { const n = V(s * .36, .38, .94).normalize(); return { n, p: b.localToWorld(n.clone().multiplyScalar(.53).add(V(0, .4, 0))) }; } };
};
const shroom = () => { // 金帽菇（原創）
  const root = new THREE.Group(), b = new THREE.Group(); root.add(b); mesh(new THREE.CylinderGeometry(.25, .33, .55, 16), 0xf6e6c8, b, 0, .42); const c = mesh(new THREE.SphereGeometry(.62, 26, 12, 0, 6.2832, 0, 1.62).scale(1, .82, 1), paint(0x8a4428, 0xd98f45, 0xffdf98), b, 0, .62); mesh(new THREE.CylinderGeometry(.6, .3, .1, 22), 0xc9a27a, b, 0, .6);
  for (const [a, e, r] of [[.2, .7, .13], [1.5, .5, .11], [2.7, .8, .13], [3.9, .45, .12], [5.1, .75, .12], [0, 1.45, .15]]) { const m = mesh(new THREE.SphereGeometry(r, 10, 6).scale(1, .45, 1), 0xfff3d4, c, Math.sin(a) * Math.cos(e) * .61, Math.sin(e) * .5, Math.cos(a) * Math.cos(e) * .61); m.quaternion.setFromUnitVectors(V(0, 1, 0), m.position.clone().normalize()); }
  const f = [-1, 1].map(s => mesh(new THREE.SphereGeometry(.13, 10, 8).scale(1, .75, 1.35), 0xa8643c, b, s * .17, .1, .05));
  return { root, eye: '3a2018', big: true, pose: (n, k, i) => { const [s, y, z] = squash(n, k, i), t = n === 'move' ? 1 + (s - 1) * .4 : s, w = n === 'dead' ? 1 + (1 - t) * .2 : 1 / Math.sqrt(t); b.scale.set(w, t, w); b.position.set(0, n === 'move' ? Math.abs(Math.sin(k * 6.283)) * .08 : y, z); b.rotation.z = n === 'move' ? Math.sin(k * 6.283) * .12 : 0; f.forEach((m, j) => { const q = Math.sin(k * 6.283 + j * Math.PI); m.position.z = .05 + (n === 'move' ? q * .2 : 0); m.position.y = .1 + (n === 'move' ? Math.max(0, Math.cos(k * 6.283 + j * Math.PI)) * .1 : 0); }); }, at: s => { const n = V(s * .42, 0, .9).normalize(); return { n, p: b.localToWorld(n.clone().multiplyScalar(.3).add(V(0, .4, 0))) }; } };
};

// ?see=名字,名字：不存檔，每種怪只畫幾格排成一張，改造型時看效果用
async function see(MON, list) {
  const pick = [['idle', 0, 0], ['idle', 0, 1], ['idle', 0, 3], ['idle', 0, 4], ['idle', 0, 6], ['move', 2, 7], ['atk', 1, 1], ['atk', 3, 1], ['hurt', 0, 0], ['dead', 4, 1]], N = { idle: 6, move: 8, atk: 6, hurt: 2, dead: 5 }, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = CELL * pick.length; cv.height = CELL * list.length; g.fillStyle = '#6a9a58'; g.fillRect(0, 0, cv.width, cv.height);
  list.forEach((k, y) => { const { root, pose, at, eye, big, scale = .8 } = MON[k](); root.scale.setScalar(scale); scene.add(root); pick.forEach(([n, i, d], x) => { pose(n, i / N[n], i); root.updateMatrixWorld(true); setDir(d); const o = outline(shot(), .45); if (eye && n !== 'dead') eyes(o, at, eye, big); const t = document.createElement('canvas'); t.width = t.height = CELL; t.getContext('2d').putImageData(new ImageData(o, CELL, CELL), 0, 0); g.drawImage(t, x * CELL, y * CELL); }); scene.remove(root); });
  cv.id = 'see'; document.getElementById('view').append(cv); return '看圖';
}

try {
  const MON = monsters({ paint, tag, lathe }), out = [], look = new URLSearchParams(location.search).get('see'); if (look) out.push(await see(MON, look.split(','))); const only = look ? [] : (new URLSearchParams(location.search).get('only') || ['slime,shroom,skel,captain', ...Object.keys(MON)].join()).split(',');
  if (only.includes('slime')) out.push(await bakeCritter('slime', slime)); if (only.includes('shroom')) out.push(await bakeCritter('shroom', shroom));
  if (only.includes('skel')) out.push(await bakeSkeleton('Skeleton_Minion', 'skeleton', .95)); if (only.includes('captain')) out.push(await bakeSkeleton('Skeleton_Warrior', 'captain', 1.3, true));
  for (const k in MON) if (only.includes(k)) out.push(await bakeCritter(k, MON[k]));
  log('完成：' + out.join('　'));
} catch (e) { log('錯誤：' + e.message); console.error(e); }
