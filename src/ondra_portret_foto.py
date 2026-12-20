"""Ondra dialog portrait: hand-defined masks + reference photo luminance -> clean pixel art in the game palette."""
import sys, numpy as np, cv2
from PIL import Image, ImageDraw

SRC = sys.argv[1]; OUT = sys.argv[2]   # photo is only read locally, never committed
S = 0.8                     # grid image display scale (display = (photo - origin) * 0.8)
OX, OY = 150, 200
def P(dx, dy): return (OX + dx / S, OY + dy / S)

photo = np.array(Image.open(SRC).convert('L'))
H, W = photo.shape
sm = cv2.bilateralFilter(photo, 15, 40, 12)
sm = cv2.bilateralFilter(sm, 9, 30, 8)

sil = [(280,58),(330,62),(380,75),(420,100),(440,130),(452,180),(455,240),(452,290),(462,296),(472,315),(473,350),(466,390),
       (452,418),(432,428),(424,450),(414,490),(404,520),(470,560),(500,640),(500,660),(60,660),(60,640),(95,560),(160,520),
       (150,490),(140,450),(133,428),(115,412),(100,375),(95,325),(104,296),(128,290),(100,240),(105,180),(125,130),(165,95),(220,65)]
skin_face = [(130,290),(130,180),(170,130),(280,120),(400,135),(440,200),(445,295),(466,310),(470,350),(460,390),(430,426),(420,455),
             (405,505),(385,560),(360,600),(345,720),(230,720),(215,600),(190,560),(160,505),(140,450),(135,427),(110,405),(100,330),(108,298)]
def poly(pts):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([P(*p) for p in pts], fill=255); return np.array(m) > 127
SIL = poly(sil); FACE = poly(skin_face) & SIL

# crop + downsample
x0, y0 = P(80, 30); x1, y1 = P(480, 650)
x0, y0, x1, y1 = map(int, (x0, y0, x1, y1))
TW = int(sys.argv[3]) if len(sys.argv) > 3 else 56
TH = round(TW * (y1 - y0) / (x1 - x0))
def down(a, interp=cv2.INTER_AREA): return cv2.resize(a[y0:y1, x0:x1].astype(np.float32), (TW, TH), interpolation=interp)
L = down(sm); sil_s = down(SIL.astype(np.float32)) > 0.5; face_s = down(FACE.astype(np.float32)) > 0.5
yy, xx = np.mgrid[0:TH, 0:TW]
px_dx = (x0 + (xx + 0.5) * (x1 - x0) / TW - OX) * S          # back to grid-display coords
px_dy = (y0 + (yy + 0.5) * (y1 - y0) / TH - OY) * S

SKIN = ['#7e4a3c', '#9c5d4a', '#b8735d', '#cf8c74', '#e2a68c', '#eebba1', '#f6cdb6', '#fde0cf']
HAIR = ['#2f2116', '#4a3422', '#664a31', '#836243', '#a17e58', '#bd9a70']
CLOTH_DARK = ['#121218', '#1e1e26', '#2c2c36']
KNIT = ['#4a4a4c', '#707072', '#9a9a98', '#c4c4c0']
OUTL = '#22161a'
hexc = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def ramp_idx(v, lo, hi, n, gamma=1.0):
    t = np.clip((v - lo) / max(1e-6, hi - lo), 0, 0.999) ** gamma
    return (t * n).astype(int)

img = np.zeros((TH, TW, 4), np.uint8)
dark_hair = (L < 95)
hair_zone = (px_dy < 250) | (px_dx < 140) | (px_dx > 428)
is_hair = sil_s & ~face_s | (sil_s & dark_hair & hair_zone & (px_dy < 300))
is_hair &= px_dy < 330
is_skin = sil_s & face_s & ~is_hair
is_cloth = sil_s & ~is_hair & ~is_skin

# soften the harsh flash shadows under the eyes (keeps the deep-set look but not the tired rings)
eyes_photo = [(400, 602), (594, 602)]
def to_s(px, py): return ((px - x0) * TW / (x1 - x0), (py - y0) * TH / (y1 - y0))
EYES = [to_s(*e) for e in eyes_photo]
Lsk = L.copy()
for ex, ey in EYES:
    d = ((xx - ex) / 4.5) ** 2 + ((yy - ey - 2.2) / 1.8) ** 2
    Lsk += 38 * np.exp(-d) * (yy > ey + 0.5)
skin_vals = Lsk[is_skin]; lo, hi = np.percentile(skin_vals, 3), np.percentile(skin_vals, 99)
hair_vals = L[is_hair]; hlo, hhi = np.percentile(hair_vals, 5), np.percentile(hair_vals, 98)
for y in range(TH):
    for x in range(TW):
        if is_skin[y, x]: c = SKIN[min(6, ramp_idx(Lsk[y, x], lo, hi, len(SKIN) - 1, 1.25) + 1)]
        elif is_hair[y, x]: c = HAIR[ramp_idx(L[y, x], hlo, hhi, len(HAIR))]
        elif is_cloth[y, x]:
            c = CLOTH_DARK[ramp_idx(L[y, x], 0, 70, 3)] if L[y, x] < 70 else KNIT[ramp_idx(L[y, x], 70, 200, 4)]
        else: continue
        img[y, x] = hexc(c) + (255,)

# eyes: clean painted eyes (blue-grey iris, pupil, catch-light, dark upper lid) on top of the photo shading
def put(x, y, c):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < TW and 0 <= y < TH: img[y, x] = hexc(c) + (255,)
for ex, ey in EYES:
    cx, cy = int(round(ex)), int(round(ey))
    for dx in range(-3, 4): put(cx + dx, cy - 2, '#2a1c18')                     # upper lid line
    put(cx + (4 if cx > TW / 2 else -4), cy - 1, '#6a4438')                    # outer corner
    for dx in (-3, 3): put(cx + dx, cy - 1, '#8a6458')
    for dx in (-2, 2): put(cx + dx, cy - 1, '#e2dcd8'); put(cx + dx, cy, '#ece8e5')
    for dx in (-3, 3): put(cx + dx, cy, '#d8c4bc')
    for dx in (-1, 0, 1): put(cx + dx, cy - 1, '#3d5468'); put(cx + dx, cy, '#6687a2')
    put(cx, cy, '#151a22')
    put(cx - 1, cy - 1, '#ffffff')                                              # catch-light
    for dx in range(-2, 3): put(cx + dx, cy + 1, '#cf8c74')                     # lower lid
# lips: thin, slightly rosy
mx0, mx1 = to_s(400, 831)[0], to_s(575, 831)[0]; my = to_s(0, 831)[1]
for y in range(int(my) - 2, int(my) + 4):
    for x in range(int(mx0), int(mx1) + 1):
        if is_skin[y, x]:
            r, g, b = img[y, x][:3]
            if r < 215: img[y, x][:3] = (min(255, r + 4), max(0, g - 8), max(0, b - 2))

# outline
a = img[..., 3] > 0
for y in range(TH):
    for x in range(TW):
        if not a[y, x] and any(0 <= y + dy < TH and 0 <= x + dx < TW and a[y + dy, x + dx] for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))):
            img[y, x] = hexc(OUTL) + (255,)
Image.fromarray(img).save(OUT)
print(TW, TH)
