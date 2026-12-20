from PIL import Image, ImageDraw
import random, os

OUT = "/mnt/project-files/pixel-postava/"
SC = 4  # upscale

# ---------- character ----------
BASE = {
    'O': (27, 20, 24), 'H': (42, 29, 26), 'h': (74, 53, 48),
    'S': (241, 198, 168), 's': (214, 158, 134), 'c': (232, 150, 138),
    'b': (58, 39, 34), 'K': (26, 26, 42), 'B': (111, 147, 184), 'W': (236, 240, 248),
    'M': (201, 122, 118), 'm': (170, 96, 96),
    'L': (43, 52, 72), 'l': (30, 36, 52), 'F': (59, 43, 38),
}
OUTFITS = {
    'mikina': {'T': (185, 188, 191), 't': (142, 146, 150), 'A': (217, 163, 58), 'pattern': None},
    'kosile': {'T': (111, 143, 201), 't': (85, 113, 168), 'A': (226, 234, 248), 'pattern': 'stripes'},
    'cerne':  {'T': (42, 42, 48), 't': (24, 24, 28), 'A': (42, 42, 48), 'pattern': None},
}

HEAD = [
    "........OOOOOOOO........",
    "......OOHHHHHHHHOO......",
    ".....OHHHHhhHHHHHHO.....",
    "....OHHHHhhHHHHHHHHO....",
    "....OHHHHHHHHHHHHHHO....",
    "...OHHHSSSSSSSSSSHHHO...",
    "...OHHSSSSSSSSSSSSHHO...",
    "...OHHSbbSSSSSSbbSHHO...",
    "...OHHSKBSSSSSSKBSHHO...",
    "...OHHScSSSssSSScSHHO...",
    "...OHHSSSSMMMMSSSSHHO...",
    "...OHHHSSSSSSSSSSHHHO...",
    "...OHHHHsSSSSSSsHHHHO...",
    "...OHHHHHOsSSsOHHHHHO...",
]
BODY = [
    "..OHHHTTTTAAAATTTTHHHO..",
    ".OTHHHTTTTTAATTTTTHHHTO.",
    ".OTHHHTTTTTTTTTTTTHHHTO.",
    ".OTtHHTTTTTTTTTTTTHHtTO.",
    ".OTtTTTTTTTTTTTTTTTTtTO.",
    ".OTtOTTTTTTTTTTTTTTOtTO.",
    ".OTtOTTTTTTTTTTTTTTOtTO.",
    ".OSSOTTTTTTTTTTTTTTOSSO.",
    ".OSSOttttttttttttttOSSO.",
    "..OO.OLLLLLLLLLLLLO.OO..",
]
LEGS = {
    'stand': [
        ".....OLLLLLLLLLLLLO.....",
        ".....OLLLLLOOLLLLLO.....",
        ".....OLLLLO..OLLLLO.....",
        ".....OLLLLO..OLLLLO.....",
        ".....OlLLLO..OLLLlO.....",
        ".....OFFFFO..OFFFFO.....",
        "....OFFFFFO..OFFFFFO....",
        "....OOOOOO....OOOOOO....",
    ],
    'walkA': [
        ".....OLLLLLLLLLLLLO.....",
        ".....OLLLLLOOLLLLLO.....",
        "....OLLLLO...OLLLLO.....",
        "...OLLLLO....OLLLLO.....",
        "...OlLLO.....OLLLlO.....",
        "..OFFFFO.....OFFFFO.....",
        ".OFFFFFO.....OFFFFFO....",
        ".OOOOOO......OOOOOO.....",
    ],
    'walkB': [
        ".....OLLLLLLLLLLLLO.....",
        ".....OLLLLLOOLLLLLO.....",
        ".....OLLLLO...OLLLLO....",
        ".....OLLLLO....OLLLLO...",
        ".....OlLLLO.....OLLlO...",
        ".....OFFFFO.....OFFFFO..",
        "....OFFFFFO.....OFFFFFO.",
        "....OOOOOO......OOOOOO..",
    ],
}
# expressions: replace rows 7-10 of the head (brows, eyes, cheeks, mouth)
EXPR = {
    'usmev':  None,  # default rows above (soft smile, like photo 1)
    'neutral': {10: "...OHHSSSSSmmSSSSSHHO..."},
    'smutek': {7: "...OHHSSbbSSSSbbSSHHO...", 10: "...OHHSSSSSmmSSSSSHHO..."},
    'mrk':    {8: "...OHHSOOSSSSSSOOSHHO..."},
}
for r in HEAD + BODY + sum(LEGS.values(), []):
    assert len(r) == 24, (len(r), r)
for e in EXPR.values():
    for r in (e or {}).values():
        assert len(r) == 24, r


def back_head():
    rows = []
    for i, r in enumerate(HEAD):
        if 5 <= i <= 12:
            r = r.replace('S', 'H').replace('s', 'H').replace('b', 'H').replace('K', 'H') \
                 .replace('B', 'H').replace('c', 'H').replace('M', 'H')
            if i in (6, 9):
                r = r[:8] + 'h' + r[9:]
        rows.append(r)
    return rows


def sprite(outfit='mikina', expr='usmev', legs='stand', back=False, tint=None):
    o = OUTFITS[outfit]
    pal = dict(BASE); pal.update({k: v for k, v in o.items() if len(k) == 1})
    head = back_head() if back else list(HEAD)
    if not back and EXPR[expr]:
        for i, r in EXPR[expr].items():
            head[i] = r
    rows = head + BODY + LEGS[legs]
    im = Image.new('RGBA', (24, len(rows)), (0, 0, 0, 0))
    px = im.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == '.':
                continue
            c = pal[ch]
            if o['pattern'] == 'stripes' and ch in 'Tt' and x % 3 == 0:
                c = tuple(min(255, v + 45) for v in c)
            if o['pattern'] == 'stripes' and ch == 'T' and (x, y) in [(8, 17), (15, 19), (10, 21), (17, 16)]:
                c = (232, 200, 70)  # embroidered yellow flowers
            if tint:
                c = tuple(int(c[i] * tint[i]) for i in range(3))
            px[x, y] = c + (255,)
    return im

# ---------- scenes (160x112) ----------
W, Hh = 160, 112


def rect(d, x0, y0, x1, y1, c):
    d.rectangle([x0, y0, x1 - 1, y1 - 1], fill=c)


def glow(im, poly, col, a):
    ov = im.copy(); ImageDraw.Draw(ov).polygon(poly, fill=col)
    return Image.blend(im, ov, a)


def scene_pracovna():
    im = Image.new('RGB', (W, Hh), (196, 120, 110)); d = ImageDraw.Draw(im)
    rect(d, 0, 84, W, Hh, (150, 104, 70))
    for i in range(0, W, 8): rect(d, i, 84, i + 1, Hh, (132, 90, 60))
    # bookshelf
    rect(d, 6, 10, 70, 84, (176, 130, 84))
    for sy in (10, 34, 58, 82): rect(d, 6, sy, 70, sy + 3, (140, 98, 60))
    cols = [(90, 170, 200), (235, 232, 222), (235, 232, 222), (60, 80, 170), (235, 232, 222)]
    for i, c in enumerate(cols):
        rect(d, 10 + i * 9, 14, 17 + i * 9, 34, c); rect(d, 12 + i * 9, 22, 15 + i * 9, 25, (60, 50, 50))
    rect(d, 10, 40, 46, 58, (40, 60, 160))
    # desk + green lamp (from photo 1)
    rect(d, 96, 66, 156, 72, (120, 84, 56)); rect(d, 100, 72, 104, 96, (100, 70, 46)); rect(d, 148, 72, 152, 96, (100, 70, 46))
    rect(d, 138, 46, 140, 66, (190, 190, 196)); rect(d, 132, 64, 146, 66, (190, 190, 196))
    d.polygon([(128, 46), (146, 40), (148, 48), (132, 54)], fill=(30, 160, 100))
    return glow(im, [(130, 54), (146, 48), (156, 84), (116, 84)], (255, 240, 170), 0.35), None


def scene_park():
    im = Image.new('RGB', (W, Hh), (150, 200, 235)); d = ImageDraw.Draw(im)
    rect(d, 0, 30, W, 40, (175, 215, 240))
    rect(d, 0, 70, W, Hh, (110, 170, 90))
    rect(d, 0, 88, W, 102, (205, 185, 140))
    random.seed(3)
    for tx in (14, 58, 120, 148):
        rect(d, tx - 2, 44, tx + 2, 74, (110, 76, 50))
        d.ellipse([tx - 14, 22, tx + 14, 52], fill=(70, 140, 70)); d.ellipse([tx - 8, 26, tx + 4, 38], fill=(95, 165, 85))
    for _ in range(40):
        x, y = random.randrange(W), random.randrange(72, 88)
        im.putpixel((x, y), random.choice([(240, 220, 80), (240, 240, 240), (90, 150, 80)]))
    rect(d, 92, 62, 116, 66, (130, 90, 60)); rect(d, 94, 66, 96, 72, (90, 60, 40)); rect(d, 112, 66, 114, 72, (90, 60, 40))
    return im, None


def scene_noc():
    im = Image.new('RGB', (W, Hh), (34, 36, 62)); d = ImageDraw.Draw(im)
    rect(d, 0, 84, W, Hh, (28, 26, 40))
    rect(d, 96, 14, 146, 60, (18, 22, 50)); rect(d, 96, 14, 146, 16, (60, 60, 90)); rect(d, 120, 14, 122, 60, (60, 60, 90))
    rect(d, 96, 36, 146, 38, (60, 60, 90))
    d.ellipse([128, 20, 138, 30], fill=(235, 232, 200))
    for s in [(102, 22), (110, 44), (140, 48), (104, 52)]: im.putpixel(s, (220, 220, 255))
    # bed
    rect(d, 4, 70, 70, 88, (70, 60, 110)); rect(d, 4, 64, 22, 72, (200, 196, 220))
    im = glow(im, [(96, 60), (146, 60), (170, 112), (80, 112)], (120, 130, 200), 0.18)
    return im, (0.62, 0.66, 0.95)


def scene_kancelar():
    im = Image.new('RGB', (W, Hh), (214, 226, 222)); d = ImageDraw.Draw(im)
    # window blinds (photo 3)
    rect(d, 10, 6, 100, 80, (232, 242, 240))
    for y in range(8, 80, 4): rect(d, 10, y, 100, y + 1, (190, 204, 200))
    rect(d, 8, 4, 102, 6, (170, 180, 178)); rect(d, 54, 6, 56, 80, (190, 204, 200))
    rect(d, 0, 84, W, Hh, (120, 120, 128))
    # desk + monitor
    rect(d, 106, 64, 158, 70, (210, 210, 214)); rect(d, 116, 40, 148, 62, (40, 44, 52)); rect(d, 118, 42, 146, 60, (90, 140, 200))
    rect(d, 130, 62, 134, 64, (60, 60, 66)); rect(d, 150, 54, 156, 64, (240, 240, 240))
    # plant
    rect(d, 140, 76, 150, 90, (180, 100, 70)); d.ellipse([136, 62, 154, 80], fill=(70, 140, 80))
    return im, (1.0, 1.02, 1.04)


def scene_dest():
    im = Image.new('RGB', (W, Hh), (52, 58, 78)); d = ImageDraw.Draw(im)
    for bx, bw, bh in [(0, 30, 60), (32, 26, 78), (60, 34, 50), (98, 28, 70), (128, 32, 58)]:
        rect(d, bx, Hh - 24 - bh, bx + bw, Hh - 24, (36, 40, 58))
        for wy in range(Hh - 20 - bh, Hh - 30, 8):
            for wx in range(bx + 4, bx + bw - 4, 7):
                if (wx * 7 + wy) % 5: rect(d, wx, wy, wx + 3, wy + 4, (230, 190, 100))
    rect(d, 0, 88, W, Hh, (40, 44, 58))
    rect(d, 124, 40, 126, 88, (30, 30, 36)); d.ellipse([118, 34, 132, 44], fill=(255, 220, 140))
    im = glow(im, [(122, 44), (128, 44), (146, 100), (104, 100)], (255, 220, 140), 0.22); d = ImageDraw.Draw(im)
    random.seed(7)
    for _ in range(120):
        x, y = random.randrange(W), random.randrange(Hh - 4)
        rect(d, x, y, x + 1, y + 4, (120, 140, 180))
    return im, (0.78, 0.82, 1.0)


def place(bg, spr, x, y_feet):
    bg = bg.copy(); sh = ImageDraw.Draw(bg)
    sh.ellipse([x + 3, y_feet - 2, x + 21, y_feet + 2], fill=tuple(int(v * 0.7) for v in bg.getpixel((min(max(x + 12, 0), W - 1), y_feet))))
    bg.paste(spr, (x, y_feet - spr.height), spr)
    return bg


def up(im, s=SC):
    return im.resize((im.width * s, im.height * s), Image.NEAREST)


SCENES = [
    ('1 Pracovna, ráno', scene_pracovna, dict(outfit='mikina', expr='usmev'), 74),
    ('2 Park, procházka', scene_park, dict(outfit='kosile', expr='usmev', legs='walkA'), 60),
    ('3 Kancelář', scene_kancelar, dict(outfit='kosile', expr='neutral'), 66),
    ('4 Ulice, déšť', scene_dest, dict(outfit='mikina', expr='smutek'), 90),
    ('5 Pokoj, noc', scene_noc, dict(outfit='cerne', expr='neutral'), 76),
    ('6 Pokoj, noc (zezadu)', scene_noc, dict(outfit='cerne', back=True), 112),
]

frames = []
for name, fn, kw, x in SCENES:
    bg, tint = fn()
    frames.append((name, up(place(bg, sprite(tint=tint, **kw), x, 96))))

# contact sheet 3x2
fw, fh = frames[0][1].size
pad, lab = 16, 0
sheet = Image.new('RGB', (3 * fw + 4 * pad, 2 * fh + 3 * pad), (20, 20, 24))
for i, (n, f) in enumerate(frames):
    sheet.paste(f, (pad + (i % 3) * (fw + pad), pad + (i // 3) * (fh + pad)))
sheet.save(OUT + "sceny.png")

# model sheet: outfits x expressions + back + walk
cells = []
for o in OUTFITS:
    for e in ['usmev', 'neutral', 'smutek', 'mrk']:
        cells.append(sprite(o, e))
    cells.append(sprite(o, back=True))
    cells.append(sprite(o, legs='walkA')); cells.append(sprite(o, legs='walkB'))
cw, ch = 24 * 6, 46 * 6
ms = Image.new('RGB', (7 * cw + 8 * 12, 3 * ch + 4 * 12), (236, 232, 224))
for i, c in enumerate(cells):
    ms.paste(up(c, 6), (12 + (i % 7) * (cw + 12), 12 + (i // 7) * (ch + 12)), up(c, 6))
ms.save(OUT + "model-sheet.png")

# walking gif across the park
bg, _ = scene_park()
gif = []
for t in range(40):
    x = -20 + t * 5
    legs = ['walkA', 'stand', 'walkB', 'stand'][t % 4]
    expr = 'mrk' if t in (17, 18) else 'usmev'
    gif.append(up(place(bg, sprite('kosile', expr, legs), x, 96 - (1 if legs == 'stand' else 0)), 3).convert('P', palette=Image.ADAPTIVE))
gif[0].save(OUT + "chuze-park.gif", save_all=True, append_images=gif[1:], duration=110, loop=0)
print("ok")
