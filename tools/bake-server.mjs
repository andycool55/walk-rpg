// 產生點陣圖用的小伺服器：node tools/bake-server.mjs，然後打開 http://localhost:5174/tools/bake2.html
// 只聽本機，而且只允許寫入 sprites/ 底下的 png / json / webp
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), has = fs.existsSync(path.join(root, 'public')), pub = has ? path.join(root, 'public') : root; // 網址 /public/ 在 GitHub 儲存庫裡就是最上層
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST') {
    const m = /^\/save\/((?:gear\/)?[a-z0-9_]+\.(png|json|webp))$/.exec(u.pathname);
    if (!m || !/^http:\/\/(localhost|127\.0\.0\.1):5174$/.test(q.headers.origin || '')) { r.writeHead(403); return r.end(); }
    const b = []; q.on('data', d => b.push(d)); q.on('end', () => { fs.mkdirSync(path.dirname(path.join(pub, 'sprites', m[1])), { recursive: true }); fs.writeFileSync(path.join(pub, 'sprites', m[1]), Buffer.concat(b)); r.end('ok'); }); return;
  }
  const f = path.normalize(path.join(root, decodeURIComponent(has ? u.pathname : u.pathname.replace(/^\/public\//, '/'))));
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r);
}).listen(5174, '127.0.0.1', () => console.log('http://localhost:5174/tools/bake2.html'));
