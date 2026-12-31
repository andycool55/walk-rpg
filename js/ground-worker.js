// 在背景算草原和小鎮的大地面，算完把顏色交回 town.js
import { groundPixels } from './ground-paint.js';
const d = groundPixels(); postMessage(d.buffer, [d.buffer]);
