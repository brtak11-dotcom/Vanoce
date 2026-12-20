import sys
from PIL import Image, ImageEnhance, ImageFilter, ImageDraw
src = sys.argv[1]; out = sys.argv[2]; crop = tuple(map(int, sys.argv[3].split(',')))
im = Image.open(src).convert('RGB').crop(crop)
im = ImageEnhance.Contrast(im).enhance(1.15); im = ImageEnhance.Color(im).enhance(1.15)
sizes = [(24,16),(32,16),(48,24),(64,32),(96,48),(128,64)]
tiles = []
for n, colors in sizes:
    h = round(n * im.height / im.width)
    s = im.resize((n, h), Image.LANCZOS).filter(ImageFilter.SHARPEN) if n >= 64 else im.resize((n, h), Image.LANCZOS)
    q = s.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    q.save(out + f"-{n}px-raw.png")
    tiles.append((n, colors, q.resize((384, round(384 * h / n)), Image.NEAREST)))
th = max(t[2].height for t in tiles)
sheet = Image.new('RGB', (3*384 + 4*16, 2*(th+28) + 16), (20,20,24)); d = ImageDraw.Draw(sheet)
for i,(n,c,t) in enumerate(tiles):
    x = 16 + (i%3)*(384+16); y = 16 + (i//3)*(th+28)
    sheet.paste(t, (x, y)); d.text((x, y+t.height+4), f"{n} px sirka, {c} barev", fill=(220,220,220))
sheet.save(out + ".png")
