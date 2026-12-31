// 走路狀態：由步數、移動距離和 GPS 速度，判斷慢走、快走、跑步，或是在坐車
import { PACE } from './config.js';

export class Pace {
  constructor() { this.log = []; this.carT = -1e9; this.gps = null; }
  // steps = 新增步數，meters = 新增距離，t = 秒
  add(steps, meters, t) { this.log.push([t, steps, meters]); }
  setGps(kmh, t) { this.gps = { kmh, t }; }
  reset() { this.log = []; this.carT = -1e9; this.gps = null; }
  state(t) {
    const S = PACE.window; while (this.log.length && this.log[0][0] < t - S) this.log.shift();
    let n = 0, m = 0; for (const q of this.log) { n += q[1]; m += q[2]; }
    const span = this.log.length ? Math.min(S, Math.max(2, t - this.log[0][0])) : S, cadence = n / span * 60, gps = this.gps && t - this.gps.t < 8 ? this.gps.kmh : null;
    const kmh = gps === null ? m / span * 3.6 : Math.max(gps, cadence * PACE.stride(cadence) * .06); // 有 GPS 時以 GPS 為主；在室內走動時用腳步補
    // 坐車：快到不像在跑，或移動很快卻幾乎沒有腳步。紅燈停下後再等幾秒才恢復
    const move = gps === null ? kmh : gps; if (move > PACE.carKmh || (move > PACE.carNoStepKmh && cadence < PACE.carCadence)) this.carT = t;
    const mode = t - this.carT < PACE.carHold ? 'car' : kmh < .8 ? 'still' : PACE.levels.find(l => kmh < l.under).id;
    return { kmh, cadence, mode, level: PACE.levels.find(l => l.id === mode) };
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
