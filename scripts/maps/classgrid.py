import numpy as np
from scipy import ndimage as ndi
from common import *
from sheets import SHEETS

def keepmask(name, a):
    s = SHEETS[name]; return rect_mask(a.shape, s['rects'], s['scale'], s['frame'])

ad = load('admin'); km = keepmask('admin', ad)
fills = [(179,226,205),(203,213,232),(244,202,228),(230,245,201),(255,242,174)]
barmm_ad = np.zeros(ad.shape[:2], bool)
for c in fills: barmm_ad |= near(ad, c, 10)
# Tawi-Tawi grey equals an anti-aliased outline on white: keep only solid fills
barmm_ad |= ndi.binary_opening(near(ad, (204,204,204), 6), iterations=3)
barmm_ad &= km
sulu_ad = near(ad, (241,226,204), 8) & km
lo = load('location'); kl = keepmask('location', lo)
other_lo = near(lo, (250,250,204), 8) & kl
gj = raster_geojson()
B = gj | sheet_to_grid('admin', barmm_ad)
Su = sheet_to_grid('admin', sulu_ad) & ~gj
Ot = sheet_to_grid('location', other_lo) & ~B & ~Su
# clean speckle
Ot = ndi.binary_opening(Ot, iterations=1)
cls = np.zeros((GH, GW), np.uint8); cls[Ot] = 3; cls[Su] = 2; cls[B] = 1
d, (iy, ix) = ndi.distance_transform_edt(cls == 0, return_indices=True)
nearest = cls[iy, ix]
np.save(W + 'nearest.npy', nearest); np.save(W + 'cls.npy', cls)
print('cells', GW, GH, 'BARMM', B.sum(), 'Sulu', Su.sum(), 'Other', Ot.sum())
pal = np.array([[220,235,245],[40,140,90],[230,170,60],[150,150,150]], np.uint8)
viz = pal[nearest].copy(); viz[cls == 1] = [10,80,50]; viz[cls == 2] = [200,110,0]; viz[cls == 3] = [90,90,90]
Image.fromarray(viz).resize((GW//3, GH//3)).save(W + 'cls_viz.png')
