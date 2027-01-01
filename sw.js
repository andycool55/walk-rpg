// 訊號差或沒網路時也能打開遊戲。把目前這一版用到的檔案存一份在手機裡：
// 開啟時先問網站現在是哪一版（js/config.js）。同一版就直接用存好的，不用重新確認每個檔案；不同版就照常從網站下載；3 秒問不到就用存好的。
// 只存這個網站自己的檔案。地圖是別的網站的，不經過這裡也不存，因為那會留下你走過的地方。
const NAME = 'walk-rpg-', OK = new URL('__ok', registration.scope).href, TRY = NAME + 'try', WAIT = 3000, CONFIG = new URL('js/config.js', registration.scope).href;
const local = new Set(); // 這次用存檔開啟的頁面
const verOf = s => /VERSION = '([^']+)'/.exec(s)?.[1];
async function saved() { let best = null; for (const k of await caches.keys()) if (k.startsWith(NAME) && k !== TRY) { const c = await caches.open(k), m = await c.match(OK), at = m && +await m.text(); if (m && (!best || at > best.at)) best = { c, at, v: k.slice(NAME.length) }; } return best; } // 存完整的版本裡最新的
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('太慢')), ms))]);

async function open(e) {
  const s = await saved(), page = s && await s.c.match(registration.scope); if (!page) return fetch(e.request);
  let live = null; try { const r = await soon(fetch(CONFIG, { cache: 'no-cache' }).then(async r => r.ok ? verOf(await r.text()) : null), WAIT); live = r; } catch { /* 沒網路或太慢 */ }
  if (live && live !== s.v) return fetch(e.request); // 有新版
  if (live && await caches.has(TRY)) { await caches.delete(TRY); await caches.delete(NAME + s.v); return fetch(e.request); } // 上次用存檔沒有開成功：丟掉，重新下載
  await caches.open(TRY); local.add(e.resultingClientId); return page;
}
async function file(e) {
  const hit = async () => (await saved())?.c.match(e.request); if (local.has(e.clientId)) return await hit() || fetch(e.request);
  try { return await fetch(e.request); } catch (x) { const r = await hit(); if (r) return r; throw x; }
}
async function keep({ v, urls }) { // 把這一版用到的檔案存起來，全部存好才算數，再刪掉舊版
  const c = await caches.open(NAME + v), have = new Set((await c.keys()).map(r => r.url)), want = [registration.scope, ...urls].filter(u => u.startsWith(registration.scope) && !have.has(u));
  for (let i = 0; i < want.length; i += 6) await Promise.all(want.slice(i, i + 6).map(async u => { const r = await fetch(u, { cache: 'force-cache' }); if (!r.ok) throw Error(r.status + ' ' + u); await c.put(u, r); }));
  const m = await c.match(CONFIG); if (!m || verOf(await m.text()) !== v) return caches.delete(NAME + v); /* 剛好遇到換版 */ await c.put(OK, new Response(String(Date.now())));
  for (const k of await caches.keys()) if (k.startsWith(NAME) && k !== TRY && k !== NAME + v) await caches.delete(k);
}
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('message', e => { const d = e.data || {}; if (d.type === 'ok') e.waitUntil(caches.delete(TRY)); if (d.type === 'keep') e.waitUntil(keep(d).catch(x => console.log('沒存成', x.message))); });
addEventListener('fetch', e => { const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(registration.scope)) return; if (q.mode === 'navigate') { if (new URL(q.url).pathname === new URL(registration.scope).pathname) e.respondWith(open(e)); } else e.respondWith(file(e)); });
