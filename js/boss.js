// 王的招式。config.js 的 KINDS 裡有寫 moves 的王才會用，沒寫的只會普通重擊（main.js）。
// 每一招先在地上畫紅圈，時間到才打；還在準備時被重擊打斷，整招就取消

const TAU = Math.PI * 2, line = (e, a, D, r0, dr, gap, k) => D.map((d, i) => [e.x + Math.sin(a) * d, e.z + Math.cos(a) * d, r0 + i * dr, i * gap, k]), ringOf = (x, z, n, d, r, late, k, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU; return [x + Math.sin(a) * d, z + Math.cos(a) * d, r, late, k]; }), aim = (e, p) => Math.atan2(p.x - e.x, p.z - e.z);
/* fx = 打下來的樣子（skill-fx.js 的 foeHit），wind = 第一圈幾秒後打下來，tail = 最後一圈打完後停幾秒（最好的反擊時機），cd = 幾秒能再用，reach = 離你多近才用，below = 體力剩幾成以下才用，tip = 第一次看到時的提示
   at(王, 你, 亂數) 回傳每一圈 [x, z, 半徑, 比 wind 晚幾秒打, 傷害倍數]
   leap = 王跳到第一圈上面。chase = 一圈接一圈追著你：{ n 幾圈, gap 隔幾秒, r 半徑, k 傷害倍數 }，每一圈出現時才決定位置，wind 秒後打下來 */
const AWAY = '離開紅圈再反擊';
export const MOVES = {
  // 毒蕈女王
  leap: { name: '彈跳重壓', fx: 'rock', tip: AWAY, leap: true, wind: 1.15, tail: 1, cd: 7, reach: [2, 10], at: (e, p) => [[p.x, p.z, 2.1, 0, 1.1]] },
  spore: { name: '毒菇泡泡', fx: 'venom', tip: AWAY, wind: 1.1, tail: .8, cd: 10, reach: [0, 12], at: (e, p, rnd) => [[p.x, p.z, 1.35, 0, .75], ...ringOf(p.x, p.z, 3, 2.7, 1.3, .4, .75, rnd() * TAU)] },
  bloom: { name: '孢子盛開', fx: 'venom', tip: '先離開，再靠回去', wind: 1.4, tail: 1.1, cd: 16, reach: [0, 6], below: .55, at: e => [[e.x, e.z, 2.9, 0, 1.1], ...ringOf(e.x, e.z, 9, 4.6, 1.55, 1, 1.1)] },
  // 霜翼龍王
  breath: { name: '冰息', fx: 'ice', tip: AWAY, wind: 1, tail: .9, cd: 7, reach: [2.2, 9], at: (e, p) => line(e, aim(e, p), [1.9, 3.5, 5.2, 7], 1.05, .17, .13, .9) },
  rain: { name: '冰柱雨', fx: 'ice', tip: AWAY, wind: 1.1, tail: .8, cd: 11, reach: [0, 12], at: (e, p, rnd) => { const a = rnd() * TAU; return [[p.x, p.z, 1.5, 0, .8], ...[0, 1, 2, 3].map(i => [p.x + Math.sin(a + i * TAU / 4) * 2.9, p.z + Math.cos(a + i * TAU / 4) * 2.9, 1.25, .35 + i * .12, .8])]; } },
  nova: { name: '霜翼爆發', fx: 'ice', tip: AWAY, wind: 1.7, tail: 1.2, cd: 16, reach: [0, 5], below: .55, at: e => [[e.x, e.z, 4.2, 0, 1.3]] },
  // 焰獄魔君
  rift: { name: '火焰裂地', fx: 'fire', tip: '站到兩道火中間', wind: 1.15, tail: .9, cd: 7, reach: [0, 9], at: (e, p) => [-.62, 0, .62].flatMap(q => line(e, aim(e, p) + q, [2, 3.9, 6], .95, .22, .14, .9)) },
  chase: { name: '隕石追擊', fx: 'fire', tip: '一直走，不要停', wind: .95, tail: .9, cd: 12, reach: [0, 12], chase: { n: 5, gap: .5, r: 1.45, k: .8 } },
  hoop: { name: '烈焰環', fx: 'fire', tip: '靠近王才安全', wind: 1.6, tail: 1.3, cd: 16, reach: [0, 7], below: .6, at: e => ringOf(e.x, e.z, 12, 4.7, 1.75, 0, 1.3) },
};
// 現在能用哪一招：冷卻好、距離對、體力夠低；難的招先用
export function choose(e, d, now) {
  for (const id of [...e.K.moves].reverse()) { const m = MOVES[id], [a, b] = m.reach; if ((e.used?.[id] ?? -1e9) + m.cd <= now && d >= a && d <= b && (!m.below || e.hp < e.maxHp * m.below)) return id; }
  return null;
}
// 一招的每一圈：{ x, z, r, k, from 幾秒時出現, t 幾秒時打 }。追著你的圈還沒有位置
export const zonesOf = (m, e, p, rnd = Math.random) => m.chase ? Array.from({ length: m.chase.n }, (_, i) => ({ r: m.chase.r, k: m.chase.k, from: i * m.chase.gap, t: i * m.chase.gap + m.wind })) : m.at(e, p, rnd).map(([x, z, r, late, k]) => ({ x, z, r, k, from: 0, t: m.wind + late }));
/* ctx：{ fx, WARN 紅圈的種類, E, sfx, shake, toast, player 你的位置, hurt(倍數, 怪), inside(x, z, r) 你在不在圈裡 } */
export function initBoss({ fx, WARN, E, sfx, shake, toast, player, hurt, inside, rnd = Math.random }) {
  const told = new Set(), show = q => { q.warn = fx.pl.add({ mode: WARN, x: q.x, z: q.z, y: .06, size: q.r, life: q.t - q.from, color: 0xff4a36, gain: 1, alpha: .85 }); };
  return {
    start(e, p, d, now) { // 開始一招；回傳 false 就照平常追著你打
      if (now < (e.ready ??= now + 2.5)) return false; const id = choose(e, d, now); if (!id) return false; const m = MOVES[id]; (e.used ??= {})[id] = now; e.ready = now + 3; e.st = 'atk'; e.t = 0; e.done = false; e.wind = m.wind;
      e.move = m; e.zones = zonesOf(m, e.pos, p, rnd); for (const q of e.zones) if (!m.chase) show(q); if (m.leap) e.leap = { x: e.pos.x, z: e.pos.z };
      E.windup?.(e.pos, e.r, m.wind); e.end = Math.max(...e.zones.map(q => q.t)) + m.tail; if (!told.has(id)) { told.add(id); toast(m.name, m.tip); } return true;
    },
    step(e) { // 出招中，每一格叫一次：時間到的圈打下去。回傳 true = 整招結束
      const m = e.move; if (m.leap && !e.zones[0].hit) { const q = e.zones[0], u = Math.min(1, Math.max(0, (e.t / q.t - .4) / .6)); if (u > 0) { e.pos.x = e.leap.x + (q.x - e.leap.x) * u; e.pos.z = e.leap.z + (q.z - e.leap.z) * u; e.y = Math.sin(u * Math.PI) * 3.2; e.vy = 0; e.vel.set(0, 0, 0); } }
      for (const q of e.zones) {
        if (q.hit) continue; if (q.x === undefined && e.t >= q.from) { q.x = player.x; q.z = player.z; show(q); } if (e.t < q.t) continue;
        q.hit = true; q.warn = null; if (!e.done) { e.done = true; if (m.leap) e.y = 0; sfx.boom(); shake(.45); } else if (m.chase) sfx.boom(); E.foeHit(m.fx, q.x, q.z, q.r); if (inside(q.x, q.z, q.r)) hurt(q.k, e); if (!e.zones) return true;
      }
      if (e.t < e.end) return false; e.zones = null; return true;
    },
    clear(e) { for (const q of e.zones || []) if (q.warn) { q.warn.on = false; q.warn.o.visible = false; } e.zones = null; },
  };
}
