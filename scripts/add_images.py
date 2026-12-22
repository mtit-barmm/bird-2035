import csv,sys
FE='https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/'
fe=lambda folder,file: FE+folder.replace(' ','%20')+'/3D/'+file
def f(name): return fe(name, name.lower().replace(' ','_')+'_3d.png')
def fd(name): return FE+name.replace(' ','%20')+'/Default/3D/'+name.lower().replace(' ','_')+'_3d_default.png'
FLUENT={
'GRDP, five provinces':f('Chart increasing'),'Investment approvals':f('Handshake'),'Total export value':f('Ship'),
'Islamic banking assets':f('Money bag'),'Green revenue: carbon credits + PES':f('Leaf fluttering in wind'),
'Poverty incidence among families':f('Houses'),'Jobs reported by investment-approved firms':f('Briefcase'),
'Halal-certified MSMEs':f('Rosette'),'Adult financial inclusion':f('Credit card'),'Provincial growth disparity':f('Balance scale'),
'Budget execution rate':f('Ledger'),'Inter-agency coordination score':f('Link'),'JMC No. 2026-01 implementation':f('Scroll'),
'Climate-risk screening of major projects':f('Shield'),'Halal certification processing time':f('Hourglass not done'),
'Digital procurement and licensing adoption':f('Receipt'),'Public financial disclosure compliance':f('Magnifying glass tilted right'),
'Functional literacy (ages 10–64)':f('Books'),'Halal certification officers trained':f('Check mark button'),
'Islamic finance professionals':fd('Man office worker'),'IPA staff certified or trained':f('Graduation cap'),
'BEGMP digital services launched':f('Mobile phone'),'LGU staff trained on carbon/PES':f('Seedling'),
'TESDA training regulations for priority sectors':f('Hammer and wrench'),'Broadband connectivity':f('Antenna bars'),
'Household electrification (EC areas)':f('High voltage'),'Government offices with broadband':f('Wireless'),
'Functional Negosyo Centers':f('Convenience store'),'Annual tourist arrivals':f('Beach with umbrella'),
'Halal export value':f('Package'),'Digitally enabled MSMEs':f('Laptop'),'Ecozone investment pipeline':f('Building construction'),
'Industrial locators operational':f('Factory'),'Digital customs clearance adoption':f('Passport control'),
'Certified halal hospitality facilities':f('Fork and knife with plate'),'Islamic banking branches and outlets':f('Bank'),
'MSME accounts with Shariah-compliant products':f('Coin'),'Waqf-managed community enterprises':fd('Open hands'),
'Climate-takaful products deployed':f('Umbrella'),'Farmer and fisher cooperatives strengthened':f('Fish'),
'NTFP enterprise revenue':f('Evergreen tree'),'MSME participation in priority value chains':f('Linked paperclips'),
'Women in registered-firm employment':fd('Woman'),'Combatant reintegration rate':f('Dove'),
}
USER={ # supplied by the user
'GRDP, five provinces':'https://as1.ftcdn.net/jpg/00/97/62/58/500_F_97625862_n7Q7ERVxeiSZXDSLbVCFK760IKZpwL3Z.jpg',
'Investment approvals':'https://static.vecteezy.com/system/resources/previews/026/080/756/non_2x/result-icon-design-free-vector.jpg',
'Total export value':'https://cdn-icons-png.flaticon.com/512/6491/6491491.png',
'Islamic banking assets':'https://static.vecteezy.com/system/resources/previews/020/430/005/non_2x/islamic-bank-icon-vector.jpg',
'Green revenue: carbon credits + PES':'https://static.vecteezy.com/system/resources/previews/024/221/135/large_2x/carbon-credit-icon-for-graphic-design-logo-website-social-media-mobile-app-ui-illustration-vector.jpg',
'Poverty incidence among families':'https://images.squarespace-cdn.com/content/v1/5ced8e8d4d23c100012bd9ee/1676649766630-RIZEMVH1M1M13BI43UDZ/Poverty+Graphics.png',
'Jobs reported by investment-approved firms':'https://cdn-icons-png.flaticon.com/512/10682/10682682.png',
'Halal-certified MSMEs':'https://static.vecteezy.com/system/resources/previews/043/324/634/original/halal-certified-logo-icon-badges-and-symbol-halal-food-logo-vector.jpg',
}
p='out/bird-targets-race.csv'
rows=list(csv.reader(open(p,encoding='utf-8'))); h=rows[0]
if 'Image (Fluent Emoji, MIT)' not in h: h.insert(3,'Image (Fluent Emoji, MIT)'); [r.insert(3,'') for r in rows[1:]]
assert len(FLUENT)==len(rows)-1 and len(set(FLUENT.values()))==len(FLUENT)
for r in rows[1:]:
    k=r[0] if r[0] in FLUENT else r[0].rsplit(' (',1)[0]
    r[3]=FLUENT[k]; r[2]=USER.get(k,FLUENT[k])
csv.writer(open(p,'w',newline='',encoding='utf-8')).writerows(rows)
open('/tmp/urls.txt','w').write('\n'.join(FLUENT.values())+'\n'+'\n'.join(USER.values()))
print('ok',len(rows)-1)

# ── Unit symbols in the Indicator label (Flourish shows only label, cluster and year values) ──
SYM={'₱B constant 2018':'₱B, 2018 prices','₱B per year':'₱B/yr','₱B':'₱B','₱M per year':'₱M/yr',
 '% of families (lower is better)':'% ↓','% of adults':'%','%':'%','pp max–min (lower is better)':'pp ↓',
 'score out of 10':'/10','days (lower is better)':'days ↓','million':'M','jobs (cumulative)':'no.'}
rows=list(csv.reader(open(p,encoding='utf-8'))); h=rows[0]; ui=h.index('Unit')
for r in rows[1:]:
    base=r[0] if r[0] in FLUENT else r[0].rsplit(' (',1)[0]
    r[0]=f"{base} ({SYM.get(r[ui],'no.')})"
csv.writer(open(p,'w',newline='',encoding='utf-8')).writerows(rows)
