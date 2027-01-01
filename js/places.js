// 定點和測試面板。走到定點才觸發王、副本或特殊事件
import { PLACES, SIM, GPS } from './config.js';
const $ = id => document.getElementById(id);

// getNav = 你在地圖上的位置（street.js），sim = 目前的模擬走法（null 表示沒有模擬）
export function initPlaces({ toast, getNav, busy, onArrive, onReach, isWalking, setSim, getSim, onJump, onVisit, maps, prefer = () => '' }) {
  let goal = null, face = null, last = '', list = PLACES, rows = []; const panel = $('test'), done = new Map(), came = new Map(); // came：上次算「走到定點」的時間。done： done：剛觸發過的定點，過一陣子才能再觸發
  const text = s => { if (s !== last) $('goal').textContent = last = s; };
  const open = v => { panel.hidden = !v; $('testb').setAttribute('aria-pressed', v); if (v) { SIM.forEach((s, i) => $('sim' + i).setAttribute('aria-pressed', getSim() === s)); maps.forEach(m => $(m.id).setAttribute('aria-pressed', m.on())); } };
  const button = (id, t, f) => { const x = document.createElement('button'); if (id) x.id = id; x.textContent = t; x.addEventListener('click', f); return x; };
  const row = (a, b, btns, cls = 'row') => { const d = document.createElement('div'), s = document.createElement('div'), n = document.createElement('b'), m = document.createElement('small'); d.className = cls; n.textContent = a; m.textContent = b; s.append(n, m); d.append(s, ...btns); return d; };
  const visit = p => { onReach(p); const t = came.get(p.name); if (t !== undefined && performance.now() - t < GPS.again * 1000) return; came.set(p.name, performance.now()); onVisit(p); };
  const arrive = p => { visit(p); goal = face = null; getNav().clear(); text(''); done.set(p.name, performance.now()); toast(`抵達${p.name}！${p.label}`); onArrive(p); };
  const reach = p => { if (p.event === 'treasure') return arrive(p); if (face !== p) { visit(p); face = p; toast(`到${p.name}了！`, '站好再按「挑戰」'); } }; // 特殊事件直接觸發；王和副本要按「挑戰」才開打，避免走在路上突然開戰
  const pick = (p, now) => { if (busy()) return toast('先打完現在這一場'); const nav = getNav(); goal = p; face = null; open(false); if (now) { nav.jump(p.node); onJump(); return arrive(p); } if (!isWalking()) setSim(SIM[1]); nav.setGoal(p.node); text(`${p.name} 還有 ${Math.ceil(nav.left())} 公尺`); toast(`往${p.name}出發`); };
  $('testrows').append(row('地圖', '「我的位置」會問你要不要提供定位', maps.map(m => button(m.id, m.name, () => { open(false); m.go(); })), 'row wide maps'), row('模擬走路', '走越快怪越多，坐車不出怪', [...SIM.map((s, i) => button('sim' + i, s.name, () => { setSim(s); open(false); })), button('simx', '停止', () => { setSim(null); open(false); })], 'row wide'));
  $('testb').addEventListener('click', () => open(panel.hidden)); $('testx').addEventListener('click', () => open(false));
  const api = {
    marks: [],
    now(nodes, P) { const cold = [...done].filter(([, t]) => performance.now() - t < GPS.again * 1000).map(([n]) => n), skip = new Set(cold); return { skip, keep: list.filter(p => !skip.has(p.name)).map(p => ({ event: p.event, name: p.name, at: [P.cx + nodes[p.node][0] / P.m, P.cy + nodes[p.node][1] / P.m] })) }; }, // 換地圖時交給 osm.js：哪些定點要留著、哪些剛打完
    addTest(name, note, list) { $('testrows').append(row(name, note, list.map(([t, f], i) => button('', t, () => { open(false); f(); })), 'row wide jobs')); for (const r of rows) $('testrows').append(r); }, // main.js 加的測試按鈕
    use(l) { goal = face = null; text(''); list = l || PLACES; api.marks = list.map(p => p.node); for (const r of rows) r.remove(); rows = list.map((p, i) => row(`${p.name}：${p.label}`, p.where, [button('go' + i, '出發', () => pick(p)), button('at' + i, '直接到', () => pick(p, true))])); $('testrows').append(...rows); },
    moved(m, mode) { const nav = getNav(), at = nav.advance(m); if (face && !goal && nav.dist(face.node) > GPS.reach * 2) face = null; if (goal && at && mode !== 'car') reach(goal); }, // 坐車經過不算抵達，要下車走路
    label(mode) { if (!goal) return; const l = getNav().left(); text(face === goal ? `到${goal.name}了，按「挑戰」開打` : l < .5 && mode === 'car' ? `到${goal.name}了，下車走路才會觸發` : `${goal.name} 還有 ${Math.ceil(l)} 公尺`); },
    // GPS 模式：不用選，走近任何一個定點就觸發
    near(mode) { const nav = getNav(), like = prefer(); let b = null, bd = 1e9, f = null, fd = 1e9; if (face && (mode === 'car' || nav.dist(face.node) > GPS.reach * 2)) face = null; for (const p of list) { const t = done.get(p.name); if (t !== undefined && performance.now() - t < GPS.again * 1000) continue; const d = nav.dist(p.node); if (d < bd) { bd = d; b = p; } if (p.event === like) { f = p; fd = d; } } if (face) return text(`到${face.name}了，按「挑戰」開打`); if (!b) return text(''); if (bd <= GPS.reach && mode !== 'car' && !busy()) return reach(b); if (f && bd > GPS.reach) { b = f; bd = fd; } text(bd <= GPS.reach ? `到${b.name}了，下車走路才會觸發` : `${b.name} 直線 ${Math.round(bd)} 公尺`); },
    text, face: () => face, accept() { if (face && !busy()) arrive(face); }, again(p) { done.delete(p.name); face = list.find(q => q.name === p.name) || null; }, // again：中途離開，還站在那裡就能再挑戰。打的時候地圖可能換過，要用新地圖上的同一個定點
    here: () => list.filter(p => getNav().dist(p.node) <= GPS.reach), // 現在站在哪些定點旁邊（剛觸發過的也算）
    // 目標頁的「附近的定點」。free：沒有 GPS，可以選一個，走的步數會往那裡前進
    list: free => { const nav = getNav(); return list.map(p => ({ p, m: nav.dist(p.node), go: free, on: free && goal === p, wait: free || !done.has(p.name) ? 0 : GPS.again - (performance.now() - done.get(p.name)) / 1000 })).sort((a, b) => a.m - b.m); },
    go(p) { if (busy()) return toast('先打完現在這一場'); goal = p; face = null; getNav().setGoal(p.node); toast(`往${p.name}前進`, isWalking() ? '走路就會慢慢接近' : '按「開始走路」，走路就會接近'); },
  };
  api.use(null); return api;
}
