# BPDA map layers

Turns six BPDA Map Team sheets (NAMRIA data) into georeferenced, Web-Mercator image tiles for
`public/bird-territorial-orchestration.html` (fieldset "BPDA map layers").

Sources (not committed): put the six PNG sheets in `.bpda-src/` (or set `BPDA_SRC`) as
`admin.png`, `location.png`, `island_coastal.png`, `island_slope.png`, `mainland_coastal.png`,
`mainland_slope.png` (3507 × 2480 / 2480 × 3507, 300 dpi).

```
python3 classgrid.py   # land classes on a 0.002° grid: BARMM (PSGC + admin fills), Sulu, other land; nearest-land index
python3 fit.py         # mainland sheets have no graticule: fit to PSGC boundaries (FFT cross-correlation over scale)
python3 refine.py      # sub-cell IoU refinement of the mainland slope fit (IoU 0.943)
python3 build.py       # masks, Sulu/Isabela City removal, Mercator reprojection, 2× Lanczos upscale, ≤4096 px tiles
```

`build.py` writes `manifest.json` into the source folder; `public/assets/maps/bpda/layers.json` holds the
titles, legends and tile corners the page reads. Unaltered sheets are in `public/assets/maps/bpda/source/`.

Rules applied:
- Graticuled sheets are georeferenced from their grid lines; the two mainland sheets are fitted to PSA PSGC 3Q 2026.
- Sulu and Isabela City are outside BARMM and are removed. Coastal municipal-waters polygons are kept or dropped
  whole, by majority of nearest land; land pixels by their own nearest land.
- Titles, legends, insets, logos, notes and province labels are removed. The coastal sheets' percentage shares
  include Sulu and are not reproduced.
