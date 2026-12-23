// The look of the game: real light on the room and on both characters, bloom, depth of field, transitions, panels.
'use strict';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, x: c.getContext('2d'), w, h }; };
const snapPx = v => Math.round(v * S) / S;          // glide in screen pixels, not in 3px art pixels

// ---------- light map: ambient colour + coloured pools, multiplied over whatever is painted ----------
const LM = mk(200, 112);
function buildLight(amb, lights, ox = 0) {
  const x = LM.x;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.fillStyle = `rgb(${amb.map(Math.round)})`; x.fillRect(0, 0, LM.w, LM.h);
  x.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const px = l.x - ox; if (l.a <= 0.005 || px < -l.r || px > VW + l.r) continue;
    x.setTransform(0.5, 0, 0, 0.5 * (l.sy || 1), px / 2, l.y / 2);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, l.r), c = l.c.join();
    for (const [o, k] of [[0, 1], [0.18, 0.74], [0.4, 0.38], [0.68, 0.12], [1, 0]]) g.addColorStop(o, `rgba(${c},${Math.min(1, l.a * k)})`);
    x.fillStyle = g; x.fillRect(-l.r, -l.r, l.r * 2, l.r * 2);
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
}
function multiplyLight(y0 = 0) {
  ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(LM.c, 0, y0 / 2, 200, 112 - y0 / 2, 0, y0, VW, VH - y0);
  ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
}
const sceneLight = (amb, lights, y0) => { buildLight(amb, lights); multiplyLight(y0); };

// ---------- pre-rendered glows and bokeh discs (cheap to stamp by the dozen) ----------
const STAMP = {};
function stampGlow(col) {
  const k = 'g' + col; if (STAMP[k]) return STAMP[k];
  const s = mk(48, 48), g = s.x.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.2, `rgba(${col},0.5)`); g.addColorStop(0.5, `rgba(${col},0.14)`); g.addColorStop(1, `rgba(${col},0)`);
  s.x.fillStyle = g; s.x.fillRect(0, 0, 48, 48); return STAMP[k] = s.c;
}
function stampDisc(col) {      // an out-of-focus light: flat disc, a slightly brighter rim, soft edge
  const k = 'd' + col; if (STAMP[k]) return STAMP[k];
  const s = mk(96, 96), g = s.x.createRadialGradient(48, 48, 0, 48, 48, 47);
  g.addColorStop(0, `rgba(${col},0.42)`); g.addColorStop(0.72, `rgba(${col},0.5)`); g.addColorStop(0.88, `rgba(${col},0.85)`); g.addColorStop(0.95, `rgba(${col},0.5)`); g.addColorStop(1, `rgba(${col},0)`);
  s.x.fillStyle = g; s.x.fillRect(0, 0, 96, 96); return STAMP[k] = s.c;
}
function stamp(img, x, y, r, a) { if (a <= 0.004) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(img, x - r, y - r, r * 2, r * 2); }
function additive(fn) { ctx.globalCompositeOperation = 'lighter'; const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; fn(); ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = sm; ctx.globalCompositeOperation = 'source-over'; }

// ---------- characters lit by the same light as the room ----------
const LC = mk(32, 64);
function charLight(sx, sy) { const x = LC.x; x.globalCompositeOperation = 'copy'; x.drawImage(LM.c, sx, sy, 32, 64, 0, 0, 32, 64); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgb(44,46,46)'; x.fillRect(0, 0, 32, 64); }   // the light at that spot, lifted a little so faces stay clear
const CH = mk(64, 128), CM = mk(64, 128), RM = mk(64, 128), RIMS = {};
function makeRims(name) {      // the outermost pixels of each frame facing left / right: that is where a lamp behind them catches
  const im = IMG[name]; RIMS[name] = {};
  for (const [side, dx] of [['L', 1], ['R', -1]]) {
    const out = mk(im.width, 128);
    for (const [n, a] of [[2, 0.4], [1, 1]]) {
      const t = mk(im.width, 128); t.x.drawImage(im, 0, 0); t.x.globalCompositeOperation = 'destination-out'; t.x.drawImage(im, dx * n, 0);
      out.x.globalAlpha = a; out.x.drawImage(t.c, 0, 0);
    }
    RIMS[name][side] = out.c;
  }
}
// paint(x) draws the bare sprite, light(x) covers the 64x128 cell with light, rims = [[side, 'r,g,b', strength]]
function litSprite(paint, light, rims, rimPaint) {
  const x = CH.x; x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.imageSmoothingEnabled = false; x.clearRect(0, 0, 64, 128); paint(x);
  CM.x.clearRect(0, 0, 64, 128); CM.x.drawImage(CH.c, 0, 0);
  x.globalCompositeOperation = 'multiply'; x.imageSmoothingEnabled = true; light(x);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(CM.c, 0, 0);
  for (const [side, col, a] of rims) {
    if (a < 0.02) continue;
    const r = RM.x; r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, 64, 128); rimPaint(r, side); r.globalCompositeOperation = 'source-in'; r.fillStyle = `rgb(${col})`; r.fillRect(0, 0, 64, 128);
    x.globalCompositeOperation = 'lighter'; x.globalAlpha = Math.min(1, a); x.drawImage(RM.c, 0, 0); x.globalAlpha = 1;
  }
  x.globalCompositeOperation = 'source-over'; return CH.c;
}
// where the strongest light comes from at a given spot in the room
function keyLight(wx, lights) {
  let l = 0, r = 0, cl = [255, 210, 160], cr = cl, bl = 0, br = 0;
  for (const q of lights) { if (q.hero) continue; const dx = q.x - wx, w = q.a * Math.max(0, 1 - Math.abs(dx) / (q.r * 1.25)); if (dx < -4) { l += w; if (w > bl) { bl = w; cl = q.c; } } else if (dx > 4) { r += w; if (w > br) { br = w; cr = q.c; } } }
  return { l: Math.min(1, l), r: Math.min(1, r), cl, cr };
}
function bust(ch, f, over, side, col, fill, dx, dy, w, h, k = 1) {     // the big close-up portraits, lit from one side
  const c = litSprite(x => { x.drawImage(IMG[ch.img], f * 64, 0, 64, 128, 0, 0, 64, 128); if (over) over(x); },
    x => { const g = x.createLinearGradient(side > 0 ? 50 : 14, 10, side > 0 ? 14 : 50, 30); g.addColorStop(0, `rgb(${col.map(v => Math.round(Math.min(255, v * 0.22 + 205)))})`); g.addColorStop(0.45, `rgb(${col.map((v, i) => Math.round((Math.min(255, v * 0.22 + 203)) * 0.55 + fill[i] * 0.45))})`); g.addColorStop(1, `rgb(${fill})`); x.fillStyle = g; x.fillRect(0, 0, 64, 128); },
    [[side > 0 ? 'R' : 'L', col, 0.62 * k], [side > 0 ? 'L' : 'R', [96, 120, 220], 0.32]], (r, s) => r.drawImage(RIMS[ch.img][s], f * 64, 0, 64, 128, 0, 0, 64, 128));
  ctx.drawImage(c, 4, 6, 56, 62, snapPx(dx), snapPx(dy), w, h);
}

// ---------- depth of field: the real room, thrown out of focus, its small lights opening into discs ----------
const RB = mk(400, 224), BL = [mk(100, 56), mk(50, 28), mk(100, 56), mk(200, 112)];
function backdrop(x, y, w, dt, disc = 1) {
  const h = w * VH / VW, c = clamp(x + w / 2 - VW / 2, 0, ROOM_W - VW), main = ctx, cam0 = camX;
  ctx = RB.x; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; camX = c;
  try { drawRoomBase(dt); } finally { ctx = main; camX = cam0; }
  BL.forEach((b, i) => { b.x.imageSmoothingEnabled = true; if (i === 0) b.x.drawImage(RB.c, x - c, y, w, h, 0, 0, b.w, b.h); else b.x.drawImage(BL[i - 1].c, 0, 0, b.w, b.h); });
  ctx.imageSmoothingEnabled = true; ctx.drawImage(BL[3].c, 0, 0, VW, VH); ctx.imageSmoothingEnabled = false;
  const m = VW / w;
  additive(() => {
    const put = (px, py, i, r, a, col) => { const sx = (px - x) * m, sy = (py - y) * m; if (sx < -20 || sx > VW + 20 || sy < -20 || sy > VH + 20) return; stamp(stampDisc(col), sx, sy, r * disc, a * (0.75 + 0.25 * Math.sin(T * 1.7 + i * 2.1))); };
    ROOM.fairy.forEach(([a, b], i) => { if (i % 2 === 0) put(a, b + 2, i, 9, 0.3, '255,214,140'); });
    ROOM.bulbs.forEach(([a, b], i) => { if (i % 2 === 0) put(a, b, i, 7 + (i % 5) * 1.6, 0.34, i % 3 ? '255,206,128' : '255,236,190'); });
    ROOM.flames.forEach(([a, b], i) => put(a, b, i, 12, 0.42 * (0.4 + 0.6 * lampK), '255,170,90'));
    ROOM.village.forEach(([a, b], i) => put(a, b, i, 8, 0.3, '255,200,110'));
    put(ROOM.star[0], ROOM.star[1], 1, 26, 0.3, '255,236,190'); if (treeStar) put(178, 20, 2, 30, 0.4, '255,220,130');
    ornaments.forEach((o, i) => { if (o.k !== 'sparkler') put(o.x, o.y, i, 8, 0.2, { violet: '170,120,255', drop: '170,120,255', goldball: '255,214,130', moon: '255,214,130' }[o.k] || '210,220,255'); else if (sparkLit && !o.fallen && sparkBurn < 1) put(o.x, o.y, i, 13 + 3 * Math.sin(T * 21 + i), 0.6, '255,232,170'); });
  });
}

// ---------- the last touch on every frame: bright things bleed light, edges fall away ----------
const PX = [mk(200, 112), mk(100, 56), mk(50, 28), mk(100, 56)];
function postFX(amount, vig = 0.4) {
  const [a, b, c, d] = PX;
  a.x.globalCompositeOperation = 'copy'; a.x.imageSmoothingEnabled = true; a.x.drawImage(cv, 0, 0, a.w, a.h);
  a.x.globalCompositeOperation = 'multiply'; a.x.drawImage(a.c, 0, 0); a.x.drawImage(a.c, 0, 0);      // keep only what is really bright
  for (const [to, from] of [[b, a], [c, b], [d, c]]) { to.x.globalCompositeOperation = 'copy'; to.x.imageSmoothingEnabled = true; to.x.drawImage(from.c, 0, 0, to.w, to.h); }
  ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = amount; ctx.drawImage(d.c, 0, 0, VW, VH); ctx.globalAlpha = amount * 0.5; ctx.drawImage(b.c, 0, 0, VW, VH);
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  if (vig) { const g = ctx.createRadialGradient(VW / 2, VH * 0.48, 130, VW / 2, VH * 0.5, 265); g.addColorStop(0, 'rgba(8,4,16,0)'); g.addColorStop(1, `rgba(8,4,16,${vig})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH); }
}

// ---------- scene changes melt into each other ----------
const TR = { c: null, t: 1, prev: null };
function beginFrame() {        // called before anything is painted: the canvas still holds the previous frame
  if (TR.prev && scene !== TR.prev && TR.prev !== 'loading') { if (!TR.c || TR.c.w !== cv.width || TR.c.h !== cv.height) TR.c = mk(cv.width, cv.height); TR.c.x.drawImage(cv, 0, 0); TR.t = 0; }
  TR.prev = scene;
}
function drawTransition(dt) {
  if (TR.t >= 1 || !TR.c) return;
  TR.t = Math.min(1, TR.t + dt / 0.9); const k = ease(TR.t), z = 1 + k * 0.05;
  ctx.globalAlpha = 1 - k; ctx.imageSmoothingEnabled = true; ctx.drawImage(TR.c.c, VW / 2 - VW * z / 2, VH / 2 - VH * z / 2, VW * z, VH * z); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1;
}

// ---------- panels ----------
function drawPanel(x, y, w, h, a = 0.94) {
  ctx.globalAlpha = 0.35; rect(x + 2, y + 3, w, h, '#020a08'); ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#0b443b'); g.addColorStop(1, '#042620'); ctx.fillStyle = g; ctx.fillRect(x + 1, y, w - 2, h); ctx.fillRect(x, y + 1, w, h - 2); ctx.globalAlpha = 1;
  const G = '#ecdfc2', g2 = '#a4664a';
  rect(x + 2, y, w - 4, 1, G); rect(x + 2, y + h - 1, w - 4, 1, g2); rect(x, y + 2, 1, h - 4, G); rect(x + w - 1, y + 2, 1, h - 4, g2);
  for (const [cx, cy] of [[x + 1, y + 1], [x + w - 2, y + 1], [x + 1, y + h - 2], [x + w - 2, y + h - 2]]) rect(cx, cy, 1, 1, G);
  ctx.globalAlpha = 0.35; rect(x + 3, y + 2, w - 6, 1, G); rect(x + 3, y + h - 3, w - 6, 1, g2); ctx.globalAlpha = 1;
  for (const [cx, cy] of [[x + 5, y + 5], [x + w - 6, y + 5]]) { rect(cx - 1, cy, 3, 1, '#d2563f'); rect(cx, cy - 1, 1, 3, '#d2563f'); }     // tiny red stitches in the corners
}
function drawHint(t, y = 206, a = 1, cx = VW / 2) {      // instructions on a soft dark ribbon, always inside the picture
  ctx.font = '12px Hra, "Trebuchet MS", sans-serif'; const w = ctx.measureText(t).width + 26, x = cx - w / 2;
  const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, 'rgba(2,22,18,0)'); g.addColorStop(0.12, 'rgba(2,22,18,0.74)'); g.addColorStop(0.88, 'rgba(2,22,18,0.74)'); g.addColorStop(1, 'rgba(2,22,18,0)');
  ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(x, y - 3, w, 17); text(t, cx, y - 0.5, 10, '#fbf0d8', 'center'); ctx.globalAlpha = 1;
}
