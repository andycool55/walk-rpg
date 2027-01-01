// 王的招式。config.js 的 KINDS 裡有寫 moves 的王才會用，沒寫的只會普通重擊（main.js）。
// 每一招先在地上畫紅圈，時間到才打；還在準備時被重擊打斷，整招就取消

const TAU = Math.PI * 2;
/* wind = 第一圈幾秒後打下來，tail = 最後一圈打完後停幾秒（最好的反擊時機），cd = 幾秒能再用，reach = 離你多近才用，below = 體力剩幾成以下才用
   at(王, 你, 亂數) 回傳每一圈 [x, z, 半徑, 比 wind 晚幾秒打, 傷害倍數] */
export const MOVES = {
  breath: { name: '冰息', wind: 1, tail: .9, cd: 7, reach: [2.2, 9], at: (e, p) => { const a = Math.atan2(p.x - e.x, p.z - e.z); return [1.9, 3.5, 5.2, 7].map((d, i) => [e.x + Math.sin(a) * d, e.z + Math.cos(a) * d, 1.05 + i * .17, i * .13, .9]); } },
  rain: { name: '冰柱雨', wind: 1.1, tail: .8, cd: 11, reach: [0, 12], at: (e, p, rnd) => { const a = rnd() * TAU; return [[p.x, p.z, 1.5, 0, .8], ...[0, 1, 2, 3].map(i => { const b = a + i * TAU / 4; return [p.x + Math.sin(b) * 2.9, p.z + Math.cos(b) * 2.9, 1.25, .35 + i * .12, .8]; })]; } },
  nova: { name: '霜翼爆發', wind: 1.7, tail: 1.2, cd: 16, reach: [0, 5], below: .55, at: e => [[e.x, e.z, 4.2, 0, 1.3]] },
};
// 現在能用哪一招：冷卻好、距離對、體力夠低；難的招先用
export function choose(e, d, now) {
  for (const id of [...e.K.moves].reverse()) { const m = MOVES[id], [a, b] = m.reach; if ((e.used?.[id] ?? -1e9) + m.cd <= now && d >= a && d <= b && (!m.below || e.hp < e.maxHp * m.below)) return id; }
  return null;
}
/* ctx：{ fx, WARN 紅圈的種類, E, sfx, shake, toast, hurt(倍數, 怪), inside(x, z, r) 你在不在圈裡 } */
export function initBoss({ fx, WARN, E, sfx, shake, toast, hurt, inside, rnd = Math.random }) {
  const told = new Set();
  return {
    start(e, p, d, now) { // 開始一招；回傳 false 就照平常追著你打
      if (now < (e.ready ??= now + 2.5)) return false; const id = choose(e, d, now); if (!id) return false; const m = MOVES[id]; (e.used ??= {})[id] = now; e.ready = now + 3; e.st = 'atk'; e.t = 0; e.done = false; e.wind = m.wind;
      e.zones = m.at(e.pos, p, rnd).map(([x, z, r, late, k]) => ({ x, z, r, k, t: m.wind + late, warn: fx.pl.add({ mode: WARN, x, z, y: .06, size: r, life: m.wind + late, color: 0xff4a36, gain: 1, alpha: .85 }) }));
      E.windup?.(e.pos, e.r, m.wind); e.end = Math.max(...e.zones.map(q => q.t)) + m.tail; if (!told.has(id)) { told.add(id); toast(m.name, '離開紅圈再反擊'); } return true;
    },
    step(e) { // 出招中，每一格叫一次：時間到的圈打下去。回傳 true = 整招結束
      for (const q of e.zones) { if (q.hit || e.t < q.t) continue; q.hit = true; q.warn = null; if (!e.done) { e.done = true; sfx.boom(); shake(.45); } else sfx.ice?.(); E.icefall(q.x, q.z, q.r); if (inside(q.x, q.z, q.r)) hurt(q.k, e); }
      if (e.t < e.end) return false; e.zones = null; return true;
    },
    clear(e) { for (const q of e.zones || []) if (q.warn) { q.warn.on = false; q.warn.o.visible = false; } e.zones = null; },
  };
}
