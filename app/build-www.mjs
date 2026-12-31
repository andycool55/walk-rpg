// 把上一層的網頁遊戲複製成 app 要用的 www/。遊戲只維護一份，app 每次編譯都用最新的
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), www = path.join(here, 'www');

export function pageForApp(html) {
  const swap = (a, b) => { if (html.split(a).length !== 2) throw new Error('index.html 改過了，build-www.mjs 找不到：' + a); html = html.replace(a, () => b); };
  swap('<script type="module" src="./js/main.js"></script>', '<script src="./app/capacitor.js"></script>\n<script type="module" src="./app/boot.js"></script>');
  swap('<link rel="manifest" href="manifest.json">', '');
  return html;
}

export function build() {
  fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(path.join(www, 'app'), { recursive: true });
  fs.writeFileSync(path.join(www, 'index.html'), pageForApp(fs.readFileSync(path.join(root, 'index.html'), 'utf8')));
  for (const f of ['js', 'vendor', 'licenses', 'icon-180.png']) fs.cpSync(path.join(root, f), path.join(www, f), { recursive: true });
  fs.cpSync(path.join(root, 'sprites'), path.join(www, 'sprites'), { recursive: true, filter: f => !f.endsWith('.json') || f.includes(`gear${path.sep}`) }); // 最上層的 json 只有產圖工具會用；gear/ 裡的遊戲會讀
  fs.cpSync(path.join(here, 'src'), path.join(www, 'app'), { recursive: true });
  fs.copyFileSync(path.join(here, 'node_modules/@capacitor/core/dist/capacitor.js'), path.join(www, 'app/capacitor.js'));
  fs.copyFileSync(path.join(here, 'node_modules/@capacitor/core/LICENSE'), path.join(www, 'licenses/LICENSE-Capacitor.txt'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { build(); console.log('www/ 準備好了'); }
