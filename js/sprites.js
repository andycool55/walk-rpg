// 點陣圖角色：像立牌一樣站在 3D 地板上（Billboard Sprite）
import * as THREE from 'three';
import DATA from './sprite-data.js';

export const NAMES = Object.keys(DATA);
export const atlas = {};
export async function loadSprites(names, onProgress) { // 只載入用得到的圖；載過的不會再載
  let n = 0;
  await Promise.all(names.map(async k => { if (atlas[k]) { onProgress?.(++n / names.length); return; } const im = new Image(); im.src = `./sprites/${k}.png`; await im.decode(); const t = new THREE.Texture(im); t.flipY = false; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; atlas[k] = { ...DATA[k], tex: t, im }; onProgress?.(++n / names.length); }));
}
// 8 方向：0 = 面向鏡頭
export const dirOf = (yaw, camYaw) => ((Math.round((yaw - camYaw) / (Math.PI / 4)) % 8) + 8) % 8;

export const shared = { uCos: { value: .8 }, uToCam: { value: new THREE.Vector3(0, 0, 1) } };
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
  varying vec2 vP; varying vec4 vR, vFx; varying vec3 vTint; uniform sampler2D uMap; uniform vec2 uSize;
  float bayer(vec2 p){ p = floor(mod(p, 4.)); float a = mod(p.x, 2.), b = mod(p.y, 2.), c = floor(p.x / 2.), d = floor(p.y / 2.); return (4. * (2. * mod(a + b, 2.) + b) + 2. * mod(c + d, 2.) + d + .5) / 16.; }
  void main(){
    vec2 w = max(fwidth(vP), vec2(1e-4)), f = fract(vP) - .5, p = floor(vP) + .5 + sign(f) * smoothstep(.5 - min(w, vec2(1.)) * .5, vec2(.5), abs(f)) * .5; // 銳利的像素邊緣，縮放也不會抖
    p = clamp(p, vR.xy + .01, vR.xy + vR.zw - .01); vec4 c = texture2D(uMap, p / uSize); if (c.a < .5) discard; c.rgb /= c.a;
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
  end() { this.g.instanceCount = this.n; for (const a of [this.P, this.R, this.O, this.F, this.T]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
}

// 紙娃娃：身體、頭、武器三張圖疊在一起，換裝只要換其中一張
export class PaperDoll {
  constructor(scene, layers = { body: 'hero_body', head: 'hero_head', weapon: 'hero_sword' }) { this.b = new SpriteBatch(scene, layers.body, 8, 2); this.h = new SpriteBatch(scene, layers.head, 8, 3); this.w = new SpriteBatch(scene, layers.weapon, 8, 4); this.anims = this.b.a.anims; }
  begin() { this.b.begin(); this.h.begin(); this.w.begin(); }
  put(anim, d, i, x, y, z, o = {}) {
    const id = `${anim}/${d}/${i}`, b = o.bias || 0; this.b.put(id, x, y, z, o);
    if (anim === 'dead') this.h.put(id, x, y, z, { ...o, bias: b + .02 }); else { const q = this.b.a.head[id]; if (q) this.h.put(`${anim === 'hurt' ? 'hurt' : 'idle'}/${d}/0`, x, y, z, { ...o, dx: q[0], dy: q[1], bias: b + .02 }); }
    this.w.put(id, x, y, z, { ...o, bias: b + .04 });
  }
  dispose() { this.b.dispose(); this.h.dispose(); this.w.dispose(); }
  end() { this.b.end(); this.h.end(); this.w.end(); }
}
