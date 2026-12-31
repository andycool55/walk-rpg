// 技能頁：看職業等級、用技能點升級技能、轉職
import { JOBS, SKILLS, FIRST, TRIALS, TEMPLE, valueAt, level, left, points, lack, canLearn, active, ready } from './jobs.js';
import { drawIcon } from './icons.js';
const $ = id => document.getElementById(id), TYPE = { active: '主動', passive: '被動', ult: '大招' };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// hero() = 目前的進度（jobs.js 的格式）；onLearn、onReset、onAccept（接轉職任務）、onChange（轉職）由 main.js 處理；portrait(job, canvas) 畫出職業的樣子
export function initSkills({ hero, onLearn, onReset, onAccept, onChange, portrait }) {
  const panel = $('skills'), body = $('skillrows'), btn = $('skillb'); let sure = 0, picked = null;
  const open = v => { panel.hidden = !v; btn.setAttribute('aria-pressed', v); sure = 0; picked = null; if (v) { draw(); body.scrollTop = 0; } };
  // 整頁只有這裡可以上下捲，其他地方的拖曳都給遊戲用
  for (const p of [panel, $('test')]) p.addEventListener('touchmove', e => e.stopPropagation(), { passive: true });
  function jobCard(j, go, words, note = JOBS[j].about) { // 要按兩次；words = [按之前, 按一次後]
    const J = JOBS[j], c = el('button', 'job'), cv = el('canvas'), s = el('div'); cv.width = 228; cv.height = 252; s.append(el('b', '', `${J.name}（${J.tag}）`), el('small', '', note)); c.append(cv, s, el('i', '', words[+(picked === j)])); if (picked === j) c.classList.add('on');
    c.addEventListener('click', () => { if (picked !== j) { picked = j; draw(); return; } picked = null; go(j); }); portrait(j, cv); return c;
  }
  function skillRow(h, id) {
    const s = SKILLS[id], lv = level(h, id), need = lack(h, id), r = el('div', 'skill' + (lv ? '' : ' off')), cv = el('canvas', 'ic'), t = el('div'), n = el('b', '', s.name); drawIcon(cv, s.icon); cv.style.background = s.type === 'ult' ? '#a24fa6' : s.color || '#5b6a94'; n.append(el('em', '', TYPE[s.type])); t.append(n);
    t.append(el('small', '', (lv ? '' : '1 級：') + s.text(valueAt(id, lv || 1)))); if (lv && lv < s.max) t.append(el('small', 'next', '下一級：' + s.text(valueAt(id, lv + 1)))); if (need && lv < s.max) t.append(el('small', 'lack', need));
    const b = el('button', 'plus', lv >= s.max ? '滿級' : '＋'), side = el('div', 'side'); b.disabled = !canLearn(h, id); b.setAttribute('aria-label', `${s.name}升一級`); b.addEventListener('click', () => { onLearn(id); draw(); }); side.append(el('span', '', `${lv} / ${s.max}`), b); r.append(cv, t, side); return r;
  }
  function draw() {
    if (panel.hidden) return; const h = hero(), top = body.scrollTop; body.replaceChildren();
    if (h.job === 'novice') {
      const t = h.trial, turn = ['轉職', '確定轉職'], ask = j => `${JOBS[j].about}任務：${TRIALS[j].text}。`, task = j => { onAccept(j); draw(); };
      if (!ready(h)) body.append(el('p', 'tipbox', `旅人職業 ${JOBS.novice.max} 級，就能在這裡接轉職任務。`));
      else if (h.pass && !t) { body.append(el('p', 'tipbox', '選一個職業。要按兩次才會轉，旅人學過的技能會留著。')); for (const j of FIRST) body.append(jobCard(j, onChange, turn)); }
      else if (!t) { body.append(el('p', 'tipbox', `選一個職業接任務，要按兩次。每個任務都還要${TEMPLE}。選錯可以再換。`)); for (const j of FIRST) body.append(jobCard(j, task, ['接任務', '確定'], ask(j))); }
      else {
        const T = TRIALS[t.to], hd = el('div', 'jobhd'), line = (ok, s) => el('p', 'trial' + (ok ? ' ok' : ''), (ok ? '✓ ' : '○ ') + s); hd.append(el('b', '', '轉職任務'), el('span', '', `${JOBS[t.to].name}：${T.name}`)); body.append(hd, line(t.n >= T.need, T.text + (T.need > 1 && t.n < T.need ? `（${Math.floor(t.n)} / ${T.need}）` : '')), line(t.at, TEMPLE));
        if (h.pass) body.append(el('p', 'tipbox', '任務完成！旅人學過的技能會留著。'), jobCard(t.to, onChange, turn)); else body.append(el('p', 'tipbox', '兩件都做完就能轉職，順序不拘。'));
        body.append(el('p', 'trial', '想換別的職業，任務要重走，到過「特殊事件」的會留著：')); for (const j of FIRST) if (j !== t.to) body.append(jobCard(j, task, ['換這個', '確定換'], ask(j)));
      }
    }
    for (const j of [...active(h)].reverse()) { const J = JOBS[j], p = h.prog[j], hd = el('div', 'jobhd'); hd.append(el('b', '', `${J.name}（${J.tag}）`), el('span', '', `職業 ${p.lv} 級`), el('strong', left(h, j) > 0 ? 'has' : '', `剩 ${left(h, j)} 點`)); body.append(hd, ...J.skills.map(id => skillRow(h, id))); }
    const rs = el('button', 'reset', sure ? '再按一次，全部重點' : '重置技能點（測試期間免費）'); rs.addEventListener('click', () => { if (!sure) { sure = 1; draw(); return; } sure = 0; onReset(); draw(); }); body.append(rs); body.scrollTop = top;
  }
  btn.addEventListener('click', () => open(panel.hidden)); $('skillx').addEventListener('click', () => open(false));
  return { draw, open, mark() { const h = hero(), n = points(h), go = ready(h) && (h.pass || !h.trial); $('skilln').textContent = go ? '！' : n > 99 ? '99' : n; $('skilln').hidden = !n && !go; } };
}
