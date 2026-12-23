"""Export the characters for the game: the original 33 frames plus an 8-step walk in both directions and a hand-holding pose."""
import sys, json, math
sys.path.insert(0, '/home/user/px2'); sys.argv = ['x']
import export_sprites as E            # writes the original strips; we extend them below
from PIL import Image
import v4 as sab, muz as ond

def walk_pose(k, dirn, wide):
    p = {}
    for f, hx, ph in (('lf', 27, 0.0), ('rf', 37, math.pi)):
        a = k / 8 * 2 * math.pi + ph
        p[f] = (round(hx + dirn * (-math.cos(a)) * 2.7), round(121 - 6 * max(0.0, math.sin(a))))
    sw = math.cos(k / 8 * 2 * math.pi)
    p['lh'] = (round(19 + dirn * sw * 2.6), round(81 - abs(sw) * 1.4)); p['rh'] = (round(45 - dirn * sw * 2.6), round(81 - abs(sw) * 1.4))
    p['bob'] = 0
    return p
for m in (sab, ond):
    for k in range(8):
        m.POSES[f'wr{k}'] = walk_pose(k, 1, 0); m.POSES[f'wl{k}'] = walk_pose(k, -1, 0)
sab.POSES['drzi'] = dict(sab.POSES['stoji'], rh=(49, 80)); 
sab_hold = dict(sab.POSES['stoji'], rh=(49, 80)); ond_hold = dict(sab.POSES['stoji'], lh=(15, 80))
for name, m, outfit, hold, tint in (('sabriela', sab, 'hlavni', sab_hold, E.TINT), ('ondra', ond, 'sako', ond_hold, E.TINT), ('sabriela_noc', sab, 'hlavni', sab_hold, E.NIGHT)):
    m.POSES['drzi'] = hold
    old = Image.open(f'assets/{name}.png').convert('RGBA').crop((0, 0, 33 * 64, 128))
    extra = [m.build(outfit, 'usmev', f'w{d}{k}', tint=tint) for d in 'rl' for k in range(8)] + [m.build(outfit, e, 'drzi', tint=tint) for e in ('usmev', 'pusa', 'smich')]
    m.CLOSED = True; extra.append(m.build(outfit, 'usmev', 'drzi', tint=tint)); m.CLOSED = False      # a blink while they hold hands
    sheet = Image.new('RGBA', ((33 + len(extra)) * 64, 128), (0, 0, 0, 0)); sheet.paste(old, (0, 0))
    for i, im in enumerate(extra): sheet.paste(im, ((33 + i) * 64, 0))
    sheet.save(f'assets/{name}.png')
