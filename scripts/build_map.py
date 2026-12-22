import json,csv
from shapely.geometry import shape,mapping
from shapely import set_precision
G='/home/claude/geo/'
FE='https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/'
def fe(n,default=False):
    f=n.lower().replace(' ','_')+('_3d_default.png' if default else '_3d.png')
    return FE+n.replace(' ','%20')+('/Default' if default else '')+'/3D/'+f
PSA='https://psa.gov.ph/classification/psgc/'
# province palette + context (PSA; BIRD report)
P={1900700000:('Basilan','#C9A84C','Rubber (≈48,366 ha) and coconut; ZBIP interconnection to the Mindanao grid. Isabela City is excluded (Region IX).','10.4% (2023: 33.7%)','₱23.15B'),
   1903600000:('Lanao del Sur','#0284C7','Lake Lanao and the Agus hydropower cascade; Marawi rehabilitation; Maranao crafts and trade.','3.2% (2023: 12.1%)','₱75.38B'),
   1907000000:('Tawi-Tawi','#A855F7','About 40% of national seaweed output; gateway to Sabah and BIMP-EAGA.','11.6% (2023: 32.3%)','₱25.79B'),
   1908700000:('Maguindanao del Norte','#0F766E','Polloc Freeport, Cotabato City and the Iranun corridor; largest provincial economy.','19.0% (2023: 28.4%)','₱81.91B'),
   1908800000:('Maguindanao del Sur','#059669','Rice and corn basin; agriculture is about 53% of provincial output; Liguasan Marsh.','17.8% (2023: 32.1%)','₱39.54B'),
   1999900000:('Special Geographic Area','#E8C560','Eight municipalities created in 2024 from 63 barangays formerly in Cotabato province; administered by BARMM.','n/a (not reported separately)','n/a')}
CAP={1903617000:'Provincial capital',1908705000:'Provincial capital',1908802000:'Provincial capital',1907002000:'Provincial capital',1908703000:'Regional seat'}
rows=[]
H=['Names (City, Province, Marker)','Longitude','Latitude','Icon URL','Province Geometry','Color','Descriptions','URL','Category','Size','Info for Popups']
reg=json.load(open(G+'provdists-region-1900000000.0.001.json'))
for f in reg['features']:
    pr=f['properties']; code=pr['adm2_psgc']; name,col,desc,pov,gdp=P[code]
    geom=set_precision(shape(f['geometry']),0.0005)
    pt=geom.representative_point(); muni=json.load(open(G+f'municities-provdist-{code}.0.01.json'))['features']
    nc=sum(1 for m in muni if m['properties']['geo_level']=='City'); nm=len(muni)-nc
    rows.append([name,round(pt.x,4),round(pt.y,4),fe('World map'),json.dumps(mapping(geom),separators=(',',':')),col,desc,
      PSA+f'citimuni/{code}','Province' if code!=1999900000 else 'Special Geographic Area',20,
      f"PSGC {code} | Area {pr['area_km2']:,} km² | {nm} municipalities{', '+str(nc)+' city' if nc else ''} | Family poverty 2025: {pov} | GDP 2023: {gdp}"])
for code,(pname,col,*_) in P.items():
    for m in json.load(open(G+f'municities-provdist-{code}.0.01.json'))['features']:
        pr=m['properties']; c=pr['adm3_psgc']; nm=pr['adm3_en']; pt=shape(m['geometry']).representative_point()
        cat=CAP.get(c,'City' if pr['geo_level']=='City' else 'Municipality')
        icon={'Regional seat':fe('Classical building'),'Provincial capital':fe('Office building'),'City':fe('Cityscape'),'Municipality':fe('Round pushpin')}[cat]
        size={'Regional seat':12,'Provincial capital':9,'City':8,'Municipality':4}[cat]
        note={'Regional seat':'Seat of the Bangsamoro Government (Bangsamoro Government Center). Independent component city; PSGC lists it under Maguindanao del Norte.',
              'Provincial capital':f'Capital of {pname}.','City':'Component city.','Municipality':''}[cat]
        rows.append([nm,round(pt.x,4),round(pt.y,4),icon,'',col,f'{cat} in {pname}. {note}'.strip(),PSA+f'barangays/{c}',cat,size,
                     f"PSGC {c} | {pname} | Land area {pr['area_km2']:,} km²"])
# strategic investment and resource sites (verified point coordinates unless marked)
S=[('Polloc Freeport and Port',124.2276,7.3389,'Ship','Freeport and seaport in Parang, Maguindanao del Norte; operating since 1980; under BEZA.','https://dlca.logcluster.org/node/312','Logistics Cluster port assessment (7.33894, 124.2276)','#0F766E'),
   ('Port of Lamitan',122.1374,6.6586,'Anchor','Main BARMM seaport on Basilan, managed by BEZA.','https://dlca.logcluster.org/print-preview-current-section/1863','Logistics Cluster port assessment (6.65861, 122.13744)','#C9A84C'),
   ('Agus I Hydroelectric Plant',124.2863,8.0039,'High voltage','80 MW run-of-river plant at the Lake Lanao outlet, Marawi; first of the Agus cascade.','https://gem.wiki/Agus_1_hydroelectric_plant','Global Energy Monitor (8.0039, 124.2863)','#0284C7'),
   ('Liguasan Marsh',124.6167,6.9667,'Herb','Largest marsh in Mindanao (≈2,200 km²); freshwater fisheries, biodiversity and natural gas potential; spans Maguindanao del Sur and the SGA.','https://en.wikipedia.org/wiki/Liguasan_Marsh','Marsh centre point (6.9667, 124.6167); approximate','#059669'),
]
for nm,lon,lat,ic,desc,url,src,col in S:
    rows.append([nm,lon,lat,fe(ic),'',col,desc,url,'Strategic site',10,f'Coordinates: {src}'])
mat=[r for r in rows if r[0]=='Matanog'][0]
rows.append(
 ['Wow Matanog SEZ and Bangsamoro Halal Park',mat[1],mat[2],fe('Rosette'),'','#C9A84C','Special economic zone and halal park in Matanog, Maguindanao del Norte; groundbreaking 10–11 Nov 2025 with foreign investor MOUs.',
  'https://mindanews.com/business/2025/11/foreign-investors-enter-into-mous-for-economic-zone-halal-park-in-matanog/','Strategic site',10,
  'Location: Matanog municipality (exact site coordinates not published; marker at municipal interior point)'])
with open('/home/claude/out/barmm-3d-map.csv','w',newline='',encoding='utf-8') as f:
    w=csv.writer(f); w.writerow(H); w.writerows(rows)
# standalone GeoJSON for Flourish region layer
fc={'type':'FeatureCollection','features':[{'type':'Feature','properties':{'name':r[0],'psgc':r[10].split()[1],'color':r[5]},'geometry':json.loads(r[4])} for r in rows if r[4]]}
json.dump(fc,open('/home/claude/out/barmm-provinces-psgc-2026q3.geojson','w'),separators=(',',':'))
print(len(rows),'rows'); import collections; print(collections.Counter(r[8] for r in rows)); print('max geom chars',max(len(r[4]) for r in rows))
