"""Trace the flat-colour classes of the BPDA sheets into smooth vector layers for the layered map.

Each class is cut from its sheet, enlarged 3x, smoothed and traced, so its edges stay sharp at any zoom.
Output: public/assets/maps/bpda/{admin,slope,coastal}.json
Rings are flat integer lists [x0,y0,dx,dy,...] in 1e-5 degrees; the first ring of a polygon is the outer one.
"""
import json, sys
import numpy as np, cv2
from scipy import ndimage as ndi
from build import *
from fit import slope_mask

Z, EPS = 3, 1.3            # enlargement; simplification tolerance in enlarged pixels
K3 = np.ones((3, 3), bool)

def trace(name, mask, min_px=5, blur=.8, level=118):
    """Boolean mask in sheet pixels -> list of polygons (rings of encoded lon/lat)."""
    ys, xs = np.where(mask)
    if not len(ys): return []
    y0, x0 = max(ys.min() - 4, 0), max(xs.min() - 4, 0)
    m = mask[y0:ys.max() + 5, x0:xs.max() + 5].astype(np.uint8) * 255
    m = cv2.GaussianBlur(m, (0, 0), blur)
    m = cv2.resize(m, None, fx=Z, fy=Z, interpolation=cv2.INTER_CUBIC)
    m = cv2.dilate((m > level).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))   # neighbours overlap a hair, so no gaps show
    cs, h = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    (la, lk), (ta, tk) = GEOS[name]['lon'], GEOS[name]['lat']
    def enc(c):
        if cv2.contourArea(c) < min_px * Z * Z: return None
        p = cv2.approxPolyDP(c, EPS, True)[:, 0, :].astype(float)
        if len(p) < 3: return None
        px = (p + .5) / Z - .5
        q = np.stack([np.round((la + lk * (px[:, 0] + x0)) * 1e5), np.round((ta + tk * (px[:, 1] + y0)) * 1e5)], 1).astype(int)
        return [int(v) for v in np.vstack([q[:1], np.diff(q, axis=0)]).ravel()]
    out = []
    for i, c in enumerate(cs):
        if h[0][i][3] != -1: continue
        o = enc(c)
        if o is None: continue
        poly, j = [o], h[0][i][2]
        while j != -1:
            r = enc(cs[j]); j = h[0][j][0]
            if r: poly.append(r)
        out.append(poly)
    return out

def fill_nearest(lab, where):
    """Give every pixel in `where` the label of its nearest labelled pixel."""
    iy, ix = ndi.distance_transform_edt(lab == 0, return_distances=False, return_indices=True)
    out = lab.copy(); out[where] = lab[iy, ix][where]
    return out

def slope(name):
    a = load(name); k = (keep_logo if name in LOGOS else keep_rects)(name, a) & (nearest_class(name, a.shape) == 1)
    d = np.stack([np.abs(a - np.array(c, np.int16)).sum(-1) for c in SLOPE], -1)
    land = ndi.binary_closing(slope_mask(a), iterations=2)
    lab = np.where(d.min(-1) < 60, d.argmin(-1) + 1, 0).astype(np.uint8)
    lab[~land] = 0
    lab = fill_nearest(lab, land & (lab == 0)); lab[~(land & k)] = 0
    return [trace(name, lab == i + 1) for i in range(5)]

ADMIN = [('Basilan', (179, 226, 205)), ('Lanao del Sur', (203, 213, 232)), ('Maguindanao del Norte', (244, 202, 228)),
         ('Maguindanao del Sur', (230, 245, 201)), ('Special Geographic Area', (255, 242, 174)), ('Tawi-Tawi', (204, 204, 204))]
def admin():
    a = load('admin'); k = keep_rects('admin', a); nc = nearest_class('admin', a.shape) == 1
    lab = np.zeros(a.shape[:2], np.uint8)
    for i, (n, c) in enumerate(ADMIN):
        f = near(a, c, 6 if n == 'Tawi-Tawi' else 10)
        lab[ndi.binary_opening(f, iterations=2 if n != 'Tawi-Tawi' else 3)] = i + 1
    m = mask_admin(a)
    star = ndi.binary_dilation(ndi.binary_opening(near(a, (250, 190, 70), 45), iterations=3), iterations=26) & k
    # the city stars cover part of the fills: close them with the PSGC land under the star
    (la, lk), (ta, tk) = GEO['admin']['lon'], GEO['admin']['lat']
    psgc = raster_geojson(grid=False, to_px=lambda x, y: ((x - la) / lk, (y - ta) / tk), shape=a.shape)
    lab[~(k & nc)] = 0
    lab = fill_nearest(lab, ((m & nc) | (star & psgc)) & (lab == 0))
    lab = fill_nearest(lab, ndi.binary_closing(lab > 0, iterations=3) & (lab == 0) & k)     # graticule lines
    for i in (0, 5):                                       # islets drawn as outlines only
        holes = ndi.binary_fill_holes(lab == i + 1) & (lab == 0); lab[holes] = i + 1
    gap = ndi.binary_fill_holes(lab == 3) & (lab == 0); lab[gap] = 3                 # Cotabato City star
    return [trace('admin', lab == i + 1, min_px=3) for i in range(6)]

PX = 2.505                 # preview scale used for the hand-measured discs and boxes below
def discs(shape, cs):
    """True inside the round logos: (x, y, r) in preview units."""
    m = np.zeros(shape[:2], np.uint8)
    for x, y, r in cs: cv2.circle(m, (int(x * PX), int(y * PX)), int(r * PX), 1, -1)
    return m.astype(bool)
LOGOS = {'mainland_coastal': [(88, 1303, 60), (199, 1303, 60)], 'island_coastal': [(93, 910, 51), (198, 912, 50)], 'island_slope': [(93, 910, 51), (198, 912, 50)]}

def keep_logo(name, a):
    """keep_rects with the logo rectangle replaced by the two discs, so nearby islands and waters survive."""
    s = SHEETS[name]; r = [q for q in s['rects'] if q[:2] != (62, 1402)]
    return rect_mask(a.shape, r, s['scale'], s['frame']) & ~discs(a.shape, LOGOS[name])

def coastal(name):
    a = load(name); s = SHEETS[name]; sc = s['scale']; island = name == 'island_coastal'
    drop = [0, 1, 2, 6] if island else [0, 1, 4, 5, 7]     # title, legend, insets, logos (mainland); text blocks never match a class colour
    k = rect_mask(a.shape, [s['rects'][i] for i in drop], sc, s['frame'])
    k &= ~discs(a.shape, LOGOS[name])
    dark = (a.max(-1) < 90) & k
    water = near(a, WATER, 14) & k
    pale = near(a, WATER, 60) & k & ~dark                  # graticule lines crossing the waters
    water |= pale & ndi.binary_dilation(water, iterations=3) & ndi.binary_closing(water, iterations=3)
    if island:                                             # the compass rose covers part of Basilan's eastern waters
        x0, y0, x1, y1 = [int(v * sc) for v in s['rects'][7]]
        box = np.zeros_like(k); box[y0:y1, x0:x1] = True
        pts = np.argwhere(water & box)[:, ::-1].astype(np.int32)
        hull = np.zeros(k.shape, np.uint8); cv2.fillConvexPoly(hull, cv2.convexHull(pts), 1)
        water |= box & hull.astype(bool) & (a.min(-1) < 200)
        solid = ndi.binary_fill_holes(ndi.binary_closing(water[y0:y1, x0:x1], structure=disk(9)))
        water[y0:y1, x0:x1] |= solid
        k_feat = k & ~box
    else:                                                  # the translucent scale bar covers the southern waters
        x0, y0, x1, y1 = [int(v * sc) for v in s['rects'][6]]; x0 -= 50; x1 += 50; y0 -= 40; y1 += 40
        b = a[y0:y1, x0:x1]; w = near(b, WATER, 16) | near(b, (175, 236, 255), 18)
        water[y0:y1, x0:x1] |= ndi.binary_closing(np.pad(w, 40), structure=disk(16))[40:-40, 40:-40]
        k_feat = k
    nc = nearest_class(name, a.shape)
    d = np.stack([np.abs(a - np.array(c, np.int16)).max(-1) for c in FEAT], -1)
    feats = [(d[..., i] < 40) & (d.argmin(-1) == i) & k_feat & (nc == 1) for i in range(3)]
    # close the graticule lines and hairline gaps inside and between reefs, seagrass and mangrove
    fl = sum((f * (i + 1) for i, f in enumerate(feats)), np.zeros(k.shape, np.uint8)).astype(np.uint8)
    gap = ndi.binary_closing(fl > 0, iterations=3) & (fl == 0) & ~near(a, WATER, 8) & k_feat & (nc == 1)
    gap &= ~(ndi.uniform_filter(near(a, WATER, 30).astype(np.float32), 9) > .45)
    fl = fill_nearest(fl, gap & ~relief_px(a)); feats = [fl == i + 1 for i in range(3)]
    anyf = np.any(feats, 0)
    lab, n = ndi.label(water)
    idx = np.arange(1, n + 1); size = ndi.sum(water, lab, idx); vote = ndi.mean(nc == 1, lab, idx)
    ok = np.zeros(n + 1, bool); ok[1:] = (size >= 60) & (vote > .5) & (ndi.mean(ndi.uniform_filter(relief_px(a).astype(np.float32), 21), lab, idx) < .25)   # not flat patches of island relief
    seen = lab.copy(); lab[~ok[lab]] = 0
    # waters continue under reefs, mangrove and seagrass, and up to the middle of each boundary line
    near_any = fill_nearest(np.where(seen > 0, seen, 0).astype(np.int32), np.ones_like(water))
    grow = ((ndi.binary_dilation(lab > 0, iterations=5) & dark) | feats[0] | feats[2] | (feats[1] & nearest_dist(name, a.shape))) & ok[near_any]
    hair = ndi.binary_closing((lab > 0) | grow, iterations=2) & (lab == 0) & ok[near_any]; grow |= hair
    out = np.where(grow, near_any, lab)
    reach = ndi.binary_dilation(out[::8, ::8] > 0, iterations=30).repeat(8, 0).repeat(8, 1)[:k.shape[0], :k.shape[1]]
    feats = [f & reach for f in feats]
    polys = [p for i in np.unique(out) if i for p in trace(name, out == i, min_px=60)]
    return [trace(name, f, min_px=3, blur=.6) for f in feats] + [polys]

def relief_px(a):
    """Tinted island relief (land drawn in blue shades)."""
    b = a[..., 2] - a[..., 0]
    return (b > 35) & ~near(a, WATER, 30)

def disk(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r

def nearest_dist(name, shape):
    """Cells that are sea: outside every land class of the analysis grid."""
    cls = np.load(W + 'cls.npy'); lon, lat = lonlat(name, shape)
    gx = np.clip(((lon - G0['lon0']) / G0['res']).astype(int), 0, GW - 1); gy = np.clip(((G0['lat1'] - lat) / G0['res']).astype(int), 0, GH - 1)
    return cls[gy][:, gx] == 0

def write(theme, ids, parts):
    layers = {i: sum((p[n] for p in parts), []) for n, i in enumerate(ids)}
    json.dump({'q': 1e5, 'classes': layers}, open(OUT + theme + '.json', 'w'), separators=(',', ':'))
    print(theme, {i: (len(v), sum(len(r) // 2 for p in v for r in p)) for i, v in layers.items()}, os.path.getsize(OUT + theme + '.json') // 1024, 'KB')

if __name__ == '__main__':
    import outer_islands as outer
    t = sys.argv[1:] or ['admin', 'slope', 'coastal']
    if 'admin' in t: write('admin', [n for n, _ in ADMIN], [admin(), outer.admin(trace)])
    if 'slope' in t: write('slope', ['s1', 's2', 's3', 's4', 's5'], [slope('mainland_slope'), slope('island_slope'), outer.slope(trace)])
    if 'coastal' in t: write('coastal', ['coral', 'mangrove', 'seagrass', 'waters'], [coastal('mainland_coastal'), coastal('island_coastal'), outer.coastal(trace)])
