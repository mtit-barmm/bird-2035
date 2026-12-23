/* BIRD 2026–2035 · Shared site chrome behaviour.
   The menu is a native <details>, so it works without JavaScript; this only
   adds closing on Escape, outside click and link click, and locks page scroll
   while the full-screen mobile menu is open. */
(function () {
  'use strict';
  var menus = document.querySelectorAll('details.bc-menu');
  if (!menus.length) return;
  var mq = window.matchMedia('(min-width: 1100px)');

  function lock(on) {
    var full = !mq.matches || document.querySelector('.bc-embedded details.bc-menu[open]');
    document.documentElement.style.overflow = on && full ? 'hidden' : '';
  }
  function closeAll(except) {
    menus.forEach(function (d) { if (d !== except && d.open) d.open = false; });
  }

  menus.forEach(function (d) {
    var summary = d.querySelector('summary');
    d.addEventListener('toggle', function () {
      if (d.open) closeAll(d);
      summary.setAttribute('aria-expanded', String(d.open));
      lock(d.open);
    });
    d.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { d.open = false; });
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    menus.forEach(function (d) {
      if (d.open) { d.open = false; d.querySelector('summary').focus(); }
    });
  });
  document.addEventListener('click', function (e) {
    menus.forEach(function (d) { if (d.open && !d.contains(e.target)) d.open = false; });
  });
  mq.addEventListener && mq.addEventListener('change', function () {
    lock(Array.prototype.some.call(menus, function (d) { return d.open; }));
  });

  // Embedded mode: open the panel just below whatever bar hosts the menu.
  var host = document.querySelector('.bc-embedded');
  if (host) {
    var bar = host.closest('header, .topbar, .top, .bar') || host.parentElement;
    var setTop = function () {
      document.documentElement.style.setProperty('--bc-embed-top', Math.round(bar.getBoundingClientRect().bottom) + 'px');
    };
    setTop();
    window.addEventListener('resize', setTop, { passive: true });
    window.addEventListener('scroll', setTop, { passive: true });
  }
})();

/* The light and dark button, on every page that loads theme.js. */
(function () {
  'use strict';
  var theme = window.BirdTheme;
  if (!theme || theme.native === 'own') return; // that page has its own button
  var SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  var MOON = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
  document.querySelectorAll('.bc-scope details.bc-menu').forEach(function (menu) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'bc-theme';
    function paint() {
      var next = theme.get() === 'dark' ? 'light' : 'dark';
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (next === 'light' ? SUN : MOON) + '</svg>';
      b.title = 'Switch to ' + next + ' theme'; b.setAttribute('aria-label', b.title);
    }
    b.addEventListener('click', function () { theme.set(theme.get() === 'dark' ? 'light' : 'dark'); });
    window.addEventListener('bird-theme', paint);
    paint(); menu.parentNode.insertBefore(b, menu);
  });
})();

/* The BIRD Assistant, on every page that loads this file. */
(function () {
  'use strict';
  var s = document.createElement('script');
  s.src = new URL('assistant-chat.js', document.currentScript.src).href;
  s.defer = true;
  document.head.appendChild(s);
})();

/* Vercel Web Analytics for the static pages. The platform loads it itself (src/App.tsx). */
(function () {
  'use strict';
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  // Same rule as src/lib/analytics.ts: no query, hash or share link leaves the page.
  window.va('beforeSend', function (e) {
    e.url = e.url.split(/[?#]/)[0].replace(/\/(shared?)\/[^/]+/, '/$1/[link]');
    return e;
  });
  var s = document.createElement('script');
  s.src = '/_vercel/insights/script.js';
  s.defer = true;
  document.head.appendChild(s);
})();
