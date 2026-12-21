"""Tạo ảnh chia sẻ từ tài nguyên sẵn có, không vẽ chữ."""
from pathlib import Path
from PIL import Image, ImageDraw
import math
import sys

sys.stdout.reconfigure(encoding='utf-8')
root = Path(__file__).resolve().parent.parent
width, height = 1200, 630
canvas = Image.new('RGB', (width, height))
pixels = canvas.load()
for y in range(height):
    for x in range(width):
        t = y / (height - 1)
        glow = max(0, 1 - math.hypot((x - 600) / 700, (y - 360) / 410))
        pixels[x, y] = tuple(round(a + (b-a)*t + glow*extra)
                             for a, b, extra in zip((5,5,10), (11,26,18), (6,15,9)))
canvas = canvas.convert('RGBA')
draw = ImageDraw.Draw(canvas)
for i in range(48):
    x = (i * 173 + 37) % width
    y = (i * 97 + 23) % height
    radius = 1 if i % 3 else 2
    draw.ellipse((x-radius,y-radius,x+radius,y+radius), fill=(199,183,127,100))


def place(filename, box, center_x, bottom):
    with Image.open(root / 'assets' / filename) as source:
        image = source.convert('RGBA')
        image = image.crop(image.getbbox())
        image.thumbnail(box, Image.Resampling.LANCZOS)
        canvas.alpha_composite(image, (round(center_x-image.width/2), round(bottom-image.height)))


for i, name in enumerate(['gau','tho','meo','cao','cu','cun','tuanloc','canhcut']):
    place(f'char_{name}.png', (133,220), 86+i*147, 365 + (i % 2)*12)
for i, number in enumerate([1,3,6,8]):
    place(f'gift_closed_{number}.png', (105,110), 310+i*193, 530)
target = root / 'og-image.jpg'
for quality in [88,82,76,70]:
    canvas.convert('RGB').save(target,'JPEG',quality=quality,optimize=True,progressive=True)
    if target.stat().st_size < 200_000:
        break
assert target.stat().st_size < 200_000
print(f'PASS: og-image.jpg {width}×{height}, {target.stat().st_size:,} byte, không có chữ.')
