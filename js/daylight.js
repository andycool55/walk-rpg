// 光線：跟著手機的時間變化（清晨、白天、傍晚、晚上）。這個檔案只算顏色，套用在 main.js
// 日出日落用台灣的月份概算，不需要位置。晚上刻意不要太暗，走在路上才看得清楚
const c = h => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
/* 太陽（晚上是月光）顏色和強度、天空和地面的環境光、環境光強度、遠處的顏色、角色和特效圖要乘的顏色、夜晚程度（路燈和窗戶的亮度） */
const T = {
  night: { sun: c(0xa9bcff), si: 1.4, sky: c(0x98aae8), ground: c(0x68668e), hi: 1.45, bg: c(0x3a4672), tint: c(0xc0c8f0), night: 1 },
  dusk: { sun: c(0xffbe96), si: 2.2, sky: c(0xccc0ec), ground: c(0x94809a), hi: 1.5, bg: c(0x9a86ac), tint: c(0xe6c4d2), night: .6 },
  gold: { sun: c(0xffbd72), si: 3, sky: c(0xe2d3e4), ground: c(0xa58668), hi: 1.45, bg: c(0xd8bfa6), tint: c(0xffecd2), night: .08 },
  day: { sun: c(0xffefd4), si: 2.9, sky: c(0xdde4f2), ground: c(0x9c8f7a), hi: 1.6, bg: c(0xb4c4c8), tint: [1, 1, 1], night: 0 },
  dawn: { sun: c(0xffd2b0), si: 2.5, sky: c(0xccc8f0), ground: c(0x94869a), hi: 1.55, bg: c(0xb9b4d0), tint: c(0xf0dcea), night: .3 },
};
export function sunTimes(date) { const k = Math.cos((date.getMonth() * 30.4 + date.getDate() - 10) / 365 * Math.PI * 2); return [5.9 + .75 * k, 17.95 - .8 * k]; } // [日出, 日落]，幾點
export function lightAt(date) {
  const [r, s] = sunTimes(date), h = date.getHours() + date.getMinutes() / 60, S = [[0, 'night'], [r - 1, 'night'], [r, 'dawn'], [r + 1.5, 'day'], [s - 1.6, 'day'], [s - .5, 'gold'], [s + .2, 'dusk'], [s + .9, 'night'], [24, 'night']];
  let i = 0; while (i < S.length - 2 && h >= S[i + 1][0]) i++; const [a, A] = S[i], [b, B] = S[i + 1], k = Math.min(1, Math.max(0, (h - a) / (b - a))), p = T[A], q = T[B], o = {};
  for (const n in p) o[n] = Array.isArray(p[n]) ? p[n].map((v, j) => v + (q[n][j] - v) * k) : p[n] + (q[n] - p[n]) * k; return o;
}
export const DAY = T.day;
