/* BIRD Validation Survey results.
 *
 *   <bird-survey-results></bird-survey-results>
 *
 * One element for public/survey-dashboard.html and the platform's MEL Dashboard, so both always show the same results.
 * The survey closed on 20 August 2026 (n = 76). Its results are fixed, so they are written here and the element makes
 * no database call: it cannot fail to load data, and it never touches an individual response.
 *
 * Sources: report Chapter 2 (Tables 5, 8, 15, 18), Chapter 3 (Tables 2, 11, 16 and the validation evidence),
 * Chapter 7, public/slides.html (slides 12 to 22) and docs/DATA_REGISTER.md section 4. If the report changes, change D. */
(function () {
  'use strict';
  if (!window.customElements || customElements.get('bird-survey-results')) return;

  var CL = { OS: 'Operating systems', F: 'Foundations', T: 'Transformers', E: 'Enablers', C: 'Connectors', Fi: 'Financiers' };
  var D = {
    // Report Table 5. null = the survey asked no question of that kind for the cluster. n = answers to the readiness item.
    clusters: [
      { c: 'F', s: 3.45, o: 3.93, w: 15.92, t: 2.69, ready: 3.45, urgent: 3.70, conf: 3.69, n: 73, a: 'ch2-c1-diagnostic' },
      { c: 'T', s: 3.41, o: null, w: 16.15, t: 2.77, ready: 3.40, urgent: 3.69, conf: 3.60, n: 65, a: 'ch2-c2-diagnostic' },
      { c: 'E', s: 3.26, o: 4.01, w: 17.13, t: 2.94, ready: 3.33, urgent: 4.04, conf: 3.70, n: 73, a: 'ch2-c3-diagnostic' },
      { c: 'C', s: 3.50, o: 4.04, w: null, t: 2.97, ready: 3.61, urgent: 3.94, conf: 3.86, n: 71, a: 'ch2-c4-diagnostic' },
      { c: 'Fi', s: 3.29, o: 3.99, w: 15.66, t: null, ready: 3.55, urgent: 3.88, conf: 3.78, n: 67, a: 'ch2-c5-diagnostic' },
      { c: 'OS', s: 3.48, o: 3.97, w: 16.16, t: 2.95, ready: 3.58, urgent: 3.93, conf: 3.85, n: 71, a: 'ch2-os-diagnostic' }
    ],
    // Report Table 2 of Chapter 3 and its note: all 55 scored items.
    swot: {
      S: [['Seaweed dominance', 3.71, 'F'], ['Agriculture, fisheries and forestry base', 3.69, 'F'], ['Cultural heritage', 3.59, 'T'], ['Peace dividend', 3.50, 'OS'], ['BIMP-EAGA location', 3.50, 'C'], ['Policy recognition', 3.45, 'OS'], ['Polloc Freeport', 3.43, 'T'], ['Young population', 3.37, 'E'], ['Domestic halal demand', 3.36, 'T'], ['Islamic finance framework', 3.29, 'Fi'], ['Halal legitimacy', 3.26, 'T'], ['Lake Lanao', 3.24, 'F'], ['Renewable energy endowments', 3.15, 'F'], ['Lanao del Sur growth', 3.15, 'E']],
      W: [['Low literacy', 18.19, 'E'], ['Malnutrition', 17.84, 'E'], ['Infrastructure deficits', 17.41, 'E'], ['Poverty', 17.15, 'E'], ['Skills mismatch', 16.96, 'E'], ['Underspending', 16.85, 'OS'], ['Low technology adoption', 16.62, 'E'], ['Cold chain gaps', 16.42, 'T'], ['Weak market linkages', 16.41, 'T'], ['Land tenure', 15.92, 'F'], ['Fragmented data', 15.75, 'E'], ['Low access to formal finance', 15.66, 'Fi'], ['Weak halal certification', 15.65, 'T'], ['Fragmented policy', 15.46, 'OS']],
      O: [['Global halal market', 4.13, 'C'], ['Renewable energy investment', 4.12, 'F'], ['Digital leapfrogging', 4.10, 'E'], ['BIMP-EAGA integration', 4.08, 'C'], ['ASEAN halal economy', 4.05, 'C'], ['Climate-adaptation finance', 4.03, 'OS'], ['Mindanao–Sabah landbridge', 4.02, 'C'], ['Payment for ecosystem services', 3.99, 'F'], ['Islamic finance ecosystem', 3.99, 'Fi'], ['Forestry Code', 3.97, 'F'], ['UAE export corridor', 3.92, 'C'], ['Tourism recovery', 3.91, 'E'], ['Post-conflict reconstruction', 3.90, 'OS'], ['Carbon markets', 3.66, 'F']],
      T: [['Security incidents', 3.20, 'OS'], ['Commodity price volatility', 3.19, 'C'], ['Climate change', 3.14, 'OS'], ['Infrastructure cost overruns', 3.07, 'E'], ['Drifting goals', 3.03, 'OS'], ['National coordination gaps', 2.91, 'OS'], ['Competition from halal hubs', 2.88, 'C'], ['Economic downturn', 2.86, 'C'], ['Political transition', 2.85, 'OS'], ['Cyber insecurity', 2.80, 'E'], ['Halal standards recognition', 2.77, 'T'], ['Rubber leaf disease', 2.69, 'F'], ['Fragmented mandates', 2.57, 'OS']]
    },
    // [name, cluster, % very or somewhat accurate, % very accurate (null = not reported), meaning, response, leverage point, anchor]
    traps: [
      ['The Big Man', 'OS', 99, 62, 'Decisions and resources flow through one powerful person instead of institutions, so delivery stalls when leaders change.', 'Merit-based appointments, open procurement and public budget data.', 'LP3', 'ch2-os-big-man'],
      ['Tragedy of the Commons', 'F', 99, 55, 'Many users draw on the same forests, water and fishing grounds until the resource runs down.', 'Pass the Forestry Code, share benefits and manage resources with communities.', 'LP5', 'ch2-c1-5'],
      ['Limits to Growth', 'E', 99, 46, 'Investment grows, then hits a ceiling of weak power, roads and skills.', 'Build power, roads and skills ahead of demand.', 'LP2', 'ch2-c3-3'],
      ['Success to the Successful', 'C', 99, 39, 'The connected mainland keeps attracting resources while the islands fall behind.', 'Set an allocation floor and prioritise island links.', 'LP3, LP2', 'ch2-c4-2'],
      ['Drifting Goals', 'OS', 99, null, 'When results lag, targets are quietly lowered.', 'Protect the targets and report every change openly.', 'LP3', 'ch2-os-7'],
      ['Fixes that Fail', 'OS', 96, 37, 'Quick incentives ease the problem for a while, then it returns because reform was delayed.', 'Tie incentives to milestones and publish delivery data.', 'LP3', 'ch2-os-7'],
      ['Shifting the Burden', 'Fi', 96, 28, 'Short-term finance meets today’s need and delays lasting Islamic finance institutions.', 'Build Islamic finance providers, products and rules.', 'LP4', 'ch2-c5-2'],
      ['Escalation', 'OS', 96, null, 'Provinces, groups or agencies match each other’s claims and drain shared resources.', 'Agree shared goals and allocate by formula.', 'LP3', 'ch2-os-7'],
      ['Growth and Underinvestment', 'T', 95, 51, 'Demand grows, but halal certification and processing capacity do not keep up.', 'Invest in certification, laboratories and cold chain before demand peaks.', 'LP1', 'ch2-c2-3']
    ],
    // Report Table 11 of Chapter 3: analytical baseline, all respondents (n = 75), those who moved a slider (n = 50).
    options: [['IEDS', 'Integrated Ecosystem Development', 8.83, 6.05, 6.57], ['HEDS', 'Halal Economy Dominance', 7.53, 5.90, 6.35], ['IFES', 'Infrastructure-First Enabling', 7.46, 5.77, 6.16], ['GEMS', 'Green Economy Monetisation', 7.16, 5.73, 6.10]],
    // [location, responses]. Report Chapter 3: 72 of 76 named a location.
    places: [['Cotabato City', 27], ['Maguindanao del Norte', 22], ['Region-wide', 11], ['Special Geographic Area', 7], ['Maguindanao del Sur', 3], ['Lanao del Sur', 2], ['Basilan', 0], ['Tawi-Tawi', 0], ['No location given', 4]],
    workshops: [['24 March 2026', 'Cotabato City', 'Maguindanao del Norte, Maguindanao del Sur and the SGA'], ['12 May 2026', 'Marawi City', 'Lanao del Sur'], ['20 June 2026', 'Isabela City (outside BARMM)', 'Basilan'], ['28 October 2026', 'Bongao', 'Tawi-Tawi']]
  };
  var Q = {
    S: ['Strengths', 'RI = (Impact × Likelihood) ÷ 5', 5, 'What we can build on. Natural resources lead.'],
    W: ['Weaknesses', 'Risk = Impact × Likelihood, 1–25', 25, 'What holds us back. The top five are all in Enablers.'],
    O: ['Opportunities', 'RI = √(Impact × Likelihood)', 5, 'What we can seize. Most sit in one tight, high band.'],
    T: ['Threats', 'VI = (Impact² × Likelihood) ÷ 25', 5, 'What could hurt us. Security, prices and climate lead.']
  };
  var TABS = [['overview', 'Overview'], ['swot', 'SWOT scores'], ['traps', 'Systems traps'], ['strategy', 'Strategy and budget'], ['who', 'Who answered']];
  var CH2 = '/report/Chapter2.html#', CH3 = '/report/Chapter3.html#', CH7 = '/report/Chapter7.html';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function link(href, text) { return '<a href="' + href + '">' + text + '</a>'; }
  function chip(c) { return '<span class="chip">' + CL[c] + '</span>'; }
  function f2(v) { return v.toFixed(2); }
  // One row of a bar list. o: value, text, max, sub, tip, on (the highlighted row)
  function bar(label, o) {
    return '<li class="bar' + (o.on ? ' on' : '') + '"' + (o.tip ? ' data-tip="' + esc(o.tip) + '" tabindex="0"' : '') + '><span class="lab">' + label + '</span><b>' + esc(o.text) + '</b>' +
      '<span class="track" aria-hidden="true"><i style="width:' + (o.value / o.max * 100).toFixed(1) + '%"></i></span>' + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</li>';
  }
  function bars(rows) { return '<ul class="bars">' + rows.join('') + '</ul>'; }
  // Counts out of n who answered. rows: [label, count]; the first is highlighted.
  function votes(rows, n) {
    return bars(rows.map(function (r, i) { return bar(esc(r[0]), { value: r[1], max: rows[0][1], text: r[1] + ' of ' + n, sub: (r[1] / n * 100).toFixed(1) + '%', on: !i }); }));
  }
  function percents(rows) { return bars(rows.map(function (r, i) { return bar(esc(r[0]), { value: r[1], max: 100, text: r[1] + '%', on: !i }); })); }
  // Mean ratings on the 1–5 scale. rows: [label, mean, note]
  function means(rows) { return bars(rows.map(function (r) { return bar(esc(r[0]), { value: r[1], max: 5, text: f2(r[1]), sub: r[2] ? esc(r[2]) : '', on: true }); })); }
  function card(title, body, src, wide) { return '<article class="card' + (wide ? ' wide' : '') + '"><h4>' + title + '</h4>' + body + (src ? '<p class="src">Source: ' + src + '</p>' : '') + '</article>'; }

  // Readiness, urgency and opportunity on one 3.0–4.25 scale.
  function gaps() {
    var lo = 3, hi = 4.25, x = function (v) { return ((v - lo) / (hi - lo) * 100).toFixed(1); };
    var dot = function (k, name, v) { return '<i class="dot ' + k + '" style="left:' + x(v) + '%" data-tip="' + name + ' ' + f2(v) + ' of 5"></i>'; };
    return '<div class="legend"><span><i class="dot r"></i>Readiness</span><span><i class="dot u"></i>Urgency</span><span><i class="dot o"></i>Opportunity</span></div><ul class="gaps">' +
      D.clusters.slice().sort(function (a, b) { return (b.urgent - b.ready) - (a.urgent - a.ready); }).map(function (c, i) {
        var top = Math.max(c.urgent, c.o || 0);
        return '<li' + (i ? '' : ' class="on"') + '><span class="lab">' + CL[c.c] + '</span><span class="plot"><span class="rail"></span><span class="span" style="left:' + x(c.ready) + '%;width:' + (x(top) - x(c.ready)).toFixed(1) + '%"></span>' +
          (c.o ? dot('o', 'Opportunity', c.o) : '') + dot('u', 'Urgency', c.urgent) + dot('r', 'Readiness', c.ready) + '</span><b>+' + f2(c.urgent - c.ready) + '</b></li>';
      }).join('') + '<li class="axis" aria-hidden="true"><span></span><span class="plot">' + [3, 3.5, 4].map(function (v) { return '<em style="left:' + x(v) + '%">' + v.toFixed(1) + '</em>'; }).join('') + '</span><b>gap</b></li></ul>';
  }
  function diagnostic() {
    var cols = [['s', 'Strength', '1–5'], ['o', 'Opportunity', '1–5'], ['w', 'Weakness risk', '1–25'], ['t', 'Threat', '1–5'], ['ready', 'Readiness', '1–5'], ['urgent', 'Urgency', '1–5'], ['conf', 'Confidence', '1–5']];
    var range = {};
    cols.forEach(function (c) { var v = D.clusters.map(function (k) { return k[c[0]]; }).filter(function (n) { return n !== null; }); range[c[0]] = [Math.min.apply(0, v), Math.max.apply(0, v)]; });
    return '<div class="scroll" tabindex="0" role="region" aria-label="Scores by cluster"><table><thead><tr><th scope="col">Cluster</th>' + cols.map(function (c) { return '<th scope="col" class="n">' + c[1] + '<small>' + c[2] + '</small></th>'; }).join('') + '</tr></thead><tbody>' +
      D.clusters.map(function (k) {
        return '<tr><th scope="row">' + link(CH2 + k.a, CL[k.c]) + '</th>' + cols.map(function (c) {
          var v = k[c[0]], r = range[c[0]];
          return v === null ? '<td class="n none">not asked</td>' : '<td class="n" style="background:rgba(25,158,112,' + (0.06 + 0.5 * (v - r[0]) / (r[1] - r[0])).toFixed(2) + ')">' + f2(v) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  function chain() {
    var left = 100, byC = {};
    D.clusters.forEach(function (c) { byC[c.c] = c.ready; });
    return bars([bar('Potential value', { value: 100, max: 100, text: '₱100' })].concat(['F', 'E', 'T', 'C', 'Fi', 'OS'].map(function (c) {
      left *= byC[c] / 5;
      return bar('After ' + CL[c], { value: left, max: 100, text: '₱' + left.toFixed(1), sub: 'passes on ' + (byC[c] / 5 * 100).toFixed(1) + '%', on: c === 'OS' });
    })));
  }

  var VIEW = {
    overview: function () {
      return '<div class="tiles">' + [['76', 'consented responses', '3–20 August 2026'], ['55', 'SWOT factors scored', 'for impact and likelihood'], ['64 of 65', 'support IEDS fully or partly', '44 fully, 20 partly'], ['95–99%', 'say the systems traps are accurate', 'nine traps tested']].map(function (t) {
        return '<div class="tile"><b>' + t[0] + '</b><span>' + t[1] + '</span><small>' + t[2] + '</small></div>';
      }).join('') + '</div><h3>Three findings</h3><ol class="finds">' +
        '<li><b>People see the opportunity.</b> Every cluster we asked about scored between 3.93 and 4.04 out of 5. The global halal market is highest, at 4.13.</li>' +
        '<li><b>We are not ready enough to seize it.</b> Readiness is below urgency in all six groups. Enablers has the widest gap: 0.71 points.</li>' +
        '<li><b>The biggest weaknesses are about people.</b> Low literacy (18.19) and malnutrition (17.84) carry the highest risk scores, out of 25.</li></ol>' +
        '<div class="grid">' + card('Readiness trails urgency everywhere', '<p class="muted">Mean ratings out of 5. The number on the right is urgency minus readiness.</p>' + gaps() + '<p class="muted">Transformers had no opportunity questions.</p>', link(CH2 + 'p7-dashboard', 'Chapter 2, Table 5') + ' and ' + link('/slides.html', 'slide 14')) +
        card('Of every ₱100 of potential, about ₱11.50 comes through', '<p class="muted">Each part passes on only the share it is ready to handle, so the gaps multiply.</p>' + chain() + '<p class="muted">An illustration built from the readiness ratings, not an official statistic.</p>', link(CH2 + 'ch2-throughput', 'Chapter 2, Table 18')) + '</div>' +
        '<h3>Scores by cluster</h3><p class="muted">Compare down a column, not across: each column has its own scale. A stronger colour means a higher score in that column.</p>' + diagnostic() +
        '<p class="src">Source: ' + link(CH2 + 'p7-dashboard', 'Chapter 2, Table 5') + '; confidence from ' + link(CH7, 'Chapter 7') + '. “Not asked” is not a zero.</p>';
    },
    swot: function (s) {
      return '<p class="muted">Respondents rated the impact and likelihood of each factor from 1 to 5. Choose a cluster to see only its factors.</p><div class="filters" role="group" aria-label="Filter by cluster"><button data-cl="" aria-pressed="' + !s.cl + '">All clusters</button>' +
        ['F', 'T', 'E', 'C', 'Fi', 'OS'].map(function (c) { return '<button data-cl="' + c + '" aria-pressed="' + (s.cl === c) + '">' + CL[c] + '</button>'; }).join('') + '</div><div class="grid">' +
        ['S', 'W', 'O', 'T'].map(function (k) {
          var q = Q[k], all = D.swot[k], rows = all.filter(function (r) { return !s.cl || r[2] === s.cl; }), cut = !s.cl && !s.all ? 6 : rows.length;
          return card(q[0] + ' <span class="count">' + Math.min(cut, rows.length) + ' of ' + all.length + '</span>', '<p class="muted">' + q[3] + '<br>' + q[1] + '</p>' + (rows.length ? bars(rows.slice(0, cut).map(function (r) {
            return bar(esc(r[0]), { value: r[1], max: q[2], text: f2(r[1]), sub: CL[r[2]], on: r === all[0], tip: r[0] + ': ' + f2(r[1]) + ' on a scale up to ' + q[2] + '. Rank ' + (all.indexOf(r) + 1) + ' of ' + all.length + '.' });
          })) : '<p class="none">The survey asked no question of this kind for ' + CL[s.cl] + '. This is not a zero score.</p>'));
        }).join('') + '</div>' + (s.cl ? '' : '<p class="more"><button data-all>' + (s.all ? 'Show the top six only' : 'Show all 55 factors') + '</button></p>') +
        '<h3>How to read the scores</h3><p>Strengths, opportunities and threats: 4.0 and above needs action now, 3.0–3.9 is high, 2.0–2.9 is moderate and below 2.0 is low. Weakness risk runs to 25, so do not compare its bars with the other three. Items less than 0.1 apart are effectively tied.</p>' +
        '<p class="src">Source: ' + link(CH3 + 'ch3-a-1', 'Chapter 3, Table 2') + ' and ' + link('/slides.html', 'slides 12 to 15') + '. 63–73 valid ratings for most items.</p>';
    },
    traps: function () {
      return '<p class="muted">A systems trap is a pattern that keeps bringing a problem back. We asked if each one describes the Bangsamoro accurately.</p>' +
        '<div class="legend"><span><i class="key v"></i>Very accurate</span><span><i class="key s"></i>Somewhat accurate</span><span><i class="key b"></i>Both together (split not reported)</span></div><div class="traps">' +
        D.traps.map(function (t) {
          return '<article class="trap"><div class="head"><h4>' + link(CH2 + t[7], t[0]) + '</h4>' + chip(t[1]) + '<b>' + t[2] + '%</b></div><div class="stack" role="img" aria-label="' + t[2] + '% rated it very or somewhat accurate' + (t[3] === null ? '' : ', ' + t[3] + '% very accurate') + '">' +
            (t[3] === null ? '<i class="b" style="width:' + t[2] + '%"></i>' : '<i class="v" style="width:' + t[3] + '%"><span>' + t[3] + '%</span></i><i class="s" style="width:' + (t[2] - t[3]) + '%"><span>' + (t[2] - t[3]) + '%</span></i>') + '</div>' +
            '<p>' + t[4] + '</p><p class="do"><b>What to do:</b> ' + t[5] + ' <span class="chip">' + t[6] + '</span></p></article>';
        }).join('') + '</div><h3>The growth loops and the iceberg</h3><div class="grid">' +
        card('Two loops that drive growth', percents([['Investment creates jobs, income and more investment', 97], ['Good governance builds investor confidence', 91]]) + '<p class="muted">Share who rated the loop accurate.</p>', link(CH2 + 'ch2-synthesis-1', 'Chapter 2, Figure 25')) +
        card('Looking below the surface', means([['The iceberg model describes our investment system', 4.26, '85% agree'], ['Collaborative governance is essential', 4.08, '80.6% agree'], ['Activating leverage points would speed up growth', 4.03, '79.5% agree'], ['The leverage points are clear', 4.00, '76.7% agree'], ['Capacity traps are a real constraint', 3.99, '74.0% agree']]), link(CH3 + 'ch3-b', 'Chapter 3, Section B')) +
        '</div><p class="src">Source: ' + link(CH3 + 'ch3-b-2', 'Chapter 3, Section B.2') + ' and ' + link(CH2 + 'ch2-diagnostics', 'Chapter 2') + '. “The Big Man” is the established name of a pattern of patronage. It does not refer to any person, family or province.</p>';
    },
    strategy: function () {
      return '<h3 class="first">Which strategy?</h3><div class="grid">' +
        card('Support for IEDS as the main strategy', votes([['Yes', 44], ['Partly', 20], ['Need more evidence', 1], ['No', 0]], 65) + '<p class="muted">65 of 76 answered this question. IEDS is the Integrated Ecosystem Development Strategy.</p>', link(CH3 + 'ch3-a-6-validation', 'Chapter 3, Section A.6')) +
        card('Same ranking in the analysis and in the survey', '<div class="scroll"><table><thead><tr><th scope="col">Option</th><th scope="col" class="n">Analysis</th><th scope="col" class="n">All<small>n = 75</small></th><th scope="col" class="n">Moved a slider<small>n = 50</small></th></tr></thead><tbody>' + D.options.map(function (o) { return '<tr><th scope="row">' + o[0] + '<small>' + o[1] + '</small></th>' + o.slice(2).map(function (v) { return '<td class="n">' + f2(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table></div><p class="muted">Scores out of 10. The order is the same, but respondents saw the options as much closer. 25 people left every slider at 5, which pulls the “All” scores to the middle.</p>', link(CH3 + 'ch3-a-6-validation', 'Chapter 3, Table 11')) +
        '</div><h3>What first, and where?</h3><div class="grid">' +
        card('Where should the budget concentrate?', votes([['Foundations', 29], ['Operating systems', 15], ['Transformers', 8], ['Connectors', 8], ['Enablers', 6], ['Financiers', 5]], 71) + '<p class="muted">Enablers ranks fifth here, yet it is the least ready cluster. The roadmap funds the roads, power and skills that Foundations projects need.</p>', link(CH3 + 'ch3-a-7-finance', 'Chapter 3, Section A.7')) +
        card('How should funds be spread over time?', votes([['Evenly across the three phases', 24], ['More in Phase 1', 23], ['More in Phase 2', 12], ['More in Phase 3', 9]], 68), 'BIRD Validation Survey, Section 13') +
        card('How important is each phase?', means([['Phase 1, 2026–2028: enablers and governance', 4.20, 'n = 65'], ['Phase 2, 2029–2031: value addition', 4.09, 'n = 67'], ['Phase 3, 2032–2035: market integration', 4.00, 'n = 66']]) + '<p class="muted">The three are close: all matter to respondents.</p>', link(CH3 + 'ch3-a-7-sequence', 'Chapter 3, Section A.7')) +
        card('Priority is not the same as trapped value', percents([['Say Tawi-Tawi holds the most trapped value', 61.1], ['Say both island provinces deserve equal weight', 56.2], ['Name Maguindanao del Norte as the priority place', 53.4]]) + '<p class="muted">Three separate questions, so they do not add up to 100%.</p>', link(CH2 + 'ch2-c4', 'Chapter 2, Section H') + ' and ' + link(CH7, 'Chapter 7')) +
        card('Which export market first?', percents([['BIMP-EAGA and UAE/GCC together', 52.1], ['BIMP-EAGA first', 35.6], ['UAE/GCC first', 12.3]]), link(CH7, 'Chapter 7')) +
        '</div><h3>How to deliver it?</h3><div class="grid">' +
        card('What would reduce risk the most?', votes([['One coordination centre for investment', 45], ['Budget released by triggers', 9], ['Climate finance for green projects', 5], ['A 20% contingency reserve', 2]], 61), link(CH3 + 'ch3-a-7-risks', 'Chapter 3, Section A.7')) +
        card('Islamic finance', percents([['A coordinating authority is essential', 72.3], ['Support one after basic banking is stronger', 18.5]]) + '<p class="muted">56% would start with large instruments such as sukuk and infrastructure finance.</p>', link(CH7, 'Chapter 7') + ' and ' + link(CH2 + 'ch2-c5', 'Chapter 2')) +
        card('Does the scorecard fit?', means([['Learning and Growth', 4.32, 'n = 69'], ['Stakeholder', 4.19, 'n = 74'], ['Financial', 4.15, 'n = 71'], ['Internal Process', 4.12, 'n = 74'], ['The vision is clear', 4.05, 'n = 74'], ['The vision is achievable', 3.93, 'n = 74']]) + '<p class="muted">Agreement out of 5.</p>', 'BIRD Validation Survey, Section 12') +
        card('Which measures matter most?', means([['Peace and security', 4.42, 'n = 69'], ['Inclusivity', 4.25, 'n = 69'], ['Governance', 4.23, 'n = 69'], ['Resilience', 4.23, 'n = 66']]) + '<p class="muted">Importance out of 5. Respondents were more cautious on the budget: target realism scored 3.80 and fairness of the funding mix 3.68.</p>', 'BIRD Validation Survey, Sections 11 and 13') + '</div>';
    },
    who: function () {
      return '<div class="grid">' + card('Where respondents are from', bars(D.places.map(function (p) { return bar(p[0], { value: p[1], max: 27, text: String(p[1]), on: p[1] >= 22 }); })) + '<p class="muted">Almost two in three (49 of 76) are from Cotabato City or Maguindanao del Norte.</p>', link(CH3 + 'p13-reading', 'Chapter 3, survey frame')) +
        card('The islands were heard in person', '<p>Nobody from Basilan or Tawi-Tawi answered online. Both provinces reviewed and accepted their outlooks at provincial workshops.</p><ul class="shops">' + D.workshops.map(function (w) { return '<li><b>' + w[2] + '</b><span>' + w[0] + ', ' + w[1] + '</span></li>'; }).join('') + '</ul>', link('/report/Chapter1.html', 'Chapter 1, Section F')) +
        '</div><h3>What these results can and cannot tell you</h3><ul class="notes"><li>They show what 76 people who took part think. They are not official statistics and do not speak for all of BARMM.</li><li>The sample was not random. About three in four respondents work in government, and 11 of 76 are from the private sector.</li><li>People could skip questions, so the number of answers changes from item to item.</li><li>All 76 gave consent under the Data Privacy Act of 2012. Only combined results appear here.</li></ul>' +
        '<p class="src">Source: BIRD Validation Survey (2026), 3–20 August 2026, n = 76; ' + link(CH7, 'Chapter 7') + ' and ' + link('/privacy-policy.html', 'privacy policy') + '.</p>';
    }
  };

  var CSS = [
    ':host{display:block;position:relative;container-type:inline-size;margin:0;color:#ecfdf5;font-family:"DM Sans",system-ui,sans-serif;font-size:15px;line-height:1.5;text-align:left;letter-spacing:normal;text-transform:none}',
    ':host([hidden]),[hidden]{display:none!important}*{box-sizing:border-box}h2,h3,h4,p,ul,ol{margin:0}ul,ol{padding:0;list-style:none}a{color:#E8C560;text-underline-offset:3px}',
    '.root{background:#022c22;border:1px solid rgba(201,168,76,.35);border-radius:12px;padding:18px}@container (min-width:620px){.root{padding:26px}}',
    'h3{font:700 18px/1.3 Cinzel,Georgia,serif;color:#E8C560;margin:30px 0 12px}h3.first{margin-top:0}h4{font-size:16px;line-height:1.35;font-weight:600}',
    '.muted,.src{color:#a3bfb3;font-size:13.5px}.src{margin-top:12px;font-size:13px}.card .src{margin-top:auto;padding-top:4px}',
    '.tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:20px}.filters{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 18px}.more{margin-top:16px}',
    'button{font:inherit;color:inherit;background:#064e3b;border:1px solid rgba(201,168,76,.35);border-radius:8px;min-height:44px;padding:8px 14px;cursor:pointer}button:hover{border-color:#E8C560}[aria-selected=true],[aria-pressed=true]{background:#C9A84C;border-color:#C9A84C;color:#022c22;font-weight:700}',
    ':focus-visible{outline:2px solid #E8C560;outline-offset:2px}',
    '.tiles{display:grid;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}@container (min-width:820px){.tiles{grid-template-columns:repeat(4,minmax(0,1fr))}}.tile{background:#043a2d;border-radius:10px;padding:16px;display:grid;gap:2px;align-content:start}.tile b{font-size:28px;line-height:1.15;font-weight:600}.tile span{font-weight:600}.tile small{color:#a3bfb3;font-size:13px}',
    '.finds{counter-reset:f;display:grid;gap:12px}@container (min-width:820px){.finds{grid-template-columns:repeat(3,minmax(0,1fr))}}.finds li{counter-increment:f;background:#043a2d;border-radius:10px;padding:16px}.finds li::before{content:counter(f);display:block;font:700 22px/1 Cinzel,Georgia,serif;color:#E8C560;margin-bottom:8px}.finds b{display:block;margin-bottom:4px}',
    '.grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}.finds+.grid{margin-top:14px}@container (min-width:760px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '.card{background:#043a2d;border-radius:10px;padding:18px;display:flex;flex-direction:column;gap:12px;min-width:0}.count{font-weight:400;font-size:13px;color:#a3bfb3;margin-left:6px}.none{color:#a3bfb3}',
    '.bars{display:grid;gap:11px}.bar{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 12px;border-radius:4px}.bar b,.gaps b{font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}.bar small{grid-column:1/-1;color:#a3bfb3;font-size:12.5px;line-height:1.3}',
    '.track{grid-column:1/-1;height:8px;background:rgba(236,253,245,.08);border-radius:4px;overflow:hidden}.track i{display:block;height:100%;border-radius:0 4px 4px 0;background:#8a7a45}.bar.on .track i{background:#C9A84C}.bar[data-tip]:hover .track i{background:#E8C560}',
    '.legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13.5px;color:#d5eae0}.legend span{display:flex;align-items:center;gap:7px}.legend .dot{position:static;margin:0;flex:none}',
    '.dot{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;box-shadow:0 0 0 2px #043a2d}.plot .dot::after{content:"";position:absolute;inset:-6px}.dot.r{background:#199e70}.dot.u{background:#3987e5;border-radius:3px}.dot.o{background:#c98500;transform:rotate(45deg);border-radius:2px;width:12px;height:12px;margin:-6px 0 0 -6px}',
    '.gaps{display:grid;gap:14px}.gaps li{display:grid;grid-template-columns:minmax(92px,28%) minmax(0,1fr) 44px;gap:14px;align-items:center}.gaps b{text-align:right}.gaps li.on b{color:#E8C560}.plot{position:relative;height:18px}.rail{position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(236,253,245,.16)}.span{position:absolute;top:50%;height:2px;margin-top:-1px;background:rgba(236,253,245,.5)}.axis{font-size:12.5px;color:#a3bfb3}.axis em{position:absolute;font-style:normal;transform:translateX(-50%)}.axis em:first-child{transform:none}.axis b{font-weight:400}',
    '.scroll{overflow-x:auto;border-radius:10px;background:#043a2d;margin-top:12px}.card .scroll{margin:0}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:10px 12px;text-align:left;border-bottom:1px solid rgba(236,253,245,.1);font-weight:400}thead th{background:#064e3b;color:#E8C560;font-weight:600;vertical-align:bottom}tbody th{font-weight:600;min-width:130px}th small{display:block;color:#a3bfb3;font-weight:400;font-size:12.5px}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}td.none{font-size:13px}',
    '.chip{display:inline-block;font-size:12.5px;line-height:1.3;padding:2px 8px;border-radius:5px;background:rgba(110,231,183,.12);color:#c6f0dd;white-space:nowrap}',
    '.traps{display:grid;gap:14px;margin-top:14px}@container (min-width:760px){.traps{grid-template-columns:repeat(2,minmax(0,1fr))}}.trap{background:#043a2d;border-radius:10px;padding:18px;display:grid;gap:10px;align-content:start}.head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}.head b{margin-left:auto;font-size:20px;font-weight:600}.do{color:#d5eae0}',
    '.stack{display:flex;gap:2px;height:22px;background:rgba(236,253,245,.08);border-radius:4px;overflow:hidden}.stack i{font-style:normal;display:block}.stack span{display:block;padding-left:8px;font-size:12.5px;line-height:22px;font-weight:600}.v{background:#C9A84C;color:#022c22}.s{background:#6f6338;color:#fff}.b{background:repeating-linear-gradient(135deg,#C9A84C 0 5px,#6f6338 5px 10px)}.key{width:14px;height:14px;border-radius:3px}',
    '.shops{display:grid;gap:10px}.shops li{border-left:3px solid #C9A84C;padding-left:12px}.shops span{display:block;color:#a3bfb3;font-size:13.5px}.notes{display:grid;gap:8px;max-width:80ch}.notes li{padding-left:18px;position:relative}.notes li::before{content:"";position:absolute;left:2px;top:.6em;width:7px;height:7px;border-radius:50%;background:#C9A84C}',
    '.tip{position:absolute;z-index:9;width:max-content;max-width:min(300px,calc(100% - 16px));padding:8px 12px;border-radius:8px;background:#011a12;border:1px solid #C9A84C;font-size:13.5px;pointer-events:none}',
    '@media print{.tabs,.filters,.more{display:none}.card,.trap,.tile{break-inside:avoid}:host{print-color-adjust:exact;-webkit-print-color-adjust:exact}}'
  ].join('');

  customElements.define('bird-survey-results', class extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return this.listen('addEventListener');
      var self = this, root = this.attachShadow({ mode: 'open' });
      this.s = { tab: 'overview', cl: '', all: false };
      root.innerHTML = '<style>' + CSS + '</style><div class="root"><div class="tabs" role="tablist" aria-label="Survey results">' + TABS.map(function (t) {
        return '<button role="tab" id="t-' + t[0] + '" aria-controls="panel" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div><div id="panel" role="tabpanel"></div></div><div class="tip" role="tooltip" hidden></div>';
      this.tip = root.querySelector('.tip');
      root.addEventListener('click', function (e) { self.click(e); });
      root.addEventListener('keydown', function (e) { self.key(e); });
      root.addEventListener('pointerover', function (e) { self.show(e.target.closest('[data-tip]')); });
      root.addEventListener('focusin', function (e) { self.show(e.target.closest('[data-tip]')); });
      root.addEventListener('focusout', function () { self.show(null); });
      this.addEventListener('pointerleave', function () { self.show(null); });
      this.onhash = function () { var id = location.hash.replace('#survey-', ''); if (VIEW.hasOwnProperty(id)) self.go(id); };
      this.go(this.s.tab);
      this.onhash();
      // Paper has no tabs, so a printout holds every view.
      this.onprint = function () {
        root.getElementById('panel').innerHTML = TABS.map(function (t) { return '<h3>' + t[1] + '</h3>' + VIEW[t[0]]({ cl: '', all: true }); }).join('');
      };
      this.onprinted = function () { self.draw(); };
      this.listen('addEventListener');
    }
    disconnectedCallback() { this.listen('removeEventListener'); }
    listen(fn) { window[fn]('hashchange', this.onhash); window[fn]('beforeprint', this.onprint); window[fn]('afterprint', this.onprinted); }
    go(id, focus) {
      this.s.tab = id;
      Array.prototype.forEach.call(this.shadowRoot.querySelectorAll('[role=tab]'), function (b) {
        var on = b.dataset.tab === id;
        b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      this.shadowRoot.getElementById('panel').setAttribute('aria-labelledby', 't-' + id);
      this.draw();
    }
    draw(selector) {
      this.show(null);
      this.shadowRoot.getElementById('panel').innerHTML = VIEW[this.s.tab](this.s);
      var f = selector && this.shadowRoot.querySelector(selector);
      if (f) f.focus({ preventScroll: true });
    }
    click(e) {
      var b = e.target.closest('button'), s = this.s;
      if (!b) return;
      if (b.dataset.tab) return this.go(b.dataset.tab);
      if ('cl' in b.dataset) { s.cl = b.dataset.cl; return this.draw('[data-cl="' + s.cl + '"]'); }
      s.all = !s.all; this.draw('[data-all]');
    }
    key(e) {
      if (e.key === 'Escape') return this.show(null);
      var step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, id = e.target.dataset && e.target.dataset.tab;
      if (!step || !id) return;
      e.preventDefault(); e.stopPropagation();
      var ids = TABS.map(function (t) { return t[0]; });
      this.go(ids[(ids.indexOf(id) + step + ids.length) % ids.length], true);
    }
    show(t) {
      this.tip.hidden = !t;
      if (!t) return;
      this.tip.textContent = t.dataset.tip;
      this.tip.style.left = '0';
      var h = this.getBoundingClientRect(), r = t.getBoundingClientRect(), w = this.tip.offsetWidth;
      this.tip.style.left = Math.max(8, Math.min(h.width - w - 8, r.left + r.width / 2 - w / 2 - h.left)) + 'px';
      this.tip.style.top = (r.top - h.top - this.tip.offsetHeight - 8) + 'px';
    }
  });
})();
