"""Štědrovečerní stůl pro záběry u večeře: vše v perspektivě, vykreslené 8x větší, pak zmenšené na pixely hry s omezenou paletou.
Pohled na Ondru (svíčky vpravo); pro Sabrielu se obrázek ve hře zrcadlí. Plameny, páru a odlesky kreslí hra."""
import cv2, math, numpy as np
K, W, H, Y0 = 8, 400, 164, 60                     # the picture covers y 60..224 of the screen
HZ, EDGE = 64.0, 120.0                            # horizon and the far edge of the table
R = np.random.default_rng(12)
C = np.zeros((H * K, W * K, 3), np.float32); A = np.zeros((H * K, W * K), np.float32)
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
mix = lambda a, b, t: a + (b - a) * t
YY, XX = np.mgrid[0:H * K, 0:W * K].astype(np.float32); SX = (XX + .5) / K; SY = (YY + .5) / K + Y0
LIGHT = np.array([330., 88.])
def px(p): p = np.asarray(p, np.float32); return np.round((p - [0, Y0]) * K * 16).astype(np.int32)
def proj(u, t): z = np.asarray(t, np.float32) / 327; return np.stack([200 + np.asarray(u, np.float32) / z, HZ + (EDGE - HZ) / z], -1)   # table plane -> screen
def unproj(x, y): z = (EDGE - HZ) / (y - HZ); return (x - 200) * z, z * 327
def poly(p, soft=0):
    m = np.zeros(A.shape, np.uint8); cv2.fillPoly(m, [px(p)], 255, cv2.LINE_AA, 4); m = m.astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), soft * K) if soft else m
def ell(cx, cy, rx, ry, ang=0, soft=0, a0=0, a1=360):
    t = np.radians(np.linspace(a0, a1, 90)); c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang)); x, y = rx * np.cos(t), ry * np.sin(t); return poly(np.stack([cx + x * c - y * s, cy + x * s + y * c], 1), soft)
def disc(u, t, r, soft=0): a = np.linspace(0, 2 * np.pi, 120); return poly(proj(u + r * np.cos(a), t + r * np.sin(a)), soft)
def box(m):
    ys, xs = np.where(m.max(1) > 0)[0], np.where(m.max(0) > 0)[0]
    return (slice(0, 1), slice(0, 1)) if len(ys) == 0 else (slice(ys[0], ys[-1] + 1), slice(xs[0], xs[-1] + 1))
def put(m, col, a=1.0, solid=True):
    s = box(m); q = (m[s] * a)[..., None]; c = col[s] if isinstance(col, np.ndarray) and col.ndim == 3 else np.asarray(col, np.float32)
    na = A[s] + q[..., 0] * (1 - A[s]) if solid else A[s]; C[s] = (C[s] * (A[s][..., None]) * (1 - q) + c * q) / np.maximum(na, 1e-4)[..., None] if solid else C[s] * (1 - q) + c * q; A[s] = na
def mul(m, f): s = box(m); C[s] *= 1 + m[s][..., None] * (np.asarray(f, np.float32) - 1)
def add(m, c): s = box(m); C[s] = np.minimum(255, C[s] + m[s][..., None] * np.asarray(c, np.float32))
def dab(p, col, a=1.0, w=None, solid=True):            # a small filled shape (or a line w wide) painted only where it is
    q = (np.asarray(p, np.float32) - [0, Y0]) * K; g = (w or 0) * K + 2; x0, y0 = np.floor(q.min(0) - g).astype(int); x1, y1 = np.ceil(q.max(0) + g).astype(int); x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W * K, x1), min(H * K, y1)
    if x1 <= x0 or y1 <= y0: return
    m = np.zeros((y1 - y0, x1 - x0), np.uint8); z = np.round((q - [x0, y0]) * 16).astype(np.int32)
    if w: cv2.polylines(m, [z], False, 255, max(1, round(w * K)), cv2.LINE_AA, 4)
    else: cv2.fillPoly(m, [z], 255, cv2.LINE_AA, 4)
    s = (slice(y0, y1), slice(x0, x1)); m = m.astype(np.float32) / 255 * a; e = m[..., None]; c = np.asarray(col, np.float32); o = A[s]; na = m + o * (1 - m) if solid else o
    C[s] = (C[s] * o[..., None] * (1 - e) + c * e) / np.maximum(na, 1e-4)[..., None] if solid else C[s] * (1 - e) + c * e; A[s] = na
def line(p, col, w, a=1.0, solid=True): dab(p, col, a, w, solid)
def ball(cx, cy, r, col, spec=.9, ry=None, ang=0):         # a lit sphere: the light is at the candles
    ry = ry or r; x0, x1, y0, y1 = [int(v) for v in ((cx - r - 1) * K, (cx + r + 1) * K, (cy - max(r, ry) - 1 - Y0) * K, (cy + max(r, ry) + 1 - Y0) * K)]; s = (slice(max(0, y0), max(0, y1)), slice(max(0, x0), max(0, x1)))
    ca, sa = math.cos(ang), math.sin(ang); dx, dy = SX[s] - cx, SY[s] - cy; X = (dx * ca + dy * sa) / r; Y = (-dx * sa + dy * ca) / ry; d2 = X * X + Y * Y; m = np.clip((1 - np.sqrt(d2)) * r * K / 1.5, 0, 1); Z = np.sqrt(np.maximum(0, 1 - d2))
    L = LIGHT - [cx, cy]; L = np.array([L[0], L[1] - 20, max(60., .75 * abs(L[0]))]); L /= np.linalg.norm(L); n = np.clip((X * ca - Y * sa) * L[0] + (X * sa + Y * ca) * L[1] + Z * L[2], 0, 1); col = hx(col) if isinstance(col, str) else col
    c = col[None, None] * (.34 + .8 * n[..., None]) + 255 * spec * (np.clip(n, 0, 1) ** 26)[..., None]; q = m[..., None]; C[s] = C[s] * (1 - q) + np.minimum(255, c) * q; A[s] = np.maximum(A[s], m)
def shadow(cx, cy, rx, ry, a=.5, away=True):
    d = np.sign(cx - LIGHT[0]) if away else 0; mul(ell(cx + d * rx * .35, cy + ry * .15, rx * 1.25, ry * 1.15, soft=1.6) * TABLE, (1 - a * .9, 1 - a, 1 - a)); mul(ell(cx, cy + .5, rx * 1.03, ry * 1.06, soft=.5) * TABLE, (.62, .56, .58))
noise = lambda s, seed: cv2.GaussianBlur(np.random.default_rng(seed).normal(0, 1, A.shape).astype(np.float32), (0, 0), s * K) * s * K * 3

# ---------------------------------------------------------------- deep green cloth and a cream runner edged with piano keys
TABLE = np.clip((SY - EDGE) * K + .5, 0, 1); U, T = unproj(SX, np.maximum(SY, EDGE - .1)); RU = -9.0
cloth = np.ones_like(C) * hx('#0b4d42')
g1, g2 = (U + T) / 26, (U - T) / 26; lat = lambda v: np.abs(v - np.round(v)) * 26; ln = np.minimum(lat(g1), lat(g2)); fu, fv = (g1 % 1) - .5, (g2 % 1) - .5; rr = np.hypot(fu, fv) * 26; an = np.arctan2(fv, fu); ros = np.clip(6.2 + 2.4 * np.cos(4 * an) - rr, 0, 1) - np.clip(2.4 - rr, 0, 1)
cloth *= (1 + .17 * np.clip(1.5 - ln, 0, 1) - .06 * np.clip(1 - np.abs(ln - 2.6), 0, 1) + .20 * ros + .012 * np.sin(U * 9) + .012 * np.sin(T * 9))[..., None]          # woven damask: a lattice with a rosette in every field
wr = cv2.resize(noise(3.2, 1)[:H * K // 3], (W * K, H * K)) * .0035 + noise(.9, 2) * .003; cloth *= (1 + np.clip(wr, -.07, .07))[..., None]
for u0 in (-118, 96, 190, -210): d = U - u0 - 1.2 * np.sin(T / 21); cloth *= (1 + .10 * np.exp(-(d / 1.1) ** 2) - .13 * np.exp(-((d - 2.2) / 1.6) ** 2))[..., None]      # pressed creases
d = T - 268; cloth *= (1 + .08 * np.exp(-(d / 1.6) ** 2) - .10 * np.exp(-((d + 3.4) / 2.2) ** 2))[..., None]
ru = np.abs(U - RU); run = np.clip((37 - ru) * 3, 0, 1); red = np.ones_like(C) * hx('#efe4cd'); red *= (1 + .06 * np.sin(U * 6) * np.sin(T * 6) + np.clip(wr, -.06, .06))[..., None]
def on(c, m): red[:] = mix(red, c, np.clip(m, 0, 1)[..., None])
RD, GR, WD, BK, CR = hx('#b8362c'), hx('#1c6a58'), hx('#8a5238'), hx('#15191d'), hx('#fbf4e2')
lz = (T % 30) - 15; lu = U - RU; rr = np.hypot(lu, lz); an = np.arctan2(lu, lz); a6 = np.abs((an + math.pi / 6) % (math.pi / 3) - math.pi / 6); p6, q6 = rr * np.cos(a6), rr * np.sin(a6); sel = (np.floor((an + math.pi / 6) / (math.pi / 3)) % 2)[..., None]
on(WD, (.8 - q6) * 2.4 * (p6 < 8)); on(mix(RD, GR, sel), (1 - np.hypot((p6 - 9.4) / 3.6, q6 / 2.0)) * 5); on(CR, (1 - np.hypot((p6 - 9.0) / 1.7, q6 / .8)) * 4); on(BRASS := hx('#caa85a'), (1.9 - rr) * 2)      # snowflakes made of hammers
for side in (-1, 1): d = np.hypot(lu - side * 17.5, ((T + 15) % 30) - 15); on(RD, (1.7 - d) * 2)
ki = np.round(T / 7.6); kf = np.abs(T / 7.6 - ki); keys = np.clip((ru - 24.4) * 3, 0, 1); on(WD, (1.0 - np.abs(ru - 23.8)) * 2); on(CR, keys); on(hx('#6b5a42'), keys * np.clip((.06 - kf) * 20, 0, 1)); on(BK, np.clip((ru - 24.6) * 3, 0, 1) * np.clip((31.4 - ru) * 3, 0, 1) * np.clip((.31 - kf) * 12, 0, 1) * np.isin(ki.astype(int) % 7, (0, 1, 3, 4, 5)))
cloth = mix(cloth, red, run[..., None]); cloth *= (1 - .28 * np.clip(1 - np.abs(ru - 38.5) / 2.4, 0, 1) * (ru > 37))[..., None]
cloth *= (1 - .20 * np.exp(-(SY - EDGE) / 1.0) + .55 * np.exp(-((SY - EDGE - 1.0) / .7) ** 2) * (1 - run * .8))[..., None]
put(TABLE, cloth)
def twig(p0, p1, bend, n=46, L=5.2, cols=('#1d3a24', '#2c5533', '#3f7145', '#5d9158')):          # a spruce twig: needles left and right of a brown stem
    p0, p1 = np.array(p0, float), np.array(p1, float); mid = (p0 + p1) / 2 + [0, bend]; f = lambda t: (1 - t) ** 2 * p0 + 2 * (1 - t) * t * mid + t * t * p1; line([f(t) for t in np.linspace(0, 1, 14)], hx('#5a3c28'), .9)
    for i in range(n):
        t = i / n; q = f(t); d = f(min(1, t + .02)) - f(t - .02); d /= np.linalg.norm(d) + 1e-6
        for s in (-1, 1): aa = math.atan2(d[1], d[0]) + s * R.uniform(.55, 1.0); l = L * (1 - .45 * t) * R.uniform(.7, 1.1); e = q + [math.cos(aa) * l, math.sin(aa) * l * .62 - .5]; line([q, e], hx(cols[int(R.integers(0, 3)) + (1 if e[1] < q[1] and R.random() < .6 else 0)]), .55)
def cone(x, y, r=5):
    for j in range(7):
        w = r * math.sin((j + 1.2) / 8.4 * math.pi) ** .7
        for i in range(-3, 4): xx = x + i / 3 * w + (j % 2) * .5; yy = y + r * 1.0 - j * r * .33; ball(xx, yy, r * .27, mix(hx('#5a3a26'), hx('#a87a50'), R.random() * .5 + (.3 if xx > x else 0)), .05, r * .2)
        line([(x - w, y + r * 1.05 - j * r * .33), (x + w, y + r * 1.05 - j * r * .33)], hx('#2c1a12'), .22, .6)
SALAD = [('#f1dc94', 9), ('#e9cf7e', 6), ('#f8efd0', 4), ('#e98a35', 3.4), ('#6da544', 3.4), ('#fff8e6', 2), ('#f3b93c', 1.6), ('#a9bb55', 1.8)]
def salad(cx, cy, rx, h, ry, n):                            # potato salad: small lit cubes and peas heaped on a dome
    put(ell(cx, cy, rx, ry), hx('#c9a95e')); w = np.array([q[1] for q in SALAD]); w /= w.sum(); it = []
    for _ in range(n): r = math.sqrt(R.random()); a = R.random() * 2 * np.pi; it.append((cy + math.sin(a) * r * ry - h * (1 - r * r), cx + math.cos(a) * r * rx, r))
    for y, x, r in sorted(it, key=lambda q: q[0] + q[2] * 3):
        k = int(R.choice(len(SALAD), p=w)); c = hx(SALAD[k][0]) * (.86 + .16 * (x - cx) / rx + .1 * (1 - r))
        if k == 4: ball(x, y, 1.0, c, .5); continue
        s = R.uniform(.9, 1.5); an = R.uniform(-.5, .5); q = np.array([(-s, -s * .5), (0, -s * .95), (s, -s * .5), (s, s * .5), (0, s * .95), (-s, s * .5)]); q = q @ np.array([[math.cos(an), -math.sin(an)], [math.sin(an), math.cos(an)]]) + [x, y]
        dab(q, c * .74); dab([q[0], q[1], q[2], (q[0] + q[2]) / 2 + [0, s * .45]], np.minimum(255, c * 1.08)); dab([(q[0] + q[2]) / 2 + [0, s * .45], q[2], q[3], q[4]], c * .93)
def dill(x, y, L, a):
    for i in range(9): t = i / 8; p = (x + math.cos(a) * L * t, y + math.sin(a) * L * t * .5); [line([p, (p[0] + math.cos(a + s * .8) * 2.6 * (1.1 - t * .6), p[1] + math.sin(a + s * .8) * 1.8 - .3)], hx('#5f9a43' if i % 2 else '#3e7434'), .4) for s in (-1, 1)]
def lemon(x, y, rx, ry, ang=0):
    put(ell(x, y + .8, rx, ry, ang), hx('#c99a1e')); put(ell(x, y, rx, ry, ang), hx('#f3c62e')); put(ell(x, y, rx * .86, ry * .84, ang), hx('#fdf3c0'))
    c, s = math.cos(math.radians(ang)), math.sin(math.radians(ang)); f = lambda r, a: (x + r * rx * math.cos(a) * c - r * ry * math.sin(a) * s, y + r * rx * math.cos(a) * s + r * ry * math.sin(a) * c)
    for i in range(8): a = i * math.pi / 4; put(poly([f(.1, a + .4), f(.74, a + .10), f(.79, a + .4), f(.74, a + .69)]), hx('#f8d84e' if i % 2 else '#fbe373'))

# ---------------------------------------------------------------- back row, left to right: sweets on a stand, the tied kerchief
twig((-6, 134), (34, 126), -3); twig((58, 128), (14, 131), 2, 40)
shadow(28, 131, 13, 3.2, .4); put(ell(28, 131, 11, 2.6), hx('#d9d3da')); put(ell(28, 130.4, 9.5, 2.0), hx('#f7f2f0')); put(poly([(26.6, 130), (27.2, 118), (28.8, 118), (29.4, 130)]), hx('#a3949f')); line([(28.8, 121), (29.0, 129)], hx('#ffffff'), .8); ball(28, 125, 1.9, '#c9bcc4', .6); mul(ell(26, 124, 17, 2.6, 0, 1.4) * TABLE, (.80, .75, .77))
put(ell(28, 116.6, 25, 5.6), hx('#b9a7a5')); put(ell(28, 115.6, 25, 5.4), hx('#f8f3ef')); put(ell(28, 115.6, 23, 4.7), hx('#e6dad6')); put(ell(28, 115.7, 21.8, 4.3), hx('#0d4a40')); put(ell(28, 115.9, 20.4, 3.8), hx('#1c6a58')); line([(28 + 24.4 * math.cos(q), 115.6 + 5.1 * math.sin(q)) for q in np.linspace(0, math.pi, 40)], hx('#b8362c'), .5)
sw = []
for r_, y_, n in ((16.5, 114.6, 8), (9.5, 110.6, 5), (3.5, 106.8, 2)): sw += [(28 + r_ * math.cos(i / n * 2 * math.pi + y_), y_ + 2.4 * math.sin(i / n * 2 * math.pi + y_), int(R.integers(0, 4))) for i in range(n)]
for x, y, k in sorted(sw, key=lambda q: q[1] - (q[1] < 109) * 0):
    if k == 0: [ball(x + math.cos(q) * 3.4, y - math.sin(q) * 2.0 + .8, 1.5, '#ecd2a0', .1) for q in np.linspace(.1, 3.0, 7)]; [ball(x + R.uniform(-2.6, 2.6), y - 1 + R.uniform(-.8, .6), .3, '#ffffff', 0) for _ in range(6)]        # vanilkový rohlíček
    elif k == 1: ball(x, y + .7, 4.0, '#c9985a', .05, 2.2); ball(x, y - .6, 3.9, '#efca88', .1, 2.1); ball(x, y - 1.0, 1.7, '#d01f36', .9, 1.1); [ball(x + 2.5 * math.cos(q), y - .7 + 1.2 * math.sin(q), .28, '#fff6ea', 0) for q in np.linspace(0, 6, 9)]      # linecké
    elif k == 2: ball(x, y - .5, 2.8, '#6b3d26', .5); [ball(x + R.uniform(-1.8, 1.8), y - 1.2 + R.uniform(-.8, .8), .3, '#f6efe6', 0) for _ in range(8)]        # kokosová kulička
    else: ball(x, y, 3.3, '#ead2a0', .1, 2.0); ball(x, y - 1.1, 1.4, '#7c4a28', .2)                                    # ořech
shadow(113, 131.5, 14, 3.6, .5)                              # the Jablunkov kerchief from the previous game stands on the table
ball(113, 125, 13.4, '#ece4da', .02, 8.8)
for dx in (-9, -5, -1.5, 2.5, 6, 10): line([(113 + dx * .22, 117), (113 + dx * .8, 121), (113 + dx * 1.05, 127), (113 + dx * 1.0, 131.5)], hx('#a99a98'), .45, .7); line([(113.7 + dx * .22, 117), (113.8 + dx * .8, 121), (113.8 + dx * 1.05, 127)], hx('#fffaf2'), .4, .7)
line([(113 + 12.6 * math.cos(q), 126.2 + 5.6 * math.sin(q)) for q in np.linspace(.15, 2.99, 30)], hx('#b5252f'), .8)
for q in np.linspace(.3, 2.84, 9): x, y = 113 + 11.8 * math.cos(q), 124 + 5.2 * math.sin(q); line([(x - .8, y - .5), (x + .8, y + .5)], hx('#b5252f'), .45); line([(x - .8, y + .5), (x + .8, y - .5)], hx('#b5252f'), .45)
for s in (-1, 1): put(poly([(113, 117), (113 + s * 4, 113.6), (113 + s * 12, 109 + (s > 0) * 1.4), (113 + s * 10, 114.5), (113 + s * 4, 118)]), hx('#e3d8cf' if s < 0 else '#fbf5ec')); line([(113 + s * 4, 113.6), (113 + s * 12, 109 + (s > 0) * 1.4), (113 + s * 10, 114.5)], hx('#b5252f'), .5)
ball(113, 116.2, 3.2, '#f4ece2', .05, 2.4); line([(110.4, 116.8), (113, 117.8), (115.6, 116.6)], hx('#9f908e'), .4)

# ---------------------------------------------------------------- the bowl of potato salad, green onion-pattern china
bx, by = 72, 146; shadow(bx, by, 20, 4.8, .55); put(ell(bx, by - .6, 13, 3), hx('#cfc6cc'))
prof = [(27, -21), (26.4, -16), (24, -10), (19, -4.5), (13, -1)]; side = [(bx + x, by + y) for x, y in prof] + [(bx - x, by + y) for x, y in prof[::-1]]; m = poly(side); shd = np.clip(.60 + .52 * (SX - bx + 27) / 54, 0, 1.12); put(np.maximum(m, ell(bx, by - 1, 13, 2.6)), np.ones_like(C) * hx('#f6f3f4') * shd[..., None])
def onion(x, y, s, c='#1f6a58'):
    for q in range(5): a = q * 1.257 - 1.57; put(ell(x + math.cos(a) * s * 1.1, y + math.sin(a) * s, s * .72, s * .52, math.degrees(a)) * m, hx(c), .9)
    put(ell(x, y, s * .5, s * .5) * m, hx('#f4ead4'))
for i, x in enumerate((-17, -6, 6, 17)): onion(bx + x, by - 11 + abs(x) * -.12, 1.9); line([(bx + x - 5, by - 7.6 - abs(x - 3) * .1), (bx + x - 2, by - 6.4), (bx + x + 2, by - 8.2), (bx + x + 5, by - 7)], hx('#3a8a74'), .45); ball(bx + x + 5.4, by - 13, .55, '#b8362c', 0)
line([(bx + 26.0 * math.cos(q), by - 17.6 + 6.2 * math.sin(q)) for q in np.linspace(.08, 3.06, 40)], hx('#1f6a58'), .5)
put(ell(bx, by - 21, 27.4, 6.6), hx('#ffffff')); put(ell(bx, by - 20.6, 25.6, 5.7), hx('#b9aeb4')); salad(bx, by - 20.6, 24.4, 8.5, 5.2, 430)
line([(bx + 9, by - 28), (bx + 25, by - 38), (bx + 31, by - 41.6)], hx('#8a5a32'), 2.0); line([(bx + 10, by - 29), (bx + 25, by - 38.6), (bx + 31, by - 42.2)], hx('#c99058'), .8); [dill(bx - 6 + i * 3, by - 28.6, 5, -2.4 + i * .7) for i in range(3)]

# ---------------------------------------------------------------- the place setting: folded napkin, cutlery, charger, plate
PU, PT = -9.0, 214.0; c0 = proj(PU, PT)
def flat(pts): return poly(proj([p[0] for p in pts], [p[1] for p in pts]))
nap = [(-70, 246), (-52, 246), (-52, 186), (-70, 186)]; mul(poly(proj([p[0] - 1.6 for p in nap], [p[1] - 2 for p in nap]), .7) * TABLE, (.6, .55, .57)); put(flat(nap), hx('#8c2620')); put(flat([(-70, 246), (-52, 246), (-52, 216), (-70, 204)]), hx('#ae342a')); line(proj([-70, -52], [204, 216]), hx('#f0a890'), .6)
line(proj([-68.6, -68.6], [244, 188]), hx('#f4ead4'), .6); line(proj([-53.4, -53.4], [244, 188]), hx('#f4ead4'), .6)
SI = [hx('#54566a'), hx('#aeb2c2'), hx('#ffffff')]
def bar(u, t0, t1, w0, w1): put(flat([(u - w0, t0), (u + w0, t0), (u + w1, t1), (u - w1, t1)]), SI[1]); line(proj([u - w0 * .7, u - w1 * .7], [t0, t1]), SI[0], .35); line(proj([u + w0 * .55, u + w1 * .55], [t0, t1]), SI[2], .4)
def cutlery(u, kind):
    put(flat([(u - 1.6, 232), (u + 1.6, 232), (u + 2.6, 190), (u - .2, 190)]) * .0, SI[0]); bar(u, 214, 190, .8, 1.7); put(disc(u, 190, 1.7), SI[1])
    if kind == 'fork': put(flat([(u - .9, 214), (u - 2.6, 222), (u - 2.7, 229), (u + 2.7, 229), (u + 2.6, 222), (u + .9, 214)]), SI[1]); [bar(u + q, 229, 243, .38, .28) for q in (-2.3, -.77, .77, 2.3)]
    elif kind == 'knife': put(flat([(u - .9, 212), (u - 1.6, 218), (u - 1.6, 240), (u - .2, 247), (u + 1.6, 240), (u + 1.6, 212)]), SI[1]); line(proj([u + 1.2, u + 1.2], [213, 241]), SI[2], .6); line(proj([u - 1.2, u - 1.3], [214, 240]), SI[0], .35)
    else: a = np.linspace(0, 6.283, 40); put(poly(proj(u + 3.0 * np.cos(a), 233 + 8 * np.sin(a))), SI[1]); put(poly(proj(u + .5 + 2.0 * np.cos(a), 232 + 6 * np.sin(a))), hx('#9a9cac')); put(poly(proj(u + 1.0 + 1.0 * np.cos(a), 235 + 3 * np.sin(a))), SI[2])
cutlery(-65.5, 'fork'); cutlery(-57.5, 'fork')
for u in (40, 47.5): mul(poly(proj([u - 3.6, u + .8, u + .8, u - 3.6], [246, 246, 188, 188]), .5) * TABLE, (.52, .46, .50))
cutlery(41, 'knife'); cutlery(48.5, 'spoon')
mul(disc(PU - 5, PT - 2, 46, 1.6) * TABLE, (.55, .48, .50))
put(disc(PU, PT, 43), hx('#4e2a20')); grain = np.sin(U * .55 + 1.6 * np.sin(T * .06) + .8 * np.sin(U * .13)) * .10 + np.sin(U * 2.3 + np.sin(T * .1) * 2) * .045; put(disc(PU, PT + 1.0, 42.4), np.ones_like(C) * hx('#a4664a') * (1 + grain)[..., None])
cir = np.linspace(0, 6.3, 120); line(proj(PU + 41.6 * np.cos(cir), PT + 41.6 * np.sin(cir) + 1), hx('#e0ab86'), .6); line(proj(PU + 38.6 * np.cos(cir), PT + 38.6 * np.sin(cir) + 1), hx('#6a3a28'), .5)
def pdisc(r, lift): q = disc(PU, PT, r); n = int(lift * K); return np.roll(q, -n, 0) if n else q
mul(pdisc(38, 0), (.55, .5, .52)); lx = np.clip((SX - c0[0]) / 60, -1, 1); put(pdisc(37, 1.0), hx('#b9aeb6')); put(pdisc(37, 2.0), np.ones_like(C) * hx('#f4efee') * (1 + .07 * lx)[..., None]); put(pdisc(35.6, 2.0), np.ones_like(C) * hx('#fbf8f5') * (1 + .02 * lx)[..., None])
def ring(r, lift, c, w, a=1): t = np.linspace(0, 6.3, 140); p = proj(PU + r * np.cos(t), PT + r * np.sin(t)); p[:, 1] -= lift; line(p, hx(c), w, a)
ring(36.2, 2.0, '#1f6a58', .6); ring(27.4, 2.0, '#b8362c', .35)
for i in range(20):                                           # little hammers on the rim, red and green by turns
    a = i / 20 * 2 * math.pi; p0, p1, p2 = [proj(PU + q * math.cos(a), PT + q * math.sin(a)) - [0, 2] for q in (28.8, 31.4, 34.6)]
    line([p0, p1], hx('#8a5238'), .5); line([p1, p2], hx('#1f6a58' if i % 2 else '#b8362c'), 1.7); line([p1 * .55 + p2 * .45, p1 * .2 + p2 * .8], hx('#fbf4e2'), .5)
put(pdisc(26.6, 2.0), np.ones_like(C) * hx('#e3d9da') * (1.0 - .10 * lx)[..., None]); put(pdisc(24.8, 1.5), np.ones_like(C) * hx('#f6f1ee') * (1 + .04 * lx)[..., None])
# fish: a golden crust with darker grill lines, white flakes showing where it broke, butter, dill, lemon
fx, fy = c0[0] - 15, c0[1] - 4.6; mul(ell(fx + 1, fy + 3.4, 24, 4.6, -3, .6), (.72, .66, .66))
fish = [(fx - 23, fy + 1.4), (fx - 21, fy - 2.4), (fx - 13, fy - 5.2), (fx - 1, fy - 6.2), (fx + 11, fy - 5.4), (fx + 20, fy - 2.6), (fx + 22.5, fy + .4), (fx + 17, fy + 2.6), (fx + 5, fy + 3.8), (fx - 10, fy + 3.8)]
side = [(x, y + 2.4) for x, y in fish]; put(np.maximum(poly(side), poly(fish)), hx('#f3e6d2')); fm = poly(fish); gn = noise(.45, 7); crust = mix(hx('#d58f3e'), hx('#f2c676'), np.clip(.5 + .28 * gn + (SX - fx) / 70, 0, 1)[..., None]); put(fm, crust); mul(np.clip(gn - 1.2, 0, 1) * fm, (.55, .6, .7))
for i in range(6): x = fx - 15 + i * 6; m = np.zeros(A.shape, np.float32); line([(x, fy + 2.8), (x + 3.4, fy - .8), (x + 5.2, fy - 4.8)], hx('#8f5220'), .75, .8)
line([(fx - 22.4, fy + 1.8), (fx - 10, fy + 4.3), (fx + 5, fy + 4.3), (fx + 17, fy + 3.1), (fx + 22, fy + 1)], hx('#fffaf0'), .7); line([(fx - 21, fy + 3.6), (fx - 10, fy + 5.9), (fx + 5, fy + 5.9), (fx + 17, fy + 4.7)], hx('#c9b39c'), .5)
for x, y in ((fx - 2, fy + 2), (fx + 1, fy + 3)): put(poly([(x - 2, y - 2.6), (x + 1.2, y - 3.2), (x + 2.6, y + 1.8), (x - .8, y + 2.6)]), hx('#fff6e8')); line([(x - .8, y - 2.4), (x + .8, y + 2)], hx('#dccab4'), .35)
put(poly([(fx - 11, fy - 3.4), (fx - 7.4, fy - 4.8), (fx - 5.0, fy - 3.4), (fx - 8.8, fy - 1.9)]), hx('#ffe88c')); add(ell(fx + 9, fy - 3.4, 5, 1, -8, .4), (70, 80, 90)); dill(fx - 1, fy - 3, 11, .25); dill(fx + 4, fy - 1, 8, 2.8)
salad(c0[0] + 24, c0[1] - 2.8, 14.5, 8.5, 5.4, 300); 
for q in (-.9, 0, .9): put(ell(c0[0] + 24 + q * 2.6, c0[1] - 12.4 - (1 - abs(q)) * .9, 1.9, 1.1, q * 40), hx('#4f8f3c')); line([(c0[0] + 24, c0[1] - 11.2), (c0[0] + 24 + q * 3.2, c0[1] - 12.8)], hx('#9ccc70'), .3)
lemon(fx + 21.5, fy + .4, 5.2, 3.7, -12); lemon(fx + 15.5, fy + 4.6, 5.2, 3.0, 8)
add(pdisc(34.6, 2.0) * (1 - pdisc(33.2, 2.3)) * np.clip(lx * 1.6 - .5, 0, 1), (60, 75, 85))

# ---------------------------------------------------------------- the centrepiece: spruce, cones, berries, an orange slice, cinnamon, three candles
ex, ey = 330, 137; shadow(ex, ey, 44, 6.5, .45, False)
for a_, b_, q in (((ex - 6, ey), (ex - 52, ey + 1), -5), ((ex + 6, ey), (ex + 58, ey), -5), ((ex, ey), (ex - 38, ey - 8), -4), ((ex, ey), (ex + 40, ey - 8), -4), ((ex - 4, ey + 1), (ex - 36, ey + 7), 1), ((ex + 4, ey + 1), (ex + 38, ey + 7), 1)): twig(a_, b_, q, 58, 6.4)
CANDLES = [(ex - 17, 99, 5.0), (ex, 84, 5.6), (ex + 18, 105, 5.0)]
def candle(x, top, r, base):
    s = (slice(None), slice(int((x - r - 1) * K), int((x + r + 1) * K))); m = poly([(x - r, top + .8), (x + r, top + .8), (x + r, base), (x - r, base)]); q = np.clip((SX - x) / r, -1, 1); inner = np.clip(1 - np.abs(x - ex) / 60, 0, 1); g = np.clip((SY - top) / (base - top), 0, 1); c = mix(hx('#fff0cf'), hx('#dcb898'), np.clip(g * 1.1, 0, 1)[..., None]) * (1 - .26 * np.abs(q) ** 2.2)[..., None]; put(np.maximum(m, ell(x, base, r, 1.4)), c)
    put(ell(x, top + .8, r, 1.5), hx('#fff6dc')); put(ell(x, top + 1.0, r * .74, .95), hx('#ffdf9c')); line([(x, top + .8), (x + .2, top - 1.8)], hx('#33211a'), .5)
    for dx, l in ((-r * .62, 9), (r * .2, 5), (r * .8, 13)): put(poly([(x + dx - .9, top + 1), (x + dx + .9, top + 1), (x + dx + .7, top + l), (x + dx - .7, top + l)]), hx('#fff4d8')); ball(x + dx, top + l, .95, '#fff0cc', .3); line([(x + dx - 1.1, top + 3), (x + dx - 1.0, top + l)], hx('#cfa988'), .3)
for x, top, r in (CANDLES[1], CANDLES[0], CANDLES[2]): candle(x, top, r, ey - 2.5)
for i in range(9): a_ = i / 9 * 6.28; twig((ex + 20 * math.cos(a_), ey - .5 + 2.6 * math.sin(a_)), (ex + 34 * math.cos(a_ + .5), ey + .5 + 5 * math.sin(a_ + .5)), -1.5, 26, 4.6)
cone(ex - 29, ey - 1.5, 5.2); cone(ex + 33, ey, 4.8)
ox, oy = ex - 11, ey + 3.2; put(ell(ox, oy + .8, 6, 3.6), hx('#8f4a14')); put(ell(ox, oy, 6, 3.5), hx('#d9791f')); put(ell(ox, oy, 5, 2.8), hx('#f4c27a')); [put(poly([(ox + 5 * .16 * math.cos(q + .35), oy + 2.8 * .16 * math.sin(q + .35)), (ox + 4.2 * math.cos(q + .1), oy + 2.3 * math.sin(q + .1)), (ox + 4.2 * math.cos(q + .62), oy + 2.3 * math.sin(q + .62))]), hx('#e88a2a')) for q in np.arange(8) * math.pi / 4]
for i, q in enumerate((0, 1.7, 3.2)): line([(ex + 6 + q * .3, ey + 3 + q * .75), (ex + 22 + q * .3, ey + 1.2 + q * .75)], hx('#7c4524'), 1.7); line([(ex + 6 + q * .3, ey + 2.5 + q * .75), (ex + 22 + q * .3, ey + .7 + q * .75)], hx('#c07c48'), .5)
line([(ex + 13, ey + .8), (ex + 14.4, ey + 6)], hx('#cf2f3c'), 1.0)
for x, y, r, c in ((ex - 40, ey, 4.2, '#c0392d'), (ex + 47, ey - 1, 4.4, '#eadfc6'), (ex + 25, ey + 4.6, 3.0, '#eadfc6'), (ex - 21, ey + 4.8, 2.8, '#c0392d')): put(ell(x, y - r - .2, 1.1, .8), hx('#d8b25c')); ball(x, y, r, c, 1.0)
for _ in range(17): a_ = R.random() * 6.28; ball(ex + R.uniform(18, 46) * math.cos(a_), ey + R.uniform(.5, 5) * math.sin(a_), R.uniform(1.0, 1.5), '#c8202f', 1.0)

# ---------------------------------------------------------------- glasses
def glass(x, base, h, r, wine, water=False):
    shadow(x, base, 8.5, 2.0, .28); add(ell(x - 13, base + 2.0, 8, 1.8, 0, 1.2) * TABLE, (0, 0, 60) if wine else (24, 20, 14))
    top, bot = base - h, base - h * .44; t = np.linspace(0, 1, 26); pr = r * (np.sin((t * .60 + .40) * math.pi) ** .62) * (.86 + .14 * np.cos((1 - t) * 1.6)); pr = np.interp(t, [0, .12, .35, .6, .85, 1], [r * .80, r * .88, r, r * .93, r * .52, r * .07]); ys = mix(top, bot, t); s = np.concatenate([np.stack([x + pr, ys], 1), np.stack([x - pr, ys], 1)[::-1]]); bowl = poly(s)
    put(ell(x, base, 8.6, 2.1), hx('#d5dbea'), .45); put(ell(x, base - .3, 7.4, 1.6), hx('#ffffff'), .22); line([(x + 8.4 * math.cos(q), base + 2.0 * math.sin(q)) for q in np.linspace(-.5, 1.6, 20)], hx('#ffffff'), .5, .85); put(poly([(x - .8, bot), (x + .8, bot), (x + 1.1, base - 1), (x - 1.1, base - 1)]), hx('#dfe5f2'), .7); line([(x + .4, bot + 1), (x + .6, base - 1)], hx('#ffffff'), .4)
    put(bowl, hx('#cfd8ea'), .20)
    if wine:
        l = mix(top, bot, .40); wm = bowl * np.clip((SY - l) * K, 0, 1); q = np.clip((SX - x) / r, -1, 1); put(wm, mix(hx('#4e0c1c'), hx('#b3203c'), np.clip(.45 + .5 * q + .3 * (SY - l) / (bot - l), 0, 1)[..., None]), .94); put(ell(x, l, r * .985, 2.3), hx('#8f1c34'), .95); put(ell(x + 1, l + .1, r * .8, 1.6), hx('#c03a50'), .7); add(ell(x + r * .42, l + 8, 2.0, 4.0, 20, .8) * bowl, (40, 60, 120))
    if water: l = mix(top, bot, .30); put(bowl * np.clip((SY - l) * K, 0, 1), hx('#dbe8f6'), .22); put(ell(x, l, r * .98, 2.1), hx('#ffffff'), .35)
    for sg, a_ in ((1, .95), (-1, .5)): line(np.stack([x + sg * pr, ys], 1), hx('#ffffff'), .5, a_)
    line(np.stack([x + pr[4:17] * .74, ys[4:17]], 1), hx('#fff3dc'), 1.2, .85); line(np.stack([x + pr[6:12] * .52, ys[6:12]], 1), hx('#ffffff'), .5, .6); line(np.stack([x - pr[3:15] * .78, ys[3:15]], 1), hx('#cfe0ff'), .7, .5)
    line([(x + r * .80 * math.cos(q), top + 1.9 * math.sin(q)) for q in np.linspace(0, 6.3, 60)], hx('#ffffff'), .45, .85)
glass(266, 133, 52, 11.5, True); glass(247, 140, 42, 8.8, False, True)
# a little votive, the name card and one of his gingerbread hearts
def votive(x, y): shadow(x, y, 6, 1.6, .3); put(poly([(x - 5.6, y - 8), (x + 5.6, y - 8), (x + 4.8, y), (x - 4.8, y)]), hx('#c63a48'), .92); put(ell(x, y, 4.8, 1.3), hx('#a0202e')); put(ell(x, y - 8, 5.6, 1.4), hx('#f08a8a')); put(ell(x, y - 7.8, 4.7, 1.0), hx('#ffcf8a')); line([(x + 3.6, y - 7), (x + 3.1, y - 1)], hx('#ffd8d0'), .6)
votive(292, 149); votive(48, 158)
def heart(r, dy=0): a = np.linspace(0, 6.283, 60); return np.stack([320 + r * (np.sin(a) ** 3 + .06 * np.cos(a)), 155 + dy - r * .52 * (13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)) / 14], 1)
mul(poly(heart(13.5, 2.4) + [1.5, 0], .6) * TABLE, (.52, .46, .48)); put(poly(heart(13, 1.6)), hx('#6e3a18')); put(poly(heart(13)), np.ones_like(C) * hx('#b26a30') * (1 + .05 * noise(.4, 9))[..., None])
line(heart(11.2), hx('#fffaf4'), .75); h = heart(8.6)
for i in range(0, 60, 5): ball(h[i][0], h[i][1], .55, '#fffaf4', 0)
for q in (0, 1.05, 2.1): line([(320 + 3.6 * math.cos(q), 154.6 + 2.0 * math.sin(q)), (320 - 3.6 * math.cos(q), 154.6 - 2.0 * math.sin(q))], hx('#fffaf4'), .5)

# ---------------------------------------------------------------- down to game pixels, sharpen, limited palette
def small(cols=96):
    pre = C * A[..., None]; s = cv2.resize(pre, (W, H), interpolation=cv2.INTER_AREA); a = cv2.resize(A, (W, H), interpolation=cv2.INTER_AREA); s /= np.maximum(a, 1e-3)[..., None]; b = cv2.GaussianBlur(s, (0, 0), .8); s = np.clip(s + (s - b) * .6, 0, 255)
    lab = cv2.cvtColor(s.astype(np.uint8), cv2.COLOR_BGR2LAB).astype(np.float32); m = a > .04; cv2.setRNGSeed(5); _, l, c = cv2.kmeans((lab[m] * np.array([.8, 1.25, 1.25], np.float32)).astype(np.float32), cols, None, (3, 40, .3), 2, cv2.KMEANS_PP_CENTERS)
    lab[m] = c[l.ravel()] / np.array([.8, 1.25, 1.25], np.float32); out = np.zeros((H, W, 4), np.uint8); out[..., :3] = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR); q = np.where(a > .85, 1, np.where(a < .1, 0, np.round(a * 8) / 8)); out[..., 3] = (q * 255).astype(np.uint8); return out
if __name__ == '__main__':
    o = small(); cv2.imwrite('assets/stul.png', o); bg = np.full((H, W, 3), (74, 58, 66), np.uint8); a = o[..., 3:] / 255; z = (bg * (1 - a) + o[..., :3] * a).astype(np.uint8)[:112]; cv2.imwrite('/tmp/stul.png', cv2.resize(z, None, fx=5, fy=5, interpolation=cv2.INTER_NEAREST))
