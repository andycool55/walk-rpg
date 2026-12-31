// 把街道地面先畫成小方塊存起來，之後每格直接貼上去。地面原本一格要讀八張貼圖再加五次影子，佔畫面約三分之二的工作量
// 方塊的點和地面貼圖的點剛好對齊，所以看起來一樣。還沒畫好的方塊和水面照原本的方式畫
import * as THREE from 'three';

const N = 8, PX = 256; // 一次記住 8×8 塊，每塊 256 點
// ground：不會動的地面網格；size：一塊多寬（跟地面貼圖重複一次的寬度一樣）；water：GLSL 條件，哪些點是會動的水；reach：離影子中心多遠以內的影子是準的
export class GroundBake {
  constructor({ renderer, scene, ground, size, water, reach }) {
    Object.assign(this, { renderer, scene, ground, size, reach }); this.has = new Array(N * N).fill(''); this.ok = new Uint8Array(N * N); this.left = true; this.at = null;
    this.rt = new THREE.WebGLRenderTarget(N * PX, N * PX, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.SRGBColorSpace }); this.rt.scissorTest = true;
    this.map = new THREE.DataTexture(this.ok, N, N, THREE.RedFormat); this.map.needsUpdate = true;
    this.cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 1, 40); this.cam.up.set(0, 0, -1); this.cam.layers.set(1); ground.layers.enable(1); scene.traverse(o => o.isLight && o.layers.enable(1));
    const base = ground.material, own = base.onBeforeCompile, U = this.U = { gbMap: { value: this.rt.texture }, gbOk: { value: this.map }, gbMin: { value: new THREE.Vector2(1e6, 1e6) }, gbSize: { value: size } };
    const wrap = (m, key, main) => { m.onBeforeCompile = (s, r) => { own.call(m, s, r); Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 gbP;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngbP = vec2(position.x, -position.z);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 gbP; uniform highp sampler2D gbMap, gbOk; uniform vec2 gbMin; uniform float gbSize;').replace('void main() {', 'void gbFull() {') + main; }; m.customProgramCacheKey = () => 'ground' + key; return m; };
    this.bakeMat = wrap(base.clone(), 'bake', `\nvoid main() { gbFull(); gl_FragColor.a = ${water} ? 0. : 1.; }`); this.bakeMat.fog = false;
    wrap(base, 'show', `\nvoid main() { vec2 g = gbP / gbSize, k = floor(g) - gbMin;
      if (k.x >= 0. && k.y >= 0. && k.x < ${N}. && k.y < ${N}. && texelFetch(gbOk, ivec2(mod(floor(g), ${N}.)), 0).r > .5) { vec4 c = textureLod(gbMap, g / ${N}., 0.); if (c.a > .99) { gl_FragColor = vec4(c.rgb, 1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
        return; } }
      gbFull(); }`); base.needsUpdate = true;
  }
  slot(i, j) { const w = v => ((v % N) + N) % N; return w(j) * N + w(i); }
  move(x, z) { // 影子中心移動了：重排要記住哪些方塊
    const S = this.size, i0 = Math.round(x / S) - N / 2, j0 = Math.round(-z / S) - N / 2; this.at = [x, z]; this.U.gbMin.value.set(i0, j0); this.todo = [];
    for (let j = j0; j < j0 + N; j++) for (let i = i0; i < i0 + N; i++) { const s = this.slot(i, j), id = i + ',' + j; this.ok[s] = this.has[s] === id ? 255 : 0; if (this.ok[s]) continue; const cx = Math.abs((i + .5) * S - x), cz = Math.abs(-(j + .5) * S - z); if (Math.hypot(cx + S / 2, cz + S / 2) < this.reach) this.todo.push([Math.hypot(cx, cz), i, j, s, id]); }
    this.todo.sort((a, b) => b[0] - a[0]); this.map.needsUpdate = true;
  }
  step(n = 2) { // 主畫面畫完後呼叫，一次補幾塊，由近到遠
    const sm = this.renderer.shadowMap; if (!this.todo?.length || sm.needsUpdate || sm.autoUpdate) return; /* 影子還沒畫好就先等 */ const { renderer: r, scene, ground, cam, rt, size: S } = this, show = ground.material, old = r.getRenderTarget(), clear = r.autoClear, bg = scene.background; r.autoClear = false; scene.background = null; ground.material = this.bakeMat;
    while (n-- > 0 && this.todo.length) { const [, i, j, s, id] = this.todo.pop(), px = s % N * PX, py = (s / N | 0) * PX; cam.position.set((i + .5) * S, 20, -(j + .5) * S); cam.lookAt((i + .5) * S, 0, -(j + .5) * S); rt.viewport.set(px, py, PX, PX); rt.scissor.set(px, py, PX, PX); r.setRenderTarget(rt); r.render(scene, cam); this.has[s] = id; this.ok[s] = 255; }
    ground.material = show; scene.background = bg; r.autoClear = clear; r.setRenderTarget(old); this.map.needsUpdate = true;
  }
  reset(lost) { if (!this.at) return; const old = lost ? new Uint8Array(N * N) : this.ok.slice(); this.has.fill(''); this.move(...this.at); this.ok.set(old); } // 光線或地面改了，全部重畫；重畫好之前先用舊的；lost = 舊的已經不見了
  dispose() { this.rt.dispose(); this.map.dispose(); this.bakeMat.dispose(); }
}
