// Štědrý večer s Ondrou — a small pixel-art Christmas game, made as a gift for Sabriela.
'use strict';

const VW = 400, VH = 224, ROOM_W = 800, FLOOR_Y = 206;
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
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

// ---------- tiny chiptune (Tichá noc, public domain melody) ----------
let AC = null, musicOn = true, musicT = 0, musicGain = null;
const SILENT = [ // [note, beats] in 6/8, beat = eighth note
  ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6], ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
  ['D5', 4], ['D5', 2], ['B4', 6], ['C5', 4], ['C5', 2], ['G4', 6],
  ['A4', 4], ['A4', 2], ['C5', 3], ['B4', 1], ['A4', 2], ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
  ['A4', 4], ['A4', 2], ['C5', 3], ['B4', 1], ['A4', 2], ['G4', 3], ['A4', 1], ['G4', 2], ['E4', 6],
  ['D5', 4], ['D5', 2], ['F5', 3], ['D5', 1], ['B4', 2], ['C5', 6], ['E5', 6],
  ['C5', 3], ['G4', 1], ['E4', 2], ['G4', 3], ['F4', 1], ['D4', 2], ['C4', 12]];
const NOTE = n => { const m = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[n[0]]; return 440 * Math.pow(2, (m + (parseInt(n[1]) - 4) * 12) / 12); };
function startAudio() {
  if (AC) return;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  musicGain = AC.createGain(); musicGain.gain.value = 0.05; musicGain.connect(AC.destination);
  musicT = AC.currentTime + 0.2; scheduleMusic();
}
function scheduleMusic() {
  if (!AC) return;
  const beat = 0.32;
  let t = musicT;
  for (const [n, b] of SILENT) {
    for (const [mult, type, vol] of [[1, 'square', 1], [0.5, 'triangle', 0.9]]) {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.value = NOTE(n) * mult;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.01, t + b * beat * 0.95);
      o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + b * beat);
    }
    t += b * beat;
  }
  musicT = t + 2 * beat;
  setTimeout(scheduleMusic, (musicT - AC.currentTime - 1) * 1000);
}
function sfx(freq, dur = 0.12, type = 'square', vol = 0.08) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur);
}
function toggleMusic() { musicOn = !musicOn; if (musicGain) musicGain.gain.value = musicOn ? 0.05 : 0; }

// ---------- helpers ----------
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
function text(t, x, y, size = 9, col = '#f3e6c8', align = 'left', bold = false) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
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
function say(lines, done) { dialog = { lines, i: 0, shown: 0, done }; }
function dialogAdvance() {
  const L = dialog.lines[dialog.i];
  if (dialog.shown < L.t.length) { dialog.shown = L.t.length; return; }
  dialog.i++; dialog.shown = 0; sfx(660, 0.05, 'square', 0.04);
  if (dialog.i >= dialog.lines.length) { const d = dialog.done; dialog = null; if (d) d(); }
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
const ondra = { x: 230, tx: 230, expr: 'usmev', walk: 0, img: 'ondra', id: 'ondra', blinkAt: 3.1, blink: 0 };
let sparkLit = false;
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

function drawChar(ch, feetY, extraFrame) {
  let f = fi(faceFrame(ch));
  if (extraFrame) f = fi(extraFrame);
  else if (Math.abs(ch.tx - ch.x) > 1) f = fi(['krokA', 'krokB', 'krokC', 'krokB'][Math.floor(ch.walk * 8) % 4]);
  ctx.drawImage(IMG[ch.img], f * 64, 0, 64, 128, Math.round(ch.x - 32 - camX), feetY - 125, 64, 128);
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
  gifts: { x: 178, w: 70, label: 'Dárky pod stromečkem' },
};
const ORDER = ['tree', 'table', 'door', 'gifts'];
const activeSpot = () => ORDER[step];

function drawTreeDecor(ox) {
  for (const o of ornaments) drawOrnament(o.k, o.x - ox, o.y, 1);
  if (treeStar) drawStar(178 - ox, 22, 1);
  if (step >= 3 && Math.abs(sab.x - 178) < 110 && !sparkLit && scene === 'room') sparkLit = true;
  if (sparkLit) { ctx.globalAlpha = 0.12 + 0.05 * Math.sin(T * 20); ctx.fillStyle = '#ffe7a0'; ctx.beginPath(); ctx.arc(178 - ox, 90, 80, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  if (gifts) {
    const G = [[150, '#c8302c', '#f0d060'], [172, '#2e6db0', '#f4f4f4'], [196, '#e8b440', '#c8302c'], [214, '#3c8a50', '#f0d060']];
    G.forEach(([x, c, r], i) => { const w = 14 + (i % 2) * 4, h = 10 + (i % 3) * 3; rect(x - ox, 172 - h, w, h, c); rect(x - ox + w / 2 - 1, 172 - h, 2, h, r); rect(x - ox, 172 - h + h / 2 - 1, w, 2, r); });
  }
  // twinkle the bulbs a bit (the PNG has them, we add sparkles)
  for (let i = 0; i < 6; i++) { const a = (T * 1.3 + i * 1.7) % 1; if (a < 0.15) { const x = 178 - ox + Math.sin(i * 12.3) * 40 * (0.3 + (i % 3) / 3), y = 50 + (i * 23) % 100; rect(x, y, 1, 1, '#ffffff'); } }
}
const ORN = {
  red: ['#d8343a', '#ff8a8a'], gold: ['#e8b440', '#fff0a0'], blue: ['#3a6ad8', '#a8c8ff'], silver: ['#b8bcc8', '#ffffff'],
};
function drawOrnament(k, x, y, s) {
  x = Math.round(x); y = Math.round(y);
  if (ORN[k]) { const [c, h] = ORN[k]; rect(x - 2 * s, y - 2 * s, 5 * s, 5 * s, c); rect(x - 1 * s, y - 3 * s, 3 * s, 7 * s, c); rect(x - 3 * s, y - 1 * s, 7 * s, 3 * s, c); rect(x - 1 * s, y - 1 * s, s, s, h); rect(x, y - 4 * s, s, s, '#c8b060'); }
  else if (k === 'cane') { for (let i = 0; i < 6; i++) rect(x, y - 3 * s + i * s, s, s, i % 2 ? '#ffffff' : '#d8343a'); rect(x + s, y - 4 * s, s, s, '#d8343a'); rect(x + 2 * s, y - 3 * s, s, s, '#ffffff'); }
  else if (k === 'straw') { const c = '#f0d890'; for (let i = -3; i <= 3; i++) { rect(x + i * s, y, s, s, c); rect(x, y + i * s, s, s, c); if (Math.abs(i) < 3) { rect(x + i * s, y + i * s, s, s, c); rect(x + i * s, y - i * s, s, s, c); } } }
  else if (k === 'sparkler') {
    rect(x, y - 4 * s, s, 9 * s, '#8a8a90'); rect(x, y - 5 * s, s, 4 * s, '#5a5a60');
    if (sparkLit && s === 1) { rect(x - 1, y - 6, 3, 3, '#ffffff'); if (Math.random() < 0.9) burst(x + camX, y - 5, 2, ['#fff8c0', '#ffd84a', '#ffffff'], 30, 40); }
  }
  else if (k === 'heart') { const c = '#a8643a', w = '#ffffff'; rect(x - 3 * s, y - 2 * s, 3 * s, 3 * s, c); rect(x + s, y - 2 * s, 3 * s, 3 * s, c); rect(x - 2 * s, y, 5 * s, 2 * s, c); rect(x - s, y + 2 * s, 3 * s, s, c); rect(x, y + 3 * s, s, s, c); rect(x - 2 * s, y - 2 * s, s, s, w); rect(x + 2 * s, y - 2 * s, s, s, w); }
}
function drawStar(x, y, s) {
  x = Math.round(x); y = Math.round(y);
  const c = '#ffd84a', h = '#fff8c8';
  for (let i = -4; i <= 4; i++) { rect(x + i * s, y, s, s, c); rect(x, y + i * s, s, s, c); }
  for (let i = -2; i <= 2; i++) { rect(x + i * s, y + i * s, s, s, c); rect(x + i * s, y - i * s, s, s, c); }
  rect(x - s, y - s, 3 * s, 3 * s, h);
}

function drawRoom(dt) {
  camX = clamp(sab.x - VW / 2, 0, ROOM_W - VW);
  ctx.drawImage(IMG.room, Math.round(camX), 0, VW, VH, 0, 0, VW, VH);
  drawTreeDecor(camX);
  const sp = SPOTS[activeSpot()];
  if (sp && !dialog && scene === 'room') {
    const bx = sp.x - camX, by = 8 + Math.sin(T * 4) * 3;
    text('▼', bx, by + 10, 12, '#ffe7a0', 'center', true);
    text(sp.label, bx, by, 8, '#ffe7a0', 'center', true);
  }
  // order by depth: Ondra a step behind
  drawChar(ondra, FLOOR_Y - 3);
  drawChar(sab, FLOOR_Y);
}

// ---------- story ----------
const D = (who, t, e, look) => ({ who, t, e, look });
const STORY = {
  welcome: [
    D('ondra', 'Plásko! Konečně jsi tady. Pojď dál, venku mrzne.', 'smich'),
    D('sabriela', 'Ahoj plásko! Tady to ale krásně voní...', 'usmev'),
    D('ondra', 'To je jehličí. A trochu cukroví, ale to jsem ještě neochutnal. Skoro.', 'usmev'),
    D('ondra', 'Vím, že letos nemůžeme být spolu doopravdy. Tak jsem nám Štědrý večer postavil aspoň tady.', 'neutral'),
    D('ondra', 'Stromeček svítí, ale ještě je holý. Ozdobíš ho se mnou?', 'usmev'),
  ],
  treeDone: [
    D('sabriela', 'Hotovo! Je nádherný.', 'smich'),
    D('ondra', 'Je. Ale ty jsi tu stejně to nejhezčí, plásko.', 'usmev'),
    D('ondra', 'A ty prskavky si necháme na později. Pojď ke stolu, večeře je hotová.', 'usmev'),
  ],
  dinner: [
    D('ondra', 'Tak, plásko. Štědrovečerní večeře. Ale musím se ti k něčemu přiznat.', 'neutral'),
    D('sabriela', 'K čemu?', 'prekvapeni'),
    D('ondra', 'Kapra jsem nekoupil. Ani jeden z nás ho stejně moc nemusí.', 'smich'),
    D('sabriela', 'To je pravda. Ty kosti... brr.', 'zamracena'),
    D('ondra', 'Tak je tu světlá ryba. Bez kostí, s citronem. A bramborový salát.', 'usmev'),
    D('sabriela', 'Ty myslíš na všechno.', 'usmev'),
    D('ondra', 'Hlavně na tebe.', 'usmev'),
    D('sabriela', '...', 'pusa'),
    D('ondra', 'Na nás, plásko. Ať jsme příští Vánoce spolu doopravdy.', 'usmev'),
    D('sabriela', 'Na nás.', 'smich'),
    D('ondra', 'A teď lodičky ze skořápek. Ta tvoje musí doplout k té mojí.', 'usmev'),
  ],
  boatsDone: [
    D('ondra', 'Vidíš? Naše lodičky drží spolu. Prý to znamená, že spolu zůstaneme.', 'usmev'),
    D('sabriela', 'Tak to je dobře.', 'pusa'),
    D('ondra', 'Hele, venku začalo chumelit. Takové ty obří vločky. Pojď ven!', 'prekvapeni'),
  ],
  outside: [D('ondra', 'Zkus je chytat do pusy! Kdo chytí víc vloček, ten... no, vyhraje.', 'smich')],
  outsideDone: [
    D('sabriela', 'Brr, ale bylo to krásné.', 'smich'),
    D('ondra', 'Jsi celá od sněhu, plásko. Pojď dovnitř, pod stromečkem se něco objevilo.', 'usmev'),
  ],
  gifts: [
    D('ondra', 'Počkej... teď.', 'neutral'),
    D('sabriela', 'Prskavky!', 'prekvapeni'),
    D('ondra', 'A pod stromečkem dárky. Ale ten nejdůležitější tam není.', 'usmev'),
    D('ondra', 'Je to tahle hra. Postavil jsem ji pro tebe, protože jsem s tebou chtěl strávit Štědrý večer. Aspoň takhle.', 'usmev'),
    D('sabriela', 'Plásko...', 'placka'),
    D('ondra', 'Ne, nebreč. Nebo jo, ale jen trošku a jenom štěstím.', 'smich'),
  ],
};
const LETTER = [
  'Milá plásko,',
  '',
  'tady bude můj osobní vzkaz pro tebe.',
  '(Ondra ho doplní před Vánocemi.)',
  '',
  'Veselé Vánoce.',
  'Ondra',
];

function interact(spot) {
  if (spot !== activeSpot()) {
    const hint = { tree: 'Stromeček už je krásný.', table: 'Ke stolu půjdeme po zdobení.', door: 'Ven půjdeme později.', gifts: 'Dárky až nakonec!' }[spot];
    say([D('ondra', hint || 'Tam ještě ne.', 'usmev')]); return;
  }
  if (spot === 'tree') startTree();
  if (spot === 'table') startDinner();
  if (spot === 'door') say(STORY.outside, startSnow);
  if (spot === 'gifts') { sparkLit = true; sfx(1200, 0.5, 'sawtooth', 0.03); say(STORY.gifts, () => { scene = 'letter'; fade = 0; }); }
}

// ---------- intro: unwrap the gift ----------
const intro = { stage: 0, t: 0, bow: 1, ribbonFall: 0, paper: [1, 1, 1, 1, 1, 1], lid: 0, flash: 0, pieces: [] };
function drawGift(dt) {
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#0e1428'); g.addColorStop(1, '#241a34');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  drawSnow(dt);
  rect(0, 190, VW, 34, '#e8eef8'); rect(0, 190, VW, 2, '#ffffff');
  const bx = 140, by = 96, bw = 120, bh = 92;
  intro.t += dt;
  // cardboard box underneath the paper
  rect(bx, by, bw, bh, '#b88a58'); rect(bx, by, bw, 3, '#d0a470'); rect(bx + bw - 6, by, 6, bh, '#9a7048');
  // wrapping paper pieces (3 x 2 grid)
  for (let i = 0; i < 6; i++) {
    if (!intro.paper[i]) continue;
    const px = bx + (i % 3) * 40, py = by + Math.floor(i / 3) * 46;
    rect(px, py, 40, 46, '#b8222e');
    for (let yy = 4; yy < 46; yy += 9) for (let xx = (yy % 2) * 5 + 3; xx < 40; xx += 10) { rect(px + xx, py + yy, 2, 2, '#f0c850'); }
    if ((i % 3) === 2) rect(px + 34, py, 6, 46, '#961a26');
  }
  // ribbon
  if (intro.ribbonFall < 1) {
    const off = intro.ribbonFall * 140;
    ctx.globalAlpha = 1 - intro.ribbonFall;
    rect(bx + bw / 2 - 4, by + off, 8, bh, '#f0d060'); rect(bx, by + bh / 2 - 4 + off, bw, 8, '#f0d060');
    ctx.globalAlpha = 1;
  }
  // lid
  const lidY = by - 14 - intro.lid * 160, lidA = intro.lid * 0.6;
  ctx.save(); ctx.translate(bx + bw / 2, lidY + 7); ctx.rotate(-lidA);
  const lidPaper = intro.stage < 2;
  rect(-bw / 2 - 6, -7, bw + 12, 16, lidPaper ? '#c42a36' : '#c69a64');
  if (lidPaper) for (let xx = -bw / 2; xx < bw / 2; xx += 10) rect(xx, -2, 2, 2, '#f0c850');
  if (intro.ribbonFall < 1) { ctx.globalAlpha = 1 - intro.ribbonFall; rect(-4, -7, 8, 16, '#f0d060'); ctx.globalAlpha = 1; }
  // bow
  if (intro.bow > 0) {
    const s = intro.bow;
    ctx.fillStyle = '#f0d060';
    ctx.beginPath(); ctx.ellipse(-12 * s, -14, 13 * s, 8 * s, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12 * s, -14, 13 * s, 8 * s, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8a030'; ctx.beginPath(); ctx.ellipse(-12 * s, -14, 7 * s, 4 * s, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(12 * s, -14, 7 * s, 4 * s, 0.4, 0, Math.PI * 2); ctx.fill();
    rect(-4, -18, 8, 8, '#f8e080');
  }
  ctx.restore();
  // tag
  if (intro.stage < 3) { rect(bx + bw - 24, by + 20, 30, 14, '#f4ecd8'); text('pro S.', bx + bw - 21, by + 22, 8, '#8a2030', 'left', true); }
  // flying paper bits
  for (const p of intro.pieces) { p.vy += 200 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); rect(-p.w / 2, -p.h / 2, p.w, p.h, '#b8222e'); rect(-2, -2, 2, 2, '#f0c850'); ctx.restore(); }
  intro.pieces = intro.pieces.filter(p => p.y < VH + 40);
  // light from the open box
  if (intro.stage >= 3) {
    intro.flash = Math.min(1, intro.flash + dt * 0.8);
    ctx.globalAlpha = 0.5 * intro.flash;
    ctx.fillStyle = '#fff3c0';
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.22 + Math.sin(T + k) * 0.03; ctx.beginPath(); ctx.moveTo(bx + bw / 2 - 20, by); ctx.lineTo(bx + bw / 2 + Math.cos(a - 0.06) * 260, by + Math.sin(a - 0.06) * 260); ctx.lineTo(bx + bw / 2 + Math.cos(a + 0.06) * 260, by + Math.sin(a + 0.06) * 260); ctx.lineTo(bx + bw / 2 + 20, by); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (Math.random() < 0.5) burst(bx + bw / 2 + rand(-30, 30), by, 1, ['#ffe680', '#ffffff', '#ff9ab0'], 70, 40);
    if (intro.flash > 0.4) {
      ctx.globalAlpha = Math.min(1, (intro.flash - 0.4) * 2);
      text('Štědrý večer s Ondrou', VW / 2 + 1, 31, 24, '#3a1020', 'center', true);
      text('Štědrý večer s Ondrou', VW / 2, 30, 24, '#ffe7a0', 'center', true);
      text('Ťukni a pojď dál', VW / 2 + 1, 63, 11, '#3a1020', 'center', true);
      text('Ťukni a pojď dál', VW / 2, 62, 11, '#fff8e0', 'center', true);
      ctx.globalAlpha = 1;
    }
  }
  updParticles(dt);
  const hint = ['Ťukni na mašli', 'Roztrhej papír (ťukej na něj)', 'Otevři krabici', ''][intro.stage];
  if (hint) text(hint, VW / 2, 200, 11, '#2a2040', 'center', true);
  if (intro.stage === 0) intro.bow = 1 + Math.sin(T * 5) * 0.06;
  if (intro.stage === 1 && intro.ribbonFall < 1) intro.ribbonFall = Math.min(1, intro.ribbonFall + dt * 1.5);
  if (intro.lidOpen) intro.lid = Math.min(1, intro.lid + dt * 1.6);
}
function introTap(x, y) {
  startAudio();
  const bx = 140, by = 96, bw = 120, bh = 92;
  if (intro.stage === 0 && Math.abs(x - (bx + bw / 2)) < 40 && y > by - 40 && y < by + 20) {
    sfx(520, 0.25, 'triangle', 0.1); intro.stage = 1;
    const shrink = setInterval(() => { intro.bow -= 0.08; if (intro.bow <= 0) { intro.bow = 0; clearInterval(shrink); } }, 30);
    return;
  }
  if (intro.stage === 1 && intro.ribbonFall >= 1 && x > bx && x < bx + bw && y > by && y < by + bh) {
    const i = Math.min(2, Math.floor((x - bx) / 40)) + (y - by > 46 ? 3 : 0);
    let k = intro.paper[i] ? i : intro.paper.findIndex(v => v);
    if (k >= 0) {
      intro.paper[k] = 0; sfx(200 + k * 40, 0.15, 'sawtooth', 0.05);
      for (let n = 0; n < 4; n++) intro.pieces.push({ x: bx + (k % 3) * 40 + 20, y: by + Math.floor(k / 3) * 46 + 20, vx: rand(-120, 120), vy: rand(-180, -60), r: 0, vr: rand(-8, 8), w: rand(8, 18), h: rand(8, 16) });
    }
    if (intro.paper.every(v => !v)) intro.stage = 2;
    return;
  }
  if (intro.stage === 2 && x > bx - 10 && x < bx + bw + 10 && y > by - 30 && y < by + bh) {
    intro.stage = 3; intro.lidOpen = true; sfx(392, 0.4, 'triangle', 0.1); setTimeout(() => sfx(523, 0.5, 'triangle', 0.1), 200); setTimeout(() => sfx(659, 0.7, 'triangle', 0.1), 400);
    return;
  }
  if (intro.stage === 3 && intro.flash > 0.6) { scene = 'room'; fade = 1; particles = []; say(STORY.welcome); }
}

// ---------- minigame 1: decorate the tree ----------
const MG = {};
function inTree(x, y) { const top = 26, base = 160; if (y < top || y > base) return false; return Math.abs(x - 178) < 4 + (y - top) * 0.52; }
function startTree() {
  scene = 'tree';
  const kinds = ['red', 'gold', 'blue', 'silver', 'straw', 'heart', 'cane', 'sparkler', 'gold', 'blue', 'sparkler', 'heart'];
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
  // table in front: wood, plate with light fish + potato salad, candle, glass
  rect(0, 144, VW, 80, '#7a5032'); rect(0, 144, VW, 3, '#a8784a'); for (let x = 0; x < VW; x += 37) rect(x, 151 + (x % 3) * 6, 20, 1, '#6a4428');
  const px = who === 'ondra' ? 160 : 240;
  ctx.fillStyle = '#efe9de'; ctx.beginPath(); ctx.ellipse(px, 162, 62, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dcd4c6'; ctx.beginPath(); ctx.ellipse(px, 162, 48, 10, 0, 0, Math.PI * 2); ctx.fill();
  rect(px - 36, 155, 34, 10, '#f6e8d6'); rect(px - 36, 155, 34, 2, '#e8c49c'); for (let k = 0; k < 3; k++) rect(px - 32 + k * 10, 158, 6, 1, '#c89a70');   // light fish fillet
  rect(px - 12, 152, 7, 7, '#f4d84a'); rect(px - 11, 153, 5, 5, '#fff0a0'); rect(px - 9, 155, 1, 1, '#f4d84a');                                           // lemon
  ctx.fillStyle = '#f0e0a0'; ctx.beginPath(); ctx.ellipse(px + 18, 159, 16, 7, 0, 0, Math.PI * 2); ctx.fill();                                           // potato salad
  for (let k = 0; k < 9; k++) rect(px + 6 + (k * 7) % 24, 155 + (k * 5) % 6, 2, 2, ['#e08a3a', '#6aa84a', '#f8f0d0'][k % 3]);
  const cx = who === 'ondra' ? 330 : 70;                                                                                                                 // candle
  rect(cx - 3, 116, 7, 32, '#f5efe2'); const fl = Math.sin(T * 13) * 1.2;
  ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffd890'; ctx.beginPath(); ctx.arc(cx, 108, 26, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  rect(cx - 1 + fl, 106, 3, 6, '#ffc25a'); rect(cx + fl * 0.6, 104, 1, 3, '#fff3b0');
  const gx = who === 'ondra' ? 270 : 130;                                                                                                                // wine glass
  ctx.globalAlpha = 0.5; rect(gx - 6, 112, 12, 14, '#d8e4f0'); ctx.globalAlpha = 0.9; rect(gx - 5, 119, 10, 7, '#8a1e30'); ctx.globalAlpha = 1;
  rect(gx, 126, 1, 18, '#d8e4f0'); rect(gx - 5, 144, 11, 2, '#d8e4f0');
}

// ---------- minigame 2: walnut-shell boats ----------
function startBoats() {
  scene = 'boats';
  MG.mine = { x: 140, y: 125, vx: 0, vy: 0, a: 0 }; MG.his = { x: 270, y: 95, vx: 0, vy: 0, a: 1 }; MG.ripples = []; MG.together = 0; MG.done = false;
}
function drawTableBg() {
  const g = ctx.createRadialGradient(VW / 2, 90, 10, VW / 2, 110, 260); g.addColorStop(0, '#6a4a30'); g.addColorStop(1, '#1c120e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let y = 0; y < VH; y += 9) rect(0, y, VW, 1, 'rgba(0,0,0,0.12)');
  for (let k = 0; k < 4; k++) { rect(20 + k * 10, 30, 4, 18, '#f5efe2'); rect(21 + k * 10, 26 + Math.sin(T * 9 + k), 2, 4, '#ffc25a'); }
}
function drawBoat(b, label) {
  const bob = Math.sin(T * 2.4 + b.a * 3) * 1.5, tilt = Math.sin(T * 1.9 + b.a * 5) * 0.18 + b.vx * 0.004;
  ctx.save(); ctx.translate(Math.round(b.x), Math.round(b.y + bob)); ctx.rotate(tilt);
  ctx.globalAlpha = 0.3; ctx.fillStyle = '#ffd890'; ctx.beginPath(); ctx.arc(0, -6, 18, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a8784a'; ctx.beginPath(); ctx.ellipse(-2, -1, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
  rect(-1, -10, 3, 9, '#f5efe2'); const fl = Math.sin(T * 12 + b.a) * 0.8; rect(fl, -14, 2, 4, '#ffc25a'); rect(fl, -15, 1, 2, '#fff3b0');
  ctx.restore();
  text(label, b.x, b.y + 10, 7, '#f3e6c8', 'center');
}
function drawBoats(dt) {
  drawTableBg();
  ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.ellipse(VW / 2, 112, 150, 78, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a4a6a'; ctx.beginPath(); ctx.ellipse(VW / 2, 112, 140, 70, 0, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 18; k++) { const x = VW / 2 - 120 + ((k * 37 + T * 14) % 240), y = 64 + (k * 23) % 90 + Math.sin(T * 2 + k) * 2; if (((x - VW / 2) / 135) ** 2 + ((y - 112) / 66) ** 2 < 1) rect(x, y, 9, 1, '#4a76a0'); }
  MG.ripples = MG.ripples.filter(r => (r.r += 45 * dt) < 44);
  for (const r of MG.ripples) { ctx.strokeStyle = `rgba(200,220,255,${1 - r.r / 44})`; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); }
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
  drawBoat(MG.mine, 'Sabriela'); drawBoat(MG.his, 'Ondra');
  if (MG.done) text('♥', (MG.mine.x + MG.his.x) / 2, MG.mine.y - 38, 16, '#ff7a9a', 'center', true);
  updParticles(dt);
  text('Ťukej do vody za svou lodičkou a dostrkej ji k té Ondrově', VW / 2, 196, 10, '#ffe7a0', 'center', true);
}
function boatsTap(x, y) {
  if (MG.done) return;
  MG.ripples.push({ x, y, r: 2 }); sfx(240, 0.08, 'sine', 0.06);
  const b = MG.mine, dx = b.x - x, dy = b.y - y, dd = Math.hypot(dx, dy);
  if (dd < 80) { const f = (80 - dd) / 80 * 60; b.vx += dx / (dd || 1) * f; b.vy += dy / (dd || 1) * f; }
}

// ---------- minigame 3: catching giant snowflakes on the tongue ----------
function startSnow() {
  scene = 'snow'; MG.cx = 150; MG.ox = 270; MG.flakes = []; MG.caught = 0; MG.need = 12; MG.spawn = 0.3; MG.done = false; MG.keys = {};
  MG.prints = []; MG.lastStep = MG.cx; MG.foot = 0; MG.oLast = MG.ox; MG.happy = 0; MG.oHappy = 0; MG.oTarget = 270;
}
const FLAKE = ['..#..', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '..#..'];
function drawFlake(x, y, s, a) {
  ctx.globalAlpha = a;
  for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (FLAKE[r][c] === '#') rect(x + (c - 2) * s, y + (r - 3) * s * 0.75, s, Math.max(1, s * 0.75), '#ffffff');
  ctx.globalAlpha = 1;
}
function drawSnow3(dt) {
  // night sky, glowing and calm
  const g = ctx.createLinearGradient(0, 0, 0, 190); g.addColorStop(0, '#0a0f2a'); g.addColorStop(0.6, '#2a2450'); g.addColorStop(1, '#4a3a5e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let k = 0; k < 60; k++) { const tw = 0.5 + 0.5 * Math.sin(T * 2 + k); ctx.globalAlpha = 0.4 + 0.6 * tw; rect((k * 97) % VW, (k * 53) % 110, 1, 1, '#e8eeff'); }
  ctx.globalAlpha = 1;
  ctx.globalAlpha = 0.25; ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(330, 40, 40, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#f4f0e0'; ctx.beginPath(); ctx.arc(330, 40, 11, 0, Math.PI * 2); ctx.fill();
  // fairy lights strung across the top
  for (let x = 0; x <= VW; x += 14) { const y = 14 + 6 * Math.sin(x / 40); rect(x, y, 2, 2, ['#ffe7a0', '#ff9ab0', '#a8d8ff'][(x / 14) % 3 | 0]); ctx.globalAlpha = 0.2; ctx.fillStyle = '#ffe7a0'; ctx.beginPath(); ctx.arc(x + 1, y + 1, 5, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  // house with warm windows (left) and snowy firs
  rect(0, 100, 70, 92, '#2a2236'); rect(12, 120, 20, 24, '#ffd27a'); rect(42, 120, 20, 24, '#ffd27a'); rect(21, 120, 2, 24, '#2a2236'); rect(51, 120, 2, 24, '#2a2236');
  ctx.globalAlpha = 0.1; ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(36, 132, 34, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  for (const [cx, r] of [[120, 34], [250, 40], [380, 30]]) {
    ctx.fillStyle = '#16243a'; ctx.beginPath(); ctx.moveTo(cx, 190 - r * 2.8); ctx.lineTo(cx - r, 190); ctx.lineTo(cx + r, 190); ctx.fill();
    ctx.fillStyle = '#e8eef8'; for (let k = 1; k < 4; k++) { const y = 190 - r * 2.8 + k * r * 0.7; rect(cx - k * r / 4, y, k * r / 2, 2, '#e8eef8'); }
  }
  // powder snow ground with footprints
  rect(0, 188, VW, 36, '#e6ecf8'); rect(0, 188, VW, 2, '#ffffff');
  for (let k = 0; k < 30; k++) rect((k * 59) % VW, 196 + (k * 13) % 24, 3, 1, '#d2dcf0');
  for (const p of MG.prints) { p.a = Math.max(0.15, p.a - dt * 0.01); ctx.globalAlpha = p.a; rect(p.x, p.y, 3, 2, '#a8b4d0'); rect(p.x, p.y + 2, 3, 1, '#c4cee4'); }
  ctx.globalAlpha = 1;
  // background snow
  drawSnow(dt, '#ffffff');
  // movement
  const spd = 110;
  if (MG.keys.ArrowLeft) MG.cx -= spd * dt; if (MG.keys.ArrowRight) MG.cx += spd * dt;
  if (MG.target != null) MG.cx += clamp(MG.target - MG.cx, -spd * dt, spd * dt);
  MG.cx = clamp(MG.cx, 90, VW - 20);
  if (Math.abs(MG.cx - MG.lastStep) > 7) { MG.foot ^= 1; MG.prints.push({ x: MG.cx - 6 + MG.foot * 9, y: 202 + MG.foot * 2, a: 0.9 }); MG.lastStep = MG.cx; }
  // Ondra wanders and catches a few too
  if (Math.abs(MG.oTarget - MG.ox) < 2) MG.oTarget = clamp(MG.cx + (Math.random() < 0.5 ? -70 : 70), 100, VW - 30);
  MG.ox += clamp(MG.oTarget - MG.ox, -45 * dt, 45 * dt);
  if (Math.abs(MG.ox - MG.oLast) > 7) { MG.prints.push({ x: MG.ox - 5 + (MG.prints.length % 2) * 9, y: 199, a: 0.9 }); MG.oLast = MG.ox; }
  if (MG.prints.length > 260) MG.prints.shift();
  // big flakes
  if (!MG.done) { MG.spawn -= dt; if (MG.spawn <= 0) { MG.spawn = rand(0.55, 1.05); MG.flakes.push({ x: rand(100, VW - 30), y: -10, v: rand(16, 26), w: rand(0, 6), s: Math.random() < 0.5 ? 3 : 2 }); } }
  const mouthY = 205 - 125 + 36;
  let near = false, oNear = false;
  for (const fl of MG.flakes) {
    fl.y += fl.v * dt; fl.x += Math.sin(T * 1.3 + fl.w) * 12 * dt;
    if (fl.y > mouthY - 40 && fl.y < mouthY && Math.abs(fl.x - MG.cx) < 14) near = true;
    if (fl.y > mouthY - 40 && fl.y < mouthY && Math.abs(fl.x - MG.ox) < 14) oNear = true;
    if (!fl.got && Math.abs(fl.y - mouthY) < 5 && Math.abs(fl.x - MG.cx) < 7) { fl.got = 1; MG.caught++; MG.happy = 0.8; sfx(900 + MG.caught * 30, 0.15, 'triangle', 0.08); burst(MG.cx, mouthY, 12, ['#ffffff', '#cfe4ff', '#ffe7a0'], 40, 20); }
    else if (!fl.got && Math.abs(fl.y - mouthY + 4) < 5 && Math.abs(fl.x - MG.ox) < 7) { fl.got = 2; MG.oHappy = 0.8; burst(MG.ox, mouthY - 4, 8, ['#ffffff', '#cfe4ff'], 30, 20); }
  }
  MG.flakes = MG.flakes.filter(fl => !fl.got && fl.y < 196);
  // characters: open mouth when a flake is coming, laugh after a catch
  MG.happy -= dt; MG.oHappy -= dt;
  const sMoving = (MG.target != null && Math.abs(MG.target - MG.cx) > 2) || MG.keys.ArrowLeft || MG.keys.ArrowRight;
  sab.expr = MG.happy > 0 ? 'smich' : near ? 'prekvapeni' : 'usmev';
  ondra.expr = MG.oHappy > 0 ? 'smich' : oNear ? 'prekvapeni' : 'usmev';
  const sf = sMoving ? fi(['krokA', 'krokB', 'krokC', 'krokB'][Math.floor(T * 8) % 4]) : fi(faceFrame(sab));
  const of = Math.abs(MG.oTarget - MG.ox) > 2 ? fi(['krokA', 'krokB', 'krokC', 'krokB'][Math.floor(T * 7) % 4]) : fi(faceFrame(ondra));
  ctx.drawImage(IMG.ondra, of * 64, 0, 64, 128, Math.round(MG.ox - 32), 202 - 125, 64, 128);
  ctx.drawImage(IMG.sabriela, sf * 64, 0, 64, 128, Math.round(MG.cx - 32), 205 - 125, 64, 128);
  for (const fl of MG.flakes) drawFlake(fl.x, fl.y, fl.s, 0.95);
  updParticles(dt);
  text(`Vločky: ${MG.caught} / ${MG.need}`, 10, 26, 11, '#ffe7a0', 'left', true);
  if (MG.caught >= MG.need && !MG.done) { MG.done = true; gifts = true; sfx(784, 0.6, 'triangle', 0.12); setTimeout(() => { scene = 'room'; sab.x = sab.tx = 100; ondra.x = ondra.tx = 150; say(STORY.outsideDone, () => { step = 3; }); }, 1400); }
  text('Postav se pod vločku a chyť ji do pusy (ťukej nebo šipky)', VW / 2, 208, 9, '#3a3050', 'center', true);
}

// ---------- the letter + ending ----------
function drawLetter(dt) {
  fade = Math.min(1, fade + dt * 0.6);
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#120e1c'); g.addColorStop(1, '#2a1c2c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  drawSnow(dt, '#ffffff');
  ctx.globalAlpha = fade;
  rect(90, 14, 220, 196, '#f6eedc'); rect(90, 14, 220, 3, '#e2d6b8'); rect(94, 18, 212, 188, '#fbf5e8');
  LETTER.forEach((ln, k) => text(ln, 106, 30 + k * 16, 11, '#4a2a30', 'left', k === 0 || k === LETTER.length - 1));
  text('♥', 290, 186, 16, '#d84a6a', 'center', true);
  ctx.globalAlpha = 1;
  if (fade >= 1 && Math.random() < 0.08) burst(rand(40, 360), rand(20, 80), 14, ['#ffe680', '#ff9ab0', '#9cc4ff'], 50, 30);
  updParticles(dt);
}

// ---------- input ----------
function pos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * VW, (e.clientY - r.top) / r.height * VH]; }
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); startAudio();
  const [x, y] = pos(e);
  if (x > VW - 24 && y < 18) { toggleMusic(); return; }
  if (dialog) { dialogAdvance(); return; }
  if (scene === 'intro') introTap(x, y);
  else if (scene === 'room') {
    const wx = x + camX;
    const keys = [activeSpot(), ...ORDER].filter(Boolean);
    for (const k of keys) { const sp = SPOTS[k]; if (Math.abs(wx - sp.x) < sp.w / 2 && y < 190) { sab.tx = clamp(sp.x + 30, 30, ROOM_W - 30); pendingAction = k; return; } }
    sab.tx = clamp(wx, 30, ROOM_W - 30); pendingAction = null;
  }
  else if (scene === 'tree') treeDown(x, y);
  else if (scene === 'boats') boatsTap(x, y);
  else if (scene === 'snow') MG.target = x;
});
cv.addEventListener('pointermove', e => { const [x, y] = pos(e); if (scene === 'tree') treeMove(x, y); if (scene === 'snow' && e.buttons) MG.target = x; });
cv.addEventListener('pointerup', e => { const [x, y] = pos(e); if (scene === 'tree') treeUp(x, y); if (scene === 'snow') MG.target = null; });
window.addEventListener('keydown', e => {
  startAudio();
  if (scene === 'snow') MG.keys[e.key] = true;
  if (e.key === 'Enter' || e.key === ' ') {
    if (dialog) dialogAdvance();
    else if (scene === 'room') { const k = [activeSpot(), ...ORDER].find(k => k && Math.abs(sab.x - SPOTS[k].x) < 50); if (k) interact(k); }
    else if (scene === 'intro') { const st = intro.stage; introTap(200, st === 0 ? 85 : 140); }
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
  else if (scene === 'intro') drawGift(dt);
  else if (scene === 'room') {
    const arrived = moveChar(sab, dt);
    // Ondra keeps close to her, a little to the side
    const want = sab.x + (sab.x < 700 ? 46 : -46);
    if (Math.abs(want - ondra.x) > 30 && !dialog) ondra.tx = clamp(want, 30, ROOM_W - 30);
    moveChar(ondra, dt, 75);
    if (!dialog) { if (Math.abs(sab.tx - sab.x) < 1) sab.expr = 'usmev'; ondra.expr = ondra.expr === 'placka' ? 'usmev' : ondra.expr; }
    drawRoom(dt);
    if (arrived && pendingAction && !dialog) { const k = pendingAction; pendingAction = null; interact(k); }
    updParticles(dt, camX);
  }
  else if (scene === 'tree') drawTreeGame(dt);
  else if (scene === 'dinner') drawDinner(dt);
  else if (scene === 'boats') drawBoats(dt);
  else if (scene === 'snow') drawSnow3(dt);
  else if (scene === 'letter') drawLetter(dt);
  if (scene === 'room' && fade > 0) { ctx.globalAlpha = fade; rect(0, 0, VW, VH, '#000'); ctx.globalAlpha = 1; fade = Math.max(0, fade - dt * 1.5); }
  drawDialog(dt);
  if (scene !== 'loading') text(musicOn ? '♪' : '♪̸', VW - 12, 4, 11, '#e8d8b0', 'center');
  requestAnimationFrame(frame);
}
Promise.all([load('room', 'assets/obyvak.png'), load('sabriela', 'assets/sabriela.png'), load('ondra', 'assets/ondra.png')])
  .then(() => {
    scene = 'intro';
    const jump = new URLSearchParams(location.search).get('s');   // test shortcut: ?s=tree|dinner|boats|snow|gifts|letter
    if (jump) { scene = 'room'; ({ tree: startTree, dinner: startDinner, boats: startBoats, snow: startSnow, letter: () => { scene = 'letter'; },
      gifts: () => { step = 3; gifts = treeStar = true; ornaments.push({ k: 'sparkler', x: 160, y: 90 }, { k: 'sparkler', x: 198, y: 120 }); sab.x = sab.tx = 320; ondra.x = ondra.tx = 360; } }[jump] || (() => {}))(); }
  });
requestAnimationFrame(frame);
