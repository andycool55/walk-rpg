// 卡片的全部設定和規則：每種怪一張。要改效果、機率、稱號，改這個檔案就好（這裡只有資料和規則，不碰畫面）
import { KINDS } from './config.js';

const pc = v => Math.round(v * 1000) / 10 + '%';
/* ========== 效果的種類 ==========  同一種直接相加；怎麼套用在 main.js */
export const EFFECTS = {
  crit: v => `爆擊機率 +${pc(v)}`, critDmg: v => `爆擊傷害 +${pc(v)}`, atk: v => `物理和法術攻擊 +${v}`, phys: v => `物理傷害 +${pc(v)}`, magic: v => `法術傷害 +${pc(v)}`, all: v => `所有傷害 +${pc(v)}`, foe: v => `對副本的怪和王傷害 +${pc(v)}`,
  sp: v => `大招集氣快 ${pc(v)}`, cool: v => `技能冷卻快 ${pc(v)}`, hpUp: v => `體力 +${pc(v)}`, guard: v => `受到的傷害 −${pc(v)}`, foeGuard: v => `副本的怪和王對你的傷害 −${pc(v)}`, dodge: v => `閃避 +${pc(v)}`, heal: v => `每走 10 步回復 ${pc(v)} 體力`, mat: v => `材料掉落 +${pc(v)}`, exp: v => `打怪經驗 +${pc(v)}`,
};
/* ========== 卡片 ==========  slot = 能插的部位，title = 插上後裝備的稱號 */
export const CARDS = {
  slime: { slot: 'armor', title: '芽凍', hpUp: .05 }, shroom: { slot: 'head', title: '金帽', sp: .15 }, chestnut: { slot: 'shoes', title: '栗刺', heal: .003 },
  bee: { slot: 'weapon', title: '疾針', crit: .04 }, skeleton: { slot: 'weapon', title: '枯骨', atk: 15 }, crab: { slot: 'charm', title: '石背', mat: .2 }, bat: { slot: 'cloak', title: '夜翼', dodge: .04 }, boar: { slot: 'weapon', title: '獠牙', critDmg: .2 },
  frog: { slot: 'shoes', title: '泡泡', hpUp: .08 }, wolf: { slot: 'weapon', title: '疾爪', phys: .08 }, stump: { slot: 'cloak', title: '老樹', foeGuard: .08 }, ghost: { slot: 'weapon', title: '幽燈', magic: .08 }, golem: { slot: 'armor', title: '岩心', guard: .06 }, imp: { slot: 'head', title: '赤角', cool: .06 }, dragon: { slot: 'charm', title: '翠鱗', all: .06 },
  scorpion: { slot: 'weapon', title: '赤尾', crit: .04, critDmg: .1 }, scarecrow: { slot: 'cloak', title: '夜語', dodge: .06 }, flytrap: { slot: 'shoes', title: '吞吞', heal: .006 }, lizard: { slot: 'armor', title: '晶背', hpUp: .05, guard: .05 },
  griffin: { slot: 'head', title: '雲羽', cool: .05, sp: .1 }, armor: { slot: 'cloak', title: '空甲', foeGuard: .12 }, lava: { slot: 'weapon', title: '熔心', all: .1 },
  captain: { slot: 'weapon', title: '隊長', foe: .15 }, sporequeen: { slot: 'shoes', title: '菇后', hpUp: .06, heal: .004 }, frostking: { slot: 'charm', title: '霜翼', all: .05, foe: .12 }, emberlord: { slot: 'weapon', title: '焰獄', foe: .12, critDmg: .15 },
};
/* ========== 掉落 ==========  [怪物等級到幾級為止, 每隻機率, 最多打幾隻一定拿到]；副本的怪一隻抵 spot 隻 */
export const CARD_DROP = { road: [[5, .005, 400], [19, .0015, 1300], [1e9, .0008, 2600]], boss: [.05, 20], spot: 13 };
export const PULL = 600; // 到「特殊事件」定點後，幾秒內可以免費拆卡

const kind = k => KINDS.find(K => K.img === k);
export const cardName = k => kind(k).name + '卡片';
export const effectOf = k => Object.keys(EFFECTS).filter(e => CARDS[k][e]).map(e => EFFECTS[e](CARDS[k][e])).join('，');
export const rateOf = k => { const K = kind(k); return K.boss ? CARD_DROP.boss : CARD_DROP.road.find(r => K.lv <= r[0]).slice(1); };
export function addTo(t, list) { for (const k of list) for (const e in EFFECTS) if (CARDS[k][e]) t[e] = (t[e] || 0) + CARDS[k][e]; }
export function colorOf(k) { const c = kind(k).col, hex = f => '#' + c.map(v => Math.round(Math.min(1, f(v)) * 255).toString(16).padStart(2, '0')).join(''); return [hex(v => .5 + v / 2), hex(v => v), hex(v => v * .5)]; } // 圖示的亮、中、暗

/* ---------- 圖鑑：g.dex = { 怪物: { k 打倒幾隻, s 離上次拿到卡算幾隻, n 拿過幾張 } }，g.cards = { 怪物: 還沒插的張數 } ---------- */
export const seen = (g, k) => g.dex[k] || { k: 0, s: 0, n: 0 };
export const leftOf = (g, k) => rateOf(k)[1] - seen(g, k).s; // 最多再打幾隻一定拿到
export function cardDrop(g, k, spot, rnd = Math.random) { // 打倒一隻：回傳有沒有拿到卡
  if (!CARDS[k]) return false; const d = g.dex[k] ??= { k: 0, s: 0, n: 0 }, w = spot && !kind(k).boss ? CARD_DROP.spot : 1, [p, max] = rateOf(k); d.k++; d.s += w; if (rnd() >= p * w && d.s < max) return false; d.s = 0; d.n++; g.cards[k] = (g.cards[k] || 0) + 1; return true;
}
/* ---------- 插卡、拆卡 ----------  p.c = 這件插的卡 */
export const fits = (p, k) => CARDS[k].slot === p.slot;
export function insert(g, p, k) { if (!fits(p, k) || p.c.length >= p.n || !(g.cards[k] > 0)) return false; g.cards[k]--; p.c.push(k); return true; }
export const canPull = (g, now = Date.now()) => g.pull > now;
export function pull(g, p, i, now = Date.now()) { if (!canPull(g, now) || !p.c[i]) return false; const [k] = p.c.splice(i, 1); g.cards[k] = (g.cards[k] || 0) + 1; return true; }
export const toBag = (g, p) => { for (const k of p.c) g.cards[k] = (g.cards[k] || 0) + 1; p.c = []; }; // 分解時卡片退回
// 副本要打哪種怪：只能選等級不比自己高的；沒選就照平常的機率
export const canHunt = (k, lv) => !kind(k).boss && kind(k).lv <= lv;
// 「王出現」定點的王：lv = 角色幾級才會來。沒選就是能打的裡面最難的
export const KINGS = KINDS.filter(K => K.boss), canKing = (k, lv) => !!kind(k)?.boss && kind(k).lv <= lv;
export const kingOf = (g, lv) => g.king && canKing(g.king, lv) ? kind(g.king) : KINGS.filter(K => K.lv <= lv).at(-1);
export const bossKills = g => KINGS.reduce((n, K) => n + seen(g, K.img).k, 0);
export const huntOf = (g, lv) => g.hunt && canHunt(g.hunt, lv) ? kind(g.hunt) : null;
