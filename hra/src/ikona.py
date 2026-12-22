"""Ikona na plochu (assets/ikona.png): dárek pod hvězdou, 36x36 pixelů zvětšených na 180."""
import math, os
from PIL import Image

N = 36
im = Image.new('RGB', (N, N)); px = im.load()
mix = lambda a, b, k: tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(3))
for y in range(N):
    for x in range(N):
        g = max(0, 1 - math.hypot(x - 17.5, y - 8) / 17)
        px[x, y] = mix(mix((16, 14, 40), (44, 28, 74), y / N), (255, 196, 104), round(g * g * 6) / 6 * 0.7)
for x, y in [(3, 4), (8, 14), (30, 5), (32, 16), (5, 23), (27, 12), (2, 31), (33, 27), (12, 2), (24, 2)]:
    px[x, y] = (226, 232, 250)
for y in range(31, N):
    for x in range(N):
        if y - 31 >= (1 if 6 < x < 29 else 0): px[x, y] = (214, 224, 246) if y < 33 else (168, 180, 220)
def box(x0, y0, x1, y1, light, mid, dark):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            px[x, y] = light if y == y0 or x == x0 else dark if x >= x1 - 1 or y == y1 else mid
box(8, 20, 27, 32, (150, 92, 190), (112, 60, 156), (76, 38, 116))
box(6, 15, 29, 19, (180, 120, 214), (138, 80, 182), (92, 48, 134))
for x in range(6, 30): px[x, 20] = (60, 28, 92) if 8 <= x <= 27 else px[x, 20]
for y in range(15, 33):
    for x, c in zip(range(16, 20), [(255, 236, 160), (244, 204, 92), (222, 172, 66), (176, 126, 44)]): px[x, y] = c
star = ['.....#.....', '.....#.....', '....###....', '....###....', '###########', '.#########.', '..#######..', '...#####...', '..#######..', '..###.###..', '.##.....##.']
for y, r in enumerate(star):
    for x, c in enumerate(r):
        if c == '#': px[x + 12, y + 3] = (255, 250, 220) if x + y < 9 else (255, 220, 120) if x + y < 13 else (236, 176, 70)
im.resize((180, 180), Image.NEAREST).save(os.path.join(os.path.dirname(__file__), '..', 'assets', 'ikona.png'))
