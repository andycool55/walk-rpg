// 音效全部即時合成，不需要音檔
let ctx, out, noiseBuf, on = true;
export function initAudio() {
  if (ctx) { if (!resting) ctx.resume(); return; }
  const C = self.AudioContext || self.webkitAudioContext; if (!C) return;
  ctx = new C(); ctx.resume();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; comp.attack.value = .002; comp.release.value = .12;
  out = ctx.createGain(); out.gain.value = .7; out.connect(comp).connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export const setSound = v => { on = v; if (out) out.gain.value = v ? .7 : 0; };
let quiet = false, idle = 0; export const hush = v => { quiet = v; }; // 省電畫面只留升級和到定點的提示音
const rest = () => { clearTimeout(idle); idle = setTimeout(() => { if (ctx?.state === 'running') { ctx.suspend(); resting = true; } }, 4000); }; let resting = false; // 4 秒沒有聲音就讓音效休息，下次要播時再叫醒
export const suspend = v => { if (!ctx) return; clearTimeout(idle); resting = !v; if (v) ctx.suspend(); }; // 回到畫面時不急著叫醒，要播才醒
const last = {};
const gate = (k, ms) => { if (!ctx || !on || (quiet && k !== 'lv' && k !== 'rd')) return false; if (resting) { resting = false; ctx.resume(); } else if (ctx.state !== 'running') return false; rest(); const t = performance.now(); if (t - (last[k] || 0) < ms) return false; last[k] = t; return true; };
function env(v, a, d) { const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g; }
function noise(type, f0, f1, q, v, a, d) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), t = ctx.currentTime; s.buffer = noiseBuf; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d); s.connect(f).connect(env(v, a, d)); s.start(t, Math.random() * .5, a + d + .02);
}
function tone(type, f0, f1, v, a, d) { const o = ctx.createOscillator(), t = ctx.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(env(v, a, d)); o.start(t); o.stop(t + a + d + .02); }
const r = (a, b) => a + Math.random() * (b - a);

export const sfx = {
  swing(h = 1) { if (gate('sw', 40)) { noise('bandpass', 700 * h * r(.9, 1.1), 2900 * h, 1.3, .32, .045, .13); noise('highpass', 5200, 8000, .7, .06, .03, .09); } },
  hit(heavy) { if (!gate('hit', 34)) return; const p = r(.88, 1.14); tone('sine', 190 * p, 46, heavy ? .95 : .62, .002, heavy ? .24 : .13); noise('lowpass', 3600 * p, 380, .8, heavy ? .8 : .52, .001, .09); noise('bandpass', 2500 * p, 1500, 3, .34, .001, .05); },
  crit() { if (!gate('crit', 60)) return; tone('square', 1450, 980, .07, .001, .16); tone('triangle', 2650 * r(.95, 1.05), 2500, .13, .001, .3); noise('highpass', 4200, 7600, .8, .26, .001, .12); },
  bone() { if (gate('bone', 50)) for (let i = 0; i < 3; i++) setTimeout(() => ctx && on && noise('bandpass', r(900, 2100), r(700, 1300), 9, .5, .001, .045), i * r(25, 55)); },
  boom() { if (!gate('boom', 90)) return; tone('sine', 120, 26, 1.1, .004, .75); noise('lowpass', 2600, 90, .7, 1, .003, .65); noise('highpass', 3000, 900, .5, .2, .002, .3); },
  dash() { if (gate('dash', 80)) { noise('bandpass', 400, 3800, .9, .5, .06, .2); tone('sawtooth', 160, 620, .05, .02, .18); } },
  charge() { if (gate('ch', 200)) { tone('sine', 180, 920, .22, .4, .22); tone('triangle', 270, 1380, .12, .4, .22); noise('bandpass', 500, 5200, 2, .2, .45, .15); } },
  forge() { if (gate('fg', 90)) { tone('square', 2100 * r(.95, 1.05), 1900, .06, .001, .12); tone('triangle', 3300, 3150, .12, .001, .28); noise('bandpass', 4200, 3000, 3, .3, .001, .05); } }, // 敲一下
  fail() { if (gate('fl', 200)) { tone('triangle', 392, 196, .28, .004, .4); noise('lowpass', 900, 200, 1, .3, .002, .2); } },
  hurt() { if (gate('hurt', 120)) { tone('triangle', 260, 95, .5, .002, .18); noise('lowpass', 1300, 260, 1, .4, .002, .13); } },
  spawn() { if (gate('sp', 160)) { noise('lowpass', 260, 800, 1, .22, .12, .3); tone('sine', 70, 110, .14, .1, .3); } },
  pop() { if (gate('pop', 50)) { tone('sine', 420, 130, .4, .003, .14); noise('lowpass', 1500, 300, 1, .35, .002, .1); } },
  level() { if (gate('lv', 300)) [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => ctx && on && (tone('triangle', f, f, .22, .005, .3), tone('sine', f * 2, f * 2, .07, .005, .25)), i * 85)); },
  ready() { if (gate('rd', 200)) { tone('sine', 880, 880, .1, .005, .2); setTimeout(() => ctx && on && tone('sine', 1320, 1320, .1, .005, .32), 90); } },
};
