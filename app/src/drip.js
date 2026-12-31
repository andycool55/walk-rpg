// iPhone 系統每隔幾秒才回報一次步數（例如一次 6 步）。直接交給遊戲會變成「突然衝刺」，
// 所以照走路的節奏一步一步放出來，遊戲判斷的步頻才會準
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Drip {
  constructor(emit) { this.emit = emit; this.clear(); }
  clear() { this.left = 0; this.rate = 0; this.part = 0; }
  // n = 新增步數，seconds = 這批步數走了多久，cadence = 系統算的每秒步數（可能沒有）
  push(n, seconds, cadence) {
    const real = clamp(cadence > 0 ? cadence : n / Math.max(seconds, .1), 1, 3.3); // 沒給步頻就用平均估，限制在人走得出來的範圍
    this.left += n; this.rate = this.left > real * 4 ? real * 1.1 : real; // 積太多時稍微加快，但不能快到被當成跑步
  }
  tick(dt) {
    if (!this.left) { this.part = 0; return; }
    this.part += this.rate * dt; const n = Math.min(this.left, Math.floor(this.part + 1e-9)); if (n < 1) return; this.part -= n; this.left -= n; this.emit(n);
  }
}
