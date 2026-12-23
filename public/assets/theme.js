/* BIRD 2026–2035 · Light and dark for the public pages and the report.

   Load it at the end of <head>, without defer, so the choice applies before the first paint:
     <script src="assets/theme.js"></script>                       a page designed in dark
     <script src="assets/theme.js" data-native="light"></script>   a page designed in light (report, outlooks)
     <script src="assets/theme.js" data-native="own"></script>     a page with its own theme CSS and button

   The choice is the platform's: localStorage "bird-theme" = dark, light or system. With no choice yet,
   a page keeps the look it was designed in.

   A page is written in one palette only. When the reader picks the other one, this file reads the page's
   own CSS, works out each color for the other theme by its use (text, background, line, shadow) and adds
   those rules after the page's rules. The page's files and markup do not change, and nothing applies to
   print, so PDF output stays as designed. Keep a section as it is in both themes with data-theme-keep. */
(function () {
  'use strict';
  var KEY = 'bird-theme', root = document.documentElement;
  var NATIVE = document.currentScript.getAttribute('data-native') || 'dark';
  var media = window.matchMedia('(prefers-color-scheme: light)');
  var canMap = NATIVE !== 'own' && 'adoptedStyleSheets' in document;

  function saved() {
    try { var t = localStorage.getItem(KEY); return /^(light|dark|system)$/.test(t) ? t : null; } catch (e) { return null; }
  }
  function resolve(t) {
    if (t === 'system') return media.matches ? 'light' : 'dark';
    return t || (NATIVE === 'light' ? 'light' : 'dark');
  }

  /* ── Color ─────────────────────────────────────────────────────────── */
  var INK = [2, 44, 34], CREAM = [236, 253, 245], WHITE = [255, 255, 255];
  var PAGE_LIGHT = [240, 246, 243], PAGE_DARK = [1, 26, 18], CARD_DARK = [5, 50, 40];
  var NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], ivory: [255, 255, 240, 1], gold: [255, 215, 0, 1], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1], whitesmoke: [245, 245, 245, 1], silver: [192, 192, 192, 1], red: [255, 0, 0, 1], green: [0, 128, 0, 1] };
  var COLOR = /url\([^)]*\)|#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^()]*\)|(^|[\s,(])(white|black|ivory|gold|gr[ae]y|whitesmoke|silver|red|green)(?=$|[\s,)!])/gi;
  var HAS_COLOR = /#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\(|\b(?:white|black|ivory|gold|gr[ae]y|whitesmoke|silver|red|green)\b/i;

  function hsl(h, s, l) {
    var f = function (n) { var k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return [f(0), f(8), f(4)];
  }
  function parse(s) {
    var m, n; s = s.toLowerCase();
    if (NAMED[s]) return NAMED[s];
    if (s[0] === '#') {
      n = s.slice(1); if (n.length < 6) n = n.replace(/./g, '$&$&');
      if (n.length !== 6 && n.length !== 8) return null;
      return [0, 2, 4].map(function (i) { return parseInt(n.substr(i, 2), 16); }).concat(n.length === 8 ? parseInt(n.slice(6), 16) / 255 : 1);
    }
    m = s.match(/-?[\d.]+%?/g); if (!m || m.length < 3 || /var|calc/.test(s)) return null;
    var a = m[3] === undefined ? 1 : /%/.test(m[3]) ? parseFloat(m[3]) / 100 : +m[3];
    if (s[0] === 'h') return hsl(parseFloat(m[0]), parseFloat(m[1]) / 100, parseFloat(m[2]) / 100).concat(a);
    return m.slice(0, 3).map(function (v) { return /%/.test(v) ? parseFloat(v) * 2.55 : +v; }).concat(a);
  }
  function lum(c) {
    var v = c.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function contrast(a, b) { a = lum(a); b = lum(b); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return a[i] * (1 - t) + b[i] * t; }); }
  function out(c, a) { return 'rgba(' + c.slice(0, 3).map(Math.round).join(', ') + ', ' + Math.round(a * 1000) / 1000 + ')'; }
  function gray(c) { return Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) < 26; }
  /* Move a color toward ink or cream until it reads on the page. */
  function until(c, on, toward, target) {
    for (var t = 0; t < 1; t += 0.05) { var x = mix(c, toward, t); if (contrast(x, on) >= target) return x; }
    return toward;
  }
  /* The same surface test decides if a background changes, so text can follow it. */
  function moves(c, a, light) {
    var l = lum(c);
    return light ? l < 0.1 : l > 0.45 && (gray(c) || (Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2])) / 255 < 0.34);
  }
  /* role: t text, k drawn line, b background, l border, s shadow. fixed: a layer that dims the page.
     blend: one step of a gradient that turns pale, so its stronger steps must turn pale too. */
  function map(c, role, light, fixed, blend) {
    var a = c[3], v = c.slice(0, 3), l = lum(v);
    if (a === 0) return null;
    if (light) { /* dark page → light */
      if (role === 't' || role === 'k') {
        if (contrast(v, PAGE_LIGHT) >= (role === 't' ? 5.8 : 3)) return null;
        return out(gray(v) && l > 0.5 || l > 0.82 ? INK : until(v, PAGE_LIGHT, INK, role === 't' ? 5.8 : 3), role === 't' ? Math.max(a, 0.8) : a);
      }
      if (role === 's') return l < 0.1 ? out(INK, a * 0.25) : null;
      if (role === 'l') {
        if (l < 0.1) return out([190, 214, 202], a);
        if (l > 0.6) return out(INK, a < 1 ? Math.min(1, a * 1.3) : 0.2);
        return a < 1 ? out(mix(v, INK, 0.2), Math.min(1, a * 1.6)) : null;
      }
      if (moves(v, a, true)) {
        if (Math.max(v[0], v[1], v[2]) < 8 && a < 1) return fixed ? null : out(INK, a * 0.12);
        if (v[1] < 32 && gray(v) || contrast(v, PAGE_DARK) < 1.06) return out(PAGE_LIGHT, a);
        if (l < 0.024) return out(WHITE, a);
        if (v[1] >= v[0] && v[1] >= v[2]) return out(l < 0.045 ? [235, 244, 239] : [214, 233, 223], a);
        return out(mix(v, WHITE, 0.88), a);
      }
      if (blend && a > 0.85 && l < 0.3) return out(mix(v, WHITE, 0.8), a);
      return a < 0.4 && l > 0.6 ? out(INK, a * 0.8) : null;
    }
    /* light page → dark */
    if (role === 't' || role === 'k') {
      if (contrast(v, CARD_DARK) >= (role === 't' ? 6 : 3)) return null;
      return out(gray(v) && l < 0.05 || l < 0.03 ? CREAM : until(v, CARD_DARK, CREAM, role === 't' ? 6 : 3), role === 't' ? Math.max(a, 0.8) : a);
    }
    if (role === 's') return l < 0.1 ? out([0, 0, 0], Math.min(0.6, a * 2.5)) : null;
    if (role === 'l') {
      if (l > 0.45 && gray(v) && a > 0.5) return out([163, 191, 179], 0.22);
      return l < 0.1 ? out(a < 1 ? CREAM : [110, 231, 183], a < 1 ? a : 0.35) : null;
    }
    if (moves(v, a, false)) {
      if (a < 0.4) return null;
      if (l > 0.93) return out(CARD_DARK, a);
      return out(gray(v) ? mix(PAGE_DARK, v, 0.03) : mix(CARD_DARK, v, 0.12), a);
    }
    return a < 0.25 && l < 0.1 ? out(CREAM, a * 0.8) : null;
  }

  /* ── CSS ───────────────────────────────────────────────────────────── */
  /* The shared menu and footer, photos with text on them, and the slides keep their look. */
  var SKIP = /\.bc-|\.bird-partner|\[data-theme-keep/;
  var KEEP = '.bc-scope,.bird-partner,[data-theme-keep]';
  var ROLE = [
    [/^(?:color|-webkit-text-fill-color|caret-color|text-decoration(?:-color)?|-webkit-text-stroke.*)$/, 't'],
    /* Sizes, positions and widths come along unchanged: a shorthand such as `background` would reset them. */
    [/^(?:background.*|-webkit-background-clip|stop-color|flood-color|fill)$/, 'b'],
    [/^stroke$/, 'k'],
    [/^(?:border(?!.*(?:radius|collapse|spacing|image)).*|outline.*|column-rule(?:-color)?)$/, 'l'],
    [/^(?:box-shadow|text-shadow|filter)$/, 's']
  ];
  var vars = {}, light = false; /* vars: every custom property that holds a color, with its first value */

  function split(css) {
    var list = [], depth = 0, q = '', from = 0;
    for (var i = 0; i <= css.length; i++) {
      var ch = css[i];
      if (q) { if (ch === q) q = ''; continue; }
      if (ch === '"' || ch === "'") q = ch;
      else if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if ((ch === ';' && !depth) || ch === undefined) {
        var d = css.slice(from, i), at = d.indexOf(':'); from = i + 1;
        if (at > 0 && d.slice(at + 1).trim()) list.push([d.slice(0, at).trim(), d.slice(at + 1).trim()]);
      }
    }
    return list;
  }
  function literal(v, n) {
    return n > 6 ? v : v.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/g, function (m, name, fb) { return vars[name] ? literal(vars[name], (n || 0) + 1) : fb || m; });
  }
  function colors(v) {
    return (literal(v).replace(/url\([^)]*\)/g, '').match(COLOR) || []).map(function (s) { return parse(s.replace(/^[\s,(]/, '').trim()); }).filter(Boolean);
  }
  function value(v, role, fixed) {
    var blend = light && role === 'b' && /gradient\(/.test(v) && colors(v).some(function (c) { return c[3] > 0.85 && moves(c.slice(0, 3), 1, true); });
    return (blend ? literal(v) : v).replace(/var\(\s*(--[\w-]+)/g, function (m, n) { return vars[n] ? 'var(' + n + '-bt' + role : m; })
      .replace(COLOR, function (m, pre, name) {
        if (/^url/i.test(m)) return m;
        var c = parse(name || m), r = c && map(c, role, light, fixed, blend);
        return r ? (pre || '') + r : m;
      });
  }
  /* The rules for one block. onText: the block styles SVG text, whose color is `fill`. */
  function block(list, onText) {
    var bg = null, col = null, fixed = false, clip = false, res = [];
    list.forEach(function (d) {
      if (/^background(-color|-image)?$/.test(d[0]) && !/^(none|inherit|initial|transparent)/.test(d[1])) bg = d[1];
      if (d[0] === 'color') col = d[1];
      if (d[0] === 'position' && /fixed/.test(d[1])) fixed = true;
      if (/background-clip$/.test(d[0]) && /text/.test(d[1]) || d[0] === 'background' && /\btext\b/.test(d[1])) clip = true;
    });
    /* A button or badge whose background stays keeps its own text color too. */
    var keepText = false;
    if (bg && col && !clip) {
      var b = colors(bg).filter(function (c) { return c[3] > 0.85; }), t = colors(col)[0];
      keepText = !!t && b.length > 0 && b.every(function (c) { return !moves(c.slice(0, 3), 1, light); }) && b.some(function (c) { return contrast(c.slice(0, 3), t.slice(0, 3)) > 2.2; });
    }
    list.forEach(function (d) {
      var p = d[0], v = d[1], r;
      if (p.slice(0, 2) === '--') {
        if (vars[p]) 'tkbls'.split('').forEach(function (x) { res.push(p + '-bt' + x + ':' + value(v, x)); });
        return;
      }
      for (var i = 0; i < ROLE.length && !r; i++) if (ROLE[i][0].test(p)) r = ROLE[i][1];
      if (!r) return;
      if (onText && (p === 'fill' || p === 'stroke')) r = p === 'fill' ? 't' : 'b';
      if (r === 'b' && clip) r = 't';
      if (r === 't' && keepText) { res.push(p + ':' + v); return; }
      res.push(p + ':' + value(v, r, fixed));
    });
    return res;
  }
  function learn(list) {
    var more = false;
    list.forEach(function (d) {
      if (d[0].slice(0, 2) !== '--' || vars[d[0]]) return;
      var refs = d[1].match(/--[\w-]+/g) || [];
      if (HAS_COLOR.test(d[1]) || refs.some(function (n) { return vars[n]; })) { vars[d[0]] = d[1]; more = true; }
    });
    return more;
  }
  function eachRule(rules, fn, wrap) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.type === 1) fn(r, wrap || '');
      else if (r.type === 4 && !/\bprint\b/.test(r.conditionText) && !/prefers-color-scheme/.test(r.conditionText)) eachRule(r.cssRules, fn, (wrap || '') + '@media ' + r.conditionText + '{');
      else if (r.type === 12) eachRule(r.cssRules, fn, (wrap || '') + '@supports ' + r.conditionText + '{');
      else if (r.type === 3) try { eachRule(r.styleSheet.cssRules, fn, wrap); } catch (e) { /* another site's file */ }
    }
  }
  /* `background: var(--x)` next to `background-clip: text` reads back empty from the browser, so take
     those rules from the style element's own text, matched by selector and order. */
  function plain(sel) { return sel.replace(/\s+|["']/g, '').toLowerCase(); }
  function source(sheet) {
    var node = sheet.ownerNode, by = {}, m, re = /([^{};]+)\{([^{}]*)\}/g;
    if (!node || node.nodeName !== 'STYLE') return function () { return null; };
    var css = node.textContent.replace(/\/\*[^]*?\*\//g, '');
    while ((m = re.exec(css))) { var k = plain(m[1]); (by[k] = by[k] || []).push(m[2]); }
    return function (sel, body) {
      /* The same selector can appear twice: take the block that sets what this rule has lost. */
      return (by[plain(sel)] || []).filter(function (t) { return /background\s*:[^;]*var\(/.test(t) && (!/background-clip: text/.test(body) || /clip/.test(t)); })[0] || null;
    };
  }
  function sheetsOf(scope, fn) {
    Array.prototype.forEach.call(scope.styleSheets, function (s) {
      if (/^print$/.test(s.media.mediaText)) return;
      var raw;
      try {
        eachRule(s.cssRules, function (r, wrap) {
          var css = r.style.cssText;
          if (/background-image: ;/.test(css)) { raw = raw || source(s); css = raw(r.selectorText, css) || css; }
          fn(r, wrap, css);
        });
      } catch (e) { /* another site's file: its colors stay */ }
    });
  }

  /* ── One scope: the document, or a shadow root ─────────────────────── */
  var scopes = [];
  function Scope(node) {
    this.node = node; this.css = null; this.extra = null; this.seen = {}; this.pending = false;
    var self = this;
    this.watch = new MutationObserver(function (list) {
      if (shown === NATIVE) return;
      if (!self.css) { self.build(); later(); return; } /* a component that was filled before it joined the page */
      var rebuild = false, touched = [];
      list.forEach(function (m) {
        if (m.type === 'attributes') { touched.push(m.target); return; }
        if (m.type === 'characterData' || m.target.nodeName === 'STYLE') { rebuild = true; return; }
        m.addedNodes.forEach(function (n) {
          if (n.nodeType !== 1) return;
          if (/^(STYLE|LINK)$/.test(n.nodeName) || n.querySelector('style')) rebuild = true;
          touched.push(n); n.querySelectorAll('[style],[fill],[stroke],[stop-color]').forEach(function (e) { touched.push(e); });
        });
      });
      if (rebuild) self.build(); else self.inline(touched);
      later();
    });
  }
  Scope.prototype.build = function () {
    if (this.node.host && !this.node.host.isConnected) return;
    var text = [], node = this.node, blocks = [];
    sheetsOf(node, function (r, wrap, css) { if (!SKIP.test(r.selectorText)) blocks.push([r.selectorText, split(css), wrap]); });
    node.querySelectorAll('[style*="--"]').forEach(function (e) { blocks.push([null, split(e.getAttribute('style'))]); });
    for (var go = true, n = 0; go && n < 8; n++) { go = false; blocks.forEach(function (b) { if (learn(b[1])) go = true; }); }
    blocks.forEach(function (b) {
      if (!b[0]) return;
      var onText = false;
      if (b[1].some(function (d) { return d[0] === 'fill' || d[0] === 'stroke'; })) {
        try { var e = node.querySelector(b[0]); onText = e ? /^(text|tspan)$/.test(e.nodeName) : /text|label|tick/.test(b[0]); } catch (x) { /* a selector with a state */ }
      }
      var res = block(b[1], onText);
      if (res.length) text.push((b[2] || '') + b[0] + '{' + res.join(';') + '}' + '}'.repeat((b[2] || '').split('{').length - 1));
    });
    if (!this.css) { this.css = new CSSStyleSheet(); this.extra = new CSSStyleSheet(); }
    this.css.replaceSync('@media screen{' + (node.host ? '' : ':root{color-scheme:' + (light ? 'light' : 'dark') + '}') + text.join('\n') + '}');
    this.extra.replaceSync(''); this.seen = {};
    this.inline(node.querySelectorAll('[style],[fill],[stroke],[stop-color]'));
    var on = node.adoptedStyleSheets || [], c = this.css, x = this.extra;
    node.adoptedStyleSheets = Array.prototype.filter.call(on, function (s) { return s !== c && s !== x; }).concat([c, x]);
  };
  Scope.prototype.off = function () {
    if (!this.css) return;
    var c = this.css, x = this.extra;
    this.node.adoptedStyleSheets = Array.prototype.filter.call(this.node.adoptedStyleSheets, function (s) { return s !== c && s !== x; });
    this.css = this.extra = null;
  };
  Scope.prototype.add = function (sel, body) { this.extra.insertRule('@media screen{' + sel + '{' + body + '}}', this.extra.cssRules.length); };
  /* Inline styles and SVG attributes, matched by their exact text. */
  Scope.prototype.inline = function (nodes) {
    var self = this;
    Array.prototype.forEach.call(nodes, function (e) {
      if (!e.getAttribute) return;
      var text = /^(text|tspan)$/.test(e.nodeName), s = e.getAttribute('style');
      if (s && (HAS_COLOR.test(s) || s.indexOf('var(') >= 0 || s.indexOf('--') >= 0)) {
        var key = (text ? 't' : '') + s;
        if (!self.seen[key] && !e.closest(KEEP)) {
          self.seen[key] = 1;
          var list = split(s); learn(list);
          var res = block(list, text);
          if (res.length) self.add((text ? ':is(text,tspan)' : '') + '[style=' + JSON.stringify(s).replace(/\\n/g, '\\a ') + ']', res.map(function (d) { return d.slice(0, 2) === '--' ? d : d.replace(/\s*!important$/, '') + ' !important'; }).join(';'));
        }
      }
      ['fill', 'stroke', 'stop-color'].forEach(function (a) {
        var v = e.getAttribute(a), k = a + (text ? 't' : '') + v;
        if (!v || self.seen[k] || e.closest(KEEP)) return;
        self.seen[k] = 1;
        if (!HAS_COLOR.test(v) && v.indexOf('var(') < 0) return;
        var to = value(v, text ? (a === 'fill' ? 't' : 'b') : a === 'stroke' ? 'k' : 'b');
        /* :where() has no weight, like the attribute itself, so the page's CSS still wins. */
        if (to !== v) self.add(':where(' + (text ? ':is(text,tspan)' : ':not(text,tspan)') + '[' + a + '=' + JSON.stringify(v) + '])', a + ':' + to);
      });
    });
  };

  /* ── Last check: text that became hard to read ─────────────────────── */
  function behind(e) {
    for (var n = e, list = []; n; n = n.parentElement || (n.getRootNode().host || null)) {
      var s = getComputedStyle(n), img = s.backgroundImage;
      if (img !== 'none') {
        if (/url\(/.test(img)) return null;
        var c = (img.match(/rgba?\([^)]*\)/g) || []).map(parse).filter(function (x) { return x && x[3] > 0.5; });
        if (c.length) { list.push([0, 1, 2].map(function (i) { return c.reduce(function (t, x) { return t + x[i]; }, 0) / c.length; }).concat(1)); break; }
      }
      var b = parse(s.backgroundColor); if (b && b[3] > 0) { list.push(b); if (b[3] > 0.98) break; }
      if (/^(IMG|VIDEO|CANVAS)$/.test(n.nodeName)) return null;
    }
    return list.reverse().reduce(function (u, c) { return mix(u, c, c[3]); }, light ? PAGE_LIGHT : PAGE_DARK);
  }
  function repair(scope) {
    if (!scope.css) return;
    var walk = document.createTreeWalker(scope.node.body || scope.node, 4), n, fix = [], done = new Set();
    while ((n = walk.nextNode())) {
      var e = n.parentElement;
      if (!e || done.has(e) || !n.data.trim() || /^(SCRIPT|STYLE|TITLE|NOSCRIPT|OPTION)$/.test(e.nodeName) || e.closest('svg') || e.closest(KEEP)) continue;
      done.add(e);
      var s = getComputedStyle(e), c = parse(s.webkitTextFillColor || s.color);
      if (!c || c[3] < 0.3) continue;
      var under = behind(e); if (!under) continue;
      var now = contrast(mix(under, c, c[3]), under);
      var want = now >= 3 ? null : contrast(INK, under) > contrast(CREAM, under) ? 'ink' : 'cream';
      if (want && want !== e.getAttribute('data-bt')) fix.push([e, want]);
    }
    fix.forEach(function (f) { f[0].setAttribute('data-bt', f[1]); });
    if (!scope.fixed) { scope.fixed = 1; }
    scope.add('[data-bt=ink]', 'color:#022c22 !important;-webkit-text-fill-color:#022c22 !important');
    scope.add('[data-bt=cream]', 'color:#ecfdf5 !important;-webkit-text-fill-color:#ecfdf5 !important');
  }
  var timer;
  function later() { clearTimeout(timer); timer = setTimeout(function () { scopes.forEach(repair); }, 250); }

  /* ── Switch ────────────────────────────────────────────────────────── */
  var shown;
  function apply() {
    var pick = saved(), t = resolve(pick), change = t !== shown;
    shown = t; light = t === 'light';
    /* Some page CSS already answers to data-theme. Not a class: the report has its own `.dark`. */
    if (pick || t !== NATIVE) root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
    if (canMap && t !== NATIVE) root.setAttribute('data-bt-on', t); else root.removeAttribute('data-bt-on');
    if (canMap) scopes.forEach(function (s) { if (t === NATIVE) s.off(); else s.build(); });
    if (canMap && t !== NATIVE) later();
    if (change) window.dispatchEvent(new CustomEvent('bird-theme', { detail: t }));
  }
  function track(node) {
    var s = new Scope(node); scopes.push(s);
    s.watch.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'fill', 'stroke', 'stop-color'] });
    if (shown && shown !== NATIVE) s.build();
    return s;
  }
  if (canMap) {
    var attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (o) { var r = attach.call(this, o); track(r); return r; };
    track(document);
    document.addEventListener('load', function (e) { if (e.target.nodeName === 'LINK' && scopes[0].css) scopes[0].build(); }, true);
    document.addEventListener('DOMContentLoaded', function () { if (scopes[0].css) { scopes[0].build(); later(); } });
  }
  apply();
  media.addEventListener('change', apply);
  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(); });

  window.BirdTheme = {
    native: NATIVE,
    get: function () { return shown; },
    set: function (t) { try { localStorage.setItem(KEY, t); } catch (e) { /* no storage: only this page changes */ saved = function () { return t; }; } apply(); }
  };
})();
