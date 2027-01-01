// 沒網路也能開：請 sw.js 把這一版用到的檔案存起來（規則寫在 sw.js）
import { VERSION } from './config.js';
export function initOffline() {
  const ok = 'serviceWorker' in navigator && (location.protocol === 'https:' && location.hostname !== 'localhost' || location.search.includes('sw=1')); if (!ok) return { started() { } }; // 本機開發時不用，加 ?sw=1 才開
  const say = m => navigator.serviceWorker.ready.then(r => r.active?.postMessage(m)).catch(() => { }), base = new URL('./', location.href).href.split('?')[0];
  const keep = () => say({ type: 'keep', v: VERSION, urls: [...new Set(performance.getEntriesByType('resource').map(e => e.name.split('#')[0]).filter(u => u.startsWith(base)))] });
  say({ type: 'ok' }); setTimeout(() => navigator.serviceWorker.register('./sw.js').catch(() => { }), 3000);
  return { started() { setTimeout(keep, 20000); document.addEventListener('visibilitychange', () => document.hidden && keep()); } }; // 開始玩 20 秒後存，離開畫面時補上後來才載的圖
}
