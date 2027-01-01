// 離開戰鬥圈的怪要馬上瞬移到角色旁邊（坐車時不要）：node server.mjs 開著，再 node tools/playtest/recall.cjs [網址]
const { open } = require('./lib.cjs');
(async () => {
  const { b, p } = await open({ url: process.argv[2] });
  const r = await p.evaluate(async () => {
    const g = game, { P, enemies } = g, out = {}, alive = () => enemies.filter(e => e.st !== 'dead'), far = e => Math.hypot(e.pos.x - g.street.nav.pos.x, e.pos.z - g.street.nav.pos.z), toMe = e => Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
    g.hold = true; g.renderer.render = () => {}; g.input.auto = true; const step = (s, f = () => {}) => { for (let t = 0; t < s; t += 1 / 30) { g.step(1 / 30); f(); } }, clear = () => { enemies.length = 0; P.hp = P.maxHp; };
    // 1. 站著不動，把怪丟到圈外：下一格就要回來，體力照舊，而且站在站得住的地方
    { clear(); let ok = 0, n = 40, road = 0, warn = 0; for (let i = 0; i < n; i++) { clear(); const e = g.spawnEnemy(); if (!e) continue; step(.6); if (e.st === 'dead') { ok++; continue; } e.st = i % 2 ? 'chase' : 'atk'; e.t = 0; e.y = 0; e.hp = e.maxHp * .5; const hp = e.hp; { const a = Math.atan2(e.pos.z - g.street.nav.pos.z, e.pos.x - g.street.nav.pos.x), D = [12, 20, 40][i % 3]; e.pos.x = g.street.nav.pos.x + Math.cos(a) * D; e.pos.z = g.street.nav.pos.z + Math.sin(a) * D; } g.step(1 / 30); const d = toMe(e); if (d > 2.5 && d < 5.5 && far(e) < 10 && Math.abs(e.hp - hp) < 1 && g.street.canSpawn(e.pos.x, e.pos.z, .1, true)) ok++; if (g.street.canSpawn(e.pos.x, e.pos.z, .1)) road++; } out.丟出圈外 = { 次數: n, 馬上回來: ok, 站在路面: road }; }
    // 2. 走路、跑步：圈外停留的最長時間、消失的怪、瞬移次數
    for (const [name, kmh, cadence] of [['慢走', 3.2, 90], ['快走', 5.4, 120], ['跑步', 9, 160]]) { clear(); g.setSim({ name, kmh, cadence }); const k0 = g.info().kills, seen = new Map(); let out1 = 0, long = 0, tp = 0, born = 0, lost = 0, twice = 0; const last = new Map(); let t = 0, had = new Set();
      step(180, () => { t += 1 / 30; const now = new Set(alive()); for (const e of had) if (!enemies.includes(e) && e.st !== 'dead') lost++; for (const e of now) { if (!had.has(e)) born++; const q = last.get(e); if (q && Math.hypot(q.x - e.pos.x, q.z - e.pos.z) > 2.5) { tp++; if (t - (q.tp ?? -99) < 2) twice++; q.tp = t; } last.set(e, { x: e.pos.x, z: e.pos.z, tp: q?.tp }); const o = far(e) > 10.2 ? (seen.get(e) || 0) + 1 / 30 : 0; seen.set(e, o); long = Math.max(long, o); } had = now; });
      out[name] = { 出怪: born, 打倒: g.info().kills - k0, 沒打就消失: lost, 瞬移: tp, 兩秒內又瞬移: twice, 圈外最久秒數: +long.toFixed(2) }; }
    // 3. 坐車：怪要被留在後面，不能跟著車跑
    { clear(); g.setSim({ name: '坐車', kmh: 40, cadence: 0 }); step(8); const mode = g.info().pace; clear(); for (let i = 0; i < 5; i++) g.spawnEnemy(); let tp = 0; const last = new Map(); step(20, () => { for (const e of alive()) { const q = last.get(e); if (q && Math.hypot(q[0] - e.pos.x, q[1] - e.pos.z) > 2.5) tp++; last.set(e, [e.pos.x, e.pos.z]); } }); out.坐車 = { 狀態: mode, 瞬移: tp, 還跟著的怪: alive().length }; g.setSim(null); }
    // 4. 副本：怪離得再遠也不套用這條規則
    { clear(); g.arrive({ event: 'dungeon', name: '測試', count: 14, atOnce: 6 }); P.hp = P.maxHp = 1e9; P.pos.set(0, 0, 14); step(4); P.pos.set(-9, 0, 14); const e = alive()[0]; e.pos.set(6, 0, 23); /* 墓穴的牆在 25 */ const x = e.pos.x, z = e.pos.z; g.step(1 / 30); out.副本 = { 沒有瞬移: Math.hypot(e.pos.x - x, e.pos.z - z) < 1 }; }
    return out;
  });
  console.log(JSON.stringify(r, null, 1)); const w = [r.慢走, r.快走, r.跑步];
  const ok = r.丟出圈外.馬上回來 === r.丟出圈外.次數 && w.every(q => q.沒打就消失 === 0 && q.圈外最久秒數 < 1.5) && r.坐車.狀態 === 'car' && r.坐車.瞬移 === 0 && r.副本.沒有瞬移 && !p.errs.length;
  console.log(ok ? '✓ 離開戰鬥圈的怪會馬上回來' : '✗ 有怪沒有回來'); await b.close(); process.exit(ok ? 0 : 1);
})();
