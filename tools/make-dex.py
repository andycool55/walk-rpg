"""把每種怪站著的第一格縮成一張小圖 sprites/dex.png，給卡片圖鑑用（不用為了圖鑑載入全部怪物大圖）。
怪物重畫或加新怪後重跑：python3 tools/make-dex.py（需要 Pillow）。順序照 js/config.js 的 KINDS，每格 96x96。"""
import json, re
from pathlib import Path
from PIL import Image

root = Path(__file__).parent.parent
text = (root / 'js/sprite-data.js').read_text()
data = json.loads(text[text.index('{'):].rstrip().rstrip(';'))
kinds = re.findall(r"\{ img: '(\w+)'", (root / 'js/config.js').read_text())
S = 96
sheet = Image.new('RGBA', (S * len(kinds), S))
for i, k in enumerate(kinds):
    x, y, w, h, *_ = data[k]['frames']['idle/7/0']
    im = Image.open(root / f'sprites/{k}.webp').convert('RGBA').crop((x, y, x + w, y + h))
    q = min(1, (S - 4) / max(w, h))
    if q < 1: im = im.resize((round(w * q), round(h * q)), Image.LANCZOS)
    sheet.alpha_composite(im, (i * S + (S - im.width) // 2, S - 2 - im.height))
sheet.quantize(255, method=Image.Quantize.FASTOCTREE).save(root / 'sprites/dex.png', optimize=True)
print(len(kinds), '種', (root / 'sprites/dex.png').stat().st_size, 'bytes')
