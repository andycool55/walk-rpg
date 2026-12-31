// 二轉職業的資料草稿：格式和 js/jobs.js 一樣，正式開發時把 JOBS2、SKILLS2 併進去。
// 遊戲目前「不會」載入這個檔案；只有同資料夾的 sim.cjs 會用它在真的戰鬥程式裡試打。
const pc = v => Math.round(v * 1000) / 10 + '%';

/* from = 從哪個一轉來；hp = 體力倍數；普通攻擊、站位沿用一轉。trial = 第三關專屬試煉；TRIAL2 = 大家都一樣的第一關（步數）和第二關（打王、副本次數），from = 一轉幾級可以先接 */
export const TRIAL2 = { from: 36, steps: 50000, boss: 3, dungeon: 5 };
export const NEED2 = l => Math.round(60 + 105 * l + 2.5 * l * l);
export const JOBS2 = {
  blade: { name: '烈風劍豪', tag: '騎士', from: 'sword', hp: 1, about: '出手快、傷害高，反擊也痛。', skills: ['b_quick', 'b_pierce', 'b_wave', 'b_crit', 'b_counter', 'b_march', 'b_ult'], trial: { kind: 'dungeonDay', n: 5, text: '同一天完成 5 次副本' } },
  guard: { name: '磐石守衛', tag: '十字軍', from: 'sword', hp: 1.25, about: '拿盾擋攻擊，最不容易倒下。', skills: ['g_bash', 'g_shield', 'g_cross', 'g_block', 'g_reflect', 'g_march', 'g_ult'], trial: { kind: 'bossClean', n: 3, text: '打倒 3 次王，而且那三次都沒有倒下' } },
  shade: { name: '無影刺', tag: '刺客', from: 'thief', hp: 1, about: '爆擊和毒更強，單挑最快。', skills: ['a_sonic', 'a_fog', 'a_burst', 'a_katar', 'a_vital', 'a_cloak', 'a_ult'], trial: { kind: 'fastDay', n: 8000, text: '同一天快走或跑步 8,000 步，中間可以休息' } },
  drifter: { name: '浪跡客', tag: '流氓', from: 'thief', hp: 1.05, about: '削弱怪物，還能偷學別的職業的招式。', skills: ['r_back', 'r_strip', 'r_raid', 'r_loot', 'r_copy', 'r_stalk', 'r_ult'], trial: { kind: 'visits', n: 15, text: '走到定點 15 次，三種定點都至少 3 次' } },
  star: { name: '星火術師', tag: '巫師', from: 'mage', hp: .8, about: '大範圍魔法，一次清掉一群。', skills: ['w_ball', 'w_storm', 'w_mire', 'w_focus', 'w_nova', 'w_march', 'w_ult'], trial: { kind: 'ringDays', n: 3, text: '同一天把三種定點都走到，做到 3 天' } },
  scholar: { name: '秘文學者', tag: '賢者', from: 'mage', hp: .9, about: '普通攻擊附加屬性，還會自己放魔法。', skills: ['e_endow', 'e_quake', 'e_break', 'e_auto', 'e_free', 'e_march', 'e_ult'], trial: { kind: 'walkDays', n: 3, text: '有 3 天各走滿 8,000 步，不用連續' } },
};

/* 多出來的欄位：ro = 參考的 RO 技能；w = 第二個數值（格式同 v）；dur = 持續秒數；req 可以寫一轉的技能 */
export const SKILLS2 = {
  b_quick: { name: '疾風劍勢', ro: 'Two-Hand Quicken', max: 10, type: 'active', cd: 40, dur: 20, v: [.15, .02], req: { s_master: 1 }, text: v => `20 秒內出手速度 +${pc(v)}`, icon: 'feather', color: '#2f8a92' },
  b_pierce: { name: '連環突刺', ro: 'Pierce', max: 10, type: 'active', cd: 6, v: [1, .12], req: { s_heavy: 5 }, text: v => `連刺 3 下，每下 ${pc(v)}`, icon: 'dash', color: '#c8503a' },
  b_wave: { name: '迴旋劍氣', ro: 'Bowling Bash', max: 10, type: 'active', cd: 8, v: [2.4, .3], req: { s_spin: 5, b_quick: 3 }, text: v => `打飛周圍的怪，傷害 ${pc(v)}`, icon: 'spin', color: '#3b7fd0' },
  b_crit: { name: '巨劍修練', ro: 'Two-Handed Sword Mastery', max: 10, type: 'passive', v: [.04, .04], text: v => `爆擊傷害 +${pc(v)}`, icon: 'sword' },
  b_counter: { name: '反擊架式', ro: 'Counter Attack', max: 5, type: 'passive', v: [.08, .08], req: { b_crit: 1 }, text: v => `被打中時有 ${pc(v)} 機會反擊，傷害 200%`, icon: 'heavy' },
  b_march: { name: '疾行鬥志', ro: 'Peco Peco Ride', max: 5, type: 'passive', v: [.02, .02], req: { b_crit: 3 }, text: v => `現實中快走或跑步時，所有傷害 +${pc(v)}`, icon: 'boot' },
  b_ult: { name: '千刃烈風', ro: '原創', max: 5, type: 'ult', v: [9, 1], req: { b_wave: 5 }, text: v => `連斬周圍 12 下，合計 ${pc(v)}`, icon: 'ult' },

  g_bash: { name: '盾牆衝撞', ro: 'Smite', max: 10, type: 'active', cd: 5, v: [1.8, .2], req: { g_block: 3 }, text: v => `用盾撞，傷害 ${pc(v)}，撞暈 1 秒`, icon: 'shield', color: '#8a6a3a' },
  g_shield: { name: '飛盾', ro: 'Shield Boomerang', max: 10, type: 'active', cd: 6, v: [1.5, .15], req: { g_bash: 3 }, text: v => `丟出盾牌，連續打 3 隻怪，每隻 ${pc(v)}`, icon: 'shield', color: '#3b7fd0' },
  g_cross: { name: '破曉斬', ro: 'Holy Cross', max: 10, type: 'active', cd: 7, v: [1.1, .125], req: { s_heavy: 5 }, text: v => `十字連斬 2 下，每下 ${pc(v)}`, icon: 'cross', color: '#c79a2a' },
  g_block: { name: '舉盾', ro: 'Guard', max: 10, type: 'passive', v: [.06, .04], text: v => `${pc(v)} 機會完全擋下攻擊`, icon: 'shield' },
  g_reflect: { name: '反射盾', ro: 'Shield Reflect', max: 5, type: 'passive', v: [1, .25], req: { g_shield: 3 }, text: v => `擋下攻擊時反擊，傷害 ${pc(v)}`, icon: 'shield' },
  g_march: { name: '守護步伐', ro: '原創', max: 5, type: 'passive', v: [.03, .03], req: { g_block: 3 }, text: v => `每走 200 步得到護盾，可擋最大體力 ${pc(v)} 的傷害`, icon: 'boot' },
  g_ult: { name: '大地壁壘', ro: 'Grand Cross', max: 5, type: 'ult', dur: 5, v: [7, .75], req: { g_bash: 5, g_cross: 3 }, text: v => `大範圍傷害 ${pc(v)}，5 秒內受到的傷害減半`, icon: 'ult' },

  a_sonic: { name: '音速連刺', ro: 'Sonic Blow', max: 10, type: 'active', cd: 7, v: [2.8, .28], w: [.12, .02], req: { t_blink: 5, a_katar: 3 }, text: (v, w) => `連刺 8 下，合計 ${pc(v)}，${pc(w)} 機會打暈 1 秒`, icon: 'flurry', color: '#5a4a9a' },
  a_fog: { name: '毒霧', ro: 'Venom Dust', max: 10, type: 'active', cd: 9, dur: 6, v: [.2, .03], req: { t_poison: 5 }, text: v => `放出毒霧 6 秒，裡面的怪每秒受到 ${pc(v)}`, icon: 'poison', color: '#3f8a3c' },
  a_burst: { name: '毒爆', ro: 'Venom Splasher', max: 10, type: 'active', cd: 8, v: [2, .25], req: { a_fog: 3 }, text: v => `引爆中毒的怪，周圍一起受到 ${pc(v)}`, icon: 'fire', color: '#7a8a2c' },
  a_katar: { name: '拳刃修練', ro: 'Katar Mastery', max: 10, type: 'passive', v: [.01, .01], text: v => `爆擊機率 +${pc(v)}`, icon: 'double' },
  a_vital: { name: '要害直覺', ro: '原創', max: 5, type: 'passive', v: [.06, .06], req: { a_katar: 5 }, text: v => `爆擊傷害 +${pc(v)}`, icon: 'knife' },
  a_cloak: { name: '隱步', ro: 'Cloaking', max: 5, type: 'passive', v: [.2, .2], req: { t_dodge: 3 }, text: v => `現實中每走 100 步，下一招必定爆擊，傷害再 +${pc(v)}`, icon: 'boot' },
  a_ult: { name: '幽冥千刺', ro: 'Grimtooth', max: 5, type: 'ult', v: [9, 1], req: { a_sonic: 5 }, text: v => `周圍冒出暗影尖刺，傷害 ${pc(v)}，中毒的怪再多兩成`, icon: 'ult' },

  r_back: { name: '背刺', ro: 'Back Stab', max: 10, type: 'active', cd: 7, v: [2.6, .3], req: { t_blink: 5 }, text: v => `繞到背後重擊，傷害 ${pc(v)}`, icon: 'blink', color: '#8a3a4a' },
  r_strip: { name: '卸甲', ro: 'Divest', max: 10, type: 'active', cd: 12, dur: 8, v: [1.2, .1], w: [.08, .02], req: { t_knife: 2 }, text: (v, w) => `傷害 ${pc(v)}；8 秒內牠多受 ${pc(w)} 傷害，攻擊也少 ${pc(w)}（王減半）`, icon: 'knife', color: '#8a6a3a' },
  r_raid: { name: '偷襲', ro: 'Sightless Mind', max: 10, type: 'active', cd: 9, v: [1.6, .2], req: { r_back: 2 }, text: v => `打周圍一圈，傷害 ${pc(v)}，打暈 1 秒`, icon: 'flurry', color: '#5a4a9a' },
  r_loot: { name: '順手牽羊', ro: 'Gank', max: 10, type: 'passive', v: [.02, .02], text: v => `打倒怪時有 ${pc(v)} 機會拿兩份角色經驗`, icon: 'gem' },
  r_copy: { name: '偷師', ro: 'Intimidate（抄襲）', max: 5, type: 'passive', v: [2, 2], req: { r_raid: 3 }, text: v => `可以帶一個劍行者或術行者的主動技能，威力等於 ${v} 級`, icon: 'double' },
  r_stalk: { name: '潛行步伐', ro: 'Stalk', max: 5, type: 'passive', v: [.02, .02], req: { t_dodge: 3 }, text: v => `現實中走路時，閃避機率 +${pc(v)}`, icon: 'boot' },
  r_ult: { name: '亂局', ro: '原創', max: 5, type: 'ult', dur: 5, v: [8, .9], req: { r_back: 5, r_strip: 3 }, text: v => `連打周圍 8 下，合計 ${pc(v)}，並對打中的怪卸甲 5 秒`, icon: 'ult' },

  w_ball: { name: '雷球', ro: 'Jupitel Thunder', max: 10, type: 'active', cd: 6, v: [3, .4], req: { m_bolt: 3 }, text: v => `連續電 6 下，合計 ${pc(v)}，把怪推遠`, icon: 'bolt', color: '#7a5ac0' },
  w_storm: { name: '暴風雪', ro: 'Storm Gust', max: 10, type: 'active', cd: 10, dur: 3, v: [3.6, .45], req: { m_ice: 5, w_ball: 3 }, text: v => `大範圍冰雪 3 秒，合計 ${pc(v)}，先凍住 1 秒再變慢`, icon: 'ice', color: '#2f7fc0' },
  w_mire: { name: '泥沼', ro: 'Quagmire', max: 5, type: 'active', cd: 14, dur: 8, v: [.1, .05], req: { m_ice: 1 }, text: v => `地面變泥沼 8 秒，裡面的怪走路和出手都變慢，多受 ${pc(v)} 傷害（王減半）`, icon: 'poison', color: '#7a6a3a' },
  w_focus: { name: '元素專精', ro: '原創', max: 10, type: 'passive', v: [.03, .03], text: v => `一招打中 3 隻以上時，傷害 +${pc(v)}`, icon: 'gem' },
  w_nova: { name: '冰霜反噬', ro: 'Frost Nova', max: 10, type: 'passive', v: [.05, .03], req: { m_ice: 3 }, text: v => `被打中時有 ${pc(v)} 機會凍住周圍的怪 1.5 秒`, icon: 'ice' },
  w_march: { name: '星火步伐', ro: '原創', max: 5, type: 'passive', v: [.02, .02], req: { w_focus: 3 }, text: v => `現實中每走 50 步得到 1 顆星火（最多 5 顆）；下一招用掉全部，每顆傷害 +${pc(v)}`, icon: 'boot' },
  w_ult: { name: '萬雷天降', ro: 'Lord of Vermilion', max: 5, type: 'ult', v: [11, 1.25], req: { w_ball: 5, w_storm: 5 }, text: v => `整片落雷 8 次，合計 ${pc(v)}`, icon: 'ult' },

  e_endow: { name: '屬性附魔', ro: 'Endow Blaze／Tsunami／Tornado', max: 10, type: 'active', cd: 40, dur: 20, v: [.1, .02], text: v => `20 秒內普通攻擊傷害 +${pc(v)}，並附加你點最高的那一系：火會燃燒、冰會變慢、雷會多跳一隻`, icon: 'gem', color: '#c8502a' },
  e_quake: { name: '地脈突刺', ro: 'Heaven’s Drive', max: 10, type: 'active', cd: 7, v: [2, .2], req: { m_ice: 3 }, text: v => `地面冒出石刺，範圍傷害 ${pc(v)}`, icon: 'heavy', color: '#8a6a3a' },
  e_break: { name: '破魔印', ro: 'Spell Breaker', max: 10, type: 'active', cd: 8, v: [1.8, .2], req: { m_master: 3 }, text: v => `傷害 ${pc(v)}，打斷怪物正在出的招（王也可以），SP +8`, icon: 'cross', color: '#5a4a9a' },
  e_auto: { name: '自動唱咒', ro: 'Hindsight', max: 10, type: 'passive', v: [.04, .02], req: { e_free: 2 }, text: v => `普通攻擊有 ${pc(v)} 機會自動放出你點最高的一轉魔法，威力一半`, icon: 'double' },
  e_free: { name: '詠唱自如', ro: 'Free Cast', max: 5, type: 'passive', v: [.04, .04], text: v => `攻擊和施法速度 +${pc(v)}，施法時也能移動`, icon: 'feather' },
  e_march: { name: '研讀步伐', ro: 'Study', max: 5, type: 'passive', v: [.4, .4], req: { m_calm: 1 }, text: v => `現實中每走 10 步，SP +${Math.round(v * 10) / 10}`, icon: 'boot' },
  e_ult: { name: '四元領域', ro: 'Volcano／Deluge／Whirlwind', max: 5, type: 'ult', dur: 8, v: [7, .8], req: { e_endow: 3, e_quake: 5 }, text: v => `展開領域 8 秒，裡面的怪變慢，合計受到 ${pc(v)}；你的傷害 +15%`, icon: 'ult' },
};
export const at2 = (id, lv, k = 'v') => { const a = SKILLS2[id][k]; return a && lv > 0 ? a[0] + a[1] * (lv - 1) : 0; };
