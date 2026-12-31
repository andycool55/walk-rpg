// 地面和石頭的畫法，只有計算，不碰畫面，所以可以在背景（ground-worker.js）執行
// 草原和小鎮那張大地面要算 330 萬個點，放在開遊戲時算會卡住好幾秒，所以進遊戲後才在背景畫

export const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function vn(x, y, p) { // 平滑雜訊，每 p 格重複。這裡一次會叫上千萬次，所以寫成直的，不用小函式
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); let a = i % p, b = (i + 1) % p, c = j % p, d = (j + 1) % p; if (a < 0) a += p; if (b < 0) b += p; if (c < 0) c += p; if (d < 0) d += p;
  return (hash(a, c) * (1 - u) + hash(b, c) * u) * (1 - v) + (hash(a, d) * (1 - u) + hash(b, d) * u) * v;
}
export const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, ss = (a, b, v) => { v = clamp01((v - a) / (b - a)); return v * v * (3 - 2 * v); }, mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// 不規則石塊：n 有值時每 n 塊重複一次（無接縫）
export function stone(x, y, size, lo, hi, n = 0) {
  const gx = Math.floor(x / size), gy = Math.floor(y / size), w = v => n ? ((v % n) + n) % n : v; let a = 1e9, b = 1e9, id = 0, cx = 0, cy = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const u = w(gx + i), v = w(gy + j), px = (gx + i + .5 + (hash(u, v) - .5) * .62 + (v & 1) * .3) * size, py = (gy + j + .5 + (hash(v + 99, u) - .5) * .45) * size, d = Math.hypot((x - px) * .86, y - py); if (d < a) { b = a; a = d; id = hash(u + 7, v + 3); cx = px; cy = py; } else if (d < b) b = d; }
  const e = ss(0, size * .2, b - a), li = (cx - x + cy - y) / size, c = mix3(lo, hi, clamp01(.15 + id * .75 + li * .3 + (vn(x / 3, y / 3, n ? Math.round(n * size / 3) : 1e6) - .5) * .5)); c[0] += (id - .5) * 9; c[2] -= (id - .5) * 12; return mul(c, .5 + .5 * e + (e > .3 && e < .95 && li > .15 ? .1 : 0));
}
export const COB = [[150, 134, 113], [221, 207, 184]], RED = [[128, 101, 84], [186, 154, 130]], grain = (c, x, y, k) => { const v = (hash(x, y) - .5) * k; return [c[0] + v, c[1] + v, c[2] + v]; };
export const grass = (x, y) => { const t = vn(x / 32, y / 32, 8) * .34 + vn(x / 8, y / 8, 32) * .26 + vn(x / 2, y / 4, 128) * .4, f = hash(x & 255, (y >> 1) & 127); let c = mix3([50, 74, 27], [130, 152, 60], ss(.22, .8, t)); if (f > .93) c = mix3(c, [176, 184, 96], .45); else if (f < .08) c = mul(c, .72); return c; }; // 每 256 像素重複
export const GP = 36, GX = 20, GZ0 = -24, GZ1 = 40; // 地面：每公尺 36 像素，一整張不重複
export const roadX = z => Math.sin((z - 6) * .2) * 2.6 * Math.min(1, Math.max(0, (z - 6) / 5));
export const POND = { x: 9.2, z: 21, r: 2.7 }, BED = { r0: 4.9, r1: 7, a: .4 }; // 廣場四個角的花圃
export const bedAt = (x, z) => { const r = Math.hypot(x, z + 8), a = Math.atan2(Math.abs(x), Math.abs(z + 8)) - Math.PI / 4; return Math.min(r - BED.r0, BED.r1 - r, (BED.a - Math.abs(a)) * r); }; // 花圃內為正
export function pixels(w, h, fn) { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) { const p = fn(x, y); d[k] = p[0]; d[k + 1] = p[1]; d[k + 2] = p[2]; d[k + 3] = p[3] ?? 255; } return d; }
export const GROUND = [GX * 2 * GP, (GZ1 - GZ0) * GP]; // 大小
export function groundPixels() { // 回傳每個點的顏色
  const W = GX * 2 * GP, H = (GZ1 - GZ0) * GP, FL = [[236, 226, 208], [226, 178, 62], [205, 92, 78], [214, 140, 160], [150, 150, 206], [232, 150, 70]];
  return pixels(W, H, (x, y) => {
    const wx = x / GP - GX, wz = y / GP + GZ0, n = vn(x / 13, y / 13, 1e6) - .5, n2 = vn(x / 60, y / 60, 1e6) - .5, n3 = vn(x / 150 + 9, y / 150, 1e6) - .5, r = Math.hypot(wx, wz + 8), e = n * .5 + n2 * .9;
    const pv = wz < 6.4 ? Math.max(9.2 - r, 2.9 - Math.abs(wx) - (wz < -8 ? 9 : 0), 2.1 - Math.abs(wz + 8), wz < -14 ? 5.2 - Math.abs(wx) : -9) + e * .4 : -9;
    let base; // 草和泥土柔和混在一起
    { const g = mul(mix3(grass(x, y), [150, 142, 72], clamp01(n3 * 1.5 + .12)), 1 + n2 * .35), st = vn(x / 7, y / 2.2, 1e6), d = grain(mul(mix3([139, 113, 70], [201, 176, 124], clamp01(.5 + n * .7 + (st - .5) * .6)), 1 + n2 * .25), x, y, 12), dr = 1.45 - Math.abs(wx - roadX(wz)), dp = POND.r + .5 - Math.hypot(wx - POND.x, wz - POND.z), tw = wz < 4 ? vn(x / 40, y / 40, 1e6) * 2.6 - 1.75 : -9, dd = Math.max(wz > 5 ? dr : -9, dp, tw) + e * 1.3 + (hash(x >> 1, y >> 1) - .5) * .35; base = mix3(g, d, ss(-.05, .07, dd)); if (dd < -.02 && dd > -.34) base = mul(base, .74 + ss(-.02, -.34, dd) * .26); }
    if (pv < 0) return base; const b = r < 8 ? bedAt(wx, wz) : -1;
    if (b > .16) { const q = Math.floor(x / 4), v = Math.floor(y / 4), h = hash(q, v), k = Math.hypot(x % 4 - 1.5, y % 4 - 1.5); return h < .46 && k < 2.1 ? mul(FL[h * 13 | 0], k < 1 ? 1 : .8) : mul(grass(x, y), .72); } if (b > 0) { const q = (Math.atan2(wx, wz + 8) * 26) % 1, v = b < .025 || b > .135 || Math.abs(q) < .1; return grain(v ? [104, 92, 76] : [201, 190, 168], x, y, 16); }
    let c = (r > 3.05 && r < 3.55) || (r > 7.65 && r < 8.2) ? stone(x, y, 9, RED[0], RED[1]) : stone(x, y, 10.5, COB[0], COB[1]); c = mul(grain(c, x, y, 13), 1 + n3 * .28 + n2 * .2 + (b > -.35 && b <= 0 ? b * .5 : 0)); return pv < .5 ? mix3(base, c, ss(.05, .32, pv + (hash(x >> 2, y >> 2) - .5) * .22)) : c;
  });
}
