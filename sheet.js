(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var svg = $('sheet'), wiresG = $('wires'), hotG = $('hot'), flowG = $('flow');
  var stage = $('stage'), canvas = $('canvas');
  if (!svg || !wiresG) return;

  var sheets = [].slice.call(document.querySelectorAll('.sh'));
  var parts = [].slice.call(document.querySelectorAll('.part'));
  var gnds = [].slice.call(document.querySelectorAll('.gnd'));
  var switches = [].slice.call(document.querySelectorAll('.sw'));
  var blks = [].slice.call(document.querySelectorAll('.in-blk'));
  var battery = $('battery'), iron = $('iron'), rubber = $('rubber');

  var VW = 2000, VH = 1200;
  var V = 24;
  var RPAR = 5000;
  var R4 = 2000, R6 = 2000, C1 = 470e-6;
  var R5 = 18000, R7 = 2000;             // fixed input divider
  var RF = 20000, RG = 10000;
  var R3 = 330, VF = 2.0;
  var GAIN = 1 + RF / RG;                 // ×3
  var VIN = V * R7 / (R5 + R7);           // 2.40 V
  var VOUT = Math.min(VIN * GAIN, V - 2); // 7.20 V
  var TAU = (R4 * R6 / (R4 + R6)) * C1;
  var VC_FINAL = V * R6 / (R4 + R6);

  var S = { bat: false, sw1: false, sw2: false, sw3: false, sw4: false };
  var section = 0, vc = 0, t2 = 0, last = 0;
  var waitingFor = null;                  // switch id the visitor must throw
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = matchMedia('(max-width:900px)');

  var TITLES = ['source', 'about branch', 'experience branch', 'projects branch', 'contact branch'];
  var NAMES = ['Source', 'About', 'Experience', 'Projects', 'Contact'];
  var FOCUS = [
    { x: 340,  y: 620, w: 1100 },
    { x: 650,  y: 620, w: 1100 },
    { x: 1040, y: 620, w: 1150 },
    { x: 1530, y: 650, w: 1500 },
    { x: 1930, y: 620, w: 1100 }
  ];
  var SWPOS = { sw1: { x: 620, y: 420 }, sw2: { x: 1000, y: 420 },
                sw3: { x: 1420, y: 420 }, sw4: { x: 1950, y: 420 } };
  var WIDE = { x: 1060, y: 640, w: 2350 };

  // ── layers ──
  var hot = [], flow = [];
  [].slice.call(wiresG.querySelectorAll('.w')).forEach(function (w) {
    var net = w.getAttribute('data-net'), fwd = w.classList.contains('fwd');
    var h = w.cloneNode(false); h.setAttribute('class', 'hw'); h.dataset.net = net;
    hotG.appendChild(h); hot.push(h);
    if (!w.classList.contains('nf')) {
      var f = w.cloneNode(false);
      f.setAttribute('class', 'fl' + (fwd ? ' fwd' : ''));
      f.dataset.net = net; flowG.appendChild(f); flow.push(f);
    }
  });

  // ── circuit ──
  function iBranch(n) {
    if (!S.bat) return 0;
    if (n === 1) return S.sw1 ? V / RPAR : 0;
    if (n === 2) return S.sw2 ? V / (R4 + R6) : 0;
    if (n === 3) return S.sw3 ? V / (R5 + R7) + VOUT / (RF + RG) : 0;
    if (n === 4) return S.sw4 ? (V - VF) / R3 : 0;
    return 0;
  }
  function total() { return iBranch(1) + iBranch(2) + iBranch(3) + iBranch(4); }

  function netOn(net) {
    if (!S.bat) return false;
    if (net === 'bat' || net.indexOf('bus') === 0 || net.charAt(0) === 'r') return true;
    if (net.indexOf('b1') === 0) return S.sw1;
    if (net.indexOf('b2') === 0) return S.sw2;
    if (net.indexOf('b3') === 0) return S.sw3;
    if (net.indexOf('b4') === 0) return S.sw4;
    return false;
  }
  // C1 only passes current while it charges — that is what a capacitor does
  function capCharging() { return S.bat && S.sw2 && vc < VC_FINAL - 0.08; }

  function netCarries(net) {
    if (!netOn(net)) return false;
    switch (net) {
      case 'bat': case 'bus0': case 'r0': return total() > 0;
      case 'bus1': case 'r1': return iBranch(2) + iBranch(3) + iBranch(4) > 0;
      case 'r2': return iBranch(2) + iBranch(3) + iBranch(4) > 0;
      case 'r3': return iBranch(3) + iBranch(4) > 0;
      case 'bus2': return iBranch(3) + iBranch(4) > 0;
      case 'r4': return iBranch(3) + iBranch(4) > 0;
      case 'bus3': case 'r5': return iBranch(4) > 0;
      case 'b2c': return capCharging();
      default: return true;
    }
  }
  function fmtA(a) {
    var mA = a * 1000;
    if (mA >= 10) return Math.round(mA) + ' mA';
    if (mA >= 0.1) return mA.toFixed(1) + ' mA';
    return '0 mA';
  }

  // ── render ──
  function render() {
    hot.forEach(function (h) { h.classList.toggle('live', netOn(h.dataset.net)); });
    flow.forEach(function (f) { f.classList.toggle('on', netCarries(f.dataset.net)); });

    var on = [S.bat, S.bat && S.sw1, S.bat && S.sw2, S.bat && S.sw3, S.bat && S.sw4];
    parts.forEach(function (p) { p.classList.toggle('on', !!on[+p.dataset.sec]); });
    gnds.forEach(function (g) { g.classList.toggle('on', netOn(g.dataset.net)); });
    battery.classList.toggle('on', S.bat);
    switches.forEach(function (sw) {
      sw.classList.toggle('closed', !!S[sw.id]);
      sw.classList.toggle('armed', sw.id === waitingFor);
      sw.setAttribute('aria-checked', S[sw.id] ? 'true' : 'false');
    });

    $('pwr').textContent = S.bat ? '● BUS LIVE · 24 V' : '● BUS DEAD';
    $('pwr').classList.toggle('live', S.bat);

    blks.forEach(function (b) { b.classList.toggle('on', +b.dataset.sec === section); });
    $('inTitle').textContent = TITLES[section];
    $('inBus').textContent = (S.bat ? V : 0).toFixed(1) + ' V';
    $('inLoad').textContent = fmtA(total());
    $('in0').textContent = S.bat ? 'bus energized' : 'open circuit';

    $('i1l').textContent = on[1] ? fmtA(iBranch(1) / 2) : 'branch open';
    $('i1i').textContent = on[1] ? fmtA(iBranch(1)) : '—';
    $('i2i').textContent = on[2] ? fmtA(iBranch(2)) : 'branch open';
    $('i2v').textContent = vc.toFixed(1) + ' V';
    $('i2bar').style.width = Math.min(100, (vc / VC_FINAL) * 100).toFixed(1) + '%';
    $('i3in').textContent = on[3] ? VIN.toFixed(2) + ' V' : 'branch open';
    $('i3out').textContent = on[3] ? VOUT.toFixed(2) + ' V' : '—';
    $('i3g').textContent = '×' + GAIN.toFixed(1);
    $('i4i').textContent = on[4] ? fmtA(iBranch(4)) : 'branch open';
    $('i4r').textContent = on[4] ? (V - VF).toFixed(1) + ' V' : '—';

    sheets.forEach(function (s) { s.classList.toggle('on', +s.dataset.sec === section); });
    [].slice.call(document.querySelectorAll('.jump button')).forEach(function (b) {
      b.classList.toggle('on', +b.dataset.go === section);
    });

    var cue = $('cue');
    if (cue) {
      cue.innerHTML = S.bat
        ? 'Bus live at 24&nbsp;V. Throw a switch on the drawing to feed a branch.'
        : 'Drag a wire across the gap at <b>V1</b> to solder the joint and energize the bus.';
    }
  }

  // ── camera ──
  var cam = { x: WIDE.x, y: WIDE.y, w: WIDE.w };
  var tgt = { x: WIDE.x, y: WIDE.y, w: WIDE.w };
  var manual = false;

  function aspect() {
    var r = canvas.getBoundingClientRect();
    return (r.width && r.height) ? r.width / r.height : VW / VH;
  }
  function focusOn() {
    manual = false;
    var f = S.bat ? FOCUS[section] : WIDE;
    tgt.x = f.x; tgt.y = f.y; tgt.w = f.w;
  }
  function focusSwitch(id) {
    manual = false;
    var p = SWPOS[id]; if (!p) return;
    tgt.x = p.x; tgt.y = p.y; tgt.w = 620;
  }
  function fit() { manual = false; tgt.x = WIDE.x; tgt.y = WIDE.y; tgt.w = WIDE.w; }
  function apply() {
    var h = cam.w / aspect();
    svg.setAttribute('viewBox', (cam.x - cam.w / 2).toFixed(1) + ' ' + (cam.y - h / 2).toFixed(1) +
      ' ' + cam.w.toFixed(1) + ' ' + h.toFixed(1));
  }

  var wasCharging = false;

  function frame(ts) {
    if (!last) last = ts;
    var dt = Math.min(0.1, (ts - last) / 1000); last = ts;
    if (S.bat && S.sw2 && vc < VC_FINAL - 0.01) {
      t2 += dt;
      vc = VC_FINAL * (1 - Math.exp(-t2 / TAU));
      $('i2v').textContent = vc.toFixed(1) + ' V';
      $('i2bar').style.width = Math.min(100, (vc / VC_FINAL) * 100).toFixed(1) + '%';
    }
    // stop the dots in the C1 leg the moment it finishes charging
    var charging = capCharging();
    if (charging !== wasCharging) { wasCharging = charging; render(); }
    if (!manual) {
      var k = reduce.matches ? 1 : 0.085;
      cam.x += (tgt.x - cam.x) * k; cam.y += (tgt.y - cam.y) * k; cam.w += (tgt.w - cam.w) * k;
    }
    apply();
    requestAnimationFrame(frame);
  }

  function toUser(ev) {
    var r = svg.getBoundingClientRect(), h = cam.w / aspect();
    var scale = Math.min(r.width / cam.w, r.height / h);
    var dw = cam.w * scale, dh = h * scale;
    var ox = r.left + (r.width - dw) / 2, oy = r.top + (r.height - dh) / 2;
    return { x: (cam.x - cam.w / 2) + (ev.clientX - ox) / scale,
             y: (cam.y - h / 2) + (ev.clientY - oy) / scale };
  }

  // ── soldering ──
  var TA = { x: 180, y: 380 }, TB = { x: 180, y: 440 };
  var soldering = false, fromT = null;
  function nearTerm(p) {
    if (Math.hypot(p.x - TA.x, p.y - TA.y) < 58) return TA;
    if (Math.hypot(p.x - TB.x, p.y - TB.y) < 58) return TB;
    return null;
  }
  function sparkle() {
    var g = $('sparks'); g.innerHTML = '';
    for (var i = 0; i < 16; i++) {
      var c = document.createElementNS(NS, 'circle');
      var ang = Math.random() * Math.PI * 2, d = 26 + Math.random() * 50;
      c.setAttribute('cx', 180); c.setAttribute('cy', 410);
      c.setAttribute('r', (2 + Math.random() * 3.4).toFixed(1));
      c.style.setProperty('--dx', (Math.cos(ang) * d).toFixed(1) + 'px');
      c.style.setProperty('--dy', (Math.sin(ang) * d).toFixed(1) + 'px');
      c.style.animationDelay = (Math.random() * 0.12).toFixed(2) + 's';
      g.appendChild(c);
      (function (el) { requestAnimationFrame(function () { el.classList.add('go'); }); })(c);
    }
    setTimeout(function () { g.innerHTML = ''; }, 900);
  }

  // ── sheet open / collapsed ──
  function setWide(w) {
    stage.classList.toggle('wide', w);
    var g = $('edge').querySelector('span');
    // the sheet slides sideways on a wide screen and downwards on a phone,
    // so the arrow has to point the way it actually moves
    if (g) g.textContent = narrow.matches ? (w ? '▲' : '▼')
                                          : (w ? '▶' : '◀');
    $('edge').setAttribute('aria-label', w ? 'Open the sheet' : 'Collapse the sheet');
  }

  function showCallout(id, label) {
    $('coTitle').textContent = 'Close ' + id.toUpperCase();
    $('coText').textContent = 'Throw the switch on the drawing to feed the ' + label + ' branch.';
    $('callout').hidden = false;
  }
  function hideCallout() { $('callout').hidden = true; }

  function openSection(sec) {
    waitingFor = null; hideCallout();
    section = Math.max(0, Math.min(4, sec));
    sheets.forEach(function (sh) { var b = sh.querySelector('.sh-body'); if (b) b.scrollTop = 0; });
    setWide(false);
    focusOn(); render();
  }

  // Nothing opens until the joint is soldered — point at it instead.
  function promptSolder() {
    waitingFor = null;
    setWide(true);
    manual = false;
    tgt.x = 300; tgt.y = 430; tgt.w = 640;
    $('coTitle').textContent = 'Solder the joint';
    $('coText').textContent = 'Drag a wire between the two terminals at V1 to close the circuit.';
    $('callout').hidden = false;
    render();
  }

  // Ask for the switch instead of jumping: collapse, zoom in, prompt.
  function promptFor(sec) {
    var id = 'sw' + sec;
    if (!S.bat) { promptSolder(); return; }
    if (!$(id) || S[id]) { openSection(sec); return; }
    waitingFor = id;
    setWide(true);
    focusSwitch(id);
    showCallout(id, NAMES[sec]);
    render();
  }

  function step(dir) {
    if (dir > 0) {
      if (!S.bat) { promptSolder(); return; }
      if (section >= 4) return;
      promptFor(section + 1);
    } else {
      if (section <= 0) return;
      var cur = 'sw' + section;
      if ($(cur)) S[cur] = false;
      if (cur === 'sw2') { t2 = 0; vc = 0; }
      openSection(section - 1);
    }
  }

  // ── interaction ──
  var dragging = false, lastPt = null, moved = 0;

  svg.addEventListener('pointerdown', function (e) {
    if (e.target.closest('.sw')) return;
    var p = toUser(e);
    if (!S.bat) {
      var t = nearTerm(p);
      if (t) { soldering = true; fromT = t; svg.setPointerCapture(e.pointerId); return; }
    }
    dragging = true; moved = 0; lastPt = p;
    svg.classList.add('drag'); svg.setPointerCapture(e.pointerId);
  });

  svg.addEventListener('pointermove', function (e) {
    var p = toUser(e);
    if (!S.bat) {
      var near = nearTerm(p) || soldering;
      iron.classList.toggle('on', !!near);
      svg.classList.toggle('solder', !!near);
      if (near) iron.setAttribute('transform', 'translate(' + (p.x - 2) + ',' + (p.y - 46) + ') scale(1.5)');
      $('tA').classList.toggle('hotspot', !!nearTerm(p));
      $('tB').classList.toggle('hotspot', !!nearTerm(p));
      if (soldering && fromT) {
        rubber.classList.add('on');
        rubber.setAttribute('d', 'M' + fromT.x + ' ' + fromT.y + ' L' + p.x.toFixed(0) + ' ' + p.y.toFixed(0));
      }
    } else { iron.classList.remove('on'); svg.classList.remove('solder'); }

    if (!dragging) return;
    manual = true;
    cam.x -= (p.x - lastPt.x); cam.y -= (p.y - lastPt.y);
    moved += Math.abs(p.x - lastPt.x) + Math.abs(p.y - lastPt.y);
    tgt.x = cam.x; tgt.y = cam.y; tgt.w = cam.w;
    apply();
  });

  function up(e) {
    if (soldering) {
      var t = nearTerm(toUser(e));
      if (t && fromT && t !== fromT && !S.bat) {
        S.bat = true; sparkle();
        render();
        setTimeout(function () { openSection(0); }, 420);
      }
      soldering = false; fromT = null;
      rubber.classList.remove('on'); rubber.setAttribute('d', '');
    }
    if (dragging) { dragging = false; svg.classList.remove('drag'); }
    try { svg.releasePointerCapture(e.pointerId); } catch (_) {}
  }
  svg.addEventListener('pointerup', up);
  svg.addEventListener('pointercancel', up);

  svg.addEventListener('wheel', function (e) {
    e.preventDefault();
    manual = true;
    var p = toUser(e), f = Math.exp(e.deltaY * 0.0014);
    var nw = Math.max(280, Math.min(5600, cam.w * f));
    cam.x = p.x - (p.x - cam.x) * (nw / cam.w);
    cam.y = p.y - (p.y - cam.y) * (nw / cam.w);
    cam.w = nw; tgt.x = cam.x; tgt.y = cam.y; tgt.w = cam.w;
    apply();
  }, { passive: false });

  switches.forEach(function (sw) {
    function act() {
      if (!S.bat) { openSection(0); return; }
      var sec = +sw.dataset.sec;
      S[sw.id] = !S[sw.id];
      if (sw.id === 'sw2' && S.sw2) { t2 = 0; vc = 0; }
      if (S[sw.id]) {
        // let the lever swing, then bring the sheet back
        waitingFor = null; hideCallout(); render();
        setTimeout(function () { openSection(sec); }, 480);
      } else {
        render();
      }
    }
    sw.addEventListener('click', act);
    sw.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); }
    });
  });

  parts.forEach(function (p) {
    if (p === battery) return;
    p.addEventListener('click', function () {
      if (moved > 6) return;
      var sec = +p.dataset.sec;
      if (S.bat && sec > 0 && !S['sw' + sec]) { promptFor(sec); } else { openSection(sec); }
    });
  });

  sheets.forEach(function (sh) {
    [].slice.call(sh.querySelectorAll('.nav-btn')).forEach(function (b) {
      b.addEventListener('click', function () { step(+b.dataset.dir); });
    });
  });

  $('edge').addEventListener('click', function () {
    setWide(!stage.classList.contains('wide'));
    if (!stage.classList.contains('wide')) { hideCallout(); waitingFor = null; render(); focusOn(); }
  });

  [].slice.call(document.querySelectorAll('.jump button')).forEach(function (b) {
    b.addEventListener('click', function () {
      var n = +b.dataset.go;
      if (!S.bat) S.bat = true;
      for (var i = 1; i <= n; i++) { if ($('sw' + i)) S['sw' + i] = true; }
      if (n >= 2) { t2 = 0; vc = 0; }
      openSection(n);
    });
  });

  $('fit').addEventListener('click', function () { setWide(true); fit(); });
  $('reset').addEventListener('click', function () {
    S = { bat: false, sw1: false, sw2: false, sw3: false, sw4: false };
    t2 = 0; vc = 0; openSection(0);
  });
  $('home').addEventListener('click', function (e) { e.preventDefault(); openSection(0); });
  window.addEventListener('resize', function () {
    if (!manual) focusOn();
    setWide(stage.classList.contains('wide'));   // keep the arrow facing the right way
  });

  // Coming back from a project page: #projects etc. reopens that section.
  var HASH = { '#about': 1, '#experience': 2, '#projects': 3, '#contact': 4 };
  var want = HASH[location.hash];
  if (want) {
    S.bat = true;
    for (var i = 1; i <= want; i++) { if ($('sw' + i)) S['sw' + i] = true; }
    if (want >= 2) { t2 = 0; vc = 0; }
    section = want;
    cam.x = FOCUS[want].x; cam.y = FOCUS[want].y; cam.w = FOCUS[want].w;
  }

  setWide(false);
  focusOn(); render(); requestAnimationFrame(frame);
})();
