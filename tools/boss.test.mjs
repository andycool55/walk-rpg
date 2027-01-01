// 第二隻王、45 級以後的怪和招式的規則：node --test tools/boss.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS } from '../js/config.js';
import * as C from '../js/cards.js';
import * as G from '../js/gear.js';
import { MOVES, choose } from '../js/boss.js';

test('每種怪都有卡片、圖和名字，不重複', () => { const ids = KINDS.map(K => K.img); assert.equal(new Set(ids).size, ids.length); assert.deepEqual(ids.slice().sort(), Object.keys(C.CARDS).sort()); for (const K of KINDS) { assert(G.SLOTS[C.CARDS[K.img].slot], K.img); assert(C.effectOf(K.img)); } });
test('路上的怪等級由低到高，差距不超過 6 級', () => { const L = KINDS.filter(K => !K.boss).map(K => K.lv); L.forEach((l, i) => i && assert(l > L[i - 1] && l - L[i - 1] <= 6, `${l}`)); });
test('王：等級夠了才會來，可以換回去，存檔記得住', () => {
  const g = G.fresh('blade', 45, true); assert.equal(C.kingOf(g, 44).img, 'captain'); assert.equal(C.kingOf(g, 45).img, 'frostking'); g.king = 'captain'; assert.equal(C.kingOf(g, 80).img, 'captain'); g.king = 'frostking'; assert.equal(C.kingOf(g, 30).img, 'captain'); g.king = 'slime'; assert.equal(C.kingOf(g, 30).img, 'captain');
  g.king = 'captain'; assert.equal(G.restore(JSON.parse(JSON.stringify(G.pack(g))), 'blade', 45).gear.king, 'captain'); assert.equal(C.canHunt('frostking', 99), false); C.cardDrop(g, 'frostking', true); C.cardDrop(g, 'captain', true); assert.equal(C.bossKills(g), 2);
});
test('招式：冷卻、距離、體力；每招都有時間躲', () => {
  const K = KINDS.find(K => K.img === 'frostking'), e = { K, hp: 100, maxHp: 100, used: {} }; assert.equal(choose(e, 20, 0), null); assert.equal(choose(e, 4, 0), 'rain'); e.used.rain = 0; assert.equal(choose(e, 4, 1), 'breath'); e.hp = 40; assert.equal(choose(e, 4, 1), 'nova'); e.used.nova = e.used.breath = 1; assert.equal(choose(e, 4, 2), null);
  for (const id of K.moves) { const m = MOVES[id], z = m.at({ x: 0, z: 0 }, { x: 0, z: 2.5 }, () => .3); for (const [x, y, r, late, k] of z) { assert([x, y, r, late, k].every(Number.isFinite)); if (Math.hypot(x, y - 2.5) < r) assert((r - Math.hypot(x, y - 2.5)) / 4 < m.wind + late, id); } } // 站在圈裡走路離開來得及（每秒約 4 公尺）
});
