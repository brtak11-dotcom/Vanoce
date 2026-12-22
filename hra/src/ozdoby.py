"""Ozdoby na stromeček: zlatá, stříbrná a fialová. Každá se maluje velká (16x) a zmenší na dva jemné snímky:
46x48 do krabice a 28x32 na stromek (hra je kreslí v polovičním měřítku, tedy dvakrát jemněji než místnost)."""
import math, numpy as np, cv2
K, W, H = 16, 46, 48; Y, X = np.mgrid[0:H * K, 0:W * K].astype(np.float32); X = (X + .5) / K; Y = (Y + .5) / K
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
def ramp(v, *cols): v = np.clip(v, 0, 1) * (len(cols) - 1); i = np.minimum(v.astype(int), len(cols) - 2); c = np.stack([hx(q) for q in cols]); f = (v - i)[..., None]; return c[i] * (1 - f) + c[i + 1] * f
GOLD = ('#3a1c08', '#7c4614', '#b97a22', '#e6b244', '#ffe28a', '#fffbe0'); SILV = ('#23243a', '#565a78', '#959bb6', '#ccd2e2', '#f2f5fc', '#ffffff'); VIOL = ('#1a0730', '#3c1470', '#6528b0', '#9450dc', '#c79af8', '#fbeeff')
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
def cap(s, cx, cy, w, cols=GOLD):                              # the crimped metal cap, its ring and a thread
    s.put(line([(cx, 0), (cx, cy - 6)], .7), hx('#d9b45c')); a = np.abs(np.hypot(X - cx, (Y - cy + 5.4)) - 2.0); s.put(edge(.55 - a), ramp(.5 - (X - cx + Y - cy + 5.4) * .16, *cols))
    m = edge(np.minimum(w - np.abs(X - cx) - .12 * (cy - Y), np.minimum(Y - cy + 3.8, cy + .6 - Y + .05 * (X - cx) ** 2))); s.put(m, ramp(.62 - (X - cx) * .10 + .16 * np.sin(X * 4.2) - .25 * (Y > cy - .8), *cols))
def mixto(col, m, c): m = np.clip(m, 0, 1)[..., None]; return col * (1 - m) + c * m
def d_violet(col, lon, lat, n):                               # gold filigree: a band of diamonds, two cords, little stars
    g = ramp(.42 + .55 * n, *GOLD); c = np.abs((lon * 5 / math.pi) % 1 - .5) * 2; dia = np.abs(c - np.abs(lat) / .26)
    col = mixto(col, (np.abs(np.abs(lat) - .30) < .035) * 1., g); col = mixto(col, (np.abs(lat) < .27) * (dia < .13), g); col = mixto(col, (np.abs(lat) < .27) * (np.hypot((c - 1) * .30, lat) < .07), ramp(.55 + .5 * n, *SILV))
    for la in (-.72, .70): u = ((lon * 4 / math.pi) % 1 - .5) * .55; v = lat - la; col = mixto(col, (np.minimum(np.abs(u), np.abs(v)) < .022) * (np.abs(u) + np.abs(v) < .15) + (np.hypot(u, v) < .05), g)
    return col
def d_silver(col, lon, lat, n):                               # an engraved snowflake in frosted violet
    u, v = lon + .02, lat - .10; r = np.hypot(u, v); a = np.arctan2(v, u); a = np.abs((a + math.pi / 6) % (math.pi / 3) - math.pi / 6); p, q = r * np.cos(a), r * np.sin(a); fl = (q < .034) * (p < .70)
    for at, l in ((.26, .16), (.44, .20), (.60, .11)): fl = fl | ((np.abs(q - (p - at) * 1.5) < .05) * (p > at) * (q < l))
    return mixto(col, fl * .92, ramp(.30 + .5 * n, *VIOL))
def d_gold(col, lon, lat, n):                                 # a violet enamel belt with silver beads
    col = mixto(col, np.abs(lat - .02) < .21, ramp(.22 + .62 * n, *VIOL)); col = mixto(col, np.abs(np.abs(lat - .02) - .235) < .035, ramp(.55 + .45 * n, *GOLD)); u = ((lon * 6 / math.pi) % 1 - .5) * math.pi / 6; return mixto(col, np.hypot(u, lat - .02) < .115, ramp(.45 + .55 * n - (u + lat) * .8, *SILV))
def bow(s, cx, cy, k, cols=VIOL):
    for q in (-1, 1): s.put(poly([(cx, cy), (cx + q * 3 * k, cy + 5.2 * k), (cx + q * 4.4 * k, cy + 4.0 * k), (cx + q * 5.0 * k, cy + 4.9 * k), (cx + q * 1.3 * k, cy - .4 * k)]), ramp(.38 + .03 * (X - cx) * -q, *cols)); s.put(edge((1 - np.hypot((X - cx - q * 3.4 * k) / (3.4 * k), (Y - cy + .7 * k + q * 0) / (2.1 * k))) * 2 * k), ramp(.62 - .09 * (Y - cy + 1.5 * k) / k + .1 * np.sin((X - cx) * 2.2 / k), *cols)); s.put(edge((1 - np.hypot((X - cx - q * 3.7 * k) / (1.6 * k), (Y - cy + .6 * k) / (.8 * k))) * k), ramp(.16 + 0 * X, *cols))
    s.put(edge(1.3 * k - np.hypot(X - cx, Y - cy + .3 * k)), ramp(.68 - .12 * (Y - cy) / k, *cols))
def star(s, cx, cy, R, r, n, light, dark, rot=0):              # a faceted star: every ray has a lit and a shaded side
    P = [(cx + (R if i % 2 == 0 else r) * math.sin(i * math.pi / n + rot), cy - (R if i % 2 == 0 else r) * math.cos(i * math.pi / n + rot)) for i in range(2 * n)]
    for i in range(2 * n): a, b = P[i], P[(i + 1) % (2 * n)]; mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy; l = np.hypot(mx, my); v = .5 - .33 * (mx * .5 + my * .75) / l + (.20 if i % 2 else -.16); f = np.hypot(X - cx, Y - cy) / R; s.put(poly([(cx, cy), a, b]), ramp(v + .16 * (1 - f), *(light if i % 2 else dark)))
def art(k):
    s = S(); cx = 23
    if k == 'violet': ball(s, cx, 29, 16.6, 16.6, VIOL, d_violet); cap(s, cx, 13.0, 4.2)
    if k == 'silverball': ball(s, cx, 29, 16.6, 16.6, SILV, d_silver); cap(s, cx, 13.0, 4.0, GOLD); bow(s, cx, 13.2, 1.25)
    if k == 'goldball': ball(s, cx, 28.6, 17.6, 15.6, GOLD, d_gold, 9); cap(s, cx, 13.6, 4.4, SILV)
    if k == 'moon':
        o = np.hypot(X - 22, Y - 27.5) - 17.6; i = np.hypot(X - 28.6, Y - 24.6) - 14.2; d = np.minimum(-o, i); s.put(line([(23, 0), (23, 10)], .7), hx('#d9b45c')); b = np.clip(d / 4.2, 0, 1); a = np.arctan2(Y - 27.5, X - 22); s.put(edge(d), ramp(.34 + .36 * np.sqrt(b) - .16 * (np.sin(a)) - .16 * np.cos(a) + .18 * np.exp(-((b - .75) / .16) ** 2), *GOLD))
        for q in np.linspace(1.75, 5.0, 9): R = 14.0 - 1.5 * abs(q - 3.4); px, py = 22 + R * math.cos(q), 27.5 + R * math.sin(q); w = 1.35 - .3 * abs(q - 3.4); s.put(edge(w - np.hypot(X - px, Y - py)), ramp(.62 - (X - px + Y - py) * .22, *(VIOL if round((q - 1.75) / .40625) % 2 else SILV)))
        s.put(line([(30, 13.4), (30, 18)], .5), hx('#e8cf90')); star(s, 30, 26, 8.6, 3.1, 5, SILV, VIOL); s.add(np.exp(-np.hypot(X - 29, Y - 25) ** 2 / 2), '#ffffff', .8)
    if k == 'sstar': s.put(line([(23, 0), (23, 9)], .7), hx('#d9b45c')); star(s, 23, 27.5, 14.2, 5.6, 8, VIOL, VIOL, math.pi / 8); star(s, 23, 27.5, 20, 5.4, 4, SILV, SILV); star(s, 23, 27.5, 12.4, 4.4, 4, SILV, SILV, math.pi / 4); ball(s, 23, 27.5, 3.5, 3.5, GOLD)
    if k == 'drop':                                            # a long glass drop with a gold spiral and a silver tip
        t = np.clip((Y - 12) / 33, 0, 1); w = 9.8 * np.maximum(0, np.sin(np.clip(t, 0, 1) ** .62 * math.pi)) ** .8 * (1 - .45 * t) * 1.30 + .55; x = (X - cx) / np.maximum(w, .1); z = np.sqrt(np.maximum(0, 1 - x * x)); n = np.clip(-.52 * x + .72 * z - .25 * (t - .3), 0, 1); m = edge(w - np.abs(X - cx)) * (Y > 12) * (Y < 46)
        col = ramp(.16 + .55 * n + .22 * np.exp(-((x + .45) / .14) ** 2) + .22 * np.clip(x - .55, 0, 1), *VIOL); lon = np.arcsin(np.clip(x, -1, 1)); sp = np.abs(((lon / math.pi + t * 5.2) % 1) - .5); col = mixto(col, (sp < .075) * 1., ramp(.42 + .55 * n, *GOLD)); col = mixto(col, (np.abs(sp - .25) < .022) * 1., ramp(.6 + .4 * n, *SILV)); col = mixto(col, (t > .80) * 1., ramp(.35 + .6 * n, *SILV)); col = mixto(col, (np.abs(t - .79) < .018) * 1., ramp(.5 + .5 * n, *GOLD)); s.put(m, col); s.add(np.exp(-(((X - 19.0) / 1.2) ** 2 + ((Y - 21) / 3.2) ** 2)), '#ffffff', .9); cap(s, cx, 13.2, 4.0)
    if k == 'owl':                                             # a little silver owl with golden eyes
        s.put(line([(23, 0), (23, 8)], .7), hx('#d9b45c')); a = np.abs(np.hypot(X - 23, Y - 7) - 2.0); s.put(edge(.6 - a), ramp(.6 - (X - 23) * .1, *GOLD)); body = 1 - np.hypot((X - 23) / 14.6, (Y - 29) / 17.4); x, y = (X - 23) / 14.6, (Y - 29) / 17.4; z = np.sqrt(np.maximum(0, 1 - x * x - y * y)); n = np.clip(-.45 * x - .5 * y + .7 * z, 0, 1)
        for q in (-1, 1): s.put(poly([(23 + q * 4, 15), (23 + q * 11.4, 8.4), (23 + q * 13, 20)]), ramp(.62 - .10 * q, *SILV)); s.put(poly([(23 + q * 7, 14.5), (23 + q * 10.8, 10.8), (23 + q * 11.4, 17)]), ramp(.45 + 0 * X, *VIOL))
        v = .30 + .55 * n; row = np.floor((Y - 26) / 3.4); u = ((X / 4.4 + .5 * (row % 2)) % 1 - .5) * 4.4; vv = (Y - 26) % 3.4; sc = np.abs(np.hypot(u, vv * .8) - 2.0) < .42; v = v - .22 * (sc * (Y > 27)); s.put(edge(body * 14), ramp(v, *SILV))
        for q in (-1, 1): w = 1 - np.hypot((X - 23 - q * 11.6) / 4.6, (Y - 32) / 10.6); rr = (Y - 22 + q * 0) % 3.0; s.put(edge(w * 4.6), ramp(.40 + .20 * (q < 0) + .20 * np.sin(rr * 2.1) + .12 * w, *VIOL))
        for q in (-1, 1): d = np.hypot(X - 23 - q * 5.9, Y - 20.4); an = np.arctan2(Y - 20.4, X - 23 - q * 5.9); s.put(edge(6.7 - d), ramp(.80 - .06 * d / 6.7 + .07 * np.cos(an * 14) - .08 * q, *SILV)); s.put(edge(.5 - np.abs(d - 6.5)), ramp(.55 + 0 * X, *GOLD)); s.put(edge(3.9 - d), ramp(.75 - (Y - 20) * .06, *GOLD)); s.put(edge(2.1 - d), hx('#120818')); s.put(edge(.85 - np.hypot(X - 22.2 - q * 5.9, Y - 19.5)), hx('#ffffff'))
        s.put(poly([(21, 23), (25, 23), (23, 28)]), ramp(.70 - (X - 22) * .12, *GOLD)); star(s, 23, 35.5, 4.0, 1.7, 5, GOLD, GOLD)
        for q in (-1, 1): [s.put(edge(1.25 - np.hypot(X - 23 - q * 4 - j * 2.1, (Y - 45.4) * .8)), ramp(.62 - (Y - 45) * .16, *GOLD)) for j in (-1, 0, 1)]
    if k == 'sparkler':                                        # the wire, its rough grey coating, a bow
        p0, p1 = np.array([10., 44.]), np.array([36., 5.]); f = lambda t: tuple(p0 + (p1 - p0) * t); s.put(line([f(0), f(1)], 1.3), hx('#7d8096')); s.put(line([(f(0)[0] - .3, f(0)[1] - .3), (f(1)[0] - .3, f(1)[1] - .3)], .5), hx('#f2f4fc')); s.put(line([f(.42), f(.99)], 4.2), hx('#4a4658')); s.put(line([(f(.42)[0] - .7, f(.42)[1] - .5), (f(.99)[0] - .7, f(.99)[1] - .5)], 1.9), hx('#8f8aa2')); r = np.random.default_rng(3)
        for _ in range(60): q = f(r.uniform(.43, .98)); o = r.uniform(-1.7, 1.7, 2); s.put(edge(r.uniform(.3, .6) - np.hypot(X - q[0] - o[0], Y - q[1] - o[1] * .7)), hx(str(r.choice(['#d8d4e6', '#2e2a3a', '#ffe9a8', '#bcb6d0']))))
        bow(s, *f(.34), 1.35, GOLD)
    if k.startswith('mini'): ball(s, 23, 30, 15.5, 15.5, dict(mini_gold=GOLD, mini_silver=SILV, mini_violet=VIOL)[k]); cap(s, 23, 15, 5.2, SILV if k == 'mini_gold' else GOLD)
    return s
def down(s, w, h, cols=26):                                    # to fine game pixels: sharpened, dark outline, few colours
    c = cv2.resize(s.c * s.a[..., None], (w, h), interpolation=cv2.INTER_AREA); a = cv2.resize(s.a, (w, h), interpolation=cv2.INTER_AREA); c /= np.maximum(a, 1e-3)[..., None]; bl = cv2.GaussianBlur(c, (0, 0), .8); c = np.clip(c + (c - bl) * .45, 0, 255).astype(np.float32); m = a > .3
    cv2.setRNGSeed(3); _, l, q = cv2.kmeans(c[m], min(cols, int(m.sum() / 3)), None, (3, 40, .5), 3, cv2.KMEANS_PP_CENTERS); c[m] = q[l.ravel()]; o = np.zeros((h, w, 4), np.uint8); o[..., :3] = c; o[..., 3] = np.where(m, 255, 0); return o
KINDS = ['violet', 'silverball', 'goldball', 'owl', 'sstar', 'moon', 'drop', 'sparkler', 'mini_gold', 'mini_silver', 'mini_violet']
if __name__ == '__main__':
    sheet = np.zeros((80, W * len(KINDS), 4), np.uint8)
    for i, k in enumerate(KINDS): s = art(k); sheet[:48, i * W:i * W + W] = down(s, W, H); w, h = (12, 13) if k.startswith('mini') else (28, 30); sheet[48:48 + h, i * W:i * W + w] = down(s, w, h, 18)
    cv2.imwrite('assets/ozdoby.png', sheet); a = sheet[..., 3:] / 255; cv2.imwrite('/tmp/ozd.png', cv2.resize((np.array([64, 32, 44]) * (1 - a) + sheet[..., :3] * a).astype(np.uint8), None, fx=4, fy=4, interpolation=cv2.INTER_NEAREST))
