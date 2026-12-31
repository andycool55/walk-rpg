// app 的開頭：先把存檔和 iPhone 功能準備好，再載入遊戲。網頁版不會用到這個檔案
import { makeNative, makeGeolocation, restore } from './native.js';

const Walk = self.Capacitor.registerPlugin('Walk');
try { await restore(Walk, localStorage); } catch (e) { console.warn('讀取 app 存檔失敗', e); }
self.appNative = makeNative(Walk);
Object.defineProperty(navigator, 'geolocation', { value: makeGeolocation(Walk), configurable: true });
await import('../js/main.js');
