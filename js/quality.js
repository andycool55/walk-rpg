// 手機跑不動時自動降低解析度。先降到 0.7 試試：完全沒變快（例如低耗電模式鎖 30 格）就恢復，不再降。
// 順了一陣子再一點一點調回來，手機變熱降下去的畫質才不會整趟都糊糊的
export class Quality {
  constructor() { this.q = 1; this.adapt = true; this.again(); this.wait = 60; }
  again() { this.slow = 0; this.before = 0; this.calm = 0; } // 每秒格數的目標換了（自動和手動之間）就重新算
  // raw = 這一格花幾秒，gap = 目標幾毫秒一格，fps = 平均每秒幾格。回傳 true 表示解析度變了
  step(raw, gap, fps) {
    if (!this.adapt || raw >= .25) return false; this.slow = Math.min(100, Math.max(0, this.slow + (raw > gap * .00135 ? 1 : -1.2)));
    if (this.slow >= 90) {
      const to = q => { this.slow = this.calm = 0; if (q === this.q) return false; this.q = q; return true; };
      if (this.up) { const q = this.up; this.up = 0; this.wait = Math.min(960, this.wait * 2); return to(q); } // 調回來又變慢：回到剛才的大小，下次等久一點才試
      if (this.before && 1 / fps > this.before * .93) { this.adapt = false; return to(1); } const first = this.q > .7; this.before = first ? 1 / fps : 0; return to(first ? .7 : .55);
    }
    if (this.q >= 1) return false; this.calm = this.slow > 20 ? 0 : this.calm + raw; if (this.calm > 20) this.up = this.before = 0; if (this.calm < this.wait) return false;
    this.calm = 0; this.up = this.q; this.q = Math.min(1, this.q + .15); return true;
  }
}
