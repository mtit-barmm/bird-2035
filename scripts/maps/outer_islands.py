"""Mapun and the Turtle Islands, which the main frames of the BPDA sheets leave out.

- Corals, mangrove, seagrass and municipal waters: the inset of the island coastal sheet (about 550 m per pixel),
  placed by least squares on ten islands whose positions are known.
- Slope and relief: Copernicus GLO-30 surface model (30 m), in the same five slope classes as the BPDA sheets.
"""
import os, urllib.request
import numpy as np, cv2
from scipy import ndimage as ndi
from common import W, load, near, grid_xy, GEO, GEOJSON
import build
from build import OUT, FEAT, WATER

# --- the inset of island_coastal.png: pixel position of each feature cluster -> centre of the island it surrounds
CONTROL = [((402.9, 1141.6), (118.4185, 7.1745)), ((403.6, 1150.6), (118.4237, 7.1240)), ((398.9, 1199.9), (118.4000, 6.8780)), ((412.6, 1175.0), (118.4733, 7.0081)),
           ((418.6, 1268.9), (118.5032, 6.5329)), ((333.0, 1317.5), (118.0766, 6.2855)), ((332.2, 1327.2), (118.0682, 6.2320)),
           ((407.8, 1353.4), (118.4476, 6.1037)), ((380.7, 1358.3), (118.3146, 6.0790)), ((344.7, 1334.6), (118.1290, 6.1920))]
FRAME = (160, 942, 632, 1396)                                   # x0, y0, x1, y1 just inside the inset's border
_p, _g = np.array([c[0] for c in CONTROL]), np.array([c[1] for c in CONTROL])
_lon, _lat = np.polyfit(_p[:, 0], _g[:, 0], 1), np.polyfit(_p[:, 1], _g[:, 1], 1)
build.GEOS['inset'] = {'lon': (_lon[1], _lon[0]), 'lat': (_lat[1], _lat[0])}

def residuals_km():
    e = np.stack([(np.polyval(_lon, _p[:, 0]) - _g[:, 0]) * 110, (np.polyval(_lat, _p[:, 1]) - _g[:, 1]) * 110.6], 1)
    return np.hypot(*e.T)

# --- Copernicus GLO-30
URL = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_{0}_00_DEM/Copernicus_DSM_COG_10_{0}_00_DEM.tif'
SEC = 1 / 3600
ISLANDS = {   # west, south, east, north; Philippine islands only
    'mapun': (118.36, 6.85, 118.60, 7.20),
    'taganak': (118.29, 6.055, 118.335, 6.10), 'baguan': (118.43, 6.09, 118.465, 6.12), 'boaan': (118.055, 6.27, 118.095, 6.30),
    'lihiman': (118.055, 6.22, 118.082, 6.245), 'great-bakkungaan': (118.108, 6.175, 118.132, 6.198), 'langaan': (118.14, 6.196, 118.158, 6.212)}

def dem(box):
    """Heights for a box as (array, west edge, north edge), joined across tiles."""
    w, s, e, n = box; os.makedirs(W + 'dem', exist_ok=True); rows = []
    for la in range(int(np.floor(n - 1e-9)), int(np.floor(s)) - 1, -1):
        row = []
        for lo in range(int(np.floor(w)), int(np.floor(e - 1e-9)) + 1):
            t = f'N{la:02d}_00_E{lo:03d}'; f = W + f'dem/{t}.tif'
            if not os.path.exists(f): urllib.request.urlretrieve(URL.format(t), f)
            row.append(cv2.imread(f, cv2.IMREAD_UNCHANGED))
        rows.append(np.hstack(row))
    a = np.vstack(rows); W0, N0 = int(np.floor(w)), int(np.floor(n - 1e-9)) + 1
    x0, x1 = round((w - W0) / SEC), round((e - W0) / SEC); y0, y1 = round((N0 - n) / SEC), round((N0 - s) / SEC)
    return a[y0:y1, x0:x1].astype(np.float32), W0 + x0 * SEC, N0 - y0 * SEC

def land(z, min_cells=12):
    m = ndi.binary_opening(z > .6, iterations=1) | (z > 2); m = ndi.binary_fill_holes(m)
    l, n = ndi.label(m); ok = np.r_[False, ndi.sum(m, l, range(1, n + 1)) >= min_cells]
    return ok[l]

def slope_class(z, lat, sigma=.3):
    """1 to 5: under 8, 8-18, 18-30, 30-50 and above 50 percent."""
    z = cv2.GaussianBlur(z, (0, 0), sigma)
    gy, gx = np.gradient(z, 30.87, 30.92 * np.cos(np.radians(lat)))
    return np.digitize(np.hypot(gx, gy) * 100, [8, 18, 30, 50]) + 1

def slope(trace):
    parts = [[] for _ in range(5)]
    for n, box in ISLANDS.items():
        z, w, t = dem(box); m = land(z); c = slope_class(z, box[1])
        build.GEOS[n] = {'lon': (w + SEC / 2, SEC), 'lat': (t - SEC / 2, -SEC)}
        for i in range(5): parts[i] += trace(n, m & (c == i + 1), min_px=2)
        print(n, 'km2 %.2f' % (m.sum() * .9477e-3), 'max %.0f m' % z[m].max(), [round(float((c[m] == i + 1).mean() * 100), 1) for i in range(5)])
    return parts

def coastal(trace):
    a = load('island_coastal'); x0, y0, x1, y1 = FRAME
    k = np.zeros(a.shape[:2], bool); k[y0:y1, x0:x1] = True
    d = np.stack([np.abs(a - np.array(c, np.int16)).max(-1) for c in FEAT], -1)
    feats = [(d[..., i] < 40) & (d.argmin(-1) == i) & k for i in range(3)]
    line = (a.max(-1) < 90) & k; sea = near(a, WATER, 40) & k
    full = ndi.binary_fill_holes(ndi.binary_closing(sea | line | feats[0] | feats[1] | feats[2], iterations=1)) & k
    full = ndi.binary_erosion(full, iterations=1)
    l, n = ndi.label(full)
    for i in range(1, n + 1):                                    # the corner of the main group's waters is already mapped
        ys, xs = np.where(l == i)
        if xs.max() > x1 - 4 or len(ys) < 60: full[l == i] = False
    # The inset is coarse, so work at 16 times its resolution and cut every class along the real shores: waters, corals and
    # seagrass keep to the sea; mangrove keeps to low ground (surface under 10 m). On Mapun that leaves 6.0 km2, against
    # 5.8 km2 of mangrove in OpenStreetMap, and covers 75% of it.
    F = 16; up = lambda m, lv: cv2.GaussianBlur(cv2.resize(m[y0:y1, x0:x1].astype(np.uint8) * 255, None, fx=F, fy=F, interpolation=cv2.INTER_LINEAR), (0, 0), F * .4) > lv
    (la, lk), (ta, tk) = build.GEOS['inset']['lon'], build.GEOS['inset']['lat']
    lon0, lat0 = la + lk * (x0 - .5 + .5 / F), ta + tk * (y0 - .5 + .5 / F)
    build.GEOS['inset16'] = {'lon': (lon0, lk / F), 'lat': (lat0, tk / F)}
    out = [up(f, 90) for f in feats] + [up(full, 127)]
    lon, lat = lon0 + lk / F * np.arange(out[0].shape[1]), lat0 + tk / F * np.arange(out[0].shape[0])
    dry, low = np.zeros(out[0].shape, bool), np.zeros(out[0].shape, bool)
    for box in ISLANDS.values():
        z, w, t = dem(box); m = land(z)
        ix = np.floor((lon - w) / SEC).astype(int); iy = np.floor((t - lat) / SEC).astype(int)
        sx = np.where((ix >= 0) & (ix < z.shape[1]))[0]; sy = np.where((iy >= 0) & (iy < z.shape[0]))[0]
        cut = np.ix_(iy[sy], ix[sx]); dry[np.ix_(sy, sx)] |= m[cut]; low[np.ix_(sy, sx)] |= (m & (z < 10))[cut]
    for i in (0, 2, 3): out[i] &= ~dry
    out[1] &= low
    return [trace('inset16', m, min_px=6, blur=.8) for m in out]

def admin(trace):
    """The five Turtle Islands that the administrative map leaves out, for the Tawi-Tawi province area."""
    out = []
    for n, box in ISLANDS.items():
        if n in ('mapun', 'taganak'): continue
        z, w, t = dem(box); build.GEOS[n] = {'lon': (w + SEC / 2, SEC), 'lat': (t - SEC / 2, -SEC)}; out += trace(n, land(z), min_px=5)
    return [[]] * 5 + [out]

RELIEF = {'mapun': (118.36, 6.85, 118.60, 7.20), 'taganak': (118.29, 6.055, 118.335, 6.10), 'turtle-west': (118.05, 6.17, 118.165, 6.30), 'baguan': (118.43, 6.09, 118.465, 6.12)}
def relief():
    """Hill shading in the style of the location map: dark where shaded, light where lit, clear where flat."""
    merc = lambda v: np.log(np.tan(np.pi / 4 + np.radians(v) / 2)); imerc = lambda y: np.degrees(2 * np.arctan(np.exp(y)) - np.pi / 2)
    for n, box in RELIEF.items():
        z, w, t = dem(box); m = np.zeros(z.shape, bool)
        for q in ISLANDS.values():                               # keeps Malaysian islands in the box out
            i0, i1 = int(round((q[0] - w) / SEC)), int(round((q[2] - w) / SEC)); j0, j1 = int(round((t - q[3]) / SEC)), int(round((t - q[1]) / SEC))
            if i1 > 0 and j1 > 0 and i0 < z.shape[1] and j0 < z.shape[0]: m[max(j0, 0):j1, max(i0, 0):i1] = True
        m &= land(z); zs = cv2.GaussianBlur(z, (0, 0), .8)
        gy, gx = np.gradient(zs, 30.87, 30.7); az, alt = np.radians(315), np.radians(45); ex = 2.0
        nx, ny, nz = -gx * ex, gy * ex, 1.0; s = (nx * np.sin(az) + ny * np.cos(az)) * np.cos(alt) + nz * np.sin(alt)
        dv = (s / np.sqrt(nx ** 2 + ny ** 2 + 1) - np.sin(alt)).astype(np.float32) * m
        q = 2 if n == 'mapun' else 4; h, wd = z.shape[0] * q, z.shape[1] * q
        lat = imerc(merc(box[3]) - (np.arange(h) + .5) * (merc(box[3]) - merc(box[1])) / h); lon = box[0] + (np.arange(wd) + .5) * (box[2] - box[0]) / wd
        X, Y = np.meshgrid(((lon - w) / SEC - .5).astype(np.float32), ((t - lat) / SEC - .5).astype(np.float32))
        d = cv2.remap(dv, X, Y, cv2.INTER_CUBIC); g = np.where(d < 0, 0, 255)
        img = np.dstack([g, g, g, np.clip(np.abs(d) * 420, 0, 190)]).astype(np.uint8)
        fn = f'relief-{n}.webp'; cv2.imwrite(OUT + fn, img, [cv2.IMWRITE_WEBP_QUALITY, 80]); print(fn, img.shape, os.path.getsize(OUT + fn) // 1024, 'KB')

if __name__ == '__main__':
    print('inset fit, km per control island:', residuals_km().round(2), 'scale m/px', _lon[0] * 110000, -_lat[0] * 110600)
    relief()
