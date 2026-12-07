(function () {
  'use strict';

  // ── THEME ──
  var root = document.documentElement;
  root.setAttribute('data-theme', localStorage.getItem('theme') || 'dark');
  var themeBtn = document.getElementById('theme-btn');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      localStorage.setItem('theme', next);
    });
  }

  var svg = document.getElementById('sheet');
  var trace = document.getElementById('trace');
  var live = document.getElementById('live');
  var pulse = document.getElementById('pulse');
  var scroller = document.getElementById('scroller');
  var rail = document.getElementById('rail');
  var comps = Array.prototype.slice.call(document.querySelectorAll('.comp'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.panel'));
  var tbTitle = document.getElementById('tb-title');
  var tbSheet = document.getElementById('tb-sheet');
  var tbScale = document.getElementById('tb-scale');

  if (!svg || !trace || !comps.length) return;

  var VW = 1400, VH = 760, ASPECT = VW / VH;
  var ZOOM_W = 880;
  var N = comps.length;
  var TOTAL = trace.getTotalLength();

  // Walk the path to find where each component sits along it.
  function lengthNear(x, y) {
    var best = 0, bd = Infinity, l, p, d;
    for (l = 0; l <= TOTAL; l += 4) {
      p = trace.getPointAtLength(l);
      d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bd) { bd = d; best = l; }
    }
    for (l = Math.max(0, best - 5); l <= Math.min(TOTAL, best + 5); l += 0.4) {
      p = trace.getPointAtLength(l);
      d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  var stops = comps.map(function (c) {
    return lengthNear(parseFloat(c.dataset.x), parseFloat(c.dataset.y));
  });
  // The last stop is the load; the run past it is just return wire, so the
  // pulse settles a short way beyond D1 instead of racing to the path end.
  var keys = stops.concat([Math.min(TOTAL, stops[stops.length - 1] + 230)]);
  var keyP = keys.map(function (_, i) { return i / (keys.length - 1); });
  var names = comps.map(function (c) {
    var n = c.querySelector('.nm');
    return n ? n.textContent.trim() : '';
  });

  var reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mobileMQ = window.matchMedia('(max-width:820px),(max-height:520px)');

  var cam = { x: VW / 2, y: VH / 2, w: VW };
  var target = { x: VW / 2, y: VH / 2, w: VW };
  var active = -1;
  var ticking = false;

  var LAST = keys[keys.length - 1];

  function lenAt(p) {
    if (p <= 0) return keys[0];
    if (p >= 1) return LAST;
    for (var i = 0; i < keyP.length - 1; i++) {
      if (p >= keyP[i] && p <= keyP[i + 1]) {
        var t = (p - keyP[i]) / (keyP[i + 1] - keyP[i]);
        return keys[i] + (keys[i + 1] - keys[i]) * t;
      }
    }
    return LAST;
  }

  function setActive(i) {
    if (i === active) return;
    active = i;
    comps.forEach(function (c, k) { c.classList.toggle('on', k === i); });
    panels.forEach(function (p, k) { p.classList.toggle('is-on', k === i); });
    if (tbTitle) tbTitle.textContent = (names[i] || '').toUpperCase();
    if (tbSheet) tbSheet.textContent = (i + 1) + '/' + N;
  }

  function progress() {
    var max = scroller.offsetHeight - window.innerHeight;
    if (max <= 0) return 0;
    var top = scroller.getBoundingClientRect().top;
    return Math.min(1, Math.max(0, -top / max));
  }

  function update() {
    ticking = false;

    if (mobileMQ.matches) {
      live.style.strokeDasharray = 'none';
      pulse.style.display = 'none';
      comps.forEach(function (c) { c.classList.add('lit'); });
      target.x = VW / 2; target.y = VH / 2; target.w = VW;
      return;
    }

    pulse.style.display = '';
    var p = progress();
    var len = lenAt(p);
    var pt = trace.getPointAtLength(len);

    live.style.strokeDasharray = len + ' ' + (TOTAL + 20);
    pulse.setAttribute('cx', pt.x);
    pulse.setAttribute('cy', pt.y);
    if (rail) rail.style.width = (p * 100) + '%';

    comps.forEach(function (c, k) { c.classList.toggle('lit', len >= stops[k] - 1); });

    var idx = 0;
    for (var i = 0; i < N; i++) { if (p >= keyP[i] - 0.0001) idx = i; }
    setActive(idx);

    var wide = p < 0.04;
    target.w = wide ? VW : ZOOM_W;
    target.x = wide ? VW / 2 : pt.x;
    target.y = wide ? VH / 2 : pt.y;
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }

  function frame() {
    var k = reduceMQ.matches ? 1 : 0.1;
    cam.x += (target.x - cam.x) * k;
    cam.y += (target.y - cam.y) * k;
    cam.w += (target.w - cam.w) * k;
    var h = cam.w / ASPECT;
    svg.setAttribute('viewBox',
      (cam.x - cam.w / 2).toFixed(1) + ' ' + (cam.y - h / 2).toFixed(1) +
      ' ' + cam.w.toFixed(1) + ' ' + h.toFixed(1));
    if (tbScale) tbScale.textContent = (VW / cam.w).toFixed(1) + ':1';
    requestAnimationFrame(frame);
  }

  // Click or key a component to travel to it.
  function goTo(i) {
    if (mobileMQ.matches) {
      panels[i].scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    var max = scroller.offsetHeight - window.innerHeight;
    window.scrollTo({ top: scroller.offsetTop + keyP[i] * max, behavior: 'smooth' });
  }

  comps.forEach(function (c, i) {
    c.addEventListener('click', function () { goTo(i); });
    c.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goTo(i); }
    });
  });

  // ── LIVE RC LOW-PASS ──
  var rcR = document.getElementById('rc-r');
  var rcC = document.getElementById('rc-c');
  var rcRv = document.getElementById('rc-rv');
  var rcCv = document.getElementById('rc-cv');
  var rcFc = document.getElementById('rc-fc');
  var plot = document.getElementById('rc-plot');

  var PREFIX = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''],
                [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];

  function eng(v, unit) {
    for (var i = 0; i < PREFIX.length; i++) {
      if (v >= PREFIX[i][0] * 0.999) {
        var s = v / PREFIX[i][0];
        var txt = s < 10 ? s.toFixed(2) : (s < 100 ? s.toFixed(1) : s.toFixed(0));
        return txt + ' ' + PREFIX[i][1] + unit;
      }
    }
    return v.toExponential(2) + ' ' + unit;
  }

  function rVal() { return Math.pow(10, 1 + (rcR.value / 300) * 5); }   // 10 Ω … 1 MΩ
  function cVal() { return Math.pow(10, -11 + (rcC.value / 300) * 5); } // 10 pF … 1 µF

  function cssVar(n) {
    return getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  }

  function drawRC() {
    if (!plot) return;
    var R = rVal(), C = cVal(), fc = 1 / (2 * Math.PI * R * C);
    rcRv.textContent = eng(R, 'Ω');
    rcCv.textContent = eng(C, 'F');
    rcFc.textContent = eng(fc, 'Hz');

    var w = plot.width, h = plot.height, g = plot.getContext('2d');
    g.clearRect(0, 0, w, h);

    var LF0 = 0, LF1 = 8, DB0 = 6, DB1 = -54;
    var pad = { l: 78, r: 16, t: 18, b: 44 };
    var pw = w - pad.l - pad.r, ph = h - pad.t - pad.b;

    function X(f) { return pad.l + (Math.log(f) / Math.LN10 - LF0) / (LF1 - LF0) * pw; }
    function Y(db) { return pad.t + (DB0 - db) / (DB0 - DB1) * ph; }

    var border = cssVar('--border2') || 'rgba(128,128,128,0.3)';
    var dim = cssVar('--fg3') || '#667';
    var accent = cssVar('--accent') || '#0bb';

    g.lineWidth = 1;
    g.strokeStyle = border;
    g.font = '18px monospace';
    g.fillStyle = dim;

    var d, db, y;
    for (d = 0; d <= 8; d++) {
      var x = X(Math.pow(10, d));
      g.beginPath(); g.moveTo(x, pad.t); g.lineTo(x, pad.t + ph); g.stroke();
    }
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (db = 0; db >= -48; db -= 12) {
      y = Y(db);
      g.beginPath(); g.moveTo(pad.l, y); g.lineTo(pad.l + pw, y); g.stroke();
      g.fillText(db + ' dB', pad.l - 10, y);
    }

    g.setLineDash([5, 6]);
    g.strokeStyle = dim;
    g.beginPath(); g.moveTo(pad.l, Y(-3)); g.lineTo(pad.l + pw, Y(-3)); g.stroke();
    g.beginPath(); g.moveTo(X(fc), pad.t); g.lineTo(X(fc), pad.t + ph); g.stroke();
    g.setLineDash([]);

    g.strokeStyle = accent;
    g.lineWidth = 3;
    g.beginPath();
    for (var px = 0; px <= pw; px++) {
      var f = Math.pow(10, LF0 + (px / pw) * (LF1 - LF0));
      var mag = 1 / Math.sqrt(1 + (f / fc) * (f / fc));
      var dbv = 20 * Math.log(mag) / Math.LN10;
      y = Y(Math.max(DB1, dbv));
      if (px === 0) g.moveTo(pad.l + px, y); else g.lineTo(pad.l + px, y);
    }
    g.stroke();

    g.fillStyle = accent;
    g.beginPath(); g.arc(X(fc), Y(-3), 5, 0, Math.PI * 2); g.fill();

    g.fillStyle = dim; g.textAlign = 'center'; g.textBaseline = 'top';
    [[1, '1'], [1e2, '100'], [1e4, '10k'], [1e6, '1M'], [1e8, '100M']].forEach(function (t) {
      g.fillText(t[1], X(t[0]), pad.t + ph + 10);
    });
  }

  if (rcR && rcC && plot) {
    rcR.addEventListener('input', drawRC);
    rcC.addEventListener('input', drawRC);
    if (themeBtn) themeBtn.addEventListener('click', function () { setTimeout(drawRC, 80); });
    drawRC();
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', update);

  setActive(0);
  update();
  frame();
})();
