"""v2: prettier 64x128 character model (long wavy hair, detailed eyes, fuller lips, new outfits).
Same part-based approach as v1: every pose/outfit/scene reuses one model, so continuity holds."""
import math, os
import numpy as np
from PIL import Image, ImageDraw
from hd import (sc_pracovna, sc_park, sc_kancelar, sc_dest, sc_noc, up, hexc, thick, SW, SH)

OUT = "/mnt/project-files/pixel-postava/v4/"
CW, CH = 64, 128
OUTLINE = hexc('#22161a')

MAT = {
    'hair':  ('#2c1e1a', '#1b1210', '#4a3630', '#0f0908'),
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
    'hlavni': {'top': ('#25232a', '#16151a', '#3a3740', '#08070a'), 'pants': ('#222026', '#141317', '#38353e', '#08070a'),
               'kind': 'croptop', 'sleeve': 0, 'hem': 66, 'bare_legs': True, 'white_sole': True,
               'shoe': ('#1e1e22', '#121215', '#3a3a40', '#08080a')},
    'cyklo':  {'top': ('#f5e9eb', '#dcc6ca', '#ffffff', '#8a5a62'), 'pants': ('#27242c', '#18161c', '#3a3640', '#0b0a0d'),
               'kind': 'jersey', 'sleeve': 0.42, 'hem': 74, 'shorts': True, 'white_sole': True, 'shoe': ('#1e1e22', '#121215', '#3a3a40', '#08080a')},
    'kosile': {'top': ('#6f8fca', '#5673aa', '#8eaadc', '#2e3f66'), 'pants': ('#3a4866', '#283350', '#50628a', '#151a28'),
               'kind': 'shirt', 'sleeve': 1.0, 'hem': 74, 'shoe': ('#3b2b26', '#2a1d19', '#5a443b', '#140d0b')},
}

POSES = {
    'stoji': dict(lf=(27, 121), rf=(37, 121), lh=(19, 81), rh=(45, 81), bob=0),
    'krokA': dict(lf=(26, 117), rf=(38, 121), lh=(20, 80), rh=(44, 82), bob=-1),
    'krokB': dict(lf=(27, 121), rf=(37, 121), lh=(19, 81), rh=(45, 81), bob=0),
    'krokC': dict(lf=(26, 121), rf=(38, 117), lh=(20, 82), rh=(44, 80), bob=-1),
    'mava':  dict(lf=(27, 121), rf=(37, 121), lh=(19, 81), rh=(56, 31), bob=0),
    'ukazuje': dict(lf=(27, 121), rf=(37, 121), lh=(19, 81), rh=(57, 60), bob=0),   # arm out to the side, pointing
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


def build(outfit='hlavni', expr='usmev', pose='stoji', back=False, tint=None):
    o = OUTFITS[outfit]; P = POSES[pose]; by = P['bob']
    mats = dict(MAT); mats['top'] = o['top']; mats['pants'] = o['pants']; mats['shoe'] = o['shoe']
    parts = []
    sh_l, sh_r = (21, 48 + by), (43, 48 + by)
    hair_end = 50 + by

    def hb(d):
        d.ellipse([18, 9 + by, 46, 38 + by], fill=255)
        left = wavy_side(19, 22 + by, hair_end, 0.0, 0)
        right = wavy_side(45, 22 + by, hair_end, 0.0, 0, 1.5)
        tips = [(right[-1][0] - 3, hair_end + 2), (40, hair_end - 1), (36, hair_end + 2), (32, hair_end), (28, hair_end + 2),
                (24, hair_end - 1), (left[-1][0] + 3, hair_end + 2)]
        d.polygon(left + tips[::-1][::-1] if False else right + tips + left[::-1], fill=255)
    parts.append(('hair_back', 'hair', mask(hb)))

    def knee(hx, f):
        """knee half way down; a lifted foot (walking) bends it up and slightly out."""
        lift = max(0, 121 - f[1])
        out = -1 if hx < 32 else 1
        return (hx + (f[0] - hx) * 0.5 + out * 0.4 * lift, 80 + by + (f[1] - 80 - by) * 0.5 - 0.3 * lift), out
    LEGS = [(27, P['lf']), (37, P['rf'])]
    def legs(d):
        d.rectangle([25, 70 + by, 39, 80 + by], fill=255) if o.get('bare_legs') else d.rectangle([22, 70 + by, 42, 80 + by], fill=255)
        for hx, f in LEGS:
            kn, out = knee(hx, f)
            thick(d, (hx, 80 + by), kn, 8 if o.get('bare_legs') else 9, 7)     # thigh
            thick(d, kn, f, 7, 5)                                              # shin
            d.ellipse([kn[0] - 3 + out * 0.6, kn[1] + 2, kn[0] + 3 + out * 0.6, kn[1] + 10], fill=255)   # calf
    parts.append(('legs', 'skin' if o.get('bare_legs') else 'pants', mask(legs)))
    parts.append(('shoes', 'shoe', mask(lambda d: [d.ellipse([f[0] - 5, f[1] - 2, f[0] + 5, f[1] + 4], fill=255) for f in (P['lf'], P['rf'])])))
    if o.get('bare_legs'):  # asymmetric wrap mini skirt (main outfit)
        parts.append(('skirt', 'pants', mask(lambda d: d.polygon([(25, 67 + by), (39, 67 + by), (41, 74 + by), (43, 86 + by), (41, 94 + by), (31, 89 + by), (22, 87 + by), (23, 74 + by)], fill=255))))
    hem = o['hem']
    if o['kind'] in ('stripes', 'croptop'):  # crop top shows a strip of tummy
        parts.append(('belly', 'skin', mask(lambda d: d.rectangle([25, hem - 2 + by, 39, hem + 3 + by], fill=255) if o['kind'] == 'croptop' else d.rectangle([23, hem - 2 + by, 41, hem + 3 + by], fill=255))))
    parts.append(('torso', 'top', mask(lambda d: d.polygon(
        [(23, 44 + by), (41, 44 + by), (45, 48 + by), (44, 54 + by), (41, 59 + by), (39, 63 + by), (39, hem - 2 + by), (39, hem + by),
         (25, hem + by), (25, hem - 2 + by), (25, 63 + by), (23, 59 + by), (20, 54 + by), (19, 48 + by)]
        if o['kind'] == 'croptop' else
        [(23, 44 + by), (41, 44 + by), (45, 48 + by), (44, 58 + by), (42, 66 + by), (43, hem - 3 + by), (41, hem + by),
         (23, hem + by), (21, hem - 3 + by), (22, 66 + by), (20, 58 + by), (19, 48 + by)], fill=255))))
    neck_top = 36
    parts.append(('neck', 'skin', mask(lambda d: d.rectangle([29, neck_top + by, 35, 46 + by], fill=255))))
    if o['kind'] == 'turtleneck':
        parts.append(('collar', 'top', mask(lambda d: d.rounded_rectangle([26, 39 + by, 38, 47 + by], 2, fill=255))))
    if o['kind'] == 'croptop':  # mock neck
        parts.append(('collar', 'top', mask(lambda d: d.rounded_rectangle([27, 41 + by, 37, 47 + by], 1, fill=255))))
    parts.append(('face', 'hair' if back else 'skin', mask(lambda d: (
        d.ellipse([22, 15 + by, 42, 37 + by], fill=255),
        d.polygon([(22, 27 + by), (42, 27 + by), (41, 33 + by), (39, 37 + by), (36, 40 + by), (34, 41 + by), (30, 41 + by), (28, 40 + by), (25, 37 + by), (23, 33 + by)], fill=255)))))

    def elbow(s, h):
        """two-part arm: the elbow sits a bit past half way and bends out (hanging) or down (raised)."""
        dx, dy = h[0] - s[0], h[1] - s[1]; L = math.hypot(dx, dy)
        n1, n2 = (-dy / L, dx / L), (dy / L, -dx / L)
        side = 1 if s[0] > 32 else -1
        if h[1] < s[1] - 8:                                       # waving: upper arm out to the side, forearm up
            return (h[0] - side * 1, s[1] - 4), (side * 0.7, 0.7)
        if abs(dy) > abs(dx): n, bend = (n1 if n1[0] * side > 0 else n2), 3.0
        else: n, bend = (n1 if n1[1] > 0 else n2), 4.0
        return (s[0] + dx * 0.47 + n[0] * bend, s[1] + dy * 0.47 + n[1] * bend), n
    ARMS = [((s[0], s[1] + 3), h) for s, h in ((sh_l, P['lh']), (sh_r, P['rh']))]
    def forearms(d):
        for s, h in ARMS:
            el, _ = elbow(s, h)
            thick(d, s, el, 6, 5); thick(d, el, h, 5, 4)
            d.ellipse([h[0] - 2.5, h[1] - 2.5, h[0] + 2.5, h[1] + 3.5], fill=255)
    parts.append(('hands', 'skin', mask(forearms)))
    def sleeves(d):
        for s, h in ARMS:
            el, _ = elbow(s, h)
            if o['sleeve'] < 1:                                   # short sleeve: part of the upper arm only
                f = min(1.0, o['sleeve'] / 0.47 * 0.75)
                thick(d, s, (s[0] + (el[0] - s[0]) * f, s[1] + (el[1] - s[1]) * f), 9, 8)
            else:
                dx, dy = h[0] - el[0], h[1] - el[1]; L = math.hypot(dx, dy)
                cuff = (h[0] - dx / L * 4, h[1] - dy / L * 4)
                thick(d, s, el, 8, 7); thick(d, el, cuff, 7, 6)
    if o['sleeve'] > 0: parts.append(('arms', 'top', mask(sleeves)))

    if back:
        parts.append(('hair_front', 'hair', mask(lambda d: d.polygon(
            [(20, 16 + by)] + wavy_side(19, 20 + by, hair_end, 0.0, 0)[1:] + [(32, hair_end + 1)]
            + wavy_side(45, 20 + by, hair_end, 0.0, 0)[::-1][:-1] + [(44, 16 + by)], fill=255))))
    else:
        def hf(d):
            # crown with a centre part
            d.polygon([(19, 24 + by), (21, 18 + by), (26, 15 + by), (31, 14 + by), (33, 14 + by), (38, 15 + by), (43, 18 + by), (45, 24 + by),
                       (46, 16 + by), (42, 10 + by), (32, 8 + by), (22, 10 + by), (18, 16 + by)], fill=255)
            # left lock: frames the face, then waves over the shoulder to the chest
            def lock(xin0, xin1, xo0, xo1, end, ph):
                inner, outer = [], []
                for y in range(16 + by, end + 1, 2):
                    t = min(1, max(0, (y - 42 - by) / 14))
                    wv = 0
                    inner.append((xin0 + (xin1 - xin0) * t + wv, y)); outer.append((xo0 + (xo1 - xo0) * t + wv, y))
                return inner, outer
            inner, outer = lock(22, 23, 18, 19, hair_end, 0.3)
            d.polygon(inner + [(24, hair_end + 1), (19, hair_end + 1)] + outer[::-1], fill=255)
            inner, outer = lock(42, 41, 46, 45, hair_end, 2.0)
            d.polygon(inner + [(40, hair_end + 1), (45, hair_end + 1)] + outer[::-1], fill=255)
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
                if False: pass  # lighter ends (photo 5)
                r = math.hypot(x - 32, (y - 25 - by) * 1.1)
                if 12 <= r <= 13.6 and y < 21 + by and abs(x - 32) > 2: c = hexc('#5c463e')  # crown sheen
                if x in (31, 32) and 8 + by <= y <= 14 + by and not back: c = shd  # centre part
            # cast shadow of the hair onto clothes/neck
            if name in ('torso', 'arms', 'neck', 'collar', 'belly') and any(
                    0 <= x + dx < CW and lab[y, x + dx] >= 0 and parts[lab[y, x + dx]][0] == 'hair_front' for dx in (-2, -1, 1, 2)):
                c = shd
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < CH and 0 <= xx < CW:
                    j = lab[yy, xx]
                    if 0 <= j < i and (parts[j][1] != mk or (name == 'arms' and parts[j][0] == 'torso')):
                        c = line; break
            if mk == 'top' and c in (base, hi, shd):
                kind = o['kind']
                if kind == 'stripes' and (y - by) % 4 in (0, 1):
                    c = hexc('#1e1e24') if c != shd else hexc('#141418')
                if kind == 'croptop' and x % 2 == 0: c = tuple(max(0, v - 10) for v in c)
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
            if mk == 'shoe' and o.get('white_sole') and y >= max(P['lf'][1], P['rf'][1]) + 2: c = hexc('#f2f2f2')  # white sole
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
    # elbows: crease on the inner side, light on the outer point
    for s0, h0 in ARMS:
        el, n = elbow(s0, h0)
        for k, sgn in ((-1, -1), (1, 1)):
            x, y = int(round(el[0] - n[0] * 2 * k)), int(round(el[1] - n[1] * 2 * k)) + 0
            x2, y2 = int(round(el[0] + n[0] * 2.4)), int(round(el[1] + n[1] * 2.4))
        cx, cy = int(round(el[0] - n[0] * 1.6)), int(round(el[1] - n[1] * 1.6))   # inner crease
        ox, oy = int(round(el[0] + n[0] * 1.6)), int(round(el[1] + n[1] * 1.6))   # outer elbow point
        for (x, y, which) in ((cx, cy, 3), (cx, cy + 1, 1), (ox, oy, 2), (ox, oy - 1, 2)):
            if 0 <= x < CW and 0 <= y < CH and lab[y, x] >= 0 and names[lab[y, x]] in ('arms', 'hands') and tuple(img[y, x][:3]) != OUTLINE:
                mat = mats[parts[lab[y, x]][1]]
                img[y, x] = hexc(mat[which]) + (255,)
    # knees: kneecap light + shadow below on bare legs, a fold on trousers
    for hx, f in LEGS:
        kn, out = knee(hx, f)
        kx, ky = int(round(kn[0])), int(round(kn[1]))
        for (x, y, which) in ((kx - 1, ky - 1, 2), (kx, ky - 1, 2), (kx - 1, ky + 2, 1), (kx, ky + 2, 1), (kx + 1, ky + 1, 1)):
            if 0 <= x < CW and 0 <= y < CH and lab[y, x] >= 0 and names[lab[y, x]] == 'legs' and tuple(img[y, x][:3]) != OUTLINE:
                c = tuple(int(v) for v in img[y, x][:3])
                m = MAT['skin'] if c in [hexc(v) for v in MAT['skin']] else mats[parts[lab[y, x]][1]]
                if m is MAT['skin'] or not (o.get('bare_legs') or o.get('shorts')) or True:
                    img[y, x] = hexc(m[which]) + (255,)
    # finishing touches: thumb/finger shading on hanging hands, toe highlight on shoes
    for hand, inward in ((P['lh'], 1), (P['rh'], -1)):
        hx, hy = int(round(hand[0])), int(round(hand[1]))
        if hy < 60: continue                                    # raised or pointing hand: leave as is
        for (x, y, col) in ((hx + inward * 2, hy, MAT['skin'][1]), (hx + inward * 2, hy + 1, MAT['skin'][1]),
                            (hx - 1, hy + 3, MAT['skin'][1]), (hx, hy + 3, MAT['skin'][1]), (hx + 1, hy + 3, MAT['skin'][1])):
            if 0 <= x < CW and 0 <= y < CH and lab[y, x] >= 0 and names[lab[y, x]] == 'hands' and tuple(img[y, x][:3]) != OUTLINE:
                img[y, x] = hexc(col) + (255,)
    for f in (P['lf'], P['rf']):
        for (x, y) in ((f[0] - 2, f[1] - 1), (f[0] - 1, f[1] - 1)):
            if 0 <= x < CW and lab[y, x] >= 0 and names[lab[y, x]] == 'shoes': img[y, x] = hexc(o['shoe'][2]) + (255,)
    if o.get('white_sole'):
        for f in (P['lf'], P['rf']):
            for (x, y) in ((f[0] - 3, f[1]), (f[0] - 2, f[1] - 1), (f[0] - 1, f[1] - 1), (f[0], f[1]), (f[0] + 1, f[1]), (f[0] + 2, f[1] - 1)):
                if 0 <= x < CW and lab[y, x] >= 0 and names[lab[y, x]] == 'shoes': img[y, x] = hexc('#e8e6e0') + (255,)
    # bracelet on the left wrist (photo 2)
    lh, sl = P['lh'], sh_l
    dx, dy = lh[0] - sl[0], lh[1] - sl[1]; L = math.hypot(dx, dy)
    bx, byy = int(round(lh[0] - dx / L * 6)), int(round(lh[1] - dy / L * 6))
    for t in (-2, -1, 0, 1, 2):
        yy, xx = byy, bx + t
        if 0 <= xx < CW and lab[yy, xx] >= 0 and names[lab[yy, xx]] == 'hands': img[yy, xx] = hexc('#f0d9c9' if t % 2 else '#e8b8b0') + (255,)

    if not back:
        Ln = '#1a1014'; W = '#eef0f3'; I1 = '#a3c0d8'; I2 = '#7393b4'; Rg = '#4f6a88'; Pp = '#1f2433'; brow = '#2e1d17'
        s = '#d99c84'; s2 = '#e8b49c'; fr = '#e2ae94'; bl = '#eea595'; U = '#cf8a86'; Lw = '#e4a49d'; Lh = '#f4c2b8'; LL = '#a8625f'
        shapes = {'neutral': (0, 0, 0), 'usmev': (0, 0, 0), 'zamracena': (1, 0, -1), 'smutek': (-1, 0, 1),
                  'prekvapeni': (-1, -1, -1), 'pusa': (0, 0, 0), 'smich': (-1, -1, -1), 'placka': (-2, -1, 1), 'vztek': (2, 1, -1)}
        i0, m0, o0 = shapes[expr]
        # brows: straight, dark, close to the eyes
        for side in (-1, 1):
            xs = range(23, 29) if side < 0 else range(36, 42)
            for k, x in enumerate(xs):
                t = k if side < 0 else 5 - k          # 0 = outer end, 5 = inner end
                dy = o0 if t < 2 else (m0 if t < 4 else i0)
                if t == 0: dy += 1
                px(x, 21 + dy, brow)
                if t >= 3: px(x, 22 + dy, '#4a3128')
        top = 25 if expr != 'prekvapeni' else 24
        for side, ex in ((-1, 24), (1, 36)):
            outer = ex - 1 if side < 0 else ex + 5
            if expr == 'pusa':
                for x in range(ex, ex + 5): px(x, 26, Ln)
                px(outer, 25, Ln)
                continue
            if expr == 'smich':                                      # happy closed arcs
                for (x, y) in [(ex, 27), (ex + 1, 26), (ex + 2, 26), (ex + 3, 26), (ex + 4, 27)]: px(x, y, Ln)
                px(outer, 26, Ln)
                continue
            if expr == 'placka':                                     # squeezed shut + tears
                for x in range(ex, ex + 5): px(x, 26, Ln)
                px(ex + 1, 27, Ln) if side < 0 else px(ex + 3, 27, Ln)
                px(outer, 27, Ln)
                T, Th = '#8fc9ee', '#d8f0ff'
                tx = ex + 3 if side < 0 else ex + 1
                for k, y in enumerate(range(28, 36)):
                    xx = tx + (0 if k < 3 else (-side if k < 6 else -2 * side)) * 0
                    xx = tx - side * (k // 3)
                    px(xx, y, Th if k % 3 == 0 else T)
                px(tx - side * 2, 36, T); px(tx - side * 2, 37, Th)
                continue
            for x in range(ex, ex + 5): px(x, top, Ln)               # upper lid + lashes
            px(outer, top, Ln); px(outer + side, top - 1, Ln)        # outer flick
            r1, r2 = top + 1, top + 2
            if expr == 'usmev':                                      # relaxed, slightly narrowed eyes
                px(ex, r1, W); px(ex + 1, r1, Rg); px(ex + 2, r1, Pp); px(ex + 3, r1, I2); px(ex + 4, r1, W)
                px(ex + 2, r1, Pp); px(ex + 1, r1, '#ffffff') if False else None
                for x in range(ex, ex + 5): px(x, r2, s)
            else:
                px(ex, r1, W); px(ex + 1, r1, Rg); px(ex + 2, r1, Pp); px(ex + 3, r1, Rg); px(ex + 4, r1, W)
                px(ex, r2, W); px(ex + 1, r2, I2); px(ex + 2, r2, I1); px(ex + 3, r2, I2); px(ex + 4, r2, W)
                for x in range(ex + 1, ex + 4): px(x, r2 + 1, s2)
                px(ex + 1, r1, '#ffffff') if side < 0 else px(ex + 1, r1, '#ffffff')   # catch-light
                if expr == 'prekvapeni':
                    px(ex, r2, W); px(ex + 4, r2, W)
                if expr in ('zamracena', 'vztek'):
                    for x in range(ex, ex + 5): px(x, r1, Ln if x in (ex, ex + 4) else Rg)
                if expr == 'vztek':
                    px(ex + 4 if side < 0 else ex, top, '#4a3128') if False else None
                    for x in range(ex, ex + 5): px(x, r2 + 1, s)
        # nose: straight bridge, soft rounded tip
        for y in range(28, 31): px(33, y, s2)
        px(33, 31, s); px(31, 31, '#fde6d6'); px(30, 32, s); px(34, 32, s); px(31, 32, s2); px(32, 32, s); px(33, 32, s2)
        for (x, y) in [(28, 29), (30, 28), (35, 28), (37, 29)]: px(x, y, fr)
        for (x, y) in [(24, 33), (25, 33), (39, 33), (40, 33)]: px(x, y, '#f0b4a4')
        if expr == 'usmev':
            px(28, 34, LL); px(36, 34, LL)
            for x in range(29, 36): px(x, 35, LL)
            for x in range(30, 35): px(x, 36, Lw)
            px(31, 36, Lh); px(32, 36, Lh)
        elif expr == 'smich':
            for x in range(28, 37): px(x, 34, LL)
            px(28, 35, LL); px(36, 35, LL)
            for x in range(29, 36): px(x, 35, '#fbf7f2')            # teeth
            px(29, 36, LL); px(35, 36, LL)
            for x in range(30, 35): px(x, 36, '#6b3036')
            px(31, 36, '#d0707a'); px(32, 36, '#d0707a'); px(33, 36, '#c0606a')   # tongue
            for x in range(30, 35): px(x, 37, LL)
            for (x, y) in [(23, 32), (24, 32), (25, 32), (39, 32), (40, 32), (41, 32)]: px(x, y, '#ef9f92')
        elif expr == 'placka':
            for x in range(30, 35): px(x, 34, LL)
            px(29, 35, LL); px(35, 35, LL); px(28, 36, LL); px(36, 36, LL)
            for x in range(30, 35): px(x, 35, '#5e3030')
            for x in range(29, 36): px(x, 36, '#5e3030')
            for x in range(30, 35): px(x, 37, LL)
            for (x, y) in [(23, 31), (24, 31), (25, 31), (39, 31), (40, 31), (41, 31), (24, 32), (40, 32), (32, 31), (33, 31)]: px(x, y, '#ee9c8f')
        elif expr == 'vztek':
            for x in range(29, 36): px(x, 34, LL)
            px(29, 35, LL); px(35, 35, LL)
            for x in range(30, 35): px(x, 35, '#fbf7f2')
            px(32, 35, '#d9d2ca')
            for x in range(29, 36): px(x, 36, LL)
            px(28, 36, LL); px(36, 36, LL)
            for (x, y) in [(24, 32), (25, 32), (39, 32), (40, 32)]: px(x, y, '#e8857a')
        elif expr in ('pusa', 'prekvapeni'):
            for (x, y) in [(31, 34), (32, 34), (33, 34), (30, 35), (34, 35), (31, 36), (32, 36), (33, 36)]: px(x, y, U)
            px(31, 35, Lw if expr == 'pusa' else '#5e3030'); px(32, 35, LL if expr == 'pusa' else '#5e3030'); px(33, 35, Lw if expr == 'pusa' else '#5e3030')
        else:
            for (x, y) in [(31, 34), (33, 34)]: px(x, y, U)
            px(32, 34, '#d9978d')
            for x in range(30, 35): px(x, 35, LL)
            if expr not in ('smutek', 'zamracena'): px(29, 34, LL); px(35, 34, LL)   # corners slightly up
            for x in range(31, 34): px(x, 36, Lw)
            px(31, 36, Lh)
            if expr in ('smutek', 'zamracena'): px(29, 36, LL); px(35, 36, LL)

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
    return build(outfit, expr).crop((10, 6, 54, 50))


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
    exprs = ['usmev', 'smich', 'neutral', 'prekvapeni', 'pusa', 'smutek', 'placka', 'zamracena', 'vztek']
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
    for i, o in enumerate(['hlavni', 'cyklo', 'svetr', 'pruhy']):
        u = up(build(o), 6); hero.paste(u, (16 + i * (CW * 6 + 16), 16), u)
    hero.save(OUT + "postava-velka.png")
    # expressions
    pw = 44 * 6 + 12
    fc = Image.new('RGB', (5 * pw + 12, 2 * (pw + 24) + 12), (238, 233, 224)); dd = ImageDraw.Draw(fc)
    names_cz = {'usmev': 'usmev', 'smich': 'smich', 'neutral': 'klid', 'prekvapeni': 'prekvapeni', 'pusa': 'pusa',
                'smutek': 'smutek', 'placka': 'plac', 'zamracena': 'zamracena', 'vztek': 'vztek'}
    for i, e in enumerate(exprs):
        f = up(portrait('hlavni', e), 6); x0, y0 = 12 + (i % 5) * pw, 12 + (i // 5) * (pw + 24)
        fc.paste(f, (x0, y0), f); dd.text((x0 + 4, y0 + f.height + 4), names_cz[e], fill=(60, 50, 50))
    fc.save(OUT + "vyrazy.png")
    # scenes
    S = [(sc_pracovna, dict(outfit='hlavni', expr='usmev'), 150, 184),
         (sc_park, dict(outfit='hlavni', expr='smich', pose='mava'), 120, 200),
         (sc_kancelar, dict(outfit='kosile', expr='usmev', pose='ukazuje'), 120, 196),
         (sc_dest, dict(outfit='hlavni', expr='placka'), 170, 204),
         (sc_noc, dict(outfit='hlavni', expr='prekvapeni'), 150, 200),
         (sc_noc, dict(outfit='hlavni', back=True), 150, 200)]
    tiles = []
    for fn, kw, x, fy in S:
        bg, t = fn(); tiles.append(up(place(bg, build(tint=t, **kw), x, fy), 2))
    tw, th = tiles[0].size
    sheet = Image.new('RGB', (3 * tw + 64, 2 * th + 48), (20, 20, 24))
    for i, t in enumerate(tiles): sheet.paste(t, (16 + (i % 3) * (tw + 16), 16 + (i // 3) * (th + 16)))
    sheet.save(OUT + "sceny.png")
    bg, _ = sc_park()
    up(dialog(bg, dict(outfit='hlavni', expr='usmev'), 200, 150, ["Ahoj! Tohle je dialogove okno.", "Portret je vyrez ze stejneho modelu,", "takze sedi s postavou ve hre."]), 3).save(OUT + "dialog.png")
    # walk gif
    fr = []
    for t in range(48):
        p = ['krokA', 'krokB', 'krokC', 'krokB'][t % 4]
        fr.append(up(place(bg, build('hlavni', 'pusa' if t in (22, 23) else 'usmev', p), -60 + t * 8, 200), 2).convert('P', palette=Image.ADAPTIVE))
    fr[0].save(OUT + "chuze.gif", save_all=True, append_images=fr[1:], duration=120, loop=0)
    print('ok')
