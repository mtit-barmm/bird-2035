#!/usr/bin/env python3
"""
Builds the context data embedded in public/lidepo-consultation.html.

Sources (all in this repository):
  - public/assets/barmm_3d_map.csv          cities and municipalities per territory (PSA PSGC)
  - public/slides.html  <script id="terrData">  role, anchor, context, GRDP, poverty and masterplan sites
  - public/report/Chapter2.html             Tables 2-12, 2-13 and 2-17 (transcribed below with table numbers)

Usage:
  python3 scripts/lidepo-consultation-data.py            # prints the JSON
  python3 scripts/lidepo-consultation-data.py --write    # replaces the JSON block in the page
"""
import csv, json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
PUB = ROOT / 'public'

TERRS = ['Maguindanao del Norte', 'Maguindanao del Sur', 'Lanao del Sur', 'Basilan', 'Tawi-Tawi', 'Special Geographic Area', 'Cotabato City']
OUTLOOK = {
    'Maguindanao del Norte': 'maguindanao-delnorte-outlook.html',
    'Maguindanao del Sur': 'maguindanao-delsur-outlook.html',
    'Lanao del Sur': 'lanao-delsur-outlook.html',
    'Basilan': 'basilan-outlook.html',
    'Tawi-Tawi': 'tawi-tawi-outlook.html',
    'Special Geographic Area': 'sga-outlook.html',
    'Cotabato City': 'maguindanao-delnorte-outlook.html',
}

# Chapter 2, Table 2-13 (raw material, processing gap, opportunity) and Table 2-12 (endowment, vulnerability).
TABLES = {
    'Maguindanao del Norte': {'raw': 'Rice, corn, coconut', 'gap': 'Limited integrated processing', 'opp': 'Bangsamoro Halal Park (Matanog); coconut products', 'vuln': 'Farm share of the economy is falling as services grow; input costs swing'},
    'Maguindanao del Sur': {'raw': 'Rice and corn (farming is 53% of the economy)', 'gap': 'Little processing; weak roads and storage', 'opp': 'Irrigation, solar drying, drought-tolerant varieties', 'vuln': 'Drought (₱346M crop losses in 2024) and flooding'},
    'Lanao del Sur': {'raw': 'Pineapple, coffee, fish', 'gap': 'Limited cold chain; little canning', 'opp': 'Expansion around the Wao anchor; Lake Lanao fisheries processing', 'vuln': 'Upland erosion, lake-level swings, processing skills gaps'},
    'Basilan': {'raw': 'Rubber (about 48,366 ha), coconut', 'gap': 'Limited local rubber processing', 'opp': 'Integrated rubber processing; biomass energy', 'vuln': 'Pestalotiopsis disease (800+ ha) and ageing trees'},
    'Tawi-Tawi': {'raw': 'Seaweed (about 40% of national output)', 'gap': 'Mostly exported raw', 'opp': 'Seaweed processing linked to managed harvest', 'vuln': 'Heat stress on seaweed; costly island power'},
    'Special Geographic Area': {'raw': 'Rice, corn, banana (Rio Grande basin)', 'gap': 'Little agro-processing', 'opp': 'Agro-industrial corridor; cold-chain hub', 'vuln': 'Unresolved land tenure; new LGUs still building capacity'},
    'Cotabato City': {'raw': 'Trade, services and government', 'gap': 'Processing sits outside the city', 'opp': 'Proposed agro-industrial hub (BEZA); halal testing and Islamic banking already here', 'vuln': 'Flooding; competition for land'},
}
# Chapter 2, Table 2-17 (indicative synthesis, not measured scores).
PROFILE = {
    'Maguindanao del Norte': ['Moderate', 'Strong', 'Moderate', 'Strong'],
    'Maguindanao del Sur': ['Strong', 'Weak', 'Weak', 'Weak'],
    'Lanao del Sur': ['Strong', 'Growing', 'Moderate', 'Moderate'],
    'Basilan': ['Strong', 'Weak', 'Improving', 'Weak'],
    'Tawi-Tawi': ['Strong', 'Weak', 'Very weak', 'Moderate'],
    'Special Geographic Area': ['Strong', 'Weak', 'Weak', 'Moderate'],
}
# Value-chain options: each is raw material → what gets added locally → buyer. Drawn from Tables 2-12 and 2-13,
# the Chapter 2 priority corridors and the masterplan sites. "src" names the evidence shown to participants.
CHAINS = {
    'Maguindanao del Norte': [
        ('Coconut', 'coconut → oil, desiccated coconut and by-products → halal food and cosmetics buyers', 'Table 2-13; Matanog Halal Park'),
        ('Halal meat and poultry', 'livestock and poultry → certified slaughter and processing → UAE and GCC halal market', 'Halal Park; Halal Verification Laboratory'),
        ('Rice and corn', 'palay and corn → milling, drying and feed → regional buyers', 'Table 2-13'),
        ('Coastal fisheries', 'fish catch → cold storage and processing at Polloc → domestic and export buyers', 'Table 2-12; Polloc Freeport'),
    ],
    'Maguindanao del Sur': [
        ('Rice', 'palay → solar drying, milling and storage → regional buyers', 'Table 2-12'),
        ('Corn', 'corn → drying and feed milling → poultry and livestock farms', 'Table 2-12'),
        ('Halal meat', 'cattle and goats → certified slaughter and meat processing → halal buyers', 'Datu Salibo and Datu Saudi Ampatuan facilities'),
        ('Liguasan Marsh fisheries and eco-tourism', 'freshwater fish and birdlife → processing and guided tourism → visitors and buyers', 'Liguasan Marsh sites'),
    ],
    'Lanao del Sur': [
        ('Pineapple and fruit', 'pineapple and fruit → canning and juices around the Wao anchor → domestic and export buyers', 'Table 2-13; Wao corridor'),
        ('Coffee', 'upland coffee → drying, roasting and branding → specialty buyers', 'Tables 2-12 and 2-13'),
        ('Lake Lanao and Illana Bay fish', 'fish → cold chain and processing → markets in Mindanao', 'Table 2-13; freshwater fisheries site'),
        ('Halal food for the UAE', 'local produce → certified halal processing in Marawi → UAE buyers', 'Marawi halal hub site'),
        ('Lake Lanao heritage and eco-tourism', 'lake, crafts and Maranao heritage → tour circuits and hospitality → visitors', 'Lake Lanao circuit site'),
    ],
    'Basilan': [
        ('Rubber', 'latex and cup lumps → sheets and crumb in an integrated plant → manufacturers', 'Table 2-13; Maluso rubber plant'),
        ('Coconut', 'coconut → copra, oil and by-products → processors', 'Table 2-12; Lamitan hub'),
        ('Rubber-wood biomass energy', 'old rubber trees → biomass fuel → local power and processors', 'Table 2-13'),
        ('Seaweed', 'seaweed → drying and first processing in Lamitan → processors', 'Lamitan agro-industrial hub'),
    ],
    'Tawi-Tawi': [
        ('Seaweed', 'seaweed → dried chips and carrageenan → export buyers', 'Table 2-13; Sitangkai seaweed facility'),
        ('Fisheries', 'fish and fingerlings → hatcheries, cold storage and processing → buyers in Mindanao and Sabah', 'Fisheries research centre; hatcheries'),
        ('Halal and heritage tourism', 'Simunul mosque, Bud Bongao, Sitangkai → tours and hospitality → visitors', 'Tourism sites'),
        ('Cross-border trade with Sabah', 'local goods → consolidation and shipping from Bongao → Sabah buyers', 'Bongao port; BIMP-EAGA corridor'),
    ],
    'Special Geographic Area': [
        ('Rice and corn', 'palay and corn → drying and milling → regional buyers', 'Table 2-13'),
        ('Banana', 'banana → packing and chips → domestic and export buyers', 'Table 2-13'),
        ('Cold-chain hub', 'farm produce → cold storage on the central corridor → city markets', 'Table 2-13'),
    ],
    'Cotabato City': [
        ('Halal food services', 'regional produce → certified halal food service and catering → institutions and visitors', 'Halal Verification Laboratory'),
        ('Trade and logistics services', 'goods from the provinces → warehousing and distribution → regional markets', 'Regional seat; Awang Airport'),
        ('Agro-industrial hub', 'farm produce from the region → processing in the proposed BEZA hub → buyers', 'Cotabato City agro-industrial hub'),
    ],
}


def main():
    terr = json.loads(re.search(r'<script type="application/json" id="terrData">(.*?)</script>', (PUB / 'slides.html').read_text(encoding='utf-8'), re.S).group(1))
    prov = {p['n']: p for p in terr['prov']}
    rows = list(csv.DictReader((PUB / 'assets' / 'barmm_3d_map.csv').open(encoding='utf-8')))
    lgus = {t: [] for t in TERRS}
    for r in rows:
        if r['Category'] in ('Municipality', 'City', 'Provincial capital', 'Regional seat'):
            name = r['Name']
            t = r['Province']
            if r['Category'] == 'Regional seat' or name in ('City of Cotabato', 'Cotabato City'):
                t, name = 'Cotabato City', 'Cotabato City'
            if t in lgus and name not in lgus[t]:
                lgus[t].append(name)
    for t in lgus:
        lgus[t] = sorted(lgus[t], key=lambda s: s.replace('City of ', ''))
    sites = {t: [] for t in TERRS}
    for s in terr['sites']:
        t = 'Cotabato City' if s['pl'] == 'Cotabato City' else s['p']
        sites.setdefault(t, []).append({'n': s['n'], 'pl': s['pl'], 'st': s['st'], 'src': s['src'], 't': terr['th'][s['t']]['l']})
    out = {'terr': {}, 'built_from': ['assets/barmm_3d_map.csv', 'slides.html#terrData', 'report/Chapter2.html Tables 2-12, 2-13, 2-17']}
    for t in TERRS:
        p = prov.get('Maguindanao del Norte' if t == 'Cotabato City' else t, {})
        out['terr'][t] = {
            'role': 'Seat of the Bangsamoro Government; administrative and commercial capital' if t == 'Cotabato City' else p.get('role', ''),
            'anchor': 'BIF-Net head office; Bangsamoro Government Center' if t == 'Cotabato City' else p.get('anchor', ''),
            'ctx': 'Regional seat. PSGC lists the city under Maguindanao del Norte; it has its own role in the roadmap.' if t == 'Cotabato City' else p.get('ctx', ''),
            'grdp': '' if t == 'Cotabato City' else p.get('gdp', ''),
            'pov': '16.7% (2023: 33.3%)' if t == 'Cotabato City' else p.get('pov', ''),  # PSA 2025 Full-Year Official Poverty Statistics
            'profile': PROFILE.get(t),
            'table': TABLES[t],
            'chains': [{'k': k, 'path': path, 'src': src} for k, path, src in CHAINS[t]],
            'sites': sites.get(t, []),
            'lgus': lgus[t],
            'outlook': OUTLOOK[t],
        }
    js = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    if '--write' in sys.argv:
        page = PUB / 'lidepo-consultation.html'
        html = page.read_text(encoding='utf-8')
        new, n = re.subn(r'(<script type="application/json" id="ctxData">)(.*?)(</script>)', lambda m: m.group(1) + js + m.group(3), html, flags=re.S)
        assert n == 1, 'ctxData block not found'
        page.write_text(new, encoding='utf-8')
        print('wrote', len(js), 'bytes of context data')
    else:
        print(js)


if __name__ == '__main__':
    main()
