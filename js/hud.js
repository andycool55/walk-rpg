// 傷害數字、搖桿、按鈕
import * as THREE from 'three';
const $ = id => document.getElementById(id);

/* ---------- 像素傷害數字、血條（畫在疊在 3D 上面的 2D 畫布） ---------- */
const FONT = { 0: '01110 11011 11011 11011 11011 11011 01110', 1: '00110 01110 00110 00110 00110 00110 01111', 2: '11110 00011 00011 01110 11000 11000 11111', 3: '11110 00011 00011 01110 00011 00011 11110', 4: '11011 11011 11011 11111 00011 00011 00011', 5: '11111 11000 11000 11110 00011 00011 11110', 6: '01110 11000 11000 11110 11011 11011 01110', 7: '11111 00011 00011 00110 00110 01100 01100', 8: '01110 11011 11011 01110 11011 11011 01110', 9: '01110 11011 11011 01111 00011 00011 01110' };
const STYLES = { hit: { px: 3, col: ['#ffffff', '#ffffff', '#f2f4ff', '#dfe6fa', '#c9d4f0'], line: '#1d1a2c' }, crit: { px: 4, col: ['#fffbd0', '#fff08a', '#ffe25a', '#ffc83a', '#ffa928'], line: '#6a1208' }, hurt: { px: 3, col: ['#ffb3a4', '#ff8a78', '#ff6656', '#f34438', '#d92c2c'], line: '#32060f' }, poison: { px: 2.4, col: ['#e6ffd0', '#c4ff9a', '#9bf56a', '#74dc48', '#54b830'], line: '#12300c' } };
export class Numbers {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.list = []; this.bars = []; this.v = new THREE.Vector3(); this.atlas = {}; this.bake(); }
  bake() {
    for (const [k, s] of Object.entries(STYLES)) for (const ch in FONT) { const c = document.createElement('canvas'); c.width = 7; c.height = 9; const g = c.getContext('2d'), rows = FONT[ch].split(' '); g.fillStyle = s.line; rows.forEach((r, y) => [...r].forEach((b, x) => b === '1' && g.fillRect(x, y, 3, 3))); rows.forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') { g.fillStyle = s.col[Math.min(4, y * 5 / 7 | 0)]; g.fillRect(x + 1, y + 1, 1, 1); } })); this.atlas[k + ch] = c; }
    const b = this.star = document.createElement('canvas'); b.width = 44; b.height = 32; const g = b.getContext('2d'); for (const [r, col] of [[1, '#6a1208'], [.86, '#e23a22'], [.62, '#ff7a30']]) for (let y = 0; y < 32; y++) for (let x = 0; x < 44; x++) { const u = (x - 21.5) / 22, v = (y - 15.5) / 16, a = Math.atan2(v, u), q = Math.hypot(u, v); if (q < r * (.62 + .38 * Math.pow(Math.abs(Math.cos(a * 5.5)), 1.5))) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } }
  }
  add(x, y, z, n, kind = 'hit') { if (this.list.length > 40) this.list.shift(); this.list.push({ x, y, z, s: String(n), kind, t: 0, dir: Math.random() < .5 ? -1 : 1, w: .5 + Math.random() * .7 }); }
  draw(dt, cam, W, H, dpr) {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.imageSmoothingEnabled = false; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const b of this.bars) { this.v.set(b.x, b.y, b.z).project(cam); if (this.v.z > 1) continue; const x = Math.round((this.v.x * .5 + .5) * W - b.w / 2), y = Math.round((-this.v.y * .5 + .5) * H + (b.dy || 0)); g.fillStyle = '#10183a'; g.fillRect(x - 1, y - 1, b.w + 2, b.v2 === undefined ? 6 : 10); g.fillStyle = '#3b4468'; g.fillRect(x, y, b.w, b.v2 === undefined ? 4 : 8); g.fillStyle = b.c; g.fillRect(x, y, Math.round(b.w * Math.max(0, b.v)), 4); if (b.v2 !== undefined) { g.fillStyle = '#10183a'; g.fillRect(x, y + 4, b.w, 1); g.fillStyle = '#4f8dff'; g.fillRect(x, y + 5, Math.round(b.w * b.v2), 3); } if (b.t) { g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = '#10183a'; g.strokeText(b.t, x + b.w / 2, y + 7); g.fillStyle = b.tc; g.fillText(b.t, x + b.w / 2, y + 7); } }
    let n = 0;
    for (const p of this.list) { // 往斜上跳、再掉下來
      p.t += dt; const crit = p.kind === 'crit', life = crit ? .95 : .8; if (p.t > life) continue; this.list[n++] = p; this.v.set(p.x, p.y, p.z).project(cam); if (this.v.z > 1) continue; const k = p.t / life, st = STYLES[p.kind];
      const up = crit ? (1 - Math.pow(1 - Math.min(k * 2, 1), 3)) * 46 : Math.sin(Math.min(1, k * 1.05) * Math.PI * .8) * 66, big = p.t < .06 ? 1.8 : p.t < .12 ? 1.25 : 1, px = st.px * big * (crit ? 1 : 1 - k * .3), cw = 6 * px, tw = cw * p.s.length + px, sx = Math.round((this.v.x * .5 + .5) * W + (crit ? 0 : p.dir * p.w * k * 62)), sy = Math.round((-this.v.y * .5 + .5) * H - up);
      g.globalAlpha = k > .75 ? (1 - k) * 4 : 1; if (crit) g.drawImage(this.star, sx - tw * .8, sy - tw * .56, tw * 1.6, tw * 1.12); [...p.s].forEach((c, i) => g.drawImage(this.atlas[p.kind + c], Math.round(sx - tw / 2 + i * cw), Math.round(sy - 4.5 * px), 7 * px, 9 * px));
    }
    this.list.length = n; g.globalAlpha = 1;
  }
}

/* ---------- 操作 ---------- */
export const input = { x: 0, y: 0, attack: false, press: {}, auto: false, turn: 0, zoom: 1 };
export function initInput() {
  const zone = $('zone'), stick = $('stick'), nub = $('nub'); let id = null, ox = 0, oy = 0;
  const reset = () => { id = null; input.x = input.y = 0; stick.classList.remove('on'); nub.style.transform = ''; stick.style.left = stick.style.top = ''; };
  zone.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; try { zone.setPointerCapture(id); } catch { } ox = e.clientX; oy = e.clientY; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; stick.classList.add('on'); });
  zone.addEventListener('pointermove', e => { if (e.pointerId !== id) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy), m = 46; if (l > m) { ox += dx * (1 - m / l) * .35; oy += dy * (1 - m / l) * .35; dx *= m / l; dy *= m / l; } nub.style.transform = `translate(${dx}px,${dy}px)`; const k = Math.min(l / m, 1); if (k < .18) input.x = input.y = 0; else { input.x = dx / m; input.y = dy / m; } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, e => { if (e.pointerId === id) reset(); });
  const btn = (b, down, up) => { b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('dn'); down(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { b.classList.remove('dn'); up?.(); }); };
  btn($('atk'), () => { input.attack = true; input.press.atk = .25; }, () => input.attack = false);
  for (const s of ['sk0', 'sk1', 'sk2', 'ult']) btn($(s), () => input.press[s] = .3);
  // 右半邊滑動轉鏡頭，兩指縮放
  const cam = $('cam'), pts = new Map(); let pinch = 0;
  cam.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; try { cam.setPointerCapture(e.pointerId); } catch { } });
  cam.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0]; p[0] = e.clientX; p[1] = e.clientY; if (pts.size === 1) input.turn -= dx * .0085; else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) input.zoom = Math.min(1.35, Math.max(.7, input.zoom * pinch / d)); pinch = d; } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cam.addEventListener(n, e => { pts.delete(e.pointerId); pinch = 0; });
  addEventListener('wheel', e => input.zoom = Math.min(1.35, Math.max(.7, input.zoom * Math.exp(e.deltaY * .0012))), { passive: true });
  const keys = input.keys = {}, map = { KeyJ: 'atk', Space: 'atk', KeyU: 'sk0', KeyK: 'sk1', KeyL: 'sk2', KeyI: 'ult' };
  const mv = () => { const x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0), l = Math.hypot(x, y) || 1; if (id === null) { input.x = x / l; input.y = y / l; } };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys[e.code] = 1; mv(); const a = map[e.code]; if (a && !e.repeat) { input.press[a] = .3; if (a === 'atk') input.attack = true; } });
  addEventListener('keyup', e => { delete keys[e.code]; mv(); if (map[e.code] === 'atk') input.attack = false; });
  addEventListener('blur', () => { for (const k in keys) delete keys[k]; input.attack = false; reset(); });
  for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}
