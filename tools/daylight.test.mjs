// 光線：一整天連續變化，晚上不會太暗，中午是白天的顏色
import test from 'node:test'; import assert from 'node:assert'; import { lightAt, sunTimes, DAY } from '../js/daylight.js';
const at = (m, h) => new Date(2027, m, 15, h | 0, h % 1 * 60);
test('日出日落符合台灣的月份', () => { const [r, s] = sunTimes(at(0, 12)), [r2, s2] = sunTimes(at(6, 12)); assert(r > 6.3 && r < 6.9 && s > 17 && s < 17.5); assert(r2 > 5 && r2 < 5.5 && s2 > 18.5 && s2 < 19); });
test('中午是白天、半夜是晚上，中間慢慢變', () => { for (const m of [0, 3, 6, 9]) { assert.deepEqual(lightAt(at(m, 12)), DAY); assert.equal(lightAt(at(m, 1)).night, 1); assert.equal(lightAt(at(m, 23)).night, 1); let p = lightAt(at(m, 0)); for (let h = 1 / 60; h < 24; h += 1 / 60) { const q = lightAt(at(m, h)); assert(Math.abs(q.night - p.night) < .05 && Math.abs(q.si - p.si) < .1, `${m} 月 ${h} 點跳太多`); assert(q.hi >= 1.4 && q.tint.every(v => v > .7), '太暗'); p = q; } } });
