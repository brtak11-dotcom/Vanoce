// Klavírní mechanika a zelené plátno: the look shared by the technical intro (brana.js) and the opening texts of the game.
'use strict';
const KLAVIR = (() => {
  const TAU = Math.PI * 2;
  const DREVO = ['#c98a68', '#a4664a', '#7c4733', '#4e2a20'], PLST = ['#fbf4e2', '#e2d3b4', '#b9a27e'], JADRO = ['#c8402f', '#2f8a5e'];

  function dil(v, t, d, barva = 0) {                      // drawn along -y, d long
    const o = (c, x, y, w, h) => { v.fillStyle = c; v.fillRect(x, y, w, h); };
    if (t === 'klavesa') { o('#fffdf6', -3.6, -d, 5.6, d); o('#cfc6b4', 1.1, -d, 0.9, d); o('#b8ae9c', -3.6, -1, 5.6, 1); o('#090b0d', 2.2, -d, 4.2, d * 0.74); o('#5a626c', 3, -d + 1, 1.1, d * 0.66); }
    else if (t === 'paka') for (const s of [-1, 1]) {      // a bent double lever with brass screws
      v.lineCap = 'butt'; v.lineJoin = 'miter'; const x = s * 2;
      for (const [c, w, p0] of [[DREVO[3], 3.4, 0.5], [DREVO[1], 2.4, 0], [DREVO[0], 0.9, -0.6]]) { v.strokeStyle = c; v.lineWidth = w; v.beginPath(); v.moveTo(x + p0, 0); v.lineTo(x + p0, -d * 0.3); v.lineTo(x + p0 + 3.2, -d * 0.55); v.lineTo(x + p0 + 3.2, -d); v.stroke(); }
      o(DREVO[3], x + 1.6, -d - 1.4, 3.2, 3.4); o('#ead9a0', x + 2.6, -d * 0.76, 1.3, 1.3); o('#ead9a0', x - 0.6, -d * 0.17, 1.3, 1.3);
    }
    else if (t === 'tycka') { o(DREVO[3], -0.9, -d, 2.4, d); o(DREVO[0], -0.9, -d, 1.4, d); o(DREVO[2], -1.7, -d * 0.24, 3.4, 4); o(PLST[2], -2, -d - 1.6, 4.4, 3.6); o(PLST[0], -2, -d - 1.6, 3.4, 2.6); }
    else {                                                // a hammer: a wooden shank and a felt drop with a coloured core
      o(DREVO[3], -0.6, -d, 1.9, d); o(DREVO[1], -0.6, -d, 1.2, d);
      const kapka = (c, k, dx = 0) => { v.fillStyle = c; v.beginPath(); v.moveTo(dx, -d + 4 * k); v.bezierCurveTo(dx + 6 * k, -d - 2 * k, dx + 5 * k, -d - 9.5 * k, dx, -d - 9.5 * k); v.bezierCurveTo(dx - 5 * k, -d - 9.5 * k, dx - 6 * k, -d - 2 * k, dx, -d + 4 * k); v.fill(); };
      kapka(PLST[2], 1.06, 0.6); kapka(PLST[1], 1); kapka(PLST[0], 0.86, -0.4); v.fillStyle = JADRO[barva]; v.beginPath(); v.ellipse(0, -d - 1.8, 1.25, 3.3, 0, 0, TAU); v.fill(); o(DREVO[2], -0.7, -d, 1.4, 4);
    }
  }
  function pixely(v, cervena = false) {                   // hard edges and fewer shades: it stays pixel art while it turns
    const n = v.canvas, d = v.getImageData(0, 0, n.width, n.height), b = d.data, stupen = x => x + 9 - (x + 9) % 18;
    for (let i = 0; i < b.length; i += 4) {
      if (b[i + 3] === 0) continue;
      if (b[i + 3] < 118) { b[i + 3] = 0; continue; }
      if (cervena) { b[i + 1] *= 0.84; b[i + 2] *= 0.7; }
      b[i] = stupen(b[i]); b[i + 1] = stupen(b[i + 1]); b[i + 2] = stupen(b[i + 2]); b[i + 3] = 255;
    }
    v.putImageData(d, 0, 0);
  }
  function latka(W, H, cervena = false) {                 // cloth with a fine weave, a little lighter in the middle
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.cervena = cervena;
    const q = c.getContext('2d'), d = q.createImageData(W, H), b = d.data, [A, B] = cervena ? [[122, 24, 26], [58, 8, 14]] : [[2, 72, 62], [0, 36, 32]];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const r = Math.min(1, Math.hypot((x - W / 2) / W, (y - H * 0.42) / H) * 1.35), k = Math.round((r + ((x + y * 2) % 4) * 0.012) * 14) / 14, t = ((x * 7 + y * 13) % 11 === 0 ? 3 : 0) - ((x * 5 + y * 3) % 7 === 0 ? 2 : 0);
      for (let j = 0; j < 3; j++) b[i + j] = A[j] + (B[j] - A[j]) * k + t; b[i + 3] = 255;
    }
    q.putImageData(d, 0, 0); return c;
  }
  return { dil, pixely, latka, DREVO };
})();
