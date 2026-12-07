(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var NS = 'http://www.w3.org/2000/svg';
  var svg = $('sheet'), wiresG = $('wires'), hotG = $('hot'), flowG = $('flow');
  if (!svg || !wiresG) return;

  var sheets = [].slice.call(document.querySelectorAll('.sh'));
  var parts = [].slice.call(document.querySelectorAll('.part'));
  var gnds = [].slice.call(document.querySelectorAll('.gnd'));
  var switches = [].slice.call(document.querySelectorAll('.sw'));
  var railGrps = [].slice.call(document.querySelectorAll('.rl-grp[data-br]'));
  var battery = $('battery'), pot = $('pot'), iron = $('iron'), rubber = $('rubber');

  var VW = 2000, VH = 1200, ASPECT = VW / VH;
  var V = 24;
  var RPAR = 1 / (1 / 10000 + 1 / 10000);   // 5k0
  var R4 = 2000, R6 = 2000, C1 = 470e-6;
  var RPOT = 10000, RF = 20000, RG = 10000;
  var R3 = 330, VF = 2.0;
  var GAIN = 1 + RF / RG;
  var VSAT = V - 2;
  var TAU = (R4 * R6 / (R4 + R6)) * C1;      // 0.47 s
  var VC_FINAL = V * R6 / (R4 + R6);         // 12 V

  var S = { bat: false, sw1: false, sw2: false, sw3: false, sw4: false };
  var section = 0, vc = 0, t2 = 0, last = 0;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)');
  var narrow = matchMedia('(max-width:860px)');

  var FOCUS = [
    { x: 420,  y: 620, w: 1150 },
    { x: 700,  y: 620, w: 1150 },
    { x: 1060, y: 620, w: 1200 },
    { x: 1440, y: 620, w: 1400 },
    { x: 1850, y: 620, w: 1150 }
  ];
  var WIDE = { x: 1000, y: 640, w: 2250 };

  // ── hot + electron layers ──
  var hot = [], flow = [];
  [].slice.call(wiresG.querySelectorAll('.w')).forEach(function (w) {
    var net = w.getAttribute('data-net');
    var h = w.cloneNode(false); h.setAttribute('class', 'hw'); h.dataset.net = net;
    hotG.appendChild(h); hot.push(h);
    if (!w.classList.contains('nf')) {
      var f = w.cloneNode(false); f.setAttribute('class', 'fl'); f.dataset.net = net;
      flowG.appendChild(f); flow.push(f);
    }
  });

  // ── circuit ──
  function potFrac() { return pot ? pot.value / 100 : 0.22; }
  function vin() { return V * potFrac(); }
  function vout() { return Math.min(vin() * GAIN, VSAT); }
  function clipped() { return vin() * GAIN > VSAT + 0.001; }

  function iBranch(n) {
    if (!S.bat) return 0;
    if (n === 1) return S.sw1 ? V / RPAR : 0;
    if (n === 2) return S.sw2 ? V / (R4 + R6) : 0;   // steady; C1 only shifts the start
    if (n === 3) return S.sw3 ? V / RPOT + vout() / (RF + RG) : 0;
    if (n === 4) return S.sw4 ? (V - VF) / R3 : 0;
    return 0;
  }
  function total() { return iBranch(1) + iBranch(2) + iBranch(3) + iBranch(4); }

  function netOn(net) {
    if (!S.bat) return false;
    if (net === 'bat' || net.indexOf('bus') === 0) return true;
    if (net.indexOf('b1') === 0) return S.sw1;
    if (net.indexOf('b2') === 0) return S.sw2;
    if (net.indexOf('b3') === 0) return S.sw3;
    if (net.indexOf('b4') === 0) return S.sw4;
    return false;
  }
  function netCarries(net) {
    if (!netOn(net)) return false;
    switch (net) {
      case 'bat': case 'bus0': return total() > 0;
      case 'bus1': return iBranch(2) + iBranch(3) + iBranch(4) > 0;
      case 'bus2': return iBranch(3) + iBranch(4) > 0;
      case 'bus3': return iBranch(4) > 0;
      case 'b2c': return false;          // a charged cap passes no DC
      case 'b3w': return false;          // op-amp input draws ~nothing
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
      sw.setAttribute('aria-checked', S[sw.id] ? 'true' : 'false');
    });
    railGrps.forEach(function (g) { g.classList.toggle('live', !!on[+g.dataset.br]); });

    $('pwr').textContent = S.bat ? '● BUS LIVE · 24 V' : '● BUS DEAD';
    $('pwr').classList.toggle('live', S.bat);
    $('iBus').textContent = (S.bat ? V : 0).toFixed(1) + ' V';
    $('iLoad').textContent = fmtA(total());

    $('i1l').textContent = on[1] ? fmtA(iBranch(1) / 2) : '—';
    $('i1i').textContent = on[1] ? fmtA(iBranch(1)) : '—';
    $('i2i').textContent = on[2] ? fmtA(iBranch(2)) : '—';
    $('i2v').textContent = vc.toFixed(1) + ' V';
    $('i2bar').style.width = Math.min(100, (vc / VC_FINAL) * 100).toFixed(1) + '%';
    $('i3in').textContent = on[3] ? vin().toFixed(2) + ' V' : '—';
    $('i3out').textContent = on[3] ? vout().toFixed(2) + ' V' : '—';
    $('i3g').textContent = '×' + GAIN.toFixed(1);
    $('i3clip').hidden = !(on[3] && clipped());
    $('i4i').textContent = on[4] ? fmtA(iBranch(4)) : '—';
    $('i4r').textContent = on[4] ? (V - VF).toFixed(1) + ' V' : '—';

    sheets.forEach(function (s) { s.classList.toggle('on', +s.dataset.sec === section); });
    [].slice.call(document.querySelectorAll('.jump button')).forEach(function (b) {
      b.classList.toggle('on', +b.dataset.go === section);
    });
    arm();
  }

  function arm() {
    switches.forEach(function (s) { s.classList.remove('armed'); });
    var cue = $('cue');
    if (!S.bat) {
      if (cue) cue.innerHTML = 'Drag a wire across the gap at <b>V1</b> to solder the joint and energize the bus.';
      return;
    }
    var order = ['sw1', 'sw2', 'sw3', 'sw4'];
    for (var i = 0; i < order.length; i++) {
      if (!S[order[i]]) { $(order[i]).classList.add('armed'); break; }
    }
    if (cue) cue.textContent = 'Bus live at 24 V. Close a branch switch, or use the menu above.';
  }

  // ── pot wiper ──
  function moveWiper() {
    var y = Math.round(536 + (1 - potFrac()) * 140);
    var w = $('wiper'), a = $('warr');
    if (w) w.setAttribute('d', 'M1292 ' + y + ' H1350 V600 H1460');
    if (a) a.setAttribute('d', 'M1316 ' + y + ' L1292 ' + (y - 12) + ' L1292 ' + (y + 12) + ' Z');
    var hw = hotG.querySelector('[data-net="b3w"]');
    if (hw && w) hw.setAttribute('d', w.getAttribute('d'));
  }

  // ── camera ──
  var cam = { x: WIDE.x, y: WIDE.y, w: WIDE.w };
  var tgt = { x: WIDE.x, y: WIDE.y, w: WIDE.w };
  var manual = false;

  function focusOn() {
    manual = false;
    var f = S.bat ? FOCUS[section] : WIDE;
    // leave room for the sheet on the left and the rail on the right
    tgt.x = narrow.matches ? f.x : f.x + f.w * 0.26;
    tgt.y = narrow.matches ? f.y - 220 : f.y;
    tgt.w = narrow.matches ? Math.min(VW * 1.5, f.w * 1.9) : f.w * 1.45;
  }
  function fit() { manual = false; tgt.x = WIDE.x; tgt.y = WIDE.y; tgt.w = narrow.matches ? VW * 1.4 : WIDE.w; }
  function apply() {
    var h = cam.w / ASPECT;
    svg.setAttribute('viewBox', (cam.x - cam.w / 2).toFixed(1) + ' ' + (cam.y - h / 2).toFixed(1) +
      ' ' + cam.w.toFixed(1) + ' ' + h.toFixed(1));
  }

  function frame(ts) {
    if (!last) last = ts;
    var dt = Math.min(0.1, (ts - last) / 1000); last = ts;
    if (S.bat && S.sw2 && vc < VC_FINAL - 0.01) {
      t2 += dt;
      vc = VC_FINAL * (1 - Math.exp(-t2 / TAU));
      $('i2v').textContent = vc.toFixed(1) + ' V';
      $('i2bar').style.width = Math.min(100, (vc / VC_FINAL) * 100).toFixed(1) + '%';
    }
    if (!manual) {
      var k = reduce.matches ? 1 : 0.09;
      cam.x += (tgt.x - cam.x) * k; cam.y += (tgt.y - cam.y) * k; cam.w += (tgt.w - cam.w) * k;
    }
    apply();
    requestAnimationFrame(frame);
  }

  // ── pointer helpers ──
  function toUser(ev) {
    var r = svg.getBoundingClientRect(), h = cam.w / ASPECT;
    var scale = Math.min(r.width / cam.w, r.height / h);
    var dw = cam.w * scale, dh = h * scale;
    var ox = r.left + (r.width - dw) / 2, oy = r.top + (r.height - dh) / 2;
    return { x: (cam.x - cam.w / 2) + (ev.clientX - ox) / scale,
             y: (cam.y - h / 2) + (ev.clientY - oy) / scale };
  }

  // ── soldering the joint ──
  var TA = { x: 180, y: 380 }, TB = { x: 180, y: 440 };
  var soldering = false, fromT = null;

  function nearTerm(p) {
    if (Math.hypot(p.x - TA.x, p.y - TA.y) < 54) return TA;
    if (Math.hypot(p.x - TB.x, p.y - TB.y) < 54) return TB;
    return null;
  }

  function sparkle() {
    var g = $('sparks');
    g.innerHTML = '';
    for (var i = 0; i < 14; i++) {
      var c = document.createElementNS(NS, 'circle');
      var ang = Math.random() * Math.PI * 2, d = 26 + Math.random() * 48;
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

  function solderDone() {
    if (S.bat) return;
    S.bat = true;
    sparkle();
    section = 0;
    focusOn(); render();
  }

  svg.addEventListener('pointermove', function (e) {
    if (S.bat) { iron.classList.remove('on'); svg.classList.remove('solder'); return; }
    var p = toUser(e);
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
  });

  // ── pan / zoom / drag-to-solder ──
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
    if (!dragging) return;
    manual = true;
    var p = toUser(e);
    cam.x -= (p.x - lastPt.x); cam.y -= (p.y - lastPt.y);
    moved += Math.abs(p.x - lastPt.x) + Math.abs(p.y - lastPt.y);
    tgt.x = cam.x; tgt.y = cam.y; tgt.w = cam.w;
    apply();
  });

  function up(e) {
    if (soldering) {
      var p = toUser(e), t = nearTerm(p);
      if (t && fromT && t !== fromT) solderDone();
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
    var nw = Math.max(280, Math.min(5200, cam.w * f));
    cam.x = p.x - (p.x - cam.x) * (nw / cam.w);
    cam.y = p.y - (p.y - cam.y) * (nw / cam.w);
    cam.w = nw; tgt.x = cam.x; tgt.y = cam.y; tgt.w = cam.w;
    apply();
  }, { passive: false });

  // ── sections ──
  function go(sec) {
    section = Math.max(0, Math.min(4, sec));
    var sh = sheets[section];
    if (sh) { sh.classList.remove('min'); sh.querySelector('.sh-body').scrollTop = 0; }
    focusOn(); render();
  }

  switches.forEach(function (sw) {
    function act() {
      if (!S.bat) { go(0); return; }
      S[sw.id] = !S[sw.id];
      if (sw.id === 'sw2' && S.sw2) { t2 = 0; vc = 0; }
      go(+sw.dataset.sec);
    }
    sw.addEventListener('click', act);
    sw.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); }
    });
  });

  parts.forEach(function (p) {
    if (p === battery) return;
    p.addEventListener('click', function () { if (moved < 6) go(+p.dataset.sec); });
  });

  // Scroll to the end of a sheet, then one more nudge moves you on.
  sheets.forEach(function (sh) {
    var body = sh.querySelector('.sh-body');
    var foot = sh.querySelector('.sh-foot');
    var atEnd = false;
    if (!body) return;
    body.addEventListener('scroll', function () {
      atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 6;
      if (foot) foot.classList.toggle('ready', atEnd);
    });
    body.addEventListener('wheel', function (e) {
      if (e.deltaY <= 0) return;
      var end = body.scrollTop + body.clientHeight >= body.scrollHeight - 6;
      if (end && atEnd && section < 4) {
        e.preventDefault();
        var next = section + 1;
        var id = 'sw' + next;
        if (S.bat && $(id) && !S[id]) { S[id] = true; if (id === 'sw2') { t2 = 0; vc = 0; } }
        go(next);
      }
    }, { passive: false });
    sh.querySelector('.sh-bar').addEventListener('click', function (e) {
      if (e.target.closest('.sh-min')) return;
      sh.classList.toggle('min');
    });
    sh.querySelector('.sh-min').addEventListener('click', function (e) {
      e.stopPropagation(); sh.classList.toggle('min');
    });
  });

  [].slice.call(document.querySelectorAll('.jump button')).forEach(function (b) {
    b.addEventListener('click', function () {
      var n = +b.dataset.go, id = 'sw' + n;
      if (S.bat && !S[id]) { S[id] = true; if (id === 'sw2') { t2 = 0; vc = 0; } }
      go(S.bat ? n : 0);
    });
  });

  if (pot) pot.addEventListener('input', function () { moveWiper(); render(); });
  $('fit').addEventListener('click', fit);
  $('reset').addEventListener('click', function () {
    S = { bat: false, sw1: false, sw2: false, sw3: false, sw4: false };
    t2 = 0; vc = 0; go(0);
  });
  $('home').addEventListener('click', function (e) { e.preventDefault(); go(0); });
  $('railToggle').addEventListener('click', function () {
    $('rail').classList.toggle('hid');
    $('railToggle').classList.toggle('out');
  });
  window.addEventListener('resize', function () { if (!manual) focusOn(); });

  moveWiper(); focusOn(); render(); requestAnimationFrame(frame);
})();
