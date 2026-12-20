"""Ondra – druhá postava, stejný engine a styl jako Sabriela (v4): 64x128, díly, stejné stínování a 9 emocí."""
import math, os
import numpy as np
from PIL import Image, ImageDraw
from hd import (sc_pracovna, sc_park, sc_kancelar, sc_dest, sc_noc, up, hexc, thick, SW, SH)
import v4 as gab

OUT = "/mnt/project-files/pixel-postava/ondra/"
CW, CH = 64, 128
OUTLINE = hexc('#22161a')
STRETCH_ROWS = (52, 58, 64)   # he is taller: these torso rows are doubled, head moves up 5 px

MAT = {
    'hair':  ('#8b6a47', '#5f4630', '#b8956a', '#2e2014'),
    'skin':  ('#f0c5ad', '#d89b83', '#fbe0cf', '#a3644f'),
}
OUTFITS = {
    'sako':  {'top': ('#2a3550', '#1c2438', '#3d4a6a', '#0c111c'), 'pants': ('#b8b09e', '#978f7d', '#cfc8b7', '#4f4a3e'),
              'kind': 'blazer', 'sleeve': 1.0, 'hem': 76,
              'shoe': ('#3a2820', '#271a15', '#56403a', '#110b09')},
    'cyklo': {'top': ('#f2f2ef', '#d2d2cd', '#ffffff', '#6e6e6a'), 'pants': ('#232227', '#151418', '#36353c', '#08080a'),
              'kind': 'jersey', 'sleeve': 0.42, 'hem': 72, 'shorts': True, 'socks': True,
              'shoe': ('#e6e6e6', '#bdbdbd', '#ffffff', '#555555')},
    'oblek': {'top': ('#34508a', '#263c6a', '#4a68a6', '#111c33'), 'pants': ('#34508a', '#263c6a', '#4a68a6', '#111c33'),
              'kind': 'suit', 'sleeve': 1.0, 'hem': 76, 'shoe': ('#1e1c1e', '#121112', '#3a383a', '#060606')},
    'svetr': {'top': ('#8e8e8c', '#6e6e6c', '#adadab', '#323230'), 'pants': ('#3a4866', '#283350', '#50628a', '#151a28'),
              'kind': 'knit', 'sleeve': 1.0, 'hem': 76, 'shoe': ('#3a2820', '#271a15', '#56403a', '#110b09')},
}
POSES = gab.POSES


def mask(fn):
    m = Image.new('L', (CW, CH), 0); fn(ImageDraw.Draw(m)); return np.array(m) > 127


def build(outfit='sako', expr='usmev', pose='stoji', back=False, tint=None):
    o = OUTFITS[outfit]; P = POSES[pose]; by = P['bob']
    mats = dict(MAT); mats['top'] = o['top']; mats['pants'] = o['pants']; mats['shoe'] = o['shoe']
    parts = []
    sh_l, sh_r = (20, 48 + by), (44, 48 + by)

    parts.append(('hair_back', 'hair', mask(lambda d: d.ellipse([21, 5 + by, 43, 27 + by], fill=255))))

    def legs(d):
        d.rectangle([22, 70 + by, 42, 80 + by], fill=255)
        thick(d, (27, 80 + by), P['lf'], 9, 6); thick(d, (37, 80 + by), P['rf'], 9, 6)
    parts.append(('legs', 'pants', mask(legs)))
    parts.append(('shoes', 'shoe', mask(lambda d: [d.ellipse([f[0] - 5, f[1] - 2, f[0] + 5, f[1] + 4], fill=255) for f in (P['lf'], P['rf'])])))
    hem = o['hem']
    parts.append(('torso', 'top', mask(lambda d: d.polygon(
        [(22, 44 + by), (42, 44 + by), (46, 48 + by), (45, 60 + by), (44, hem - 3 + by), (42, hem + by),
         (22, hem + by), (20, hem - 3 + by), (19, 60 + by), (18, 48 + by)], fill=255))))
    parts.append(('neck', 'skin', mask(lambda d: d.rectangle([28, 36 + by, 36, 47 + by], fill=255))))
    parts.append(('ears', 'skin', mask(lambda d: (d.ellipse([19, 24 + by, 24, 32 + by], fill=255), d.ellipse([40, 24 + by, 45, 32 + by], fill=255)))))
    parts.append(('face', 'skin', mask(lambda d: (
        d.ellipse([23, 9 + by, 41, 33 + by], fill=255),
        d.polygon([(23, 22 + by), (41, 22 + by), (41, 31 + by), (40, 36 + by), (37, 41 + by), (34, 43 + by), (30, 43 + by), (27, 41 + by), (24, 36 + by), (23, 31 + by)], fill=255)))))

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
            thick(d, s, m if o['sleeve'] < 1 else e, 9, 8 if o['sleeve'] < 1 else 7)
    parts.append(('arms', 'top', mask(sleeves)))

    if back:
        parts.append(('hair_front', 'hair', mask(lambda d: d.polygon(
            [(21, 9 + by), (24, 5 + by), (32, 4 + by), (40, 5 + by), (43, 9 + by), (43, 24 + by), (40, 28 + by), (24, 28 + by), (21, 24 + by)], fill=255))))
    else:
        # short, slightly messy dark-blond hair with receding temples
        parts.append(('hair_front', 'hair', mask(lambda d: d.polygon(
            [(22, 20 + by), (22, 14 + by), (24, 12 + by), (26, 14 + by), (28, 12 + by), (31, 11 + by), (34, 11 + by), (36, 12 + by), (38, 14 + by),
             (40, 12 + by), (42, 14 + by), (42, 20 + by), (43, 16 + by), (43, 10 + by), (41, 6 + by), (39, 5 + by), (37, 3 + by), (35, 5 + by),
             (32, 3 + by), (30, 5 + by), (27, 4 + by), (26, 6 + by), (23, 7 + by), (21, 11 + by), (21, 17 + by)], fill=255))))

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
            elif x - 1 >= 0 and lab[y, x - 1] != i and name not in ('face', 'ears'): c = hi
            if name == 'face' and not back:
                if y >= 42 + by or (y >= 31 + by and (x + 2 >= CW or lab[y, x + 2] != i)): c = shd
                if (y >= 39 + by or (y == 35 + by and 29 <= x <= 35)) and (x * 7 + y * 3) % 4 == 0: c = hexc('#d7a990')      # light stubble
                if 30 + by <= y <= 36 + by and x in (24, 25, 39, 40) and c == base: c = hexc('#e5ad95')        # hollow cheeks
            if name == 'ears' and (x in (20, 21) or x in (43, 44)) and 25 + by <= y <= 30 + by: c = shd
            if name == 'neck' and y <= 44 + by: c = shd
            if mk == 'hair':
                k = int(math.floor((x - 0.6 * y + 1.0 * math.sin(y * 0.9)) / 1.5)) % 4
                if c == base and k == 0: c = shd
                elif c == base and k == 2 and y < 12 + by: c = hi
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < CH and 0 <= xx < CW:
                    j = lab[yy, xx]
                    if 0 <= j < i and parts[j][1] != mk:
                        c = line; break
            kind = o['kind']
            if mk == 'top' and c in (base, hi, shd):
                if kind == 'knit':
                    h = ((x * 73856093) ^ (y * 19349663)) % 7
                    if h == 0: c = tuple(max(0, v - 34) for v in c)
                    elif h == 2: c = tuple(min(255, v + 30) for v in c)
                if kind == 'jersey' and name == 'arms' and (x + y) % 2 == 0: c = shd
                if kind in ('blazer', 'suit') and name == 'torso' and y >= hem - 1 + by: c = shd
            if mk == 'pants' and o.get('shorts') and y > 98 + by:
                sb, ss, sh2, sl = [hexc(v) for v in MAT['skin']]
                c = {base: sb, shd: ss, hi: sh2, line: sl}.get(c, sb)
                if y == 99 + by: c = sl
                if o.get('socks') and y >= 112 + by: c = hexc('#f4f4f2') if c != ss else hexc('#d6d6d2')
            if mk == 'pants' and kind == 'blazer' and x in (27, 37) and y > 82 + by and c == base: c = shd   # chino crease
            img[y, x] = c + (255,)

    def px(x, y, col, on=None):
        y += by
        if 0 <= x < CW and 0 <= y < CH and (on is None or (lab[y, x] >= 0 and names[lab[y, x]] in on)):
            img[y, x] = hexc(col) + (255,)
    CL = ('torso',)
    k = o['kind']
    if not back:
        if k == 'blazer':   # open navy blazer over a white shirt with dark buttons, brown belt
            for y in range(44, 76):
                w = 3 if y < 50 else 2
                for x in range(32 - w, 33 + w): px(x, y, '#f3f3f0' if x != 32 + w else '#d9d9d4', CL)
                px(32 - w - 1, y, o['top'][2], CL); px(33 + w, y, o['top'][3], CL)       # lapel edges
            for y in range(48, 70, 4): px(32, y, '#262630', CL)
            for x in range(29, 36): px(x, 70, '#5a3a26', CL); px(x, 71, '#4a2e1e', CL)
            px(32, 70, '#c8c8c8'); px(28, 45, '#f3f3f0', CL); px(36, 45, '#f3f3f0', CL)   # collar points
        if k == 'suit':
            for y in range(44, 54):
                w = max(0, 3 - (y - 44) // 3)
                for x in range(32 - w, 33 + w): px(x, y, '#dfe8f5', CL)
            for y in (60, 67): px(32, y, '#111c33', CL)
            for y in range(44, 60): px(31 - max(0, 3 - (y - 44) // 3), y, o['top'][3], CL)
        if k == 'jersey':
            for y in range(45, 72): px(32, y, '#5a5a5a', CL)
            for x in range(29, 36): px(x, 44, '#3a3a3a', CL)
            px(26, 52, '#8a7a60', CL); px(26, 53, '#8a7a60', CL)   # small chest logo
        if k == 'knit':
            for (x, y) in [(28, 44), (29, 44), (29, 45), (30, 45), (36, 44), (35, 44), (35, 45), (34, 45), (31, 45), (32, 45), (33, 45)]:
                px(x, y, '#141416', CL)
    # watch on the left wrist; white shirt cuffs with the blazer
    lh, sl = P['lh'], sh_l
    dx, dy = lh[0] - sl[0], lh[1] - sl[1]; L = math.hypot(dx, dy)
    for dist, col in ((5, '#1c1c20'), (6, '#2a2a30')):
        bx, byy = int(round(lh[0] - dx / L * dist)), int(round(lh[1] - dy / L * dist))
        for t in (-2, -1, 0, 1, 2):
            if 0 <= bx + t < CW and lab[byy, bx + t] >= 0 and names[lab[byy, bx + t]] == 'hands': img[byy, bx + t] = hexc(col) + (255,)
    if k == 'blazer':
        for hand, sh in ((P['lh'], sh_l), (P['rh'], sh_r)):
            dx, dy = hand[0] - sh[0], hand[1] - sh[1]; L = math.hypot(dx, dy)
            cx, cy = int(round(hand[0] - dx / L * 4)), int(round(hand[1] - dy / L * 4))
            for t in (-2, -1, 0, 1, 2):
                if 0 <= cx + t < CW and lab[cy, cx + t] >= 0 and names[lab[cy, cx + t]] in ('hands', 'arms'): img[cy, cx + t] = hexc('#f3f3f0') + (255,)

    if not back:
        Ln = '#3e2e28'; W = '#eef0f3'; I1 = '#9fb6c6'; I2 = '#6f889c'; Pp = '#1f2430'; brow = '#9a7a58'
        s = '#d99c84'; s2 = '#e5ad95'; U = '#c99389'; LL = '#a3655c'; Lw = '#d9a296'
        shapes = {'neutral': (0, 0, 0), 'usmev': (0, 0, 0), 'zamracena': (1, 0, -1), 'smutek': (-1, 0, 1),
                  'prekvapeni': (-1, -1, -1), 'pusa': (0, 0, 0), 'smich': (-1, -1, -1), 'placka': (-2, -1, 1), 'vztek': (2, 1, -1)}
        i0, m0, o0 = shapes[expr]
        # thin, light, fairly straight brows
        for side in (-1, 1):
            xs = range(24, 30) if side < 0 else range(35, 41)
            for kk, x in enumerate(xs):
                t = kk if side < 0 else 5 - kk          # 0 = outer, 5 = inner
                dyy = o0 if t < 2 else (m0 if t < 4 else i0)
                px(x, 21 + dyy, brow if expr not in ('zamracena', 'vztek') or t < 3 else '#6e5238')
        for side, ex in ((-1, 25), (1, 36)):
            for x in range(ex - 1, ex + 5): px(x, 23, s2)                    # deep-set: shadow under the brow ridge
            for x in range(ex, ex + 4): px(x, 27, s2)                        # under-eye
            px(ex + 1, 28, '#e9b9a2'); px(ex + 2, 28, '#e9b9a2')
            if expr == 'pusa':
                for x in range(ex, ex + 4): px(x, 25, Ln)
                continue
            if expr == 'smich':
                for (x, y) in [(ex, 26), (ex + 1, 25), (ex + 2, 25), (ex + 3, 26)]: px(x, y, Ln)
                continue
            if expr == 'placka':
                for x in range(ex, ex + 4): px(x, 25, Ln)
                px(ex if side < 0 else ex + 3, 26, Ln)
                tx = ex + 2 if side < 0 else ex + 1
                for kk, y in enumerate(range(27, 35)): px(tx - side * (kk // 3), y, '#d8f0ff' if kk % 3 == 0 else '#8fc9ee')
                continue
            top = 24 if expr != 'prekvapeni' else 23
            for x in range(ex, ex + 4): px(x, top, Ln)
            if expr == 'prekvapeni':
                px(ex, 24, W); px(ex + 1, 24, I2); px(ex + 2, 24, I2); px(ex + 3, 24, W)
            px(ex, 25, W); px(ex + 1, 25, I2); px(ex + 2, 25, Pp); px(ex + 3, 25, W)
            px(ex + 1, 25, '#c9dbe6') if side < 0 else px(ex + 1, 25, '#c9dbe6')
            if expr == 'usmev':
                for x in range(ex, ex + 4): px(x, 26, s)                     # squint of a smile
            else:
                px(ex, 26, s2); px(ex + 1, 26, I1); px(ex + 2, 26, I2); px(ex + 3, 26, s2)
            if expr in ('zamracena', 'vztek'):
                for x in range(ex, ex + 4): px(x, 25 if x in (ex, ex + 3) else 24, Ln)
        # long straight nose with a slightly rounded tip
        for y in range(24, 31): px(33, y, s2)
        for y in range(25, 30): px(31, y, '#fbe0cf')
        px(31, 31, '#fbe0cf'); px(32, 31, '#f0c5ad'); px(33, 31, s); px(34, 31, s2)
        px(30, 32, s2); px(34, 32, s); px(30, 33, s); px(31, 33, s2); px(32, 33, s); px(33, 33, s2); px(34, 33, s)
        # nasolabial lines and hollow cheeks
        for (x, y) in [(29, 34), (28, 35), (28, 36), (35, 34), (36, 35), (36, 36)]: px(x, y, s2)
        # mouth: wide and thin, a little lopsided
        if expr == 'usmev':
            for x in range(29, 36): px(x, 37, LL)
            px(36, 36, LL); px(37, 35, s); px(28, 37, LL)
            for x in range(30, 35): px(x, 36, U)
            for x in range(31, 35): px(x, 38, Lw)
        elif expr == 'smich':
            for x in range(28, 37): px(x, 36, LL)
            px(28, 37, LL); px(36, 37, LL)
            for x in range(29, 36): px(x, 37, '#fbf7f2')
            for x in range(30, 35): px(x, 38, '#6b3036')
            px(31, 38, '#d0707a'); px(32, 38, '#d0707a')
            for x in range(30, 35): px(x, 39, LL)
        elif expr == 'placka':
            for x in range(30, 35): px(x, 36, LL)
            px(29, 37, LL); px(35, 37, LL); px(28, 38, LL); px(36, 38, LL)
            for x in range(30, 35): px(x, 37, '#5e3030')
            for x in range(29, 36): px(x, 38, '#5e3030')
            for x in range(30, 35): px(x, 39, LL)
            for (x, y) in [(25, 30), (26, 30), (38, 30), (39, 30), (32, 31), (33, 31)]: px(x, y, '#ee9c8f')
        elif expr == 'vztek':
            for x in range(29, 36): px(x, 36, LL)
            px(29, 37, LL); px(35, 37, LL)
            for x in range(30, 35): px(x, 37, '#fbf7f2')
            for x in range(29, 36): px(x, 38, LL)
        elif expr in ('pusa', 'prekvapeni'):
            for (x, y) in [(31, 36), (32, 36), (33, 36), (30, 37), (34, 37), (31, 38), (32, 38), (33, 38)]: px(x, y, U)
            dark = '#5e3030' if expr == 'prekvapeni' else LL
            px(31, 37, dark); px(32, 37, dark); px(33, 37, dark)
        else:
            for x in range(30, 35): px(x, 36, U)
            for x in range(29, 36): px(x, 37, LL)
            if expr in ('smutek', 'zamracena'): px(28, 38, LL); px(36, 38, LL)
            for x in range(31, 34): px(x, 38, Lw)
        if o.get('glasses'):   # black rectangular frames (in-game outfit photo)
            G = '#141418'; Gs = '#3a3a40'
            for (x0, x1) in ((23, 30), (34, 41)):
                for x in range(x0, x1 + 1): px(x, 22, G); px(x, 28, Gs)
                for y in range(22, 29): px(x0, y, G); px(x1, y, G)
            for x in range(31, 34): px(x, 24, G)
            px(22, 23, G); px(42, 23, G)

    # he is taller: double a few torso rows (clothes are flat there, so it is invisible) and let the head rise
    rows = []
    for r in range(CH):
        rows.append(img[r])
        if r in STRETCH_ROWS: rows.append(img[r])
    img = np.stack(rows[len(STRETCH_ROWS):], 0)

    im = Image.fromarray(img, 'RGBA')
    if tint:
        r, g, bch, a = im.split()
        im = Image.merge('RGBA', [ch.point(lambda v, t=t: int(v * t)) for ch, t in zip((r, g, bch), tint)] + [a])
    return im


def portrait(outfit, expr):
    return build(outfit, expr).crop((10, 0, 54, 44))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    place = gab.place
    exprs = ['usmev', 'smich', 'neutral', 'prekvapeni', 'pusa', 'smutek', 'placka', 'zamracena', 'vztek']
    names_cz = {'usmev': 'usmev', 'smich': 'smich', 'neutral': 'klid', 'prekvapeni': 'prekvapeni', 'pusa': 'pusa',
                'smutek': 'smutek', 'placka': 'plac', 'zamracena': 'zamracena', 'vztek': 'vztek'}
    hero = Image.new('RGB', (4 * CW * 6 + 80, CH * 6 + 32), (238, 233, 224))
    for i, o in enumerate(['sako', 'cyklo', 'oblek', 'svetr']):
        u = up(build(o), 6); hero.paste(u, (16 + i * (CW * 6 + 16), 16), u)
    hero.save(OUT + "postava-velka.png")
    pw = 44 * 6 + 12
    fc = Image.new('RGB', (5 * pw + 12, 2 * (pw + 24) + 12), (238, 233, 224)); dd = ImageDraw.Draw(fc)
    for i, e in enumerate(exprs):
        f = up(portrait('sako', e), 6); x0, y0 = 12 + (i % 5) * pw, 12 + (i // 5) * (pw + 24)
        fc.paste(f, (x0, y0), f); dd.text((x0 + 4, y0 + f.height + 4), names_cz[e], fill=(60, 50, 50))
    fc.save(OUT + "vyrazy.png")
    sw = 4
    ms = Image.new('RGB', (len(OUTFITS) * 4 * CW * sw + 32, CH * sw + 32), (238, 233, 224))
    for oi, o in enumerate(OUTFITS):
        for ci, s in enumerate([build(o), build(o, back=True), build(o, pose='mava'), build(o, 'zamracena', 'ukazuje')]):
            u = up(s, sw); ms.paste(u, (16 + (oi * 4 + ci) * CW * sw, 16), u)
    ms.resize((ms.width // 2, ms.height // 2), Image.NEAREST).save(OUT + "model-sheet.png")
    # scenes: alone and together with Sabriela
    def duo(fn, a, ax, b, bx, fy):
        bg, t = fn()
        im = place(bg, gab.build(tint=t, **a), ax, fy)
        return up(place(im, build(tint=t, **b), bx, fy), 2)
    tiles = [
        duo(sc_park, dict(outfit='hlavni', expr='smich', pose='mava'), 90, dict(outfit='sako', expr='usmev'), 140, 200),
        duo(sc_kancelar, dict(outfit='hlavni', expr='zamracena'), 70, dict(outfit='sako', expr='prekvapeni', pose='ukazuje'), 120, 196),
        duo(sc_dest, dict(outfit='hlavni', expr='placka'), 150, dict(outfit='sako', expr='smutek'), 196, 204),
        duo(sc_pracovna, dict(outfit='hlavni', expr='usmev'), 120, dict(outfit='svetr', expr='smich'), 168, 184),
        up(place(sc_park()[0], build('cyklo', 'smich', 'mava'), 130, 200), 2),
        up(place(sc_noc()[0], build('sako', back=True, tint=sc_noc()[1]), 150, 200), 2),
    ]
    tw, th = tiles[0].size
    sheet = Image.new('RGB', (3 * tw + 64, 2 * th + 48), (20, 20, 24))
    for i, t in enumerate(tiles): sheet.paste(t, (16 + (i % 3) * (tw + 16), 16 + (i // 3) * (th + 16)))
    sheet.save(OUT + "sceny.png")
    tiles[0].save(OUT + "spolu-park.png")
    bg, _ = sc_park(); fr = []
    for t in range(48):
        p = ['krokA', 'krokB', 'krokC', 'krokB'][t % 4]
        im = place(bg, gab.build('hlavni', 'usmev', p), -90 + t * 8, 200)
        fr.append(up(place(im, build('sako', 'smich' if 18 <= t <= 24 else 'usmev', p), -50 + t * 8, 200), 2).convert('P', palette=Image.ADAPTIVE))
    fr[0].save(OUT + "chuze-spolu.gif", save_all=True, append_images=fr[1:], duration=120, loop=0)
    print('ok')
