# Pixel-art postavy: Sabriela a Ondra

Herní postava v pixel artu, kreslená kódem (Python + Pillow). Postava je složená z dílů
(vlasy, obličej, trup, ruce, nohy), takže každá póza, výraz, outfit i scéna používá
úplně stejný model a kontinuita mezi scénami drží.

## Postavy
- **Sabriela** – `src/v4.py` (aktuální), starší verze níže.
- **Ondra** – `src/ondra.py` (hlava postavičky podle fotky, `src/ondra_hlava_base.png`, oči, obočí a pusa ručně): vysoké čelo s kouty, krátké rozcuchané tmavě blond vlasy, protáhlý obličej, bez brýlí, hlavní outfit tmavé sako + bílá košile + béžové chinos; dále cyklo, oblek, svetr. Stejný engine, 9 emocí, je o 5 px vyšší. Scény s oběma postavami: `output/ondra/sceny.png`, `chuze-spolu.gif`.
  - Velký dialogový portrét Ondry (56×87 px) s 9 emocemi: `src/ondra_portret.py`, výstup `output/ondra/portret-vyrazy.png` a `dialog.png`. Základ `src/ondra_portret_base.png` vznikl z referenční fotky přes `src/ondra_portret_foto.py` (fotka se do repa nedává), emoce se kreslí ručně navrch.

## Verze Sabriely
- `src/v4.py` – aktuální model: menší hlava, tenké rovné tmavé mikádo po ramena, 9 emocí (úsměv, smích, klid, překvapení, pusa, smutek, pláč, zamračená, vztek), hlavní herní outfit (černý crop top + asymetrická minisukně + Vansky) a další outfity.
- `src/v3.py` – model: věrnější obličej (mandlové oči, rovné husté obočí, delší nos, plné rty).
- `src/v2.py` – model 64×128 px: dlouhé vlnité vlasy, 6 výrazů, 5 outfitů, pohled zezadu, mávání, ukazování, chůze, dialogové okno s portrétem.
- `src/hd.py` – v1, 64×128 px (rovné mikádo).
- `src/v0_24px.py` – první test, 24×46 px.
- `src/pixelize_photo.py` – převod fotky na pixel art (jen srovnání rozlišení).

## Spuštění
```
pip install pillow numpy
cd src && python3 v4.py   # výstup se zapíše do OUT v hlavičce skriptu
```

Výstupy jsou ve složce `output/`. Původní fotky v repu nejsou.
