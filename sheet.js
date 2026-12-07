(function () {
  'use strict';

  var svg = document.getElementById('sheet');
  var wiresG = document.getElementById('wires');
  var hotG = document.getElementById('hot');
  var dotsG = document.getElementById('dots');
  var pages = Array.prototype.slice.call(document.querySelectorAll('.page'));
  var parts = Array.prototype.slice.call(document.querySelectorAll('.part'));
  var names = Array.prototype.slice.call(document.querySelectorAll('#labels .nm'));
  var switches = Array.prototype.slice.call(document.querySelectorAll('.sw'));
  var pwr = document.getElementById('pwr');
  var tbT = document.getElementById('tbT');
  var tbS = document.getElementById('tbS');
  var tbL = document.getElementById('tbL');
  var cue = document.getElementById('cue');
  var resetBtn = document.getElementById('reset');
  var p3ref = document.getElementById('p3ref');
  if (!svg || !wiresG) return;

  var VW = 2400, VH = 1400, ASPECT = VW / VH;

  // ── state ──
  // sw4 is a centre-off SPDT: 'off' | 'a' | 'b'
  var S = { sw1: false, sw2: false, sw3: false, sw4: 'off', sw5: false };
  var section = 0;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = window.matchMedia('(max-width:900px),(max-height:560px)');

  var SECTIONS = [
    { title: 'SOURCE',     focus: { x: 420,  y: 700, w: 1250 } },
    { title: 'ABOUT',      focus: { x: 760,  y: 700, w: 1150 } },
    { title: 'EXPERIENCE', focus: { x: 1250, y: 700, w: 1200 } },
    { title: 'PROJECTS',   focus: { x: 1690, y: 640, w: 1350 } },
    { title: 'CONTACT',    focus: { x: 2120, y: 700, w: 1150 } }
  ];
  var WIDE = { x: 1200, y: 720, w: 2560 };

  // Branch currents at 24 V, from the values drawn on the sheet.
  // b1: 10k || 10k = 5k0.  b2: 2k0 in series with L1 (DCR ignored).
  // b3: IC quiescent draw.  b4: (24 - 2.0 V Vf) / 330R.
  var I = { b1: 24 / 5000, b2: 24 / 2000, b3: 0.008, b4: (24 - 2.0) / 330 };

  // ── build the hot and current layers from the base wires ──
  var base = Array.prototype.slice.call(wiresG.querySelectorAll('.w'));
  var hot = [], dots = [];
  base.forEach(function (w) {
    var net = w.getAttribute('data-net');
    var noFlow = w.classList.contains('nf');

    var h = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    h.setAttribute('d', w.getAttribute('d'));
    h.setAttribute('class', 'hw');
    h.dataset.net = net;
    hotG.appendChild(h);
    hot.push(h);

    if (!noFlow) {
      var d = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      d.setAttribute('d', w.getAttribute('d'));
      d.setAttribute('class', 'dt');
      d.dataset.net = net;
      dotsG.appendChild(d);
      dots.push(d);
    }
  });

  // ── circuit solve ──
  function branchOn() {
    return [S.sw2, S.sw3, S.sw4 !== 'off', S.sw5];
  }
  function anyFrom(i) {
    var b = branchOn();
    for (var k = i; k < b.length; k++) { if (b[k]) return true; }
    return false;
  }

  // A net is HOT when voltage reaches it; it CARRIES current only when a
  // closed branch lies downstream of it.
  function live(net) {
    if (!S.sw1) return false;
    var b = branchOn();
    switch (net) {
      case 'src': case 'gnd': return true;
      case 'tA': case 'uA': return true;
      case 'tB': case 'uB': return true;
      case 'tC': case 'uC': return true;
      case 'tD': case 'uD': return true;
      case 'b1': return b[0];
      case 'b2': return b[1];
      case 'b3': return b[2];
      case 'b3a': return S.sw4 === 'a';
      case 'b3b': return S.sw4 === 'b';
      case 'b4': return b[3];
    }
    return false;
  }

  function flowing(net) {
    if (!S.sw1) return false;
    var b = branchOn();
    switch (net) {
      case 'src': return anyFrom(0);
      case 'tA': case 'uA': return anyFrom(0);
      case 'tB': case 'uB': return anyFrom(1);
      case 'tC': case 'uC': return anyFrom(2);
      case 'tD': case 'uD': return anyFrom(3);
      case 'b1': return b[0];
      case 'b2': return b[1];
      case 'b3': return b[2];
      case 'b3a': return S.sw4 === 'a';
      case 'b3b': return S.sw4 === 'b';
      case 'b4': return b[3];
    }
    return false;
  }

  function totalCurrent() {
    var b = branchOn(), t = 0;
    if (!S.sw1) return 0;
    if (b[0]) t += I.b1;
    if (b[1]) t += I.b2;
    if (b[2]) t += I.b3;
    if (b[3]) t += I.b4;
    return t;
  }

  // ── render ──
  function render() {
    hot.forEach(function (h) { h.classList.toggle('live', live(h.dataset.net)); });
    dots.forEach(function (d) { d.classList.toggle('flow', flowing(d.dataset.net)); });

    var b = branchOn();
    var secLive = [S.sw1, b[0], b[1], b[2], b[3]];

    parts.forEach(function (p) {
      var s = +p.dataset.sec;
      var on = secLive[s];
      var br = p.dataset.branch;
      if (br) on = on && S.sw4 === br;
      p.classList.toggle('on', !!on);
    });

    names.forEach(function (n, i) { n.classList.toggle('on', !!secLive[i + 1]); });

    switches.forEach(function (sw) {
      var id = sw.id;
      var closed = id === 'sw4' ? S.sw4 !== 'off' : S[id];
      sw.classList.toggle('closed', !!closed);
      sw.setAttribute('aria-checked', closed ? 'true' : 'false');
      if (id === 'sw4') {
        sw.classList.toggle('pos-a', S.sw4 === 'a');
        sw.classList.toggle('pos-b', S.sw4 === 'b');
      }
    });

    var mA = totalCurrent() * 1000;
    tbL.textContent = (mA < 10 ? mA.toFixed(1) : Math.round(mA)) + ' mA';
    pwr.textContent = S.sw1 ? '● BUS LIVE · 24 V' : '● BUS DE-ENERGIZED';
    pwr.classList.toggle('live', S.sw1);

    tbT.textContent = SECTIONS[section].title;
    tbS.textContent = (section + 1) + '/5';

    pages.forEach(function (p) { p.classList.toggle('on', +p.dataset.sec === section); });

    var br = document.querySelectorAll('.branch');
    Array.prototype.forEach.call(br, function (el) {
      el.hidden = !(S.sw4 === el.dataset.branch);
    });
    if (p3ref) {
      p3ref.textContent = S.sw4 === 'a' ? 'U1 · hardware'
        : S.sw4 === 'b' ? 'U2 · software' : 'SW4 · selector';
    }

    resetBtn.hidden = !S.sw1;
    arm();
  }

  // Point at whatever the visitor should throw next.
  function arm() {
    switches.forEach(function (s) { s.classList.remove('armed'); });
    var order = ['sw1', 'sw2', 'sw3', 'sw4', 'sw5'];
    for (var i = 0; i < order.length; i++) {
      var id = order[i];
      var closed = id === 'sw4' ? S.sw4 !== 'off' : S[id];
      if (!closed) {
        document.getElementById(id).classList.add('armed');
        if (cue) {
          cue.innerHTML = i === 0
            ? 'Close <b>SW1</b> to energize the bus →'
            : 'Bus live. Close <b>' + id.toUpperCase() + '</b> to feed the next branch →';
        }
        return;
      }
    }
    if (cue) cue.textContent = 'Every branch is fed. Throw SW4 to switch paths.';
  }

  // ── camera ──
  var cam = { x: WIDE.x, y: WIDE.y, w: WIDE.w };
  var target = { x: WIDE.x, y: WIDE.y, w: WIDE.w };

  function focus() {
    var f = S.sw1 ? SECTIONS[section].focus : WIDE;
    target.x = f.x; target.y = f.y;
    target.w = narrow.matches ? Math.min(VW, f.w * 1.5) : f.w;
    if (narrow.matches) target.y = f.y - 120;
  }

  function frame() {
    var k = reduce.matches ? 1 : 0.085;
    cam.x += (target.x - cam.x) * k;
    cam.y += (target.y - cam.y) * k;
    cam.w += (target.w - cam.w) * k;
    var h = cam.w / ASPECT;
    svg.setAttribute('viewBox',
      (cam.x - cam.w / 2).toFixed(1) + ' ' + (cam.y - h / 2).toFixed(1) +
      ' ' + cam.w.toFixed(1) + ' ' + h.toFixed(1));
    requestAnimationFrame(frame);
  }

  // ── interaction ──
  function toggle(id) {
    if (id === 'sw4') {
      S.sw4 = S.sw4 === 'off' ? 'a' : (S.sw4 === 'a' ? 'b' : 'a');
      section = 3;
    } else {
      S[id] = !S[id];
      section = +document.getElementById(id).dataset.sec;
      // Dropping the main breaker drops everything downstream.
      if (id === 'sw1' && !S.sw1) { section = 0; }
    }
    focus();
    render();
  }

  switches.forEach(function (sw) {
    sw.addEventListener('click', function () { toggle(sw.id); });
    sw.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(sw.id); }
    });
  });

  // Clicking a page's own component group jumps the camera there.
  parts.forEach(function (p) {
    p.addEventListener('click', function () {
      section = +p.dataset.sec; focus(); render();
    });
  });

  resetBtn.addEventListener('click', function () {
    S = { sw1: false, sw2: false, sw3: false, sw4: 'off', sw5: false };
    section = 0;
    focus(); render();
  });

  document.getElementById('home').addEventListener('click', function (e) {
    e.preventDefault();
    section = 0; focus(); render();
  });

  window.addEventListener('resize', function () { focus(); });
  narrow.addEventListener && narrow.addEventListener('change', focus);

  focus();
  render();
  frame();
})();
