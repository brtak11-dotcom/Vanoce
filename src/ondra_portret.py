"""Ondra dialog portrait with the 9 game emotions, painted over the photo-derived base portrait."""
import sys, numpy as np
from PIL import Image

hexc = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
EYES = [(17, 41), (39, 41)]
MX, MY = 27, 67
LINE = '#9a5a4e'; DARK = '#5e2c2e'; TEETH = '#f6f2ec'; LIP = '#dc9e88'; BROW = '#6a4a30'; BROW2 = '#836243'
SOCKET = '#e2a68c'; LID = '#2a1c18'


def make(base, expr):
    img = np.array(base.convert('RGBA')).copy()
    H, W = img.shape[:2]
    def put(x, y, c):
        if 0 <= x < W and 0 <= y < H and img[y, x, 3]: img[y, x] = hexc(c) + (255,)
    lum = lambda p: 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]
    if expr != 'usmev':                         # erase the photo mouth: dark pixels -> row median of light skin
        for y in range(64, 73):
            row = [img[y, x][:3] for x in range(15, 40) if lum(img[y, x]) > 185]
            if not row: continue
            med = np.median(np.array(row), 0).astype(np.uint8)
            for x in range(16, 39):
                if lum(img[y, x]) <= 185: img[y, x][:3] = med
    # brows: (inner, mid, outer) offsets, drawn clean over the photo
    shapes = {'neutral': (0, 0, 0), 'usmev': (0, 0, 0), 'zamracena': (2, 1, 0), 'smutek': (-2, -1, 1),
              'prekvapeni': (-2, -2, -2), 'pusa': (0, 0, 0), 'smich': (-1, -1, -1), 'placka': (-3, -1, 1), 'vztek': (3, 1, -1)}
    bi, bm, bo = shapes[expr]
    for side, (cx, cy) in zip((-1, 1), EYES):
        for k in range(-4, 5):
            t = k * -side                                   # +4 = inner end (toward the nose)
            dy = bi if t >= 2 else (bm if t >= -1 else bo)
            y = 37 + dy + (1 if t == -4 else 0)
            put(cx + k, y, BROW)
            if t >= 0: put(cx + k, y + 1, BROW2)
    for side, (cx, cy) in zip((-1, 1), EYES):
        if expr in ('smich', 'pusa', 'placka'):
            for x in range(cx - 4, cx + 5):
                for y in range(cy - 2, cy + 2): put(x, y, SOCKET)
            if expr == 'smich':
                for dx, dy in ((-3, 0), (-2, -1), (-1, -1), (0, -1), (1, -1), (2, -1), (3, 0)): put(cx + dx, cy + dy, LID)
            elif expr == 'pusa':
                for dx in range(-3, 4): put(cx + dx, cy, LID)
                put(cx + 4 * (1 if side > 0 else -1), cy - 1, LID)
            else:
                for dx in range(-3, 4): put(cx + dx, cy - 1 + (1 if abs(dx) == 3 else 0), LID)
                for dx in (-2, -1, 0, 1, 2): put(cx + dx, cy + 1, '#cf8c74')
                tx = cx + 3 * side
                for k, y in enumerate(range(cy + 1, cy + 14)):
                    put(tx + side * (k // 5), y, '#d8f0ff' if k % 4 == 0 else '#8fc9ee')
        elif expr == 'prekvapeni':
            for dx in range(-3, 4): put(cx + dx, cy - 3, LID)
            for dx in range(-3, 4): put(cx + dx, cy - 2, '#ece8e5' if abs(dx) > 1 else '#3d5468')
            put(cx - 1, cy - 2, '#ffffff')
            for dx in (-2, -1, 0, 1, 2): put(cx + dx, cy + 1, '#ece8e5' if abs(dx) == 2 else '#8eaac0')
        elif expr in ('zamracena', 'vztek'):
            for dx in range(-3, 4): put(cx + dx, cy - 1, LID)
        elif expr == 'smutek':
            put(cx + 3 * -side, cy - 2, SOCKET); put(cx + 4 * side, cy - 2, LID) if False else None
    # mouth
    m = expr
    def hline(x0, x1, y, c):
        for x in range(x0, x1 + 1): put(x, y, c)
    if m == 'neutral':
        hline(19, 35, 67, LINE); hline(21, 33, 68, LIP); put(36, 66, LINE); hline(22, 32, 66, '#eebba1')
    elif m == 'smich':
        hline(19, 35, 66, LINE); put(18, 65, LINE); put(36, 65, LINE)
        hline(20, 34, 67, TEETH); hline(21, 33, 68, DARK); hline(24, 30, 69, '#c0606a'); hline(21, 33, 69, DARK) if False else None
        put(21, 69, DARK); put(22, 69, DARK); put(23, 69, DARK); put(31, 69, DARK); put(32, 69, DARK); put(33, 69, DARK)
        hline(22, 32, 70, LINE); hline(23, 31, 71, LIP)
    elif m == 'prekvapeni':
        hline(25, 29, 66, LINE); put(24, 67, LINE); put(30, 67, LINE); hline(25, 29, 67, DARK); hline(25, 29, 68, DARK)
        put(24, 68, LINE); put(30, 68, LINE); hline(25, 29, 69, LINE); hline(25, 29, 70, LIP)
    elif m == 'pusa':
        hline(25, 29, 66, '#c98276'); hline(24, 30, 67, LINE); hline(25, 29, 68, '#d08a80'); put(27, 67, DARK)
    elif m == 'smutek':
        hline(20, 34, 67, LINE); put(19, 68, LINE); put(18, 69, LINE); put(35, 68, LINE); put(36, 69, LINE); hline(22, 32, 68, LIP); hline(22, 32, 66, '#eebba1')
    elif m == 'placka':
        hline(22, 32, 66, LINE); put(21, 67, LINE); put(33, 67, LINE); put(20, 68, LINE); put(34, 68, LINE)
        hline(22, 32, 67, DARK); hline(21, 33, 68, DARK); hline(21, 33, 69, LINE); hline(23, 31, 70, LIP)
    elif m == 'zamracena':
        hline(19, 35, 67, '#874c42'); put(18, 68, LINE); put(36, 68, LINE); hline(21, 33, 68, LIP); hline(22, 32, 66, '#eebba1')
    elif m == 'vztek':
        hline(20, 34, 66, LINE); put(19, 67, LINE); put(35, 67, LINE); hline(20, 34, 67, TEETH)
        for x in range(21, 34, 3): put(x, 67, '#d8d0c8')
        hline(20, 34, 68, LINE); put(19, 69, LINE); put(35, 69, LINE); hline(22, 32, 69, LIP)
    return Image.fromarray(img)


EXPRS = ['usmev', 'smich', 'neutral', 'prekvapeni', 'pusa', 'smutek', 'placka', 'zamracena', 'vztek']
CZ = {'usmev': 'usmev', 'smich': 'smich', 'neutral': 'klid', 'prekvapeni': 'prekvapeni', 'pusa': 'pusa',
      'smutek': 'smutek', 'placka': 'plac', 'zamracena': 'zamracena', 'vztek': 'vztek'}

if __name__ == '__main__':
    from PIL import ImageDraw
    base = Image.open(sys.argv[1]); out = sys.argv[2]; S = 5
    pw, ph = base.width * S, base.height * S
    sheet = Image.new('RGB', (5 * (pw + 12) + 12, 2 * (ph + 28) + 12), (238, 233, 224)); d = ImageDraw.Draw(sheet)
    for i, e in enumerate(EXPRS):
        f = make(base, e).resize((pw, ph), Image.NEAREST)
        x0, y0 = 12 + (i % 5) * (pw + 12), 12 + (i // 5) * (ph + 28)
        sheet.paste(f, (x0, y0), f); d.text((x0 + 4, y0 + ph + 6), CZ[e], fill=(60, 50, 50))
    sheet.save(out)
