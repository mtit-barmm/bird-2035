"""Shaded-relief overlay from the location map, and enlarged, higher-contrast copies of the six sheets."""
from build import *
RELIEF = {'mainland': (123.70, 6.45, 125.15, 8.25), 'basilan': (121.30, 6.20, 122.50, 6.95), 'tawi-tawi': (119.20, 4.50, 120.75, 5.65)}
GAMMA = {'admin': 2.0, 'location': 1.35, 'island_coastal': 1.25, 'island_slope': 1.35, 'mainland_coastal': 1.25, 'mainland_slope': 1.35}

def relief():
    """Hill shading only: dark pixels where the sheet is shaded, light where it is lit, clear where it is flat."""
    a = load('location')
    border = ndi.binary_dilation(a.min(-1) > 172, iterations=1)              # pale province outlines printed on the sheet
    m = ndi.binary_erosion(mask_location(a), iterations=1) & ~border
    L = cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2LAB)[..., 0].astype(np.float32)
    base = np.median(L[m]); L = cv2.inpaint(np.clip(L, 0, 255).astype(np.uint8), (~m & ndi.binary_dilation(m, iterations=6)).astype(np.uint8), 3, cv2.INPAINT_TELEA).astype(np.float32)
    L = cv2.GaussianBlur(L, (0, 0), .75)
    dv = np.where(m, L - base, 0).astype(np.float32); mf = m.astype(np.float32)
    (la, lk), (ta, tk) = GEO['location']['lon'], GEO['location']['lat']
    merc = lambda lat: np.log(np.tan(np.pi / 4 + np.radians(lat) / 2)); imerc = lambda y: np.degrees(2 * np.arctan(np.exp(y)) - np.pi / 2)
    out = []
    for n, (w, s, e, t) in RELIEF.items():
        W_ = int((e - w) / lk * 3); H_ = int((merc(t) - merc(s)) / np.radians(lk) * 3)
        lon = w + (np.arange(W_) + .5) * (e - w) / W_; lat = imerc(merc(t) - (np.arange(H_) + .5) * (merc(t) - merc(s)) / H_)
        X, Y = np.meshgrid(((lon - la) / lk).astype(np.float32), ((lat - ta) / tk).astype(np.float32))
        d = cv2.remap(dv, X, Y, cv2.INTER_CUBIC); k = np.clip(cv2.remap(mf, X, Y, cv2.INTER_CUBIC), 0, 1)
        al = np.clip(np.abs(d) * np.where(d < 0, 2.6, 2.6), 0, 190) * k
        g = np.where(d < 0, 0, 255)
        img = np.dstack([g, g, g, al]).astype(np.uint8)
        fn = f'relief-{n}.webp'; cv2.imwrite(OUT + fn, img, [cv2.IMWRITE_WEBP_QUALITY, 80])
        out.append(fn); print(fn, img.shape, os.path.getsize(OUT + fn) // 1024, 'KB')

def sheet(n):
    a = cv2.imread(W + n + '.png')
    lut = np.round(255 * (np.arange(256) / 255.) ** GAMMA[n]).astype(np.uint8)
    b = cv2.resize(cv2.LUT(a, lut), None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)
    b = cv2.addWeighted(b, 1.6, cv2.GaussianBlur(b, (0, 0), 1.6), -.6, 0)
    f = n.replace('_', '-')
    cv2.imwrite(OUT + f'sheet-{f}.webp', b, [cv2.IMWRITE_WEBP_QUALITY, 80])
    cv2.imwrite(OUT + f'sheet-{f}-small.webp', cv2.resize(b, None, fx=.2, fy=.2, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 82])
    print(f, b.shape, os.path.getsize(OUT + f'sheet-{f}.webp') // 1024, 'KB')

if __name__ == '__main__':
    t = sys.argv[1:]
    if not t or 'relief' in t:
        import outer_islands
        relief(); outer_islands.relief()
    for n in GAMMA:
        if not t or n in t: sheet(n)
