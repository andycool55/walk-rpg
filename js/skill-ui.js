// 技能頁：看職業等級、用技能點升級技能、轉職
import { JOBS, SKILLS, FIRST, valueAt, level, left, points, lack, canLearn, active, ready } from './jobs.js';
import { drawIcon } from './icons.js';
const $ = id => document.getElementById(id), TYPE = { active: '主動', passive: '被動', ult: '大招' };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// hero() = 目前的進度（jobs.js 的格式）；onLearn、onReset、onChange 由 main.js 處理；portrait(job, canvas) 畫出職業的樣子
export function initSkills({ hero, onLearn, onReset, onChange, portrait }) {
  const panel = $('skills'), body = $('skillrows'), btn = $('skillb'); let sure = 0, picked = null;
  const open = v => { panel.hidden = !v; btn.setAttribute('aria-pressed', v); sure = 0; picked = null; if (v) { draw(); body.scrollTop = 0; } };
  // 整頁只有這裡可以上下捲，其他地方的拖曳都給遊戲用
  for (const p of [panel, $('test')]) p.addEventListener('touchmove', e => e.stopPropagation(), { passive: true });
  function jobCard(j) {
    const J = JOBS[j], c = el('button', 'job'), cv = el('canvas'), s = el('div'); cv.width = 228; cv.height = 252; s.append(el('b', '', `${J.name}（${J.tag}）`), el('small', '', J.about)); c.append(cv, s, el('i', '', picked === j ? '確定轉職' : '選擇')); if (picked === j) c.classList.add('on');
    c.addEventListener('click', () => { if (picked !== j) { picked = j; draw(); return; } picked = null; onChange(j); }); portrait(j, cv); return c;
  }
  function skillRow(h, id) {
    const s = SKILLS[id], lv = level(h, id), need = lack(h, id), r = el('div', 'skill' + (lv ? '' : ' off')), cv = el('canvas', 'ic'), t = el('div'), n = el('b', '', s.name); drawIcon(cv, s.icon); cv.style.background = s.type === 'ult' ? '#a24fa6' : s.color || '#5b6a94'; n.append(el('em', '', TYPE[s.type])); t.append(n);
    t.append(el('small', '', (lv ? '' : '1 級：') + s.text(valueAt(id, lv || 1)))); if (lv && lv < s.max) t.append(el('small', 'next', '下一級：' + s.text(valueAt(id, lv + 1)))); if (need && lv < s.max) t.append(el('small', 'lack', need));
    const b = el('button', 'plus', lv >= s.max ? '滿級' : '＋'), side = el('div', 'side'); b.disabled = !canLearn(h, id); b.setAttribute('aria-label', `${s.name}升一級`); b.addEventListener('click', () => { onLearn(id); draw(); }); side.append(el('span', '', `${lv} / ${s.max}`), b); r.append(cv, t, side); return r;
  }
  function draw() {
    if (panel.hidden) return; const h = hero(), top = body.scrollTop; body.replaceChildren();
    if (h.job === 'novice') {
      if (ready(h) && h.pass) { body.append(el('p', 'tipbox', '選一個職業。要按兩次才會轉，旅人學過的技能會留著。')); for (const j of FIRST) body.append(jobCard(j)); }
      else body.append(el('p', 'tipbox', ready(h) ? '可以轉職了！走到「特殊事件」定點，再回來選職業。' : `旅人職業等級 ${JOBS.novice.max}，再走到「特殊事件」定點，就能轉職。`));
    }
    for (const j of [...active(h)].reverse()) { const J = JOBS[j], p = h.prog[j], hd = el('div', 'jobhd'); hd.append(el('b', '', `${J.name}（${J.tag}）`), el('span', '', `職業 ${p.lv} 級`), el('strong', left(h, j) > 0 ? 'has' : '', `剩 ${left(h, j)} 點`)); body.append(hd, ...J.skills.map(id => skillRow(h, id))); }
    const rs = el('button', 'reset', sure ? '再按一次，全部重點' : '重置技能點（測試期間免費）'); rs.addEventListener('click', () => { if (!sure) { sure = 1; draw(); return; } sure = 0; onReset(); draw(); }); body.append(rs); body.scrollTop = top;
  }
  btn.addEventListener('click', () => open(panel.hidden)); $('skillx').addEventListener('click', () => open(false));
  return { draw, open, mark() { const h = hero(), n = points(h), go = ready(h) && h.pass; $('skilln').textContent = go ? '！' : n > 99 ? '99' : n; $('skilln').hidden = !n && !go; } };
}
