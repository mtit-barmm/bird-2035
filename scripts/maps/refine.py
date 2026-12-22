import numpy as np, json
from scipy import ndimage as ndi
from common import *
from fit import slope_mask, sheet_keep
F = json.load(open(W + 'fits.json'))
names = ['Lanao del Sur', 'Maguindanao del Norte', 'Maguindanao del Sur', 'Special Geographic Area']
a = load('mainland_slope'); m = ndi.binary_closing(slope_mask(a) & sheet_keep('mainland_slope', a), iterations=2)
m4 = m[::2, ::2]
def score(lon0, lat0, k):
    to = lambda x, y: ((x - lon0) / k / 2, (y - lat0) / -k / 2)
    r = raster_geojson(names, grid=False, to_px=to, shape=m4.shape)
    return (m4 & r).sum() / (m4 | r).sum()
lon0, k = F['mainland_slope']['lon']; lat0 = F['mainland_slope']['lat'][0]
best = (score(lon0, lat0, k), lon0, lat0, k)
for it in range(3):
    st = [0.0012, 0.0005, 0.0002][it]
    for dl in (-st, 0, st):
        for dt in (-st, 0, st):
            for dk in (0.997, 1, 1.003) if it < 2 else (1,):
                s = score(best[1] + dl, best[2] + dt, best[3] * dk)
                if s > best[0]: best = (s, best[1] + dl, best[2] + dt, best[3] * dk)
print('slope refined IoU', round(best[0], 4), best[1:])
F['mainland_slope'] = {'lon': (best[1], best[3]), 'lat': (best[2], -best[3])}
json.dump(F, open(W + 'fits.json', 'w'), indent=1)
