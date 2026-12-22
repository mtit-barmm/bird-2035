"""Build georeferenced, Sulu-free, Web-Mercator tiles from the six BPDA sheets."""
import json, math, os, sys
import numpy as np, cv2
from scipy import ndimage as ndi
from common import *
from sheets import SHEETS

OUT = os.path.join(ROOT, 'public', 'assets', 'maps', 'bpda') + '/'
os.makedirs(OUT, exist_ok=True)
UP = 2.0          # upscale factor relative to the source sheet
TILE = 4096       # max texture edge per tile (mobile-safe)
F = json.load(open(W + 'fits.json'))
GEOS = {**GEO, **{k: {'lon': tuple(v['lon']), 'lat': tuple(v['lat'])} for k, v in F.items()}}
NEAREST = np.load(W + 'nearest.npy')

def lonlat(name, shape):
    (la, lk), (ta, tk) = GEOS[name]['lon'], GEOS[name]['lat']
    H, Wd = shape[:2]
    return la + lk * np.arange(Wd), ta + tk * np.arange(H)

def nearest_class(name, shape):
    lon, lat = lonlat(name, shape)
    gx = np.clip(((lon - G0['lon0']) / G0['res']).astype(int), 0, GW - 1)
    gy = np.clip(((G0['lat1'] - lat) / G0['res']).astype(int), 0, GH - 1)
    return NEAREST[gy][:, gx]

def keep_rects(name, a):
    s = SHEETS[name]; return rect_mask(a.shape, s['rects'], s['scale'], s['frame'])

def neutral(a, tol=24):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (np.abs(r - g) < tol) & (np.abs(g - b) < tol)

SLOPE = [(40, 128, 184), (168, 216, 160), (248, 248, 184), (248, 168, 96), (208, 24, 24)]
FEAT = [(248, 136, 0), (96, 48, 0), (48, 112, 16)]
WATER = (136, 224, 248)

def mask_admin(a):
    k = keep_rects('admin', a); nc = nearest_class('admin', a.shape)
    fills = np.zeros(a.shape[:2], bool)
    for c in [(179, 226, 205), (203, 213, 232), (244, 202, 228), (230, 245, 201), (255, 242, 174)]:
        fills |= ndi.binary_opening(near(a, c, 10), iterations=2)   # solid fills only, not text halos
    fills |= ndi.binary_opening(near(a, (204, 204, 204), 6), iterations=3)
    text = ndi.binary_dilation(a.max(-1) < 70, iterations=4)
    line = neutral(a, 14) & (a[..., 0] > 90) & (a[..., 0] < 170) & ~text
    star = ndi.binary_dilation(near(a, (250, 190, 70), 45), iterations=34)
    m = (fills | (line & ~star)) & k & (nc == 1)
    return ndi.binary_opening(m, iterations=1) | (fills & k)

def mask_location(a):
    k = keep_rects('location', a); nc = nearest_class('location', a.shape)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    teal = (g >= b - 4) & (g - r > 22) & (r < 190)
    teal = ndi.binary_closing(teal, iterations=2)
    return teal & k & (nc == 1)

def mask_slope(name):
    def f(a):
        k = keep_rects(name, a); nc = nearest_class(name, a.shape)
        m = np.zeros(a.shape[:2], bool)
        for c in SLOPE: m |= near(a, c, 16)
        m = ndi.binary_closing(m, iterations=1)
        return m & k & (nc == 1)
    return f

def mask_island_coastal(a):
    k = keep_rects('island_coastal', a); nc = nearest_class('island_coastal', a.shape)
    water = near(a, WATER, 14) & k
    lab, n = ndi.label(water)
    votes = ndi.mean((nc == 1).astype(float), lab, index=np.arange(1, n + 1))
    keepw = np.zeros(n + 1, bool); keepw[1:] = np.asarray(votes) > 0.5
    w = keepw[lab]
    content = ~neutral(a, 24) & ~water & k                 # features and island relief
    content = content & (nc == 1)
    dark = (a.max(-1) < 80) & k
    m = w | content
    rem = water & ~w                                        # waters of removed polygons
    kw = cv2.boxFilter(m.astype(np.float32), -1, (11, 11)); rw = cv2.boxFilter(rem.astype(np.float32), -1, (11, 11))
    m |= dark & (kw > rw) & (kw > 0.05)
    m &= ~(rw > kw)                                         # edges of removed polygons (Sulu, Isabela City)
    return m

def mask_mainland_coastal(a):
    s = SHEETS['mainland_coastal']; sc = s['scale']
    # the scale bar sits on the waters: carry the waters through its box from the rows above and below
    x0, y0, x1, y1 = [int(v * sc) for v in s['rects'][6]]
    y0 -= 12
    box = a[y0 - 20:y1 + 20, x0 - 20:x1 + 20]
    box[near(box, (175, 236, 255), 16)] = WATER            # the scale bar's translucent box over water
    wat = near(a, WATER, 14)
    fill = wat[y0 - 8][None, x0:x1] & wat[y1 + 3][None, x0:x1]
    fill = fill | ndi.binary_closing(fill, structure=np.ones((1, 25), bool))   # bridge tick marks
    wc = np.median(a[y0 - 8, x0:x1][fill[0]], 0).astype(np.int16)   # this sheet's own water colour
    a[y0:y1, x0:x1][np.broadcast_to(fill, (y1 - y0, x1 - x0))] = wc
    s2 = dict(s); s2['rects'] = s['rects'][:6] + s['rects'][7:]
    k = rect_mask(a.shape, s2['rects'], sc, s2['frame'])
    k[y0:y1, x0:x1] = np.broadcast_to(fill, (y1 - y0, x1 - x0))
    content = ~neutral(a, 24) & k & ~(a.min(-1) > 242)
    content = ndi.binary_opening(content, iterations=1)
    near_w = ndi.binary_dilation(near(a, WATER, 14) & k, iterations=24)
    lab, n = ndi.label(content); hit = ndi.maximum(near_w, lab, index=np.arange(1, n + 1))
    ok = np.zeros(n + 1, bool); ok[1:] = np.asarray(hit) > 0; content = ok[lab]
    dark = (a.max(-1) < 80) & k
    dark[y0 - 20:y1 + 20, x0 - 20:x1 + 20] = False          # scale ticks
    content[y0 - 20:y1 + 20, x0 - 20:x1 + 20] &= ~(a[y0 - 20:y1 + 20, x0 - 20:x1 + 20].max(-1) < 90)
    return content | (dark & ndi.binary_dilation(content, iterations=4))

def build(name, maskf):
    a = load(name); m = maskf(a)
    alpha = (m * 255).astype(np.uint8)
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0.6)            # soften the cut edge a little
    ys, xs = np.where(m)
    pad = 6
    x0, x1, y0, y1 = max(xs.min() - pad, 0), min(xs.max() + pad, a.shape[1] - 1), max(ys.min() - pad, 0), min(ys.max() + pad, a.shape[0] - 1)
    (la, lk), (ta, tk) = GEOS[name]['lon'], GEOS[name]['lat']
    lonW, lonE = la + lk * x0, la + lk * x1
    latN, latS = ta + tk * y0, ta + tk * y1
    rgba = np.dstack([a.astype(np.float32), alpha.astype(np.float32)])
    rgba[..., :3] *= rgba[..., 3:4] / 255.                  # premultiply to avoid halos
    merc = lambda lat: math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))
    imerc = lambda y: math.degrees(2 * math.atan(math.exp(y)) - math.pi / 2)
    dlon = lk / UP; dy = math.radians(dlon)
    Wout = int(round((lonE - lonW) / dlon)); yN, yS = merc(latN), merc(latS)
    Hout = int(round((yN - yS) / dy))
    nx, ny = math.ceil(Wout / TILE), math.ceil(Hout / TILE)
    tw, th = math.ceil(Wout / nx), math.ceil(Hout / ny)
    tiles = []
    for j in range(ny):
        for i in range(nx):
            cx0, cx1 = i * tw, min((i + 1) * tw, Wout); cy0, cy1 = j * th, min((j + 1) * th, Hout)
            lon = lonW + (np.arange(cx0, cx1) + .5) * dlon
            lat = np.array([imerc(yN - (r + .5) * dy) for r in range(cy0, cy1)])
            mx = ((lon - la) / lk).astype(np.float32); my = ((lat - ta) / tk).astype(np.float32)
            MX = np.broadcast_to(mx[None, :], (len(my), len(mx))).copy(); MY = np.broadcast_to(my[:, None], (len(my), len(mx))).copy()
            out = cv2.remap(rgba, MX, MY, cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
            out = np.clip(out, 0, 255)
            al = out[..., 3:4]
            rgb = np.where(al > 0.5, out[..., :3] * 255. / np.maximum(al, 1e-3), 0)
            blur = cv2.GaussianBlur(rgb, (0, 0), 1.2)
            rgb = np.clip(rgb + 0.55 * (rgb - blur), 0, 255)  # unsharp mask
            img = np.dstack([rgb, al]).astype(np.uint8)
            if img[..., 3].max() < 8: continue
            fn = f'{name}-{j}{i}.webp'
            cv2.imwrite(OUT + fn, cv2.cvtColor(img, cv2.COLOR_RGBA2BGRA), [cv2.IMWRITE_WEBP_QUALITY, 84])
            l0, l1 = lonW + cx0 * dlon, lonW + cx1 * dlon
            t0, t1 = imerc(yN - cy0 * dy), imerc(yN - cy1 * dy)
            tiles.append({'src': fn, 'coords': [[round(l0, 6), round(t0, 6)], [round(l1, 6), round(t0, 6)], [round(l1, 6), round(t1, 6)], [round(l0, 6), round(t1, 6)]],
                          'px': [int(cx1 - cx0), int(cy1 - cy0)], 'kb': round(os.path.getsize(OUT + fn) / 1024)})
    print(name, 'out', Wout, 'x', Hout, 'tiles', [(t['src'], t['px'], t['kb']) for t in tiles])
    return {'bounds': [[round(lonW, 5), round(latS, 5)], [round(lonE, 5), round(latN, 5)]], 'tiles': tiles}

if __name__ == '__main__':
    JOBS = {'admin': mask_admin, 'location': mask_location, 'island_slope': mask_slope('island_slope'),
            'mainland_slope': mask_slope('mainland_slope'), 'island_coastal': mask_island_coastal, 'mainland_coastal': mask_mainland_coastal}
    only = sys.argv[1:] or list(JOBS)
    man = json.load(open(W + 'manifest.json')) if os.path.exists(W + 'manifest.json') else {}
    for n in only: man[n] = build(n, JOBS[n])
    json.dump(man, open(W + 'manifest.json', 'w'), indent=1)
