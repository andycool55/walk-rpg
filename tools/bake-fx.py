#!/usr/bin/env python3
"""畫出全部戰鬥特效和場景小物的圖：sprites/fx.webp 和位置表 js/fx-data.js。
用法：python3 tools/bake-fx.py [預覽圖.png]      需要 Python、numpy、Pillow
每個效果一個函式，回傳一串 RGBA 畫格（0 到 1，未預乘）。全部是程式畫的原創圖，亂數種子固定，重跑結果相同。"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
rng = np.random.default_rng(7)
W = 1024  # 圖集寬度

# ---------- 工具 ----------
def grid(w, h): y, x = np.mgrid[0:h, 0:w]; return (x + .5) / w * 2 - 1, (y + .5) / h * 2 - 1
def ss(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
class Noise:
    def __init__(s, seed, n=64): s.g = np.random.default_rng(seed).random((n, n)); s.n = n
    def __call__(s, x, y):
        x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int); f, g = x - x0, y - y0; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); n = s.n; q = lambda i, j: s.g[j % n, i % n]
        return (q(x0, y0) * (1 - f) + q(x0 + 1, y0) * f) * (1 - g) + (q(x0, y0 + 1) * (1 - f) + q(x0 + 1, y0 + 1) * f) * g
    def fbm(s, x, y, o=4): return sum(s(x * 2 ** i + 7 * i, y * 2 ** i + 13 * i) * .5 ** i for i in range(o)) / sum(.5 ** i for i in range(o))
def ramp(v, stops):  # stops = [(值, (r, g, b, a))]，硬邊分階，看起來像手繪點陣
    out = np.zeros(v.shape + (4,)); 
    for t, c in stops: out[v >= t] = c
    return out
def hexc(s, a=1.): s = s.lstrip('#'); return tuple(int(s[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)
def pil(w, h, fn, k=4):  # 用 PIL 以 k 倍大小畫，再縮小
    im = Image.new('RGBA', (w * k, h * k), (0, 0, 0, 0)); fn(ImageDraw.Draw(im), k); a = np.asarray(im, float) / 255; a[..., :3] *= a[..., 3:]; a = a.reshape(h, k, w, k, 4).mean((1, 3)); m = a[..., 3:] > 0; a[..., :3] = np.where(m, a[..., :3] / np.maximum(a[..., 3:], 1e-6), 0); return a
def over(b, t): a = t[..., 3:] + b[..., 3:] * (1 - t[..., 3:]); c = (t[..., :3] * t[..., 3:] + b[..., :3] * b[..., 3:] * (1 - t[..., 3:])) / np.maximum(a, 1e-6); return np.concatenate([c, a], -1)
def blur(a, r):
    if r < 1: return a
    k = np.exp(-np.linspace(-2, 2, 2 * r + 1) ** 2); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r), k, 'valid'), ax, a)
    return a
def c255(s, a=1.): return tuple(int(round(v * 255)) for v in hexc(s, a))

# ---------- 火 ----------
FIRE = [(.10, hexc('3a1410', .55)), (.17, hexc('6b1e12', .85)), (.26, hexc('a8321a')), (.36, hexc('dc5120')), (.48, hexc('f7802a')), (.60, hexc('ffb13c')), (.73, hexc('ffdc6a')), (.86, hexc('fff6c4'))]
def boom():  # 爆炸：一團火翻滾變大，再變成煙散掉
    n, x, y = Noise(3), *grid(192, 192); F = []
    blobs = [(0, 0, .5)] + [(i * 2.4 + rng.uniform(-.3, .3), .2 + .44 * (i % 3) / 2, rng.uniform(.30, .42)) for i in range(16)]
    for i in range(10):
        k = i / 9; e = 1 - (1 - min(1, (i + 1) / 6)) ** 2.4; f = np.full_like(x, -1.)
        for a, r, s in blobs: cx, cy = math.cos(a) * r * e, math.sin(a) * r * e * .85 - k * .16; d = np.hypot(x - cx, y - cy) / (s * (.55 + .6 * e)); f = np.maximum(f, 1 - d)
        t = n.fbm(x * 4.2 + 9, y * 4.2 + k * 3.4 + 5); u = n.fbm(x * 9 + 3, y * 9 + k * 5)
        v = f * 1.35 + (t - .5) * 1.15 + (u - .5) * .4; heat = v * (1.12 - k * .45) - max(0, k - .3) * .62
        c = ramp(heat, FIRE); smoke = ramp(v - .1 - max(0, k - .55) * 1.5 + (u - .5) * .3, [(.0, hexc('40332f', .5)), (.16, hexc('57463f', .62)), (.34, hexc('74615a', .66))])
        if k > .25: smoke[..., 3] *= 1 - ss(.6, 1.05, k); c = over(smoke, c)
        c[..., 3] *= ss(1.0, .9, np.hypot(x, y)); F.append(c)
    return F
def flame():  # 一團往上燒的火，8 格循環
    n, x, y = Noise(5, 16), *grid(64, 96); F = []
    for i in range(8):
        s = i / 8 * 16; up = (1 - y) / 2; w = .86 * (1 - up) ** .7 * (1 - np.exp(-up * 14)) + .05
        t = n.fbm(x * 2.2 + 4, y * 3 + s, 3) - .5; xx = x + t * .75 * up + math.sin(i / 8 * 6.283) * .07 * up
        v = 1.05 - np.abs(xx) / w + (n.fbm(x * 4, y * 5 + s * 1, 2) - .5) * .7 - up * .42; v *= ss(1.0, .86, y); F.append(ramp(v * .92, FIRE[2:]))
    return F
def meteor():  # 火球：頭在右下、尾巴往左上，畫的時候再轉方向（這裡頭朝右）
    n, x, y = Noise(8, 16), *grid(160, 80); F = []
    for i in range(4):
        s = i * 4; hx = .62; d = np.hypot((x - hx) / .30, y / .60); tail = np.clip((hx - x) / 1.5, 0, 1); w = .62 * (1 - tail) ** .8 + .02
        t = n.fbm(x * 5 + s, y * 3, 3) - .5; v = np.maximum(1.25 - d * .9, np.where(x < hx, 1.08 - np.abs(y + t * .5 * tail) / w - tail * .75, -1)) + t * .75
        c = ramp(v, FIRE[1:]); rock = d < .62 + t * .25; q = n.fbm(x * 9 + 3, y * 5, 3) + (-x * .35 - y * .5 + .2); r = ramp(np.where(rock, q, -1), [(-.9, hexc('4a2018')), (.32, hexc('7a3a22')), (.5, hexc('b0602c')), (.68, hexc('ffb84a'))]); F.append(over(c, r))
    return F

# ---------- 冰 ----------
ICE, EARTH = ['1d5f9c', 'a9ecff', '62c2f2', '3088cf', 'f2fdff', '9fe4ff'], ['3a2618', 'ecd29a', 'b98d5c', '7d5736', 'fff3c4', 'ffcf6a']
def shard(d, k, x, y, w, h, lean, pal=ICE):  # 一支冰柱或石柱：左亮、右暗、尖端、亮邊
    b = c255; X = lambda u, v: ((x + u * w + lean * v * h) * k, (y - v * h) * k)
    out = [X(-.56, -.02), X(-.5, .62), X(-.02, 1.04), X(.5, .55), X(.56, -.02)]; d.polygon(out, fill=b(pal[0])); d.polygon([X(-.44, 0), X(-.4, .6), X(-.02, .97), X(-.08, .5), X(-.12, 0)], fill=b(pal[1])); d.polygon([X(-.12, 0), X(-.08, .5), X(-.02, .97), X(.16, .52), X(.2, 0)], fill=b(pal[2])); d.polygon([X(.2, 0), X(.16, .52), X(-.02, .97), X(.4, .53), X(.44, 0)], fill=b(pal[3]))
    d.polygon([X(-.36, .08), X(-.33, .56), X(-.2, .74), X(-.25, .3)], fill=b(pal[4])); d.polygon([X(.0, .18), X(.03, .42), X(.09, .46), X(.08, .2)], fill=b(pal[5]))
def ice(pal=ICE):  # 一叢冰柱：0 到 2 竄出，3 到 4 停著，5 裂開
    S = [(-46, 128, 20, 62, -.34), (46, 128, 20, 58, .36), (-27, 134, 25, 92, -.17), (30, 135, 24, 84, .19), (0, 131, 31, 122, .01), (-15, 143, 21, 54, -.12), (17, 144, 20, 48, .13), (-40, 141, 16, 32, -.4), (42, 142, 16, 30, .4)]
    F = []
    for i, g in enumerate([.42, .84, 1.08, 1, 1, 1]):
        c = pil(160, 152, lambda d, k: [shard(d, k, 80 + x, y + 2, w * (.8 + .2 * g), h * min(g * (1 + .1 * (q % 3) * (g < 1)), 1.1), l, pal) for q, (x, y, w, h, l) in enumerate(S)]); x, y = grid(160, 152)
        if i == 4 and pal is ICE: m = np.abs(x + y * .35 - .1) < .07; c[..., :3] = np.where(m[..., None] & (c[..., 3:] > .5), c[..., :3] * .35 + .65, c[..., :3])
        if i == 5:
            n = Noise(4); q = n(x * 7 + 3, y * 7); e = np.abs(q - .5) < .035; c[e, :3] = 1 if pal is ICE else .2; c[..., 3] *= (n(x * 11, y * 11) > .3) * .9
        c[..., 3] *= np.where(y > .8, ss(1.0, .82, y), 1); F.append(c)
    return F
def shards():  # 碎冰 2 種、碎石 2 種
    def ic(d, k, p): d.polygon([(a * k, b * k) for a, b in p], fill=c255('2c7fc0')); q = [(12 + (a - 12) * .68, 12 + (b - 12) * .68) for a, b in p]; d.polygon([(a * k, b * k) for a, b in q], fill=c255('8fe0ff')); d.polygon([(a * k, b * k) for a, b in [q[0], q[1], (12, 12)]], fill=c255('f4feff'))
    def rk(d, k, p): d.polygon([(a * k, b * k) for a, b in p], fill=c255('4a3b2e')); q = [(12 + (a - 12) * .74, 12 + (b - 12) * .74) for a, b in p]; d.polygon([(a * k, b * k) for a, b in q], fill=c255('9b8468')); d.polygon([(a * k, b * k) for a, b in [q[0], q[1], (12, 12)]], fill=c255('d9c6a2'))
    A, B = [(4, 9), (13, 2), (20, 10), (15, 22)], [(7, 3), (19, 6), (18, 17), (8, 21), (3, 12)]
    return [pil(24, 24, lambda d, k: ic(d, k, A)), pil(24, 24, lambda d, k: ic(d, k, B)), pil(24, 24, lambda d, k: rk(d, k, A)), pil(24, 24, lambda d, k: rk(d, k, B))]

# ---------- 雷 ----------
def bolt():  # 從天上劈下來的閃電，4 種
    F = []; r = np.random.default_rng(21)
    for i in range(4):
        w, h = 96, 256; m = Image.new('L', (w * 2, h * 2)); c = Image.new('L', (w * 2, h * 2)); dm, dc = ImageDraw.Draw(m), ImageDraw.Draw(c)
        def path(x, y, x1, y1, t, br):
            P = [(x, y)]; n = max(3, int((y1 - y) / 19)); side = 1
            for q in range(1, n): side = -side if r.random() < .75 else side; u = q / n; P.append((x + (x1 - x) * u + side * r.uniform(4, 15) * (t > 2 or .6), y + (y1 - y) * u + r.uniform(-4, 4)))
            P.append((x1, y1))
            for q in range(len(P) - 1): a, b = P[q], P[q + 1]; f = 1 - .35 * q / len(P); dm.line([a[0] * 2, a[1] * 2, b[0] * 2, b[1] * 2], fill=255, width=int(t * 4.2 * f)); dc.line([a[0] * 2, a[1] * 2, b[0] * 2, b[1] * 2], fill=255, width=max(2, int(t * 1.9 * f)))
            if br:
                for q in range(2, len(P) - 2):
                    if r.random() < .5: s = r.choice([-1, 1]); path(*P[q], P[q][0] + s * r.uniform(14, 32), P[q][1] + r.uniform(28, 58), t * .5, False)
        path(48 + r.uniform(-12, 12), 0, 48, 250, 3, True); f = lambda q: np.asarray(q.resize((w, h), Image.BOX), float) / 255; M, C = f(m), f(c); gl = np.clip(blur(M, 11) * 2.1, 0, 1); gl = np.floor(gl * 5) / 5
        out = np.zeros((h, w, 4)); out[..., :3] = hexc('6a5cff')[:3]; out[..., 3] = gl * .55; out = over(out, np.dstack([np.full((h, w), .62), np.full((h, w), .72), np.ones((h, w)), np.clip(M * 1.4, 0, 1)])); F.append(over(out, np.dstack([np.ones((h, w)), np.ones((h, w)), np.ones((h, w)), np.clip(C * 1.5, 0, 1)])))
    return F
def zap():  # 橫的電弧，接在兩隻怪之間（左右兩端在中線）
    F = []; r = np.random.default_rng(5)
    for i in range(3):
        w, h = 192, 48; m = Image.new('L', (w * 2, h * 2)); c = Image.new('L', (w * 2, h * 2)); a, b = ImageDraw.Draw(m), ImageDraw.Draw(c)
        for t in (1, .5): P = [(0, h)] + [(q * 32 + r.uniform(-9, 9), h + (-1) ** q * r.uniform(5, 26) * (1.4 - t * .4)) for q in range(1, 12)] + [(w * 2, h)]; a.line([v for p in P for v in p], fill=255, width=int(13 * t), joint='curve'); b.line([v for p in P for v in p], fill=255, width=int(6 * t), joint='curve')
        f = lambda q: np.asarray(q.resize((w, h), Image.BOX), float) / 255; M, C = f(m), f(c); gl = np.floor(np.clip(blur(M, 6) * 1.7, 0, 1) * 5) / 5; o = np.zeros((h, w, 4)); o[..., :3] = hexc('6a5cff')[:3]; o[..., 3] = gl * .6; o = over(o, np.dstack([np.full((h, w), .62), np.full((h, w), .72), np.ones((h, w)), np.clip(M * 1.3, 0, 1)])); F.append(over(o, np.dstack([np.ones((h, w))] * 3 + [np.clip(C * 1.5, 0, 1)])))
    return F

# ---------- 打擊 ----------
def star_mask(x, y, n, r0, r1, seed, rot=0):  # 不規則的放射尖刺，回傳離邊緣多遠（裡面為正）
    r = np.random.default_rng(seed); a = (np.arctan2(y, x) + rot) % (2 * math.pi); A = np.sort((np.arange(n) + r.uniform(-.28, .28, n)) / n * 2 * math.pi % (2 * math.pi)); L = r.uniform(.55, 1, n) * r1; v = np.full(x.shape, -1.); R = np.hypot(x, y)
    for q in range(n): d = np.abs((a - A[q] + math.pi) % (2 * math.pi) - math.pi); w = .5 * 6.283 / n * 1.5; v = np.maximum(v, 1 - R / (r0 + (L[q] - r0) * np.clip(1 - d / w, 0, 1) ** 1.8))
    return v
def hit(cols, seed, n=9):  # 打中的火花：白 → 顏色 → 剩下外圈
    x, y = grid(128, 128); F = []
    for i, (r0, r1, hole) in enumerate([(.22, .62, 0), (.30, .96, 0), (.24, 1.0, .10), (.14, .98, .42), (.06, .92, .72)]):
        v = star_mask(x, y, n, r0, r1, seed); R = np.hypot(x, y); c = ramp(v, [(.0, hexc(cols[0])), (.13 + i * .02, hexc(cols[1])), (.3 + i * .05, hexc(cols[2])), (.48 + i * .1, hexc('ffffff'))]); c[..., 3] *= (R > hole) * (1 - i * .1); F.append(c)
    return F
def cut():  # 一刀劃過的細長刀痕（橫的，畫的時候再轉）
    x, y = grid(192, 48); F = []
    for x0, x1, w, a in [(-1, .1, .5, 1), (-.95, .98, .72, 1), (-.5, 1, .5, 1), (.1, 1, .3, .9)]:
        u = np.clip((x - x0) / (x1 - x0), 0, 1); q = np.sin(u ** .7 * math.pi) * w * (x > x0) * (x < x1); v = 1 - np.abs(y + (x * x - .4) * .22) / np.maximum(q, 1e-3); F.append(ramp(np.where(q > .01, v, -1), [(0, hexc('8d93b8', .55 * a)), (.28, hexc('dfe5ff', a)), (.55, hexc('ffffff', a))]))
    return F
def claw():  # 怪物打中你：三道爪痕
    F = []
    for i, k in enumerate([.45, 1, 1, .8]):
        def fn(d, q, i=i, k=k):
            for s in (-1, 0, 1):
                x0, y0 = 60 + s * 21, 10 + abs(s) * 6; L = 74 - abs(s) * 14; P, Q = [], []
                for t in np.linspace(0 if i < 2 else (i - 1) * .3, k if i < 2 else 1, 14): c = math.sin(t * math.pi) ** .7 * (6.5 - i * .9); px, py = x0 - t * L * .42 - t * t * 8, y0 + t * L; P.append(((px - c) * q, py * q)); Q.append(((px + c) * q, py * q))
                d.polygon(P + Q[::-1], fill=c255('8c1418'))
                R = lambda e: [(a * .72 + b * .28, y) for (a, y), (b, _) in zip(e, (Q if e is P else P))]; d.polygon(R(P) + R(Q)[::-1], fill=c255('ff5a44')); T = lambda e: [(a * .58 + b * .42, y) for (a, y), (b, _) in zip(e, (Q if e is P else P))]; d.polygon(T(P) + T(Q)[::-1], fill=c255('ffe2c8'))
        F.append(pil(96, 96, fn))
    return F
def puff():  # 一朵煙（灰白，畫的時候再上色），7 格
    n, x, y = Noise(11), *grid(64, 64); F = []; B = [(0, .1, .5), (-.36, .22, .34), (.36, .2, .36), (-.2, -.2, .36), (.2, -.24, .34), (0, -.42, .24)]
    for i in range(7):
        k = i / 6; f = np.full_like(x, -1.); li = np.zeros_like(x)
        for a, b, s in B: s2 = s * (.62 + .5 * min(1, k * 1.7)); d = np.hypot(x - a * (.6 + .62 * k), y - b * (.6 + .62 * k) + k * .14) / s2; m = 1 - d > f; li = np.where(m, (-(x - a) * .5 - (y - b)) / s2, li); f = np.maximum(f, 1 - d)
        t = n.fbm(x * 3 + 5, y * 3 + k * 2) - .5; v = f + t * .5 - max(0, k - .35) * 1.25; q = li * .5 + .5 + t * .7; c = ramp(np.where(v > 0, q, -1), [(-.5, hexc('8f8a86')), (.34, hexc('bdb7b0')), (.55, hexc('e0dbd2')), (.8, hexc('ffffff'))]); c[..., 3] *= 1 - ss(.55, 1.1, k) * .8; F.append(c)
    return F

# ---------- 法陣和地面痕跡 ----------
def circle(kind):  # 白色線條，畫的時候再上色
    S = 256; k = 4
    def fn(d, q):
        C = S * q / 2; u = lambda r, a: (C + math.sin(a) * r * C, C - math.cos(a) * r * C); col = (255, 255, 255, 255)
        def ring(r, w): d.ellipse([C - r * C, C - r * C, C + r * C, C + r * C], outline=col, width=int(w * q))
        def poly(n, r, w, rot=0, step=1): P = [u(r, rot + i * step / n * 6.2832) for i in range(n + 1)]; d.line(P, fill=col, width=int(w * q), joint='curve')
        ring(.985, 2.2); ring(.93, 1)
        R = np.random.default_rng({'star': 2, 'fire': 3, 'ice': 4, 'holy': 5}[kind]); N = 28  # 一圈自創的符文：直線、點和弧
        for i in range(N):
            a = i / N * 6.2832; f = lambda x, y: u(.855 + y * .05, a + x * .075); g = R.integers(0, 6)
            if i % 7 == 0: P = [f(0, 1.1), f(.8, 0), f(0, -1.1), f(-.8, 0)]; d.polygon(P, fill=col); continue
            L = [[[(-.6, -1), (-.6, 1), (.6, .2)], [(-.6, 0), (.5, -1)]], [[(0, -1), (0, 1)], [(-.6, .5), (.6, .9)]], [[(-.6, 1), (.6, 1), (-.5, -1), (.6, -1)]], [[(.6, 1), (-.5, .3), (.5, -.3), (-.6, -1)]], [[(-.6, -1), (0, 1), (.6, -1)], [(-.3, -.2), (.3, -.2)]], [[(-.5, 1), (-.5, -1)], [(.5, 1), (.5, -1)], [(-.5, 0), (.5, 0)]]][g]
            for l in L: d.line([f(*p) for p in l], fill=col, width=int(1.7 * q))
        ring(.78, 1); ring(.755, 2)
        if kind == 'star': poly(8, .75, 1.6, 0, 3); poly(8, .75, 1, 0, 1); ring(.4, 1.4); ring(.29, 1); poly(4, .4, 1.4, 0, 1); poly(4, .4, 1.4, .785, 1)
        if kind == 'fire':
            poly(3, .75, 1.8, 0); poly(3, .75, 1.8, math.pi); ring(.375, 1.8); ring(.3, 1)
            for i in range(6): a = i / 6 * 6.2832 + .5236; d.ellipse([u(.56, a)[0] - 8 * q, u(.56, a)[1] - 8 * q, u(.56, a)[0] + 8 * q, u(.56, a)[1] + 8 * q], outline=col, width=int(1.4 * q))
            for i in range(12): a = i / 12 * 6.2832; d.polygon([u(.29, a - .16), u(.10 if i % 2 else .02, a), u(.29, a + .16)], fill=col) if i % 2 else None
        if kind == 'ice':
            for i in range(6):
                a = i / 6 * 6.2832; d.line([u(0, a), u(.74, a)], fill=col, width=int(2.2 * q))
                for r, l in ((.22, .13), (.38, .17), (.55, .14)): b = u(r, a); [d.line([b, (b[0] + math.sin(a + s) * l * C, b[1] - math.cos(a + s) * l * C)], fill=col, width=int(1.8 * q)) for s in (-.85, .85)]
            poly(6, .5, 1, .5236); poly(6, .75, 1.2, .5236)
        if kind == 'holy':
            for i in range(16): a = i / 16 * 6.2832; r = .73 if i % 2 == 0 else .56; d.polygon([u(.34, a - .11), u(r, a), u(.34, a + .11)], outline=col, width=int(1.4 * q)); 
            for i in range(8): a = i / 4 * 3.1416; d.polygon([u(.34, a - .05), u(.66, a), u(.34, a + .05)], fill=col)
            ring(.335, 2); ring(.25, 1); poly(4, .25, 1.6, 0); poly(4, .25, 1.6, .785)
    c = pil(S, S, fn, k); g = blur(c[..., 3], 5); x, y = grid(S, S); c[..., 3] = np.clip(c[..., 3] * 1.05 + np.floor(np.clip(g * .9, 0, 1) * 6) / 6 * .5 + .05 * (np.hypot(x, y) < .97), 0, 1); c[..., :3] = 1; return c
def decal(kind):  # 留在地上的痕跡：裂痕、焦痕、霜、毒液
    S = 192; x, y = grid(S, S); R, A = np.hypot(x, y), np.arctan2(y, x); n = Noise(17)
    if kind == 'crack':
        r = np.random.default_rng(9); im = Image.new('L', (S * 4, S * 4)); d = ImageDraw.Draw(im); C = S * 2
        def go(a, q, w, L):
            px, py = C + math.cos(a) * q * C, C + math.sin(a) * q * C
            while q < L and w > .5:
                a += r.uniform(-.5, .5); s = r.uniform(.07, .13); nx, ny = px + math.cos(a) * s * C, py + math.sin(a) * s * C; d.line([px, py, nx, ny], fill=255, width=int(w)); d.ellipse([nx - w / 2, ny - w / 2, nx + w / 2, ny + w / 2], fill=255); px, py = nx, ny; q += s; w *= .84
                if r.random() < .34: go(a + r.choice([-1, 1]) * r.uniform(.5, .9), q, w * .7, L * r.uniform(.7, .95))
        for i in range(9): go(i / 9 * 6.2832 + r.uniform(-.2, .2), .03, 17, r.uniform(.75, .97))
        d.polygon([(C + math.cos(i / 11 * 6.2832) * C * r.uniform(.1, .2), C + math.sin(i / 11 * 6.2832) * C * r.uniform(.1, .2)) for i in range(11)], fill=255); m = np.asarray(im.resize((S, S), Image.BOX), float) / 255; e = np.roll(np.roll(m, 2, 0), 1, 1); o = np.zeros((S, S, 4)); o[..., :3] = hexc('fff0cc')[:3]; o[..., 3] = np.clip(e - m, 0, 1) * .5; o2 = np.zeros((S, S, 4)); o2[..., :3] = hexc('1c130d')[:3]; o2[..., 3] = np.clip(m * 1.2, 0, 1) * .88; sh = np.zeros((S, S, 4)); sh[..., :3] = hexc('2a1c12')[:3]; sh[..., 3] = np.floor(np.clip(ss(.62, 0, R) * .5, 0, 1) * 6) / 6; return over(over(sh, o), o2)
    t = n.fbm(np.cos(A) * 2.2 + 9 + R * 2, np.sin(A) * 2.2 + 9 + R * 2) - .5; v = .93 - R + t * .55
    if kind == 'scorch': return ramp(v, [(.12, hexc('2a1a10', .22)), (.24, hexc('24160e', .42)), (.42, hexc('1a100a', .6)), (.62, hexc('120b08', .72))])
    if kind == 'frost': q = np.abs(np.sin(A * 6 + (n(R * 9, A * 2) - .5) * 1.2)); v = 1 - R - .3 * q * R + (n.fbm(x * 8 + 9, y * 8 + 9) - .5) * .5; return ramp(v, [(.1, hexc('8fd4f2', .35)), (.26, hexc('b8ecff', .5)), (.46, hexc('dff8ff', .62)), (.66, hexc('ffffff', .7))])
    return ramp(v + (n.fbm(x * 5, y * 5) - .5) * .4, [(.1, hexc('2c5a1c', .45)), (.24, hexc('4c8a2a', .62)), (.5, hexc('79c43c', .68)), (.72, hexc('b6ee6a', .7))])
def shock():  # 貼地的衝擊波：一圈往外翻的塵浪（白，上色用）
    x, y = grid(192, 192); R, A = np.hypot(x, y), np.arctan2(y, x); n = Noise(23); t = n.fbm(np.cos(A) * 3 + 9, np.sin(A) * 3 + 9 + R) - .5; u = n(np.cos(A) * 9 + 20, np.sin(A) * 9 + 20); d = (R - .84 - t * .1) / .13; v = np.where(d > 0, 1 - d * 1.5, 1 + d * (.28 + u * .5)); return ramp(v, [(.02, (1, 1, 1, .2)), (.3, (1, 1, 1, .45)), (.58, (1, 1, 1, .75)), (.82, (1, 1, 1, 1))])
def pillar():  # 光柱（白，上色用）；下面最亮
    x, y = grid(96, 224); n = Noise(6); q = n(x * 6 + 9, y * .3 + 9); v = (1 - np.abs(x)) ** 1.3 * (.55 + q * .75) * ss(-1, .3, y) * ss(1, .93, y); c = np.ones((224, 96, 4)); c[..., 3] = np.floor(np.clip(v, 0, 1) * 8 + .5) / 8 * .9; return c

# ---------- 小東西 ----------
PAL = {'.': None, 'W': 'ffffff', 'K': '2a1f2e', 'Y': 'ffd24a', 'O': 'e08a2c', 'R': 'e8483c', 'r': '9c2620', 'G': '8fd45a', 'g': '4a8a34', 'B': '6f8fc9', 'b': '35507f', 'C': 'a8ecff', 'c': '4fb0e6', 'T': 'b57a48', 't': '6f4526', 'P': 'ffc3d6', 'p': 'e88aac', 'V': 'c9a4ff', 'v': '7a4fc0', 'S': 'cfe0f7', 's': '8ea4c8', 'L': 'f7eecf'}
def px(s, w, h, k=1):  # 文字畫的點陣圖，放大 k 倍
    R = s.split('|'); a = np.zeros((h, w, 4)); ox, oy = (w - len(R[0]) * k) // 2, (h - len(R) * k) // 2
    for j, r in enumerate(R):
        for i, c in enumerate(r):
            if PAL[c]: a[oy + j * k:oy + j * k + k, ox + i * k:ox + i * k + k] = hexc(PAL[c])
    return a
def glint():  # 小星光，4 格
    x, y = grid(32, 32); F = []
    for r in (.5, 1, .8, .4): v = np.maximum(1 - (np.abs(x) * 7 + np.abs(y)) / r, 1 - (np.abs(y) * 7 + np.abs(x)) / r); v = np.maximum(v, 1 - np.hypot(x, y) / (r * .42)); F.append(ramp(v, [(.02, (1, 1, 1, .45)), (.3, (1, 1, 1, .85)), (.6, (1, 1, 1, 1))]))
    return F
def orb():  # 魔法彈，4 格
    n, x, y = Noise(31, 16), *grid(56, 56); F = []
    for i in range(4): R = np.hypot(x, y); A = np.arctan2(y, x) + R * 3 - i * 1.57; v = 1 - R / .8 + .22 * np.sin(A * 2) * R; F.append(ramp(v, [(.0, hexc('2c4fd0', .4)), (.14, hexc('4a86ff', .8)), (.32, hexc('7fc4ff')), (.52, hexc('c8f0ff')), (.7, hexc('ffffff'))]))
    return F
def wisp():  # 怪物倒下飄出來的小光，4 格
    x, y = grid(24, 40); F = []
    for i in range(4): s = math.sin(i / 4 * 6.283); up = (1 - y) / 2; xx = x + s * .35 * up; v = np.maximum(1 - np.hypot(xx, (y - .45) * 1.5) / .85, (1 - np.abs(xx) / (.75 * (1 - up) + .02)) * (y < .45) * (1.1 - up)); F.append(ramp(v, [(.02, (1, 1, 1, .3)), (.3, (1, 1, 1, .7)), (.58, (1, 1, 1, 1))]))
    return F
BUG = ['WW....WW|WVW..WVW|WVVKKVVW|.WVKKVW.|.WWKKWW.|WVWKKWVW|.WW..WW.', '..W..W..|..WVVW..|..WKKW..|...KK...|..WKKW..|..WVVW..|...WW...']
LEAF, PETAL = ['..gG..|.gGGG.|gGGGGg|.gGGg.|..gg..|...t..', '......|gGGGGg|.gGGg.|..g...|......|......'], ['.PP.|PPPP|PPpP|.Pp.', '....|.PPP|PPpp|....']
KNIFE = '...........KKKKKKKKKKK...|.KK.KYK.KKSWWWWWWWWWWKK.|KTTTTYKKSSSSSSSSWWWWWWWK|KTtTtYKKssssssSSSSSSSKK.|.KK.KYK.KKKKKKKKKKKKK...'
DROP = {'bag': '....KKKK....|...KTTTTK...|....KYYK....|...KTTTTK...|..KTLTTTTK..|.KTLTTTTTtK.|KTLTTTTTTttK|KTTTYYTTTttK|KTTTYYTTTttK|KTTTTTTTtttK|.KtTTTTtttK.|..KKKKKKKK..', 'card': '.KKKKKKKKK..|KLLLLLLLLLK.|KLYYYYYYYLK.|KLYVVVVVYLK.|KLYVWWVVYLK.|KLYVWVVvYLK.|KLYVVVvvYLK.|KLYVVvvvYLK.|KLYYYYYYYLK.|KLLLLLLLLLK.|.KKKKKKKKK..|............', 'blade': '...KKKKK....|..KOYYORK...|.KOYWYORrK..|KOYYWYORRrK.|KOYYYOORRrK.|KOOYOORRRrK.|KROOORRRrrK.|.KRRRRRrrK..|..KrRRrrK...|...KKKKK....|............|............', 'plate': '...KKKKK....|..KCWWCcK...|.KCWWCCcbK..|KCWWWCCcbbK.|KCWWCCCcbbK.|KCCWCCccbbK.|KcCCCcccbbK.|.KcccccbbK..|..KbbbbbK...|...KKKKK....|............|............', 'coin': '...KKKKK....|..KYYYYYK...|.KYWWYYYOK..|KYWYYOYYYOK.|KYWYOOOYYOK.|KYYYOOOYYOK.|KYYYYOYYYOK.|.KYYYYYYOK..|..KOOOOOK...|...KKKKK....|............|............'}
def bubble():  # 毒泡，3 格：圓、扁、破
    x, y = grid(28, 28); F = []
    for i in range(2): R = np.hypot(x * (1 + i * .12), y * (1 - i * .1)); c = ramp(1 - R / .85, [(.0, hexc('2f6a1c')), (.13, hexc('7ed23e', .75)), (.32, hexc('b4f070', .5))]); g = np.hypot(x + .3, y + .32) < .2; c[g] = hexc('f6ffe0'); F.append(c)
    F.append(ramp(star_mask(x, y, 7, .1, .95, 3), [(.02, hexc('7ed23e')), (.3, (0, 0, 0, 0))])); return F
def bird():  # 從頭上飛過的鳥影，4 格（黑，當影子用）
    def fn(s): return lambda d, k: d.polygon([(a * k, b * k) for a, b in [(24, 8), (28, 16), (46, 14 - s * 6 + 4), (30, 24), (27, 34), (24, 31), (21, 34), (18, 24), (2, 14 - s * 6 + 4), (20, 16)]], fill=(12, 16, 26, 255))
    return [pil(48, 40, fn(s)) for s in (1, .1, -1, .1)]

def spar():  # 地上的麻雀，4 格：站、啄、翅膀上、翅膀下
    K, B, D, C, N = [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for h in ('2e2119', '9a683c', '6b4426', 'efe2c8', 'c98f3e')]
    def fn(i): return lambda d, k: [getattr(d, s)([(a * k, b * k) for a, b in P] if s == 'polygon' else [v * k for v in P], fill=c) for s, P, c in ART(i)]
    def ART(i):
        dy, hx, hy = (0, 24, 9) if i == 0 else (1, 26, 15) if i == 1 else (0, 25, 10); E = 'ellipse'; bx = (8, 11 + dy, 26, 23 + dy); g = lambda b, m: (b[0] - m, b[1] - m, b[2] + m, b[3] + m); head = (hx - 5, hy - 5, hx + 5, hy + 5); out = []
        tail = [(10, 14 + dy), (1, 12 + dy - (3 if i == 1 else 0)), (2, 17 + dy - (3 if i == 1 else 0)), (11, 19 + dy)]
        if i < 2: out += [(E, (14, 22, 16, 28), K), (E, (18, 22, 20, 28), K)]
        out += [(E, g(bx, 1.4), K), (E, g(head, 1.4), K), ('polygon', [(tail[0][0], tail[0][1] - 1.5), (tail[1][0] - 1.5, tail[1][1] - 1.5), (tail[2][0] - 1.5, tail[2][1] + 1.5), (tail[3][0], tail[3][1] + 1.5)], K), ('polygon', tail, D), (E, bx, C), (E, (bx[0], bx[1], bx[2] - 2, bx[3] - 4), B), (E, head, B), (E, (hx - 1, hy - 1, hx + 4.5, hy + 4.5), C), (E, (hx - 5, hy - 5, hx + 3, hy), D), (E, (hx + .5, hy - 2, hx + 2.6, hy + .2), K), ('polygon', [(hx + 4, hy - .6), (hx + 8.4, hy + 1.2 + dy), (hx + 4, hy + 2.6)], N)]
        if i < 2: out += [('polygon', [(12, 13 + dy), (22, 14 + dy), (18, 20 + dy), (8, 20 + dy)], D), ('polygon', [(12, 15 + dy), (20, 15.4 + dy), (18, 16.6 + dy), (11, 16.8 + dy)], C)]
        elif i == 2: out += [('polygon', [(12, 14), (21, 14), (16, -1), (6, 1)], K), ('polygon', [(13.4, 13), (19.6, 13), (15.2, 1), (8, 2.4)], D), ('polygon', [(14, 9), (18.4, 9), (17.4, 6.4), (12.4, 6.4)], C)]
        else: out += [('polygon', [(12, 15), (21, 15), (15, 30), (5, 28)], K), ('polygon', [(13.4, 16), (19.6, 16), (14.4, 28.4), (7, 27)], D), ('polygon', [(12.6, 20), (17.8, 20), (16.8, 22.6), (11, 22.6)], C)]
        return out
    return [pil(36, 32, fn(i)) for i in range(4)]
def cloud():  # 飄過地面的雲影（黑，很淡）
    n = Noise(77); x, y = grid(160, 112); q = n(x * 2.2 + 9, y * 1.6 + 9) * .6 + n(x * 5 + 3, y * 4 + 3) * .4; c = np.zeros((112, 160, 4)); c[..., :3] = (.05, .07, .16); c[..., 3] = ss(.1, .75, 1.05 - np.hypot(x, y) + (q - .5) * 1.1) * ss(1, .8, np.maximum(abs(x), abs(y))); return c

def tornado():  # 龍捲風（白，上色用），4 格
    F = []
    for i in range(4):
        x, y = grid(112, 144); up = (1 - y) / 2; n = Noise(41); half = .2 + .62 * up ** .8; cx = .13 * np.sin(up * 5 + i * 1.57) * (1 - up * .4); u = (x - cx) / half; ins = np.abs(u) < 1; ph = up * 7.5 - np.sqrt(np.clip(1 - u * u, 0, 1)) * .55 + u * .32 + i * .25; band = ph % 1; wob = n(u * 2 + i * 3 + 9, up * 9 + 9) - .5
        a = ss(.62, .2, np.abs(band - .45) + wob * .3) * ins * ss(1, .72, np.abs(u)) * ss(0, .05, up) * ss(1, .82, up); v = np.where(u < 0, 1, .78) * (.72 + .34 * ss(.5, .3, band)); base = .2 * ins * ss(1, .5, np.abs(u)) * ss(1, .8, up); c = np.ones((144, 112, 4)); c[..., :3] = np.clip(v, 0, 1)[..., None]; c[..., 3] = np.clip(np.maximum(np.floor(a * 4 + .5) / 4 * .92, base), 0, 1); F.append(c)
    return F
def emblem():  # 金色盾牌
    K, G, D, B, b, W = [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) + (255,) for h in ('3a2410', 'ffd868', 'c98a22', '5f86dc', '35509c', 'fff6d0')]
    def fn(d, k):
        P = lambda m: [(a * k, c * k) for a, c in [(40, 3 + m), (76 - m, 13 + m), (75 - m, 44), (65 - m * .8, 68 - m * .5), (40, 91 - m * 1.2), (15 + m * .8, 68 - m * .5), (5 + m, 44), (4 + m, 13 + m)]]
        d.polygon(P(0), fill=K); d.polygon(P(2), fill=G); d.polygon(P(7), fill=D); d.polygon(P(9), fill=B); q = [(a, c) for a, c in P(9) if a >= 40 * k]; d.polygon([(40 * k, 12 * k)] + q[1:-3] + [q[3], (40 * k, 80 * k)] if len(q) > 4 else q, fill=b)
        d.polygon([(40 * k, 22 * k), (46 * k, 40 * k), (62 * k, 44 * k), (46 * k, 49 * k), (40 * k, 72 * k), (34 * k, 49 * k), (18 * k, 44 * k), (34 * k, 40 * k)], fill=G); d.ellipse([33 * k, 37 * k, 47 * k, 51 * k], fill=W); d.line([(12 * k, 18 * k), (11 * k, 40 * k)], fill=W, width=int(2.4 * k))
    return pil(80, 94, fn)
def seal():  # 破魔印：紫色的六角封印（上色用的亮紫）
    V, L, W = (150, 92, 235, 255), (206, 166, 255, 255), (255, 244, 255, 255)
    def fn(d, k):
        R = lambda r, o=0: [((48 + math.cos(i * math.pi / 3 + o) * r) * k, (48 + math.sin(i * math.pi / 3 + o) * r) * k) for i in range(6)]; L2 = lambda p, w, c: d.line(p + [p[0], p[1]], fill=c, width=int(w * k), joint='curve')
        d.polygon(R(46, .52), fill=(70, 30, 130, 110)); L2(R(44, .52), 4, V); L2(R(44, .52), 1.6, W); L2(R(36, .52), 1.5, L)
        for o in (0, 1): p = [R(35, .52)[(i * 2 + o) % 6] for i in range(3)]; L2(p, 3, V); L2(p, 1.2, W)
        d.ellipse([34 * k, 34 * k, 62 * k, 62 * k], fill=(70, 30, 130, 200), outline=W, width=int(1.6 * k)); d.line([(41 * k, 41 * k), (55 * k, 55 * k)], fill=W, width=int(3.4 * k)); d.line([(55 * k, 41 * k), (41 * k, 55 * k)], fill=W, width=int(3.4 * k))
    return pil(96, 96, fn)
def mud():  # 泥沼
    n = Noise(91); x, y = grid(192, 192); q = n(x * 3 + 9, y * 3 + 9) * .6 + n(x * 8 + 3, y * 8 + 3) * .4; r = np.hypot(x, y) + (q - .5) * .34; c = np.zeros((192, 192, 4)); v = n(x * 5 + 20, y * 9 + 20) * .55 + n(x * 14, y * 20 + 9) * .45
    for i, (d, l) in enumerate(((.27, .55), (.19, .42), (.10, .27))): c[..., i] = d + (l - d) * np.floor(np.clip(v * 1.25 - .1, 0, 1) * 5) / 5
    rim = ss(.72, .8, r) * ss(.92, .86, r); c[..., :3] *= (1 - .5 * rim)[..., None]; sh = (v > .68) & (r < .74); c[sh, :3] = (.78, .68, .48); c[..., 3] = ss(.94, .86, r) * .93; return c

def emote():  # 頭上的表情泡泡：驚嘆、疑問、生氣、流汗、沉默、想睡、音符、開心
    K, W = (44, 36, 62, 255), (255, 253, 246, 255); H = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
    R, B, G, Y, P = H('e23c34'), H('3f83e0'), H('7a7f98'), H('f2a51e'), H('f0608e')
    def bub(icon):
        def fn(d, k):
            E = lambda x0, y0, x1, y1, f: d.ellipse([x0 * k, y0 * k, x1 * k, y1 * k], fill=f); Q = lambda p, f: d.polygon([(a * k, b * k) for a, b in p], fill=f); Ln = lambda p, w, f: (d.line([(a * k, b * k) for a, b in p], fill=f, width=int(w * k), joint='curve'), [E(a - w / 2, b - w / 2, a + w / 2, b + w / 2, f) for a, b in (p[0], p[-1])])
            E(3, 2, 69, 56, K); Q([(26, 50), (36, 68), (46, 50)], K); E(6, 5, 66, 53, H('d9d3e6')); E(6, 5, 66, 50, W); Q([(30, 49), (36, 62), (42, 49)], W); icon(E, Q, Ln)
        return pil(72, 72, fn)
    def bang(E, Q, L): Q([(30, 11), (42, 11), (39, 33), (33, 33)], K); Q([(32, 13), (40, 13), (37.5, 31), (34.5, 31)], R); E(31, 35, 41, 45, K); E(33, 37, 39, 43, R)
    def ask(E, Q, L): p = [(28, 20), (30, 15), (36, 13), (42, 15), (43, 21), (38, 26), (36, 31)]; L(p, 8, K); L(p, 4.4, B); E(31.5, 36, 40.5, 45, K); E(33.5, 38, 38.5, 43, B)
    def angry(E, Q, L):
        for sx in (-1, 1):
            for sy in (-1, 1): p = [(36 + sx * 4, 28 + sy * 15), (36 + sx * 5, 28 + sy * 6), (36 + sx * 15, 28 + sy * 5)]; L(p, 7.5, K); L(p, 4.2, R)
    def sweat(E, Q, L):
        for x, y, s in ((29, 24, 1), (45, 31, .75)): Q([(x, y - 15 * s), (x + 9 * s, y + 4 * s), (x - 9 * s, y + 4 * s)], K); E(x - 9.5 * s, y - 4 * s, x + 9.5 * s, y + 14 * s, K); Q([(x, y - 10 * s), (x + 6.4 * s, y + 4 * s), (x - 6.4 * s, y + 4 * s)], B); E(x - 7 * s, y - 1.5 * s, x + 7 * s, y + 11.5 * s, B); E(x - 4.5 * s, y + 2 * s, x - .5 * s, y + 7 * s, W)
    def dots(E, Q, L): [(E(x - 5, 23, x + 5, 33, K), E(x - 3.2, 24.8, x + 3.2, 31.2, G)) for x in (22, 36, 50)]
    def zzz(E, Q, L):
        for x, y, s in ((21, 26, 1), (38, 18, .8), (51, 12, .6)): p = [(x - 6 * s + 2, y), (x + 8 * s + 2, y), (x - 6 * s + 2, y + 14 * s), (x + 8 * s + 2, y + 14 * s)]; L(p, 6.4 * s ** .5, K); L(p, 3 * s ** .5, B)
    def note(E, Q, L): p = [(30, 38), (30, 16), (47, 12), (47, 34)]; L(p, 7, K); E(20, 31, 34, 43, K); E(37, 27, 51, 39, K); L(p, 3.6, Y); E(22, 33, 32, 41, Y); E(39, 29, 49, 37, Y)
    def heart(E, Q, L):
        for g, c in ((0, K), (2.6, P)): E(19 + g, 12 + g, 38.5 - g * .6, 31 - g, c); E(33.5 + g * .6, 12 + g, 53 - g, 31 - g, c); Q([(20.6 + g * 1.1, 26 - g * .3), (51.4 - g * 1.1, 26 - g * .3), (36, 46 - g * 1.5)], c)
        E(25, 17, 30, 22, W)
    return [bub(f) for f in (bang, ask, angry, sweat, dots, zzz, note, heart)]
def dizzy():  # 頭昏時繞圈的小星星
    def fn(d, k): p = [(16 + math.sin(i * math.pi / 5) * (14 if i % 2 == 0 else 6.4), 17 - math.cos(i * math.pi / 5) * (14 if i % 2 == 0 else 6.4)) for i in range(10)]; c = lambda s: [((16 + (a - 16) * s) * k, (17 + (b - 17) * s) * k) for a, b in p]; d.polygon(c(1), fill=(106, 58, 16, 255)); d.polygon(c(.76), fill=(255, 210, 74, 255)); d.polygon(c(.4), fill=(255, 246, 200, 255))
    return pil(32, 32, fn)

SETS = {'boom': boom(), 'flame': flame(), 'meteor': meteor(), 'ice': ice(), 'rock': ice(EARTH), 'shard': shards(), 'bolt': bolt(), 'zap': zap(),
        'hit': hit(['c25a14', 'ffb52e', 'fff0a0'], 5), 'hitcold': hit(['2450b0', '6fb6ff', 'd6f3ff'], 8), 'hitdark': hit(['5a2490', 'b77bff', 'ecd8ff'], 12, 8), 'cut': cut(), 'claw': claw(), 'puff': puff(),
        'cstar': [circle('star')], 'cfire': [circle('fire')], 'cice': [circle('ice')], 'choly': [circle('holy')], 'crack': [decal('crack')], 'scorch': [decal('scorch')], 'frost': [decal('frost')], 'venom': [decal('venom')], 'shock': [shock()], 'pillar': [pillar()],
        'glint': glint(), 'orb': orb(), 'wisp': wisp(), 'bubble': bubble(), 'bug': [px(s, 24, 24, 2) for s in BUG], 'leaf': [px(s, 20, 20, 2) for s in LEAF], 'petal': [px(s, 16, 16, 2) for s in PETAL], 'knife': [px(KNIFE, 56, 16, 2)], 'drop': [px(DROP[k], 28, 28, 2) for k in ('bag', 'card', 'blade', 'plate', 'coin')], 'bird': bird(), 'spar': spar(), 'cloud': [cloud()], 'tornado': tornado(), 'emblem': [emblem()], 'seal': [seal()], 'mud': [mud()], 'emote': emote(), 'dizzy': [dizzy()]}

# ---------- 排進一張圖 ----------
def main():
    items = [(k, i, f) for k, F in SETS.items() for i, f in enumerate(F)]; items.sort(key=lambda t: (-t[2].shape[0], t[0], t[1])); x = y = row = 0; pos = {}; P = 2
    for k, i, f in items:
        h, w = f.shape[:2]
        if x + w > W: x, y, row = 0, y + row + P, 0
        pos[k, i] = (x, y, w, h); x += w + P; row = max(row, h)
    H = -(-(y + row) // 64) * 64; out = np.zeros((H, W, 4))
    for k, i, f in items: x, y, w, h = pos[k, i]; out[y:y + h, x:x + w] = f
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('uint8')); im.save(os.path.join(ROOT, 'sprites/fx.webp'), quality=86, alpha_quality=92, method=6)
    rows = ',\n'.join(f"  {k}: [{', '.join('[%d, %d, %d, %d]' % pos[k, i] for i in range(len(F)))}]" for k, F in SETS.items())
    open(os.path.join(ROOT, 'js/fx-data.js'), 'w').write(f"// 特效圖 sprites/fx.webp 裡每一格的位置 [x, y, 寬, 高]。由 tools/bake-fx.py 產生，不要手改\nexport default {{ w: {W}, h: {H}, f: {{\n{rows},\n}} }};\n")
    print(W, H, os.path.getsize(os.path.join(ROOT, 'sprites/fx.webp')))
    if len(sys.argv) > 1: b = Image.new('RGBA', im.size, (120, 116, 100, 255)); b.alpha_composite(im); b.convert('RGB').save(sys.argv[1])
main()
