// index.html 的 modulepreload 要跟 main.js 實際用到的檔案一致；少了只是載入變慢，多了會白下載
import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
test('預先下載的清單和實際用到的檔案一致', () => {
  const seen = new Set(), walk = f => { if (seen.has(f)) return; seen.add(f); for (const [, m] of fs.readFileSync(new URL('../js/' + f, import.meta.url), 'utf8').matchAll(/^(?:im|ex)port [^;]*?from '\.\/([^']+)'/gm)) walk(m); }; walk('main.js');
  const list = [...fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8').matchAll(/rel="modulepreload" href="\.\/js\/([^"]+)"/g)].map(m => m[1]); assert.deepEqual(list.sort(), [...seen].sort());
});
