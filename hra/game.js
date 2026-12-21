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
const FR = ['stoji_usmev', 'stoji_smich', 'stoji_neutral', 'stoji_prekvapeni', 'stoji_pusa', 'stoji_smutek', 'stoji_placka',
  'stoji_zamracena', 'stoji_vztek', 'krokA', 'krokB', 'krokC', 'mava', 'ukazuje', 'zada'];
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
  ctx.globalAlpha = 0.9; rect(6, 160, VW - 12, 58, '#17131f'); ctx.globalAlpha = 1;
  ctx.strokeStyle = '#e8d8b0'; ctx.lineWidth = 1; ctx.strokeRect(6.5, 160.5, VW - 13, 57);
  const name = { ondra: 'Ondra', sabriela: 'Sabriela' }[L.who];
  if (name) text(name, 14, 164, 9, L.who === 'ondra' ? '#9cc4ff' : '#ffb0c8', 'left', true);
  const lines = wrap(L.t.slice(0, Math.floor(dialog.shown)), VW - 32, 10);
  lines.forEach((ln, k) => text(ln, 14, (name ? 176 : 168) + k * 12, 10, '#f3e6c8'));
  if (dialog.shown >= L.t.length && Math.floor(T * 2) % 2) text('▼', VW - 18, 205, 8, '#e8d8b0');
}

// ---------- characters & room ----------
const sab = { x: 60, tx: 60, expr: 'usmev', walk: 0, img: 'sabriela' };
const ondra = { x: 230, tx: 230, expr: 'usmev', walk: 0, img: 'ondra' };
let camX = 0, T = 0, scene = 'loading', step = 0, fade = 0, pendingAction = null;
const ornaments = [];   // placed on the tree in minigame 1 (room coords)
let treeStar = false, gifts = false;

function drawChar(ch, feetY, extraFrame) {
  let f = fi('stoji_' + ch.expr);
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
  sofa: { x: 745, w: 60, label: 'Dárky' },
};
const ORDER = ['tree', 'table', 'door', 'sofa'];
const activeSpot = () => ORDER[step];

function drawTreeDecor(ox) {
  for (const o of ornaments) drawOrnament(o.k, o.x - ox, o.y, 1);
  if (treeStar) drawStar(178 - ox, 22, 1);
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
const D = (who, t, e) => ({ who, t, e });
const STORY = {
  welcome: [
    D('ondra', 'Sabrielo! Konečně jsi tady. Pojď dál, venku mrzne.', 'smich'),
    D('sabriela', 'Ahoj Ondro! Tady to ale krásně voní...', 'usmev'),
    D('ondra', 'To je jehličí. A trochu cukroví, ale to jsem ještě neochutnal. Skoro.', 'usmev'),
    D('ondra', 'Vím, že letos nemůžeme být spolu doopravdy. Tak jsem nám Štědrý večer postavil aspoň tady.', 'neutral'),
    D('ondra', 'Stromeček svítí, ale ještě je holý. Ozdobíš ho se mnou?', 'usmev'),
  ],
  treeDone: [
    D('sabriela', 'Hotovo! Je nádherný.', 'smich'),
    D('ondra', 'Je. Ale ty jsi tu stejně to nejhezčí.', 'usmev'),
    D('ondra', 'Pojď ke stolu, večeře je hotová.', 'usmev'),
  ],
  dinner: [
    D('ondra', 'Kapra jsem nechal plavat. Je tu řízek a bramborový salát, jako u správných Vánoc.', 'usmev'),
    D('sabriela', 'Doufám, že je v salátu dost okurek.', 'usmev'),
    D('ondra', 'Přesně tolik, kolik máš ráda. Ochutnal jsem ho asi desetkrát, abych si byl jistý.', 'smich'),
    D('ondra', 'A po večeři přijde na řadu jablíčko. Tradice je tradice.', 'usmev'),
  ],
  apple: [D('ondra', 'Rozkroj ho napříč. Když tam bude hvězdička, čeká nás šťastný rok.', 'usmev')],
  appleDone: [
    D('sabriela', 'Hvězdička!', 'smich'),
    D('ondra', 'Já to věděl. A teď lodičky ze skořápek. Ta tvoje má zůstat u té mojí.', 'usmev'),
  ],
  boatsDone: [
    D('ondra', 'Vidíš? Naše lodičky drží spolu. Prý to znamená, že spolu zůstaneme.', 'usmev'),
    D('sabriela', 'Tak to je dobře.', 'pusa'),
    D('ondra', 'Hele, venku začalo sněžit. A někdo nám tam asi nechal dárky. Půjdeme se podívat?', 'prekvapeni'),
  ],
  outside: [D('ondra', 'Ježíšek je dneska nějak nešikovný, padá mu to z nebe! Chytej dárky, ať nespadnou do sněhu!', 'smich')],
  outsideDone: [
    D('sabriela', 'Mám je všechny!', 'smich'),
    D('ondra', 'Ty jsi šikovnější než celá parta skřítků. Pojď, dáme je pod stromeček a rozbalíme je u gauče.', 'usmev'),
  ],
  final: [
    D('ondra', 'Tak... a teď ten nejdůležitější dárek. Ten není pod stromečkem.', 'neutral'),
    D('ondra', 'Je to tahle hra. Postavil jsem ji pro tebe, protože jsem s tebou chtěl strávit Štědrý večer. Aspoň takhle.', 'usmev'),
    D('sabriela', 'Ondro...', 'placka'),
    D('ondra', 'Ne, nebreč. Nebo jo, ale jen trošku a jenom štěstím.', 'smich'),
  ],
};
const LETTER = [
  'Milá Sabrielo,',
  '',
  'tady bude můj osobní vzkaz pro tebe.',
  '(Ondra ho doplní před Vánocemi.)',
  '',
  'Veselé Vánoce.',
  'Ondra',
];

function interact(spot) {
  if (spot !== activeSpot()) {
    const hint = { tree: 'Stromeček už je krásný.', table: 'Ke stolu půjdeme po zdobení.', door: 'Ven půjdeme později.', sofa: 'Dárky až nakonec!' }[spot];
    say([D('ondra', hint || 'Tam ještě ne.', 'usmev')]); return;
  }
  if (spot === 'tree') startTree();
  if (spot === 'table') say(STORY.dinner, () => say(STORY.apple, startApple));
  if (spot === 'door') say(STORY.outside, startCatch);
  if (spot === 'sofa') { ondra.tx = 715; say(STORY.final, () => { scene = 'letter'; fade = 0; }); }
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
  const kinds = ['red', 'gold', 'blue', 'silver', 'straw', 'heart', 'cane', 'red', 'gold', 'blue', 'straw', 'heart'];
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
  text(left ? `Přetáhni ozdoby na stromeček (${12 - left}/12)` : (treeStar ? '' : 'A nakonec hvězdu na špičku!'), 10, 200, 10, '#ffe7a0', 'left', true);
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

// ---------- minigame 2a: the apple ----------
function startApple() { scene = 'apple'; MG.cut = 0; MG.cutting = false; MG.done = false; }
function drawTableBg() {
  const g = ctx.createRadialGradient(VW / 2, 90, 10, VW / 2, 110, 260); g.addColorStop(0, '#6a4a30'); g.addColorStop(1, '#1c120e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let y = 0; y < VH; y += 9) rect(0, y, VW, 1, 'rgba(0,0,0,0.12)');
  // advent wreath candles glow at the corner
  for (let k = 0; k < 4; k++) { rect(20 + k * 10, 30, 4, 18, '#f5efe2'); rect(21 + k * 10, 26 + Math.sin(T * 9 + k), 2, 4, '#ffc25a'); }
}
function drawApple(dt) {
  drawTableBg();
  ctx.fillStyle = '#ece6da'; ctx.beginPath(); ctx.ellipse(VW / 2, 130, 90, 34, 0, 0, Math.PI * 2); ctx.fill();   // plate
  ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.ellipse(VW / 2, 130, 70, 24, 0, 0, Math.PI * 2); ctx.fill();
  const sep = MG.cut * 34;
  if (MG.cut < 1) {
    ctx.fillStyle = '#c42a2a'; ctx.beginPath(); ctx.arc(VW / 2, 105, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e05050'; ctx.beginPath(); ctx.arc(VW / 2 - 12, 93, 10, 0, Math.PI * 2); ctx.fill();
    rect(VW / 2 - 1, 64, 3, 9, '#5a3a20'); ctx.fillStyle = '#4a8a3a'; ctx.beginPath(); ctx.ellipse(VW / 2 + 9, 68, 8, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    if (MG.cutting) { const kx = VW / 2 - 60 + MG.cut * 120; rect(kx - 30, 102, 60, 4, '#d8dce4'); rect(kx + 30, 101, 22, 6, '#4a3020'); }
  } else {
    for (const s of [-1, 1]) {
      const cx = VW / 2 + s * sep;
      ctx.fillStyle = '#c42a2a'; ctx.beginPath(); ctx.ellipse(cx, 108, 32, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f6efd2'; ctx.beginPath(); ctx.ellipse(cx, 108, 28, 26, 0, 0, Math.PI * 2); ctx.fill();
      // the core: a five-point star of seeds
      ctx.fillStyle = '#e6d8a8';
      ctx.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 5 : 13, a = -Math.PI / 2 + k * Math.PI / 5; ctx.lineTo(cx + r * Math.cos(a), 108 + r * Math.sin(a)); } ctx.fill();
      for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; rect(cx + 8 * Math.cos(a) - 1, 108 + 8 * Math.sin(a) - 1, 3, 3, '#4a2a18'); }
    }
  }
  if (MG.cutting && MG.cut < 1) { MG.cut = Math.min(1, MG.cut + dt * 1.4); if (MG.cut >= 1) { sfx(300, 0.2, 'sawtooth', 0.06); burst(VW / 2, 108, 30, ['#ffe680', '#ffffff'], 70, 30); } }
  else if (MG.cut >= 1 && !MG.done) { MG.cut = Math.min(2, MG.cut + dt); if (MG.cut >= 2) { MG.done = true; say(STORY.appleDone, startBoats); } }
  updParticles(dt);
  if (!MG.cutting) text('Ťukni na jablko a rozkroj ho', VW / 2, 190, 11, '#ffe7a0', 'center', true);
}
function appleTap() { if (!MG.cutting) { MG.cutting = true; sfx(180, 0.3, 'sawtooth', 0.05); } }

// ---------- minigame 2b: walnut-shell boats ----------
function startBoats() {
  scene = 'boats';
  MG.mine = { x: 150, y: 120, vx: 0, vy: 0 }; MG.his = { x: 260, y: 100, vx: 0, vy: 0 }; MG.ripples = []; MG.together = 0; MG.done = false;
}
function drawBoat(b, label) {
  const x = Math.round(b.x), y = Math.round(b.y);
  ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.ellipse(x, y, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#a8784a'; ctx.beginPath(); ctx.ellipse(x - 2, y - 1, 7, 4, 0, 0, Math.PI * 2); ctx.fill();
  rect(x - 1, y - 9, 3, 8, '#f5efe2'); rect(x, y - 12 + Math.sin(T * 10 + x) * 0.6, 2, 3, '#ffc25a');
  ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffd890'; ctx.beginPath(); ctx.arc(x, y - 6, 16, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  text(label, x, y + 9, 7, '#f3e6c8', 'center');
}
function drawBoats(dt) {
  drawTableBg();
  ctx.fillStyle = '#d8d0c0'; ctx.beginPath(); ctx.ellipse(VW / 2, 112, 150, 78, 0, 0, Math.PI * 2); ctx.fill();   // bowl rim
  ctx.fillStyle = '#2a4a6a'; ctx.beginPath(); ctx.ellipse(VW / 2, 112, 140, 70, 0, 0, Math.PI * 2); ctx.fill();   // water
  ctx.fillStyle = '#3a6088'; for (let k = 0; k < 14; k++) rect(VW / 2 - 120 + ((k * 37 + T * 8) % 240), 70 + (k * 23) % 80, 8, 1, '#3a6088');
  MG.ripples = MG.ripples.filter(r => (r.r += 40 * dt) < 40);
  for (const r of MG.ripples) { ctx.strokeStyle = `rgba(200,220,255,${1 - r.r / 40})`; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke(); }
  for (const b of [MG.mine, MG.his]) {
    if (b === MG.his && !MG.done) { b.vx += Math.sin(T * 0.7) * 3 * dt; b.vy += Math.cos(T * 0.9) * 3 * dt; }
    b.vx *= 0.985; b.vy *= 0.985; b.x += b.vx * dt; b.y += b.vy * dt;
    const dx = (b.x - VW / 2) / 128, dy = (b.y - 112) / 60, r = Math.hypot(dx, dy);
    if (r > 1) { b.x = VW / 2 + dx / r * 128; b.y = 112 + dy / r * 60; b.vx *= -0.5; b.vy *= -0.5; }
  }
  const d = Math.hypot(MG.mine.x - MG.his.x, MG.mine.y - MG.his.y);
  if (d < 34 && !MG.done) {
    MG.together += dt;
    const mx = (MG.mine.x + MG.his.x) / 2, my = (MG.mine.y + MG.his.y) / 2;   // they gently drift into each other
    const sl = MG.mine.x <= MG.his.x ? -1 : 1; MG.mine.x += (mx + sl * 12 - MG.mine.x) * dt * 3; MG.his.x += (mx - sl * 12 - MG.his.x) * dt * 3; MG.mine.y += (my - MG.mine.y) * dt * 2; MG.his.y += (my - MG.his.y) * dt * 2;
    if (MG.together > 1.2) { MG.done = true; MG.mine.vx = MG.mine.vy = MG.his.vx = MG.his.vy = 0; sfx(659, 0.5, 'triangle', 0.1); burst(mx, my - 10, 30, ['#ffe680', '#ff9ab0', '#ffffff'], 60, 20); setTimeout(() => { scene = 'room'; say(STORY.boatsDone, () => { step = 2; }); }, 1500); }
  } else if (!MG.done) MG.together = 0;
  drawBoat(MG.mine, 'Sabriela'); drawBoat(MG.his, 'Ondra');
  if (MG.done) { text('♥', (MG.mine.x + MG.his.x) / 2, MG.mine.y - 36, 16, '#ff7a9a', 'center', true); }
  updParticles(dt);
  text('Ťukej do vody za svou lodičkou a dostrkej ji k té Ondrově', VW / 2, 196, 10, '#ffe7a0', 'center', true);
}
function boatsTap(x, y) {
  if (MG.done) return;
  MG.ripples.push({ x, y, r: 2 }); sfx(240, 0.08, 'sine', 0.06);
  const b = MG.mine, dx = b.x - x, dy = b.y - y, dd = Math.hypot(dx, dy);
  if (dd < 70) { const f = (70 - dd) / 70 * 55; b.vx += dx / (dd || 1) * f; b.vy += dy / (dd || 1) * f; }
}

// ---------- minigame 3: catch the falling presents on the terrace ----------
function startCatch() {
  scene = 'catch'; MG.cx = VW / 2; MG.items = []; MG.caught = 0; MG.need = 12; MG.spawn = 0; MG.done = false; MG.keys = {};
}
function drawCatch(dt) {
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, '#0b1124'); g.addColorStop(1, '#1e2a44');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  for (let k = 0; k < 40; k++) rect((k * 97) % VW, (k * 53) % 90, 1, 1, '#c8d4ff');
  for (const [cx, r] of [[40, 40], [110, 52], [330, 46], [380, 38]]) { ctx.fillStyle = '#0f1a1a'; ctx.beginPath(); ctx.moveTo(cx, 190 - r * 2.6); ctx.lineTo(cx - r, 190); ctx.lineTo(cx + r, 190); ctx.fill(); }
  // the big paper star lamp from the garden photo
  const sx = 300, sy = 60; ctx.fillStyle = '#fff6dc'; ctx.beginPath(); for (let k = 0; k < 24; k++) { const r = k % 2 ? 9 : 20, a = k * Math.PI / 12; ctx.lineTo(sx + r * Math.cos(a), sy + r * Math.sin(a)); } ctx.fill();
  ctx.globalAlpha = 0.15; ctx.beginPath(); ctx.arc(sx, sy, 50, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  rect(0, 190, VW, 34, '#e8eef8'); rect(0, 190, VW, 2, '#ffffff');
  drawSnow(dt);
  // player
  const spd = 160;
  if (MG.keys.ArrowLeft) MG.cx -= spd * dt; if (MG.keys.ArrowRight) MG.cx += spd * dt;
  if (MG.target != null) MG.cx += clamp(MG.target - MG.cx, -spd * dt, spd * dt);
  MG.cx = clamp(MG.cx, 24, VW - 24);
  const moving = (MG.target != null && Math.abs(MG.target - MG.cx) > 2) || MG.keys.ArrowLeft || MG.keys.ArrowRight;
  const f = moving ? fi(['krokA', 'krokB', 'krokC', 'krokB'][Math.floor(T * 8) % 4]) : fi('stoji_smich');
  ctx.drawImage(IMG.sabriela, f * 64, 0, 64, 128, Math.round(MG.cx - 32), 205 - 125, 64, 128);
  // falling presents
  if (!MG.done) { MG.spawn -= dt; if (MG.spawn <= 0) { MG.spawn = rand(0.5, 1.0); MG.items.push({ x: rand(20, VW - 20), y: -12, v: rand(45, 80), c: ['#c8302c', '#2e6db0', '#e8b440', '#3c8a50', '#a04ac0'][Math.floor(rand(0, 5))], w: Math.random() * 6 }); } }
  for (const it of MG.items) {
    it.y += it.v * dt; it.x += Math.sin(T * 2 + it.w) * 0.3;
    rect(it.x - 6, it.y - 6, 12, 10, it.c); rect(it.x - 1, it.y - 6, 2, 10, '#f4f0d0'); rect(it.x - 6, it.y - 2, 12, 2, '#f4f0d0'); rect(it.x - 3, it.y - 9, 6, 3, '#f4f0d0');
    if (!it.got && it.y > 150 && it.y < 175 && Math.abs(it.x - MG.cx) < 22) { it.got = true; MG.caught++; sfx(700 + MG.caught * 25, 0.1, 'square', 0.06); burst(it.x, it.y, 10, ['#ffe680', '#ffffff', it.c], 50, 60); }
  }
  MG.items = MG.items.filter(it => !it.got && it.y < 200);
  updParticles(dt);
  text(`Dárky: ${MG.caught} / ${MG.need}`, 10, 8, 11, '#ffe7a0', 'left', true);
  if (MG.caught >= MG.need && !MG.done) { MG.done = true; gifts = true; sfx(784, 0.6, 'triangle', 0.12); setTimeout(() => { scene = 'room'; sab.x = sab.tx = 100; say(STORY.outsideDone, () => { step = 3; }); }, 1200); }
  text('Pohybuj se ťukáním (nebo šipkami) a chytej dárky', VW / 2, 206, 9, '#2a2040', 'center', true);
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
    for (const k of ORDER) { const sp = SPOTS[k]; if (Math.abs(wx - sp.x) < sp.w / 2 && y < 190) { sab.tx = clamp(sp.x + (k === 'sofa' ? -30 : 30), 30, ROOM_W - 30); pendingAction = k; return; } }
    sab.tx = clamp(wx, 30, ROOM_W - 30); pendingAction = null;
  }
  else if (scene === 'tree') treeDown(x, y);
  else if (scene === 'apple') appleTap();
  else if (scene === 'boats') boatsTap(x, y);
  else if (scene === 'catch') MG.target = x;
});
cv.addEventListener('pointermove', e => { const [x, y] = pos(e); if (scene === 'tree') treeMove(x, y); if (scene === 'catch' && e.buttons) MG.target = x; });
cv.addEventListener('pointerup', e => { const [x, y] = pos(e); if (scene === 'tree') treeUp(x, y); if (scene === 'catch') MG.target = null; });
window.addEventListener('keydown', e => {
  startAudio();
  if (scene === 'catch') MG.keys[e.key] = true;
  if (e.key === 'Enter' || e.key === ' ') {
    if (dialog) dialogAdvance();
    else if (scene === 'room') { const k = ORDER.find(k => Math.abs(sab.x - SPOTS[k].x) < 50); if (k) interact(k); }
    else if (scene === 'intro') { const st = intro.stage; introTap(200, st === 0 ? 85 : 140); }
    else if (scene === 'apple') appleTap();
  }
  if (scene === 'room' && !dialog) { if (e.key === 'ArrowLeft') sab.tx = clamp(sab.x - 40, 30, ROOM_W - 30); if (e.key === 'ArrowRight') sab.tx = clamp(sab.x + 40, 30, ROOM_W - 30); }
});
window.addEventListener('keyup', e => { if (scene === 'catch') MG.keys[e.key] = false; });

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
  else if (scene === 'apple') drawApple(dt);
  else if (scene === 'boats') drawBoats(dt);
  else if (scene === 'catch') drawCatch(dt);
  else if (scene === 'letter') drawLetter(dt);
  if (scene === 'room' && fade > 0) { ctx.globalAlpha = fade; rect(0, 0, VW, VH, '#000'); ctx.globalAlpha = 1; fade = Math.max(0, fade - dt * 1.5); }
  drawDialog(dt);
  if (scene !== 'loading') text(musicOn ? '♪' : '♪̸', VW - 12, 4, 11, '#e8d8b0', 'center');
  requestAnimationFrame(frame);
}
Promise.all([load('room', 'assets/obyvak.png'), load('sabriela', 'assets/sabriela.png'), load('ondra', 'assets/ondra.png')])
  .then(() => {
    scene = 'intro';
    const jump = new URLSearchParams(location.search).get('s');   // test shortcut: ?s=tree|apple|boats|catch|sofa|letter
    if (jump) { scene = 'room'; ({ tree: startTree, apple: startApple, boats: startBoats, catch: startCatch, letter: () => { scene = 'letter'; },
      sofa: () => { step = 3; gifts = treeStar = true; sab.x = sab.tx = 700; } }[jump] || (() => {}))(); }
  });
requestAnimationFrame(frame);
