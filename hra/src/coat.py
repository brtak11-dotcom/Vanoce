"""Sabriela's black leather coat as an overlay for her standing frames (Ondra takes it off her at the start)."""
import sys
sys.path.insert(0, '/home/user/px2')
import numpy as np
from PIL import Image
import v4 as sab

def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)
C = {'base': hexc('#2c2220'), 'lite': hexc('#47372f'), 'hi': hexc('#6e554a'), 'dark': hexc('#191210'), 'line': hexc('#0a0605'), 'lin': hexc('#3a2a24')}

def coat(tint=(1.0, 0.9, 0.8)):
    base = np.array(sab.build('hlavni', 'usmev', 'stoji').convert('RGBA'))
    A = base[..., 3] > 0
    M = np.zeros((128, 64), np.uint8)          # 0 none, 1 coat, 2 coat behind arm (darker), 3 lining at the open front
    HEM = 97
    for y in range(41, HEM + 1):
        xs = np.where(A[y])[0]
        if y < 77 and len(xs):
            l, r = xs.min(), xs.max()
            if y < 47: l, r = max(l, 24 - (y - 41) // 2 * 0 - (y - 41)), min(r, 40 + (y - 41))   # rounded shoulders / collar
        else:
            k = (y - 77) / (HEM - 77); l, r = round(21 - 2 * k), round(43 + 2 * k)
        for x in range(l, r + 1):
            M[y, x] = 1 if A[y, x] else 2
        # the open front shows the crop top / skirt underneath
        g = 2 if y < 60 else 3
        if y >= 45:
            for x in range(32 - g, 33 + g): M[y, x] = 0
            M[y, 32 - g - 1] = 3; M[y, 32 + g + 1] = 3
        elif y >= 41:
            for x in range(29, 36): M[y, x] = 0          # the mock neck stays visible
    out = np.zeros((128, 64, 4), np.float32)
    for y in range(128):
        for x in range(64):
            m = M[y, x]
            if not m: continue
            c = C['base'] if m == 1 else C['dark'] if m == 2 else C['lin']
            # light from the left/top: rim on the left edge of each mass, a glossy streak on the sleeves
            if m == 1 and x > 0 and M[y, x - 1] == 0: c = C['lite']
            if m == 1 and x > 1 and M[y, x - 2] == 0 and y < 77: c = (C['lite'] + C['base']) / 2
            if m == 1 and y < 77 and (x in (20, 21) or x in (43, 44)) and 50 < y < 74 and (y // 3) % 3: c = C['hi'] if x in (21, 43) else C['lite']
            if 41 <= y <= 46: c = C['lite'] if y == 41 else c                                     # collar top edge
            if m == 1 and 46 <= y <= 58 and abs(x - 32) - 3 <= (58 - y) // 3 + 1 and abs(x - 32) > 3: c = C['lite']   # lapels
            if m == 1 and y > 78 and x in (26, 38): c = C['dark']                                    # folds
            if m == 1 and y in (70, 71) and 23 < x < 41: c = C['dark'] if y == 70 else C['lite']       # waist seam
            if y >= HEM - 1: c = C['dark']
            edge = any(not (0 <= y + dy < 128 and 0 <= x + dx < 64) or M[y + dy, x + dx] == 0 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge and m != 3: c = C['line']
            out[y, x, :3] = c; out[y, x, 3] = 255
    # pockets and buttons
    for (x0, y0) in ((24, 80), (36, 80)):
        out[y0, x0:x0 + 5, :3] = C['line']; out[y0 + 1, x0:x0 + 5, :3] = C['lite']
    for y0 in (62, 74): out[y0, 29, :3] = C['hi']
    # hands stay in front of the coat
    for y in range(77, 90):
        for x in list(range(16, 24)) + list(range(41, 49)):
            p = base[y, x]
            if p[3] and p[0] > 140 and p[0] > p[2] + 30: out[y, x] = p
    out[..., :3] *= np.array(tint, np.float32)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')

if __name__ == '__main__':
    coat().save('assets/kabat.png')
    prev = Image.new('RGBA', (140, 128), (60, 50, 60, 255))
    b = sab.build('hlavni', 'usmev', 'stoji', tint=(1.0, 0.9, 0.8)).convert('RGBA'); prev.alpha_composite(b, (0, 0))
    prev.alpha_composite(b, (72, 0)); prev.alpha_composite(Image.open('assets/kabat.png'), (72, 0))
    prev.resize((560, 512), Image.NEAREST).save('/tmp/coat.png')
