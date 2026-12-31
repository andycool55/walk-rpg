// 省電：走路時少畫幾格，還有把畫面關掉、只留步數的「省電畫面」（放口袋也能繼續走）
const $ = id => document.getElementById(id), KEY = 'walk-rpg-view';
const pref = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, setPref = o => { try { localStorage.setItem(KEY, JSON.stringify({ ...pref(), ...o })); } catch { /* 不能存就下次再選 */ } };

export const RATE = { full: 60, calm: 30, hold: 5, tick: 250 }; // full = 手動操作和據點每秒幾格，calm = 自動走路時；hold = 手離開畫面幾秒後才降；tick = 省電畫面多久算一次（毫秒）

// 每秒該畫幾格。touch = 距離上次碰畫面幾秒
export function rateOf({ smooth, manual, touch }) { return smooth || manual || touch < RATE.hold ? RATE.full : RATE.calm; }

// tick(秒)：不畫畫面，只算遊戲；info()：省電畫面要顯示的字；ring()：到定點時的提示音；ready()：現在能不能進省電畫面，不能就回傳原因；onDark(開或關)
export function initPower({ toast, tick, info, ready, ring, onDark }) {
  let dark = false, timer = 0, last = 0, touched = performance.now(), said = '', now = '', box = null, smooth = !!pref().smooth, shiftT = 0; const touch = () => { touched = performance.now(); };
  for (const n of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(n, touch, { passive: true, capture: true });
  const line = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
  const show = t => { const i = info(); line('dkt', new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false })); line('dks', i.steps); line('dkh', i.head); line('dkw', i.walk); line('dkn', i.now || said); if (i.now && i.now !== now) ring(); now = i.now; if (t > shiftT) { shiftT = t + 60000; $('dkin').style.transform = `translate(${Math.random() * 24 - 12}px,${Math.random() * 80 - 40}px)`; } }; // 每分鐘挪一點位置，避免螢幕烙印
  const beat = () => { const t = performance.now(); let s = Math.min(1, (t - last) / 1000); last = t; for (; s > .001; s -= .05) tick(Math.min(s, .05)); if (dark) show(t); };
  function build() {
    box = document.createElement('div'); box.id = 'dark'; box.innerHTML = '<div id="dkin"><div id="dkt"></div><div id="dks"></div><small>今天的步數</small><div id="dkh"></div><div id="dkw"></div><div id="dkn" role="status"></div></div><div id="dkl"><span>向右滑，回到遊戲</span><button aria-label="回到遊戲">›</button></div>'; document.body.append(box);
    const bar = $('dkl'), nub = bar.lastElementChild; let id = null, x0 = 0, d = 0; const end = () => bar.clientWidth - nub.offsetWidth - 8, reset = () => { id = null; d = 0; nub.style.transform = ''; }; // 用滑的才能解鎖，放口袋不會誤觸
    nub.addEventListener('pointerdown', e => { id = e.pointerId; x0 = e.clientX; try { nub.setPointerCapture(id); } catch { } });
    nub.addEventListener('pointermove', e => { if (e.pointerId !== id) return; d = Math.max(0, Math.min(end(), e.clientX - x0)); nub.style.transform = `translateX(${d}px)`; });
    nub.addEventListener('pointerup', e => { if (e.pointerId !== id) return; const ok = d > end() * .85; reset(); if (ok) set(false); }); nub.addEventListener('pointercancel', reset);
  }
  function set(v) {
    if (v === dark) return; if (v) { const why = ready(); if (why) return toast(why); } if (!box) build(); dark = v; box.hidden = !v; document.documentElement.classList.toggle('dark', v); clearInterval(timer); touch(); if (v) { said = now = ''; last = performance.now(); shiftT = 0; timer = setInterval(beat, RATE.tick); show(last); } onDark(v);
  }
  $('darkb').addEventListener('click', () => set(true)); addEventListener('keydown', e => { if (dark && e.code === 'Escape') set(false); });
  return {
    set, isDark: () => dark, note(s, sub) { said = sub ? `${s} ${sub}` : s; }, smooth: () => smooth, setSmooth(v) { smooth = v; setPref({ smooth: v }); },
    rate: manual => rateOf({ smooth, manual, touch: (performance.now() - touched) / 1000 }),
    pref: k => pref()[k], keep(k, v) { if (pref()[k] !== v) setPref({ [k]: v }); },
    once(k, s) { if (pref()[k]) return; setPref({ [k]: 1 }); toast(s); }, // 只提醒一次的話，看過就不再說
  };
}
