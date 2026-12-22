import re, io, os

GTAG = '''<script async src="https://www.googletagmanager.com/gtag/js?id=G-2CNG7D15Q7"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-2CNG7D15Q7');</script>'''

TOKENS = ''':root{
--primary-green:#064e3b;--dark-green:#022c22;--mid-green:#065f46;
--light-green:#6ee7b7;--cream:#ecfdf5;--white:#ffffff;
--text-light:#ffffff;--text-muted:#64748b;
--gold:#C9A84C;--gold-light:#E8C560;--gold-dark:#8B6C28;--gold-pale:#fdf6e3;
--gold-border:rgba(201,168,76,0.32);--gold-border-strong:rgba(201,168,76,0.55);
--gold-glow:rgba(201,168,76,0.20);
--gold-grad:linear-gradient(135deg,#7a5c1e 0%,#c9a84c 35%,#e8c560 50%,#c9a84c 65%,#7a5c1e 100%);
--focus-ring:0 0 0 3px rgba(201,168,76,0.5);--touch-target:44px;}'''

TIPCSS = '''[data-tooltip]{position:relative;cursor:help}
[data-tooltip]::after{content:attr(data-tooltip);position:absolute;bottom:100%;left:50%;transform:translateX(-50%);background:var(--dark-green);color:var(--cream);padding:.5rem 1rem;border-radius:.5rem;font-size:.75rem;opacity:0;pointer-events:none;transition:opacity .3s;border:1px solid var(--gold);z-index:1000;margin-bottom:5px;max-width:220px;white-space:normal;text-align:center;line-height:1.4}
[data-tooltip]:hover::after,[data-tooltip]:focus::after{opacity:1}'''

REVEALCSS = '''[data-reveal]{opacity:0;transform:translateY(16px);transition:opacity .6s ease,transform .6s ease}
[data-reveal].is-in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){[data-reveal]{opacity:1;transform:none;transition:none}}'''

REVEALJS = '''<script>document.addEventListener('DOMContentLoaded',function(){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-in');io.unobserve(e.target)}})},{threshold:.15});document.querySelectorAll('[data-reveal],.metric-card,.phase-card,.chart-card').forEach(function(el){io.observe(el)})});</script>'''

CHROME_BAR = open('public/roadmap.html').read()
CHROME_BAR = CHROME_BAR[CHROME_BAR.find('<!-- bird-chrome:bar -->'):CHROME_BAR.find('<!-- /bird-chrome:bar -->')+len('<!-- /bird-chrome:bar -->')]

def patch(path, fn):
    p = os.path.join('public', path)
    c = open(p, encoding='utf-8').read()
    n = fn(c)
    open(p, 'w', encoding='utf-8').write(n)
    print(path, 'OK', len(c), '->', len(n))

def ensure_gtag(c):
    if 'G-2CNG7D15Q7' in c: return c
    if '<head>' in c: return c.replace('<head>', '<head>\n'+GTAG, 1)
    return c.replace('<meta charset', GTAG+'\n<meta charset', 1)

def ensure_head_meta(c, desc, kw, url):
    if 'name="keywords"' not in c:
        c = c.replace('</title>', '</title>\n<meta name="keywords" content="%s">'%kw, 1)
    if 'name="author"' not in c:
        c = re.sub(r'(<meta name="keywords"[^>]*>)', r'\1\n<meta name="author" content="Bureau of Investments - Ministry of Trade, Investments and Tourism, BARMM">', c, count=1)
    if 'property="og:title"' not in c:
        t = re.search(r'<title>(.*?)</title>', c, re.S).group(1)
        og = ('<meta property="og:title" content="%s"><meta property="og:description" content="%s">'
              '<meta property="og:type" content="website">'
              '<meta property="og:image" content="https://bird2026-2035.mtit-barmm.com/assets/Infographc-Synchronized_Investment_Engine_Strategic.webp">'
              '<meta property="og:url" content="%s">'%(t, desc, url))
        c = re.sub(r'(<meta name="author"[^>]*>)', r'\1\n'+og, c, count=1)
    if 'rel="canonical"' not in c:
        c = re.sub(r'(<meta property="og:url"[^>]*>)', r'\1\n<link rel="canonical" href="%s">'%url, c, count=1)
    if 'rel="canonical"' not in c:
        c = re.sub(r'(<meta property="og:title"[^>]*>)', r'\1\n<meta property="og:url" content="%s">\n<link rel="canonical" href="%s">' % (url, url), c, count=1) \
            if 'property="og:url"' not in c else c
    if 'name="theme-color"' not in c:
        c = c.replace('<meta charset', '<meta name="theme-color" content="#022c22">\n<meta charset', 1)
    return c

def ensure_assets(c):
    if 'assets/site-chrome.css' not in c:
        c = c.replace('</head>', '<link rel="icon" type="image/png" href="assets/MTIT-logo-192.png"><link rel="stylesheet" href="assets/site-chrome.css"><script defer src="assets/site-chrome.js"></script>\n</head>', 1)
    if TIPCSS.split('{')[0] not in c:
        c = c.replace('</style>', TIPCSS+'\n</style>', 1) if '</style>' in c else c.replace('</head>', '<style>'+TIPCSS+'</style>\n</head>', 1)
    if 'IntersectionObserver' not in c:
        c = c.replace('</body>', REVEALJS+'\n</body>', 1)
    return c

JOBS = {
 'action-plan.html': dict(desc='BARMM One Year Action Plan 2026 — Phase 1 Foundation Building: strategic interventions, budget programming and the ten flagship actions of BIRD 2026–2035.',
    kw='BIRD action plan 2026, BARMM one year action plan, Phase 1 foundation building, BIRD 2026-2035, BARMM development',
    url='https://bird2026-2035.mtit-barmm.com/action-plan.html'),
 'actors-value-network.html': dict(desc='BIRD 2026–2035 BEIE actors-value mapping: interactive network of 34 stakeholders across the Bangsamoro Economic and Investment Ecosystem.',
    kw='BEIE actors value network, Bangsamoro stakeholders, BIRD 2026-2035, BARMM investment ecosystem',
    url='https://bird2026-2035.mtit-barmm.com/actors-value-network.html'),
 'ieb.html': dict(desc='The Bangsamoro Economic and Investment Ecosystem (BEIE) Framework 2026–2035: four strategic pillars, five critical leverage points, moral governance.',
    kw='BEIE framework, Bangsamoro Economic and Investment Ecosystem, BIRD 2026-2035, four pillars, leverage points',
    url='https://bird2026-2035.mtit-barmm.com/ieb.html'),
 'kpi.html': dict(desc='BIRD 2026–2035 KPIs and metrics: the Six Pareto headline indicators, Balanced Scorecard linkage and progress gauges to 2035.',
    kw='BIRD KPIs, Six Pareto KPIs, BARMM metrics, Balanced Scorecard, BIRD 2026-2035',
    url='https://bird2026-2035.mtit-barmm.com/kpi.html'),
 'lanao-delsur-outlook.html': dict(desc='Lanao del Sur economic and investment outlook 2026–2035: provincial diagnostics, strategic opportunities and investment priorities under BIRD.',
    kw='Lanao del Sur outlook, BARMM provincial investment, BIRD 2026-2035, halal economy',
    url='https://bird2026-2035.mtit-barmm.com/lanao-delsur-outlook.html'),
 'maguindanao-delnorte-outlook.html': dict(desc='Maguindanao del Norte economic and investment outlook 2026–2035: provincial diagnostics, strategic opportunities and investment priorities under BIRD.',
    kw='Maguindanao del Norte outlook, BARMM provincial investment, BIRD 2026-2035',
    url='https://bird2026-2035.mtit-barmm.com/maguindanao-delnorte-outlook.html'),
 'maguindanao-delsur-outlook.html': dict(desc='Maguindanao del Sur economic and investment outlook 2026–2035: provincial diagnostics, strategic opportunities and investment priorities under BIRD.',
    kw='Maguindanao del Sur outlook, BARMM provincial investment, BIRD 2026-2035',
    url='https://bird2026-2035.mtit-barmm.com/maguindanao-delsur-outlook.html'),
 'options.html': dict(desc='BIRD 2026–2035 strategy formulation: strategic options, TOWS synthesis and the 7-criteria decision matrix for the Emerging Bangsamoro.',
    kw='BIRD strategy formulation, TOWS, 7-criteria matrix, BARMM investment strategy 2026-2035',
    url='https://bird2026-2035.mtit-barmm.com/options.html'),
 'slides.html': dict(desc='BIRD 2026–2035 presentation slides: deck overview and downloads for the Bangsamoro Investment Roadmap Development platform.',
    kw='BIRD slides, Bangsamoro investment roadmap presentation, BARMM, BIRD 2026-2035',
    url='https://bird2026-2035.mtit-barmm.com/slides.html'),
 'student-guide.html': dict(desc="A student's guide to the BEIE framework and the Bangsamoro Investment Engine under BIRD 2026–2035.",
    kw='BEIE student guide, Bangsamoro Investment Engine, BIRD 2026-2035, BARMM learning',
    url='https://bird2026-2035.mtit-barmm.com/student-guide.html'),
}

def make_fn(job):
    def fn(c):
        c = ensure_gtag(c)
        if 'name="description"' not in c:
            c = c.replace('<meta charset', '<meta name="description" content="%s">\n<meta charset'%job['desc'], 1)
        c = ensure_head_meta(c, job['desc'], job['kw'], job['url'])
        c = ensure_assets(c)
        return c
    return fn

for f, job in JOBS.items():
    patch(f, make_fn(job))

# slides.html: inject the missing chrome bar (copy of roadmap's, aria-current retargeted).
# slides.html has no <!-- bird-chrome:stub --> marker, so anchor on the opening <body> tag
# and add the bc-on class used by the other converted pages.
def slides_extra(c):
    if 'bird-chrome:bar' in c: return c
    bar = CHROME_BAR.replace('href="roadmap.html" aria-current="page"', 'href="roadmap.html"')
    bar = re.sub(r'<a href="slides.html"', '<a aria-current="page" href="slides.html"', bar)
    m = re.search(r'<body\b([^>]*)>', c)
    if not m: raise SystemExit('slides.html: no <body> tag found')
    attrs = m.group(1)
    if 'bc-on' not in attrs:
        if 'class="' in attrs: attrs = attrs.replace('class="', 'class="bc-on ', 1)
        else: attrs += ' class="bc-on"'
    return c[:m.start()] + '<body' + attrs + '>' + bar + c[m.end():]
patch('slides.html', slides_extra)

# kpi.html: house-style title
patch('kpi.html', lambda c: c.replace('<title>BIRD 2026–2035 | Interactive Strategy Map & KPI Dashboard</title>',
    '<title>KPIs and Metrics · BIRD 2026–2035 | BOI-MTIT BARMM</title>'))

# actors-value-network.html: house-style title
patch('actors-value-network.html', lambda c: c.replace(
    '<title>BIRD 2026-2035 | BEIE Actors-Value Mapping Network — The Emerging Bangsamoro</title>',
    '<title>BEIE Actors-Value Network · BIRD 2026–2035 | BOI-MTIT BARMM</title>'))

# options.html / action-plan.html: canonical tokens if no :root block exists
def ensure_tokens(c):
    if re.search(r':root\s*\{', c): return c
    return c.replace('<style>', '<style>\n'+TOKENS, 1)
for f in ('options.html','action-plan.html'):
    patch(f, ensure_tokens)

# Three outlooks: house-style title suffix
for f, prov in [('lanao-delsur-outlook.html','Lanao del Sur'),('maguindanao-delnorte-outlook.html','Maguindanao del Norte'),('maguindanao-delsur-outlook.html','Maguindanao del Sur')]:
    patch(f, lambda c, p=prov: re.sub(r'<title>%s Economic and Investment Outlook \(2026 - 2035\)</title>'%p,
        '<title>%s Economic and Investment Outlook 2026–2035 · BIRD | BOI-MTIT BARMM</title>'%p, c))

# slides.html title
patch('slides.html', lambda c: re.sub(r'<title>BIRD 2026[–-]2035</title>',
    '<title>Presentation Slides · BIRD 2026–2035 | BOI-MTIT BARMM</title>', c))

print('All patches applied.')
