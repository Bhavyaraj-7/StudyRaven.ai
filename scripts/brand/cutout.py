# Regenerates the logo files from the founder's artwork:
#   python3 scripts/brand/cutout.py design/brand/studyraven-logo-source.jpg /tmp
# Cuts the flat grey background out (including enclosed pockets), keeps
# anti-aliased ink edges, then writes public/brand/*.png, app/icon.png,
# app/apple-icon.png and app/favicon.ico (on a white rounded tile).
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src = Image.open(sys.argv[1]).convert("RGB")
out_dir = sys.argv[2]
a = np.asarray(src).astype(np.float32)
bg = np.array([217, 221, 222], np.float32)
d = np.sqrt(((a - bg) ** 2).sum(-1))
near = Image.fromarray(((d < 34) * 255).astype(np.uint8), "L").copy()
for xy in [(0, 0), (1023, 0), (0, 1023), (1023, 1023)]:
    if near.getpixel(xy) == 255:
        ImageDraw.floodfill(near, xy, 128)
# Enclosed background pockets (e.g. between the tassel and the head): any
# remaining grey component bigger than a few hundred pixels.
arr = np.asarray(near).copy()
H, W = arr.shape
ys, xs = np.where(arr == 255)
seen = np.zeros_like(arr, bool)
for y, x in zip(ys[::7], xs[::7]):
    if arr[y, x] != 255 or seen[y, x]:
        continue
    tmp = Image.fromarray(arr).copy()
    ImageDraw.floodfill(tmp, (int(x), int(y)), 64)
    comp = np.asarray(tmp) == 64
    seen |= comp
    if comp.sum() > 400:
        arr[comp] = 128
    else:
        arr[comp] = 200  # tiny: keep (texture inside the drawing)
region = arr == 128
lum = a @ np.array([0.299, 0.587, 0.114], np.float32)
lbg = float(bg @ np.array([0.299, 0.587, 0.114], np.float32))
ring = np.asarray(Image.fromarray((region * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
ring &= ~region
alpha = np.full(lum.shape, 255, np.float32)
alpha[region] = 0
edge = ring & (lum < lbg)
alpha[edge] = np.clip((1 - lum[edge] / lbg) * 255 * 1.05, 0, 255)
rgb = a.copy()
rgb[edge] = 0
img = Image.fromarray(np.dstack([rgb, alpha]).astype(np.uint8), "RGBA")
yy, xx = np.where(alpha > 8)
x0, x1, y0, y1 = xx.min(), xx.max(), yy.min(), yy.max()
side = int(max(x1 - x0, y1 - y0) * 1.06)
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
crop = img.crop((cx - side // 2, cy - side // 2, cx - side // 2 + side, cy - side // 2 + side))
crop.resize((512, 512), Image.LANCZOS).save("public/brand/studyraven-logo.png", optimize=True)
crop.resize((128, 128), Image.LANCZOS).save("public/brand/studyraven-logo-128.png", optimize=True)

def tile(size, pad=0.1, radius=0.22, transparent_corners=True):
    t = Image.new("RGBA", (size, size), (0, 0, 0, 0) if transparent_corners else (255, 255, 255, 255))
    if transparent_corners:
        m = Image.new("L", (size, size), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * radius), fill=255)
        t.paste(Image.new("RGBA", (size, size), (255, 255, 255, 255)), (0, 0), m)
    inner = int(size * (1 - 2 * pad))
    t.alpha_composite(crop.resize((inner, inner), Image.LANCZOS), (int(size * pad), int(size * pad)))
    return t

# Google Search shows this next to results: a square, multiple of 48px, over 48px.
tile(192).save("app/icon.png", optimize=True)
tile(180, pad=0.08, transparent_corners=False).convert("RGB").save("app/apple-icon.png", optimize=True)
tile(64, pad=0.04, radius=0.18).save("app/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
prev = Image.new("RGB", (600, 300), (243, 243, 239))
c = crop.resize((280, 280), Image.LANCZOS)
prev.paste(c, (10, 10), c)
dark = Image.new("RGB", (290, 300), (14, 15, 18)); prev.paste(dark, (310, 0)); prev.paste(c, (315, 10), c)
prev.save(out_dir + "/logo-preview.png")
print("done")
