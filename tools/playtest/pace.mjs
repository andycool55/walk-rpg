globalThis.self = globalThis; globalThis.isSecureContext = true;
const { Pace, Missed } = await import('../../js/walk.js'); const { StepCounter } = await import('../../js/steps.js'); const { PACE } = await import('../../js/config.js');
const G = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * v); };
// segs: [{ s 秒, spm, amp 晃動 m/s², kmh GPS 速度 or null, noise }]
function run(name, segs, gpsOn = true) {
  const c = new StepCounter(), p = new Pace(), mi = new Missed(); let t = 0, steps = 0, real = 0, bank = 0, foes = 0, ph = 0, last = '', log = [], nextG = 0, modeT = {};
  for (const q of segs) { let st0 = steps, r0 = 0; for (let e = t + q.s; t < e; t += 1 / 60) { const f = (q.spm || 0) / 60; ph += f / 60; r0 += f / 60; const a = f ? (q.amp ?? 3) * Math.sin(ph * 6.283) + (q.amp ?? 3) * .3 * Math.sin(ph * 12.566 + 1) : 0; const z = 9.81 + a + G() * (q.noise ?? .3); let n = c.push(0, 0, z, t * 1000); mi.steps(n);
      if (gpsOn && q.kmh !== null && t >= nextG) { nextG = t + 1; const k = Math.max(0, q.kmh + G() * .4); p.setGps(k, t); const x = mi.fix(k, 1, 8, p, t); mi.steps(x); n += x; }
      if (n) { steps += n; p.add(n, n * PACE.stride(p.state(t).cadence), t); const s = p.state(t); if (s.mode === 'car' || !s.level) bank = 0; else { bank += n / s.level.perEnemy; while (bank >= 1) { bank--; foes++; } } }
      const m = p.state(t).mode; modeT[m] = (modeT[m] || 0) + 1 / 60; if (m !== last) { log.push(`${t.toFixed(1)}s ${m}`); last = m; } } log.push(`[計步 ${steps - st0}/${Math.round(r0)}]`); }
  console.log(`${name}: 怪 ${foes}｜` + (log.length > 16 ? log.length + ' 次切換 ' + JSON.stringify(Object.fromEntries(Object.entries(modeT).map(([k, v]) => [k, Math.round(v)]))) + ' ' + log.filter(x => x[0] === '[').join(' ') : log.join(' → ')));
}
for (const g of [true, false]) { console.log(g ? '== 有 GPS' : '== 沒有 GPS'); for (const [spm, kmh, amp] of [[85, 3, 2], [100, 4.3, 2.5], [110, 5, 3], [120, 5.6, 3], [135, 6.4, 3.5], [160, 9, 7], [180, 11, 9]]) run(`走 ${spm} 步/分 ${kmh} km/h`, [{ s: 120, spm, kmh, amp }], g); }
run('手拿著輕輕走 amp1.5', [{ s: 120, spm: 105, kmh: 4.5, amp: 1.5 }]); run('手拿著看螢幕走 amp1.2', [{ s: 120, spm: 105, kmh: 4.5, amp: 1.2 }]);
run('手拿很穩 amp0.8', [{ s: 120, spm: 105, kmh: 4.5, amp: .8 }]); run('拿很穩，中間 GPS 飄到 9 km/h', [{ s: 60, spm: 105, kmh: 4.5, amp: .8 }, { s: 4, spm: 105, kmh: 9, amp: .8 }, { s: 120, spm: 105, kmh: 4.5, amp: .8 }]);
run('走走停停的塞車（一開始就塞）', Array.from({ length: 12 }, (_, i) => ({ s: i % 2 ? 9 : 12, kmh: i % 2 ? 5 : 0, noise: .5 }))); run('站著不動，GPS 飄', [{ s: 180, kmh: .8, noise: .3 }]);
run('走→紅燈 40 秒→走', [{ s: 30, spm: 110, kmh: 5 }, { s: 40, kmh: 0 }, { s: 30, spm: 110, kmh: 5 }]);
run('公車：開 30 → 停站 20 秒 → 開', [{ s: 30, kmh: 30, noise: .5 }, { s: 20, kmh: 0 }, { s: 30, kmh: 30, noise: .5 }]);
run('塞車 5 km/h', [{ s: 60, kmh: 30, noise: .5 }, { s: 60, kmh: 5, noise: .5 }]);
run('顛簸公車 noise1.2', [{ s: 120, kmh: 25, noise: 1.2 }]); run('顛簸塞車 10km/h noise1.5', [{ s: 120, kmh: 10, noise: 1.5 }]);
run('公車下車後走', [{ s: 30, kmh: 30, noise: .5 }, { s: 8, kmh: 0 }, { s: 30, spm: 110, kmh: 5 }]);
run('騎腳踏車 15km/h 踩 70', [{ s: 60, spm: 70, amp: 1.5, kmh: 15 }]); run('騎腳踏車 15km/h 踩 55', [{ s: 60, spm: 55, amp: 1.5, kmh: 15 }]);
run('捷運沒 GPS', [{ s: 60, kmh: null, noise: .5 }]);
run('慢跑 12km/h 150 步', [{ s: 60, spm: 150, kmh: 12, amp: 8 }]); run('快跑 19km/h', [{ s: 60, spm: 185, kmh: 19, amp: 10 }]);
