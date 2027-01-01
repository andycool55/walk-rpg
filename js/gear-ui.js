// 裝備頁：穿戴、背包、分解；進度備份頁。規則都在 gear.js 和 save.js
import * as G from './gear.js';
import * as C from './cards.js';
import { JOBS, root } from './jobs.js';
import { KINDS } from './config.js';
import { drawIcon, drawGear } from './icons.js';
import { load, toCode, fromCode, replace, undo, hasOld } from './save.js';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const btn = (text, f, cls) => { const b = el('button', cls, text); b.addEventListener('click', f); return b; };
const icon = (name, col, cls = 'ic') => { const c = el('canvas', cls); drawIcon(c, name, col); return c; };
const art = (p, job) => { const c = el('canvas', 'ic'); drawGear(c, G.lookOf(p, job)); return c; }; // 裝備的圖
export const holes = p => '◆'.repeat(p.c.length) + '◇'.repeat(p.n - p.c.length); // 實心是插了卡
const pic = k => { const d = el('div', 'pic'), i = KINDS.findIndex(K => K.img === k); d.style.backgroundSize = `${KINDS.length * 100}% 100%`; d.style.backgroundPosition = `${i / (KINDS.length - 1) * 100}% 0`; return d; }; // 怪物小圖（sprites/dex.png，由 tools/make-dex.py 產生）
const LEFT = ['head', 'armor', 'cloak'], RIGHT = ['weapon', 'shoes', 'charm'];
const own = p => { for (const t of ['touchmove', 'contextmenu', 'dblclick', 'keydown', 'keyup']) p.addEventListener(t, e => e.stopPropagation(), { passive: true }); }; // 捲動、貼上、打字都留在這一頁，不要傳給遊戲

// state() = { g 背包, job, lv }；其他動作由 main.js 處理；portrait(job, canvas) 畫出角色
export function initGear({ state, portrait, onWear, onBest, onSalvage, onLock, onRefine, onInsert, onPull, onHunt, onBackup, sfx, calm }) {
  const panel = $('gear'), body = $('gearrows'), b0 = $('gearb'); let slot = null, picked = null, sure = false, forge = null, sock = null, dex = false, said = '', busy = false; // forge、sock = 正在看哪一件的強化、插卡；dex = 看圖鑑
  const open = v => { panel.hidden = !v; b0.setAttribute('aria-pressed', v); slot = picked = forge = sock = null; dex = false; sure = false; said = ''; if (v) { draw(); body.scrollTop = 0; } }; own(panel);
  function tile(s, S) {
    const p = G.wornOf(S.g, s), bad = p && !G.canWear(p, S.job, S.lv), t = btn('', () => { slot = slot === s ? null : s; picked = slot && p ? p.id : null; sure = false; draw(); body.querySelector('.item.on')?.scrollIntoView({ block: 'nearest' }); }, 'slot' + (slot === s ? ' on' : '')), d = el('div'); t.setAttribute('aria-label', G.SLOTS[s].name);
    if (p) { t.append(art(p, S.job)); d.append(el('b', '', G.nameOf(p)), el('small', bad ? 'lack' : '', bad ? '不能用' : G.textOf(p).replace(/^(物理|法術)/, ''))); if (p.n) d.append(el('i', '', holes(p))); } else d.append(el('b', '', G.SLOTS[s].name), el('small', '', '沒有裝備'));
    t.append(d); if (S.g.bag.some(q => q.slot === s && G.better(S.g, q, S.job, S.lv))) t.append(el('em', '', '↑')); else if (S.g.bag.some(q => { const r = q.slot === s && G.promising(S.g, q, S.job, S.lv); return r && S.g.mats[G.matOf(q)] >= r - q.r; })) t.append(el('em', '', '強')); else if (p && !bad && G.canSlot(S.g, p)) t.append(el('em', '', '卡')); return t;
  }
  function row(p, S) {
    const on = G.isWorn(S.g, p), can = G.canWear(p, S.job, S.lv), w = G.wornOf(S.g, p.slot), r = el('div', 'item' + (picked === p.id ? ' on' : '')), t = el('button', 'who'), d = el('div'); t.append(art(p, S.job), d); const n = el('b', '', G.nameOf(p)); if (p.n) n.append(el('i', '', holes(p))); if (p.lock) n.append(el('em', '', '已上鎖')); d.append(n);
    const s = el('small', '', G.textOf(p)); if (!on && can && w && G.canWear(w, S.job, S.lv) && (p.slot !== 'charm' || p.kind === w.kind)) { const k = G.valueOf(p) - G.valueOf(w), pct = p.slot === 'charm'; if (k) s.append(el('span', k > 0 ? 'up' : 'dn', ` ${k > 0 ? '▲' : '▼'}${pct ? Math.round(Math.abs(k) * 1000) / 10 + '%' : Math.abs(k)}`)); } d.append(s); for (const k of p.c) d.append(el('small', 'card', `◆ ${C.effectOf(k)}`)); const up = G.promising(S.g, p, S.job, S.lv); if (up) d.append(el('small', 'next', `用 ${up - p.r} 顆${G.MATS[G.matOf(p)].name}強化到 +${up}，就比穿著的好`)); if (!can) d.append(el('small', 'lack', p.slot === 'weapon' && p.job !== root(S.job) ? `${JOBS[p.job].name}用的` : `${G.levelOf(p, S.job)} 級才能穿`));
    t.addEventListener('click', () => { picked = picked === p.id ? null : p.id; sure = false; draw(); }); r.append(t, on ? el('span', 'worn', '穿著') : can ? btn('穿上', () => { onWear(p); draw(); }, 'go') : el('span'));
    if (picked === p.id) { // 點一下展開：上鎖、分解
      const a = el('div', 'acts'), m = Object.entries(G.worth(p)).map(([k, v]) => `${G.MATS[k].name} ${v} 顆`).join('、') + (p.c.length ? '，卡片退回' : ''); if (G.canRefine(p)) a.append(btn('強化', () => { forge = p.id; said = ''; draw(); body.scrollTop = 0; }, 'go')); if (p.n) a.append(btn('插卡', () => { sock = p.id; draw(); body.scrollTop = 0; }, G.canSlot(S.g, p) ? 'go' : '')); a.append(btn(p.lock ? '解鎖' : '上鎖', () => { onLock(p); draw(); })); if (!on && !p.lock) a.append(btn(sure === p.id ? `再按一次，變成 ${m}` : `分解成 ${m}`, () => { if (sure !== p.id) { sure = p.id; return draw(); } sure = false; picked = null; onSalvage([p]); draw(); }, sure === p.id ? 'warn' : '')); else a.append(el('small', '', on ? '穿著的不能分解' : '上鎖的不能分解')); r.append(a);
    } return r;
  }
  // 強化：先決定結果並存檔，再播敲打動畫，重新整理也不能重來
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function hit(p, cv, times) {
    if (busy) return; busy = true; for (const b of body.querySelectorAll('button')) b.disabled = true; const r0 = p.r; let ok = null; for (let i = 0; i < times; i++) { const x = onRefine(p); if (x === null) break; ok = x; }
    for (let i = 0; i < 3; i++) { sfx.forge(); if (!calm) cv.animate([{ transform: 'none' }, { transform: 'translateY(5px) scale(1.12,.86) rotate(-4deg)' }, { transform: 'none' }], { duration: 200 }); await wait(230); }
    busy = false; said = ok ? `成功！ +${p.r}` : p.r < r0 ? `失敗，退回 +${p.r}` : `失敗，還是 +${p.r}`; if (ok) sfx.ready(); else sfx.fail(); draw(); const n = body.querySelector('.forge canvas'); if (n && !calm) n.animate(ok ? [{ filter: 'brightness(3)', transform: 'scale(1.3)' }, { filter: 'none', transform: 'none' }] : [{ filter: 'grayscale(1) brightness(.6)' }, { filter: 'none' }], { duration: 450 });
  }
  function drawForge(p, S) {
    const cv = art(p, S.job), box = el('div', 'forge'), m = G.matOf(p), M = G.MATS[m], have = S.g.mats[m], safe = G.safeOf(p), best = p.r >= G.MAX, c = G.chance(p), tools = el('div', 'tools');
    box.append(cv, el('b', '', G.nameOf(p)), el('p', said.startsWith('失敗') ? 'say bad' : 'say', said)); const t = el('p', 'to', G.textOf(p)); if (!best) t.append(el('span', '', ' → '), el('strong', '', '+' + G.valueOf(G.next(p)))); box.append(t);
    if (best) box.append(el('p', '', '已經是最高的 +10')); else { box.append(el('p', 'rate', `成功率 ${Math.round(c * 100)}%`), el('p', c < 1 ? 'lack' : '', c < 1 ? (p.r > safe ? `失敗會退到 +${p.r - 1}，裝備不會壞。` : `失敗還是 +${p.r}，只會用掉材料。`) : `+${safe} 以前一定成功。`)); const n = el('p', have ? '' : 'lack', `${M.name}：有 ${have} 顆，每次用 1 顆`); n.prepend(icon(M.icon)); box.append(n); }
    const one = btn(best ? '已滿級' : have ? '強化' : '材料不夠', () => hit(p, cv, 1), 'go'); one.disabled = best || !have; tools.append(one); const k = Math.min(safe - p.r, have); if (k > 1) tools.append(btn(`直接到 +${p.r + k}（${k} 顆）`, () => hit(p, cv, k)));
    body.replaceChildren(btn('← 回背包', () => { forge = null; draw(); }, 'back'), box, tools, el('p', 'tipbox', '最高 +10。超過安全等級後，每一級加的數值多一半。材料來自路上的怪、副本、王，以及分解裝備；分解強化過的裝備會退回一半材料。'));
  }
  const tabs = () => { const t = el('div', 'tabs'); for (const [n, v] of [['裝備', false], ['卡片圖鑑', true]]) t.append(btn(n, () => { dex = v; sure = false; draw(); body.scrollTop = 0; }, dex === v ? 'on' : '')); return t; };
  function cardRow(k, sub, b) { const r = el('div', 'item'), d = el('div', 'txt'), job = JOBS[state().job], bad = C.CARDS[k][job.magic ? 'phys' : 'magic']; d.append(el('b', '', C.cardName(k)), el('small', '', C.effectOf(k)), ...(bad ? [el('small', 'lack', `${job.name}的傷害全是${job.magic ? '法術' : '物理'}，沒有效果`)] : []), ...sub.map(t => el('small', 'dim', t))); r.append(pic(k), d); if (b) r.append(b); return r; }
  function drawSock(p, S) { // 插卡和拆卡
    const box = el('div', 'forge'), g = S.g, can = C.canPull(g), full = p.c.length >= p.n, list = Object.keys(C.CARDS).filter(k => C.fits(p, k)).sort((a, b) => (g.cards[b] > 0) - (g.cards[a] > 0)); box.append(art(p, S.job), el('b', '', G.nameOf(p)), el('p', '', G.textOf(p)));
    const hd = (a, b) => { const h = el('div', 'jobhd'); h.append(el('b', '', a), el('span', '', b)); return h; };
    body.replaceChildren(btn('← 回背包', () => { sock = null; draw(); }, 'back'), box, hd('卡片格', can ? '現在可以免費拆卡' : '走到「特殊事件」定點可以免費拆卡'), ...Array.from({ length: p.n }, (_, i) => { const k = p.c[i]; if (!k) return el('div', 'item empty', '◇ 空的'); const b = btn('拆下', () => { onPull([p, i]); draw(); }); b.disabled = !can; return cardRow(k, [], b); }),
      hd(`能插在${G.SLOTS[p.slot].name}的卡`, full ? '卡片格滿了' : '同樣的卡可以重複插'), ...list.map(k => { const n = g.cards[k] || 0, b = btn(n ? '插上' : '沒有', () => { onInsert([p, k]); draw(); }, n && !full ? 'go' : ''); b.disabled = !n || full; const r = cardRow(k, n ? [`有 ${n} 張`] : [`最多再打 ${C.leftOf(g, k)} 隻一定拿到`], b); if (!n) r.classList.add('none'); return r; }));
  }
  function drawDex(S) { // 每種怪打了幾隻、有沒有卡、副本要打哪種
    const g = S.g, hi = S.top ?? S.lv, top = body.scrollTop, inBag = k => g.bag.reduce((n, p) => n + p.c.filter(c => c === k).length, 0), own = k => (g.cards[k] || 0) + inBag(k), all = Object.keys(C.CARDS), hd = el('div', 'jobhd'); hd.append(el('b', '', '收集'), el('span', '', `${all.filter(k => C.seen(g, k).n || own(k)).length} / ${all.length} 種`));
    body.replaceChildren(tabs(), hd, el('p', 'tipbox', `每打倒一隻都有機會拿到牠的卡，打滿次數一定拿到。副本的怪一隻抵 ${C.CARD_DROP.spot} 隻。可以選一種打得到的怪，讓副本只出那一種。「王出現」定點會來你能打的最強的王（${C.KINGS.slice(1).map(K => `${K.lv} 級${K.name}`).join('、')}），也可以在這裡換別隻。`), ...KINDS.map(K => {
      const k = K.img, d = C.seen(g, k), n = own(k), used = inBag(k), on = K.boss ? C.kingOf(g, hi) === K : g.hunt === k, b = (K.boss ? C.canKing(k, hi) && C.canKing(C.KINGS[1].img, hi) : C.canHunt(k, hi)) ? btn(on ? '已選' : K.boss ? '定點選牠' : '副本選牠', () => { onHunt(k); draw(); }, on ? 'go' : '') : null; b?.setAttribute('aria-pressed', on);
      const r = cardRow(k, [`${K.boss ? K.lv > hi ? `王，${K.lv} 級後會來` : '王' : K.lv + ' 級'}，插在${G.SLOTS[C.CARDS[k].slot].name}。打倒 ${d.k} 隻`, n ? `有 ${n} 張${used ? `，插著 ${used} 張` : ''}` : `最多再 ${C.leftOf(g, k)} 隻一定拿到`], b); if (!n) r.classList.add('none'); return r;
    })); body.scrollTop = top;
  }
  function draw() {
    if (panel.hidden || busy) return; const S = state(), { g, job, lv } = S, F = forge && g.bag.find(p => p.id === forge); if (F) return drawForge(F, S); const Q = sock && g.bag.find(p => p.id === sock); if (Q) return drawSock(Q, S); if (dex) return drawDex(S); const top = body.scrollTop, T = G.total(g, job); body.replaceChildren();
    const doll = el('div', 'doll'), cv = el('canvas'), a = el('div'), b = el('div'); cv.width = 246; cv.height = 408; portrait(job, cv, 1.62); a.append(...LEFT.map(s => tile(s, S))); b.append(...RIGHT.map(s => tile(s, S))); doll.append(a, cv, b);
    const sums = el('div', 'sums'), add = (k, v) => { const x = el('span', '', k + ' '); x.append(el('b', '', v)); sums.append(x); }; add(JOBS[job].magic ? '法術攻擊' : '物理攻擊', '+' + T.atk); add('防禦', `${T.def}（受傷 −${Math.round((1 - G.taken(T.def)) * 100)}%）`); add('體力', '+' + T.hp); for (const k in C.EFFECTS) if (k !== 'atk' && T[k]) sums.append(el('span', '', C.EFFECTS[k](T[k])));
    const mats = el('div', 'mats'); for (const k in G.MATS) { const x = el('span', '', `${G.MATS[k].name} `); x.prepend(icon(G.MATS[k].icon)); x.append(el('b', '', g.mats[k])); mats.append(x); }
    const ups = Object.keys(G.SLOTS).filter(s => g.bag.some(p => p.slot === s && G.better(g, p, job, lv))).length, junk = G.junk(g, job, lv), tools = el('div', 'tools'), best = btn(ups ? `換上較好的 ${ups} 件` : '已經是最好的', () => { onBest(); draw(); }, ups ? 'go' : ''), clear = btn(sure === 'all' ? `確定分解 ${junk.length} 件` : junk.length ? `分解用不到的 ${junk.length} 件` : '沒有可分解的', () => { if (sure !== 'all') { sure = 'all'; return draw(); } sure = false; picked = null; onSalvage(junk); draw(); }, sure === 'all' ? 'warn' : ''); best.disabled = !ups; clear.disabled = !junk.length; tools.append(best, clear);
    const hd = el('div', 'jobhd'); hd.append(el('b', '', slot ? G.SLOTS[slot].name : '背包'), el('span', '', slot ? '再點一次上面的部位看全部' : '點部位只看那一種'), el('strong', g.bag.length >= G.BAG ? 'has' : '', `${g.bag.length} / ${G.BAG}`));
    const order = Object.keys(G.SLOTS), list = g.bag.filter(p => !slot || p.slot === slot).sort((x, y) => (slot ? 1 : -1) * (G.isWorn(g, y) - G.isWorn(g, x)) || (G.isWorn(g, x) ? order.indexOf(x.slot) - order.indexOf(y.slot) : 0) || G.better(g, y, job, lv) - G.better(g, x, job, lv) || !!G.promising(g, y, job, lv) - !!G.promising(g, x, job, lv) || G.canWear(y, job, lv) - G.canWear(x, job, lv) || y.id - x.id);
    const kinds = ['dungeon', 'boss'].map(k => `${k === 'boss' ? '王' : '副本'} ${G.left(g, k)} 次`).join('，');
    body.append(tabs(), doll, sums, mats, tools, hd, ...list.map(p => row(p, S)), el('p', 'tipbox', `裝備和材料來自路上的怪、副本和王。初心者只會拿到行旅裝備，轉職後才有石殼以上的；路上偶爾會掉別的職業的武器，不能用，可以分解成材料。今天還能領必得獎勵：${kinds}。點一件裝備可以強化、插卡、上鎖或分解。◇ 是空的卡片格，◆ 是插了卡。`), btn('備份進度', onBackup, 'reset')); body.scrollTop = top;
  }
  b0.addEventListener('click', () => open(panel.hidden)); $('gearx').addEventListener('click', () => open(false));
  return { draw, open, mark() { const { g, job, lv } = state(), n = Object.keys(G.SLOTS).filter(s => { const w = G.wornOf(g, s); return g.bag.some(p => p.slot === s && G.better(g, p, job, lv)) || (w && G.canWear(w, job, lv) && G.canSlot(g, w)); }).length; $('gearn').textContent = n; $('gearn').hidden = !n; } };
}

/* ---------- 進度備份：匯出成一串文字，再貼回來 ---------- */
export function initBackup({ toast, before }) {
  const panel = $('backup'), body = $('backuprows'); let sure = false; own(panel); $('backupx').addEventListener('click', () => open(false));
  const open = v => { panel.hidden = !v; sure = false; if (v) { before(); draw(); body.scrollTop = 0; } };
  const done = async f => { try { await f(); location.reload(); } catch (e) { console.warn(e); toast('存檔失敗，進度沒有改變'); } };
  function draw() {
    const code = toCode(), out = el('textarea'), inp = el('textarea'), a = el('div', 'tools'), b = el('div', 'tools'); body.replaceChildren(); out.readOnly = true; out.value = code; out.rows = 3; out.setAttribute('aria-label', '備份文字'); out.addEventListener('click', () => out.select());
    a.append(btn('複製', async () => { try { await navigator.clipboard.writeText(code); toast('複製好了，貼到備忘錄收好'); } catch { out.focus(); out.select(); toast('請長按選取的文字來複製'); } }, 'go')); if (navigator.share) a.append(btn('傳送', () => navigator.share({ text: code }).catch(() => { })));
    inp.rows = 3; inp.placeholder = '把備份文字貼在這裡'; inp.setAttribute('aria-label', '貼上備份文字'); let o = null; const info = el('p'), ok = btn('匯入', () => { if (!sure) { sure = true; return check(); } done(() => replace(o)); }); b.append(ok);
    const check = () => { const t = inp.value.trim(); o = fromCode(t); info.className = o ? 'ok' : 'lack'; info.textContent = !t ? '' : o ? `這份是 ${Math.max(1, o.lv | 0)} 級，${o.steps | 0} 步，${o.bag?.length || 0} 件裝備。會蓋掉現在的 ${Math.max(1, load().lv | 0)} 級。` : '看不懂，請確認整段都有貼上。'; ok.disabled = !o; ok.textContent = sure ? '再按一次，換成這份' : '匯入'; ok.className = sure ? 'warn' : ''; };
    inp.addEventListener('input', () => { sure = false; check(); }); check();
    body.append(el('div', 'jobhd', '匯出'), el('p', '', '進度只存在這個瀏覽器。換手機或清除網站資料前，先複製這段文字收好。裡面沒有你的位置。'), out, a, el('div', 'jobhd', '匯入'), inp, info, b);
    if (hasOld()) { let twice = false; const back = btn('換回上次匯入前的進度', () => { if (!twice) { twice = true; back.textContent = '再按一次，換回去'; return; } done(undo); }, 'reset'); body.append(back); }
  }
  return { open };
}
