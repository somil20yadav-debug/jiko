#!/usr/bin/env python3
"""Phone portrait composition from the same R Emerald Tree artwork:
whole tree (canopy+trunk+roots+pool) in the lower half, dark sky above
for text. 16:9 cover-crop on phone killed the tree; this keeps it whole."""
from PIL import Image, ImageFilter, ImageEnhance
import numpy as np, pathlib
site = pathlib.Path(__file__).resolve().parent.parent / 'website' / 'assets'
src = Image.open(site / 'tree.webp').convert('RGB')
crop = (430, 0, 1600, 900)  # tree region, empty sky left out
fg = src.crop(crop).resize((900, 692), Image.LANCZOS)
bg = src.crop(crop).resize((900, 1600), Image.LANCZOS).filter(ImageFilter.GaussianBlur(34))
bg = ImageEnhance.Color(ImageEnhance.Brightness(bg).enhance(0.5)).enhance(0.85)
grad = Image.new('L', (1, 1600))
for y in range(1600):
    grad.putpixel((0, y), int(min(195, max(0, 1 - y / 640) * 155 + max(0, (y - 1360) / 240) * 125)))
bg = Image.composite(Image.new('RGB', (900, 1600), (2, 10, 6)), bg, grad.resize((900, 1600)))
arr = np.full((fg.height, fg.width), 255, np.uint8)
for i in range(190): arr[i, :] = np.minimum(arr[i, :], int(255 * (i / 190) ** 1.4))
for i in range(110): arr[-1 - i, :] = np.minimum(arr[-1 - i, :], int(255 * i / 110))
for i in range(60):
    arr[:, i] = np.minimum(arr[:, i], int(255 * i / 60))
    arr[:, -1 - i] = np.minimum(arr[:, -1 - i], int(255 * i / 60))
mask = Image.fromarray(arr).filter(ImageFilter.GaussianBlur(22))
out = bg.copy(); out.paste(fg, (0, 600), mask)
out.save(site / 'tree-portrait.webp', quality=86, method=6)
print(site / 'tree-portrait.webp')
