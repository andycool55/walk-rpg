"""把 sprites/ 裡的角色和怪物圖壓成無損 webp，像素完全一樣、檔案比較小：python3 tools/pack-webp.py [檔名開頭 …]
sprites/*.png（產圖工具剛輸出的）轉成同名 .webp 後刪掉 png；sprites/gear/*.webp 重新壓到最小。dex.png 不動。需要 Pillow，一張約 30 秒，多張同時跑"""
import io, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / 'sprites'

def pack(p):
    raw = p.read_bytes(); im = Image.open(io.BytesIO(raw)).convert('RGBA'); clear = im.split()[3].point(lambda v: 0 if v else 255); im.paste((0, 0, 0, 0), mask=clear)  # 全透明的地方一律歸零
    b = io.BytesIO(); im.save(b, 'WEBP', lossless=True, quality=100, method=6); b = b.getvalue()
    if Image.open(io.BytesIO(b)).convert('RGBA').tobytes() != im.tobytes(): raise SystemExit(f'{p.name} 壓完像素不一樣，沒有存檔')
    if p.suffix == '.png' or len(b) < len(raw): p.with_suffix('.webp').write_bytes(b)
    if p.suffix == '.png': p.unlink()
    return f'{p.name} {len(raw) // 1024} → {len(b) // 1024} KB'

if __name__ == '__main__':
    want = tuple(sys.argv[1:]) or ('',); L = [p for p in [*ROOT.glob('*.png'), *ROOT.glob('gear/*.webp')] if p.name != 'dex.png' and p.name.startswith(want)]
    with ProcessPoolExecutor() as ex:
        for s in ex.map(pack, sorted(L, key=lambda p: -p.stat().st_size)): print(s, flush=True)
