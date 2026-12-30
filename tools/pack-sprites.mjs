// 把 public/sprites/*.json 合成一個 js 檔，遊戲直接 import：node tools/pack-sprites.mjs
import fs from 'node:fs';
const pub = new URL(fs.existsSync(new URL('../public/', import.meta.url)) ? '../public/' : '../', import.meta.url), dir = new URL('sprites/', pub), out = {};
for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) out[f.slice(0, -5)] = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'));
fs.writeFileSync(new URL('js/sprite-data.js', pub), '// 自動產生，請勿手改（tools/pack-sprites.mjs）\nexport default ' + JSON.stringify(out) + ';\n');
console.log(Object.keys(out).join(' '));
