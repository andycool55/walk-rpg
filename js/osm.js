// 抓真實地圖：OpenStreetMap 的資料，由 OpenFreeMap 免費提供（免金鑰）。畫面上一定要標示來源
// 傳出去的只有「哪一格地圖」（一格約 2 公里寬），不會傳精確位置，也不會存起來
const Z = 14, EXT = 4096, SOURCE = 'https://tiles.openfreemap.org/planet', TAU = Math.PI * 2;

/* ---------- 解開向量圖磚（Mapbox Vector Tile） ---------- */
export function decodeTile(buf) {
  const b = new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), utf = new TextDecoder(); let p = 0;
  const vi = () => { let r = 0, m = 1, c; do { c = b[p++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; };
  const each = (end, f) => { while (p < end) { const t = vi(), w = t & 7, n = t >> 3; if (w === 2) { const l = vi(), e = p + l; f(n, e, l); p = e; } else if (w === 0) f(n, 0, vi()); else if (w === 5) { f(n, -4, p); p += 4; } else if (w === 1) { f(n, -8, p); p += 8; } else throw new Error('地圖格式看不懂'); } };
  const layers = {}; each(b.length, (n, e) => {
    if (n !== 3) return; const L = { name: '', keys: [], vals: [], raw: [], ext: EXT };
    each(e, (n, e, l) => { if (n === 1) L.name = utf.decode(b.subarray(p, e)); else if (n === 2) L.raw.push([p, e]); else if (n === 3) L.keys.push(utf.decode(b.subarray(p, e))); else if (n === 4) { let v = null; each(e, (n, e, l) => { v = n === 1 ? utf.decode(b.subarray(p, e)) : n === 2 ? dv.getFloat32(l, true) : n === 3 ? dv.getFloat64(l, true) : n === 6 ? (l % 2 ? -(l + 1) / 2 : l / 2) : l; }); L.vals.push(v); } else if (n === 5) L.ext = l; });
    layers[L.name] = L.raw.map(([s, e]) => { // 每一筆：屬性 + 幾何（座標換成 0–4096）
      const f = { p: {}, type: 0, g: [] }; p = s; let gs = 0, ge = 0; each(e, (n, e, l) => { if (n === 2) { while (p < e) { const k = vi(), v = vi(); f.p[L.keys[k]] = L.vals[v]; } } else if (n === 3) f.type = l; else if (n === 4) { gs = p; ge = e; } });
      p = gs; let x = 0, y = 0, line = null; const zz = () => { const v = vi(); return v & 1 ? -(v + 1) / 2 : v / 2; }, k = EXT / L.ext; while (p < ge) { const c = vi(), id = c & 7, n = c >> 3; if (id === 7) continue; for (let i = 0; i < n; i++) { x += zz(); y += zz(); if (id === 1) f.g.push(line = []); line.push([x * k, y * k]); } } p = e; return f;
    });
  }); return layers;
}

/* ---------- 抓圖磚 ---------- */
let template = null; const cache = new Map();
async function tile(x, y) {
  const k = x + '/' + y; if (cache.has(k)) return cache.get(k);
  const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout?.(20000), referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('地圖伺服器回應 ' + r.status); return r; };
  template ||= (await (await get(SOURCE)).json()).tiles[0]; const d = decodeTile(await (await get(template.replace('{z}', Z).replace('{x}', x).replace('{y}', y))).arrayBuffer());
  cache.set(k, d); if (cache.size > 6) cache.delete(cache.keys().next().value); return d;
}

/* ---------- 經緯度 ↔ 以地圖中心為原點的公尺 ---------- */
const N = 2 ** Z * EXT, px = lon => (lon + 180) / 360 * N, py = lat => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * N; };
export const GRID = 14.22; // 地圖中心對齊到 14.22 公尺的格子（地面貼圖重複一次的寬度），走路途中換地圖時，石板和草地才接得起來
export function projector(lat, lon, m = 40075016.7 * Math.cos(lat * Math.PI / 180) / N) { const g = v => Math.round(v * m / GRID) * GRID / m, cx = g(px(lon)), cy = g(py(lat)); return { cx, cy, m, to: (la, lo) => [(px(lo) - cx) * m, (py(la) - cy) * m] }; }

const WIDTH = { motorway: 15, trunk: 14, primary: 13, secondary: 11, tertiary: 9, minor: 7, busway: 8, service: 5, pedestrian: 6, path: 3.6, track: 4 };
// 線段裁到方框內
function clip(a, b, x0, y0, x1, y1) { let s = 0, e = 1; const dx = b[0] - a[0], dy = b[1] - a[1]; for (const [p, q] of [[-dx, a[0] - x0], [dx, x1 - a[0]], [-dy, a[1] - y0], [dy, y1 - a[1]]]) { if (!p) { if (q < 0) return null; } else { const r = q / p; if (p < 0) { if (r > e) return null; if (r > s) s = r; } else { if (r < s) return null; if (r < e) e = r; } } } return [[a[0] + dx * s, a[1] + dy * s], [a[0] + dx * e, a[1] + dy * e]]; }
const area = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
// 把建築外形換成最貼合的長方形
function fit(r) { let best = null; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 2) continue; const c = (b[0] - a[0]) / l, s = (b[1] - a[1]) / l; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const q of r) { const u = q[0] * c + q[1] * s, v = -q[0] * s + q[1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) { const u = (u0 + u1) / 2, v = (v0 + v1) / 2; best = { A, x: u * c - v * s, z: u * s + v * c, w: u1 - u0, d: v1 - v0, ry: -Math.atan2(s, c) }; } } return best; }

/* ---------- 真實地點 → 定點。同類只取最近的一個 ---------- */
const KIND = [
  { event: 'boss', label: '王出現', is: p => p.class === 'park' || p.class === 'garden' || p.subclass === 'park' || p.class === 'stadium', any: '公園' },
  { event: 'dungeon', label: '副本', count: 14, atOnce: 6, is: p => p.class === 'railway' || p.class === 'bus' || p.class === 'school' || p.class === 'college', any: '車站' },
  { event: 'treasure', label: '特殊事件', exp: 180, is: p => p.class === 'place_of_worship' || p.class === 'library' || p.class === 'museum' || p.subclass === 'convenience', any: '小廟' },
];

// now：走路途中換地圖時傳進來。keep = 目前的定點 { event, name, at: [經緯度換算的位置] }，離你還近的就留著；skip = 剛打完的定點名稱，先不要再挑
export async function fetchMap(lat, lon, size = 440, now, scale) { // scale：沿用上一張地圖的比例
  const P = projector(lat, lon, scale), h = size / 2, hp = h / P.m, tiles = []; for (let x = Math.floor((P.cx - hp) / EXT); x <= Math.floor((P.cx + hp) / EXT); x++) for (let y = Math.floor((P.cy - hp) / EXT); y <= Math.floor((P.cy + hp) / EXT); y++) tiles.push([x, y]);
  const data = await Promise.all(tiles.map(async ([x, y]) => ({ x, y, L: await tile(x, y) }))); return convert(data, P, size, now);
}

// 圖磚 → street.js 用的地圖格式
export function convert(data, P, size, now) {
  const h = size / 2, segs = [], names = [], pois = [], out = { size, real: true, proj: P, org: [P.cx * P.m, P.cy * P.m], nodes: {}, roads: [], buildings: [], green: [], water: [], places: [], start: null };
  for (const { x, y, L } of data) {
    const T = q => [(x * EXT + q[0] - P.cx) * P.m, (y * EXT + q[1] - P.cy) * P.m], [bx0, by0] = T([0, 0]), [bx1, by1] = T([EXT, EXT]), X0 = Math.max(-h, bx0), Y0 = Math.max(-h, by0), X1 = Math.min(h, bx1), Y1 = Math.min(h, by1), inside = (q, m = 0) => q[0] >= X0 - m && q[0] < X1 + m && q[1] >= Y0 - m && q[1] < Y1 + m;
    for (const f of L.transportation || []) { const w = WIDTH[f.p.class]; if (!w || f.type !== 2 || f.p.brunnel === 'tunnel' || f.p.layer < 0 || f.p.indoor || f.p.subclass === 'platform') continue; const walk = f.p.class !== 'motorway' && !(f.p.class === 'trunk' && f.p.expressway) && !(f.p.ramp && f.p.class === 'trunk'); for (const g of f.g) for (let i = 1; i < g.length; i++) { const s = clip(T(g[i - 1]), T(g[i]), X0, Y0, X1, Y1); if (s && Math.hypot(s[0][0] - s[1][0], s[0][1] - s[1][1]) > .05) segs.push({ a: s[0], b: s[1], w: f.p.ramp ? 6 : w, walk }); } }
    for (const f of L.transportation_name || []) if (f.type === 2 && f.p.name) for (const g of f.g) { const l = g.map(T); if (l.some(q => inside(q, 50))) names.push([f.p.name, l]); }
    for (const f of L.building || []) { if (f.type !== 3 || !f.g[0] || f.p.hide_3d) continue; for (const g of f.g) { if (area(g) <= 0) continue; const r = g.map(T), b = fit(r); if (!b || !inside([b.x, b.z]) || b.w * b.d < 16) continue; const k = Math.sqrt(Math.min(1, Math.abs(area(r)) / b.A)); out.buildings.push({ x: b.x, z: b.z, w: b.w * k, d: b.d * k, ry: b.ry, h: f.p.render_height || 6 }); } }
    for (const [ly, to, ok] of [['landcover', out.green, p => /grass|wood|farmland/.test(p.class)], ['park', out.green, () => true], ['landuse', out.green, p => /cemetery|pitch|playground/.test(p.class)], ['water', out.water, p => p.brunnel !== 'tunnel']]) for (const f of L[ly] || []) if (f.type === 3 && ok(f.p)) to.push({ rings: f.g.map(g => g.map(T)), box: [bx0, by0, bx1, by1] });
    for (const f of L.poi || []) if (f.type === 1 && f.g[0]?.[0]) { const q = T(f.g[0][0]); if (inside(q)) pois.push({ x: q[0], z: q[1], p: f.p }); }
  }
  // 路口：靠很近的端點合併成同一個
  const nodes = out.nodes, grid = new Map(); let nid = 0; const near = (q, r) => { let best = null, bd = r; const i = Math.floor(q[0] / 4), j = Math.floor(q[1] / 4); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const n of grid.get((i + a) + ',' + (j + b)) || []) { const d = Math.hypot(nodes[n][0] - q[0], nodes[n][1] - q[1]); if (d < bd) { bd = d; best = n; } } return best; };
  const node = (q, r = 1.2) => { let n = near(q, r); if (n) return n; n = 'n' + nid++; nodes[n] = [q[0], q[1]]; const k = Math.floor(q[0] / 4) + ',' + Math.floor(q[1] / 4); grid.get(k)?.push(n) || grid.set(k, [n]); return n; };
  const E = new Map(), key = (a, b) => a < b ? a + '|' + b : b + '|' + a, put = (a, b, o) => { if (a === b) return; const k = key(a, b), q = E.get(k); if (!q || q.w < o.w) E.set(k, { a, b, w: o.w, walk: o.walk || !!q?.walk, name: o.name }); };
  for (const s of segs) put(node(s.a), node(s.b), s);
  const proj = (e, q) => { const a = nodes[e.a], b = nodes[e.b], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz))), x = a[0] + dx * t, z = a[1] + dz * t; return { t, x, z, d: Math.hypot(q[0] - x, q[1] - z) }; };
  const split = (e, n) => { E.delete(key(e.a, e.b)); put(e.a, n, e); put(n, e.b, e); };
  // 丁字路口：端點貼著另一條路的中段時，把那條路切開接起來
  const deg = {}; for (const e of E.values()) { deg[e.a] = (deg[e.a] || 0) + 1; deg[e.b] = (deg[e.b] || 0) + 1; }
  for (const n in deg) if (deg[n] === 1) { let best = null, bd = 3; for (const e of E.values()) if (e.a !== n && e.b !== n) { const q = proj(e, nodes[n]); if (q.d < bd && q.t > 0 && q.t < 1) { bd = q.d; best = e; } } if (best) split(best, n); }
  // 能走的路裡，取連在一起最大的一片
  const comp = () => { const adj = {}; for (const e of E.values()) if (e.walk) { (adj[e.a] ||= []).push(e.b); (adj[e.b] ||= []).push(e.a); } const seen = new Set(); let big = []; for (const s in adj) { if (seen.has(s)) continue; const q = [s]; seen.add(s); for (let i = 0; i < q.length; i++) for (const m of adj[q[i]]) if (!seen.has(m)) { seen.add(m); q.push(m); } if (q.length > big.length) big = q; } return new Set(big); };
  const main = comp(); if (main.size < 2) throw new Error('這附近沒有可以走的路');
  const onto = q => { let best = null, bd = 1e9; for (const e of E.values()) if (e.walk && main.has(e.a)) { const r = proj(e, q); if (r.d < bd) { bd = r.d; best = { e, r }; } } const n = near([best.r.x, best.r.z], 1.2); if (n && main.has(n)) return { n, d: bd }; const m = 'n' + nid++; nodes[m] = [best.r.x, best.r.z]; main.add(m); split(best.e, m); return { n: m, d: bd }; };
  out.start = onto([0, 0]).n;
  const lim = h - 60; for (const K of KIND) { // 找附近的真實地點；都沒有就挑一個路口代替
    const c = pois.filter(o => K.is(o.p) && Math.max(Math.abs(o.x), Math.abs(o.z)) < lim).map(o => ({ o, d: Math.hypot(o.x, o.z) })).filter(q => q.d > (now ? 25 : 40) && !now?.skip.has(q.o.p.name || K.any)).sort((a, b) => !a.o.p.name - !b.o.p.name || a.d - b.d)[0];
    const o = now?.keep.find(o => o.event === K.event), at = o && [(o.at[0] - P.cx) * P.m, (o.at[1] - P.cy) * P.m], od = o ? Math.hypot(...at) : 1e9; // 快走到的定點不能因為換地圖就消失
    let n, name; if (o && Math.max(Math.abs(at[0]), Math.abs(at[1])) < lim && od <= Math.max(60, c?.d ?? 110)) { n = onto(at).n; name = o.name; } else if (c) { n = onto([c.o.x, c.o.z]).n; name = c.o.p.name || K.any; } else { const l = [...main].filter(m => { const d = Math.hypot(...nodes[m]); return d > 60 && d < lim && !out.places.some(q => Math.hypot(nodes[q.node][0] - nodes[m][0], nodes[q.node][1] - nodes[m][1]) < 50); }).sort((a, b) => Math.hypot(...nodes[a]) - Math.hypot(...nodes[b])); n = l[0]; name = K.any + '（路口代替）'; }
    if (n && !out.places.some(q => q.node === n)) out.places.push({ ...K, is: undefined, node: n, name, where: `直線約 ${Math.round(Math.hypot(...nodes[n]) / 10) * 10} 公尺` });
  }
  const label = q => { let best = '', bd = 9; for (const [name, l] of names) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dz * t); if (d < bd) { bd = d; best = name; } } return best; };
  for (const e of E.values()) { const a = nodes[e.a], b = nodes[e.b]; out.roads.push({ name: label([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) || '小路', width: e.w, path: [e.a, e.b], walk: e.walk && main.has(e.a) }); }
  return out;
}
