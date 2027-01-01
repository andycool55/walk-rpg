// 走在沒有路的地方（公園、校園的草地）也要出怪：在公開地點用假的定位往北走 80 公尺；橋上往東走
// 用法：node server.mjs 開著，再 node tools/playtest/offroad.cjs [網址]
const { open } = require('./lib.cjs');
(async () => {
  const { b, p } = await open({ url: process.argv[2] });
  const r = await p.evaluate(async () => {
    game.hold = true; const out = {};
    for (const [name, from, lon, east] of [['草地', 25.0416, 121.5215, 0], ['路上', 25.0408, 121.5215, 0], ['橋上', 24.9563, 121.5353, 1]]) {
      await game.loadMap(from, lon); game.gps.id = 1; document.getElementById('auto').getAttribute('aria-pressed') === 'true' || document.getElementById('auto').click(); let born = 0, steps = 0, off = 0, sec = 0; // 不真的開定位，直接餵位置
      for (; sec < 57; sec++) {
        const before = game.info(); const d = sec * 1.4 / 111320; game.gps.onFix({ lat: from + d * (1 - east), lon: lon + d * 1.1 * east, acc: 5, kmh: 5.04, dt: 1 }); steps += 2; await null;
        const now = game.info(); born += Math.max(0, now.n - before.n); for (let i = 0; i < 30; i++) game.step(1 / 30);
        if (!game.street.canSpawn(now.x, now.z, .1)) off++;
      }
      const e = game.info(); out[name] = { 步數: steps, 出怪: born, 打倒: e.kills, 主角不在路上的秒數: off, x: e.x, z: e.z, 速度: e.pace };
    }
    game.gps.id = null; return out;
  });
  console.log(JSON.stringify(r, null, 1)); const ok = Object.values(r).every(q => q.出怪 >= 8) && !p.errs.length;
  console.log(ok ? '✓ 草地、路上和橋上都會出怪' : '✗ 有地方不出怪'); await b.close(); process.exit(ok ? 0 : 1);
})();
