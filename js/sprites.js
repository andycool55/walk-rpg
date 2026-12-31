// 點陣圖角色：像立牌一樣站在 3D 地板上（Billboard Sprite）
import * as THREE from 'three';
import DATA from './sprite-data.js';

export const NAMES = Object.keys(DATA);
export const atlas = {};
export async function loadSprites(names, onProgress) { // 只載入用得到的圖；載過的不會再載
  let n = 0;
  await Promise.all(names.map(async k => { if (atlas[k]) { onProgress?.(++n / names.length); return; } const im = new Image(); im.src = `./sprites/${k}.webp`; await im.decode(); const t = new THREE.Texture(im); t.flipY = false; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; atlas[k] = { ...DATA[k], tex: t, im }; onProgress?.(++n / names.length); }));
}
export function dropSprites(names) { for (const k of names) if (atlas[k]) { atlas[k].tex.dispose(); delete atlas[k]; } } // 用不到的收掉，要用時再載
// 8 方向：0 = 面向鏡頭
export const dirOf = (yaw, camYaw) => ((Math.round((yaw - camYaw) / (Math.PI / 4)) % 8) + 8) % 8;

export const shared = { uCos: { value: .8 }, uToCam: { value: new THREE.Vector3(0, 0, 1) }, uTint: { value: new THREE.Vector3(1, 1, 1) } }; // uTint = 光線的顏色（daylight.js）
const VS = `
  attribute vec4 iPos, iRect, iOff, iFx; attribute vec3 iTint; varying vec2 vP; varying vec4 vR, vFx; varying vec3 vTint;
  uniform float uPPU, uCos; uniform vec3 uToCam;
  void main(){ vec2 c = position.xy; vP = iRect.xy + c * iRect.zw; vR = iRect; vFx = iFx; vTint = iTint;
    vec2 q = vec2(iOff.x + c.x * iRect.z, -(iOff.y + c.y * iRect.w)) / uPPU * iPos.w; q *= vec2(1. + iOff.w, 1. - iOff.w);
    vec4 mv = viewMatrix * vec4(iPos.xyz, 1.); mv.xy += q; vec4 clip = projectionMatrix * mv;
    // 深度照「直立的紙板」來算，才會正確地被房子遮住
    vec4 d = projectionMatrix * viewMatrix * vec4(iPos.xyz + vec3(0., q.y / uCos, 0.) + uToCam * (iOff.z + .42), 1.);
    clip.z = d.z / d.w * clip.w; gl_Position = clip; }`;
const FS = `
  varying vec2 vP; varying vec4 vR, vFx; varying vec3 vTint; uniform sampler2D uMap; uniform vec2 uSize; uniform vec3 uTint;
  float bayer(vec2 p){ p = floor(mod(p, 4.)); float a = mod(p.x, 2.), b = mod(p.y, 2.), c = floor(p.x / 2.), d = floor(p.y / 2.); return (4. * (2. * mod(a + b, 2.) + b) + 2. * mod(c + d, 2.) + d + .5) / 16.; }
  void main(){
    vec2 w = max(fwidth(vP), vec2(1e-4)), f = fract(vP) - .5, p = floor(vP) + .5 + sign(f) * smoothstep(.5 - min(w, vec2(1.)) * .5, vec2(.5), abs(f)) * .5; // 銳利的像素邊緣，縮放也不會抖
    p = clamp(p, vR.xy + .01, vR.xy + vR.zw - .01); vec4 c = texture2D(uMap, p / uSize); if (c.a < .5) discard; c.rgb *= uTint / c.a;
    if (vFx.y < .99 && bayer(gl_FragCoord.xy / 2.) > vFx.y) discard;
    c.rgb = mix(c.rgb, vTint, vFx.z); c.rgb = mix(c.rgb, vec3(1.), vFx.x); gl_FragColor = vec4(c.rgb, 1.); }`;

export class SpriteBatch {
  constructor(scene, name, max, order = 2) {
    this.a = atlas[name]; this.max = max; this.n = 0; const g = this.g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.P = at('iPos', 4); this.R = at('iRect', 4); this.O = at('iOff', 4); this.F = at('iFx', 4); this.T = at('iTint', 3); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: { uMap: { value: this.a.tex }, uSize: { value: new THREE.Vector2(this.a.w, this.a.h) }, uPPU: { value: this.a.ppu }, ...shared } })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  put(id, x, y, z, o) { // o: s 大小, dx/dy 像素位移, bias 前後, sq 壓扁, flash, alpha, tint, tk
    const f = this.a.frames[id]; if (!f || !f[2] || this.n >= this.max) return; const i = this.n++;
    this.P.setXYZW(i, x, y, z, o.s ?? 1); this.R.setXYZW(i, f[0], f[1], f[2], f[3]); this.O.setXYZW(i, f[4] + (o.dx || 0), f[5] + (o.dy || 0), o.bias || 0, o.sq || 0); this.F.setXYZW(i, o.flash || 0, o.alpha ?? 1, o.tk || 0, 0); const t = o.tint; if (t) this.T.setXYZ(i, t[0], t[1], t[2]);
  }
  dispose() { this.mesh.removeFromParent(); this.g.dispose(); this.mesh.material.dispose(); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) for (const a of [this.P, this.R, this.O, this.F, this.T]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
}

/* ---------- 裝備圖層 ----------  sprites/gear/ 底下的圖和位置表，穿上才下載。位置表是一串數字，順序：動作 → 第幾格 → 方向 */
const HEAD = { idle: { n: 1 }, hurt: { n: 1 }, dead: { n: 6 } };
export async function loadGear(names, body) { // body = 這個職業的身體圖，動作和格數照它
  await Promise.all(names.map(async k => {
    if (atlas[k]) return; const im = new Image(); im.src = `./sprites/gear/${k}.webp`; const [r] = await Promise.all([fetch(`./sprites/gear/${k}.json`), im.decode()]); if (!r.ok) throw Error('沒有這張裝備圖 ' + k); const m = await r.json(), frames = {}, top = {}; let n = 0; if (atlas[k]) return;
    const A = k.startsWith('head') ? HEAD : DATA[body].anims; for (const a in A) for (let i = 0; i < A[a].n; i++) for (let d = 0; d < 8; d++, n++) { const id = `${a}/${d}/${i}`; frames[id] = m.f.slice(n * 6, n * 6 + 6); if (m.top?.[n] === '1') top[id] = true; }
    const t = new THREE.Texture(im); t.flipY = false; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; atlas[k] = { w: m.w, h: m.h, ppu: DATA[body].ppu, frames, top, tex: t, im, gear: true };
  }));
}
export function dropGear(keep) { for (const k in atlas) if (atlas[k].gear && !keep.includes(k)) { atlas[k].tex.dispose(); delete atlas[k]; } } // 沒穿的收掉，省記憶體
// 每一層的前後順序，越後面越靠近鏡頭。背對鏡頭（方向 3、4、5）時披風蓋在外面；top = 這一格武器揮到背後，比披風更靠近鏡頭
const FRONT = ['body', 'shoes', 'cloak', 'armor', 'head', 'weapon'], BACK = ['body', 'shoes', 'armor', 'weapon', 'cloak', 'head'], BACKTOP = ['body', 'shoes', 'armor', 'cloak', 'head', 'weapon'];
// 一個動作的一格要畫哪些圖：[圖層, 圖, 位置, 位移 x, 位移 y]，由後到前
export function stack(layers, anim, d, i) {
  const id = `${anim}/${d}/${i}`, c = layers.cloak && atlas[layers.cloak], L = !c || d < 3 || d > 5 ? FRONT : c.top[id] ? BACKTOP : BACK, out = [];
  for (const k of L) { const a = layers[k] && atlas[layers[k]]; if (!a) continue; if (k === 'head' && anim !== 'dead') { const q = atlas[layers.body].head[id]; if (q) out.push([k, a, `${anim === 'hurt' ? 'hurt' : 'idle'}/${d}/0`, q[0], q[1]]); } else out.push([k, a, id, 0, 0]); } return out;
}

// 紙娃娃：身體、鞋子、鎧甲、披風、頭、武器一層一層疊起來，換裝只換那幾層
export class PaperDoll {
  constructor(scene, layers) { this.scene = scene; this.base = layers; this.layers = {}; this.b = {}; this.wear({}); this.anims = atlas[layers.body].anims; }
  wear(gear) { // gear = { 圖層: 圖名 }，圖要先載好；沒有的用職業原本的
    const want = { ...this.base, ...gear }; for (const k in { ...this.layers, ...want }) if (this.layers[k] !== want[k]) { this.b[k]?.dispose(); delete this.b[k]; if (want[k]) { this.b[k] = new SpriteBatch(this.scene, want[k], 8, 2); this.b[k].end(); } } this.layers = want;
  }
  begin() { for (const k in this.b) this.b[k].begin(); }
  put(anim, d, i, x, y, z, o = {}) { stack(this.layers, anim, d, i).forEach(([k, , id, dx, dy], n) => this.b[k].put(id, x, y, z, { ...o, dx, dy, bias: (o.bias || 0) + n * .012 })); }
  dispose() { for (const k in this.b) this.b[k].dispose(); this.b = {}; }
  end() { for (const k in this.b) this.b[k].end(); }
}
