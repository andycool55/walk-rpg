// 傷害數字、搖桿、按鈕
import * as THREE from 'three';
const $ = id => document.getElementById(id);

/* ---------- 像素傷害數字、血條（畫在疊在 3D 上面的 2D 畫布） ---------- */
const FONT = { 0: '01110 11011 11011 11011 11011 11011 01110', 1: '00110 01110 00110 00110 00110 00110 01111', 2: '11110 00011 00011 01110 11000 11000 11111', 3: '11110 00011 00011 01110 00011 00011 11110', 4: '11011 11011 11011 11111 00011 00011 00011', 5: '11111 11000 11000 11110 00011 00011 11110', 6: '01110 11000 11000 11110 11011 11011 01110', 7: '11111 00011 00011 00110 00110 01100 01100', 8: '01110 11011 11011 01110 11011 11011 01110', 9: '01110 11011 11011 01111 00011 00011 01110' };
const STYLES = { hit: { px: 2.4, col: ['#ffffff', '#ffffff', '#f2f4ff', '#dfe6fa', '#c9d4f0'], line: '#1d1a2c' }, crit: { px: 3, col: ['#fffbd0', '#fff08a', '#ffe25a', '#ffc83a', '#ffa928'], line: '#6a1208' }, hurt: { px: 2.8, col: ['#ffb3a4', '#ff8a78', '#ff6656', '#f34438', '#d92c2c'], line: '#32060f' }, poison: { px: 2, col: ['#e6ffd0', '#c4ff9a', '#9bf56a', '#74dc48', '#54b830'], line: '#12300c' } };
export class Numbers {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.list = []; this.bars = []; this.v = new THREE.Vector3(); this.atlas = {}; this.bake(); }
  bake() {
    for (const [k, s] of Object.entries(STYLES)) for (const ch in FONT) { const c = document.createElement('canvas'); c.width = 7; c.height = 9; const g = c.getContext('2d'), rows = FONT[ch].split(' '); g.fillStyle = s.line; rows.forEach((r, y) => [...r].forEach((b, x) => b === '1' && g.fillRect(x, y, 3, 3))); rows.forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') { g.fillStyle = s.col[Math.min(4, y * 5 / 7 | 0)]; g.fillRect(x + 1, y + 1, 1, 1); } })); this.atlas[k + ch] = c; }
    const b = this.star = document.createElement('canvas'); b.width = 44; b.height = 32; const g = b.getContext('2d'); for (const [r, col] of [[1, '#6a1208'], [.86, '#e23a22'], [.62, '#ff7a30']]) for (let y = 0; y < 32; y++) for (let x = 0; x < 44; x++) { const u = (x - 21.5) / 22, v = (y - 15.5) / 16, a = Math.atan2(v, u), q = Math.hypot(u, v); if (q < r * (.62 + .38 * Math.pow(Math.abs(Math.cos(a * 5.5)), 1.5))) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } }
  }
  // key = 打在誰身上：同一個目標的舊數字往上讓位，最多留 3 個，才不會疊成一團
  add(x, y, z, n, kind = 'hit', key = null) {
    const st = STYLES[kind], up = 7.5 * st.px * (kind === 'crit' ? 1.15 : 1); if (key) { let c = 0; for (let i = this.list.length - 1; i >= 0; i--) { const p = this.list[i]; if (p.key !== key) continue; if (++c > 2) p.t = 9; else p.to += up; } }
    if (this.list.length > 40) this.list.shift(); this.list.push({ x, y, z, s: String(n), kind, key, t: 0, w: (Math.random() - .5) * 14, up: 0, to: 0 });
  }
  boss(b, cam, W, H) { // 王的血條：金框、皇冠，被打掉的部分先變白再縮短
    const g = this.g; if (this.lastH !== H) { this.lastH = H; this.inset = Math.max(0, parseFloat(getComputedStyle($('btns')).top) - 152) || 0; /* 瀏海讓面板往下移多少 */ } this.v.set(b.x, b.y, b.z).project(cam); if (this.v.z > 1) return; const w = b.w, x0 = (this.v.x * .5 + .5) * W - w / 2, y0 = (-this.v.y * .5 + .5) * H + 12; if (Math.abs(b.back) > .4) this.up = b.back > 0; this.upK = (this.upK ?? 0) + ((this.up ? 1 : 0) - (this.upK ?? 0)) * .18; const y1 = (-this.v.set(b.x, b.y + b.top, b.z).project(cam).y * .5 + .5) * H - 37, tall = H > W, y = Math.round(Math.max(tall ? 208 + this.inset : 62, y0 + (y1 - y0) * this.upK)), x = Math.round(Math.max(tall && y < 250 + this.inset ? 118 : 20, Math.min(W - w - 8, x0))), /* 不要躲到上面的面板和按鈕後面 */ /* 王在角色後面時放頭上，不然會蓋住角色 */ v = Math.max(0, b.v), box = (c, m, h) => { g.fillStyle = c; g.fillRect(x - m, y - m, w + m * 2, h + m * 2); };
    box('#2a1608', 4, 8); box('#f0bc4a', 3, 8); box('#9a6418', 1, 8); box('#3a1420', 0, 8); g.fillStyle = '#fff0c8'; g.fillRect(x, y, Math.round(w * Math.max(v, b.lag ?? 0)), 8); g.fillStyle = v < .5 ? '#ff4630' : '#f0603c'; g.fillRect(x, y, Math.round(w * v), 8); g.fillStyle = '#ffffff55'; g.fillRect(x, y, Math.round(w * v), 2); g.fillStyle = '#00000038'; g.fillRect(x, y + 6, Math.round(w * v), 2); g.fillStyle = '#2a160866'; for (let i = 1; i < 4; i++) g.fillRect(x + Math.round(w * i / 4), y, 1, 8);
    const q = x - 12, r = y - 4; for (const [c, m] of [['#2a1608', 2], ['#ffd24a', 0]]) { g.fillStyle = c; g.beginPath(); for (const [a, e] of [[0 - m, 14 + m], [0 - m, 2 - m], [4, 7 - m], [8, -1 - m * 1.3], [12, 7 - m], [16 + m, 2 - m], [16 + m, 14 + m]]) g.lineTo(q + a, r + e); g.fill(); } g.fillStyle = '#e8483c'; g.fillRect(q + 6, r + 8, 4, 4); // 皇冠
    g.font = '700 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = '#2a1608'; g.strokeText(b.t, x + w / 2, y + 14); g.fillStyle = '#ffe9a8'; g.fillText(b.t, x + w / 2, y + 14);
  }
  draw(dt, cam, W, H, dpr) {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.imageSmoothingEnabled = false; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const b of this.bars) { if (b.boss) { this.boss(b, cam, W, H); continue; } this.v.set(b.x, b.y, b.z).project(cam); if (this.v.z > 1) continue; const x = Math.round((this.v.x * .5 + .5) * W - b.w / 2), y = Math.round((-this.v.y * .5 + .5) * H + (b.dy || 0)); g.fillStyle = '#10183a'; g.fillRect(x - 1, y - 1, b.w + 2, b.v2 === undefined ? 6 : 10); g.fillStyle = '#3b4468'; g.fillRect(x, y, b.w, b.v2 === undefined ? 4 : 8); if (b.lag > b.v) { g.fillStyle = '#ffe9b0'; g.fillRect(x, y, Math.round(b.w * b.lag), 4); } g.fillStyle = b.c; g.fillRect(x, y, Math.round(b.w * Math.max(0, b.v)), 4); g.fillStyle = '#ffffff66'; g.fillRect(x, y, Math.round(b.w * Math.max(0, b.v)), 1); if (b.v2 !== undefined) { g.fillStyle = '#10183a'; g.fillRect(x, y + 4, b.w, 1); g.fillStyle = '#4f8dff'; g.fillRect(x, y + 5, Math.round(b.w * b.v2), 3); } if (b.t) { g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = '#10183a'; g.strokeText(b.t, x + b.w / 2, y + 7); g.fillStyle = b.tc; g.fillText(b.t, x + b.w / 2, y + 7); } }
    let n = 0;
    for (const p of this.list) { // 彈出來、慢慢往上飄
      p.t += dt; const crit = p.kind === 'crit', life = crit ? .9 : .7; if (p.t > life) continue; this.list[n++] = p; p.up += (p.to - p.up) * (1 - Math.exp(-22 * dt)); this.v.set(p.x, p.y, p.z).project(cam); if (this.v.z > 1) continue; const k = p.t / life, st = STYLES[p.kind];
      const rise = p.up + (1 - (1 - k) ** 2) * (crit ? 20 : 24), big = p.t < .05 ? 1.45 : p.t < .1 ? 1.18 : 1, px = st.px * big, cw = 6 * px, tw = cw * p.s.length + px, sx = Math.round((this.v.x * .5 + .5) * W + p.w), sy = Math.round((-this.v.y * .5 + .5) * H - rise);
      const a = k > .7 ? (1 - k) / .3 : 1; if (crit && k < .6) { g.globalAlpha = (k < .3 ? 1 : (.6 - k) / .3) * .92; const w = tw + 12 * px, h = 15 * px; g.drawImage(this.star, sx - w / 2, sy - h / 2, w, h); } g.globalAlpha = a; for (let i = 0; i < p.s.length; i++) g.drawImage(this.atlas[p.kind + p.s[i]], Math.round(sx - tw / 2 + i * cw), Math.round(sy - 4.5 * px), 7 * px, 9 * px);
    }
    this.list.length = n; g.globalAlpha = 1;
  }
}

/* ---------- 操作 ---------- */
export const input = { x: 0, y: 0, attack: false, press: {}, auto: false, turn: 0, zoom: 1 };
export function initInput() {
  const zone = $('zone'), stick = $('stick'), nub = $('nub'); let id = null, ox = 0, oy = 0, at = 0;
  // 右半邊滑動轉鏡頭，兩指縮放。兩指幾乎同時放下時，就算有一指落在搖桿區也當成縮放
  const cam = $('cam'), pts = new Map(), PINCH = 180; let pinch = 0, sx = 0, sy = 0, far = 0;
  const still = e => (e.timeStamp - at) < PINCH && far < 10, grab = (k, x, y) => { pts.set(k, [x, y]); pinch = 0; }, camUp = e => { if (pts.delete(e.pointerId)) pinch = 0; };
  const camMove = e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0]; p[0] = e.clientX; p[1] = e.clientY; if (pts.size === 1) input.turn -= dx * .0085; else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) input.zoom = Math.min(1.7, Math.max(.75, input.zoom * pinch / d)); pinch = d; } };
  const reset = () => { id = null; input.x = input.y = 0; stick.classList.remove('on'); nub.style.transform = ''; stick.style.left = stick.style.top = ''; };
  zone.addEventListener('pointerdown', e => { if (id !== null) { if (still(e)) { const q = id; reset(); grab(q, sx, sy); grab(e.pointerId, e.clientX, e.clientY); } return; } if (pts.size === 1 && e.timeStamp - at < PINCH) return grab(e.pointerId, e.clientX, e.clientY); id = e.pointerId; at = e.timeStamp; sx = e.clientX; sy = e.clientY; far = 0; try { zone.setPointerCapture(id); } catch { } ox = e.clientX; oy = e.clientY; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; stick.classList.add('on'); });
  zone.addEventListener('pointermove', e => { if (e.pointerId !== id) return camMove(e); far = Math.max(far, Math.hypot(e.clientX - sx, e.clientY - sy)); let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy), m = 46; if (l > m) { ox += dx * (1 - m / l) * .35; oy += dy * (1 - m / l) * .35; dx *= m / l; dy *= m / l; } nub.style.transform = `translate(${dx}px,${dy}px)`; const k = Math.min(l / m, 1); if (k < .18) input.x = input.y = 0; else { input.x = dx / m; input.y = dy / m; } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, e => { if (e.pointerId === id) reset(); else camUp(e); });
  const btn = (b, down, up) => { b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('dn'); down(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { b.classList.remove('dn'); up?.(); }); };
  btn($('atk'), () => { input.attack = true; input.press.atk = .25; }, () => input.attack = false);
  for (const s of ['sk0', 'sk1', 'sk2', 'ult']) btn($(s), () => input.press[s] = .3);
  cam.addEventListener('pointerdown', e => { if (id !== null && still(e)) { const q = id; reset(); grab(q, sx, sy); } if (!pts.size) at = e.timeStamp; grab(e.pointerId, e.clientX, e.clientY); try { cam.setPointerCapture(e.pointerId); } catch { } });
  cam.addEventListener('pointermove', camMove);
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cam.addEventListener(n, camUp);
  addEventListener('wheel', e => input.zoom = Math.min(1.7, Math.max(.75, input.zoom * Math.exp(e.deltaY * .0012))), { passive: true });
  const keys = input.keys = {}, map = { KeyJ: 'atk', Space: 'atk', KeyU: 'sk0', KeyK: 'sk1', KeyL: 'sk2', KeyI: 'ult' };
  const mv = () => { const x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0), l = Math.hypot(x, y) || 1; if (id === null) { input.x = x / l; input.y = y / l; } };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); keys[e.code] = 1; mv(); const a = map[e.code]; if (a && !e.repeat) { input.press[a] = .3; if (a === 'atk') input.attack = true; } });
  addEventListener('keyup', e => { delete keys[e.code]; mv(); if (map[e.code] === 'atk') input.attack = false; });
  addEventListener('blur', () => { for (const k in keys) delete keys[k]; input.attack = false; reset(); });
  for (const el of [zone, cam]) el.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // iPhone：從螢幕左邊推搖桿不會變成「回上一頁」，長按也不會跳出放大鏡
  for (const n of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
  document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
}
