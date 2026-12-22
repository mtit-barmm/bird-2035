import numpy as np, json, sys
from scipy import ndimage as ndi
from scipy.signal import fftconvolve
from common import *
from sheets import SHEETS

def sheet_keep(name, a):
    s = SHEETS[name]; return rect_mask(a.shape, s['rects'], s['scale'], s['frame'])

SLOPE = [(40,128,184),(168,216,160),(248,248,184),(248,168,96),(208,24,24)]
def slope_mask(a):
    m = np.zeros(a.shape[:2], bool)
    for c in SLOPE: m |= near(a, c, 14)
    return m

def fit(name, img_mask, ref, k0, span=0.06, steps=13):
    best = None
    for s in np.linspace(1 - span, 1 + span, steps):
        k = k0 * s; f = G0['res'] / k              # image px per grid cell
        h, w = img_mask.shape
        M = np.asarray(Image.fromarray(img_mask.astype(np.uint8) * 255).resize((int(w / f), int(h / f)), Image.BILINEAR)) / 255.
        M = M - M.mean()
        cc = fftconvolve(ref - ref.mean(), M[::-1, ::-1], mode='valid')
        iy, ix = np.unravel_index(np.argmax(cc), cc.shape)
        score = cc[iy, ix] / (np.sqrt((M**2).sum()) + 1e-9)
        if best is None or score > best[0]: best = (score, k, ix, iy, f)
    score, k, ix, iy, f = best
    lon0 = G0['lon0'] + ix * G0['res']; lat0 = G0['lat1'] - iy * G0['res']
    return dict(lon=(lon0, k), lat=(lat0, -k), score=float(score))

def iou(name, a_mask, geo, ref_fn):
    (la, lk), (ta, tk) = geo['lon'], geo['lat']
    r = ref_fn(lambda x, y: ((x - la) / lk, (y - ta) / tk), a_mask.shape)
    return (a_mask & r).sum() / (a_mask | r).sum()

if __name__ == "__main__":
  out = {}
  # --- mainland slope: coloured pixels = BARMM mainland land
  a = load('mainland_slope'); m = slope_mask(a) & sheet_keep('mainland_slope', a)
  m = ndi.binary_closing(m, iterations=2)
  names = ['Lanao del Sur', 'Maguindanao del Norte', 'Maguindanao del Sur', 'Special Geographic Area']
  ref = raster_geojson(names).astype(float)
  g = fit('mainland_slope', m, ref, 1 / (18.0 * 110.4))
  g = fit('mainland_slope', m, ref, g['lon'][1], span=0.012, steps=13)
  rf = lambda to_px, shape: raster_geojson(names, grid=False, to_px=to_px, shape=shape)
  print('mainland_slope', g, 'IoU', round(iou('mainland_slope', m, g, rf), 3)); out['mainland_slope'] = g
  # --- mainland coastal: neutral grey relief = land (any owner)
  a = load('mainland_coastal'); k = sheet_keep('mainland_coastal', a)
  r, gg, b = a[..., 0], a[..., 1], a[..., 2]
  land = (np.abs(r - gg) < 22) & (np.abs(gg - b) < 22) & (r > 60) & (r < 246) & k
  land = ndi.binary_opening(land, iterations=2)
  cls = np.load(W + 'cls.npy'); allland = (cls > 0).astype(float)
  g2 = fit('mainland_coastal', land, allland, 1 / (29.3 * 110.4), span=0.08, steps=17)
  g2 = fit('mainland_coastal', land, allland, g2['lon'][1], span=0.012, steps=13)
  print('mainland_coastal', g2); out['mainland_coastal'] = g2
  json.dump(out, open(W + 'fits.json', 'w'), indent=1)
