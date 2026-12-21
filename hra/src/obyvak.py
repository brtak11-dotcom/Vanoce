"""Obývák podle fotek: pixel-art panorama 800x224, večer, světlo jen od stromečku, svíček, lamp a vánočních domečků."""
import math, random, os, sys
import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, '/home/user/px2')
W, H = 800, 224
WALL_Y = 168           # where the back wall meets the floor
hexc = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
rnd = random.Random(7)

base = Image.new('RGB', (W, H), hexc('#e9e4dc'))
d = ImageDraw.Draw(base)
emis = []              # (draw-fn) emissive details painted after lighting
lights = []            # (x, y, radius, (r,g,b) strength)

# ---- walls & floor -------------------------------------------------------------------------
d.rectangle([0, 0, W, WALL_Y], fill=hexc('#ebe6de'))
for y in range(WALL_Y, H):                                   # warm oak laminate, planks run left-right
    t = (y - WALL_Y) / (H - WALL_Y)
    for x in range(W):
        plank = ((y - WALL_Y) // 6)
        off = (plank * 53) % 97
        seam = (x + off) % 97 == 0 or (y - WALL_Y) % 6 == 0
        g = 0
        c = np.array(hexc('#a88a64')) * (0.92 + 0.1 * t) + g
        if seam: c = c * 0.86
        base.putpixel((x, y), tuple(int(v) for v in np.clip(c, 0, 255)))
d.rectangle([0, WALL_Y - 3, W, WALL_Y], fill=hexc('#c9b08c'))          # skirting board
d.line([0, WALL_Y - 3, W, WALL_Y - 3], fill=hexc('#b59a74'))

# ---- terrace door + curtain + fairy lights (left) -------------------------------------------
d.rectangle([14, 30, 132, WALL_Y - 3], fill=hexc('#f4f2ee'))           # frame
d.rectangle([19, 35, 127, WALL_Y - 5], fill=hexc('#1b2433'))            # night glass
for (x0, y0, x1, y1, c) in [(19, 120, 127, WALL_Y - 5, '#2a2f2a'), (19, 100, 127, 122, '#22302a')]:
    d.rectangle([x0, y0, x1, y1], fill=hexc(c))                         # deck + lawn in the dark
for x in range(19, 128, 6): d.line([x, 130, x - 6, WALL_Y - 5], fill=hexc('#262a26'))
for (cx, cy, r) in [(35, 75, 22), (70, 68, 26), (110, 80, 20)]:         # dark pines
    d.polygon([(cx, cy - r * 1.6), (cx - r, cy + r), (cx + r, cy + r)], fill=hexc('#142019'))
d.rectangle([70, 125, 110, 128], fill=hexc('#3a3a38')); d.rectangle([88, 128, 92, 140], fill=hexc('#3a3a38'))  # garden table
d.rectangle([30, 128, 58, 132], fill=hexc('#30302e')); d.rectangle([30, 120, 33, 140], fill=hexc('#30302e'))  # bench
STAR = (34, 72)
def star(dr):
    cx, cy = STAR
    pts = []
    for k in range(24):
        r = 13 if k % 2 == 0 else 6
        a = k * math.pi / 12
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    dr.polygon(pts, fill=hexc('#fff6dc')); dr.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=hexc('#ffe9b0'))
    dr.line([cx, 35, cx, cy - 13], fill=hexc('#8a8478'))
emis.append(star); lights.append((STAR[0], STAR[1], 55, (1.0, 0.95, 0.8), 0.55))
d.line([73, 35, 73, WALL_Y - 5], fill=hexc('#f4f2ee'), width=3)        # door mullion
d.rectangle([96, 22, 150, WALL_Y - 2], fill=hexc('#f3efe6'))            # white curtain, pushed right
for x in range(98, 150, 5): d.line([x, 24, x + (1 if x % 2 else -1), WALL_Y - 3], fill=hexc('#ddd6c8'))
d.line([0, 22, 160, 22], fill=hexc('#2a2a2a'), width=2)                  # rod
FAIRY = [(x, 21 + int(3 * abs(math.sin(x / 9.0)))) for x in range(2, 160, 7)]
def fairy(dr):
    for i in range(len(FAIRY) - 1): dr.line([FAIRY[i], FAIRY[i + 1]], fill=hexc('#3a3226'))
    for (x, y) in FAIRY: dr.point((x, y + 1), fill=hexc('#ffe7a8'))
emis.append(fairy)
for (x, y) in FAIRY[::3]: lights.append((x, y + 2, 22, (1.0, 0.85, 0.55), 0.25))

# ---- Christmas tree (lights only; ornaments come from the minigame) ---------------------------
TREE = dict(cx=178, top=22, base=WALL_Y + 8)
def tree_shape(dr, col_dark, col_mid, col_light):
    cx, top, bot = TREE['cx'], TREE['top'], TREE['base'] - 10
    tiers = 8
    for i in range(tiers):
        y0 = top + (bot - top) * i / tiers - 2
        y1 = top + (bot - top) * (i + 1.35) / tiers
        hw = 5 + (i + 1) * 8.2
        pts = [(cx, y0)]
        n = 7
        for k in range(n + 1):                                            # sawtooth lower edge = branch tips
            x = cx + hw - 2 * hw * k / n
            pts.append((x, y1 + (3 if k % 2 == 0 else -2) + rnd.randint(-1, 1)))
        dr.polygon(pts, fill=col_dark)
        dr.polygon([(cx - 1, y0 + 3), (cx - hw * 0.8, y1 - 2), (cx - hw * 0.2, y1 - 4)], fill=col_mid)
        for k in range(int(hw / 3)):                                      # needle texture
            xx = cx - hw * 0.9 + k * 6 + rnd.randint(0, 3); yy2 = y1 - rnd.randint(2, 7)
            dr.line([xx, yy2, xx + 3, yy2 - 3], fill=col_light)
d.rectangle([TREE['cx'] - 3, TREE['base'] - 14, TREE['cx'] + 3, TREE['base'] - 4], fill=hexc('#5a3a24'))
d.rectangle([TREE['cx'] - 14, TREE['base'] - 6, TREE['cx'] + 14, TREE['base']], fill=hexc('#c9a878'))   # wooden cross stand
tree_shape(d, hexc('#1f3d2a'), hexc('#2d5538'), hexc('#3f6e48'))
TREE_BULBS = []
for i in range(70):
    t = rnd.random() ** 0.8
    y = TREE['top'] + 10 + t * (TREE['base'] - 22 - TREE['top'])
    hw = 6 + t * 64
    x = TREE['cx'] + rnd.uniform(-hw, hw) * 0.95
    TREE_BULBS.append((int(x), int(y)))
def tree_bulbs(dr):
    for (x, y) in TREE_BULBS: dr.point((x, y), fill=hexc('#fff1c4'))
    ex, ey = TREE['cx'], TREE['top'] + 4                                # the little red elf on top (photo)
    dr.rectangle([ex - 2, ey, ex + 2, ey + 5], fill=hexc('#c8302c')); dr.point((ex, ey - 1), fill=hexc('#f0c8a8'))
emis.append(tree_bulbs)
lights.append((TREE['cx'], 100, 160, (1.0, 0.82, 0.5), 1.0))

# ---- dining area: corner windows with zebra blinds, table, retro chairs, advent wreath -------
for (x0, x1) in ((262, 330), (336, 410)):
    d.rectangle([x0, 52, x1, 112], fill=hexc('#f4f2ee'))
    d.rectangle([x0 + 3, 55, x1 - 3, 109], fill=hexc('#202838'))
    for y in range(57, 108, 6): d.rectangle([x0 + 3, y, x1 - 3, y + 2], fill=hexc('#d8d4cc'))   # zebra blind
    d.rectangle([x0 - 2, 111, x1 + 2, 114], fill=hexc('#f7f5f0'))    # sill
for (px_, h_) in [(272, 9), (290, 12), (318, 7), (350, 10), (372, 13), (398, 8)]:                # plants on the sill
    d.rectangle([px_ - 3, 104, px_ + 3, 111], fill=hexc('#b5683e'))
    d.ellipse([px_ - 6, 104 - h_, px_ + 6, 106], fill=hexc('#35603a')); d.ellipse([px_ - 3, 102 - h_, px_ + 4, 104 - h_ // 2], fill=hexc('#4a7d4a'))
TABLE = (268, 404, 128)                                                  # x0, x1, top y
def chair(x, facing):
    d.line([x, 142, x - 2 * facing, WALL_Y + 6], fill=hexc('#9a6a3e'), width=2)
    d.line([x + 12 * facing, 142, x + 14 * facing, WALL_Y + 6], fill=hexc('#9a6a3e'), width=2)
    d.rectangle([min(x, x + 13 * facing) , 139, max(x, x + 13 * facing), 143], fill=hexc('#2f4f3f'))
    d.line([x, 141, x - 3 * facing, 112], fill=hexc('#a8743f'), width=2)
    for yy in (116, 122, 128): d.line([x - 3 * facing, yy, x, yy], fill=hexc('#a8743f'))
chair(282, 1); chair(392, -1)
d.rectangle([TABLE[0], TABLE[2], TABLE[1], TABLE[2] + 4], fill=hexc('#b4844e'))
d.line([TABLE[0], TABLE[2], TABLE[1], TABLE[2]], fill=hexc('#d0a066'))
for lx in (TABLE[0] + 10, TABLE[1] - 10): d.rectangle([lx - 2, TABLE[2] + 4, lx + 2, WALL_Y + 6], fill=hexc('#1e1e20'))
chair(318, 1); chair(360, -1)
WREATH = (336, TABLE[2])
d.ellipse([WREATH[0] - 16, WREATH[1] - 4, WREATH[0] + 16, WREATH[1] + 2], fill=hexc('#2f4a2c'))
for k in range(6): d.point((WREATH[0] - 13 + k * 5, WREATH[1] - 2), fill=hexc('#d9822f'))     # dried orange slices
CANDLES = [(WREATH[0] - 9 + k * 6, WREATH[1] - 4) for k in range(4)]
for (x, y) in CANDLES: d.rectangle([x - 1, y - 7, x + 1, y], fill=hexc('#f5efe2'))
def flames(dr):
    for (x, y) in CANDLES:
        dr.point((x, y - 9), fill=hexc('#fff3b0')); dr.point((x, y - 8), fill=hexc('#ffc25a'))
emis.append(flames)
for (x, y) in CANDLES: lights.append((x, y - 8, 46, (1.0, 0.7, 0.35), 0.45))
d.line([336, 0, 336, 70], fill=hexc('#202020'))                                         # pendant lamp
d.polygon([(336, 70), (318, 92), (354, 92)], fill=hexc('#a7a9a8')); d.line([318, 92, 354, 92], fill=hexc('#7c7e7d'))
def pendant(dr): dr.line([322, 93, 350, 93], fill=hexc('#ffe1a0'))
emis.append(pendant); lights.append((336, 110, 70, (1.0, 0.78, 0.45), 0.55))
d.rectangle([414, 120, 432, WALL_Y], outline=hexc('#c8a676'))                           # high chair (white, like the photo)
d.line([414, WALL_Y, 432, 120], fill=hexc('#f2f0ec'), width=3); d.line([418, 120, 436, WALL_Y], fill=hexc('#f2f0ec'), width=3)

# ---- TV wall ---------------------------------------------------------------------------------
d.rectangle([448, 96, 466, WALL_Y], outline=hexc('#c8a676')); d.line([450, 120, 464, 120], fill=hexc('#c8a676'))   # plant stand
for (cx, cy) in [(452, 92), (462, 116), (458, 100)]: d.ellipse([cx - 8, cy - 7, cx + 8, cy + 5], fill=hexc('#3d6b40'))
d.rectangle([484, 74, 568, 122], fill=hexc('#121418')); d.rectangle([486, 76, 566, 120], fill=hexc('#1b1f26'))   # TV
d.polygon([(490, 78), (520, 78), (500, 118), (488, 118)], fill=hexc('#20252e'))                              # reflection
d.rectangle([500, 128, 552, 131], fill=hexc('#1a1a1a'))                                                      # soundbar
d.rectangle([478, 134, 574, 150], fill=hexc('#c19a68')); d.polygon([(526, 150), (574, 150), (574, 134), (548, 134)], fill=hexc('#2c2c2e'))
d.rectangle([478, 150, 574, 160], fill=hexc('#2c2c2e'))
HOUSE = (488, 133)
d.rectangle([HOUSE[0] - 4, HOUSE[1] - 7, HOUSE[0] + 4, HOUSE[1]], fill=hexc('#f4f0ea')); d.polygon([(HOUSE[0] - 5, HOUSE[1] - 7), (HOUSE[0], HOUSE[1] - 11), (HOUSE[0] + 5, HOUSE[1] - 7)], fill=hexc('#f4f0ea'))
def house_glow(dr): dr.point((HOUSE[0], HOUSE[1] - 4), fill=hexc('#ffd27a'))
emis.append(house_glow); lights.append((HOUSE[0], HOUSE[1] - 4, 18, (1.0, 0.8, 0.45), 0.3))

# ---- corner: monstera + tall floor lamp ------------------------------------------------------
d.rectangle([598, 60, 600, WALL_Y], fill=hexc('#1c1c1c')); d.polygon([(588, 40), (610, 40), (614, 62), (584, 62)], fill=hexc('#2e3232'))
def lamp1(dr): dr.line([586, 63, 612, 63], fill=hexc('#ffe0a0'))
emis.append(lamp1); lights.append((599, 80, 130, (1.0, 0.8, 0.5), 0.7))
d.polygon([(574, 142), (602, 142), (598, WALL_Y), (578, WALL_Y)], fill=hexc('#b5683e'))
for (cx, cy, r) in [(588, 70, 13), (570, 92, 15), (606, 90, 14), (580, 112, 15), (600, 118, 13), (588, 132, 11)]:
    d.ellipse([cx - r, cy - r * 0.8, cx + r, cy + r * 0.8], fill=hexc('#2f5a32'))
    for k in range(3): d.line([cx, cy, cx + int(r * math.cos(k * 2.1 + cx)), cy + int(r * 0.8 * math.sin(k * 2.1 + cx))], fill=hexc('#e9e4dc'))   # monstera slits
    d.line([cx, cy, 588, 142], fill=hexc('#3f6e3a'))

# ---- shelf with Christmas village, book crate, moose, frames --------------------------------
d.rectangle([626, 112, 672, WALL_Y], fill=hexc('#f5f5f3')); d.rectangle([626, 112, 672, WALL_Y], outline=hexc('#cfcfcb'))
d.line([649, 112, 649, WALL_Y], fill=hexc('#cfcfcb')); d.line([626, 140, 672, 140], fill=hexc('#cfcfcb'))
for (x0, y0, y1) in ((628, 114, 139), (651, 114, 139), (628, 142, 166), (651, 142, 166)):
    x = x0
    while x < x0 + 19:
        w = rnd.randint(2, 4); c = rnd.choice(['#8c3b3b', '#3b5a8c', '#d9b13b', '#4a7a4a', '#e8e2d4', '#6a4a8a'])
        d.rectangle([x, y0 + rnd.randint(0, 6), x + w - 1, y1], fill=hexc(c)); x += w
VILLAGE = [(632, 112, '#e8a0a8'), (641, 112, '#9fd0d8'), (652, 112, '#f0e0c0'), (662, 112, '#e8a0a8')]
for (x, y, c) in VILLAGE:
    d.rectangle([x - 4, y - 8, x + 4, y], fill=hexc(c)); d.polygon([(x - 5, y - 8), (x, y - 13), (x + 5, y - 8)], fill=hexc('#2f8a8a'))
def village(dr):
    for (x, y, c) in VILLAGE: dr.point((x - 2, y - 4), fill=hexc('#ffd878')); dr.point((x + 2, y - 4), fill=hexc('#ffd878'))
emis.append(village)
for (x, y, c) in VILLAGE[::2]: lights.append((x + 4, y - 5, 26, (1.0, 0.8, 0.45), 0.3))
d.rectangle([606, 150, 622, WALL_Y], fill=hexc('#d9b98c')); d.rectangle([608, 146, 620, 158], fill=hexc('#a83a3a'))   # book crate
d.rectangle([676, 148, 700, WALL_Y], fill=hexc('#3d5a7a')); d.ellipse([678, 136, 698, 156], fill=hexc('#a8d850'))     # box + beach ball
d.polygon([(658, 64), (668, 58), (678, 64), (674, 76), (668, 80), (662, 76)], fill=hexc('#fbfbf9'), outline=hexc('#b9b6ae'))   # paper moose head
d.line([668, 58, 668, 80], fill=hexc('#d6d3cc')); d.line([662, 70, 674, 70], fill=hexc('#e2dfd8'))
d.polygon([(668, 80), (664, 74), (672, 74)], fill=hexc('#d9d9d6'))
for s in (-1, 1): d.line([668 + 6 * s, 60, 668 + 16 * s, 48], fill=hexc('#c9a26a'), width=2); d.line([668 + 12 * s, 54, 668 + 12 * s, 46], fill=hexc('#c9a26a'), width=2)
for (x0, y0, x1, y1, c) in [(690, 74, 708, 88, '#151515'), (712, 60, 740, 82, '#f4f4f2'), (714, 90, 728, 100, '#151515'), (746, 62, 764, 104, '#151515')]:
    d.rectangle([x0, y0, x1, y1], fill=hexc(c)); d.rectangle([x0 + 2, y0 + 2, x1 - 2, y1 - 2], fill=hexc('#fbfbf9'))
    d.rectangle([x0 + 4, y0 + 4, x1 - 4, y1 - 4], fill=hexc(rnd.choice(['#5a6a80', '#8aa0b8', '#3a3a3a'])))

# ---- teal sofa with blankets + black reading lamp --------------------------------------------
d.rectangle([706, 112, 709, WALL_Y], fill=hexc('#1c1c1c'))
d.line([707, 112, 690, 126], fill=hexc('#1c1c1c'), width=2); d.ellipse([684, 122, 694, 130], fill=hexc('#1c1c1c'))
def lamp2(dr): dr.point((689, 131), fill=hexc('#ffe0a0')); dr.point((690, 131), fill=hexc('#ffe0a0'))
emis.append(lamp2); lights.append((690, 150, 95, (1.0, 0.8, 0.5), 0.6)); lights.append((625, 185, 70, (1.0, 0.8, 0.55), 0.35))
d.rounded_rectangle([712, 118, 800, 160], 6, fill=hexc('#1f5a66'))                # back cushions
d.rounded_rectangle([708, 146, 800, WALL_Y + 10], 5, fill=hexc('#24697a'))        # seat
d.rounded_rectangle([704, 130, 720, WALL_Y + 10], 5, fill=hexc('#1c5260'))        # arm
d.polygon([(730, 140), (770, 136), (785, 160), (742, 166)], fill=hexc('#3a2c24'))  # brown throw
d.polygon([(760, 138), (800, 140), (800, 168), (772, 170)], fill=hexc('#2e3036'))  # grey blanket
# coffee table (live edge, hairpin legs) + rug in front of the sofa
d.ellipse([520, 186, 720, 216], fill=hexc('#d8d2c4'))
d.polygon([(560, 182), (690, 180), (694, 186), (556, 188)], fill=hexc('#e8c088')); d.line([556, 188, 694, 186], fill=hexc('#b48a58'))
for lx in (566, 684): d.line([lx, 188, lx - 4, 200], fill=hexc('#1a1a1a')); d.line([lx, 188, lx + 4, 200], fill=hexc('#1a1a1a'))
d.ellipse([620, 177, 628, 183], fill=hexc('#f4f4f2'))                              # mug

# ---- lighting: dark blue ambient + warm pools, posterised and dithered -----------------------
arr = np.array(base, float) / 255
yy, xx = np.mgrid[0:H, 0:W]
light = np.zeros((H, W, 3)) + np.array([0.33, 0.29, 0.34])
for (lx, ly, r, col, s) in lights:
    dist = np.hypot(xx - lx, (yy - ly) * 1.1)
    f = np.clip(1 - dist / r, 0, 1) ** 1.6 * s
    light += f[..., None] * np.array(col)
# quantise to bands with ordered dithering so it reads as pixel art, not a gradient
bayer = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
B = bayer[yy % 4, xx % 4][..., None]
bands = 8
light = np.floor(np.clip(light, 0, 1.6) * bands + B) / bands
out = np.clip(arr * light * 1.08, 0, 1)
img = Image.fromarray((out * 255).astype(np.uint8))
dd = ImageDraw.Draw(img)
for fn in emis: fn(dd)
os.makedirs('/home/user/hra/assets', exist_ok=True)
img.save('/home/user/hra/assets/obyvak.png')
base.save('/home/user/hra/assets/obyvak_den.png')
import json
json.dump({'tree': TREE, 'wall_y': WALL_Y, 'w': W, 'h': H, 'table': TABLE, 'sofa_x': 750}, open('/home/user/hra/assets/obyvak.json', 'w'))
print('ok')
