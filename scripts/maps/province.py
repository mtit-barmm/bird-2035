"""One province's share of the territorial map, for a provincial outlook page.

Reads the finished layers (public/assets/maps/bpda), the DATA object in public/bird-territorial-orchestration.html and
the KPI registry, and writes public/assets/maps/<province>.json for public/assets/province-map.js.
Needs only the Python standard library, not the BPDA sheets. Run again after either source changes:

    python3 scripts/maps/province.py
"""
import json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PUB = os.path.join(ROOT, 'public')

PROVINCES = {
    'Basilan': {
        'box': [121.2, 6.0, 122.6, 7.05],              # first point of a shape decides whether it belongs here
        'relief': {'url': 'bpda/relief-basilan.webp', 'box': [121.30, 6.20, 122.50, 6.95]},
        # already on the map: the hub is listed again as a proposed ecozone, the port is a KPI site
        'skip': {'Lamitan agro-industrial hub', 'Port of Lamitan'},
        # The provincial role: what arrives, what leaves. kind: value (goods) or power or trade (planned link)
        'nodes': [['Bongao, Tawi-Tawi', 119.784, 5.073], ['Port of Lamitan', 122.13744, 6.65861], ['Polloc Freeport', 124.2276, 7.3389],
                  ['Zamboanga City', 122.0790, 6.9214], ['Sandakan, Sabah', 118.1172, 5.8394]],
        'flows': [['Bongao, Tawi-Tawi', 'Port of Lamitan', 'value', 'Seaweed from Tawi-Tawi arrives by sea'],
                  ['Port of Lamitan', 'Polloc Freeport', 'value', 'Seaweed, rubber, coconut and fish go on to halal processing and export'],
                  ['Zamboanga City', 'Port of Lamitan', 'power', 'Planned ₱6.67B power interconnection (ZBIP) and proposed bridge'],
                  ['Port of Lamitan', 'Sandakan, Sabah', 'trade', 'BIMP-EAGA trade with Sabah']],
    },
}


def load(*p):
    return json.load(open(os.path.join(PUB, *p), encoding='utf-8'))


def territorial():
    html = open(os.path.join(PUB, 'bird-territorial-orchestration.html'), encoding='utf-8').read()
    return json.JSONDecoder().raw_decode(html, html.index('const DATA = ') + len('const DATA = '))[0]


def clip(layer, box):
    q = layer['q']
    inside = lambda p: box[0] <= p[0][0] / q <= box[2] and box[1] <= p[0][1] / q <= box[3]
    return {'q': q, 'classes': {c: [p for p in polys if inside(p)] for c, polys in layer['classes'].items()}}


def shares(layer):
    """Share of the mapped area in each class, in whole per cent."""
    def ring(r):
        x = y = 0; pts = []
        for i in range(0, len(r), 2):
            x += r[i]; y += r[i + 1]; pts.append((x, y))
        return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1]))) / 2
    area = {c: sum(ring(p[0]) - sum(map(ring, p[1:])) for p in polys) for c, polys in layer['classes'].items()}
    total = sum(area.values())
    return {c: round(a / total * 100) for c, a in area.items()}


def build(name, cfg):
    data, reg = territorial(), load('data', 'bird-kpi-registry.json')
    people = dict(reg['provinces'][name]['population']['rows'])
    mine = lambda p: p.get('province', p.get('prov')) == name
    towns = []
    for f in data['muni']['features']:
        p = f['properties']
        if mine(p):
            km = re.search(r'Land area ([\d,.]+) km²', p['info'])
            towns.append({'type': 'Feature', 'properties': {'name': p['name'], 'lon': p['lon'], 'lat': p['lat'], 'url': p['url'],
                          'area': float(km.group(1).replace(',', '')), 'people': people[p['name']]}, 'geometry': f['geometry']})
    assert len(towns) == len(people), 'every town needs a population'
    slope, coastal = clip(load('assets', 'maps', 'bpda', 'slope.json'), cfg['box']), clip(load('assets', 'maps', 'bpda', 'coastal.json'), cfg['box'])
    themes = data['planThemes']
    plans = [{**{k: p[k] for k in ('name', 'place', 'status', 'what', 'src', 'url', 'approx', 'lon', 'lat')}, 'icon': themes[p['t']]['icon'], 'theme': themes[p['t']]['label']}
             for p in data['plans'] if mine(p) and p['name'] not in cfg['skip']]
    links = lambda i: [[k['id'], k['name']] for k in reg['kpis'] if i in k['sites']]
    outline = next(f for f in data['prov']['features'] if f['properties']['name'] == name)
    out = {
        'name': name,
        'outline': {'type': 'Feature', 'properties': {}, 'geometry': outline['geometry']},
        'neighbours': {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {'name': b['name']}, 'geometry': b['geometry']} for b in reg['boundaries'] if b['name'] != name]},
        'towns': {'type': 'FeatureCollection', 'features': towns},
        'slope': slope, 'slopeShare': shares(slope), 'coastal': coastal, 'relief': cfg['relief'],
        'plans': plans,
        'sites': [{'name': s['name'], 'lon': s['lon'], 'lat': s['lat'], 'kpis': links(s['id'])} for s in reg['sites'] if s['province'] == name],
        'nodes': cfg['nodes'], 'flows': cfg['flows'],
    }
    path = os.path.join(PUB, 'assets', 'maps', name.lower().replace(' ', '-') + '.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{os.path.relpath(path, ROOT)}: {os.path.getsize(path) // 1024} KB, {len(towns)} towns, {len(plans)} masterplan sites, {len(out["sites"])} KPI sites, slope {out["slopeShare"]}')


if __name__ == '__main__':
    for n, c in PROVINCES.items():
        build(n, c)
