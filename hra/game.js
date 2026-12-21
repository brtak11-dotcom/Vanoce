// Štědrý večer s Ondrou — a small pixel-art Christmas game, made as a gift for Sabriela.
'use strict';

const VW = 400, VH = 224, ROOM_W = 800, FLOOR_Y = 206;
const cv = document.getElementById('c');
let ctx = cv.getContext('2d');
let textQueue = null;   // while drawing into a low-res buffer, text is queued and drawn crisp afterwards
let S = 1;
function resize() {
  S = Math.min(window.innerWidth / VW, window.innerHeight / VH);
  cv.width = Math.round(VW * S); cv.height = Math.round(VH * S);
  cv.style.marginTop = Math.max(0, (window.innerHeight - cv.height) / 2) + 'px';
}
window.addEventListener('resize', resize); resize();

// ---------- assets ----------
const IMG = {};
function load(name, src) { return new Promise(r => { const i = new Image(); i.onload = () => { IMG[name] = i; r(); }; i.src = src; }); }
const EXPR = ['usmev', 'smich', 'neutral', 'prekvapeni', 'pusa', 'smutek', 'placka', 'zamracena', 'vztek'];
const FR = [...EXPR.map(e => 'stoji_' + e), ...EXPR.flatMap(e => ['blink_' + e, 'talk_' + e]), 'krokA', 'krokB', 'krokC', 'mava', 'ukazuje', 'zada'];
const fi = k => FR.indexOf(k);

// ---------- soft piano: "God Rest Ye Merry, Gentlemen" (traditional), slow, in E minor, with gentle left-hand arpeggios ----------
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
function startAudio() {
  if (AC) return;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  musicGain = AC.createGain(); musicGain.gain.value = 0.11; musicGain.connect(AC.destination);
  musicT = AC.currentTime + 0.3; scheduleMusic();
}
function scheduleMusic() {
  if (!AC) return;
  const beat = 0.62;
  let t = musicT;
  for (const [n, b] of MEL) { piano(NOTE(n), t, 0.42, Math.max(1.1, b * beat * 2)); t += b * beat; }
  let lt = musicT + beat;                                     // bar 1 starts after the pick-up note
  for (const bar of BARS) {
    const halves = Array.isArray(bar) ? bar : [bar, bar];
    for (const c of halves) { const ch = CHORDS[c]; [0, 1, 2, 3].forEach(k => piano(NOTE(ch[k]), lt + k * beat / 2, k ? 0.13 : 0.2, 1.8)); lt += 2 * beat; }
  }
  musicT = t + 3 * beat;
  setTimeout(scheduleMusic, Math.max(500, (musicT - AC.currentTime - 1.5) * 1000));
}
function sfx(freq, dur = 0.12, type = 'square', vol = 0.08) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur);
}
function toggleMusic() { musicOn = !musicOn; if (musicGain) musicGain.gain.value = musicOn ? 0.11 : 0; }

// ---------- helpers ----------
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let RECT_SNAP = true;   // false in the intro: everything glides at screen-pixel precision instead of jumping in 3px steps
function rect(x, y, w, h, c) { ctx.fillStyle = c; if (RECT_SNAP) ctx.fillRect(Math.round(x), Math.round(y), w, h); else ctx.fillRect(x, y, w, h); }
function text(t, x, y, size = 9, col = '#f3e6c8', align = 'left', bold = false, fam = null) {
  if (textQueue) { textQueue.push([t, x, y, size, col, align, bold, ctx.globalAlpha, ctx.getTransform(), fam]); return; }
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${fam || '"Trebuchet MS", "Segoe UI", sans-serif'}`;
  ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillText(t, x, y);
}
function wrap(t, maxW, size) {
  ctx.font = `${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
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
  dialog.i++; dialog.shown = 0; sfx(660, 0.05, 'square', 0.04);
  if (dialog.i >= dialog.lines.length) { const d = dialog.done; dialog = null; ondra.expr = 'usmev'; sab.expr = 'usmev'; if (d) d(); }
}
function drawDialog(dt) {
  if (!dialog) return;
  const L = dialog.lines[dialog.i];
  dialog.shown = Math.min(L.t.length, dialog.shown + dt * 40);
  if (L.who === 'ondra') ondra.expr = L.e || 'usmev';
  if (L.who === 'sabriela') sab.expr = L.e || 'usmev';
  const by0 = scene === 'dinner' ? 178 : 160, bh = VH - 6 - by0;
  ctx.globalAlpha = 0.9; rect(6, by0, VW - 12, bh, '#17131f'); ctx.globalAlpha = 1;
  ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 1; ctx.strokeRect(6.5, by0 + 0.5, VW - 13, bh - 1);
  const name = { ondra: 'Ondra', sabriela: 'Sabriela' }[L.who];
  if (name) text(name, 14, by0 + 4, 9, L.who === 'ondra' ? '#9cc4ff' : '#ffb0c8', 'left', true);
  const lines = wrap(L.t.slice(0, Math.floor(dialog.shown)), VW - 32, 10);
  lines.forEach((ln, k) => text(ln, 14, by0 + (name ? 16 : 8) + k * 11, 10, '#f3e6c8'));
  if (dialog.shown >= L.t.length && Math.floor(T * 2) % 2) text('▼', VW - 18, VH - 19, 8, '#e8d8b0');
}

// ---------- characters & room ----------
const sab = { x: 60, tx: 60, expr: 'usmev', walk: 0, img: 'sabriela', id: 'sabriela', blinkAt: 2, blink: 0 };
const coat = { stage: 'off', t: 0 };     // worn -> approach -> lift -> carry -> hang -> back -> off (hanging on the hook)
const HOOK_X = 243, HOOK_Y = 92;
const ondra = { x: 230, tx: 230, expr: 'usmev', walk: 0, img: 'ondra', id: 'ondra', blinkAt: 3.1, blink: 0 };
let sparkLit = false, sparkT = 0, darkC = null, sparkBurn = 0, burnMark = null;
const spark = { stage: null, t: 0, fall: null };
// living faces: blink every few seconds, mouth moves while that character's line is being typed
function faceFrame(ch) {
  if (T > ch.blinkAt) { ch.blink = 0.13; ch.blinkAt = T + rand(2.2, 5.0); }
  const talking = dialog && dialog.lines[dialog.i].who === ch.id && dialog.shown < dialog.lines[dialog.i].t.length;
  if (talking && Math.floor(T * 9) % 2) return 'talk_' + ch.expr;
  if (ch.blink > 0) { ch.blink -= 1 / 60; return 'blink_' + ch.expr; }
  return 'stoji_' + ch.expr;
}
let camX = 0, T = 0, scene = 'loading', step = 0, fade = 0, pendingAction = null;
const ornaments = [];   // placed on the tree in minigame 1 (room coords)
let treeStar = false, gifts = false;

const ROOM_LIGHTS = [[178, 60, 1.0], [336, 93, 0.8], [599, 63, 1.0], [690, 131, 0.7], [34, 72, 0.5]];   // tree, pendant, floor lamp, reading lamp, paper star
function drawChar(ch, feetY, extraFrame) {
  let f = fi(faceFrame(ch));
  if (extraFrame) f = fi(extraFrame);
  else if (Math.abs(ch.tx - ch.x) > 1) f = fi(['krokA', 'krokB', 'krokC', 'krokB'][Math.floor(ch.walk * 8) % 4]);
  const x = Math.round(ch.x - 32 - camX), y = feetY - 125 + (Math.sin(T * 1.6 + (ch === ondra ? 1.3 : 0)) > 0.75 ? -1 : 0);   // a slow breath
  // soft shadows on the floor, one from each nearby light, cast away from it
  if (!ch.sit) for (const [lx, ly, p] of ROOM_LIGHTS) {
    const dx = ch.x - lx; if (Math.abs(dx) > 220) continue;
    const a = 0.22 * p * (1 - Math.abs(dx) / 220), len = 10 + Math.min(40, Math.abs(dx) * 0.25);
    ctx.save(); ctx.translate(ch.x - camX + Math.sign(dx) * len * 0.5, feetY + 1); ctx.scale(1, 0.18);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 14 + len * 0.6); g.addColorStop(0, `rgba(20,10,16,${a})`); g.addColorStop(1, 'rgba(20,10,16,0)');
    ctx.fillStyle = g; ctx.fillRect(-60, -60, 120, 120); ctx.restore();
  }
  if (!ch.sit) { ctx.fillStyle = 'rgba(16,8,12,0.45)'; ctx.beginPath(); ctx.ellipse(ch.x - camX, feetY + 1, 13, 2.5, 0, 0, Math.PI * 2); ctx.fill(); }
  if (ch.sit) {        // on the sofa: upper body above the seat, thighs foreshortened, shins down the front
    const sf = fi(faceFrame(ch)), sy = 96 - (ch === ondra ? 3 : 0), bx = x + 12;
    ctx.drawImage(IMG[ch.img], sf * 64, 0, 64, 86, x, sy, 64, 86);
    // the front of the seat cushion over the lap, then knees over its edge and shins down to the floor
    ctx.fillStyle = 'rgba(8,10,14,0.35)'; ctx.fillRect(bx, 175, 40, 3);
    ctx.fillStyle = '#24697a'; ctx.beginPath(); ctx.roundRect(bx - 2, 177, 44, 16, 3); ctx.fill(); rect(bx, 177, 40, 1, '#3a8ca0');
    ctx.drawImage(IMG[ch.img], sf * 64, 92, 64, 10, x, 180, 64, 6);
    ctx.drawImage(IMG[ch.img], sf * 64, 104, 64, 24, x, 184, 64, 24);
    return;
  }
  ctx.drawImage(IMG[ch.img], f * 64, 0, 64, 128, x, y, 64, 128);
  if (scene === 'room') drawCoatOn(ch, x, y);
  // warm rim light from the nearest lamp
  let best = null, bd = 1e9; for (const L of ROOM_LIGHTS) { const d = Math.abs(ch.x - L[0]); if (d < bd) { bd = d; best = L; } }
  if (best && bd > 6 && bd < 160) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22 * best[2] * (1 - bd / 160);
    ctx.drawImage(IMG[ch.img], f * 64, 0, 64, 128, x + (best[0] > ch.x ? 1 : -1), y, 64, 128);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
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

function drawTreeDecor(ox) {
  if (burnMark) { ctx.fillStyle = 'rgba(20,10,6,0.7)'; ctx.beginPath(); ctx.ellipse(burnMark.x - ox, burnMark.y, 6, 1.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(60,30,14,0.5)'; ctx.beginPath(); ctx.ellipse(burnMark.x - ox + 1, burnMark.y, 9, 2.4, 0, 0, Math.PI * 2); ctx.fill(); }   // the scorch mark: a memory for ever
  for (const o of ornaments) if (!o.fallen) drawOrnament(o.k, o.x - ox, o.y, 1);
  if (spark.fall) { const F = spark.fall; ctx.save(); ctx.translate(F.x - ox, F.y); ctx.rotate(F.r); rect(0, -5, 1, 10, '#3a3434'); ctx.restore(); if (!F.landed || Math.sin(T * 5) > 0) { rect(F.x - ox, F.y - 1, 2, 2, '#ff8a3a'); glow(F.x - ox, F.y, 8, 'rgba(255,140,60,A)', 0.5); } }
  if (treeStar) drawStar(178 - ox, 20, 1);
  if (step >= 3 && Math.abs(sab.x - 178) < 110 && !sparkLit && scene === 'room') sparkLit = true;
  if (false) {
    const G = [[150, '#c8302c', '#f0d060'], [172, '#2e6db0', '#f4f4f4'], [196, '#e8b440', '#c8302c'], [214, '#3c8a50', '#f0d060']];
    G.forEach(([x, c, r], i) => { const w = 14 + (i % 2) * 4, h = 10 + (i % 3) * 3; rect(x - ox, 172 - h, w, h, c); rect(x - ox + w / 2 - 1, 172 - h, 2, h, r); rect(x - ox, 172 - h + h / 2 - 1, w, 2, r); });
  }
  // twinkle the bulbs a bit (the PNG has them, we add sparkles)
  for (let i = 0; i < 6; i++) { const a = (T * 1.3 + i * 1.7) % 1; if (a < 0.15) { const x = 178 - ox + Math.sin(i * 12.3) * 40 * (0.3 + (i % 3) / 3), y = 50 + (i * 23) % 100; rect(x, y, 1, 1, '#ffffff'); } }
}
const ORN = {
  red: ['#d8343a', '#ff8a8a'], gold: ['#e8b440', '#fff0a0'], blue: ['#3a6ad8', '#a8c8ff'], silver: ['#b8bcc8', '#ffffff'],
  violet: ['#6a3aa8', '#d0b0ff'], plum: ['#4a2370', '#a888e0'],
};
function drawOrnament(k, x, y, s) {
  x = Math.round(x); y = Math.round(y);
  const glint = Math.sin(T * 2.2 + x * 0.7 + y) > 0.92;
  if (k === 'violet' || k === 'plum') {         // violet glass bauble with a silver cap and a travelling glint
    const [c, h] = ORN[k];
    rect(x - 2 * s, y - 3 * s, 5 * s, 7 * s, c); rect(x - 3 * s, y - 2 * s, 7 * s, 5 * s, c); rect(x - 1 * s, y + 3 * s, 3 * s, s, '#3a1a5a');
    rect(x - 1 * s, y - 2 * s, s, 2 * s, h); rect(x + 2 * s, y + 1 * s, s, s, '#9a70d0'); rect(x - 1 * s, y - 5 * s, 3 * s, 2 * s, '#d8dce8'); rect(x, y - 6 * s, s, s, '#a8acb8');
    if (glint) rect(x - 2 * s, y - 2 * s, s, s, '#ffffff'); return;
  }
  if (k === 'silverball') {
    rect(x - 2 * s, y - 3 * s, 5 * s, 7 * s, '#c8ccd8'); rect(x - 3 * s, y - 2 * s, 7 * s, 5 * s, '#c8ccd8'); rect(x + 1 * s, y, 2 * s, 3 * s, '#8a8ea0'); rect(x - 1 * s, y - 2 * s, s, 2 * s, '#ffffff');
    rect(x - 3 * s, y, 7 * s, s, '#7a4ab8'); rect(x - 1 * s, y - 5 * s, 3 * s, 2 * s, '#d8dce8'); if (glint) rect(x + 1 * s, y - 2 * s, s, s, '#ffffff'); return;
  }
  if (k === 'owl') {                            // a little snowy owl
    const w = '#eeeef4', g = '#b8bccc';
    rect(x - 2 * s, y - 3 * s, 5 * s, 7 * s, w); rect(x - 3 * s, y - 1 * s, 7 * s, 4 * s, w); rect(x - 3 * s, y - 4 * s, s, s, g); rect(x + 3 * s, y - 4 * s, s, s, g);
    rect(x - 2 * s, y - 2 * s, s, s, '#f0c040'); rect(x + 2 * s, y - 2 * s, s, s, '#f0c040'); rect(x, y - 1 * s, s, s, '#8a6a3a');
    rect(x - 1 * s, y + 1 * s, s, s, g); rect(x + 1 * s, y + 2 * s, s, s, g); rect(x - 3 * s, y, s, 3 * s, g); rect(x + 3 * s, y, s, 3 * s, g); return;
  }
  if (k === 'sstar') {                          // silver star
    const c = '#d8dce8';
    for (let i = -3; i <= 3; i++) { rect(x + i * s, y, s, s, c); rect(x, y + i * s, s, s, c); }
    for (let i = -1; i <= 1; i++) { rect(x + i * s, y + i * s, s, s, c); rect(x + i * s, y - i * s, s, s, c); }
    rect(x, y, s, s, '#ffffff'); if (glint) { rect(x - 4 * s, y, s, s, '#ffffff'); rect(x + 4 * s, y, s, s, '#ffffff'); } return;
  }
  if (k === 'moon') {                           // silver crescent moon
    const c = '#d8dce8';
    rect(x - 2 * s, y - 3 * s, 2 * s, 7 * s, c); rect(x - 3 * s, y - 2 * s, s, 5 * s, c); rect(x, y - 4 * s, 2 * s, s, c); rect(x, y + 4 * s, 2 * s, s, c); rect(x - 2 * s, y - 2 * s, s, 2 * s, '#ffffff');
    rect(x + 2 * s, y - 4 * s, s, s, '#9a70d0'); return;
  }
  if (k === 'wand') {                           // a little wand with a sparkling tip
    for (let i = 0; i < 7; i++) rect(x - 3 * s + i * s, y + 3 * s - i * s, s, s, i < 2 ? '#2a1a12' : '#5a3a24');
    rect(x - 3 * s, y + 3 * s, s, s, '#d8b060'); const tw = Math.sin(T * 6 + x) > 0; rect(x + 4 * s, y - 4 * s, s, s, tw ? '#ffffff' : '#c8a8ff'); if (tw) { rect(x + 3 * s, y - 4 * s, s, s, '#c8a8ff'); rect(x + 4 * s, y - 5 * s, s, s, '#c8a8ff'); } return;
  }
  if (ORN[k]) { const [c, h] = ORN[k]; rect(x - 2 * s, y - 2 * s, 5 * s, 5 * s, c); rect(x - 1 * s, y - 3 * s, 3 * s, 7 * s, c); rect(x - 3 * s, y - 1 * s, 7 * s, 3 * s, c); rect(x - 1 * s, y - 1 * s, s, s, h); rect(x, y - 4 * s, s, s, '#c8b060'); }
  else if (k === 'cane') { for (let i = 0; i < 6; i++) rect(x, y - 3 * s + i * s, s, s, i % 2 ? '#ffffff' : '#d8343a'); rect(x + s, y - 4 * s, s, s, '#d8343a'); rect(x + 2 * s, y - 3 * s, s, s, '#ffffff'); }
  else if (k === 'straw') { const c = '#f0d890'; for (let i = -3; i <= 3; i++) { rect(x + i * s, y, s, s, c); rect(x, y + i * s, s, s, c); if (Math.abs(i) < 3) { rect(x + i * s, y + i * s, s, s, c); rect(x + i * s, y - i * s, s, s, c); } } }
  else if (k === 'sparkler') {
    rect(x, y - 4 * s, s, 9 * s, '#8a8a90'); rect(x, y - 5 * s, s, 4 * s, '#5a5a60');
    if (sparkLit && s === 1) {
      const tipY = y - 6 + Math.round(sparkBurn * 7);
      if (sparkBurn > 0) rect(x, y - 5, 1, tipY - y + 5, '#2a2626');                  // burnt part of the wire
      if (sparkBurn < 1) { rect(x - 1, tipY, 3, 3, '#ffffff'); if (Math.random() < 0.45 * (1 - sparkBurn * 0.8)) burst(x + camX, tipY + 1, 2, ['#fff8c0', '#ffd84a', '#ffffff'], 30 * (1 - sparkBurn * 0.5), 40); }
      else if (Math.sin(T * 3 + x) > 0.7) rect(x, tipY + 1, 1, 1, '#ff6a2a');           // a last ember
    }
  }
  else if (k === 'heart') { const c = '#a8643a', w = '#ffffff'; rect(x - 3 * s, y - 2 * s, 3 * s, 3 * s, c); rect(x + s, y - 2 * s, 3 * s, 3 * s, c); rect(x - 2 * s, y, 5 * s, 2 * s, c); rect(x - s, y + 2 * s, 3 * s, s, c); rect(x, y + 3 * s, s, s, c); rect(x - 2 * s, y - 2 * s, s, s, w); rect(x + 2 * s, y - 2 * s, s, s, w); }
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
  // the room behind the speaker, close and soft: magnified and dimmed
  const sx = clamp(ch.x - 67, 0, ROOM_W - 134);
  ctx.drawImage(IMG.room, sx, 18, 134, 75, 0, 0, 402, 225);
  ctx.fillStyle = sparkLit ? 'rgba(8,5,14,0.78)' : 'rgba(24,14,22,0.55)'; ctx.fillRect(0, 0, VW, VH);
  for (let k = 0; k < 7; k++) { const x = (k * 71 + sx * 2) % VW, y = 20 + (k * 37) % 110, r = 6 + (k % 3) * 5;
    ctx.globalAlpha = 0.12 + 0.05 * Math.sin(T * 1.4 + k); ctx.fillStyle = k % 2 ? '#ffd890' : '#fff0c0'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  const f = fi(faceFrame(ch)), breathe = Math.sin(T * 1.7) > 0.2 ? 0 : 3;
  const side = ch === ondra ? 40 : -40;
  ctx.drawImage(IMG[ch.img], f * 64 + 4, 6, 56, 62, VW / 2 - 84 + side, 14 + breathe, 168, 186);
  if (ch === sab && IMG.kabat && ['worn', 'approach'].includes(coat.stage)) ctx.drawImage(IMG.kabat, 4, 6, 56, 62, VW / 2 - 84 + side, 14 + breathe, 168, 186);
  if (tvShow()) { ctx.globalCompositeOperation = 'lighter'; glow(VW / 2 - 140, 80, 200, 'rgba(90,120,230,A)', 0.16 + 0.04 * Math.sin(T * 3)); ctx.globalCompositeOperation = 'source-over'; }
  else if (sparkLit) { ctx.globalCompositeOperation = 'lighter'; glow(VW / 2 - 140, 90, 200, 'rgba(255,190,110,A)', 0.14); ctx.globalCompositeOperation = 'source-over'; }
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, 80, VW / 2, VH / 2, 260); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
}
// when she comes back from the snow, the lights go down and only the sparklers light the room
function sparkDark(ox, dt) {
  if (!sparkLit) return;
  sparkT = Math.min(1, sparkT + dt * 0.6);
  if (!darkC) { darkC = document.createElement('canvas'); darkC.width = VW; darkC.height = VH; }
  const c = darkC.getContext('2d'), sp = sparkBurn < 1 ? ornaments.filter(o => o.k === 'sparkler' && !o.fallen) : [];
  c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, VW, VH); c.fillStyle = `rgba(5,3,12,${0.86 * sparkT})`; c.fillRect(0, 0, VW, VH);
  c.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a, sy = 1) => { c.save(); c.translate(x, y); c.scale(1, sy); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.6, `rgba(0,0,0,${a * 0.6})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); };
  hole(178 - ox, 104, 92 + 3 * Math.sin(T * 3), 0.85, 1.15); hole(178 - ox, 20, 40, 0.9);                     // the tree glows
  for (const o of sp) hole(o.x - ox, o.y - 5 + sparkBurn * 7, (26 + 4 * Math.sin(T * 23 + o.x)) * (1 - sparkBurn * 0.7), 0.95);
  if (spark.fall) hole(spark.fall.x - ox, spark.fall.y, 20, 0.9);
  if (tvShow()) hole(526 - ox, 110, 120, 0.7, 0.8);                                // the TV lights the sofa
  if (tvShow()) hole(752 - ox, 140, 75, 0.55, 1.1);
  ctx.drawImage(darkC, 0, 0, VW, VH);
  ctx.globalCompositeOperation = 'lighter';
  glow(178 - ox, 100, 80, 'rgba(255,190,110,A)', 0.12 * sparkT);
  if (treeStar) drawStar(178 - ox, 20, 1);
  for (const o of sp) { glow(o.x - ox, o.y - 5 + sparkBurn * 7, 22, 'rgba(255,210,120,A)', (0.25 + 0.1 * Math.sin(T * 31 + o.y)) * sparkT * (1 - sparkBurn)); rect(o.x - ox - 1, o.y - 6 + Math.round(sparkBurn * 7), 3, 3, '#ffffff'); }
  if (tvShow()) glow(526 - ox, 100, 90, 'rgba(120,150,255,A)', 0.12 + 0.04 * Math.sin(T * 3));
  ctx.globalCompositeOperation = 'source-over';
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
  { const x = 352, y = 104, fl = Math.sin(T * 11) * Math.sin(T * 4.3);   // a candle in a brass holder lights the kerchief
    ctx.fillStyle = 'rgba(30,14,6,0.35)'; ctx.beginPath(); ctx.ellipse(x - 10, y + 22, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
    rect(x - 7, y + 16, 15, 5, '#a8803a'); rect(x - 7, y + 16, 15, 1, '#e8c070'); rect(x - 3, y - 6, 7, 22, '#f5efe2'); rect(x + 2, y - 6, 2, 22, '#e2d8c6'); rect(x - 3, y - 5, 2, 5, '#fffaf0');
    ctx.globalCompositeOperation = 'lighter'; glow(x, y - 12, 90, 'rgba(255,170,80,A)', 0.16 + 0.03 * fl); glow(x, y - 12, 14, 'rgba(255,200,120,A)', 0.6); ctx.globalCompositeOperation = 'source-over';
    rect(x - 1 + fl, y - 14, 3, 7, '#ffb04a'); rect(x + fl * 0.6, y - 16, 2, 4, '#fff3b0'); rect(x, y - 7, 1, 2, '#3a2a20'); }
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
  for (const it of MG.items) if (!it.placed && it !== MG.drag) { glow(it.x, it.y, 20, 'rgba(255,220,150,A)', 0.12 + 0.06 * Math.sin(T * 3 + it.x)); drawSatekItem(it.k, it.x, it.y, 1); text(it.k, it.x, it.y + 12, 7, '#5a3020', 'center', true); }
  if (MG.drag) drawSatekItem(MG.drag.k, MG.drag.x, MG.drag.y, 1.15);
  if (MG.items.every(it => it.placed) && !MG.done) { MG.tie = Math.min(1, MG.tie + dt * 0.7); if (MG.tie >= 1) { MG.done = true; sfx(523, 0.4, 'triangle', 0.1); burst(cx, cy - 20, 24, ['#ffe680', '#ffffff', '#ff9ab0'], 50, 20); setTimeout(() => say(STORY.satekDone, startDinner), 700); } }
  updParticles(dt); drawNoms(dt);
  if (!MG.done) text(MG.items.every(it => it.placed) ? 'Zavazujeme uzlík...' : 'Přetáhni věci do šátku. A klidně si mezitím zobni cukroví.', VW / 2, 208, 10, '#ffe7a0', 'center', true);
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
  for (const [t, x, y, size, col, align, bold, a, m, fam] of q) { ctx.save(); ctx.setTransform(S * m.a, S * m.b, S * m.c, S * m.d, S * m.e, S * m.f); ctx.globalAlpha = a; text(t, x, y, size, col, align, bold, fam); ctx.restore(); }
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
    ctx.globalAlpha = k; text(title, VW / 2, 166 + (1 - ease(k)) * 6, 18, '#ffe7a0', 'center', true, 'Georgia, serif');
    ctx.globalAlpha = Math.min(1, Math.max(0, (TV.t - 9.6) / 1.2)); text('pro Sabrielu', VW / 2, 188, 11, '#e8d8b0', 'center', false, 'Georgia, serif'); ctx.globalAlpha = 1;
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

// smoke particles: rise with buoyancy, curl in slow eddies, grow and fade
const smokeP = [];
let smokeAcc = 0;
function smokeTick(x, y, dt) {
  smokeAcc += dt * 16;
  while (smokeAcc > 1) { smokeAcc--; smokeP.push({ x: x + rand(-0.5, 0.5), y: y - 44, vx: rand(-1.5, 1.5), vy: rand(-12, -8), r: 2.5, life: 0, max: rand(3, 4.6), sd: rand(0, 6) }); }
  for (const p of smokeP) { p.life += dt; p.vx += Math.sin(T * 0.8 + p.y * 0.09 + p.sd) * 7 * dt; p.vx *= 0.985; p.vy += (-11 - p.vy) * dt * 0.5; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 2.6; }
  for (let i = smokeP.length - 1; i >= 0; i--) if (smokeP[i].life > smokeP[i].max) smokeP.splice(i, 1);
}

// ---------- the room comes alive: snow behind the glass, flickering flames, twinkling lights, dust in the lamplight ----------
const glassSnow = Array.from({ length: 60 }, () => ({ x: rand(0, 420), y: rand(0, 140), v: rand(10, 22), w: rand(0, 6), s: Math.random() < 0.3 ? 2 : 1 }));
const motes = Array.from({ length: 36 }, (_, i) => ({ L: i % 3, x: rand(-1, 1), y: rand(0, 1), v: rand(0.02, 0.06), w: rand(0, 6) }));
const fgBokeh = Array.from({ length: 9 }, (_, i) => ({ x: i * 120 + rand(-30, 30), y: i % 2 ? rand(4, 22) : rand(196, 222), r: rand(9, 18), c: ['255,200,120', '255,150,120', '255,230,170'][i % 3] }));
function roomLife(ox, dt) {
  // snow falling past the terrace door glass (left of the curtain) and between the zebra-blind slats
  ctx.save(); ctx.beginPath(); ctx.rect(19 - ox, 35, 53, 128); ctx.rect(75 - ox, 35, 21, 128);
  for (const [x0, x1] of [[265, 327], [339, 407]]) for (let y = 60; y < 108; y += 6) ctx.rect(x0 - ox, y, x1 - x0, 3);
  ctx.clip();
  for (const f of glassSnow) {
    f.y += f.v * dt; f.x += Math.sin(T + f.w) * 4 * dt; if (f.y > 135) { f.y = -4; f.x = rand(0, 420); }
    const wx = f.x < 100 ? 19 + f.x : 262 + (f.x - 100) * 0.4625;
    ctx.globalAlpha = 0.75; rect(wx - ox, 35 + f.y, f.s, f.s, '#cdd6ea');
  }
  ctx.restore(); ctx.globalAlpha = 1;
  // Ondra's gingerbread collection on a plate, and a smoking František on a little dish
  { const px = 292 - ox; ctx.fillStyle = '#f2ece2'; ctx.beginPath(); ctx.ellipse(px, 127, 11, 2.5, 0, 0, Math.PI * 2); ctx.fill();
    for (const [dx, dy, k] of [[-7, -2, 0], [-2, -3, 1], [3, -2, 2], [7, -3, 0], [0, -5, 2], [-4, -6, 1]]) {
      const x = px + dx, y = 126 + dy, c = '#9a5a2c';
      if (k === 0) { rect(x - 1, y - 1, 3, 3, c); rect(x, y - 2, 1, 5, c); rect(x - 2, y, 5, 1, c); rect(x, y, 1, 1, '#ffffff'); }        // star
      else if (k === 1) { rect(x - 2, y - 1, 2, 2, c); rect(x + 1, y - 1, 2, 2, c); rect(x - 1, y, 3, 2, c); rect(x, y + 2, 1, 1, c); rect(x - 2, y - 1, 1, 1, '#ffffff'); rect(x + 2, y - 1, 1, 1, '#ffffff'); }   // heart
      else { rect(x - 1, y - 2, 3, 5, c); rect(x - 2, y, 5, 2, c); rect(x, y - 1, 1, 1, '#ffffff'); rect(x - 1, y + 1, 3, 1, '#f4d0d8'); } }    // little man
  }
  { const fx = 386 - ox; ctx.fillStyle = '#d8d0c4'; ctx.beginPath(); ctx.ellipse(fx, 127.5, 5, 1.5, 0, 0, Math.PI * 2); ctx.fill();
    rect(fx - 1, 123, 3, 4, '#3a2a28'); rect(fx, 122, 1, 1, '#3a2a28'); rect(fx, 121, 1, 1, Math.sin(T * 5) > 0 ? '#ff8a3a' : '#d85a2a');
    ctx.globalCompositeOperation = 'lighter'; glow(fx, 121, 5, 'rgba(255,120,40,A)', 0.5 + 0.3 * Math.sin(T * 4)); ctx.globalCompositeOperation = 'source-over';
    smokeTick(386, 120, dt);
    for (const p of smokeP) { const a = 0.2 * (1 - p.life / p.max) * Math.min(1, p.life * 2.5); if (a <= 0.005) continue;
      const g = ctx.createRadialGradient(p.x - ox, p.y, 0, p.x - ox, p.y, p.r); g.addColorStop(0, `rgba(226,222,234,${a})`); g.addColorStop(1, 'rgba(226,222,234,0)'); ctx.fillStyle = g; ctx.fillRect(p.x - ox - p.r, p.y - p.r, p.r * 2, p.r * 2); }
    for (const sd of [0, 2.1]) for (let i = 1; i < 34; i++) {     // two thin wisps twisting around each other just above the cone
      const y0 = 120 - (i - 1) * 1.4, y1 = 120 - i * 1.4, w = (j) => fx + Math.sin(j * 0.32 - T * 2.4 + sd) * (j * 0.13) + Math.sin(j * 0.11 + T * 0.7) * j * 0.08;
      ctx.strokeStyle = `rgba(232,228,240,${0.55 * (1 - i / 34)})`; ctx.lineWidth = 0.8 + i * 0.03; ctx.beginPath(); ctx.moveTo(w(i - 1), y0); ctx.lineTo(w(i), y1); ctx.stroke();
    }
  }
  // the TV plays a crackling fireplace
  { const x0 = 486 - ox, y0 = 76, w = 81, h = 45;
    if (x0 < VW && x0 + w > 0 && tvShow()) { renderTV(sofa.stage === 'tv' ? TV.t : 12); ctx.imageSmoothingEnabled = true; ctx.drawImage(tvC, x0, y0, w, h); ctx.imageSmoothingEnabled = false; }
    else if (x0 < VW && x0 + w > 0) {
      const bg = ctx.createLinearGradient(0, y0, 0, y0 + h); bg.addColorStop(0, '#1a0c08'); bg.addColorStop(1, '#3a1a0c'); ctx.fillStyle = bg; ctx.fillRect(x0, y0, w, h);
      rect(x0, y0 + h - 6, w, 6, '#2a1810'); rect(x0 + 14, y0 + h - 9, 52, 4, '#5a3420'); rect(x0 + 20, y0 + h - 12, 40, 3, '#4a2a18');   // logs
      for (let i = 0; i < 26; i++) {
        const fx = x0 + 16 + (i * 37 % 49), ph = T * (3 + i % 4) + i * 1.7, fh = 10 + 9 * (0.5 + 0.5 * Math.sin(ph)) * (1 - Math.abs(fx - x0 - 40) / 40);
        ctx.fillStyle = i % 3 === 0 ? '#ffd870' : i % 3 === 1 ? '#ff8a2a' : '#e0481a'; ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.moveTo(fx - 3, y0 + h - 9); ctx.quadraticCurveTo(fx + Math.sin(ph * 1.3) * 3, y0 + h - 9 - fh * 0.6, fx + Math.sin(ph) * 2, y0 + h - 9 - fh); ctx.quadraticCurveTo(fx + 2, y0 + h - 12, fx + 3, y0 + h - 9); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter'; glow(x0 + w / 2, y0 + h - 8, 30, 'rgba(255,120,40,A)', 0.35 + 0.08 * Math.sin(T * 9)); glow(x0 + w / 2, 140, 70, 'rgba(255,130,60,A)', 0.08 + 0.02 * Math.sin(T * 7)); ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(x0, y0, w, 2);
    } }
  ctx.globalCompositeOperation = 'lighter';
  // fairy lights along the curtain rod twinkle one by one
  for (let x = 2, i = 0; x < 160; x += 7, i++) {
    const y = 21 + Math.floor(3 * Math.abs(Math.sin(x / 9))) + 1, a = 0.5 + 0.5 * Math.sin(T * 2.2 + i * 1.9);
    glow(x - ox, y, 5, 'rgba(255,220,150,A)', 0.35 * a); if (a > 0.85) rect(x - ox, y, 1, 1, '#fff6d8');
  }
  // advent candles: each flame flickers on its own
  for (let k = 0; k < 4; k++) {
    const cx = 336 - 9 + k * 6 - ox, fl = 0.75 + 0.25 * Math.sin(T * 13 + k * 2.1) * Math.sin(T * 7.3 + k);
    glow(cx, 115, 16 * fl, 'rgba(255,170,80,A)', 0.35 * fl); rect(cx, 114 - (fl > 0.9 ? 1 : 0), 1, 1, '#fff3b0');
  }
  // the tree breathes light, lamps glow softly
  glow(178 - ox, 100, 70, 'rgba(255,190,110,A)', 0.07 + 0.03 * Math.sin(T * 1.1));
  for (const [x, y, r, a] of (sparkLit ? [] : [[336, 96, 40, 0.16], [599, 66, 46, 0.18], [690, 133, 30, 0.16]])) glow(x - ox, y, r, 'rgba(255,214,150,A)', a + 0.02 * Math.sin(T * 2 + x));
  // christmas village windows flicker like tiny candles
  for (const [x, c] of [[632, 0], [641, 1], [652, 2], [662, 3]]) { const a = 0.3 + 0.25 * Math.sin(T * 9 + c * 3) * Math.sin(T * 3.1 + c); glow(x - ox, 108, 6, 'rgba(255,200,110,A)', Math.max(0, a)); }
  ctx.globalCompositeOperation = 'source-over';
  // dust motes drifting in the light cones of the pendant, floor lamp and reading lamp
  for (const m of motes) {
    const [lx, ly, h, w] = [[336, 96, 50, 30], [599, 66, 100, 45], [690, 134, 50, 26]][m.L];
    m.y += m.v * dt; if (m.y > 1) { m.y = 0; m.x = rand(-1, 1); }
    const x = lx + (m.x * w * (0.3 + m.y)) + Math.sin(T * 0.7 + m.w) * 3, y = ly + m.y * h;
    ctx.globalAlpha = 0.5 * Math.sin(m.y * Math.PI); rect(x - ox, y, 1, 1, '#fff0c8');
  }
  ctx.globalAlpha = 1;
}
function roomForeground(ox) {
  // out-of-focus lights in front of the camera, moving faster than the room: depth
  for (const b of fgBokeh) {
    const x = ((b.x - ox * 1.5) % 1080 + 1080) % 1080 - 140;
    glow(x, b.y, b.r, `rgba(${b.c},A)`, 0.22 + 0.06 * Math.sin(T + b.x));
  }
  const vg = ctx.createRadialGradient(VW / 2, VH * 0.55, 140, VW / 2, VH * 0.55, 280); vg.addColorStop(0, 'rgba(10,4,8,0)'); vg.addColorStop(1, 'rgba(10,4,8,0.5)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
}
function drawRoom(dt) {
  camX = clamp(sab.x - VW / 2, 0, ROOM_W - VW);
  ctx.drawImage(IMG.room, Math.round(camX), 0, VW, VH, 0, 0, VW, VH);
  roomLife(Math.round(camX), dt);
  drawTreeDecor(camX);
  if (coatHung) ctx.drawImage(IMG.kabat, 16, 41, 32, 57, HOOK_X - 12 - camX, HOOK_Y - 2, 24, 43);
  rect(HOOK_X - 2 - camX, HOOK_Y - 3, 4, 2, '#2a2420');
  // order by depth: Ondra a step behind
  drawChar(ondra, FLOOR_Y - 3);
  drawChar(sab, FLOOR_Y);
  sparkDark(Math.round(camX), dt);
  owlTick(dt); drawOwlRoom(camX);
  roomForeground(camX);
  const sp = SPOTS[activeSpot()];
  if (sp && !dialog && scene === 'room' && !sofa.stage && !spark.stage && !coatBusy()) {
    const bx = sp.x - camX, by = 8 + Math.sin(T * 4) * 3;
    text('▼', bx, by + 10, 12, '#ffe7a0', 'center', true);
    text(sp.label, bx, by, 8, '#ffe7a0', 'center', true);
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
  outsideDone: [
    D('sabriela', 'Lásko! Viděl jsi tu kometu? A ten zvoneček!', 'prekvapeni'),
    D('ondra', 'To byl asi Ježíšek. A víš, co to znamená...', 'smich'),
    D('ondra', 'Jsi celá od sněhu, lásko. Pojď ke stromečku, ohřeješ se.', 'usmev'),
  ],
  sparks: [
    Object.assign(D('ondra', 'Počkej... teď.', 'neutral'), { w: 1 }),
    Object.assign(D('sabriela', 'Prskavky!', 'prekvapeni'), { w: 1 }),
    D('sabriela', 'To je nádhera, lásko.', 'pusa'),
    D('ondra', 'Pojď o kousek dál. Podíváme se, dokud nedohoří.', 'usmev'),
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
    D('ondra', 'U nás na Jablunkovsku se na Štědrý večer dával do šátku chleba, brambora a penízek.', 'usmev'),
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
const LETTER = [
  'Milá lásko,',
  '',
  'tady bude můj osobní vzkaz pro tebe.',
  '(Ondra ho doplní před Vánocemi.)',
  '',
  'Veselé Vánoce.',
  'Ondra',
];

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
    let c = [184, 34, 46];
    if (x > BOX.w - 12) c = [150, 26, 38];                                    // the side in shadow
    if (y < 3) c = [214, 60, 66];
    if ((x + y) % 70 < 7 && x < BOX.w - 12) c = [c[0] + 22, c[1] + 18, c[2] + 18];   // a soft sheen
    const row = Math.floor(y / 10), dx = (x + (row % 2) * 6) % 12;
    if (y % 10 < 2 && dx < 2) c = [240, 200, 80];                             // gold dots
    if (y % 10 === 5 && dx === 7) c = [250, 240, 220];                       // tiny white stars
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
  ['E6', 'G6', 'B6', 'D7', 'E7', 'G7', 'B7'].forEach((n, i) => { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * 0.06; o.type = 'sine'; o.frequency.value = NOTE(n);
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
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#1a1220'); g.addColorStop(0.7, '#3a2420'); g.addColorStop(1, '#22150f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  // window with snowfall at the back, out of focus
  ctx.globalAlpha = 0.5; rect(24, 20, 90, 110, '#101a30'); ctx.globalAlpha = 1;
  ctx.save(); ctx.beginPath(); ctx.rect(24, 20, 90, 110); ctx.clip(); drawSnow(dt, '#c8d4ff'); ctx.restore();
  rect(22, 18, 94, 3, '#4a3428'); rect(22, 129, 94, 3, '#4a3428'); rect(68, 20, 2, 110, '#4a3428');
  for (const [x, y, r, c] of [[300, 40, 18, '#ffc070'], [340, 70, 9, '#ffe7b0'], [270, 20, 7, '#fff0c0'], [370, 30, 12, '#ffd890'], [150, 30, 6, '#ffd890']]) {
    ctx.globalAlpha = 0.16 + 0.06 * Math.sin(T * 1.5 + x); ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + Math.sin(T * 0.3 + y) * 9, y + Math.cos(T * 0.25 + x) * 5, r * (1 + 0.1 * Math.sin(T + x)), 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // a garland of lights sagging across the top, swaying, bulbs twinkling in a running wave
  { const sway = Math.sin(T * 0.9) * 3, cols = ['#ff6a6a', '#ffd25a', '#7ad0ff', '#b08cff', '#8ae89a'];
    ctx.strokeStyle = '#1c2a1c'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let x = -10; x <= VW + 10; x += 4) { const y = 8 + Math.sin(((x + 10) / (VW + 20)) * Math.PI) * 18 + Math.sin(x / 40 + T) * 0.6; x === -10 ? ctx.moveTo(x + sway * Math.sin(x / VW * Math.PI), y) : ctx.lineTo(x + sway * Math.sin(x / VW * Math.PI), y); } ctx.stroke();
    for (let i = 0; i < 18; i++) { const x = 4 + i * 22.5, y = 8 + Math.sin(((x + 10) / (VW + 20)) * Math.PI) * 18 + 3, bx2 = x + sway * Math.sin(x / VW * Math.PI), on = 0.55 + 0.45 * Math.sin(T * 3 - i * 0.7), c = cols[i % 5];
      ctx.globalCompositeOperation = 'lighter'; glow(bx2, y + 2, 9, hexA(c), 0.35 * on); ctx.globalCompositeOperation = 'source-over';
      rect(bx2 - 1, y - 1, 2, 1, '#2a3a2a'); ctx.globalAlpha = 0.5 + 0.5 * on; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(bx2, y + 2, 1.6, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; } }
  rect(0, 196, VW, 28, '#5a3a26'); rect(0, 196, VW, 2, '#7a5236');                       // table top
  for (let x = 0; x < VW; x += 50) rect(x, 198, 1, 26, '#4a2e1e');
  // a candle on the table, its flame licking and its light breathing
  { const fx = 352, fy = 166, fl = Math.sin(T * 13) * 0.6 + Math.sin(T * 7.3) * 0.8;
    ctx.globalCompositeOperation = 'lighter'; glow(fx, fy, 46, 'rgba(255,170,80,A)', 0.22 + fl * 0.02); glow(fx, fy, 14, 'rgba(255,220,150,A)', 0.5); ctx.globalCompositeOperation = 'source-over';
    rect(fx - 6, 172, 12, 24, '#efe4d0'); rect(fx + 3, 172, 3, 24, '#d8cab0'); rect(fx - 6, 172, 12, 2, '#fff8ea'); rect(fx - 9, 194, 18, 3, '#c8a050'); rect(fx, 168, 1, 4, '#3a2a20');
    ctx.fillStyle = '#ffb040'; ctx.beginPath(); ctx.moveTo(fx - 2.2, 168); ctx.quadraticCurveTo(fx - 2.4 + fl * 0.4, 162, fx + 0.5 + fl, 157 + Math.abs(fl)); ctx.quadraticCurveTo(fx + 2.6, 162, fx + 2.4, 168); ctx.fill();
    ctx.fillStyle = '#fff4c8'; ctx.beginPath(); ctx.ellipse(fx + 0.2 + fl * 0.3, 165, 1, 2.2, 0, 0, Math.PI * 2); ctx.fill(); }
  const lg = ctx.createRadialGradient(200, 150, 10, 200, 150, 150); lg.addColorStop(0, 'rgba(255,220,160,0.22)'); lg.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, VW, VH);                                        // warm pool of light on the gift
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
  if (intro.stage === 0) { rect(cx - 5, by, 10, bh, '#f0d060'); rect(cx - 5, by, 3, bh, '#fff0a0'); rect(bx, by + bh / 2 - 5, bw, 10, '#f0d060'); rect(bx, by + bh / 2 - 5, bw, 3, '#fff0a0'); }
  // light leaking from the seam while it is being shaken
  if (intro.stage === 2 && intro.leak > 0) {
    ctx.globalAlpha = Math.min(0.9, intro.leak); rect(bx - 2, by - 2 - intro.lidHop, bw + 4, 3 + intro.lidHop, '#fff3c0'); ctx.globalAlpha = 1;
    if (Math.random() < intro.leak * 0.6) burst(bx + rand(0, bw), by - 2, 1, ['#ffe680', '#ffffff'], 40, -10);
  }
  // lid
  if (!intro.lid) {
    const ly = by - 16 - intro.lidHop - (intro.stage === 2 ? Math.max(0, Math.sin(T * 9)) * intro.leak * 2 : 0);
    rect(bx - 6, ly, bw + 12, 18, intro.stage === 0 ? '#c42a36' : (intro.removed / PAPER_TOTAL > 0.85 ? '#c69a64' : '#c42a36'));
    rect(bx - 6, ly, bw + 12, 3, intro.stage >= 2 ? '#dab07a' : '#de4a50'); rect(bx + bw - 6, ly, 12, 18, intro.stage >= 2 ? '#a87c4c' : '#9a1e2a');
    if (intro.stage < 2) for (let x = bx; x < bx + bw; x += 12) rect(x, ly + 8, 2, 2, '#f0c850');
    if (intro.stage === 0) rect(cx - 5, ly, 10, 18, '#f0d060');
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
    ctx.fillStyle = '#e8c040';
    for (const side of [-1, 1]) {
      const stretch = side * px > 0 ? st : 1 / st;
      ctx.beginPath(); ctx.ellipse(side * 14 * s * stretch, -2 + py * 0.15 * (side * px > 0 ? 1 : 0), 15 * s * stretch, 9 * s, side * 0.35, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#b8902c'; for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(side * 13 * s, -2, 7 * s, 4 * s, side * 0.35, 0, Math.PI * 2); ctx.fill(); }
    rect(-5 * s, -7 * s, 10 * s, 10 * s, '#f8e080');
    ctx.strokeStyle = '#f0d060'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(px * 0.5 + 8, 16 + py * 0.5, 12 + px, 26 + py); ctx.stroke();   // tail
    ctx.restore();
    if (intro.stage === 0 && !intro.drag) { const k = (T % 1.4) / 1.4; ctx.globalAlpha = 1 - k; text('👆', cx + 16 + k * 30, by + 8 + k * 14, 14, '#ffffff', 'center'); ctx.globalAlpha = 1; }
  }
  // untied ribbon strips + flying paper bits
  for (const r of intro.ribbons) { r.vy += 300 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.r += r.vr * dt; ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.r); rect(-r.w / 2, -r.h / 2, r.w, r.h, '#f0d060'); ctx.restore(); }
  intro.ribbons = intro.ribbons.filter(r => r.y < VH + 120);
  for (const p of intro.chunks) {
    p.vy += 320 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.abs(Math.cos(p.r * 0.7)) + 0.2);
    rect(-p.s / 2, -p.s / 2, p.s, p.s * 0.8, p.white ? '#f6ece4' : '#b8222e'); if (!p.white) rect(-1, -1, 2, 2, '#f0c850'); ctx.restore();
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
    if (!intro.conf) intro.conf = Array.from({ length: 70 }, () => ({ x: cx + rand(-30, 30), y: by, vx: rand(-150, 150), vy: rand(-320, -140), r: rand(0, 6), vr: rand(-8, 8), f: rand(0, 6), c: ['#ff6a8a', '#ffd25a', '#7ad0ff', '#b08cff', '#8ae89a', '#ffffff'][Math.floor(rand(0, 6))] }));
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
    ctx.save(); ctx.translate(VW / 2, 44); ctx.scale(sc, sc); ctx.globalAlpha = k;
    text('Štědrý večer s Ondrou', 2, -12, 26, '#3a1020', 'center', true); text('Štědrý večer s Ondrou', 0, -14, 26, '#ffe7a0', 'center', true);
    ctx.restore(); ctx.globalAlpha = 1;
    if (k >= 1) { ctx.globalAlpha = 0.6 + 0.4 * Math.sin(T * 3); text('Ťukni a pojď dál', VW / 2 + 1, 71, 11, '#3a1020', 'center', true); text('Ťukni a pojď dál', VW / 2, 70, 11, '#fff8e0', 'center', true); ctx.globalAlpha = 1; }
  }
  // Sabriela reacting in a little framed close-up
  intro.sayT -= dt;
  sab.expr = intro.react;
  const fr = intro.sayT > 0 && Math.floor(T * 9) % 2 && intro.sayT < 2 ? 'talk_' + sab.expr : faceFrame(sab);
  rect(6, 136, 70, 82, '#e8d8b0'); rect(8, 138, 66, 78, '#2a1c2a');
  { const bg = ctx.createLinearGradient(0, 138, 0, 216); bg.addColorStop(0, '#3a2438'); bg.addColorStop(1, '#1a1220'); ctx.fillStyle = bg; ctx.fillRect(8, 138, 66, 78); }
  ctx.save(); ctx.beginPath(); ctx.rect(8, 138, 66, 78); ctx.clip();
  const pb = Math.sin(T * 2.2) * 0.8 + (intro.sayT > 0 && intro.sayAge < 0.3 ? -Math.sin(intro.sayAge / 0.3 * Math.PI) * 3 : 0);
  ctx.drawImage(IMG.sabriela, fi(fr) * 64 + 13, 8, 38, 46, 5, 138 + pb, 76, 92);
  ctx.globalCompositeOperation = 'lighter'; glow(60, 150, 30, 'rgba(255,200,140,A)', 0.12); ctx.globalCompositeOperation = 'source-over'; ctx.restore();
  intro.sayAge = (intro.sayAge || 0) + dt;
  if (intro.sayT > 0 && intro.say) {
    ctx.font = 'bold 10px "Trebuchet MS", sans-serif'; const w = ctx.measureText(intro.say).width + 14, k = Math.min(1, intro.sayAge / 0.22), sc = k < 1 ? 0.6 + 0.4 * k + Math.sin(k * Math.PI) * 0.15 : 1;
    ctx.save(); ctx.translate(80, 160); ctx.scale(sc, sc); ctx.translate(-80, -160); ctx.globalAlpha = Math.min(1, intro.sayT * 3);
    rect(82, 150, w, 20, '#fbf5e8'); rect(78, 158, 4, 4, '#fbf5e8'); text(intro.say, 89, 155, 10, '#4a2a30', 'left', true); ctx.restore(); ctx.globalAlpha = 1;
  }
  const hint = ['Chyť mašli a zatáhni', 'Roztrhej papír, táhni po něm prstem', 'Ťukej na krabici, něco v ní chrastí!', ''][intro.stage];
  if (hint) { const hy = 204 + Math.sin(T * 2.5) * 1.5; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(T * 2.5); text(hint, VW / 2 + 31, hy + 1, 11, '#2a1810', 'center', true); text(hint, VW / 2 + 30, hy, 11, '#ffe7a0', 'center', true); ctx.globalAlpha = 1; }
}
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
function startTree() {
  scene = 'tree';
  const kinds = ['violet', 'sparkler', 'silverball', 'owl', 'sparkler', 'sstar', 'plum', 'sparkler', 'moon', 'sparkler', 'wand', 'sparkler'];
  MG.tray = kinds.map((k, i) => ({ k, x: 300 + (i % 3) * 26, y: 40 + Math.floor(i / 3) * 26, home: [300 + (i % 3) * 26, 40 + Math.floor(i / 3) * 26], placed: false }));
  MG.drag = null; MG.star = null; MG.done = false;
}
function drawTreeGame(dt) {
  camX = clamp(178 - 120, 0, ROOM_W - VW);
  ctx.drawImage(IMG.room, camX, 0, VW, VH, 0, 0, VW, VH);
  drawTreeDecor(camX);
  ctx.globalAlpha = 0.85; rect(284, 20, 100, 136, '#17131f'); ctx.globalAlpha = 1;
  ctx.strokeStyle = '#e8d8b0'; ctx.strokeRect(284.5, 20.5, 99, 135);
  text('Ozdoby', 334, 24, 9, '#ffe7a0', 'center', true);
  for (const o of MG.tray) if (!o.placed && o !== MG.drag) drawOrnament(o.k, o.x, o.y, 2);
  if (MG.star && MG.star !== MG.drag) drawStar(MG.star.x, MG.star.y, 2);
  if (MG.drag) { if (MG.drag.star) drawStar(MG.drag.x, MG.drag.y, 2); else drawOrnament(MG.drag.k, MG.drag.x, MG.drag.y, 2); }
  const left = MG.tray.filter(o => !o.placed).length;
  text(left ? `Přetáhni ozdoby na stromeček (${12 - left}/12). Prskavky zapálíme později.` : (treeStar ? '' : 'A nakonec hvězdu na špičku!'), 10, 200, 10, '#ffe7a0', 'left', true);
  updParticles(dt, 0);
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
    if (Math.abs(wx - 178) < 14 && y < 40) { treeStar = true; MG.star = null; MG.done = true; sfx(784, 0.6, 'triangle', 0.12); burst(x, 22, 40, ['#ffe680', '#ffffff', '#ffb0c8'], 80, 60); setTimeout(() => { scene = 'room'; say(STORY.treeDone, () => { step = 1; }); }, 1600); }
    else { o.x = 334; o.y = 140; }
    return;
  }
  if (inTree(wx, y)) {
    o.placed = true; ornaments.push({ k: o.k, x: wx, y }); sfx(880 + ornaments.length * 30, 0.08, 'square', 0.05); burst(x, y, 6, ['#ffe680', '#ffffff'], 30, 20);
    if (MG.tray.every(t => t.placed)) MG.star = { star: true, x: 334, y: 140 };
  } else { o.x = o.home[0]; o.y = o.home[1]; }
}

// ---------- dinner: sitting opposite each other, the camera cuts between them ----------
const BOKEH = {
  sabriela: [[40, 60, 10, '#ffd890'], [70, 40, 6, '#ffe7b0'], [60, 100, 8, '#ffd890'], [90, 75, 5, '#fff0c0'], [330, 50, 14, '#ffc070'], [360, 90, 7, '#ffd890'], [300, 30, 5, '#fff0c0']],
  ondra: [[50, 50, 16, '#ffc070'], [340, 40, 9, '#ffd890'], [370, 80, 6, '#fff0c0'], [310, 100, 8, '#ffe7b0'], [80, 110, 6, '#ffd890']],
};
function startDinner() { scene = 'dinner'; MG.cam = 'ondra'; say(STORY.dinner, startBoats); }
function drawDinner(dt) {
  const L = dialog ? dialog.lines[dialog.i] : null;
  if (L && L.who) MG.cam = L.look ? (L.who === 'ondra' ? 'sabriela' : 'ondra') : L.who;
  const who = MG.cam, ch = who === 'ondra' ? ondra : sab;
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  if (who === 'sabriela') { g.addColorStop(0, '#2a1e26'); g.addColorStop(1, '#4a2e22'); } else { g.addColorStop(0, '#1e1a24'); g.addColorStop(1, '#3e2a24'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  if (who === 'sabriela') {     // behind her: the tree out of focus
    ctx.fillStyle = 'rgba(30,60,40,0.6)'; ctx.beginPath(); ctx.moveTo(70, 0); ctx.lineTo(0, 150); ctx.lineTo(150, 150); ctx.fill();
  } else {                      // behind him: the window blinds and the lamp
    for (let y = 30; y < 110; y += 8) rect(250, y, 120, 3, 'rgba(200,190,180,0.12)');
  }
  for (const [x, y, r, c] of BOKEH[who]) { const a = 0.18 + 0.06 * Math.sin(T * 2 + x); ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // the person, close up (bust, 3x), breathing
  const f = fi(faceFrame(ch)), breathe = Math.sin(T * 1.7) > 0.2 ? 0 : 3;
  ctx.drawImage(IMG[ch.img], f * 64 + 8, 6, 48, 46, VW / 2 - 72 + (who === 'ondra' ? 26 : -26), 8 + breathe, 144, 138);
  drawDinnerTable(who === 'ondra');
}
function drawDinnerTable(his) {
  // tablecloth in perspective, a red runner running towards the other person, the far edge catching candle light
  const tc = ctx.createLinearGradient(0, 140, 0, VH); tc.addColorStop(0, '#efe4d2'); tc.addColorStop(0.3, '#d9cab2'); tc.addColorStop(1, '#a8957c');
  ctx.fillStyle = tc; ctx.fillRect(0, 140, VW, VH - 140); rect(0, 140, VW, 1, '#fff6e6');
  for (const x of [60, 140, 260, 340]) { ctx.fillStyle = 'rgba(120,100,80,0.12)'; ctx.beginPath(); ctx.moveTo(x, 141); ctx.lineTo(x + (x - 200) * 0.6 - 2, VH); ctx.lineTo(x + (x - 200) * 0.6 + 2, VH); ctx.fill(); }   // folds
  ctx.fillStyle = '#8e1e26'; ctx.beginPath(); ctx.moveTo(176, 140); ctx.lineTo(224, 140); ctx.lineTo(268, VH); ctx.lineTo(132, VH); ctx.fill();
  ctx.fillStyle = '#d8a84a'; for (let y = 144; y < VH; y += 7) { const k = (y - 140) / 84, l = 176 - 44 * k, r = 224 + 44 * k; rect(l + 3, y, 2, 1, '#d8a84a'); rect(r - 5, y, 2, 1, '#d8a84a'); }
  // a spruce sprig with a red bauble and a little plate of his gingerbread on the far side
  const sx = his ? 70 : 318;
  for (let k = 0; k < 14; k++) rect(sx + k * 3, 140 + Math.sin(k) * 2, 4, 2, k % 2 ? '#2e5a34' : '#3e7444');
  rect(sx + 18, 136, 6, 6, '#c8302c'); rect(sx + 19, 137, 2, 2, '#ff9a8a');
  ctx.fillStyle = '#f4eee4'; ctx.beginPath(); ctx.ellipse(his ? 128 : 270, 143, 14, 3, 0, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 4; k++) { const x = (his ? 120 : 262) + k * 5; rect(x, 139, 4, 4, '#9a5a2c'); rect(x + 1, 140, 1, 1, '#ffffff'); }
  // candle in a brass holder, with a drip and a living flame
  const cx = his ? 330 : 70, fl = Math.sin(T * 13) * Math.sin(T * 5.3) * 1.4;
  ctx.fillStyle = 'rgba(60,30,10,0.25)'; ctx.beginPath(); ctx.ellipse(cx + 6, 150, 18, 3, 0, 0, Math.PI * 2); ctx.fill();
  rect(cx - 7, 144, 15, 4, '#a8803a'); rect(cx - 7, 144, 15, 1, '#e8c070'); rect(cx - 4, 141, 9, 3, '#c89a48');
  rect(cx - 3, 112, 7, 29, '#f5efe2'); rect(cx + 2, 112, 2, 29, '#e2d8c6'); rect(cx - 3, 113, 2, 6, '#fffaf0'); rect(cx - 4, 112, 2, 4, '#f5efe2');
  ctx.globalCompositeOperation = 'lighter'; glow(cx, 104, 34, 'rgba(255,190,100,A)', 0.35 + 0.05 * fl); ctx.globalCompositeOperation = 'source-over';
  rect(cx - 1 + fl, 102, 3, 7, '#ffb04a'); rect(cx + fl * 0.6, 100, 2, 4, '#fff3b0'); rect(cx, 109, 1, 3, '#3a2a20');
  // the plate: shadow, rim with a gold line, the light fish with grill marks and dill, lemon, potato salad, a curl of steam
  const px = his ? 160 : 240;
  ctx.fillStyle = 'rgba(70,50,30,0.3)'; ctx.beginPath(); ctx.ellipse(px + 4, 167, 64, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f7f3ec'; ctx.beginPath(); ctx.ellipse(px, 162, 62, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d8b460'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(px, 162, 57, 13, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#e6dfd2'; ctx.beginPath(); ctx.ellipse(px, 163, 46, 9.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 40, 152, 16, 1);
  ctx.fillStyle = '#f6e8d4'; ctx.beginPath(); ctx.ellipse(px - 18, 160, 20, 6, -0.08, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c49c'; ctx.beginPath(); ctx.ellipse(px - 18, 158, 18, 3, -0.08, 0, Math.PI); ctx.fill();
  for (let k = 0; k < 4; k++) rect(px - 32 + k * 8, 158 + (k % 2), 5, 1, '#b88a5a');
  for (let k = 0; k < 7; k++) rect(px - 30 + (k * 5) % 24, 156 + (k * 3) % 6, 1, 1, '#5a9a3a');
  rect(px - 4, 152, 8, 7, '#f4d84a'); rect(px - 3, 153, 6, 5, '#fff0a0'); rect(px - 1, 153, 1, 5, '#f4d84a'); rect(px - 3, 155, 6, 1, '#f4d84a');
  ctx.fillStyle = '#efdc98'; ctx.beginPath(); ctx.ellipse(px + 22, 161, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8ecb8'; ctx.beginPath(); ctx.ellipse(px + 19, 158, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 14; k++) rect(px + 8 + (k * 7) % 27, 156 + (k * 5) % 8, 2, 2, ['#e08a3a', '#6aa84a', '#f8f0d0', '#c8a860'][k % 4]);
  for (let i = 0; i < 12; i++) { const k = (T * 0.4 + i / 12) % 1; ctx.globalAlpha = (1 - k) * 0.25 * Math.min(1, k * 6); rect(px - 18 + Math.sin(k * 8 + T) * 4, 154 - k * 26, 1, 2, '#ffffff'); }
  ctx.globalAlpha = 1;
  // cutlery: fork on a red napkin to the left, knife to the right
  rect(px - 80, 156, 12, 20, '#b0262e'); rect(px - 80, 156, 12, 2, '#d84a52');
  rect(px - 75, 160, 2, 14, '#d0d4dc'); for (let k = 0; k < 4; k++) rect(px - 77 + k * 2, 155, 1, 5, '#e4e8ee'); rect(px - 77, 159, 7, 1, '#c0c4cc');
  rect(px + 70, 153, 2, 22, '#d8dce4'); rect(px + 72, 153, 1, 10, '#f4f6fa');
  // wine glass: bowl, wine with a surface, the candle reflected in it, stem and foot
  const gx = his ? 270 : 130;
  ctx.fillStyle = 'rgba(220,230,245,0.28)'; ctx.beginPath(); ctx.moveTo(gx - 8, 104); ctx.quadraticCurveTo(gx - 9, 124, gx, 127); ctx.quadraticCurveTo(gx + 9, 124, gx + 8, 104); ctx.fill();
  ctx.fillStyle = '#7a1a2a'; ctx.beginPath(); ctx.moveTo(gx - 8, 115); ctx.quadraticCurveTo(gx - 8, 125, gx, 127); ctx.quadraticCurveTo(gx + 8, 125, gx + 8, 115); ctx.fill();
  ctx.fillStyle = '#a8344a'; ctx.beginPath(); ctx.ellipse(gx, 115, 8, 1.5, 0, 0, Math.PI * 2); ctx.fill();
  rect(gx - 6, 106, 1, 14, 'rgba(255,255,255,0.7)'); rect(gx + 4, 117, 2, 2, '#ffd890');
  rect(gx, 127, 1, 16, '#dfe6f0'); ctx.fillStyle = 'rgba(220,230,245,0.6)'; ctx.beginPath(); ctx.ellipse(gx, 144, 7, 1.6, 0, 0, Math.PI * 2); ctx.fill();
  // the near edge of the table falls into shadow
  const ne = ctx.createLinearGradient(0, 196, 0, VH); ne.addColorStop(0, 'rgba(20,10,10,0)'); ne.addColorStop(1, 'rgba(20,10,10,0.45)'); ctx.fillStyle = ne; ctx.fillRect(0, 196, VW, VH - 196);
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
  // linen runner: woven texture, lace scallops and two red stripes on each end
  ctx.fillStyle = '#ece2cf'; ctx.beginPath(); ctx.moveTo(44, 30); ctx.lineTo(356, 30); ctx.lineTo(376, 206); ctx.lineTo(24, 206); ctx.fill();
  ctx.save(); ctx.clip();
  for (let y = 30; y < 206; y += 2) rect(0, y, VW, 1, 'rgba(160,140,110,0.08)');
  for (let x = 0; x < VW; x += 3) rect(x, 30, 1, 176, 'rgba(255,255,255,0.05)');
  for (const y of [36, 40, 196, 200]) rect(0, y, VW, 2, y % 8 ? '#a8302c' : '#c84a3a');
  ctx.restore();
  for (let x = 46; x < 356; x += 6) { ctx.fillStyle = '#f6efe2'; ctx.beginPath(); ctx.arc(x, 30, 2.5, Math.PI, 0); ctx.fill(); }
  for (let x = 26; x < 376; x += 6) { ctx.fillStyle = '#f6efe2'; ctx.beginPath(); ctx.arc(x, 206, 2.5, 0, Math.PI); ctx.fill(); }
  // fir sprig with a bauble and a cinnamon stick, top left
  for (let k = 0; k < 18; k++) { const x = 6 + k * 4, y = 18 + Math.sin(k * 0.7) * 6 + k * 1.2; rect(x, y, 5, 2, '#24452a'); rect(x + 1, y - 2 - (k % 2), 2, 2, '#35603a'); rect(x + 1, y + 2 + (k % 2), 2, 2, '#2e5434'); }
  rect(44, 30, 7, 7, '#6a3aa8'); rect(45, 31, 2, 2, '#d0b0ff'); rect(46, 28, 3, 2, '#d8dce8');
  rect(60, 20, 14, 3, '#8a4a22'); rect(60, 20, 14, 1, '#b06a3a'); rect(62, 24, 4, 3, '#7a3a1a');
  // walnuts bottom right
  for (const [x, y] of [[348, 214], [362, 220], [338, 222]]) { ctx.fillStyle = '#6a4424'; ctx.beginPath(); ctx.ellipse(x, y, 6, 4.5, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#8a5c34'; ctx.beginPath(); ctx.ellipse(x - 1, y - 1, 3.5, 2.5, 0.3, 0, Math.PI * 2); ctx.fill(); rect(x - 3, y, 6, 1, '#4a2e18'); }
  // a mug of tea with steam, bottom left
  { const x = 22, y = 178; ctx.fillStyle = 'rgba(20,8,4,0.35)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 9, 11, 3, 0, 0, Math.PI * 2); ctx.fill();
    rect(x - 8, y - 6, 16, 14, '#b8262a'); rect(x - 8, y - 6, 16, 2, '#e04a4a'); rect(x + 8, y - 3, 3, 1, '#b8262a'); rect(x + 10, y - 3, 1, 6, '#b8262a'); rect(x + 8, y + 2, 3, 1, '#b8262a');
    rect(x - 6, y - 5, 12, 2, '#7a3a14'); rect(x - 5, y + 1, 2, 2, '#ffffff'); rect(x - 2, y + 1, 2, 2, '#ffffff'); rect(x + 1, y + 1, 2, 2, '#ffffff');
    for (let i = 0; i < 8; i++) { const k = (T * 0.4 + i / 8) % 1; ctx.globalAlpha = (1 - k) * 0.35; rect(x + Math.sin(k * 7 + T) * 3, y - 8 - k * 24, 1, 2, '#ffffff'); } ctx.globalAlpha = 1; }
  // plates of cukroví (left) and mandarins (right)
  for (const [x, y, rx] of [[27, 120, 20], [378, 152, 18]]) { ctx.fillStyle = 'rgba(20,8,4,0.35)'; ctx.beginPath(); ctx.ellipse(x + 2, y + 4, rx + 1, rx * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7f3ec'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.55, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#d8b460'; ctx.beginPath(); ctx.ellipse(x, y, rx - 3, rx * 0.55 - 2, 0, 0, Math.PI * 2); ctx.stroke(); }
  for (const sn of snackList()) if (!sn.eaten) drawSnack(sn.k, sn.x, sn.y); else { rect(sn.x - 1, sn.y + 1, 1, 1, '#d8b070'); rect(sn.x + 2, sn.y, 1, 1, '#d8b070'); }
  // out-of-focus advent candles glowing at the top right
  for (let k = 0; k < 4; k++) { const x = 330 + k * 14, y = 14 + (k % 2) * 4; glow(x, y, 22, 'rgba(255,190,100,A)', 0.22 + 0.06 * Math.sin(T * 8 + k)); rect(x - 2, y + 2, 5, 14, 'rgba(245,239,226,0.55)'); rect(x - 1, y - 3 + Math.sin(T * 9 + k), 2, 4, '#ffc25a'); }
}
function drawNoms(dt) {
  if (!MG.noms) return;
  MG.noms = MG.noms.filter(n => (n.t += dt) < 1.2);
  for (const n of MG.noms) { ctx.globalAlpha = 1 - n.t / 1.2; text(n.w, clamp(n.x, 34, VW - 34), n.y - n.t * 14, 8, '#ffe7a0', 'center', true); } ctx.globalAlpha = 1;
}
function drawBowl() {
  const { cx, cy, rx, ry } = BW;
  // shadow, outer enamel with a blue rim, the inner wall (deeper on the far side), water
  ctx.fillStyle = 'rgba(10,4,2,0.45)'; ctx.beginPath(); ctx.ellipse(cx + 6, cy + 12, rx + 4, ry + 6, 0, 0, Math.PI * 2); ctx.fill();
  const og = ctx.createLinearGradient(0, cy - ry, 0, cy + ry); og.addColorStop(0, '#fbf8f2'); og.addColorStop(1, '#c8c2b6');
  ctx.fillStyle = og; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2a4e8a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(cx, cy, rx - 1, ry - 1, 0, 0, Math.PI * 2); ctx.stroke();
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
  // reflections of both little flames stretch across the water
  // depth: the water darkens towards the enamel wall, a soft window reflection on the surface
  const ed = ctx.createRadialGradient(cx, cy + 5, 40, cx, cy + 5, rx - 10); ed.addColorStop(0, 'rgba(0,0,0,0)'); ed.addColorStop(1, 'rgba(2,12,20,0.55)'); ctx.fillStyle = ed; ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2 + 10);
  ctx.save(); ctx.translate(cx - 70, cy - 30); ctx.rotate(-0.25); ctx.fillStyle = 'rgba(200,230,255,0.07)'; ctx.fillRect(-24, -6, 48, 14); ctx.fillStyle = 'rgba(200,230,255,0.05)'; ctx.fillRect(-20, 12, 40, 6); ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of [MG.mine, MG.his]) { pool(b.x, b.y + 8, 26, 9, 'rgba(255,170,70,A)', 0.35); for (let i = 0; i < 9; i++) { ctx.globalAlpha = (1 - i / 9) * 0.7; rect(b.x - 1 + Math.sin(T * 6 + i + b.a) * (1 + i * 0.4), b.y + 6 + i * 3, 3 - (i > 4 ? 1 : 0), 2, i % 2 ? '#c08030' : '#f0c060'); } }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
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
  ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y + bob)); ctx.rotate(tilt);
  // walnut half: dark wrinkled shell, lighter rim, the hollow inside
  ctx.fillStyle = '#5a3a1e'; ctx.beginPath(); ctx.ellipse(0, 1, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
  for (let k = -10; k <= 10; k += 4) { rect(k, 2 + Math.abs(k) * 0.15, 2, 1, '#3e2612'); rect(k + 1, 4, 2, 1, '#7a5230'); }
  ctx.fillStyle = '#a8784a'; ctx.beginPath(); ctx.ellipse(0, -1, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e4626'; ctx.beginPath(); ctx.ellipse(0, -1, 10, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d8b088'; ctx.fillRect(-11, -3, 4, 1);
  // a candle stub in a blob of wax, flame with its own glow
  rect(-2, -9, 5, 8, '#f5efe2'); rect(1, -9, 2, 8, '#e2d8c6'); rect(-3, -2, 7, 2, '#efe6d4');
  const fl = Math.sin(T * 12 + b.a * 7) * 0.8;
  ctx.globalCompositeOperation = 'lighter'; glow(fl, -14, 16, 'rgba(255,180,80,A)', 0.55); ctx.globalCompositeOperation = 'source-over';
  rect(-1 + fl, -15, 3, 5, '#ffb04a'); rect(fl, -16, 2, 3, '#fff3b0'); rect(0, -10, 1, 1, '#3a2a20');
  // a tiny paper flag with an initial
  rect(5, -18, 1, 10, '#d8c8a8'); rect(6, -18, 7, 5, mine ? '#f4a8c0' : '#a8c8f4'); text(label[0], 9.5, -18, 5, '#3a2030', 'center');
  ctx.restore();
}
function drawBoats(dt) {
  drawTableBg();
  drawBowl();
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
  text('Ťukej do vody za svou lodičkou a dostrkej ji k té Ondrově', VW / 2, 208, 10, '#ffe7a0', 'center', true);
}
function boatsTap(x, y) {
  if (nibble(x, y)) return;
  if (MG.done) return;
  MG.ripples.push({ x, y, r: 2 }); sfx(240, 0.08, 'sine', 0.06);
  const b = MG.mine, dx = b.x - x, dy = b.y - y, dd = Math.hypot(dx, dy);
  if (dd < 80) { const f = (80 - dd) / 80 * 60; b.vx += dx / (dd || 1) * f; b.vy += dy / (dd || 1) * f; }
}

// ---------- minigame 3: giant snowflakes on the tongue, knee-deep in powder snow at night ----------
const HOR = 152, SNOW_TOP = 196, FEET = 223, LANTERN = { x: 300, y: 118 };   // horizon, the surface she wades in, her (buried) feet
function startSnow() {
  scene = 'snow'; MG.cx = 170; MG.vx = 0; MG.flakes = []; MG.caught = 0; MG.need = 12; MG.spawn = 0.3; MG.done = false; MG.keys = {};
  MG.trail = []; MG.lastStep = MG.cx; MG.happy = 0; MG.comet = null; MG.kick = [];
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
  // night sky
  const g = ctx.createLinearGradient(0, 0, 0, SNOW_TOP); g.addColorStop(0, '#020309'); g.addColorStop(0.55, '#090c22'); g.addColorStop(1, '#171734');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let k = 0; k < 70; k++) { ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(T * (1 + k % 3) + k)); rect((k * 97 - par * 4) % VW, (k * 53) % 100, 1, 1, '#e8eeff'); }
  ctx.globalAlpha = 1;
  glow(330 - par * 6, 38, 50, 'rgba(200,210,255,A)', 0.14); ctx.fillStyle = '#c8cce4'; ctx.beginPath(); ctx.arc(330 - par * 6, 38, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#aab0cc'; ctx.beginPath(); ctx.arc(326 - par * 6, 35, 3, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) { const x = ((T * (4 + i * 1.5) + i * 97) % (VW + 160)) - 80; ctx.fillStyle = `rgba(14,14,30,${0.55 + i * 0.06})`; ctx.beginPath(); ctx.ellipse(x, 30 + i * 9, 50 + i * 8, 5 + i, 0, 0, Math.PI * 2); ctx.fill(); }   // slow dark clouds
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
      glow(hx, hy, 60 * pulse, 'rgba(255,214,140,A)', 0.35); glow(hx, hy, 24, 'rgba(255,250,230,A)', 0.9); glow(hx, hy, 9, 'rgba(255,255,255,A)', 1);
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
    if (C.t > 5.6 && !C.done) { C.done = true; setTimeout(() => { scene = 'room'; fade = 1; sab.x = sab.tx = 100; ondra.x = ondra.tx = 150; say(STORY.outsideDone, () => { step = 3; sparkLit = true; sfx(1200, 0.5, 'sawtooth', 0.03); say(STORY.sparks, () => { spark.stage = 'back'; spark.t = 0; }); }); }, 700); }
  }
  // far hills, then two layers of snowy firs (parallax)
  ctx.fillStyle = '#0c1028'; ctx.beginPath(); ctx.moveTo(0, HOR); for (let x = 0; x <= VW; x += 10) ctx.lineTo(x, 126 + Math.sin((x + par * 20) / 50) * 8 + Math.sin(x / 17) * 2); ctx.lineTo(VW, HOR); ctx.fill();
  ctx.fillStyle = '#161c3a'; ctx.beginPath(); ctx.moveTo(0, HOR); for (let x = 0; x <= VW; x += 10) ctx.lineTo(x, 126 + Math.sin((x + par * 20) / 50) * 8 + Math.sin(x / 17) * 2 + 2); ctx.lineTo(VW, HOR); ctx.fill();
  const fir = (cx, base, h, dark, snow) => {
    for (let k = 0; k < 4; k++) { const ty = base - h + k * h * 0.22, w = h * (0.16 + k * 0.1);
      ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(cx, ty); ctx.lineTo(cx - w, ty + h * 0.32); ctx.lineTo(cx + w, ty + h * 0.32); ctx.fill();
      ctx.fillStyle = snow; ctx.beginPath(); ctx.moveTo(cx, ty); ctx.lineTo(cx - w * 0.8, ty + h * 0.26); ctx.lineTo(cx - w * 0.3, ty + h * 0.22); ctx.lineTo(cx + w * 0.2, ty + h * 0.27); ctx.lineTo(cx + w * 0.8, ty + h * 0.26); ctx.fill(); }
    rect(cx - 1, base - 3, 3, 4, '#0c0e1c');
  };
  for (const [x0, h] of [[20, 42], [70, 50], [190, 46], [250, 38], [350, 52], [395, 40]]) fir(x0 - par * 14, HOR + 2, h, '#080c1c', '#36406a');
  // the house with warm windows, fairy lights on the eaves
  const hx = -10 - par * 30;
  rect(hx, 92, 96, HOR + 4 - 92, '#1a1428'); ctx.fillStyle = '#e8eef8'; ctx.beginPath(); ctx.moveTo(hx - 6, 94); ctx.lineTo(hx + 48, 70); ctx.lineTo(hx + 102, 94); ctx.fill();
  ctx.fillStyle = '#1a1428'; ctx.beginPath(); ctx.moveTo(hx, 94); ctx.lineTo(hx + 48, 74); ctx.lineTo(hx + 96, 94); ctx.fill();
  for (const wx of [hx + 14, hx + 54]) { rect(wx, 110, 26, 30, '#c88a40'); rect(wx + 2, 112, 22, 10, '#e0a858'); rect(wx + 12, 110, 2, 30, '#1a1428'); rect(wx, 124, 26, 2, '#1a1428'); rect(wx - 2, 140, 30, 3, '#e8eef8'); glow(wx + 13, 126, 44, 'rgba(255,200,110,A)', 0.28); }
  for (let x = hx; x < hx + 96; x += 7) { const on = Math.sin(T * 3 + x) > -0.3; rect(x, 95 + (x % 2), 2, 2, on ? ['#ffe7a0', '#ff9ab0', '#a8d8ff'][(x / 7 | 0) % 3] : '#5a5050'); }
  // lantern post with a warm pool of light
  const lx = LANTERN.x - par * 50;
  rect(lx - 1, LANTERN.y, 3, 172 - LANTERN.y, '#14141c'); rect(lx - 3, 168, 7, 4, '#14141c'); rect(lx - 5, LANTERN.y - 10, 11, 10, '#1c1c24'); rect(lx - 3, LANTERN.y - 8, 7, 6, '#ffe2a0');
  rect(lx - 6, LANTERN.y - 13, 13, 3, '#e8eef8');
  glow(lx, LANTERN.y - 5, 70, 'rgba(255,214,140,A)', 0.35 + 0.03 * Math.sin(T * 7));
  // far snowfall
  for (const f of MG.bg) { f.y += f.v * dt; f.x += Math.sin(T + f.y / 30) * 4 * dt; if (f.y > HOR + 20) { f.y = -2; f.x = rand(0, VW); } rect(f.x, f.y, 1, 1, '#b8c4ec'); }
  // snow field: moonlit blue meadow receding to the horizon, warm where the lights fall
  const sg = ctx.createLinearGradient(0, HOR, 0, SNOW_TOP); sg.addColorStop(0, '#222a4c'); sg.addColorStop(1, '#3e4a78');
  ctx.fillStyle = sg; ctx.fillRect(0, HOR, VW, VH - HOR);
  for (let k = 0; k < 5; k++) { const y = HOR + 6 + k * 8, ph = k * 40 + par * (10 + k * 8); ctx.fillStyle = `rgba(190,204,240,${0.08 + k * 0.03})`; ctx.beginPath(); ctx.moveTo(0, y + 4); for (let x = 0; x <= VW; x += 8) ctx.lineTo(x, y + Math.sin((x + ph) / (30 + k * 10)) * (1.5 + k * 0.6)); ctx.lineTo(VW, y + 6); ctx.fill(); }   // drifts
  pool(lx, 174, 120, 18, 'rgba(255,206,130,A)', 0.45); pool(hx + 40, HOR + 6, 80, 8, 'rgba(255,200,110,A)', 0.35);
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
  const bob = moving ? (Math.floor(T * 8) % 2) : 0;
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
  const f = moving ? fi(['krokA', 'krokB', 'krokC', 'krokB'][Math.floor(T * 11) % 4]) : fi(faceFrame(sab));
  // the hole she stands in (dark pocket behind her legs)
  ctx.fillStyle = 'rgba(30,36,80,0.7)'; ctx.beginPath(); ctx.ellipse(sx, SNOW_TOP + 1, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
  const iy = FEET - 125 - bob;
  ctx.drawImage(IMG.sabriela_noc, f * 64, 0, 64, 128, Math.round(sx - 32), iy, 64, 128);
  // warm rim light on the side facing the lantern, cool moon rim on the other
  { if (!silC) { silC = document.createElement('canvas'); silC.width = 64; silC.height = 128; }
    const c = silC.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, 64, 128); c.drawImage(IMG.sabriela_noc, f * 64, 0, 64, 128, 0, 0, 64, 128); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#06081a'; c.fillRect(0, 0, 64, 128);
    ctx.globalAlpha = clamp(Math.abs(sx - lx) / 220, 0.15, 0.45); ctx.drawImage(silC, Math.round(sx - 32), iy); ctx.globalAlpha = 1; }
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(1 - Math.abs(sx - lx) / 170, 0, 0.4); ctx.drawImage(IMG.sabriela_noc, f * 64, 0, 64, 128, Math.round(sx - 32 + (lx > sx ? 1 : -1)), iy, 64, 128);
  ctx.globalAlpha = 0.12; ctx.drawImage(IMG.sabriela_noc, f * 64, 0, 64, 128, Math.round(sx - 32 + 1), iy - 1, 64, 128);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  // the powder in front of her: she is in it up to the knees, heaped up around her legs
  const surf = x => SNOW_TOP + Math.sin(x / 13 + 1) * 1.5 + Math.sin(x / 31) * 2 - Math.max(0, 8 - Math.abs(x - sx) / 2.4);
  const fs = ctx.createLinearGradient(0, SNOW_TOP - 8, 0, VH); fs.addColorStop(0, '#7884b4'); fs.addColorStop(0.35, '#4e5a8c'); fs.addColorStop(1, '#1e2448');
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
  for (const p of MG.fg) { p.y += p.v * dt; p.x += Math.sin(T * 0.8 + p.y / 25) * 10 * dt; if (p.y > VH) { p.y = -4; p.x = rand(0, VW); } ctx.globalAlpha = 0.55; rect(p.x, p.y, 3, 3, '#e8eeff'); ctx.globalAlpha = 1; }
  for (let i = 0; i < 6; i++) { const x = ((T * (5 + i * 2) * (i % 2 ? 1 : -1) + i * 140) % (VW + 300) + VW + 300) % (VW + 300) - 150; ctx.fillStyle = `rgba(120,130,180,${0.06 + (i % 3) * 0.02})`; ctx.beginPath(); ctx.ellipse(x, HOR + 4 + i * 7, 120, 6 + i, 0, 0, Math.PI * 2); ctx.fill(); }   // mist
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, 90, VW / 2, VH / 2, 260); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,8,0.78)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  text(`Vločky: ${Math.min(MG.caught, MG.need)} / ${MG.need}`, 10, 26, 11, '#ffe7a0', 'left', true);
  if (MG.comet && MG.comet.t > 2.6) {
    const C = MG.comet, msg = 'Cink cink... Ježíšek!', nch = Math.min(msg.length, Math.floor((C.t - 2.6) * 16));
    ctx.globalCompositeOperation = 'lighter'; glow(VW / 2, 70, 90, 'rgba(255,214,140,A)', 0.18 * Math.min(1, (C.t - 2.6))); ctx.globalCompositeOperation = 'source-over';
    text(msg.slice(0, nch), VW / 2 + 1, 62, 18, 'rgba(60,30,0,0.6)', 'center', true); text(msg.slice(0, nch), VW / 2, 61, 18, '#fff3c0', 'center', true);
    if (Math.random() < 0.3) particles.push({ x: VW / 2 + rand(-90, 90), y: rand(56, 84), vx: 0, vy: rand(-10, 10), g: 0, life: rand(0.4, 0.9), c: '#ffffff', s: 1 });
    if (C.t > 5.2) { ctx.globalAlpha = Math.min(1, (C.t - 5.2) / 1.1); rect(0, 0, VW, VH, '#fff4dc'); ctx.globalAlpha = 1; }
  }
  else text('Pobíhej ve sněhu a chytej obří vločky do pusy', VW / 2, 216, 9, '#e8eeff', 'center', true);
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
    burst(SEAL.x, SEAL.y, 26, ['#fff3b0', '#d8b0ff', '#ffd27a'], 70, 60);
  } else if (LT.stage === 'pull') LT.drag = y;
  else if (LT.stage === 'seal') LT.hint = 1;
}
function letterMove(x, y) { if (LT.stage === 'pull' && LT.drag !== null) { LT.pull = clamp(LT.pull + (LT.drag - y) / 60, 0, 1); LT.drag = y; if (Math.random() < 0.1) paperSound(0.08); } }
function letterUp() { if (LT.stage === 'pull') { LT.auto = true; LT.drag = null; } }
function drawParchment(x, y, w, h, fold = 1) {
  rect(x + 2, y + 3, w, h, 'rgba(0,0,0,0.35)');
  rect(x, y, w, h, '#ecdcb2'); rect(x + 2, y + 2, w - 4, h - 4, '#f3e6c2');
  const hsh = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < 70; i++) rect(x + 3 + hsh(i) * (w - 8), y + 3 + hsh(i + 99) * (h - 6), 1 + (i % 3 === 0 ? 1 : 0), 1, i % 3 ? '#e6d4a4' : '#f8eed2');   // fibres
  for (let i = 0; i < 5; i++) { ctx.globalAlpha = 0.12; ctx.fillStyle = '#c8a870'; ctx.beginPath(); ctx.ellipse(x + hsh(i + 7) * w, y + hsh(i + 17) * h, 6 + hsh(i + 3) * 10, 4 + hsh(i + 5) * 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }   // age stains
  if (h > 120) { ctx.strokeStyle = 'rgba(176,140,70,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x + 7.5, y + 7.5, w - 15, h - 15); ctx.strokeStyle = 'rgba(176,140,70,0.35)'; ctx.strokeRect(x + 10.5, y + 10.5, w - 21, h - 21);
    for (const [cx, cy, sx, sy] of [[x + 8, y + 8, 1, 1], [x + w - 9, y + 8, -1, 1], [x + 8, y + h - 9, 1, -1], [x + w - 9, y + h - 9, -1, -1]]) { ctx.strokeStyle = 'rgba(150,110,170,0.8)'; ctx.beginPath(); ctx.moveTo(cx, cy + sy * 12); ctx.quadraticCurveTo(cx + sx * 2, cy + sy * 2, cx + sx * 12, cy); ctx.stroke(); rect(cx + sx * 3, cy + sy * 3, 2, 2, '#b08cd0'); } }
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
  // warm dark room behind: blurred tree lights and candle bokeh
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#120c18'); g.addColorStop(1, '#2a1a22'); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 18; i++) { const x = (i * 71) % VW, y = 20 + (i * 37) % 90, c = ['rgba(255,190,110,A)', 'rgba(190,150,255,A)', 'rgba(255,230,180,A)'][i % 3]; glow(x, y, 10 + (i % 3) * 5, c, 0.18 + 0.08 * Math.sin(t * 1.3 + i)); }
  rect(0, 176, VW, 48, '#3a2420'); rect(0, 176, VW, 2, '#5a3a2c'); for (let x = 0; x < VW; x += 38) rect(x, 178, 1, 46, '#2e1c18');   // her lap / the sofa table
  drawSnow(dt, '#ffffff');
  // the owl perched on the left, watching
  drawBigOwl(64, 118, t);
  const e = ENV;
  if (LT.stage === 'arrive') { const k = ease(t / 1.2); ctx.globalAlpha = k; ctx.save(); ctx.translate(0, (1 - k) * -30); drawEnvelope(0, 0); ctx.restore(); ctx.globalAlpha = 1; if (t > 1.2) { LT.stage = 'seal'; LT.t = 0; } return; }
  if (LT.stage === 'seal' || LT.stage === 'crack') { drawEnvelope(LT.stage === 'crack' ? Math.min(1, t / 0.5) : 0, 0);
    if (LT.stage === 'seal') { const p = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalCompositeOperation = 'lighter'; glow(SEAL.x, SEAL.y, 22 + p * 4, 'rgba(255,200,230,A)', 0.25 + p * 0.2); ctx.globalCompositeOperation = 'source-over';
      if (t > 1.5 || LT.hint) { ctx.globalAlpha = 0.6 + 0.4 * p; text('Zlom pečeť', VW / 2, 206, 11, '#ffe7c0', 'center', true, 'Georgia, serif'); ctx.globalAlpha = 1; } }
    if (LT.stage === 'crack' && t > 0.7) { LT.stage = 'flap'; LT.t = 0; paperSound(0.5); } }
  else if (LT.stage === 'flap') { const k = ease(t / 0.9); drawEnvelope(1, k); if (t > 1.1) { LT.stage = 'pull'; LT.t = 0; LT.pull = 0; LT.auto = false; } }
  else if (LT.stage === 'pull') { if (LT.auto) LT.pull = Math.min(1, LT.pull + dt * 1.6);
    drawEnvelope(1, 1, LT.pull);
    if (LT.pull < 0.3) { const p = 0.5 + 0.5 * Math.sin(t * 4); ctx.globalAlpha = 0.6 + 0.4 * p; text('Vytáhni dopis', VW / 2, 206, 11, '#ffe7c0', 'center', true, 'Georgia, serif'); ctx.globalAlpha = 1; rect(VW / 2 - 1, 186 - p * 4, 3, 6, '#ffe7c0'); rect(VW / 2 - 3, 186 - p * 4, 7, 2, '#ffe7c0'); }
    if (LT.pull >= 1) { LT.stage = 'unfold'; LT.t = 0; paperSound(0.7); sab.expr = 'placka'; } }
  else if (LT.stage === 'unfold' || LT.stage === 'read') {
    const k = LT.stage === 'read' ? 1 : ease(t / 1.4), w = 236, hFull = 204, h = Math.round(68 + (hFull - 68) * k), x = (VW - w) / 2, y = Math.round(112 - h / 2);
    ctx.globalAlpha = Math.max(0, 1 - k * 2); drawEnvelope(1, 1, 1, true); ctx.globalAlpha = 1;
    drawParchment(x, y, w, h, 1 - k * 0.6);
    if (LT.stage === 'unfold' && t > 1.5) { LT.stage = 'read'; LT.t = 0; burst(VW / 2, 112, 40, ['#fff3b0', '#d8b0ff', '#ffd27a'], 90, 30); bell(); }
    if (LT.stage === 'read') {
      // magic ink: each line writes itself in, a golden spark rides the pen
      let shown = Math.floor(t * 28), py = y + 22;
      LETTER.forEach((ln, i) => { const n = Math.max(0, Math.min(ln.length, shown)); shown -= ln.length + 4;
        if (n > 0) text(ln.slice(0, n), x + 18, py, i === 0 ? 13 : 11, '#3a1e28', 'left', i === 0, 'Georgia, serif');
        if (n > 0 && n < ln.length) { ctx.globalCompositeOperation = 'lighter'; glow(x + 18 + n * 5.2, py - 4, 6, 'rgba(255,220,140,A)', 0.8); ctx.globalCompositeOperation = 'source-over'; }
        py += i === 0 ? 20 : 16; });
      ctx.globalAlpha = Math.min(1, Math.max(0, (t - 3) / 1)); drawSeal(x + w - 28, y + h - 22); ctx.globalAlpha = 1;
      if (Math.random() < 0.06) burst(rand(30, 370), rand(10, 60), 8, ['#ffe680', '#d8b0ff', '#9cc4ff'], 40, 20);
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
  if (!pull) { text('Sabriela', x + w / 2, y + h - 18, 12, '#1f5a3a', 'center', true, 'Georgia, serif'); text('Gauč pod dekou, u stromečku', x + w / 2, y + h - 8, 7, '#1f5a3a', 'center', false, 'Georgia, serif'); }
  if (flap <= 0.5) drawFlap();
  if (!noSeal && flap < 0.5 && !pull) drawSeal(SEAL.x, SEAL.y, crack);
}
function drawLetter(dt) {
  fade = Math.min(1, fade + dt * 0.8);
  pixelPass(() => { drawLetterScene(dt); updParticles(dt); });
  if (fade < 1) { ctx.globalAlpha = 1 - fade; rect(0, 0, VW, VH, '#000'); ctx.globalAlpha = 1; }
}

// ---------- input ----------
function pos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * VW, (e.clientY - r.top) / r.height * VH]; }
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); startAudio();
  const [x, y] = pos(e);
  if (x > VW - 24 && y < 18) { toggleMusic(); return; }
  if (dialog) { dialogAdvance(); return; }
  if (scene === 'intro') introDown(x, y);
  else if (scene === 'letter') letterDown(x, y);
  else if (scene === 'room') {
    if (coatBusy() || sofa.stage || spark.stage) return;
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
window.addEventListener('keydown', e => {
  startAudio();
  if (scene === 'snow') MG.keys[e.key] = true;
  if (e.key === 'Enter' || e.key === ' ') {
    if (dialog) dialogAdvance();
    else if (scene === 'room') { const k = [activeSpot(), ...ORDER].find(k => k && Math.abs(sab.x - SPOTS[k].x) < 50); if (k) interact(k); }
    else if (scene === 'intro') { if (intro.stage === 0) untie(); else if (intro.stage === 1) finishPaper(); else introDown(200, 150); }
  }
  if (scene === 'room' && !dialog) { if (e.key === 'ArrowLeft') sab.tx = clamp(sab.x - 40, 30, ROOM_W - 30); if (e.key === 'ArrowRight') sab.tx = clamp(sab.x + 40, 30, ROOM_W - 30); }
});
window.addEventListener('keyup', e => { if (scene === 'snow') MG.keys[e.key] = false; });

// ---------- main loop ----------
let last = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts; T += dt;
  ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false;
  if (scene === 'loading') { rect(0, 0, VW, VH, '#0d0b14'); text('Načítám...', VW / 2, VH / 2, 12, '#f3e6c8', 'center'); }
  else if (scene === 'intro') { RECT_SNAP = false; try { drawGift(dt); } finally { RECT_SNAP = true; } }   // pixel-art sprites, but moving smoothly
  else if (scene === 'room') {
    const arrived = moveChar(sab, dt);
    if (coatBusy()) coatCut(dt);
    else if (spark.stage) sparkCut(dt);
    else if (sofa.stage) sofaCut(dt);
    else {   // Ondra keeps close to her, a little to the side
      const want = sab.x + (sab.x < 700 ? 46 : -46);
      if (Math.abs(want - ondra.x) > 30 && !dialog) ondra.tx = clamp(want, 30, ROOM_W - 30);
    }
    moveChar(ondra, dt, 75);
    if (!dialog) { if (Math.abs(sab.tx - sab.x) < 1) sab.expr = 'usmev'; ondra.expr = ['placka', 'smich', 'pusa'].includes(ondra.expr) ? 'usmev' : ondra.expr; }
    if (dialog && dialog.close && !dialog.lines[dialog.i].w) drawCloseup(dt); else drawRoom(dt);
    if (arrived && pendingAction && !dialog) { const k = pendingAction; pendingAction = null; interact(k); }
    updParticles(dt, camX);
  }
  else if (scene === 'tree') drawTreeGame(dt);
  else if (scene === 'dinner') drawDinner(dt);
  else if (scene === 'boats') drawBoats(dt);
  else if (scene === 'satek') pixelPass(() => drawSatek(dt));
  else if (scene === 'tv') drawTVScene(dt);
  else if (scene === 'snow') drawSnow3(dt);
  else if (scene === 'letter') drawLetter(dt);
  if (scene === 'room' && fade > 0) { ctx.globalAlpha = fade; rect(0, 0, VW, VH, '#000'); ctx.globalAlpha = 1; fade = Math.max(0, fade - dt * 1.5); }
  drawDialog(dt);
  if (scene !== 'loading') text(musicOn ? '♪' : '♪̸', VW - 12, 4, 11, '#e8d8b0', 'center');
  requestAnimationFrame(frame);
}
Promise.all([load('room', 'assets/obyvak.png'), load('sabriela', 'assets/sabriela.png'), load('ondra', 'assets/ondra.png'), load('sabriela_noc', 'assets/sabriela_noc.png'), load('kabat', 'assets/kabat.png')])
  .then(() => {
    scene = 'intro';
    const jump = new URLSearchParams(location.search).get('s');   // test shortcut: ?s=tree|dinner|boats|snow|gifts|letter
    if (jump) { scene = 'room'; ({ tree: startTree, dinner: startDinner, boats: startBoats, snow: startSnow, letter: () => { scene = 'letter'; },
      sofa: () => { step = 3; sparkLit = true; sparkT = 1; treeStar = true; ornaments.push(...[[160, 90], [198, 120], [172, 60], [150, 135], [205, 82]].map(([x, y]) => ({ k: 'sparkler', x, y }))); sab.x = sab.tx = 700; ondra.x = ondra.tx = 660; },
      satek: () => { startSatek(); },
      sparks: () => { step = 3; sparkLit = true; sparkT = 1; treeStar = true; ornaments.push(...[[160, 90], [198, 120], [172, 60], [150, 135], [205, 82]].map(([x, y]) => ({ k: 'sparkler', x, y }))); sab.x = sab.tx = 100; ondra.x = ondra.tx = 150; spark.stage = 'back'; },
      gifts: () => { step = 3; treeStar = true; ornaments.push(...[[160, 90], [198, 120], [172, 60], [150, 135], [205, 82]].map(([x, y]) => ({ k: 'sparkler', x, y }))); sab.x = sab.tx = 320; ondra.x = ondra.tx = 360; } }[jump] || (() => {}))(); }
  });
requestAnimationFrame(frame);
