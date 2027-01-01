// 地面和石頭的畫法，只有計算，不碰畫面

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
export function pixels(w, h, fn) { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) { const p = fn(x, y); d[k] = p[0]; d[k + 1] = p[1]; d[k + 2] = p[2]; d[k + 3] = p[3] ?? 255; } return d; }
