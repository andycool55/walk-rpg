// 晚上的路燈：地上一圈亮光（把地面調亮，不是蓋一層顏色）和燈罩旁的光暈。只有晚上才畫，每張地圖兩次繪圖
import * as THREE from 'three';
const VS = `attribute vec3 iC; attribute vec2 iS; varying vec2 vU; void main(){ vU = position.xy * 2.; vec2 q = position.xy * iS.x; if (iS.y < .5) gl_Position = projectionMatrix * viewMatrix * vec4(iC.x + q.x, iC.y, iC.z - q.y, 1.); else { vec4 p = viewMatrix * vec4(iC, 1.); p.xy += q; p.z += .4; gl_Position = projectionMatrix * p; } }`;
const FS = `varying vec2 vU; uniform float uN; uniform vec3 uCol; void main(){ float r = length(vU); if (r > 1.) discard; float a = (1. - r) * (1. - r) * (1. + .9 * exp(-r * r * 14.)); gl_FragColor = vec4(uCol * a * uN, 1.); }`;
export class Lamps {
  constructor(scene) {
    const mk = (col, src, order) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const u = { uN: { value: 0 }, uCol: { value: new THREE.Vector3(...col) } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: src, blendDst: THREE.OneFactor })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return { g, u, m }; };
    this.L = [mk([1.75, 1.05, .32], THREE.DstColorFactor, .5), mk([1, .66, .28], THREE.OneFactor, 6)]; // [地上的光, 光暈]
  }
  set(list) { // 換地圖時換位置
    const put = (Q, a) => { const n = a.length / 5, c = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { c.set(a.slice(i * 5, i * 5 + 3), i * 3); s.set(a.slice(i * 5 + 3, i * 5 + 5), i * 2); } Q.g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 3)); Q.g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 2)); Q.g.instanceCount = n; };
    const c = Math.cos(.5) * .5, s = Math.sin(.5) * .5; put(this.L[0], list.flatMap(q => [q.x, .045, q.z, 7.5, 0])); put(this.L[1], list.flatMap(q => [q.x, 2.8, q.z, 1.7, 1, q.x + c, 2.35, q.z - s, 1.3, 1, q.x - c, 2.35, q.z + s, 1.3, 1]));
  }
  light(n) { this.L.forEach((Q, i) => { Q.u.uN.value = n * [1, .6][i]; Q.m.visible = n > .02 && Q.g.instanceCount > 0; }); }
}
