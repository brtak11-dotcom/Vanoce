# Pixel-art postava

Herní postava v pixel artu, kreslená kódem (Python + Pillow). Postava je složená z dílů
(vlasy, obličej, trup, ruce, nohy), takže každá póza, výraz, outfit i scéna používá
úplně stejný model a kontinuita mezi scénami drží.

## Verze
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
