# BPDA map layers

Turns six BPDA Map Team sheets (NAMRIA data) into the switchable layers and enlarged sheets on
`public/bird-territorial-orchestration.html`. Output goes to `public/assets/maps/bpda/`.

| File | Content |
|---|---|
| `slope.json` | Five slope classes, traced from the mainland and island slope sheets |
| `coastal.json` | Corals, mangrove, seagrass and seaweeds, municipal waters, traced from the two coastal sheets |
| `admin.json` | Five provinces and the Special Geographic Area, traced from the administrative map |
| `relief-*.webp` | Hill shading from the location map, on a clear background |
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

`build.py` holds the shared masks that the last two scripts use.

## Rules applied

- Sheets with grid lines are placed from those lines. The two mainland sheets are fitted as above.
- Sulu and Isabela City are outside BARMM and are left out of every layer. The complete sheets still show them.
- Titles, legends, insets, logos and labels are removed from the layers. Waters hidden by the compass rose (Basilan)
  and the scale bar (mainland coast) are filled in from the water around them.
- Mapun and the Turtle Islands are not in the coastal, slope or relief layers: the sheets omit them or show them in an inset.
- The coastal sheets' percentage shares include Sulu and are not repeated on the page.
