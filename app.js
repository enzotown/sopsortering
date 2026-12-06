/* Sopsortering — sortera efter material med Kotten
 * Kotten har varit i staden och handlat. En sak i taget står på bänken och
 * barnet drar den till rätt tunna: papper, plast eller mat. Sex saker, sedan
 * fri lek med alla nio. Tränar materialkunskap och ordförråd.
 * Ingen förlust, inga minuspoäng.
 */
(function () {
  'use strict';

  var cv = document.getElementById('c');
  var ctx = cv.getContext('2d');
  var errs = [];
  window.__errs = errs;

  /* Skolappar's snippet (index.html): the six things are a round, for a teacher's class mode */
  const report = (name, value) => window.skolappar?.event(name, value);
  var forstaRatt = 0;   // things put in the right bin at the first try this round

  var COL = {
    sky1: '#dcecf7', sky2: '#f8f1df',
    grass: '#a9cf8f', grassD: '#8bb972', grassL: '#c5e0ab',
    wood: '#dcab6c', woodD: '#a86f2f', woodL: '#f0cf9f', woodDD: '#84521e',
    cream: '#fffaf3', ink: '#4a3f39', muted: '#8a7a6d',
    card: '#fffdf7', cardEdge: '#e6d4ba',
    star: '#f7c948', starD: '#dfa616',
    mint: '#4fae94', mintD: '#3d8b76',
    coral: '#e98061', coralD: '#c9654a',
    leaf: '#5aa04a', leafD: '#3f7c34',
    metal: '#b8c4cc', metalD: '#8d9aa4'
  };

  /* tunnorna, i den ordning de står */
  var SLAG = [
    { id: 'papper', namn: 'PAPPER', farg: '#5b8fc9', mork: '#3d6ea6', ljus: '#89b3e0' },
    { id: 'plast', namn: 'PLAST', farg: '#efbe4a', mork: '#c7942a', ljus: '#f7d989' },
    { id: 'mat', namn: 'MAT', farg: '#6aa84f', mork: '#4a7f36', ljus: '#98c47f' }
  ];

  var SAKER = [
    { typ: 'mjolk', slag: 'papper', mening: 'Mjölkkartongen! Var hör den hemma?' },
    { typ: 'tidning', slag: 'papper', mening: 'Tidningen! Var hör den hemma?' },
    { typ: 'agg', slag: 'papper', mening: 'Äggkartongen! Var hör den hemma?' },
    { typ: 'flaska', slag: 'plast', mening: 'Flaskan! Var hör den hemma?' },
    { typ: 'pase', slag: 'plast', mening: 'Plastpåsen! Var hör den hemma?' },
    { typ: 'yoghurt', slag: 'plast', mening: 'Yoghurtburken! Var hör den hemma?' },
    { typ: 'banan', slag: 'mat', mening: 'Bananskalet! Var hör det hemma?' },
    { typ: 'apple', slag: 'mat', mening: 'Äppelskrutten! Var hör den hemma?' },
    { typ: 'brod', slag: 'mat', mening: 'Brödskivan! Var hör den hemma?' }
  ];

  var W = 0, H = 0, DPR = 1;
  var L = { bins: [] };
  var now = 0;

  var G = {
    fas: 'intro',            // intro | spel | fest
    rond: 0, stjarnor: 0,
    deck: [],
    item: null,              // {typ, slag, x, y, s}
    hem: { x: 0, y: 0 },
    drag: null,              // {typ, slag, x, y, s, hem}
    oppen: [0, 0, 0],
    skak: [0, 0, 0],
    forsok: 0, hint: false,
    flyg: null,              // {typ, x0,y0,s0, x1,y1,s1, t, dur}
    fest: [], festKlar: false, festAntal: [0, 0, 0], festFel: 0,
    pause: 0, nasta: null,
    lock: false,
    gnistor: [],
    mening: ''
  };

  /* ---------- ljud ---------- */
  var AC = null;
  function ac() {
    if (!AC) {
      var A = window.AudioContext || window.webkitAudioContext;
      if (A) AC = new A();
    }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(f, dur, vol, type, slide) {
    var a = ac();
    if (!a) return;
    var o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, a.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), a.currentTime + dur);
    g.gain.setValueAtTime(0, a.currentTime);
    g.gain.linearRampToValueAtTime(vol == null ? 0.14 : vol, a.currentTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, a.currentTime + dur);
    o.connect(g).connect(a.destination);
    o.start();
    o.stop(a.currentTime + dur + 0.02);
  }
  function pling() { tone(880, 0.14, 0.12, 'sine'); setTimeout(function () { tone(1320, 0.22, 0.10, 'sine'); }, 90); }
  function nej() { tone(300, 0.18, 0.10, 'triangle', 220); }
  function dunk() { tone(150, 0.20, 0.09, 'sine', 80); }
  function knarr() { tone(420, 0.10, 0.05, 'sawtooth', 300); }
  function fanfar() {
    [523, 659, 784, 1047].forEach(function (f, i) {
      setTimeout(function () { tone(f, 0.24, 0.11, 'triangle'); }, i * 130);
    });
  }

  function say(text, nu) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!text) return;
  if (window.__rost && window.__rost(text)) return;
}

  /* ---------- layout ---------- */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function layout() {
    W = Math.max(300, innerWidth);
    H = Math.max(320, innerHeight);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';

    var topBar = Math.max(84, H * 0.14);
    var bottomPad = clamp(H * 0.035, 10, 30);
    var binH = clamp(H * 0.36, 116, 252);
    var binTop = H - bottomPad - binH;
    var margin = clamp(W * 0.035, 8, 40);
    var gap = clamp(W * 0.022, 8, 26);
    var binW = Math.min((W - margin * 2 - gap * 2) / 3, 250);
    var x0 = (W - (binW * 3 + gap * 2)) / 2;

    var bins = [];
    for (var i = 0; i < 3; i++) {
      bins.push({ x: x0 + i * (binW + gap), y: binTop, w: binW, h: binH });
    }

    var stageTop = topBar + 6;
    var stageH = Math.max(80, binTop - stageTop);
    var hillTop = stageTop + stageH * 0.50;
    var itemS = clamp(Math.min(stageH * 0.55, W * 0.28, (hillTop - topBar - 30) / 0.92), 58, 210);

    L = {
      topBar: topBar, binTop: binTop, binH: binH, bins: bins,
      stageTop: stageTop, stageH: stageH,
      hillTop: hillTop,
      itemX: W / 2, itemY: hillTop, itemS: itemS,
      hillW: Math.min(W * 0.42, itemS * 2.1),
      kw: clamp(binW * 0.46, 55, 115),
      kx: bins[2].x + bins[2].w * 0.5,
      ky: binTop - binH * 0.13,
      starR: clamp(Math.min(W, H) * 0.017, 7.5, 13)
    };
    /* högtalaren: uppläsningen kan höras igen (till vänster om stjärnorna) */
    var spkR = clamp(topBar * 0.30, 14, 22);
    L.spk = { x: W - 14 - L.starR - 5 * (L.starR * 2.5) - spkR * 2.0, y: topBar * 0.52, r: spkR };
    if (G.fas === 'spel' || G.fas === 'fest') {
      placeraItem();
    }
  }

  /* hur långt ner i 100-rutan en sak når – så att alla saker vilar på samma mark */
  var BOTTEN = { mjolk: 40, tidning: 33, agg: 24, flaska: 42, pase: 42, yoghurt: 40, banan: 35, apple: 40, brod: 29 };

  function sakY(typ, s, basY) {
    return basY - (BOTTEN[typ] || 40) * s / 100;
  }

  function placeraItem() {
    if (!G.item) return;
    G.hem = { x: L.itemX, y: L.itemY };
    if (G.drag) return;
    G.item.x = G.hem.x;
    G.item.y = sakY(G.item.typ, L.itemS, L.itemY);
    G.item.s = L.itemS;
  }

  /* ---------- spelgång ---------- */
  function byggDeck() {
    var out = [];
    SLAG.forEach(function (s) {
      var pool = shuffle(SAKER.filter(function (k) { return k.slag === s.id; }));
      out.push(pool[0], pool[1]);
    });
    return shuffle(out);
  }

  function startSpel() {
    G.fas = 'spel';
    G.rond = 0;
    G.stjarnor = 0;
    G.forsok = 0; G.hint = false;
    G.drag = null; G.flyg = null;
    G.oppen = [0, 0, 0]; G.skak = [0, 0, 0];
    G.pause = 0; G.nasta = null; G.lock = false;
    G.fest = []; G.festKlar = false; G.festAntal = [0, 0, 0]; G.festFel = 0;
    G.deck = byggDeck();
    forstaRatt = 0;
    report('round_start');
    layout();
    nastaSak();
  }

  function nastaSak() {
    G.rond++;
    if (G.rond > G.deck.length) { tillFest(); return; }
    var sak = G.deck[G.rond - 1];
    G.item = { typ: sak.typ, slag: sak.slag, x: L.itemX, y: sakY(sak.typ, L.itemS, L.itemY), s: L.itemS };
    G.hem = { x: L.itemX, y: L.itemY };
    G.forsok = 0; G.hint = false; G.lock = false;
    G.mening = sak.mening;
    say(sak.mening, true);
  }

  function tillFest() {
    report('round_done', Math.round(100 * forstaRatt / G.deck.length));
    G.fas = 'fest';
    G.festKlar = false;
    G.item = null; G.drag = null; G.flyg = null;
    G.oppen = [0, 0, 0]; G.skak = [0, 0, 0];
    G.lock = false; G.hint = false; G.forsok = 0;
    G.festFel = 0; G.festAntal = [0, 0, 0];
    G.fest = shuffle(SAKER.slice());
    say('Sex saker sorterade! Nu är det fest!', true);
    fanfar();
    wait(1.4, nastaFest);
  }

  function nastaFest() {
    if (!G.fest.length) { festKlar(); return; }
    var sak = G.fest.shift();
    G.item = { typ: sak.typ, slag: sak.slag, x: L.itemX, y: sakY(sak.typ, L.itemS, L.itemY), s: L.itemS };
    G.hint = false; G.forsok = 0; G.lock = false;
    G.mening = sak.mening;
    say(sak.mening, true);
  }

  function slagIdx(id) {
    for (var i = 0; i < SLAG.length; i++) if (SLAG[i].id === id) return i;
    return 0;
  }

  function wait(sec, fn) { G.pause = sec; G.nasta = fn; }

  function answer(binIdx, sak) {
    if (G.lock || !sak) return;
    var ratt = slagIdx(sak.slag);
    if (binIdx === ratt) {
      G.lock = true;
      G.oppen[binIdx] = 1;
      if (G.fas === 'spel' && G.forsok === 0) forstaRatt++;
      G.forsok = 0; G.hint = false;
      pling();
      say('Rätt! I ' + (binIdx === 0 ? 'papperstunnan' : binIdx === 1 ? 'plasttunnan' : 'mattunnan'), true);
      var b = L.bins[binIdx];
      G.flyg = {
        typ: sak.typ, x0: sak.x, y0: sak.y, s0: sak.s,
        x1: b.x + b.w / 2, y1: b.y + b.h * 0.44, s1: sak.s * 0.32,
        t: 0, dur: 0.5, fest: sak
      };
      for (var i = 0; i < 8; i++) {
        G.gnistor.push({
          x: b.x + b.w / 2 + (Math.random() - 0.5) * b.w * 0.7,
          y: b.y + 4, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 160,
          liv: 0.7, col: SLAG[binIdx].ljus
        });
      }
      if (G.fas === 'spel') {
        G.stjarnor++;
        sak.done = true;
        G.item = null;
        wait(0.95, function () {
          if (G.rond >= G.deck.length) tillFest();
          else nastaSak();
        });
      } else {
        G.festAntal[binIdx]++;
        G.item = null;
        wait(0.7, function () {
          G.lock = false;
          nastaFest();
        });
      }
    } else {
      G.skak[binIdx] = 1;
      nej();
      sak.x = L.itemX; sak.y = sakY(sak.typ, L.itemS, L.itemY); sak.s = L.itemS;
      G.forsok++;
      report('hint');
      if (G.forsok >= 2) {
        G.hint = true;
        say('Titta, den ska dit!', true);
      } else {
        say('Oj! Titta på märket.', true);
      }
    }
  }

  function festKlar() {
    G.festKlar = true;
    fanfar();
    say('Allt sorterat! Bra jobbat!', true);
    for (var i = 0; i < 40; i++) {
      G.gnistor.push({
        x: W / 2 + (Math.random() - 0.5) * W * 0.7,
        y: H * 0.32 + Math.random() * H * 0.2,
        vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 320,
        liv: 1.4, col: [COL.star, COL.mint, COL.coral, '#7fb2e5'][i % 4]
      });
    }
  }

  /* ---------- pek ---------- */
  function pos(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function traffBin(p) {
    for (var i = 0; i < L.bins.length; i++) {
      var b = L.bins[i];
      if (p.x > b.x - 8 && p.x < b.x + b.w + 8 &&
          p.y > b.y - b.h * 0.26 && p.y < b.y + b.h + 10) return i;
    }
    return -1;
  }

  function traffSak(p, sak) {
    if (!sak) return false;
    var dx = p.x - sak.x, dy = p.y - sak.y;
    return Math.abs(dx) < sak.s * 0.72 && Math.abs(dy) < sak.s * 0.72;
  }

  function inneI(p, c) {
    if (!c) return false;
    var dx = p.x - c.x, dy = p.y - c.y;
    return dx * dx + dy * dy < c.r * c.r * 1.15;
  }

  function iSpk(p) {
    if (!L.spk) return false;
    var dx = p.x - L.spk.x, dy = p.y - L.spk.y, r = L.spk.r * 1.35;
    return dx * dx + dy * dy < r * r;
  }

  cv.addEventListener('pointerdown', function (e) {
    ac();
    var p = pos(e);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}

    if (G.fas === 'intro') {
      if (inneI(p, L.starta) || (p.y > L.starta.y - L.starta.r * 1.6 && p.y < H)) startSpel();
      return;
    }
    /* högtalaren: hör instruktionen igen */
    if (iSpk(p)) { say(G.mening || '', true); return; }
    if (G.fas === 'fest' && G.festKlar) {
      if (inneI(p, L.igen)) { startSpel(); return; }
    }

    if (G.drag) return;
    if (G.pause > 0 || G.flyg) return;

    if (G.fas === 'spel' || G.fas === 'fest') {
          if (G.item && traffSak(p, G.item)) {
            G.drag = { typ: G.item.typ, slag: G.item.slag, x: p.x, y: p.y, s: G.item.s, sak: G.item, ox: G.item.x - p.x, oy: G.item.y - p.y };
            G.item = null;
            knarr();
            return;
          }
          var bi = traffBin(p);
          if (bi >= 0 && G.item) { answer(bi, G.item); return; }
        }
      });

  cv.addEventListener('pointermove', function (e) {
    if (!G.drag) return;
    var p = pos(e);
    G.drag.x = p.x + G.drag.ox;
    G.drag.y = p.y + G.drag.oy;
    G.drag.moved = true;
  });

  function slapp(e) {
    if (!G.drag) return;
    var p = pos(e);
    var d = G.drag;
    G.drag = null;
    var bi = traffBin(p);
    var sak = d.sak;
    if (bi >= 0) {
      sak.x = d.x; sak.y = d.y; sak.s = d.s;
      G.item = sak;   /* rätt svar nollar den själv */
      answer(bi, sak);
    } else {
      G.item = sak;
      sak.x = L.itemX; sak.y = sakY(sak.typ, L.itemS, L.itemY); sak.s = L.itemS;
    }
  }
  cv.addEventListener('pointerup', slapp);
  cv.addEventListener('pointercancel', function (e) {
    if (G.drag) {
      var d = G.drag; G.drag = null;
      G.item = d.sak; d.sak.x = L.itemX; d.sak.y = sakY(d.sak.typ, L.itemS, L.itemY); d.sak.s = L.itemS;
    }
  });

  window.addEventListener('resize', function () { layout(); });
  window.addEventListener('orientationchange', function () { setTimeout(layout, 120); });

  /* ---------- ritning ---------- */
  function rr(x, y, w, h, r, fill) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function circ(x, y, r, fill) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  function text(str, x, y, size, col, weight, align) {
    ctx.font = (weight || 800) + ' ' + size + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = col || COL.ink;
    ctx.fillText(str, x, y);
  }
  function textFit(str, x, y, maxW, size, col, weight) {
    var s = size;
    do {
      ctx.font = (weight || 800) + ' ' + s + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
      if (ctx.measureText(str).width <= maxW || s <= 10) break;
      s -= 1;
    } while (s > 10);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = col || COL.ink;
    ctx.fillText(str, x, y);
  }

  function drawBg(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, COL.sky1);
    g.addColorStop(1, COL.sky2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* moln */
    ctx.save();
    ctx.globalAlpha = 0.7;
    for (var i = 0; i < 3; i++) {
      var cx = ((t * 8 + i * 380) % (W + 220)) - 110;
      var cy = L.topBar * (0.55 + 0.22 * i);
      circ(cx, cy, 20, '#ffffff');
      circ(cx + 24, cy - 8, 26, '#ffffff');
      circ(cx + 52, cy, 18, '#ffffff');
    }
    ctx.restore();

    /* staden vid horisonten */
    ctx.save();
    ctx.globalAlpha = 0.30;
    ctx.fillStyle = '#7f9bb2';
    var hy = L.binTop - 12;
    for (var h = 0; h < 6; h++) {
      var bw = W * (0.08 + (h % 3) * 0.02);
      var bh = H * (0.06 + (h % 2) * 0.035);
      var bx = W * (0.04 + h * 0.165);
      if (h === 3) { // kyrktorn
        ctx.fillRect(bx, hy - bh * 1.5, bw * 0.6, bh * 1.5);
        ctx.beginPath();
        ctx.moveTo(bx - 4, hy - bh * 1.5);
        ctx.lineTo(bx + bw * 0.3, hy - bh * 2.1);
        ctx.lineTo(bx + bw * 0.6 + 4, hy - bh * 1.5);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillRect(bx, hy - bh, bw, bh);
      }
    }
    ctx.restore();

    /* gräs */
    ctx.fillStyle = COL.grassD;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.78);
    ctx.quadraticCurveTo(W * 0.25, H * 0.72, W * 0.5, H * 0.79);
    ctx.quadraticCurveTo(W * 0.78, H * 0.86, W, H * 0.77);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COL.grass;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.86);
    ctx.quadraticCurveTo(W * 0.3, H * 0.80, W * 0.62, H * 0.87);
    ctx.quadraticCurveTo(W * 0.85, H * 0.92, W, H * 0.86);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();

    var ts = clamp(Math.min(W, H) * 0.05, 16, 34);
    trad(ts * 0.8, L.binTop - 2, ts, t);
    trad(W - ts * 0.8, L.binTop + 4, ts * 1.1, t + 1.7);
  }

  function trad(x, y, s, t) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = COL.woodDD;
    ctx.fillRect(x - s * 0.08, y - s * 0.8, s * 0.16, s * 0.8);
    ctx.fillStyle = COL.leafD;
    circ(x, y - s * 0.95, s * 0.46, COL.leafD);
    ctx.fillStyle = COL.leaf;
    circ(x - s * 0.22, y - s * 1.05, s * 0.3, COL.leaf);
    circ(x + s * 0.24, y - s * 1.07, s * 0.27, COL.leaf);
    ctx.restore();
  }

  function drawMound() {
      var baseY = L.binTop + 6;
      var topY = L.itemY;
      var w = L.hillW;
      ctx.save();
      ctx.fillStyle = COL.grassD;
      ctx.beginPath();
      ctx.moveTo(L.itemX - w, baseY);
      ctx.quadraticCurveTo(L.itemX - w * 0.55, topY - (baseY - topY) * 0.22, L.itemX, topY);
      ctx.quadraticCurveTo(L.itemX + w * 0.55, topY - (baseY - topY) * 0.22, L.itemX + w, baseY);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = COL.grass;
      ctx.beginPath();
      ctx.moveTo(L.itemX - w * 0.92, baseY);
      ctx.quadraticCurveTo(L.itemX - w * 0.50, topY + 6, L.itemX, topY + 4);
      ctx.quadraticCurveTo(L.itemX + w * 0.50, topY + 6, L.itemX + w * 0.92, baseY);
      ctx.closePath(); ctx.fill();
      /* grästuvor på kullen */
      ctx.strokeStyle = COL.grassL; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (var i = 0; i < 5; i++) {
        var gx = L.itemX + (i - 2) * w * 0.30;
        var gy = topY + 14 + Math.abs(i - 2) * 9;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx - 4, gy - 9);
        ctx.moveTo(gx, gy); ctx.lineTo(gx + 1, gy - 12);
        ctx.moveTo(gx, gy); ctx.lineTo(gx + 6, gy - 8);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* mjuk skugga under en sak som vilar på kullen */
    function drawSakSkugga(x, y, s) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#3f3a34';
      ctx.beginPath();
      ctx.ellipse(x, y + 3, s * 0.30, s * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

  /* sakerna ritas i en 100x100-ruta kring (cx,cy) */
  function drawSak(typ, cx, cy, s, glod) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s / 100, s / 100);

    if (typ === 'mjolk') {
      ctx.fillStyle = '#f7f4ea';
      ctx.beginPath();
      ctx.moveTo(-26, 40); ctx.lineTo(-26, -22); ctx.lineTo(0, -46);
      ctx.lineTo(26, -22); ctx.lineTo(26, 40); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d9d3c2'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#4f7fc0';
      ctx.beginPath();
      ctx.moveTo(-26, -22); ctx.lineTo(0, -46); ctx.lineTo(26, -22);
      ctx.lineTo(26, -10); ctx.lineTo(-26, -10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2f5e9e';
      rr(-24, 6, 48, 16, 3, '#2f5e9e');
      ctx.fillStyle = '#fff';
      text('MJÖLK', 0, 15, 13, '#fff', 800, 'center');
      ctx.fillStyle = '#9fc46a';
      circ(0, -1, 6, '#9fc46a');
    } else if (typ === 'tidning') {
      ctx.save();
      ctx.rotate(-0.10);
      ctx.fillStyle = '#f3efe4';
      rr(-34, -26, 68, 48, 4, '#f3efe4');
      ctx.strokeStyle = '#cfc7b4'; ctx.lineWidth = 2; rr(-34, -26, 68, 48, 4); ctx.stroke();
      ctx.fillStyle = '#8b969e';
      rr(-28, -20, 40, 9, 2, '#8b969e');
      ctx.fillStyle = '#c2bcae';
      for (var i = 0; i < 5; i++) rr(-28, -5 + i * 6, i === 4 ? 34 : 50, 2.6, 1.3, '#c2bcae');
      ctx.fillStyle = '#e3dccb';
      rr(1, -6, 26, 24, 2, '#e3dccb');
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.5;
      rr(-30, 16, 60, 8, 3, '#ddd5c2');
      ctx.restore();
    } else if (typ === 'agg') {
      ctx.fillStyle = '#d8c9a6';
      rr(-34, -10, 68, 34, 8, '#d8c9a6');
      ctx.fillStyle = '#c2b18b';
      rr(-34, 12, 68, 12, 6, '#c2b18b');
      for (var e = 0; e < 3; e++) {
        for (var k = 0; k < 2; k++) {
          var ex = -22 + e * 22, ey = -4 + k * 15;
          circ(ex, ey, 9, '#c0ae86');
          if ((e + k) % 3 === 0) circ(ex, ey - 1, 6, '#fdfbf3');
        }
      }
    } else if (typ === 'flaska') {
      ctx.fillStyle = 'rgba(150,205,235,0.85)';
      rr(-17, -12, 34, 52, 12, 'rgba(150,205,235,0.85)');
      ctx.fillStyle = 'rgba(150,205,235,0.85)';
      rr(-9, -34, 18, 26, 6, 'rgba(150,205,235,0.85)');
      ctx.fillStyle = '#3f8fc4';
      rr(-11, -44, 22, 12, 4, '#3f8fc4');
      ctx.save();
      ctx.globalAlpha = 0.55;
      rr(-11, -8, 6, 40, 3, '#ffffff');
      ctx.restore();
      ctx.fillStyle = '#fffaf0';
      rr(-17, 2, 34, 20, 3, '#fffaf0');
      ctx.fillStyle = '#5b8fc9';
      rr(-9, 7, 18, 4, 2, '#5b8fc9');
      rr(-13, 14, 26, 3, 1.5, '#a9c6e2');
    } else if (typ === 'pase') {
      /* a plastic carrier bag: a see-through light body, two handles with a hole between, folds */
      ctx.fillStyle = 'rgba(226,238,245,0.95)';
      ctx.beginPath();
      ctx.moveTo(-30, -14);
      ctx.lineTo(-30, -46); ctx.lineTo(-16, -46);
      ctx.quadraticCurveTo(-14, -22, 0, -22);
      ctx.quadraticCurveTo(14, -22, 16, -46);
      ctx.lineTo(30, -46); ctx.lineTo(30, -14);
      ctx.lineTo(26, 42); ctx.lineTo(-26, 42);
      ctx.closePath();
      /* the two handle holes, cut out of the bag */
      ctx.moveTo(-26, -40); ctx.lineTo(-26, -26); ctx.lineTo(-20, -26); ctx.lineTo(-20, -40); ctx.closePath();
      ctx.moveTo(20, -40); ctx.lineTo(20, -26); ctx.lineTo(26, -26); ctx.lineTo(26, -40); ctx.closePath();
      ctx.fill('evenodd');
      ctx.strokeStyle = '#8fa9b8'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.save();
      ctx.globalAlpha = 0.7;
      rr(-20, -2, 7, 30, 3.5, '#ffffff');
      ctx.restore();
      ctx.strokeStyle = 'rgba(143,169,184,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(-2, 30); ctx.moveTo(10, -6); ctx.lineTo(12, 22); ctx.stroke();
    } else if (typ === 'yoghurt') {
      ctx.fillStyle = '#fbf8f0';
      ctx.beginPath();
      ctx.moveTo(-24, -22); ctx.lineTo(24, -22); ctx.lineTo(19, 40); ctx.lineTo(-19, 40);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#dcd5c5'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#c8d2d9';
      rr(-27, -32, 54, 12, 5, '#c8d2d9');
      ctx.fillStyle = '#a9b6bf';
      rr(-27, -32, 54, 4, 2, '#a9b6bf');
      ctx.fillStyle = '#e07a5f';
      rr(-24, -6, 48, 18, 3, '#e07a5f');
      ctx.fillStyle = '#fff';
      text('YOGGI', 0, 3, 11, '#fff', 800, 'center');
      ctx.save();
      ctx.globalAlpha = 0.35;
      rr(-16, 18, 7, 14, 3, '#ffffff');
      ctx.restore();
    } else if (typ === 'banan') {
      ctx.save();
      ctx.rotate(0.16);
      ctx.strokeStyle = '#f2cf4e';
      ctx.lineWidth = 15; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-28, -18);
      ctx.quadraticCurveTo(-32, 26, 10, 34);
      ctx.stroke();
      ctx.strokeStyle = '#e0b83b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-22, -12);
      ctx.quadraticCurveTo(-24, 22, 8, 26);
      ctx.stroke();
      ctx.fillStyle = '#7a5a2a';
      circ(-28, -20, 5, '#7a5a2a');
      circ(10, 34, 4, '#7a5a2a');
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-24, -14);
      ctx.quadraticCurveTo(-26, 18, 2, 26);
      ctx.stroke();
      ctx.restore();
    } else if (typ === 'apple') {
      ctx.fillStyle = '#f4e7cf';
      ctx.beginPath();
      ctx.moveTo(-18, -30);
      ctx.quadraticCurveTo(-30, -6, -20, 20);
      ctx.quadraticCurveTo(-10, 40, 0, 26);
      ctx.quadraticCurveTo(10, 40, 20, 20);
      ctx.quadraticCurveTo(30, -6, 18, -30);
      ctx.quadraticCurveTo(6, -22, 0, -26);
      ctx.quadraticCurveTo(-6, -22, -18, -30);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#dfc9a4'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e8d8b8';
      circ(-8, 4, 4, '#8a6b3f');
      circ(8, 4, 4, '#8a6b3f');
      ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(2, -40); ctx.stroke();
      ctx.fillStyle = COL.leaf;
      ctx.beginPath();
      ctx.ellipse(12, -36, 10, 5, -0.5, 0, Math.PI * 2); ctx.fill();
    } else if (typ === 'brod') {
      ctx.fillStyle = '#e0b877';
      rr(-34, -26, 68, 56, 18, '#e0b877');
      ctx.fillStyle = '#d0a35f';
      rr(-34, -26, 68, 56, 18, 'rgba(0,0,0,0)');
      ctx.strokeStyle = '#c08f4b'; ctx.lineWidth = 7; rr(-31, -23, 62, 50, 16); ctx.stroke();
      ctx.fillStyle = '#f0d9a8';
      rr(-25, -17, 50, 38, 12, '#f0d9a8');
      ctx.fillStyle = '#e2c68d';
      circ(-9, -4, 3, '#e2c68d');
      circ(7, 6, 2.5, '#e2c68d');
      circ(-2, 12, 2, '#e2c68d');
    }

    if (glod) {
      ctx.save();
      ctx.strokeStyle = COL.star; ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawKotten(t) {
    if (!window.KOTTEN) return;
    var kw = L.kw;
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#3f3a34';
    ctx.beginPath(); ctx.ellipse(L.kx, L.ky, kw * 0.34, kw * 0.10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    var wave = 0.2 + 0.18 * Math.sin(t * 1.6);
    KOTTEN.drawAtFeet(ctx, L.kx, L.ky, kw, { wave: wave });
  }

  function drawTunna(i, t) {
    var b = L.bins[i], slag = SLAG[i];
    var open = G.oppen[i] || 0;
    var sk = G.skak[i] || 0;
    var dx = 0;
    if (sk > 0) dx = Math.sin(t * 46) * sk * 7;
    var lh = b.h * 0.20;

    ctx.save();
    ctx.translate(b.x + dx, b.y);

    /* skugga */
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#3f3a34';
    ctx.beginPath();
    ctx.ellipse(b.w / 2 + 4, b.h + 6, b.w * 0.50, b.h * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* lock, gångjärn i bakkanten */
    ctx.save();
    ctx.translate(0, 0);
    ctx.rotate(-open * 1.05);
    rr(-3, -lh - 2, b.w + 6, lh + 2, lh * 0.42, slag.mork);
    rr(0, -lh + 1, b.w, lh - 4, lh * 0.34, slag.ljus);
    rr(b.w * 0.34, -lh - 7, b.w * 0.32, 9, 4, slag.mork);
    ctx.restore();

    /* kropp */
    rr(0, 0, b.w, b.h, b.w * 0.09, slag.mork);
    rr(3, 3, b.w - 6, b.h - 8, b.w * 0.08, slag.farg);
    ctx.save();
    ctx.globalAlpha = 0.22;
    rr(b.w * 0.10, b.h * 0.06, b.w * 0.17, b.h * 0.86, b.w * 0.08, '#ffffff');
    ctx.restore();
    /* öppningens kant */
    ctx.save();
    ctx.globalAlpha = 0.55;
    rr(6, 4, b.w - 12, Math.max(5, b.h * 0.05), 4, slag.mork);
    ctx.restore();

    /* märke */
    var ir = Math.min(b.w * 0.22, b.h * 0.20);
    var iy = b.h * 0.36;
    circ(b.w / 2, iy, ir, 'rgba(255,250,243,0.92)');
    drawMarke(slag.id, b.w / 2, iy, ir * 1.45);

    var fs = Math.round(Math.min(b.w * 0.185, b.h * 0.115));
    textFit(slag.namn, b.w / 2, b.h * 0.76, b.w - 16, fs, '#fffaf3', 800);

    /* antal i festen */
    if (G.fas === 'fest') {
      var n = G.festAntal[i] || 0;
      var pr = Math.min(b.w * 0.14, 20);
      circ(b.w - pr - 4, b.h - pr - 2, pr, 'rgba(255,250,243,0.92)');
      text(String(n), b.w - pr - 4, b.h - pr - 2, Math.round(pr * 1.25), COL.ink, 800);
    }

    /* glöd när rätt tunna ska lysa */
    var visa = G.hint && ((G.item && slagIdx(G.item.slag) === i) || (G.drag && slagIdx(G.drag.slag) === i));
    if (visa) {
      var pul = 0.5 + 0.5 * Math.sin(t * 6);
      ctx.save();
      ctx.strokeStyle = 'rgba(247,201,72,' + (0.55 + 0.45 * pul) + ')';
      ctx.lineWidth = 5 + 2 * pul;
      rr(-6, -lh - 8, b.w + 12, b.h + 14, b.w * 0.09, null);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawMarke(id, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s / 100, s / 100);
    if (id === 'papper') {
      ctx.fillStyle = '#c9d8e8';
      rr(-26, -30, 46, 60, 4, '#c9d8e8');
      ctx.fillStyle = '#ffffff';
      rr(-24, -28, 44, 56, 3, '#ffffff');
      ctx.fillStyle = '#8ba9c6';
      for (var i = 0; i < 5; i++) rr(-17, -18 + i * 10, i === 4 ? 22 : 34, 3, 1.5, '#8ba9c6');
      ctx.fillStyle = '#5b8fc9';
      ctx.beginPath();
      ctx.moveTo(20, -32); ctx.lineTo(32, -18); ctx.lineTo(8, -18); ctx.closePath(); ctx.fill();
    } else if (id === 'plast') {
      ctx.fillStyle = '#bfe0ee';
      rr(-16, -12, 32, 44, 10, '#bfe0ee');
      rr(-8, -30, 16, 20, 5, '#bfe0ee');
      ctx.fillStyle = '#4f9ec4';
      rr(-10, -40, 20, 11, 4, '#4f9ec4');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(-6, 22); ctx.stroke();
    } else {
      ctx.fillStyle = '#8dc46f';
      ctx.beginPath();
      ctx.ellipse(0, -12, 20, 22, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6aa84f';
      ctx.beginPath();
      ctx.ellipse(18, 0, 14, 9, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6d4a22'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(2, -30); ctx.lineTo(8, -42); ctx.stroke();
    }
    ctx.restore();
  }

  function stjarna(x, y, r, fylld) {
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 ? r * 0.46 : r;
      var px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fylld ? COL.star : 'rgba(255,250,243,0.55)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = fylld ? COL.starD : 'rgba(168,111,47,0.35)';
    ctx.stroke();
    ctx.restore();
  }

  /* högtalaren uppe till höger: uppläsningen kan höras igen */
  function drawSpk(t) {
    var s = L.spk;
    if (!s) return;
    circ(s.x, s.y, s.r, 'rgba(255,255,255,0.82)');
    ctx.save();
    ctx.strokeStyle = 'rgba(63,58,52,0.18)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = COL.ink;
    var r = s.r;
    ctx.beginPath();
    ctx.moveTo(s.x - r * 0.46, s.y - r * 0.16);
    ctx.lineTo(s.x - r * 0.14, s.y - r * 0.16);
    ctx.lineTo(s.x + r * 0.18, s.y - r * 0.46);
    ctx.lineTo(s.x + r * 0.18, s.y + r * 0.46);
    ctx.lineTo(s.x - r * 0.14, s.y + r * 0.16);
    ctx.lineTo(s.x - r * 0.46, s.y + r * 0.16);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    var pul = 1 + 0.10 * Math.sin(t * 4);
    ctx.beginPath(); ctx.arc(s.x + r * 0.30, s.y, r * 0.34 * pul, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x + r * 0.30, s.y, r * 0.58 * pul, -0.9, 0.9); ctx.stroke();
    ctx.restore();
  }

  function drawHUD(t) {
    var max = G.fas === 'spel' ? G.deck.length : 6;
    var n = G.fas === 'spel' ? G.stjarnor : 6;
    var r = L.starR, gap = r * 2.5;
    var x0 = W - 14 - r - (max - 1) * gap;
    for (var i = 0; i < max; i++) stjarna(x0 + i * gap, 18 + r * 0.2, r, i < n);

    if (G.fas === 'spel' || G.fas === 'fest') {
      var pw = Math.min(W - 24, 330);
      textFit('Sortera soporna', W / 2, Math.max(22, L.topBar * 0.30), pw, Math.round(clamp(W * 0.045, 17, 30)), COL.ink, 800);
      if (G.fas === 'fest') {
        var kvarF = G.fest.length + (G.item ? 1 : 0);
        var festTxt = G.festKlar ? 'Allt sorterat!' : (kvarF + ' saker kvar — dra dem till tunnorna');
        var festFs = Math.round(clamp(W * 0.032, 13, 20)), festY = L.topBar * 0.64;
        ctx.font = '700 ' + festFs + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
        /* går texten in under högtalaren (smal telefon)? lägg den under högtalaren i stället */
        if (W / 2 + Math.min(ctx.measureText(festTxt).width, Math.min(W - 30, 560)) / 2 > L.spk.x - L.spk.r - 4) {
          festY = Math.max(festY, L.spk.y + L.spk.r + festFs * 0.7 + 2);
        }
        textFit(festTxt, W / 2, festY, Math.min(W - 30, 560), festFs, COL.muted, 700);
        return;
      }
      var kvar = G.deck.length;
      var dr = clamp(r * 0.55, 4, 7);
      var startX = W / 2 - (kvar - 1) * dr * 2.6 / 2;
      for (var k = 0; k < kvar; k++) {
        circ(startX + k * dr * 2.6, L.topBar * 0.62, dr, k < G.stjarnor ? 'rgba(74,63,57,0.55)' : 'rgba(74,63,57,0.16)');
      }
    }
  }

  function drawIntro(t) {
    ctx.save();
    ctx.fillStyle = 'rgba(30,46,40,0.32)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    var pw = Math.min(W - 32, 580), ph = Math.min(H * 0.80, 470);
    var px = W / 2 - pw / 2, py = H * 0.5 - ph / 2 - H * 0.01;
    rr(px + 6, py + 10, pw, ph, 30, 'rgba(30,46,40,0.22)');
    rr(px, py, pw, ph, 30, COL.cream);
    rr(px + 8, py + 8, pw - 16, ph - 16, 24, 'rgba(255,255,255,0.55)');

    textFit('Sopsorteringen', W / 2, py + ph * 0.13, pw - 40, Math.round(pw * 0.115), COL.ink, 800);
    textFit('Kotten har handlat i staden.', W / 2, py + ph * 0.255, pw - 46, Math.round(pw * 0.046), COL.muted, 700);
    textFit('Dra varje sak till rätt tunna.', W / 2, py + ph * 0.335, pw - 46, Math.round(pw * 0.046), COL.muted, 700);

    /* tre små tunnor */
    var n = 3, bw = Math.min(pw * 0.20, 96), bh = bw * 1.25;
    var bx0 = W / 2 - (n - 1) * (bw * 1.30) / 2;
    var by = py + ph * 0.46;
    for (var i = 0; i < n; i++) {
      var x = bx0 + i * bw * 1.30 - bw / 2;
      rr(x, by, bw, bh, bw * 0.10, SLAG[i].mork);
      rr(x + 2, by + 2, bw - 4, bh - 5, bw * 0.09, SLAG[i].farg);
      rr(x - 3, by - bh * 0.18, bw + 6, bh * 0.20, bh * 0.09, SLAG[i].ljus);
      circ(x + bw / 2, by + bh * 0.40, bw * 0.20, 'rgba(255,250,243,0.92)');
      drawMarke(SLAG[i].id, x + bw / 2, by + bh * 0.40, bw * 0.30);
      textFit(SLAG[i].namn, x + bw / 2, by + bh * 0.78, bw - 10, Math.round(bw * 0.20), '#fffaf3', 800);
    }

    var r = clamp(Math.min(W, H) * 0.072, 34, 58);
    var cy = py + ph - r - Math.max(24, ph * 0.06);
    var pul = 1 + 0.035 * Math.sin(t * 6.2);
    ctx.save();
    ctx.globalAlpha = 0.18; circ(W / 2, cy, r * 1.32 * pul, COL.mint); ctx.restore();
    circ(W / 2, cy, r * pul, COL.mint);
    ctx.save();
    ctx.globalAlpha = 0.25; circ(W / 2, cy + 4, r * pul, COL.mintD); ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(W / 2 - r * 0.28, cy - r * 0.42);
    ctx.lineTo(W / 2 + r * 0.48, cy);
    ctx.lineTo(W / 2 - r * 0.28, cy + r * 0.42);
    ctx.closePath(); ctx.fill();
    var pillW = Math.min(pw - 40, 190);
    rr(W / 2 - pillW / 2, cy + r * 1.16, pillW, 26, 13, 'rgba(255,250,243,0.95)');
    text('BÖRJA', W / 2, cy + r * 1.16 + 13, Math.round(r * 0.34), COL.ink, 800, 'center');
    L.starta = { x: W / 2, y: cy, r: r };
  }

  function attKnaApp(cx, cy, r, pul) {
    circ(cx, cy, r * pul, COL.coral);
    ctx.save();
    ctx.globalAlpha = 0.25; circ(cx, cy + 3, r * pul, COL.coralD); ctx.restore();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(3, r * 0.14); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.44, -0.5, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.5, cy - r * 0.32);
    ctx.lineTo(cx + r * 0.16, cy - r * 0.44);
    ctx.lineTo(cx + r * 0.36, cy - r * 0.06);
    ctx.closePath(); ctx.fill();
  }

  function drawFestBanner(t) {
    var pw = Math.min(W - 32, 560), ph = Math.min(170, L.stageH * 0.42);
    var px = W / 2 - pw / 2, py = (L.stageTop + L.binTop) / 2 - ph / 2;
    rr(px + 5, py + 8, pw, ph, 26, 'rgba(30,46,40,0.20)');
    rr(px, py, pw, ph, 26, COL.cream);
    textFit('Allt sorterat! Bra jobbat!', W / 2, py + ph * 0.25, pw - 34, Math.round(pw * 0.062), COL.ink, 800);
    textFit('Alla nio sakerna hittade hem.', W / 2, py + ph * 0.47, pw - 40, Math.round(pw * 0.040), COL.muted, 700);

    {
      var r = clamp(ph * 0.19, 24, 38);
      var cx = px + 26 + r, cy = py + ph - r - 14;
      var pul = 1 + 0.035 * Math.sin(t * 6.2);
      attKnaApp(cx, cy, r, pul);
      L.igen = { x: cx, y: cy, r: r };
      var tx = cx + r + 12;
      var tw2 = Math.min(pw - (tx - px) - 16, 210);
      rr(tx, cy - 13, tw2, 26, 13, 'rgba(255,250,243,0.95)');
      textFit('en gång till', tx + tw2 / 2, cy, tw2 - 14, Math.round(r * 0.5), COL.ink, 800);
    }
  }

  function drawGnistor(dt) {
    for (var i = G.gnistor.length - 1; i >= 0; i--) {
      var p = G.gnistor[i];
      p.liv -= dt;
      if (p.liv <= 0) { G.gnistor.splice(i, 1); continue; }
      p.vy += 520 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      ctx.save();
      ctx.globalAlpha = clamp(p.liv / 0.9, 0, 1);
      circ(p.x, p.y, 4.2, p.col);
      ctx.restore();
    }
  }

  function drawFlyg() {
    var f = G.flyg;
    if (!f) return;
    var k = clamp(f.t / f.dur, 0, 1);
    var e = k * k;
    var x = f.x0 + (f.x1 - f.x0) * e;
    var y = f.y0 + (f.y1 - f.y0) * e;
    var s = f.s0 + (f.s1 - f.s0) * e;
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, (k - 0.7) / 0.3);
    drawSak(f.typ, x, y, s, false);
    ctx.restore();
  }

  function draw(t) {
    if (Math.abs(innerWidth - W) > 1 || Math.abs(innerHeight - H) > 1) layout();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    drawBg(t);

    if (G.fas === 'intro') {
      drawKotten(t);
      drawIntro(t);
      return;
    }

    drawSpk(t);

    if (G.fas === 'spel' || G.fas === 'fest') {
      drawMound();
      if (G.item) {
        var bob = Math.sin(t * 2.0) * 2.4;
        drawSakSkugga(G.item.x, L.itemY, G.item.s);
        drawSak(G.item.typ, G.item.x, G.item.y + bob, G.item.s, G.hint);
      }
    }

    drawKotten(t);

    for (var i = 0; i < 3; i++) drawTunna(i, t);

    if (G.drag) drawSak(G.drag.typ, G.drag.x, G.drag.y, G.drag.s * 1.05, false);
    drawFlyg();
    drawGnistor(1 / 60);
    drawHUD(t);

    if (G.fas === 'fest' && G.festKlar) drawFestBanner(t);
  }

  function update(dt) {
    for (var i = 0; i < 3; i++) {
      if (G.skak[i] > 0) G.skak[i] = Math.max(0, G.skak[i] - dt * 2.2);
      if (G.oppen[i] > 0) G.oppen[i] = Math.max(0, G.oppen[i] - dt * 2.2);
    }
    if (G.flyg) {
      G.flyg.t += dt;
      if (G.flyg.t >= G.flyg.dur) {
        if (G.flyg.t >= G.flyg.dur + 0.02) { G.flyg = null; dunk(); }
      }
    }
    if (G.pause > 0) {
      G.pause -= dt;
      if (G.pause <= 0) {
        var f = G.nasta; G.nasta = null;
        if (f) f();
      }
    }
  }

  var forra = performance.now();
  function frame(ts) {
    try {
      now = ts;
      var dt = Math.min(0.05, (ts - forra) / 1000);
      forra = ts;
      update(dt);
      draw(ts / 1000);
    } catch (e) {
      errs.push(String((e && e.stack) || e));
      if (errs.length > 20) errs.shift();
    }
    requestAnimationFrame(frame);
  }

  /* ---------- testkrok ---------- */
  window.__ss = {
    state: function () {
      return {
        fas: G.fas, rond: G.rond, stjarnor: G.stjarnor,
        item: G.item ? { typ: G.item.typ, slag: G.item.slag, x: Math.round(G.item.x), y: Math.round(G.item.y), s: Math.round(G.item.s) } : null,
        rattTunna: G.item ? slagIdx(G.item.slag) : -1,
        forsok: G.forsok, hint: G.hint, lock: G.lock, pause: Math.round(G.pause * 100) / 100,
        bins: L.bins.map(function (b) { return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) }; }),
        fest: G.fest.map(function (o) { return { typ: o.typ, slag: o.slag }; }),
        festAntal: G.festAntal.slice(),
        igen: L.igen ? { x: Math.round(L.igen.x), y: Math.round(L.igen.y), r: Math.round(L.igen.r) } : null,
        spk: L.spk ? { x: Math.round(L.spk.x), y: Math.round(L.spk.y), r: Math.round(L.spk.r) } : null,
        festKlar: G.festKlar
      };
    },
    start: function () { startSpel(); return this.state(); },
    svar: function (i) { answer(i, G.item); return this.state(); },
    dra: function (i) {
      if (!G.item) return this.state();
      var b = L.bins[i];
      G.drag = { typ: G.item.typ, slag: G.item.slag, x: b.x + b.w / 2, y: b.y + 20, s: G.item.s, sak: G.item, ox: 0, oy: 0 };
      var sak = G.item; G.item = null;
      G.drag = null;
      answer(i, sak);
      return this.state();
    },
    fest: function () { tillFest(); return this.state(); },
    noll: function () { G.pause = 0; G.nasta = null; return this.state(); },
    layout: function () { return { W: W, H: H, itemX: L.itemX, itemY: L.itemY, itemS: L.itemS, binTop: L.binTop }; },
    errs: function () { return errs.slice(); }
  };

  layout();
  requestAnimationFrame(frame);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();