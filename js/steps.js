// 走路計步：網頁版用手機的晃動感應器數步數；手機 app 用系統計步（self.appNative，見 app/src/native.js）
// 只有畫面開著時有效，鎖住螢幕就會停
import { STEPS } from './config.js';
import { load, save } from './save.js';

// 餵進每一筆加速度（m/s²，含重力）和時間（毫秒），回傳這次新增幾步
export class StepCounter {
  constructor(c = STEPS) { this.c = c; this.avg = null; this.v = 0; this.up = false; this.last = -1e9; this.streak = 0; this.t = null; }
  push(x, y, z, t) {
    const m = Math.hypot(x, y, z), dt = this.t === null ? 16 : Math.min(100, Math.max(1, t - this.t)); this.t = t;
    if (this.avg === null) this.avg = m;
    this.avg += (m - this.avg) * (1 - Math.exp(-dt / 900)); this.v += (m - this.avg - this.v) * (1 - Math.exp(-dt / 60)); // 去掉重力，再抹平雜訊
    if (this.up) { if (this.v < 0) this.up = false; return 0; }
    if (this.v < this.c.threshold) return 0;
    this.up = true; const gap = t - this.last; if (gap < this.c.minGap) return 0; this.last = t;
    this.streak = gap > this.c.maxGap ? 1 : this.streak + 1; // 連續走幾步才開始算，避免拿起手機也被算進去
    return this.streak < this.c.warmup ? 0 : this.streak === this.c.warmup ? this.c.warmup : 1;
  }
}

export function initSteps(toast, input, onStep, onStart, onStop, hasGps) {
  const $ = id => document.getElementById(id), app = self.appNative, btn = $('walk'), box = $('steps'), out = $('stepn');
  let on = false, heard = false, total = Math.max(0, load().steps | 0), counter, lock = null, perm = null, granted = !self.claude;
  const show = () => { out.textContent = total; };
  const awake = async () => { if (app) return app.keepAwake(true); try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; } };
  const add = n => { total += n; show(); save({ steps: total }); onStep(n); };
  const onMotion = e => { const a = e.accelerationIncludingGravity; if (!a || a.x === null) return; heard = true; const n = counter.push(a.x, a.y, a.z, performance.now()); if (n) add(n); };
  const auto = v => { input.auto = v; $('auto').setAttribute('aria-pressed', v); }; // 走路時手很難操作，先交給自動戰鬥
  const stop = () => { if (on) onStop(); on = heard = false; removeEventListener('devicemotion', onMotion); if (app) { app.stopSteps(); app.keepAwake(false); } lock?.release?.().catch(() => { }); lock = null; btn.setAttribute('aria-pressed', false); btn.querySelector('.t').textContent = '走路'; };
  // 先取得頁面的動作感應權限物件，按下按鈕時才不會耽誤 iPhone 的詢問
  if (self.claude?.use) self.claude.use('permissions').then(async p => { perm = p; try { granted = await p?.state?.('motion') === 'granted'; } catch { } }).catch(() => { });
  btn.addEventListener('click', async () => {
    if (on) return stop(); let motion = false, why = '';
    if (app) { let s = ''; try { s = await app.startSteps(add); } catch (e) { console.warn(e); } motion = s === 'ok'; if (!motion) why = s === 'denied' ? '沒有動作權限，請到 iPhone 設定開啟' : '不能計步，改用移動距離估算'; }
    else try {
      if (!granted && perm) { await perm.request(['motion']); granted = await perm.state('motion') === 'granted'; }
      if (typeof DeviceMotionEvent === 'undefined') throw 0;
      if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') why = '沒有取得動作感應權限'; else motion = true;
    } catch { why = granted && !hasGps ? '請再按一次走路' : '這裡不能計步，可以按測試來模擬'; }
    if (!motion && !hasGps) return toast(why);
    onStart(); counter = new StepCounter(); on = true; heard = !!app && motion; box.hidden = false; show(); btn.setAttribute('aria-pressed', true); btn.querySelector('.t').textContent = '結束'; if (motion && !app) addEventListener('devicemotion', onMotion); awake(); auto(true); toast(app && why ? why : hasGps ? '正在找你的位置…' : '開始走路吧！');
    setTimeout(() => { if (on && !heard && !hasGps) { stop(); toast('沒有動作感應，可以按測試來模擬'); } }, 1500);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on) awake(); });
  if (total) { box.hidden = false; show(); }
  return { stop, auto, add, isOn: () => on, total: () => total, counting: () => heard };
}
