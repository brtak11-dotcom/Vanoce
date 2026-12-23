// Ikona na plochu (assets/ikona.png): hotová vločka z technického intra, vyfocená ze hry a zmenšená na její skutečné pixely.
// node src/ikona.js http://localhost:8123/ a potřebuje playwright
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 780, height: 360 } });
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(process.argv[2] + 'index.html?brana=pocitac');
  await p.waitForFunction(() => document.querySelector('#brana').className.includes('hotovo'), null, { timeout: 30000 });
  await p.waitForTimeout(3500);
  const url = await p.evaluate(() => { const z = document.getElementById('b-pozadi'), c = document.createElement('canvas'), n = 180; c.width = c.height = 180; const q = c.getContext('2d'); q.imageSmoothingEnabled = false; q.drawImage(z, Math.round(z.width * 0.25 - n / 2), Math.round(z.height / 2 - n / 2), n, n, 0, 0, 180, 180); return c.toDataURL(); });
  require('fs').writeFileSync(require('path').join(__dirname, '..', 'assets', 'ikona.png'), Buffer.from(url.split(',')[1], 'base64'));
  await b.close();
})();
