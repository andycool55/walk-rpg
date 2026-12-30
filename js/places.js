// 定點和測試面板。走到定點才觸發王、副本或特殊事件
import { PLACES, SIM } from './config.js';
const $ = id => document.getElementById(id);

// nav = 你在地圖上的位置（street.js），sim = 目前的模擬走法（null 表示沒有模擬）
export function initPlaces({ toast, nav, busy, onArrive, isWalking, setSim, getSim, onJump }) {
  let goal = null, last = ''; const panel = $('test');
  const text = s => { if (s !== last) $('goal').textContent = last = s; };
  const open = v => { panel.hidden = !v; $('testb').setAttribute('aria-pressed', v); if (v) SIM.forEach((s, i) => $('sim' + i).setAttribute('aria-pressed', getSim() === s)); };
  const button = (id, t, f) => { const x = document.createElement('button'); x.id = id; x.textContent = t; x.addEventListener('click', f); return x; };
  const row = (a, b, btns, cls = 'row') => { const d = document.createElement('div'), s = document.createElement('div'), n = document.createElement('b'), m = document.createElement('small'); d.className = cls; n.textContent = a; m.textContent = b; s.append(n, m); d.append(s, ...btns); return d; };
  const done = () => { const p = goal; goal = null; nav.clear(); text(''); toast(`抵達${p.name}！${p.label}`); onArrive(p); };
  const pick = (p, now) => { if (busy()) return toast('先打完現在這一場'); goal = p; open(false); if (now) { nav.jump(p.node); onJump(); return done(); } nav.setGoal(p.node); text(`${p.name} 還有 ${Math.ceil(nav.left())} 公尺`); if (!isWalking()) setSim(SIM[1]); toast(`往${p.name}出發`); };
  $('testrows').append(
    row('模擬走路', '走越快怪越多，坐車不出怪', [...SIM.map((s, i) => button('sim' + i, s.name, () => { setSim(s); open(false); })), button('simx', '停止', () => { setSim(null); open(false); })], 'row wide'),
    ...PLACES.map((p, i) => row(`${p.name}：${p.label}`, p.where, [button('go' + i, '出發', () => pick(p)), button('at' + i, '直接到', () => pick(p, true))])));
  $('testb').addEventListener('click', () => open(panel.hidden)); $('testx').addEventListener('click', () => open(false));
  return {
    marks: PLACES.map(p => p.node),
    moved(m, mode) { const at = nav.advance(m); if (goal && at && mode !== 'car') done(); }, // 坐車經過不算抵達，要下車走路
    label(mode) { if (!goal) return; const l = nav.left(); text(l < .5 && mode === 'car' ? `到${goal.name}了，下車走路才會觸發` : `${goal.name} 還有 ${Math.ceil(l)} 公尺`); }, text,
  };
}
