// 走路狀態：由步數和移動距離算出速度，判斷慢走、快走、跑步，或是在坐車
import { PACE } from './config.js';

export class Pace {
  constructor() { this.log = []; this.carT = -1e9; }
  // steps = 新增步數，meters = 新增距離，t = 秒
  add(steps, meters, t) { this.log.push([t, steps, meters]); }
  state(t) {
    const S = PACE.window; while (this.log.length && this.log[0][0] < t - S) this.log.shift();
    let n = 0, m = 0; for (const q of this.log) { n += q[1]; m += q[2]; }
    const span = this.log.length ? Math.min(S, Math.max(2, t - this.log[0][0])) : S, kmh = m / span * 3.6, cadence = n / span * 60;
    // 坐車：快到不像在跑，或移動很快卻幾乎沒有腳步。紅燈停下後再等幾秒才恢復
    if (kmh > PACE.carKmh || (kmh > PACE.carNoStepKmh && cadence < PACE.carCadence)) this.carT = t;
    const mode = t - this.carT < PACE.carHold ? 'car' : kmh < .8 ? 'still' : PACE.levels.find(l => kmh < l.under).id;
    return { kmh, cadence, mode, level: PACE.levels.find(l => l.id === mode) };
  }
}
