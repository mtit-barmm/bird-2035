/* BIRD KPI dashboards: Executive, BEIE and Investment Economics.
 *
 *   <bird-dashboard></bird-dashboard>                      all three views, with tabs
 *   <bird-dashboard view="economics" single></bird-dashboard>   one view, no tabs
 *   <bird-dashboard brief></bird-dashboard>                 the eight key indicators with their explanations, for any page
 *                                          that shows a headline set; add nosites to leave the site names out
 *   <bird-dashboard province="Basilan"></bird-dashboard>   the three views for one province: only its own
 *                                          readings (docs/data/bird-kpi-notes.json, "provinces"), never regional figures
 *
 * Every figure comes from data/bird-kpi-registry.json, which scripts/kpi-registry/build.py generates from
 * the Master KPI Registry workbook and docs/data/bird-kpi-notes.json. Do not write figures in this file.
 *
 * KPIs without an approved baseline show a published PSA reading (k.actual) or a labelled proxy (k.proxy) where one
 * exists. Otherwise they show how the KPI is measured, with a dashed box for each figure still awaited. */
(function () {
  'use strict';
  if (!window.customElements || customElements.get('bird-dashboard')) return;

  var SCRIPT = document.currentScript && document.currentScript.src;
  var DATA_URL = new URL('../data/bird-kpi-registry.json', SCRIPT || new URL('/assets/x.js', location.href)).href;
  var data; // one request, shared by every dashboard on the page
  function load() {
    data = data || fetch(DATA_URL).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
    data.catch(function () { data = null; });
    return data;
  }

  var FIRST = 2025, LAST = 2035;
  var CLUSTERS = [
    ['Foundations', 'Agriculture, fisheries, forestry and natural resources'],
    ['Transformers', 'Manufacturing, halal industries and agro-processing'],
    ['Enablers', 'Infrastructure, energy, connectivity and human capital'],
    ['Connectors', 'Trade, exports, tourism and market integration'],
    ['Financiers', 'Investment financing, Islamic finance and capital mobilisation'],
    ['Operating systems', 'Governance, peace, resilience and inclusion']
  ];
  var ECON_GROUPS = [
    ['Capital mobilised', ['BIRD-002', 'BIRD-045', 'BIRD-046', 'BIRD-032', 'BIRD-055']],
    ['Capital productivity', ['BIRD-047', 'BIRD-048', 'BIRD-049', 'BIRD-053']],
    ['Output and trade', ['BIRD-001', 'BIRD-003', 'BIRD-050', 'BIRD-051', 'BIRD-054']],
    ['Jobs', ['BIRD-007', 'BIRD-052']]
  ];
  var INTRO = {
    executive: '', // keyIndicators.intro in the data file, the same text as everywhere else
    beie: 'All 58 registry indicators by ecosystem cluster, with their mapped sites.',
    economics: 'Sixteen indicators that follow investment from approval to output, trade and jobs.'
  };

  var LPS = {}; // leverage point names, from the data file

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // Same rules as fmt() in scripts/kpi-registry/build.py.
  function fmt(v, unit) {
    if (v === 0 && unit[0] === '₱') return '₱0';
    var s = unit === 'count' || Math.abs(v) >= 1000 ? Math.round(v).toLocaleString('en-US')
      : String(+v.toFixed(Math.abs(v) < 10 && unit !== '%' ? 2 : 1));
    if (unit.indexOf('₱B') === 0) return '₱' + s + 'B';
    if (unit.indexOf('₱M') === 0) return '₱' + s + 'M';
    return s + ({ '%': '%', 'percentage points': ' pp', 'score /10': '/10', 'days': ' days', 'million arrivals': 'M' }[unit] || '');
  }
  function share(k, year) { // planned share of the distance from baseline to 2035 target
    return Math.max(0, Math.min(100, (k.years[year] - k.baseline) / (k.target - k.baseline) * 100));
  }
  function clean(name) { return name.replace(/ \(% ↓\)| ↓/g, function (m) { return m === ' ↓' ? '' : ' (%)'; }); }
  function tags(k) {
    return '<span class="tags">' + '<i data-tip="' + esc(k.objective + ' · ' + k.objectiveName) + '">' + k.objective + '</i>' + k.lp.map(function (l) { return '<i data-tip="' + esc(l + ' · ' + LPS[l]) + '">' + esc(l) + '</i>'; }).join('') +
      (k.provisional ? '<i class="prov">Provisional baseline</i>' : '') + '</span>';
  }

  function chart(k, year) {
    var W = 360, H = 170, l = 8, r = 8, t = 26, b = 24;
    var ys = Object.keys(k.years).map(Number), vs = ys.map(function (y) { return k.years[y]; });
    var lo = Math.min.apply(0, vs), hi = Math.max.apply(0, vs), pad = (hi - lo || 1) * 0.12;
    var x = function (y) { return l + (y - FIRST) / (LAST - FIRST) * (W - l - r); };
    var y = function (v) { return H - b - (v - lo + pad) / (hi - lo + 2 * pad) * (H - t - b); };
    var line = ys.map(function (yr, i) { return (i ? 'L' : 'M') + x(yr).toFixed(1) + ' ' + y(vs[i]).toFixed(1); }).join('');
    var gates = [2028, 2031].map(function (g) { return '<line class="gate" x1="' + x(g) + '" x2="' + x(g) + '" y1="' + (t - 6) + '" y2="' + (H - b) + '"/>'; }).join('');
    var ticks = [2025, 2028, 2031, 2035].map(function (g) { return '<text class="tick" x="' + x(g) + '" y="' + (H - 6) + '" text-anchor="' + (g === FIRST ? 'start' : g === LAST ? 'end' : 'middle') + '">' + g + '</text>'; }).join('');
    // Label the line's ends; skip one that the selected-year label would cover.
    var ends = [[FIRST, 'start'], [LAST, 'end']].filter(function (e) { return Math.abs(e[0] - year) > 2; }).map(function (e) {
      return '<text class="end" x="' + x(e[0]) + '" y="' + (y(k.years[e[0]]) - 9).toFixed(1) + '" text-anchor="' + e[1] + '">' + esc(fmt(k.years[e[0]], k.unit)) + '</text>';
    }).join('');
    var a = year < 2027 ? 'start' : year > 2033 ? 'end' : 'middle';
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" tabindex="0" data-kpi="' + k.id + '" aria-label="' +
      esc(clean(k.name) + ': draft planning path from ' + fmt(k.years[FIRST], k.unit) + ' in 2025 to ' + fmt(k.years[LAST], k.unit) + ' in 2035') + '">' +
      gates + '<line class="axis" x1="' + l + '" x2="' + (W - r) + '" y1="' + (H - b) + '" y2="' + (H - b) + '"/>' +
      '<path class="line" d="' + line + '"/>' + ends + ticks +
      '<line class="cross" x1="' + x(year) + '" x2="' + x(year) + '" y1="' + (t - 6) + '" y2="' + (H - b) + '"/>' +
      '<circle class="dot" cx="' + x(year) + '" cy="' + y(k.years[year]) + '" r="5"/>' +
      '<text class="now" x="' + x(year) + '" y="' + (t - 12) + '" text-anchor="' + a + '">' + year + ': ' + esc(fmt(k.years[year], k.unit)) + '</text></svg>';
  }
  function spark(k, year) {
    var W = 96, H = 26, p = 4, ys = Object.keys(k.years).map(Number), vs = ys.map(function (y) { return k.years[y]; });
    var lo = Math.min.apply(0, vs), hi = Math.max.apply(0, vs);
    var x = function (y) { return p + (y - FIRST) / (LAST - FIRST) * (W - 2 * p); }, y = function (v) { return H - p - (v - lo) / (hi - lo || 1) * (H - 2 * p); };
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><path class="line" d="' + ys.map(function (yr, i) { return (i ? 'L' : 'M') + x(yr).toFixed(1) + ' ' + y(vs[i]).toFixed(1); }).join('') +
      '"/><circle class="dot" cx="' + x(year) + '" cy="' + y(k.years[year]) + '" r="4"/></svg>';
  }

  function mark(tip, inner) { return '<g class="mark" tabindex="0" role="img" aria-label="' + esc(tip) + '" data-tip="' + esc(tip) + '">' + inner + '</g>'; }
  function svg(w, h, label, inner) { return '<svg class="fig" viewBox="0 0 ' + w + ' ' + h + '" role="group" aria-label="' + esc(label) + '">' + inner + '</svg>'; }
  function columns(k, values, lead) { // one column per published value, from zero; lead is the one the headline quotes
    var W = 360, H = 170, b = 24, t = 24, ys = Object.keys(values), vs = ys.map(function (y) { return values[y]; });
    var hi = Math.max.apply(0, vs), step = W / ys.length, bw = Math.min(56, Math.round(step * 0.7)), many = ys.length > 4;
    return svg(W, H, clean(k.name) + ', published values', '<line class="axis" x1="0" x2="' + W + '" y1="' + (H - b) + '" y2="' + (H - b) + '"/>' + ys.map(function (y, i) {
      var h = vs[i] / hi * (H - b - t), x = step * (i + 0.5), top = H - b - h, l = x - bw / 2, last = y === lead;
      return mark(fmt(vs[i], k.unit) + ', ' + y, '<rect class="hit" x="' + (x - step / 2) + '" y="0" width="' + step + '" height="' + H + '"/>' +
        '<path class="col' + (last ? ' on' : '') + '" d="M' + l + ' ' + (H - b) + 'V' + (top + 4).toFixed(1) + 'q0 -4 4 -4h' + (bw - 8) + 'q4 0 4 4V' + (H - b) + 'Z"/>' +
        '<text class="' + (last ? 'now' : 'end') + '" x="' + x + '" y="' + (top - 7).toFixed(1) + '" text-anchor="middle">' + (many && i && !last ? '' : esc(k.text ? k.text(vs[i]) : fmt(vs[i], k.unit))) + '</text>' +
        '<text class="tick" x="' + x + '" y="' + (H - 6) + '" text-anchor="middle">' + y + '</text>');
    }).join(''));
  }
  // Province figures. Horizontal bars, one row each: [label, value, value text]; on marks the row the card is about.
  function rowBars(label, rows, on) {
    var W = 360, rh = 40, hi = Math.max.apply(0, rows.map(function (r) { return r[1]; }));
    return svg(W, rows.length * rh, label, rows.map(function (r, i) {
      var y = i * rh, w = Math.max(3, r[1] / hi * W);
      return mark(r[0] + ': ' + r[2], '<rect class="hit" x="0" y="' + y + '" width="' + W + '" height="' + rh + '"/><text class="end" x="0" y="' + (y + 14) + '">' + esc(r[0]) + '</text><text class="now" x="' + W + '" y="' + (y + 14) + '" text-anchor="end">' + esc(r[2]) + '</text>' +
        '<rect class="col' + (on === undefined || on === i ? ' on' : '') + '" x="0" y="' + (y + 20) + '" width="' + w.toFixed(1) + '" height="10" rx="3"/>');
    }).join(''));
  }
  // Change between two years, one line per row: [label, from, to]. text(v) writes a value.
  function dumbbells(label, rows, years, text, max) {
    var W = 360, rh = 52, l = 8, r = 8, x = function (v) { return l + v / max * (W - l - r); };
    return svg(W, rows.length * rh + 4, label, rows.map(function (q, i) {
      var y = i * rh + 32, a = x(q[1]), b = x(q[2]);
      return mark(q[0] + ': ' + text(q[1]) + ' in ' + years[0] + ', ' + text(q[2]) + ' in ' + years[1], '<rect class="hit" x="0" y="' + (y - 32) + '" width="' + W + '" height="' + rh + '"/><text class="end" x="0" y="' + (y - 16) + '">' + esc(q[0]) + '</text><text class="now" x="' + W + '" y="' + (y - 16) + '" text-anchor="end">' + esc(text(q[1]) + ' → ' + text(q[2])) + '</text>' +
        '<line class="axis" x1="' + l + '" x2="' + (W - r) + '" y1="' + y + '" y2="' + y + '"/><line class="line" x1="' + a.toFixed(1) + '" x2="' + b.toFixed(1) + '" y1="' + y + '" y2="' + y + '"/><circle class="ring" cx="' + a.toFixed(1) + '" cy="' + y + '" r="5"/><circle class="dot" cx="' + b.toFixed(1) + '" cy="' + y + '" r="7"/>');
    }).join(''));
  }
  var peso = function (v) { return v < 1 ? '₱' + Math.round(v * 1000) + 'M' : '₱' + v + 'B'; };
  var SECTOR = ['#199e70', '#c98500', '#3987e5'];
  function stacks(label, g) { // output by sector, one stack per year
    var W = innerWidth < 700 ? 360 : 720, H = 250, b = 24, t = 24, ys = Object.keys(g.total), names = Object.keys(g.sectors), step = W / ys.length, bw = Math.round(step * 0.55);
    var hi = Math.max.apply(0, ys.map(function (y) { return g.total[y]; })), h = function (v) { return v / hi * (H - b - t); };
    return svg(W, H, label, '<line class="axis" x1="0" x2="' + W + '" y1="' + (H - b) + '" y2="' + (H - b) + '"/>' + ys.map(function (y, i) {
      var x = step * (i + 0.5), at = H - b;
      return names.map(function (n, j) {
        var v = g.sectors[n][y], z = h(v); at -= z;
        return mark(n + ', ' + y + ': ' + fmt(v, '₱B') + ' (' + Math.round(v / g.total[y] * 100) + '%)', '<rect class="seg" x="' + (x - bw / 2) + '" y="' + at.toFixed(1) + '" width="' + bw + '" height="' + (z - 2).toFixed(1) + '" rx="3" fill="' + SECTOR[j] + '"/>' + (i === 0 || i === ys.length - 1 ? '<text class="in" x="' + x + '" y="' + (at + z / 2 + 3).toFixed(1) + '" text-anchor="middle">' + Math.round(v / g.total[y] * 100) + '%</text>' : ''));
      }).join('') + '<text class="now" x="' + x + '" y="' + (at - 7).toFixed(1) + '" text-anchor="middle">₱' + (W < 700 ? g.total[y].toFixed(1) : g.total[y] + 'B') + '</text><text class="tick" x="' + x + '" y="' + (H - 6) + '" text-anchor="middle">' + y + '</text>';
    }).join(''));
  }
  // Observed ICOR and the planning range on one scale. big names the part the card is about.
  function icorScale(a, sc, big) {
    var W = 360, H = 134, l = 12, r = 12, y0 = 66, max = Math.ceil(Math.max.apply(0, Object.keys(a.values).map(function (y) { return a.values[y]; }).concat(sc.high))) + 1;
    var x = function (v) { return l + v / max * (W - l - r); }, ticks = '';
    for (var i = 0; i <= max; i++) ticks += '<text class="tick" x="' + x(i) + '" y="' + (H - 24) + '" text-anchor="middle">' + i + '</text>';
    var range = sc.low.toFixed(1) + '–' + sc.high.toFixed(1), mid = x((sc.low + sc.high) / 2);
    return svg(W, H, 'ICOR scale: planning range ' + range + ', observed ' + a.rolling + ' for ' + a.window,
      '<line class="axis" x1="' + l + '" x2="' + (W - r) + '" y1="' + y0 + '" y2="' + y0 + '"/>' +
      mark('Planning range ' + range + ' (' + sc.source + ')', '<rect class="band' + (big === 'range' ? ' on' : '') + '" x="' + x(sc.low) + '" y="' + (y0 - 26) + '" width="' + (x(sc.high) - x(sc.low)) + '" height="52" rx="4"/><text class="' + (big === 'range' ? 'now' : 'end') + '" x="' + mid + '" y="' + (y0 - 34) + '" text-anchor="middle">Planning ' + range + '</text>') +
      Object.keys(a.values).map(function (y) {
        return mark('ICOR ' + a.values[y] + ' in ' + y + ' alone', '<circle class="hit" cx="' + x(a.values[y]) + '" cy="' + y0 + '" r="13"/><circle class="ring" cx="' + x(a.values[y]) + '" cy="' + y0 + '" r="5"/><text class="tick" x="' + x(a.values[y]) + '" y="' + (y0 + 20) + '" text-anchor="middle">' + y + '</text>');
      }).join('') +
      mark('ICOR ' + a.rolling + ', two-year average, ' + a.window, '<circle class="hit" cx="' + x(a.rolling) + '" cy="' + y0 + '" r="13"/><circle class="dot" cx="' + x(a.rolling) + '" cy="' + y0 + '" r="7"/><text class="' + (big === 'range' ? 'end' : 'now') + '" x="' + x(a.rolling) + '" y="' + (y0 - 14) + '" text-anchor="start">Observed ' + a.rolling + '</text>') +
      ticks + '<text class="tick" x="' + l + '" y="' + (H - 4) + '">Pesos invested per extra peso of yearly output</text>');
  }
  function hhiScale() { // the index of n equal shares is 1/n, so these marks are arithmetic, not data
    var W = 360, H = 120, l = 12, r = 12, y0 = 56, x = function (v) { return l + v * (W - l - r); };
    return svg(W, H, 'Export concentration scale from 0, spread across many, to 1, a single product or market',
      '<text class="end" x="' + l + '" y="18">Spread across many</text><text class="end" x="' + (W - r) + '" y="18" text-anchor="end">Only one</text>' +
      '<rect class="band" x="' + l + '" y="' + (y0 - 7) + '" width="' + (W - l - r) + '" height="14" rx="4"/>' +
      [10, 4, 2, 1].map(function (n) {
        return mark(n === 1 ? 'One product or market takes all exports: index 1' : n + ' products or markets with equal shares: index ' + 1 / n, '<rect class="hit" x="' + (x(1 / n) - 16) + '" y="' + (y0 - 22) + '" width="32" height="62"/><line class="notch" x1="' + x(1 / n) + '" x2="' + x(1 / n) + '" y1="' + (y0 - 11) + '" y2="' + (y0 + 11) + '"/><text class="tick" x="' + x(1 / n) + '" y="' + (y0 + 28) + '" text-anchor="' + (n === 1 ? 'end' : 'middle') + '">' + 1 / n + '</text>');
      }).join('') + '<text class="tick" x="' + l + '" y="' + (H - 6) + '">0.25 is the same as four equal shares</text>');
  }

  var CSS = [
    ':host{display:block;position:relative;container-type:inline-size;margin:0;color:#ecfdf5;font-family:"DM Sans",system-ui,sans-serif;font-size:15px;line-height:1.5;text-align:left;letter-spacing:normal;text-transform:none}',
    ':host([hidden]){display:none}*{box-sizing:border-box}',
    '.root{background:#022c22;border:1px solid rgba(201,168,76,.35);border-radius:12px;padding:20px}',
    'h2,h3,h4,p{margin:0}h2{font:700 22px/1.25 Cinzel,Georgia,serif;color:#E8C560;text-wrap:balance}h3{font:700 17px/1.3 Cinzel,Georgia,serif;color:#E8C560;margin:28px 0 12px}',
    'h4{font-size:15px;line-height:1.35;font-weight:600;color:#ecfdf5}',
    '.intro{color:#b9d3c8;margin-top:4px;max-width:68ch}.muted{color:#a3bfb3;font-size:13px}',
    '.tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:18px}',
    'button,select,input[type=search]{font:inherit;color:inherit;background:#064e3b;border:1px solid rgba(201,168,76,.35);border-radius:8px;min-height:44px;padding:8px 14px}',
    'button{cursor:pointer}button:hover{border-color:#E8C560}[aria-selected=true]{background:#C9A84C;border-color:#C9A84C;color:#022c22;font-weight:700}',
    ':focus-visible{outline:2px solid #E8C560;outline-offset:2px}',
    '.filters{display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center;margin:16px 0 20px}',
    '.year{display:flex;align-items:center;gap:12px;flex:1 1 280px;max-width:460px}.year output{font-weight:700;font-size:20px;color:#E8C560;min-width:3ch}',
    'input[type=range]{flex:1;accent-color:#C9A84C;min-width:0;height:44px;margin:0}input[type=search]{flex:1 1 200px;min-width:0}select{flex:0 1 auto;max-width:100%}',
    '.grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}',
    '@container (min-width:620px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.root{padding:26px}}',
    '@container (min-width:980px){.grid{grid-template-columns:repeat(3,minmax(0,1fr))}}',
    '.card{background:#043a2d;border-radius:10px;padding:16px;display:flex;flex-direction:column;gap:8px;min-width:0}',
    '.big{font-size:28px;line-height:1.1;font-weight:600;color:#ecfdf5}.big small{font-size:13px;font-weight:400;color:#a3bfb3;margin-left:6px}',
    '.plain{color:#cfe5db;font-size:14px;line-height:1.45}.keys{margin-top:16px}.keys .card{gap:10px}.keys .muted{margin-top:auto}.goal{font-size:14px;color:#a3bfb3;border-top:1px solid rgba(201,168,76,.25);padding-top:8px}.goal b{color:#E8C560}',
    '@container (min-width:980px){.grid.keys{grid-template-columns:repeat(4,minmax(0,1fr))}}',
    '.facts{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px;margin:0}.facts dt{color:#a3bfb3}.facts dd{margin:0;color:#ecfdf5;font-weight:600}',
    '.tags{display:flex;flex-wrap:wrap;gap:5px}.tags i{font-style:normal;font-size:12px;line-height:1.3;padding:2px 7px;border-radius:5px;background:rgba(110,231,183,.12);color:#c6f0dd}.tags .prov{background:rgba(232,197,96,.14);color:#f3dc94}',
    '.chart{display:block;width:100%;height:auto;touch-action:pan-y;border-radius:6px}.spark{display:block;width:96px;height:26px}',
    '.line{fill:none;stroke:#C9A84C;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}',
    '.dot{fill:#E8C560;stroke:#043a2d;stroke-width:2}.axis,.gate{stroke:rgba(236,253,245,.16);stroke-width:1}.cross{stroke:rgba(236,253,245,.55);stroke-width:1}',
    'text{font-family:inherit;fill:#a3bfb3;font-size:12px}text.end{fill:#d5eae0}text.now{fill:#ecfdf5;font-weight:700;font-size:13px}',
    '.fig{display:block;width:100%;height:auto;overflow:visible}.fig .hit{fill:transparent}.mark{outline:none}.mark text{pointer-events:none}.mark:focus-visible .hit{stroke:#E8C560;stroke-width:2}',
    '.col{fill:rgba(201,168,76,.5)}.col.on{fill:#C9A84C}.mark:hover .col{fill:#E8C560}.band{fill:rgba(110,231,183,.2)}.band.on{fill:rgba(110,231,183,.42)}.mark:hover .band,.mark:focus-visible .band{fill:rgba(110,231,183,.55)}',
    '.ring{fill:#043a2d;stroke:#C9A84C;stroke-width:2}.mark:hover .ring{fill:#C9A84C}.notch{stroke:#ecfdf5;stroke-width:2}',
    'button.name{display:inline;min-height:0;padding:2px 0;background:none;border:0;border-radius:4px;font-weight:600;text-align:left;color:#ecfdf5}button.name:hover .q{background:#E8C560;color:#022c22}',
    '.nb{white-space:nowrap}.q{display:inline-block;width:18px;height:18px;margin-left:7px;border-radius:50%;border:1px solid #E8C560;color:#E8C560;font:700 12px/16px Georgia,serif;text-align:center;vertical-align:1px}',
    '.how{display:grid;gap:10px;flex:1;align-content:center;min-height:140px}.part{display:grid;gap:2px;padding:9px 12px;border-radius:8px;background:rgba(201,168,76,.24)}.part.none{background:none;box-shadow:inset 0 0 0 1px transparent;outline:1px dashed rgba(236,253,245,.4);outline-offset:-1px}',
    '.part b{font-weight:600}.part.none b{font-weight:400;color:#d5eae0}.part span{font-size:13px;color:#b9d3c8}.how .op{display:flex;align-items:center;gap:10px;color:#d5eae0;font-size:13px}.how .op::before,.how .op::after{content:"";flex:1;height:1px;background:rgba(236,253,245,.3)}',
    '.proxy{display:block;margin-top:8px;font-size:13px;font-weight:600;line-height:1.4;color:#022c22;background:#E8C560;border-radius:5px;padding:2px 8px;width:fit-content}.status{font-size:13px;color:#f3dc94}.card .muted a,.diag a{color:#c6f0dd}.big.none{font-size:18px;color:#d5eae0;line-height:1.55}',
    '.diag{padding:18px;border-radius:10px;background:#043a2d;display:grid;grid-template-columns:minmax(0,1fr);gap:18px 32px}.diag>div{display:grid;gap:10px;align-content:start}@container (min-width:760px){.diag{grid-template-columns:repeat(2,minmax(0,1fr));align-items:center}}',
    '.sum{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.sum .part{flex:1 1 0}.diag .fig{max-width:480px}',
    '.tip{position:absolute;z-index:9;width:max-content;max-width:min(320px,calc(100% - 16px));padding:12px 14px;border-radius:8px;background:#011a12;border:1px solid #C9A84C;box-shadow:0 8px 24px rgba(0,0,0,.45);font-size:13.5px;color:#ecfdf5}.tip[hidden]{display:none}.tip p+p,.tip dl{margin:8px 0 0}.tip dl{display:grid;grid-template-columns:auto 1fr;gap:4px 12px}.tip dt{color:#a3bfb3}.tip dd{margin:0}',
    '.clusters{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}@container (min-width:560px){.clusters{grid-template-columns:repeat(2,minmax(0,1fr))}}@container (min-width:860px){.clusters{grid-template-columns:repeat(3,minmax(0,1fr))}}.clusters button{text-align:left;padding:14px;display:grid;gap:6px;align-content:start;background:#043a2d}.clusters button[aria-pressed=true]{border-color:#E8C560;box-shadow:inset 0 0 0 1px #E8C560}',
    '.clusters strong{display:flex;justify-content:space-between;gap:8px;font-size:15px}.meter{height:8px;border-radius:4px;background:rgba(201,168,76,.22);overflow:hidden}.meter i{display:block;height:100%;background:#C9A84C;border-radius:4px}',
    '.scroll{overflow-x:auto;border-radius:10px;background:#043a2d;max-height:640px;overflow-y:auto}table{border-collapse:collapse;width:100%;font-size:13.5px}',
    'th,td{padding:9px 12px;text-align:left;vertical-align:middle;border-bottom:1px solid rgba(236,253,245,.1);color:inherit;background:none}thead th{position:sticky;top:0;background:#064e3b;color:#E8C560;font-weight:600;white-space:nowrap;z-index:1}',
    'td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}td.nm{min-width:210px}td.nm small{display:block;color:#a3bfb3;font-size:12px}td.none{color:#a3bfb3}',
    '.map{display:grid;gap:14px}.map svg{display:block;width:100%;height:auto;background:#011a12;border-radius:10px}@container (min-width:860px){.map{grid-template-columns:3fr 2fr;align-items:start}}',
    '.prv{fill:#0b5a45;stroke:#022c22;stroke-width:1}.site{cursor:pointer}.site .hit{fill:transparent}.site .pt{fill:#C9A84C;stroke:#011a12;stroke-width:2}.site[aria-pressed=true] .pt{fill:#ecfdf5}.site:focus-visible{outline:none}.site:focus-visible .hit{stroke:#E8C560;stroke-width:2}',
    '.map text{font-size:13px;fill:#d5eae0;pointer-events:none;paint-order:stroke;stroke:#011a12;stroke-width:3px;stroke-linejoin:round}',
    '.sites{list-style:none;margin:0;padding:0;display:grid;gap:4px;max-height:430px;overflow:auto}.sites button{width:100%;text-align:left;display:flex;justify-content:space-between;gap:10px;background:none;border-color:transparent;padding:6px 10px}.sites button:hover{background:#064e3b}.sites button[aria-pressed=true]{background:#064e3b;border-color:#E8C560}.sites small{display:block;color:#a3bfb3;font-size:12px}',
    'details{margin-top:22px}summary{cursor:pointer;min-height:44px;display:flex;align-items:center;color:#E8C560;font-weight:600}.foot{margin-top:18px;color:#a3bfb3;font-size:13px;max-width:90ch}.foot a{color:#E8C560}',
    '.wide{grid-column:1/-1}.wide .fig{max-width:820px}.legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13px;color:#d5eae0}.legend span{display:inline-flex;align-items:center;gap:7px}.legend i{width:12px;height:12px;border-radius:3px}text.in{fill:#fff;font-weight:700;paint-order:stroke;stroke:rgba(1,26,18,.55);stroke-width:3px}.mark:hover .seg,.mark:focus-visible .seg{stroke:#ecfdf5;stroke-width:2}',
    '.here{font-size:13px;font-weight:600;color:#f3dc94}td small.src{display:block;font-size:12px}td small.src a{color:#b9d3c8}.filters[hidden]{display:none}.kpiv{font-size:20px;font-weight:600;color:#ecfdf5;line-height:1.2}',
    '@media print{.filters,.tabs,.tip,.q{display:none}.scroll{max-height:none;overflow:visible}.root{-webkit-print-color-adjust:exact;print-color-adjust:exact}.card{break-inside:avoid}}'
  ].join('');

  function define() {
    var C = class extends HTMLElement {
      connectedCallback() {
        if (this.shadowRoot) return;
        var self = this;
        load().then(function (d) { self.start(d); }).catch(function () {
          // With fallback content (the report's table), leave that content visible.
          if (!self.children.length) self.textContent = 'The dashboard could not load its data. Check your connection and reload the page.';
        });
      }
      start(d) {
        this.d = d;
        this.k = {}; d.kpis.forEach(function (k) { this.k[k.id] = k; }, this);
        this.site = {}; d.sites.forEach(function (s) { this.site[s.id] = s; }, this);
        // One province: its published readings and the KPIs mapped to its sites
        this.area = this.getAttribute('province') || '';
        this.p = (d.provinces || {})[this.area];
        this.own = this.p ? d.sites.filter(function (s) { return s.province === this.area; }, this).map(function (s) { return s.id; }, this) : [];
        var v = this.getAttribute('view');
        var hash = /^#dashboard-(\w+)$/.exec(location.hash);
        if (hash && !this.hasAttribute('single')) v = hash[1];
        this.s = { view: INTRO[v] !== undefined ? v : 'executive', year: Math.max(FIRST, Math.min(LAST, new Date().getFullYear())), cluster: '', site: '', lp: '', q: '' };
        for (var l in d.leveragePoints) LPS[l] = d.leveragePoints[l];
        INTRO.executive = d.keyIndicators.intro + ' ' + d.keyIndicators.note;
        var root = this.attachShadow({ mode: 'open' }), self = this;
        root.innerHTML = '<style>' + CSS + '</style><div class="root"></div><div class="tip" id="tip" role="tooltip" hidden></div>';
        this.tip = root.getElementById('tip');
        this.box = root.querySelector('.root');
        root.addEventListener('click', function (e) { self.click(e); });
        root.addEventListener('input', function (e) { self.input(e); });
        root.addEventListener('keydown', function (e) { self.key(e); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') self.hideTip(); });
        // Tooltips open on hover, keyboard focus and tap, and stay open while the pointer is on them.
        root.addEventListener('pointerover', function (e) {
          if (e.pointerType === 'touch') return;
          var t = e.target.closest('[data-tip],[data-about]');
          if (t) self.showTip(t); else if (!e.target.closest('.tip')) self.hideTip(200);
          else clearTimeout(self.tipTimer);
        });
        this.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') self.hideTip(200); });
        root.addEventListener('focusin', function (e) { var t = e.target.closest('[data-tip],[data-about]'); if (t) self.showTip(t); else self.hideTip(); });
        root.addEventListener('focusout', function () { self.hideTip(200); });
        document.addEventListener('pointerdown', function (e) { if (e.composedPath().indexOf(self) < 0) self.hideTip(); });
        ['pointermove', 'pointerdown'].forEach(function (n) { root.addEventListener(n, function (e) { self.hover(e); }); });
        this.draw();
      }
      list(view) {
        var d = this.d;
        if (view === 'economics') return [].concat.apply([], ECON_GROUPS.map(function (g) { return g[1]; })).map(function (id) { return this.k[id]; }, this);
        var label = d.views.filter(function (v) { return v.id === view; })[0].label;
        return d.kpis.filter(function (k) { return k.views.indexOf(label) >= 0; });
      }
      here(k) { return this.own.filter(function (i) { return k.sites.indexOf(i) >= 0; }); } // this province's sites for a KPI
      draw() {
        var s = this.s, d = this.d, single = this.hasAttribute('single');
        if (this.hasAttribute('brief')) { this.box.innerHTML = this.brief(); return; }
        var tabs = single ? '' : '<div class="tabs" role="tablist" aria-label="Dashboards">' + d.views.map(function (v) {
          var on = v.id === s.view;
          return '<button role="tab" id="t-' + v.id + '" aria-controls="panel" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-view="' + v.id + '">' + esc(v.label) + '</button>';
        }).join('') + '</div>';
        var title = d.views.filter(function (v) { return v.id === s.view; })[0].title;
        this.box.innerHTML = tabs + '<div id="panel"' + (single ? '' : ' role="tabpanel" aria-labelledby="t-' + s.view + '"') + '>' +
          (single ? '' : '<h2>' + (this.p ? esc(this.area) + ' · ' : '') + esc(title) + '</h2>') + '<p class="intro">' + (this.p ? this.intro() : INTRO[s.view]) + '</p>' +
          '<div class="filters"' + (this.p && s.view !== 'beie' ? ' hidden' : '') + '>' + (this.p ? '' : '<label class="year"><span>Year</span><input type="range" min="' + FIRST + '" max="' + LAST + '" step="1" value="' + s.year + '" aria-label="Planning year"><output>' + s.year + '</output></label>') +
          (s.view === 'beie' ? '<select aria-label="Leverage point"><option value="">All leverage points</option>' + ['LP1', 'LP2', 'LP3', 'LP4', 'LP5'].map(function (l) { return '<option' + (s.lp === l ? ' selected' : '') + '>' + l + '</option>'; }).join('') + '</select><input type="search" placeholder="Search indicators" aria-label="Search indicators" value="' + esc(s.q) + '">' : '') +
          '</div><div class="body"></div><p class="foot">' + (this.p ? 'Every figure here is for ' + esc(this.area) + ' only, without Isabela City. Where no provincial figure has been published, the card says so.' :
            esc(d.note) + ' A provisional baseline is an estimate or an upper bound that the data owner has yet to confirm. Coverage: five provinces and the Special Geographic Area; Sulu and Isabela City are excluded. Source: ' + esc(d.source) + '.') + '</p></div>';
        this.body = this.box.querySelector('.body');
        this.fill();
      }
      // The eight key indicators: what each one tells, its latest figure and its 2035 target.
      brief() {
        var d = this.d, self = this, sites = !this.hasAttribute('nosites');
        return '<p class="intro">' + esc(d.keyIndicators.intro) + '</p><div class="grid keys">' + d.keyIndicators.items.map(function (i) {
          var k = self.k[i.id];
          return '<article class="card"><h4>' + esc(i.name) + '</h4><p class="plain">' + esc(k.plain) + '</p>' +
            (i.reading ? '<div class="big">' + esc(i.reading) + '<small>' + esc(i.when) + '</small>' + (i.proxy ? '<span class="proxy">' + esc(i.proxy) + '</span>' : '') + '</div>' : '<div class="big none">No verified reading yet</div>') +
            '<p class="goal"><span>2035 target</span> <b>' + esc(k.targetText || 'To be established') + '</b></p>' +
            (sites ? '<span class="muted">Observed at ' + esc(k.sites.map(function (x) { return self.site[x].name; }).join(', ')) + '</span>' : '') + '</article>';
        }).join('') + '</div><p class="foot">' + esc(d.keyIndicators.note) + ' Source: ' + esc(d.source) + '. <a href="' + new URL('../dashboard.html#dashboard-executive', DATA_URL).href + '">Open the Executive Dashboard</a></p>';
      }
      about(k) { // tooltip content for one KPI
        var row = function (a, b) { return b ? '<dt>' + a + '</dt><dd>' + esc(b) + '</dd>' : ''; };
        return '<p>' + esc(k.plain || clean(k.name)) + '</p><dl>' + row('Formula', k.formula) +
          row('Good direction', k.type !== 'Performance KPI' ? 'Read in context' : k.id === 'BIRD-047' ? 'Read in context' : k.falls ? 'Down' : 'Up') +
          row('Objective', k.objective + ' · ' + k.objectiveName) + row('Leverage', k.lp.map(function (l) { return l + ' ' + LPS[l]; }).join('; ')) + row('Data lead', k.lead) + '</dl>';
      }
      showTip(t) {
        clearTimeout(this.tipTimer);
        if (this.tipFor === t && !this.tip.hidden) return;
        this.hideTip();
        this.tipFor = t;
        if (t.dataset.about) { this.tip.innerHTML = this.about(this.k[t.dataset.about]); t.setAttribute('aria-describedby', 'tip'); }
        else this.tip.textContent = t.dataset.tip;
        var tip = this.tip; tip.hidden = false; tip.style.left = '0'; tip.style.top = '0';
        var h = this.getBoundingClientRect(), r = t.getBoundingClientRect(), w = tip.offsetWidth, ht = tip.offsetHeight;
        var x = t.dataset.about ? r.left : r.left + r.width / 2 - w / 2;
        var above = r.top - ht - 8 > 0 && (!t.dataset.about || r.bottom + ht + 8 > window.innerHeight);
        tip.style.left = Math.max(8, Math.min(h.width - w - 8, x - h.left)) + 'px';
        tip.style.top = (above ? r.top - ht - 8 : r.bottom + 8) - h.top + 'px';
      }
      hideTip(wait) {
        var self = this; clearTimeout(this.tipTimer);
        if (wait) { this.tipTimer = setTimeout(function () { self.hideTip(); }, wait); return; }
        if (this.tipFor) this.tipFor.removeAttribute('aria-describedby');
        this.tip.hidden = true; this.tipFor = null;
      }
      fill() { this.hideTip(); this.body.innerHTML = this[(this.p ? 'p_' : '') + this.s.view](); }

      card(k) {
        var y = this.s.year, u = k.unit;
        return '<article class="card">' + this.name(k) + '<p class="plain">' + esc(k.plain || '') + '</p><div class="big" data-big="' + k.id + '">' + esc(fmt(k.years[y], u)) + '<small>planned, ' + y + '</small></div>' + chart(k, y) +
          '<dl class="facts"><div><dt>Baseline</dt><dd>' + esc(k.baselineText) + '</dd></div><div><dt>2035 target</dt><dd>' + esc(k.targetText) + '</dd></div></dl>' + tags(k) +
          '<span class="muted">' + esc(k.cluster) + ' · ' + esc(this.site[k.primary].name) + '</span></article>';
      }
      name(k) { var name = clean(k.name), cut = name.lastIndexOf(' ') + 1; return '<h4><button type="button" class="name" data-about="' + k.id + '">' + esc(name.slice(0, cut)) + '<span class="nb">' + esc(name.slice(cut)) + '<span class="q" aria-hidden="true">i</span></span></button></h4>'; }
      part(p, extra) {
        var k = p.kpi && this.k[p.kpi];
        return '<div class="part' + (k || p.value ? '' : ' none') + '"' + (extra || '') + '><span>' + esc(p.label) + '</span><b>' + (k ? esc(k.baselineText) : p.value ? esc(p.value) : 'Awaiting data') + '</b></div>';
      }
      source(s) { return s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a>' : esc(s.name); }
      // A KPI with no approved baseline: its published reading, a labelled proxy, or how it is measured and what is awaited.
      newCard(k) {
        var v = k.visual || {}, a = k.actual, p = k.proxy, sc = this.d.scenarioIcor, big = '', fig = '', foot = '';
        if (v.form === 'columns') {
          var y = Object.keys(a.values).pop();
          big = esc(fmt(a.values[y], k.unit)) + '<small>PSA actual, ' + y + '</small>'; fig = columns(k, a.values, y); foot = (a.farmShare ? a.farmShare + '% of this investment is orchards and breeding stock. ' : '') + 'Source: ' + this.source(a.source);
        } else if (p) {
          var at = p.lead || Object.keys(p.values).pop();
          big = esc(fmt(p.values[at], k.unit)) + (p.lead ? '' : '<small>' + esc(at) + '</small>') + '<span class="proxy">' + esc(k.proxyLabel) + '</span>'; fig = columns(k, p.values, at);
          foot = esc(k.proxyNote) + ' ' + (p.sources.length > 1 ? 'Sources: ' : 'Source: ') + p.sources.map(this.source).join('; ');
        } else if (v.form === 'icor') {
          big = a.rolling + '<small>two-year average, ' + a.window + '</small>'; fig = icorScale(a, sc); foot = 'Calculated from ' + this.source(a.source);
        } else if (v.form === 'scenario') {
          big = sc.low.toFixed(1) + '–' + sc.high.toFixed(1) + '<small>planning range</small>'; fig = icorScale(this.k['BIRD-048'].actual, sc, 'range'); foot = 'Source: ' + esc(sc.source);
        } else {
          big = null;
          if (v.form === 'hhi') fig = hhiScale();
          else if (v.parts) {
            fig = '<div class="how">' + this.part(v.parts[0]) + '<span class="op">divided by</span>' + this.part(v.parts[1]) + '</div>';
          }
        }
        return '<article class="card">' + this.name(k) + '<p class="plain">' + esc(k.plain || '') + '</p>' + (big ? '<div class="big">' + big + '</div>' : '<div class="big none">No verified reading yet</div>') + fig +
          '<span class="status">' + this.status(k) + '</span>' + tags(k) + '<span class="muted">' + (foot || esc(k.cluster) + ' · ' + esc(this.site[k.primary].name)) + '</span></article>';
      }
      status(k) {
        return k.id === 'BIRD-048' ? 'Baseline to be established. It has no target.' : k.id === 'BIRD-049' ? 'A planning assumption, set through an approved scenario.' : 'Baseline and target to be established';
      }
      cards(ks) {
        var rank = function (k) { return k.years ? 0 : k.actual || k.proxy || k.visual && k.visual.form === 'scenario' ? 1 : 2; };
        return '<div class="grid">' + [0, 1, 2].map(function (n) { // most complete first
          return ks.filter(function (k) { return rank(k) === n; }).map(function (k) { return n ? this.newCard(k) : this.card(k); }, this).join('');
        }, this).join('') + '</div>';
      }
      yearly(ks) {
        var ys = this.d.years;
        ks = ks.filter(function (k) { return k.years; });
        return '<details><summary>Yearly planning values, 2025–2035</summary><div class="scroll" tabindex="0" role="region" aria-label="Yearly planning values"><table><thead><tr><th>KPI ID</th><th>Indicator</th>' +
          ys.map(function (y) { return '<th class="n">' + y + '</th>'; }).join('') + '</tr></thead><tbody>' + ks.map(function (k) {
            return '<tr><td>' + k.id + '</td><td class="nm">' + esc(clean(k.name)) + '</td>' + ys.map(function (y) { return '<td class="n">' + esc(fmt(k.years[y], k.unit)) + '</td>'; }).join('') + '</tr>';
          }).join('') + '</tbody></table></div></details>';
      }
      executive() {
        var ks = this.list('executive');
        return this.cards(ks) + this.diagnostic() + this.yearly(ks);
      }
      diagnostic() {
        var k = this.k['BIRD-048'], a = k.actual;
        return '<h3>Executive diagnostic</h3><div class="diag"><div>' + this.name(k) + '<div class="big">' + a.rolling + '<small>two-year average, ' + a.window + '</small></div><p>' + esc(k.plain) + '</p>' +
          '<div class="sum">' + this.part({ label: 'Average investment a year', value: '₱' + a.investment + 'B' }) + '<span>÷</span>' + this.part({ label: 'Average output gain a year', value: '₱' + a.gain + 'B' }) + '</div>' + tags(k) + '</div>' +
          '<div>' + icorScale(a, this.d.scenarioIcor) + '<p class="status">' + this.status(k) + '</p><p class="muted">Calculated from ' + this.source(a.source) + ', constant 2018 prices, with no time lag. One year alone can swing widely, so read the average first. In ' + a.window.slice(-4) + ', ' + a.farmShare + '% of fixed investment was orchards and breeding stock, which take years to add output.</p></div></div>';
      }
      /* ---- One province ---- */
      intro() {
        var n = this.mine().length, a = esc(this.area);
        return { executive: 'Where ' + a + ' stands today: its economy, its people, its enterprises and its peace.',
          beie: 'What ' + a + ' brings to each part of the ecosystem, and its reading on the ' + n + ' BIRD indicators observed in the province.',
          economics: 'What ' + a + ' earns, where its growth came from, and what is being invested in the province.' }[this.s.view];
      }
      mine(view) { // the indicators observed at this province's sites
        return (view ? this.list(view) : this.d.kpis).filter(function (k) { return this.here(k).length; }, this);
      }
      at(k) { var self = this; return esc(this.here(k).map(function (i) { return self.site[i].name; }).join(', ')); }
      fact(title, big, note, fig, src, wide) {
        return '<article class="card' + (wide ? ' wide' : '') + '"><h4>' + esc(title) + '</h4><div class="big">' + esc(big) + '<small>' + esc(note) + '</small></div>' + fig + '<span class="muted">Source: ' + src + '</span></article>';
      }
      readings(ks) { // one card per indicator with the province's own reading
        return '<div class="grid">' + ks.map(function (k) {
          var r = this.p.kpis[k.id] || {};
          return '<article class="card">' + this.name(k) + (r.value ? '<div class="big">' + esc(r.value) + '<small>' + esc(r.note) + '</small></div>' : '<div class="kpiv">No ' + esc(this.area) + ' figure published yet</div>') +
            '<p>' + esc(r.focus) + '</p>' + (r.source ? '<span class="muted">Source: ' + this.source(r.source) + '</span>' : '') + '<span class="here">Observed at ' + this.at(k) + '</span></article>';
        }, this).join('') + '</div>';
      }
      p_executive() {
        var p = this.p, g = p.gdp, all = Object.assign({}, g.total), pov = p.poverty.rows[0], pop = p.population, top = pop.rows.slice(0, 5), rest = pop.rows.slice(5), t = p.training, c = p.peace;
        var others = rest.reduce(function (a, r) { return a + r[1]; }, 0); all[g.latest.year] = g.latest.value;
        var rows = top.concat([[rest.length + ' other municipalities', others]]), pct = function (v) { return v + '%'; };
        var bars = function (label, rs) { return rowBars(label, rs.map(function (r) { return [r[0], r[1], r[1].toLocaleString('en-US')]; }), 0); };
        return '<h3>' + esc(this.area) + ' today</h3><div class="grid">' +
          this.fact('Size of the economy', '₱' + g.latest.value + 'B', g.latest.year + ', up ' + g.latest.growth + '%', columns({ name: 'Provincial output', unit: '₱B', text: function (v) { return '₱' + v + 'B'; } }, all, g.latest.year), esc(g.source.name) + ' (2018–2023); ' + this.source(g.latestSource) + ' (' + g.latest.year + '). Constant 2018 prices.') +
          this.fact('Families below the poverty line', pov[2] + '%', p.poverty.years[1] + ', from ' + pov[1] + '% in ' + p.poverty.years[0], columns({ name: 'Family poverty', unit: '%', text: pct }, { [p.poverty.years[0]]: pov[1], [p.poverty.years[1]]: pov[2] }, p.poverty.years[1]), this.source(p.poverty.source)) +
          this.fact('People and local markets', pop.total.toLocaleString('en-US'), 'people, ' + pop.year, bars('Population by city and municipality', rows), this.source(pop.source)) + '</div>' +
          '<h3>What is moving</h3><div class="grid">' +
          this.fact('Enterprises trained', String(t.total), 'places in MSME training, ' + t.year, bars('Enterprises trained', t.rows), this.source(t.source)) +
          this.fact('Investment named for ' + this.area, peso(p.pipeline.rows[0][1]), 'largest single project', this.pipeline(), esc(p.pipeline.source.name) + '. Planned and budgeted amounts.') +
          this.fact('Peace and reintegration', p.clusters['Operating systems'][0], p.clusters['Operating systems'][1], bars('Former combatants reached', c.rows), this.source(c.source) + '; ' + this.source(c.source2)) + '</div>' +
          '<h3>Key indicators observed in ' + esc(this.area) + '</h3>' + this.readings(this.mine('executive'));
      }
      pipeline() { return rowBars('Investment named for ' + this.area, this.p.pipeline.rows.map(function (r) { return [r[0], r[1], peso(r[1])]; }), 0); }
      p_economics() {
        var p = this.p, g = p.gdp, ys = Object.keys(g.total), a = ys[0], z = ys[ys.length - 1], ind = p.industries, names = Object.keys(g.sectors);
        var up = ind.rows.slice().sort(function (x, y) { return y[2] - y[1] - (x[2] - x[1]); });
        var growth = {}; ys.slice(1).forEach(function (y, i) { growth[y] = +((g.total[y] / g.total[ys[i]] - 1) * 100).toFixed(1); }); growth[g.latest.year] = g.latest.growth;
        var person = Math.round(g.latest.value * 1e9 / p.population.total / 100) * 100;
        return '<h3>What ' + esc(this.area) + ' earns</h3><div class="grid">' +
          this.fact('Output by sector', '₱' + g.total[z] + 'B', 'in ' + z + ', from ₱' + g.total[a] + 'B in ' + a, '<div class="legend">' + names.map(function (n, i) { return '<span><i style="background:' + SECTOR[i] + '"></i>' + esc(n) + '</span>'; }).join('') + '</div>' + stacks('Output by sector, ' + a + ' to ' + z, g), esc(g.source.name) + ', constant 2018 prices', true) +
          this.fact('Yearly growth', g.latest.growth + '%', 'in ' + g.latest.year, columns({ name: 'Growth of provincial output', unit: '%', text: function (v) { return v + '%'; } }, growth, g.latest.year), esc(g.source.name) + ' (to ' + z + '); ' + this.source(g.latestSource) + ', measured against its revised ' + z + ' level') +
          this.fact('Industries that added the most output', up[0][0], 'added ' + peso(+(up[0][2] - up[0][1]).toFixed(2)) + ', ' + ind.from + '–' + ind.to, dumbbells('Output by industry', up.slice(0, 5), [ind.from, ind.to], peso, 2.6), esc(g.source.name)) +
          this.fact('Investment named for ' + this.area, peso(p.pipeline.rows[0][1]), 'largest single project', this.pipeline(), esc(p.pipeline.source.name) + '. Planned and budgeted amounts, not spending to date.') + '</div>' +
          '<div class="grid" style="margin-top:12px">' + this.fact('Output per person', '₱' + person.toLocaleString('en-US'), g.latest.year + ', constant 2018 prices', '', 'calculated from PSA output and the ' + p.population.year + ' Census') +
          this.fact('Consumer prices', p.prices.values['Dec 2025'] + '%', 'inflation, December 2025', '<p>1.2% in December 2024 and −0.9% in February 2025.</p>', this.source(p.prices.source)) + '</div>' +
          '<h3>Investment indicators observed in ' + esc(this.area) + '</h3>' + this.readings(this.mine('economics')) +
          '<details><summary>Show the output figures as a table</summary><div class="scroll" tabindex="0" role="region" aria-label="Output by sector"><table><thead><tr><th>₱ billion, 2018 prices</th>' + ys.map(function (y) { return '<th class="n">' + y + '</th>'; }).join('') + '</tr></thead><tbody>' +
          names.concat('Total').map(function (n) { var v = n === 'Total' ? g.total : g.sectors[n]; return '<tr><td class="nm">' + esc(n) + '</td>' + ys.map(function (y) { return '<td class="n">' + v[y].toFixed(2) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details>';
      }
      p_beie() {
        var s = this.s, self = this, p = this.p, all = this.mine(), q = s.q.trim().toLowerCase();
        var rows = all.filter(function (k) {
          return (!s.cluster || k.cluster === s.cluster) && (!s.lp || k.lp.indexOf(s.lp) >= 0) && (!s.site || k.sites.indexOf(s.site) >= 0) &&
            (!q || (k.id + ' ' + k.name + ' ' + k.cluster + ' ' + p.kpis[k.id].focus).toLowerCase().indexOf(q) >= 0);
        });
        return '<div class="clusters">' + CLUSTERS.map(function (c) {
          var n = all.filter(function (k) { return k.cluster === c[0]; }).length;
          return '<button aria-pressed="' + (s.cluster === c[0]) + '" data-cluster="' + c[0] + '"' + (n ? '' : ' disabled') + '><strong><span>' + c[0] + '</span><span>' + (n ? n + ' KPI' + (n > 1 ? 's' : '') : '') + '</span></strong>' +
            '<span class="kpiv">' + esc(p.clusters[c[0]][0]) + '</span><span class="muted">' + esc(p.clusters[c[0]][1]) + '</span></button>';
        }).join('') + '</div><h3>Indicators observed in ' + esc(this.area) + '</h3><p class="filters" style="margin:0 0 10px"><span class="muted" role="status">Showing ' + rows.length + ' of ' + all.length +
          (s.cluster ? ' · ' + esc(s.cluster) : '') + (s.site ? ' · ' + esc(this.site[s.site].name) : '') + '</span>' + (s.cluster || s.lp || s.site || q ? '<button data-clear>Clear filters</button>' : '') + '</p>' +
          '<div class="scroll" tabindex="0" role="region" aria-label="Indicators observed in ' + esc(this.area) + '"><table><thead><tr><th>Indicator</th><th>' + esc(this.area) + ' reading</th><th>What it covers in ' + esc(this.area) + '</th><th>Site</th></tr></thead><tbody>' +
          (rows.map(function (k) {
            var r = p.kpis[k.id];
            return '<tr><td class="nm">' + esc(clean(k.name)) + '<small>' + k.id + ' · ' + esc(k.cluster) + '</small></td><td' + (r.value ? '><b>' + esc(r.value) + '</b> ' + esc(r.note) + '<small class="src">' + self.source(r.source) + '</small>' : ' class="none">No figure published yet') + '</td><td>' + esc(r.focus) + '</td><td>' + self.at(k) + '</td></tr>';
          }).join('') || '<tr><td colspan="4">No indicator matches these filters.</td></tr>') + '</tbody></table></div>' +
          '<h3>Mapped sites</h3><p class="muted" style="margin:-6px 0 12px">Sites are monitoring points and planning candidates, not approved projects. Select one to filter the indicators.</p>' + this.map();
      }
      economics() {
        return ECON_GROUPS.map(function (g) { return '<h3>' + g[0] + '</h3>' + this.cards(g[1].map(function (id) { return this.k[id]; }, this)); }, this).join('') + this.yearly(this.list('economics'));
      }
      beie() {
        var s = this.s, all = this.d.kpis, self = this;
        var clusters = '<div class="clusters">' + CLUSTERS.map(function (c) {
          var ks = all.filter(function (k) { return k.cluster === c[0]; }), r = ks.filter(function (k) { return k.years; });
          var pc = Math.round(r.reduce(function (a, k) { return a + share(k, s.year); }, 0) / (r.length || 1));
          return '<button aria-pressed="' + (s.cluster === c[0]) + '" data-cluster="' + c[0] + '"><strong><span>' + c[0] + '</span><span>' + ks.length + ' KPIs</span></strong><span class="muted">' + c[1] + '</span>' +
            '<span class="meter" aria-hidden="true"><i style="width:' + pc + '%"></i></span><span class="muted">' + pc + '% of the way to 2035 planned by ' + s.year + ' (average of ' + r.length + ')</span></button>';
        }).join('') + '</div>';
        var q = s.q.trim().toLowerCase();
        var rows = all.filter(function (k) {
          return (!s.cluster || k.cluster === s.cluster) && (!s.lp || k.lp.indexOf(s.lp) >= 0) && (!s.site || k.sites.indexOf(s.site) >= 0) &&
            (!q || (k.id + ' ' + k.name + ' ' + k.cluster + ' ' + k.perspective).toLowerCase().indexOf(q) >= 0);
        });
        var filtered = s.cluster || s.lp || s.site || q;
        return clusters + '<h3>Indicators</h3><p class="filters" style="margin:0 0 10px"><span class="muted" role="status">Showing ' + rows.length + ' of ' + all.length +
          (s.cluster ? ' · ' + esc(s.cluster) : '') + (s.site ? ' · ' + esc(this.site[s.site].name) : '') + '</span>' + (filtered ? '<button data-clear>Clear filters</button>' : '') + '</p>' +
          '<div class="scroll" tabindex="0" role="region" aria-label="BEIE indicators"><table><thead><tr><th>Indicator</th><th>Baseline</th><th>2025–2035</th><th class="n">Planned ' + s.year + '</th><th class="n">2035 target</th><th>Primary site</th></tr></thead><tbody>' +
          (rows.map(function (k) {
            return '<tr><td class="nm">' + esc(clean(k.name)) + '<small>' + k.id + ' · ' + esc(k.cluster) + ' · ' + esc(k.perspective) + '</small>' + tags(k) + '</td><td' + (k.years ? '>' + esc(k.baselineText) : ' class="none">To be established') + '</td><td>' + (k.years ? spark(k, s.year) : '') +
              '</td><td class="n">' + (k.years ? esc(fmt(k.years[s.year], k.unit)) : '—') + '</td><td class="n">' + (k.targetText ? esc(k.targetText) : '—') + '</td><td>' + esc(self.site[k.primary].name) + '</td></tr>';
          }).join('') || '<tr><td colspan="6">No indicator matches these filters.</td></tr>') + '</tbody></table></div>' +
          '<h3>Mapped sites</h3><p class="muted" style="margin:-6px 0 12px">Sites are monitoring points and planning candidates, not approved projects. Select one to filter the indicators.</p>' + this.map() + this.yearly(all);
      }
      frame() { // the whole map for one province
        var b = [180, 90, -180, -90], area = this.area;
        this.d.boundaries.filter(function (f) { return f.name === area; }).forEach(function (f) {
          (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).forEach(function (p) { p[0].forEach(function (c) { b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])]; }); });
        });
        return { t: area, x: 0, y: 0, w: 720, h: 460, b: b };
      }
      map() {
        var s = this.s, count = {}, W = 720, H = 460;
        this.d.kpis.forEach(function (k) { k.sites.forEach(function (i) { count[i] = (count[i] || 0) + 1; }); });
        var sites = this.d.sites, own = this.own;
        if (this.p) sites = sites.filter(function (x) { return own.indexOf(x.id) >= 0; });
        var west = sites.slice().sort(function (a, b) { return a.lon - b.lon; })[0]; // its label goes to the left, the others to the right
        // Three clusters of land far apart: each gets its own frame at its own scale.
        var frames = this.p ? [this.frame()] : [
          { t: 'Lanao del Sur, Maguindanao, Cotabato City and SGA', x: 330, y: 0, w: 390, h: 460, b: [123.95, 6.45, 125.2, 8.2] },
          { t: 'Basilan', x: 0, y: 0, w: 322, h: 200, b: [121.45, 6.25, 122.5, 6.9] },
          { t: 'Tawi-Tawi', x: 0, y: 208, w: 322, h: 252, b: [119.1, 4.5, 120.95, 5.65] }
        ];
        var self = this, out = '';
        frames.forEach(function (f, n) {
          var kx = Math.cos((f.b[1] + f.b[3]) / 2 * Math.PI / 180), top = 34;
          var sc = Math.min((f.w - 24) / ((f.b[2] - f.b[0]) * kx), (f.h - top - 12) / (f.b[3] - f.b[1]));
          var ox = f.x + (f.w - (f.b[2] - f.b[0]) * kx * sc) / 2, oy = f.y + top + (f.h - top - 12 - (f.b[3] - f.b[1]) * sc) / 2;
          var P = function (c) { return [(ox + (c[0] - f.b[0]) * kx * sc), (oy + (f.b[3] - c[1]) * sc)]; };
          var land = self.d.boundaries.map(function (b) {
            var polys = b.geometry.type === 'Polygon' ? [b.geometry.coordinates] : b.geometry.coordinates;
            return '<path class="prv" d="' + polys.map(function (p) { return p.map(function (ring) { return 'M' + ring.map(function (c) { return P(c).map(function (v) { return v.toFixed(1); }).join(' '); }).join('L') + 'Z'; }).join(''); }).join('') + '"><title>' + esc(b.name) + '</title></path>';
          }).join('');
          out += '<svg x="' + f.x + '" y="' + f.y + '" width="' + f.w + '" height="' + f.h + '" viewBox="' + [f.x, f.y, f.w, f.h].join(' ') + '" overflow="hidden"><rect x="' + f.x + '" y="' + f.y + '" width="' + f.w + '" height="' + f.h + '" fill="#052a22"/>' + land +
            sites.filter(function (p) { return p.lon >= f.b[0] && p.lon <= f.b[2] && p.lat >= f.b[1] && p.lat <= f.b[3]; }).map(function (p) {
              var c = P([p.lon, p.lat]), on = s.site === p.id, r = 5 + Math.sqrt(count[p.id]) * 0.9;
              return '<g class="site" role="button" tabindex="0" aria-pressed="' + on + '" data-site="' + p.id + '" aria-label="' + esc(p.name + ', ' + count[p.id] + ' indicators') + '"><title>' + esc(p.name + ' · ' + count[p.id] + ' indicators · ' + p.lat + '°N, ' + p.lon + '°E') + '</title>' +
                '<circle class="hit" cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="13"/><circle class="pt" cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="' + r.toFixed(1) + '"/>' +
                (self.p ? '<text x="' + (c[0] + (p === west ? -r - 6 : r + 6)).toFixed(1) + '" y="' + (c[1] + 4).toFixed(1) + '" text-anchor="' + (p === west ? 'end' : 'start') + '">' + esc(p.name) + '</text>' : on ? '<text x="' + c[0].toFixed(1) + '" y="' + (c[1] - r - 6).toFixed(1) + '" text-anchor="' + (c[0] > f.x + f.w * .65 ? 'end' : c[0] < f.x + f.w * .35 ? 'start' : 'middle') + '">' + esc(p.name) + '</text>' : '') + '</g>';
            }).join('') + '<text x="' + (f.x + 12) + '" y="' + (f.y + 22) + '">' + f.t + '</text></svg>';
        });
        return '<div class="map"><svg viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Map of the ' + sites.length + ' sites linked to registry indicators">' + out + '</svg><ul class="sites">' +
          sites.slice().sort(function (a, b) { return count[b.id] - count[a.id]; }).map(function (p) {
            return '<li><button data-site="' + p.id + '" aria-pressed="' + (s.site === p.id) + '"><span>' + esc(p.name) + '<small>' + (p.name === 'City of Cotabato' ? 'Independent component city' : esc(p.province)) + ' · ' + p.lat + '°N, ' + p.lon + '°E</small></span><span>' + count[p.id] + '</span></button></li>';
          }).join('') + '</ul></div>';
      }

      go(view) {
        this.s.view = view; this.draw();
        this.shadowRoot.getElementById('t-' + view).focus();
      }
      // Re-render the body, then put keyboard focus and table scroll back where they were.
      refresh(selector) {
        var sc = Array.prototype.map.call(this.body.querySelectorAll('.scroll,.sites'), function (e) { return [e.scrollLeft, e.scrollTop]; });
        var open = !!this.body.querySelector('details[open]');
        this.fill();
        Array.prototype.forEach.call(this.body.querySelectorAll('.scroll,.sites'), function (e, i) { if (sc[i]) { e.scrollLeft = sc[i][0]; e.scrollTop = sc[i][1]; } });
        if (open) this.body.querySelector('details').open = true;
        var f = selector && this.body.querySelector(selector); if (f) f.focus({ preventScroll: true });
      }
      click(e) {
        var tip = e.target.closest('[data-tip],[data-about]'); if (tip) this.showTip(tip);
        var t = e.target.closest('[data-view],[data-cluster],[data-site],[data-clear]'), s = this.s; if (!t) return;
        if (t.dataset.view) return this.go(t.dataset.view);
        var tag = t.tagName.toLowerCase();
        if (t.dataset.cluster) { s.cluster = s.cluster === t.dataset.cluster ? '' : t.dataset.cluster; return this.refresh('[data-cluster="' + t.dataset.cluster + '"]'); }
        if (t.dataset.site) { s.site = s.site === t.dataset.site ? '' : t.dataset.site; return this.refresh(tag + '[data-site="' + t.dataset.site + '"]'); }
        s.cluster = s.site = s.lp = s.q = ''; this.draw();
      }
      input(e) {
        var t = e.target, s = this.s;
        if (t.type === 'range') { s.year = +t.value; this.box.querySelector('output').textContent = s.year; }
        else if (t.type === 'search') s.q = t.value;
        else if (t.tagName === 'SELECT') s.lp = t.value;
        this.refresh();
      }
      key(e) {
        var t = e.target, step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (t.dataset && t.dataset.view && step) {
          var ids = this.d.views.map(function (v) { return v.id; });
          e.preventDefault(); e.stopPropagation(); // the report reader also listens for arrow keys
          this.go(ids[(ids.indexOf(t.dataset.view) + step + ids.length) % ids.length]);
        } else if (t.classList.contains('chart') && step) {
          e.preventDefault(); e.stopPropagation();
          this.point(t, Math.max(FIRST, Math.min(LAST, (+t.dataset.at || this.s.year) + step)));
        } else if (t.classList.contains('site') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.click(e); }
        else if (step && /^(range|search)$/.test(t.type)) e.stopPropagation();
      }
      hover(e) {
        var t = e.target.closest && e.target.closest('.chart'); if (!t) return;
        var r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 360;
        this.point(t, Math.max(FIRST, Math.min(LAST, Math.round(FIRST + (x - 8) / 344 * (LAST - FIRST)))));
      }
      point(svg, year) { // move one chart's crosshair and readout to a year
        if (+svg.dataset.at === year) return;
        var k = this.k[svg.dataset.kpi], had = this.shadowRoot.activeElement === svg, box = document.createElement('div');
        box.innerHTML = chart(k, year);
        svg.innerHTML = box.firstChild.innerHTML; svg.dataset.at = year;
        if (had) svg.setAttribute('aria-label', clean(k.name) + ', ' + year + ': ' + fmt(k.years[year], k.unit));
      }
    };
    customElements.define('bird-dashboard', C);
  }
  define();
})();
