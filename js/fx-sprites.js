// 手繪特效圖：爆炸、冰柱、閃電、法陣、煙、掉寶……圖在 sprites/fx.webp，位置表是 fx-data.js（都由 tools/bake-fx.py 產生）
// 全部的效果合成兩次繪圖：貼地的一次、立在空中的一次
import * as THREE from 'three';
import DATA from './fx-data.js';

export const BILL = 0, STAND = 1, FLAT = 2, LINE = 3; // 面向鏡頭、像立牌一樣站在地上、貼在地上、沿著一個方向拉長
const VS = `
  attribute vec4 iP, iQ, iR, iC; attribute vec3 iV; varying vec2 vT; varying vec4 vC; varying float vA; uniform vec2 uSize; uniform float uCos; uniform vec3 uToCam;
  void main(){ vec2 c = position.xy, q = c * iQ.xy; float m = floor(iQ.z), s = sin(iP.w), k = cos(iP.w); vA = iQ.w; vC = iC;
    vT = (iR.xy + vec2(iR.z < 0. ? .5 - c.x : c.x + .5, .5 - c.y) * abs(iR.zw)) / uSize;
    if (m > 2.5) { vec4 a = viewMatrix * vec4(iP.xyz, 1.), b = viewMatrix * vec4(iP.xyz + iV, 1.); vec2 d = b.xy - a.xy; float l = max(length(d), .001); d /= l;
      vec4 mv = mix(a, b, c.x + .5); mv.xy += vec2(-d.y, d.x) * q.y + d * c.x * iP.w; mv.z += .3; gl_Position = projectionMatrix * mv; return; }
    if (m > 1.5) { q = mat2(k, s, -s, k) * q; gl_Position = projectionMatrix * viewMatrix * vec4(iP.x + q.x, iP.y, iP.z - q.y, 1.); return; }
    if (m > .5) q.y += iQ.y * .5; else q = mat2(k, s, -s, k) * q;
    vec4 mv = viewMatrix * vec4(iP.xyz, 1.); mv.xy += q; vec4 clip = projectionMatrix * mv;
    if (m > .5) { vec4 d = projectionMatrix * viewMatrix * vec4(iP.xyz + vec3(0., max(q.y, 0.) / uCos, 0.) + uToCam * (iV.x + .45), 1.); clip.z = d.z / d.w * clip.w; }
    else { mv.z += .35 + iV.x; vec4 d = projectionMatrix * mv; clip.z = d.z / d.w * clip.w; } gl_Position = clip; }`;
const FS = `varying vec2 vT; varying vec4 vC; varying float vA; uniform sampler2D uMap; void main(){ vec4 c = texture2D(uMap, vT); float a = c.a * vC.a; if (a < .01) discard; gl_FragColor = vec4(c.rgb * vC.rgb * vC.a, a * (1. - vA)); }`;

export async function loadFx() { const im = new Image(); im.src = './sprites/fx.webp'; try { await im.decode(); return im; } catch { const c = document.createElement('canvas'); c.width = c.height = 1; return c; } } // 載不到就沒有這些特效，遊戲照常玩
export class FxSprites {
  constructor(scene, im, shared, max = 260) {
    const t = this.tex = new THREE.Texture(im); t.flipY = false; t.premultiplyAlpha = true; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
    this.max = max; this.list = []; const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, uniforms: { uMap: { value: t }, uSize: { value: new THREE.Vector2(DATA.w, DATA.h) }, uCos: shared.uCos, uToCam: shared.uToCam } });
    this.L = [[1, 70], [7, max]].map(([order, n]) => { // [貼地, 空中]
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
      const at = (k, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, A = [at('iP', 4), at('iQ', 4), at('iR', 4), at('iC', 4), at('iV', 3)];
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return { g, A, mesh, n, i: 0 };
    });
  }
  /* id = 哪一種圖；w = 寬幾個單位（高照比例，也可以給 h）；life = 幾秒；f = 固定用第幾格；fps = 循環播放的速度（沒寫就在 life 裡播完一次）
     s0、s1 = 開始和結束的大小倍數；fade = 從幾成的時間開始變淡；add = 發光程度 0 到 1；col = 顏色；t = 負數表示晚一點出現；to = LINE 的終點位移（沒寫就用速度方向，len 是長度） */
  add(o) {
    if (this.list.length >= this.max) return null; const F = DATA.f[o.id], f = F[o.f ?? 0];
    const p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, rot: 0, vr: 0, life: .5, t: 0, w: 1, s0: 1, s1: 1, fade: .6, add: 0, a: 1, mode: BILL, near: 0, ease: 3, flip: false, follow: null, bounce: 0, ...o }; p.F = F; p.h ??= p.w * f[3] / f[2]; this.list.push(p); return p;
  }
  update(dt) {
    const L = this.list, [G, U] = this.L; G.i = U.i = 0; let n = 0;
    for (const p of L) {
      p.t += dt; if (p.t >= p.life || p.dead) { p.end?.(); continue; } L[n++] = p; if (p.t < 0) continue;
      if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; p.on?.(p, dt);
      if (p.bounce && p.y < p.bounce && p.vy < 0) { p.y = p.bounce; p.vy *= -.42; p.vx *= .5; p.vz *= .5; p.vr *= .4; } if (p.follow) { p.x = p.follow.x; p.z = p.follow.z; }
      const Q = p.mode === FLAT ? G : U; if (Q.i >= Q.n) continue; const i = Q.i++, k = p.t / p.life, e = 1 - (1 - k) ** p.ease, s = p.s0 + (p.s1 - p.s0) * e, a = p.a * (k > p.fade ? (1 - k) / (1 - p.fade) : 1), N = p.F.length, r = p.F[p.f ?? (p.fps ? (p.t * p.fps | 0) % N : Math.min(N - 1, k * N | 0))], [P, S, T, C, V] = Q.A, c = p.col;
      P.setXYZW(i, p.x, p.y, p.z, p.rot); S.setXYZW(i, p.w * s, p.h * s, p.mode, p.add); T.setXYZW(i, r[0], r[1], p.flip ? -r[2] : r[2], r[3]); C.setXYZW(i, c ? c[0] : 1, c ? c[1] : 1, c ? c[2] : 1, a);
      if (p.mode === LINE) { if (p.to) V.setXYZ(i, p.to[0], p.to[1], p.to[2]); else { const l = p.w * s / (Math.hypot(p.vx, p.vy, p.vz) || 1); V.setXYZ(i, p.vx * l, p.vy * l, p.vz * l); } P.setW(i, 0); } else V.setXYZ(i, p.near, 0, 0);
    }
    L.length = n; for (const Q of this.L) { Q.g.instanceCount = Q.i; for (const a of Q.A) { a.clearUpdateRanges(); a.addUpdateRange(0, Q.i * a.itemSize); a.needsUpdate = true; } }
  }
}
