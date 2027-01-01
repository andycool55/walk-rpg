// 據點冷卻的規則：node --test tools/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, createCooldown, mark, waitText } from '../js/cooldown.js';
const shop = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k), all: () => [...m.values()].join('') }; };
test('打過的據點要等，時間到就能再打；別的據點不受影響', () => { let t = 1e12; const c = createCooldown(shop(), () => t); c.hit('公園', CD.win); assert.equal(c.left('公園'), 1800); assert.equal(c.left('車站'), 0); t += 1799e3; assert.equal(c.left('公園'), 1); t += 1e3; assert.equal(c.left('公園'), 0); });
test('關掉再開，冷卻還在', () => { let t = 1e12; const s = shop(); createCooldown(s, () => t).hit('公園', CD.win); t += 600e3; const c = createCooldown(s, () => t); assert.equal(c.left('公園'), 1200); c.clear('公園'); assert.equal(createCooldown(s, () => t).left('公園'), 0); });
test('沒打贏只等 5 分鐘，會蓋掉進場時記的 30 分鐘', () => { const t = 1e12, s = shop(), c = createCooldown(s, () => t); c.hit('公園', CD.win); c.hit('公園', CD.lose); assert.equal(c.left('公園'), 300); assert.equal(createCooldown(s, () => t).left('公園'), 300); });
test('存下來的內容看不出去過哪裡：沒有名稱，很多名稱會對到同一個數字', () => { const s = shop(); createCooldown(s).hit('台北車站', CD.win); assert.ok(!s.all().includes('台北')); assert.deepEqual(Object.keys(JSON.parse(s.all())[0]).sort(), ['h', 's', 't']); let same = 0; for (let i = 0; i < 20000; i++) if (mark('地點' + i, 7) === mark('台北車站', 7)) same++; assert.ok(same > 40, String(same)); });
test('過期的會刪掉；壞掉的存檔、把時鐘往回調都不會卡住', () => { let t = 1e12; const s = shop(), c = createCooldown(s, () => t); c.hit('公園', CD.win); t += 2000e3; c.hit('車站', 1); t += 2e3; c.clear('x'); assert.equal(s.all(), ''); for (const v of ['x', '5', '[null,{"t":"a"},{"t":9e15,"s":1,"h":2}]']) { s.setItem('walk-rpg-cd', v); assert.equal(createCooldown(s, () => t).left('公園'), 0); } const e = createCooldown(s, () => t); e.hit('公園', CD.win); t -= 1e9; assert.ok(e.left('公園') <= CD.win); assert.equal(createCooldown(s, () => t).left('公園'), 0); });
test('剩多久的寫法', () => { assert.equal(waitText(1800), '30 分鐘'); assert.equal(waitText(61), '61 秒'); });
