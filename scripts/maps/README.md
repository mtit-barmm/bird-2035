# BPDA map layers

Turns six BPDA Map Team sheets (NAMRIA data) into the switchable layers and enlarged sheets on
`public/bird-territorial-orchestration.html`. Output goes to `public/assets/maps/bpda/`.

| File | Content |
|---|---|
| `slope.json` | Five slope classes, traced from the mainland and island slope sheets; Mapun and the Turtle Islands computed from Copernicus GLO-30 |
| `coastal.json` | Corals, mangrove, seagrass and seaweeds, municipal waters, traced from the two coastal sheets, with Mapun and the Turtle Islands from the inset |
| `admin.json` | Five provinces and the Special Geographic Area, traced from the administrative map |
| `relief-*.webp` | Hill shading from the location map (Copernicus GLO-30 for Mapun and the Turtle Islands), on a clear background |
| `sheet-*.webp` | The six complete sheets at twice the original size, with stronger contrast; `-small` files are thumbnails |

The JSON layers are vector shapes, so their edges stay sharp at any zoom.

## Rebuild

Put the six PNG sheets (not committed) in `.bpda-src/`, or set `BPDA_SRC`, as `admin.png`, `location.png`,
`island_coastal.png`, `island_slope.png`, `mainland_coastal.png` and `mainland_slope.png`. Then, in `scripts/maps`
(Python with numpy, scipy, pillow and opencv-python-headless):

```
python3 classgrid.py    # which land is BARMM, Sulu or other, on a 0.002 degree grid
python3 fit.py          # first fit of the two mainland sheets, which have no grid lines
python3 refine.py       # finer fit of the mainland slope sheet to the PSGC boundaries (overlap 94%)
python3 coast.py        # fit of the mainland coastal sheet to the slope sheet's shoreline (median gap 74 m)
python3 vectors.py      # slope.json, coastal.json, admin.json
python3 sheets_out.py   # relief and enlarged sheets
```

For the map on a provincial outlook page, `python3 scripts/maps/province.py` (standard library only, no sheets needed) cuts one
province's layers, towns and sites into `public/assets/maps/<province>.json`, drawn by `public/assets/province-map.js`. Run it again
after the layers, the territorial page's `DATA` or the KPI registry change. Provinces are listed at the top of the script.

`outer_islands.py` supplies Mapun and the Turtle Islands to `vectors.py` and `sheets_out.py`, and downloads two Copernicus tiles on first use.
`build.py` holds the shared masks that the last two scripts use.

## Rules applied

- Sheets with grid lines are placed from those lines. The two mainland sheets are fitted as above.
- Sulu and Isabela City are outside BARMM and are left out of every layer. The complete sheets still show them.
- Titles, legends, insets, logos and labels are removed from the layers. Waters hidden by the compass rose (Basilan)
  and the scale bar (mainland coast) are filled in from the water around them.
- Mapun and the Turtle Islands: the coastal sheet's inset is placed on ten known islands (largest error 0.65 km, about one inset pixel).
  Corals, seagrass and waters are trimmed to the sea, and mangrove to ground under 10 m. Slope uses the sheets' five classes on a
  30 m surface model. Tested on Tawi-Tawi island, 79% of cells fall in the same or the next class as the BPDA sheet, and the model reads gentler.
- Credit for those islands: "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018
  provided under COPERNICUS by the European Union and ESA; all rights reserved". Island name positions: © OpenStreetMap contributors (ODbL).
- The coastal sheets' percentage shares include Sulu and are not repeated on the page.

## Other data on the map

- Indicators by location: `public/data/bird-kpi-registry.json` (places, links, yearly planning values). The investment priority of each
  indicator is in `DATA.priorities` in the page, from the registry's KPI-Location Crosswalk. Links are planning relationships, not projects.
- All 119 locations: names, categories, descriptions and pop-up text from `barmm-3d-map.csv`; coordinates from the registry's Map Location Atlas.
- Facts in the Mapun and Turtle Islands pop-ups: public sources linked in each pop-up, checked 22 December 2026.
