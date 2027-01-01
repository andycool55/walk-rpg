// 晚上的路燈：地上一圈亮光（把地面調亮，不是蓋一層顏色）和燈罩旁的光暈。只有晚上才畫，每張地圖兩次繪圖
import * as THREE from 'three';
const VS = `attribute vec3 iC, iK; attribute vec2 iS; varying vec2 vU; varying vec3 vK; void main(){ vK = iK; vU = position.xy * 2.; vec2 q = position.xy * iS.x; if (iS.y < .5) gl_Position = projectionMatrix * viewMatrix * vec4(iC.x + q.x, iC.y, iC.z - q.y, 1.); else { vec4 p = viewMatrix * vec4(iC, 1.); p.xy += q; p.z += .4; gl_Position = projectionMatrix * p; } }`;
const FS = `varying vec2 vU; varying vec3 vK; uniform float uN; void main(){ float r = length(vU); if (r > 1.) discard; float a = (1. - r) * (1. - r) * (1. + .9 * exp(-r * r * 14.)); gl_FragColor = vec4(vK * a * uN, 1.); }`;
export class Lamps {
  constructor(scene) {
    const mk = (src, order) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const u = { uN: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: src, blendDst: THREE.OneFactor })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return { g, u, m }; };
    this.L = [mk(THREE.DstColorFactor, .5), mk(THREE.OneFactor, 6)]; // [地上的光, 光暈]
  }
  set(list) { // 換地圖時換位置。只有 x、z 的是街上的三頭路燈；有 y 的是火把：s = 光暈大小、r = 照多遠、col = 顏色
    const put = (Q, a) => { const n = a.length / 8, c = new Float32Array(n * 3), s = new Float32Array(n * 2), k = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = a.slice(i * 8, i * 8 + 8); c.set(v.slice(0, 3), i * 3); s.set(v.slice(3, 5), i * 2); k.set(v.slice(5), i * 3); } Q.g.setAttribute('iK', new THREE.InstancedBufferAttribute(k, 3)); Q.g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 3)); Q.g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 2)); Q.g.instanceCount = n; };
    const c = Math.cos(.5) * .5, s = Math.sin(.5) * .5; const K = [1, .66, .28]; put(this.L[0], list.flatMap(q => [q.x, .045, q.z, q.r || 7.5, 0, ...(q.col ? q.col.map(v => v * 1.7) : [1.75, 1.05, .32])])); put(this.L[1], list.flatMap(q => q.y ? [q.x, q.y, q.z, q.s, 1, ...q.col] : [q.x, 2.8, q.z, 1.7, 1, ...K, q.x + c, 2.35, q.z - s, 1.3, 1, ...K, q.x - c, 2.35, q.z + s, 1.3, 1, ...K]));
  }
  light(n) { this.L.forEach((Q, i) => { Q.u.uN.value = n * [1, .6][i]; Q.m.visible = n > .02 && Q.g.instanceCount > 0; }); }
}
