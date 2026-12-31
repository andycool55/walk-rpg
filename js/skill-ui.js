// 技能頁：看職業等級、用技能點升級技能、轉職
import { JOBS, SKILLS, FIRST, TRIALS, TRIAL2, TEMPLE, textAt, level, left, points, lack, canLearn, active, ready, ready2, isSecond, routes, known, steps2, own, COPY, copied, rank } from './jobs.js';
import { drawIcon } from './icons.js';
const $ = id => document.getElementById(id), TYPE = { active: '主動', passive: '被動', ult: '大招' };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

// hero() = 目前的進度（jobs.js 的格式）；onLearn、onReset、onAccept（接轉職任務）、onChange（轉職）、onCarry（帶哪三招）、onCopy（偷學哪一招）由 main.js 處理；portrait(job, canvas) 畫出職業的樣子
export function initSkills({ hero, onLearn, onReset, onAccept, onChange, onCarry, onCopy, portrait }) {
  const panel = $('skills'), body = $('skillrows'), btn = $('skillb'); let sure = 0, picked = null, slot = -1;
  const open = v => { panel.hidden = !v; btn.setAttribute('aria-pressed', v); sure = 0; picked = null; slot = -1; if (v) { draw(); body.scrollTop = 0; } };
  // 整頁只有這裡可以上下捲，其他地方的拖曳都給遊戲用
  for (const p of [panel, $('test')]) p.addEventListener('touchmove', e => e.stopPropagation(), { passive: true });
  function jobCard(j, go, words, note = JOBS[j].about) { // 要按兩次；words = [按之前, 按一次後]
    const J = JOBS[j], c = el('button', 'job'), cv = el('canvas'), s = el('div'); cv.width = 228; cv.height = 252; s.append(el('b', '', `${J.name}（${J.tag}）`), el('small', '', note)); c.append(cv, s, el('i', '', words[+(picked === j)])); if (picked === j) c.classList.add('on');
    c.addEventListener('click', () => { if (picked !== j) { picked = j; draw(); return; } picked = null; go(j); }); portrait(j, cv); return c;
  }
  function skillRow(h, id) {
    const s = SKILLS[id], lv = level(h, id), need = lack(h, id), r = el('div', 'skill' + (lv ? '' : ' off')), cv = el('canvas', 'ic'), t = el('div'), n = el('b', '', s.name); drawIcon(cv, s.icon); cv.style.background = s.type === 'ult' ? '#a24fa6' : s.color || '#5b6a94'; n.append(el('em', '', TYPE[s.type])); t.append(n);
    t.append(el('small', '', (lv ? '' : '1 級：') + textAt(id, lv || 1))); if (lv && lv < s.max) t.append(el('small', 'next', '下一級：' + textAt(id, lv + 1))); if (need && lv < s.max) t.append(el('small', 'lack', need));
    const b = el('button', 'plus', lv >= s.max ? '滿級' : '＋'), side = el('div', 'side'); b.disabled = !canLearn(h, id); b.setAttribute('aria-label', `${s.name}升一級`); b.addEventListener('click', () => { onLearn(id); draw(); }); side.append(el('span', '', `${lv} / ${s.max}`), b); r.append(cv, t, side); return r;
  }
  const icon = id => { const c = el('canvas', 'ic'), s = SKILLS[id]; drawIcon(c, s.icon); c.style.background = s.type === 'ult' ? '#a24fa6' : s.color || '#5b6a94'; return c; };
  function preview(j) { // 還沒轉之前，看這個職業的全部技能（滿級的效果）
    return JOBS[j].skills.map(id => { const s = SKILLS[id], r = el('div', 'skill'), t = el('div'), n = el('b', '', s.name); n.append(el('em', '', TYPE[s.type])); t.append(n, el('small', '', `${s.max} 級：${textAt(id, s.max)}`)); r.append(icon(id), t); return r; });
  }
  function second(h) { // 二轉：選路線、看任務進度、換路線
    const t = h.trial, turn = ['轉職', '確定轉職'], task = j => { onAccept(j); draw(); }, two = isSecond(h.job), other = routes(h.job).filter(j => j !== h.job && j !== t?.to), ask = j => `${JOBS[j].about}專屬試煉：${JOBS[j].trial.text}。`, card = (j, go, words, note) => { body.append(jobCard(j, go, words, note)); if (picked === j) body.append(...preview(j)); };
    if (t) {
      const hd = el('div', 'jobhd'); hd.append(el('b', '', '二轉任務'), el('span', '', `成為${JOBS[t.to].name}`)); body.append(hd); for (const x of steps2(h)) body.append(el('p', 'trial' + (x.ok ? ' ok' : ''), `${x.ok ? '✓ ' : '○ '}${x.name}${x.wait ? '（前面做完才開始算）' : x.ok || x.need === 1 ? '' : `（${Math.floor(x.now).toLocaleString('en-US')} / ${x.need.toLocaleString('en-US')}）`}`));
      if (h.pass) { body.append(el('p', 'tipbox', '任務完成！以前學過的技能都會留著。')); card(t.to, onChange, turn); } else body.append(el('p', 'tipbox', '沒有時間限制，失敗可以重來。'));
      if (other.length) body.append(el('p', 'trial', '想換另一條路線，走路和據點的進度會留著，專屬試煉重做：')); for (const j of other) card(j, task, ['換這個', '確定換'], ask(j));
    } else if (two) {
      if (!other.length) return; body.append(el('div', 'jobhd', '另一條路線')); for (const j of other) if (known(h, j)) card(j, onChange, ['換過去', '確定換'], `職業 ${h.prog[j].lv} 級，等級和技能都留著。隨時可以換回來。`); else card(j, task, ['接試煉', '確定'], `${ask(j)}現在的職業會留著，兩邊可以換來換去。`);
    } else if (ready2(h)) { body.append(el('p', 'tipbox', `可以接二轉任務了。先按一下看全部技能，再按一次接任務。要走 ${TRIAL2.steps.toLocaleString('en-US')} 步、打王和副本，最後是專屬試煉。`)); for (const j of routes(h.job)) card(j, task, ['看技能', '接任務'], ask(j)); }
    else if (routes(h.job).length) body.append(el('p', 'tipbox', `職業 ${TRIAL2.from} 級可以接二轉任務，${JOBS[h.job].max} 級轉職成${routes(h.job).map(j => JOBS[j].name).join('或')}。`));
  }
  function loadout(h) { // 帶哪三招和哪個大招：先按格子，再按要放的技能
    const hd = el('div', 'jobhd'), box = el('div', 'load'), put = (id, i, on) => { const b = el('button', on ? 'on' : ''); if (id) b.append(icon(id), el('small', '', SKILLS[id].name)); else b.append(el('small', '', '空的')); b.addEventListener('click', () => { slot = slot === i ? -1 : i; draw(); }); return b; };
    hd.append(el('b', '', '帶的技能'), el('span', '', '按一格來換')); body.append(hd, box); [0, 1, 2].forEach(i => box.append(put(h.load[i], i, slot === i))); box.append(put(h.ult, 3, slot === 3)); if (slot < 0) return;
    const l = own(h, slot === 3 ? 'ult' : 'active').filter(id => id !== (slot === 3 ? h.ult : h.load[slot])), pick = el('div', 'load pick'); for (const id of l) { const b = el('button'); b.append(icon(id), el('small', '', SKILLS[id].name)); b.addEventListener('click', () => { onCarry(id, slot); slot = -1; draw(); }); pick.append(b); } body.append(l.length ? pick : el('p', 'trial', '沒有別的可以換，先學新的技能。'));
  }
  function copyRow(h) { // 偷師：選要偷學哪一招
    const now = copied(h); if (!now) return; const box = el('div', 'load pick'); for (const id of COPY) { const b = el('button', id === now ? 'on' : ''); b.append(icon(id), el('small', '', SKILLS[id].name)); b.addEventListener('click', () => { onCopy(id); draw(); }); box.append(b); }
    body.append(el('p', 'trial', `偷學「${SKILLS[now].name}」，威力 ${rank(h, now)} 級：${textAt(now, rank(h, now))}。按下面可以換：`), box);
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
    if (h.load) loadout(h); if (h.job !== 'novice' && !isSecond(h.job)) second(h);
    for (const j of [...active(h)].reverse()) { const J = JOBS[j], p = h.prog[j], hd = el('div', 'jobhd'); hd.append(el('b', '', `${J.name}（${J.tag}）`), el('span', '', `職業 ${p.lv} 級`), el('strong', left(h, j) > 0 ? 'has' : '', `剩 ${left(h, j)} 點`)); body.append(hd); for (const id of J.skills) { body.append(skillRow(h, id)); if (id === 'r_copy') copyRow(h); } }
    if (isSecond(h.job)) second(h);
    const rs = el('button', 'reset', sure ? '再按一次，全部重點' : '重置技能點（測試期間免費）'); rs.addEventListener('click', () => { if (!sure) { sure = 1; draw(); return; } sure = 0; onReset(); draw(); }); body.append(rs); body.scrollTop = top;
  }
  btn.addEventListener('click', () => open(panel.hidden)); $('skillx').addEventListener('click', () => open(false));
  return { draw, open, mark() { const h = hero(), n = points(h), go = (ready(h) || ready2(h)) && (h.pass || !h.trial) || h.pass; $('skilln').textContent = go ? '！' : n > 99 ? '99' : n; $('skilln').hidden = !n && !go; } };
}
