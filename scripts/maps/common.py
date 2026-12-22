"""Shared helpers for turning the BPDA map sheets into georeferenced MapLibre layers."""
import json
import numpy as np
from PIL import Image, ImageDraw

import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
W = os.environ.get('BPDA_SRC', os.path.join(ROOT, '.bpda-src')).rstrip('/') + '/'
GEOJSON = os.path.join(ROOT, 'public', 'assets', 'barmm-provinces-psgc-2026q3.geojson')
S = 1.529  # chat-preview coordinates -> full-resolution pixels (landscape sheets)
SP = 1.533  # same for the portrait (mainland) sheets

# Graticule fits (pixel -> degree), measured from the grid lines on each sheet.
def lin(p0, v0, p1, v1):
    k = (v1 - v0) / (p1 - p0)
    return v0 - p0 * k, k  # value = a + k * pixel

GEO = {
    'admin':          {'lon': lin(915, 120, 2936, 124),  'lat': lin(411, 8, 1423, 6)},
    'location':       {'lon': lin(634, 120, 2760, 124.5), 'lat': lin(764, 7.5, 2177, 4.5)},
    'island_coastal': {'lon': lin(338, 119, 2845, 122),  'lat': lin(865, 6, 1697, 5)},
    'island_slope':   {'lon': lin(873, 120, 2805, 122),  'lat': lin(968, 6, 1932, 5)},
}

def load(name):
    return np.asarray(Image.open(W + name + '.png').convert('RGB')).astype(np.int16)

def rect_mask(shape, rects, scale, frame=None):
    """Boolean mask: True where pixels may be kept. rects/frame are in chat-preview coordinates."""
    H, Wd = shape[:2]
    m = np.zeros((H, Wd), bool) if frame else np.ones((H, Wd), bool)
    if frame:
        x0, y0, x1, y1 = [int(v * scale) for v in frame]
        m[y0 + 6:y1 - 6, x0 + 6:x1 - 6] = True
    for r in rects:
        x0, y0, x1, y1 = [int(v * scale) for v in r]
        m[max(0, y0):y1, max(0, x0):x1] = False
    return m

def near(a, rgb, tol):
    return (np.abs(a - np.array(rgb, np.int16)).max(-1) <= tol)

# Lon/lat analysis grid shared by every sheet
G0 = dict(lon0=117.6, lon1=126.2, lat0=4.2, lat1=9.2, res=0.002)
GW = int(round((G0['lon1'] - G0['lon0']) / G0['res']))
GH = int(round((G0['lat1'] - G0['lat0']) / G0['res']))

def grid_xy(lon, lat):
    return (lon - G0['lon0']) / G0['res'], (G0['lat1'] - lat) / G0['res']

def raster_geojson(names=None, grid=True, to_px=None, shape=None):
    """Rasterise the PSGC provinces (Sulu and Isabela City already excluded)."""
    gj = json.load(open(GEOJSON))
    if grid:
        img = Image.new('L', (GW, GH), 0); f = grid_xy
    else:
        img = Image.new('L', (shape[1], shape[0]), 0); f = to_px
    d = ImageDraw.Draw(img)
    for ft in gj['features']:
        if names and ft['properties']['name'] not in names:
            continue
        g = ft['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        for poly in polys:
            for i, ring in enumerate(poly):
                pts = [tuple(np.round(f(x, y), 2)) for x, y in ring]
                if len(pts) > 2:
                    d.polygon(pts, fill=0 if i else 1)
    return np.asarray(img).astype(bool)

def sheet_to_grid(name, mask):
    """Resample a boolean mask from a graticuled sheet onto the lon/lat grid (nearest)."""
    (la, lk), (ta, tk) = GEO[name]['lon'], GEO[name]['lat']
    lon = G0['lon0'] + (np.arange(GW) + .5) * G0['res']
    lat = G0['lat1'] - (np.arange(GH) + .5) * G0['res']
    px = np.round((lon - la) / lk).astype(int); py = np.round((lat - ta) / tk).astype(int)
    H, Wd = mask.shape
    okx = (px >= 0) & (px < Wd); oky = (py >= 0) & (py < H)
    out = np.zeros((GH, GW), bool)
    sub = mask[np.clip(py, 0, H - 1)][:, np.clip(px, 0, Wd - 1)]
    out[:] = sub & oky[:, None] & okx[None, :]
    return out
