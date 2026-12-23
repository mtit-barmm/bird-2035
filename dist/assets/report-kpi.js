/* Tooltips for the KPI tables and cards in public/report. Text comes from data-tip, lines separated by "|". */
(function () {
  'use strict';
  var box, owner;
  function hide() { if (box) box.hidden = true; if (owner) owner.removeAttribute('aria-describedby'); owner = null; }
  function show(el) {
    if (owner === el) return;
    hide();
    if (!box) {
      box = document.createElement('div');
      box.id = 'kx-tip'; box.className = 'kx-tip'; box.setAttribute('role', 'tooltip');
      document.body.appendChild(box);
    }
    box.textContent = '';
    el.getAttribute('data-tip').split('|').forEach(function (line, i) {
      var d = document.createElement(i ? 'span' : 'strong');
      d.textContent = line; box.appendChild(d);
    });
    box.hidden = false; owner = el; el.setAttribute('aria-describedby', 'kx-tip');
    var r = el.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    var x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, document.documentElement.clientWidth - w - 8));
    var y = r.top - h - 8;
    box.style.left = x + 'px';
    box.style.top = (y < 68 ? r.bottom + 8 : y) + 'px';
  }
  function find(e) { return e.target.closest ? e.target.closest('[data-tip]') : null; }
  document.addEventListener('mouseover', function (e) { var t = find(e); if (t) show(t); else if (owner && owner !== document.activeElement) hide(); });
  document.addEventListener('focusin', function (e) { var t = find(e); if (t) show(t); else hide(); });
  document.addEventListener('focusout', hide);
  document.addEventListener('click', function (e) { var t = find(e); if (t) show(t); else hide(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide, true);
})();
