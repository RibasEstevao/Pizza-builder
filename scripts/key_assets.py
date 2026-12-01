"""Recorte por chroma (fundo azul) + segmentação de peças.
uso: key.py pieces <img> <outprefix> <q0name,q1name,q2name,q3name> [max_per]
     key.py disc   <img> <outprefix> <q0..q3 names or 'single'>
"""
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

def alpha_from_blue(rgb):
    r, g, b = [rgb[..., i].astype(np.float32) for i in range(3)]
    # quanto o pixel "é azul": azul domina vermelho e verde
    blueness = b - np.maximum(r, g)
    # 0 (comida) .. 1 (fundo)
    # sombras sobre o fundo azul também são "azul dominante", só mais escuras
    sat_blue = blueness / (b + 1)
    bg = np.clip((blueness - 14) / 36, 0, 1) * np.clip((sat_blue - 0.18) / 0.2, 0, 1)
    a = 1 - bg
    # despill: remove contaminação azul nas bordas
    out = rgb.astype(np.float32).copy()
    lim = np.maximum(r, g) * 1.0 + 8
    out[..., 2] = np.where(b > lim, lim, b)
    return out.clip(0, 255).astype(np.uint8), a

def clean_alpha(a):
    m = a > 0.5
    m = ndi.binary_opening(m, iterations=2)
    m = ndi.binary_fill_holes(m) if False else m
    return m

def save_rgba(rgb, a, box, path, pad=6, size=None):
    y0, y1, x0, x1 = box
    y0 = max(0, y0 - pad); x0 = max(0, x0 - pad); y1 = min(rgb.shape[0], y1 + pad); x1 = min(rgb.shape[1], x1 + pad)
    crop = np.dstack([rgb[y0:y1, x0:x1], (a[y0:y1, x0:x1] * 255).astype(np.uint8)])
    im = Image.fromarray(crop, 'RGBA')
    # quadra o recorte
    w, h = im.size; s = max(w, h)
    sq = Image.new('RGBA', (s, s), (0, 0, 0, 0)); sq.paste(im, ((s - w) // 2, (s - h) // 2))
    if size: sq = sq.resize((size, size), Image.LANCZOS)
    sq.save(path, 'WEBP', quality=88, method=6)
    return sq

def split_touching(m, expected_by_quadrant):
    H, W = m.shape
    out = np.zeros(m.shape, np.int32); nxt = 1
    for q, exp in enumerate(expected_by_quadrant):
        ys = slice(0, H // 2) if q < 2 else slice(H // 2, H)
        xs = slice(0, W // 2) if q % 2 == 0 else slice(W // 2, W)
        sub = m[ys, xs]
        lab, n = ndi.label(sub)
        sizes = ndi.sum(sub, lab, range(1, n + 1)); n_real = int((sizes > sub.size * 0.002).sum())
        k = 0
        while n_real < exp and k < 80:
            k += 2
            er = ndi.binary_erosion(sub, iterations=k)
            l2, n2 = ndi.label(er)
            sz = ndi.sum(er, l2, range(1, n2 + 1))
            big = [i + 1 for i, v in enumerate(sz) if v > sub.size * 0.0015]
            if len(big) >= exp:
                seeds = np.zeros_like(l2)
                for j, b in enumerate(big): seeds[l2 == b] = j + 1
                _, (iy, ix) = ndi.distance_transform_edt(seeds == 0, return_indices=True)
                lab = np.where(sub, seeds[iy, ix], 0); n = len(big)
                break
        lab = np.where(lab > 0, lab + nxt - 1, 0)
        out[ys, xs] = lab; nxt += n
    return out, nxt - 1

def pieces(img, prefix, names, max_per=(4, 4, 4, 4)):
    rgb = np.array(Image.open(img).convert('RGB'))
    rgb2, a = alpha_from_blue(rgb)
    m = clean_alpha(a)
    lab, n = split_touching(m, list(max_per))
    H, W = m.shape
    objs = ndi.find_objects(lab)
    areas = ndi.sum(m, lab, range(1, n + 1))
    keep = [i for i in range(n) if areas[i] > H * W * 0.0015]
    groups = {k: [] for k in range(4)}
    for i in keep:
        sl = objs[i]
        cy = (sl[0].start + sl[0].stop) / 2; cx = (sl[1].start + sl[1].stop) / 2
        q = (0 if cy < H / 2 else 2) + (0 if cx < W / 2 else 1)
        groups[q].append((areas[i], i, sl))
    report = []
    for q, name in enumerate(names):
        if name == '-': continue
        items = sorted(groups[q], reverse=True)[:max_per[q]]
        for k, (ar, i, sl) in enumerate(items):
            aa = np.where(lab == i + 1, a, 0)
            # suaviza a borda do alpha
            aa = np.array(Image.fromarray((aa * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))) / 255.0
            save_rgba(rgb2, aa, (sl[0].start, sl[0].stop, sl[1].start, sl[1].stop), f'{prefix}{name}-{k + 1}.webp', size=320)
        report.append(f'{name}: {len(items)} peças (de {len(groups[q])})')
    print('\n'.join(report))

def discs(img, prefix, names):
    rgb = np.array(Image.open(img).convert('RGB'))
    rgb2, a = alpha_from_blue(rgb)
    m = clean_alpha(a)
    m = ndi.binary_fill_holes(m)
    lab, n = ndi.label(m)
    H, W = m.shape
    objs = ndi.find_objects(lab)
    areas = ndi.sum(m, lab, range(1, n + 1))
    big = [i for i in range(n) if areas[i] > H * W * 0.03]
    for i in big:
        sl = objs[i]
        cy = (sl[0].start + sl[0].stop) / 2; cx = (sl[1].start + sl[1].stop) / 2
        q = 0 if len(names) == 1 else (0 if cy < H / 2 else 2) + (0 if cx < W / 2 else 1)
        name = names[q]
        if name == '-': continue
        fill = ndi.binary_fill_holes(lab == i + 1)
        aa = np.where(fill, np.maximum(a, 0.0), 0)
        aa = np.where(fill & (a > 0.97), 1, aa)
        aa = np.array(Image.fromarray((aa * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1))) / 255.0
        save_rgba(rgb2, aa, (sl[0].start, sl[0].stop, sl[1].start, sl[1].stop), f'{prefix}{name}.webp', pad=2, size=1024)
        print(name, 'ok', sl[0].stop - sl[0].start, 'x', sl[1].stop - sl[1].start)

if __name__ == '__main__':
    mode, img, prefix, names = sys.argv[1:5]
    names = names.split(',')
    if mode == 'pieces': pieces(img, prefix, names, [int(x) for x in sys.argv[5].split(',')] if len(sys.argv) > 5 else (4, 4, 4, 4))
    else: discs(img, prefix, names)
