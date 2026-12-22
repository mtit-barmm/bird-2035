
  // Cluster councils, Chapter 7, Table 7-5 (proposed leads for coordination only; statutory functions stay with each agency)
  var LEAD = {
    OS: ['BIF-Net secretariat (BOI-MTIT)', 'Cross-cutting: moral governance, peace, inclusivity and resilience run through every council', 'Chapter7.html#ch7-a3'],
    F: ['MAFAR (MENRE, SPDA, MIPA)', 'Feedstock, land tenure and FPIC, seaweed, rubber, fisheries, renewable supply', 'Chapter7.html#ch7-a3'],
    T: ['MTIT (BEZA, MOST, halal authority)', 'Halal processing, testing, Matanog Halal Park, value addition', 'Chapter7.html#ch7-a3'],
    E: ['MPW (MOTC, MENRE-Energy, MHSD, MBHTE, BPDA)', 'Roads, ports, power, digital, skills; PPP sequencing', 'Chapter7.html#ch7-a3'],
    C: ['MTIT and BEZA (MOTC; BIMP-EAGA desk)', 'Trade facilitation, Polloc Freeport, corridors, tourism circuits', 'Chapter7.html#ch7-a3'],
    Fi: ['MFBM (Darul-Ifta advisory; CSEA; BSP as observer)', 'Islamic finance, blended finance, MSME credit, takaful', 'Chapter7.html#ch7-a3']
  };
  // Inquiry routing for the contact page: [label, inquiry tab, sector option]
  var ROUTE = {
    OS: [['General inquiry', 'general', '']],
    F: [['Agribusiness and fisheries', 'investment', 'Agribusiness & Fisheries'], ['Renewable energy', 'investment', 'Renewable Energy']],
    T: [['Halal food and beverage', 'halal', 'Halal Food & Beverage'], ['Halal cosmetics', 'halal', 'Halal Cosmetics & Personal Care'], ['Halal pharmaceuticals', 'halal', 'Halal Pharmaceuticals'], ['Manufacturing and ecozones', 'investment', 'Manufacturing & Ecozone']],
    E: [['Infrastructure and logistics', 'investment', 'Infrastructure & Logistics'], ['Digital infrastructure', 'investment', 'Digital Infrastructure & ICT'], ['Renewable energy', 'investment', 'Renewable Energy']],
    C: [['Tourism and hospitality', 'investment', 'Tourism & Hospitality'], ['Freeport and export trade', 'investment', 'Manufacturing & Ecozone']],
    Fi: [['Islamic finance and banking', 'finance', 'Islamic Finance & Banking']]
  };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ORD = ['F', 'T', 'E', 'C', 'Fi'], ANG = [-126, -54, 18, 90, 162], uid = 0;

  // A page may retell the figure for one place: opts.spots replaces the text of a cluster, opts.emph keeps one cluster highlighted,
  // opts.cards names the element on the page for each cluster (the panel links to it) and opts.onShow(k) runs on every selection.
  var spotOf = function (k, o) { return (o.spots && o.spots[k]) || D.beieSpot[k]; };

  function svgHTML(p, o) {
    var S = 480, cx = 240, cy = 240, R0 = 168, rn = 54, rc = 64, body = '';
    var P = function (a, r) { var q = a * Math.PI / 180; return [cx + r * Math.cos(q), cy + r * Math.sin(q)]; };
    var f = function (n) { return n.toFixed(1); };
    body += '<defs><marker id="' + p + 'Arr" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1L9 5L0 9z" fill="#E8C560"/></marker>' +
      '<radialGradient id="' + p + 'Core" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#064e3b"/><stop offset="1" stop-color="#011a12"/></radialGradient>' +
      '<path id="' + p + 'Orb" d="M' + f(cx) + ' ' + f(cy + 74) + 'a74 74 0 1 1 0.01 0z" fill="none"/></defs>';
    body += '<circle cx="' + cx + '" cy="' + cy + '" r="' + R0 + '" fill="none" stroke="rgba(201,168,76,.12)" stroke-width="1"/>';
    ORD.forEach(function (k, i) { var a = P(ANG[i], rc + 18), b = P(ANG[i], R0 - rn - 6); body += '<line class="beie-spoke" data-k="' + k + '" x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '" stroke="#E8C560" stroke-opacity=".35" stroke-width="1.5"/>'; });
    var dl = 2 * Math.asin((rn + 10) / (2 * R0)) * 180 / Math.PI;
    ORD.forEach(function (k, i) {
      var p0 = P(ANG[i] + dl, R0), p1 = P(ANG[i] + 72 - dl, R0), d = 'M' + f(p0[0]) + ' ' + f(p0[1]) + 'A' + R0 + ' ' + R0 + ' 0 0 1 ' + f(p1[0]) + ' ' + f(p1[1]);
      body += '<path d="' + d + '" fill="none" stroke="rgba(232,197,96,.45)" stroke-width="2" marker-end="url(#' + p + 'Arr)"/><path class="beie-flow" d="' + d + '" fill="none" stroke="#fdf6e3" stroke-opacity=".7" stroke-width="2"/>';
    });
    var g = '', n = 14; for (var j = 0; j < n * 2; j++) { var a = j * Math.PI / n, r1 = (j % 2) ? rc - 7 : rc, a2 = (j + 1) * Math.PI / n; g += (j ? 'L' : 'M') + f(cx + r1 * Math.cos(a)) + ' ' + f(cy + r1 * Math.sin(a)) + 'L' + f(cx + r1 * Math.cos(a2)) + ' ' + f(cy + r1 * Math.sin(a2)); } g += 'Z';
    var osTxt = ['RESILIENCE', 'PEACE', 'INCLUSIVITY'].map(function (w, i) { return '<text class="beie-orbtxt" text-anchor="middle"><textPath href="#' + p + 'Orb" startOffset="' + (30 + i * 20) + '%">' + w + '</textPath></text>'; }).join('');
    body += '<g class="grow" style="transform-origin:' + cx + 'px ' + cy + 'px;transition-delay:.55s">' + osTxt +
      '<g class="beie-r beie-node" data-k="OS" tabindex="0" role="button" aria-label="Moral Governance: the operating system" style="color:#E8C560"><g class="bn-body">' +
      '<circle class="bn-halo" cx="' + cx + '" cy="' + cy + '" r="' + (rc + 6) + '" fill="none" stroke="#E8C560" stroke-opacity=".4" stroke-width="1.5"/>' +
      '<path class="beie-gear bn-ring" d="' + g + '" fill="#8B6C28" fill-opacity=".55" stroke="#E8C560" stroke-width="2"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + (rc - 13) + '" fill="url(#' + p + 'Core)" stroke="#E8C560" stroke-width="1.5"/>' +
      '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" style="font-family:Cinzel,serif;font-size:12.5px;font-weight:700;fill:#E8C560;pointer-events:none">Moral</text>' +
      '<text x="' + cx + '" y="' + (cy + 13) + '" text-anchor="middle" style="font-family:Cinzel,serif;font-size:11.5px;font-weight:700;fill:#E8C560;pointer-events:none">Governance</text></g></g></g>';
    ORD.forEach(function (k, i) {
      var q = P(ANG[i], R0), x = q[0], y = q[1], c = CL[k].c, sp = spotOf(k, o), em = o.emph === k;
      body += '<g class="grow" style="transform-origin:' + f(x) + 'px ' + f(y) + 'px;transition-delay:' + (i * .1).toFixed(1) + 's">' +
        '<g class="beie-r beie-node' + (em ? ' beie-emph' : '') + '" data-k="' + k + '" tabindex="0" role="button" aria-label="' + esc(CL[k].n + ': ' + sp.role) + '" style="color:' + c + '"><g class="bn-body">' +
        '<circle class="bn-halo" cx="' + f(x) + '" cy="' + f(y) + '" r="' + (rn + 7) + '" fill="none" stroke="' + c + '" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="3 4"/>' +
        (em ? '<circle class="bn-emph" cx="' + f(x) + '" cy="' + f(y) + '" r="' + (rn + 5) + '" fill="none" stroke="#E8C560" stroke-width="2.5"/>' : '') +
        '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + rn + '" fill="#011a12"/>' +
        '<circle class="bn-tint bn-ring" cx="' + f(x) + '" cy="' + f(y) + '" r="' + rn + '" fill="' + c + '" fill-opacity=".18" stroke="' + c + '" stroke-width="2.5"/>' +
        '<g transform="translate(' + f(x - 14) + ' ' + f(y - 41) + ') scale(1.17)" fill="none" stroke="#E8C560" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"><path d="' + BEIE_ICON[k] + '"/></g>' +
        '<text x="' + f(x) + '" y="' + f(y + 9) + '" text-anchor="middle" style="font-size:12.5px;font-weight:700;fill:#ecfdf5;pointer-events:none">' + esc(CL[k].n) + '</text>' +
        '<text x="' + f(x) + '" y="' + f(y + 24) + '" text-anchor="middle" style="font-size:9.5px;fill:#E8C560;pointer-events:none">' + esc(sp.role) + '</text></g></g></g>';
    });
    return '<svg class="beie-eng" viewBox="0 0 ' + S + ' ' + S + '" role="group" aria-label="BEIE engine: Moral Governance at the centre, surrounded by Foundations, Transformers, Enablers, Connectors and Financiers. Select a part to read about it.">' + body + '</svg>';
  }

  function spotHTML(k, o) {
    var s = spotOf(k, o), b = D.beie[k], c = D.clusters.filter(function (x) { return x.k === k; })[0], L = LEAD[k], h = '';
    var pt = function (p, hot) { return '<div class="bs-pt' + (hot ? ' hot' : '') + '"><h5>' + esc(p[0]) + '</h5><p>' + esc(p[1]) + '</p></div>'; };
    h += '<div class="bs-kick">' + esc(s.kick) + '<span>' + esc(s.role) + '</span></div>';
    h += '<h4 class="bs-title">' + esc(s.title) + '</h4>';
    h += '<p class="bs-lead">' + s.lead + '</p>';
    if (s.loop) h += '<div class="bs-loop" aria-label="Reinforcing loop"><span>' + esc(s.loop[0]) + '</span><em>⇄</em><span class="mid">' + esc(s.loop[1]) + '</span><em>⇄</em><span>' + esc(s.loop[2]) + '</span><em aria-hidden="true">↻</em></div>';
    if (s.stats) h += '<div class="bs-stats">' + s.stats.map(function (x) { return '<div class="bs-stat"><b>' + esc(x[0]) + '</b><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>';
    if (o.mode !== 'route') {
      if (s.kind === 'chain') h += '<div class="bs-chain">' + s.pts.map(function (p, i) { return (i ? '<span class="bs-arrow" aria-hidden="true">→</span>' : '') + pt(p, i === s.hot); }).join('') + '</div>';
      else h += '<div class="bs-grid">' + s.pts.map(function (p) { return pt(p); }).join('') + '</div>';
      if (s.callout) h += '<div class="bs-callout"><h5>' + esc(s.callout[0]) + '</h5><p>' + esc(s.callout[1]) + '</p></div>';
      if (s.chips) h += '<div class="bs-chips"><b>Key capital mechanisms</b>' + s.chips.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>';
    }
    if (o.council) h += '<div class="bs-lead-org"><span class="tag">' + (k === 'OS' ? 'Coordination' : 'Cluster council lead') + '</span><b>' + esc(L[0]) + '</b><small>' + esc(L[1]) + '</small></div>';
    if (o.mode === 'route') {
      h += '<div class="bs-route"><b>Ask us about</b>' + ROUTE[k].map(function (r, i) { return '<button type="button" data-route="' + i + '">' + esc(r[0]) + ' →</button>'; }).join('') + '</div>';
      h += '<div class="bs-foot">BIF-Net routes your inquiry to the lead office; permits and incentives stay with the agencies that grant them by law. <a href="' + o.report + L[2] + '">How BIF-Net works →</a></div>';
    } else {
      h += '<div class="bs-foot">' + (o.cards && o.cards[k] ? '<a class="bs-card" href="#' + esc(o.cards[k]) + '" target="_self" data-card="' + k + '">Open the ' + (k === 'OS' ? 'Operating Systems' : esc(CL[k].n)) + ' card <span aria-hidden="true">↓</span></a>' : '') + (o.spots ? 'Region-wide diagnostic. ' : '') + '<b>Trap: ' + esc(c.arch) + '</b>, rated accurate by ' + c.pct + '% of stakeholders. Readiness ' + c.ready.toFixed(2) + ' against urgency ' + c.urg.toFixed(2) + '.<br><a href="' + o.report + 'Chapter2.html' + b.a + '">Read the ' + esc(k === 'OS' ? 'operating systems' : CL[k].n) + ' diagnostic →</a>' + (o.council ? ' · <a href="' + o.report + L[2] + '">Cluster councils (Table 7-5) →</a>' : '') + '</div>';
    }
    return h;
  }

  function mount(root, opts) {
    var o = { mode: 'diagnose', report: 'report/', start: 'OS', council: true, onRoute: null };
    for (var key in (opts || {})) o[key] = opts[key];
    var p = 'beie' + (++uid);
    root.classList.add('beie-x');
    root.innerHTML = '<div class="beie-stage"><figure class="beie-fig"><div class="beie-chart">' + svgHTML(p, o) + '</div>' +
      '<div class="beie-pick" role="group" aria-label="Choose a part of the ecosystem">' + ['OS'].concat(ORD).map(function (k) { return '<button type="button" data-k="' + k + '" aria-pressed="false"><i style="background:' + (k === 'OS' ? '#E8C560' : CL[k].c) + '"></i>' + (k === 'OS' ? 'Moral Governance' : esc(CL[k].n)) + '</button>'; }).join('') + '</div></figure>' +
      '<article class="beie-spot" aria-live="polite" tabindex="-1"></article></div>';
    var eng = root.querySelector('.beie-eng'), spot = root.querySelector('.beie-spot');
    function show(k) {
      eng.classList.add('has-sel'); eng.classList.toggle('os-sel', k === 'OS');
      Array.prototype.forEach.call(root.querySelectorAll('.beie-node'), function (n) { var on = n.getAttribute('data-k') === k; n.classList.toggle('sel', on); n.setAttribute('aria-pressed', String(on)); });
      Array.prototype.forEach.call(root.querySelectorAll('.beie-spoke'), function (s) { s.classList.toggle('on', k === 'OS' || s.getAttribute('data-k') === k); });
      Array.prototype.forEach.call(root.querySelectorAll('.beie-pick button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k') === k)); });
      spot.style.setProperty('--acc', k === 'OS' ? '#E8C560' : CL[k].c);
      spot.classList.remove('bs-anim'); spot.innerHTML = spotHTML(k, o); void spot.offsetWidth; spot.classList.add('bs-anim');
      spot.setAttribute('data-k', k);
      if (o.onShow) o.onShow(k);
    }
    root.addEventListener('click', function (e) {
      var r = e.target.closest('[data-k]'); if (r && root.contains(r) && (r.classList.contains('beie-r') || r.closest('.beie-pick'))) { show(r.getAttribute('data-k')); return; }
      var b = e.target.closest('[data-route]'); if (b && o.onRoute) { var k = spot.getAttribute('data-k'), rt = ROUTE[k][+b.getAttribute('data-route')]; o.onRoute({ cluster: k, label: rt[0], tab: rt[1], sector: rt[2] }); }
    });
    root.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('beie-r')) { e.preventDefault(); show(e.target.getAttribute('data-k')); } });
    // grow-in when scrolled into view
    if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { root.classList.add('is-in'); io.disconnect(); } }); }, { threshold: .2 }); io.observe(root); } else root.classList.add('is-in');
    show(o.start);
    return { show: show };
  }
  window.BIRDBeie = { mount: mount };
  // Pages can place the slide 11 figure with <div data-beie-engine></div>.
  function auto() { Array.prototype.forEach.call(document.querySelectorAll('[data-beie-engine]'), function (el) { if (!el.classList.contains('beie-x')) mount(el, { council: false }); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
