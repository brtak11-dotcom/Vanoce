"""64x128 pixel-art character built from parts, so every pose/outfit/scene reuses the same model."""
import math, random
import numpy as np
from PIL import Image, ImageDraw

OUT = "/mnt/project-files/pixel-postava/hd/"
CW, CH = 64, 128

def hexc(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

# material: (base, shadow, highlight, line)
MAT = {
    'hair':  ('#2b1e1b', '#1c1312', '#4d3832', '#120c0c'),
    'skin':  ('#f2c7a9', '#dca085', '#fbdcc4', '#a8664f'),
    'jeans': ('#34405c', '#252e44', '#46557a', '#151a28'),
    'shoe':  ('#4a352d', '#33241f', '#634a3f', '#1a1210'),
}
OUTFITS = {
    'mikina': {'top': ('#b8bcc0', '#959a9f', '#d3d6d9', '#5d6166'), 'accent': '#d9a33a', 'kind': 'hoodie'},
    'kosile': {'top': ('#6f8fca', '#5673aa', '#8eaadc', '#2e3f66'), 'accent': '#e3ebf7', 'kind': 'shirt'},
    'cerne':  {'top': ('#2c2c33', '#1d1d22', '#41414b', '#0e0e12'), 'accent': '#2c2c33', 'kind': 'tee'},
}
OUTLINE = hexc('#1b1418')


def thick(d, a, b, wa, wb, fill=255):
    ang = math.atan2(b[1] - a[1], b[0] - a[0]) + math.pi / 2
    ca, sa = math.cos(ang), math.sin(ang)
    pts = [(a[0] + ca * wa / 2, a[1] + sa * wa / 2), (b[0] + ca * wb / 2, b[1] + sa * wb / 2),
           (b[0] - ca * wb / 2, b[1] - sa * wb / 2), (a[0] - ca * wa / 2, a[1] - sa * wa / 2)]
    d.polygon(pts, fill=fill)
    d.ellipse([a[0] - wa / 2, a[1] - wa / 2, a[0] + wa / 2, a[1] + wa / 2], fill=fill)


def mask(fn):
    m = Image.new('L', (CW, CH), 0); fn(ImageDraw.Draw(m)); return np.array(m) > 127


POSES = {
    'stoji':  dict(lf=(26, 121), rf=(38, 121), lh=(17, 81), rh=(47, 81), bob=0),
    'krokA':  dict(lf=(25, 117), rf=(39, 121), lh=(19, 80), rh=(45, 82), bob=-1),
    'krokB':  dict(lf=(26, 121), rf=(38, 121), lh=(17, 81), rh=(47, 81), bob=0),
    'krokC':  dict(lf=(25, 121), rf=(39, 117), lh=(19, 82), rh=(45, 80), bob=-1),
    'mava':   dict(lf=(26, 121), rf=(38, 121), lh=(17, 81), rh=(55, 30), bob=0),
}


def build(outfit='mikina', expr='usmev', pose='stoji', back=False, tint=None):
    o = OUTFITS[outfit]; P = POSES[pose]; by = P['bob']
    mats = dict(MAT); mats['top'] = o['top']
    parts = []  # (name, material, mask) back to front
    sh_l, sh_r = (20, 48 + by), (44, 48 + by)

    parts.append(('hair_back', 'hair', mask(lambda d: (
        d.ellipse([14, 2 + by, 50, 36 + by], fill=255),
        d.polygon([(15, 18 + by), (49, 18 + by), (50, 55 + by), (46, 57 + by), (18, 57 + by), (14, 55 + by)], fill=255)))))
    def legs(d):
        d.rectangle([21, 76 + by, 43, 90 + by], fill=255)
        thick(d, (27, 82 + by), P['lf'], 11, 7); thick(d, (37, 82 + by), P['rf'], 11, 7)
    parts.append(('legs', 'jeans', mask(legs)))
    parts.append(('shoes', 'shoe', mask(lambda d: [d.ellipse([f[0] - 5, f[1] - 2, f[0] + 5, f[1] + 4], fill=255) for f in (P['lf'], P['rf'])])))
    hem = 84 if o['kind'] == 'hoodie' else 80
    parts.append(('torso', 'top', mask(lambda d: d.polygon(
        [(21, 44 + by), (43, 44 + by), (47, 49 + by), (46, hem - 4 + by), (43, hem + by), (21, hem + by), (18, hem - 4 + by), (17, 49 + by)], fill=255))))
    parts.append(('neck', 'skin', mask(lambda d: d.rectangle([28, 36 + by, 36, 46 + by], fill=255))))
    parts.append(('face', 'hair' if back else 'skin', mask(lambda d: d.ellipse([19, 10 + by, 45, 42 + by], fill=255))))
    def arm(d, s, h):
        thick(d, s, h, 8, 6)
    def sleeves(d):
        for s, h in ((sh_l, P['lh']), (sh_r, P['rh'])):
            dx, dy = h[0] - s[0], h[1] - s[1]; L = math.hypot(dx, dy)
            e = (h[0] - dx / L * 5, h[1] - dy / L * 5); arm(d, s, e)
    parts.append(('hands', 'skin', mask(lambda d: [d.ellipse([h[0] - 3, h[1] - 3, h[0] + 3, h[1] + 3], fill=255) for h in (P['lh'], P['rh'])])))
    parts.append(('arms', 'top', mask(sleeves)))
    if back:
        parts.append(('hair_front', 'hair', mask(lambda d: d.polygon(
            [(16, 14 + by), (48, 14 + by), (49, 55 + by), (15, 55 + by)], fill=255))))
    else:
        def hf(d):
            d.polygon([(18, 18 + by), (21, 11 + by), (28, 8 + by), (31, 9 + by), (36, 8 + by), (42, 10 + by), (46, 17 + by),
                       (47, 9 + by), (41, 3 + by), (32, 2 + by), (23, 3 + by), (17, 9 + by)], fill=255)
            d.polygon([(17, 12 + by), (22, 14 + by), (21, 30 + by), (21, 44 + by), (21, 56 + by), (15, 55 + by), (15, 30 + by)], fill=255)
            d.polygon([(42, 14 + by), (47, 12 + by), (49, 30 + by), (49, 55 + by), (43, 56 + by), (43, 44 + by), (43, 28 + by)], fill=255)
        parts.append(('hair_front', 'hair', mask(hf)))

    # label map
    lab = np.full((CH, CW), -1, int)
    for i, (_, _, m) in enumerate(parts): lab[m] = i
    img = np.zeros((CH, CW, 4), np.uint8)
    for y in range(CH):
        for x in range(CW):
            i = lab[y, x]
            if i < 0:
                if any(0 <= y + dy < CH and 0 <= x + dx < CW and lab[y + dy, x + dx] >= 0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    img[y, x] = OUTLINE + (255,)
                continue
            name, mk, _ = parts[i]; base, shd, hi, line = [hexc(c) for c in mats[mk]]
            c = base
            # rim light from the left, shadow on the right
            if x + 2 >= CW or lab[y, x + 2] != i: c = shd
            elif x - 1 >= 0 and lab[y, x - 1] != i and name not in ('face',): c = hi
            if name == 'face' and not back and y >= 39 + by: c = shd  # chin shadow
            if name == 'neck' and y <= 42 + by: c = shd
            if name in ('hair_front', 'hair_back', 'face') and mk == 'hair':
                r = math.hypot(x - 32, (y - 18 - by) * 1.1)
                if 11 <= r <= 12.5 and x < 32 and y < 18 + by: c = hi
                if x in (30, 31) and 3 + by <= y <= 8 + by and not back: c = shd  # parting
                if (x * 3 + y) % 11 == 0 and y > 24 + by: c = shd  # strand texture
            # inner line where this part overlaps a lower part of another material
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < CH and 0 <= xx < CW:
                    j = lab[yy, xx]
                    if 0 <= j < i and parts[j][1] != mk:
                        c = line; break
            # outfit patterns
            if mk == 'top':
                if o['kind'] == 'shirt' and x % 3 == 0 and c in (base, hi): c = tuple(min(255, v + 40) for v in c)
                if o['kind'] == 'hoodie' and name == 'torso' and y >= hem - 2 + by: c = shd
                if o['kind'] == 'hoodie' and name == 'arms' and math.hypot(x - P['lh'][0], y - P['lh'][1]) < 7 and math.hypot(x - P['lh'][0], y - P['lh'][1]) > 5: c = shd
            img[y, x] = c + (255,)

    def px(x, y, col, on=None):
        y += by
        if 0 <= x < CW and 0 <= y < CH and (on is None or (lab[y, x] >= 0 and parts[lab[y, x]][0] in on)):
            img[y, x] = hexc(col) + (255,)
    CL = ('torso', 'arms')

    if o['kind'] == 'hoodie':
        for (x, y) in [(29, 45), (30, 45), (31, 45), (32, 45), (33, 45), (34, 45), (35, 45), (30, 46), (31, 46), (32, 46), (33, 46), (34, 46), (31, 47), (32, 47), (33, 47)]:
            px(x, y, o['accent'] if not back else o['top'][1], CL)
        if not back:
            for x in range(23, 42): px(x, 44, o['top'][2], CL)
            for x in (25, 39): [px(x, y, o['top'][1], CL) for y in range(48, 58)]
        if not back: px(25, 58, o['top'][3]); px(39, 58, o['top'][3])
    if o['kind'] == 'shirt':
        if not back:
            for (x, y) in [(27, 44), (28, 44), (29, 44), (28, 45), (29, 45), (30, 45), (29, 46), (30, 46), (31, 47),
                           (37, 44), (36, 44), (35, 44), (36, 45), (35, 45), (34, 45), (35, 46), (34, 46), (33, 47)]:
                px(x, y, o['accent'])
            for y in range(50, 80, 7): px(32, y, '#dfe8f8')
            for x in range(32, 33): [px(x, y, o['top'][1]) for y in range(48, 80) if (y - 50) % 7]
        for (fx, fy) in [(24, 52), (38, 60), (28, 69), (41, 50), (21, 62), (45, 70)]:
            px(fx, fy, '#e8c846', CL); px(fx + 1, fy, '#e8c846', CL); px(fx, fy + 1, '#2e3f66', CL)
    if o['kind'] == 'tee' and not back:
        for x in range(28, 37): px(x, 44, o['top'][2])

    if not back:
        F = '#1b1418'; W = '#f4f6fa'; B = '#6f93b8'; Bd = '#4a6a8e'; brow = '#3a2722'; s = '#dca085'; c = '#ec9f90'
        M = '#c97a76'; m = '#a86262'
        brows = {'usmev': [(24, 21), (25, 20), (26, 20), (27, 20), (28, 20), (36, 20), (37, 20), (38, 20), (39, 20), (40, 21)],
                 'neutral': [(24, 21), (25, 20), (26, 20), (27, 20), (28, 21), (36, 21), (37, 20), (38, 20), (39, 20), (40, 21)],
                 'smutek': [(24, 21), (25, 21), (26, 21), (27, 20), (28, 19), (36, 19), (37, 20), (38, 21), (39, 21), (40, 21)],
                 'mrk': None, 'prekvapeni': [(24, 20), (25, 19), (26, 19), (27, 19), (28, 19), (36, 19), (37, 19), (38, 19), (39, 19), (40, 20)]}
        for p in (brows[expr] or brows['usmev']): px(*p, brow)
        for ex in (25, 36):
            if expr == 'mrk':
                for x in range(ex, ex + 4): px(x, 25, F)
                px(ex - 1, 24, F) if ex == 25 else px(ex + 4, 24, F)
                continue
            if expr == 'usmev':
                for x in range(ex, ex + 4): px(x, 24, F)
                px(ex, 25, W); px(ex + 1, 25, B); px(ex + 2, 25, F); px(ex + 3, 25, W)
                for x in range(ex, ex + 4): px(x, 26, s)  # smiling lower lid
            else:
                top = 23 if expr != 'prekvapeni' else 22
                for x in range(ex, ex + 4): px(x, top, F)
                px(ex - 1, top + 1, F) if ex == 25 else px(ex + 4, top + 1, F)
                for y in range(top + 1, 26):
                    px(ex, y, W); px(ex + 1, y, B); px(ex + 2, y, Bd if y > top + 1 else F); px(ex + 3, y, W)
                px(ex + 1, top + 1, '#ffffff')
                px(ex + 1, 26, s); px(ex + 2, 26, s)
        # nose + cheeks
        px(32, 28, s); px(32, 29, s); px(31, 31, s); px(33, 31, s)
        for x, y in [(23, 29), (24, 29), (25, 29), (24, 30), (39, 29), (40, 29), (41, 29), (40, 30)]: px(x, y, c)
        if expr == 'usmev':
            for p in [(28, 33), (36, 33)]: px(*p, m)
            for x in range(29, 36): px(x, 34, M)
            for x in range(30, 35): px(x, 35, '#e3a39a')
        elif expr == 'smutek':
            for x in range(30, 35): px(x, 34, M)
            px(29, 35, m); px(35, 35, m)
        elif expr == 'prekvapeni':
            px(31, 34, m); px(32, 34, m); px(33, 34, m); px(31, 35, M); px(32, 35, '#6b3838'); px(33, 35, M); px(32, 36, M)
        else:
            for x in range(29, 36): px(x, 34, M)
            for x in range(30, 35): px(x, 35, '#e3a39a')
        px(43, 33, '#d8c48a')  # small earring (photo 1/3)

    im = Image.fromarray(img, 'RGBA')
    if tint:
        r, g, b, a = im.split()
        im = Image.merge('RGBA', [ch.point(lambda v, t=t: int(v * t)) for ch, t in zip((r, g, b), tint)] + [a])
    return im


# ---------- scenes 320x224, same pixel density as the sprite ----------
SW, SH = 320, 224
K = 2
class D2:
    """draws 160x112 layouts at full 320x224 resolution so edges stay 1 px."""
    def __init__(s, im): s.d = ImageDraw.Draw(im); s.im = im
    def rect(s, x0, y0, x1, y1, c): s.d.rectangle([x0 * K, y0 * K, x1 * K - 1, y1 * K - 1], fill=c)
    def ell(s, b, c): s.d.ellipse([v * K for v in b], fill=c)
    def poly(s, pts, c): s.d.polygon([(x * K, y * K) for x, y in pts], fill=c)


def glow(im, pts, col, a):
    ov = im.copy(); ImageDraw.Draw(ov).polygon([(x * K, y * K) for x, y in pts], fill=col)
    return Image.blend(im, ov, a)


def sc_pracovna():
    im = Image.new('RGB', (SW, SH), (196, 120, 110)); d = D2(im)
    d.rect(0, 84, 160, 112, (150, 104, 70))
    for i in range(0, 160, 8): d.rect(i, 84, i + 0.5, 112, (132, 90, 60))
    d.rect(6, 10, 70, 84, (176, 130, 84))
    for sy in (10, 34, 58, 82): d.rect(6, sy, 70, sy + 2.5, (140, 98, 60))
    for i, c in enumerate([(90, 170, 200), (235, 232, 222), (235, 232, 222), (60, 80, 170), (235, 232, 222)]):
        d.rect(10 + i * 9, 14, 17 + i * 9, 34, c); d.ell([11.5 + i * 9, 22, 15.5 + i * 9, 26], (60, 50, 50))
        d.rect(11 + i * 9, 28, 16 + i * 9, 31, (250, 250, 250))
    d.rect(10, 40, 46, 58, (40, 60, 160)); d.rect(48, 44, 66, 58, (200, 70, 60))
    d.rect(96, 66, 156, 71, (120, 84, 56)); d.rect(100, 71, 104, 96, (100, 70, 46)); d.rect(148, 71, 152, 96, (100, 70, 46))
    d.rect(138.5, 46, 140, 66, (190, 190, 196)); d.ell([132, 63, 146, 67], (190, 190, 196))
    d.poly([(128, 46), (146, 40), (148, 48), (132, 54)], (30, 160, 100)); d.poly([(134, 44), (144, 41), (145, 43), (135, 46)], (110, 220, 160))
    return glow(im, [(130, 54), (146, 48), (158, 84), (114, 84)], (255, 240, 170), 0.33), None


def sc_park():
    im = Image.new('RGB', (SW, SH), (150, 200, 235)); d = D2(im)
    d.rect(0, 30, 160, 38, (175, 215, 240)); d.rect(0, 70, 160, 112, (110, 170, 90)); d.rect(0, 92, 160, 106, (205, 185, 140))
    for tx in (14, 58, 120, 148):
        d.rect(tx - 2, 44, tx + 2, 74, (110, 76, 50)); d.ell([tx - 14, 22, tx + 14, 52], (70, 140, 70))
        d.ell([tx - 9, 25, tx + 3, 37], (95, 165, 85)); d.ell([tx - 2, 40, tx + 12, 50], (58, 120, 60))
    random.seed(3)
    for _ in range(90):
        x, y = random.randrange(SW), random.randrange(146, 182)
        im.putpixel((x, y), random.choice([(240, 220, 80), (240, 240, 240), (90, 150, 80)]))
    d.rect(88, 64, 112, 67, (130, 90, 60)); d.rect(90, 67, 91.5, 73, (90, 60, 40)); d.rect(108.5, 67, 110, 73, (90, 60, 40))
    return im, None


def sc_kancelar():
    im = Image.new('RGB', (SW, SH), (214, 226, 222)); d = D2(im)
    d.rect(10, 6, 100, 80, (232, 242, 240))
    for y in range(8, 80, 3): d.rect(10, y, 100, y + 0.5, (190, 204, 200))
    d.rect(8, 4, 102, 6, (170, 180, 178)); d.rect(54.5, 6, 55.5, 80, (190, 204, 200))
    d.rect(0, 84, 160, 112, (120, 120, 128))
    d.rect(106, 64, 158, 69, (210, 210, 214)); d.rect(116, 40, 148, 62, (40, 44, 52)); d.rect(117.5, 41.5, 146.5, 60.5, (90, 140, 200))
    d.rect(120, 45, 136, 46, (230, 240, 250)); d.rect(120, 49, 142, 50, (180, 210, 240))
    d.rect(130, 62, 134, 64, (60, 60, 66)); d.rect(150, 55, 155, 64, (240, 240, 240))
    d.rect(140, 76, 150, 90, (180, 100, 70)); d.ell([136, 62, 154, 80], (70, 140, 80)); d.ell([139, 64, 147, 72], (95, 165, 95))
    return im, (1.0, 1.02, 1.04)


def sc_dest():
    im = Image.new('RGB', (SW, SH), (52, 58, 78)); d = D2(im)
    for bx, bw, bh in [(0, 30, 60), (32, 26, 78), (60, 34, 50), (98, 28, 70), (128, 32, 58)]:
        d.rect(bx, 88 - bh, bx + bw, 88, (36, 40, 58))
        for wy in range(92 - bh, 82, 8):
            for wx in range(bx + 4, bx + bw - 4, 7):
                if (wx * 7 + wy) % 5: d.rect(wx, wy, wx + 3, wy + 4, (230, 190, 100))
    d.rect(0, 88, 160, 112, (40, 44, 58))
    for x in range(0, 160, 3): d.rect(x, 96, x + 1.5, 96.5, (70, 76, 96))
    d.rect(124, 40, 125.5, 88, (30, 30, 36)); d.ell([118, 34, 132, 44], (255, 220, 140))
    im = glow(im, [(122, 44), (128, 44), (148, 104), (102, 104)], (255, 220, 140), 0.2); d = D2(im)
    random.seed(7)
    for _ in range(260):
        x, y = random.randrange(SW), random.randrange(SH - 8)
        ImageDraw.Draw(im).line([x, y, x - 1, y + 6], fill=(120, 140, 180))
    return im, (0.78, 0.82, 1.0)


def sc_noc():
    im = Image.new('RGB', (SW, SH), (34, 36, 62)); d = D2(im)
    d.rect(0, 84, 160, 112, (28, 26, 40))
    d.rect(96, 14, 146, 60, (18, 22, 50)); d.rect(96, 14, 146, 15, (60, 60, 90)); d.rect(120.5, 14, 121.5, 60, (60, 60, 90))
    d.rect(96, 36.5, 146, 37.5, (60, 60, 90)); d.rect(96, 59, 146, 60, (60, 60, 90))
    d.ell([128, 20, 138, 30], (235, 232, 200))
    for s in [(204, 44), (220, 88), (280, 96), (208, 104), (250, 30)]: im.putpixel(s, (220, 220, 255))
    d.rect(4, 70, 70, 88, (70, 60, 110)); d.rect(4, 64, 22, 72, (200, 196, 220)); d.rect(24, 66, 70, 72, (90, 80, 140))
    return glow(im, [(96, 60), (146, 60), (172, 112), (78, 112)], (120, 130, 200), 0.16), (0.62, 0.66, 0.95)


def place(bg, spr, x, feet_y):
    bg = bg.copy(); d = ImageDraw.Draw(bg)
    gx = min(max(x + 32, 0), SW - 1)
    col = tuple(int(v * 0.68) for v in bg.getpixel((gx, min(feet_y + 1, SH - 1))))
    d.ellipse([x + 14, feet_y - 3, x + 50, feet_y + 3], fill=col)
    bg.paste(spr, (x, feet_y - 125), spr)
    return bg


def up(im, s): return im.resize((im.width * s, im.height * s), Image.NEAREST)


if __name__ == '__main__':
    import os; os.makedirs(OUT, exist_ok=True)
    # model sheet
    rows = [[build(o, e) for e in ('usmev', 'neutral', 'smutek', 'prekvapeni', 'mrk')] + [build(o, back=True), build(o, pose='mava')]
            for o in OUTFITS]
    sw = 4
    ms = Image.new('RGB', (7 * (CW * sw + 16) + 16, 3 * (CH * sw + 16) + 16), (236, 232, 224))
    for r, row in enumerate(rows):
        for c, s in enumerate(row):
            u = up(s, sw); ms.paste(u, (16 + c * (CW * sw + 16), 16 + r * (CH * sw + 16)), u)
    ms.save(OUT + "model-sheet-64.png")
    # face close-ups
    fc = Image.new('RGB', (5 * (48 * 8 + 16) + 16, 48 * 8 + 32), (236, 232, 224))
    for i, e in enumerate(('usmev', 'neutral', 'smutek', 'prekvapeni', 'mrk')):
        f = up(build('mikina', e).crop((8, 0, 56, 48)), 8); fc.paste(f, (16 + i * (48 * 8 + 16), 16), f)
    fc.save(OUT + "vyrazy-detail.png")
    # walk cycle strip
    ws = Image.new('RGB', (4 * (CW * 4 + 16) + 16, CH * 4 + 32), (236, 232, 224))
    for i, p in enumerate(('krokA', 'krokB', 'krokC', 'krokB')):
        u = up(build('kosile', pose=p), 4); ws.paste(u, (16 + i * (CW * 4 + 16), 16), u)
    ws.save(OUT + "chuze-faze.png")
    # scenes
    S = [(sc_pracovna, dict(outfit='mikina', expr='usmev'), 150, 184),
         (sc_park, dict(outfit='kosile', expr='usmev', pose='mava'), 120, 200),
         (sc_kancelar, dict(outfit='kosile', expr='neutral'), 120, 196),
         (sc_dest, dict(outfit='mikina', expr='smutek'), 170, 204),
         (sc_noc, dict(outfit='cerne', expr='prekvapeni'), 150, 200),
         (sc_noc, dict(outfit='cerne', back=True), 150, 200)]
    tiles = []
    for fn, kw, x, fy in S:
        bg, t = fn(); tiles.append(up(place(bg, build(tint=t, **kw), x, fy), 2))
    tw, th = tiles[0].size
    sheet = Image.new('RGB', (3 * tw + 64, 2 * th + 48), (20, 20, 24))
    for i, t in enumerate(tiles): sheet.paste(t, (16 + (i % 3) * (tw + 16), 16 + (i // 3) * (th + 16)))
    sheet.save(OUT + "sceny-64.png")
    tiles[0].save(OUT + "scena-pracovna.png"); tiles[1].save(OUT + "scena-park.png")
    # walking gif
    bg, _ = sc_park(); fr = []
    cyc = [build('kosile', 'mrk' if i == 9 else 'usmev', p) for i, p in enumerate(['krokA', 'krokB', 'krokC', 'krokB'] * 3)]
    for t in range(48):
        spr = cyc[t % 4] if t not in (21,) else build('kosile', 'mrk', 'krokB')
        fr.append(up(place(bg, spr, -60 + t * 8, 200), 2).convert('P', palette=Image.ADAPTIVE))
    fr[0].save(OUT + "chuze-park-64.gif", save_all=True, append_images=fr[1:], duration=120, loop=0)
    print('ok')
