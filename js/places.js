// 定點和測試面板。走到定點才觸發王、副本或特殊事件
import { PLACES, SIM, GPS } from './config.js';
const $ = id => document.getElementById(id);

// getNav = 你在地圖上的位置（street.js），sim = 目前的模擬走法（null 表示沒有模擬）
export function initPlaces({ toast, getNav, busy, onArrive, isWalking, setSim, getSim, onJump, maps }) {
  let goal = null, last = '', list = PLACES, rows = []; const panel = $('test'), done = new Map(); // done：剛觸發過的定點，過一陣子才能再觸發
  const text = s => { if (s !== last) $('goal').textContent = last = s; };
  const open = v => { panel.hidden = !v; $('testb').setAttribute('aria-pressed', v); if (v) { SIM.forEach((s, i) => $('sim' + i).setAttribute('aria-pressed', getSim() === s)); maps.forEach(m => $(m.id).setAttribute('aria-pressed', m.on())); } };
  const button = (id, t, f) => { const x = document.createElement('button'); if (id) x.id = id; x.textContent = t; x.addEventListener('click', f); return x; };
  const row = (a, b, btns, cls = 'row') => { const d = document.createElement('div'), s = document.createElement('div'), n = document.createElement('b'), m = document.createElement('small'); d.className = cls; n.textContent = a; m.textContent = b; s.append(n, m); d.append(s, ...btns); return d; };
  const arrive = p => { goal = null; getNav().clear(); text(''); done.set(p.name, performance.now()); toast(`抵達${p.name}！${p.label}`); onArrive(p); };
  const pick = (p, now) => { if (busy()) return toast('先打完現在這一場'); const nav = getNav(); goal = p; open(false); if (now) { nav.jump(p.node); onJump(); return arrive(p); } if (!isWalking()) setSim(SIM[1]); nav.setGoal(p.node); text(`${p.name} 還有 ${Math.ceil(nav.left())} 公尺`); toast(`往${p.name}出發`); };
  $('testrows').append(row('地圖', '「我的位置」會問你要不要提供定位', maps.map(m => button(m.id, m.name, () => { open(false); m.go(); })), 'row wide maps'), row('模擬走路', '走越快怪越多，坐車不出怪', [...SIM.map((s, i) => button('sim' + i, s.name, () => { setSim(s); open(false); })), button('simx', '停止', () => { setSim(null); open(false); })], 'row wide'));
  $('testb').addEventListener('click', () => open(panel.hidden)); $('testx').addEventListener('click', () => open(false));
  const api = {
    marks: [],
    now(nodes, P) { const cold = [...done].filter(([, t]) => performance.now() - t < GPS.again * 1000).map(([n]) => n), skip = new Set(cold); return { skip, keep: list.filter(p => !skip.has(p.name)).map(p => ({ event: p.event, name: p.name, at: [P.cx + nodes[p.node][0] / P.m, P.cy + nodes[p.node][1] / P.m] })) }; }, // 換地圖時交給 osm.js：哪些定點要留著、哪些剛打完
    addTest(name, note, list) { $('testrows').append(row(name, note, list.map(([t, f], i) => button('', t, () => { open(false); f(); })), 'row wide jobs')); for (const r of rows) $('testrows').append(r); }, // main.js 加的測試按鈕
    use(l) { goal = null; text(''); list = l || PLACES; api.marks = list.map(p => p.node); for (const r of rows) r.remove(); rows = list.map((p, i) => row(`${p.name}：${p.label}`, p.where, [button('go' + i, '出發', () => pick(p)), button('at' + i, '直接到', () => pick(p, true))])); $('testrows').append(...rows); },
    moved(m, mode) { const at = getNav().advance(m); if (goal && at && mode !== 'car') arrive(goal); }, // 坐車經過不算抵達，要下車走路
    label(mode) { if (!goal) return; const l = getNav().left(); text(l < .5 && mode === 'car' ? `到${goal.name}了，下車走路才會觸發` : `${goal.name} 還有 ${Math.ceil(l)} 公尺`); },
    // GPS 模式：不用選，走近任何一個定點就觸發
    near(mode) { const nav = getNav(); let b = null, bd = 1e9; for (const p of list) { const t = done.get(p.name); if (t !== undefined && performance.now() - t < GPS.again * 1000) continue; const d = nav.dist(p.node); if (d < bd) { bd = d; b = p; } } if (!b) return text(''); if (bd <= GPS.reach && mode !== 'car' && !busy()) return arrive(b); text(bd <= GPS.reach ? `到${b.name}了，下車走路才會觸發` : `${b.name} 直線 ${Math.round(bd)} 公尺`); },
    text,
  };
  api.use(null); return api;
}
