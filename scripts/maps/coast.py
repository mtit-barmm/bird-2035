"""Refit the mainland coastal sheet on the shoreline of the mainland slope sheet (scale, longitude, latitude)."""
from scipy import ndimage as ndi
from scipy.optimize import minimize
from common import *
from fit import slope_mask, sheet_keep

F = json.load(open(W + 'fits.json'))
s = load('mainland_slope')
land = ndi.binary_closing(slope_mask(s) & sheet_keep('mainland_slope', s), iterations=3)
land = ndi.binary_fill_holes(land)
(la, lk), (ta, tk) = F['mainland_slope']['lon'], F['mainland_slope']['lat']
edge = land & ~ndi.binary_erosion(land)
dist = ndi.distance_transform_edt(~edge).astype(np.float32) * abs(tk) * 110.6   # km to the BARMM land edge

c = load('mainland_coastal'); keep = sheet_keep('mainland_coastal', c)
r, g, b = c[..., 0], c[..., 1], c[..., 2]
grey = (np.abs(r - g) < 22) & (np.abs(g - b) < 22) & (r > 60) & (r < 246) & keep
grey = ndi.binary_opening(grey, iterations=3)
lab, n = ndi.label(grey); size = ndi.sum(grey, lab, np.arange(1, n + 1)); grey = lab == 1 + int(np.argmax(size))
wat = near(c, (136, 224, 248), 14)
relief = (b - r > 40) & (b > 90) & (np.abs(c - np.array((136, 224, 248))).max(-1) > 14) & keep     # tinted relief of Bongo Island
relief = ndi.binary_opening(relief, iterations=3); lab, n = ndi.label(ndi.binary_closing(relief, iterations=4))
size = ndi.sum(relief, lab, np.arange(1, n + 1)); bongo = lab == 1 + int(np.argmax(size))
def rim(m, near_mask, it):
    e = m & ~ndi.binary_erosion(m); return np.argwhere(e & ndi.binary_dilation(near_mask, iterations=it))
H = c.shape[0]
P1 = rim(grey, wat, 18); P1 = P1[(P1[:, 0] > .13 * H) & (P1[:, 0] < .97 * H)]
P2 = np.argwhere(bongo & ~ndi.binary_erosion(bongo))
rng = np.random.default_rng(0)
P = np.vstack([P1[rng.choice(len(P1), 4000)], P2[rng.choice(len(P2), 1500)]])
def d(p):
    lon = p[0] + (P[:, 1]) * p[2] * 1e-4; lat = p[1] - P[:, 0] * p[2] * 1e-4
    return ndi.map_coordinates(dist, [(lat - ta) / tk, (lon - la) / lk], order=1, mode='nearest')
cost = lambda p: np.minimum(d(p), 3).mean()
best = None
for k in np.arange(2.9, 3.81, .1):
    (l0, k0), (t0, _) = F['mainland_coastal']['lon'], F['mainland_coastal']['lat']
    cx, cy = c.shape[1] * .75, H * .5                      # hold the sheet's coast centre while scale changes
    for dx in (-.03, 0, .03):
        for dy in (-.04, 0, .04):
            p0 = [l0 + cx * (k0 - k * 1e-4) + dx, t0 - cy * (k0 - k * 1e-4) + dy, k]
            q = minimize(cost, p0, method='Nelder-Mead', options=dict(initial_simplex=[p0, [p0[0] + .02, p0[1], k], [p0[0], p0[1] + .02, k], [p0[0], p0[1], k + .05]], maxiter=250))
            if best is None or q.fun < best.fun: best = q; print(round(k, 2), q.x, round(q.fun, 3))
p = best.x; e = d(p)
print('m/px', p[2] * 1e-4 * 110600, 'median km', np.median(e), 'Bongo median km', np.median(e[4000:]), 'p90', np.percentile(e, 90))
F['mainland_coastal'] = {'lon': [p[0], p[2] * 1e-4], 'lat': [p[1], -p[2] * 1e-4]}
json.dump(F, open(W + 'fits.json', 'w'), indent=1)
