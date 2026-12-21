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
json.dump(meta, open('assets/sprites.json', 'w'), indent=0)
print({k: len(v) for k, v in meta.items()})
