# Scores how natural each rendered look stays against its source photo (0-10, higher = more natural).
# Run scripts/rate-looks.mjs first. Needs numpy and Pillow.  usage: python3 scripts/rate-looks.py [/tmp/looks]
# Penalties: colour cast on neutral (white/grey) areas, skin hue shift and over/under-saturated skin, sky and
# foliage hue shift, overall saturation change, newly clipped whites/blacks, and lost detail (luma correlation).
# Black-and-white looks skip the colour checks. Stylised looks (CRT, IR, fisheye) score low here on purpose:
# the final order in src/presets/rank.ts also weighs a by-eye score.
import math
import json, sys, numpy as np
from PIL import Image, ImageFilter
d = sys.argv[1] if len(sys.argv) > 1 else "/tmp/looks"
photos = json.load(open(f"{d}/photos.json"))
meta = json.load(open(f"{d}/meta.json"))
def lab(im):
    a = np.asarray(im.convert("RGB"), dtype=np.float64) / 255
    a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = a @ M.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    L = 116 * f[..., 1] - 16; A = 500 * (f[..., 0] - f[..., 1]); B = 200 * (f[..., 1] - f[..., 2])
    return L, A, B
src = [Image.open(p) for p in photos]
cache = {}
def srcfor(k, size):
    key = (k, size)
    if key not in cache:
        im = src[k]; w, h = im.size; tw, th = size; ar = tw / th
        if w / h > ar: nw = round(h * ar); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
        else: nh = round(w / ar); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
        im = im.resize(size, Image.LANCZOS)
        cache[key] = (im, lab(im.filter(ImageFilter.GaussianBlur(1.5))))
    return cache[key]
def hue(A, B): return np.degrees(np.arctan2(B, A)) % 360
def hd(h1, h2): return (h2 - h1 + 180) % 360 - 180
rows = []
for m in meta:
    fid = m["id"].replace(":", "_")
    r = {k: m[k] for k in ("id", "name", "family", "idx", "kind")}
    acc = {}
    for k in range(len(photos)):
        out = Image.open(f"{d}/{fid}__{k}.png").convert("RGB")
        s_im, (sL, sA, sB) = srcfor(k, out.size)
        oL, oA, oB = lab(out.filter(ImageFilter.GaussianBlur(1.5)))
        sC = np.hypot(sA, sB); oC = np.hypot(oA, oB)
        def add(key, v):
            if v is not None and np.isfinite(v): acc.setdefault(key, []).append(float(v))
        neu = (sC < 8) & (sL > 25) & (sL < 92)
        if neu.sum() > 200: add("cast", np.hypot(oA[neu].mean() - sA[neu].mean(), oB[neu].mean() - sB[neu].mean()))
        sh = hue(sA, sB)
        skin = (sL > 30) & (sL < 85) & (sC > 12) & (sC < 45) & (sh > 30) & (sh < 75)
        if k != 1 and skin.sum() > 200:
            add("skinHue", np.abs(hd(sh[skin], hue(oA[skin], oB[skin]))).mean())
            add("skinChroma", oC[skin].mean() / sC[skin].mean())
        green = (sC > 15) & (sh > 100) & (sh < 170)
        if green.sum() > 200: add("greenHue", np.abs(hd(sh[green], hue(oA[green], oB[green]))).mean())
        sky = (sC > 15) & (sh > 210) & (sh < 290)
        if sky.sum() > 200: add("skyHue", np.abs(hd(sh[sky], hue(oA[sky], oB[sky]))).mean())
        chrom = (sC > 15) & (oC > 8)
        add("hueShift", np.abs(hd(sh[chrom], hue(oA[chrom], oB[chrom]))).mean() if chrom.sum() > 200 else None)
        add("satRatio", oC.mean() / max(1, sC.mean()))
        add("white", ((oL > 98).mean() - (sL > 98).mean()))
        add("black", ((oL < 3).mean() - (sL < 3).mean()))
        add("lumCorr", np.corrcoef(sL.ravel(), oL.ravel())[0, 1])
        add("meanL", oL.mean() - sL.mean())
        add("contrast", oL.std() / max(1, sL.std()))
    for kk, v in acc.items(): r[kk] = round(float(np.mean(v)), 3)
    rows.append(r)

import math
cl = lambda v, hi: max(0.0, min(hi, v))
for r in rows:
    pen = {}
    mono = r.get("satRatio", 1) < 0.15
    if not mono:
        pen["cast"] = cl((r.get("cast", 0) - 3) / 5, 3)
        pen["skin"] = cl((r.get("skinHue", 0) - 6) / 5, 2.5) + cl((abs(math.log2(max(0.05, r.get("skinChroma", 1)))) - 0.4) * 3, 1)
        pen["sky"] = cl((r.get("skyHue", 0) - 8) / 10, 2)
        pen["green"] = cl((r.get("greenHue", 0) - 6) / 6, 1.5)
        pen["sat"] = cl((abs(math.log2(max(0.05, r.get("satRatio", 1)))) - 0.35) * 4, 2)
    pen["clip"] = cl((r.get("white", 0) - 0.05) * 10, 1.5) + cl((r.get("black", 0) - 0.1) * 6, 1.5)
    pen["detail"] = cl((0.95 - r.get("lumCorr", 1)) * 10, 2)
    r["pen"] = {k: round(v, 2) for k, v in pen.items() if v > 0.05}
    r["natural"] = round(max(1.0, 10 - sum(pen.values())), 1)
json.dump(rows, open(f"{d}/scored.json", "w"), indent=1)
for r in sorted(rows, key=lambda r: -r["natural"]):
    print(f'{r["natural"]:4} {r["id"]:28} {r["name"][:22]:22} {r["family"][:22]:22} {r["pen"]}')
