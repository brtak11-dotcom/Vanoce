"""v2: prettier 64x128 character model (long wavy hair, detailed eyes, fuller lips, new outfits).
Same part-based approach as v1: every pose/outfit/scene reuses one model, so continuity holds."""
import math, os
import numpy as np
from PIL import Image, ImageDraw
from hd import (sc_pracovna, sc_park, sc_kancelar, sc_dest, sc_noc, up, hexc, thick, SW, SH)

OUT = "/mnt/project-files/pixel-postava/v3/"
CW, CH = 64, 128
OUTLINE = hexc('#22161a')

MAT = {
    'hair':  ('#3d2820', '#25160f', '#6e4a36', '#140b08'),
    'skin':  ('#f2c6ae', '#db9e86', '#fbe0cf', '#a8664f'),
    'shoe':  ('#f1efea', '#c9c5bd', '#ffffff', '#6b665e'),
}
OUTFITS = {
    'pruhy':  {'top': ('#f0ebe0', '#cfc8ba', '#fffdf6', '#6b6559'), 'pants': ('#2a2a30', '#1b1b20', '#3d3d46', '#0c0c10'),
               'kind': 'stripes', 'sleeve': 0.45, 'hem': 68, 'shoe': ('#f1efea', '#c9c5bd', '#ffffff', '#6b665e')},
    'rolak':  {'top': ('#2b2a30', '#1b1a1f', '#44424c', '#0c0b0e'), 'pants': ('#3a4866', '#283350', '#50628a', '#151a28'),
               'kind': 'turtleneck', 'sleeve': 1.0, 'hem': 76, 'shoe': ('#3b2b26', '#2a1d19', '#5a443b', '#140d0b')},
    'svetr':  {'top': ('#ece6da', '#cdc5b6', '#fbf8f1', '#7a7264'), 'pants': ('#3a4866', '#283350', '#50628a', '#151a28'),
               'kind': 'knit', 'sleeve': 1.0, 'hem': 78, 'shoe': ('#c49a72', '#9c7654', '#dcb894', '#4a3322')},
    'mikina': {'top': ('#b8bcc0', '#959a9f', '#d3d6d9', '#5d6166'), 'pants': ('#3a4866', '#283350', '#50628a', '#151a28'),
               'kind': 'hoodie', 'sleeve': 1.0, 'hem': 78, 'shoe': ('#f1efea', '#c9c5bd', '#ffffff', '#6b665e')},
    'cyklo':  {'top': ('#f5e9eb', '#dcc6ca', '#ffffff', '#8a5a62'), 'pants': ('#27242c', '#18161c', '#3a3640', '#0b0a0d'),
               'kind': 'jersey', 'sleeve': 0.42, 'hem': 74, 'shorts': True, 'shoe': ('#1e1e22', '#121215', '#3a3a40', '#08080a')},
    'kosile': {'top': ('#6f8fca', '#5673aa', '#8eaadc', '#2e3f66'), 'pants': ('#3a4866', '#283350', '#50628a', '#151a28'),
               'kind': 'shirt', 'sleeve': 1.0, 'hem': 74, 'shoe': ('#3b2b26', '#2a1d19', '#5a443b', '#140d0b')},
}

POSES = {
    'stoji': dict(lf=(27, 121), rf=(37, 121), lh=(18, 80), rh=(46, 80), bob=0),
    'krokA': dict(lf=(26, 117), rf=(38, 121), lh=(19, 79), rh=(45, 81), bob=-1),
    'krokB': dict(lf=(27, 121), rf=(37, 121), lh=(18, 80), rh=(46, 80), bob=0),
    'krokC': dict(lf=(26, 121), rf=(38, 117), lh=(19, 81), rh=(45, 79), bob=-1),
    'mava':  dict(lf=(27, 121), rf=(37, 121), lh=(18, 80), rh=(55, 30), bob=0),
    'ukazuje': dict(lf=(27, 121), rf=(37, 121), lh=(18, 80), rh=(40, 50), bob=0),
}


def mask(fn):
    m = Image.new('L', (CW, CH), 0); fn(ImageDraw.Draw(m)); return np.array(m) > 127


def wavy_side(x0, y0, y1, amp, out, phase=0.0):
    """points down one side of a wavy lock; `out` widens it below the shoulders."""
    pts = []
    for y in range(y0, y1 + 1, 2):
        spread = out * max(0, (y - 44) / 30) if y > 44 else 0
        pts.append((x0 + amp * math.sin(y / 4.2 + phase) + spread, y))
    return pts


def build(outfit='svetr', expr='usmev', pose='stoji', back=False, tint=None):
    o = OUTFITS[outfit]; P = POSES[pose]; by = P['bob']
    mats = dict(MAT); mats['top'] = o['top']; mats['pants'] = o['pants']; mats['shoe'] = o['shoe']
    parts = []
    sh_l, sh_r = (21, 48 + by), (43, 48 + by)
    hair_end = 78 + by

    def hb(d):
        d.ellipse([14, 2 + by, 50, 36 + by], fill=255)
        left = wavy_side(15, 16 + by, hair_end, 0.8, -1)
        right = wavy_side(49, 16 + by, hair_end, 0.8, 1, 1.5)
        tips = [(right[-1][0] - 3, hair_end + 2), (40, hair_end - 1), (36, hair_end + 2), (32, hair_end), (28, hair_end + 2),
                (24, hair_end - 1), (left[-1][0] + 3, hair_end + 2)]
        d.polygon(left + tips[::-1][::-1] if False else right + tips + left[::-1], fill=255)
    parts.append(('hair_back', 'hair', mask(hb)))

    def legs(d):
        d.rectangle([22, 70 + by, 42, 80 + by], fill=255)
        thick(d, (27, 80 + by), P['lf'], 9, 6); thick(d, (37, 80 + by), P['rf'], 9, 6)
    parts.append(('legs', 'pants', mask(legs)))
    parts.append(('shoes', 'shoe', mask(lambda d: [d.ellipse([f[0] - 5, f[1] - 2, f[0] + 5, f[1] + 4], fill=255) for f in (P['lf'], P['rf'])])))
    hem = o['hem']
    if o['kind'] == 'stripes':  # crop top shows a strip of tummy
        parts.append(('belly', 'skin', mask(lambda d: d.rectangle([23, hem - 2 + by, 41, hem + 3 + by], fill=255))))
    parts.append(('torso', 'top', mask(lambda d: d.polygon(
        [(23, 44 + by), (41, 44 + by), (45, 48 + by), (44, 58 + by), (42, 66 + by), (43, hem - 3 + by), (41, hem + by),
         (23, hem + by), (21, hem - 3 + by), (22, 66 + by), (20, 58 + by), (19, 48 + by)], fill=255))))
    neck_top = 36
    parts.append(('neck', 'skin', mask(lambda d: d.rectangle([29, neck_top + by, 35, 46 + by], fill=255))))
    if o['kind'] == 'turtleneck':
        parts.append(('collar', 'top', mask(lambda d: d.rounded_rectangle([26, 39 + by, 38, 47 + by], 2, fill=255))))
    parts.append(('face', 'hair' if back else 'skin', mask(lambda d: (
        d.ellipse([21, 9 + by, 43, 37 + by], fill=255),
        d.polygon([(21, 24 + by), (43, 24 + by), (42, 31 + by), (40, 36 + by), (37, 40 + by), (34, 42 + by), (30, 42 + by), (27, 40 + by), (24, 36 + by), (22, 31 + by)], fill=255)))))

    def seg(h, s, frac):
        dx, dy = h[0] - s[0], h[1] - s[1]; L = math.hypot(dx, dy)
        return (s[0] + dx * frac, s[1] + dy * frac), (h[0] - dx / L * 4, h[1] - dy / L * 4)
    def forearms(d):
        for s, h in ((sh_l, P['lh']), (sh_r, P['rh'])):
            thick(d, s, h, 7, 5); d.ellipse([h[0] - 3, h[1] - 3, h[0] + 3, h[1] + 3], fill=255)
    parts.append(('hands', 'skin', mask(forearms)))
    def sleeves(d):
        for s, h in ((sh_l, P['lh']), (sh_r, P['rh'])):
            m, e = seg(h, s, o['sleeve'])
            end = m if o['sleeve'] < 1 else e
            thick(d, s, end, 9, 8 if o['sleeve'] < 1 else 6)
    parts.append(('arms', 'top', mask(sleeves)))

    if back:
        parts.append(('hair_front', 'hair', mask(lambda d: d.polygon(
            [(16, 14 + by)] + wavy_side(15, 16 + by, hair_end, 1.2, -3)[1:] + [(32, hair_end + 1)]
            + wavy_side(49, 16 + by, hair_end, 1.2, 3, 1.5)[::-1][:-1] + [(48, 14 + by)], fill=255))))
    else:
        def hf(d):
            # crown with a centre part
            d.polygon([(18, 18 + by), (20, 12 + by), (25, 8 + by), (31, 7 + by), (33, 7 + by), (39, 8 + by), (44, 12 + by), (46, 18 + by),
                       (48, 9 + by), (42, 3 + by), (32, 1 + by), (22, 3 + by), (16, 9 + by)], fill=255)
            # left lock: frames the face, then waves over the shoulder to the chest
            def lock(xin0, xin1, xo0, xo1, end, ph):
                inner, outer = [], []
                for y in range(12 + by, end + 1, 2):
                    t = min(1, max(0, (y - 38 - by) / 16))
                    wv = 0.9 * math.sin(y / 5.0 + ph) * (t > 0)
                    inner.append((xin0 + (xin1 - xin0) * t + wv, y)); outer.append((xo0 + (xo1 - xo0) * t + wv, y))
                return inner, outer
            inner, outer = lock(21, 27, 15, 21, hair_end, 0.3)
            d.polygon(inner + [(23, hair_end + 2)] + outer[::-1], fill=255)
            inner, outer = lock(43, 37, 49, 43, hair_end - 3, 2.0)
            d.polygon(inner + [(41, hair_end - 1)] + outer[::-1], fill=255)
        parts.append(('hair_front', 'hair', mask(hf)))

    lab = np.full((CH, CW), -1, int)
    for i, (_, _, m) in enumerate(parts): lab[m] = i
    names = [p[0] for p in parts]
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
            if x + 2 >= CW or lab[y, x + 2] != i: c = shd
            elif x - 1 >= 0 and lab[y, x - 1] != i and name != 'face': c = hi
            if name == 'face' and not back and (y >= 40 + by or (y >= 33 + by and (lab[y, x + 2] != i if x + 2 < CW else True))): c = shd
            if name == 'neck' and y <= 42 + by: c = shd
            if mk == 'hair':
                w = x + 1.4 * math.sin(y / 6.0 + (0 if x < 32 else 1.5))
                k = int(math.floor(w / 2)) % 4
                if c == base and k == 0: c = shd
                elif c == base and k == 2 and (y // 5) % 2 == 0 and y > 14 + by: c = hi
                if y > 62 + by and c == base: c = hexc('#58392a')  # lighter ends (photo 5)
                r = math.hypot(x - 32, (y - 19 - by) * 1.1)
                if 12 <= r <= 13.6 and y < 15 + by and abs(x - 32) > 2: c = hexc('#8a5c42')  # crown sheen
                if x in (31, 32) and 2 + by <= y <= 8 + by and not back: c = shd  # centre part
            # cast shadow of the hair onto clothes/neck
            if name in ('torso', 'arms', 'neck', 'collar', 'belly') and any(
                    0 <= x + dx < CW and lab[y, x + dx] >= 0 and parts[lab[y, x + dx]][0] == 'hair_front' for dx in (-2, -1, 1, 2)):
                c = shd
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < CH and 0 <= xx < CW:
                    j = lab[yy, xx]
                    if 0 <= j < i and parts[j][1] != mk:
                        c = line; break
            if mk == 'top' and c in (base, hi, shd):
                kind = o['kind']
                if kind == 'stripes' and (y - by) % 4 in (0, 1):
                    c = hexc('#1e1e24') if c != shd else hexc('#141418')
                if kind == 'knit' and x % 2 == 0: c = tuple(max(0, v - 14) for v in c)
                if kind == 'turtleneck' and name == 'collar' and (y - by) % 2 == 0: c = shd
                if kind == 'jersey':
                    n = math.sin(x * 0.55 + y * 0.31) + math.sin(y * 0.42 - x * 0.23 + 1.3) + 0.6 * math.sin(x * 1.3 - y * 0.9)
                    if n > 0.9: c = hexc('#e8838f') if c != shd else hexc('#c96a76')
                    elif n > 0.4: c = hexc('#f2b3ba') if c != shd else hexc('#d6979f')
                    if name == 'torso' and x == 32 and y > 44 + by: c = hexc('#7a6e72')
                if kind == 'shirt' and x % 3 == 0: c = tuple(min(255, v + 40) for v in c)
                if kind == 'hoodie' and name == 'torso' and y >= hem - 2 + by: c = shd
                if kind in ('knit', 'hoodie') and name == 'torso' and y >= hem - 2 + by: c = shd
            if mk == 'pants' and o.get('shorts') and y > 98 + by:  # bare calves below cycling shorts
                sb, ss, sh2, sl = [hexc(v) for v in MAT['skin']]
                c = {base: sb, shd: ss, hi: sh2, line: sl}.get(c, sb)
                if y == 99 + by: c = sl
            if mk == 'shoe' and o['kind'] == 'jersey' and y >= max(P['lf'][1], P['rf'][1]) + 2: c = hexc('#f2f2f2')  # white sole
            if mk == 'pants' and o['kind'] == 'stripes' and (x + y) % 4 == 0 and (y // 2) % 2 == 0:
                c = hexc('#55555f')  # little diamond print (photo 3)
            img[y, x] = c + (255,)

    def px(x, y, col, on=None):
        y += by
        if 0 <= x < CW and 0 <= y < CH and (on is None or (lab[y, x] >= 0 and names[lab[y, x]] in on)):
            img[y, x] = hexc(col) + (255,)
    CL = ('torso', 'arms')
    k = o['kind']
    if not back:
        if k == 'hoodie':
            for x in range(24, 41): px(x, 44, o['top'][2], CL)
            for x in (26, 38): [px(x, y, o['top'][1], CL) for y in range(48, 58)]
        if k == 'knit':  # V-neck
            for i in range(5): px(29 + i, 45 + i // 2, o['top'][3], CL); px(35 - i, 45 + i // 2, o['top'][3], CL)
            for (x, y) in [(30, 45), (31, 45), (32, 45), (33, 45), (34, 45), (31, 46), (32, 46), (33, 46), (32, 47)]: px(x, y, MAT['skin'][0], CL)
        if k == 'shirt':
            for (x, y) in [(27, 44), (28, 44), (29, 44), (28, 45), (29, 45), (30, 45), (29, 46), (30, 46), (31, 47),
                           (37, 44), (36, 44), (35, 44), (36, 45), (35, 45), (34, 45), (35, 46), (34, 46), (33, 47)]:
                px(x, y, '#e3ebf7', CL)
            for y in range(50, 80, 7): px(32, y, '#dfe8f8', CL)
        if k == 'stripes':
            for x in range(28, 37): px(x, 44, '#1e1e24', CL)
            px(30, 81, '#e9e2d4'); px(30, 82, '#e9e2d4'); px(34, 81, '#e9e2d4'); px(34, 82, '#e9e2d4'); px(30, 83, '#e9e2d4')  # drawstring
    if k == 'shirt':
        for (fx, fy) in [(24, 52), (38, 60), (28, 69), (41, 50), (45, 70)]:
            px(fx, fy, '#e8c846', CL); px(fx + 1, fy, '#e8c846', CL)
    # bracelet on the left wrist (photo 2)
    lh, sl = P['lh'], sh_l
    dx, dy = lh[0] - sl[0], lh[1] - sl[1]; L = math.hypot(dx, dy)
    bx, byy = int(round(lh[0] - dx / L * 6)), int(round(lh[1] - dy / L * 6))
    for t in (-2, -1, 0, 1, 2):
        yy, xx = byy, bx + t
        if 0 <= xx < CW and lab[yy, xx] >= 0 and names[lab[yy, xx]] == 'hands': img[yy, xx] = hexc('#f0d9c9' if t % 2 else '#e8b8b0') + (255,)

    if not back:
        Ln = '#1a1014'; W = '#eef0f3'; I1 = '#aac6dc'; I2 = '#7d9dbd'; Rg = '#4f6a88'; Pp = '#1f2433'; brow = '#2e1d17'
        s = '#d99c84'; s2 = '#e8b49c'; fr = '#e2ae94'; bl = '#eea595'; U = '#cf8a86'; Lw = '#e4a49d'; Lh = '#f4c2b8'; LL = '#a8625f'
        # straight, thick brows that sit close to the eyes; the shape carries the expression
        shapes = {'neutral': (0, 0, 0), 'usmev': (0, 0, 0), 'zamracena': (1, 0, -1), 'smutek': (-1, 0, 1),
                  'prekvapeni': (-1, -1, -1), 'pusa': (0, 0, 0)}
        i0, m0, o0 = shapes[expr]
        for side in (-1, 1):
            xs = range(23, 30) if side < 0 else range(35, 42)
            for k, x in enumerate(xs):
                t = k if side < 0 else 6 - k          # 0 = outer end, 6 = inner end
                dy = o0 if t < 2 else (m0 if t < 5 else i0)
                if t == 0: dy += 1                     # tail tapers down
                y = 20 + dy
                px(x, y, brow)
                if t >= 3: px(x, y + 1, '#4a3128')    # fuller at the inner end
        closed = expr == 'pusa'
        for side, ex in ((-1, 24), (1, 35)):
            outer = ex - 1 if side < 0 else ex + 6
            inner = ex + 6 if side < 0 else ex - 1
            top = 23 if expr != 'prekvapeni' else 22
            if closed:
                for x in range(ex, ex + 6): px(x, 25, Ln)
                px(outer, 24, Ln)
                continue
            # heavy upper lid, almond shape, big light iris with a dark ring
            for x in range(ex, ex + 6): px(x, top, Ln)
            px(outer, top + 1, Ln); px(outer + side, top, Ln)       # outer lash flick
            px(inner, top + 1, s)                                   # inner corner
            lid = '#c98d78'
            for x in range(ex + 1, ex + 5): px(x, top - 1, s2)      # soft crease
            r1, r2 = top + 1, top + 2
            px(ex, r1, W); px(ex, r2, W); px(ex + 5, r1, W); px(ex + 5, r2, s)
            px(ex + 1, r1, Rg); px(ex + 2, r1, Pp); px(ex + 3, r1, Pp); px(ex + 4, r1, Rg)
            px(ex + 1, r2, I2); px(ex + 2, r2, I1); px(ex + 3, r2, I1); px(ex + 4, r2, I2)
            px(ex + 2, r1, '#ffffff')                               # catch-light
            if expr == 'usmev':
                for x in range(ex + 1, ex + 5): px(x, r2 + 1, s)    # cheeks push the lower lid up
                px(ex + 1, r2, s); px(ex + 4, r2, s)
            else:
                px(ex + 1, r2 + 1, Rg); px(ex + 2, r2 + 1, I2); px(ex + 3, r2 + 1, I2); px(ex + 4, r2 + 1, Rg)
                for x in range(ex + 1, ex + 5): px(x, r2 + 2, s2)   # lower lid
            if expr == 'zamracena':
                for x in range(ex, ex + 6): px(x, r1, Ln if x in (ex, ex + 5) else (Rg if x in (ex + 1, ex + 4) else Pp))
        # long straight nose with a rounded tip (light from the left)
        for y in range(24, 30): px(33, y, s2)
        px(33, 30, s); px(30, 31, s2); px(31, 31, '#fde6d6'); px(32, 30, '#fde6d6')
        px(30, 32, s); px(34, 32, s); px(31, 33, s2); px(32, 33, s); px(33, 33, s2)
        # freckles + soft cheekbone blush
        for (x, y) in [(28, 29), (30, 27), (35, 27), (37, 29), (26, 28)]: px(x, y, fr)
        for (x, y) in [(23, 30), (24, 30), (25, 30), (24, 31), (39, 30), (40, 30), (41, 30), (40, 31)]: px(x, y, bl)
        # full lips with a cupid's bow, mouth close under the nose
        if expr == 'usmev':
            px(28, 34, LL); px(36, 34, LL)
            for x in range(29, 36): px(x, 35, LL)
            for x in range(30, 35): px(x, 36, Lw)
            px(31, 36, Lh); px(32, 36, Lh)
            for x in range(30, 35): px(x, 37, '#e8b09f')
        elif expr == 'pusa':
            for (x, y) in [(31, 34), (32, 34), (33, 34), (30, 35), (34, 35), (30, 36), (34, 36), (31, 37), (32, 37), (33, 37)]: px(x, y, U)
            px(31, 35, Lw); px(32, 35, LL); px(33, 35, Lw); px(31, 36, Lh); px(32, 36, LL); px(33, 36, Lw)
        elif expr == 'prekvapeni':
            for (x, y) in [(31, 34), (32, 34), (33, 34), (30, 35), (34, 35), (30, 36), (34, 36), (31, 37), (32, 37), (33, 37)]: px(x, y, U)
            for (x, y) in [(31, 35), (32, 35), (33, 35), (31, 36), (32, 36), (33, 36)]: px(x, y, '#5e3030')
        else:
            sad = expr in ('smutek', 'zamracena')
            for (x, y) in [(30, 34), (31, 34), (33, 34), (34, 34)]: px(x, y, U)   # upper lip, bow dip at x=32
            px(32, 34, '#d9978d')
            for x in range(29, 36): px(x, 35, LL)                                  # lip line
            for x in range(29, 36): px(x, 36, Lw)                                  # full lower lip
            px(31, 36, Lh); px(32, 36, Lh)
            for x in range(30, 35): px(x, 37, '#e8b09f')                           # lower-lip shadow
            if sad: px(29, 36, LL); px(35, 36, LL)
        px(43, 33, '#e6d39a')  # earring

    im = Image.fromarray(img, 'RGBA')
    if tint:
        r, g, bch, a = im.split()
        im = Image.merge('RGBA', [ch.point(lambda v, t=t: int(v * t)) for ch, t in zip((r, g, bch), tint)] + [a])
    return im


def place(bg, spr, x, feet_y):
    bg = bg.copy(); d = ImageDraw.Draw(bg)
    gx = min(max(x + 32, 0), SW - 1)
    col = tuple(int(v * 0.68) for v in bg.getpixel((gx, min(feet_y + 1, SH - 1))))
    d.ellipse([x + 16, feet_y - 3, x + 48, feet_y + 3], fill=col)
    bg.paste(spr, (x, feet_y - 125), spr)
    return bg


def portrait(outfit, expr, size=48):
    return build(outfit, expr).crop((8, 0, 56, 48))


def dialog(bg, spr_kw, x, fy, text_lines, tint=None):
    """scene + RPG-style dialogue box with the face portrait from the very same model."""
    im = place(bg, build(tint=tint, **spr_kw), x, fy)
    d = ImageDraw.Draw(im)
    d.rectangle([6, 160, SW - 7, SH - 7], fill=(24, 22, 34)); d.rectangle([6, 160, SW - 7, SH - 7], outline=(236, 226, 206))
    d.rectangle([8, 162, SW - 9, SH - 9], outline=(110, 96, 120))
    p = portrait(spr_kw.get('outfit', 'svetr'), spr_kw.get('expr', 'usmev'))
    d.rectangle([12, 166, 12 + 49, 166 + 49], fill=(60, 50, 74))
    im.paste(p, (13, 167), p)
    for i, t in enumerate(text_lines): d.text((70, 170 + i * 12), t, fill=(240, 236, 226))
    return im


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    outfits = list(OUTFITS)
    exprs = ['usmev', 'neutral', 'zamracena', 'smutek', 'prekvapeni', 'pusa']
    # model sheet: each outfit front, back, wave, point
    sw = 4
    cols = 4
    ms = Image.new('RGB', (len(outfits) * cols * (CW * sw) + 32, CH * sw + 32), (238, 233, 224))
    for oi, o in enumerate(outfits):
        for ci, s in enumerate([build(o), build(o, back=True), build(o, pose='mava'), build(o, 'zamracena', 'ukazuje')]):
            u = up(s, sw); ms.paste(u, (16 + (oi * cols + ci) * CW * sw, 16), u)
    ms = ms.resize((ms.width // 2, ms.height // 2), Image.NEAREST)
    ms.save(OUT + "model-sheet.png")
    # big front view
    hero = Image.new('RGB', (4 * CW * 6 + 80, CH * 6 + 32), (238, 233, 224))
    for i, o in enumerate(['cyklo', 'svetr', 'pruhy', 'rolak']):
        u = up(build(o), 6); hero.paste(u, (16 + i * (CW * 6 + 16), 16), u)
    hero.save(OUT + "postava-velka.png")
    # expressions
    fc = Image.new('RGB', (len(exprs) * (48 * 7 + 12) + 12, 48 * 7 + 24), (238, 233, 224))
    for i, e in enumerate(exprs):
        f = up(portrait('svetr', e), 7); fc.paste(f, (12 + i * (48 * 7 + 12), 12), f)
    fc.save(OUT + "vyrazy.png")
    # scenes
    S = [(sc_pracovna, dict(outfit='mikina', expr='usmev'), 150, 184),
         (sc_park, dict(outfit='cyklo', expr='usmev', pose='mava'), 120, 200),
         (sc_kancelar, dict(outfit='kosile', expr='zamracena', pose='ukazuje'), 120, 196),
         (sc_dest, dict(outfit='rolak', expr='smutek'), 170, 204),
         (sc_noc, dict(outfit='svetr', expr='prekvapeni'), 150, 200),
         (sc_noc, dict(outfit='svetr', back=True), 150, 200)]
    tiles = []
    for fn, kw, x, fy in S:
        bg, t = fn(); tiles.append(up(place(bg, build(tint=t, **kw), x, fy), 2))
    tw, th = tiles[0].size
    sheet = Image.new('RGB', (3 * tw + 64, 2 * th + 48), (20, 20, 24))
    for i, t in enumerate(tiles): sheet.paste(t, (16 + (i % 3) * (tw + 16), 16 + (i // 3) * (th + 16)))
    sheet.save(OUT + "sceny.png")
    bg, _ = sc_park()
    up(dialog(bg, dict(outfit='pruhy', expr='usmev'), 200, 150, ["Ahoj! Tohle je dialogove okno.", "Portret je vyrez ze stejneho modelu,", "takze sedi s postavou ve hre."]), 3).save(OUT + "dialog.png")
    # walk gif
    fr = []
    for t in range(48):
        p = ['krokA', 'krokB', 'krokC', 'krokB'][t % 4]
        fr.append(up(place(bg, build('cyklo', 'pusa' if t in (22, 23) else 'usmev', p), -60 + t * 8, 200), 2).convert('P', palette=Image.ADAPTIVE))
    fr[0].save(OUT + "chuze.gif", save_all=True, append_images=fr[1:], duration=120, loop=0)
    print('ok')
