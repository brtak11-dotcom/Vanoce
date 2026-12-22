// Technické intro: a panicking computer in front of the game. Sabriela opens the link from Telegram, whose built-in browser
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
  box.innerHTML = '<canvas id="b-pozadi"></canvas><div id="b-radky"></div><div id="b-obsah"><div id="b-lista"><span>VÁNOCE OS 24.12</span></div><div id="b-telo"></div></div>';
  document.body.appendChild(box);
  const platno = box.querySelector('#b-pozadi'), p = platno.getContext('2d'), obsah = box.querySelector('#b-obsah'), lista = box.querySelector('#b-lista'), telo = box.querySelector('#b-telo');
  const klid = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rezim = 'start', rezimOd = 0, kolo = 0;            // kolo: a new screen cancels the timers of the previous one
  const prepni = r => { rezim = r; rezimOd = cas; box.className = r; };
  const obrazovka = (cls = '') => { kolo++; telo.className = cls; telo.textContent = ''; obsah.scrollTop = 0; const k = kolo; return ms => new Promise(ok => setTimeout(() => { if (k === kolo) ok(); }, ms)); };
  const otres = () => { box.classList.remove('trese'); void box.offsetWidth; box.classList.add('trese'); };
  const tlacitko = (napis, cls, fn) => { const b = el('button', 'b-tlac ' + cls, napis); b.type = 'button'; b.onclick = fn; return b; };

  // ---------- sound ----------
  let zv = null;
  const zvuk = () => { if (!BRANA.ceka) return; if (!zv) { try { zv = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; } } if (zv.state === 'suspended') zv.resume(); };
  box.addEventListener('pointerdown', zvuk); box.addEventListener('click', zvuk);
  const ton = (f, kdy = 0, delka = 0.08, typ = 'square', hlas = 0.03, f2 = f) => {
    if (!zv || zv.state !== 'running') return;
    const o = zv.createOscillator(), g = zv.createGain(), t = zv.currentTime + kdy;
    o.type = typ; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + delka);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(hlas, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + delka);
    o.connect(g); g.connect(zv.destination); o.start(t); o.stop(t + delka + 0.02);
  };
  const Z = {
    radek: () => ton(520, 0, 0.05, 'triangle', 0.05), ok: () => ton(880, 0, 0.09, 'triangle', 0.05), zle: () => { ton(196, 0, 0.16, 'square', 0.035); ton(147, 0.12, 0.2, 'square', 0.035); },
    zapnuti: () => { ton(50, 0, 0.7, 'sawtooth', 0.05, 420); ton(1320, 0.6, 0.5, 'sine', 0.05); },
    sirena: () => { for (let i = 0; i < 3; i++) { ton(440, i * 0.8, 0.4, 'sawtooth', 0.035, 760); ton(760, i * 0.8 + 0.4, 0.4, 'sawtooth', 0.035, 440); } ton(70, 0, 0.6, 'sine', 0.25, 32); },
    sken: () => { for (let i = 0; i < 6; i++) ton(300 + i * 90, i * 0.3, 0.12, 'sine', 0.05); },
    vyhra: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => ton(f, i * 0.09, 0.7, 'triangle', 0.07))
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
  const Sv = '#e9eefc', Mo = '#4aa0ff', De = '#26304a', Ze = '#4ad67a', Fi = '#8a50b6', Zl = '#ffd76a';
  const OBR = {
    otocit: kresba([[1, 1, 6, 10, De], [2, 2, 4, 7, Mo], [3, 10, 2, 1, Sv], [5, 9, 10, 6, Sv], [6, 10, 7, 4, Zl], [14, 11, 1, 2, De], [9, 2, 4, 1, Ze], [12, 3, 1, 4, Ze], [11, 5, 3, 1, Ze], [12, 6, 1, 1, Ze]]),
    sdilet: kresba([[3, 6, 3, 1, Mo], [10, 6, 3, 1, Mo], [3, 6, 1, 9, Mo], [12, 6, 1, 9, Mo], [3, 14, 10, 1, Mo], [7, 1, 2, 10, Mo], [6, 2, 4, 1, Mo], [5, 3, 6, 1, Mo], [7, 3, 2, 1, Mo]]),
    plus: kresba([[2, 2, 12, 1, Sv], [2, 13, 12, 1, Sv], [2, 2, 1, 12, Sv], [13, 2, 1, 12, Sv], [7, 5, 2, 6, Sv], [5, 7, 6, 2, Sv]]),
    prepinac: kresba([[2, 4, 12, 8, Ze], [1, 5, 14, 6, Ze], [9, 5, 5, 6, '#ffffff'], [8, 6, 7, 4, '#ffffff']]),
    darek: kresba([[1, 2, 14, 12, '#1c1836'], [2, 1, 12, 14, '#1c1836'], [4, 8, 8, 6, Fi], [3, 6, 10, 2, '#b478d6'], [7, 6, 2, 8, Zl], [7, 2, 2, 3, Zl], [6, 3, 4, 1, Zl]])
  };
  const vypinac = kresba([[7, 1, 2, 7, 'currentColor'], [4, 3, 2, 2, 'currentColor'], [10, 3, 2, 2, 'currentColor'], [2, 5, 2, 6, 'currentColor'], [12, 5, 2, 6, 'currentColor'], [3, 11, 2, 2, 'currentColor'], [11, 11, 2, 2, 'currentColor'], [5, 13, 6, 2, 'currentColor']]);

  // ---------- texts ----------
  const ZAKLAD = [['Paměť na společné chvíle', 'PLNÁ'], ['Jehličí', 'NAČTENO'], ['Ovladač františka', 'DÝMÁ'], ['Perníčky', 'POD DOHLEDEM', 'pozor'], ['Nejlepší salát', 'ONDRŮV'], ['Čtení návodů', 'NEPROBÍHÁ', 'zle']];
  const LOG = {
    telegram: ZAKLAD, cizi: ZAKLAD, pocitac: ZAKLAD.slice(0, 5),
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
  let preskoc = null, napisZpet = 0, poOtoceni = null;          // poOtoceni: what the current screen does when the phone turns
  const listaTlacitko = b => { if (preskoc) preskoc.remove(); preskoc = b; if (b) lista.append(b); };

  function zacatek() {                                    // the sound needs a tap, so the first launch from the home screen starts with a switch
    prepni('start'); obrazovka('stred');
    const b = el('button', 'b-zapnout', vypinac); b.type = 'button'; b.style.color = 'var(--hlavni)'; b.setAttribute('aria-label', 'Zapnout');
    b.onclick = () => { zvuk(); setTimeout(Z.zapnuti, 60); start(); };
    telo.append(b, el('p', 'b-stitek', 'KLEPNI A DRŽ SE'));
  }

  async function start() {
    prepni('start'); const po = obrazovka('dole'), log = el('div', 'b-log'); telo.append(log);
    if (videno || kde === 'pocitac') listaTlacitko(tlacitko('PŘESKOČIT', 'male', () => { listaTlacitko(null); kde === 'plocha' || kde === 'pocitac' ? (naSirku() ? pust() : povoleno()) : stop(); }));
    await po(500);
    for (const [co, vysledek, cls] of LOG[kde]) {
      const r = el('div', 'b-radek', `<span>${co}</span><i></i><b>...</b>`), b = r.lastChild; log.append(r); Z.radek();
      await po(430); b.textContent = vysledek; if (cls) b.className = cls; cls === 'zle' ? (Z.zle(), otres()) : Z.ok(); await po(cls === 'zle' ? 520 : 210);
    }
    if (kde !== 'pocitac' && !(kde === 'safari' && zTelegramu)) {
      const m = el('div', 'b-metr', '<div><span></span></div>'), popis = el('div', 'b-radek', '<span>Tvrdohlavost</span><i></i><b>0 %</b>'), pruh = m.querySelector('span'), cislo = popis.lastChild; log.append(popis, m);
      for (let i = 0; i <= 26; i++) {                     // it does not stop at the end of the scale
        const v = i / 26, h = Math.round(999 * v * v); pruh.style.width = `min(${v * v * 330}%, 100vw)`; pruh.style.setProperty('--c', h < 60 ? '#7dffb0' : h < 100 ? '#ffc65a' : '#ff5a44');
        cislo.textContent = h + ' %'; cislo.className = h < 60 ? '' : h < 100 ? 'pozor' : 'zle'; ton(160 + h * 0.9, 0, 0.05, 'square', 0.018); if (h > 100 && i % 4 === 0) otres(); await po(75);
      }
      await po(500);
    }
    pis('brana-' + kde, '1');
    POPLACH[kde] ? poplach() : povoleno();
  }

  async function poplach() {
    prepni('poplach'); listaTlacitko(null); const po = obrazovka('stred'); Z.sirena(); otres();
    telo.append(el('h1', 'b-nadpis', POPLACH[kde][0]), el('p', 'b-pod', POPLACH[kde][1]));
    await po(900); otres(); await po(2100); stop();
  }

  function stop() {
    prepni('stop'); poOtoceni = null; const po = obrazovka(), ven = kde !== 'safari'; box.classList.add('stop');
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
        ['prepinac', 'Přepínač <em>webové aplikace</em> nech zapnutý a dej <em>Přidat</em>', 'Chybí přepínač? Nevadí, dej Přidat.'], ['darek', 'Zavři Safari a klepni na <em>dárek na ploše</em>', 'Teprve tam tě hra pozná.']]
        .forEach(([k, t, m]) => ul.append(el('li', '', `${OBR[k]}<div>${t}<small>${m}</small></div>`)));
      telo.classList.add('navod'); telo.append(ul);
      // the first step is really checked: Safari shows Share only in landscape, so the other steps wait for it
      const stav = ul.firstChild.querySelector('small'); let bylo = null;
      poOtoceni = () => {
        const ok = naSirku(); if (ok === bylo) return;
        const poprve = bylo === null; bylo = ok; telo.classList.toggle('navysku', !ok); obsah.scrollTop = 0;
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
  addEventListener('resize', () => { if (poOtoceni) poOtoceni(); });
  async function povoleno() {
    prepni('hotovo'); listaTlacitko(null); const po = obrazovka('stred'), prvni = kde === 'plocha' && !videno; Z.vyhra(); otres(); jiskry(90);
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

  // ---------- background: data snow, a spinning wire tree, sirens ----------
  let cas = 0, minule = 0, W = 0, H = 0, sken = -9, znaky = null;
  const jisk = [];
  const jiskry = n => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 20 + Math.random() * 90; jisk.push({ x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, z: 0.8 + Math.random() * 1.4 }); } };
  const barva = () => rezim === 'poplach' ? [255, 76, 58] : rezim === 'stop' ? [255, 170, 70] : rezim === 'hotovo' ? [255, 210, 110] : [96, 255, 170];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const sloupce = Array.from({ length: 80 }, () => ({ y: Math.random(), v: 0.05 + Math.random() * 0.13, d: 5 + Math.random() * 9 | 0, s: Math.random() * 99 | 0 }));
  const HVEZDA = [[[0, 1]], [[0, 1]], [[-1, 3]], [[-1, 3]], [[-6, 13]], [[-5, 11]], [[-3, 7]], [[-2, 5]], [[-3, 7]], [[-4, 3], [2, 3]], [[-5, 2], [4, 2]]];   // [x, width] of each row
  const strom = [];
  for (let i = 0; i < 230; i++) { const k = i / 230; strom.push([k, i * 0.36, 1, i % 9 === 0 ? 2 : 1]); }             // the garland
  for (const k of [0.3, 0.62, 1]) for (let i = 0; i < 40; i++) strom.push([k, i / 40 * 6.283, 1.12, 0]);               // the branches
  function rozmer() { W = platno.width = Math.max(1, Math.ceil(innerWidth / 3)); H = platno.height = Math.max(1, Math.ceil(innerHeight / 3)); }
  addEventListener('resize', rozmer); rozmer();
  function glyfy() {                                      // little 3x5 marks that look like data
    const c = document.createElement('canvas'); c.width = 96; c.height = 5; const q = c.getContext('2d'); q.fillStyle = '#fff';
    for (let i = 0; i < 24; i++) for (let k = 0; k < 15; k++) if (Math.random() < 0.55) q.fillRect(i * 4 + k % 3, k / 3 | 0, 1, 1);
    return c;
  }
  function pozadi(dt) {
    const c = barva(), t = cas - rezimOd, zivo = klid ? 0.3 : 1;
    p.globalAlpha = 1; p.globalCompositeOperation = 'source-over'; p.fillStyle = rezim === 'poplach' ? '#16040a' : rezim === 'stop' ? '#0c0710' : rezim === 'hotovo' ? '#100b18' : '#04080c'; p.fillRect(0, 0, W, H);
    // data snow
    znaky = znaky || glyfy(); const n = Math.ceil(W / 6), jas = rezim === 'stop' ? 0.1 : 0.2;
    for (let i = 0; i < n; i++) { const s = sloupce[i % 80]; s.y += s.v * dt * zivo * (rezim === 'poplach' ? 4 : 1); if (s.y > 1.4) { s.y = -0.1; s.s = Math.random() * 99 | 0; }
      for (let k = 0; k < s.d; k++) { p.globalAlpha = jas * (1 - k / s.d) * (k ? 1 : 2); p.drawImage(znaky, ((s.s + k * 7 + (cas * 4 | 0) * (k % 3 === 0)) % 24) * 4, 0, 3, 5, i * 6, Math.round(s.y * H) - k * 7, 3, 5); } }
    p.globalAlpha = 1; p.globalCompositeOperation = 'multiply'; p.fillStyle = rgba(c, 1); p.fillRect(0, 0, W, H); p.globalCompositeOperation = 'lighter';
    // where the tree stands: above the log, behind everything else
    const lezi = W > H, vyska = rezim === 'start' ? (lezi ? H * 0.4 : H * 0.42) : H * 0.66, sx = Math.round(W / 2), sy = rezim === 'start' ? Math.round(H * (lezi ? 0.14 : 0.1) + 14) : Math.round(H * 0.17);
    const sila = rezim === 'start' ? 1 : rezim === 'hotovo' ? 0.75 : rezim === 'poplach' ? 0.5 : 0.22;
    if (rezim === 'poplach' || rezim === 'hotovo') {      // turning beams
      const po = rezim === 'poplach', bx = W / 2, by = po ? H / 2 : sy, r = Math.hypot(W, H);
      for (let i = 0; i < (po ? 4 : 10); i++) { const a = cas * zivo * (po ? 2.2 : 0.25) + i * 6.283 / (po ? 4 : 10), s = po ? 0.3 : 0.13; p.fillStyle = rgba(c, po ? 0.2 : 0.07); p.beginPath(); p.moveTo(bx, by); p.lineTo(bx + Math.cos(a - s) * r, by + Math.sin(a - s) * r); p.lineTo(bx + Math.cos(a + s) * r, by + Math.sin(a + s) * r); p.fill(); }
    }
    const vyrost = rezim === 'start' ? Math.min(1, t / 2.2) : 1, zlom = rezim === 'poplach' && !klid ? Math.sin(cas * 23) > 0.6 ? 9 : 2 : 0;
    for (const [k, a, sire, druh] of strom) {
      if (k > vyrost) continue;
      const u = a + cas * 0.9 * zivo, z = Math.cos(u), x = sx + Math.sin(u) * k * vyska * 0.36 * sire + (zlom ? Math.round(Math.sin(k * 40 + (cas * 9 | 0)) * zlom) : 0), y = sy + k * vyska + z * k * 5;
      p.fillStyle = druh === 2 ? `rgba(255,${rezim === 'poplach' ? 120 : 226},140,${sila * (z > 0 ? 1 : 0.45)})` : rgba(c, sila * (druh ? 0.6 : 0.4) * (0.62 + z * 0.38)); const v = druh === 2 ? 2 : 1; p.fillRect(Math.round(x), Math.round(y), v, v);
    }
    const puls = 0.75 + 0.25 * Math.sin(cas * 5); p.fillStyle = rgba([255, 232, 160], Math.min(1, sila + 0.1) * puls); HVEZDA.forEach((w, i) => { for (const [x, d] of w) p.fillRect(sx + x, sy - 10 + i, d, 1); });
    p.fillStyle = rgba([255, 200, 110], sila * 0.12 * puls); for (const r of [8, 14, 22]) { p.beginPath(); p.arc(sx + 0.5, sy - 3, r, 0, 7); p.fill(); }
    // the machine's own sight around the tree
    if (rezim === 'start') {
      const d = 5 + Math.round(3 * Math.abs(Math.sin(cas * 1.7))), bx = Math.round(vyska * 0.42) + d, x0 = sx - bx, x1 = sx + bx, y0 = sy - 14, y1 = Math.round(sy + vyska + 6); p.fillStyle = rgba(c, 0.55);
      for (const [x, y, a, b] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { p.fillRect(a > 0 ? x : x - 8, y, 9, 1); p.fillRect(x, b > 0 ? y : y - 8, 1, 9); }
      const y = Math.round(sy + (cas * 0.45 % 1) * vyska); p.fillStyle = rgba(c, 0.35); p.fillRect(x0 + 3, y, bx * 2 - 5, 1); p.fillStyle = rgba(c, 0.07); p.fillRect(x0 + 3, y - 7, bx * 2 - 5, 7);
      for (let i = 0; i < 9; i++) { p.fillStyle = rgba(c, 0.5); p.fillRect(x1 + 5, y0 + 14 + i * 5, 2 + Math.round(7 * Math.abs(Math.sin(cas * (1.3 + i * 0.37) + i))), 2); }
    }
    // hazard tape
    if (rezim === 'poplach') { p.globalCompositeOperation = 'source-over'; for (const y of [H * 0.13 | 0, H * 0.84 | 0]) { p.fillStyle = '#1a0808'; p.fillRect(0, y, W, 13); p.fillStyle = '#ffb02e'; for (let x = -26; x < W + 26; x += 16) { const o = (cas * 22 * zivo % 16) * (y < H / 2 ? 1 : -1) + x; for (let i = 0; i < 11; i++) p.fillRect(Math.round(o + i), y + 1 + i, 8, 1); } } }
    // scanning beam, sparks, torn lines
    p.globalCompositeOperation = 'lighter';
    const s = cas - sken; if (s < 2) { const y = Math.round((0.5 - 0.5 * Math.cos(s * 4.8)) * H); p.fillStyle = 'rgba(120,220,255,0.75)'; p.fillRect(0, y, W, 1); p.fillStyle = 'rgba(90,190,255,0.12)'; p.fillRect(0, y - 10, W, 21); }
    for (let i = jisk.length; i--;) { const j = jisk[i]; j.z -= dt; if (j.z <= 0) { jisk.splice(i, 1); continue; } j.vy += 45 * dt; j.x += j.vx * dt; j.y += j.vy * dt; p.fillStyle = `rgba(255,${190 + (i % 5) * 14},110,${Math.min(1, j.z)})`; p.fillRect(Math.round(sx + j.x), Math.round(sy + j.y), 1 + i % 2, 1 + i % 2); }
    if (rezim === 'hotovo' && !klid && Math.random() < dt * 9) jiskry(1);
    p.globalCompositeOperation = 'source-over';
    if (!klid && (rezim === 'poplach' ? Math.random() < 0.35 : Math.random() < 0.02)) for (let i = 0; i < 3; i++) { const y = Math.random() * H | 0, h = 2 + Math.random() * 9 | 0; p.drawImage(platno, 0, y, W, h, Math.random() * 14 - 7 | 0, y, W, h); }
  }
  (function krok(ts) {
    if (!box.isConnected) return;
    const dt = Math.min(0.05, Math.max(0, (ts - minule) / 1000 || 0)); minule = ts; cas += dt; pozadi(dt); kresliTvar(); requestAnimationFrame(krok);
  })(0);

  kde === 'plocha' && !videno ? zacatek() : start();
})();
