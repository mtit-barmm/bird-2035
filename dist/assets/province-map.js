/* Map of one province for its outlook page: slope and relief, coastal resources, its role in the region, masterplan
 * sites and KPI sites. Data comes from scripts/maps/province.py; MapLibre loads when the map is near the screen.
 *
 *   <div data-province-map="assets/maps/basilan.json"></div>
 *   <script src="assets/province-map.js" charset="utf-8" defer></script>
 */
(function () {
  'use strict';
  var CDN = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // [class, label, colour], as on the territorial orchestration page
  var KEYS = {
    slope: [['s1', '0–8%', '#1d6fb8'], ['s2', '8–18%', '#7cc96f'], ['s3', '18–30%', '#fff59a'], ['s4', '30–50%', '#ff8c2e'], ['s5', '50% and above', '#c4001a']],
    coastal: [['coral', 'Corals', '#ff7a00'], ['mangrove', 'Mangrove', '#a0521c'], ['seagrass', 'Seagrass and seaweeds', '#23a03a'], ['waters', 'Municipal waters', '#5cc8f5']]
  };
  var LAYERS = [['slope', 'Slope of the land'], ['relief', 'Shaded relief'], ['coastal', 'Coastal resources'], ['role', 'Links with the region'], ['plans', 'Masterplan sites'], ['kpi', 'BIRD KPI sites'], ['towns', 'Town names']];
  var FLOW = { value: ['Goods', '#E8C560'], power: ['Power and bridge (planned)', '#ff9d5c'], trade: ['BIMP-EAGA trade', '#7be08f'] };
  var BASES = [['plain', 'Dark map'], ['none', 'No base map'], ['satellite', 'Satellite']];

  function views(d) {
    var s = d.slopeShare, n = esc(d.name);
    return {
      land: { name: 'Land and sea', on: ['slope', 'relief', 'coastal', 'towns'], text: '<b>' + (s.s1 + s.s2) + '% of the mapped land slopes less than 18%,</b> which suits farms, processing sites and roads. Steeper land (' + (s.s4 + s.s5) + '% slopes 30% or more) suits tree cover and watershed protection.' },
      coast: { name: 'Coast only', on: ['coastal', 'relief', 'towns'], text: '<b>Seagrass, seaweed beds and corals ring the island and its smaller islets.</b> They support seaweed farming and fisheries, and mark where building needs care.' },
      role: { name: 'Provincial role', on: ['role'], wide: true, text: '<b>' + n + ' is the gateway between the islands and the mainland.</b> Goods arrive from Tawi-Tawi, gain value in Lamitan and Maluso, and leave for Polloc Freeport and BIMP-EAGA markets.' },
      plans: { name: 'Masterplan sites', on: ['relief', 'plans', 'towns'], text: '<b>' + d.plans.length + ' planned or proposed projects</b> from BARMM sector masterplans. Select a marker to read its status and source.' },
      kpi: { name: 'KPI sites', on: ['relief', 'kpi', 'towns'], text: '<b>' + d.sites.reduce(function (a, x) { return a + x.kpis.length; }, 0) + ' BIRD indicators are observed at ' + d.sites.length + ' sites.</b> Sites are monitoring points, not approved projects.' }
    };
  }

  var CSS = '.pmap{--g:#C9A84C;--gl:#E8C560;font:400 .9rem/1.5 "DM Sans",system-ui,sans-serif;color:#ecfdf5;border:1px solid rgba(201,168,76,.4);border-radius:16px;background:#033028;overflow:hidden;text-align:left}.pmap *{box-sizing:border-box}' +
    '.pmap button,.pmap select,.pmap input{font:inherit;color:inherit}.pmap button{cursor:pointer}.pmap :focus-visible{outline:2px solid var(--gl);outline-offset:2px}' +
    '.pm-tabs{display:flex;flex-wrap:wrap;gap:.5rem;padding:1rem 1rem 0}.pm-tabs button{min-height:44px;padding:.4rem 1rem;border-radius:999px;border:1px solid rgba(201,168,76,.45);background:transparent;font-weight:600}.pm-tabs button:hover{border-color:var(--gl)}.pm-tabs button[aria-pressed=true]{background:var(--gl);border-color:var(--gl);color:#022c22}' +
    '.pm-text{margin:0;padding:.8rem 1.1rem 1rem;max-width:80ch;color:#d5eae0;min-height:4.4em}.pm-text b{color:#fff}' +
    '.pm-main{display:grid;grid-template-columns:minmax(0,1fr) 300px;border-top:1px solid rgba(201,168,76,.25)}.pm-map{position:relative;height:600px;background:#041f1a}.pm-side{padding:1rem 1.1rem;border-left:1px solid rgba(201,168,76,.25);height:600px;overflow:auto}' +
    '.pm-side h4{font:700 .9rem/1.3 "DM Sans",system-ui,sans-serif;color:var(--gl);margin:0 0 .5rem}.pm-side h4:not(:first-child),.pm-places h4{margin-top:1.2rem}.far .pm-town.s{display:none}.pm-side label{display:flex;align-items:center;gap:.6rem;min-height:36px}.pm-side input[type=checkbox]{width:18px;height:18px;accent-color:var(--g);flex:none}' +
    '.pm-key{margin:0 0 .5rem 1.75rem;padding:0;list-style:none;font-size:.82rem;color:#d5eae0}.pm-key[hidden]{display:none}.pm-key li{display:flex;align-items:center;gap:.5rem;padding:.1rem 0}.pm-key span{margin-left:auto;color:#b9d3c8}.pm-key i{width:14px;height:14px;border-radius:3px;border:1px solid rgba(255,255,255,.35);flex:none}.pm-key i.ln{height:4px;border:0}' +
    '.pm-side select{width:100%;min-height:44px;background:#022c22;border:1px solid rgba(201,168,76,.45);border-radius:8px;padding:0 .6rem}.pm-list{list-style:none;margin:0;padding:0}.pm-list button{display:block;width:100%;text-align:left;background:transparent;border:0;border-top:1px solid rgba(201,168,76,.18);padding:.55rem .1rem;line-height:1.35}.pm-list button:hover{color:var(--gl)}.pm-list small{display:block;color:#b9d3c8;font-size:.8rem}' +
    '.pm-src{margin:0;padding:.75rem 1.1rem;border-top:1px solid rgba(201,168,76,.25);font-size:.78rem;color:#b9d3c8}.pm-src a{color:var(--gl)}.pm-msg{position:absolute;inset:0;display:grid;place-items:center;padding:2rem;text-align:center;color:#d5eae0}' +
    '.pm-town,.pm-node{pointer-events:none;font:600 12px/1.15 "DM Sans",system-ui,sans-serif;color:#fff;text-align:center;white-space:nowrap;text-shadow:0 0 3px #011a12,0 0 3px #011a12,0 1px 4px #011a12,0 0 6px #011a12}.pm-node{font-size:13px;color:var(--gl)}' +
    '.pm-pin{width:34px;height:34px;padding:0;border-radius:50%;border:2px solid #022c22!important;box-shadow:0 0 0 2px var(--gl),0 2px 8px rgba(0,0,0,.5);background:#ecfdf5;color:#022c22!important;font-size:16px!important;line-height:1!important;display:grid;place-items:center}.pm-pin.k{background:var(--gl);font-size:14px!important;font-weight:700!important}' +
    '.pmap .maplibregl-popup-content{background:#022c22;color:#ecfdf5;border:1px solid var(--g);border-radius:12px;padding:.9rem 1rem;font:400 .85rem/1.45 "DM Sans",system-ui,sans-serif;max-height:320px;overflow:auto}.pmap .maplibregl-popup-content h5{font:700 .95rem/1.3 "DM Sans",system-ui,sans-serif;color:var(--gl);margin:0 1.2rem .25rem 0}.pmap .maplibregl-popup-content h5:not(:first-of-type){margin-top:.9rem;padding-top:.7rem;border-top:1px solid rgba(201,168,76,.3)}.pmap .maplibregl-popup-content p{margin:.25rem 0;color:#d5eae0}.pmap .maplibregl-popup-content ul{margin:.3rem 0 0;padding-left:1.1rem;color:#d5eae0}.pmap .maplibregl-popup-content a{color:var(--gl)}.pmap .maplibregl-popup-close-button{color:var(--gl);font-size:20px;width:36px;height:36px}' +
    '.pmap .maplibregl-popup-anchor-bottom .maplibregl-popup-tip{border-top-color:var(--g)}.pmap .maplibregl-popup-anchor-top .maplibregl-popup-tip{border-bottom-color:var(--g)}.pmap .maplibregl-popup-anchor-left .maplibregl-popup-tip{border-right-color:var(--g)}.pmap .maplibregl-popup-anchor-right .maplibregl-popup-tip{border-left-color:var(--g)}' +
    '@media(max-width:860px){.pmap .maplibregl-popup-content{max-height:230px}.pm-main{grid-template-columns:minmax(0,1fr)}.pm-map{height:min(68vh,440px)}.pm-side{height:auto;border-left:0;border-top:1px solid rgba(201,168,76,.25)}}@media print{.pm-side{display:none}.pm-main{display:block}}';

  // rings are delta-coded integers; one feature per polygon
  function decode(d) {
    var out = [];
    Object.keys(d.classes).forEach(function (c) {
      d.classes[c].forEach(function (poly) {
        out.push({ type: 'Feature', properties: { c: c }, geometry: { type: 'Polygon', coordinates: poly.map(function (r) {
          var x = 0, y = 0, o = [];
          for (var i = 0; i < r.length; i += 2) o.push([(x += r[i]) / d.q, (y += r[i + 1]) / d.q]);
          o.push(o[0]); return o;
        }) } });
      });
    });
    return { type: 'FeatureCollection', features: out };
  }
  function bounds(geometry) {
    var b = [180, 90, -180, -90];
    (function walk(c) { if (typeof c[0] === 'number') b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])]; else c.forEach(walk); })(geometry.coordinates);
    return [[b[0], b[1]], [b[2], b[3]]];
  }
  function curve(a, b) { // a gentle arc between two points
    var o = [], mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.15, my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.15;
    for (var i = 0; i <= 40; i++) { var t = i / 40, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1]]); }
    return o;
  }
  var lib;
  function library() {
    return lib || (lib = window.maplibregl ? Promise.resolve() : new Promise(function (ok, no) {
      var l = document.createElement('link'), s = document.createElement('script');
      l.rel = 'stylesheet'; l.href = CDN + '.css'; s.src = CDN + '.js'; s.onload = ok; s.onerror = no;
      document.head.appendChild(l); document.head.appendChild(s);
    }));
  }

  function mount(root) {
    if (!document.getElementById('pmap-css')) { var st = document.createElement('style'); st.id = 'pmap-css'; st.textContent = CSS; document.head.appendChild(st); }
    root.classList.add('pmap');
    root.innerHTML = '<div class="pm-map"><p class="pm-msg" role="status">Loading the map…</p></div>';
    var url = root.getAttribute('data-province-map'), dir = url.slice(0, url.lastIndexOf('/') + 1);
    Promise.all([fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), library()])
      .then(function (a) { draw(root, a[0], dir); })
      .catch(function (e) { console.error(e); root.innerHTML = '<p class="pm-text">The map could not load here. Check your connection and reload the page, or open the <a style="color:#E8C560" href="bird-territorial-orchestration.html">full territorial map</a>.</p>'; });
  }

  function draw(root, d, dir) {
    var V = views(d), on = {}, box = bounds(d.outline.geometry), pins = { plans: [], kpi: [], towns: [], role: [] };
    var key = function (k, rows) { return '<ul class="pm-key" data-key="' + k + '" hidden>' + rows + '</ul>'; };
    var KEY = {
      slope: KEYS.slope.map(function (c) { return '<li><i style="background:' + c[2] + '"></i>' + c[1] + '<span>' + d.slopeShare[c[0]] + '%</span></li>'; }).join(''),
      coastal: KEYS.coastal.map(function (c) { return '<li><i style="background:' + c[2] + '"></i>' + c[1] + '</li>'; }).join(''),
      role: Object.keys(FLOW).map(function (k) { return '<li><i class="ln" style="background:' + FLOW[k][1] + '"></i>' + FLOW[k][0] + '</li>'; }).join('')
    };
    root.innerHTML = '<div class="pm-tabs" role="group" aria-label="Choose what the map shows">' + Object.keys(V).map(function (k) { return '<button type="button" data-view="' + k + '" aria-pressed="false">' + V[k].name + '</button>'; }).join('') + '</div>' +
      '<p class="pm-text" aria-live="polite"></p><div class="pm-main"><div class="pm-map" role="region" aria-label="Map of ' + esc(d.name) + '"></div><div class="pm-side"><h4>Layers</h4>' +
      LAYERS.map(function (l) { return '<label><input type="checkbox" data-layer="' + l[0] + '">' + l[1] + '</label>' + (KEY[l[0]] ? key(l[0], KEY[l[0]]) : ''); }).join('') +
      '<h4>Base map</h4><select aria-label="Base map">' + BASES.map(function (b) { return '<option value="' + b[0] + '">' + b[1] + '</option>'; }).join('') + '</select><div class="pm-places"></div></div></div>' +
      '<p class="pm-src">Slope and coastal layers: NAMRIA data, mapped by the BPDA Map Team; slope shares are measured from the mapped layer. Boundaries: PSA PSGC, 2026 Q3, for planning only. Isabela City is outside BARMM and is not part of any layer. <a href="bird-territorial-orchestration.html">Open the full BARMM map</a></p>';
    var side = root.querySelector('.pm-side'), places = root.querySelector('.pm-places'), text = root.querySelector('.pm-text');
    var el = root.querySelector('.pm-map'), map;
    try {
      map = new maplibregl.Map({
        container: el, attributionControl: false, dragRotate: false, pitchWithRotate: false, cooperativeGestures: true, minZoom: 4.5, maxZoom: 14, bounds: box, fitBoundsOptions: { padding: 30 },
        style: { version: 8, sources: {
          plain: { type: 'raster', tiles: ['https://basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 20, attribution: '© OpenStreetMap contributors © CARTO' },
          satellite: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19, attribution: 'Tiles © Esri, Maxar, Earthstar Geographics' }
        }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#041f1a' } }, { id: 'plain', type: 'raster', source: 'plain' }, { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } }] }
      });
    } catch (e) { el.innerHTML = '<p class="pm-msg">This browser cannot draw the interactive map. The lists beside it still work.</p>'; }

    var spots = { plans: [], kpi: d.sites.map(function (s) { return { lon: s.lon, lat: s.lat, name: s.name, small: s.kpis.length + ' indicators', pin: s.kpis.length, cls: 'k',
      html: '<h5>' + esc(s.name) + '</h5><p>' + s.kpis.length + ' BIRD indicators are observed here:</p><ul>' + s.kpis.map(function (k) { return '<li>' + esc(k[1]) + '</li>'; }).join('') + '</ul>' }; }) };
    d.plans.forEach(function (p) { // sites within about 1 km share a marker
      var h = '<h5>' + esc(p.name) + '</h5><p><b>' + esc(p.status) + '</b></p><p>' + esc(p.what) + '</p><p>Source: ' + (p.url ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(p.src) + '</a>' : esc(p.src)) + (p.approx ? '. Marker shows the general area.' : '') + '</p>';
      var near = spots.plans.filter(function (q) { return Math.abs(q.lon - p.lon) < 0.01 && Math.abs(q.lat - p.lat) < 0.01; })[0];
      if (near) { near.html += h; near.pin = ++near.n; near.items.push(p); near.name += ', ' + p.name; } else spots.plans.push({ lon: p.lon, lat: p.lat, name: p.name, html: h, pin: p.icon, n: 1, items: [p], cls: '' });
    });
    var popup = map && new maplibregl.Popup({ maxWidth: '300px', offset: 18 }), card = map && new maplibregl.Popup({ maxWidth: '300px', offset: 18, anchor: 'bottom' });
    function open(s) {
      if (!map) return;
      popup.remove(); map.easeTo({ center: [s.lon, s.lat], offset: [0, el.clientHeight * 0.27], duration: still ? 0 : 600 });
      card.setLngLat([s.lon, s.lat]).setHTML(s.html).addTo(map);
    }
    function lists() {
      var h = '';
      if (on.plans) h += '<h4>Masterplan sites</h4><ul class="pm-list">' + spots.plans.map(function (s, i) { return s.items.map(function (p) { return '<li><button type="button" data-spot="plans:' + i + '">' + esc(p.name) + '<small>' + esc(p.place) + ' · ' + esc(p.theme) + '</small></button></li>'; }).join(''); }).join('') + '</ul>';
      if (on.kpi) h += '<h4>BIRD KPI sites</h4><ul class="pm-list">' + spots.kpi.map(function (s, i) { return '<li><button type="button" data-spot="kpi:' + i + '">' + esc(s.name) + '<small>' + s.small + '</small></button></li>'; }).join('') + '</ul>';
      if (on.role) h += '<h4>Links with the region</h4><ul class="pm-list">' + d.flows.map(function (f) { return '<li style="border-top:1px solid rgba(201,168,76,.18);padding:.55rem .1rem;line-height:1.35">' + esc(f[0]) + ' to ' + esc(f[1]) + '<small>' + esc(f[3]) + '</small></li>'; }).join('') + '</ul>';
      places.innerHTML = h;
    }
    var GL = { slope: ['slope'], relief: ['relief'], coastal: ['waters', 'waters-edge', 'coastal'], role: ['neigh', 'neigh-line', 'flow-back', 'flow', 'flow-plan', 'nodes', 'flow-arrow'], towns: [], plans: [], kpi: [] };
    var ready = false;
    function sync() {
      LAYERS.forEach(function (l) {
        var k = l[0]; side.querySelector('[data-layer="' + k + '"]').checked = !!on[k];
        var u = side.querySelector('[data-key="' + k + '"]'); if (u) u.hidden = !on[k];
        if (ready) { GL[k].forEach(function (id) { map.setLayoutProperty(id, 'visibility', on[k] ? 'visible' : 'none'); }); (pins[k] || []).forEach(function (m) { m.getElement().style.display = on[k] ? '' : 'none'; }); }
      });
      lists();
    }
    function fit(wide, now) {
      if (!map) return;
      var b = box;
      if (wide) b = d.nodes.reduce(function (a, n) { return [[Math.min(a[0][0], n[1]), Math.min(a[0][1], n[2])], [Math.max(a[1][0], n[1]), Math.max(a[1][1], n[2])]]; }, box);
      map.fitBounds(b, { padding: el.clientWidth < 600 ? (wide ? { top: 34, bottom: 34, left: 34, right: 40 } : 10) : (wide ? 80 : 34), duration: now || still ? 0 : 900 });
    }
    function show(k, now) {
      on = {}; V[k].on.forEach(function (l) { on[l] = true; }); text.innerHTML = V[k].text; if (popup) { popup.remove(); card.remove(); }
      Array.prototype.forEach.call(root.querySelectorAll('[data-view]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.view === k)); });
      sync(); fit(V[k].wide, now);
    }
    root.addEventListener('click', function (e) {
      var v = e.target.closest('[data-view]'), s = e.target.closest('[data-spot]');
      if (v) show(v.dataset.view);
      if (s) { var a = s.dataset.spot.split(':'); open(spots[a[0]][+a[1]]); }
    });
    side.addEventListener('change', function (e) {
      if (e.target.dataset.layer) { on[e.target.dataset.layer] = e.target.checked; Array.prototype.forEach.call(root.querySelectorAll('[data-view]'), function (b) { b.setAttribute('aria-pressed', 'false'); }); sync(); }
      else if (e.target.tagName === 'SELECT' && ready) ['plain', 'satellite'].forEach(function (b) { map.setLayoutProperty(b, 'visibility', b === e.target.value ? 'visible' : 'none'); });
    });
    show(Object.keys(V)[0], true);
    if (!map) return;

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    map.addControl(new maplibregl.AttributionControl({ compact: true }));
    var credit = el.querySelector('.maplibregl-ctrl-attrib'); if (credit && el.clientWidth < 600) { credit.classList.remove('maplibregl-compact-show'); credit.removeAttribute('open'); }
    map.on('error', function (e) { if (!e.sourceId) console.warn(e.error); }); // a base map tile that fails leaves the dark background
    var built = false;
    map.on('styledata', function () { // the style is inline, so layers need not wait for base map tiles
      if (built) return; built = true;
      var match = function (k) { return ['match', ['get', 'c']].concat(KEYS[k].reduce(function (a, c) { return a.concat(c[0], c[2]); }, []), '#888888'); };
      var poly = function (f) { return { type: 'geojson', data: f, tolerance: 0, maxzoom: 12 }; };
      var r = d.relief.box, at = {}; d.nodes.forEach(function (n) { at[n[0]] = [n[1], n[2]]; });
      map.addSource('slope', poly(decode(d.slope))); map.addSource('coastal', poly(decode(d.coastal)));
      map.addSource('relief', { type: 'image', url: new URL(dir + d.relief.url, location.href.split('#')[0]).href, coordinates: [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]] });
      map.addSource('outline', poly(d.outline)); map.addSource('towns', poly(d.towns)); map.addSource('neigh', poly(d.neighbours));
      map.addSource('flow', { type: 'geojson', data: { type: 'FeatureCollection', features: d.flows.map(function (f) { return { type: 'Feature', properties: { k: f[2] }, geometry: { type: 'LineString', coordinates: curve(at[f[0]], at[f[1]]) } }; }) } });
      var add = function (id, type, source, paint, more) { map.addLayer(Object.assign({ id: id, type: type, source: source, paint: paint }, more || {})); };
      var tint = ['match', ['get', 'k']].concat(Object.keys(FLOW).reduce(function (a, k) { return a.concat(k, FLOW[k][1]); }, []), '#E8C560');
      add('land', 'fill', 'outline', { 'fill-color': '#0d5c48' });
      add('neigh', 'fill', 'neigh', { 'fill-color': '#0d5c48', 'fill-opacity': 0.55 }); add('neigh-line', 'line', 'neigh', { 'line-color': '#C9A84C', 'line-width': 0.8, 'line-opacity': 0.6 });
      add('waters', 'fill', 'coastal', { 'fill-color': '#5cc8f5', 'fill-opacity': 0.5 }, { filter: ['==', ['get', 'c'], 'waters'] });
      add('waters-edge', 'line', 'coastal', { 'line-color': '#9adcf7', 'line-width': 1 }, { filter: ['==', ['get', 'c'], 'waters'] });
      add('slope', 'fill', 'slope', { 'fill-color': match('slope'), 'fill-opacity': 0.9, 'fill-antialias': false });
      add('relief', 'raster', 'relief', { 'raster-opacity': 0.6, 'raster-fade-duration': 0 });
      add('coastal', 'fill', 'coastal', { 'fill-color': match('coastal'), 'fill-opacity': 0.92 }, { filter: ['!=', ['get', 'c'], 'waters'] });
      add('town-hit', 'fill', 'towns', { 'fill-opacity': 0 }); add('town-line', 'line', 'towns', { 'line-color': '#022c22', 'line-width': 1, 'line-opacity': 0.75 });
      add('edge', 'line', 'outline', { 'line-color': '#E8C560', 'line-width': 1.8 });
      var c = document.createElement('canvas'), g; c.width = c.height = 28; g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(6, 4); g.lineTo(25, 14); g.lineTo(6, 24); g.lineTo(11, 14); g.closePath(); g.fill();
      map.addImage('arrow', g.getImageData(0, 0, 28, 28), { sdf: true });
      add('flow-back', 'line', 'flow', { 'line-color': '#011a12', 'line-width': 8, 'line-opacity': 0.7 }, { layout: { 'line-cap': 'round' } });
      add('flow', 'line', 'flow', { 'line-color': tint, 'line-width': 4 }, { filter: ['==', ['get', 'k'], 'value'] });
      add('flow-plan', 'line', 'flow', { 'line-color': tint, 'line-width': 4, 'line-dasharray': [1.6, 1.1] }, { filter: ['!=', ['get', 'k'], 'value'] });
      map.addSource('nodes', { type: 'geojson', data: { type: 'FeatureCollection', features: d.nodes.map(function (n) { return { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [n[1], n[2]] } }; }) } });
      add('nodes', 'circle', 'nodes', { 'circle-radius': 6, 'circle-color': '#fff3c4', 'circle-stroke-color': '#C9A84C', 'circle-stroke-width': 2.5 });
      add('flow-arrow', 'symbol', 'flow', { 'icon-color': tint, 'icon-halo-color': '#011a12', 'icon-halo-width': 2 }, { layout: { 'symbol-placement': 'line-center', 'icon-image': 'arrow', 'icon-size': 1.1, 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-rotation-alignment': 'map' } });

      var small = el.clientWidth < 600;
      var label = function (cls, txt, lon, lat, opt) { var e = document.createElement('div'); e.className = cls; e.innerHTML = txt; e.setAttribute('aria-hidden', 'true'); return new maplibregl.Marker(Object.assign({ element: e }, opt || {})).setLngLat([lon, lat]).addTo(map); };
      d.towns.features.forEach(function (f) { var p = f.properties; pins.towns.push(label('pm-town' + (p.people < 38000 ? ' s' : ''), esc(p.name).replace(/^(Hadji \w+) /, '$1<br>').replace(/^City of /, 'City of<br>'), p.lon, p.lat)); });
      d.nodes.forEach(function (n) { pins.role.push(label('pm-node', esc(small ? n[0].split(',')[0].replace(' Freeport', '') : n[0]), n[1], n[2], n[1] < 119 || n[1] > 122.09 && n[2] < 6.8 || small && n[2] < 6 ? { anchor: n[1] < 119 ? 'top' : 'top-left', offset: [n[1] < 119 ? 0 : 6, n[1] < 121 && n[1] > 119 ? 4 : 8] } : { anchor: 'bottom', offset: [n[2] < 6 ? -30 : 0, -9] })); });
      ['plans', 'kpi'].forEach(function (k) { spots[k].forEach(function (s) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'pm-pin ' + s.cls; b.textContent = s.pin; b.setAttribute('aria-label', s.name);
        b.addEventListener('click', function (e) { e.stopPropagation(); open(s); });
        pins[k].push(new maplibregl.Marker({ element: b }).setLngLat([s.lon, s.lat]).addTo(map));
      }); });
      map.on('click', 'town-hit', function (e) {
        var p = e.features[0].properties, rows = '';
        [['slope', KEYS.slope, 'Slope here'], ['coastal', KEYS.coastal, 'Coast here']].forEach(function (q) {
          if (!on[q[0]]) return;
          var hit = map.queryRenderedFeatures(e.point, { layers: [q[0]] })[0], c = hit && q[1].filter(function (x) { return x[0] === hit.properties.c; })[0];
          if (c) rows += '<p>' + q[2] + ': <b>' + c[1] + '</b></p>';
        });
        card.remove(); popup.setLngLat(e.lngLat).setHTML('<h5>' + esc(p.name) + '</h5><p>' + Number(p.people).toLocaleString('en-US') + ' people (2024 Census)<br>' + p.area + ' km² land area</p>' + rows + '<p><a href="' + esc(p.url) + '" target="_blank" rel="noopener">Barangay list, PSA</a></p>').addTo(map);
      });
      map.on('mouseenter', 'town-hit', function () { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', 'town-hit', function () { map.getCanvas().style.cursor = ''; });
      ready = true; sync();
      var z = function () { el.classList.toggle('far', map.getZoom() < 8.2); }; map.on('zoom', z); z();
    });
    root.birdMap = map;
  }

  function start() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-province-map]'), function (el) {
      if (!('IntersectionObserver' in window)) return mount(el);
      var io = new IntersectionObserver(function (s) { if (s[0].isIntersecting) { io.disconnect(); mount(el); } }, { rootMargin: '600px' });
      io.observe(el);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
