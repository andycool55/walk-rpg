// 把 iPhone 的功能（WalkPlugin.swift）接給遊戲。遊戲看 self.appNative 在不在，決定用 app 還是網頁的做法
import { Drip } from './drip.js';
export const KEY = 'walk-rpg-save'; // 和 js/save.js 的 KEY 一樣

// 存檔以 app 裡那份為準；app 裡沒有才用網頁那份
export async function restore(Walk, store) {
  const { json } = await Walk.loadSave(); if (json) { JSON.parse(json); store.setItem(KEY, json); return; }
  const old = store.getItem(KEY); if (old) await Walk.storeSave({ json: old });
}

export function makeNative(Walk) {
  let onStep = null, timer = 0, lastT = 0; const drip = new Drip(n => onStep?.(n)), quiet = p => p.catch(e => console.warn(e));
  Walk.addListener('steps', e => { if (onStep) drip.push(e.n, e.seconds, e.cadence); });
  return {
    // 回傳 ok、denied（沒有權限）或 unavailable（這台不能計步）
    async startSteps(f) {
      const { status } = await Walk.startSteps(); if (status !== 'ok') return status;
      onStep = f; drip.clear(); clearInterval(timer); lastT = performance.now(); timer = setInterval(() => { const t = performance.now(); drip.tick(Math.min(1, (t - lastT) / 1000)); lastT = t; }, 100); return status;
    },
    stopSteps() { onStep = null; drip.clear(); clearInterval(timer); quiet(Walk.stopSteps()); },
    keepAwake(on) { quiet(Walk.keepAwake({ on })); },
    save(json) { return quiet(Walk.storeSave({ json })); }, // 匯入進度後要等它存完才重新載入
  };
}

// 用 iPhone 的定位頂替網頁的 navigator.geolocation，遊戲其他地方不用改
export function makeGeolocation(Walk) {
  const watches = new Map(); let next = 1; const quiet = p => p.catch(e => console.warn(e));
  const arm = (id, w) => { clearTimeout(w.timer); if (w.opts.timeout) w.timer = setTimeout(() => { if (watches.get(id) !== w) return; arm(id, w); w.err?.({ code: 3, message: '定位逾時' }); }, w.opts.timeout); };
  Walk.addListener('location', e => { const p = { coords: { latitude: e.latitude, longitude: e.longitude, accuracy: e.accuracy, speed: e.speed ?? null, altitude: null, altitudeAccuracy: null, heading: null }, timestamp: e.timestamp }; for (const [id, w] of [...watches]) { arm(id, w); w.ok(p); } });
  Walk.addListener('locationError', e => { for (const [, w] of [...watches]) w.err?.({ code: e.code, message: '定位失敗' }); });
  const api = {
    watchPosition(ok, err, opts = {}) { const id = next++, w = { ok, err, opts }; watches.set(id, w); arm(id, w); quiet(Walk.startLocation()); return id; },
    clearWatch(id) { const w = watches.get(id); if (!w) return; clearTimeout(w.timer); watches.delete(id); if (!watches.size) quiet(Walk.stopLocation()); },
    getCurrentPosition(ok, err, opts) { const id = api.watchPosition(p => { api.clearWatch(id); ok(p); }, e => { if (e.code === 2) return; api.clearWatch(id); err?.(e); }, opts); }, // code 2 是暫時找不到，繼續等到逾時
  };
  return api;
}
