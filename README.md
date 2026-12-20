# Pixel-art postava

Herní postava v pixel artu, kreslená kódem (Python + Pillow). Postava je složená z dílů
(vlasy, obličej, trup, ruce, nohy), takže každá póza, výraz, outfit i scéna používá
úplně stejný model a kontinuita mezi scénami drží.

## Verze
- `src/v3.py` – aktuální model: věrnější obličej (mandlové oči, rovné husté obočí, delší nos, plné rty).
- `src/v2.py` – model 64×128 px: dlouhé vlnité vlasy, 6 výrazů, 5 outfitů, pohled zezadu, mávání, ukazování, chůze, dialogové okno s portrétem.
- `src/hd.py` – v1, 64×128 px (rovné mikádo).
- `src/v0_24px.py` – první test, 24×46 px.
- `src/pixelize_photo.py` – převod fotky na pixel art (jen srovnání rozlišení).

## Spuštění
```
pip install pillow numpy
cd src && python3 v3.py   # výstup se zapíše do OUT v hlavičce skriptu
```

Výstupy jsou ve složce `output/`. Původní fotky v repu nejsou.
