// Štědrý večer s Ondrou — a small pixel-art Christmas game, made as a gift for Sabriela.
'use strict';

const VW = 400, VH = 224, ROOM_W = 800, FLOOR_Y = 206;
const cv = document.getElementById('c');
let ctx = cv.getContext('2d');
let textQueue = null;   // while drawing into a low-res buffer, text is queued and drawn crisp afterwards
let S = 1;
let Q = 1;               // drops a little on slow machines, so the picture keeps moving smoothly
let winW = 0, winH = 0;
function resize() {
  winW = window.innerWidth; winH = window.innerHeight;
  const fit = Math.min(winW / VW, winH / VH);
  S = Math.max(1, Math.min(fit * (window.devicePixelRatio || 1), Math.max(fit, 4)) * Q);
  cv.width = Math.round(VW * S); cv.height = Math.round(VH * S);
  cv.style.width = Math.round(VW * fit) + 'px'; cv.style.height = Math.round(VH * fit) + 'px';
  cv.style.marginTop = Math.max(0, (winH - VH * fit) / 2) + 'px';
}
let slowT = 0, slowN = 0;
function watchSpeed(raw) {          // forty slow frames in a row: render slightly smaller
  if (raw > 0.4 || document.hidden) { slowT = slowN = 0; return; }
  slowT += raw; if (++slowN < 40) return;
  if (slowT / slowN > 0.03 && S > 1.8) { Q *= 0.82; resize(); }
  slowT = slowN = 0;
}
window.addEventListener('resize', resize); resize();

// ---------- assets ----------
const IMG = {};
function load(name, src) { return new Promise(r => { const i = new Image(); i.onload = () => { IMG[name] = i; r(); }; i.src = src; }); }
const EXPR = ['usmev', 'smich', 'neutral', 'prekvapeni', 'pusa', 'smutek', 'placka', 'zamracena', 'vztek'];
const FR = [...EXPR.map(e => 'stoji_' + e), ...EXPR.flatMap(e => ['blink_' + e, 'talk_' + e]), 'krokA', 'krokB', 'krokC', 'mava', 'ukazuje', 'zada',
  ...['r', 'l'].flatMap(d => [0, 1, 2, 3, 4, 5, 6, 7].map(k => 'w' + d + k)), 'drzi_usmev', 'drzi_pusa', 'drzi_smich', 'drzi_mrk'];
const fi = k => FR.indexOf(k);

// ---------- fallback music, only when the recorded one (assets/hudba.js) cannot load: soft synth piano, "God Rest Ye Merry, Gentlemen" (traditional), slow, with gentle left-hand arpeggios ----------
// written in E minor, played MUSIC_KEY semitones higher: A minor, the key Chilly Gonzales plays it in on "A Very Chilly Christmas"
const MUSIC_KEY = 5, KEYED = f => f * Math.pow(2, MUSIC_KEY / 12);
let AC = null, musicOn = true, musicT = 0, musicGain = null;
const MEL = [['E4', 1],
  ['E4', 1], ['B4', 1], ['B4', 1], ['A4', 1],  ['G4', 1], ['F#4', 1], ['E4', 1], ['D4', 1],  ['E4', 1], ['F#4', 1], ['G4', 1], ['A4', 1],  ['B4', 3], ['E4', 1],
  ['E4', 1], ['B4', 1], ['B4', 1], ['A4', 1],  ['G4', 1], ['F#4', 1], ['E4', 1], ['D4', 1],  ['E4', 1], ['F#4', 1], ['G4', 1], ['A4', 1],  ['B4', 3], ['B4', 1],
  ['C5', 1], ['A4', 1], ['B4', 1], ['C5', 1],  ['D5', 1], ['E5', 1], ['B4', 1], ['A4', 1],  ['G4', 1], ['E4', 1], ['F#4', 1], ['G4', 1],  ['A4', 2], ['G4', 1], ['A4', 1],
  ['B4', 2], ['C5', 1], ['B4', 1],  ['B4', 1], ['A4', 1], ['G4', 1], ['F#4', 1],  ['E4', 2], ['G4', .5], ['F#4', .5], ['E4', 1],  ['A4', 2], ['G4', 1], ['A4', 1],
  ['B4', 1], ['C5', 1], ['D5', 1], ['E5', 1],  ['B4', 1], ['A4', 1], ['G4', 1], ['F#4', 1],  ['E4', 4]];
const BARS = ['Em', 'Em', 'Em', 'Bm', 'Em', 'Em', 'Em', 'Bm', 'Am', 'Bm', 'Em', 'D', ['G', 'C'], 'Bm', 'Em', 'D', 'G', 'Bm', 'Em'];
const CHORDS = { Em: ['E2', 'B2', 'E3', 'G3'], Bm: ['B1', 'F#2', 'B2', 'D3'], Am: ['A2', 'E3', 'A3', 'C4'], D: ['D2', 'A2', 'D3', 'F#3'], G: ['G2', 'D3', 'G3', 'B3'], C: ['C3', 'G3', 'C4', 'E4'] };
const NOTE = n => { const m = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[n[0]] + (n[1] === '#' ? 1 : 0); return 440 * Math.pow(2, (m + (parseInt(n.slice(-1)) - 4) * 12) / 12); };
function piano(freq, t, vol, len) {
  for (const [mult, v, type] of [[1, 1, 'triangle'], [2, 0.35, 'sine'], [3, 0.12, 'sine']]) {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = freq * mult;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.006);
    g.gain.exponentialRampToValueAtTime(vol * v * 0.3, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + len + 0.05);
  }
}
// The music: a carol in my own arrangement (src/hudba.py), two loops of the same length - a real piano and a "magical" orchestra
// (celesta, harp, strings, choir, horn) - running together; every scene mixes them its own way.
const MUSIC_VOL = 0.55, MIX = { prolog: [0.85, 0.45], ticho: [0.32, 0], thanks: [1, 1.25], intro: [0.95, 0.30], room: [1, 0.30], tree: [1, 0.45], satek: [1, 0.30], dinner: [1, 0.22], boats: [0.9, 0.55], snow: [0.7, 0.75], comet: [0.5, 1.3], dark: [0.16, 0.1], sparks: [0.7, 0.9], tv: [0.5, 1.35], letter: [0.8, 0.9], end: [0.85, 1.1] };
let stems = null, musicFail = false;
{ const s = document.createElement('script'); s.async = true; s.src = 'assets/hudba.js'; s.onload = startMusic; s.onerror = () => { musicFail = true; startMusic(); }; document.head.appendChild(s); }
function startAudio() {
  if (AC) { if (AC.state === 'suspended' && !document.hidden) AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  musicGain = AC.createGain(); musicGain.gain.value = 0; musicGain.connect(AC.destination); startMusic();
}
function startMusic() {      // called when the sound is allowed and again when the file arrives: the later of the two starts it
  if (!AC || stems) return;
  if (musicFail) { stems = []; musicGain.gain.value = musicOn ? 0.11 : 0; musicT = AC.currentTime + 0.3; scheduleMusic(); return; }
  if (!window.HUDBA) return;
  const H = window.HUDBA; stems = [];
  const decode = b64 => new Promise((ok, no) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); AC.decodeAudioData(u.buffer, ok, no); });
  Promise.all([decode(H.piano), decode(H.magic)]).then(bufs => {
    const t = loopT0 = AC.currentTime + 0.15, m = MIX[mood()] || MIX.room; window.HUDBA = { len: H.len };       // the text copy is not needed any more
    stems = bufs.map((b, i) => { const src = AC.createBufferSource(), gain = AC.createGain(); src.buffer = b; src.loop = true; src.loopStart = H.pad; src.loopEnd = H.pad + H.len; gain.gain.value = m[i]; src.connect(gain); gain.connect(musicGain); src.start(t, H.pad); return { gain, want: m[i] }; });
    musicGain.gain.setValueAtTime(0, t); musicGain.gain.linearRampToValueAtTime(musicOn ? MUSIC_VOL : 0, t + 1.5);
  }).catch(() => { musicFail = true; stems = null; startMusic(); });
}
const mood = () => scene === 'prolog' && PRO.page === 1 ? 'ticho' : scene === 'letter' && LT.stage === 'read' && LT.t > LETTER[8].at - 1 ? 'thanks' : scene === 'snow' && MG.comet ? 'comet' : scene === 'room' && RET.stage === 'dark' ? 'dark' : scene === 'room' && sparkLit && sparkBurn < 1 ? 'sparks' : scene === 'room' && sofa.stage === 'letter' ? 'letter' : scene;
function mixMusic() { if (!stems || !stems.length) return; const m = MIX[mood()] || MIX.room; stems.forEach((s, i) => { if (s.want !== m[i]) { s.want = m[i]; s.gain.gain.setTargetAtTime(m[i], AC.currentTime, RET.stage === 'light' ? 0.18 : 0.9); } }); }
document.addEventListener('visibilitychange', () => { if (AC) document.hidden ? AC.suspend() : AC.resume(); });      // silence when she puts the game aside
function scheduleMusic() {
  if (!AC) return;
  const beat = 0.62;
  let t = musicT;
  for (const [n, b] of MEL) { piano(KEYED(NOTE(n)), t, 0.42, Math.max(1.1, b * beat * 2)); t += b * beat; }
  let lt = musicT + beat;                                     // bar 1 starts after the pick-up note
  for (const bar of BARS) {
    const halves = Array.isArray(bar) ? bar : [bar, bar];
    for (const c of halves) { const ch = CHORDS[c]; [0, 1, 2, 3].forEach(k => piano(KEYED(NOTE(ch[k])), lt + k * beat / 2, k ? 0.13 : 0.2, 1.8)); lt += 2 * beat; }
  }
  musicT = t + 3 * beat;
  setTimeout(scheduleMusic, Math.max(500, (musicT - AC.currentTime - 1.5) * 1000));
}
// Little sounds in the game: soft celesta notes that always belong to the chord the carol is playing at that moment, so a tap never fights the music.
// HARM and HARM_T come from src/hudba.py: the chord of every half bar of one verse and when it starts (the loop is two verses).
const HARM = 'Am Am Am Am Am Em F G Em Em Am Am F C F G Em Em Dm Dm C Em Am Am G G C F C G Am Am Dm G C F Am E Am Am Am Am'.split(' ');
const HARM_T = [0.0,1.21,2.44,3.67,4.88,6.07,7.24,8.41,9.6,10.83,12.16,13.41,14.62,15.81,16.98,18.15,19.34,20.58,21.97,23.23,24.44,25.63,26.81,27.98,29.17,30.38,31.61,32.84,34.12,35.32,36.49,37.66,38.85,40.12,41.4,42.63,43.84,45.03,46.2,47.47,48.89,50.25];
const TONES = { Am: [0, 4, 9], Em: [4, 7, 11], F: [0, 5, 9], G: [2, 7, 11], Dm: [2, 5, 9], C: [0, 4, 7], E: [4, 8, 11] };
let loopT0 = null, sfxBus = null, tapN = 0;
function chordNow() {
  if (loopT0 === null || !window.HUDBA) return 'Am';
  const half = window.HUDBA.len / 2, t = Math.max(0, AC.currentTime + 0.03 - loopT0) % half; let k = HARM_T.length - 1;
  while (k > 0 && HARM_T[k] > t) k--; return HARM[k];
}
function inTune(freq) {      // the nearest note of the chord that sounds right now
  const m = 69 + 12 * Math.log2(freq / 440), tones = TONES[chordNow()]; let best = 69, d = 99;
  for (let n = Math.floor(m) - 6; n <= m + 6; n++) if (tones.includes(((n % 12) + 12) % 12) && Math.abs(n - m) < d) { d = Math.abs(n - m); best = n; }
  return 440 * Math.pow(2, (best - 69) / 12);
}
function bus() {             // a small warm room around the bells
  if (sfxBus) return sfxBus;
  sfxBus = AC.createGain(); const lp = AC.createBiquadFilter(), cv = AC.createConvolver(), wet = AC.createGain(), len = Math.floor(AC.sampleRate * 1.3), b = AC.createBuffer(2, len, AC.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let p = 0; for (let i = 0; i < len; i++) { p = p * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = p * Math.pow(1 - i / len, 3.2); } }
  cv.buffer = b; wet.gain.value = 0.5; lp.type = 'lowpass'; lp.frequency.value = 5200; sfxBus.connect(lp); lp.connect(AC.destination); lp.connect(cv); cv.connect(wet); wet.connect(AC.destination); return sfxBus;
}
function chime(freq, vol = 0.03, len = 0.9) {
  if (!AC) return;
  const f = inTune(freq), t = AC.currentTime + 0.005;
  for (const [mult, v, d] of [[1, 1, 1], [2, 0.22, 0.6], [4, 0.1, 0.22]]) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f * mult;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * v, t + 0.007); g.gain.exponentialRampToValueAtTime(0.0001, t + len * d); o.connect(g); g.connect(bus()); o.start(t); o.stop(t + len * d + 0.03);
  }
}
const tapSound = () => chime([659, 880, 784, 1047][tapN++ % 4], 0.026, 0.8);
function sfx(freq, dur = 0.12, type = 'square', vol = 0.08) {
  if (!AC) return;
  if (freq >= 300) return chime(freq < 440 ? freq * 2 : Math.min(freq, 1760), Math.min(0.055, vol * 0.65), Math.max(0.8, dur * 2.4));
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;                  // low ones: a felt thump, or a drop into the water
  o.type = 'sine'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * (type === 'sine' ? 1.5 : 0.6), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + 0.06);
}
function toggleMusic() { musicOn = !musicOn; if (musicGain) { const t = AC.currentTime; musicGain.gain.cancelScheduledValues(t); musicGain.gain.setValueAtTime(musicOn ? (musicFail ? 0.11 : MUSIC_VOL) : 0, t); } }

// ---------- helpers ----------
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let RECT_SNAP = true;   // false in the intro: everything glides at screen-pixel precision instead of jumping in 3px steps
function rect(x, y, w, h, c) { ctx.fillStyle = c; if (RECT_SNAP) ctx.fillRect(Math.round(x), Math.round(y), w, h); else ctx.fillRect(x, y, w, h); }
function text(t, x, y, size = 9, col = '#f3e6c8', align = 'left', bold = false) {
  if (textQueue) { textQueue.push([t, x, y, size, col, align, bold, ctx.globalAlpha, ctx.getTransform()]); return; }
  ctx.font = `${size * 1.2}px Hra, "Trebuchet MS", sans-serif`;
  ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillText(t, x, y);
}
function wrap(t, maxW, size) {
  ctx.font = `${size * 1.2}px Hra, "Trebuchet MS", sans-serif`;
  const words = t.split(' '), lines = []; let cur = '';
  for (const w of words) { const n = cur ? cur + ' ' + w : w; if (ctx.measureText(n).width > maxW && cur) { lines.push(cur); cur = w; } else cur = n; }
  if (cur) lines.push(cur); return lines;
}
let particles = [];
function burst(x, y, n, cols, spd = 60, grav = 80) {
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), v = rand(spd * 0.3, spd);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - spd * 0.3, g: grav, life: rand(0.6, 1.4), c: cols[i % cols.length], s: Math.random() < 0.3 ? 2 : 1 }); }
}
function updParticles(dt, ox = 0) {
  particles = particles.filter(p => (p.life -= dt) > 0);
  for (const p of particles) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; rect(p.x - ox, p.y, p.s, p.s, p.c); }
}
const snow = Array.from({ length: 70 }, () => ({ x: rand(0, VW), y: rand(0, VH), v: rand(8, 22), w: rand(0, 6) }));
function drawSnow(dt, col = '#ffffff') {
  for (const f of snow) { f.y += f.v * dt; f.x += Math.sin((f.y + f.w * 20) / 20) * 0.2; if (f.y > VH) { f.y = -2; f.x = rand(0, VW); } rect(f.x, f.y, f.v > 16 ? 2 : 1, f.v > 16 ? 2 : 1, col); }
}

// ---------- dialog ----------
let dialog = null;  // {lines, i, shown, done}
function say(lines, done, close = true) { dialog = { lines, i: 0, shown: 0, done, close }; }
function dialogAdvance() {
  const L = dialog.lines[dialog.i];
  if (dialog.shown < L.t.length) { dialog.shown = L.t.length; return; }
  dialog.i++; dialog.shown = 0; tapSound();
  if (dialog.i >= dialog.lines.length) { const d = dialog.done; dialog = null; ondra.expr = 'usmev'; sab.expr = 'usmev'; if (d) d(); }
}
function drawDialog(dt) {
  if (!dialog) return;
  const L = dialog.lines[dialog.i];
  dialog.shown = Math.min(L.t.length, dialog.shown + dt * 40);
  if (L.who === 'ondra') ondra.expr = L.e || 'usmev';
  if (L.who === 'sabriela') sab.expr = L.e || 'usmev';
  dialog.open = Math.min(1, (dialog.open || 0) + dt * 5);
  const bh = 48, by0 = VH - 6 - bh + (1 - ease(dialog.open)) * 30, his = L.who === 'ondra';
  drawPanel(6, by0, VW - 12, bh);
  const name = { ondra: 'Ondra', sabriela: 'Sabriela' }[L.who];
  if (name) {                                   // the name sits on a little tab over the edge of the panel
    const w = his ? 42 : 52; rect(14, by0 - 8, w, 13, his ? '#7c4733' : '#a8322a'); rect(14, by0 - 8, w, 1, his ? '#d9a07c' : '#f0957e'); rect(13, by0 - 7, 1, 11, '#ecdfc2'); rect(14 + w, by0 - 7, 1, 11, '#ecdfc2'); rect(14, by0 - 9, w, 1, '#ecdfc2');
    text(name, 14 + w / 2, by0 - 7.5, 9.5, '#fff4e0', 'center');
  }
  wrap(L.t, VW - 40, 11).reduce((n, ln, k) => { const m = Math.floor(dialog.shown) - n; if (m > 0) text(ln.slice(0, m), 18, by0 + 9 + k * 12.5, 11, '#f8ecd2'); return n + ln.length + 1; }, 0);   // wrap the whole line first, so words never jump
  if (dialog.shown >= L.t.length) { const y = by0 + bh - 11 + Math.round(Math.sin(T * 5)); rect(VW - 22, y, 7, 1, '#ecdfc2'); rect(VW - 21, y + 1, 5, 1, '#ecdfc2'); rect(VW - 20, y + 2, 3, 1, '#ecdfc2'); rect(VW - 19, y + 3, 1, 1, '#ecdfc2'); }
}

// ---------- characters & room ----------
const sab = { x: 60, tx: 60, expr: 'usmev', walk: 0, img: 'sabriela', id: 'sabriela', blinkAt: 2, blinkEnd: 0 };
const coat = { stage: 'off', t: 0 };     // worn -> approach -> lift -> carry -> hang -> back -> off (hanging on the hook)
const HOOK_X = 243, HOOK_Y = 92;
const ondra = { x: 230, tx: 230, expr: 'usmev', walk: 0, img: 'ondra', id: 'ondra', blinkAt: 3.1, blinkEnd: 0 };
let sparkLit = false, sparkT = 0, darkC = null, sparkBurn = 0, burnMark = null;
const spark = { stage: null, t: 0, fall: null };
// living faces: blink every few seconds, mouth moves while that character's line is being typed
function blinking(ch) {       // a blink is timed by the clock, so it stays short on a slow phone too
  if (T > ch.blinkAt) { ch.blinkEnd = T + 0.13; ch.blinkAt = T + rand(2.6, 5.5); }
  return T < ch.blinkEnd;
}
function faceFrame(ch) {
  const shut = blinking(ch);
  const talking = dialog && dialog.lines[dialog.i].who === ch.id && dialog.shown < dialog.lines[dialog.i].t.length;
  if (talking && Math.floor(T * 9) % 2) return 'talk_' + ch.expr;
  if (shut) return 'blink_' + ch.expr;
  return 'stoji_' + ch.expr;
}
let camX = 0, T = 0, scene = 'loading', step = 0, fade = 0, pendingAction = null;
const ornaments = [];   // placed on the tree in minigame 1 (room coords)
let treeStar = false, gifts = false;

// every lamp, flame and screen in the room; the same list lights the walls, the furniture and the two of them
let lampK = 1, lightNow = [];
function roomLights() {
  const k = lampK, tv = tvShow(), fl = 0.86 + 0.09 * Math.sin(T * 13) * Math.sin(T * 7.3) + 0.05 * Math.sin(T * 23), L = [
    { x: 178, y: 100, r: 205, c: [255, 206, 140], a: 0.66 + 0.03 * Math.sin(T * 1.1) }, { x: 178, y: 184, r: 120, c: [255, 196, 122], a: 0.28, sy: 0.3 },
    { x: 336, y: 100, r: 120, c: [255, 204, 138], a: 0.5 * k, sy: 1.15 }, { x: 336, y: 186, r: 90, c: [255, 196, 124], a: 0.24 * k, sy: 0.3 },
    { x: 336, y: 114, r: 74, c: [255, 140, 62], a: (0.1 + 0.14 * k) * fl },
    { x: 599, y: 58, r: 185, c: [255, 206, 142], a: 0.6 * k }, { x: 690, y: 146, r: 100, c: [255, 210, 148], a: 0.46 * k },
    { x: 648, y: 102, r: 54, c: [255, 180, 96], a: 0.14 + 0.24 * k }, { x: 80, y: 26, r: 130, c: [255, 200, 124], a: 0.16 + 0.3 * k, sy: 0.4 },
    { x: 34, y: 72, r: 62, c: [255, 224, 170], a: 0.42 }, { x: 58, y: 110, r: 130, c: [84, 118, 235], a: 0.4 }, { x: 74, y: 190, r: 100, c: [90, 124, 240], a: 0.42, sy: 0.28 },
  ];
  if (treeStar) L.push({ x: 178, y: 20, r: 110, c: [255, 216, 130], a: 0.5 + 0.04 * Math.sin(T * 3) });
  if (tv) { const p = 0.52 + 0.08 * Math.sin(T * 2.3) + 0.05 * Math.sin(T * 5.1); L.push({ x: 540, y: 112, r: 300, c: [104, 138, 255], a: p }, { x: 600, y: 190, r: 170, c: [104, 138, 255], a: p * 0.6, sy: 0.25 }); }
  else L.push({ x: 526, y: 108, r: 135, c: [255, 118, 48], a: (0.14 + 0.34 * k) * fl }, { x: 526, y: 188, r: 105, c: [255, 118, 48], a: (0.1 + 0.32 * k) * fl, sy: 0.24 });
  if (sparkLit && sparkBurn < 1) for (const o of ornaments) if (o.k === 'sparkler' && !o.fallen) { const p = (1 - sparkBurn * 0.8) * (0.8 + 0.2 * Math.sin(T * 27 + o.x)); L.push({ x: o.x, y: o.y, r: 120, c: [255, 220, 150], a: 0.2 * p }); }
  if (spark.fall) L.push({ x: spark.fall.x, y: spark.fall.y, r: 46, c: [255, 130, 60], a: 0.5 });
  if (OWL.on) L.push({ x: OWL.x, y: OWL.y, r: 60, c: [190, 206, 255], a: 0.4 });
  for (const ch of [sab, ondra]) L.push({ x: ch.x, y: 128, r: 78, c: tv ? [170, 180, 255] : [255, 206, 164], a: 0.13 + 0.09 * k, hero: 1 });     // a whisper of fill so their faces always read
  return L;
}
function charFrame(ch) {
  const d = ch.tx - ch.x;
  if (Math.abs(d) > 1) return fi('w' + (d > 0 ? 'r' : 'l') + Math.floor(ch.walk * 12.5) % 8);
  if ((spark.stage === 'watch' || scene === 'end') && Math.abs(sab.x - ondra.x) < 40) return fi(blinking(ch) ? 'drzi_mrk' : ch.expr === 'pusa' ? 'drzi_pusa' : ch.expr === 'smich' ? 'drzi_smich' : 'drzi_usmev');   // hand in hand
  return fi(faceFrame(ch));
}
function drawChar(ch, feetY) {       // called with the world translated by the camera
  const f = charFrame(ch), moving = Math.abs(ch.tx - ch.x) > 1, x = snapPx(ch.x - 32), y = feetY - 125, near = lightNow;
  const cell = (y0) => q => { charLight((x - camX) / 2, y0 / 2); q.drawImage(LC.c, 0, 0, 64, 128); };
  const kl = keyLight(ch.x, near), rims = [['L', kl.cl, kl.l * (kl.l > kl.r ? 0.6 : 0.22)], ['R', kl.cr, kl.r * (kl.r >= kl.l ? 0.6 : 0.22)]];
  if (!ch.sit) {
    for (const q of near) {            // each lamp throws its own soft shadow away from itself
      if (q.hero || q.sy < 0.5) continue; const dx = ch.x - q.x; if (Math.abs(dx) > q.r) continue;
      const a = 0.3 * q.a * (1 - Math.abs(dx) / q.r), len = 10 + Math.min(44, Math.abs(dx) * 0.3); if (a < 0.02) continue;
      ctx.save(); ctx.translate(ch.x + Math.sign(dx) * len * 0.55, feetY + 1); ctx.scale(1, 0.16);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 14 + len * 0.7); g.addColorStop(0, `rgba(14,6,18,${a})`); g.addColorStop(1, 'rgba(14,6,18,0)'); ctx.fillStyle = g; ctx.fillRect(-60, -60, 120, 120); ctx.restore();
    }
    ctx.fillStyle = 'rgba(12,5,14,0.5)'; ctx.beginPath(); ctx.ellipse(ch.x, feetY + 0.5, 13, 2.4, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (ch.sit) {        // on the sofa: upper body above the seat, thighs foreshortened, shins down the front
    const im = IMG[ch.img], ty = ch === ondra ? 3 : 6, br = 0.5 + 0.5 * Math.sin(T * 1.5 + (ch === ondra ? 1.3 : 0));
    const c = litSprite(q => { q.drawImage(im, f * 64, 0, 64, 86, 0, ty, 64, 86); q.fillStyle = '#123c48'; q.fillRect(12, 85, 40, 3); q.fillStyle = '#24697a'; q.fillRect(9, 88, 46, 15); q.fillRect(10, 87, 44, 17); q.fillStyle = '#3f93a6'; q.fillRect(11, 87, 42, 1);
      q.drawImage(im, f * 64, 92, 64, 10, 0, 90, 64, 6); q.drawImage(im, f * 64, 104, 64, 24, 0, 94, 64, 24); }, cell(90), rims, (r, s) => r.drawImage(RIMS[ch.img][s], f * 64, 0, 64, 84, 0, ty, 64, 84));
    ctx.drawImage(c, 0, 84, 64, 44, x, 174, 64, 44); ctx.drawImage(c, 0, 0, 64, 85, x, snapPx(90 - br * 0.7), 64, 85); return;
  }
  const worn = ch === sab && IMG.kabat && ['worn', 'approach'].includes(coat.stage) && scene === 'room';
  const c = litSprite(q => { q.drawImage(IMG[ch.img], f * 64, 0, 64, 128, 0, 0, 64, 128); if (worn) q.drawImage(IMG.kabat, 0, 0); }, cell(y), rims, (r, s) => { r.drawImage(RIMS[ch.img][s], f * 64, 0, 64, 128, 0, 0, 64, 128); });
  ctx.save(); ctx.globalAlpha = 0.13; ctx.translate(x, feetY + 2); ctx.scale(1, -1); ctx.drawImage(c, 0, 103, 64, 22, 0, -22, 64, 22); ctx.restore();       // the varnished floor mirrors their shoes
  if (moving) {        // weight: a small bob on every step and a lean into the walk
    const ph = ch.walk * 12.5 / 8 * Math.PI * 2, lean = Math.sign(ch.tx - ch.x) * 0.022;
    ctx.save(); ctx.translate(x + 32, feetY); ctx.rotate(lean); ctx.drawImage(c, -32, -125 - Math.abs(Math.sin(ph)) * 1.2, 64, 128); ctx.restore();
  } else {             // breathing lifts the chest, not the shoes
    const b = snapPx((0.5 + 0.5 * Math.sin(T * 1.6 + (ch === ondra ? 1.3 : 0))) * 0.8);
    ctx.drawImage(c, 0, 72, 64, 56, x, y + 72, 64, 56); ctx.drawImage(c, 0, 0, 64, 73, x, y - b, 64, 73);
  }
  if (scene === 'room' && !worn) drawCoatOn(ch, x, y);
}
function moveChar(ch, dt, spd = 70) {
  const d = ch.tx - ch.x;
  if (Math.abs(d) > 1) { ch.x += Math.sign(d) * Math.min(Math.abs(d), spd * dt); ch.walk += dt; return false; }
  ch.x = ch.tx; return true;
}

const SPOTS = {
  tree: { x: 178, w: 70, label: 'Stromeček' },
  table: { x: 336, w: 75, label: 'Štědrovečerní stůl' },
  door: { x: 70, w: 55, label: 'Ven na terasu' },
  sofa: { x: 752, w: 90, label: 'Gauč' },
};
const ORDER = ['tree', 'table', 'door', 'sofa'];
const activeSpot = () => ORDER[step];

function minis(o) {      // every ornament she hangs brings a few small baubles with it, wherever there is room on the branches
  const n = o.k === 'sparkler' ? 1 : 2, all = ornaments.flatMap(q => [{ x: q.x, y: q.y, r: 13 }, ...(q.mini || []).map(m => ({ x: m.x, y: m.y, r: 9 }))]), out = [], h = i => { const v = Math.sin(o.x * 12.9 + o.y * 78.2 + i * 37.7) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < 40 && out.length < n; i++) { const a = h(i) * Math.PI * 2, d = 13 + h(i + 50) * 22, x = o.x + Math.cos(a) * d, y = o.y + Math.sin(a) * d * 0.8; if (y > 44 && y < 154 && Math.abs(x - 178) < (y - 26) * 0.47 && all.every(q => Math.hypot(q.x - x, q.y - y) >= q.r)) { const k = ['mini_cervena', 'mini_kremova', 'mini_zelena'][(ornaments.indexOf(o) + out.length) % 3]; out.push({ k, x, y }); all.push({ x, y, r: 9 }); } }
  return out;
}
function drawTreeDecor(ox) {
  if (burnMark) { ctx.fillStyle = 'rgba(20,10,6,0.7)'; ctx.beginPath(); ctx.ellipse(burnMark.x - ox, burnMark.y, 6, 1.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(60,30,14,0.5)'; ctx.beginPath(); ctx.ellipse(burnMark.x - ox + 1, burnMark.y, 9, 2.4, 0, 0, Math.PI * 2); ctx.fill(); }   // the scorch mark: a memory for ever
  for (const o of ornaments) if (!o.fallen) {
    const age = T - (o.t0 || -9), sw = age < 2.4 ? Math.sin(age * 9) * 0.5 * Math.exp(-age * 1.9) : Math.sin(T * 0.9 + o.x) * 0.02;
    const hang = (k, x, y, up, a) => { x = Math.round(x - ox); y = Math.round(y); ctx.save(); ctx.translate(x, y - up); ctx.rotate(a); ctx.translate(-x, up - y); drawOrnament(k, x, y, 1); ctx.restore(); };
    for (const m of o.mini || (o.mini = minis(o))) hang(m.k, m.x, m.y, 3, sw * 0.7);
    hang(o.k, o.x, o.y, o.k === 'sparkler' ? 5 : 9, sw);
  }
  if (spark.fall) { const F = spark.fall; ctx.save(); ctx.translate(F.x - ox, F.y); ctx.rotate(F.r); rect(0, -5, 1, 10, '#3a3434'); ctx.restore(); if (!F.landed || Math.sin(T * 5) > 0) { rect(F.x - ox, F.y - 1, 2, 2, '#ff8a3a'); glow(F.x - ox, F.y, 8, 'rgba(255,140,60,A)', 0.5); } }
  if (step >= 3 && Math.abs(sab.x - 178) < 110 && !sparkLit && scene === 'room') sparkLit = true;
}
function drawTreeGlow() {
  if (treeStar) drawStar(178, 20, 1);
  if (!sparkLit || sparkBurn >= 1) return;
  for (const o of ornaments) if (o.k === 'sparkler' && !o.fallen) {        // each sparkler: a white-hot tip throwing short branching rays
    const x = o.x, y = o.y - 5 + sparkBurn * 7, p = 1 - sparkBurn * 0.7;
    additive(() => { stamp(stampGlow('255,214,130'), x, y, 26 * p * (0.9 + 0.1 * Math.sin(T * 31 + o.y)), 0.85); stamp(stampGlow('255,250,230'), x, y, 9 * p, 1); });
    for (let i = 0; i < 11; i++) { const a = Math.random() * Math.PI * 2, L = rand(4, 13) * p, x1 = x + Math.cos(a) * L, y1 = y + Math.sin(a) * L; ctx.strokeStyle = i % 3 ? 'rgba(255,226,150,0.85)' : 'rgba(255,255,240,0.95)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 2, y + Math.sin(a) * 2); ctx.lineTo(x1, y1); if (i % 3 === 0) { ctx.lineTo(x1 + rand(-3, 3), y1 + rand(-3, 3)); } ctx.stroke(); }
  }
}
// felt, red, green and wooden ornaments made like the piano snowflake of the opening, painted by src/ozdoby.py at twice the detail of the room: 46x48 for the box, 28x30 for the tree
const ORN = ['zelena', 'kremova', 'cervena', 'sova', 'vlocka', 'klavesy', 'kladivko', 'sparkler', 'mini_cervena', 'mini_kremova', 'mini_zelena'];
function drawOrnament(k, x, y, s) {
  x = Math.round(x); y = Math.round(y); const i = ORN.indexOf(k) * 46;
  if (k !== 'sparkler' || s === 2) {
    if (k.startsWith('mini')) ctx.drawImage(IMG.ozdoby, i, 48, 12, 13, x - 3, y - 3.5, 6, 6.5);
    else if (s === 2) ctx.drawImage(IMG.ozdoby, i, 0, 46, 48, x - 11.5, y - 12.5, 23, 24);
    else ctx.drawImage(IMG.ozdoby, i, 48, 28, 30, x - 7, y - 9, 14, 15);
    const g = Math.sin(T * 1.7 + x * 0.7 + y * 1.3), r = s === 2 ? 3 : k.startsWith('mini') ? 1.5 : 2;      // now and then the glass catches a light
    if (g > 0.94) { const q = r * (g - 0.94) / 0.06, gx = x - r * 1.1, gy = y - r * 0.8; ctx.fillStyle = '#ffffff'; ctx.fillRect(gx - q, gy, q * 2 + 0.5, 0.5); ctx.fillRect(gx, gy - q, 0.5, q * 2 + 0.5); }
    return;
  }
  {
    rect(x, y - 4 * s, s, 9 * s, '#8a8a90'); rect(x, y - 5 * s, s, 4 * s, '#5a5a60');
    if (sparkLit && s === 1) {
      const tipY = y - 6 + Math.round(sparkBurn * 7);
      if (sparkBurn > 0) rect(x, y - 5, 1, tipY - y + 5, '#2a2626');                  // burnt part of the wire
      if (sparkBurn < 1) { rect(x - 1, tipY, 3, 3, '#ffffff'); if (Math.random() < 0.45 * (1 - sparkBurn * 0.8)) if (scene === 'room') burst(x, tipY + 1, 2, ['#fff8c0', '#ffd84a', '#ffffff'], 30 * (1 - sparkBurn * 0.5), 40); }
      else if (Math.sin(T * 3 + x) > 0.7) rect(x, tipY + 1, 1, 1, '#ff6a2a');           // a last ember
    }
  }
}
function drawStar(x, y, s) {
  x = Math.round(x); y = Math.round(y);
  const big = s === 1;                          // on the tree: big and radiant; in the tray: just the shape at 2x
  if (big) {
    ctx.globalCompositeOperation = 'lighter';
    glow(x, y, 70, 'rgba(255,214,120,A)', 0.22 + 0.06 * Math.sin(T * 2));
    glow(x, y, 26, 'rgba(255,240,190,A)', 0.55 + 0.1 * Math.sin(T * 3.3));
    for (let i = 0; i < 8; i++) {               // slowly turning light rays
      const a = T * 0.25 + i * Math.PI / 4, L = (i % 2 ? 22 : 34) + 4 * Math.sin(T * 2 + i);
      ctx.strokeStyle = `rgba(255,236,170,${i % 2 ? 0.18 : 0.3})`; ctx.lineWidth = i % 2 ? 1 : 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    s = 2;
  }
  const c = '#ffd84a', d = '#e0a020', h = '#fff8c8';
  for (let i = -5; i <= 5; i++) { rect(x + i * s, y, s, s, c); rect(x, y + i * s, s, s, c); }
  for (let i = -3; i <= 3; i++) { rect(x + i * s, y + i * s, s, s, c); rect(x + i * s, y - i * s, s, s, c); }
  rect(x - 2 * s, y - 1 * s, 5 * s, 3 * s, c); rect(x - 1 * s, y - 2 * s, 3 * s, 5 * s, c);
  rect(x + 1 * s, y + 1 * s, 2 * s, s, d); rect(x + 3 * s, y, s, s, d); rect(x, y + 3 * s, s, s, d);
  rect(x - 1 * s, y - 1 * s, 2 * s, 2 * s, h); rect(x - 4 * s, y, s, s, h); rect(x, y - 4 * s, s, s, h);
  if (big && Math.sin(T * 4) > 0.6) { rect(x - 6 * s, y, s, s, '#ffffff'); rect(x + 6 * s, y, s, s, '#ffffff'); rect(x, y - 6 * s, s, s, '#ffffff'); }
}

function drawCloseup(dt) {
  const L = dialog.lines[dialog.i];
  if (L.who) MG.cu = L.who;
  const ch = MG.cu === 'ondra' ? ondra : sab;
  if (MG.cuWho !== ch.id) { MG.cuWho = ch.id; MG.cuT = 0; } MG.cuT += dt;
  const side = ch === ondra ? 40 : -40, push = ease(MG.cuT / 7), slide = (1 - ease(MG.cuT / 0.5)) * 12 * Math.sign(side);
  ctx.save(); ctx.translate(VW / 2, VH * 0.45); ctx.scale(1 + push * 0.045, 1 + push * 0.045); ctx.translate(-VW / 2, -VH * 0.45);      // a slow push-in on whoever is speaking
  const w = 168, bx = clamp(ch.x - w / 2 + Math.sin(T * 0.21) * 2, 0, ROOM_W - w); backdrop(bx, 34, w, dt);
  const kl = keyLight(ch.x, lightNow), sd = kl.r >= kl.l ? 1 : -1, col = sd > 0 ? kl.cr : kl.cl, dark = sparkLit;
  ctx.fillStyle = dark ? 'rgba(8,5,18,0.35)' : 'rgba(20,10,24,0.28)'; ctx.fillRect(0, 0, VW, VH);
  const f = fi(faceFrame(ch)), breathe = 1.5 - 1.5 * Math.sin(T * 1.7);
  bust(ch, f, ch === sab && IMG.kabat && ['worn', 'approach'].includes(coat.stage) ? q => q.drawImage(IMG.kabat, 0, 0) : null, sd, col, dark ? [142, 128, 176] : [208, 186, 204], VW / 2 - 84 + side - slide, 14 + breathe, 168, 186);
  ctx.globalAlpha = 0.34; ctx.imageSmoothingEnabled = false; ctx.drawImage(SMK.c, bx - SMK.ox, 34, w, w * VH / VW, 0, 0, VW, VH); ctx.globalAlpha = 1;      // the smoke drifts past in front of them too
  additive(() => stamp(stampGlow(col.join()), sd > 0 ? VW + 10 : -10, 90, 190, dark ? 0.2 : 0.14));
  ctx.restore();
}
// ---------- back from the snow: a pitch dark room, only her in the moonlight from the door - and then the whole tree at once ----------
const RET = { stage: null, t: 0 };
function startReturn() {
  scene = 'room'; fade = 0; camX = 0; lampK = 0; particles = []; RET.stage = 'dark'; RET.t = 0; RET.said = false;
  sab.x = 42; sab.tx = 92; ondra.x = ondra.tx = 262;            // he is waiting on the other side of the tree, she cannot see him
}
function ignite() {
  RET.stage = 'light'; RET.t = 0; step = 3; sparkLit = true; lampK = 0;
  sfx(70, 0.7, 'square', 0.12); [523, 659, 784, 1047, 1319, 1568, 2093, 2637].forEach((f, i) => setTimeout(() => chime(f, 0.05, 2.2), i * 55)); bell(0.5);
  for (const o of ornaments) burst(o.x, o.y, o.k === 'sparkler' ? 26 : 5, ['#fff8c0', '#ffd84a', '#ffffff', '#ffb84a'], 105, 62);
  burst(178, 20, 40, ['#fff8c0', '#ffe9a0', '#ffffff'], 120, 50);
}
function returnCut(dt) {
  RET.t += dt;
  if (RET.stage === 'dark' && RET.t > 3 && !RET.said) { RET.said = true; say(STORY.dark, ignite); }
  if (RET.stage === 'light' && RET.t > 4.2) { RET.stage = null; say(STORY.sparks, () => { spark.stage = 'back'; spark.t = 0; }); }
}
function drawReturn(dt) {
  const t = RET.t;
  if (RET.stage === 'dark') {      // nothing in the room shines: no lamps, no candles, no tree, just the moon behind the glass
    if (!dialog) sab.expr = 'neutral';
    lightNow = [{ x: 52, y: 92, r: 105, c: [120, 152, 255], a: 0.62 }, { x: 74, y: 192, r: 86, c: [112, 144, 255], a: 0.5, sy: 0.24 }];
    ctx.drawImage(IMG.room, 0, 0); buildLight([1, 1, 4], lightNow); multiplyLight();
    ctx.save(); ctx.beginPath(); ctx.rect(19, 35, 53, 128); ctx.rect(76, 35, 19, 128); ctx.clip(); ctx.globalAlpha = 0.42; ctx.drawImage(IMG.venku, 0, 0);
    ctx.fillStyle = '#c8d4ff'; for (const f of glassSnow) { f.y += f.v * dt; if (f.y > 135) { f.y = -4; f.x = rand(0, 420); } if (f.x < 150) ctx.fillRect(19 + f.x * 0.53, 35 + f.y, f.s * 0.8, f.s * 0.8); } ctx.restore();
    drawChar(sab, FLOOR_Y);
    const k = ease((t - 0.7) / 1.9); if (k < 1) { ctx.globalAlpha = 1 - k; rect(0, 0, VW, VH, '#000'); ctx.globalAlpha = 1; }
    return;
  }
  // the tree goes off like a firework: a wave of light rolls out of it over the whole room, the camera flinches, gold rains down
  sab.expr = t < 2.4 ? 'prekvapeni' : 'smich'; ondra.expr = t < 1.2 ? 'usmev' : 'smich';
  if (t < 2.6) for (const o of ornaments) if (o.k === 'sparkler' && Math.random() < 0.5 * (1 - t / 2.6)) burst(o.x, o.y - 5, 3, ['#fff8c0', '#ffd84a', '#ffffff'], 90, 70);
  const z = 1 + 0.13 * Math.exp(-t * 1.5) * Math.min(1, t * 14), cx = 178, cy = 96, flash = Math.exp(-t * 1.25);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy);
  drawRoom(dt);
  additive(() => {
    stamp(stampGlow('255,196,104'), cx, cy, 330, 0.7 * flash); stamp(stampGlow('255,226,160'), cx, cy, 120, 0.5 * Math.exp(-t * 3.2));
    for (let i = 0; i < 16; i++) {          // rays between the branches
      const a = i / 16 * Math.PI * 2 + 0.2 + T * 0.08, L = (i % 2 ? 150 : 230) * Math.min(1, t * 5), w = i % 2 ? 0.035 : 0.055, g = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * L, cy + Math.sin(a) * L);
      g.addColorStop(0, `rgba(255,232,170,${0.42 * flash})`); g.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - w) * L, cy + Math.sin(a - w) * L); ctx.lineTo(cx + Math.cos(a + w) * L, cy + Math.sin(a + w) * L); ctx.fill();
    }
    ROOM.bulbs.forEach(([x, y], i) => { const q = Math.sin(T * 7 + i * 2.7); if (q > 0.55) stamp(stampGlow('255,244,214'), x, y, 9, (q - 0.55) * 2 * Math.max(0, 1 - t / 5)); });      // the whole tree glitters
  });
  ctx.restore();
  if (t < 0.45) {                          // the edge of the light, still chasing the darkness out of the corners
    const R = 40 + ease(t / 0.45) * 330, g = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  }
}
// ---------- they step back and watch the sparklers burn down; on the way to the sofa one drops to the floor ----------
function sparkCut(dt) {
  spark.t += dt;
  if (spark.stage === 'back') { sab.tx = 262; ondra.tx = 296; if (Math.abs(sab.x - 262) < 1 && Math.abs(ondra.x - 296) < 1) { spark.stage = 'watch'; spark.t = 0; } }
  else if (spark.stage === 'watch') { sab.expr = 'pusa'; ondra.expr = 'usmev'; sparkBurn = Math.min(1, sparkBurn + dt / 9); if (sparkBurn >= 1 && spark.t > 9.5) { spark.stage = 'go'; spark.t = 0; } }
  else if (spark.stage === 'go') {
    sab.tx = 520; ondra.tx = 556;
    if (spark.t > 0.3 && !spark.fall) {
      const o = ornaments.filter(o => o.k === 'sparkler').sort((a, b) => b.y - a.y)[0] || { x: 190, y: 120 };
      o.fallen = true; spark.fall = { x: o.x, y: o.y, vy: 0, r: 0, landed: false }; sfx(1500, 0.08, 'triangle', 0.04);
    }
    if (spark.fall && !spark.fall.landed) {
      const F = spark.fall; F.vy += 260 * dt; F.y += F.vy * dt; F.x += 14 * dt; F.r += 7 * dt;
      if (F.y >= FLOOR_Y - 2) { F.y = FLOOR_Y - 2; F.landed = true; F.r = 1.45; burnMark = { x: F.x, y: FLOOR_Y - 1 }; sab.tx = sab.x; ondra.tx = ondra.x;
        ripSound(); sfx(140, 0.12, 'sine', 0.08); burst(F.x, F.y - 2, 16, ['#ff8a3a', '#ffd84a', '#ffffff', '#5a5a5a'], 50, 80);
        spark.stage = 'talk'; sab.expr = 'prekvapeni'; ondra.expr = 'prekvapeni'; setTimeout(() => say(STORY.burnt, () => { spark.stage = null; sofa.stage = 'walk'; }), 1800); }
    }
  }
}

// ---------- the sofa: they sit down, watch a magical intro on the TV, then he gives her the letter ----------
const sofa = { stage: null, t: 0 };
const tvShow = () => ['sit', 'tv', 'letter'].includes(sofa.stage);
function sofaCut(dt) {
  sofa.t += dt;
  if (sofa.stage === 'walk') {
    sab.tx = 738; ondra.tx = 772;
    if (Math.abs(sab.x - 738) < 1 && Math.abs(ondra.x - 772) < 1) { sab.sit = ondra.sit = true; sofa.stage = 'sit'; sofa.t = 0; sfx(180, 0.15, 'sine', 0.06); }
  } else if (sofa.stage === 'sit' && sofa.t > 0.8 && !dialog) { sofa.stage = 'say'; say(STORY.sofa, () => { scene = 'tv'; sofa.stage = 'tv'; sofa.t = 0; TV.t = 0; }); }
}
function endTV() { scene = 'room'; sofa.stage = 'letter'; say(STORY.letterGive, () => { OWL.t = 0; OWL.on = true; OWL.dropped = false; OWL.talked = false; OWL.env = null; hoot(); }); }
// a snowy owl glides in through the dark room and drops the sealed letter on her lap
const OWL = { on: false, t: 0, x: 0, y: 0, env: null };
function hoot() { if (!AC) return; [[0, 420, 360], [0.35, 400, 330]].forEach(([d, f0, f1]) => { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + d; o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.25); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.35); }); }
function drawOwl(x, y, fr, s = 1, carry = false) {
  x = Math.round(x); y = Math.round(y);
  const R = (dx, dy, w, h, c) => rect(x + dx * s, y + dy * s, w * s, h * s, c), W = '#f4f4f8', G = '#c8ccd8', D = '#8a90a0';
  // wings: 0 up, 1 level, 2 down, 3 folded
  if (fr === 0) { R(-12, -9, 8, 3, W); R(-10, -12, 5, 3, W); R(4, -9, 8, 3, W); R(5, -12, 5, 3, W); R(-11, -9, 2, 1, D); R(9, -9, 2, 1, D); }
  else if (fr === 1) { R(-14, -3, 10, 3, W); R(4, -3, 10, 3, W); R(-13, -2, 2, 1, D); R(11, -2, 2, 1, D); R(-9, -1, 2, 1, G); R(7, -1, 2, 1, G); }
  else if (fr === 2) { R(-12, 0, 8, 4, W); R(-11, 4, 5, 2, G); R(4, 0, 8, 4, W); R(6, 4, 5, 2, G); }
  R(-4, -5, 8, 10, W); R(-5, -3, 10, 7, W); R(-3, 5, 6, 2, G);                  // body
  R(-4, -10, 8, 6, W); R(-3, -11, 6, 1, W);                                    // head
  R(-3, -8, 2, 2, '#f0c030'); R(1, -8, 2, 2, '#f0c030'); R(-2, -8, 1, 1, '#1a1a1a'); R(2, -8, 1, 1, '#1a1a1a'); R(0, -6, 1, 1, '#6a5a4a');
  for (const [a, b] of [[-3, -1], [1, 0], [-1, 2], [2, 3], [-2, 4]]) R(a, b, 1, 1, D);   // speckles
  if (fr === 3) { R(-5, -3, 2, 7, G); R(3, -3, 2, 7, G); }
  R(-2, 7, 1, 1, '#4a4038'); R(1, 7, 1, 1, '#4a4038');
  if (carry) { R(-6, 8, 12, 7, '#e9dab4'); R(-6, 8, 12, 1, '#c8b088'); R(-1, 10, 3, 3, '#a8201e'); }
}
function owlTick(dt) {
  if (!OWL.on) return;
  OWL.t += dt; const t = OWL.t;
  const k = Math.min(1, t / 3.2), e = 1 - Math.pow(1 - k, 2);
  OWL.x = 390 + e * (742 - 390) + Math.sin(t * 2) * 6 * (1 - e); OWL.y = 50 + e * (92 - 50) + Math.sin(t * 7) * 3 * (1 - k);
  if (t > 3.2 && !OWL.dropped) { OWL.dropped = true; OWL.env = { x: OWL.x, y: OWL.y + 10, vy: 0 }; hoot(); sfx(660, 0.1, 'triangle', 0.05); }
  if (OWL.env && OWL.env.y < 152) { OWL.env.vy += 120 * dt; OWL.env.y = Math.min(152, OWL.env.y + OWL.env.vy * dt); }
  if (t > 3.2) { const k2 = Math.min(1, (t - 3.2) / 1.2); OWL.x = 742 + k2 * 46; OWL.y = 92 + k2 * 24 - Math.sin(k2 * Math.PI) * 14; }   // hops onto the back of the sofa
  if (t > 5 && !OWL.talked) { OWL.talked = true; say(STORY.owl, () => { scene = 'letter'; fade = 0; LT.stage = 'arrive'; LT.t = 0; }); }
}
function drawOwlRoom(ox) {
  if (!OWL.on) return;
  const t = OWL.t, perched = t > 4.4, fr = perched ? 3 : Math.floor(t * 9) % 4 === 3 ? 1 : Math.floor(t * 9) % 4;
  ctx.globalCompositeOperation = 'lighter'; glow(OWL.x - ox, OWL.y, 26, 'rgba(200,210,255,A)', 0.12); ctx.globalCompositeOperation = 'source-over';
  drawOwl(OWL.x - ox, OWL.y, fr, 1, !OWL.dropped);
  if (OWL.env) { rect(OWL.env.x - ox - 7, OWL.env.y - 4, 14, 9, '#e9dab4'); rect(OWL.env.x - ox - 7, OWL.env.y - 4, 14, 1, '#c8b088'); rect(OWL.env.x - ox - 1, OWL.env.y - 1, 3, 3, '#a8201e'); }
}

// ---------- the Jablunkov kerchief: bread, a potato, a coin, an apple and nuts tied into a white šátek ----------
const SATEK_ITEMS = [['chleba', 70, 74], ['brambora', 300, 50], ['penízek', 74, 160], ['jablko', 318, 172], ['ořechy', 160, 44]];
function startSatek() {
  scene = 'satek';
  MG.items = SATEK_ITEMS.map(([k, x, y], i) => ({ k, x, y, home: [x, y], placed: false, slot: [[-14, -8], [14, -8], [0, 12], [-14, 10], [14, 10]][i] }));
  MG.drag = null; MG.tie = 0; MG.done = false;
}
function drawSatekItem(k, x, y, s = 1) {
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = 'rgba(30,14,6,0.35)'; ctx.beginPath(); ctx.ellipse(x + 3 * s, y + 6 * s, 12 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a1408'; ctx.lineWidth = 1;
  const R = (dx, dy, w, h, c) => rect(x + dx * s, y + dy * s, w * s, h * s, c);
  if (k === 'chleba') { ctx.fillStyle = '#8a5428'; ctx.beginPath(); ctx.ellipse(x, y, 14 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); for (let i = 0; i < 10; i++) rect(x - 10 * s + (i * 7 % 20) * s, y + (i % 3 - 1) * 3 * s, s, s, '#d8b078'); ctx.fillStyle = '#b8783c'; ctx.beginPath(); ctx.ellipse(x - 2 * s, y - 2 * s, 11 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
    for (const d of [-6, 0, 6]) R(d - 1, -4, 2, 6, '#e8c08a'); R(-8, -6, 4, 1, '#d8a060'); }
  else if (k === 'brambora') { ctx.fillStyle = '#a8804e'; ctx.beginPath(); ctx.ellipse(x, y, 9 * s, 6 * s, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); R(-6, 2, 3, 1, '#7a5a34'); R(4, -3, 2, 1, '#7a5a34'); ctx.fillStyle = '#c8a06a'; ctx.beginPath(); ctx.ellipse(x - 2 * s, y - 2 * s, 5 * s, 3 * s, 0.3, 0, Math.PI * 2); ctx.fill(); for (const [a, b] of [[3, 1], [-4, 2], [1, -3]]) R(a, b, 1, 1, '#5a3e22'); }
  else if (k === 'penízek') { ctx.fillStyle = '#b8902a'; ctx.beginPath(); ctx.arc(x, y, 6 * s, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#6a4a10'; ctx.stroke(); ctx.fillStyle = '#f0d060'; ctx.beginPath(); ctx.arc(x - 0.5 * s, y - 0.5 * s, 5 * s, 0, Math.PI * 2); ctx.fill(); R(-1, -3, 2, 6, '#c8a030'); R(-3, -3, 2, 1, '#fff6c0'); if (s === 1 && Math.sin(T * 3) > 0.9) R(2, -4, 1, 1, '#ffffff'); }
  else if (k === 'jablko') { ctx.fillStyle = '#b8262a'; ctx.beginPath(); ctx.arc(x, y, 7 * s, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#5a0e10'; ctx.stroke(); R(3, 2, 2, 2, '#8a1a1e'); ctx.fillStyle = '#e0484a'; ctx.beginPath(); ctx.arc(x - 2 * s, y - 2 * s, 4 * s, 0, Math.PI * 2); ctx.fill(); R(-3, -4, 2, 2, '#ffb0a0'); R(0, -9, 1, 3, '#5a3a1a'); R(1, -9, 4, 2, '#4a8a3a'); }
  else if (k === 'ořechy') for (const [a, b] of [[-6, 0], [5, -1], [0, 4]]) { ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.ellipse(x + a * s, y + b * s, 5 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill(); R(a - 3, b - 2, 3, 1, '#a8784a'); R(a, b - 3, 1, 6, '#5a3a1e'); }
}
function drawSatek(dt) {
  drawTableBg();
  { const x = 340, y = 104;   // a candle in a brass holder lights the kerchief
    ctx.fillStyle = 'rgba(30,14,6,0.35)'; ctx.beginPath(); ctx.ellipse(x - 10, y + 22, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
    rect(x - 7, y + 16, 15, 5, '#a8803a'); rect(x - 7, y + 16, 15, 1, '#e8c070'); rect(x - 3, y - 6, 7, 22, '#f5efe2'); rect(x + 2, y - 6, 2, 22, '#e2d8c6'); rect(x - 3, y - 5, 2, 5, '#fffaf0');
    rect(x, y - 7, 1, 2, '#3a2a20'); }
  const cx = VW / 2, cy = 110, k = MG.tie;                       // k: 0 open .. 1 tied
  const e = k * k * (3 - 2 * k), r = 62 * (1 - e * 0.78);
  // the kerchief: a white diamond with a red Těšín-style border; corners fold to the middle when it is tied
  const pts = [[0, -1], [1.35, 0], [0, 1], [-1.35, 0]].map(([a, b], i) => [cx + a * r * (1 - e * 0.2), cy + b * r * 0.62 - e * (i === 0 ? 0 : 4)]);
  ctx.fillStyle = 'rgba(10,4,2,0.4)'; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x + 4, y + 6) : ctx.moveTo(x + 4, y + 6)); ctx.fill();
  const poly = f => { ctx.beginPath(); pts.forEach(([x, y], i) => { const ix = cx + (x - cx) * f, iy = cy + (y - cy) * f; i ? ctx.lineTo(ix, iy) : ctx.moveTo(ix, iy); }); ctx.closePath(); };
  const fab = ctx.createLinearGradient(cx - 80, cy - 40, cx + 80, cy + 40); fab.addColorStop(0, '#fbf8f2'); fab.addColorStop(0.55, '#efe8dc'); fab.addColorStop(1, '#ddd4c4');
  ctx.fillStyle = fab; poly(1); ctx.fill();
  ctx.strokeStyle = '#c8bca8'; ctx.lineWidth = 1; poly(1); ctx.stroke();
  if (k < 0.5) {
    // lace edge, two embroidered borders (red + a green cross-stitch row), folk roses in the corners and the middle, soft folds
    for (let i = 0; i < 4; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % 4]; for (let t = 0; t < 1; t += 0.045) { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, ox = (x - cx) * 0.05, oy = (y - cy) * 0.08; rect(x + ox, y + oy, 1, 1, '#fffdf8'); } }
    ctx.strokeStyle = '#b02a2e'; ctx.lineWidth = 1; poly(0.86); ctx.stroke(); poly(0.82); ctx.stroke();
    for (let i = 0; i < 4; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % 4]; for (let t = 0.08; t < 0.95; t += 0.07) { const x = cx + (x0 + (x1 - x0) * t - cx) * 0.74, y = cy + (y0 + (y1 - y0) * t - cy) * 0.74; rect(x - 1, y, 3, 1, '#3e7a44'); rect(x, y - 1, 1, 3, '#3e7a44'); } }
    const rose = (x, y) => { rect(x - 2, y - 1, 5, 3, '#c0262c'); rect(x - 1, y - 2, 3, 5, '#c0262c'); rect(x - 1, y - 1, 2, 1, '#ff7a70'); rect(x, y, 1, 1, '#f0d060'); rect(x - 4, y + 1, 2, 1, '#3e7a44'); rect(x + 3, y + 1, 2, 1, '#3e7a44'); rect(x - 3, y + 2, 1, 1, '#3e7a44'); rect(x + 3, y + 2, 1, 1, '#3e7a44'); };
    for (let i = 0; i < 4; i++) { const [x, y] = pts[i]; rose(cx + (x - cx) * 0.62, cy + (y - cy) * 0.62); }
    if (!MG.items.some(it => it.placed)) { rose(cx, cy); rose(cx - 9, cy - 4); rose(cx + 9, cy - 4); rose(cx, cy + 6); }
    ctx.strokeStyle = 'rgba(160,140,110,0.35)'; ctx.beginPath(); ctx.moveTo(cx - 50, cy - 8); ctx.lineTo(cx + 30, cy + 22); ctx.moveTo(cx - 10, cy - 34); ctx.lineTo(cx + 46, cy - 4); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.moveTo(cx - 49, cy - 9); ctx.lineTo(cx + 31, cy + 21); ctx.stroke();
  }
  for (const it of MG.items) if (it.placed && k < 0.6) drawSatekItem(it.k, cx + it.slot[0] * (1 - e), cy + it.slot[1] * (1 - e), 1 - e * 0.5);
  if (k > 0.35) {   // the tied bundle: a round sack with a gathered neck, a knot and two corners sticking up
    ctx.globalAlpha = Math.min(1, (k - 0.35) * 3);
    const by = cy + 4;
    ctx.fillStyle = 'rgba(30,14,6,0.4)'; ctx.beginPath(); ctx.ellipse(cx + 4, by + 18, 34, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d6ccba'; ctx.beginPath(); ctx.ellipse(cx, by + 2, 31, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ece4d6'; ctx.beginPath(); ctx.ellipse(cx - 3, by - 1, 27, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#faf6ee'; ctx.beginPath(); ctx.ellipse(cx - 10, by - 5, 12, 7, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#a89c88'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, by + 2, 31, 19, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#cfc4b0'; for (const dx of [-18, -7, 6, 17]) { ctx.beginPath(); ctx.moveTo(cx + dx * 0.25, by - 14); ctx.quadraticCurveTo(cx + dx * 0.9, by - 4, cx + dx, by + 14); ctx.stroke(); }   // folds from the knot
    for (let t = 0.1; t < 0.95; t += 0.1) { const a2 = Math.PI * (0.12 + t * 0.76); rect(cx + Math.cos(a2) * 29, by + 2 + Math.sin(a2) * 17, 2, 1, '#b02a2e'); }   // the embroidered hem along the bottom
    for (const dx of [-14, 0, 14]) { rect(cx + dx - 1, by + 14, 3, 2, '#c0262c'); rect(cx + dx, by + 13, 1, 1, '#f0d060'); rect(cx + dx - 3, by + 15, 2, 1, '#3e7a44'); }
    ctx.fillStyle = '#f2ece0'; ctx.beginPath(); ctx.moveTo(cx - 3, by - 16); ctx.lineTo(cx - 19, by - 30); ctx.lineTo(cx - 14, by - 20); ctx.lineTo(cx - 6, by - 12); ctx.fill();   // left corner
    ctx.beginPath(); ctx.moveTo(cx + 3, by - 16); ctx.lineTo(cx + 20, by - 28); ctx.lineTo(cx + 15, by - 18); ctx.lineTo(cx + 6, by - 12); ctx.fill();                          // right corner
    ctx.strokeStyle = '#b02a2e'; ctx.beginPath(); ctx.moveTo(cx - 19, by - 30); ctx.lineTo(cx - 14, by - 20); ctx.moveTo(cx + 20, by - 28); ctx.lineTo(cx + 15, by - 18); ctx.stroke();
    rect(cx - 7, by - 16, 14, 6, '#e6dccb'); for (const dx of [-5, -2, 1, 4]) rect(cx + dx, by - 16, 1, 6, '#c8bca8');   // gathered neck
    rect(cx - 4, by - 21, 8, 6, '#faf6ee'); rect(cx - 4, by - 21, 8, 1, '#ffffff'); rect(cx + 2, by - 17, 2, 2, '#d0c6b4'); rect(cx - 5, by - 20, 1, 4, '#a89c88'); rect(cx + 4, by - 20, 1, 4, '#a89c88');   // knot
    ctx.globalAlpha = 1;
  }
  for (const it of MG.items) if (!it.placed && it !== MG.drag) drawSatekItem(it.k, it.x, it.y + Math.sin(T * 2 + it.x) * 0.6, 1);
  if (MG.drag) drawSatekItem(MG.drag.k, MG.drag.x, MG.drag.y - 2, 1.15);
  sceneLight([104, 84, 100], tableLights([{ x: 341, y: 100, r: 250, c: [255, 184, 112], a: 0.3 + 0.04 * Math.sin(T * 11) * Math.sin(T * 4.3), sy: 0.85 }]));
  tableGlow(); candleFlame(340, 97, Math.sin(T * 11) * Math.sin(T * 4.3) * 1.2, 1.2, 0.42);
  additive(() => { for (const it of MG.items) if (!it.placed && it !== MG.drag) stamp(stampGlow('255,214,140'), it.x, it.y, 24, 0.2 + 0.1 * Math.sin(T * 3 + it.x)); if (MG.drag) stamp(stampGlow('255,224,150'), VW / 2, 110, 90, 0.16 + 0.08 * Math.sin(T * 5)); });
  for (const it of MG.items) if (!it.placed && it !== MG.drag) { ctx.globalAlpha = 0.6; rect(it.x - 22, it.y + 12, 44, 10, '#03231e'); ctx.globalAlpha = 1; text(it.k, it.x, it.y + 11.5, 8, '#ffeccb', 'center'); }
  if (MG.items.every(it => it.placed) && !MG.done) { MG.tie = Math.min(1, MG.tie + dt * 0.7); if (MG.tie >= 1) { MG.done = true; sfx(523, 0.4, 'triangle', 0.1); burst(cx, cy - 20, 24, ['#ffe680', '#ffffff', '#ff9ab0'], 50, 20); setTimeout(() => say(STORY.satekDone, startDinner), 700); } }
  updParticles(dt); drawNoms(dt);
  if (!MG.done) drawHint(MG.items.every(it => it.placed) ? 'Zavazujeme uzlík...' : 'Přetáhni věci do šátku. A klidně si mezitím zobni cukroví.', 209);
}
function satekDown(x, y) { if (nibble(x, y)) return; if (MG.done) return; let best = null, bd = 18; for (const it of MG.items) if (!it.placed) { const d = Math.hypot(x - it.x, y - it.y); if (d < bd) { bd = d; best = it; } } MG.drag = best; }
function satekMove(x, y) { if (MG.drag) { MG.drag.x = x; MG.drag.y = y; } }
function satekUp(x, y) {
  const it = MG.drag; MG.drag = null; if (!it) return;
  if (Math.abs(x - VW / 2) / 84 + Math.abs(y - 110) / 40 < 1) { it.placed = true; sfx(392 + MG.items.filter(i => i.placed).length * 60, 0.15, 'triangle', 0.08); }
  else { it.x = it.home[0]; it.y = it.home[1]; }
}

function pixelPass(draw) {   // draw a scene at 1 logical pixel = 1 real pixel, then scale it up crisp; queued text is drawn sharp on top
  if (!lowC) { lowC = document.createElement('canvas'); lowC.width = VW; lowC.height = VH; lowX = lowC.getContext('2d'); }
  const main = ctx; ctx = lowX; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, VW, VH); textQueue = [];
  try { draw(); } finally { ctx = main; }
  ctx.drawImage(lowC, 0, 0, VW, VH);
  const q = textQueue; textQueue = null;
  for (const [t, x, y, size, col, align, bold, a, m] of q) { ctx.save(); ctx.setTransform(S * m.a, S * m.b, S * m.c, S * m.d, S * m.e, S * m.f); ctx.globalAlpha = a; text(t, x, y, size, col, align, bold); ctx.restore(); }
}

// ---------- the magical intro on the TV: an original pixel castle over a lake at night ----------
const TV = { t: 0 };
let tvC = null, tvX = null, lowC = null, lowX = null;
// The TV intro: an original moonlit castle film. Logical 320x180, rendered at 2x with sub-pixel motion,
// a slow crane shot (parallax layers), drifting clouds and fog, snow, a snowy owl swooping past camera,
// flickering windows, waving pennants, a lantern boat, and a spiral of magic that blooms into the title.
const TVW = 320, TVH = 180;
const ease = (k) => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
const tvSnow = Array.from({ length: 90 }, (_, i) => ({ x: Math.random() * TVW, y: Math.random() * TVH, z: 0.3 + Math.random() * 0.9, s: Math.random() * 6 }));
function softBlob(x, y, rx, ry, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.translate(-x, -y); ctx.fillStyle = g; ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2); ctx.restore(); }
function renderTV(t) {
  if (!tvC) { tvC = document.createElement('canvas'); tvC.width = TVW * 2; tvC.height = TVH * 2; tvX = tvC.getContext('2d'); }
  const main = ctx; ctx = tvX; ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.imageSmoothingEnabled = true;
  const W = TVW, H = TVH;
  const cam = ease(t / 11), camX = -36 + cam * 36, camY = 26 - cam * 26, zoom = 1 + cam * 0.22;     // crane up and push in
  const L = (p, fn) => { ctx.save(); ctx.translate(W / 2, H * 0.6); ctx.scale(1 + (zoom - 1) * p, 1 + (zoom - 1) * p); ctx.translate(-W / 2 + camX * p, -H * 0.6 + camY * p); fn(); ctx.restore(); };
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.7); sky.addColorStop(0, '#03030c'); sky.addColorStop(0.55, '#10163a'); sky.addColorStop(1, '#2c2656'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  L(0.08, () => {
    for (let k = 0; k < 120; k++) { const x = (k * 97.3) % (W + 60) - 30, y = (k * 41.7) % 110, tw = 0.5 + 0.5 * Math.sin(t * (1.2 + (k % 5) * 0.4) + k * 2.1);
      ctx.globalAlpha = 0.25 + 0.75 * tw * (k % 7 === 0 ? 1 : 0.6); ctx.fillStyle = k % 11 === 0 ? '#ffe8c0' : '#dfe6ff'; ctx.fillRect(x, y, k % 13 === 0 ? 1.4 : 0.8, k % 13 === 0 ? 1.4 : 0.8); }
    ctx.globalAlpha = 1;
    softBlob(246, 34, 60, 60, 'rgba(200,214,255,A)', 0.28); softBlob(246, 34, 22, 22, 'rgba(230,236,255,A)', 0.5);
    ctx.fillStyle = '#eef1ff'; ctx.beginPath(); ctx.arc(246, 34, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(180,188,220,0.5)'; for (const [dx, dy, r] of [[-4, -3, 2.5], [3, 2, 1.6], [-1, 5, 1.2]]) { ctx.beginPath(); ctx.arc(246 + dx, 34 + dy, r, 0, Math.PI * 2); ctx.fill(); }
  });
  // clouds: soft layered banks drifting at different speeds, one crosses the moon
  for (let i = 0; i < 6; i++) { const sp = 4 + i * 2.2, x = ((t * sp + i * 83) % (W + 160)) - 80, y = 18 + (i % 3) * 16;
    softBlob(x, y, 60, 9, i % 2 ? 'rgba(42,44,84,A)' : 'rgba(26,28,60,A)', 0.75); softBlob(x + 30, y - 4, 40, 7, 'rgba(70,74,120,A)', 0.35); }
  // far mountains
  L(0.25, () => { ctx.fillStyle = '#1a1f44'; ctx.beginPath(); ctx.moveTo(-60, 120); for (let x = -60; x <= W + 60; x += 3) ctx.lineTo(x, 88 + Math.sin(x / 26) * 12 + Math.sin(x / 9) * 3); ctx.lineTo(W + 60, 130); ctx.lineTo(-60, 130); ctx.fill();
    ctx.strokeStyle = 'rgba(220,228,255,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = -60; x <= W + 60; x += 3) { const y = 88.5 + Math.sin(x / 26) * 12 + Math.sin(x / 9) * 3; x === -60 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.stroke(); });
  softBlob(W / 2, 112, 220, 16, 'rgba(120,128,190,A)', 0.22);   // haze line
  // the castle on its cliff
  L(0.55, () => {
    ctx.fillStyle = '#0f1128'; ctx.beginPath(); ctx.moveTo(70, 126); ctx.lineTo(88, 98); ctx.lineTo(112, 90); ctx.lineTo(196, 88); ctx.lineTo(220, 102); ctx.lineTo(240, 126); ctx.fill();
    const body = '#232a52', lit = '#4c5890', dark = '#161a3a', roof = '#1a1e44';
    const tower = (x, w, top, rf) => { ctx.fillStyle = body; ctx.fillRect(x, top, w, 92 - top); ctx.fillStyle = lit; ctx.fillRect(x + w - 1.2, top, 1.2, 92 - top); ctx.fillStyle = dark; ctx.fillRect(x, top, 1, 92 - top);
      if (rf) { ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - 1.5, top); ctx.lineTo(x + w / 2, top - rf); ctx.lineTo(x + w + 1.5, top); ctx.fill(); ctx.fillStyle = '#3a4478'; ctx.beginPath(); ctx.moveTo(x + w / 2, top - rf); ctx.lineTo(x + w + 1.5, top); ctx.lineTo(x + w / 2 + 1, top); ctx.fill();
        const fx = x + w / 2, fy = top - rf; ctx.strokeStyle = '#8a90b0'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 6); ctx.stroke();
        ctx.fillStyle = '#7a5ab0'; ctx.beginPath(); ctx.moveTo(fx, fy - 6); for (let j = 0; j <= 6; j++) ctx.lineTo(fx + j * 1.3, fy - 6 + Math.sin(t * 5 - j * 0.9 + x) * 0.9 + j * 0.15); for (let j = 6; j >= 0; j--) ctx.lineTo(fx + j * 1.3, fy - 4 + Math.sin(t * 5 - j * 0.9 + x) * 0.9 + j * 0.15 - (j / 6) * 0.8); ctx.fill(); } };
    for (const [x, w, top, rf] of [[96, 10, 50, 16], [112, 9, 62, 12], [130, 14, 30, 26], [148, 9, 54, 14], [162, 12, 42, 20], [180, 8, 60, 11], [192, 7, 66, 9], [104, 60, 70, 0]]) tower(x, w, top, rf);
    ctx.fillStyle = body; ctx.fillRect(86, 74, 112, 18); ctx.fillStyle = lit; ctx.fillRect(86, 74, 112, 1); for (let x = 86; x < 198; x += 6) ctx.fillRect(x, 71, 3, 3);
    // bridge with arches
    ctx.fillStyle = '#1c2246'; ctx.fillRect(40, 96, 56, 4); for (let x = 44; x < 96; x += 10) { ctx.fillStyle = '#0f1128'; ctx.beginPath(); ctx.arc(x + 4, 104, 4, Math.PI, 0); ctx.fill(); }
    // windows: arched slits in rows on every tower and along the great wall, each breathes on its own
    const wins = [];
    for (const [x, w, top] of [[96, 10, 50], [112, 9, 62], [130, 14, 30], [148, 9, 54], [162, 12, 42], [180, 8, 60], [192, 7, 66]]) for (let y = top + 5; y < 70; y += 8) for (let c = 0; c < (w > 11 ? 2 : 1); c++) wins.push([x + (w > 11 ? 3 + c * 5 : w / 2 - 0.8), y]);
    for (let x = 90; x < 196; x += 7) wins.push([x, 79], [x + 3, 85]);
    wins.forEach(([x, y], k) => { const v = 0.5 + 0.5 * Math.sin(t * (0.6 + (k % 4) * 0.27) + k * 2.7), on = (k * 7) % 9 !== 0;
      ctx.fillStyle = on ? `rgba(255,${196 + (k % 3) * 18},${110 + (k % 2) * 50},${0.45 + v * 0.55})` : 'rgba(40,36,60,0.9)'; ctx.fillRect(x, y, 1.6, 2.6); ctx.beginPath(); ctx.arc(x + 0.8, y, 0.8, Math.PI, 0); ctx.fill();
      if (on && k % 4 === 0) softBlob(x + 0.8, y + 1.2, 5, 5, 'rgba(255,200,120,A)', 0.22 * v); });
    softBlob(150, 68, 70, 40, 'rgba(255,190,110,A)', 0.12 + 0.04 * Math.sin(t * 1.3));
  });
  // the lake: gradient, moving ripple lines, castle lights and moonlight stretched in the water
  L(0.75, () => {
    const lk = ctx.createLinearGradient(0, 118, 0, H + 30); lk.addColorStop(0, '#141c42'); lk.addColorStop(1, '#03050c'); ctx.fillStyle = lk; ctx.fillRect(-80, 118, W + 160, H);
    for (let r = 0; r < 26; r++) { const y = 120 + r * r * 0.12 + r * 1.4; ctx.globalAlpha = 0.12 + 0.1 * Math.sin(t * 1.6 + r); ctx.fillStyle = '#8a98d8'; ctx.fillRect(-80 + ((t * (6 + r) + r * 37) % 40), y, W + 160, 0.5); }
    for (let k = 0; k < 40; k++) { const x = 100 + (k * 17.3) % 96, y = 122 + (k * 7.1) % 46; ctx.globalAlpha = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(t * 3 + k * 1.7)); ctx.fillStyle = '#ffcf7a'; ctx.fillRect(x + Math.sin(t * 2 + y * 0.3) * 2.5, y, 3 + (k % 3), 0.8); }
    for (let k = 0; k < 14; k++) { const y = 122 + k * 3.4; ctx.globalAlpha = 0.35 - k * 0.02; ctx.fillStyle = '#dfe6ff'; ctx.fillRect(246 - 4 - k * 0.6 + Math.sin(t * 2.4 + k) * 2, y, 8 + k * 1.2, 0.8); }
    ctx.globalAlpha = 1;
    // a little boat with a lantern drifts across
    const bx = -20 + ((t * 9) % (W + 60)), by = 146 + Math.sin(t * 1.8) * 0.8;
    ctx.fillStyle = '#0a0c18'; ctx.beginPath(); ctx.moveTo(bx - 9, by); ctx.lineTo(bx + 9, by); ctx.lineTo(bx + 6, by + 3); ctx.lineTo(bx - 6, by + 3); ctx.fill(); ctx.fillRect(bx - 0.4, by - 9, 0.8, 9);
    const fl = 0.8 + 0.2 * Math.sin(t * 9); softBlob(bx + 2, by - 9, 14, 14, 'rgba(255,200,110,A)', 0.4 * fl); ctx.fillStyle = '#ffe2a0'; ctx.fillRect(bx + 1, by - 10, 2, 2);
    softBlob(bx + 2, by + 8, 5, 14, 'rgba(255,200,110,A)', 0.25 * fl);
  });
  // fog rolling over the water
  for (let i = 0; i < 7; i++) { const x = ((t * (5 + i * 1.7) + i * 70) % (W + 200)) - 100; softBlob(x, 118 + (i % 3) * 6, 90, 10, 'rgba(150,160,214,A)', 0.14); }
  // the snowy owl: a big swoop from the distance right past the camera
  if (t > 1.2 && t < 7.2) { const k = (t - 1.2) / 6, e = ease(k);
    const ox = 260 - e * 330 + Math.sin(k * Math.PI) * 60, oy = 40 + Math.sin(k * Math.PI * 1.2) * 30 + k * 40, sc = 0.25 + k * k * 2.4, fl = Math.sin(t * 9);
    ctx.save(); ctx.translate(ox, oy); ctx.scale(-sc, sc);
    softBlob(0, 0, 18, 18, 'rgba(220,230,255,A)', 0.18);
    ctx.fillStyle = '#f4f4f8'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -1); ctx.quadraticCurveTo(sd * 8, -2 - fl * 7, sd * 16, -fl * 9); ctx.quadraticCurveTo(sd * 9, 2 - fl * 2, 0, 3); ctx.fill();
      ctx.fillStyle = '#9aa0b4'; ctx.fillRect(sd * 14 - (sd < 0 ? 2 : 0), -fl * 9 - 0.5, 2, 1); ctx.fillStyle = '#f4f4f8'; }
    ctx.beginPath(); ctx.ellipse(0, 1, 3.4, 4.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(0, -4, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0c030'; ctx.fillRect(-1.6, -4.6, 1.1, 1.1); ctx.fillRect(0.5, -4.6, 1.1, 1.1); ctx.fillStyle = '#9aa0b4'; ctx.fillRect(-1, 0, 0.6, 0.6); ctx.fillRect(0.8, 1.6, 0.6, 0.6);
    ctx.restore(); }
  // magic: sparks spiral up the great tower, then bloom into a ring of light
  L(0.55, () => {
    if (t > 5.4) { for (let i = 0; i < 60; i++) { const k = ((t - 5.4) * 0.45 + i / 60) % 1, a = k * 16 + t * 1.5 + i; ctx.globalAlpha = (1 - k) * Math.min(1, (t - 5.4)); ctx.fillStyle = i % 3 ? '#fff3b0' : '#a8d8ff';
      const x = 137 + Math.cos(a) * (18 - k * 14), y = 92 - k * 70; ctx.fillRect(x, y, 1.2, 1.2); } ctx.globalAlpha = 1; }
    if (t > 7.6) { const k = Math.min(1, (t - 7.6) / 1.6), r = 8 + k * 70; ctx.strokeStyle = `rgba(255,236,170,${(1 - k) * 0.8})`; ctx.lineWidth = 1.5 * (1 - k) + 0.3; ctx.beginPath(); ctx.arc(137, 22, r, 0, Math.PI * 2); ctx.stroke();
      softBlob(137, 22, 30 + k * 30, 30 + k * 30, 'rgba(255,230,160,A)', 0.5 * (1 - k * 0.6)); }
  });
  // foreground pines framing the shot (move most with the camera)
  L(1.3, () => { ctx.fillStyle = '#04050c'; for (const [x, h] of [[-30, 90], [-8, 70], [10, 54], [300, 80], [322, 96], [346, 70]]) { ctx.beginPath(); ctx.moveTo(x, H + 10); for (let j = 0; j <= 8; j++) { const yy = H + 10 - j * h / 8, w = (8 - j) * 3.2; ctx.lineTo(x - w, yy); ctx.lineTo(x - w * 0.4, yy - h / 16); } ctx.lineTo(x, H + 10 - h - 6); for (let j = 8; j >= 0; j--) { const yy = H + 10 - j * h / 8, w = (8 - j) * 3.2; ctx.lineTo(x + w * 0.4, yy - h / 16); ctx.lineTo(x + w, yy); } ctx.fill(); }
    ctx.fillStyle = 'rgba(220,228,255,0.25)'; for (const [x, h] of [[-8, 70], [10, 54], [322, 96]]) for (let j = 1; j < 8; j++) ctx.fillRect(x - (8 - j) * 3.2 * 0.7, H + 10 - j * h / 8 - h / 16, (8 - j) * 2, 0.8); });
  // falling snow with depth
  for (const f of tvSnow) { const y = (f.y + t * 14 * f.z) % (H + 6) - 3, x = (f.x + Math.sin(t * 0.9 + f.s) * 6 * f.z + t * 3 * f.z) % W; ctx.globalAlpha = 0.35 + f.z * 0.5; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, 0.35 + f.z * 0.7, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // title glow, fade from black at the start
  if (t > 8.4) softBlob(W / 2, 128, 130, 30, 'rgba(255,214,140,A)', 0.2 * Math.min(1, (t - 8.4) / 1.5));
  if (t < 1.6) { ctx.fillStyle = `rgba(0,0,0,${1 - ease(t / 1.6)})`; ctx.fillRect(0, 0, W, H); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx = main;
}
function drawTVScene(dt) {
  TV.t += dt;
  renderTV(TV.t);
  rect(0, 0, VW, VH, '#050506');
  ctx.imageSmoothingEnabled = true; ctx.drawImage(tvC, 10, 8, 380, 208); ctx.imageSmoothingEnabled = false;
  for (let y = 8; y < 216; y += 2) rect(10, y, 380, 0.5, 'rgba(0,0,0,0.10)');
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, 100, VW / 2, VH / 2, 230); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); ctx.fillStyle = vg; ctx.fillRect(10, 8, 380, 208);
  ctx.strokeStyle = '#1a1a1e'; ctx.lineWidth = 3; ctx.strokeRect(9, 7, 382, 210);
  if (TV.t > 8.6) { const k = Math.min(1, (TV.t - 8.6) / 1.4), title = 'Kouzelný Štědrý večer';
    ctx.globalAlpha = k; text(title, VW / 2, 166 + (1 - ease(k)) * 6, 18, '#ffe7a0', 'center', true);
    ctx.globalAlpha = Math.min(1, Math.max(0, (TV.t - 9.6) / 1.2)); text('pro Sabrielu', VW / 2, 188, 11, '#e8d8b0', 'center', false); ctx.globalAlpha = 1;
    const sx = 100 + ((TV.t - 8.6) / 2.2) * 200; if (sx < 310) { ctx.globalCompositeOperation = 'lighter'; glow(sx, 160, 10, 'rgba(255,240,190,A)', 0.8); ctx.globalCompositeOperation = 'source-over'; if (Math.random() < 0.5) burst(sx, 160 + rand(-6, 6), 2, ['#fff3b0', '#ffd27a'], 20, 20); } }
  updParticles(dt);
  if (TV.t > 13) endTV();
}

// ---------- he takes her leather coat and hangs it by the door ----------
const coatBusy = () => ['approach', 'lift', 'carry', 'hang', 'back'].includes(coat.stage);
function coatCut(dt) {
  coat.t += dt;
  if (coat.stage === 'approach') { ondra.tx = sab.x + 22; if (Math.abs(ondra.x - ondra.tx) < 1) { coat.stage = 'lift'; coat.t = 0; sab.expr = 'pusa'; ondra.expr = 'usmev'; } }
  else if (coat.stage === 'lift' && coat.t > 1.1) { coat.stage = 'carry'; coat.t = 0; sab.expr = 'smich'; }
  else if (coat.stage === 'carry') { ondra.tx = HOOK_X - 14; if (Math.abs(ondra.x - ondra.tx) < 1) { coat.stage = 'hang'; coat.t = 0; } }
  else if (coat.stage === 'hang' && coat.t > 0.5) { coat.stage = 'back'; coat.t = 0; sfx(330, 0.08, 'triangle', 0.05); }
  else if (coat.stage === 'back') { ondra.tx = sab.x + 46; if (Math.abs(ondra.x - ondra.tx) < 1) { coat.stage = 'off'; say(STORY.welcome2); } }
}
let coatHung = false;
function drawCoatOn(ch, x, y) {      // over her sprite while she wears it / while he slides it off / while he carries it
  if (!IMG.kabat) return;
  if (ch === sab && ['worn', 'approach'].includes(coat.stage)) ctx.drawImage(IMG.kabat, x, y);
  if (ch === sab && coat.stage === 'lift') {
    const k = Math.min(1, coat.t / 1.1), e = k * k * (3 - 2 * k);
    ctx.globalAlpha = 1 - e * 0.35; ctx.drawImage(IMG.kabat, x + e * 16, y + e * 14 - Math.sin(e * Math.PI) * 5); ctx.globalAlpha = 1;   // slides off her shoulders towards him
  }
  if (ch === ondra && ['carry', 'hang'].includes(coat.stage)) { ctx.drawImage(IMG.kabat, 16, 41, 32, 57, x + 2, y + 66, 22, 40); }
  if (ch === ondra && coat.stage === 'hang' && coat.t > 0.3) coatHung = true;
}

// František's smoke: a dozen fine threads rise from the cone, spread under the ceiling and drift through the whole room, half of them towards
// the tree and half towards the sofa. Every thread is a chain of points carried by a slowly turning, divergence-free wind, so it curls like
// real smoke; it is painted into a density grid of one cell per game pixel and dithered down to a few shades, so it stays pixel art.
const SMK = { N: 400, STEP: 0.045, LIFE: 18, W: VW, H: 196, x0: 386, y0: 117, acc: 0, head: 0, n: 0, T: 0, threads: Array.from({ length: 14 }, (_, i) => ({ dir: i % 2 ? 1 : -1, ph: i * 0.085, k: 0.8 + (i % 5) * 0.1 })) };
for (const t of SMK.threads) { t.x = new Float32Array(SMK.N); t.y = new Float32Array(SMK.N); }
SMK.d = new Float32Array(SMK.W * SMK.H); SMK.c = document.createElement('canvas'); SMK.c.width = SMK.W; SMK.c.height = SMK.H; SMK.g = SMK.c.getContext('2d'); SMK.img = SMK.g.createImageData(SMK.W, SMK.H); SMK.px = new Uint32Array(SMK.img.data.buffer);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
function smokeStep(dt) {
  SMK.T += dt; SMK.acc += dt; const { N, STEP, x0, y0, threads } = SMK, t = SMK.T;
  while (SMK.acc >= STEP) { SMK.acc -= STEP; SMK.head = (SMK.head + 1) % N; SMK.n = Math.min(N, SMK.n + 1); threads.forEach((th, i) => { th.x[SMK.head] = x0 + Math.sin(i * 2.4 + t * 3) * 0.7; th.y[SMK.head] = y0; }); }
  for (const th of threads) for (let j = 0; j < SMK.n; j++) {
    const q = (SMK.head - j + N) % N, age = j * STEP + SMK.acc, x = th.x[q], y = th.y[q], a = Math.min(1, age / 4), A = 1.2 + 10 * a, p = th.ph * (0.4 + age * 0.35);
    const s1 = x * 0.041 + t * 0.33 + p, s2 = y * 0.062 - t * 0.27 + p, s3 = x * 0.093 - t * 0.41 + y * 0.055 + p * 1.7;      // wind = curl of (sin s1 sin s2 + 0.4 sin s3)
    const u = Math.sin(s1) * Math.cos(s2) + 0.35 * Math.cos(s3), v = -Math.cos(s1) * Math.sin(s2) * 0.8 - 0.55 * Math.cos(s3), roof = Math.min(1, Math.max(0, (y - 14) / 46));
    th.x[q] = x + (u * A + th.dir * (1 + 27 * a * a) * th.k) * dt; th.y[q] = y + (v * A * (0.35 + 0.65 * roof) - (17 * Math.exp(-age * 0.3) + 1.2) * roof + (y < 20 ? 3 : 0) + 0.5 * a) * dt;
  }
}
function smokePaint() {      // rasterize what the camera sees; the picture is reused by the close-ups
  const { N, STEP, LIFE, W, H, d, threads } = SMK, ox = Math.round(camX); d.fill(0);
  for (const th of threads) for (let j = 1; j < SMK.n; j++) {
    const a = (SMK.head - j + 1 + N) % N, b = (SMK.head - j + N) % N, xa = th.x[a] - ox, xb = th.x[b] - ox; if ((xa < -6 && xb < -6) || (xa > W + 6 && xb > W + 6)) continue;
    const ya = th.y[a], yb = th.y[b], L = Math.hypot(xb - xa, yb - ya); if (L > 16) continue;
    const age = j * STEP, r = 0.75 + age * 0.17, n = Math.max(1, Math.ceil(L / (r * 0.7))), m = 0.95 * Math.min(1, age * 2) * (1 - age / LIFE) / (0.6 + r * 0.55) * Math.min(1, 1.1 / (0.35 + L)) * Math.max(1, L / n);
    for (let k = 0; k < n; k++) { const cx = xa + (xb - xa) * k / n, cy = ya + (yb - ya) * k / n;
      for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(W - 1, cx + r); x++) { const q = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (r * r); if (q > 0) d[y * W + x] += m * q * 0.42; } }
  }
  const px = SMK.px, w = lampK, R = 176 + 62 * w, G = 172 + 54 * w, B = 214 + 8 * w;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const v = d[i]; if (v < 0.03) { px[i] = 0; continue; } const l = Math.min(6, Math.floor((1 - Math.exp(-v * 0.9)) * 6.4 + BAYER[(y & 3) * 4 + ((x + ox) & 3)] * 0.9)); px[i] = l ? (l * 25 << 24) | (B << 16) | (G << 8) | R : 0; }
  SMK.g.putImageData(SMK.img, 0, 0); SMK.ox = ox;
}
function smokeTick(dt) {
  if (!SMK.n) for (let i = 0; i < 400; i++) smokeStep(0.045);      // it has been burning for a while when she comes in
  smokeStep(dt); smokePaint();
}
const smokeOver = a => { ctx.globalAlpha = a; ctx.imageSmoothingEnabled = false; ctx.drawImage(SMK.c, SMK.ox - camX, 0); ctx.globalAlpha = 1; };      // a thinner layer of it passes in front of people

// ---------- the room comes alive: snow behind the glass, flickering flames, twinkling lights, dust in the lamplight ----------
const glassSnow = Array.from({ length: 60 }, () => ({ x: rand(0, 420), y: rand(0, 140), v: rand(10, 22), w: rand(0, 6), s: Math.random() < 0.3 ? 2 : 1 }));
const motes = Array.from({ length: 36 }, (_, i) => ({ L: i % 3, x: rand(-1, 1), y: rand(0, 1), v: rand(0.02, 0.06), w: rand(0, 6) }));
const fgBokeh = Array.from({ length: 9 }, (_, i) => ({ x: i * 120 + rand(-30, 30), y: i % 2 ? rand(4, 22) : rand(196, 222), r: rand(9, 18), c: ['255,200,120', '255,150,120', '255,230,170'][i % 3] }));
function roomProps() {          // things on the table: painted before the light, so the lamp and the candles light them too
  { const px = 292; ctx.fillStyle = '#c8bcae'; ctx.beginPath(); ctx.ellipse(px, 127.6, 12, 2.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#fbf6ee'; ctx.beginPath(); ctx.ellipse(px, 126.8, 12, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    for (const [dx, dy, k] of [[-7, -2, 0], [-2, -3, 1], [3, -2, 2], [7, -3, 0], [0, -6, 2], [-4, -7, 1], [4, -7, 0]]) {      // Ondra's gingerbread collection
      const x = px + dx, y = 126 + dy, c = '#a8622e', e = '#6e3a18';
      if (k === 0) { rect(x - 2, y - 1, 5, 3, e); rect(x - 1, y - 2, 3, 5, e); rect(x - 1, y - 1, 3, 3, c); rect(x, y - 2, 1, 5, c); rect(x - 2, y, 5, 1, c); rect(x, y, 1, 1, '#ffffff'); }        // star
      else if (k === 1) { rect(x - 2, y - 1, 2, 2, c); rect(x + 1, y - 1, 2, 2, c); rect(x - 1, y, 3, 2, c); rect(x, y + 2, 1, 1, e); rect(x - 2, y - 1, 1, 1, '#ffffff'); rect(x + 2, y - 1, 1, 1, '#ffffff'); }   // heart
      else { rect(x - 1, y - 2, 3, 5, c); rect(x - 2, y, 5, 2, c); rect(x - 1, y + 3, 1, 1, e); rect(x + 1, y + 3, 1, 1, e); rect(x, y - 1, 1, 1, '#ffffff'); rect(x - 1, y + 1, 3, 1, '#f4d0d8'); } }    // little man
  }
  ctx.fillStyle = 'rgba(30,12,16,0.45)'; ctx.beginPath(); ctx.ellipse(387, 129, 11, 2, 0, 0, Math.PI * 2); ctx.fill(); ctx.drawImage(IMG.frantisek, 376, 112, 20, 18);      // františek on a brass dish (src/frantisek.py)
}
function roomGlow(dt) {          // everything that shines by itself, painted over the lit room
  const k = lampK, warm = stampGlow('255,200,120'), candle = stampGlow('255,160,74'), white = stampGlow('255,244,214');
  ctx.drawImage(IMG.venku, 0, 0);                              // the blue garden behind the glass
  ctx.save(); ctx.beginPath(); ctx.rect(19, 35, 53, 128); ctx.rect(76, 35, 19, 128);
  for (const [x0, x1] of [[265, 327], [339, 407]]) for (let y = 54; y < 100; y += 6) ctx.rect(x0, y, x1 - x0, 3);
  ctx.clip();
  for (const f of glassSnow) {
    f.y += f.v * dt; f.x += Math.sin(T + f.w) * 4 * dt; if (f.y > 135) { f.y = -4; f.x = rand(0, 420); }
    const wx = f.x < 150 ? 19 + f.x * 0.53 : 262 + (f.x - 150) * 0.54;
    ctx.globalAlpha = 0.8; ctx.fillStyle = '#dfe8ff'; ctx.fillRect(wx, 35 + f.y, f.s * 0.8, f.s * 0.8);
  }
  ctx.restore(); ctx.globalAlpha = 1;
  if (k > 0.01) { ctx.globalAlpha = k; ctx.drawImage(IMG.lampy, 0, 0); ctx.globalAlpha = 1; }
  // the TV plays a crackling fireplace, later the film
  { const x0 = 486, y0 = 76, w = 81, h = 45;
    if (tvShow()) { renderTV(sofa.stage === 'tv' ? TV.t : 12); ctx.imageSmoothingEnabled = true; ctx.drawImage(tvC, x0, y0, w, h); ctx.imageSmoothingEnabled = false; }
    else if (x0 - camX < VW && x0 + w - camX > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip(); ctx.globalAlpha = 0.25 + 0.75 * k;
      const bg = ctx.createLinearGradient(0, y0, 0, y0 + h); bg.addColorStop(0, '#150806'); bg.addColorStop(1, '#4a1a0a'); ctx.fillStyle = bg; ctx.fillRect(x0, y0, w, h);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) rect(x0 + x * 13 - (y % 2) * 6, y0 + y * 8, 12, 7, 'rgba(120,50,30,0.16)');        // bricks behind the fire
      for (let i = 0; i < 34; i++) {
        const fx = x0 + 14 + (i * 37 % 53), ph = T * (2.6 + i % 4 * 0.8) + i * 1.7, fh = (9 + 15 * (0.5 + 0.5 * Math.sin(ph))) * (1.1 - Math.abs(fx - x0 - 40) / 44);
        ctx.fillStyle = ['#d8401a', '#ff7a22', '#ffb040', '#ffe08a'][i % 4]; ctx.globalAlpha = (0.25 + 0.75 * k) * [0.6, 0.6, 0.7, 0.75][i % 4]; const q = [1.15, 0.95, 0.7, 0.42][i % 4];
        ctx.beginPath(); ctx.moveTo(fx - 4 * q, y0 + h - 7); ctx.quadraticCurveTo(fx - 4 * q + Math.sin(ph * 1.3) * 3, y0 + h - 7 - fh * q * 0.6, fx + Math.sin(ph) * 3, y0 + h - 7 - fh * q); ctx.quadraticCurveTo(fx + 4 * q, y0 + h - 7 - fh * q * 0.4, fx + 4 * q, y0 + h - 7); ctx.fill();
      }
      ctx.globalAlpha = 0.25 + 0.75 * k; rect(x0 + 12, y0 + h - 9, 56, 5, '#3a1c10'); rect(x0 + 12, y0 + h - 9, 56, 1, '#c85a24'); rect(x0 + 20, y0 + h - 12, 40, 4, '#4a2412'); rect(x0 + 20, y0 + h - 12, 40, 1, '#ff8a3a'); rect(x0, y0 + h - 4, w, 4, '#1c0e0a');
      for (let i = 0; i < 9; i++) { const q = (T * 0.45 + i / 9) % 1; rect(x0 + 18 + (i * 23) % 46 + Math.sin(q * 9 + i) * 4, y0 + h - 10 - q * 34, 1, 1, q < 0.5 ? '#ffd070' : '#d85a24'); }   // sparks
      ctx.restore();
    } }
  additive(() => {
    ROOM.fairy.forEach(([x, y], i) => { const a = 0.45 + 0.55 * Math.sin(T * 1.9 + i * 1.9) ** 2; stamp(warm, x, y + 2, 6, 0.7 * a); });
    ROOM.bulbs.forEach(([x, y], i) => { const a = 0.55 + 0.45 * Math.sin(T * (0.9 + (i % 5) * 0.23) + i * 2.4); stamp(warm, x, y, 7, 0.55 * a); stamp(white, x, y, 2.4, a); });
    ROOM.flames.forEach(([x, y], i) => { const fl = 0.8 + 0.2 * Math.sin(T * 13 + i * 2.1) * Math.sin(T * 7.3 + i); stamp(candle, x, y, 12 * fl, 0.3 * (0.6 + 0.4 * k)); });
    ROOM.village.forEach(([x, y], i) => stamp(candle, x, y, 9, k * (0.3 + 0.16 * Math.sin(T * 9 + i * 3) * Math.sin(T * 3.1 + i))));
    stamp(white, ROOM.star[0], ROOM.star[1], 28, 0.4 + 0.05 * Math.sin(T * 1.7));
    stamp(warm, 178, 100, 100, 0.12 + 0.03 * Math.sin(T * 1.1));
    // shafts of light: the pendant over the table, the floor lamp up to the ceiling and down
    for (const [x, y0, y1, w0, w1, a] of [[336, 92, 128, 17, 44, 0.09], [599, 62, 170, 15, 62, 0.07], [599, 40, 0, 10, 34, 0.13], [690, 131, 170, 4, 24, 0.12]]) for (const q of [1, 0.72, 0.44]) {
      const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(255,206,138,${a * k * 0.55})`); g.addColorStop(1, 'rgba(255,206,138,0)'); ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w0 * q, y0); ctx.lineTo(x + w0 * q, y0); ctx.lineTo(x + w1 * q, y1); ctx.lineTo(x - w1 * q, y1); ctx.fill(); }
    // reflections in the varnished floor
    ctx.save(); ctx.scale(1, 0.16); stamp(warm, 178, 188 / 0.16, 74, 0.2); stamp(warm, 336, 190 / 0.16, 60, 0.12 * k); stamp(stampGlow(tvShow() ? '110,145,255' : '255,130,60'), 526, 182 / 0.16, 66, tvShow() ? 0.26 : 0.18 * k); stamp(stampGlow('110,140,240'), 62, 184 / 0.16, 60, 0.2); ctx.restore();
  });
  ROOM.flames.forEach(([x, y], i) => { const fl = Math.sin(T * 12 + i * 2.1) * 0.5; ctx.fillStyle = '#ffa63e'; ctx.fillRect(x - 0.5 + fl * 0.4, y - 1.5, 2, 3.5); ctx.fillStyle = '#fff6cc'; ctx.fillRect(x + fl * 0.3, y - 0.5 + fl * 0.3, 1, 2); });
  // the smoking František: a breathing ember and its smoke
  { const fx = 386, e = 0.6 + 0.25 * Math.sin(T * 2.1) + 0.15 * Math.sin(T * 5.3); ctx.globalAlpha = e; rect(fx - 1.5, 117.5, 3, 0.5, '#ffb04a'); rect(fx - 1, 118, 2, 0.5, '#fff0b0'); ctx.globalAlpha = 1; additive(() => { stamp(candle, fx, 118, 15, 0.5 * e); stamp(warm, fx, 118, 5, 0.7 * e); });
    smokeTick(dt); ctx.globalAlpha = 0.45 + 0.35 * k; ctx.drawImage(SMK.c, SMK.ox, 0); ctx.globalAlpha = 1; }
  for (const m of motes) {          // dust drifting in the lamplight
    const [lx, ly, h, w] = [[336, 96, 50, 30], [599, 66, 100, 45], [690, 134, 40, 22]][m.L];
    m.y += m.v * dt; if (m.y > 1) { m.y = 0; m.x = rand(-1, 1); }
    ctx.globalAlpha = 0.6 * k * Math.sin(m.y * Math.PI); ctx.fillStyle = '#fff0c8'; ctx.fillRect(lx + m.x * w * (0.3 + m.y) + Math.sin(T * 0.7 + m.w) * 3, ly + m.y * h, 0.8, 0.8);
  }
  ctx.globalAlpha = 1;
}
// the lit room without people; also rendered small and out of focus behind the close-ups. Draws in world coordinates, shifted by camX.
function drawRoomBase(dt) {
  lampK += ((sparkLit ? 0 : 1) - lampK) * Math.min(1, dt * 1.6);
  lightNow = roomLights();
  ctx.save(); ctx.translate(-camX, 0);
  ctx.drawImage(IMG.room, 0, 0);
  roomProps(); drawTreeDecor(0);
  if (coatHung) ctx.drawImage(IMG.kabat, 16, 41, 32, 57, HOOK_X - 12, HOOK_Y - 2, 24, 43);
  rect(HOOK_X - 2, HOOK_Y - 3, 4, 2, '#8a6a4a'); rect(HOOK_X - 2, HOOK_Y - 3, 4, 1, '#d8b080');
  ctx.restore();
  const k = lampK, tv = tvShow() ? 1 : 0;
  buildLight([28 + 50 * k + 6 * tv, 27 + 48 * k + 10 * tv, 54 + 44 * k + 26 * tv], lightNow, camX); multiplyLight();
  ctx.save(); ctx.translate(-camX, 0); roomGlow(dt); drawTreeGlow(); ctx.restore();
}
function roomForeground() {
  // out-of-focus lights in front of the camera, moving faster than the room: depth
  additive(() => { for (const b of fgBokeh) { const x = ((b.x - camX * 1.5) % 1080 + 1080) % 1080 - 140; stamp(stampDisc(b.c), x, b.y + Math.sin(T * 0.4 + b.x) * 2, b.r * 1.15, 0.12 + 0.04 * Math.sin(T + b.x)); } });
}
function drawRoom(dt) {
  const goal = clamp(sab.x - VW / 2, 0, ROOM_W - VW);
  camX = Math.abs(goal - camX) > 260 ? goal : camX + (goal - camX) * (1 - Math.exp(-dt * 4.5)); camX = snapPx(camX);
  drawRoomBase(dt);
  ctx.save(); ctx.translate(-camX, 0);
  drawChar(ondra, FLOOR_Y - 3); drawChar(sab, FLOOR_Y);          // Ondra a step behind
  owlTick(dt); drawOwlRoom(0); updParticles(dt);
  ctx.restore(); smokeOver(0.4);
  roomForeground();
  const sp = SPOTS[activeSpot()];
  if (sp && !dialog && scene === 'room' && !sofa.stage && !spark.stage && !RET.stage && !coatBusy()) {      // where to go next: a floating golden marker
    const off = sp.x - camX, bx = clamp(off, 46, VW - 46), by = 12 + Math.sin(T * 3) * 2; ctx.font = '12px Hra, sans-serif'; const w = ctx.measureText(sp.label).width + 14;
    ctx.globalAlpha = 0.85; rect(bx - w / 2, by - 3, w, 15, '#04302a'); ctx.globalAlpha = 1; rect(bx - w / 2 + 1, by - 4, w - 2, 1, '#ecdfc2'); rect(bx - w / 2 + 1, by + 12, w - 2, 1, '#a4664a');
    text(sp.label, bx, by - 0.5, 10, '#fbf0d8', 'center');
    if (Math.abs(off - bx) < 1) for (let i = 0; i < 4; i++) rect(bx - 3 + i, by + 14 + i, 7 - i * 2, 1, '#ffd87a'); else { const d = Math.sign(off - bx); for (let i = 0; i < 4; i++) rect(bx + d * (w / 2 + 5 + i), by + 1 + i, 1, 7 - i * 2, '#ffd87a'); }
  }
}

// ---------- story ----------
const D = (who, t, e, look) => ({ who, t, e, look });
const STORY = {
  welcome: [
    D('ondra', 'Lásko! Konečně jsi tady. Pojď dál, venku mrzne.', 'smich'),
    D('sabriela', 'Ahoj lásko! Brr, ta zima...', 'usmev'),
    D('ondra', 'Počkej, ten kabát ti vezmu.', 'usmev'),
  ],
  welcome2: [
    D('sabriela', 'Děkuju, lásko. Tady to ale krásně voní...', 'usmev'),
    D('ondra', 'To jsou moje perníčky. Peču je každý rok a pak je celé večery zdobím.', 'smich'),
    D('ondra', 'A pro svoje nejdůležitější lidi dělám vždycky unikátní kolekci. Tahle je jenom tvoje.', 'usmev'),
    D('sabriela', 'Já vím, lásko. Já o nich vím úplně všechno.', 'usmev'),
    D('ondra', 'Jak to, že všechno?', 'prekvapeni'),
    D('sabriela', 'Protože už mám dva unikátní schované.', 'smich'),
    D('ondra', 'No jasně. Tak to budeš mít brzo celou sbírku.', 'smich'),
    D('sabriela', 'Ty jsi neskutečný...', 'pusa'),
    Object.assign(D('sabriela', 'A ještě tu voní... františek?', 'prekvapeni'), { w: 1 }),
    D('ondra', 'Samozřejmě. Bez františka by to nebyly Vánoce.', 'smich'),
    D('ondra', 'Vím, že letos nemůžeme být spolu doopravdy. Tak jsem nám Štědrý večer postavil aspoň tady.', 'neutral'),
    D('ondra', 'Stromeček svítí, ale ještě je holý. Ozdobíš ho se mnou?', 'usmev'),
  ],
  treeDone: [
    D('sabriela', 'Hotovo! Je nádherný.', 'smich'),
    D('ondra', 'Je. Ale ty jsi tu stejně to nejhezčí, lásko.', 'usmev'),
    D('ondra', 'A ty prskavky si necháme na později. Pojď ke stolu, večeře je hotová.', 'usmev'),
  ],
  dinner: [
    D('ondra', 'Tak, lásko. Štědrovečerní večeře. Ale musím se ti k něčemu přiznat.', 'neutral'),
    D('sabriela', 'K čemu?', 'prekvapeni'),
    D('ondra', 'Kapra jsem nekoupil. Ani jeden z nás ho stejně moc nemusí.', 'smich'),
    D('sabriela', 'To je pravda. Ty kosti... brr.', 'zamracena'),
    D('ondra', 'Ty nejíš asi milion věcí. Já taky asi milion věcí.', 'smich'),
    D('sabriela', 'A oba přesně víme kterých.', 'smich'),
    D('ondra', 'Takže jsem to celé propočítal a vyšlo mi, že nejbezpečnější bude světlá ryba. Bez kostí, s citronem.', 'usmev'),
    D('sabriela', 'Nejbezpečnější večeře v dějinách Vánoc.', 'smich'),
    D('ondra', 'A k tomu bramborový salát.', 'usmev'),
    D('ondra', 'Ten můj je mimochodem stejně nejlepší. Jen abys věděla.', 'smich'),
    D('sabriela', 'No jo, no jo. Tvůj salát je nejlepší.', 'zamracena'),
    D('sabriela', '...je fakt nejlepší.', 'smich'),
    D('ondra', 'Na nás, lásko. Ať jsme příští Vánoce spolu doopravdy.', 'usmev'),
    D('sabriela', 'Na nás.', 'pusa'),
    D('ondra', 'A teď lodičky ze skořápek. Ta tvoje musí doplout k té mojí.', 'usmev'),
  ],
  boatsDone: [
    D('ondra', 'Vidíš? Naše lodičky drží spolu. Prý to znamená, že spolu zůstaneme.', 'usmev'),
    D('sabriela', 'Tak to je dobře.', 'pusa'),
    D('ondra', 'Hele, venku začalo chumelit. Takové ty obří vločky. Pojď ven!', 'prekvapeni'),
  ],
  outside: [D('ondra', 'Běž si to užít, lásko. Zkus chytat ty obří vločky do pusy, já se dívám z okna.', 'usmev')],
  dark: [
    D('sabriela', 'Lásko? Kde jsi? Je tu úplná tma.', 'neutral'),
    D('ondra', 'Počkej... teď.', 'neutral'),
  ],
  sparks: [
    Object.assign(D('sabriela', 'Prskavky!', 'prekvapeni'), { w: 1 }),
    D('sabriela', 'To je nádhera, lásko.', 'pusa'),
    D('sabriela', 'A viděl jsi tu kometu? A ten zvoneček!', 'prekvapeni'),
    D('ondra', 'To byl asi Ježíšek.', 'smich'),
    D('ondra', 'Jsi celá od sněhu, lásko. Pojď ke mně, ohřeješ se.', 'usmev'),
    D('ondra', 'Podíváme se, dokud nedohoří.', 'usmev'),
  ],
  burnt: [
    D('sabriela', 'Lásko! Spadla!', 'prekvapeni'),
    D('ondra', 'Okej. To se někdy stává.', 'neutral'),
    D('ondra', 'Ale podlaha bude mít vzpomínku. Stejně jako my. Nadosmrti.', 'usmev'),
    D('sabriela', 'Ty jsi blázen. Můj blázen.', 'smich'),
    D('ondra', 'Pojď, sedneme si na gauč. Ještě něco pro tebe mám.', 'usmev'),
  ],
  satekIntro: [
    D('ondra', 'Ještě než si sedneme, lásko. Chci navázat na jednu taťkovu tradici.', 'neutral'),
    D('ondra', 'U nich na Jablunkovsku se na Štědrý večer dával do šátku chleba, brambora a penízek.', 'usmev'),
    D('sabriela', 'A proč?', 'prekvapeni'),
    D('ondra', 'Aby chleba, úrody a peněz bylo celý rok dost. Taťka to tak dělá každé Vánoce a já v tom chci pokračovat. S tebou.', 'usmev'),
    D('ondra', 'Pomůžeš mi? Přidáme i jablko a ořechy, pro zdraví.', 'usmev'),
  ],
  satekDone: [
    D('ondra', 'Hotovo. Taťka by to schválil.', 'smich'),
    D('sabriela', 'Tak ať je toho všeho celý rok dost. Pro nás oba.', 'pusa'),
    D('ondra', 'A teď večeře.', 'usmev'),
  ],
  sofa: [
    D('sabriela', 'Co to pouštíš?', 'prekvapeni'),
    D('ondra', 'Hogwarts Legacy. Aspoň to intro, ať je to kouzelné.', 'smich'),
    D('sabriela', 'Lásko! Ty přesně víš, jak na mě.', 'smich'),
  ],
  letterGive: [
    D('ondra', 'Lásko... a ještě tohle.', 'neutral'),
    D('ondra', 'Tahle hra je můj dárek. Postavil jsem ji, protože jsem s tebou chtěl strávit Štědrý večer. Aspoň takhle.', 'usmev'),
    D('ondra', 'A napsal jsem ti dopis. Jenže ten ti musí doručit někdo jiný...', 'usmev'),
  ],
  owl: [
    D('sabriela', 'Sova?! Lásko... ona ti sedí na hlavě.', 'prekvapeni'),
    D('ondra', 'Já vím. Dělám, že to tak má být.', 'usmev'),
    D('ondra', 'Sněžná, jak jinak. Pečeť je jen pro tebe.', 'usmev'),
    D('sabriela', 'Já snad budu brečet.', 'placka'),
    D('ondra', 'Nebo jo, ale jen trošku a jenom štěstím. Otevři ho.', 'usmev'),
  ],
};
const LETTER = [      // [text, size, step to the next line, pause before it in seconds, letters per second]
  ['Mělo by tady být nějaké velké', 11.5, 15, 0.6, 24],
  ['emoční potvrzení.', 11.5, 22, 0, 24],
  ['Ale, Sabrielo,', 11.5, 15, 1.6, 18],
  ['podle mě jsi těmito pár minutami,', 11.5, 15, 0.5, 24],
  ['které jsi se mnou zažila aspoň na dálku,', 11.5, 15, 0, 24],
  ['zažila všechno, co jsem ti chtěl říct,', 11.5, 15, 0.3, 24],
  ['a všechno to, co jsi chtěla číst.', 11.5, 22, 0.2, 24],
  ['Takže jen:', 11.5, 15, 1.6, 14],
  ['Děkuji za to, že jsi.', 19, 22, 1.2, 9],
  ['Ondra', 13, 0, 1.4, 9],
];
{ let t = 0; for (const l of LETTER) { t += l[3]; l.at = t; t += l[0].length / l[4]; } LETTER.end = t; }

function interact(spot) {
  if (spot !== activeSpot()) {
    const hint = { tree: 'Stromeček už je krásný.', table: 'Ke stolu půjdeme po zdobení.', door: 'Ven půjdeme později.', sofa: 'Na gauč si sedneme až nakonec.' }[spot];
    say([D('ondra', hint || 'Tam ještě ne.', 'usmev')], null, false); return;
  }
  if (spot === 'tree') startTree();
  if (spot === 'table') say(STORY.satekIntro, startSatek);
  if (spot === 'door') say(STORY.outside, startSnow);
  if (spot === 'sofa') { sofa.stage = 'walk'; }
}

// ---------- prologue on green cloth: a crowd of piano hammers hurries past; then time stops, and the last two lean together into a heart ----------
const PROLOG = [['V Rýmařově je plno.', 'Rodina, lidi, potkávání.'], ['Tady je ticho.'], ['A pár minut Vánoc', 'jen pro nás dva.']];
const PRO = { page: 0, t: 0, out: 0, speed: 1, clock: 0, calm: 0 };
const CROWD = [[146, 0.95, 24], [172, 1.25, 19], [202, 1.65, 13]].flatMap(([y, m, n], row) => Array.from({ length: n }, (_, i) => ({ row, m, x: i * (VW + 80) / n + rand(-9, 9), y: y + rand(-9, 7), v: rand(11, 26) * (i % 2 ? 1 : -1) * m, w: rand(0, 6), c: (i + row) % 2 })));
const PL = { cloth: null, c: document.createElement('canvas'), sh: document.createElement('canvas') };
for (const c of [PL.c, PL.sh]) { c.width = VW; c.height = VH; } PL.x = PL.c.getContext('2d', { willReadFrequently: true });
const FLAKES = Array.from({ length: 90 }, () => ({ x: rand(0, VW), y: rand(0, VH), z: rand(0.4, 1.6), w: rand(0, 6) }));
const proLen = p => 0.5 + PROLOG[p].length * 1.3;
function prologTap() { if (PRO.out || PRO.t < 1.2) return; if (PRO.t < proLen(PRO.page)) { PRO.t = proLen(PRO.page); return; } PRO.out = 0.001; }
function drawProlog(dt) {
  PRO.t += dt; const want = [1, 0, 0][PRO.page]; PRO.speed += (want - PRO.speed) * (1 - Math.exp(-dt * 1.6)); PRO.clock += dt * PRO.speed; PRO.calm += ((PRO.page === 0 ? 0 : PRO.page === 1 ? 0.62 : 1) - PRO.calm) * (1 - Math.exp(-dt * 1.1));
  if (PRO.out) { PRO.out += dt / 0.9; if (PRO.out >= 1) { PRO.out = 0; PRO.t = 0; if (++PRO.page >= PROLOG.length) { PRO.page = PROLOG.length - 1; PRO.t = 99; PRO.out = 0.999; scene = 'intro'; } } }
  const near = PRO.page === 2 ? ease(Math.min(1, PRO.t / 4)) : 0, two = PRO.calm, q = PL.x;
  if (!PL.cloth) PL.cloth = KLAVIR.latka(VW, VH);
  q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, VW, VH);
  // people are hammers with felt heads: they pass, nod to each other, and sink away when it goes quiet
  const span = VW + 80; for (const c of CROWD) c.sx = ((c.x + c.v * PRO.clock) % span + span) % span - 40;
  for (const c of CROWD) {
    const down = Math.max(0, two * 1.7 - c.row * 0.12) ** 2 * 100; if (c.y + down > VH + 26) continue;
    let nod = 0; for (const o of CROWD) if (o.row === c.row && o.v * c.v < 0) { const d = o.sx - c.sx, k = 1 - Math.abs(d) / (24 * c.m); if (k > 0) nod += Math.sign(d) * k * 0.2; }
    const y = c.y + down - Math.abs(Math.sin(PRO.clock * 4.2 + c.w)) * 3 * c.m, len = (VH + 24 - c.y) / c.m;
    q.setTransform(c.m, 0, 0, c.m, c.sx, y); q.rotate(Math.sign(c.v) * 0.05 + clamp(nod, -0.24, 0.24)); q.translate(0, len); KLAVIR.dil(q, 'kladivko', len, c.c);
  }
  // the two of them: side by side first, then their felt heads lean out and the points meet
  if (two > 0.02) {
    const beat = near > 0.95 ? Math.max(0, Math.sin(T * 5.2)) ** 6 * 0.05 : 0, m = 3.5 * (1 + beat), up = (1 - ease(Math.min(1, two * 1.6))) * 130;
    for (const s of [-1, 1]) { q.setTransform(m, 0, 0, m, VW / 2 + s * (62 - near * 59.5), 184 - near * 8 + up + Math.sin(T * 0.8 + s * 2) * 1.5 * (1 - near)); q.rotate(s * (0.03 + near * 0.46)); q.translate(0, 30); KLAVIR.dil(q, 'kladivko', 34, s < 0 ? 1 : 0); }
  }
  KLAVIR.pixely(q);
  const z = PL.sh.getContext('2d'); z.globalCompositeOperation = 'copy'; z.drawImage(PL.c, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = '#001a17'; z.fillRect(0, 0, VW, VH);
  ctx.drawImage(PL.cloth, 0, 0, VW, VH); ctx.globalAlpha = 0.45; ctx.drawImage(PL.sh, 3, 4, VW, VH); ctx.globalAlpha = 1; ctx.drawImage(PL.c, 0, 0, VW, VH);
  ctx.fillStyle = '#f6efdd'; for (const f of FLAKES) { const y = (f.y + PRO.clock * 26 * f.z) % (VH + 8) - 4, x = f.x + Math.sin(PRO.clock * 0.9 + f.w) * 7 * f.z; ctx.globalAlpha = 0.2 + 0.3 * Math.min(1, f.z); const k = f.z > 1.1 ? 2 : 1; ctx.fillRect(Math.round(x), Math.round(y), k, k); } ctx.globalAlpha = 1;      // on the second page the snow hangs still in the air
  const lines = PROLOG[PRO.page], y0 = 74 - lines.length * 11, gone = PRO.out ? Math.min(1, PRO.out) : 0;
  lines.forEach((l, i) => { const a = clamp((PRO.t - 0.5 - i * 1.3) / 1.2, 0, 1) * (1 - gone); if (a <= 0) return; const yy = y0 + i * 23 + (1 - ease(a)) * 3; ctx.globalAlpha = a * 0.6; text(l, VW / 2 + 1.5, yy + 1.5, 18.75, '#001a17', 'center', true); ctx.globalAlpha = a; text(l, VW / 2, yy, 18.75, '#fbf4e2', 'center', true); }); ctx.globalAlpha = 1;
  if (!gone && PRO.t > proLen(PRO.page) + 1) drawHint('Ťukni', 208, (0.45 + 0.25 * Math.sin(T * 2.4)) * Math.min(1, PRO.t - proLen(PRO.page) - 1));
}

// ---------- intro: unwrap the gift ----------
// pull the ribbon to untie the bow, tear the paper with a finger, shake the box until the lid pops
const BOX = { x: 130, y: 104, w: 140, h: 96 };
const intro = { stage: 0, pull: [0, 0], drag: null, bow: 1, ribbons: [], wob: 0, wobV: 0, sq: 0, shakes: 0, leak: 0, lidY: 0, lidHop: 0,
  lid: null, flash: 0, title: 0, react: 'prekvapeni', say: 'Dárek? Pro mě?', sayT: 2.5, removed: 0, chunks: [], last: null, ripT: 0, zoom: 1, shake: 0 };
let paperC = null, paperX = null, paperD = null, noiseBuf = null;
const PAPER_TOTAL = BOX.w * BOX.h;
function makePaper() {
  paperC = document.createElement('canvas'); paperC.width = BOX.w; paperC.height = BOX.h; paperX = paperC.getContext('2d');
  paperD = paperX.createImageData(BOX.w, BOX.h);
  const P = paperD.data;
  for (let y = 0; y < BOX.h; y++) for (let x = 0; x < BOX.w; x++) {
    let c = [16, 98, 82];
    if (x > BOX.w - 12) c = [10, 72, 61];                                    // the side in shadow
    if (y < 3) c = [44, 140, 116];
    if ((x + y) % 70 < 7 && x < BOX.w - 12) c = [c[0] + 22, c[1] + 18, c[2] + 18];   // a soft sheen
    const row = Math.floor(y / 10), dx = (x + (row % 2) * 6) % 12;
    if (y % 10 < 2 && dx < 2) c = [246, 234, 208];                            // cream dots
    if (y % 10 === 5 && dx === 7) c = [214, 78, 56];                         // tiny red ones
    const i = (y * BOX.w + x) * 4; P[i] = c[0]; P[i + 1] = c[1]; P[i + 2] = c[2]; P[i + 3] = 255;
  }
  paperX.putImageData(paperD, 0, 0);
}
let ripVoice = null;
function ripSound() {
  if (!AC) return;
  if (!ripVoice) {
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = last * (0.6 + 0.4 * Math.random()); }   // soft, papery noise
    const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 0.5; g.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(AC.destination); s.start(); ripVoice = { g, f };
  }
  const t = AC.currentTime;
  ripVoice.f.frequency.setTargetAtTime(rand(1100, 1900), t, 0.05);
  ripVoice.g.gain.cancelScheduledValues(t); ripVoice.g.gain.setTargetAtTime(0.09, t, 0.03); ripVoice.g.gain.setTargetAtTime(0, t + 0.12, 0.08);
}
function whoosh() {          // a long airy swell that peaks as the comet passes overhead
  if (!AC) return;
  const t = AC.currentTime, len = 4, buf = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2400, t + 2.2); f.frequency.exponentialRampToValueAtTime(400, t + 3.8);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 2.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.9);
  s.connect(f); f.connect(g); g.connect(AC.destination); s.start(t); s.stop(t + len);
}
function whooshChime() {     // a sparkling glissando of high pings
  if (!AC) return;
  ['A5', 'C6', 'E6', 'G6', 'A6', 'C7', 'E7'].forEach((n, i) => { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * 0.06; o.type = 'sine'; o.frequency.value = NOTE(n);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 1.3); });
}
function bell(delay = 0) {
  if (!AC) return;
  const t = AC.currentTime + delay;
  for (const [m, v] of [[1, 0.12], [2.76, 0.05], [5.4, 0.03]]) {
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = 1320 * m;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 1.2); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 1.3);
  }
}
function hexA(h) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},A)`; }
function react(expr, line, t = 2.2) { intro.react = expr; intro.say = line; intro.sayT = t; intro.sayAge = 0; }
function carve(cx, cy, r, dirx, diry) {
  const P = paperD.data; let got = 0;
  const x0 = Math.max(0, Math.floor(cx - r - 3)), x1 = Math.min(BOX.w - 1, Math.ceil(cx + r + 3));
  const y0 = Math.max(0, Math.floor(cy - r - 3)), y1 = Math.min(BOX.h - 1, Math.ceil(cy + r + 3));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const a = Math.atan2(y - cy, x - cx), rr = r * (0.75 + 0.35 * Math.sin(a * 5 + cx) + 0.15 * Math.sin(a * 13 + cy));   // jagged rip
    const i = (y * BOX.w + x) * 4;
    if (Math.hypot(x - cx, y - cy) < rr && P[i + 3]) { P[i + 3] = 0; got++; }
  }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {          // white torn edges (paper underside)
    const i = (y * BOX.w + x) * 4; if (!P[i + 3]) continue;
    let edge = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < BOX.w && yy < BOX.h && !P[((yy * BOX.w + xx) * 4) + 3]) edge = true; }
    if (edge) { P[i] = 246; P[i + 1] = 236; P[i + 2] = 228; }
  }
  if (got) {
    intro.removed += got; paperX.putImageData(paperD, 0, 0);
    const n = Math.min(3, 1 + Math.floor(got / 40));
    for (let k = 0; k < n; k++) intro.chunks.push({ x: BOX.x + cx, y: BOX.y + cy, vx: dirx * rand(80, 200) + rand(-60, 60), vy: diry * rand(60, 160) - rand(60, 160),
      r: rand(0, 6), vr: rand(-10, 10), s: rand(4, 9), white: Math.random() < 0.25 });
    intro.wobV += rand(-0.6, 0.6);
    if (T - intro.ripT > 0.05) { ripSound(); intro.ripT = T; }
  }
}
function drawBg(dt) {
  // the gift lies on a table in the very room she is about to enter; for now it is only a blur of lights
  RECT_SNAP = true; ctx.save(); ctx.translate(VW / 2, VH / 2); ctx.scale(1.06, 1.06); ctx.translate(-VW / 2, -VH / 2);
  try { backdrop(70 + Math.sin(T * 0.12) * 5, 4, 236, dt, 1.2); } finally { RECT_SNAP = false; } ctx.restore();
  { const g = ctx.createRadialGradient(200, 150, 40, 200, 130, 260); g.addColorStop(0, 'rgba(26,12,28,0.42)'); g.addColorStop(1, 'rgba(12,6,20,0.8)'); ctx.fillStyle = g; ctx.fillRect(-10, -10, VW + 20, VH + 20); }
  // a garland of lights sagging across the top, swaying, bulbs twinkling in a running wave
  { const sway = Math.sin(T * 0.9) * 3, cols = ['255,112,88', '255,224,160', '112,226,170', '255,236,200', '255,150,96'], sag = x => 8 + Math.sin(((x + 10) / (VW + 20)) * Math.PI) * 18;
    ctx.strokeStyle = '#16241a'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let x = -10; x <= VW + 10; x += 4) ctx.lineTo(x + sway * Math.sin(x / VW * Math.PI), sag(x) + Math.sin(x / 40 + T) * 0.6); ctx.stroke();
    for (let i = 0; i < 18; i++) { const x = 4 + i * 22.5, y = sag(x) + 3, bx = x + sway * Math.sin(x / VW * Math.PI), on = 0.55 + 0.45 * Math.sin(T * 3 - i * 0.7), c = cols[i % 5];
      additive(() => { stamp(stampGlow(c), bx, y + 2, 17, 0.55 * on); stamp(stampDisc(c), bx, y + 2, 7, 0.16 * on); });
      rect(bx - 1, y - 1, 2, 1, '#2a3a2a'); ctx.globalAlpha = 0.5 + 0.5 * on; ctx.fillStyle = `rgb(${c})`; ctx.beginPath(); ctx.ellipse(bx, y + 2, 1.6, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = on; rect(bx - 0.6, y + 1, 0.8, 1.2, '#ffffff'); ctx.globalAlpha = 1; } }
  // the table top: boards, grain, a soft edge, and the candle lying on it as a warm pool
  { const g = ctx.createLinearGradient(0, 192, 0, VH + 10); g.addColorStop(0, '#6e4428'); g.addColorStop(0.12, '#54331f'); g.addColorStop(1, '#24140e'); ctx.fillStyle = g; ctx.fillRect(-20, 192, VW + 40, 50); rect(-20, 192, VW + 40, 1, '#a8703f');
    for (let i = 0; i < 4; i++) rect(-20, 198 + i * i * 2.4 + i * 3, VW + 40, 0.7, 'rgba(20,8,6,0.5)'); for (let i = 0; i < 46; i++) rect((i * 83) % VW, 195 + (i * 11) % 34, 12 + i % 13, 0.6, i % 2 ? 'rgba(20,8,6,0.28)' : 'rgba(255,190,120,0.07)'); }
  { const fx = 352, fl = Math.sin(T * 13) * 0.6 + Math.sin(T * 7.3) * 0.8;
    additive(() => { ctx.save(); ctx.scale(1, 0.16); stamp(stampGlow('255,166,86'), fx - 20, 202 / 0.16, 150, 0.42 + fl * 0.02); ctx.restore(); });
    ctx.fillStyle = 'rgba(14,6,6,0.5)'; ctx.beginPath(); ctx.ellipse(fx, 198, 14, 3, 0, 0, Math.PI * 2); ctx.fill(); rect(fx - 9, 194, 18, 3, '#a07c38'); rect(fx - 9, 194, 18, 1, '#f0cc80');
    const w = ctx.createLinearGradient(0, 172, 0, 196); w.addColorStop(0, '#ffe6b8'); w.addColorStop(0.5, '#e6c39c'); w.addColorStop(1, '#a88268'); ctx.fillStyle = w; ctx.fillRect(fx - 6, 172, 12, 22); rect(fx + 3, 173, 3, 21, 'rgba(90,50,50,0.28)'); rect(fx - 6, 172, 12, 1.4, '#fff6dc'); rect(fx, 168, 1, 4, '#3a2a20'); rect(fx - 5, 173, 1.4, 7, '#fff0cc');
    candleFlame(fx, 169, fl, 1.35, 0.8); }
}
function drawGift(dt) {
  if (!paperC) makePaper();
  // springs: wobble, squash, lid hop, zoom, screen shake
  intro.wobV += (-intro.wob * 60 - intro.wobV * 6) * dt; intro.wob += intro.wobV * dt;
  intro.sq += (-intro.sq * 14) * dt; intro.lidHop = Math.max(0, intro.lidHop - dt * 40); intro.shake = Math.max(0, intro.shake - dt * 2);
  intro.zoom += ((1 + intro.stage * 0.04) - intro.zoom) * dt * 2;
  ctx.save();
  if (intro.shake) ctx.translate(rand(-3, 3) * intro.shake, rand(-3, 3) * intro.shake);
  ctx.translate(VW / 2, 150); ctx.scale(intro.zoom, intro.zoom); ctx.translate(-VW / 2, -150);
  ctx.translate(Math.sin(T * 0.23) * 2.5, Math.sin(T * 0.31) * 1.2);                       // slow handheld drift
  drawBg(dt);
  // idle: the box breathes and, before it is opened, hops on its own now and then as if something inside wants out
  const hp = (T % 3.2) / 0.42, hop = intro.stage !== 1 && intro.stage < 3 && hp < 1 && !intro.drag ? Math.sin(hp * Math.PI) * (intro.stage === 2 ? 6 : 3.5) : 0;
  if (hop > 0 && hp > 0.92 && !intro.landed) { intro.landed = true; intro.sq = 0.07; sfx(140, 0.05, 'square', 0.03); } if (hp > 1) intro.landed = false;
  const breathe = intro.stage < 3 ? Math.sin(T * 2.4) * 0.012 : 0;
  const bx = BOX.x, by = BOX.y, bw = BOX.w, bh = BOX.h, cx = bx + bw / 2, bottom = by + bh;
  // soft shadow under the box
  ctx.globalAlpha = 0.45 * (1 - hop / 12); ctx.fillStyle = '#120a08'; ctx.beginPath(); ctx.ellipse(cx, bottom + 2, bw * 0.62 * (1 + intro.sq) * (1 - hop / 30), 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(cx, bottom - hop); ctx.rotate(intro.wob * 0.05 + (hop ? Math.sin(T * 19) * 0.015 : 0)); ctx.scale(1 + intro.sq - breathe, 1 - intro.sq + breathe); ctx.translate(-cx, -bottom);
  // the cardboard box under the paper, with a note
  rect(bx, by, bw, bh, '#b88a58'); rect(bx, by, bw, 3, '#d4a874'); rect(bx + bw - 12, by, 12, bh, '#9a7048');
  for (let y = by + 10; y < bottom; y += 14) rect(bx + 4, y, bw - 20, 1, '#a87c4c');
  { const q = textQueue; textQueue = null; text('Pro lásku ♥', cx - 6, by + 38, 15, '#5a2a20', 'center', true); textQueue = q; }
  ctx.drawImage(paperC, bx, by);
  // ribbon on the box (until untied)
  if (intro.stage === 0) { rect(bx, by + bh / 2 - 5, bw, 10, '#f3e8cf'); rect(bx, by + bh / 2 - 2, bw, 4, '#c8402f'); rect(cx - 5, by, 10, bh, '#f3e8cf'); rect(cx - 2, by, 4, bh, '#c8402f'); }
  // light leaking from the seam while it is being shaken
  if (intro.stage === 2 && intro.leak > 0) {
    ctx.globalAlpha = Math.min(0.9, intro.leak); rect(bx - 2, by - 2 - intro.lidHop, bw + 4, 3 + intro.lidHop, '#fff3c0'); ctx.globalAlpha = 1;
    if (Math.random() < intro.leak * 0.6) burst(bx + rand(0, bw), by - 2, 1, ['#ffe680', '#ffffff'], 40, -10);
  }
  // lid
  if (!intro.lid) {
    const ly = by - 16 - intro.lidHop - (intro.stage === 2 ? Math.max(0, Math.sin(T * 9)) * intro.leak * 2 : 0);
    rect(bx - 6, ly, bw + 12, 18, intro.stage === 0 ? '#12695a' : (intro.removed / PAPER_TOTAL > 0.85 ? '#c69a64' : '#12695a'));
    rect(bx - 6, ly, bw + 12, 3, intro.stage >= 2 ? '#dab07a' : '#2f8d76'); rect(bx + bw - 6, ly, 12, 18, intro.stage >= 2 ? '#a87c4c' : '#0a4c41');
    if (intro.stage < 2) for (let x = bx; x < bx + bw; x += 12) rect(x, ly + 8, 2, 2, '#f6ead0');
    if (intro.stage === 0) { rect(cx - 5, ly, 10, 18, '#f3e8cf'); rect(cx - 2, ly, 4, 18, '#c8402f'); }
  }
  {   // the box takes the light of the candle on its right and sinks into the dusk on its left
    const top = intro.lid ? by : by - 16 - intro.lidHop, g = ctx.createLinearGradient(bx - 6, 0, bx + bw + 6, 0); g.addColorStop(0, '#86709a'); g.addColorStop(0.5, '#dcbcb8'); g.addColorStop(0.9, '#fff0d8'); g.addColorStop(1, '#e8b48c');
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh); if (!intro.lid) ctx.fillRect(bx - 6, top, bw + 12, by - top + 2);
    const v = ctx.createLinearGradient(0, by, 0, bottom); v.addColorStop(0, '#9a8490'); v.addColorStop(0.09, '#ffffff'); v.addColorStop(0.75, '#ffffff'); v.addColorStop(1, '#a88a92'); ctx.fillStyle = v; ctx.fillRect(bx, by, bw, bh); ctx.globalCompositeOperation = 'source-over';
    additive(() => { ctx.globalAlpha = 0.5 + 0.1 * Math.sin(T * 13); ctx.fillStyle = '#7a4420'; ctx.fillRect(bx + bw - 1, by + 2, 1, bh - 4); });
  }
  if (intro.stage < 2) {   // a glossy sheen sweeps across the paper every few seconds
    const k = (T % 4.5) / 1.1; if (k < 1) { ctx.save(); ctx.beginPath(); ctx.rect(bx - 6, by - 16, bw + 12, bh + 16); ctx.clip(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 * Math.sin(k * Math.PI);
      const sx = bx - 40 + k * (bw + 80); ctx.fillStyle = '#ffe8d0'; ctx.beginPath(); ctx.moveTo(sx, by - 16); ctx.lineTo(sx + 16, by - 16); ctx.lineTo(sx - 14, bottom); ctx.lineTo(sx - 30, bottom); ctx.fill(); ctx.restore(); } }
  ctx.restore();
  if (intro.stage < 3) for (let i = 0; i < 3; i++) {   // little glints orbiting the gift
    const a = T * 0.9 + i * 2.1, gx = cx + Math.cos(a) * (bw * 0.62), gy = by + bh * 0.45 + Math.sin(a) * 26 - hop, front = Math.sin(a) > 0, tw = 0.5 + 0.5 * Math.sin(T * 6 + i * 2);
    ctx.globalCompositeOperation = 'lighter'; glow(gx, gy, 6, 'rgba(255,236,170,A)', (front ? 0.6 : 0.25) * tw); ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = (front ? 1 : 0.4) * tw; rect(gx - 0.5, gy - 2.5, 1, 5, '#fff8d8'); rect(gx - 2.5, gy - 0.5, 5, 1, '#fff8d8'); ctx.globalAlpha = 1; }
  // the bow and the ribbon tail being pulled
  if (intro.bow > 0) {
    const [px, py] = intro.pull, s = intro.bow * (1 + Math.sin(T * 2.4) * 0.03), bxw = cx, byw = by - 20 - intro.lidHop - hop;
    const st = 1 + Math.hypot(px, py) / 60;
    ctx.save(); ctx.translate(bxw, byw); if (!intro.drag) ctx.rotate(Math.sin(T * 1.7) * 0.05 + intro.wob * 0.05);
    ctx.fillStyle = '#e9dcbf';
    for (const side of [-1, 1]) {
      const stretch = side * px > 0 ? st : 1 / st;
      ctx.beginPath(); ctx.ellipse(side * 14 * s * stretch, -2 + py * 0.15 * (side * px > 0 ? 1 : 0), 15 * s * stretch, 9 * s, side * 0.35, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#a8322a'; for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 13 * s, -1, 8 * s, 4.4 * s, side * 0.35, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 1.2; for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 14 * s, -2, 13 * s, 7.4 * s, side * 0.35, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke(); } ctx.strokeStyle = 'rgba(140,110,76,0.7)'; for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * 5 * s, -2 * s); ctx.quadraticCurveTo(side * 11 * s, -7 * s, side * 19 * s, -6 * s); ctx.stroke(); }      // folds and a highlight along the satin
    rect(-5 * s, -7 * s, 10 * s, 10 * s, '#c8402f');
    ctx.strokeStyle = '#f3e8cf'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(px * 0.5 + 8, 16 + py * 0.5, 12 + px, 26 + py); ctx.stroke(); ctx.strokeStyle = '#c8402f'; ctx.lineWidth = 1.4; ctx.stroke();   // tail
    ctx.restore();
    if (intro.stage === 0 && !intro.drag) { const k = (T % 1.4) / 1.4; ctx.globalAlpha = 1 - k; drawHand(cx + 16 + k * 30, by + 8 + k * 14); ctx.globalAlpha = 1; }
  }
  // untied ribbon strips + flying paper bits
  for (const r of intro.ribbons) { r.vy += 300 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.r += r.vr * dt; ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.r); rect(-r.w / 2, -r.h / 2, r.w, r.h, '#f3e8cf'); ctx.restore(); }
  intro.ribbons = intro.ribbons.filter(r => r.y < VH + 120);
  for (const p of intro.chunks) {
    p.vy += 320 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.abs(Math.cos(p.r * 0.7)) + 0.2);
    rect(-p.s / 2, -p.s / 2, p.s, p.s * 0.8, p.white ? '#f6ece4' : '#12695a'); if (!p.white) rect(-1, -1, 2, 2, '#f6ead0'); ctx.restore();
  }
  intro.chunks = intro.chunks.filter(p => p.y < VH + 30);
  // the lid flying off and the light
  if (intro.lid) {
    const L = intro.lid; L.vy += 380 * dt; L.y += L.vy * dt; L.x += L.vx * dt; L.r += L.vr * dt;
    ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.r); rect(-bw / 2 - 6, -9, bw + 12, 18, '#c69a64'); rect(-bw / 2 - 6, -9, bw + 12, 3, '#dab07a'); ctx.restore();
    intro.flash = Math.min(1, intro.flash + dt * 0.9);
    ctx.globalAlpha = 0.45 * intro.flash; ctx.fillStyle = '#fff3c0';
    for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.2 + Math.sin(T * 0.8 + k) * 0.06 + Math.sin(T * 0.5) * 0.08; ctx.beginPath(); ctx.moveTo(cx - 30, by); ctx.lineTo(cx + Math.cos(a - 0.05) * 300, by + Math.sin(a - 0.05) * 300); ctx.lineTo(cx + Math.cos(a + 0.05) * 300, by + Math.sin(a + 0.05) * 300); ctx.lineTo(cx + 30, by); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (Math.random() < 0.6) burst(cx + rand(-40, 40), by, 1, ['#ffe680', '#ffffff', '#ff9ab0', '#9cc4ff'], 90, 30);
    // a star rises out of the box on a ribbon of sparkles and settles above the title
    intro.starT = (intro.starT || 0) + dt; const sk = ease(Math.min(1, intro.starT / 1.6)), stx = cx + Math.sin(intro.starT * 3) * 18 * (1 - sk), sty = by - 10 - sk * 66 + Math.sin(T * 2) * 2 * sk;
    for (let i = 0; i < 24; i++) { const q = i / 24, tt = intro.starT - q * 0.5; if (tt < 0) continue; const k2 = ease(Math.min(1, tt / 1.6));
      ctx.globalAlpha = (1 - q) * 0.8; rect(cx + Math.sin(tt * 3) * 18 * (1 - k2) + Math.sin(i * 1.7 + T * 4) * 3, by - 10 - k2 * 66, 1.5, 1.5, i % 2 ? '#fff3b0' : '#ffd0e0'); } ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(stx, sty); ctx.rotate(T * 0.8);
    ctx.globalCompositeOperation = 'lighter'; glow(0, 0, 34, 'rgba(255,230,150,A)', 0.55); glow(0, 0, 10, 'rgba(255,255,230,A)', 0.9); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffe680'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3.5 : 9, a = i / 10 * Math.PI * 2 - Math.PI / 2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill();
    ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    // confetti that flutters (flips as it falls)
    if (!intro.conf) intro.conf = Array.from({ length: 70 }, () => ({ x: cx + rand(-30, 30), y: by, vx: rand(-150, 150), vy: rand(-320, -140), r: rand(0, 6), vr: rand(-8, 8), f: rand(0, 6), c: ['#d2563f', '#f6ead0', '#4fae8e', '#c58a68', '#ffd98a', '#ffffff'][Math.floor(rand(0, 6))] }));
    for (const c of intro.conf) { c.vy = Math.min(c.vy + 260 * dt, 40); c.vx *= 0.985; c.x += (c.vx + Math.sin(T * 3 + c.f) * 20) * dt; c.y += c.vy * dt; c.r += c.vr * dt;
      if (c.y > VH + 10) { c.y = -10; c.x = rand(0, VW); c.vy = rand(10, 40); c.vx = 0; }
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.scale(1, Math.cos(T * 6 + c.f)); rect(-2, -1, 4, 2.4, c.c); ctx.restore(); }
  }
  updParticles(dt);
  ctx.restore();
  // title
  if (intro.stage === 3 && intro.flash > 0.35) {
    intro.title = Math.min(1, intro.title + dt * 1.8);
    const k = intro.title, sc = 0.6 + 0.4 * k + Math.sin(k * Math.PI) * 0.12;
    ctx.save(); ctx.translate(VW / 2, 62); ctx.scale(sc, sc); ctx.globalAlpha = k;
    ctx.font = '37.5px Hra, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(2,42,35,0.92)'; ctx.lineWidth = 6; ctx.strokeText('Štědrý večer s Ondrou', 0.6, 0); ctx.shadowColor = 'rgba(255,170,70,0.9)'; ctx.shadowBlur = 9 * S; ctx.fillStyle = '#fff0c4'; ctx.fillText('Štědrý večer s Ondrou', 0, -1); ctx.shadowBlur = 0; ctx.textAlign = 'left';
    ctx.restore(); ctx.globalAlpha = 1;
    if (k >= 1) drawHint('Ťukni a pojď dál', 209, 0.7 + 0.3 * Math.sin(T * 3), VW / 2 + 30);
  }
  // Sabriela reacting in a little framed close-up
  intro.sayT -= dt;
  sab.expr = intro.react;
  const fr = intro.sayT > 0 && Math.floor(T * 9) % 2 && intro.sayT < 2 ? 'talk_' + sab.expr : faceFrame(sab);
  drawPanel(5, 135, 72, 84, 1);
  { const bg = ctx.createLinearGradient(0, 138, 0, 216); bg.addColorStop(0, '#0f4a40'); bg.addColorStop(1, '#05261f'); ctx.fillStyle = bg; ctx.fillRect(8, 138, 66, 78); }
  ctx.save(); ctx.beginPath(); ctx.rect(8, 138, 66, 78); ctx.clip();
  const pb = Math.sin(T * 2.2) * 0.8 + (intro.sayT > 0 && intro.sayAge < 0.3 ? -Math.sin(intro.sayAge / 0.3 * Math.PI) * 3 : 0);
  ctx.drawImage(IMG.sabriela, fi(fr) * 64 + 13, 8, 38, 46, 5, 138 + pb, 76, 92);
  { ctx.globalCompositeOperation = 'multiply'; const lg = ctx.createLinearGradient(8, 0, 74, 20); lg.addColorStop(0, '#9484b4'); lg.addColorStop(0.55, '#ecd0c8'); lg.addColorStop(1, '#fff0dc'); ctx.fillStyle = lg; ctx.fillRect(8, 138, 66, 78); } ctx.globalCompositeOperation = 'source-over'; additive(() => stamp(stampGlow('255,180,100'), 78, 165, 52, 0.28)); ctx.restore();
  intro.sayAge = (intro.sayAge || 0) + dt;
  if (intro.sayT > 0 && intro.say) {
    ctx.font = '12px Hra, "Trebuchet MS", sans-serif'; const w = ctx.measureText(intro.say).width + 14, k = Math.min(1, intro.sayAge / 0.22), sc = k < 1 ? 0.6 + 0.4 * k + Math.sin(k * Math.PI) * 0.15 : 1;
    ctx.save(); ctx.translate(80, 160); ctx.scale(sc, sc); ctx.translate(-80, -160); ctx.globalAlpha = Math.min(1, intro.sayT * 3);
    rect(82, 150, w, 20, '#fbf5e8'); rect(78, 158, 4, 4, '#fbf5e8'); text(intro.say, 89, 155, 10, '#4a2a30', 'left', true); ctx.restore(); ctx.globalAlpha = 1;
  }
  const hint = ['Chyť mašli a zatáhni', 'Roztrhej papír, táhni po něm prstem', 'Ťukej na krabici, něco v ní chrastí!', ''][intro.stage];
  if (hint) drawHint(hint, 207, 0.85 + 0.15 * Math.sin(T * 2.5), VW / 2 + 30);
}
const HAND = ['...11......', '..1221.....', '..1221.....', '..1221.....', '..1221111..', '1112212211.', '12212222221', '12222222221', '.1222222221', '..122222221', '..12222221.', '...1111111.'];
function drawHand(x, y) { HAND.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') rect(x + i * 1.2 - 5, y + j * 1.2, 1.25, 1.25, r[i] === '1' ? '#2a1428' : '#fff6e6'); }); }
function untie() {
  intro.stage = 1; intro.bow = 0; sfx(520, 0.3, 'triangle', 0.1); setTimeout(() => sfx(780, 0.3, 'triangle', 0.08), 120);
  const cx = BOX.x + BOX.w / 2;
  intro.ribbons.push({ x: cx, y: BOX.y + BOX.h / 2, w: 10, h: BOX.h, vx: rand(-40, 40), vy: -120, r: 0, vr: rand(-3, 3) },
    { x: cx, y: BOX.y + BOX.h / 2, w: BOX.w, h: 10, vx: rand(-60, 60), vy: -80, r: 0, vr: rand(-2, 2) },
    { x: cx - 14, y: BOX.y - 22, w: 26, h: 12, vx: -90, vy: -200, r: 0, vr: -6 }, { x: cx + 14, y: BOX.y - 22, w: 26, h: 12, vx: 90, vy: -200, r: 0, vr: 6 });
  intro.wobV += 3; intro.sq = 0.1;
  react('smich', 'Mašle povolila!');
}
function introDown(x, y) {
  startAudio();
  const cx = BOX.x + BOX.w / 2;
  if (intro.stage === 0 && Math.hypot(x - cx, y - (BOX.y - 14)) < 50) { intro.drag = { sx: x, sy: y }; react('prekvapeni', 'Opatrně...', 1.5); return; }
  if (intro.stage === 1 && x > BOX.x - 10 && x < BOX.x + BOX.w + 10 && y > BOX.y - 20 && y < BOX.y + BOX.h + 10) {
    intro.last = [x - BOX.x, y - BOX.y]; carve(x - BOX.x, y - BOX.y, 8, 0, -1);
    if (!intro.tearStarted) { intro.tearStarted = true; react('smich', 'To krásně šustí!'); }
    return;
  }
  if (intro.stage === 2 && x > BOX.x - 20 && x < BOX.x + BOX.w + 20 && y > BOX.y - 40 && y < BOX.y + BOX.h + 10) {
    intro.shakes++; intro.sq = 0.16; intro.wobV += rand(-5, 5); intro.lidHop = 5 + intro.shakes * 2; intro.leak += 0.28; intro.shake = 0.3 + intro.shakes * 0.1;
    sfx(120 + intro.shakes * 20, 0.08, 'square', 0.08); setTimeout(() => sfx(160, 0.06, 'square', 0.06), 70);
    if (intro.shakes === 1) react('prekvapeni', 'Něco tam chrastí!');
    if (intro.shakes === 3) react('smich', 'Už to skoro je!');
    if (intro.shakes >= 4) {
      intro.stage = 3; intro.lid = { x: cx, y: BOX.y - 7, vx: rand(-80, 80), vy: -340, r: 0, vr: rand(-5, 5) }; intro.shake = 1.2;
      burst(cx, BOX.y, 70, ['#ffe680', '#ffffff', '#ff9ab0', '#9cc4ff', '#a8e8a0'], 160, 60);
      [392, 494, 587, 784].forEach((f, k) => setTimeout(() => sfx(f, 0.6, 'triangle', 0.09), k * 90)); bell(0.4);
      react('smich', 'Jéé!', 3);
    }
    return;
  }
  if (intro.stage === 3 && intro.title >= 1) { scene = 'room'; fade = 1; particles = []; coat.stage = 'worn'; sab.x = sab.tx = 60; ondra.x = ondra.tx = 230; say(STORY.welcome, () => { coat.stage = 'approach'; }); }
}
function introMove(x, y) {
  if (intro.stage === 0 && intro.drag) {
    let px = x - intro.drag.sx, py = y - intro.drag.sy; const d = Math.hypot(px, py);
    if (d > 60) { px *= 60 / d; py *= 60 / d; }
    intro.pull = [px, py]; intro.wob = px * 0.01;
    if (d > 55) { intro.drag = null; intro.pull = [0, 0]; untie(); }
    return;
  }
  if (intro.stage === 1 && intro.last && paperD) {
    const lx = x - BOX.x, ly = y - BOX.y, [ox, oy] = intro.last, dist = Math.hypot(lx - ox, ly - oy);
    const steps = Math.ceil(dist / 3);
    for (let k = 1; k <= steps; k++) carve(ox + (lx - ox) * k / steps, oy + (ly - oy) * k / steps, rand(6, 10), (lx - ox) / (dist || 1), (ly - oy) / (dist || 1));
    intro.last = [lx, ly];
    if (intro.removed / PAPER_TOTAL > 0.82) finishPaper();
  }
}
function introUp() {
  if (intro.stage === 0 && intro.drag) { intro.drag = null; const p = intro.pull; intro.pull = [0, 0]; intro.wobV += p[0] * 0.05; sfx(300, 0.1, 'sine', 0.05); }
  intro.last = null;
}
function finishPaper() {
  if (intro.stage !== 1) return;
  for (let k = 0; k < 40; k++) carve(rand(0, BOX.w), rand(0, BOX.h), 14, rand(-1, 1), -1);
  const P = paperD.data; for (let i = 3; i < P.length; i += 4) P[i] = 0; paperX.putImageData(paperD, 0, 0);
  intro.stage = 2; react('usmev', 'Pro lásku... co tam asi je?', 2.6);
}

// ---------- minigame 1: decorate the tree ----------
const MG = {};
function inTree(x, y) { const top = 26, base = 160; if (y < top || y > base) return false; return Math.abs(x - 178) < 4 + (y - top) * 0.52; }
const BOXC = { x: 283, y: 14, col: i => 303 + i * 32, row: j => 47 + j * 29 };       // the velvet ornament box
function startTree() {
  scene = 'tree';
  const kinds = ['zelena', 'sparkler', 'kremova', 'sova', 'sparkler', 'vlocka', 'cervena', 'sparkler', 'klavesy', 'sparkler', 'kladivko', 'sparkler'];
  MG.tray = kinds.map((k, i) => { const x = BOXC.col(i % 3), y = BOXC.row(Math.floor(i / 3)); return { k, x, y, home: [x, y], placed: false }; });
  MG.drag = null; MG.star = null; MG.done = false; MG.happy = 0;
  sab.x = sab.tx = 262; ondra.x = ondra.tx = 300;
}
const drawTrayItem = (o, x, y) => drawOrnament(o.k, x, y, 2);
function drawTreeGame(dt) {
  const cg = 178 - 120; camX += (cg - camX) * (1 - Math.exp(-dt * 5)); if (Math.abs(cg - camX) > 260) camX = cg; camX = snapPx(camX);
  drawRoomBase(dt);
  MG.happy -= dt; const watching = MG.drag && !MG.done;
  sab.expr = MG.done || MG.happy > 0 ? 'smich' : watching ? 'prekvapeni' : 'usmev'; ondra.expr = MG.done ? 'smich' : 'usmev';
  ctx.save(); ctx.translate(-camX, 0); drawChar(ondra, FLOOR_Y - 3); drawChar(sab, FLOOR_Y); updParticles(dt); ctx.restore(); smokeOver(0.4);
  const left = MG.tray.filter(o => !o.placed).length, B = BOXC;
  drawPanel(B.x, B.y, 104, 144); text('Krabice s ozdobami', B.x + 52, B.y + 4, 8.5, '#fbf0d8', 'center');
  for (let i = 0; i < 12; i++) {                 // velvet compartments
    const x = B.col(i % 3), y = B.row(Math.floor(i / 3)), o = MG.tray[i];
    rect(x - 14, y - 13, 29, 26, '#021a16'); rect(x - 13, y - 12, 27, 24, '#0e5548'); rect(x - 13, y - 12, 27, 2, '#06352d'); rect(x - 13, y - 12, 2, 24, '#083f36'); rect(x - 13, y + 11, 27, 1, '#2f8a74');
    if (o.placed || o === MG.drag) { ctx.fillStyle = 'rgba(0,20,16,0.45)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 7, 6, 0, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = 'rgba(10,4,16,0.5)'; ctx.beginPath(); ctx.ellipse(x + 1, y + 9, 8, 2, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  for (const o of MG.tray) if (!o.placed && o !== MG.drag) drawTrayItem(o, o.x, o.y + (Math.hypot(o.x - o.home[0], o.y - o.home[1]) < 1 ? 0 : 0));
  if (MG.star && MG.star !== MG.drag) { additive(() => stamp(stampGlow('255,220,130'), MG.star.x, MG.star.y, 34, 0.6 + 0.2 * Math.sin(T * 4))); drawStar(MG.star.x, MG.star.y, 2); }
  if (MG.drag) {
    const o = MG.drag, ok = o.star ? Math.abs(o.x + camX - 178) < 14 && o.y < 40 : inTree(o.x + camX, o.y);
    additive(() => { stamp(stampGlow(o.star ? '255,220,130' : '255,226,180'), o.x, o.y, ok ? 30 : 20, ok ? 0.75 : 0.35); if (o.star) stamp(stampGlow('255,220,130'), 178 - camX, 20, 26, 0.4 + 0.3 * Math.sin(T * 6)); });
    if (o.star) drawStar(o.x, o.y, 2); else drawTrayItem(o, o.x, o.y);
  }
  if (!treeStar) drawHint(left ? `Přetáhni ozdoby na stromeček  ${12 - left} / 12` : 'A nakonec hvězdu na špičku!');
}
function treeDown(x, y) {
  if (MG.done) return;
  if (MG.star && Math.hypot(x - MG.star.x, y - MG.star.y) < 14) { MG.drag = MG.star; return; }
  let best = null, bd = 14;
  for (const o of MG.tray) if (!o.placed) { const d = Math.hypot(x - o.x, y - o.y); if (d < bd) { bd = d; best = o; } }
  MG.drag = best;
}
function treeMove(x, y) { if (MG.drag) { MG.drag.x = x; MG.drag.y = y; } }
function treeUp(x, y) {
  const o = MG.drag; MG.drag = null; if (!o) return;
  const wx = x + camX;
  if (o.star) {
    if (Math.abs(wx - 178) < 14 && y < 40) { treeStar = true; MG.star = null; MG.done = true; sfx(784, 0.6, 'triangle', 0.12); bell(0.2); burst(wx, 22, 40, ['#ffe680', '#ffffff', '#ffb0c8'], 80, 60); setTimeout(() => { scene = 'room'; say(STORY.treeDone, () => { step = 1; }); }, 1600); }
    else { o.x = BOXC.col(1); o.y = 90; }
    return;
  }
  if (inTree(wx, y)) {
    o.placed = true; MG.happy = 0.8; ornaments.push({ k: o.k, x: wx, y, t0: T }); sfx(880 + ornaments.length * 30, 0.08, 'square', 0.05); burst(wx, y, 6, ['#ffe680', '#ffffff'], 30, 20);
    if (MG.tray.every(t => t.placed)) MG.star = { star: true, x: BOXC.col(1), y: 90 };
  } else { o.x = o.home[0]; o.y = o.home[1]; }
}

// ---------- dinner: sitting opposite each other, the camera cuts between them ----------
function startDinner() { scene = 'dinner'; MG.cam = 'ondra'; say(STORY.dinner, startBoats); }
const DTOP = 120, DIMG = 60;     // the far edge of the table; the top of the picture of the table (assets/stul.png, src/stul.py)
function drawDinner(dt) {
  const L = dialog ? dialog.lines[dialog.i] : null, was = MG.cam;
  if (L && L.who) MG.cam = L.look ? (L.who === 'ondra' ? 'sabriela' : 'ondra') : L.who;
  if (was !== MG.cam || MG.camT == null) MG.camT = 0; MG.camT += dt;
  const his = MG.cam === 'ondra', ch = his ? ondra : sab, fl = 0.9 + 0.07 * Math.sin(T * 13) * Math.sin(T * 5.3) + 0.03 * Math.sin(T * 21), push = ease(MG.camT / 9), drift = Math.sin(T * 0.23) * 2;
  // what each of them really has behind their back: he sits against the window, she sits against the tree
  ctx.save(); ctx.translate(VW / 2, 90); ctx.scale(1 + push * 0.035, 1 + push * 0.035); ctx.translate(-VW / 2, -90);
  backdrop((his ? 262 : 124) + drift, his ? 26 : 22, 150, dt);
  ctx.fillStyle = 'rgba(18,8,24,0.34)'; ctx.fillRect(0, 0, VW, VH);
  const warm = [255, Math.round(176 + 12 * fl), 104], breathe = 1.5 - 1.5 * Math.sin(T * 1.7), slide = (1 - ease(MG.camT / 0.5)) * (his ? 8 : -8);
  bust(ch, fi(faceFrame(ch)), null, his ? 1 : -1, warm, [186, 160, 186], VW / 2 - 78 + (his ? -14 : 14) + slide, 4 + breathe, 156, 173, fl);
  ctx.restore();
  drawTable(his, fl);
}
const DFLAMES = [[313, 99, 1.05], [330, 84, 1.25], [348, 105, 0.95], [292, 140.5, 0.42], [48, 149.5, 0.42]];      // wicks in the picture of the table: x, y, size
const GLINTS = [[272.5, 86, 0], [257.5, 101, 1.7], [276, 131, 2.6], [122, 143, 3.4], [270, 152, 4.1], [376, 133, 5], [289, 128, 0.8], [52.5, 116, 2.1], [244, 158, 5.6]];      // glass, silver and gold that catch the flames
let TB = null;
function drawTable(his, fl) {      // his side as painted, her side mirrored; the light of the candles is multiplied into the picture, so the glasses above the edge get it too
  if (!TB) { TB = document.createElement('canvas'); TB.width = VW; TB.height = VH - DIMG; TB.x = TB.getContext('2d'); }
  const x = TB.x, X = v => his ? v : VW - v, h = VH - DIMG, wob = (i, k = 1) => Math.sin(T * 12.4 + i * 2.1) * Math.sin(T * 5.1 + i * 1.3) * k;
  const table = () => { x.save(); if (!his) { x.translate(VW, 0); x.scale(-1, 1); } x.drawImage(IMG.stul, 0, 0); x.restore(); };
  buildLight([100, 88, 104], [{ x: X(330) + wob(0, 2), y: 122, r: 300, c: [255, 204, 142], a: 0.60 * fl, sy: 0.75 }, { x: X(160), y: 150, r: 190, c: [255, 210, 164], a: 0.40, sy: 0.7 }, { x: X(48), y: 140, r: 105, c: [255, 186, 128], a: 0.46 * fl, sy: 0.7 }]);
  x.globalCompositeOperation = 'copy'; x.imageSmoothingEnabled = false; table();
  x.globalCompositeOperation = 'multiply'; x.imageSmoothingEnabled = true; x.drawImage(LM.c, 0, DIMG / 2, 200, h / 2, 0, 0, VW, h);
  x.globalCompositeOperation = 'destination-in'; x.imageSmoothingEnabled = false; table();
  ctx.imageSmoothingEnabled = false; ctx.drawImage(TB, 0, DIMG);
  additive(() => {
    ctx.save(); ctx.scale(1, 0.25); stamp(stampGlow('255,176,90'), X(330), 146 / 0.25, 95, 0.26 * fl); stamp(stampGlow('255,130,80'), X(292), 150 / 0.25, 26, 0.34 * fl); stamp(stampGlow('255,130,80'), X(48), 159 / 0.25, 30, 0.38 * fl); ctx.restore();      // pools of light on the cloth
    for (const [cx, cy, k] of DFLAMES) if (k > 0.5) { ctx.save(); ctx.scale(0.45, 1); stamp(stampGlow('255,190,110'), X(cx) / 0.45, cy + 7, 11, 0.30 * fl); ctx.restore(); }      // wax glowing from inside under each flame
    stamp(stampGlow('255,90,80'), X(270), 101, 9, 0.30 + 0.12 * fl); });
  // steam curling up from the fish and the salad: soft threads that bend, thin out and vanish
  additive(() => { const puff = stampGlow('255,232,210'); for (const [sx, sy, n, s0] of [[146, 146, 3, 0], [186, 143, 2, 2.4], [72, 118, 2, 4.2]]) for (let i = 0; i < n; i++) { const k = (T * 0.13 + i / n + s0) % 1, bx = X(sx + (i - (n - 1) / 2) * 11);
    for (let j = 0; j < 9; j++) { const u = j / 8, up = k * 24 + u * 18; stamp(puff, bx + Math.sin(up * 0.16 - T * 1.1 + i * 2 + s0) * (0.8 + up * 0.09), sy - up, 2.6 + up * 0.07, 0.13 * Math.sin(Math.PI * k) * Math.sin(Math.PI * (0.1 + u * 0.8))); } } });
  DFLAMES.forEach(([cx, cy, k], i) => candleFlame(X(cx) - 0.5, cy, wob(i, 1.2 * k), k, k > 0.5 ? fl * 0.62 : fl * 0.8));
  additive(() => { for (const [gx, gy, p] of GLINTS) { const k = Math.max(0, Math.sin(T * 1.5 + p * 2.3)) ** 10; if (k < 0.03) continue; const q = X(gx); stamp(stampGlow('255,236,200'), q, gy, 5, 0.6 * k); ctx.globalAlpha = k; ctx.fillStyle = '#fff6e0'; ctx.fillRect(q - 3 * k, gy - 0.25, 6 * k, 0.5); ctx.fillRect(q - 0.25, gy - 3 * k, 0.5, 6 * k); ctx.globalAlpha = 1; } });
}
function candleFlame(x, y, sway, k = 1, a = 1) {      // y = the wick; a soft halo, an orange body and a pale core that lean together
  additive(() => { stamp(stampGlow('255,166,84'), x + 0.5, y - 5 * k, 62 * k, 0.5 * a); stamp(stampGlow('255,210,130'), x + 0.5, y - 5 * k, 17 * k, 0.8 * a); });
  const body = (w, h, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x + 0.5 - w, y - h * 0.25); ctx.quadraticCurveTo(x + 0.5 - w * 0.8 + sway * 0.5, y - h * 0.62, x + 0.5 + sway, y - h); ctx.quadraticCurveTo(x + 0.5 + w * 0.9 + sway * 0.5, y - h * 0.6, x + 0.5 + w, y - h * 0.25); ctx.quadraticCurveTo(x + 0.5, y + h * 0.12, x + 0.5 - w, y - h * 0.25); ctx.fill(); };
  body(2.3 * k, 10 * k, '#ff9a34'); body(1.6 * k, 7.6 * k, '#ffcf6a'); body(0.9 * k, 5 * k, '#fff8d8');
}

// ---------- minigame 2: walnut-shell boats ----------
function startBoats() {
  scene = 'boats';
  MG.mine = { x: 140, y: 125, vx: 0, vy: 0, a: 0 }; MG.his = { x: 270, y: 95, vx: 0, vy: 0, a: 1 }; MG.ripples = []; MG.together = 0; MG.done = false;
}
// the table seen from above: dark wood, linen, a fir sprig, walnut shells, a candle wreath out of focus
const BW = { cx: VW / 2, cy: 112, rx: 150, ry: 78 };      // the enamel bowl
// a little Christmas spread on the table: plates of cukroví and mandarins, a mug of tea; tap a treat to nibble it
const SNACKS = [
  ['rohlicek', 18, 112], ['linecke', 28, 108], ['kulicka', 38, 113], ['rohlicek', 24, 122], ['pernik', 36, 124], ['linecke', 16, 126], ['kulicka', 30, 131],
  ['mandarinka', 368, 146], ['mandarinka', 382, 152], ['mandarinka', 374, 160], ['pernik', 388, 140],
];
function snackList() { if (!MG.snacks || MG.snackScene !== scene) { MG.snacks = SNACKS.map(([k, x, y]) => ({ k, x, y, eaten: false })); MG.snackScene = scene; MG.noms = []; } return MG.snacks; }
function nibble(x, y) {
  for (const sn of snackList()) if (!sn.eaten && Math.hypot(x - sn.x, y - sn.y) < 7) {
    sn.eaten = true; sfx(220, 0.06, 'square', 0.05); setTimeout(() => sfx(180, 0.06, 'square', 0.05), 90);
    burst(sn.x, sn.y, 8, sn.k === 'mandarinka' ? ['#f0a040', '#ffd080'] : ['#e8c890', '#f8f0e0', '#9a5a2c'], 30, 60);
    MG.noms.push({ x: sn.x, y: sn.y - 8, t: 0, w: ['Mňam!', 'Mmm...', 'Ještě jeden!', 'Ty jsou dobrý!'][Math.floor(Math.random() * 4)] });
    return true;
  }
  return false;
}
function drawSnack(k, x, y) {
  x = Math.round(x); y = Math.round(y);
  if (k === 'rohlicek') { rect(x - 3, y, 2, 2, '#e8cfa0'); rect(x - 1, y - 1, 3, 2, '#f4e2bc'); rect(x + 2, y, 2, 2, '#e8cfa0'); rect(x - 1, y - 1, 1, 1, '#ffffff'); rect(x + 1, y, 1, 1, '#ffffff'); }
  else if (k === 'linecke') { rect(x - 2, y - 2, 5, 5, '#d8b070'); rect(x - 3, y - 1, 7, 3, '#d8b070'); rect(x, y, 1, 1, '#c02030'); rect(x - 1, y - 1, 3, 1, '#f4e6c8'); }
  else if (k === 'kulicka') { rect(x - 2, y - 2, 4, 4, '#f6f2ea'); rect(x - 1, y - 3, 2, 1, '#ffffff'); rect(x + 1, y, 1, 2, '#d8d0c4'); }
  else if (k === 'pernik') { rect(x - 3, y - 2, 3, 3, '#8a4a22'); rect(x + 1, y - 2, 3, 3, '#8a4a22'); rect(x - 2, y, 5, 2, '#8a4a22'); rect(x, y + 2, 1, 1, '#8a4a22'); rect(x - 2, y - 2, 1, 1, '#ffffff'); rect(x + 2, y - 2, 1, 1, '#ffffff'); rect(x, y, 1, 1, '#ffffff'); }
  else if (k === 'mandarinka') { ctx.fillStyle = '#e8862a'; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); rect(x - 3, y - 3, 2, 2, '#ffb060'); rect(x + 2, y + 1, 2, 2, '#c86a1a'); rect(x, y - 6, 1, 2, '#5a3a1a'); rect(x + 1, y - 6, 3, 1, '#4a8a3a'); }
}
function drawTableBg() {
  // dark oak planks with seams, grain and a knot or two, warm light falling from the candles
  const g = ctx.createRadialGradient(VW / 2, 110, 20, VW / 2, 120, 290); g.addColorStop(0, '#5e3c24'); g.addColorStop(0.6, '#301e12'); g.addColorStop(1, '#120a06');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let y = 0; y < VH; y += 14) {
    rect(0, y, VW, 1, 'rgba(0,0,0,0.35)'); rect(0, y + 1, VW, 1, 'rgba(255,200,150,0.05)');
    for (let i = 0; i < 6; i++) { const x = ((y * 53 + i * 71) % (VW + 60)) - 30; rect(x, y + 4 + (i % 3) * 3, 26 + (i * 7) % 30, 1, i % 2 ? 'rgba(0,0,0,0.14)' : 'rgba(255,210,160,0.06)'); }
    const kx = (y * 97) % VW; ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(kx, y + 7, 4, 2, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // green cloth: woven texture, lace scallops, a cream and red border on each end
  ctx.fillStyle = '#12695a'; ctx.beginPath(); ctx.moveTo(44, 30); ctx.lineTo(356, 30); ctx.lineTo(376, 206); ctx.lineTo(24, 206); ctx.fill();
  ctx.save(); ctx.clip();
  for (let y = 30; y < 206; y += 2) rect(0, y, VW, 1, 'rgba(0,30,24,0.10)');
  for (let x = 0; x < VW; x += 3) rect(x, 30, 1, 176, 'rgba(255,255,255,0.035)');
  for (const y of [36, 40, 196, 200]) rect(0, y, VW, 2, y === 36 || y === 200 ? '#f3e8cf' : '#c8402f');
  ctx.restore();
  for (let x = 46; x < 356; x += 6) { ctx.fillStyle = '#f6efe2'; ctx.beginPath(); ctx.arc(x, 30, 2.5, Math.PI, 0); ctx.fill(); }
  for (let x = 26; x < 376; x += 6) { ctx.fillStyle = '#f6efe2'; ctx.beginPath(); ctx.arc(x, 206, 2.5, 0, Math.PI); ctx.fill(); }
  // fir sprig with a bauble and a cinnamon stick, top left
  for (let k = 0; k < 18; k++) { const x = 6 + k * 4, y = 18 + Math.sin(k * 0.7) * 6 + k * 1.2; rect(x, y, 5, 2, '#24452a'); rect(x + 1, y - 2 - (k % 2), 2, 2, '#35603a'); rect(x + 1, y + 2 + (k % 2), 2, 2, '#2e5434'); }
  rect(44, 30, 7, 7, '#b8362c'); rect(45, 31, 2, 2, '#f8b8a4'); rect(46, 28, 3, 2, '#d9c07a');
  rect(60, 20, 14, 3, '#8a4a22'); rect(60, 20, 14, 1, '#b06a3a'); rect(62, 24, 4, 3, '#7a3a1a');
  // walnuts bottom right
  for (const [x, y] of [[348, 214], [362, 220], [338, 222]]) { ctx.fillStyle = '#6a4424'; ctx.beginPath(); ctx.ellipse(x, y, 6, 4.5, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8a5c34'; ctx.beginPath(); ctx.ellipse(x - 1, y - 1, 3.5, 2.5, 0.3, 0, Math.PI * 2); ctx.fill(); rect(x - 3, y, 6, 1, '#4a2e18'); }
  // a mug of tea with steam, bottom left
  { const x = 22, y = 178; ctx.fillStyle = 'rgba(20,8,4,0.35)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 9, 11, 3, 0, 0, Math.PI * 2); ctx.fill();
    rect(x - 8, y - 6, 16, 14, '#b8262a'); rect(x - 8, y - 6, 16, 2, '#e04a4a'); rect(x + 8, y - 3, 3, 1, '#b8262a'); rect(x + 10, y - 3, 1, 6, '#b8262a'); rect(x + 8, y + 2, 3, 1, '#b8262a');
    rect(x - 6, y - 5, 12, 2, '#7a3a14'); rect(x - 5, y + 1, 2, 2, '#ffffff'); rect(x - 2, y + 1, 2, 2, '#ffffff'); rect(x + 1, y + 1, 2, 2, '#ffffff');
  }
  // plates of cukroví (left) and mandarins (right)
  for (const [x, y, rx] of [[27, 120, 20], [378, 152, 18]]) { ctx.fillStyle = 'rgba(20,8,4,0.35)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 4, rx + 1, rx * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7f3ec'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#b8362c'; ctx.beginPath(); ctx.ellipse(x, y, rx - 3, rx * 0.55 - 2, 0, 0, Math.PI * 2); ctx.stroke(); }
  for (const sn of snackList()) if (!sn.eaten) drawSnack(sn.k, sn.x, sn.y); else { rect(sn.x - 1, sn.y + 1, 1, 1, '#d8b070'); rect(sn.x + 2, sn.y, 1, 1, '#d8b070'); }
  for (let k = 0; k < 4; k++) { const x = 330 + k * 14, y = 14 + (k % 2) * 4; ctx.fillStyle = 'rgba(16,6,4,0.4)'; ctx.beginPath(); ctx.ellipse(x + 3, y + 16, 6, 2.4, 0, 0, Math.PI * 2); ctx.fill(); rect(x - 2, y + 2, 5, 14, '#f2eadb'); rect(x + 1, y + 2, 2, 14, '#d6cab6'); rect(x - 2, y + 2, 5, 1, '#fffaf0'); }
}
const ADVENT = [0, 1, 2, 3].map(k => [330 + k * 14, 16 + (k % 2) * 4]);
function tableLights(extra = []) {      // four advent candles in the corner, a mild lamp overhead, plus whatever burns in this scene
  return [...ADVENT.map(([x, y], k) => ({ x, y, r: 150, c: [255, 180, 104], a: 0.17 + 0.02 * Math.sin(T * 11 + k * 2) })), { x: 200, y: 100, r: 230, c: [255, 208, 150], a: 0.34, sy: 0.8 }, ...extra];
}
function tableGlow() {
  ADVENT.forEach(([x, y], k) => candleFlame(x, y, Math.sin(T * 9 + k * 2) * Math.sin(T * 4 + k) * 1.1, 0.8, 0.62));
  for (let i = 0; i < 10; i++) { const k = (T * 0.3 + i / 10) % 1; ctx.globalAlpha = (1 - k) * 0.4 * Math.min(1, k * 5); rect(22 + Math.sin(k * 7 + T) * 3.5, 170 - k * 30, 1, 2, '#ffe6cc'); } ctx.globalAlpha = 1;       // steam from the tea
}
function drawNoms(dt) {
  if (!MG.noms) return;
  MG.noms = MG.noms.filter(n => (n.t += dt) < 1.2);
  for (const n of MG.noms) { ctx.globalAlpha = 1 - n.t / 1.2; text(n.w, clamp(n.x, 34, VW - 34), n.y - n.t * 14, 8, '#ffe7a0', 'center', true); } ctx.globalAlpha = 1;
}
function drawBowl() {
  const { cx, cy, rx, ry } = BW;
  // shadow, outer enamel with a red rim, the inner wall (deeper on the far side), water
  ctx.fillStyle = 'rgba(10,4,2,0.45)'; ctx.beginPath(); ctx.ellipse(cx + 6, cy + 12, rx + 4, ry + 6, 0, 0, Math.PI * 2); ctx.fill();
  const og = ctx.createLinearGradient(0, cy - ry, 0, cy + ry); og.addColorStop(0, '#fbf8f2'); og.addColorStop(1, '#c8c2b6');
  ctx.fillStyle = og; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8362c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, rx - 1, ry - 1, 0, 0, Math.PI * 2); ctx.stroke();
  const iw = ctx.createLinearGradient(0, cy - ry, 0, cy + ry); iw.addColorStop(0, '#b8b4ac'); iw.addColorStop(0.5, '#e8e4dc'); iw.addColorStop(1, '#f4f0ea');
  ctx.fillStyle = iw; ctx.beginPath(); ctx.ellipse(cx, cy, rx - 6, ry - 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy + 5, rx - 12, ry - 10, 0, 0, Math.PI * 2); ctx.clip();
  const wg = ctx.createLinearGradient(0, cy - ry, 0, cy + ry); wg.addColorStop(0, '#0e2a3a'); wg.addColorStop(0.5, '#174a5e'); wg.addColorStop(1, '#1f6276');
  ctx.fillStyle = wg; ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2 + 10);
  // caustic light on the bottom of the bowl and gentle swirling streaks on the surface
  for (let k = 0; k < 26; k++) {
    const ang = T * 0.25 + k * 0.9, rr = 20 + (k * 37) % 110, x = cx + Math.cos(ang) * rr, y = cy + 5 + Math.sin(ang) * rr * 0.48;
    ctx.globalAlpha = 0.18 + 0.12 * Math.sin(T * 2 + k); rect(x, y, 6 + (k % 3) * 3, 1, '#7ad0e0');
  }
  ctx.globalAlpha = 1;
  // depth: the water darkens towards the enamel wall, a soft window reflection on the surface
  const ed = ctx.createRadialGradient(cx, cy + 5, 40, cx, cy + 5, rx - 10); ed.addColorStop(0, 'rgba(0,0,0,0)'); ed.addColorStop(1, 'rgba(2,12,20,0.55)'); ctx.fillStyle = ed; ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2 + 10);
  ctx.save(); ctx.translate(cx - 70, cy - 30); ctx.rotate(-0.25); ctx.fillStyle = 'rgba(200,230,255,0.07)'; ctx.fillRect(-24, -6, 48, 14); ctx.fillStyle = 'rgba(200,230,255,0.05)'; ctx.fillRect(-20, 12, 40, 6); ctx.restore();
  // a few floating star anise and an orange slice
  for (const [k, c] of [[0, '#7a3a1a'], [1, '#e8862a'], [2, '#7a3a1a']]) {
    const ang = T * 0.18 + k * 2.1, x = cx + Math.cos(ang) * (70 + k * 15), y = cy + 5 + Math.sin(ang) * (30 + k * 6);
    if (c === '#e8862a') { ctx.fillStyle = '#f0a040'; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#ffd890'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); for (let s2 = 0; s2 < 6; s2++) rect(x + Math.cos(s2) * 2, y + Math.sin(s2) * 2, 1, 1, '#f0a040'); }
    else for (let s2 = 0; s2 < 8; s2++) { const aa = s2 * Math.PI / 4 + T * 0.2; rect(x + Math.cos(aa) * 3, y + Math.sin(aa) * 2, 2, 2, c); }
  }
  ctx.restore();
  // shine on the enamel rim
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy, rx - 3, ry - 3, 0, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy, rx - 3, ry - 3, 0, Math.PI * 1.6, Math.PI * 1.7); ctx.stroke();
}
function drawBoat(b, label, mine) {
  const bob = Math.sin(T * 2.4 + b.a * 3) * 1.2, tilt = Math.sin(T * 1.9 + b.a * 5) * 0.14 + b.vx * 0.004;
  const sp = Math.hypot(b.vx, b.vy);
  // wake behind a moving shell
  if (sp > 8) { ctx.strokeStyle = 'rgba(190,230,240,0.35)'; ctx.beginPath(); ctx.ellipse(b.x - b.vx * 0.08, b.y + 2 - b.vy * 0.08, 14, 5, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = 'rgba(0,10,16,0.45)'; ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 4, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(snapPx(b.x), snapPx(b.y + bob)); ctx.rotate(tilt);
  // walnut half: dark wrinkled shell, lighter rim, the hollow inside
  ctx.fillStyle = '#5a3a1e'; ctx.beginPath(); ctx.ellipse(0, 1, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
  for (let k = -10; k <= 10; k += 4) { rect(k, 2 + Math.abs(k) * 0.15, 2, 1, '#3e2612'); rect(k + 1, 4, 2, 1, '#7a5230'); }
  ctx.fillStyle = '#a8784a'; ctx.beginPath(); ctx.ellipse(0, -1, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e4626'; ctx.beginPath(); ctx.ellipse(0, -1, 10, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8b088'; ctx.fillRect(-11, -3, 4, 1);
  // a candle stub in a blob of wax, flame with its own glow
  rect(-2, -9, 5, 8, '#f5efe2'); rect(1, -9, 2, 8, '#e2d8c6'); rect(-3, -2, 7, 2, '#efe6d4');
  const fl = Math.sin(T * 12 + b.a * 7) * 0.8;
  rect(0, -10, 1, 1, '#3a2a20'); candleFlame(0, -9.5, fl - b.vx * 0.05, 0.85, 0.7);
  // a tiny paper flag with an initial
  rect(5, -18, 1, 10, '#d8c8a8'); rect(6, -18, 7, 5, mine ? '#f0957e' : '#e6c09c'); text(label[0], 9.5, -18, 5, '#3a2030', 'center');
  ctx.restore();
}
function drawBoats(dt) {
  pixelPass(() => { drawTableBg(); drawBowl(); });       // crisp pixels for the still life, then light it; the little boats glide on top
  const flick = b => 0.92 + 0.08 * Math.sin(T * 12 + b.a * 7), lit = MG.done ? 1.25 : 1;
  sceneLight([66, 58, 92], tableLights([MG.mine, MG.his].map(b => ({ x: b.x, y: b.y - 8, r: 150, c: [255, 178, 98], a: 0.62 * flick(b) * lit, sy: 0.8 }))));
  additive(() => { for (const b of [MG.mine, MG.his]) { ctx.save(); ctx.scale(1, 0.42); stamp(stampGlow('255,164,76'), b.x, (b.y + 8) / 0.42, 46, 0.42 * flick(b)); ctx.restore(); for (let i = 0; i < 10; i++) { ctx.globalAlpha = (1 - i / 10) * 0.5; ctx.fillStyle = i % 2 ? '#c08030' : '#f0c060'; const w = 4 - i * 0.28; ctx.fillRect(b.x + 0.5 - w / 2 + Math.sin(T * 5 + i * 1.3 + b.a) * (0.6 + i * 0.35), b.y + 7 + i * 3, w, 1.6); } } });     // the flames stretch across the water
  tableGlow();
  MG.ripples = MG.ripples.filter(r => (r.r += 45 * dt) < 46);
  for (const r of MG.ripples) for (const k of [0, 7]) { if (r.r - k < 1) continue; ctx.strokeStyle = `rgba(200,240,250,${(1 - r.r / 46) * (k ? 0.4 : 0.8)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r - k, (r.r - k) * 0.48, 0, 0, Math.PI * 2); ctx.stroke(); }
  for (const b of [MG.mine, MG.his]) {
    if (!MG.done) {   // a slow swirl in the bowl plus a little wandering keeps both boats moving
      const dx = b.x - VW / 2, dy = (b.y - 112) * 2;
      b.vx += (-dy * 0.06 + Math.sin(T * 0.8 + b.a * 4) * 6) * dt; b.vy += (dx * 0.03 + Math.cos(T * 1.1 + b.a * 2) * 5) * dt;
      if (b === MG.his) { b.vx += Math.sin(T * 0.5) * 10 * dt; b.vy += Math.cos(T * 0.7) * 8 * dt; }
    }
    b.vx *= 0.99; b.vy *= 0.99; b.x += b.vx * dt; b.y += b.vy * dt;
    const ex = (b.x - VW / 2) / 128, ey = (b.y - 112) / 60, r = Math.hypot(ex, ey);
    if (r > 1) { b.x = VW / 2 + ex / r * 128; b.y = 112 + ey / r * 60; b.vx *= -0.6; b.vy *= -0.6; }
  }
  const d = Math.hypot(MG.mine.x - MG.his.x, MG.mine.y - MG.his.y);
  if (d < 34 && !MG.done) {
    MG.together += dt;
    const mx = (MG.mine.x + MG.his.x) / 2, my = (MG.mine.y + MG.his.y) / 2, sl = MG.mine.x <= MG.his.x ? -1 : 1;
    MG.mine.x += (mx + sl * 12 - MG.mine.x) * dt * 3; MG.his.x += (mx - sl * 12 - MG.his.x) * dt * 3; MG.mine.y += (my - MG.mine.y) * dt * 3; MG.his.y += (my - MG.his.y) * dt * 3;
    MG.mine.vx = MG.mine.vy = MG.his.vx = MG.his.vy = 0;
    if (MG.together > 1.2) { MG.done = true; sfx(659, 0.5, 'triangle', 0.1); burst(mx, my - 10, 30, ['#ffe680', '#ff9ab0', '#ffffff'], 60, 20); setTimeout(() => { scene = 'room'; say(STORY.boatsDone, () => { step = 2; }); }, 1600); }
  } else if (!MG.done) MG.together = 0;
  drawNoms(dt);
  drawBoat(MG.mine, 'Sabriela', true); drawBoat(MG.his, 'Ondra', false);
  if (MG.together > 0) { ctx.globalCompositeOperation = 'lighter'; glow((MG.mine.x + MG.his.x) / 2, MG.mine.y - 14, 40, 'rgba(255,170,120,A)', Math.min(0.5, MG.together * 0.4)); ctx.globalCompositeOperation = 'source-over'; }
  if (MG.done) { MG.ht = (MG.ht || 0) + dt; for (let k = 0; k < 3; k++) { const t = (MG.ht + k * 0.5) % 1.5; ctx.globalAlpha = 1 - t / 1.5; text('♥', (MG.mine.x + MG.his.x) / 2 + Math.sin(t * 4 + k) * 8, MG.mine.y - 26 - t * 30, 12 + k * 2, '#ff7a9a', 'center', true); } ctx.globalAlpha = 1; }
  updParticles(dt);
  if (!MG.done) drawHint('Ťukej do vody za svou lodičkou a dostrkej ji k té Ondrově', 209);
}
function boatsTap(x, y) {
  if (nibble(x, y)) return;
  if (MG.done) return;
  MG.ripples.push({ x, y, r: 2 }); sfx(240, 0.08, 'sine', 0.06);
  const b = MG.mine, dx = b.x - x, dy = b.y - y, dd = Math.hypot(dx, dy);
  if (dd < 80) { const f = (80 - dd) / 80 * 60; b.vx += dx / (dd || 1) * f; b.vy += dy / (dd || 1) * f; }
}

// ---------- minigame 3: giant snowflakes on the tongue, knee-deep in powder snow at night ----------
// the night sky shared by the snow scene and the ending: stars, a moon with craters and a halo, a faint curtain of light, slow clouds
function drawNight(par, h, moonX = 330) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#03040f'); g.addColorStop(0.5, '#0b1030'); g.addColorStop(1, '#26295a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  additive(() => {
    for (let i = 0; i < 26; i++) {                 // a barely-there aurora
      const x = i * 18 - 20 + Math.sin(T * 0.13 + i * 0.4) * 14, y = 46 + Math.sin(i * 0.5 + T * 0.21) * 13, a = 0.055 * (0.5 + 0.5 * Math.sin(T * 0.4 + i * 0.7)) * (0.5 + 0.5 * Math.sin(i * 0.23 + 1));
      ctx.globalAlpha = a; ctx.drawImage(stampGlow(i % 5 < 3 ? '90,220,190' : '150,110,255'), x - 22, y - 44, 44, 92);
    }
  });
  for (let k = 0; k < 90; k++) { const tw = 0.5 + 0.5 * Math.sin(T * (0.8 + k % 4 * 0.6) + k * 1.7), x = ((k * 97.3 - par * 4) % VW + VW) % VW, y = (k * 53.7) % (h * 0.62); ctx.globalAlpha = 0.25 + 0.65 * tw; const z = k % 11 === 0 ? 1.4 : 0.8; ctx.fillStyle = k % 7 === 0 ? '#ffe9c8' : '#e2eaff'; ctx.fillRect(x, y, z, z); if (k % 23 === 0 && tw > 0.7) { ctx.globalAlpha *= 0.5; ctx.fillRect(x - 1.6, y + 0.4, 4.6, 0.6); ctx.fillRect(x + 0.4, y - 1.6, 0.6, 4.6); } }
  ctx.globalAlpha = 1;
  const mx = moonX - par * 6, my = 38;
  additive(() => { stamp(stampGlow('150,170,255'), mx, my, 110, 0.32); stamp(stampGlow('210,220,255'), mx, my, 40, 0.4); });
  for (let r = -10; r < 10; r++) { const w = Math.round(Math.sqrt(106 - (r + 0.5) ** 2)), sh = Math.round(Math.sqrt(Math.max(0, 106 - (r + 2.5) ** 2))) - 3; rect(mx - w, my + r, w * 2, 1, '#c4cbe6'); rect(mx - w, my + r, w + Math.max(0, Math.min(w, sh)), 1, '#e6eaf8'); }      // a round pixel moon, shaded on one side
  for (const [a, b, w, q] of [[-5, -5, 3, 3], [1, -1, 4, 3], [-6, 3, 2, 2], [-1, 6, 3, 2], [3, -7, 2, 2]]) { rect(mx + a, my + b, w, q, '#bcc4e0'); rect(mx + a, my + b, w, 1, '#a4aed0'); }
  for (let i = 0; i < 5; i++) { const x = ((T * (3 + i * 1.2) + i * 97) % (VW + 240)) - 120, y = 28 + i * 11; ctx.globalAlpha = 0.3; ctx.imageSmoothingEnabled = true; ctx.drawImage(stampGlow('18,20,50'), x - 80, y - 9, 160, 18); ctx.globalAlpha = 0.1; ctx.drawImage(stampGlow('150,166,230'), x - 60, y - 9, 120, 9); ctx.imageSmoothingEnabled = false; } ctx.globalAlpha = 1;
}
function chimneySmoke(x, y, k = 1) { ctx.imageSmoothingEnabled = true; for (let i = 0; i < 12; i++) { const q = (T * 0.09 + i / 12) % 1; stamp(stampGlow('168,172,206'), x + Math.sin(q * 5 + T * 0.4) * 5 * q * k + q * q * 26 * k, y - q * 46 * k, (3 + q * 13) * k, 0.26 * (1 - q) * Math.min(1, q * 8)); } ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; }
function drawCottage(x, y) {            // the little house: warm rooms behind the panes, the tree in one window and Ondra waiting in the other
  for (const [x0, w] of [[18, 25], [76, 25]]) { const g = ctx.createLinearGradient(0, y + 62, 0, y + 84); g.addColorStop(0, '#ffdc92'); g.addColorStop(1, '#e88f3e'); ctx.fillStyle = g; ctx.fillRect(x + x0, y + 62, w, 23); }
  { const g = '#7a4a1e'; for (let i = 0; i < 8; i++) rect(x + 31 - i * 0.8, y + 67 + i * 2, 1 + i * 1.6, 2, i % 2 ? '#3e6a34' : '#2e5628'); rect(x + 31, y + 65, 2, 2, '#fff2b0'); for (let i = 0; i < 6; i++) if (Math.sin(T * 3 + i * 2) > -0.2) rect(x + 28 + (i * 5) % 8, y + 71 + i * 2, 1, 1, ['#fff2b0', '#ff9ab0', '#c8a8ff'][i % 3]); rect(x + 18, y + 83, 25, 1, g); }
  { const wx = x + 89 + Math.sin(T * 0.5) * 1.5, wv = Math.sin(T * 0.35) > 0.2 ? Math.sin(T * 7) * 1.5 : null, c = '#4a2a20'; rect(wx - 2, y + 66, 5, 6, c); rect(wx - 2, y + 65, 5, 2, '#6e4a2a'); rect(wx - 4, y + 72, 9, 13, '#26304e'); rect(wx, y + 72, 1, 8, '#e8dcc8'); if (wv !== null) { rect(wx + 5, y + 68 + (wv > 0 ? 0 : 1), 2, 6, '#26304e'); rect(wx + 5 + wv, y + 66, 2, 2, c); } }       // he waves from time to time
  rect(x + 56, y + 35, 6, 6, '#ffc878'); ctx.drawImage(IMG.dum, Math.round(x), Math.round(y));
  rect(x + 30, y + 62, 1, 23, '#e8dccb'); rect(x + 88, y + 62, 1, 23, '#e8dccb'); rect(x + 18, y + 73, 25, 1, '#e8dccb'); rect(x + 76, y + 73, 25, 1, '#e8dccb');
  additive(() => { for (const wx of [30, 88]) { stamp(stampGlow('255,176,92'), x + wx, y + 74, 46, 0.34); } stamp(stampGlow('255,190,110'), x + 59, y + 38, 14, 0.4);
    for (let i = 0; i < 17; i++) { const q = i / 16, ex = x + 4 + q * 110, ey = y + 56 - (1 - Math.abs(q * 2 - 1)) * 42, a = 0.5 + 0.5 * Math.sin(T * 2 + i * 2.3), c = ['255,210,120', '255,130,150', '140,190,255', '190,140,255'][i % 4]; stamp(stampGlow(c), ex, ey, 6, 0.4 + 0.6 * a); stamp(stampGlow('255,255,240'), ex, ey, 1.8, 0.9); } });      // fairy lights along the roof
}
const HOR = 152, SNOW_TOP = 196, FEET = 223, LANTERN = { x: 300, y: 118 };   // horizon, the surface she wades in, her (buried) feet
function startSnow() {
  scene = 'snow'; MG.cx = 170; MG.vx = 0; MG.flakes = []; MG.caught = 0; MG.need = 12; MG.spawn = 0.3; MG.done = false; MG.keys = {};
  MG.trail = []; MG.lastStep = MG.cx; MG.walk = 0; MG.happy = 0; MG.comet = null; MG.kick = [];
  MG.fg = Array.from({ length: 40 }, () => ({ x: rand(0, VW), y: rand(0, VH), v: rand(30, 50), s: 3 }));      // near, big, fast
  MG.bg = Array.from({ length: 90 }, () => ({ x: rand(0, VW), y: rand(0, VH), v: rand(6, 14), s: 1 }));       // far, tiny, slow
}
const FLAKE = ['..#..', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '..#..'];
function drawFlake(x, y, s, a, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.globalAlpha = a;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (FLAKE[r][c] === '#') ctx.fillRect((c - 2) * s, (r - 3) * s * 0.75, s, Math.max(1, s * 0.75));
  ctx.restore(); ctx.globalAlpha = 1;
}
function pool(x, y, rx, ry, col, a) { ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); glow(0, 0, rx, col, a); ctx.restore(); }
function glow(x, y, r, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
let silC = null;
function drawSnow3(dt) {
  const par = (MG.cx - VW / 2) / VW;                                 // parallax from her position
  drawNight(par, SNOW_TOP);
  // comet (Ježíšek) after the last flake: a glint, then a blazing comet sweeps the sky with a gold and blue tail,
  // lights up the whole night, a shockwave ring and bells as it passes, and it leaves a glittering trail of stardust
  if (MG.comet) {
    const C = MG.comet; C.t += dt; C.trail = C.trail || [];
    const bz = (u, a, b, c, d) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; };
    const u0 = clamp((C.t - 0.8) / 2.8, 0, 1), u = u0 * u0 * (3 - 2 * u0) * 0.8 + u0 * 0.2;
    const hx = bz(u, -70, 110, 270, 480), hy = bz(u, 18, -14, 96, 26);
    const moving = C.t > 0.8 && C.t < 3.6, tf = C.t < 3.6 ? 1 : Math.max(0, 1 - (C.t - 3.6) / 1.8);
    if (moving) { C.trail.push([hx, hy]); if (C.trail.length > 70) C.trail.shift(); }
    ctx.globalCompositeOperation = 'lighter';
    if (C.t < 0.9) glow(20, 20, 30 + C.t * 30, 'rgba(255,240,200,A)', C.t * 0.5);             // the first glint
    const near = moving ? Math.max(0, 1 - Math.abs(hx - VW / 2) / 260) : 0;
    ctx.fillStyle = `rgba(70,62,40,${0.22 * near})`; ctx.fillRect(0, 0, VW, VH);             // the night lights up as it passes
    const n = C.trail.length;
    for (let i = 1; i < n; i++) {
      const [x0, y0] = C.trail[i - 1], [x1, y1] = C.trail[i], f = i / n, w = 1 + 9 * f;
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(110,170,255,${0.22 * f * tf})`; ctx.lineWidth = w * 1.6; ctx.beginPath(); ctx.moveTo(x0, y0 + 3 * (1 - f)); ctx.lineTo(x1, y1 + 3 * (1 - f)); ctx.stroke();   // blue ion tail
      ctx.strokeStyle = `rgba(255,200,110,${0.45 * f * f * tf})`; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();                            // golden dust tail
      ctx.strokeStyle = `rgba(255,255,240,${0.6 * f * f * f * tf})`; ctx.lineWidth = w * 0.35; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();                  // white core
      if (!moving && (i * 7 + Math.floor(C.t * 20)) % 9 === 0) rect(x1 + rand(-4, 4), y1 + rand(-3, 3), 1, 1, '#fff6d0');                                                       // lingering glitter
    }
    if (moving) {
      const pulse = 1 + 0.15 * Math.sin(C.t * 30);
      glow(hx, hy, 80 * pulse, 'rgba(255,214,140,A)', 0.35); glow(hx, hy, 24, 'rgba(255,250,230,A)', 0.9); glow(hx, hy, 9, 'rgba(255,255,255,A)', 1);
      for (let i = 0; i < 8; i++) {                         // lens-flare spikes
        const a = C.t * 1.8 + i * Math.PI / 4, L = (i % 2 ? 14 : 30) * pulse;
        ctx.strokeStyle = `rgba(255,248,220,${i % 2 ? 0.35 : 0.6})`; ctx.lineWidth = i % 2 ? 1 : 1.5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a) * L, hy + Math.sin(a) * L); ctx.stroke();
      }
      rect(hx - 2, hy - 2, 4, 4, '#ffffff');
      for (let k = 0; k < 6; k++) particles.push({ x: hx + rand(-3, 3), y: hy + rand(-3, 3), vx: rand(-40, 10), vy: rand(-10, 30), g: 18, life: rand(0.8, 2.4), c: ['#fff3c0', '#ffffff', '#ffd84a', '#a8d8ff'][k % 4], s: Math.random() < 0.3 ? 2 : 1 });
    }
    if (C.t > 2.2 && C.t < 3.2) {                           // shockwave ring as it passes overhead
      if (!C.ring) { C.ring = [hx, hy]; whooshChime(); }
      const r = (C.t - 2.2) * 150, a = 1 - (C.t - 2.2);
      ctx.strokeStyle = `rgba(255,236,190,${0.5 * a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(C.ring[0], C.ring[1], r, r * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgba(160,200,255,${0.3 * a})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(C.ring[0], C.ring[1], r * 0.7, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    if (C.t > 5.6 && !C.done) { C.done = true; setTimeout(() => { startReturn(); }, 700); }
  }
  // far hills, two forests, the house with chimney smoke and the lantern, each moving at its own depth
  ctx.fillStyle = '#141a3e'; ctx.beginPath(); ctx.moveTo(0, HOR + 4); for (let x = 0; x <= VW; x += 5) ctx.lineTo(x, 124 + Math.sin((x + par * 12) / 50) * 8 + Math.sin((x + par * 12) / 17) * 2); ctx.lineTo(VW, HOR + 4); ctx.fill();
  ctx.drawImage(IMG.lesA, snapPx(-40 - par * 20), HOR - 66); additive(() => { ctx.globalAlpha = 0.16; ctx.drawImage(stampGlow('110,130,230'), -100, HOR - 44, 600, 70); });         // mist between the forests
  ctx.drawImage(IMG.lesB, snapPx(-52 - par * 34), HOR + 4 - 86);
  const hx = snapPx(-14 - par * 44), hy0 = HOR + 9 - 98, lx = LANTERN.x - par * 62;
  chimneySmoke(hx + 84, hy0 + 2); drawCottage(hx, hy0);
  // far snowfall
  for (const f of MG.bg) { f.y += f.v * dt; f.x += Math.sin(T + f.y / 30) * 4 * dt; if (f.y > HOR + 20) { f.y = -2; f.x = rand(0, VW); } rect(f.x, f.y, 1, 1, '#b8c4ec'); }
  // snow field: moonlit blue meadow receding to the horizon, warm where the lights fall
  const sg = ctx.createLinearGradient(0, HOR + 6, 0, SNOW_TOP); sg.addColorStop(0, '#2c3664'); sg.addColorStop(1, '#4a5890');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(0, VH); for (let x = 0; x <= VW; x += 4) ctx.lineTo(x, HOR + 6 + Math.sin((x + par * 40) / 37) * 1.6 + Math.sin((x + par * 40) / 11) * 0.5); ctx.lineTo(VW, VH); ctx.fill();
  additive(() => { for (const w of [18, 76]) for (const q of [1, 0.7]) { const x0 = hx + w, g2 = ctx.createLinearGradient(0, HOR + 8, 0, HOR + 40); g2.addColorStop(0, 'rgba(255,180,96,0.3)'); g2.addColorStop(1, 'rgba(255,180,96,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(x0 + 12 - 12 * q, HOR + 8); ctx.lineTo(x0 + 12 + 12 * q, HOR + 8); ctx.lineTo(x0 + 24 + 22 * q, HOR + 40); ctx.lineTo(x0 + 24 - 22 * q, HOR + 40); ctx.fill(); } });      // the windows lie on the snow as slanted patches of light
  for (let k = 0; k < 5; k++) { const y = HOR + 6 + k * 8, ph = k * 40 + par * (10 + k * 8); ctx.fillStyle = `rgba(190,204,240,${0.08 + k * 0.03})`; ctx.beginPath(); ctx.moveTo(0, y + 4); for (let x = 0; x <= VW; x += 8) ctx.lineTo(x, y + Math.sin((x + ph) / (30 + k * 10)) * (1.5 + k * 0.6)); ctx.lineTo(VW, y + 6); ctx.fill(); }   // drifts
  pool(lx, 176, 130, 20, 'rgba(255,196,116,A)', 0.5);
  ctx.fillStyle = 'rgba(14,16,48,0.45)'; ctx.beginPath(); ctx.ellipse(lx, 174, 12, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.drawImage(IMG.lucerna, snapPx(lx - 14), 172 - 64);
  { const fl = 1 + 0.03 * Math.sin(T * 11) * Math.sin(T * 6.1); additive(() => { stamp(stampGlow('255,190,104'), lx, 122, 100 * fl, 0.5); stamp(stampGlow('255,226,160'), lx, 122, 20, 0.7); for (const q of [1, 0.6]) { const g2 = ctx.createLinearGradient(0, 126, 0, 182); g2.addColorStop(0, 'rgba(255,200,120,0.13)'); g2.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(lx - 5, 126); ctx.lineTo(lx + 5, 126); ctx.lineTo(lx + 58 * q, 182); ctx.lineTo(lx - 58 * q, 182); ctx.fill(); } });
    for (let i = 0; i < 26; i++) { const q = (T * 0.07 * (1 + i % 3 * 0.3) + i * 0.137) % 1, x = lx + Math.sin(i * 7.1) * 12 + Math.sin(i * 7.1) * 34 * q + Math.sin(T + i) * 3, y = 112 + q * 64; ctx.globalAlpha = 0.8 * Math.sin(q * Math.PI); ctx.fillStyle = '#ffe6b0'; ctx.fillRect(x, y, 1, 1); } ctx.globalAlpha = 1; }      // flakes caught in the lantern light
  for (let k = 0; k < 50; k++) { const x = (k * 53 + 17) % VW, y = HOR + 2 + (k * 7) % 42; rect(x, y, 1, 1, Math.sin(T * 3 + k) > 0.7 ? '#ffffff' : '#9aa6d4'); }   // glitter
  // movement: she runs around, knee-deep
  const acc = 520, maxv = 120;
  let want = 0;
  if (MG.keys.ArrowLeft) want = -1; if (MG.keys.ArrowRight) want = 1;
  if (MG.target != null && Math.abs(MG.target - MG.cx) > 4) want = Math.sign(MG.target - MG.cx);
  MG.vx += want * acc * dt; MG.vx *= want ? 0.92 : 0.82; MG.vx = clamp(MG.vx, -maxv, maxv);
  MG.cx = clamp(MG.cx + MG.vx * dt, 30, VW - 30);
  const moving = Math.abs(MG.vx) > 12;
  if (moving && Math.abs(MG.cx - MG.lastStep) > 9) {
    MG.trail.push({ x: MG.cx, y: SNOW_TOP + 1 + rand(-1, 1) }); MG.lastStep = MG.cx; if (MG.trail.length > 120) MG.trail.shift();
    for (let k = 0; k < 4; k++) particles.push({ x: MG.cx + rand(-8, 8), y: SNOW_TOP - 2, vx: -MG.vx * rand(0.1, 0.4) + rand(-20, 20), vy: rand(-70, -30), g: 200, life: rand(0.4, 0.8), c: '#e8eeff', s: Math.random() < 0.4 ? 2 : 1 });
  }
  // big flakes
  if (!MG.done) { MG.spawn -= dt; if (MG.spawn <= 0) { MG.spawn = rand(0.6, 1.1); MG.flakes.push({ x: rand(40, VW - 40), y: -12, v: rand(15, 24), w: rand(0, 6), s: Math.random() < 0.5 ? 3 : 2, r: rand(0, 3), vr: rand(-1, 1) }); } }
  if (moving) MG.walk += dt * Math.abs(MG.vx) / 95;
  const bob = moving ? Math.abs(Math.sin(MG.walk * 12.5 / 8 * Math.PI * 2)) * 1.4 : 0;
  const mouthY = FEET - 125 + 36 - bob, sx = MG.cx;
  let near = false;
  for (const fl of MG.flakes) {
    fl.y += fl.v * dt; fl.x += Math.sin(T * 1.3 + fl.w) * 14 * dt; fl.r += fl.vr * dt;
    if (fl.y > mouthY - 45 && fl.y < mouthY + 2 && Math.abs(fl.x - sx) < 16) near = true;
    if (!fl.got && !MG.done && Math.abs(fl.y - mouthY) < 6 && Math.abs(fl.x - sx) < 10) {
      fl.got = 1; MG.caught++; MG.happy = 0.9; sfx(880 + MG.caught * 40, 0.2, 'triangle', 0.08); burst(sx, mouthY, 14, ['#ffffff', '#cfe4ff', '#ffe7a0'], 40, 20);
      if (MG.caught >= MG.need && !MG.done) { MG.done = true; MG.comet = { t: 0 }; whoosh(); [1.7, 1.95, 2.2, 2.45, 2.7, 3.1, 3.5].forEach((d, i) => bell(d + (i % 2) * 0.05)); }
    }
  }
  MG.flakes = MG.flakes.filter(fl => !fl.got && fl.y < SNOW_TOP + 2);
  MG.happy -= dt;
  sab.expr = MG.comet && MG.comet.t < 4.2 ? 'prekvapeni' : MG.happy > 0 ? 'smich' : near ? 'prekvapeni' : (MG.done ? 'smich' : 'usmev');
  const f = moving ? fi('w' + (MG.vx > 0 ? 'r' : 'l') + Math.floor(MG.walk * 12.5) % 8) : fi(faceFrame(sab));
  // the hole she stands in (dark pocket behind her legs)
  ctx.fillStyle = 'rgba(30,36,80,0.7)'; ctx.beginPath(); ctx.ellipse(sx, SNOW_TOP + 1, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
  const iy = FEET - 125 - bob;
  // the lantern, the windows, the moon and finally the comet all light her; whichever is nearer wins
  { const C = MG.comet, cHot = C && C.t > 0.8 && C.t < 3.8 ? Math.sin((C.t - 0.8) / 3 * Math.PI) : 0, lit = [{ x: lx, y: 122, r: 150, c: [255, 190, 110], a: 0.75 }, { x: hx + 90, y: 150, r: 110, c: [255, 180, 100], a: 0.4 }, { x: sx, y: 130, r: 200, c: [255, 224, 160], a: 0.8 * cHot }];
    buildLight([158, 156, 200], lit); const kl = keyLight(sx, lit);
    const c = litSprite(q => q.drawImage(IMG.sabriela_noc, f * 64, 0, 64, 128, 0, 0, 64, 128), q => { charLight((sx - 32) / 2, iy / 2); q.drawImage(LC.c, 0, 0, 64, 128); },
      [['L', kl.l > 0.12 ? kl.cl : [150, 176, 255], Math.max(0.3, kl.l * 0.9)], ['R', kl.r > 0.12 ? kl.cr : [150, 176, 255], Math.max(0.3, kl.r * 0.9)]], (r, sd) => r.drawImage(RIMS.sabriela_noc[sd], f * 64, 0, 64, 128, 0, 0, 64, 128));
    ctx.save(); ctx.translate(snapPx(sx), FEET); ctx.rotate(moving ? Math.sign(MG.vx) * 0.03 : 0); ctx.drawImage(c, -32, iy - FEET, 64, 128); ctx.restore();
    if (!moving) for (let i = 0; i < 5; i++) { const q = (T * 0.32 + i * 0.05) % 1; if (q < 0.55) { ctx.imageSmoothingEnabled = true; stamp(stampGlow('210,220,250'), sx + 3 + q * 22 + i, mouthY - 1 - q * 9, 3 + q * 9, 0.2 * (1 - q / 0.55)); ctx.imageSmoothingEnabled = false; } } ctx.globalAlpha = 1; }      // her breath in the frost
  // the powder in front of her: she is in it up to the knees, heaped up around her legs
  const surf = x => SNOW_TOP + Math.sin(x / 13 + 1) * 1.5 + Math.sin(x / 31) * 2 - Math.max(0, 8 - Math.abs(x - sx) / 2.4);
  const fs = ctx.createLinearGradient(0, SNOW_TOP - 8, 0, VH); fs.addColorStop(0, '#8e9cd0'); fs.addColorStop(0.35, '#5a68a4'); fs.addColorStop(1, '#262e62');
  ctx.fillStyle = fs; ctx.beginPath(); ctx.moveTo(0, VH); for (let x = 0; x <= VW; x += 3) ctx.lineTo(x, surf(x)); ctx.lineTo(VW, VH); ctx.fill();
  pool(lx, SNOW_TOP + 8, 110, 14, 'rgba(255,210,140,A)', 0.3);
  for (let x = 0; x <= VW; x += 3) { const y = surf(x); rect(x, y, 3, 1, '#b0bce4'); rect(x, y + 1, 3, 1, '#8894c4'); }
  // her furrow through the powder
  for (const p of MG.trail) { if (Math.abs(p.x - sx) < 10) continue; const yy = surf(p.x); ctx.fillStyle = 'rgba(52,62,120,0.35)'; ctx.beginPath(); ctx.ellipse(p.x, yy + 2, 5, 1.6, 0, 0, Math.PI * 2); ctx.fill(); rect(p.x - 4, yy + 3, 8, 1, 'rgba(230,238,255,0.45)'); }
  // her shadow, cast on the snow by the lantern behind her (towards the viewer, away from the light)
  { const away = clamp((sx - lx) / 70, -1.6, 1.6), al = clamp(1 - Math.abs(sx - lx) / 260, 0.25, 0.6);
    if (!silC) { silC = document.createElement('canvas'); silC.width = 64; silC.height = 128; }
    const c = silC.getContext('2d'); c.clearRect(0, 0, 64, 128); c.globalCompositeOperation = 'source-over'; c.drawImage(IMG.sabriela_noc, f * 64, 0, 64, 100, 0, 0, 64, 100);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = '#141838'; c.fillRect(0, 0, 64, 128);
    ctx.save(); ctx.globalAlpha = al; ctx.translate(sx, SNOW_TOP + 3); ctx.transform(1, 0, -away * 0.55, -0.26, 0, 0); ctx.drawImage(silC, 0, 0, 64, 100, -32, -100, 64, 100); ctx.restore(); }
  // moon shadow: soft, short, to the left
  ctx.fillStyle = 'rgba(20,24,60,0.25)'; ctx.beginPath(); ctx.ellipse(sx - 10, SNOW_TOP + 5, 18, 3, 0, 0, Math.PI * 2); ctx.fill();
  const fgS = ctx.createLinearGradient(0, SNOW_TOP + 10, 0, VH); fgS.addColorStop(0, 'rgba(40,48,100,0)'); fgS.addColorStop(1, 'rgba(20,24,60,0.55)'); ctx.fillStyle = fgS; ctx.fillRect(0, SNOW_TOP + 10, VW, VH);
  for (let k = 0; k < 30; k++) { const x = (k * 71 + 5) % VW, y = SNOW_TOP + 8 + (k * 11) % 24; if (Math.sin(T * 2.5 + k * 1.7) > 0.75) rect(x, y, 1, 1, '#ffffff'); }   // glitter in front
  for (const fl of MG.flakes) { glow(fl.x, fl.y, 10, 'rgba(200,220,255,A)', 0.25); ctx.fillStyle = '#ffffff'; drawFlake(fl.x, fl.y, fl.s, 1, fl.r); }
  updParticles(dt);
  // near snowfall in front, slightly blurred feel
  ctx.imageSmoothingEnabled = true; MG.fg.forEach((p, i) => { p.y += p.v * (i % 6 ? 1 : 1.8) * dt; p.x += Math.sin(T * 0.8 + p.y / 25) * 10 * dt; if (p.y > VH + 8) { p.y = -8; p.x = rand(0, VW); } if (i % 6) { ctx.globalAlpha = 0.75; ctx.fillStyle = '#e8eeff'; ctx.fillRect(p.x, p.y, 2, 2); } else stamp(stampDisc('190,205,250'), p.x, p.y, 6 + i % 5, 0.3); }); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < 6; i++) { const x = ((T * (5 + i * 2) * (i % 2 ? 1 : -1) + i * 140) % (VW + 300) + VW + 300) % (VW + 300) - 150; ctx.fillStyle = `rgba(120,130,180,${0.06 + (i % 3) * 0.02})`; ctx.beginPath(); ctx.ellipse(x, HOR + 4 + i * 7, 120, 6 + i, 0, 0, Math.PI * 2); ctx.fill(); }   // mist
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, 90, VW / 2, VH / 2, 260); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,8,0.42)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  if (!MG.comet) { drawPanel(8, 8, 92, 19, 0.8); for (let i = 0; i < MG.need; i++) { const on = i < MG.caught, x = 17 + i * 6.6; if (on) additive(() => stamp(stampGlow('190,215,255'), x + 0.5, 17.5, 6, 0.7)); rect(x, 15, 1, 5, on ? '#ffffff' : '#2f8a74'); rect(x - 2, 17, 5, 1, on ? '#ffffff' : '#2f8a74'); } }
  if (MG.comet && MG.comet.t > 2.6) {
    const C = MG.comet, msg = 'Cink cink... Ježíšek!', nch = Math.min(msg.length, Math.floor((C.t - 2.6) * 16));
    ctx.globalCompositeOperation = 'lighter'; glow(VW / 2, 70, 90, 'rgba(255,214,140,A)', 0.18 * Math.min(1, (C.t - 2.6))); ctx.globalCompositeOperation = 'source-over';
    text(msg.slice(0, nch), VW / 2 + 1, 62, 18, 'rgba(60,30,0,0.6)', 'center', true); text(msg.slice(0, nch), VW / 2, 61, 18, '#fff3c0', 'center', true);
    if (Math.random() < 0.3) particles.push({ x: VW / 2 + rand(-90, 90), y: rand(56, 84), vx: 0, vy: rand(-10, 10), g: 0, life: rand(0.4, 0.9), c: '#ffffff', s: 1 });
    if (C.t > 5.2) { ctx.globalAlpha = Math.min(1, (C.t - 5.2) / 1.1); rect(0, 0, VW, VH, '#fff4dc'); ctx.globalAlpha = 1; }
  }
  else if (!MG.done) drawHint('Pobíhej ve sněhu a chytej obří vločky do pusy', 208);
}

// ---------- the letter + ending ----------
// ---------- the letter: a snowy owl, a sealed envelope she breaks open, parchment that unfolds, magic ink ----------
const LT = { stage: 'arrive', t: 0, drag: null, pull: 0, crumbs: [], hint: 0 };
const ENV = { x: 140, y: 100, w: 120, h: 76 };
const SEAL = { x: 200, y: 140, r: 10 };
function crackSound() { sfx(180, 0.06, 'square', 0.05); setTimeout(() => sfx(120, 0.08, 'square', 0.04), 50); if (!AC) return; const n = AC.createBufferSource(), b = AC.createBuffer(1, AC.sampleRate * 0.12, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); n.buffer = b; const g = AC.createGain(); g.gain.value = 0.18; n.connect(g); g.connect(AC.destination); n.start(); }
function paperSound(len = 0.4) { if (!AC) return; const n = AC.createBufferSource(), b = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.3 + 0.7 * Math.random() * Math.sin(i / d.length * Math.PI)); n.buffer = b; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; const g = AC.createGain(); g.gain.value = 0.07; n.connect(f); f.connect(g); g.connect(AC.destination); n.start(); }
function letterDown(x, y) {
  if (LT.stage === 'seal' && Math.hypot(x - SEAL.x, y - SEAL.y) < SEAL.r + 10) {
    LT.stage = 'crack'; LT.t = 0; crackSound(); sab.expr = 'prekvapeni';
    for (let i = 0; i < 14; i++) LT.crumbs.push({ x: SEAL.x + rand(-4, 4), y: SEAL.y + rand(-4, 4), vx: rand(-40, 40), vy: rand(-70, -20), life: rand(0.8, 1.6) });
    burst(SEAL.x, SEAL.y, 26, ['#fff3b0', '#f6ead0', '#ffd27a'], 70, 60);
  } else if (LT.stage === 'pull') LT.drag = y;
  else if (LT.stage === 'seal') LT.hint = 1;
  else if (LT.stage === 'read' && LT.done) startEnd();
}
function letterMove(x, y) { if (LT.stage === 'pull' && LT.drag !== null) { LT.pull = clamp(LT.pull + (LT.drag - y) / 60, 0, 1); LT.drag = y; if (Math.random() < 0.1) paperSound(0.08); } }
function letterUp() { if (LT.stage === 'pull') { LT.auto = true; LT.drag = null; } }
function drawParchment(x, y, w, h, fold = 1) {
  rect(x + 2, y + 3, w, h, 'rgba(0,0,0,0.35)');
  rect(x, y, w, h, '#e2cfa0'); rect(x + 2, y + 2, w - 4, h - 4, '#ead9b0');
  const hsh = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 70; i++) rect(x + 3 + hsh(i) * (w - 8), y + 3 + hsh(i + 99) * (h - 6), 1 + (i % 3 === 0 ? 1 : 0), 1, i % 3 ? '#e6d4a4' : '#f8eed2');   // fibres
  for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.12; ctx.fillStyle = '#c8a870'; ctx.beginPath(); ctx.ellipse(x + hsh(i + 7) * w, y + hsh(i + 17) * h, 6 + hsh(i + 3) * 10, 4 + hsh(i + 5) * 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }   // age stains
  if (h > 120) { ctx.strokeStyle = 'rgba(176,140,70,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x + 7.5, y + 7.5, w - 15, h - 15); ctx.strokeStyle = 'rgba(176,140,70,0.35)'; ctx.strokeRect(x + 10.5, y + 10.5, w - 21, h - 21);
    for (const [cx, cy, sx, sy] of [[x + 8, y + 8, 1, 1], [x + w - 9, y + 8, -1, 1], [x + 8, y + h - 9, 1, -1], [x + w - 9, y + h - 9, -1, -1]]) { ctx.strokeStyle = 'rgba(28,106,88,0.8)'; ctx.beginPath(); ctx.moveTo(cx, cy + sy * 12); ctx.quadraticCurveTo(cx + sx * 2, cy + sy * 2, cx + sx * 12, cy); ctx.stroke(); rect(cx + sx * 3, cy + sy * 3, 2, 2, '#c8402f'); } }
  rect(x, y, w, 1, '#d8c494'); rect(x, y + h - 1, w, 1, '#c8b080'); rect(x, y, 1, h, '#dcc89a'); rect(x + w - 1, y, 1, h, '#c8b080');
  for (let k = 1; k < 3; k++) { const fy = Math.round(y + h * k / 3); ctx.globalAlpha = 0.6 * fold; rect(x + 1, fy, w - 2, 1, '#d4c090'); rect(x + 1, fy + 1, w - 2, 1, '#fbf3dc'); ctx.globalAlpha = 1; }
  for (const [cx, cy] of [[x, y], [x + w - 6, y], [x, y + h - 6], [x + w - 6, y + h - 6]]) { rect(cx + 1, cy + 1, 4, 4, '#d8c494'); rect(cx + 2, cy + 2, 2, 2, '#b89860'); }
}
function drawSeal(x, y, cracked = 0) {
  const R = (dx, dy, w, h, c) => rect(x + dx, y + dy, w, h, c);
  const wax = '#8a1c2a', hi = '#c43a4a', sh = '#5a0e18';
  const half = (sx) => { ctx.save(); ctx.translate(sx * cracked * 9, cracked * 6); if (cracked) { ctx.translate(x, y); ctx.rotate(sx * cracked * 0.5); ctx.translate(-x, -y); }
    ctx.beginPath(); ctx.rect(sx < 0 ? x - 14 : x, y - 14, 14, 28); ctx.clip();
    ctx.fillStyle = wax; ctx.beginPath(); for (let a = 0; a <= 36; a++) { const ang = a / 36 * Math.PI * 2, r = 10.5 + Math.sin(a * 2.3) * 1.1 + Math.sin(a * 5.1) * 0.7; a ? ctx.lineTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r) : ctx.moveTo(x + r, y); } ctx.fill();   // squashed wax edge
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(x + 0.5, y + 1, 10, 0.2, Math.PI - 0.2); ctx.fill(); ctx.fillStyle = wax; ctx.beginPath(); ctx.arc(x, y - 0.5, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = wax; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    R(-3, -3, 2, 1, hi); R(1, -3, 2, 1, hi); R(-4, -2, 8, 2, hi); R(-3, 0, 6, 1, hi); R(-2, 1, 4, 1, hi); R(-1, 2, 2, 1, hi);   // a heart pressed into the wax
    R(-6, -8, 3, 1, '#e86a7a'); R(-8, -6, 1, 3, '#e86a7a');
    ctx.restore(); };
  half(-1); half(1);
}
function drawBigOwl(x, y, t) {     // ~44x60 px snowy owl on a carved perch: round body, facial disc, golden eyes, barring, slow head turns
  const blink = (t % 4.2) > 4.05, look = Math.sin(t * 0.45) > 0.7 ? 2 : Math.sin(t * 0.45) < -0.8 ? -2 : 0, bob = Math.round(Math.sin(t * 1.6) * 0.6);
  const W = '#f6f6fa', G = '#d6dae6', D = '#7c8294', E = (cx, cy, rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x + cx, y + cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); };
  rect(x - 26, y + 30, 52, 4, '#4a2e1e'); rect(x - 26, y + 30, 52, 1, '#7a5034'); rect(x - 24, y + 34, 4, 24, '#3a2418'); rect(x + 20, y + 34, 4, 24, '#3a2418');   // perch
  E(0, 30, 18, 3, 'rgba(0,0,0,0.3)');
  E(0, 12 + bob, 16, 19, G); E(-1, 11 + bob, 15, 18, W);                                  // body
  E(-12, 14 + bob, 6, 15, G); E(12, 14 + bob, 6, 15, G); E(-12, 13 + bob, 5, 13, W); E(12, 13 + bob, 5, 13, W);   // folded wings
  for (const [px, py] of [[-14, 10], [-12, 16], [-14, 21], [12, 12], [14, 18], [11, 23], [-5, 14], [3, 18], [-2, 24], [6, 10], [-8, 20], [8, 25]]) { rect(x + px, y + py + bob, 2, 1, D); rect(x + px + 1, y + py + 1 + bob, 1, 1, G); }   // dark barring
  rect(x - 15, y + 25 + bob, 4, 3, D); rect(x + 11, y + 25 + bob, 4, 3, D);               // wing tips
  const hx = look, hy = -10 + bob;
  E(hx, hy, 14, 12, G); E(hx, hy - 1, 13, 11, W);                                         // head
  E(hx - 5, hy, 6, 6, '#ffffff'); E(hx + 5, hy, 6, 6, '#ffffff');                          // facial disc
  for (const [px, py] of [[-9, -8], [-3, -10], [4, -9], [9, -7]]) rect(x + hx + px, y + hy + py, 1, 1, D);
  if (blink) { rect(x + hx - 8, y + hy - 1, 6, 1, D); rect(x + hx + 2, y + hy - 1, 6, 1, D); }
  else for (const ex of [-5, 5]) { E(hx + ex, hy, 3.6, 3.6, '#e8b420'); E(hx + ex, hy, 2.8, 2.8, '#f6d040'); E(hx + ex + look * 0.4, hy, 1.7, 1.7, '#141014'); rect(x + hx + ex - 1, y + hy - 2, 1, 1, '#ffffff'); }
  ctx.fillStyle = '#4a4038'; ctx.beginPath(); ctx.moveTo(x + hx - 1.5, y + hy + 3); ctx.lineTo(x + hx + 1.5, y + hy + 3); ctx.lineTo(x + hx, y + hy + 6); ctx.fill();   // beak
  for (const fx of [-6, 3]) { rect(x + fx, y + 28, 4, 2, '#e8e8ee'); rect(x + fx, y + 30, 1, 2, '#2a2420'); rect(x + fx + 2, y + 30, 1, 2, '#2a2420'); }   // feathered feet, talons
}
function drawLetterScene(dt) {
  LT.t += dt; const t = LT.t;
  ctx.fillStyle = '#3a2420'; ctx.fillRect(0, 176, VW, 48); rect(0, 176, VW, 1, '#8a5a40'); rect(0, 177, VW, 1, '#5a3a2c'); for (let y = 184; y < VH; y += 10) rect(0, y, VW, 1, '#2e1c18'); for (let i = 0; i < 40; i++) rect((i * 67) % VW, 179 + (i * 13) % 44, 14 + i % 9, 1, i % 2 ? '#442c26' : '#33201b');      // the table in front of the sofa
  // the owl perched on the left, watching
  drawBigOwl(64, 118, t);
  const e = ENV;
  if (LT.stage === 'arrive') { const k = ease(t / 1.2); ctx.globalAlpha = k; ctx.save(); ctx.translate(0, (1 - k) * -30); drawEnvelope(0, 0); ctx.restore(); ctx.globalAlpha = 1; if (t > 1.2) { LT.stage = 'seal'; LT.t = 0; } return; }
  if (LT.stage === 'seal' || LT.stage === 'crack') { drawEnvelope(LT.stage === 'crack' ? Math.min(1, t / 0.5) : 0, 0);
    if (LT.stage === 'seal') { const p = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalCompositeOperation = 'lighter'; glow(SEAL.x, SEAL.y, 22 + p * 4, 'rgba(255,200,230,A)', 0.25 + p * 0.2); ctx.globalCompositeOperation = 'source-over';
      if (t > 1.5 || LT.hint) { ctx.globalAlpha = 0.6 + 0.4 * p; text('Zlom pečeť', VW / 2, 206, 11, '#ffe7c0', 'center', true); ctx.globalAlpha = 1; } }
    if (LT.stage === 'crack' && t > 0.7) { LT.stage = 'flap'; LT.t = 0; paperSound(0.5); } }
  else if (LT.stage === 'flap') { const k = ease(t / 0.9); drawEnvelope(1, k); if (t > 1.1) { LT.stage = 'pull'; LT.t = 0; LT.pull = 0; LT.auto = false; } }
  else if (LT.stage === 'pull') { if (LT.auto) LT.pull = Math.min(1, LT.pull + dt * 1.6);
    drawEnvelope(1, 1, LT.pull);
    if (LT.pull < 0.3) { const p = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalAlpha = 0.6 + 0.4 * p; text('Vytáhni dopis', VW / 2, 206, 11, '#ffe7c0', 'center', true); ctx.globalAlpha = 1; rect(VW / 2 - 1, 186 - p * 4, 3, 6, '#ffe7c0'); rect(VW / 2 - 3, 186 - p * 4, 7, 2, '#ffe7c0'); }
    if (LT.pull >= 1) { LT.stage = 'unfold'; LT.t = 0; paperSound(0.7); sab.expr = 'placka'; } }
  else if (LT.stage === 'unfold' || LT.stage === 'read') {
    const k = LT.stage === 'read' ? 1 : ease(t / 1.4), w = 236, hFull = 196, h = Math.round(68 + (hFull - 68) * k), x = (VW - w) / 2, y = Math.round((LT.stage === 'read' ? 108 : 112 - 4 * k) - h / 2);
    ctx.globalAlpha = Math.max(0, 1 - k * 2); drawEnvelope(1, 1, 1, true); ctx.globalAlpha = 1;
    drawParchment(x, y, w, h, 1 - k * 0.6);
    if (LT.stage === 'unfold' && t > 1.5) { LT.stage = 'read'; LT.t = 0; burst(VW / 2, 112, 40, ['#fff3b0', '#f6ead0', '#ffd27a'], 90, 30); bell(); }
    if (LT.stage === 'read') {
      // magic ink: each line writes itself in, a golden spark rides the pen
      let py = y + 16; const thanks = LETTER[8].at;
      if (t > thanks) additive(() => { ctx.save(); ctx.scale(1, 0.3); stamp(stampGlow('255,196,110'), x + 84, (y + 153) / 0.3, 95, 0.22 * Math.min(1, (t - thanks) / 2) * (0.85 + 0.15 * Math.sin(T * 2))); ctx.restore(); });      // the paper warms up under the last sentence
      for (const [ln, size, dy, , cps, at = 0] of LETTER.map(l => [...l, l.at])) { const n = clamp(Math.floor((t - at) * cps), 0, ln.length);
        if (n > 0) text(ln.slice(0, n), x + 17, py, size, '#3a1e28', 'left', true);
        if (n > 0 && n < ln.length) { ctx.font = `${size * 1.2}px Hra, sans-serif`; glow(x + 17 + ctx.measureText(ln.slice(0, n)).width, py + size * 0.6, 6, 'rgba(255,220,140,A)', 0.8); }
        py += dy; }
      ctx.globalAlpha = Math.min(1, Math.max(0, (t - 3) / 1)); drawSeal(x + w - 28, y + h - 22); ctx.globalAlpha = 1;
      LT.done = t > LETTER.end + 2.5;
      if (t < thanks - 1.5 && Math.random() < 0.03) burst(rand(30, 370), rand(10, 60), 6, ['#ffe680', '#f6ead0', '#9cc4ff'], 40, 20);      // it falls quiet before the end
    }
  }
  for (const c of LT.crumbs) { c.life -= dt; c.vy += 200 * dt; c.x += c.vx * dt; c.y += c.vy * dt; if (c.life > 0) rect(c.x, Math.min(c.y, 176), 2, 2, c.life > 0.6 ? '#8a1c2a' : '#5a0e18'); }
  LT.crumbs = LT.crumbs.filter(c => c.life > 0);
}
function drawEnvelope(crack, flap, pull = 0, noSeal = false) {
  const { x, y, w, h } = ENV, dark = '#d8c49a', paper = '#e9dab4', edge = '#b89a68';
  rect(x + 3, y + 4, w, h, 'rgba(0,0,0,0.4)');
  const drawFlap = () => {   // top flap: closed (pointing down) → opens up (flipped above, behind the letter)
    const fh = h * 0.6 * (1 - 2 * flap);
    ctx.fillStyle = flap > 0.5 ? '#cdb888' : '#e6d6ae'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w / 2, y + fh); ctx.lineTo(x + w, y); ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y + 0.5); ctx.lineTo(x + w / 2, y + fh); ctx.lineTo(x + w, y + 0.5); ctx.stroke(); };
  if (flap > 0.5) drawFlap();
  // letter sliding out (behind the front)
  if (pull > 0) { const ly = Math.round(y + 6 - pull * 70); drawParchment(x + 8, ly, w - 16, h - 10, 1); }
  rect(x, y, w, h, paper);
  // front pocket: the two side flaps and the bottom flap folded in
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w / 2, y + h * 0.5); ctx.lineTo(x + w, y + h); ctx.fill();
  ctx.fillStyle = '#e2d0a6'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.42, y + h * 0.56); ctx.lineTo(x, y + h); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w * 0.58, y + h * 0.56); ctx.lineTo(x + w, y + h); ctx.fill();
  rect(x, y, w, 1, edge); rect(x, y + h - 1, w, 1, edge); rect(x, y, 1, h, edge); rect(x + w - 1, y, 1, h, edge);
  // the address, written in ink with a flourish
  if (!pull) { text('Sabriela', x + w / 2, y + h - 23, 12.5, '#1f5a3a', 'center', true); text('Gauč pod dekou, u stromečku', x + w / 2, y + h - 9.5, 6.25, '#1f5a3a', 'center', false); }
  if (flap <= 0.5) drawFlap();
  if (!noSeal && flap < 0.5 && !pull) drawSeal(SEAL.x, SEAL.y, crack);
}
const DUST = Array.from({ length: 34 }, () => ({ x: rand(0, VW), y: rand(0, VH), v: rand(3, 9), w: rand(0, 6), s: rand(1.5, 4) }));
function drawLetter(dt) {
  fade = Math.min(1, fade + dt * 0.8);
  sparkLit = true; backdrop(96 + Math.sin(T * 0.15) * 4, 14, 190, dt, 1.25);        // the dark room with the tree, far out of focus
  { const g = ctx.createRadialGradient(VW / 2, 120, 30, VW / 2, 120, 240); g.addColorStop(0, 'rgba(40,18,40,0.25)'); g.addColorStop(1, 'rgba(10,5,18,0.72)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }
  const fl = 0.92 + 0.05 * Math.sin(T * 12) * Math.sin(T * 5) + 0.03 * Math.sin(T * 19);
  pixelPass(() => { drawLetterScene(dt);
    ctx.globalCompositeOperation = 'source-atop'; const g = ctx.createRadialGradient(336, 150, 10, 300, 130, 330); g.addColorStop(0, 'rgba(255,170,80,0.10)'); g.addColorStop(0.35, 'rgba(120,50,40,0.10)'); g.addColorStop(1, 'rgba(18,8,38,0.72)'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); ctx.globalCompositeOperation = 'source-over';      // candle light from the right, only on what is really there
    updParticles(dt); });
  { const x = 346, y = 178; rect(x - 6, y + 8, 13, 4, '#a8803a'); rect(x - 6, y + 8, 13, 1, '#f0cc80'); rect(x - 3, y - 14, 7, 22, '#f0dcc0'); rect(x + 2, y - 14, 2, 22, '#c8a888'); rect(x - 3, y - 14, 7, 1, '#fff6e0'); rect(x, y - 16, 1, 2, '#2a1a14');
    candleFlame(x, y - 15, Math.sin(T * 12) * Math.sin(T * 5) * 1.2, 1.2, fl); additive(() => { ctx.save(); ctx.scale(1, 0.2); stamp(stampGlow('255,170,90'), x, (y + 12) / 0.2, 80, 0.4 * fl); ctx.restore(); }); }
  additive(() => { for (const d of DUST) { d.y -= d.v * dt; d.x += Math.sin(T * 0.6 + d.w) * 4 * dt; if (d.y < -4) { d.y = VH + 4; d.x = rand(0, VW); } stamp(stampGlow(d.w > 3 ? '255,214,130' : '255,240,210'), d.x, d.y, d.s, 0.5 + 0.4 * Math.sin(T * 1.6 + d.w * 3)); } });       // golden dust instead of snow: we are indoors
  if (LT.stage === 'read' && LT.done) drawHint('Ťukni, až budeš chtít', 209, 0.7 + 0.3 * Math.sin(T * 3));
  if (fade < 1) { ctx.globalAlpha = 1 - fade; rect(0, 0, VW, VH, '#000'); ctx.globalAlpha = 1; }
}

// ---------- the ending: the camera pulls out of the window, and the whole evening stays behind the glass ----------
const END = { t: 0, comet: 0 };
const END_BTN = [{ x: 62, w: 128, t: 'Přečíst si dopis znovu' }, { x: 210, w: 128, t: 'Hrát od začátku' }];
const endSnow = Array.from({ length: 130 }, (_, i) => ({ x: rand(0, VW), y: rand(0, VH), v: rand(8, 34), w: rand(0, 6), k: i % 3 }));
function startEnd() {
  scene = 'end'; END.t = 0; END.comet = 0; sparkLit = false; sparkBurn = 1; lampK = 1; treeStar = true; sofa.stage = null; spark.stage = null; OWL.on = false; particles = [];
  sab.sit = ondra.sit = false; sab.x = sab.tx = 256; ondra.x = ondra.tx = 288; sab.expr = ondra.expr = 'usmev'; bell(0.6); bell(1.4);
}
function endDown(x, y) {
  if (END.t < 9) { END.t = Math.max(END.t, 6); return; }
  if (y < 200) return;
  if (x >= END_BTN[0].x && x < END_BTN[0].x + END_BTN[0].w) { scene = 'letter'; fade = 0; LT.stage = 'arrive'; LT.t = 0; LT.pull = 0; LT.crumbs = []; LT.done = false; LT.drag = null; }
  else if (x >= END_BTN[1].x && x < END_BTN[1].x + END_BTN[1].w) restart();
}
function drawEnd(dt) {
  END.t += dt; const t = END.t, k = ease(t / 6.5), HX = 82, HY = 46, wx = HX + 68, wy = HY + 98, z = 3.7 - 2.7 * k;
  if (t > 7) sab.expr = ondra.expr = Math.floor(t / 7) % 3 === 2 ? 'pusa' : 'usmev';
  // the living room, rendered once more, now small and warm behind the big window
  { const main = ctx, cam0 = camX; ctx = RB.x; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; camX = 0;
    try { drawRoomBase(dt); ctx.save(); drawChar(ondra, FLOOR_Y - 3); drawChar(sab, FLOOR_Y); ctx.restore(); } finally { ctx = main; camX = cam0; } }
  const fx = wx + 50, fy = wy + 30, px = fx + (VW / 2 - fx) * (1 - k), py = fy + (VH / 2 - fy) * (1 - k);
  ctx.save(); ctx.save(); const zs = 1 + (z - 1) * 0.12; ctx.translate(VW / 2, 60); ctx.scale(zs, zs); ctx.translate(-VW / 2, -60); drawNight(0, 190, 340);
  END.comet = (t % 17) - 9;                      // now and then the comet passes over the roof once more
  if (END.comet > 0 && END.comet < 3) { const q = END.comet / 3, cx = -40 + q * 480, cy = 70 - Math.sin(q * 2.6) * 52; additive(() => { for (let i = 0; i < 26; i++) stamp(stampGlow(i % 2 ? '255,206,120' : '130,180,255'), cx - i * 4.4, cy + i * 1.1 * (0.5 - q) * -1.4, 7 * (1 - i / 30), 0.5 * (1 - i / 26)); stamp(stampGlow('255,250,230'), cx, cy, 20, 1); }); }
  ctx.drawImage(IMG.lesA, -40, 96); ctx.restore();
  ctx.translate(px, py); ctx.scale(z, z); ctx.translate(-fx, -fy);
  additive(() => { ctx.globalAlpha = 0.2; ctx.drawImage(stampGlow('110,130,230'), -100, 120, 600, 70); });
  ctx.drawImage(IMG.lesB, -70, 170 - 86); ctx.drawImage(IMG.lesB, 300, 0, 220, 90, 262, 172 - 88, 220, 90);
  const g = ctx.createLinearGradient(0, 168, 0, 230); g.addColorStop(0, '#36427a'); g.addColorStop(0.5, '#6476b6'); g.addColorStop(1, '#3a4684'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-60, 300); for (let x = -60; x <= 460; x += 4) ctx.lineTo(x, 172 + Math.sin(x / 41) * 2.4 + Math.sin(x / 13) * 0.6); ctx.lineTo(460, 300); ctx.fill();
  chimneySmoke(HX + 168, HY + 2, 1.3);
  ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, 101, 61); ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.drawImage(RB.c, 62, 17, 320, 193, wx, wy, 101, 61); ctx.imageSmoothingEnabled = false;
  additive(() => { ctx.globalAlpha = 0.10; ctx.fillStyle = '#9ab4ff'; ctx.beginPath(); ctx.moveTo(wx + 12, wy); ctx.lineTo(wx + 26, wy); ctx.lineTo(wx + 2, wy + 61); ctx.lineTo(wx - 12, wy + 61); ctx.fill(); ctx.beginPath(); ctx.moveTo(wx + 31, wy); ctx.lineTo(wx + 35, wy); ctx.lineTo(wx + 11, wy + 61); ctx.lineTo(wx + 7, wy + 61); ctx.fill(); }); ctx.restore();       // the pane catches the sky
  { const q = ctx.createLinearGradient(0, HY + 104, 0, HY + 130); q.addColorStop(0, '#ffd890'); q.addColorStop(1, '#e8903e'); ctx.fillStyle = q; ctx.fillRect(HX + 34, HY + 104, 17, 27); ctx.fillRect(HX + 110, HY + 54, 17, 17); }
  ctx.drawImage(IMG.dumV, HX, HY);
  ctx.fillStyle = '#e8eefc'; for (let i = 0; i < 9; i++) ctx.fillRect(wx + i, wy + 60 - Math.round((8 - i) * 0.6), 1, 1 + Math.round((8 - i) * 0.6)); for (let i = 0; i < 11; i++) ctx.fillRect(wx + 90 + i, wy + 60 - Math.round(i * 0.6), 1, 1 + Math.round(i * 0.6));       // snow blown into the corners of the frame
  additive(() => {
    const fl = 1 + 0.02 * Math.sin(T * 9); stamp(stampGlow('255,176,92'), wx + 50, wy + 34, 120 * fl, 0.34); stamp(stampGlow('255,190,110'), HX + 42, HY + 117, 30, 0.4); stamp(stampGlow('255,190,110'), HX + 118, HY + 62, 26, 0.4);
    for (const q of [1, 0.75]) { const g2 = ctx.createLinearGradient(0, HY + 166, 0, 240); g2.addColorStop(0, 'rgba(255,184,100,0.34)'); g2.addColorStop(1, 'rgba(255,184,100,0)'); ctx.fillStyle = g2; ctx.beginPath(); ctx.moveTo(wx + 50 - 48 * q, HY + 166); ctx.lineTo(wx + 50 + 48 * q, HY + 166); ctx.lineTo(wx + 50 + 96 * q, 240); ctx.lineTo(wx + 50 - 96 * q, 240); ctx.fill(); }
    for (let i = 0; i < 29; i++) { const q = i / 28, ex = HX + 6 + q * 224, ey = HY + 92 - (1 - Math.abs(q * 2 - 1)) * 78, a = 0.5 + 0.5 * Math.sin(T * 1.8 + i * 2.3), c = ['255,210,120', '255,130,150', '140,190,255', '190,140,255'][i % 4]; stamp(stampGlow(c), ex, ey + 5, 7, 0.35 + 0.65 * a); stamp(stampGlow('255,255,240'), ex, ey + 5, 2, 0.9); }
  });
  // a snowman with a scarf, two pairs of footprints to the door, the lantern
  { const x = 50, y = 192, E = (dx, dy, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill(); }; ctx.fillStyle = 'rgba(20,24,70,0.4)'; ctx.beginPath(); ctx.ellipse(x - 6, y + 2, 20, 4, 0, 0, Math.PI * 2); ctx.fill();
    for (const [dy, r] of [[-9, 12], [-26, 9], [-39, 7]]) { E(0, dy, r, '#8c9ad0'); E(0.8, dy - 0.8, r - 1, '#c4cef0'); E(r * 0.3, dy - r * 0.2, r * 0.62, '#eaf0ff'); }
    rect(x - 7, y - 34, 14, 3, '#c0303c'); rect(x + 3, y - 32, 3, 9, '#c0303c'); rect(x + 3, y - 24, 3, 1, '#ffd0a0'); rect(x - 6, y - 47, 12, 2, '#1c1830'); rect(x - 4, y - 54, 8, 8, '#1c1830'); rect(x - 4, y - 48, 8, 1, '#c0303c'); rect(x - 2, y - 41, 1, 1, '#14101c'); rect(x + 2, y - 41, 1, 1, '#14101c'); rect(x, y - 39, 5, 1, '#f08a3a'); for (const d of [-28, -24, -12, -8]) rect(x, y + d, 1, 1, '#14101c'); ctx.strokeStyle = '#4a3428'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 8, y - 27); ctx.lineTo(x - 18, y - 36); ctx.moveTo(x + 8, y - 27); ctx.lineTo(x + 18, y - 33); ctx.stroke(); }
  for (let i = 0; i < 11; i++) for (const d of [0, 9]) { const q = i / 11, x = 276 + q * 34 + d * (0.6 + q * 0.6) + (i % 2) * 2, y = 213 + q * 34; ctx.fillStyle = 'rgba(44,54,116,0.6)'; ctx.fillRect(x, y, 2 + q, 1.4 + q * 0.6); }
  ctx.fillStyle = 'rgba(14,16,48,0.45)'; ctx.beginPath(); ctx.ellipse(350, 206, 13, 3, 0, 0, Math.PI * 2); ctx.fill(); ctx.drawImage(IMG.lucerna, 336, 142); additive(() => { stamp(stampGlow('255,190,104'), 350, 156, 80, 0.5); stamp(stampGlow('255,226,160'), 350, 156, 18, 0.7); ctx.save(); ctx.scale(1, 0.2); stamp(stampGlow('255,190,110'), 350, 208 / 0.2, 70, 0.4); ctx.restore(); });
  ctx.restore();
  ctx.imageSmoothingEnabled = true; for (const p of endSnow) { p.y += p.v * dt; p.x += Math.sin(T * 0.7 + p.w) * 7 * dt; if (p.y > VH + 6) { p.y = -6; p.x = rand(0, VW); } if (p.v > 31) stamp(stampDisc('200,214,255'), p.x, p.y, 6, 0.28); else { ctx.globalAlpha = 0.4 + p.v / 50; ctx.fillStyle = '#eef3ff'; const q = p.v > 22 ? 1.8 : 1; ctx.fillRect(p.x, p.y, q, q); } } ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false;
  // the wish writes itself across the sky
  if (t > 6.2) {
    const g2 = ctx.createLinearGradient(0, 0, 0, 74); g2.addColorStop(0, `rgba(6,6,24,${0.6 * Math.min(1, t - 6.2)})`); g2.addColorStop(1, 'rgba(6,6,24,0)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, VW, 74);
    const msg = 'Veselé Vánoce, lásko', n = Math.min(msg.length, Math.floor((t - 6.4) * 11)); ctx.font = '30px Hra, sans-serif'; const w = ctx.measureText(msg).width, x0 = VW / 2 - w / 2, part = ctx.measureText(msg.slice(0, Math.max(0, n))).width;
    ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.shadowColor = 'rgba(255,190,90,0.9)'; ctx.shadowBlur = 9 * S; ctx.fillStyle = '#fff0c4'; if (n > 0) ctx.fillText(msg.slice(0, n), x0, 29); ctx.restore();
    if (n > 0 && n < msg.length) { additive(() => stamp(stampGlow('255,236,170'), x0 + part, 21, 14, 1)); if (Math.random() < 0.7) particles.push({ x: x0 + part, y: 21, vx: rand(-14, 14), vy: rand(-8, 16), g: 24, life: rand(0.4, 1), c: '#ffe9a8', s: 1 }); }
    if (t > 8.6) { ctx.globalAlpha = Math.min(1, t - 8.6); text('Ondra a Sabriela', VW / 2, 35, 10, '#f3e8cf', 'center', true); ctx.globalAlpha = 1; }
  }
  if (t > 9.4) { ctx.globalAlpha = Math.min(1, (t - 9.4) * 1.5); const a = ctx.globalAlpha; for (const b of END_BTN) { drawPanel(b.x, 205, b.w, 16, 0.88 * a); ctx.globalAlpha = a; text(b.t, b.x + b.w / 2, 207.5, 9.5, '#fbf0d8', 'center'); } ctx.globalAlpha = 1; }
  updParticles(dt);
}
// a clean copy of every state object, so the evening can start again without reloading the page
const STATE = { PRO, sab, ondra, coat, spark, sofa, OWL, LT, TV, intro, RET }, FRESH = JSON.stringify(STATE);
function restart() {
  const f = JSON.parse(FRESH); for (const k in STATE) { for (const q in STATE[k]) delete STATE[k][q]; Object.assign(STATE[k], f[k]); }
  for (const k in MG) delete MG[k]; ornaments.length = 0; particles = []; paperC = null; treeStar = coatHung = sparkLit = gifts = false; burnMark = null; sparkBurn = sparkT = 0; lampK = 1; step = 0; camX = 0; fade = 0; dialog = null; pendingAction = null;
  sab.blinkAt = T + 2; ondra.blinkAt = T + 3; scene = 'prolog';
}

// ---------- input ----------
function pos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * VW, (e.clientY - r.top) / r.height * VH]; }
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); startAudio();
  const [x, y] = pos(e);
  if (x > VW - 24 && y < 18) { toggleMusic(); return; }
  if (dialog) { dialogAdvance(); return; }
  if (scene === 'prolog') prologTap();
  else if (scene === 'intro') introDown(x, y);
  else if (scene === 'letter') letterDown(x, y);
  else if (scene === 'end') endDown(x, y);
  else if (scene === 'room') {
    if (coatBusy() || RET.stage || sofa.stage || spark.stage) return;
    const wx = x + camX;
    const keys = [activeSpot(), ...ORDER].filter(Boolean);
    for (const k of keys) { const sp = SPOTS[k]; if (Math.abs(wx - sp.x) < sp.w / 2 && y < 190) { sab.tx = clamp(sp.x + 30, 30, ROOM_W - 30); pendingAction = k; return; } }
    sab.tx = clamp(wx, 30, ROOM_W - 30); pendingAction = null;
  }
  else if (scene === 'tree') treeDown(x, y);
  else if (scene === 'boats') boatsTap(x, y);
  else if (scene === 'satek') satekDown(x, y);
  else if (scene === 'tv') { if (TV.t > 2) endTV(); }
  else if (scene === 'snow') MG.target = x;
});
cv.addEventListener('pointermove', e => { const [x, y] = pos(e); if (scene === 'intro') introMove(x, y); if (scene === 'tree') treeMove(x, y); if (scene === 'satek') satekMove(x, y); if (scene === 'snow' && e.buttons) MG.target = x; if (scene === 'letter') letterMove(x, y); });
cv.addEventListener('pointerup', e => { const [x, y] = pos(e); if (scene === 'intro') introUp(); if (scene === 'tree') treeUp(x, y); if (scene === 'satek') satekUp(x, y); if (scene === 'snow') MG.target = null; if (scene === 'letter') letterUp(); });
// holding a finger on an iPhone brings up the magnifier and "Copy / Look up"; only a cancelled touch stops it (the pointer events still come)
for (const k of ['touchstart', 'touchmove', 'touchend']) cv.addEventListener(k, e => { if (e.cancelable) e.preventDefault(); if (k === 'touchend') startAudio(); }, { passive: false });
for (const k of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart']) document.addEventListener(k, e => e.preventDefault());
window.addEventListener('keydown', e => {
  startAudio();
  if (scene === 'snow') MG.keys[e.key] = true;
  if (e.key === 'Enter' || e.key === ' ') {
    if (dialog) dialogAdvance();
    else if (scene === 'room') { const k = [activeSpot(), ...ORDER].find(k => k && Math.abs(sab.x - SPOTS[k].x) < 50); if (k) interact(k); }
    else if (scene === 'prolog') prologTap();
    else if (scene === 'intro') { if (intro.stage === 0) untie(); else if (intro.stage === 1) finishPaper(); else introDown(200, 150); }
  }
  if (scene === 'room' && !dialog) { if (e.key === 'ArrowLeft') sab.tx = clamp(sab.x - 40, 30, ROOM_W - 30); if (e.key === 'ArrowRight') sab.tx = clamp(sab.x + 40, 30, ROOM_W - 30); }
});
window.addEventListener('keyup', e => { if (scene === 'snow') MG.keys[e.key] = false; });

// ---------- main loop ----------
let last = 0, side = '';      // side: colour of the page beside the picture
const FXA = { prolog: 0.04, intro: 0.3, room: 0.38, tree: 0.38, dinner: 0.42, boats: 0.42, satek: 0.4, tv: 0.5, snow: 0.55, letter: 0.3, end: 0.55 }, FXV = { prolog: 0.15, tv: 0, snow: 0.3, intro: 0.35 };   // how much each scene glows / darkens at the edges
function frame(ts) {
  if (BRANA.ceka) { last = ts; requestAnimationFrame(frame); return; }      // the technical intro is still on (brana.js)
  if (winW !== window.innerWidth || winH !== window.innerHeight) resize();      // an iPhone can report its new size only after the resize event
  const strip = scene === 'prolog' ? '#002722' : '#0d0b14'; if (strip !== side) document.documentElement.style.background = document.body.style.background = side = strip;
  watchSpeed((ts - last) / 1000 || 0);
  const dt = clamp((ts - last) / 1000 || 0, 0, 0.05); last = ts; T += dt; mixMusic();
  ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; beginFrame();
  if (scene === 'loading') { rect(0, 0, VW, VH, '#0d0b14'); text('Načítám...', VW / 2, VH / 2, 12, '#f3e6c8', 'center'); }
  else if (scene === 'prolog') { RECT_SNAP = false; try { drawProlog(dt); } finally { RECT_SNAP = true; } }
  else if (scene === 'intro') { RECT_SNAP = false; try { drawGift(dt); } finally { RECT_SNAP = true; } }   // pixel-art sprites, but moving smoothly
  else if (scene === 'room') {
    const arrived = moveChar(sab, dt, RET.stage ? 30 : 70);
    if (coatBusy()) coatCut(dt);
    else if (RET.stage) returnCut(dt);
    else if (spark.stage) sparkCut(dt);
    else if (sofa.stage) sofaCut(dt);
    else {   // Ondra keeps close to her, a little to the side
      const want = sab.x + (sab.x < 700 ? 46 : -46);
      if (Math.abs(want - ondra.x) > 30 && !dialog) ondra.tx = clamp(want, 30, ROOM_W - 30);
    }
    moveChar(ondra, dt, 75);
    if (!dialog) { if (Math.abs(sab.tx - sab.x) < 1) sab.expr = 'usmev'; ondra.expr = ['placka', 'smich', 'pusa'].includes(ondra.expr) ? 'usmev' : ondra.expr; }
    if (RET.stage) drawReturn(dt); else if (dialog && dialog.close && !dialog.lines[dialog.i].w) drawCloseup(dt); else drawRoom(dt);
    if (arrived && pendingAction && !dialog) { const k = pendingAction; pendingAction = null; interact(k); }
  }
  else if (scene === 'tree') drawTreeGame(dt);
  else if (scene === 'dinner') drawDinner(dt);
  else if (scene === 'boats') drawBoats(dt);
  else if (scene === 'satek') pixelPass(() => drawSatek(dt));
  else if (scene === 'tv') drawTVScene(dt);
  else if (scene === 'snow') drawSnow3(dt);
  else if (scene === 'letter') drawLetter(dt);
  else if (scene === 'end') drawEnd(dt);
  if (scene === 'room' && fade > 0) { ctx.globalAlpha = fade; rect(0, 0, VW, VH, '#000'); ctx.globalAlpha = 1; fade = Math.max(0, fade - dt * 1.5); }
  postFX(FXA[scene] || 0, FXV[scene] ?? 0.4); drawTransition(dt);
  if (scene === 'dinner' || scene === 'room' || dialog) drawDialog(dt);
  if (scene !== 'loading') text(musicOn ? '♪' : '♪̸', VW - 12, 4, 11, '#e8d8b0', 'center');
  requestAnimationFrame(frame);
}
Promise.all([load('room', 'assets/obyvak.png'), load('venku', 'assets/obyvak_venku.png'), load('lampy', 'assets/obyvak_lampy.png'), load('lesA', 'assets/les_daleko.png'), load('lesB', 'assets/les_blizko.png'), load('dum', 'assets/dum.png'), load('dumV', 'assets/dum_velky.png'), load('lucerna', 'assets/lucerna.png'), load('stul', 'assets/stul.png'), load('ozdoby', 'assets/ozdoby.png'), load('frantisek', 'assets/frantisek.png'),
  ...['16px Hra'].map(f => document.fonts ? document.fonts.load(f, 'aěšř').catch(() => {}) : 0),  load('sabriela', 'assets/sabriela.png'), load('ondra', 'assets/ondra.png'), load('sabriela_noc', 'assets/sabriela_noc.png'), load('kabat', 'assets/kabat.png')])
  .then(() => {
    ['sabriela', 'ondra', 'sabriela_noc'].forEach(makeRims);
    scene = 'prolog';
    const jump = new URLSearchParams(location.search).get('s');   // test shortcut: ?s=tree|dinner|boats|snow|gifts|letter
    if (jump) { scene = 'room'; ({ prolog: () => { scene = 'prolog'; }, intro: () => { scene = 'intro'; }, tree: startTree, dinner: startDinner, boats: startBoats, snow: startSnow, letter: () => { treeStar = true; sparkBurn = 1; scene = 'letter'; }, end: () => { [['zelena', 160, 80], ['kremova', 196, 104], ['sova', 172, 122], ['cervena', 206, 140], ['vlocka', 150, 132], ['klavesy', 184, 66]].forEach(([k, x, y]) => ornaments.push({ k, x, y })); startEnd(); },
      sofa: () => { step = 3; sparkLit = true; sparkT = 1; treeStar = true; ornaments.push(...[[160, 90], [198, 120], [172, 60], [150, 135], [205, 82]].map(([x, y]) => ({ k: 'sparkler', x, y }))); sab.x = sab.tx = 700; ondra.x = ondra.tx = 660; },
      satek: () => { startSatek(); },
      navrat: () => { step = 2; treeStar = true; sparkBurn = 0; [['zelena', 160, 80], ['kremova', 196, 104], ['sova', 172, 122], ['cervena', 210, 142], ['vlocka', 146, 138], ['klavesy', 186, 62], ['kladivko', 152, 108], ['sparkler', 160, 96], ['sparkler', 198, 120], ['sparkler', 172, 62], ['sparkler', 146, 130], ['sparkler', 205, 82]].forEach(([k, x, y]) => ornaments.push({ k, x, y })); startReturn(); },
      sparks: () => { step = 3; sparkLit = true; sparkT = 1; treeStar = true; ornaments.push(...[[160, 90], [198, 120], [172, 60], [150, 135], [205, 82]].map(([x, y]) => ({ k: 'sparkler', x, y }))); sab.x = sab.tx = 100; ondra.x = ondra.tx = 150; spark.stage = 'back'; },
      gifts: () => { step = 3; treeStar = true; ornaments.push(...[[160, 90], [198, 120], [172, 60], [150, 135], [205, 82]].map(([x, y]) => ({ k: 'sparkler', x, y }))); sab.x = sab.tx = 320; ondra.x = ondra.tx = 360; } }[jump] || (() => {}))(); }
  });
requestAnimationFrame(frame);
