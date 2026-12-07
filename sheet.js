(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var svg = $('sheet');
  var wiresG = $('wires'), hotG = $('hot'), flowG = $('flow');
  if (!svg || !wiresG) return;

  var pages = [].slice.call(document.querySelectorAll('.page'));
  var parts = [].slice.call(document.querySelectorAll('.part'));
  var gnds = [].slice.call(document.querySelectorAll('.gnd'));
  var switches = [].slice.call(document.querySelectorAll('.sw'));
  var battery = $('battery');
  var pot = $('pot');

  var VW = 2000, VH = 1200, ASPECT = VW / VH;
  var V = 24;                 // supply
  var R1 = 10000, R2 = 10000; // about branch
  var R4 = 2000, C1 = 470e-6; // experience branch
  var RPOT = 10000, RF = 20000, RG = 10000;
  var R3 = 330, VF = 2.0;     // LED branch
  var GAIN = 1 + RF / RG;
  var VSAT = V - 2;           // output swing stops short of the rail
  var TAU = R4 * C1;

  var S = { bat: false, sw1: false, sw2: false, sw3: false, sw4: false };
  var section = 0;
  var vc = 0;        // volts on C1
  var t2 = 0;        // seconds since SW2 closed
  var last = 0;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = matchMedia('(max-width:900px),(max-height:560px)');

  var SEC = [
    { t: 'SOURCE',     f: { x: 300,  y: 620, w: 1000 } },
    { t: 'ABOUT',      f: { x: 620,  y: 620, w: 1000 } },
    { t: 'EXPERIENCE', f: { x: 1020, y: 620, w: 1000 } },
    { t: 'PROJECTS',   f: { x: 1480, y: 620, w: 1250 } },
    { t: 'CONTACT',    f: { x: 1800, y: 620, w: 1000 } }
  ];
  var WIDE = { x: 1000, y: 640, w: 2200 };

  // ── build hot + flow layers over the base conductors ──
  var hot = [], flow = [];
  [].slice.call(wiresG.querySelectorAll('.w')).forEach(function (w) {
    var net = w.getAttribute('data-net');
    var h = w.cloneNode(false);
    h.setAttribute('class', 'hw'); h.dataset.net = net; hotG.appendChild(h); hot.push(h);
    if (!w.classList.contains('nf')) {
      var f = w.cloneNode(false);
      f.setAttribute('class', 'fl'); f.dataset.net = net; flowG.appendChild(f); flow.push(f);
    }
  });

  // ── the circuit ──
  function potFrac() { return pot ? pot.value / 100 : 0.22; }
  function vin() { return V * potFrac(); }
  function vout() { return Math.min(vin() * GAIN, VSAT); }
  function clipped() { return vin() * GAIN > VSAT + 0.001; }

  function iBranch(n) {
    if (!S.bat) return 0;
    if (n === 1) return S.sw1 ? V / (1 / (1 / R1 + 1 / R2)) : 0;
    if (n === 2) return S.sw2 ? (V / R4) * Math.exp(-t2 / TAU) : 0;
    // Pot leg plus the feedback leg the output has to drive.
    if (n === 3) return S.sw3 ? V / RPOT + vout() / (RF + RG) : 0;
    if (n === 4) return S.sw4 ? (V - VF) / R3 : 0;
    return 0;
  }
  function total() { return iBranch(1) + iBranch(2) + iBranch(3) + iBranch(4); }

  function netCurrent(net) {
    if (!S.bat) return 0;
    switch (net) {
      case 'bat': case 'bus0': return total();
      case 'bus1': return iBranch(2) + iBranch(3) + iBranch(4);
      case 'bus2': return iBranch(3) + iBranch(4);
      case 'bus3': return iBranch(4);
      case 'b1': return iBranch(1);
      case 'b1a': case 'b1b': return iBranch(1) / 2;   // the split legs
      case 'b2': case 'b2c': return iBranch(2);
      case 'b3': return iBranch(3);
      case 'b3p': return S.sw3 ? V / RPOT : 0;
      case 'b3f': case 'b3g': return S.sw3 ? vout() / (RF + RG) : 0;
      case 'b3w': return 0;                             // op-amp input draws ~nothing
      case 'b4': return iBranch(4);
    }
    return 0;
  }

  function netLive(net) {
    if (!S.bat) return false;
    if (net === 'bat' || net.indexOf('bus') === 0) return true;
    if (net.indexOf('b1') === 0) return S.sw1;
    if (net.indexOf('b2') === 0) return S.sw2;
    if (net.indexOf('b3') === 0) return S.sw3;
    if (net.indexOf('b4') === 0) return S.sw4;
    return false;
  }

  function fmtA(a) {
    var mA = a * 1000;
    if (mA >= 10) return Math.round(mA) + ' mA';
    if (mA >= 0.1) return mA.toFixed(1) + ' mA';
    if (mA >= 0.001) return (mA * 1000).toFixed(0) + ' µA';
    return '0 mA';
  }

  // ── render ──
  function render() {
    hot.forEach(function (h) { h.classList.toggle('live', netLive(h.dataset.net)); });

    flow.forEach(function (f) {
      var i = netCurrent(f.dataset.net);
      var on = netLive(f.dataset.net) && i > 0.00015;
      f.classList.toggle('on', on);
      if (on) {
        // Dots move at a speed set by the current in that conductor.
        var dur = 0.9 * (0.012 / i);
        f.style.animationDuration = Math.max(0.25, Math.min(9, dur)).toFixed(2) + 's';
      }
    });

    var secOn = [S.bat, S.bat && S.sw1, S.bat && S.sw2, S.bat && S.sw3, S.bat && S.sw4];
    parts.forEach(function (p) { p.classList.toggle('on', !!secOn[+p.dataset.sec]); });
    gnds.forEach(function (g) { g.classList.toggle('on', netLive(g.dataset.net)); });
    battery.classList.toggle('on', S.bat);

    switches.forEach(function (sw) {
      var on = S[sw.id];
      sw.classList.toggle('closed', !!on);
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
    });

    $('pwr').textContent = S.bat ? '● BUS LIVE · 24 V' : '● BUS DEAD';
    $('pwr').classList.toggle('live', S.bat);
    $('tbL').textContent = fmtA(total());
    $('tbT').textContent = SEC[section].t;
    $('tbS').textContent = (section + 1) + '/5';
    pages.forEach(function (p) { p.classList.toggle('on', +p.dataset.sec === section); });

    // meters
    var rp = 1 / (1 / R1 + 1 / R2);
    $('m1r').textContent = (rp / 1000).toFixed(1) + 'k';
    $('m1l').textContent = S.sw1 && S.bat ? fmtA(iBranch(1) / 2) : '—';
    $('m1i').textContent = S.sw1 && S.bat ? fmtA(iBranch(1)) : '—';

    $('m2v').textContent = vc.toFixed(1) + ' V';
    $('m2i').textContent = fmtA(iBranch(2));
    $('m2bar').style.width = Math.min(100, (vc / V) * 100).toFixed(1) + '%';

    var on3 = S.sw3 && S.bat;
    $('m3in').textContent = on3 ? vin().toFixed(2) + ' V' : '—';
    $('m3out').textContent = on3 ? vout().toFixed(2) + ' V' : '—';
    $('m3g').textContent = '×' + GAIN.toFixed(1);
    $('m3clip').hidden = !(on3 && clipped());
    if (pot) $('potv').textContent = vin().toFixed(1) + ' V';

    $('m4i').textContent = S.sw4 && S.bat ? fmtA(iBranch(4)) : '—';
    $('m4r').textContent = S.sw4 && S.bat ? (V - VF).toFixed(1) + ' V' : '—';

    arm();
  }

  function arm() {
    switches.forEach(function (s) { s.classList.remove('armed'); });
    var cue = $('cue');
    if (!S.bat) { if (cue) cue.innerHTML = 'Connect <b>V1</b> to energize the bus →'; return; }
    var order = ['sw1', 'sw2', 'sw3', 'sw4'];
    for (var i = 0; i < order.length; i++) {
      if (!S[order[i]]) {
        $(order[i]).classList.add('armed');
        if (cue) cue.innerHTML = 'Bus live. Close <b>' + order[i].toUpperCase() + '</b> →';
        return;
      }
    }
    if (cue) cue.textContent = 'Every branch is fed.';
  }

  // ── pot wiper follows the slider ──
  function moveWiper() {
    var y = 536 + (1 - potFrac()) * 140;
    var w = $('wiper'), a = $('warr');
    if (w) w.setAttribute('d', 'M1332 ' + y.toFixed(0) + ' H1400 V590 H1480');
    if (a) a.setAttribute('d', 'M1356 ' + y.toFixed(0) + ' L1332 ' + (y - 12).toFixed(0) +
      ' L1332 ' + (y + 12).toFixed(0) + ' Z');
    var hw = hotG.querySelector('[data-net="b3w"]');
    if (hw && w) hw.setAttribute('d', w.getAttribute('d'));
  }

  // ── camera, with free pan and zoom ──
  var cam = { x: WIDE.x, y: WIDE.y, w: WIDE.w };
  var tgt = { x: WIDE.x, y: WIDE.y, w: WIDE.w };
  var manual = false;

  function focusOn() {
    manual = false;
    var f = S.bat ? SEC[section].f : WIDE;
    tgt.x = f.x; tgt.y = f.y;
    tgt.w = narrow.matches ? Math.min(VW * 1.4, f.w * 1.6) : f.w;
    if (narrow.matches) tgt.y = f.y - 150;
  }
  function fit() { manual = false; tgt.x = WIDE.x; tgt.y = WIDE.y; tgt.w = narrow.matches ? VW * 1.3 : WIDE.w; }

  function apply() {
    var h = cam.w / ASPECT;
    svg.setAttribute('viewBox',
      (cam.x - cam.w / 2).toFixed(1) + ' ' + (cam.y - h / 2).toFixed(1) +
      ' ' + cam.w.toFixed(1) + ' ' + h.toFixed(1));
  }

  function frame(ts) {
    if (!last) last = ts;
    var dt = Math.min(0.1, (ts - last) / 1000);
    last = ts;

    if (S.bat && S.sw2) {
      t2 += dt;
      vc = V * (1 - Math.exp(-t2 / TAU));
    }

    if (!manual) {
      var k = reduce.matches ? 1 : 0.09;
      cam.x += (tgt.x - cam.x) * k;
      cam.y += (tgt.y - cam.y) * k;
      cam.w += (tgt.w - cam.w) * k;
    }
    apply();

    if (S.bat && S.sw2 && t2 < TAU * 7) render();
    requestAnimationFrame(frame);
  }

  // ── mouse / touch navigation ──
  function toUser(ev) {
    var r = svg.getBoundingClientRect();
    var h = cam.w / ASPECT;
    // preserveAspectRatio=meet letterboxes; work out the drawn area.
    var scale = Math.min(r.width / cam.w, r.height / h);
    var dw = cam.w * scale, dh = h * scale;
    var ox = r.left + (r.width - dw) / 2, oy = r.top + (r.height - dh) / 2;
    return {
      x: (cam.x - cam.w / 2) + (ev.clientX - ox) / scale,
      y: (cam.y - h / 2) + (ev.clientY - oy) / scale,
      scale: scale
    };
  }

  svg.addEventListener('wheel', function (e) {
    e.preventDefault();
    manual = true;
    var p = toUser(e);
    var f = Math.exp(e.deltaY * 0.0014);
    var nw = Math.max(260, Math.min(5200, cam.w * f));
    // keep the point under the cursor fixed
    cam.x = p.x - (p.x - cam.x) * (nw / cam.w);
    cam.y = p.y - (p.y - cam.y) * (nw / cam.w);
    cam.w = nw;
    tgt.x = cam.x; tgt.y = cam.y; tgt.w = cam.w;
    apply();
  }, { passive: false });

  var dragging = false, lastPt = null, moved = 0;
  svg.addEventListener('pointerdown', function (e) {
    if (e.target.closest('.sw') || e.target.closest('.bat')) return;
    dragging = true; moved = 0; lastPt = toUser(e);
    svg.classList.add('drag');
    svg.setPointerCapture(e.pointerId);
  });
  svg.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    manual = true;
    var p = toUser(e);
    cam.x -= (p.x - lastPt.x); cam.y -= (p.y - lastPt.y);
    moved += Math.abs(p.x - lastPt.x) + Math.abs(p.y - lastPt.y);
    tgt.x = cam.x; tgt.y = cam.y; tgt.w = cam.w;
    apply();
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false; svg.classList.remove('drag');
    try { svg.releasePointerCapture(e.pointerId); } catch (_) {}
  }
  svg.addEventListener('pointerup', endDrag);
  svg.addEventListener('pointercancel', endDrag);

  // ── interaction ──
  function pick(sec) { section = sec; focusOn(); render(); }

  function toggleBattery() {
    S.bat = !S.bat;
    if (!S.bat) { S.sw1 = S.sw2 = S.sw3 = S.sw4 = false; t2 = 0; vc = 0; }
    pick(0);
  }
  battery.addEventListener('click', toggleBattery);
  battery.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleBattery(); }
  });

  switches.forEach(function (sw) {
    function go() {
      if (!S.bat) { pick(0); return; }
      S[sw.id] = !S[sw.id];
      if (sw.id === 'sw2') { t2 = 0; vc = 0; }
      pick(+sw.dataset.sec);
    }
    sw.addEventListener('click', go);
    sw.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });

  parts.forEach(function (p) {
    if (p === battery) return;
    p.addEventListener('click', function () { if (moved < 6) pick(+p.dataset.sec); });
  });

  if (pot) pot.addEventListener('input', function () { moveWiper(); render(); });
  $('fit').addEventListener('click', fit);
  $('reset').addEventListener('click', function () {
    S = { bat: false, sw1: false, sw2: false, sw3: false, sw4: false };
    t2 = 0; vc = 0; section = 0; focusOn(); render();
  });
  $('home').addEventListener('click', function (e) { e.preventDefault(); pick(0); });
  window.addEventListener('resize', function () { if (!manual) focusOn(); });

  moveWiper();
  focusOn();
  render();
  requestAnimationFrame(frame);
})();
