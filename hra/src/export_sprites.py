"""Export both characters' frames (same models as the model sheets) into sprite strips for the web game."""
import sys, json
sys.path.insert(0, '/home/user/px2')
from PIL import Image
import v4 as sab, muz as ond

TINT = (1.0, 0.9, 0.8)        # warm evening light of the living room
EXPR = ['usmev', 'smich', 'neutral', 'prekvapeni', 'pusa', 'smutek', 'placka', 'zamracena', 'vztek']
def frames(build, outfit):
    fr = {}
    for e in EXPR: fr['stoji_' + e] = build(outfit, e, 'stoji', tint=TINT)
    # living faces: a blink frame (eye rows from the closed-eye 'pusa' face) and a talking frame
    # (mouth rows from the small open 'prekvapeni' mouth) for every expression
    import numpy as np
    A = lambda im: np.array(im)
    pusa, talk = A(fr['stoji_pusa']), A(fr['stoji_prekvapeni'])
    neut = A(fr['stoji_neutral'])
    diff = np.abs(neut.astype(int) - pusa.astype(int)).sum(2) > 0
    rows = sorted(set(np.where(diff)[0]))
    eye = [r for r in rows if r < 31]; mouth = list(range(33, 39))
    for e in EXPR:
        b = A(fr['stoji_' + e]).copy()
        if e not in ('smich', 'pusa', 'placka'):
            b[min(eye):max(eye) + 1, 18:46] = pusa[min(eye):max(eye) + 1, 18:46]
        fr['blink_' + e] = Image.fromarray(b)
        t = A(fr['stoji_' + e]).copy()
        if e not in ('smich', 'placka', 'vztek', 'prekvapeni'):
            t[mouth[0]:mouth[-1] + 1, 24:41] = talk[mouth[0]:mouth[-1] + 1, 24:41]
        else:                                              # already open: talk by closing to the neutral mouth
            t[mouth[0]:mouth[-1] + 1, 24:41] = neut[mouth[0]:mouth[-1] + 1, 24:41]
        fr['talk_' + e] = Image.fromarray(t)
    for p in ('krokA', 'krokB', 'krokC'): fr[p] = build(outfit, 'usmev', p, tint=TINT)
    fr['mava'] = build(outfit, 'smich', 'mava', tint=TINT)
    fr['ukazuje'] = build(outfit, 'usmev', 'ukazuje', tint=TINT)
    fr['zada'] = build(outfit, 'usmev', 'stoji', back=True, tint=TINT)
    return fr
meta = {}
for name, b, outfit in (('sabriela', sab.build, 'hlavni'), ('ondra', ond.build, 'sako')):
    fr = frames(b, outfit)
    keys = list(fr)
    sheet = Image.new('RGBA', (64 * len(keys), 128), (0, 0, 0, 0))
    for i, k in enumerate(keys): sheet.paste(fr[k], (i * 64, 0))
    sheet.save(f'assets/{name}.png')
    meta[name] = keys
# a moonlit version of Sabriela for the snowy night outside
fr = frames(sab.build, 'hlavni')
for k in fr: pass
NIGHT = (0.62, 0.68, 0.95)
def frames_t(build, outfit, tint):
    global TINT
    old = TINT; TINT = tint
    try: return frames(build, outfit)
    finally: TINT = old
frn = frames_t(sab.build, 'hlavni', NIGHT)
keys = list(frn); sheet = Image.new('RGBA', (64 * len(keys), 128), (0, 0, 0, 0))
for i, k in enumerate(keys): sheet.paste(frn[k], (i * 64, 0))
sheet.save('assets/sabriela_noc.png')
json.dump(meta, open('assets/sprites.json', 'w'), indent=0)
print(meta['ondra'])
print({k: len(v) for k, v in meta.items()})
