// 走路狀態：由步數、移動距離和 GPS 速度，判斷慢走、快走、跑步，或是在坐車
import { PACE } from './config.js';

export class Pace {
  constructor() { this.reset(); }
  // steps = 新增步數，meters = 新增距離，t = 秒
  add(steps, meters, t) { this.log.push([t, steps, meters]); this.since += steps; }
  setGps(kmh, t) { this.gps = { kmh, t }; }
  reset() { this.log = []; this.carT = -1e9; this.car = false; this.since = 0; this.gps = null; } // since = 上次像在坐車之後走了幾步
  state(t) {
    const S = PACE.window; while (this.log.length && this.log[0][0] < t - S) this.log.shift();
    let n = 0, m = 0; for (const q of this.log) { n += q[1]; m += q[2]; }
    // 第一筆的步子是在它之前走的，要把那段時間也算進去，不然剛起步會被當成跑步
    const L = this.log, f = L[0], gap = L.length > 1 && n > f[1] ? (L.at(-1)[0] - f[0]) / (n - f[1]) : .5, span = f ? Math.max(2, t - f[0] + Math.max(0, f[1] - .5) * gap) : S, cadence = n / span * 60, gps = this.gps && t - this.gps.t < 8 ? this.gps.kmh : null;
    const kmh = gps === null ? m / span * 3.6 : Math.max(gps, cadence * PACE.stride(cadence) * .06); // 有 GPS 時以 GPS 為主；在室內走動時用腳步補
    // 坐車：快到不像在跑，或移動很快卻幾乎沒有腳步。停紅燈、到站或塞車時還是算坐車，要下車走幾步才恢復
    const move = gps === null ? kmh : gps; if (move > PACE.carKmh || (move > PACE.carNoStepKmh && cadence < PACE.carCadence)) { this.carT = t; this.car = true; this.since = 0; } else if (this.car && t - this.carT >= PACE.carHold && this.since >= PACE.carSteps) this.car = false;
    const mode = this.car ? 'car' : kmh < .8 ? 'still' : PACE.levels.find(l => kmh < l.under).id;
    return { kmh, cadence, mode, level: PACE.levels.find(l => l.id === mode) };
  }
}

// 手機拿得很穩時感應不到腳步，用 GPS 的移動距離補回漏算的步數。數值在 config.js 的 PACE.missed
export class Missed {
  constructor(c = PACE.missed) { this.c = c; this.reset(); }
  reset() { this.short = 0; this.foot = 0; } // short = 少算了幾步，foot = 連續用走路的速度移動了幾秒
  steps(n) { this.short = Math.max(0, this.short - n); }
  fix(kmh, dt, acc, pace, t) { // 每收到一次定位呼叫一次，回傳要補幾步
    const c = this.c; if (kmh < c.from || kmh > c.to || acc > c.acc) { this.foot = 0; return 0; } this.foot += dt;
    if (pace.state(t).mode === 'car') { this.short = 0; if (this.foot >= c.offCar) pace.car = false; return 0; }
    this.short += kmh / 3.6 * dt / c.stride; return this.foot < c.after ? 0 : Math.max(0, Math.floor(this.short - c.lag));
  }
}

// GPS：只在按下「走路」後才開，位置只留在記憶體裡，不存檔也不上傳
export const HAS_GPS = !self.claude && (isSecureContext || !!self.appNative) && 'geolocation' in navigator;
export class Gps {
  constructor(onFix, onError) { this.id = null; this.onFix = onFix; this.onError = onError; this.last = null; }
  start() { if (!HAS_GPS || this.id !== null) return; this.last = null; this.id = navigator.geolocation.watchPosition(p => this.fix(p.coords, p.timestamp), e => this.onError(e), { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }); }
  stop() { if (this.id !== null) navigator.geolocation.clearWatch(this.id); this.id = null; this.last = null; }
  fix(c, ms) {
    if (c.accuracy > 80) return this.onError({ code: 'weak' }); const L = this.last, k = Math.PI / 180 * 6371000, dist = L ? Math.hypot((c.longitude - L.lon) * k * Math.cos(c.latitude * Math.PI / 180), (c.latitude - L.lat) * k) : 0, dt = L ? (ms - L.ms) / 1000 : 0;
    // 手機有給速度就用；沒有就用兩點距離算，小於誤差的飄移不算
    let kmh = c.speed !== null && c.speed >= 0 ? c.speed * 3.6 : null; const moved = !L || dist > Math.max(4, c.accuracy * .5) || dt > 12; if (kmh === null) kmh = L && moved && dt > .5 ? (dist > Math.max(4, c.accuracy * .5) ? dist / dt * 3.6 : 0) : L ? L.kmh : 0;
    if (moved) this.last = { lat: c.latitude, lon: c.longitude, ms, kmh }; this.onFix({ lat: c.latitude, lon: c.longitude, acc: c.accuracy, kmh, dt: Math.min(5, L && this.lastMs ? (ms - this.lastMs) / 1000 : 0) }); this.lastMs = ms;
  }
}
