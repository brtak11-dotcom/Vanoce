"""Venkovní vrstvy pro noční scénu a závěr: les v dálce, dům se zasněženou střechou (malý a velký), lucerna."""
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
mix = lambda a, b, t: tuple(int(round(a[i] + (b[i] - a[i]) * max(0, min(1, t)))) for i in range(3))

def pine(im, cx, by, h, dark, mid, snow, rnd):
    """a snow-laden spruce, moonlight from the upper right"""
    d = ImageDraw.Draw(im); tiers = max(5, int(h / 7)); hw = h * 0.27
    d.rectangle([cx - 1, by - 4, cx + 1, by], fill=(*hx('#0a0c18'), 255))
    for t in range(tiers):
        k = (t + 1) / tiers; y0 = by - h + (h - 5) * (t / tiers); w = max(1.5, hw * k); y1 = y0 + h / tiers * 1.9
        for s in range(-int(w), int(w) + 1):
            u = s / w; yb = y1 + 1.5 * math.cos(s * 1.7 + t) - 2.2 * (abs(u) ** 2.2) * 0.4 + (1.6 if s % 3 == 0 else 0); yt = y0 + abs(u) * (y1 - y0) * 0.82
            for yy in range(int(yt), int(yb) + 1):
                q = (yy - yt) / max(1, yb - yt); c = mix(hx(mid), hx(dark), q * 1.1 + (0.25 if u < 0 else 0))
                if q < 0.42 - 0.14 * math.sin(s * 2.1 + t * 3) and k > 0.12: c = mix(hx(snow), hx(mid), (0.35 if u < 0 else 0.0) + q * 0.7)
                if 0 <= cx + s < im.width and 0 <= yy < im.height: im.putpixel((int(cx + s), int(yy)), (*c, 255))

def forest(w, h, trees, cols, seed):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); r = random.Random(seed)
    lst = [(r.uniform(-5, w + 5), r.uniform(*trees[1])) for _ in range(trees[0])]
    for x, hh in sorted(lst, key=lambda a: a[1]): pine(im, int(x), h - 1, hh, *cols, r)
    return im
forest(480, 70, (46, (22, 44)), ('#0a0e24', '#121a38', '#2a3560'), 4).save('assets/les_daleko.png')
forest(520, 90, (15, (48, 80)), ('#0a0f22', '#16203e', '#6478b0'), 9).save('assets/les_blizko.png')

def house(w, h, seed=2):
    """front view: dark timber, thick snow on the roof, icicles, a wreath on the door; windows stay transparent so the game lights them"""
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); r = random.Random(seed)
    wall_t, wall_b, x0, x1, apex = int(h * 0.5), h - 1, int(w * 0.09), int(w * 0.91), int(h * 0.1)
    cx = w // 2
    d.polygon([(x0, wall_t), (cx, apex + 4), (x1, wall_t), (x1, wall_b), (x0, wall_b)], fill=(*hx('#2b2038'), 255))
    for y in range(apex + 4, wall_b, 4):                                       # boards
        half = (x1 - x0) / 2 if y >= wall_t else (x1 - x0) / 2 * (y - apex - 4) / (wall_t - apex - 4)
        d.line([cx - half, y, cx + half, y], fill=(*hx('#1c1428'), 255)); d.line([cx - half, y + 1, cx + half, y + 1], fill=(*hx('#3a2c48'), 255))
        for _ in range(3): x = cx + r.uniform(-half, half - 6) if half > 6 else cx; d.line([x, y + 2, x + 5, y + 2], fill=(*hx('#241a30'), 255))
    chx = int(w * 0.72); d.rectangle([chx - w * 0.035, apex, chx + w * 0.035, wall_t - h * 0.1], fill=(*hx('#4a3240'), 255)); d.rectangle([chx - w * 0.05, apex - 4, chx + w * 0.05, apex], fill=(*hx('#dfe8fa'), 255)); d.line([chx - w * 0.05, apex - 5, chx + w * 0.04, apex - 5], fill=(255, 255, 255, 255))
    for side in (-1, 1):                                                         # the roof under a thick quilt of snow
        ex = cx + side * (w * 0.5 - 1); ey = wall_t + h * 0.045; th = h * 0.075; n = int(abs(ex - cx))
        for i in range(n + 1):
            q = i / n; x = cx + side * i; y = apex + (ey - apex) * q; b = th * (0.75 + 0.25 * math.sin(i * 0.23) + 0.1 * math.sin(i * 0.61))
            for yy in range(int(y - th * 0.35), int(y + b)):
                v = (yy - (y - th * 0.35)) / (b + th * 0.35); c = mix(hx('#f4f8ff'), hx('#8c9cd0'), v * (1.05 if side > 0 else 1.25))
                if 0 <= x < w: im.putpixel((int(x), max(0, yy)), (*c, 255))
            if i % 7 == 3 and q > 0.12:
                for yy in range(int(y + b), int(y + b + 2 + (i * 13) % 6)): 
                    if 0 <= x < w and yy < h: im.putpixel((int(x), yy), (*hx('#c4d6ff'), 230))
    return im, d, (x0, x1, wall_t, wall_b, cx)

def window(d, x0, y0, x1, y1):
    d.rectangle([x0 - 2, y0 - 2, x1 + 2, y1 + 2], fill=(*hx('#e8e0d4'), 255)); d.rectangle([x0 - 2, y0 - 2, x1 + 2, y0 - 2], fill=(255, 255, 255, 255)); d.rectangle([x0, y0, x1, y1], fill=(0, 0, 0, 0))
    d.rectangle([x0 - 4, y1 + 2, x1 + 4, y1 + 4], fill=(*hx('#f2f6ff'), 255)); d.line([x0 - 4, y1 + 5, x1 + 4, y1 + 5], fill=(*hx('#8c9cd0'), 255))
def cross(d, x0, y0, x1, y1):
    m = (x0 + x1) // 2; d.rectangle([m, y0, m, y1], fill=(*hx('#e8e0d4'), 255)); d.rectangle([x0, y0 + (y1 - y0) // 3, x1, y0 + (y1 - y0) // 3], fill=(*hx('#e8e0d4'), 255))

im, d, (x0, x1, t, b, cx) = house(118, 98)                                      # small: the snow scene
W1 = [(18, 62, 42, 84), (76, 62, 100, 84)]
for q in W1: window(d, *q)
d.rectangle([52, 62, 66, 97], fill=(*hx('#e8e0d4'), 255)); d.rectangle([54, 64, 64, 97], fill=(*hx('#6e2a34'), 255)); d.rectangle([55, 66, 63, 78], fill=(*hx('#8a3a44'), 255)); d.point((63, 82), fill=(*hx('#f0d060'), 255))
for k in range(14): a = k / 14 * 2 * math.pi; d.point((59 + 3.2 * math.cos(a), 71 + 3.2 * math.sin(a)), fill=(*hx('#4a8a50' if k % 2 else '#2f6638'), 255))
d.point((59, 74), fill=(*hx('#e04a4a'), 255)); d.ellipse([55, 34, 63, 42], fill=(*hx('#e8e0d4'), 255)); d.ellipse([56, 35, 62, 41], fill=(0, 0, 0, 0))
im.save('assets/dum.png')

im, d, (x0, x1, t, b, cx) = house(236, 176, 5)                                  # big: the final shot, one wide window with them in it
window(d, 68, 98, 168, 158); d.rectangle([34, 104, 50, 130], fill=(0, 0, 0, 0)); window(d, 34, 104, 50, 130); cross(d, 34, 104, 50, 130)
d.rectangle([184, 100, 208, 175], fill=(*hx('#e8e0d4'), 255)); d.rectangle([187, 103, 205, 175], fill=(*hx('#6e2a34'), 255)); d.rectangle([189, 106, 203, 130], fill=(*hx('#8a3a44'), 255)); d.rectangle([189, 136, 203, 166], fill=(*hx('#8a3a44'), 255)); d.ellipse([202, 138, 204, 140], fill=(*hx('#f0d060'), 255))
for k in range(40): a = k / 40 * 2 * math.pi; rr = 6 + (k % 3); d.line([196 + rr * math.cos(a), 118 + rr * math.sin(a), 196 + (rr + 1) * math.cos(a + .3), 118 + (rr + 1) * math.sin(a + .3)], fill=(*hx('#4a8a50' if k % 2 else '#2f6638'), 255))
d.rectangle([194, 124, 198, 126], fill=(*hx('#e04a4a'), 255)); d.rectangle([193, 126, 194, 130], fill=(*hx('#c8303a'), 255)); d.rectangle([198, 126, 199, 130], fill=(*hx('#c8303a'), 255))
d.ellipse([108, 52, 128, 72], fill=(*hx('#e8e0d4'), 255)); d.ellipse([110, 54, 126, 70], fill=(0, 0, 0, 0)); d.rectangle([118, 54, 118, 70], fill=(*hx('#e8e0d4'), 255)); d.rectangle([110, 62, 126, 62], fill=(*hx('#e8e0d4'), 255))
d.polygon([(0, 176), (0, 170), (30, 167), (90, 171), (150, 168), (180, 172), (212, 172), (236, 168), (236, 176)], fill=(*hx('#a8b8e6'), 255))
im.save('assets/dum_velky.png')

lm = Image.new('RGBA', (28, 66), (0, 0, 0, 0)); d = ImageDraw.Draw(lm); K = (*hx('#1c1a26'), 255); K2 = (*hx('#46425a'), 255)
d.rectangle([13, 24, 15, 64], fill=K); d.line([15, 24, 15, 64], fill=K2); d.rectangle([10, 60, 18, 65], fill=K); d.rectangle([11, 38, 17, 39], fill=K2); d.line([6, 22, 22, 22], fill=K2); d.arc([6, 18, 22, 32], 0, 180, fill=K)
d.polygon([(8, 21), (20, 21), (18, 8), (10, 8)], fill=K); d.polygon([(10, 19), (18, 19), (17, 10), (11, 10)], fill=(*hx('#ffe6a8'), 255)); d.rectangle([13, 12, 14, 19], fill=(255, 255, 240, 255)); d.line([14, 9, 14, 20], fill=K) if False else None
d.polygon([(6, 8), (22, 8), (14, 3)], fill=K); d.polygon([(5, 7), (14, 0), (23, 7), (19, 6), (14, 4), (9, 6)], fill=(*hx('#f2f6ff'), 255))
for a, b_ in ((7, 26), (21, 26)): d.ellipse([a - 2, b_ - 2, a + 2, b_ + 2], fill=(*hx('#2f6638'), 255)); 
d.rectangle([12, 25, 16, 27], fill=(*hx('#c8303a'), 255))
lm.save('assets/lucerna.png')
