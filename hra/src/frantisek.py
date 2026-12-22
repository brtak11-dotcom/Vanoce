"""František: františek (kadidlový jehlánek) na mosazné mističce, 40x36 jemných pixelů (hra ho kreslí v polovičním měřítku)."""
import math, numpy as np, cv2, ozdoby as o
from ozdoby import X, Y, S, edge, ramp, ball, line, hx, GOLD
s = S(); cx, C = 20, ('#07060a', '#17141c', '#2c2732', '#4a4450', '#7d7680'); ASH = ('#5a5560', '#8f8a94', '#c9c4cc', '#f2eef2')
for q in (-1, 1): ball(s, cx + q * 11, 33, 2.0, 1.9, GOLD)                                                                     # little ball feet
ell = lambda ax, ay, y0: (1 - np.hypot((X - cx) / ax, (Y - y0) / ay)) * ay
s.put(edge(np.minimum(ell(17.5, 7.6, 25.6), Y - 25.4)), ramp(.40 - (X - cx) * .020 + .20 * np.exp(-((X - 12) / 2.2) ** 2) + .14 * np.sin(Y * 2.6), *GOLD)); s.put(edge(ell(18.4, 4.0, 25.4)), ramp(.62 - (X - cx) * .018, *GOLD)); s.put(edge(ell(16.2, 3.0, 25.4)), ramp(.22 + .012 * (X - cx), *GOLD)); s.put(edge(ell(13.0, 2.2, 25.8)), ramp(.35 + .25 * np.sin(X * 5) * np.sin(Y * 7), *ASH))     # bowl, rim, sand and ash inside
t = np.clip((Y - 5) / 20.5, 0, 1); w = .9 + 6.6 * t ** .9; n = np.clip(.62 - (X - cx) / w * .45, 0, 1); body = edge(np.minimum(w - np.abs(X - cx), np.minimum(Y - 5, 25.6 + 1.2 * np.sqrt(np.maximum(0, 1 - ((X - cx) / 7.5) ** 2)) - Y)))
r = np.random.default_rng(4); g = cv2.GaussianBlur(r.normal(0, 1, X.shape).astype(np.float32), (0, 0), 9) * 9 * 3; s.put(body, ramp(n * .75 + .07 * g - .10, *C)); s.put(body * (np.abs(Y - 11.2 - .5 * np.sin(X * 1.7)) < 1.25), hx('#ff7a24')); s.put(body * (np.abs(Y - 10.9 - .5 * np.sin(X * 1.7)) < .5), hx('#ffe08a')); s.put(body * (Y < 9.9 + .5 * np.sin(X * 1.7)), ramp(n * .9 + .08 * g, *ASH))              # black cone, the glowing ring, the burnt grey tip
cv2.imwrite('assets/frantisek.png', o.down(s, 46, 48, 30)[:36, :40])
