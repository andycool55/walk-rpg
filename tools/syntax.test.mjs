// 發布前的最後一道檢查：程式真的能解析、沒有留下合併衝突的記號、沒有把測試截圖放進網站
// 注意：直接跑 node --check js/main.js 抓不到錯（沒有 package.json，Node 不知道它是模組，會直接放行），要像下面這樣指定是模組
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);

test('js/ 每個檔案都能當模組解析', () => {
  for (const f of readdirSync(root + 'js')) { const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(root + 'js/' + f), encoding: 'utf8' }); assert.equal(r.status, 0, `js/${f} 有語法錯誤：\n${r.stderr.slice(0, 600)}`); }
});
test('沒有留下合併衝突的記號', () => {
  for (const f of files.filter(f => /\.(js|mjs|cjs|html|css|json|md|py|webmanifest)$/.test(f) && !f.startsWith('vendor/'))) { let s; try { s = readFileSync(root + f, 'utf8'); } catch { continue; } assert.ok(!/^(<{7}|>{7}|\|{7})( |$)/m.test(s), f + ' 還有沒解決的衝突'); }
});
test('根目錄沒有測試截圖', () => assert.deepEqual(files.filter(f => /^[^/]+\.(png|jpe?g)$/.test(f) && /^s_|_\d+\.|shot/.test(f)), []));
