// 路上的驚喜（菁英怪、寶箱、召喚）的規則：node --test tools/road.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../js/road.js';
import * as G from '../js/gear.js';
import { KINDS } from '../js/config.js';

test('壞掉或沒有的存檔都能用，存檔來回不變', () => { for (const o of [undefined, null, 5, 'x', {}, { elite: 'a', chest: null, call: -9 }, { elite: 1e9, chest: 1e9, call: 1e9 }]) { const r = W.restore(o); for (const k of ['elite', 'chest', 'call']) assert(Number.isInteger(r[k]) && r[k] >= 0, k); assert(r.elite <= W.ELITE.every[1] && r.chest <= W.CHEST.every[1] && r.call <= W.CALL.steps * W.CALL.max); assert.deepEqual(W.restore(JSON.parse(JSON.stringify(r))), r); } });
test('走路存召喚次數：存滿不再加，用掉扣 1 次，沒打完還你', () => { const r = W.restore({ call: 0, chest: 1000 }); let n = 0; for (let i = 0; i < 1000; i++) n += W.walk(r, 10).call; assert.equal(n, W.CALL.max); assert.equal(W.calls(r), W.CALL.max); assert(W.useCall(r)); assert(W.useCall(r)); assert(!W.useCall(r)); W.backCall(r); assert.equal(W.calls(r), 1); });
test('寶箱：走到才出，打開後重新算；一定有材料，卡片不會是王或打不到的怪', () => { const r = W.restore({ chest: 25 }), g = G.fresh('sword', 20, true); assert(!W.walk(r, 20).chest); assert(W.walk(r, 10).chest); let gear = 0, card = 0; for (let i = 0; i < 2000; i++) { const d = W.openChest(r, g, 'sword', 20); assert((d.mats.blade || 0) + (d.mats.plate || 0) >= 1); assert(r.chest >= W.CHEST.every[0]); if (d.got || d.broke) gear++; if (d.card) { card++; const K = KINDS.find(K => K.img === d.card); assert(!K.boss && K.lv <= 20 && K.lv >= 8); } } assert(Math.abs(gear / 2000 - W.CHEST.gear) < .05); assert(Math.abs(card / 2000 - W.CHEST.card) < .03); });
test('1 級和 99 級開寶箱、打菁英怪都拿得到東西', () => { for (const lv of [1, 99]) { const g = G.fresh(lv > 1 ? 'blade' : 'novice', lv, true), r = W.restore(); for (let i = 0; i < 300; i++) { W.openChest(r, g, lv > 1 ? 'blade' : 'novice', lv); for (const k of W.ELITE.kinds) assert(W.eliteLoot(r, g, k, lv > 1 ? 'blade' : 'novice', lv).mats); } } });
test('菁英怪：5 級起，打倒幾隻後才出；四種都會出現，黃金最少見', () => { const r = W.restore({ elite: 2 }); W.killed(r); assert(!W.due(r, 20)); W.killed(r); W.killed(r); assert(W.due(r, 20)); assert(!W.due(r, 4)); const n = {}; for (let i = 0; i < 5000; i++) { const k = W.pickElite(); n[k.id] = (n[k.id] || 0) + 1; } assert.equal(Object.keys(n).length, 4); assert(n.gold < n.swift / 2 && n.gold > 300); });
