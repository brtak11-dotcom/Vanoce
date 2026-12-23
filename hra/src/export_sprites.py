"""Export both characters' frames (same models as the model sheets) into sprite strips for the web game."""
import sys, json
sys.path.insert(0, '/home/user/px2')
from PIL import Image
import v4 as sab, muz as ond

TINT = (1.0, 0.9, 0.8)        # warm evening light of the living room
EXPR = ['usmev', 'smich', 'neutral', 'prekvapeni', 'pusa', 'smutek', 'placka', 'zamracena', 'vztek']
def frames(mod, outfit):
    build = mod.build
    fr = {}
    for e in EXPR: fr['stoji_' + e] = build(outfit, e, 'stoji', tint=TINT)
    # living faces: a blink frame (the same face drawn with its eyes closed) and a talking frame
    # (mouth rows from the small open 'prekvapeni' mouth) for every expression
    import numpy as np
    A = lambda im: np.array(im)
    talk, neut, mouth = A(fr['stoji_prekvapeni']), A(fr['stoji_neutral']), list(range(33, 39))
    for e in EXPR:
        mod.CLOSED = True; fr['blink_' + e] = build(outfit, e, 'stoji', tint=TINT); mod.CLOSED = False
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
for name, b, outfit in (('sabriela', sab, 'hlavni'), ('ondra', ond, 'sako')):
    fr = frames(b, outfit)
    keys = list(fr)
    sheet = Image.new('RGBA', (64 * len(keys), 128), (0, 0, 0, 0))
    for i, k in enumerate(keys): sheet.paste(fr[k], (i * 64, 0))
    sheet.save(f'assets/{name}.png')
    meta[name] = keys
# a moonlit version of Sabriela for the snowy night outside
NIGHT = (0.62, 0.68, 0.95)
def frames_t(mod, outfit, tint):
    global TINT
    old = TINT; TINT = tint
    try: return frames(mod, outfit)
    finally: TINT = old
frn = frames_t(sab, 'hlavni', NIGHT)
keys = list(frn); sheet = Image.new('RGBA', (64 * len(keys), 128), (0, 0, 0, 0))
for i, k in enumerate(keys): sheet.paste(frn[k], (i * 64, 0))
sheet.save('assets/sabriela_noc.png')
json.dump(meta, open('assets/sprites.json', 'w'), indent=0)
print(meta['ondra'])
print({k: len(v) for k, v in meta.items()})
