// Technické intro: a panicking piano mechanism in front of the game, in the colours of a green felt cloth, wood, keys and hammers. Sabriela opens the link from Telegram, whose built-in browser
// has no full screen, so this sends her to Safari, shows how to put the game on the home screen, and lets her in once it is
// really launched from there (that is what an iPhone can tell a page). Preview: ?brana=telegram|safari|plocha|pocitac
'use strict';
const BRANA = { ceka: true };
(() => {
  const Q = new URLSearchParams(location.search), nahled = Q.get('brana');
  if (Q.get('s') && !nahled) { BRANA.ceka = false; return; }

  // ---------- where are we ----------
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const naPlose = navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode: ${m})`).matches);
  const vRamu = window.top !== window;
  // Telegram's iPhone browser signs itself as Safari, but adds this object to every page (BrowserWebContent.swift)
  const telegram = !!(window.TelegramWebviewProxy || window.TelegramWebviewProxyProto);
  const safari = /Version\/[\d.]+.*Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPT\/|GSA\/|DuckDuckGo|Instagram|FBAN|FBAV/.test(ua);
  const kde = nahled || (vRamu || !ios ? 'pocitac' : naPlose ? 'plocha' : telegram ? 'telegram' : safari ? 'safari' : 'cizi');

  // ---------- what we remember; the home screen app has its own storage, so the count travels in the address ----------
  const cti = (k, kam = localStorage) => { try { return kam.getItem(k); } catch (e) { return null; } };
  const pis = (k, v, kam = localStorage) => { try { kam.setItem(k, v); } catch (e) { /* private mode */ } };
  let pokusu = Math.max(+Q.get('p') || 0, +cti('brana-pokusy') || 0);
  const videno = cti('brana-' + kde) === '1', zTelegramu = Q.get('z') === 'telegram';
  const zalozka = kde === 'safari' && Q.has('ikona') && !cti('brana-karta', sessionStorage);     // the icon opened a normal Safari tab
  const znamPocet = Q.has('p');
  const adresa = z => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('p', pokusu); if (z) u.searchParams.set('z', z); else u.searchParams.set('ikona', '1'); return u; };
  const zapisAdresu = () => { if (kde !== 'safari' || nahled) return; pis('brana-karta', '1', sessionStorage); try { history.replaceState(null, '', adresa()); } catch (e) { /* stays as it was */ } };
  zapisAdresu();

  // ---------- page ----------
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const box = el('div'); box.id = 'brana';
  box.innerHTML = '<canvas id="b-pozadi"></canvas><div id="b-obsah"><div id="b-lista"><span>Velmi tvrdohlavé Vánoce</span></div><div id="b-telo"></div></div>';
  document.body.appendChild(box);
  const platno = box.querySelector('#b-pozadi'), p = platno.getContext('2d'), obsah = box.querySelector('#b-obsah'), lista = box.querySelector('#b-lista'), telo = box.querySelector('#b-telo');
  const klid = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rezim = 'start', rezimOd = 0, kolo = 0;            // kolo: a new screen cancels the timers of the previous one
  const prepni = r => { rezim = r; rezimOd = cas; box.className = r; };
  const obrazovka = (cls = '') => { kolo++; telo.className = cls; telo.textContent = ''; obsah.scrollTop = 0; const k = kolo; return ms => new Promise(ok => setTimeout(() => { if (k === kolo) ok(); }, ms)); };
  const otres = () => { box.classList.remove('trese'); void box.offsetWidth; box.classList.add('trese'); };
  const tlacitko = (napis, cls, fn) => { const b = el('button', 'b-tlac ' + cls, napis); b.type = 'button'; b.onclick = fn; return b; };

  // ---------- sound ----------
  let zv = null, uder = 0;            // uder: how hard the hammers have just struck
  const zvuk = () => { if (!BRANA.ceka) return; if (!zv) { try { zv = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } } if (zv.state === 'suspended') zv.resume(); };
  box.addEventListener('pointerdown', zvuk); box.addEventListener('click', zvuk);
  const ton = (f, kdy = 0, delka = 0.08, typ = 'square', hlas = 0.03, f2 = f) => {
    if (!zv || zv.state !== 'running') return;
    const o = zv.createOscillator(), g = zv.createGain(), t = zv.currentTime + kdy;
    o.type = typ; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + delka);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(hlas, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + delka);
    o.connect(g); g.connect(zv.destination); o.start(t); o.stop(t + delka + 0.02);
  };
  const uhoz = (f, kdy = 0, hlas = 0.09, delka = 1.4) => { [[1, 1], [2, 0.42], [3, 0.2], [4.02, 0.1]].forEach(([k, h]) => ton(f * k, kdy, delka / Math.sqrt(k), 'sine', hlas * h)); setTimeout(() => { uder = 1; }, kdy * 1000); };
  const AM = [220, 261.6, 329.6, 440, 523.3, 659.3, 784, 880, 1046.5, 1318.5];             // A minor, like the carol
  let strun = 0;
  const Z = {
    radek: () => uhoz(AM[strun++ % 8], 0, 0.06, 0.9), ok: () => uhoz(AM[strun % 8] * 2, 0, 0.035, 0.6), zle: () => { uhoz(110, 0, 0.1); uhoz(116.5, 0, 0.1); uhoz(155.6, 0.02, 0.07); },
    zapnuti: () => AM.slice(0, 5).forEach((f, i) => uhoz(f / 2, i * 0.07, 0.07, 2)),
    sirena: () => { [55, 58.3, 61.7, 110, 116.5].forEach(f => uhoz(f, 0, 0.14, 2.6)); for (let i = 0; i < 7; i++) { uhoz(i % 2 ? 622.3 : 440, 0.35 + i * 0.32, 0.07, 0.7); uhoz(i % 2 ? 659.3 : 466.2, 0.35 + i * 0.32, 0.05, 0.7); } },
    sken: () => { for (let i = 0; i < 6; i++) uhoz(i % 2 ? 329.6 : 440, i * 0.3, 0.05, 0.4); },
    metr: k => uhoz(110 * Math.pow(2, k / 7), 0, 0.045, 0.35),
    vyhra: () => [0, 2, 3, 4, 5, 7, 9].forEach((i, n) => uhoz(AM[i], n * 0.09, 0.07, 2.4))
  };

  // ---------- Ondra, the technician ----------
  const obraz = new Image(); obraz.src = 'assets/ondra.png';
  const tvar = el('canvas'); tvar.width = 38; tvar.height = 46;
  let vyraz = 'usmev', mluviDo = 0;
  function kresliTvar() {
    if (!obraz.complete || !tvar.isConnected) return;
    const mluvi = cas < mluviDo && Math.floor(cas * 8) % 2, mrka = cas % 3.4 < 0.13, q = tvar.getContext('2d'), v = cas > mluviDo + 1.2 && (vyraz === 'smich' || vyraz === 'pusa') ? 'usmev' : vyraz;      // he opens his eyes again after a laugh or a kiss
    q.imageSmoothingEnabled = false; q.clearRect(0, 0, 38, 46); q.drawImage(obraz, fi((mluvi ? 'talk_' : mrka ? 'blink_' : 'stoji_') + v) * 64 + 13, 8, 38, 46, 0, 0, 38, 46);
  }
  const bublina = el('div', 'b-bublina');
  const ondra = () => { const o = el('div', 'b-ondra'); o.append(tvar, bublina); return o; };
  const rekni = (veta, v = 'usmev') => { vyraz = v; mluviDo = cas + Math.min(3.2, 0.6 + veta.length * 0.035); bublina.textContent = veta; };

  // ---------- small pictures for the steps ----------
  const kresba = r => `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${r.map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`).join('')}</svg>`;
  const Sv = '#f6efdd', Mo = '#f6efdd', De = '#7a4a34', Ze = '#d2563f';
  const OBR = {
    otocit: kresba([[1, 1, 6, 10, '#b0785a'], [2, 2, 4, 7, De], [5, 9, 10, 6, Sv], [6, 10, 7, 4, '#0d4a40'], [14, 11, 1, 2, '#b0785a'], [9, 2, 4, 1, Ze], [12, 3, 1, 4, Ze], [11, 5, 3, 1, Ze], [12, 6, 1, 1, Ze]]),
    sdilet: kresba([[3, 6, 3, 1, Mo], [10, 6, 3, 1, Mo], [3, 6, 1, 9, Mo], [12, 6, 1, 9, Mo], [3, 14, 10, 1, Mo], [7, 1, 2, 10, Mo], [6, 2, 4, 1, Mo], [5, 3, 6, 1, Mo], [7, 3, 2, 1, Mo]]),
    plus: kresba([[2, 2, 12, 1, Sv], [2, 13, 12, 1, Sv], [2, 2, 1, 12, Sv], [13, 2, 1, 12, Sv], [7, 5, 2, 6, Sv], [5, 7, 6, 2, Sv]]),
    prepinac: kresba([[2, 4, 12, 8, '#3f9e6e'], [1, 5, 14, 6, '#3f9e6e'], [9, 5, 5, 6, '#ffffff'], [8, 6, 7, 4, '#ffffff']]),
    vlocka: kresba([[1, 1, 14, 14, '#0d4a40'], [7, 2, 2, 12, Sv], [2, 7, 12, 2, Sv], [4, 4, 2, 2, '#c58a68'], [10, 4, 2, 2, '#c58a68'], [4, 10, 2, 2, '#c58a68'], [10, 10, 2, 2, '#c58a68'], [6, 6, 1, 1, Ze], [9, 6, 1, 1, Ze], [6, 9, 1, 1, Ze], [9, 9, 1, 1, Ze]])
  };
  const vypinac = kresba([[7, 1, 2, 7, 'currentColor'], [4, 3, 2, 2, 'currentColor'], [10, 3, 2, 2, 'currentColor'], [2, 5, 2, 6, 'currentColor'], [12, 5, 2, 6, 'currentColor'], [3, 11, 2, 2, 'currentColor'], [11, 11, 2, 2, 'currentColor'], [5, 13, 6, 2, 'currentColor']]);

  // ---------- texts ----------
  const ZAKLAD = [['Paměť na společné chvíle', 'PLNÁ'], ['Jehličí', 'NAČTENO'], ['Ovladač františka', 'DÝMÁ'], ['Kladívka', 'NALADĚNA'], ['Perníčky', 'POD DOHLEDEM', 'pozor'], ['Nejlepší salát', 'ONDRŮV'], ['Čtení návodů', 'NEPROBÍHÁ', 'zle']];
  const LOG = {
    telegram: ZAKLAD, cizi: ZAKLAD, pocitac: ZAKLAD.slice(0, 6),
    safari: [...(zTelegramu ? [['Útěk z Telegramu', 'POVEDL SE']] : ZAKLAD), ['Safari', 'NALEZENO'], ['Celá obrazovka', 'NEJDE', 'zle'], ['Ikona na ploše', zalozka ? 'PODEZŘELÁ' : 'CHYBÍ', 'zle']],
    plocha: [['Telegram', 'PRYČ'], ['Safari', 'SPLNILO ÚČEL'], ['Ikona na ploše', 'OVĚŘENO'], ['Celá obrazovka', 'OVĚŘENO'], ['Návod', 'PŘEČTEN'], ['Lékař na tvrdohlavost', 'NENALEZEN', 'pozor']]
  };
  const POPLACH = { telegram: ['PŘETEČENÍ TVRDO&shy;HLAVOSTI', 'Odkaz otevřen přímo v Telegramu.'], cizi: ['PŘETEČENÍ TVRDO&shy;HLAVOSTI', 'Tohle vůbec není Safari.'], safari: ['IKONA NENA&shy;LEZENA', 'Bez ikony na ploše se nehraje.'] };
  const ODMITNUTI = {
    ven: [['Nestačí. Znám tě. Safari.', 'neutral'], ['Ne. Ani když se na mě takhle podíváš.', 'usmev'], ['Tlačítko nahoře. To velké. Nejde minout.', 'neutral'], ['Víš, že já vydržím déle než ty? Já jsem program.', 'smich'],
      ['Takhle tvrdohlavá je jen jedna holka na světě. Proto ji miluju. Safari, lásko.', 'pusa'], ['Zkusila jsi to vypnout a zapnout? V Safari?', 'smich'], ['Už jen kousek a vzdám to. Ale nebude to ono.', 'smutek']],
    plocha: [['Klepnout na Hotovo a mít hotovo jsou dvě různé věci, lásko.', 'usmev'], ['Pořád tě vidím v Safari. Návod má pět kroků. Přečetla jsi aspoň jeden?', 'neutral'], ['Přidat na plochu, zavřít Safari a klepnout na ikonu. Teprve pak tě poznám.', 'usmev'],
      ['Víš, že já vydržím déle než ty? Já jsem program.', 'smich'], ['Takhle tvrdohlavá je jen jedna holka na světě. Proto ji miluju. A teď tu ikonu.', 'pusa'], ['Psal jsem ten návod pro tebe celou noc. Tak mu dej šanci.', 'smutek'], ['Už jen kousek a vzdám to. Ale z ikony je to hezčí.', 'smutek']]
  };
  const VZDAVAM = 8;                                      // refused this many times, she gets in anyway: nobody stays locked out of a present
  const pokusy = n => n === 1 ? 'Jeden pokus' : n < 5 ? n + ' pokusy' : n + ' pokusů';
  const pochvala = () => !znamPocet ? ['Ty jsi to vážně udělala podle návodu. Jsem dojatý.', 'smich'] : !pokusu ? ['Napoprvé?! Kdo jsi a co jsi udělala se Sabrielou?', 'prekvapeni']
    : [`${pokusy(pokusu)} mě obejít a stejně jsi tady. Miluju tě, tvrdohlavče.`, 'pusa'];

  // ---------- screens ----------
  let cil = 0;                                           // 0 to 1: how much of the snowflake should be put together
  let preskoc = null, napisZpet = 0, poOtoceni = null;          // poOtoceni: what the current screen does when the phone turns
  const listaTlacitko = b => { if (preskoc) preskoc.remove(); preskoc = b; if (b) lista.append(b); };

  function zacatek() {                                    // the sound needs a tap, so the first launch from the home screen starts with a switch
    prepni('start'); obrazovka('dole'); cil = 0.3;
    const b = el('button', 'b-zapnout', vypinac); b.type = 'button'; b.style.color = 'var(--hlavni)'; b.setAttribute('aria-label', 'Zapnout');
    b.onclick = () => { zvuk(); setTimeout(Z.zapnuti, 60); start(); };
    telo.append(b, el('p', 'b-stitek', 'Klepni a drž se'));
  }

  async function start() {
    prepni('start'); const po = obrazovka('dole'), log = el('div', 'b-log'), dilu = LOG[kde].length; telo.append(log); cil = 0.05; let hotovych = 0;
    if (videno || kde === 'pocitac') listaTlacitko(tlacitko('PŘESKOČIT', 'male', () => { listaTlacitko(null); kde === 'plocha' || kde === 'pocitac' ? (naSirku() ? pust() : povoleno()) : stop(); }));
    await po(500);
    for (const [co, vysledek, cls] of LOG[kde]) {
      const r = el('div', 'b-radek', `<span>${co}</span><i></i><b>...</b>`), b = r.lastChild; log.append(r); Z.radek(); cil = ++hotovych / dilu * 0.92;
      await po(430); b.textContent = vysledek; if (cls) b.className = cls; cls === 'zle' ? (Z.zle(), otres()) : Z.ok(); await po(cls === 'zle' ? 520 : 210);
    }
    if (kde !== 'pocitac' && !(kde === 'safari' && zTelegramu)) {
      const m = el('div', 'b-metr', '<span></span>'), popis = el('div', 'b-radek', '<span>Tvrdohlavost</span><i></i><b>0 %</b>'), pruh = m.querySelector('span'), cislo = popis.lastChild; log.append(popis, m);
      for (let i = 0; i <= 26; i++) {                     // it does not stop at the end of the scale
        const v = i / 26, h = Math.round(999 * v * v); pruh.style.width = `min(${v * v * 330}%, 100vw)`; m.classList.toggle('moc', h >= 100);
        cislo.textContent = h + ' %'; cislo.className = h < 60 ? '' : h < 100 ? 'pozor' : 'zle'; Z.metr(i); if (h > 100 && i % 4 === 0) otres(); await po(75);
      }
      await po(500);
    }
    pis('brana-' + kde, '1');
    POPLACH[kde] ? poplach() : povoleno();
  }

  async function poplach() {
    prepni('poplach'); listaTlacitko(null); cil = 0.55; const po = obrazovka('stred'); Z.sirena(); otres();
    telo.append(el('h1', 'b-nadpis', POPLACH[kde][0]), el('p', 'b-pod', POPLACH[kde][1]));
    await po(900); otres(); await po(2100); stop();
  }

  function stop() {
    prepni('stop'); poOtoceni = null; const po = obrazovka(), ven = kde !== 'safari'; cil = ven ? 0.35 : 0.6;
    telo.append(el('h1', 'b-nadpis', ven ? 'TUDY CESTA NEVEDE' : 'TEĎ IKONA NA PLOCHU'), ondra());
    if (ven) {
      rekni(kde === 'telegram' ? 'Já věděl, že to otevřeš rovnou v Telegramu. Tvrdohlavče můj.' : 'Pěkný pokus, lásko. Ale tohle není Safari.', 'usmev');
      const napoveda = el('p', 'b-text', 'Tady se hra nevejde na celou obrazovku. Otevři ji v Safari, tam ti řeknu, co dál.');
      const a = el('a', 'b-tlac', 'OTEVŘÍT V SAFARI'); a.href = adresa('telegram').href.replace(/^http/, 'x-safari-http');
      a.onclick = async () => { await po(2500); if (document.hidden) return; napoveda.textContent = 'Nic se nestalo? Klepni v Telegramu na ikonu kompasu, ta otevře Safari. Nebo odkaz zkopíruj a vlož ho do Safari.'; if (!kopie.isConnected) a.after(kopie); };
      const kopie = tlacitko('ZKOPÍROVAT ODKAZ', 'druhe', async () => { try { await navigator.clipboard.writeText(adresa('telegram').href); kopie.textContent = 'ZKOPÍROVÁNO'; } catch (e) { prompt('Zkopíruj odkaz:', adresa('telegram').href); } });
      telo.append(napoveda, a);
    } else {
      const ul = el('ol', 'b-kroky');
      [['otocit', 'Otoč telefon <em>na šířku</em>', 'Jinak Safari tlačítko Sdílet schová.'], ['sdilet', 'V liště Safari klepni na <em>Sdílet</em>', 'Čtvereček se šipkou nahoru.'], ['plus', 'Sjeď níž a vyber <em>Přidat na plochu</em>', 'Nevidíš ji? Rozbal další možnosti.'],
        ['prepinac', 'Přepínač <em>webové aplikace</em> nech zapnutý a dej <em>Přidat</em>', 'Chybí přepínač? Nevadí, dej Přidat.'], ['vlocka', 'Zavři Safari a klepni na <em>vločku na ploše</em>', 'Teprve tam tě hra pozná.']]
        .forEach(([k, t, m]) => ul.append(el('li', '', `${OBR[k]}<div>${t}<small>${m}</small></div>`)));
      telo.classList.add('navod'); telo.append(ul);
      // the first step is really checked: Safari shows Share only in landscape, so the other steps wait for it
      const stav = ul.firstChild.querySelector('small'); let bylo = null;
      poOtoceni = () => {
        const ok = naSirku(); if (ok === bylo) return;
        const poprve = bylo === null; bylo = ok; cil = ok ? 0.85 : 0.6; telo.classList.toggle('navysku', !ok); obsah.scrollTop = 0;
        stav.textContent = ok ? 'OVĚŘENO. Tohle ti jde.' : 'Jinak Safari tlačítko Sdílet schová.';
        if (ok) { if (!poprve) { Z.vyhra(); jiskry(50); } rekni(zalozka ? 'Ikonu máš, ale otevřela se jen jako záložka. Smaž ji a přidej znovu, přepínač ve 4. kroku nech zapnutý.' : poprve ? 'Telefon na šířku, vida! Teď ještě čtyři kroky. A čti je, prosím.' : 'Vidíš, jak ti to jde! Teď ještě čtyři kroky. A čti je, prosím.', 'usmev'); }
        else rekni(poprve ? 'Krok jedna, lásko: otoč telefon na šířku. Zbytek ti ukážu až potom, stejně bys to nečetla.' : 'Zase zpátky na šířku. Tlačítko Sdílet se ti teď schovalo.', 'neutral');
      };
      poOtoceni();
      po(8000).then(() => { if (!naSirku()) stav.textContent = 'Neotáčí se? Stáhni prstem z pravého horního rohu a vypni zámek otáčení.'; });
    }
    telo.append(tlacitko(ven ? 'MNĚ TO STAČÍ TADY' : 'HOTOVO, PŘESKOČIT', 'druhe', overit));
  }

  async function overit() {                               // pretends to look around, then says what it knew all along
    const vedle = telo.querySelector('.b-ondra'), zpet = [...telo.querySelectorAll('button')].pop(), napis = kde !== 'safari' ? 'MNĚ TO STAČÍ TADY' : 'HOTOVO, PŘESKOČIT', k = kolo, ven = kde !== 'safari';
    zpet.disabled = true; clearTimeout(napisZpet); obsah.scrollTo({ top: 0, behavior: 'smooth' }); Z.sken(); prepni('stop'); sken = cas; rekni('Moment, ověřuju...', 'neutral');
    for (const t of ['HLEDÁM IKONU', 'PTÁM SE JEŽÍŠKA', 'VOLÁM ONDROVI']) { zpet.textContent = t + '...'; await new Promise(r => setTimeout(r, 650)); if (k !== kolo) return; }
    pokusu++; pis('brana-pokusy', pokusu); zapisAdresu(); Z.zle(); otres(); sken = -9;
    const a = telo.querySelector('a.b-tlac'); if (a) a.href = adresa('telegram').href.replace(/^http/, 'x-safari-http');
    const vety = ODMITNUTI[ven ? 'ven' : 'plocha'];
    if (pokusu >= VZDAVAM) {
      rekni(`Dobře. ${pokusy(pokusu)}. Vyhrála jsi, tvrdohlavče. Jako vždycky.`, 'smich'); zpet.textContent = ven ? 'PUSTIT MĚ I TAK' : 'PUSTIT MĚ BEZ IKONY'; zpet.onclick = () => naSirku() ? pust() : povoleno();
    } else { const [t, v] = !ven && !naSirku() ? ['Nejdřív otoč telefon na šířku. To je krok jedna. Jedna, lásko.', 'neutral'] : vety[(pokusu - 1) % vety.length]; rekni(t, v); zpet.textContent = pokusu === 1 ? 'ZAMÍTNUTO. ZKUSIT ZNOVU' : `ZAMÍTNUTO ${pokusu}×`; napisZpet = setTimeout(() => { if (k === kolo) zpet.textContent = napis; }, 2600); }
    zpet.disabled = false; vedle.scrollIntoView({ block: 'nearest' });
  }

  const naSirku = () => innerWidth > innerHeight;
  async function povoleno() {
    prepni('hotovo'); listaTlacitko(null); cil = 1; const po = obrazovka('dole'), prvni = kde === 'plocha' && !videno; Z.vyhra(); otres(); jiskry(90);
    telo.append(el('h1', 'b-nadpis', kde === 'plocha' ? 'PŘÍSTUP POVOLEN' : 'TAK POJĎ'), ondra());
    rekni(...(kde === 'plocha' ? (prvni ? pochvala() : ['Zase ty? To jsem rád.', 'usmev']) : kde === 'pocitac' ? ['Na počítači tě plochou trápit nebudu. Užij si to, lásko.', 'usmev'] : ['Ikonu si přidej aspoň příště. Prosím.', 'usmev']));
    const rada = el('p', 'b-text', 'Vypni tichý režim, přidej zvuk a udělej si tmu.'), b = tlacitko('', '', () => pust());
    telo.append(rada, b);
    poOtoceni = () => { const ok = naSirku(); b.disabled = !ok; b.textContent = ok ? 'SPUSTIT VÁNOCE' : 'TEĎ OTOČ TELEFON'; }; poOtoceni();
    await po(7000); if (!naSirku()) rada.textContent = 'Neotáčí se? Stáhni prstem z pravého horního rohu a vypni zámek otáčení.';
  }

  function pust() {
    if (!BRANA.ceka) return;
    poOtoceni = null; kolo++; Z.vyhra(); startAudio();    // inside the tap, so the music may play
    if (kde === 'pocitac' && !vRamu && navigator.maxTouchPoints && box.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
    box.classList.add('pryc'); BRANA.ceka = false;
    setTimeout(() => { box.remove(); if (zv) zv.close(); }, 700);
  }

  // ---------- background: green cloth and a snowflake put together from the insides of a piano ----------
  let cas = 0, minule = 0, W = 0, H = 0, sken = -9, sirka = 0, vyska = 0, latka = null, stav = 0, otoceni = 0, rozlet = 0;
  const jisk = [], TAU = Math.PI * 2;
  const jiskry = n => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 20 + Math.random() * 100; jisk.push({ x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, z: 0.9 + Math.random() * 1.6, c: ['#f6efdd', '#f6efdd', '#d2563f', '#4fae7e', '#c58a68'][i % 5] }); } };
  const vlocky = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), v: 0.02 + Math.random() * 0.05, f: Math.random() * TAU, s: Math.random() < 0.25 ? 2 : 1 }));
  const vl = document.createElement('canvas'), v = vl.getContext('2d', { willReadFrequently: true });

  function rozmer() {                                     // the phone may report its new size late, so the loop below checks it in every frame
    sirka = innerWidth; vyska = innerHeight; W = platno.width = Math.max(1, Math.ceil(sirka / 2)); H = platno.height = Math.max(1, Math.ceil(vyska / 2)); latka = null;
    if (poOtoceni) poOtoceni();
  }

  // the parts, in units where the snowflake has the radius 100; each stands on its arm: r from the middle, a sideways angle, o turn of the part itself
  const DILY = [], RAMEN = 6;
  const dil = (typ, r, a, o, d, barva) => DILY.push({ typ, r, a, o, d, barva, f: DILY.length * 2.4 });
  for (let i = 0; i < 12; i++) dil('kladivko', 12, i / 12 * TAU, 0, 11, i % 2);
  for (let i = 0; i < RAMEN; i++) dil('klavesa', 25, i / RAMEN * TAU, 0, 34);
  for (let i = 0; i < RAMEN; i++) for (const s of [-1, 1]) dil('kladivko', 29, (i + 0.5) / RAMEN * TAU + s * 0.17, s * 0.24, 13, s > 0 ? 1 : 0);
  for (let i = 0; i < RAMEN; i++) for (const s of [-1, 1]) dil('tycka', 57, i / RAMEN * TAU + s * 0.07, s * 0.94, 31);
  for (let i = 0; i < RAMEN; i++) dil('kladivko', 47, (i + 0.5) / RAMEN * TAU, 0, 12, i % 2);
  for (let i = 0; i < RAMEN; i++) dil('paka', 60, i / RAMEN * TAU, 0, 40);
  for (let i = 0; i < RAMEN; i++) for (const s of [-1, 1]) dil('kladivko', 73, i / RAMEN * TAU + s * 0.07, s * 0.75, 11, s > 0 ? 0 : 1);
  const Dr = ['#c98a68', '#a4664a', '#7c4733', '#4e2a20'], Pl = ['#fbf4e2', '#e2d3b4', '#b9a27e'], JADRO = ['#c8402f', '#2f8a5e'];

  function kresliDil(t, d, barva) {                       // drawn along -y, from the middle outwards
    const o = (c, x, y, w, h) => { v.fillStyle = c; v.fillRect(x, y, w, h); };
    if (t === 'klavesa') { o('#fffdf6', -3.6, -d, 5.6, d); o('#cfc6b4', 1.1, -d, 0.9, d); o('#b8ae9c', -3.6, -1, 5.6, 1); o('#090b0d', 2.2, -d, 4.2, d * 0.74); o('#5a626c', 3, -d + 1, 1.1, d * 0.66); }
    else if (t === 'paka') for (const s of [-1, 1]) {      // a bent double lever with brass screws
      v.lineCap = 'butt'; v.lineJoin = 'miter'; const x = s * 2;
      for (const [c, w, p0] of [[Dr[3], 3.4, 0.5], [Dr[1], 2.4, 0], [Dr[0], 0.9, -0.6]]) { v.strokeStyle = c; v.lineWidth = w; v.beginPath(); v.moveTo(x + p0, 0); v.lineTo(x + p0, -d * 0.3); v.lineTo(x + p0 + 3.2, -d * 0.55); v.lineTo(x + p0 + 3.2, -d); v.stroke(); }
      o(Dr[3], x + 1.6, -d - 1.4, 3.2, 3.4); o('#ead9a0', x + 2.6, -d * 0.76, 1.3, 1.3); o('#ead9a0', x - 0.6, -d * 0.17, 1.3, 1.3);
    }
    else if (t === 'tycka') { o(Dr[3], -0.9, -d, 2.4, d); o(Dr[0], -0.9, -d, 1.4, d); o(Dr[2], -1.7, -d * 0.24, 3.4, 4); o(Pl[2], -2, -d - 1.6, 4.4, 3.6); o(Pl[0], -2, -d - 1.6, 3.4, 2.6); }
    else {                                                // a hammer: a wooden shank and a felt drop with a coloured core
      o(Dr[3], -0.6, -d, 1.9, d); o(Dr[1], -0.6, -d, 1.2, d);
      const kapka = (c, k, dx = 0) => { v.fillStyle = c; v.beginPath(); v.moveTo(dx, -d + 4 * k); v.bezierCurveTo(dx + 6 * k, -d - 2 * k, dx + 5 * k, -d - 9.5 * k, dx, -d - 9.5 * k); v.bezierCurveTo(dx - 5 * k, -d - 9.5 * k, dx - 6 * k, -d - 2 * k, dx, -d + 4 * k); v.fill(); };
      kapka(Pl[2], 1.06, 0.6); kapka(Pl[1], 1); kapka(Pl[0], 0.86, -0.4); v.fillStyle = JADRO[barva]; v.beginPath(); v.ellipse(0, -d - 1.8, 1.25, 3.3, 0, 0, TAU); v.fill(); o(Dr[2], -0.7, -d, 1.4, 4);
    }
  }
  const lehce = q => { const u = q - 1; return 1 + 2.2 * u * u * u + 1.2 * u * u; };     // lands with a small overshoot
  function kresliVlocku(R) {
    const n = Math.ceil(R * 2.9), poplach = rezim === 'poplach'; if (vl.width !== n) vl.width = vl.height = n;
    v.setTransform(1, 0, 0, 1, 0, 0); v.clearRect(0, 0, n, n); const m = R / 100;
    DILY.forEach((D, i) => {
      const q = Math.min(1, Math.max(0, stav * (DILY.length + 7) - i) / 7); if (q <= 0) return;
      const e = lehce(q), dal = (1 - e) * 75 + rozlet * (14 + 22 * Math.abs(Math.sin(D.f))), chvej = klid ? 0 : rozlet * Math.sin(cas * 31 + D.f) * 0.18;
      const tuk = D.typ === 'kladivko' ? -uder * 3.5 * (0.5 + 0.5 * Math.sin(D.f * 3)) : 0;
      v.setTransform(m, 0, 0, m, n / 2, n / 2); v.rotate(D.a + otoceni + (1 - e) * 1.3 + chvej * 0.4); v.translate(0, -D.r - dal + tuk); v.rotate(D.o + (1 - e) * 4 + rozlet * Math.sin(D.f) * 1.4 + chvej); v.globalAlpha = Math.min(1, q * 2.5);
      kresliDil(D.typ, D.d, D.barva);
    });
    v.globalAlpha = 1; v.setTransform(m, 0, 0, m, n / 2, n / 2);
    if (stav > 0.04) { v.fillStyle = Dr[3]; v.beginPath(); v.arc(0, 0, 10, 0, TAU); v.fill(); for (let i = 0; i < 7; i++) { const a = i / 6 * TAU + otoceni, r = i < 6 ? 6 : 0; for (const [c, w, k] of [['#8f8260', 2.6, 0], ['#efe2b4', 1.7, -0.4]]) { v.fillStyle = c; v.beginPath(); v.arc(Math.cos(a) * r + k, Math.sin(a) * r + k, w, 0, TAU); v.fill(); } } }
    const d = v.getImageData(0, 0, n, n), b = d.data;     // hard edges and fewer shades: it stays pixel art while it turns
    for (let i = 0; i < b.length; i += 4) { if (b[i + 3] < 118) { b[i + 3] = 0; continue; } b[i + 3] = 255; if (poplach) { b[i + 1] *= 0.84; b[i + 2] *= 0.7; } b[i] = b[i] + 9 - (b[i] + 9) % 18; b[i + 1] = b[i + 1] + 9 - (b[i + 1] + 9) % 18; b[i + 2] = b[i + 2] + 9 - (b[i + 2] + 9) % 18; }
    v.putImageData(d, 0, 0);
  }
  function kresliLatku() {                                // cloth with a fine weave, a little lighter in the middle
    const q = document.createElement('canvas').getContext('2d'); q.canvas.width = W; q.canvas.height = H; const d = q.createImageData(W, H), b = d.data, cervena = rezim === 'poplach';
    const [A, B] = cervena ? [[122, 24, 26], [58, 8, 14]] : [[2, 72, 62], [0, 36, 32]];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const r = Math.min(1, Math.hypot((x - W / 2) / W, (y - H * 0.42) / H) * 1.35), k = Math.round((r + ((x + y * 2) % 4) * 0.012) * 14) / 14, t = ((x * 7 + y * 13) % 11 === 0 ? 3 : 0) - ((x * 5 + y * 3) % 7 === 0 ? 2 : 0);
      for (let c = 0; c < 3; c++) b[i + c] = A[c] + (B[c] - A[c]) * k + t; b[i + 3] = 255;
    }
    q.putImageData(d, 0, 0); latka = q.canvas; latka.rezim = cervena;
  }
  const STIN = document.createElement('canvas');
  function pozadi(dt) {
    const tempo = klid ? 0.3 : 1, poplach = rezim === 'poplach', lezi = W > H;
    if (!latka || latka.rezim !== poplach) kresliLatku();
    stav += (cil - stav) * Math.min(1, dt * (cil < stav ? 5 : 2.6)); rozlet += ((poplach ? 1 : 0) - rozlet) * Math.min(1, dt * (poplach ? 14 : 3)); uder *= Math.exp(-dt * 9);
    otoceni += dt * tempo * (poplach ? 2.4 : 0.1 + (rezim === 'start' ? 0.12 : 0));
    p.globalAlpha = 1; p.globalCompositeOperation = 'source-over'; p.drawImage(latka, 0, 0);
    // soft snow
    p.fillStyle = '#f6efdd'; for (const s of vlocky) { s.y += s.v * dt * tempo * (poplach ? 9 : 1); if (s.y > 1.02) s.y = -0.02; p.globalAlpha = s.s > 1 ? 0.4 : 0.22; p.fillRect(Math.round((s.x + Math.sin(cas * 0.5 + s.f) * 0.012) * W), Math.round(s.y * H), s.s, s.s); }
    // where the snowflake lies: above the text upright, beside it on its side, half under the edge while she reads
    let R, x, y, sila = 1;
    if (poplach) { R = Math.max(W, H) * 0.4; x = W / 2; y = H / 2; sila = 0.6; }
    else if (rezim === 'stop') { R = lezi ? H * 0.62 : W * 0.62; x = lezi ? W * 0.17 : W / 2; y = lezi ? H * 1.02 : H * 1.0; sila = 0.55; }
    else if (lezi) { R = Math.min(H * 0.47, W * 0.23); x = W * 0.25; y = H / 2; }
    else { const volno = (telo.firstElementChild ? telo.firstElementChild.getBoundingClientRect().top : vyska / 2) / 2 - 24; R = Math.max(30, Math.min(W * 0.46, volno / 2)); x = W / 2; y = 22 + Math.max(R, volno / 2); }
    R = Math.round(R); x = Math.round(x); y = Math.round(y); kresliVlocku(R); const n = vl.width;
    if (STIN.width !== n) STIN.width = STIN.height = n; const z = STIN.getContext('2d'); z.globalCompositeOperation = 'copy'; z.drawImage(vl, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = poplach ? '#240408' : '#001a17'; z.fillRect(0, 0, n, n);
    p.globalAlpha = 0.5 * sila; p.drawImage(STIN, x - n / 2 + 3 | 0, y - n / 2 + 4 | 0); p.globalAlpha = 0.25 * sila; p.drawImage(STIN, x - n / 2 + 5 | 0, y - n / 2 + 7 | 0); p.globalAlpha = sila; p.drawImage(vl, x - n / 2 | 0, y - n / 2 | 0); p.globalAlpha = 1;
    // the keyboard runs through when it panics
    if (poplach) for (const y0 of [H * 0.12 | 0, H * 0.82 | 0]) {
      const nahore = y0 < H / 2, o = Math.round(cas * 46 * tempo) % 77; p.fillStyle = '#1a0608'; p.fillRect(0, y0 - 1, W, 27);
      for (let i = -1; i < W / 77 + 2; i++) { const x0 = i * 77 + (nahore ? o : -o); for (let k = 0; k < 7; k++) { p.fillStyle = '#f6efdd'; p.fillRect(x0 + k * 11, y0, 10, 25); p.fillStyle = '#cbbfa6'; p.fillRect(x0 + k * 11, y0 + 22, 10, 3); } p.fillStyle = '#12100f'; for (const k of [0, 1, 3, 4, 5]) p.fillRect(x0 + k * 11 + 7, y0, 7, 15); }
    }
    // the beam that looks for the icon, and sparks
    const s = cas - sken; if (s < 2) { const ys = Math.round((0.5 - 0.5 * Math.cos(s * 4.8)) * H); p.fillStyle = 'rgba(246,239,221,0.8)'; p.fillRect(0, ys, W, 1); p.fillStyle = 'rgba(246,239,221,0.1)'; p.fillRect(0, ys - 10, W, 21); }
    for (let i = jisk.length; i--;) { const j = jisk[i]; j.z -= dt; if (j.z <= 0) { jisk.splice(i, 1); continue; } j.vy += 40 * dt; j.x += j.vx * dt; j.y += j.vy * dt; p.globalAlpha = Math.min(1, j.z); p.fillStyle = j.c; p.fillRect(Math.round(x + j.x), Math.round(y + j.y), 2, 1 + i % 2); }
    p.globalAlpha = 1; if (rezim === 'hotovo' && !klid && Math.random() < dt * 7) jiskry(1);
  }
  (function krok(ts) {
    if (!box.isConnected) return;
    if (sirka !== innerWidth || vyska !== innerHeight) rozmer();
    const dt = Math.min(0.05, Math.max(0, (ts - minule) / 1000 || 0)); minule = ts; cas += dt; pozadi(dt); kresliTvar(); requestAnimationFrame(krok);
  })(0);

  kde === 'plocha' && !videno ? zacatek() : start();
})();
