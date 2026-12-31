// 本機預覽用的小伺服器：npm start，然後打開 http://localhost:5173
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 有 public/ 就用它（開發資料夾），沒有就用這一層（GitHub 儲存庫）
const here = path.dirname(fileURLToPath(import.meta.url)), pub = path.join(here, 'public'), root = fs.existsSync(pub) ? pub : here;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.glb': 'model/gltf-binary', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };

http.createServer((q, r) => {
  const p = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  const f = p.endsWith(path.sep) ? path.join(p, 'index.html') : p;
  if (!f.startsWith(root + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end('404'); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(r);
}).listen(5173, '127.0.0.1', () => console.log('http://localhost:5173'));
