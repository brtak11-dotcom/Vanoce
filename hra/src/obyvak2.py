"""Obývák 2.0: stejná místnost podle fotek, ale rozdělená na vrstvy, aby ji hra mohla skutečně nasvítit.

  obyvak.png        barvy bez světla (albedo) + jemné kontaktní stíny, světlo počítá hra
  obyvak_venku.png  co je za sklem (svítí samo, nezávisle na lampách)
  obyvak_lampy.png  rozsvícené části lamp a vánočního městečka (jde plynule zhasnout)
  room.js           pozice žárovek, svíček a světýlek
"""
import math, random, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, WALL_Y = 800, 224, 168
hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
rnd = random.Random(11)
mix = lambda a, b, t: tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))

base = Image.new('RGB', (W, H)); d = ImageDraw.Draw(base)
out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); do = ImageDraw.Draw(out)
lam = Image.new('RGBA', (W, H), (0, 0, 0, 0)); dl = ImageDraw.Draw(lam)

def _dark(draw, a, blur):
    """a blurred dark shape on what is already painted: furniture sits on the floor instead of floating over it"""
    global base, d
    m = Image.new('L', (W, H), 0); draw(ImageDraw.Draw(m), int(255 * a)); m = np.array(m.filter(ImageFilter.GaussianBlur(blur)), float) / 255
    base = Image.fromarray(np.clip(np.array(base, float) * (1 - m)[..., None], 0, 255).astype(np.uint8)); d = ImageDraw.Draw(base)
def soft(box, a, blur=4): _dark(lambda q, v: q.ellipse(box, fill=v), a, blur)
def soft_rect(box, a, blur=4): _dark(lambda q, v: q.rectangle(box, fill=v), a, blur)

# ---- wall: warm plaster, faint brushed texture --------------------------------------------------
wall = np.zeros((H, W, 3)) + np.array(hx('#e6dfd8'))
nr = np.random.RandomState(3)
n = nr.rand(H // 8 + 2, W // 8 + 2); n = np.array(Image.fromarray((n * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC), float) / 255 - 0.5
wall += n[..., None] * 9
spk = nr.rand(H, W); wall[spk > 0.985] -= 6; wall[spk < 0.012] += 5
base.paste(Image.fromarray(np.clip(wall, 0, 255).astype(np.uint8))); d = ImageDraw.Draw(base)

# ---- floor: oak planks in perspective, every plank its own tone and grain -----------------------
y, row = WALL_Y, 0
while y < H:
    h = 4 + row
    x = -rnd.randint(0, 90)
    while x < W:
        w = rnd.randint(70, 130) + row * 8
        t = rnd.random(); c = mix(hx('#a27c54'), hx('#c39c6e'), t)
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=c)
        for _ in range(int(w * h / 26)):                                        # grain
            gx, gy, gl = x + rnd.randint(0, w - 2), y + rnd.randint(1, max(1, h - 1)), rnd.randint(4, 18)
            d.line([gx, gy, min(gx + gl, x + w - 2), gy], fill=mix(c, hx('#6e4c30'), rnd.choice([0.12, 0.2, 0.28])))
        d.line([x, y, x + w - 1, y], fill=mix(c, hx('#ffe6bc'), 0.22))            # lit front edge
        d.line([x, y + h - 1, x + w - 1, y + h - 1], fill=mix(c, hx('#4a3020'), 0.5))
        d.line([x + w - 1, y, x + w - 1, y + h - 1], fill=mix(c, hx('#4a3020'), 0.55))
        x += w
    y += h; row += 1
d.rectangle([0, WALL_Y - 5, W, WALL_Y - 1], fill=hx('#f2eee8')); d.line([0, WALL_Y - 5, W, WALL_Y - 5], fill=hx('#ffffff')); d.line([0, WALL_Y - 1, W, WALL_Y - 1], fill=hx('#a89a8a'))
soft_rect([0, WALL_Y - 2, W, WALL_Y + 5], 0.32, 4)
soft_rect([0, -12, W, 4], 0.4, 14)

# ---- terrace door: a snowy blue garden outside --------------------------------------------------
d.rectangle([13, 29, 133, WALL_Y - 2], fill=hx('#f6f4f0')); d.rectangle([13, 29, 133, 30], fill=hx('#ffffff')); d.rectangle([17, 33, 128, WALL_Y - 4], fill=hx('#b8b4ae'))
sky = np.zeros((H, W, 4), np.uint8)
for yy in range(35, WALL_Y - 4):
    k = (yy - 35) / 95
    sky[yy, 19:128] = (*mix(hx('#0b1230'), hx('#33457e'), min(1, k) ** 1.3), 255)
out.paste(Image.fromarray(sky), (0, 0)); do = ImageDraw.Draw(out)
for i in range(26): do.point((rnd.randint(20, 95), rnd.randint(36, 78)), fill=(*mix(hx('#5a6aa0'), hx('#dfe8ff'), rnd.random()), 255))
def pine(dr, cx, by, h, c, sn):
    for k in range(5):
        ty = by - h + k * h * 0.17; w_ = h * (0.09 + 0.075 * k)
        dr.polygon([(cx, ty), (cx - w_, ty + h * 0.3), (cx + w_, ty + h * 0.3)], fill=(*hx(c), 255))
        dr.polygon([(cx, ty), (cx - w_ * 0.85, ty + h * 0.27), (cx - w_ * 0.3, ty + h * 0.2), (cx + w_ * 0.05, ty + h * 0.25), (cx + w_ * 0.3, ty + h * 0.15)], fill=(*hx(sn), 255))
do.polygon([(19, 118), (45, 111), (75, 116), (128, 109), (128, 140), (19, 140)], fill=(*hx('#2b3a6e'), 255))
for (cx, by, h, c, sn) in [(24, 126, 46, '#101a38', '#4c609a'), (92, 126, 54, '#101a38', '#4c609a'), (60, 131, 70, '#0c142e', '#6278b4')]: pine(do, cx, by, h, c, sn)
do.polygon([(19, 130), (50, 127), (90, 131), (128, 127), (128, WALL_Y - 5), (19, WALL_Y - 5)], fill=(*hx('#5a6eac'), 255))
for yy in range(131, WALL_Y - 5, 3):
    for _ in range(4): xx = rnd.randint(19, 118); do.line([xx, yy, xx + rnd.randint(4, 14), yy], fill=(*rnd.choice([hx('#7488c4'), hx('#4c5e9a')]), 255))
do.rectangle([24, 138, 48, 140], fill=(*hx('#c8d6f8'), 255)); do.rectangle([24, 141, 48, 143], fill=(*hx('#232c4c'), 255))   # bench under snow
for lx in (26, 46): do.rectangle([lx, 143, lx + 1, 152], fill=(*hx('#1b2340'), 255))
do.rectangle([72, 34, 74, WALL_Y - 5], fill=(0, 0, 0, 0)); d.rectangle([72, 33, 75, WALL_Y - 4], fill=hx('#f6f4f0')); d.line([75, 33, 75, WALL_Y - 4], fill=hx('#c0bab2'))
d.rectangle([69, 98, 71, 108], fill=hx('#8a8680'))                               # handle
sheen = Image.new('RGBA', (W, H), (0, 0, 0, 0)); q = ImageDraw.Draw(sheen); q.polygon([(30, 35), (44, 35), (22, 95), (19, 95), (19, 66)], fill=(190, 210, 255, 18)); q.polygon([(84, 35), (92, 35), (76, 82), (76, 60)], fill=(190, 210, 255, 16))   # glass sheen
out.alpha_composite(sheen); arr = np.array(out); arr[:, :19] = 0; arr[:35] = 0; arr[:, 72:76] = 0; out = Image.fromarray(arr); do = ImageDraw.Draw(out)
# paper star
STAR = (34, 72)
pts = []
for k in range(24):
    r = 13 if k % 2 == 0 else 5.5; a = k * math.pi / 12; pts.append((STAR[0] + r * math.cos(a), STAR[1] + r * math.sin(a)))
do.line([STAR[0], 35, STAR[0], STAR[1] - 12], fill=(*hx('#a8a08e'), 255)); do.polygon(pts, fill=(*hx('#ffe9b4'), 255))
for k in range(12):
    a = k * math.pi / 6; do.line([STAR[0], STAR[1], STAR[0] + 12 * math.cos(a), STAR[1] + 12 * math.sin(a)], fill=(*hx('#fffaea'), 255))
do.ellipse([STAR[0] - 3, STAR[1] - 3, STAR[0] + 3, STAR[1] + 3], fill=(*hx('#ffffff'), 255))
# curtain with real folds
for x in range(95, 152):
    f = 0.5 + 0.5 * math.sin((x - 95) / 57 * math.pi * 11 + math.sin(x / 9.0))
    top = 23; bot = WALL_Y + 1 + int(1.5 * math.sin((x - 95) / 57 * math.pi * 11))
    for yy in range(top, bot):
        t = f * (0.7 + 0.3 * (yy - top) / (bot - top)); d.point((x, yy), fill=mix(hx('#b9b0a6'), hx('#fbf8f2'), t))
do.rectangle([95, 23, 151, H], fill=(0, 0, 0, 0))
soft_rect([152, 26, 156, WALL_Y], 0.3, 3)
d.rectangle([0, 20, 162, 22], fill=hx('#3c3632')); d.line([0, 20, 162, 20], fill=hx('#6c625a')); d.ellipse([159, 18, 165, 24], fill=hx('#4c443e'))
for x in range(96, 152, 5): d.rectangle([x, 21, x + 1, 24], fill=hx('#5c524a'))
FAIRY = [(x, 24 + int(4 * abs(math.sin(x / 9.0)))) for x in range(2, 162, 6)]
for i in range(len(FAIRY) - 1): d.line([FAIRY[i], FAIRY[i + 1]], fill=hx('#4a5a3a'))

# ---- the tree: layered boughs, light tips, dark heart -------------------------------------------
CX, TOP, BOT = 178, 22, 166
soft([CX - 62, 166, CX + 62, 186], 0.55, 6)
d.rectangle([CX - 4, BOT - 6, CX + 4, BOT + 8], fill=hx('#5e3c26')); d.rectangle([CX - 4, BOT - 6, CX - 2, BOT + 8], fill=hx('#7a5236'))
d.polygon([(CX - 17, BOT + 11), (CX + 17, BOT + 11), (CX + 13, BOT + 5), (CX - 13, BOT + 5)], fill=hx('#b98f60')); d.line([CX - 13, BOT + 5, CX + 13, BOT + 5], fill=hx('#dcb684'))
hw = lambda yy: 3 + (yy - TOP) * 0.475
d.polygon([(CX, TOP + 4), (CX - hw(BOT) * 0.62, BOT - 10), (CX + hw(BOT) * 0.62, BOT - 10)], fill=hx('#0f2418'))
G = [hx(c) for c in ('#143022', '#1c4230', '#27563c', '#376f49', '#4f8a58', '#76a869')]
tiers = 13
for t in range(tiers - 1, -1, -1):                                              # bottom tiers first; upper ones overlap them
    y0 = TOP + (BOT - TOP - 12) * (t / tiers) ** 1.03
    spread = hw(y0 + 16); nb = 7 + t * 2
    for b in sorted(range(nb), key=lambda b: -abs(b - (nb - 1) / 2)):           # outer boughs first, the ones facing us last
        u = (b / (nb - 1)) * 2 - 1; u += rnd.uniform(-0.05, 0.05)
        L = spread * (0.86 + rnd.uniform(-0.08, 0.1)); ex = CX + u * L; drop = 13 + 5 * (1 - abs(u)) + rnd.uniform(-1.5, 2)
        steps = int(max(9, abs(u) * L * 0.8 + 6))
        for s in range(steps + 1):
            q = s / steps; px = CX + (ex - CX) * q; py = y0 + drop * (q ** 0.75) - 3.2 * max(0, q - 0.72) * 3
            nl = 2 + 3.4 * math.sin(math.pi * min(1, q * 0.85 + 0.15))
            lum = 0.6 + q * 2.6 + (0.6 if u < 0 else 0) + rnd.uniform(-0.6, 0.6)
            for sd in (-1, 1):
                c = G[int(max(0, min(4, lum + (0.7 if sd < 0 else -0.9))))]
                d.line([px, py, px + (u * 2.4 + rnd.uniform(-1, 1)), py + sd * nl * (0.55 if sd < 0 else 1)], fill=c)
        d.point((ex, y0 + drop - 2), fill=G[5]); d.point((ex - (1 if u > 0 else -1), y0 + drop - 2), fill=G[4])
for k in range(9): d.line([CX, TOP - 3 + k, CX + (k % 3 - 1) * (k // 2), TOP + k + 2], fill=G[3 if k % 2 else 2])
BULBS = []                                                                      # strings of lights swooping round the tree
for s in range(8):
    yb = TOP + 17 + s * 16.5; w_ = hw(yb) * 0.93; n_ = 3 + int(w_ / 5.2)
    for i in range(n_):
        u = (i / max(1, n_ - 1)) * 2 - 1; BULBS.append((round(CX + u * w_), round(yb + 6 * (1 - u * u) + 3 * u + rnd.uniform(-1, 1))))

# ---- dining corner -------------------------------------------------------------------------------
for (x0, x1) in ((262, 330), (336, 410)):
    soft_rect([x0 + 2, 54, x1 + 3, 117], 0.22, 3)
    d.rectangle([x0, 51, x1, 112], fill=hx('#f6f3ee')); d.rectangle([x0, 51, x1, 51], fill=hx('#ffffff')); d.rectangle([x0 + 3, 54, x1 - 3, 109], fill=hx('#8f897f'))
    for yy in range(54, 109):
        do.line([x0 + 3, yy, x1 - 3, yy], fill=(*mix(hx('#121a3c'), hx('#3a4c86'), (yy - 54) / 60), 255))
    for yy in range(57, 109, 6):
        do.rectangle([x0 + 3, yy, x1 - 3, yy + 2], fill=(0, 0, 0, 0)); d.rectangle([x0 + 3, yy, x1 - 3, yy + 2], fill=hx('#d9d1c6')); d.line([x0 + 3, yy, x1 - 3, yy], fill=hx('#f5efe5')); d.line([x0 + 3, yy + 2, x1 - 3, yy + 2], fill=hx('#a89f93'))
    d.rectangle([x0 - 3, 111, x1 + 3, 113], fill=hx('#fbf8f3')); d.line([x0 - 3, 114, x1 + 3, 114], fill=hx('#b4aa9e'))
before = np.array(base).astype(int)                                               # whatever is painted from here on hides the glass behind it
def bush(px, h_, c):
    d.polygon([(px - 5, 103), (px + 5, 103), (px + 3, 111), (px - 3, 111)], fill=hx('#b5683e')); d.rectangle([px - 5, 102, px + 5, 104], fill=hx('#cf8354')); d.line([px + 3, 105, px + 2, 110], fill=hx('#8a4a2a'))
    for _ in range(46):
        a = rnd.uniform(0, 2 * math.pi); r = rnd.random() ** 0.6; x = px + math.cos(a) * r * 7; yy = 102 - h_ * 0.55 + math.sin(a) * r * h_ * 0.62
        t = 0.5 - 0.5 * math.sin(a) * r; do_c = mix(hx('#234a2c'), hx(c), t); d.line([x, yy, x + rnd.choice([-2, 2]), yy - 1], fill=do_c)
for (px_, h_, c) in [(272, 10, '#6fa05a'), (290, 14, '#5c9458'), (318, 9, '#8ab464'), (350, 12, '#6fa05a'), (372, 15, '#5c9458'), (398, 10, '#7fae62')]: bush(px_, h_, c)
soft([258, 168, 416, 184], 0.45, 6)
def chair(x, f):
    leg, hi = hx('#8a5a34'), hx('#bd8650')
    for (a, b, w_) in (((x, 142), (x - 2 * f, WALL_Y + 7), 2), ((x + 12 * f, 142), (x + 14 * f, WALL_Y + 7), 2)): d.line([a, b], fill=leg, width=w_); d.line([(a[0] - 1, a[1]), (b[0] - 1, b[1])], fill=hi)
    d.line([x - 1 * f, 156, x + 13 * f, 156], fill=leg)
    xa, xb = min(x, x + 13 * f), max(x, x + 13 * f)
    d.rounded_rectangle([xa - 1, 138, xb + 1, 143], 2, fill=hx('#2f5a48')); d.line([xa, 138, xb, 138], fill=hx('#5a8a72')); d.line([xa, 143, xb, 143], fill=hx('#1c3a2e'))
    d.line([x, 141, x - 3 * f, 110], fill=leg, width=2); d.line([x - 1, 141, x - 3 * f - 1, 110], fill=hi)
    for yy in (113, 119, 125): d.line([x - 3 * f - 1, yy, x + 1 * f, yy], fill=hi); d.line([x - 3 * f - 1, yy + 1, x + 1 * f, yy + 1], fill=leg)
chair(282, 1); chair(392, -1)
T0, T1, TY = 266, 406, 128
d.rectangle([T0, TY, T1, TY + 5], fill=hx('#b07c48')); d.line([T0, TY, T1, TY], fill=hx('#e6b87c')); d.line([T0, TY + 1, T1, TY + 1], fill=hx('#c8965c')); d.line([T0, TY + 5, T1, TY + 5], fill=hx('#6e4626'))
for i in range(22): x = rnd.randint(T0, T1 - 14); d.line([x, TY + 2 + i % 3, x + rnd.randint(5, 14), TY + 2 + i % 3], fill=hx('#94643a'))
for lx in (T0 + 11, T1 - 11): d.rectangle([lx - 2, TY + 6, lx + 2, WALL_Y + 7], fill=hx('#2a282c')); d.line([lx - 2, TY + 6, lx - 2, WALL_Y + 7], fill=hx('#57525a'))
d.polygon([(322, TY), (350, TY), (350, TY + 13), (336, TY + 17), (322, TY + 13)], fill=hx('#efe4cd')); d.line([322, TY + 12, 336, TY + 16], fill=hx('#b8362c')); d.line([336, TY + 16, 350, TY + 12], fill=hx('#b8362c'))   # cream runner hanging over the edge
for (sx, sy) in ((336, 134), (330, 136), (342, 136)): d.point((sx, sy), fill=hx('#b8362c')); d.point((sx - 1, sy), fill=hx('#1c6a58')); d.point((sx + 1, sy), fill=hx('#1c6a58'))
chair(318, 1); chair(360, -1)
for k in range(120):                                                            # advent wreath
    a = rnd.uniform(0, 2 * math.pi); x = 336 + math.cos(a) * rnd.uniform(9, 17); yy = 126 + math.sin(a) * 3
    d.line([x, yy, x + rnd.choice([-2, -1, 1, 2]), yy - rnd.randint(0, 2)], fill=hx(rnd.choice(['#1f4a2a', '#2f6638', '#4a8650'])))
for (x, yy, c) in [(323, 126, '#c8303a'), (331, 128, '#e8963a'), (342, 128, '#c8303a'), (349, 126, '#e8963a')]: d.ellipse([x - 1, yy - 1, x + 1, yy + 1], fill=hx(c))
CANDLES = [(327, 124), (333, 126), (339, 126), (345, 124)]
for i, (x, yy) in enumerate(CANDLES): h_ = 9 + (i * 5) % 4; d.rectangle([x - 1, yy - h_, x + 1, yy], fill=hx('#f6eddc')); d.line([x + 1, yy - h_, x + 1, yy], fill=hx('#d4c4ac'))
FLAMES = [(x, yy - (9 + (i * 5) % 4) - 2) for i, (x, yy) in enumerate(CANDLES)]
d.line([336, 0, 336, 70], fill=hx('#2a2624'))
d.polygon([(332, 70), (340, 70), (356, 91), (316, 91)], fill=hx('#6d7472')); d.polygon([(332, 70), (335, 70), (326, 91), (316, 91)], fill=hx('#a4aca8')); d.polygon([(338, 70), (340, 70), (356, 91), (349, 91)], fill=hx('#4c5250')); d.rectangle([333, 67, 339, 70], fill=hx('#b08a4a'))
dl.ellipse([317, 89, 355, 93], fill=(*hx('#ffe6ac'), 255)); dl.ellipse([328, 89, 344, 93], fill=(*hx('#fffbe8'), 255))
# white high chair
for a, b in (((416, WALL_Y + 4), (432, 122)), ((434, WALL_Y + 4), (418, 122))): d.line([a, b], fill=hx('#f4f1ec'), width=3); d.line([(a[0] + 2, a[1]), (b[0] + 2, b[1])], fill=hx('#b8b0a6'))
d.rectangle([415, 134, 435, 137], fill=hx('#c79e6a')); d.rectangle([414, 119, 436, 122], fill=hx('#c79e6a')); d.line([414, 119, 436, 119], fill=hx('#ecc894'))

# ---- TV wall -------------------------------------------------------------------------------------
for lx in (449, 465): d.line([lx, 128, lx + (-2 if lx < 455 else 2), WALL_Y + 3], fill=hx('#b98a58'), width=2)
d.polygon([(448, 117), (466, 117), (463, 133), (451, 133)], fill=hx('#4d7488')); d.polygon([(459, 117), (466, 117), (463, 133), (458, 133)], fill=hx('#345263')); d.rectangle([447, 116, 467, 118], fill=hx('#7aa2b4')); d.rectangle([447, 131, 467, 133], fill=hx('#b98a58'))
for (cx, cy, r, a0) in [(452, 88, 9, 0.2), (464, 100, 9, -0.3), (456, 106, 8, 0.1), (447, 101, 7, 0.4), (461, 84, 7, -0.2)]:
    d.line([457, 118, cx, cy], fill=hx('#4a7a44')); d.ellipse([cx - r, cy - r * 0.7, cx + r, cy + r * 0.7], fill=hx('#2f6238')); d.chord([cx - r, cy - r * 0.7, cx + r, cy + r * 0.7], 180, 360, fill=hx('#4a8650')); d.line([cx - r + 2, cy, cx + r - 2, cy], fill=hx('#86b878'))
soft_rect([486, 78, 571, 126], 0.45, 4)
d.rounded_rectangle([483, 73, 569, 123], 1, fill=hx('#141418')); d.line([484, 73, 568, 73], fill=hx('#4a4a52')); d.rectangle([486, 76, 566, 120], fill=hx('#0a0a0e'))
d.rectangle([500, 128, 552, 131], fill=hx('#201e22')); d.line([500, 128, 552, 128], fill=hx('#4c484e'))
soft([474, 160, 580, 178], 0.6, 5)
d.rectangle([476, 134, 576, 162], fill=hx('#b98a58')); d.rectangle([476, 134, 576, 135], fill=hx('#e4b984'))
for i in range(60): x = rnd.randint(477, 560); yy = rnd.randint(137, 161); d.line([x, yy, min(575, x + rnd.randint(5, 16)), yy], fill=hx(rnd.choice(['#a4774a', '#c99a66', '#97693f'])))
d.rectangle([478, 150, 574, 161], fill=hx('#2c2a30')); d.line([478, 150, 574, 150], fill=hx('#4c4850')); d.rectangle([543, 137, 574, 149], fill=hx('#2c2a30')); d.line([543, 137, 574, 137], fill=hx('#4c4850'))
for x in (510, 542): d.line([x, 151, x, 161], fill=hx('#16151a')); d.line([x + 1, 151, x + 1, 161], fill=hx('#48444c'))
for x in (478, 572): d.rectangle([x, 162, x + 2, 168], fill=hx('#1c1a1e'))
d.polygon([(482, 126), (488, 120), (494, 126)], fill=hx('#fbf6ee')); d.rectangle([483, 126, 493, 133], fill=hx('#efe8dc')); d.line([493, 126, 493, 133], fill=hx('#c4b8a8'))
dl.rectangle([485, 128, 487, 130], fill=(*hx('#ffd88a'), 255)); dl.rectangle([489, 128, 491, 133], fill=(*hx('#ffc46a'), 255))

# ---- monstera + floor lamp ------------------------------------------------------------------------
soft([572, 162, 618, 176], 0.5, 4)
d.rectangle([598, 60, 600, WALL_Y + 2], fill=hx('#2c2a2c')); d.line([598, 60, 598, WALL_Y + 2], fill=hx('#6a625c')); d.ellipse([590, WALL_Y, 608, WALL_Y + 4], fill=hx('#2c2a2c'))
d.polygon([(588, 39), (610, 39), (615, 62), (583, 62)], fill=hx('#c8b492'))
for yy in range(39, 63):
    k = (yy - 39) / 23; xa, xb = 588 - 5 * k, 610 + 5 * k
    for x in range(int(xa), int(xb) + 1):
        u = abs((x - 599) / 15); dl.point((x, yy), fill=(*mix(hx('#fff0c0'), hx('#e0954a'), min(1, u * 0.9 + (1 - k) * 0.25)), 255))
dl.line([583, 62, 615, 62], fill=(*hx('#fff4d0'), 255)); dl.line([588, 39, 610, 39], fill=(*hx('#fff4d0'), 255))
d.polygon([(573, 142), (603, 142), (598, WALL_Y + 4), (578, WALL_Y + 4)], fill=hx('#b5633a')); d.rectangle([571, 140, 605, 145], fill=hx('#cb7a4c')); d.line([571, 140, 605, 140], fill=hx('#e8a070')); d.polygon([(594, 146), (602, 146), (598, WALL_Y + 4), (592, WALL_Y + 4)], fill=hx('#8a4426'))
def leaf(cx, cy, r, ang, c):
    ca, sa = math.cos(ang), math.sin(ang); P = lambda u, v: (cx + (u * ca - v * sa) * r, cy + (u * sa + v * ca) * r * 0.86)
    ptsl = []
    for k in range(40):
        a = k / 40 * 2 * math.pi; rr = 1 - 0.18 * (0.5 + 0.5 * math.cos(a)) ** 6
        if 0.7 < a < 5.6: rr -= 0.34 * max(0, math.sin(a * 5.0)) ** 6                       # deep splits
        ptsl.append(P(math.cos(a) * rr * (1.12 if abs(a - math.pi) > 2.4 else 1), math.sin(a) * rr))
    d.polygon([(x + 1, yy + 2) for x, yy in ptsl], fill=hx('#16331f')); d.polygon(ptsl, fill=hx(c))
    hi = mix(hx(c), hx('#a8d08a'), 0.42)
    d.line([P(-0.85, 0), P(0.95, 0)], fill=hi)
    for q in (-0.45, -0.1, 0.25, 0.55):
        for s in (-1, 1): d.line([P(q, 0), P(q + 0.28, s * 0.62 * (1 - abs(q) * 0.5))], fill=hi)
for (cx, cy, r, a, c) in [(589, 71, 14, -1.4, '#2f6a3a'), (570, 93, 16, 2.9, '#2a5f36'), (607, 93, 15, 0.2, '#28593a'), (578, 114, 16, 2.6, '#34743f'), (601, 119, 14, 0.7, '#2f6a3a'), (588, 131, 12, 1.5, '#3c7e46')]:
    d.line([588, 141, cx, cy], fill=hx('#4f7f42')); leaf(cx, cy, r, a, c)

# ---- shelf, village, moose, frames ----------------------------------------------------------------
soft_rect([628, 116, 677, WALL_Y], 0.3, 4); soft([620, 162, 680, 176], 0.45, 4)
d.rectangle([624, 111, 674, WALL_Y + 2], fill=hx('#f3f0eb')); d.rectangle([624, 111, 674, 112], fill=hx('#ffffff')); d.line([674, 111, 674, WALL_Y + 2], fill=hx('#bcb4aa'))
for (x0, y0, x1, y1) in ((627, 115, 647, 138), (651, 115, 671, 138), (627, 142, 647, 166), (651, 142, 671, 166)):
    d.rectangle([x0, y0, x1, y1], fill=hx('#8f867e')); d.line([x0, y0, x1, y0], fill=hx('#6a625c')); x = x0
    while x < x1 - 1:
        w_ = min(rnd.randint(2, 4), x1 - x); c = hx(rnd.choice(['#8c3b3b', '#3b5a8c', '#d9b13b', '#4a7a4a', '#e8e2d4', '#6a4a8a', '#c46a3a'])); ty = y0 + rnd.randint(2, 8)
        d.rectangle([x, ty, x + w_ - 1, y1], fill=c); d.line([x, ty, x, y1], fill=mix(c, (255, 255, 255), 0.35)); d.line([x, ty + 3, x + w_ - 1, ty + 3], fill=mix(c, (255, 240, 200), 0.5)); x += w_
VILLAGE = [(632, '#e8a0a8', 11, 8), (642, '#9fd0d8', 15, 8), (653, '#f0e0c0', 10, 10), (664, '#e0909a', 13, 8)]
for (x, c, h_, w_) in VILLAGE:
    c = hx(c); d.rectangle([x - w_ // 2, 111 - h_, x + w_ // 2, 110], fill=c); d.line([x + w_ // 2, 111 - h_, x + w_ // 2, 110], fill=mix(c, (0, 0, 0), 0.25))
    d.polygon([(x - w_ // 2 - 1, 111 - h_), (x, 105 - h_), (x + w_ // 2 + 1, 111 - h_)], fill=hx('#f4f6fa')); d.polygon([(x, 105 - h_), (x + w_ // 2 + 1, 111 - h_), (x, 111 - h_)], fill=hx('#c4cede'))
    for (wx, wy) in ((x - 2, 113 - h_), (x + 1, 113 - h_), (x - 1, 118 - h_)):
        if wy < 109: dl.rectangle([wx, wy, wx + 1, wy + 1], fill=(*hx('#ffd070'), 255))
for x in range(626, 673, 3): d.point((x, 110), fill=hx('#ffffff'))
d.rectangle([606, 152, 621, WALL_Y + 3], fill=hx('#caa474'));
for yy in (156, 161, 166): d.line([606, yy, 621, yy], fill=hx('#8f6c44'))
d.rectangle([608, 145, 613, 152], fill=hx('#a83a3a')); d.rectangle([614, 147, 619, 152], fill=hx('#3b5a8c'))
soft([674, 162, 706, 176], 0.45, 3)
d.rectangle([677, 150, 700, WALL_Y + 3], fill=hx('#3d5a7a')); d.line([677, 150, 700, 150], fill=hx('#6a88a8')); d.rectangle([695, 151, 700, WALL_Y + 3], fill=hx('#2c4460'))
d.ellipse([678, 132, 699, 152], fill=hx('#8cba3c')); d.ellipse([680, 133, 692, 144], fill=hx('#b4dc5e')); d.arc([682, 132, 695, 152], 80, 280, fill=hx('#f4f8e0'))
# paper moose: faceted
soft_rect([659, 60, 682, 84], 0.3, 3)
d.polygon([(657, 62), (668, 57), (668, 72)], fill=hx('#ffffff')); d.polygon([(679, 62), (668, 57), (668, 72)], fill=hx('#dcd6ce')); d.polygon([(657, 62), (668, 72), (663, 82)], fill=hx('#ece7e0')); d.polygon([(679, 62), (668, 72), (673, 82)], fill=hx('#c4bcb2')); d.polygon([(663, 82), (668, 72), (673, 82), (668, 86)], fill=hx('#f6f2ec'))
d.point((663, 67), fill=hx('#3a3230')); d.point((673, 67), fill=hx('#3a3230'))
for s in (-1, 1):
    for (a, b, e, f) in ((6, 60, 17, 47), (11, 54, 10, 44), (14, 50, 21, 49)): d.line([668 + a * s, b, 668 + e * s, f], fill=hx('#b98a58'), width=2)
def frame(x0, y0, x1, y1, c, art):
    soft_rect([x0 + 2, y0 + 2, x1 + 3, y1 + 4], 0.3, 2)
    d.rectangle([x0, y0, x1, y1], fill=hx(c)); d.line([x0, y0, x1, y0], fill=mix(hx(c), (255, 255, 255), 0.35)); d.rectangle([x0 + 2, y0 + 2, x1 - 2, y1 - 2], fill=hx('#fbf8f2')); art(x0 + 4, y0 + 4, x1 - 4, y1 - 4)
def art_hills(a, b, c, e): d.rectangle([a, b, c, e], fill=hx('#f0b878')); d.polygon([(a, e), (a, e - 4), ((a + c) / 2, e - 8), (c, e - 3), (c, e)], fill=hx('#6a5a8a')); d.ellipse([c - 5, b + 1, c - 2, b + 4], fill=hx('#fff2c8'))
def art_two(a, b, c, e): d.rectangle([a, b, c, e], fill=hx('#8fb0c8')); m = (a + c) // 2; d.ellipse([m - 6, b + 3, m - 1, b + 8], fill=hx('#f0b490')); d.arc([m - 7, b + 2, m, b + 10], 150, 30, fill=hx('#2c1c18')); d.ellipse([m + 1, b + 2, m + 6, b + 7], fill=hx('#f0b490')); d.rectangle([m + 1, b + 1, m + 6, b + 2], fill=hx('#8a6238')); d.rectangle([m - 7, b + 9, m, e], fill=hx('#24222a')); d.rectangle([m + 1, b + 8, m + 8, e], fill=hx('#2c3c60'))
def art_heart(a, b, c, e): d.rectangle([a, b, c, e], fill=hx('#f4e6e0')); m = (a + c) // 2; k = (b + e) // 2; [d.point((m + i, k + j), fill=hx('#c8303a')) for i, j in ((-1, -1), (1, -1), (-1, 0), (0, 0), (1, 0), (0, 1))]
def art_tall(a, b, c, e): d.rectangle([a, b, c, e], fill=hx('#24345c')); [pine(d, a + k, e, h_, '#101c38', '#8094c4') if False else d.polygon([(a + k, e - h_), (a + k - 3, e), (a + k + 3, e)], fill=hx('#7e94c8')) for k, h_ in ((2, 14), (7, 20))]; d.ellipse([c - 4, b + 3, c - 1, b + 6], fill=hx('#fff2c8'))
frame(690, 72, 709, 88, '#242226', art_hills); frame(713, 58, 741, 83, '#c49a66', art_two); frame(714, 90, 729, 101, '#242226', art_heart); frame(747, 60, 764, 104, '#242226', art_tall)

# ---- sofa -------------------------------------------------------------------------------------------
soft([700, 176, 830, 192], 0.6, 5)
d.line([707, 112, 707, WALL_Y], fill=hx('#2a282c'), width=3); d.line([706, 112, 706, WALL_Y], fill=hx('#5a565c')); d.line([707, 112, 691, 124], fill=hx('#2a282c'), width=2); d.polygon([(684, 128), (690, 120), (697, 125), (694, 131)], fill=hx('#2a282c'))
dl.line([685, 130, 694, 132], fill=(*hx('#fff0c8'), 255)); dl.line([687, 131, 693, 133], fill=(*hx('#ffd890'), 255))
SF, SD, SL = hx('#24697a'), hx('#174a58'), hx('#3f93a6')
d.rounded_rectangle([710, 114, 812, 160], 7, fill=SD); d.rounded_rectangle([714, 116, 757, 158], 6, fill=hx('#1f5e6e')); d.rounded_rectangle([758, 116, 806, 158], 6, fill=hx('#1f5e6e'))
for (a, b) in ((716, 755), (760, 800)): d.line([a + 3, 116, b - 3, 116], fill=SL); d.line([a, 119, a, 154], fill=hx('#2b7688')); d.arc([a + 14, 126, a + 24, 134], 200, 340, fill=SD)
d.rounded_rectangle([708, 148, 812, WALL_Y + 13], 5, fill=SF); d.line([712, 148, 800, 148], fill=SL); d.line([757, 149, 757, WALL_Y + 2], fill=SD); d.line([709, WALL_Y + 1, 800, WALL_Y + 1], fill=SD); d.line([709, WALL_Y + 2, 800, WALL_Y + 2], fill=hx('#2f7e90'))
d.rounded_rectangle([702, 128, 719, WALL_Y + 13], 6, fill=hx('#1f5e6e')); d.arc([702, 128, 719, 142], 180, 360, fill=SL); d.line([704, 134, 704, WALL_Y + 9], fill=hx('#2f7e90'))
for x in (706, 790): d.rectangle([x, WALL_Y + 13, x + 2, WALL_Y + 17], fill=hx('#6a4628'))
for yy in range(137, 168):                                                    # knitted cream throw over the back, with tassels
    a = 772 + int((yy - 137) * 0.12); 
    for x in range(a, 800): d.point((x, yy), fill=hx('#efe4d2') if (x + yy) % 4 < 2 else hx('#d2c2aa'))
    if yy in (143, 144, 157, 158): d.line([a, yy, 800, yy], fill=hx('#b0383e'))
for x in range(777, 800, 3): d.line([x, 168, x, 171], fill=hx('#efe4d2'))
d.polygon([(722, 126), (742, 124), (745, 147), (724, 149)], fill=hx('#c8963c')); d.line([722, 126, 742, 124], fill=hx('#ecc070')); d.line([742, 124, 745, 147], fill=hx('#94682a'))      # mustard cushion
for k in range(4): d.line([727 + k * 4, 129, 726 + k * 4 + 2, 145], fill=hx('#b4822f'))

# ---- rug + coffee table ------------------------------------------------------------------------------
d.ellipse([516, 184, 724, 219], fill=hx('#a89e92')); d.ellipse([517, 183, 723, 217], fill=hx('#e2dacc')); d.ellipse([528, 186, 712, 214], outline=hx('#9c4a4a')); d.ellipse([531, 187, 709, 213], outline=hx('#c8bca8')); d.ellipse([560, 191, 680, 209], outline=hx('#9c4a4a'))
for k in range(30):
    a = k / 30 * 2 * math.pi; x, yy = 620 + math.cos(a) * 77, 200 + math.sin(a) * 11; d.line([x - 1, yy, x + 1, yy], fill=hx('#9c4a4a')); d.point((x, yy - 1), fill=hx('#9c4a4a')); d.point((x, yy + 1), fill=hx('#9c4a4a'))
soft([556, 192, 700, 206], 0.4, 4)
for lx in (568, 682): d.line([lx, 189, lx - 5, 203], fill=hx('#2a282c')); d.line([lx, 189, lx + 5, 203], fill=hx('#2a282c')); d.line([lx - 5, 203, lx + 5, 203], fill=hx('#2a282c'))
d.polygon([(560, 182), (690, 180), (696, 186), (554, 188)], fill=hx('#dcae74')); d.polygon([(554, 188), (696, 186), (695, 190), (555, 192)], fill=hx('#8e6238')); d.line([554, 188, 696, 186], fill=hx('#f4d29c'))
for i in range(16): x = rnd.randint(562, 676); d.line([x, 183 + i % 4, x + rnd.randint(6, 16), 183 + i % 4], fill=hx('#c0905a'))
d.rectangle([620, 175, 627, 182], fill=hx('#f6f2ea')); d.rectangle([625, 175, 627, 182], fill=hx('#cdc4b8')); d.rectangle([628, 177, 629, 180], fill=hx('#f6f2ea')); d.line([621, 175, 626, 175], fill=hx('#7a4a24'))
d.ellipse([638, 181, 654, 185], fill=hx('#f2ede4')); [d.ellipse([641 + k * 3, 179 + k % 2, 644 + k * 3, 182 + k % 2], fill=hx(c)) for k, c in enumerate(['#d8a860', '#f4e6cc', '#9a5a2c', '#d8a860'])]

hidden = np.abs(np.array(base).astype(int) - before).sum(2) > 0
arr = np.array(out); arr[:, 200:][hidden[:, 200:]] = 0; out = Image.fromarray(arr)
base.save('assets/obyvak.png')
out.save('assets/obyvak_venku.png'); lam.save('assets/obyvak_lampy.png')
open('assets/room.js', 'w').write('// generated by obyvak2.py: where the small lights are\nconst ROOM = ' + json.dumps(dict(fairy=FAIRY, bulbs=BULBS, flames=FLAMES, village=[(x, 113 - h_) for x, _, h_, _ in VILLAGE], star=STAR)) + ';\n')
print('ok', len(BULBS))
