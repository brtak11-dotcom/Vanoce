"""Ozdoby na stromeček ve stylu klavírní vločky z úvodu: krémová plst, červená, tmavě zelená a dřevo. Každá se maluje velká (16x)
a zmenší na dva jemné snímky: 46x48 do krabice a 28x30 na stromek (hra je kreslí v polovičním měřítku, tedy dvakrát jemněji než místnost)."""
import math, numpy as np, cv2
K, W, H = 16, 46, 48; Y, X = np.mgrid[0:H * K, 0:W * K].astype(np.float32); X = (X + .5) / K; Y = (Y + .5) / K
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
def ramp(v, *cols): v = np.clip(v, 0, 1) * (len(cols) - 1); i = np.minimum(v.astype(int), len(cols) - 2); c = np.stack([hx(q) for q in cols]); f = (v - i)[..., None]; return c[i] * (1 - f) + c[i + 1] * f
BRASS = ('#33260e', '#6b5222', '#a3853c', '#d2b768', '#f1e1a6', '#fffbe6'); FELT = ('#54422c', '#967e5a', '#c8b48c', '#e8dabb', '#fbf4e2', '#ffffff')
GREEN = ('#00211c', '#053c33', '#0f5e4f', '#268a72', '#7cc9ac', '#e6fff4'); RED = ('#2a0608', '#6a1418', '#a82c26', '#d2483a', '#f59a80', '#fff0e4'); WOOD = ('#2c1510', '#4e2a20', '#7c4733', '#a4664a', '#d9a07c', '#ffe6cc'); COAL = ('#050607', '#0d1013', '#1a1f24', '#343b43', '#7d8894', '#e8eef4')
class S:
    def __init__(s): s.c = np.zeros((H * K, W * K, 3), np.float32); s.a = np.zeros((H * K, W * K), np.float32)
    def put(s, m, col): m = np.clip(m, 0, 1)[..., None]; na = m[..., 0] + s.a * (1 - m[..., 0]); s.c = (s.c * s.a[..., None] * (1 - m) + np.asarray(col, np.float32) * m) / np.maximum(na, 1e-4)[..., None]; s.a = na
    def add(s, m, col, k=1): s.c = np.minimum(255, s.c + np.clip(m, 0, 1)[..., None] * hx(col) * k)
edge = lambda d: np.clip(d * K + .5, 0, 1)                    # signed distance (inside > 0) -> smooth mask
def line(p, w): m = np.zeros(X.shape, np.uint8); cv2.polylines(m, [np.round(np.array(p) * K * 16).astype(np.int32)], False, 255, max(1, round(w * K)), cv2.LINE_AA, 4); return m.astype(np.float32) / 255
def poly(p): m = np.zeros(X.shape, np.uint8); cv2.fillPoly(m, [np.round(np.array(p) * K * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); return m.astype(np.float32) / 255
def ball(s, cx, cy, r, ry, cols, deco=None, flute=0, gloss=1.0):
    x, y = (X - cx) / r, (Y - cy) / ry; d2 = x * x + y * y; m = np.clip((1 - np.sqrt(d2)) * r * K + .5, 0, 1); z = np.sqrt(np.maximum(0, 1 - d2)); lon = np.arctan2(x, np.maximum(z, 1e-3)); lat = np.arcsin(np.clip(y, -1, 1)); nx = x + (flute and .42 * np.sin(lon * flute) * np.cos(lat))
    n = np.clip(-.50 * nx - .58 * y + .64 * z, -1, 1); v = .20 + .52 * np.clip(n, 0, 1) + .16 * np.exp(-((n - .72) / .07) ** 2) * gloss          # soft light plus a mirrored band
    v += .30 * np.clip((x * .75 + y * .55 - .52) * 2.4, 0, 1) * (1 - z) - .10 * np.exp(-((y - .12 - .25 * x * x) / .16) ** 2)                 # light bouncing back at the lower right, the dark horizon
    if flute: v -= .16 * (np.cos(lon * flute) < -.8)
    col = ramp(v, *cols); 
    if deco: col = deco(col, lon, lat, np.clip(n, 0, 1))
    s.put(m, col); g = lambda u, w, a, b: np.exp(-(((x - u) / a) ** 2 + ((y - w) / b) ** 2) ** 1.5) * m
    s.add(g(-.38, -.44, .24, .15), '#ffffff', 1.0); s.add(g(-.56, -.06, .07, .13), '#ffffff', .55); s.add(g(.46, .52, .20, .10), '#ffd9a0', .6); s.add(g(.30, -.50, .05, .05), '#fff0c0', .9)
def cap(s, cx, cy, w, cols=BRASS):                              # the crimped metal cap, its ring and a thread
    s.put(line([(cx, 0), (cx, cy - 6)], .7), hx('#d9b45c')); a = np.abs(np.hypot(X - cx, (Y - cy + 5.4)) - 2.0); s.put(edge(.55 - a), ramp(.5 - (X - cx + Y - cy + 5.4) * .16, *cols))
    m = edge(np.minimum(w - np.abs(X - cx) - .12 * (cy - Y), np.minimum(Y - cy + 3.8, cy + .6 - Y + .05 * (X - cx) ** 2))); s.put(m, ramp(.62 - (X - cx) * .10 + .16 * np.sin(X * 4.2) - .25 * (Y > cy - .8), *cols))
def mixto(col, m, c): m = np.clip(m, 0, 1)[..., None]; return col * (1 - m) + c * m
def d_keys(col, lon, lat, n):                                 # a keyboard running round the ball between two brass cords
    u = lon * 11 / math.pi + .5; i = np.round(u).astype(int); f = np.abs(u - i); band = np.abs(lat) < .34
    col = mixto(col, band * 1., ramp(.42 + .52 * n, *FELT)); col = mixto(col, band * (f < .07), hx('#4a3c2c')); col = mixto(col, band * (lat < .06) * (f < .30) * np.isin(i % 7, (0, 1, 3, 4, 5)), ramp(.10 + .62 * n, *COAL))
    return mixto(col, np.abs(np.abs(lat) - .37) < .035, ramp(.45 + .5 * n, *BRASS))
def d_flake(col, lon, lat, n):                                # an engraved snowflake, red on cream felt
    u, v = lon + .02, lat - .10; r = np.hypot(u, v); a = np.arctan2(v, u); a = np.abs((a + math.pi / 6) % (math.pi / 3) - math.pi / 6); p, q = r * np.cos(a), r * np.sin(a); fl = (q < .036) * (p < .74)
    for at, l in ((.26, .16), (.46, .20), (.62, .11)): fl = fl | ((np.abs(q - (p - at) * 1.5) < .055) * (p > at) * (q < l))
    return mixto(col, fl * .95, ramp(.30 + .42 * n, *RED))
def d_wood(col, lon, lat, n):                                 # a wooden belt with cream felt beads
    col = mixto(col, np.abs(lat - .02) < .21, ramp(.34 + .55 * n + .05 * np.sin(lat * 60 + np.sin(lon * 5) * 2), *WOOD)); col = mixto(col, np.abs(np.abs(lat - .02) - .235) < .035, ramp(.55 + .45 * n, *BRASS)); u = ((lon * 6 / math.pi) % 1 - .5) * math.pi / 6; return mixto(col, np.hypot(u, lat - .02) < .115, ramp(.50 + .5 * n - (u + lat) * .6, *FELT))
def bow(s, cx, cy, k, cols=RED):
    for q in (-1, 1): s.put(poly([(cx, cy), (cx + q * 3 * k, cy + 5.2 * k), (cx + q * 4.4 * k, cy + 4.0 * k), (cx + q * 5.0 * k, cy + 4.9 * k), (cx + q * 1.3 * k, cy - .4 * k)]), ramp(.38 + .03 * (X - cx) * -q, *cols)); s.put(edge((1 - np.hypot((X - cx - q * 3.4 * k) / (3.4 * k), (Y - cy + .7 * k + q * 0) / (2.1 * k))) * 2 * k), ramp(.62 - .09 * (Y - cy + 1.5 * k) / k + .1 * np.sin((X - cx) * 2.2 / k), *cols)); s.put(edge((1 - np.hypot((X - cx - q * 3.7 * k) / (1.6 * k), (Y - cy + .6 * k) / (.8 * k))) * k), ramp(.16 + 0 * X, *cols))
    s.put(edge(1.3 * k - np.hypot(X - cx, Y - cy + .3 * k)), ramp(.68 - .12 * (Y - cy) / k, *cols))
def star(s, cx, cy, R, r, n, light, dark, rot=0):              # a faceted star: every ray has a lit and a shaded side
    P = [(cx + (R if i % 2 == 0 else r) * math.sin(i * math.pi / n + rot), cy - (R if i % 2 == 0 else r) * math.cos(i * math.pi / n + rot)) for i in range(2 * n)]
    for i in range(2 * n): a, b = P[i], P[(i + 1) % (2 * n)]; mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy; l = np.hypot(mx, my); v = .5 - .33 * (mx * .5 + my * .75) / l + (.20 if i % 2 else -.16); f = np.hypot(X - cx, Y - cy) / R; s.put(poly([(cx, cy), a, b]), ramp(v + .16 * (1 - f), *(light if i % 2 else dark)))
def felt(s, px, py, ang, L, w, core):                         # a piano hammer head: a felt drop whose point lies at (px, py), ang = where the round end looks
    dx, dy = math.sin(ang), -math.cos(ang); t = (X - px) * dx + (Y - py) * dy; q = (X - px) * -dy + (Y - py) * dx; f = np.clip(t / L, 0, 1); prof = w * np.where(f < .62, np.sin(f / .62 * math.pi / 2) ** 1.25, np.sqrt(np.maximum(0, 1 - ((f - .62) / .38) ** 2)))
    d = np.minimum(prof - np.abs(q), np.minimum(t, L - t)); s.put(edge(d) * (t > 0) * (t < L), ramp(.74 + .20 * np.clip(d / w, 0, 1) - .16 * ((X - px) * .5 + (Y - py) * .7 - (dx * .5 + dy * .7) * L * .5) / L - .10 * (np.abs(d - w * .34) < .05 * w + .12), *FELT))
    e = 1 - np.hypot((t - L * .44) / (L * .27), q / (w * .24)); s.put(edge(e * w * .24), ramp(.52 - q / w * .3, *core))
def stick(s, a, b, w): s.put(line([a, b], w), hx('#4e2a20')); s.put(line([(a[0] - w * .14, a[1] - w * .14), (b[0] - w * .14, b[1] - w * .14)], w * .62), hx('#a4664a')); s.put(line([(a[0] - w * .24, a[1] - w * .24), (b[0] - w * .24, b[1] - w * .24)], w * .2), hx('#d9a07c'))
def art(k):
    s = S(); cx = 23
    if k == 'zelena': ball(s, cx, 29, 16.6, 16.6, GREEN, d_keys); cap(s, cx, 13.0, 4.2)
    if k == 'kremova': ball(s, cx, 29, 16.6, 16.6, FELT, d_flake); cap(s, cx, 13.0, 4.0); bow(s, cx, 13.2, 1.25, GREEN)
    if k == 'cervena': ball(s, cx, 28.6, 17.6, 15.6, RED, d_wood, 9); cap(s, cx, 13.6, 4.4)
    if k == 'klavesy':                                         # three white and two black keys on a wooden rail, a ribbon of red felt
        s.put(line([(23, 0), (23, 8)], .7), hx('#d9b45c')); a = np.abs(np.hypot(X - 23, Y - 8.4) - 2.0); s.put(edge(.6 - a), ramp(.6 - (X - 23) * .1, *BRASS)); box = lambda x0, y0, x1, y1: edge(np.minimum(np.minimum(X - x0, x1 - X), np.minimum(Y - y0, y1 - Y)))
        for i in range(3): x0 = 9.2 + i * 9.3; s.put(box(x0, 15, x0 + 8.9, 45), hx('#6b5a42')); s.put(box(x0 + .3, 15, x0 + 8.4, 44.4), ramp(.86 - (Y - 15) * .004 - .05 * (X - x0) / 9, *FELT)); s.put(box(x0 + .3, 42.4, x0 + 8.4, 44.4), hx('#cdbb95')); s.put(box(x0 + .9, 17, x0 + 1.7, 41), hx('#ffffff'))
        for x0 in (15.4, 24.7): s.put(box(x0, 15, x0 + 6.0, 33.4), hx('#050607')); s.put(box(x0 + .8, 15, x0 + 5.0, 31.4), ramp(.34 - (X - x0) * .03, *COAL)); s.put(box(x0 + 1.2, 16, x0 + 2.0, 30), hx('#7d8894'))
        s.put(box(8.2, 14.8, 37.8, 17.2), hx('#b8362c')); s.put(box(7.6, 9.6, 38.4, 15.2), hx('#4e2a20')); s.put(box(8.0, 9.9, 37.8, 14.5), ramp(.62 - (Y - 10) * .06 + .05 * np.sin(X * 1.7 + np.sin(Y * 2)), *WOOD)); s.put(edge(1.0 - np.hypot(X - 11.5, Y - 12.2)), ramp(.7 - (X - 11.5) * .2, *BRASS)); s.put(edge(1.0 - np.hypot(X - 34.5, Y - 12.2)), ramp(.7 - (X - 34.5) * .2, *BRASS))
    if k == 'vlocka':                                          # the snowflake of the opening, small enough for a branch
        s.put(line([(23, 0), (23, 6)], .7), hx('#d9b45c')); C0 = np.array([23., 26.5]); P = lambda r, a: (C0[0] + r * math.sin(a), C0[1] - r * math.cos(a))
        for i in range(6):
            a = i * math.pi / 3
            for q in (-1, 1): stick(s, P(11, a), P(15.6, a + q * .52), 1.5); s.put(edge(1.35 - np.hypot(X - P(15.6, a + q * .52)[0], Y - P(15.6, a + q * .52)[1])), hx('#e8dabb'))
        for i in range(6): a = i * math.pi / 3; stick(s, P(3, a), P(12, a), 2.6); felt(s, *P(9.4, a), a, 11.2, 3.9, (RED, GREEN)[i % 2])
        ball(s, 23, 26.5, 4.0, 4.0, BRASS)
    if k == 'kladivko':                                        # one big hammer hanging head down
        s.put(line([(23, 0), (23, 6)], .7), hx('#d9b45c')); a = np.abs(np.hypot(X - 23, Y - 6.4) - 1.9); s.put(edge(.55 - a), ramp(.6 - (X - 23) * .1, *BRASS)); stick(s, (23, 8), (23, 26), 3.4); felt(s, 23, 17.5, math.pi, 28.5, 10.8, RED); s.put(edge(np.minimum(2.6 - np.abs(X - 23), np.minimum(Y - 14.6, 18.6 - Y))), ramp(.55 - (X - 23) * .1, *BRASS))
    if k == 'sova':                                            # a little felt owl with wooden wings and brass eyes
        s.put(line([(23, 0), (23, 8)], .7), hx('#d9b45c')); a = np.abs(np.hypot(X - 23, Y - 7) - 2.0); s.put(edge(.6 - a), ramp(.6 - (X - 23) * .1, *BRASS)); body = 1 - np.hypot((X - 23) / 14.6, (Y - 29) / 17.4); x, y = (X - 23) / 14.6, (Y - 29) / 17.4; z = np.sqrt(np.maximum(0, 1 - x * x - y * y)); n = np.clip(-.45 * x - .5 * y + .7 * z, 0, 1)
        for q in (-1, 1): s.put(poly([(23 + q * 4, 15), (23 + q * 11.4, 8.4), (23 + q * 13, 20)]), ramp(.62 - .10 * q, *FELT)); s.put(poly([(23 + q * 7, 14.5), (23 + q * 10.8, 10.8), (23 + q * 11.4, 17)]), ramp(.45 + 0 * X, *WOOD))
        v = .30 + .55 * n; row = np.floor((Y - 26) / 3.4); u = ((X / 4.4 + .5 * (row % 2)) % 1 - .5) * 4.4; vv = (Y - 26) % 3.4; sc = np.abs(np.hypot(u, vv * .8) - 2.0) < .42; v = v - .22 * (sc * (Y > 27)); s.put(edge(body * 14), ramp(v, *FELT))
        for q in (-1, 1): w = 1 - np.hypot((X - 23 - q * 11.6) / 4.6, (Y - 32) / 10.6); rr = (Y - 22 + q * 0) % 3.0; s.put(edge(w * 4.6), ramp(.40 + .20 * (q < 0) + .20 * np.sin(rr * 2.1) + .12 * w, *WOOD))
        for q in (-1, 1): d = np.hypot(X - 23 - q * 5.9, Y - 20.4); an = np.arctan2(Y - 20.4, X - 23 - q * 5.9); s.put(edge(6.7 - d), ramp(.80 - .06 * d / 6.7 + .07 * np.cos(an * 14) - .08 * q, *FELT)); s.put(edge(.5 - np.abs(d - 6.5)), ramp(.55 + 0 * X, *BRASS)); s.put(edge(3.9 - d), ramp(.75 - (Y - 20) * .06, *BRASS)); s.put(edge(2.1 - d), hx('#0c1210')); s.put(edge(.85 - np.hypot(X - 22.2 - q * 5.9, Y - 19.5)), hx('#ffffff'))
        s.put(poly([(21, 23), (25, 23), (23, 28)]), ramp(.70 - (X - 22) * .12, *BRASS)); star(s, 23, 35.5, 4.0, 1.7, 5, RED, RED)
        for q in (-1, 1): [s.put(edge(1.25 - np.hypot(X - 23 - q * 4 - j * 2.1, (Y - 45.4) * .8)), ramp(.62 - (Y - 45) * .16, *BRASS)) for j in (-1, 0, 1)]
    if k == 'sparkler':                                        # the wire, its rough grey coating, a bow
        p0, p1 = np.array([10., 44.]), np.array([36., 5.]); f = lambda t: tuple(p0 + (p1 - p0) * t); s.put(line([f(0), f(1)], 1.3), hx('#7d8096')); s.put(line([(f(0)[0] - .3, f(0)[1] - .3), (f(1)[0] - .3, f(1)[1] - .3)], .5), hx('#f2f4fc')); s.put(line([f(.42), f(.99)], 4.2), hx('#4a4658')); s.put(line([(f(.42)[0] - .7, f(.42)[1] - .5), (f(.99)[0] - .7, f(.99)[1] - .5)], 1.9), hx('#8f8aa2')); r = np.random.default_rng(3)
        for _ in range(60): q = f(r.uniform(.43, .98)); o = r.uniform(-1.7, 1.7, 2); s.put(edge(r.uniform(.3, .6) - np.hypot(X - q[0] - o[0], Y - q[1] - o[1] * .7)), hx(str(r.choice(['#d8d4e6', '#2e2a3a', '#ffe9a8', '#bcb6d0']))))
        bow(s, *f(.34), 1.35, RED)
    if k.startswith('mini'): ball(s, 23, 30, 15.5, 15.5, dict(mini_cervena=RED, mini_kremova=FELT, mini_zelena=GREEN)[k]); cap(s, 23, 15, 5.2)
    return s
def down(s, w, h, cols=26):                                    # to fine game pixels: sharpened, dark outline, few colours
    c = cv2.resize(s.c * s.a[..., None], (w, h), interpolation=cv2.INTER_AREA); a = cv2.resize(s.a, (w, h), interpolation=cv2.INTER_AREA); c /= np.maximum(a, 1e-3)[..., None]; bl = cv2.GaussianBlur(c, (0, 0), .8); c = np.clip(c + (c - bl) * .45, 0, 255).astype(np.float32); m = a > .3
    cv2.setRNGSeed(3); _, l, q = cv2.kmeans(c[m], min(cols, int(m.sum() / 3)), None, (3, 40, .5), 3, cv2.KMEANS_PP_CENTERS); c[m] = q[l.ravel()]; o = np.zeros((h, w, 4), np.uint8); o[..., :3] = c; o[..., 3] = np.where(m, 255, 0); return o
KINDS = ['zelena', 'kremova', 'cervena', 'sova', 'vlocka', 'klavesy', 'kladivko', 'sparkler', 'mini_cervena', 'mini_kremova', 'mini_zelena']
if __name__ == '__main__':
    sheet = np.zeros((80, W * len(KINDS), 4), np.uint8)
    for i, k in enumerate(KINDS): s = art(k); sheet[:48, i * W:i * W + W] = down(s, W, H); w, h = (12, 13) if k.startswith('mini') else (28, 30); sheet[48:48 + h, i * W:i * W + w] = down(s, w, h, 18)
    cv2.imwrite('assets/ozdoby.png', sheet); a = sheet[..., 3:] / 255; cv2.imwrite('/tmp/ozd.png', cv2.resize((np.array([44, 66, 14]) * (1 - a) + sheet[..., :3] * a).astype(np.uint8), None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST))
