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
    'hair':  ('#6e5034', '#4a3422', '#a17e58', '#2a1c12'),   # same hair ramp as the dialog portrait
    'skin':  gab.MAT['skin'],          # same skin palette as Sabriela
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
HEAD = 'foto'      # 'foto': head rendered from the reference photo at sprite scale; 'kresba': hand-drawn like Sabriela
_here = os.path.dirname(os.path.abspath(__file__))
FOTO_HEAD = np.array(Image.open(os.path.join(_here, 'ondra_hlava_base.png')).convert('RGBA'))   # from ondra_portret_foto.py at width 28
FOTO_OX, FOTO_OY = 18, 5                                                                            # its eyes land on the sprite's eye rows
SKIN_P = {hexc(c) for c in ['#7e4a3c', '#9c5d4a', '#b8735d', '#cf8c74', '#e2a68c', '#eebba1', '#f6cdb6', '#fde0cf']}
HAIR_P = {hexc(c) for c in ['#2f2116', '#4a3422', '#664a31', '#836243', '#a17e58', '#bd9a70']}



def mask(fn):
    m = Image.new('L', (CW, CH), 0); fn(ImageDraw.Draw(m)); return np.array(m) > 127


def build(outfit='sako', expr='usmev', pose='stoji', back=False, tint=None, head=None):
    head = head or HEAD
    o = OUTFITS[outfit]; P = POSES[pose]; by = P['bob']
    mats = dict(MAT); mats['top'] = o['top']; mats['pants'] = o['pants']; mats['shoe'] = o['shoe']
    parts = []
    sh_l, sh_r = (20, 48 + by), (44, 48 + by)

    parts.append(('hair_back', 'hair', mask(lambda d: d.ellipse([21, 8 + by, 43, 28 + by], fill=255))))

    def knee(hx, f):
        """knee half way down; a lifted foot (walking) bends it up and slightly out."""
        lift = max(0, 121 - f[1])
        out = -1 if hx < 32 else 1
        return (hx + (f[0] - hx) * 0.5 + out * 0.4 * lift, 80 + by + (f[1] - 80 - by) * 0.5 - 0.3 * lift), out
    LEGS = [(27, P['lf']), (37, P['rf'])]
    def legs(d):
        d.rectangle([22, 70 + by, 42, 80 + by], fill=255)
        for hx, f in LEGS:
            kn, out = knee(hx, f)
            thick(d, (hx, 80 + by), kn, 9, 7)                                  # thigh
            thick(d, kn, f, 7, 5)                                              # shin
            d.ellipse([kn[0] - 3 + out * 0.6, kn[1] + 2, kn[0] + 3 + out * 0.6, kn[1] + 10], fill=255)   # calf
    parts.append(('legs', 'pants', mask(legs)))
    parts.append(('shoes', 'shoe', mask(lambda d: [d.ellipse([f[0] - 5, f[1] - 2, f[0] + 5, f[1] + 4], fill=255) for f in (P['lf'], P['rf'])])))
    hem = o['hem']
    parts.append(('torso', 'top', mask(lambda d: d.polygon(
        [(23, 44 + by), (41, 44 + by), (45, 47 + by), (45, 52 + by), (42, 64 + by), (43, hem - 3 + by), (42, hem + by),
         (22, hem + by), (21, hem - 3 + by), (22, 64 + by), (19, 52 + by), (19, 47 + by)], fill=255))))   # shoulders taper to the waist
    parts.append(('neck', 'skin', mask(lambda d: d.rectangle([28, (29 if back else 38) + by, 36, 47 + by], fill=255))))   # from behind the nape shows
    parts.append(('ears', 'skin', mask(lambda d: (d.ellipse([21, 25 + by, 25, 31 + by], fill=255), d.ellipse([39, 25 + by, 43, 31 + by], fill=255)))))
    parts.append(('face', 'hair' if back else 'skin', mask(lambda d: d.ellipse([22, 9 + by, 42, 33 + by], fill=255)) if back else mask(lambda d: (
        d.ellipse([22, 10 + by, 42, 34 + by], fill=255),
        d.polygon([(22, 22 + by), (42, 22 + by), (42, 30 + by), (41, 33 + by), (39, 37 + by), (36, 41 + by), (34, 44 + by), (30, 44 + by), (28, 41 + by), (25, 37 + by), (23, 33 + by), (22, 30 + by)], fill=255)))))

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
            thick(d, s, el, 7, 6); thick(d, el, h, 6, 5)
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
                thick(d, s, el, 9, 8); thick(d, el, cuff, 8, 7)
    parts.append(('arms', 'top', mask(sleeves)))

    if back:
        parts.append(('hair_front', 'hair', mask(lambda d: d.polygon(
            [(21, 11 + by), (24, 8 + by), (32, 6 + by), (40, 8 + by), (43, 11 + by), (43, 25 + by), (40, 29 + by), (24, 29 + by), (21, 25 + by)], fill=255))))
    else:
        # short, slightly messy dark-blond hair with receding temples
        parts.append(('hair_front', 'hair', mask(lambda d: d.polygon(
            [(22, 22 + by), (22, 15 + by), (23, 13 + by), (25, 11 + by), (27, 11 + by), (29, 13 + by), (31, 14 + by), (33, 14 + by), (35, 13 + by),
             (37, 11 + by), (39, 11 + by), (41, 13 + by), (42, 15 + by), (42, 21 + by), (43, 16 + by), (43, 11 + by), (42, 8 + by), (40, 6 + by), (38, 5 + by), (36, 4 + by),
             (33, 3 + by), (30, 4 + by), (27, 4 + by), (25, 5 + by), (23, 7 + by), (21, 10 + by), (21, 17 + by)], fill=255))))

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
            if name == 'face' and not back and (y >= 42 + by or (y >= 33 + by and (x + 2 >= CW or lab[y, x + 2] != i))): c = shd
            if name == 'ears' and x in (22, 42) and 27 + by <= y <= 29 + by: c = shd
            if name == 'neck' and y <= 44 + by: c = shd
            if mk == 'hair':
                w = x + 1.2 * math.sin(y / 3.0)                           # short strands brushed up
                k = int(math.floor(w / 2)) % 4
                if c == base and k == 0: c = shd
                elif c == base and k == 2 and y < 12 + by: c = hi
                r = math.hypot(x - 32, (y - 20 - by) * 1.15)
                if 11.5 <= r <= 13 and y < 14 + by and abs(x - 32) > 1 and c != line: c = hexc('#8a6a48')   # crown sheen
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < CH and 0 <= xx < CW:
                    j = lab[yy, xx]
                    if 0 <= j < i and (parts[j][1] != mk or (name == 'arms' and parts[j][0] == 'torso')):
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

    if not back and head == 'foto':
        HEADP = ('hair_back', 'hair_front', 'face', 'ears')
        new = np.zeros((CH, CW), bool)
        for y in range(CH):                                  # drop the drawn head
            for x in range(CW):
                if lab[y, x] >= 0 and names[lab[y, x]] in HEADP: img[y, x] = 0
                elif lab[y, x] < 0 and y < 50 + by: img[y, x] = 0
        hh, hw = FOTO_HEAD.shape[:2]
        for hy in range(hh):
            for hx in range(hw):
                c = tuple(int(v) for v in FOTO_HEAD[hy, hx, :3])
                if FOTO_HEAD[hy, hx, 3] == 0 or (c not in SKIN_P and c not in HAIR_P): continue
                y, x = hy + FOTO_OY + by, hx + FOTO_OX
                if not (0 <= y < CH and 0 <= x < CW): continue
                if lab[y, x] >= 0 and names[lab[y, x]] in ('torso', 'arms', 'collar'): continue
                if c in SKIN_P and y > 45 + by and not (lab[y, x] >= 0 and names[lab[y, x]] == 'neck'): continue
                img[y, x] = c + (255,); new[y, x] = True
        lum = lambda p: 0.3 * int(p[0]) + 0.59 * int(p[1]) + 0.11 * int(p[2])
        for y in range(35 + by, 41 + by):                    # wipe the photo mouth, expressions draw their own
            light = [img[y, x][:3] for x in range(25, 40) if new[y, x] and lum(img[y, x]) > 190]
            if not light: continue
            med = np.median(np.array(light), 0).astype(np.uint8)
            for x in range(27, 38):
                if new[y, x] and lum(img[y, x]) <= 190: img[y, x][:3] = med
        occ = img[..., 3] > 0
        for y in range(0, 52 + by):                          # fresh outline around the new head
            for x in range(CW):
                if not occ[y, x] and any(0 <= y + dy < CH and 0 <= x + dx < CW and occ[y + dy, x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    img[y, x] = OUTLINE + (255,)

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
            for x in range(23, 28): px(x, 69, o['top'][3], CL)                          # hip pocket flaps
            for x in range(37, 42): px(x, 69, o['top'][3], CL)
            for x in range(37, 41): px(x, 53, o['top'][1], CL)                          # breast pocket
            px(37, 52, '#f3f3f0', CL); px(38, 52, '#dcdcd8', CL)                         # pocket square
            px(29, 61, '#3d4a6a', CL)                                                    # blazer button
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
        Ln = '#1f1418'; W = '#eef0f3'; I1 = '#a9c4d8'; I2 = '#7393b4'; Rg = '#4f6a88'; Pp = '#1f2433'; brow = '#5a4026'
        s = '#d99c84'; s2 = '#e8b59c'; U = '#cf9488'; LL = '#a8665c'; Lw = '#e0a89b'; Lh = '#efc1b4'
        shapes = {'neutral': (0, 0, 0), 'usmev': (0, 0, 0), 'zamracena': (1, 0, -1), 'smutek': (-1, 0, 1),
                  'prekvapeni': (-1, -1, -1), 'pusa': (0, 0, 0), 'smich': (-1, -1, -1), 'placka': (-2, -1, 1), 'vztek': (2, 1, -1)}
        i0, m0, o0 = shapes[expr]
        # straight, defined brows, fuller toward the nose
        for side in (-1, 1):
            xs = range(23, 30) if side < 0 else range(35, 42)
            for kk, x in enumerate(xs):
                t = kk if side < 0 else 6 - kk
                dyy = o0 if t < 2 else (m0 if t < 5 else i0)
                if head == 'foto':                                   # softer brows: dark toward the nose, fading out
                    if t > 0: px(x, 22 + dyy + (1 if t == 1 else 0), brow if t >= 3 else '#7a5a3c')
                else: px(x, 21 + dyy, brow)
                if t >= 3 and head != 'foto': px(x, 22 + dyy, '#6e5034')
        for side, ex in ((-1, 24), (1, 35)):
            outer = ex - 1 if side < 0 else ex + 5
            if expr == 'pusa':
                for x in range(ex, ex + 5): px(x, 25, Ln)
                continue
            if expr == 'smich':
                for (x, y) in [(ex, 26), (ex + 1, 25), (ex + 2, 25), (ex + 3, 25), (ex + 4, 26)]: px(x, y, Ln)
                continue
            if expr == 'placka':
                for x in range(ex, ex + 5): px(x, 25, Ln)
                px(ex + 1 if side < 0 else ex + 3, 26, Ln)
                tx = ex + 3 if side < 0 else ex + 1
                for kk, y in enumerate(range(27, 35)): px(tx - side * (kk // 3), y, '#d8f0ff' if kk % 3 == 0 else '#8fc9ee')
                continue
            top = 24 if expr != 'prekvapeni' else 23
            for x in range(ex, ex + 5): px(x, top, Ln)               # upper lid (no lash flick: male)
            px(outer, top + 1, Ln)
            r1, r2 = top + 1, top + 2
            if expr == 'usmev':                                      # relaxed, slightly narrowed eyes
                px(ex, r1, W); px(ex + 1, r1, Rg); px(ex + 2, r1, Pp); px(ex + 3, r1, I2); px(ex + 4, r1, W)
                for x in range(ex, ex + 5): px(x, r2, s)
            else:
                px(ex, r1, W); px(ex + 1, r1, Rg); px(ex + 2, r1, Pp); px(ex + 3, r1, Rg); px(ex + 4, r1, W)
                px(ex, r2, W); px(ex + 1, r2, I2); px(ex + 2, r2, I1); px(ex + 3, r2, I2); px(ex + 4, r2, W)
                for x in range(ex + 1, ex + 4): px(x, r2 + 1, s2)
                if expr == 'prekvapeni': px(ex, r2, W); px(ex + 4, r2, W)
            px(ex + 1, r1, '#ffffff')                                # catch-light
            if expr in ('zamracena', 'vztek'):
                for x in range(ex, ex + 5): px(x, r1, Ln if x in (ex, ex + 4) else Rg)
        if head != 'foto':
            # sharp triangular face: high cheekbones catching the light, hollow cheeks under them
            H1 = '#e2a990'; H2 = '#d99c84'; CB = '#f8d6c2'
            for (x, y) in [(24, 29), (25, 29), (25, 30), (26, 30)]: px(x, y, CB, on=('face',))
            for (x, y) in [(39, 29), (38, 30)]: px(x, y, '#f6d3bf', on=('face',))
            for (x, y) in [(24, 32), (25, 33), (25, 34), (26, 35), (26, 36), (27, 37)]: px(x, y, H1, on=('face',))
            for (x, y) in [(40, 31), (39, 32), (39, 33), (38, 34), (38, 35), (37, 36), (37, 37)]: px(x, y, H2, on=('face',))
            for (x, y) in [(38, 32), (37, 33), (37, 34)]: px(x, y, H1, on=('face',))
            # deep-set eyes: shadowed sockets under the brow ridge
            for (ex0) in (23, 34):
                for x in range(ex0, ex0 + 7): px(x, 23, '#dca189', on=('face',))
                px(ex0, 24, '#e2a990', on=('face',)); px(ex0 + 6, 24, '#e2a990', on=('face',))
            # nose: long straight bridge, soft rounded tip (same drawing as Sabriela, two px longer)
            for y in range(27, 32): px(33, y, s2)
            px(33, 32, s); px(31, 32, '#fde6d6'); px(30, 33, s); px(34, 33, s); px(31, 33, s2); px(32, 33, s); px(33, 33, s2)
            for x in range(30, 35): px(x, 34, '#e2a990', on=('face',))                 # shadow under the nose
            px(30, 34, '#cf8c74'); px(34, 34, '#cf8c74')
        # mouth
        if expr == 'usmev':                                   # his wide, closed, lopsided smirk
            px(27, 37, LL); px(37, 36, LL); px(36, 37, LL)
            for x in range(28, 36): px(x, 38, LL)
            for x in range(29, 35): px(x, 39, Lw)
            px(31, 39, Lh)
        elif expr == 'smich':
            for x in range(28, 37): px(x, 37, LL)
            px(28, 38, LL); px(36, 38, LL)
            for x in range(29, 36): px(x, 38, '#fbf7f2')
            for x in range(30, 35): px(x, 39, '#6b3036')
            px(31, 39, '#d0707a'); px(32, 39, '#d0707a')
            for x in range(30, 35): px(x, 40, LL)
        elif expr == 'placka':
            for x in range(30, 35): px(x, 37, LL)
            px(29, 38, LL); px(35, 38, LL); px(28, 39, LL); px(36, 39, LL)
            for x in range(30, 35): px(x, 38, '#5e3030')
            for x in range(29, 36): px(x, 39, '#5e3030')
            for x in range(30, 35): px(x, 40, LL)
            
        elif expr == 'vztek':
            for x in range(29, 36): px(x, 37, LL)
            px(29, 38, LL); px(35, 38, LL)
            for x in range(30, 35): px(x, 38, '#fbf7f2')
            for x in range(29, 36): px(x, 39, LL)
        elif expr in ('pusa', 'prekvapeni'):
            for (x, y) in [(31, 37), (32, 37), (33, 37), (30, 38), (34, 38), (31, 39), (32, 39), (33, 39)]: px(x, y, U)
            dark = '#5e3030' if expr == 'prekvapeni' else LL
            px(31, 38, dark); px(32, 38, dark); px(33, 38, dark)
        else:
            px(31, 37, U); px(33, 37, U); px(32, 37, '#d9978d')
            for x in range(29, 36): px(x, 38, LL)
            if expr in ('smutek', 'zamracena'): px(28, 39, LL); px(36, 39, LL)
            else: px(28, 37, LL); px(36, 37, LL)
            for x in range(30, 35): px(x, 39, Lw)
            px(31, 39, Lh)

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
    # big dialog portrait (painted over the reference photo, see ondra_portret_foto.py) with all 9 emotions
    import ondra_portret as op
    pbase = Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ondra_portret_base.png'))
    S = 5; pw2, ph2 = pbase.width * S, pbase.height * S
    ps = Image.new('RGB', (5 * (pw2 + 12) + 12, 2 * (ph2 + 28) + 12), (238, 233, 224)); dd = ImageDraw.Draw(ps)
    for i, e in enumerate(exprs):
        f = op.make(pbase, e).resize((pw2, ph2), Image.NEAREST)
        x0, y0 = 12 + (i % 5) * (pw2 + 12), 12 + (i // 5) * (ph2 + 28)
        ps.paste(f, (x0, y0), f); dd.text((x0 + 4, y0 + ph2 + 6), names_cz[e], fill=(60, 50, 50))
    ps.save(OUT + "portret-vyrazy.png")
    # RPG dialog: scene with both, box with Ondra's portrait (head crop, same pixel size as the scene)
    def dlg(fn, ondra_expr, sab_expr, lines):
        bg, t = fn()
        im = place(place(bg, gab.build(tint=t, outfit='hlavni', expr=sab_expr), 150, 140), build('sako', ondra_expr, tint=t), 200, 140)
        d = ImageDraw.Draw(im)
        d.rectangle([4, 134, SW - 5, SH - 3], fill=(24, 22, 34), outline=(236, 226, 206)); d.rectangle([6, 136, SW - 7, SH - 5], outline=(110, 96, 120))
        head = op.make(pbase, ondra_expr).crop((0, 0, 56, 80))
        d.rectangle([9, 139, 9 + 57, 139 + 80], fill=(60, 50, 74)); im.paste(head, (10, 140), head)
        d.text((76, 144), 'ONDRA', fill=(240, 200, 120))
        for i, tx in enumerate(lines): d.text((76, 160 + i * 12), tx, fill=(240, 236, 226))
        return up(im, 2)
    dlg(sc_park, 'usmev', 'smich', ['Tak co, Sabrielo, projedeme se', 'jeste kolem parku?']).save(OUT + "dialog.png")
    print('ok')
