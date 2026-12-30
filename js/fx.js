// 特效：粒子、刀光、地面光圈、光刺（都故意做成像素顆粒感）
import * as THREE from 'three';

const GLSL_NOISE = `
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const R = (a, b) => a + Math.random() * (b - a);

/* ---------- 粒子 ---------- */
export const GLOW = 0, STAR = 1, SMOKE = 2, STREAK = 3, BURST = 4, CHIP = 5;
export class Particles {
  constructor(scene, max = 700) {
    this.max = max; this.list = []; this.free = [];
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, s) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.aP = at('iP', 3); this.aV = at('iV', 3); this.aC = at('iC', 4); this.aS = at('iS', 4); g.instanceCount = 0; this.g = g;
    const m = new THREE.ShaderMaterial({ ...PREMUL, vertexShader: `
      attribute vec3 iP, iV; attribute vec4 iC, iS; varying vec2 vU; varying vec4 vC; varying float vT; varying float vSd; varying float vN;
      void main(){ vU = position.xy; vN = max(iS.x * 20., 2.5); vC = iC; vT = iS.w; vSd = fract(iP.x * 7.3 + iS.z);
        vec4 mv = viewMatrix * vec4(iP, 1.); vec2 q = position.xy; float t = iS.w;
        if (t > 2.5 && t < 3.5) { vec3 v = (viewMatrix * vec4(iV, 0.)).xyz; float l = length(v.xy); vec2 d = l > .001 ? v.xy / l : vec2(0., 1.);
          mv.xy += d * q.y * iS.y + vec2(-d.y, d.x) * q.x * iS.x; }
        else { float c = cos(iS.z), s = sin(iS.z); mv.xy += mat2(c, s, -s, c) * (q * iS.xy); }
        mv.z += .25; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vT; varying float vSd; varying float vN; ${GLSL_NOISE}
      void main(){ vec2 vU0 = vU; vec2 vU = (floor(vU0 * vN) + .5) / vN; if (vT > 2.5 && vT < 3.5) vU = vU0; float r = length(vU), a = 0., add = 1.; vec3 c = vC.rgb;
        if (vT < .5) a = pow(max(1. - r, 0.), 2.2);
        else if (vT < 1.5) { vec2 p = abs(vU); a = max(0., 1. - (p.x * 9. * p.y * 4. + max(p.x, p.y))); a = pow(a, 1.6) + pow(max(1. - r * 1.6, 0.), 3.); c = mix(c, vec3(1.6), smoothstep(.45, 0., r) * .7); }
        else if (vT < 2.5) { float n = n2(vU * 2.2 + vSd * 40.) * .6 + n2(vU * 5. + vSd * 90.) * .4; a = smoothstep(1., .25, r + (n - .5) * .75) * (.55 + n * .6); c *= .75 + .4 * n - vU.y * -.15; add = 0.; }
        else if (vT < 3.5) { a = pow(max(1. - abs(vU.x), 0.), 1.5) * smoothstep(-1., .7, vU.y) * smoothstep(1., .85, vU.y); c = mix(c, vec3(2.6), a * a * .6); }
        else if (vT < 4.5) { float an = atan(vU.y, vU.x); float s = abs(fract(an * 11. / 6.2832 + vSd) - .5) * 2.; float len = .5 + .5 * h2(vec2(floor(an * 11. / 6.2832 + vSd + .5), vSd * 9.)); a = smoothstep(len, len * .25, r + (1. - s) * .55); c = mix(c, vec3(1.7), smoothstep(.5, .1, r)); }
        else { a = step(max(abs(vU.x), abs(vU.y) * 1.4), .8); c *= .7 + .5 * step(0., vU.y + vU.x); add = 0.; }
        a = clamp(a, 0., 1.) * vC.a; a = floor(a * 5. + .5) / 5.; if (a < .004) discard; gl_FragColor = vec4(c * a, a * (1. - add)); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh);
  }
  add(o) {
    if (this.list.length >= this.max) return;
    this.list.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: .3, s1: 0, len: 0, rot: 0, vr: 0, r: 1, gr: 1, b: 1, a: 1, t: 0, life: .4, type: GLOW, bounce: false, ...o });
  }
  update(dt) {
    const L = this.list; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.t += dt; if (p.t >= p.life) continue;
      const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
      if (p.bounce && p.y < .06) { p.y = .06; p.vy = Math.abs(p.vy) * .42; p.vx *= .6; p.vz *= .6; p.vr *= .5; }
      const k = Math.max(0, p.t / p.life), e = 1 - (1 - k) * (1 - k), s = p.s0 + (p.s1 - p.s0) * e, a = p.t < 0 ? 0 : p.a * (k < .5 ? 1 : 2 - 2 * k);
      this.aP.setXYZ(n, p.x, p.y, p.z); this.aV.setXYZ(n, p.vx, p.vy, p.vz); this.aC.setXYZW(n, p.r, p.gr, p.b, a);
      this.aS.setXYZW(n, s, p.type === STREAK ? p.len * (1 - k * .7) : s, p.rot, p.type); L[n++] = p;
    }
    L.length = n; this.g.instanceCount = n;
    for (const a of [this.aP, this.aV, this.aC, this.aS]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
}

/* ---------- 平面特效（光圈、斬擊弧、法陣、裂痕、警示圈、旋風） ---------- */
export const RING = 0, SLASH = 1, CIRCLE = 2, WARN = 3, CRACK = 4, SWIRL = 5;
export class Planes {
  constructor(scene, n = 40) {
    const g = new THREE.PlaneGeometry(2, 2);
    this.pool = Array.from({ length: n }, () => {
      const m = new THREE.ShaderMaterial({ ...PREMUL, side: THREE.DoubleSide, uniforms: { uM: { value: 0 }, uK: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color() }, uD: { value: 1 }, uS: { value: 2 }, uA: { value: 1 }, uSd: { value: 0 }, uN: { value: 40 } },
        vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vU; uniform float uM, uK, uT, uD, uS, uA, uSd, uN; uniform vec3 uC; ${GLSL_NOISE}
        void main(){ vec2 vU0 = vU; vec2 vU = (floor(vU0 * uN) + .5) / uN; float r = length(vU); if (r > 1.) discard; float an = atan(vU.x * uD, vU.y), a = 0., add = 1.; vec3 c = uC;
          if (uM < .5) { float e = 1. - pow(1. - uK, 3.), w = .3 * (1. - uK) + .03, d = (r - e * .95) / w; a = d < 0. ? smoothstep(-1., 0., d) : smoothstep(.25, 0., d); a *= a * (1. - uK) * (.75 + .5 * n2(vec2(an * 6., uSd))); c = mix(c, vec3(1.7), a * a * .5); add = .6; }
          else if (uM < 1.5) { float e = 1. - pow(1. - min(uK * 1.9, 1.), 2.5), h = mix(-uS, uS, e), d = (h - an) / (uS * 1.5);
            float tail = d < 0. ? smoothstep(-.04, 0., d) : pow(max(1. - d, 0.), 1.6); float in0 = mix(.45, .72, uK);
            float band = smoothstep(in0, .93, r) * smoothstep(1., .955, r), st = .45 + .75 * n2(vec2(r * 26., an * 1.6 + uSd * 9.));
            float edge = smoothstep(.86, .94, r) * smoothstep(1., .95, r); a = tail * (band * st + edge) * pow(1. - uK, .9); c = mix(c, vec3(.55, 1.75, 2.2), clamp(edge * tail + pow(tail, 6.) * band, 0., 1.) * .7); a = min(a, 1.); add = .45; }
          else if (uM < 2.5) { float f = smoothstep(0., .12, uK) * smoothstep(1., .7, uK), t = an + uT * 1.4, u = an - uT * 1.;
            a = smoothstep(.025, 0., abs(r - .94)) + smoothstep(.012, 0., abs(r - .84)) + smoothstep(.02, 0., abs(r - .52));
            a += step(.62, r) * step(r, .78) * step(.35, fract(t * 24. / 6.2832)) * step(.35, h2(vec2(floor(t * 24. / 6.2832), floor(r * 24.))));
            float sq = max(abs(cos(u) * r), abs(sin(u) * r)), s2 = max(abs(cos(u + .785) * r), abs(sin(u + .785) * r)); a += smoothstep(.014, 0., abs(sq - .37)) + smoothstep(.014, 0., abs(s2 - .37)); a = a * .85 + .12 * (1. - r); a *= f; }
          else if (uM < 3.5) { float ed = smoothstep(.035, 0., abs(r - .965)); a = ed * .95 + step(r, uK) * .28 + .1 + smoothstep(.05, 0., abs(r - uK)) * .5; a *= smoothstep(0., .1, uK); add = .55; }
          else if (uM < 4.5) { float t = an + (n2(vec2(r * 7., uSd * 9.)) - .5) * .9, s = t * 9. / 6.2832 + uSd; float k = abs(fract(s) - .5) * r, L = .55 + .45 * h2(vec2(floor(s), uSd)); float ln = smoothstep(.035 * (1. - r) + .004, 0., k - .004) * step(r, L);
            float rg = smoothstep(.03, 0., abs(r - .34 - .1 * (n2(vec2(an * 4., uSd * 3.)) - .5))) * step(.4, n2(vec2(an * 5., 3.))); ln = max(ln, rg * .8);
            float hot = pow(max(1. - uK * 2.2, 0.), 1.5); a = ln * smoothstep(1., .55, uK) * .9; a = max(a, smoothstep(.75, 0., r) * .3 * smoothstep(1., .5, uK)); c = mix(vec3(.05, .035, .03), uC * 2.5, hot * ln); add = hot * ln; }
          else { float t = an * 2. + uT * 19. - r * 5.; float s = pow(n2(vec2(sin(t) * 2. + 3., cos(t) * 2. + r * 5.)), 2.) * 2.2; a = s * smoothstep(.3, .75, r) * smoothstep(1., .88, r) + smoothstep(.05, 0., abs(r - .9)) * (.4 + .6 * step(.3, fract((an + uT * 17.) / 2.0944))); a *= smoothstep(0., .1, uK) * smoothstep(1., .82, uK); c = mix(c, vec3(.5, 1.7, 2.2), clamp(a - .7, 0., 1.)); a = min(a, 1.); add = .5; }
          a *= uA; a = floor(clamp(a, 0., 1.) * 5. + .5) / 5.; if (a < .004) discard; gl_FragColor = vec4(c * a, a * (1. - add)); }` });
      const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; scene.add(o); return { o, m, u: m.uniforms, t: 0, life: 0, on: false };
    });
  }
  // follow：每幀更新位置用
  add({ mode, x = 0, y = .05, z = 0, size = 2, life = .4, color = 0x66e0ff, gain = 1.6, dir = 1, sweep = 1.9, alpha = 1, yaw = 0, tilt = 0, roll = 0, follow = null, grow = 0 }) {
    const s = this.pool.find(p => !p.on) || this.pool.reduce((a, b) => a.t / a.life > b.t / b.life ? a : b);
    s.on = true; s.t = 0; s.life = life; s.follow = follow; s.size = size; s.grow = grow;
    const u = s.u; u.uM.value = mode; u.uN.value = size * 20; u.uK.value = 0; u.uT.value = 0; u.uC.value.set(color).multiplyScalar(gain); u.uD.value = dir; u.uS.value = sweep; u.uA.value = alpha; u.uSd.value = Math.random();
    s.o.visible = true; s.o.position.set(x, y, z); s.o.scale.setScalar(size); s.o.renderOrder = mode === CRACK ? 1 : mode === WARN ? 2 : 6;
    // 平面躺平後 local +Y 朝向角色前方
    s.o.rotation.set(0, 0, 0); s.o.quaternion.setFromEuler(new THREE.Euler(tilt, yaw, roll, 'YXZ')).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
    return s;
  }
  update(dt) {
    for (const s of this.pool) if (s.on) {
      s.t += dt; const k = s.t / s.life; if (k >= 1) { s.on = false; s.o.visible = false; continue; }
      s.u.uK.value = k; s.u.uT.value = s.t; if (s.follow) { s.o.position.x = s.follow.x; s.o.position.z = s.follow.z; } if (s.grow) s.o.scale.setScalar(s.size * (1 + s.grow * k));
    }
  }
}

/* ---------- 從地面竄出的光刺 ---------- */
export class Spikes {
  constructor(scene, max = 90) {
    const g = new THREE.ConeGeometry(.16, 1, 4, 1).translate(0, .5, 0).toNonIndexed(); g.computeVertexNormals();
    const m = this.m = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uC: { value: new THREE.Color(.25, .7, 1) } }, vertexShader: `attribute float iA; varying float vA, vY; varying vec3 vN; void main(){ vA = iA; vY = position.y; vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying float vA, vY; varying vec3 vN; uniform vec3 uC; void main(){ float l = .5 + .5 * dot(vN, normalize(vec3(.5, .8, .3))); vec3 c = mix(uC, vec3(1.), floor((pow(l, 2.) * .8 + vY * .35) * 4.) / 4.); gl_FragColor = vec4(c * vA, vA); }` });
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); g.setAttribute('iA', this.a);
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.count = 0; scene.add(this.mesh); this.max = max; this.list = [];
    this.o = new THREE.Object3D();
  }
  burst(x, z, r0, r1, n, h = 1.8, delay = 0) {
    for (let i = 0; i < n && this.list.length < this.max; i++) { const a = (i + Math.random() * .7) / n * 6.283, r = R(r0, r1); this.list.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, a, h: h * R(.6, 1.25), lean: R(.45, .95), w: R(.8, 1.5), t: -delay - (r - r0) * .02, life: R(.38, .55) }); }
  }
  update(dt) {
    let n = 0; const o = this.o;
    for (const s of this.list) {
      s.t += dt; if (s.t > s.life) continue; const k = Math.max(s.t, 0) / s.life, up = s.t < 0 ? 0 : 1 - Math.pow(1 - Math.min(k * 4, 1), 3);
      o.position.set(s.x, -.1, s.z); o.rotation.set(0, -s.a, -s.lean, 'YXZ'); o.scale.set(s.w * (1 - k * .5), Math.max(s.h * up, .001), s.w * (1 - k * .5)); o.updateMatrix();
      this.mesh.setMatrixAt(n, o.matrix); this.a.setX(n, s.t < 0 ? 0 : Math.min(1, 2.2 * (1 - k))); this.list[n++] = s;
    }
    this.list.length = n; this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = this.a.needsUpdate = true;
  }
}

