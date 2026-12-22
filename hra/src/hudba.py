"""Hudba hry: tradiční koleda God Rest Ye Merry, Gentlemen v a moll, vlastní aranžmá pro klavír a „kouzelný“ orchestr.
Dvě stejně dlouhé stopy (klavír, orchestr) hrají ve smyčce přes sebe a hra mezi nimi podle scény míchá.
Nástroje: Salamander Grand Piano V2 (Alexander Holm, CC BY 3.0), FluidR3 GM (Frank Wen, CC BY 3.0). Vzorky: python3 hudba.py <složka>"""
import sys, os, re, json, base64, subprocess, numpy as np, imageio_ffmpeg
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen
SR, PAD = 44100, 0.25; D = sys.argv[1] if len(sys.argv) > 1 else '/tmp/smp'; FF = imageio_ffmpeg.get_ffmpeg_exe(); rng = np.random.default_rng(24)
os.makedirs(D, exist_ok=True)
PC = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11); FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
def midi(n): return PC[n[0]] + n.count('#') + (int(n[-1]) + 1) * 12
def pcm(raw): return np.frombuffer(subprocess.run([FF, '-v', 'error', '-i', 'pipe:0', '-f', 'f32le', '-ac', '2', '-ar', str(SR), 'pipe:1'], input=raw, capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).copy()
def onset(x): e = np.abs(x).max(1); i = int(np.argmax(e > .02 * e.max())); return x[max(0, i - 60):]
RAW, SF = {}, {}
def sample(inst, m):
    if inst == 'piano':
        k = 21 + 3 * round((m - 21) / 3); f = f'{D}/p{k}.mp3'
        if not os.path.exists(f): n = {0: 'C', 3: 'Ds', 6: 'Fs', 9: 'A'}[k % 12] + str(k // 12 - 1); t = f'{f}.{m}'; open(t, 'wb').write(urlopen(f'https://raw.githubusercontent.com/Tonejs/audio/master/salamander/{n}.mp3').read()); os.replace(t, f)      # whole file or nothing: several threads load at once
        raw = open(f, 'rb').read()
    else:
        k = m
        raw = base64.b64decode(SF[inst][FLAT[m % 12] + str(m // 12 - 1)])
    x = onset(pcm(raw))
    if k != m: r = 2 ** ((m - k) / 12); q = np.arange(0, len(x) - 2, r); i = q.astype(int); w = (q - i)[:, None]; x = (x[i] * (1 - w) + x[i + 1] * w).astype(np.float32)
    return x / np.abs(x).max()
def soft(x, fc):                                              # a softer touch = fewer high partials
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (f / fc) ** 4)[:, None], len(x), axis=0).astype(np.float32)

# ---------------------------------------------------------------- the tune (beats) and my harmony
MEL = 'A4 1 A4 1 E5 1 E5 1 D5 1 C5 1 B4 1 A4 1 G4 1 A4 1 B4 1 C5 1 D5 1 E5 3 ' * 2
MEL += 'E5 1 F5 1 D5 1 E5 1 F5 1 G5 1 A5 1 E5 1 D5 1 C5 1 A4 1 B4 1 C5 1 D5 2 C5 1 D5 1 E5 2 F5 1 E5 1 E5 1 D5 1 C5 1 B4 1 A4 2 C5 .5 B4 .5 A4 1 D5 2 C5 1 D5 1 E5 1 F5 1 G5 1 A5 1 E5 1 D5 1 C5 1 B4 1 A4 4'
q = MEL.split(); MEL = [(midi(n), float(b)) for n, b in zip(q[::2], q[1::2])]
HARM = ['Am', 'Am Em', 'F G', 'Em', 'Am', 'F C', 'F G', 'Em', 'Dm', 'C Em', 'Am', 'G', 'C F', 'C G', 'Am', 'Dm G', 'C F', 'Am E', 'Am']
CH = dict(Am=(45, [0, 7, 12, 15, 19]), Em=(40, [0, 7, 12, 15, 19]), F=(41, [0, 7, 12, 16, 19]), G=(43, [0, 7, 12, 16, 19]), Dm=(38, [0, 7, 12, 15, 19]), C=(48, [0, 7, 12, 16, 19]), E=(40, [0, 7, 12, 16, 19]))
VERSE = 84; N = VERSE * 2; assert sum(b for _, b in MEL) == 77 and len(HARM) == 19      # bar of lead-in (tune enters on its last beat), 19 bars, one bar of rest
# tempo: breathing inside every phrase, slowing where a phrase ends
cad = {4 + 16 - 1: .10, 4 + 32 - 1: .16, 4 + 48 + 3: .06, 4 + 60 + 2: .08, 4 + 74: .14, 4 + 76: .20}
g = np.arange(0, N * 48 + 1) / 48; dur = .60 * (1 + .025 * np.sin(g * np.pi / 8)); 
for v in (0, VERSE):
    for c, a in cad.items(): dur *= 1 + a * np.exp(-((g - v - c) / 1.3) ** 2)
clock = np.concatenate([[0], np.cumsum(dur[:-1] / 48)]); at = lambda b: float(np.interp(b, g, clock)); n = int(at(N) * SR); LEN = n / SR
EV = []                                                       # (stem, instrument, midi, start s, length s, volume, pan, brightness Hz, release s)
def note(stem, inst, m, b, l, v, pan=0., fc=6000, rel=.35, hum=.010): EV.append((stem, inst, int(m), max(0, at(b) + rng.normal(0, hum)), at(min(N, b + l)) - at(b), v * rng.uniform(.93, 1.07), pan, fc, rel))
for verse in (0, 1):
    s = verse * VERSE; b = s + 3
    for i, (m, l) in enumerate(MEL):
        up = (b - s - 4) % 4; swell = .5 + .5 * np.sin(np.pi * np.clip((b - s) / 80, 0, 1)); v = (.62 if up == 0 else .50) * (.82 + .3 * swell) + .02 * (m - 69) / 12; note(0, 'piano', m, b, l + .25, v, .1, 3600 + 2200 * swell)
        if verse: note(0, 'piano', m + 12, b + .02, l + .2, v * .42, .22, 5200)
        k = int((b - s) // 4); hs = (['Am'] + HARM + ['Am'])[k].split(); root, iv = CH[hs[-1] if up >= 2 else hs[0]]; under = [x for x in range(m - 9, m - 2) if (x - root) % 12 in {d % 12 for d in iv}]      # the nearest chord note under the tune
        if l >= 1 and up in (0, 2) and under: note(0, 'piano', under[-1], b, l + .2, .20 + .06 * verse, .02, 2600)
        # celesta sings along an octave up: in the first verse only the strong beats, in the second everything
        if verse or up in (0, 2): note(1, 'celesta', m + 12, b, 2.5, .40 if verse else .32, .25, 9000, .8)
        if verse and up == 0: note(1, 'glockenspiel', m + 24 if m + 24 <= 100 else m + 12, b, 3, .10, -.3, 9000, 1.2)
        if verse and b - s >= 36: note(1, 'choir_aahs', m, b, l + .1, .20, 0, 3000, .5, .02)
        b += l
    bars = ['Am'] + HARM + ['Am']
    for k, h in enumerate(bars):
        hs = h.split(); hs = hs * (2 // len(hs)); b0 = s + k * 4
        for j, c in enumerate(hs):
            root, iv = CH[c]; bb = b0 + j * 2; root = root if root >= 40 else root + 0; first = j == 0 or hs[0] != hs[1]
            pat = [0, 7, 12, iv[3]] if not verse else [0, 7, iv[3], 12]
            if k == 20 and j == 1: pat = []
            for z, d in enumerate(pat): note(0, 'piano', root + d, bb + z * .5, 2.2 - z * .3, (.36 if z == 0 else .22) + .04 * verse, -.18, 2300, .5)
            if verse and first and pat: note(0, 'piano', root - 12 if root >= 41 else root, bb, 2.4, .26, -.2, 1500, .6)
            # strings and choir: a voiced pad around the middle, bass below
            pad = sorted({52 + (root + d - 52) % 12 for d in iv} | {64 + (root + iv[3] - 64) % 12}); hold = 4 if hs[0] == hs[1] else 2
            if first:
                for z, m in enumerate(pad): note(1, 'string_ensemble_1', m, bb, hold + .25, .17 + .05 * verse, -.35 + z * .22, 2400, .9, .03)
                note(1, 'contrabass', root if root < 48 else root - 12, bb, hold + .1, .20 + .06 * verse, .15, 900, .7, .02)
                if verse or k in (0, 9, 10, 17, 18, 19, 20): [note(1, 'choir_aahs', m + (0 if m > 56 else 12), bb, hold + .3, .13 + .03 * verse, -.2 + z * .2, 2200, 1.1, .04) for z, m in enumerate(pad)]
            # harp ripples up through the chord
            if (verse or k % 2 == 0) and pat: [note(1, 'orchestral_harp', root + 12 + d, bb + z * .25, 2, .15 + .03 * verse, .4 - z * .08, 5000, .9) for z, d in enumerate([0, 7, iv[3], 19, 24] if first else [7, iv[3], 19])]
    # the held ends of phrases: a small star-like answer of celesta and bells (my own figure), and glissandi into the big moments
    for p, ns in ((4 + 13, 'E6 B6 C7'), (4 + 29, 'E6 C7 B6 G6'), (4 + 77, 'A5 E6 B6 C7 E7'), (0, 'A6 E6 C6')):
        for z, x in enumerate(ns.split()): note(1, 'celesta', midi(x), s + p + z * .5, 3, .24 - z * .015, .35 - z * .15, 9000, 1.2); note(1, 'glockenspiel', midi(x), s + p + z * .5, 3, .05, -.35, 9000, 1.2)
    for p in (4 + 31, 4 + 63):
        for z, x in enumerate('A3 C4 E4 A4 B4 C5 E5 A5 B5 C6 E6 A6'.split()): note(1, 'orchestral_harp', midi(x), s + p + z / 12, 2, .10 + .008 * z, -.4 + z * .07, 6000, 1.0, .002)
    if verse:                                                 # a horn line under the third phrase, moving while the tune rests
        for p, m, l in ((36, 'F3', 4), (40, 'G3', 2), (42, 'B3', 2), (44, 'C4', 4), (48, 'B3', 2), (50, 'D4', 2), (52, 'C4', 2), (54, 'A3', 2), (56, 'G3', 4), (60, 'E3', 4), (64, 'F3', 2), (66, 'B3', 2), (68, 'C4', 2), (70, 'C4', 2), (72, 'A3', 2), (74, 'G#3', 2), (76, 'A3', 4)): note(1, 'french_horn', midi(m), s + p, l + .1, .17, -.25, 1500, .6, .02)

# ---------------------------------------------------------------- mixdown: everything wraps round the loop
keys = sorted({(e[1], e[2]) for e in EV})
for inst in {k[0] for k in keys} - {'piano'}:
    if not os.path.exists(f'{D}/{inst}.js'): open(f'{D}/{inst}.js', 'wb').write(urlopen(f'https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/FluidR3_GM/{inst}-mp3.js').read())
    SF[inst] = dict(re.findall(r'"([A-G]b?\d)": "data:audio/mp3;base64,([^"]+)"', open(f'{D}/{inst}.js').read()))
with ThreadPoolExecutor(4) as ex: RAW = dict(zip(keys, ex.map(lambda k: sample(*k), keys)))
dry = [np.zeros((n, 2), np.float32) for _ in range(2)]; SOFT = {}
for st, inst, m, t, l, v, pan, fc, rel in EV:
    fk = (inst, m, round(fc / 600)); x = SOFT.get(fk)
    if x is None: x = SOFT[fk] = soft(RAW[inst, m][:SR * 6], fk[2] * 600)
    L = min(len(x), int((l + rel) * SR)); y = x[:L].copy(); r = min(L, int(rel * SR)); y[L - r:] *= (np.cos(np.linspace(0, np.pi, r)) * .5 + .5)[:, None]
    if inst in ('string_ensemble_1', 'choir_aahs', 'french_horn', 'contrabass'): a = min(L, int(.28 * SR)); y[:a] *= (np.sin(np.linspace(0, np.pi / 2, a)) ** 2)[:, None]
    y *= v * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)], np.float32) * 1.41; i = int(t * SR) % n
    while len(y): k = min(len(y), n - i); dry[st][i:i + k] += y[:k]; y = y[k:]; i = 0
def hall(x, secs, wet, seed):                                 # a hall: decaying noise, darker as it fades; circular, so the loop has no seam
    r = np.random.default_rng(seed); t = np.arange(int(secs * SR * 1.3)) / SR; ir = r.normal(0, 1, (len(t), 2)); X = np.fft.rfft(ir, axis=0); f = np.fft.rfftfreq(len(t), 1 / SR); hi = np.fft.irfft(X * (1 / (1 + (f / 5000) ** 2) * (f > 180))[:, None], len(t), axis=0); lo = np.fft.irfft(X * (1 / (1 + (f / 1400) ** 2) * (f > 180))[:, None], len(t), axis=0)
    ir = hi * np.exp(-t * 11 / secs)[:, None] + lo * np.exp(-t * 6.9 / secs)[:, None] * .9; ir[:int(.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0)); z = np.zeros((n, 2)); z[:len(ir)] = ir; return x + wet * np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(z, axis=0), n, axis=0)
stems = [hall(dry[0], 2.2, .30, 1), hall(dry[1], 3.4, .55, 2)]; rms = lambda x: np.sqrt((x ** 2).mean())
stems[0] *= .085 / rms(stems[0]); stems[1] *= .075 / rms(stems[1])
stems = [np.tanh(x * 1.1) / 1.1 for x in stems]; out = {'len': LEN, 'pad': PAD}
def save(x, name, kbps=96):
    p = int(PAD * SR); y = np.concatenate([x[-p:], x, x[:p]]).astype('<f4').tobytes(); subprocess.run([FF, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0', '-b:a', f'{kbps}k', name], input=y, check=True)
for x, k in zip(stems, ('piano', 'magic')): save(x, f'{D}/{k}.mp3'); out[k] = base64.b64encode(open(f'{D}/{k}.mp3', 'rb').read()).decode()
open('assets/hudba.js', 'w').write('// generated by src/hudba.py; samples: Salamander Grand Piano (Alexander Holm) and FluidR3 GM (Frank Wen), both CC BY 3.0\nwindow.HUDBA = ' + json.dumps(out) + ';\n')
for nme, a, b in (('ukazka', .95, .40), ('ukazka-kouzelna', .60, 1.05)): save(stems[0] * a + stems[1] * b, f'{D}/{nme}.mp3', 160)
print('%.1f s, %d notes, peaks %.2f %.2f, js %.2f MB' % (LEN, len(EV), *[np.abs(x).max() for x in stems], os.path.getsize('assets/hudba.js') / 1e6))
