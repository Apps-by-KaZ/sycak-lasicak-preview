// Animované komiksové cutscény pro hru Syčák lasičák
// Samostatný modul bez externích závislostí, exportuje window.SYCAK_CUTSCENES
(function (root) {
  'use strict';

  var STORAGE_KEY = 'sycak_seen_cutscenes_v1';
  var FONT_TITLE = 'Bangers, Impact, "Arial Black", sans-serif';
  var FONT_BODY = 'Nunito, "Trebuchet MS", Arial, sans-serif';

  var COL = {
    ink: '#120b08',
    paper: '#f5ebd6',
    paperWarm: '#e6d5b2',
    neonY: '#ffe600',
    neonM: '#ff2bd6',
    gold: '#f2c14e',
    red: '#e63946',
    orange: '#ff7b29',
    fur: '#8c4c26',
    furLight: '#b36636',
    furDark: '#592c14',
    belly: '#ebd6b0',
    tailBase: '#3f1e10',
    tailHi: '#5a2d18',
    tailDeep: '#261108',
    skin: '#f2b89b',
    skinMad: '#e36b5b',
    ratFur: '#6e6a7a',
    ratDark: '#484454',
    ratEar: '#d68f9c'
  };

  var LEVEL_MAP = {
    'w1-l1': 'intro_game',
    'w1-l5': 'pre_l5',
    'w1-l10': 'pre_l10',
    'w2-l1': 'world_w2',
    'w2-l5': 'pre_l15',
    'w2-l10': 'pre_l20',
    'w3-l1': 'world_w3',
    'w3-l5': 'pre_l25',
    'w3-l10': 'pre_l30',
    'w4-l1': 'world_w4',
    'w4-l5': 'pre_l35',
    'w4-l10': 'pre_l40',
    'w5-l1': 'world_w5',
    'w5-l5': 'pre_l45',
    'w5-l10': 'pre_l50'
  };

  // ---- Storage helpers (safe in private mode) ----
  var memSeen = {};

  function loadSeenMap() {
    var map = {};
    for (var k in memSeen) {
      if (Object.prototype.hasOwnProperty.call(memSeen, k)) map[k] = true;
    }
    try {
      var raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (var i = 0; i < parsed.length; i++) map[parsed[i]] = true;
        } else if (parsed && typeof parsed === 'object') {
          for (var p in parsed) {
            if (Object.prototype.hasOwnProperty.call(parsed, p) && parsed[p]) map[p] = true;
          }
        }
      }
    } catch (e) {}
    return map;
  }

  function saveSeenMap(map) {
    memSeen = {};
    var arr = [];
    for (var k in map) {
      if (Object.prototype.hasOwnProperty.call(map, k) && map[k]) {
        memSeen[k] = true;
        arr.push(k);
      }
    }
    try {
      if (root.localStorage) {
        root.localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
      }
    } catch (e) {}
  }

  function hasSeen(id) {
    if (!id) return false;
    return !!loadSeenMap()[id];
  }

  function markSeen(id) {
    if (!id) return;
    var map = loadSeenMap();
    map[id] = true;
    saveSeenMap(map);
  }

  function resetSeen() {
    memSeen = {};
    try {
      if (root.localStorage) root.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }

  function getCutsceneForLevel(levelId) {
    if (!levelId) return null;
    return LEVEL_MAP[String(levelId)] || null;
  }

  // ---- Safe audio helper ----
  function playAudioCue(audio, cue) {
    if (!audio || !cue) return;
    try {
      if (cue === 'cackle') {
        if (typeof audio.playVox === 'function' && audio.playVox('cackle_short', { priority: true, gain: 0.65 })) return;
        if (typeof audio.cackle === 'function') audio.cackle();
      } else if (cue === 'cackle_win') {
        if (typeof audio.playVox === 'function' && audio.playVox('jo_haha', { priority: true, gain: 0.65 })) return;
        if (typeof audio.cackle === 'function') audio.cackle();
      } else if (cue === 'scared') {
        if (typeof audio.playVox === 'function' && audio.playVox('scared_short', { priority: true, gain: 0.6 })) return;
        if (typeof audio.pop === 'function') audio.pop();
      } else if (typeof audio[cue] === 'function') {
        audio[cue]();
      } else if (typeof audio.pop === 'function') {
        audio.pop();
      }
    } catch (e) {}
  }

  // ---- Math & drawing helpers ----
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutBack(t) {
    var c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawSpeedLines(ctx, cx, cy, rad, count, color, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot || 0);
    ctx.fillStyle = color || 'rgba(255,230,0,0.16)';
    for (var i = 0; i < count; i++) {
      var a = (i / count) * Math.PI * 2;
      var w = 0.035 + (i % 3) * 0.014;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rad * 0.34, Math.sin(a) * rad * 0.34);
      ctx.lineTo(Math.cos(a - w) * rad * 1.45, Math.sin(a - w) * rad * 1.45);
      ctx.lineTo(Math.cos(a + w) * rad * 1.45, Math.sin(a + w) * rad * 1.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStarburst(ctx, x, y, rOuter, rInner, spikes, fill, stroke) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (var i = 0; i < spikes * 2; i++) {
      var r = i % 2 === 0 ? rOuter : rInner;
      var a = (i * Math.PI) / spikes - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = Math.max(2.5, rOuter * 0.07);
      ctx.strokeStyle = stroke;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStamp(ctx, text, x, y, scale, rot, bgCol, textCol, t) {
    if (!text) return;
    var pop = easeOutBack(clamp(t * 4.5, 0, 1));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rot || -0.1) + Math.sin(t * 14) * 0.025);
    ctx.scale(scale * pop, scale * pop);

    ctx.font = '900 36px ' + FONT_TITLE;
    var tw = ctx.measureText(text).width;
    var rx = Math.max(58, tw * 0.68);
    drawStarburst(ctx, 0, 0, rx, rx * 0.68, 12, bgCol || COL.neonY, COL.ink);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = COL.ink;
    ctx.strokeText(text, 0, 2);
    ctx.fillStyle = textCol || '#ffffff';
    ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  // ---- Hand-drawn Pepa the Weasel (solid dark bushy tail, NO raccoon stripes) ----
  function drawPepa(ctx, x, y, sc, opts) {
    opts = opts || {};
    var flip = opts.flip ? -1 : 1;
    var mood = opts.mood || 'sly'; // sly | grin | leap | dizzy | cool | box | scared | jar
    var t = opts.t || 0;
    var wag = Math.sin(t * 9) * 0.18;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc * flip, sc);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 1. Solid dark bushy tail (single dark shade + subtle highlight, strictly NO stripes)
    if (!opts.noTail) {
      ctx.save();
      ctx.translate(-34, 24);
      ctx.rotate(-0.35 + wag);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-30, -10, -68, -44, -84, -18);
      ctx.bezierCurveTo(-96, 4, -70, 34, -36, 24);
      ctx.bezierCurveTo(-18, 19, -8, 14, 0, 12);
      ctx.closePath();
      ctx.fillStyle = COL.tailBase;
      ctx.fill();
      // Subtle solid fur sheen on top edge (not stripes!)
      ctx.beginPath();
      ctx.moveTo(-12, -2);
      ctx.bezierCurveTo(-38, -18, -66, -34, -76, -15);
      ctx.bezierCurveTo(-60, -22, -36, -6, -14, 3);
      ctx.closePath();
      ctx.fillStyle = COL.tailHi;
      ctx.fill();
      // Deep shadow along lower edge
      ctx.beginPath();
      ctx.moveTo(-8, 10);
      ctx.bezierCurveTo(-34, 22, -68, 22, -78, 2);
      ctx.bezierCurveTo(-68, 14, -36, 14, -8, 6);
      ctx.closePath();
      ctx.fillStyle = COL.tailDeep;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = COL.ink;
      ctx.stroke();
      ctx.restore();
    }

    // 2. Sleek weasel torso
    if (!opts.headOnly) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(-6, 28, 36, 24, mood === 'leap' ? -0.25 : 0.12, 0, Math.PI * 2);
      ctx.fillStyle = COL.fur;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = COL.ink;
      ctx.stroke();

      // Cream belly
      ctx.beginPath();
      ctx.ellipse(6, 33, 22, 14, 0.1, 0, Math.PI * 2);
      ctx.fillStyle = COL.belly;
      ctx.fill();

      // Optional swim trunks (finales) or boxing shorts
      if (opts.trunks) {
        ctx.beginPath();
        roundRectPath(ctx, -28, 26, 46, 22, 6);
        ctx.fillStyle = opts.trunks === 'box' ? '#d92638' : '#00b4d8';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = COL.ink;
        ctx.stroke();
        // Waistband
        ctx.fillStyle = opts.trunks === 'box' ? COL.neonY : '#ff2bd6';
        ctx.fillRect(-27, 26, 44, 6);
        ctx.strokeRect(-27, 26, 44, 6);
      }

      // Paws
      var pawCol = opts.gloves ? '#e62e3d' : COL.furDark;
      var pawR = opts.gloves ? 13 : 8;
      // Back paw
      ctx.beginPath();
      ctx.ellipse(-26, 48, 10, 7, 0.2, 0, Math.PI * 2);
      ctx.fillStyle = COL.furDark;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = COL.ink;
      ctx.stroke();
      // Front paws
      var p1x = mood === 'box' ? 32 : 24;
      var p1y = mood === 'box' ? 14 + Math.sin(t * 14) * 5 : 42;
      var p2x = mood === 'box' ? 16 : 8;
      var p2y = mood === 'box' ? 22 - Math.sin(t * 14) * 5 : 46;
      ctx.beginPath();
      ctx.arc(p1x, p1y, pawR, 0, Math.PI * 2);
      ctx.fillStyle = pawCol;
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p2x, p2y, pawR * 0.92, 0, Math.PI * 2);
      ctx.fillStyle = pawCol;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Head
    ctx.save();
    ctx.translate(12, -10);
    if (mood === 'dizzy') ctx.rotate(Math.sin(t * 6) * 0.16);

    // Back ear
    ctx.beginPath();
    ctx.ellipse(-20, -24, 11, 13, -0.35, 0, Math.PI * 2);
    ctx.fillStyle = COL.furDark;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    // Head oval
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 27, -0.06, 0, Math.PI * 2);
    ctx.fillStyle = COL.fur;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    // Forehead highlight
    ctx.beginPath();
    ctx.ellipse(-4, -12, 20, 9, -0.1, 0, Math.PI * 2);
    ctx.fillStyle = COL.furLight;
    ctx.fill();

    // Front ear
    ctx.beginPath();
    ctx.ellipse(-26, -12, 11, 13, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = COL.fur;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-25, -12, 5.5, 7, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#d99a7e';
    ctx.fill();

    // Snout / muzzle
    ctx.beginPath();
    ctx.ellipse(22, 6, 22, 15, 0.06, 0, Math.PI * 2);
    ctx.fillStyle = COL.belly;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    // Nose
    ctx.beginPath();
    ctx.ellipse(39, 0, 7, 5.5, 0.15, 0, Math.PI * 2);
    ctx.fillStyle = COL.ink;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(37, -1.5, 2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // Dizzy rosy cheeks
    if (mood === 'dizzy') {
      ctx.fillStyle = 'rgba(255, 70, 110, 0.55)';
      ctx.beginPath();
      ctx.arc(4, 12, 8, 0, Math.PI * 2);
      ctx.arc(28, 12, 7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mouth / sharp toothy grin
    if (mood === 'scared' || mood === 'jar') {
      ctx.beginPath();
      ctx.ellipse(22, 15, 8, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#5c1420';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = COL.ink;
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(4, 10);
      ctx.quadraticCurveTo(22, 23, 38, 11);
      ctx.quadraticCurveTo(22, 15, 4, 10);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = COL.ink;
      ctx.stroke();
      // Sharp fangs
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(14, 13); ctx.lineTo(17, 22); ctx.lineTo(20, 14);
      ctx.moveTo(27, 13); ctx.lineTo(30, 21); ctx.lineTo(33, 12);
      ctx.fill();
      ctx.stroke();
      // Mocking tongue if requested
      if (opts.tongue) {
        ctx.beginPath();
        ctx.ellipse(26, 21, 7, 6, 0.2, 0, Math.PI * 2);
        ctx.fillStyle = '#ff5983';
        ctx.fill();
        ctx.stroke();
      }
    }

    // Eyes
    if (opts.sunglasses) {
      // Cool dark shades
      ctx.fillStyle = '#14141c';
      ctx.strokeStyle = COL.neonY;
      ctx.lineWidth = 3;
      roundRectPath(ctx, -4, -15, 22, 14, 4);
      ctx.fill(); ctx.stroke();
      roundRectPath(ctx, 20, -15, 18, 14, 4);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(17, -10); ctx.lineTo(21, -10); ctx.stroke();
      // Lens shine
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(1, -12); ctx.lineTo(7, -4); ctx.moveTo(24, -12); ctx.lineTo(29, -4); ctx.stroke();
    } else {
      var eyeOpen = (mood === 'scared' || mood === 'jar') ? 10 : 8;
      // Left eye
      ctx.beginPath();
      ctx.ellipse(6, -7, 9, eyeOpen, 0, 0, Math.PI * 2);
      ctx.fillStyle = COL.neonY;
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = COL.ink;
      ctx.stroke();
      // Right eye
      ctx.beginPath();
      ctx.ellipse(25, -7, 8, eyeOpen, 0, 0, Math.PI * 2);
      ctx.fillStyle = COL.neonY;
      ctx.fill();
      ctx.stroke();

      // Pupils
      var pxOff = mood === 'dizzy' ? Math.sin(t * 9) * 3 : 2;
      var pyOff = mood === 'dizzy' ? Math.cos(t * 9) * 2.5 : 0;
      ctx.fillStyle = COL.ink;
      ctx.beginPath();
      ctx.arc(7 + pxOff, -7 + pyOff, 3.2, 0, Math.PI * 2);
      ctx.arc(26 - (mood === 'dizzy' ? pxOff : -pxOff), -7 - pyOff, 3, 0, Math.PI * 2);
      ctx.fill();

      // Heavy sly eyelids / eyebrows
      if (mood !== 'scared' && mood !== 'jar') {
        ctx.fillStyle = COL.furDark;
        ctx.beginPath();
        ctx.moveTo(-5, -16); ctx.lineTo(17, -10); ctx.lineTo(16, -18); ctx.closePath();
        ctx.moveTo(17, -10); ctx.lineTo(35, -16); ctx.lineTo(18, -18); ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = COL.ink;
        ctx.beginPath();
        ctx.moveTo(-6, -15); ctx.lineTo(16, -9);
        ctx.moveTo(18, -9); ctx.lineTo(36, -15);
        ctx.stroke();
      }
    }

    // Whiskers
    ctx.strokeStyle = COL.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 6); ctx.lineTo(48, 3);
    ctx.moveTo(32, 10); ctx.lineTo(47, 11);
    ctx.stroke();
    ctx.restore();

    // Dizzy stars orbiting head
    if (mood === 'dizzy') {
      for (var s = 0; s < 3; s++) {
        var sa = t * 5 + s * (Math.PI * 2 / 3);
        drawStarburst(ctx, 14 + Math.cos(sa) * 34, -44 + Math.sin(sa) * 10, 9, 4, 5, COL.neonY, COL.ink);
      }
    }

    ctx.restore();
  }

  // ---- Hand-drawn Pan domaci (grumpy homeowner) ----
  function drawLandlord(ctx, x, y, sc, opts) {
    opts = opts || {};
    var flip = opts.flip ? -1 : 1;
    var mode = opts.mode || 'angry'; // angry | boxers | freezing
    var t = opts.t || 0;
    var shake = mode === 'freezing' ? Math.sin(t * 36) * 2.5 : Math.sin(t * 18) * 1.2;

    ctx.save();
    ctx.translate(x + shake, y);
    ctx.scale(sc * flip, sc);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Torso
    ctx.beginPath();
    roundRectPath(ctx, -36, 12, 72, 68, 18);
    ctx.fillStyle = mode === 'boxers' ? '#f5efe6' : mode === 'freezing' ? '#3a5a8c' : '#4a6b48';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    // Striped boxers if in boxers mode
    if (mode === 'boxers') {
      ctx.save();
      roundRectPath(ctx, -36, 54, 72, 30, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.clip();
      ctx.fillStyle = '#e63946';
      for (var sx = -36; sx < 40; sx += 14) {
        ctx.fillRect(sx, 54, 7, 30);
      }
      ctx.restore();
      roundRectPath(ctx, -36, 54, 72, 30, 8);
      ctx.lineWidth = 4;
      ctx.strokeStyle = COL.ink;
      ctx.stroke();
    }

    // Head
    ctx.beginPath();
    ctx.ellipse(0, -18, 30, 32, 0, 0, Math.PI * 2);
    ctx.fillStyle = mode === 'angry' ? COL.skinMad : mode === 'freezing' ? '#b8d8f0' : COL.skin;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    // Winter beanie if freezing
    if (mode === 'freezing') {
      ctx.beginPath();
      ctx.arc(0, -28, 31, Math.PI, 0);
      ctx.closePath();
      ctx.fillStyle = '#d92638';
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      roundRectPath(ctx, -33, -34, 66, 12, 5);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -64, 10, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    } else {
      // Side hair tufts
      ctx.fillStyle = '#5c4b42';
      ctx.beginPath();
      ctx.arc(-28, -22, 8, 0, Math.PI * 2);
      ctx.arc(28, -22, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-10, -20, 7, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(10, -20, 7, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = COL.ink;
    ctx.beginPath();
    ctx.arc(-9, -20, 2.8, 0, Math.PI * 2);
    ctx.arc(11, -20, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Bushy angry eyebrows
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#4a382e';
    ctx.beginPath();
    ctx.moveTo(-22, -31); ctx.lineTo(-3, -24);
    ctx.moveTo(22, -31); ctx.lineTo(3, -24);
    ctx.stroke();

    // Nose
    ctx.beginPath();
    ctx.ellipse(0, -10, 7, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = mode === 'freezing' ? '#ff6b8b' : '#d98873';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    // Big mustache
    ctx.fillStyle = '#4a382e';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(-18, -8, -24, 4);
    ctx.quadraticCurveTo(-10, 8, 0, 2);
    ctx.quadraticCurveTo(10, 8, 24, 4);
    ctx.quadraticCurveTo(18, -8, 0, -4);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    // Shouting or chattering mouth
    ctx.beginPath();
    if (mode === 'freezing') {
      roundRectPath(ctx, -12, 3, 24, 9, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, 3); ctx.lineTo(-4, 12);
      ctx.moveTo(4, 3); ctx.lineTo(4, 12);
      ctx.stroke();
    } else {
      ctx.ellipse(0, 7, 11, 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#63121c';
      ctx.fill(); ctx.stroke();
    }

    // Mittens if freezing
    if (mode === 'freezing') {
      ctx.fillStyle = '#2ec4b6';
      ctx.beginPath();
      ctx.arc(-42, 40, 12, 0, Math.PI * 2);
      ctx.arc(42, 32, 12, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }

    ctx.restore();
  }

  // ---- Hand-drawn Garage Rat ----
  function drawRat(ctx, x, y, sc, opts) {
    opts = opts || {};
    var flip = opts.flip ? -1 : 1;
    var t = opts.t || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc * flip, sc);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Pink rat tail
    ctx.strokeStyle = '#d98a9b';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-30, 32);
    ctx.bezierCurveTo(-60, 44, -74, 10, -86, 22 + Math.sin(t * 7) * 6);
    ctx.stroke();
    ctx.strokeStyle = COL.ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Muscular body
    ctx.beginPath();
    ctx.ellipse(0, 26, 36, 30, 0, 0, Math.PI * 2);
    ctx.fillStyle = COL.ratFur;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    if (opts.box) {
      roundRectPath(ctx, -30, 34, 60, 22, 6);
      ctx.fillStyle = '#2b59c3';
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-29, 34, 58, 6);
      ctx.strokeRect(-29, 34, 58, 6);
    }

    // Head
    ctx.beginPath();
    ctx.ellipse(10, -14, 30, 24, -0.05, 0, Math.PI * 2);
    ctx.fillStyle = COL.ratFur;
    ctx.fill(); ctx.stroke();

    // Big round ears (one notched!)
    ctx.beginPath();
    ctx.arc(-14, -34, 14, 0, Math.PI * 2);
    ctx.fillStyle = COL.ratDark;
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.arc(-14, -34, 8, 0, Math.PI * 2);
    ctx.fillStyle = COL.ratEar;
    ctx.fill();

    // Pointy snout
    ctx.beginPath();
    ctx.moveTo(22, -22);
    ctx.lineTo(50, -8);
    ctx.lineTo(24, 4);
    ctx.closePath();
    ctx.fillStyle = COL.ratFur;
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.arc(50, -8, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ff7096';
    ctx.fill(); ctx.stroke();

    // Angry eyes & scar
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.ellipse(14, -17, 7, 5, -0.2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = COL.ink;
    ctx.beginPath(); ctx.arc(16, -17, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(3, -24); ctx.lineTo(24, -19); ctx.stroke();

    // Gloves if boxing
    if (opts.box) {
      ctx.fillStyle = '#2b59c3';
      ctx.beginPath();
      ctx.arc(38, 12 + Math.cos(t * 13) * 5, 14, 0, Math.PI * 2);
      ctx.arc(20, 26 - Math.cos(t * 13) * 5, 13, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }

    ctx.restore();
  }

  // ---- Reusable scene props ----
  function drawSkyBg(ctx, w, h, topCol, botCol) {
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function drawFence(ctx, w, y, picketH) {
    ctx.save();
    ctx.fillStyle = '#6e4526';
    ctx.strokeStyle = COL.ink;
    ctx.lineWidth = 3;
    ctx.fillRect(0, y + picketH * 0.25, w, 14);
    ctx.strokeRect(0, y + picketH * 0.25, w, 14);
    ctx.fillRect(0, y + picketH * 0.68, w, 14);
    ctx.strokeRect(0, y + picketH * 0.68, w, 14);
    for (var x = -10; x < w + 40; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, y + picketH);
      ctx.lineTo(x, y + 18);
      ctx.lineTo(x + 17, y);
      ctx.lineTo(x + 34, y + 18);
      ctx.lineTo(x + 34, y + picketH);
      ctx.closePath();
      ctx.fillStyle = (Math.floor(x / 44) % 2 === 0) ? '#8f5d34' : '#7d4f2b';
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawShinyCar(ctx, x, y, sc, hoodOpen) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.lineJoin = 'round';

    // Body
    ctx.beginPath();
    ctx.moveTo(-110, 20);
    ctx.lineTo(-95, -22);
    ctx.lineTo(-42, -52);
    ctx.lineTo(44, -52);
    ctx.lineTo(84, -18);
    ctx.lineTo(118, -10);
    ctx.lineTo(118, 22);
    ctx.closePath();
    ctx.fillStyle = '#d62839';
    ctx.fill();
    ctx.stroke();

    // Windows
    ctx.fillStyle = '#8ecae6';
    ctx.beginPath();
    ctx.moveTo(-36, -44); ctx.lineTo(38, -44); ctx.lineTo(66, -18); ctx.lineTo(-68, -18); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Open hood
    if (hoodOpen) {
      ctx.beginPath();
      ctx.moveTo(64, -18);
      ctx.lineTo(106, -78);
      ctx.lineTo(118, -72);
      ctx.lineTo(84, -16);
      ctx.closePath();
      ctx.fillStyle = '#e63946';
      ctx.fill(); ctx.stroke();
    }

    // Headlight
    ctx.fillStyle = COL.neonY;
    ctx.beginPath();
    ctx.ellipse(112, 2, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Wheels
    [-64, 68].forEach(function (wx) {
      ctx.beginPath();
      ctx.arc(wx, 24, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#1f1c24';
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(wx, 24, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#d8dee9';
      ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }

  function drawJar(ctx, x, y, sc, col, label) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = COL.ink;
    roundRectPath(ctx, -18, -22, 36, 48, 9);
    ctx.fillStyle = col || '#f4a261';
    ctx.fill();
    ctx.stroke();
    // Lid
    roundRectPath(ctx, -20, -30, 40, 10, 3);
    ctx.fillStyle = '#e63946';
    ctx.fill(); ctx.stroke();
    // Glass shine
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-12, -16, 6, 34);
    if (label) {
      ctx.fillStyle = COL.paper;
      ctx.fillRect(-11, -4, 22, 14);
      ctx.strokeRect(-11, -4, 22, 14);
    }
    ctx.restore();
  }

  function drawSparks(ctx, x, y, t, count, col) {
    ctx.save();
    ctx.translate(x, y);
    for (var i = 0; i < count; i++) {
      var seed = i * 2.39996;
      var life = (t * 2.4 + (i % 5) * 0.2) % 1;
      var dist = life * 90;
      var a = seed + Math.sin(t * 3 + i) * 0.4;
      var px = Math.cos(a) * dist;
      var py = Math.sin(a) * dist + life * life * 35;
      ctx.globalAlpha = 1 - life;
      ctx.strokeStyle = col || (i % 2 ? COL.neonY : '#ff7b29');
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - Math.cos(a) * 14, py - Math.sin(a) * 14);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSteam(ctx, x, y, t, count, dirX, dirY) {
    ctx.save();
    for (var i = 0; i < count; i++) {
      var life = (t * 1.4 + i / count) % 1;
      var px = x + (dirX || 0) * life * 110 + Math.sin(life * 8 + i) * 12;
      var py = y + (dirY || -1) * life * 95;
      ctx.globalAlpha = (1 - life) * 0.72;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, 10 + life * 24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- 15 Cutscene Definitions ----
  var CUTSCENES = {
    intro_game: {
      title: 'SYČÁK LASIČÁK',
      beats: [
        {
          dur: 2.25,
          cue: 'cackle',
          shake: 0.15,
          stamp: { text: 'HEHEHE!', x: 0.74, y: 0.25, bg: COL.neonY, col: COL.ink, rot: 0.14 },
          text: '„Hele, nóbl zahrádka a leštěnka pana domácího...“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1b1033', '#49254d');
            // Moon
            ctx.fillStyle = '#fff3b0';
            ctx.beginPath(); ctx.arc(w * 0.18, h * 0.22, u * 0.1, 0, Math.PI * 2); ctx.fill();
            // Garden hill
            ctx.fillStyle = '#2d5a27';
            ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.85, w * 0.7, h * 0.32, 0, 0, Math.PI * 2); ctx.fill();
            // Shiny car in background
            drawShinyCar(ctx, w * 0.68, h * 0.52, u / 520, false);
            // Sparkle on car
            drawStarburst(ctx, w * 0.73, h * 0.43, 14 + Math.sin(t * 10) * 4, 5, 4, '#ffffff', null);
            // Fence in foreground
            drawFence(ctx, w, h * 0.54, h * 0.48);
            // Pepa peeking over fence
            var peek = easeOutBack(clamp(t * 2.2, 0, 1));
            drawPepa(ctx, w * 0.34, h * 0.56 - peek * u * 0.06, u / 320, { mood: 'sly', t: t, headOnly: true });
          }
        },
        {
          dur: 2.2,
          cue: 'crunch',
          shake: 0.35,
          stamp: { text: 'CVAK!', x: 0.23, y: 0.27, bg: COL.neonM, col: '#ffffff', rot: -0.15 },
          text: '„To bude ale luxusní pelíšek. Jdu si pro něj!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#240b24', '#5c1836');
            drawSpeedLines(ctx, w * 0.5, h * 0.46, u * 0.9, 18, 'rgba(255,230,0,0.18)', t * 0.6);
            var zoom = 1 + easeOutCubic(clamp(t * 0.9, 0, 1)) * 0.14;
            drawPepa(ctx, w * 0.48, h * 0.52, (u / 210) * zoom, { mood: 'grin', t: t, headOnly: true, noTail: true });
            // Glint on fangs
            var gx = w * 0.58 + Math.sin(t * 12) * 4;
            var gy = h * 0.54;
            drawStarburst(ctx, gx, gy, 18 + Math.sin(t * 14) * 5, 6, 4, '#ffffff', COL.neonY);
          }
        },
        {
          dur: 2.15,
          cue: 'pop',
          shake: 0.55,
          stamp: { text: 'ŠUP!', x: 0.75, y: 0.27, bg: COL.neonY, col: COL.ink, rot: 0.16 },
          text: '„Tak ukaž, co tu máš schovanýho, sousede!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#191438', '#3c6e47');
            drawSpeedLines(ctx, w * 0.5, h * 0.45, u * 0.95, 22, 'rgba(255,255,255,0.16)', -t * 1.1);
            drawFence(ctx, w, h * 0.64, h * 0.4);
            var arc = easeOutCubic(clamp(t * 1.4, 0, 1));
            var px = lerp(w * 0.22, w * 0.62, arc);
            var py = h * 0.55 - Math.sin(arc * Math.PI) * u * 0.26;
            drawPepa(ctx, px, py, u / 310, { mood: 'leap', t: t });
            drawSteam(ctx, w * 0.24, h * 0.62, t, 5, -0.5, -0.3);
          }
        }
      ]
    },

    pre_l5: {
      title: 'RYCHLOVKA: RYCHLÁ ZDRHAČKA',
      beats: [
        {
          dur: 2.4,
          cue: 'thud',
          shake: 0.5,
          stamp: { text: 'HEJ TY!', x: 0.72, y: 0.24, bg: COL.red, col: '#ffffff', rot: 0.12 },
          text: '„Zase ten chlupatej zmetek u slepic! Počkej!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#2c1736', '#5c2d3a');
            // Chicken coop silhouette
            ctx.fillStyle = '#6b3e26';
            ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.fillRect(w * 0.08, h * 0.36, u * 0.36, u * 0.32);
            ctx.strokeRect(w * 0.08, h * 0.36, u * 0.36, u * 0.32);
            // Floating feathers
            for (var i = 0; i < 6; i++) {
              var fx = w * 0.2 + i * 28 + Math.sin(t * 4 + i) * 14;
              var fy = h * 0.35 + ((t * 40 + i * 22) % 90);
              ctx.fillStyle = '#fff8e7';
              ctx.beginPath(); ctx.ellipse(fx, fy, 10, 4, 0.4 + Math.sin(t * 3 + i), 0, Math.PI * 2); ctx.fill();
            }
            drawLandlord(ctx, w * 0.64, h * 0.5, u / 320, { mode: 'angry', t: t, flip: true });
            drawSteam(ctx, w * 0.64, h * 0.34, t, 4, 0, -1);
          }
        },
        {
          dur: 2.4,
          cue: 'cackle',
          shake: 0.35,
          stamp: { text: 'FRNK!', x: 0.24, y: 0.26, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Chyť si mě, strejdo! Dneska mám formu!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1c1230', '#2b5933');
            drawSpeedLines(ctx, w * 0.72, h * 0.5, u * 0.9, 20, 'rgba(255,230,0,0.16)', t * 0.8);
            ctx.fillStyle = '#3d7a3c';
            ctx.fillRect(0, h * 0.64, w, h * 0.4);
            var runX = lerp(w * 0.34, w * 0.64, clamp(t * 0.7, 0, 1));
            drawPepa(ctx, runX, h * 0.54 + Math.abs(Math.sin(t * 16)) * -18, u / 310, { mood: 'leap', t: t });
            drawSteam(ctx, runX - u * 0.18, h * 0.62, t * 1.4, 6, -1, -0.2);
          }
        }
      ]
    },

    pre_l10: {
      title: 'RYCHLOVKA: VAJÍČKOVÉ DĚLO',
      beats: [
        {
          dur: 2.4,
          cue: 'eggCrack',
          shake: 0.2,
          stamp: { text: 'ÓÓÓ!', x: 0.74, y: 0.25, bg: COL.gold, col: COL.ink, rot: 0.12 },
          text: '„Starý dělo a plná bedna čerstvejch vajec?“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#24182e', '#693c30');
            ctx.fillStyle = '#4e3524'; ctx.fillRect(0, h * 0.65, w, h * 0.35);
            // Crate of eggs
            ctx.fillStyle = '#9c6638'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            roundRectPath(ctx, w * 0.14, h * 0.5, u * 0.28, u * 0.22, 6);
            ctx.fill(); ctx.stroke();
            for (var e = 0; e < 5; e++) {
              ctx.fillStyle = '#fff5e1';
              ctx.beginPath(); ctx.ellipse(w * 0.19 + e * u * 0.045, h * 0.49, u * 0.028, u * 0.038, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
            // Antique cannon
            ctx.save();
            ctx.translate(w * 0.62, h * 0.56);
            ctx.rotate(-0.28);
            ctx.fillStyle = '#333640';
            roundRectPath(ctx, -56, -24, 118, 44, 16);
            ctx.fill(); ctx.stroke();
            ctx.restore();
            ctx.beginPath(); ctx.arc(w * 0.6, h * 0.64, u * 0.065, 0, Math.PI * 2);
            ctx.fillStyle = '#7a4822'; ctx.fill(); ctx.stroke();
            drawPepa(ctx, w * 0.34, h * 0.44, u / 340, { mood: 'grin', t: t });
          }
        },
        {
          dur: 2.4,
          cue: 'pop',
          shake: 0.6,
          stamp: { text: 'BUM!', x: 0.26, y: 0.26, bg: COL.neonM, col: '#ffffff', rot: -0.15 },
          text: '„Pal to přímo do tlamy, žádný troškaření!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#2e1130', '#6e2b2b');
            drawSpeedLines(ctx, w * 0.5, h * 0.46, u * 0.9, 18, 'rgba(255,230,0,0.18)', t);
            // Flying egg
            var ex = lerp(w * 0.16, w * 0.64, easeOutCubic(clamp(t * 1.1, 0, 1)));
            var ey = h * 0.48 - Math.sin(clamp(t * 1.1, 0, 1) * Math.PI) * u * 0.16;
            ctx.fillStyle = '#fff8e7'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(ex, ey, u * 0.045, u * 0.034, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            drawPepa(ctx, w * 0.68, h * 0.52, u / 290, { mood: 'grin', t: t, flip: true });
          }
        }
      ]
    },

    world_w2: {
      title: 'SVĚT 2: GARÁŽ A AUTO',
      beats: [
        {
          dur: 2.6,
          cue: 'slurp',
          shake: 0.2,
          stamp: { text: 'ŠUP!', x: 0.74, y: 0.24, bg: COL.neonY, col: COL.ink, rot: 0.12 },
          text: '„Zahrada hotová. Teď omrknem garáž!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1d2233', '#363b4d');
            // Concrete floor
            ctx.fillStyle = '#5c606e'; ctx.fillRect(0, h * 0.68, w, h * 0.35);
            // Corrugated garage door with gap at bottom
            var gap = u * 0.13;
            ctx.fillStyle = '#8b93a8'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.fillRect(w * 0.1, h * 0.14, w * 0.8, h * 0.54 - gap);
            ctx.strokeRect(w * 0.1, h * 0.14, w * 0.8, h * 0.54 - gap);
            for (var gy = h * 0.2; gy < h * 0.66 - gap; gy += 28) {
              ctx.beginPath(); ctx.moveTo(w * 0.1, gy); ctx.lineTo(w * 0.9, gy); ctx.stroke();
            }
            // Dark interior under door
            ctx.fillStyle = '#120f17';
            ctx.fillRect(w * 0.1, h * 0.68 - gap, w * 0.8, gap);
            // Pepa squeezing under
            var sx = lerp(w * 0.32, w * 0.56, easeOutCubic(clamp(t * 0.8, 0, 1)));
            ctx.save();
            ctx.translate(sx, h * 0.64);
            ctx.scale(1.22, 0.72);
            drawPepa(ctx, 0, 0, u / 350, { mood: 'sly', t: t });
            ctx.restore();
          }
        },
        {
          dur: 2.6,
          cue: 'spark',
          shake: 0.45,
          stamp: { text: 'BZZZT!', x: 0.25, y: 0.26, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Jé, barevný špagety pod kapotou! Mňam!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1b1824', '#382c36');
            ctx.fillStyle = '#423e4a'; ctx.fillRect(0, h * 0.7, w, h * 0.3);
            drawShinyCar(ctx, w * 0.44, h * 0.58, u / 360, true);
            // Colorful wires sticking out
            var cols = ['#ff3b30', '#00b4d8', '#ffe600', '#38b000'];
            for (var i = 0; i < 4; i++) {
              ctx.strokeStyle = cols[i]; ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.moveTo(w * 0.64, h * 0.52);
              ctx.quadraticCurveTo(w * 0.72, h * 0.4 + i * 12, w * 0.76 + Math.sin(t * 10 + i) * 6, h * 0.46 + i * 10);
              ctx.stroke();
            }
            drawPepa(ctx, w * 0.66, h * 0.44, u / 360, { mood: 'grin', t: t, headOnly: true });
            drawSparks(ctx, w * 0.72, h * 0.46, t, 8);
          }
        }
      ]
    },

    pre_l15: {
      title: 'RYCHLOVKA: LASO NA KLOBÁSU',
      beats: [
        {
          dur: 2.4,
          cue: 'slurp',
          shake: 0.15,
          stamp: { text: 'VONÍ!', x: 0.74, y: 0.25, bg: COL.orange, col: '#ffffff', rot: 0.12 },
          text: '„Sousedova uzená klobása! Tu prostě musím mít!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#281833', '#5c3342');
            drawFence(ctx, w, h * 0.56, h * 0.44);
            // Giant sausage on grill/table behind fence
            ctx.save();
            ctx.translate(w * 0.68, h * 0.42 + Math.sin(t * 4) * 5);
            ctx.rotate(-0.2);
            ctx.fillStyle = '#a83226'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            roundRectPath(ctx, -46, -16, 92, 32, 16);
            ctx.fill(); ctx.stroke();
            ctx.restore();
            // Wavy aroma lines
            ctx.strokeStyle = 'rgba(255,230,140,0.75)'; ctx.lineWidth = 4;
            for (var a = 0; a < 3; a++) {
              ctx.beginPath();
              for (var s = 0; s < 5; s++) {
                var ax = w * 0.62 - s * 36;
                var ay = h * 0.42 + Math.sin(t * 6 + s + a) * 12 + (a - 1) * 16;
                if (s === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay);
              }
              ctx.stroke();
            }
            drawPepa(ctx, w * 0.28, h * 0.54, u / 320, { mood: 'grin', t: t, headOnly: true });
          }
        },
        {
          dur: 2.4,
          cue: 'spark',
          shake: 0.4,
          stamp: { text: 'ŠVIH!', x: 0.25, y: 0.25, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Kabely z auta poslouží jako parádní laso!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1b1429', '#4a253d');
            drawSpeedLines(ctx, w * 0.5, h * 0.46, u * 0.9, 16, 'rgba(255,230,0,0.15)', t);
            drawPepa(ctx, w * 0.46, h * 0.58, u / 300, { mood: 'grin', t: t });
            // Spinning cable lasso overhead
            ctx.save();
            ctx.translate(w * 0.52, h * 0.34);
            ctx.rotate(Math.sin(t * 14) * 0.2);
            ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 6;
            ctx.beginPath(); ctx.ellipse(0, 0, u * 0.19, u * 0.055, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#00b4d8'; ctx.lineWidth = 3;
            ctx.setLineDash([12, 10]);
            ctx.beginPath(); ctx.ellipse(0, 0, u * 0.19, u * 0.055, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
            drawSparks(ctx, w * 0.52 + Math.cos(t * 12) * u * 0.15, h * 0.34, t, 6);
          }
        }
      ]
    },

    pre_l20: {
      title: 'RYCHLOVKA: MAJZNI SYČÁKA!',
      beats: [
        {
          dur: 2.4,
          cue: 'thud',
          shake: 0.65,
          stamp: { text: 'PRÁSK!', x: 0.74, y: 0.24, bg: COL.red, col: '#ffffff', rot: 0.15 },
          text: '„Moje kabely! Teď poznáš tuhle palici!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#3b0d14', '#1a0c14');
            drawSpeedLines(ctx, w * 0.5, h * 0.48, u * 0.9, 20, 'rgba(255,60,60,0.2)', t * 0.9);
            drawLandlord(ctx, w * 0.45, h * 0.52, u / 280, { mode: 'angry', t: t });
            // Giant rubber mallet raised
            ctx.save();
            ctx.translate(w * 0.68, h * 0.44);
            ctx.rotate(-0.45 + Math.sin(t * 16) * 0.25);
            ctx.fillStyle = '#a8763e'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.fillRect(-8, -10, 16, 95); ctx.strokeRect(-8, -10, 16, 95);
            ctx.fillStyle = '#e63946';
            roundRectPath(ctx, -44, -48, 88, 44, 12);
            ctx.fill(); ctx.stroke();
            ctx.restore();
          }
        },
        {
          dur: 2.4,
          cue: 'cackle',
          shake: 0.25,
          stamp: { text: 'HEHEHE!', x: 0.25, y: 0.26, bg: COL.neonY, col: COL.ink, rot: -0.12 },
          text: '„Trefíš mě leda ve snu, pomalej!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1e1b29', '#3b3347');
            ctx.fillStyle = '#524c5e'; ctx.fillRect(0, h * 0.58, w, h * 0.42);
            // Dark hole in garage floor
            ctx.fillStyle = '#0e0a12'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.64, u * 0.22, u * 0.08, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            var popY = Math.sin(t * 9) * 8;
            drawPepa(ctx, w * 0.48, h * 0.54 + popY, u / 290, { mood: 'grin', t: t, headOnly: true, tongue: true });
          }
        }
      ]
    },

    world_w3: {
      title: 'SVĚT 3: DÍLNA S NÁŘADÍM',
      beats: [
        {
          dur: 2.6,
          cue: 'crunch',
          shake: 0.5,
          stamp: { text: 'KŘUP!', x: 0.74, y: 0.25, bg: COL.orange, col: '#ffffff', rot: 0.14 },
          text: '„Pár prken mě nezastaví. Hele, dílna!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#261b16', '#4a3122');
            // Wooden plank wall with jagged chewed hole
            ctx.fillStyle = '#7f4f24'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            for (var py = 0; py < h; py += 58) {
              ctx.fillRect(0, py, w, 56);
              ctx.strokeRect(0, py, w, 56);
            }
            // Hole
            drawStarburst(ctx, w * 0.5, h * 0.5, u * 0.26, u * 0.19, 14, '#1a1216', COL.ink);
            // Pepa bursting out
            var emerge = easeOutBack(clamp(t * 1.4, 0, 1));
            drawPepa(ctx, w * 0.48, h * 0.52, (u / 310) * emerge, { mood: 'grin', t: t, headOnly: true });
            drawSparks(ctx, w * 0.5, h * 0.5, t, 8, '#d4a373');
          }
        },
        {
          dur: 2.6,
          cue: 'hiss',
          shake: 0.3,
          stamp: { text: 'GRRR!', x: 0.26, y: 0.25, bg: COL.red, col: '#ffffff', rot: -0.14 },
          text: '„No nazdar, tady už někdo bydlí. Bude veselo!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1d1c24', '#383440');
            // Workbench
            ctx.fillStyle = '#6e472b'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.fillRect(0, h * 0.62, w, h * 0.38); ctx.strokeRect(0, h * 0.62, w, h * 0.38);
            // Hanging wrench on pegboard
            ctx.strokeStyle = '#9aa5b1'; ctx.lineWidth = 10;
            ctx.beginPath(); ctx.moveTo(w * 0.18, h * 0.22); ctx.lineTo(w * 0.18, h * 0.44); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(w * 0.28, h * 0.24); ctx.lineTo(w * 0.28, h * 0.42); ctx.stroke();
            // Pepa left, Rat right
            drawPepa(ctx, w * 0.3, h * 0.54, u / 350, { mood: 'sly', t: t });
            drawRat(ctx, w * 0.7, h * 0.5, u / 310, { flip: true, t: t });
          }
        }
      ]
    },

    pre_l25: {
      title: 'RYCHLOVKA: ROZJETÁ FLEXA',
      beats: [
        {
          dur: 2.4,
          cue: 'zap',
          shake: 0.45,
          stamp: { text: 'CVAK!', x: 0.74, y: 0.25, bg: COL.neonY, col: COL.ink, rot: 0.14 },
          text: '„Ups, to tlačítko jsem asi neměl mačkat...“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1c1b24', '#3a2b2e');
            ctx.fillStyle = '#5e3c24'; ctx.fillRect(0, h * 0.64, w, h * 0.36);
            // Angle grinder
            ctx.save();
            ctx.translate(w * 0.55, h * 0.56);
            ctx.fillStyle = '#2a9d8f'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            roundRectPath(ctx, -64, -20, 108, 36, 12); ctx.fill(); ctx.stroke();
            // Spinning disc
            ctx.save();
            ctx.translate(54, 4);
            ctx.rotate(t * 32);
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(24, 0); ctx.moveTo(0, -24); ctx.lineTo(0, 24); ctx.stroke();
            ctx.restore();
            ctx.restore();
            drawPepa(ctx, w * 0.32, h * 0.5, u / 340, { mood: 'scared', t: t });
            drawSparks(ctx, w * 0.66, h * 0.58, t * 1.4, 10);
          }
        },
        {
          dur: 2.4,
          cue: 'spark',
          shake: 0.6,
          stamp: { text: 'VRRR!', x: 0.24, y: 0.25, bg: COL.orange, col: '#ffffff', rot: -0.14 },
          text: '„Tak jedem! Držte si klobouky!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#24131c', '#4f241c');
            drawSpeedLines(ctx, w * 0.72, h * 0.5, u * 0.9, 22, 'rgba(255,160,0,0.22)', t * 1.3);
            var rx = lerp(w * 0.28, w * 0.62, easeOutCubic(clamp(t * 0.85, 0, 1)));
            // Grinder underneath Pepa
            ctx.save();
            ctx.translate(rx, h * 0.6 + Math.sin(t * 24) * 3);
            ctx.fillStyle = '#2a9d8f'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            roundRectPath(ctx, -58, -14, 96, 28, 10); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.arc(46, 2, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.restore();
            drawPepa(ctx, rx - 8, h * 0.48 + Math.sin(t * 24) * 3, u / 330, { mood: 'leap', t: t });
            drawSparks(ctx, rx + 42, h * 0.64, t * 1.8, 14);
          }
        }
      ]
    },

    pre_l30: {
      title: 'RYCHLOVKA: BOXERSKÝ RING',
      beats: [
        {
          dur: 2.4,
          cue: 'thud',
          shake: 0.45,
          stamp: { text: 'PLÁSK!', x: 0.74, y: 0.25, bg: COL.red, col: '#ffffff', rot: 0.14 },
          text: '„Krysa hází rukavici? Výzva přijata!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1a1524', '#382a3b');
            ctx.fillStyle = '#63432b'; ctx.fillRect(0, h * 0.64, w, h * 0.36);
            drawRat(ctx, w * 0.7, h * 0.5, u / 320, { flip: true, t: t });
            // Boxing glove landing on floor
            var drop = easeOutBack(clamp(t * 1.8, 0, 1));
            ctx.save();
            ctx.translate(w * 0.36, lerp(h * 0.2, h * 0.64, drop));
            ctx.fillStyle = '#e63946'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(0, 0, 26, 20, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ffffff'; ctx.fillRect(-26, -10, 12, 20); ctx.strokeRect(-26, -10, 12, 20);
            ctx.restore();
          }
        },
        {
          dur: 2.4,
          cue: 'clink',
          shake: 0.35,
          stamp: { text: 'DING!', x: 0.5, y: 0.22, bg: COL.neonY, col: COL.ink, rot: -0.06 },
          text: '„Ukážu ti, kdo je tady šéf dílny!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#120d1f', '#2b1c3d');
            // Spotlight cone
            ctx.fillStyle = 'rgba(255,240,180,0.16)';
            ctx.beginPath(); ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.12, h * 0.85); ctx.lineTo(w * 0.88, h * 0.85); ctx.closePath(); ctx.fill();
            // Ring ropes
            ctx.strokeStyle = '#e63946'; ctx.lineWidth = 5;
            for (var r = 0; r < 3; r++) {
              ctx.beginPath(); ctx.moveTo(0, h * (0.44 + r * 0.08)); ctx.lineTo(w, h * (0.44 + r * 0.08)); ctx.stroke();
            }
            ctx.fillStyle = '#d9c5a0'; ctx.fillRect(0, h * 0.68, w, h * 0.32);
            drawPepa(ctx, w * 0.32, h * 0.56, u / 330, { mood: 'box', t: t, trunks: 'box', gloves: true });
            drawRat(ctx, w * 0.68, h * 0.54, u / 320, { flip: true, t: t, box: true });
          }
        }
      ]
    },

    world_w4: {
      title: 'SVĚT 4: SKLÍPEK A ŠPAJZKA',
      beats: [
        {
          dur: 2.6,
          cue: 'clink',
          shake: 0.35,
          stamp: { text: 'VRZZZ!', x: 0.74, y: 0.25, bg: COL.gold, col: COL.ink, rot: 0.12 },
          text: '„Co pak nám domácí schovává pod podlahou?“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1d161b', '#382924');
            ctx.fillStyle = '#5c3c24'; ctx.fillRect(0, h * 0.62, w, h * 0.38);
            // Golden glow rising from trapdoor
            var open = easeOutCubic(clamp(t * 0.9, 0, 1));
            ctx.fillStyle = 'rgba(255, 215, 90, ' + (0.18 + open * 0.35) + ')';
            ctx.beginPath();
            ctx.moveTo(w * 0.36, h * 0.64); ctx.lineTo(w * 0.72, h * 0.64);
            ctx.lineTo(w * 0.86, h * 0.12); ctx.lineTo(w * 0.22, h * 0.12);
            ctx.closePath(); ctx.fill();
            // Trapdoor lid lifting
            ctx.save();
            ctx.translate(w * 0.36, h * 0.64);
            ctx.rotate(-open * 1.15);
            ctx.fillStyle = '#7f4f24'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.fillRect(0, -14, u * 0.38, 16); ctx.strokeRect(0, -14, u * 0.38, 16);
            ctx.restore();
            drawPepa(ctx, w * 0.26, h * 0.54, u / 330, { mood: 'sly', t: t });
          }
        },
        {
          dur: 2.6,
          cue: 'cackle',
          shake: 0.2,
          stamp: { text: 'RÁJ!', x: 0.25, y: 0.24, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Zavařovačky a špek až ke stropu! Beru všechno!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#2b1912', '#4d2b18');
            // Shelves of jars
            var shelfCols = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#9b5de5'];
            for (var row = 0; row < 2; row++) {
              var sy = h * (0.36 + row * 0.22);
              ctx.fillStyle = '#6e4220'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
              ctx.fillRect(w * 0.08, sy, w * 0.84, 12); ctx.strokeRect(w * 0.08, sy, w * 0.84, 12);
              for (var j = 0; j < 5; j++) {
                drawJar(ctx, w * (0.18 + j * 0.16), sy - 22, u / 520, shelfCols[(j + row * 2) % 5], true);
              }
            }
            drawPepa(ctx, w * 0.5, h * 0.64, u / 310, { mood: 'grin', t: t, headOnly: true });
            drawStarburst(ctx, w * 0.46, h * 0.58, 12 + Math.sin(t * 10) * 3, 4, 4, COL.neonY, null);
            drawStarburst(ctx, w * 0.56, h * 0.58, 12 + Math.cos(t * 10) * 3, 4, 4, COL.neonY, null);
          }
        }
      ]
    },

    pre_l35: {
      title: 'RYCHLOVKA: PŘIPITEJ BALANC',
      beats: [
        {
          dur: 2.4,
          cue: 'slurp',
          shake: 0.2,
          stamp: { text: 'HIC!', x: 0.74, y: 0.25, bg: COL.neonM, col: '#ffffff', rot: 0.14 },
          text: '„Jen malinko ochutnám... jé, ten sklep se houpe!“',
          draw: function (ctx, w, h, u, t) {
            ctx.save();
            ctx.translate(w * 0.5, h * 0.5);
            ctx.rotate(Math.sin(t * 3.5) * 0.09);
            ctx.translate(-w * 0.5, -h * 0.5);
            drawSkyBg(ctx, w, h, '#2b1429', '#4f2238');
            // Bubbling demijohn
            ctx.fillStyle = '#3c8d5c'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(w * 0.66, h * 0.56, u * 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillRect(w * 0.66 - 14, h * 0.36, 28, 34); ctx.strokeRect(w * 0.66 - 14, h * 0.36, 28, 34);
            // Bubbles
            for (var b = 0; b < 5; b++) {
              var by = h * 0.34 - ((t * 50 + b * 24) % 90);
              ctx.fillStyle = 'rgba(255,200,255,0.7)';
              ctx.beginPath(); ctx.arc(w * 0.66 + Math.sin(t * 5 + b) * 14, by, 7, 0, Math.PI * 2); ctx.fill();
            }
            drawPepa(ctx, w * 0.34, h * 0.54, u / 310, { mood: 'dizzy', t: t });
            ctx.restore();
          }
        },
        {
          dur: 2.4,
          cue: 'clink',
          shake: 0.3,
          stamp: { text: 'CINK!', x: 0.24, y: 0.26, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Hlavně nerozbít ani jednu sklenici, škyt!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#241422', '#42202e');
            ctx.fillStyle = '#523426'; ctx.fillRect(0, h * 0.68, w, h * 0.32);
            var tilt = Math.sin(t * 5.5) * 0.22;
            drawPepa(ctx, w * 0.42, h * 0.58, u / 330, { mood: 'dizzy', t: t });
            // Wobbling tower of jars
            ctx.save();
            ctx.translate(w * 0.56, h * 0.58);
            ctx.rotate(tilt);
            var cols = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a'];
            for (var i = 0; i < 4; i++) {
              drawJar(ctx, Math.sin(t * 8 + i) * 4, -i * (u * 0.088), u / 520, cols[i], false);
            }
            ctx.restore();
          }
        }
      ]
    },

    pre_l40: {
      title: 'RYCHLOVKA: BATERKA VE TMĚ',
      beats: [
        {
          dur: 2.4,
          cue: 'zap',
          shake: 0.5,
          stamp: { text: 'CVAK!', x: 0.74, y: 0.25, bg: '#38bdf8', col: COL.ink, rot: 0.14 },
          text: '„Sakra, pojistky! Tma jak v pytli!“',
          draw: function (ctx, w, h, u, t) {
            var flash = t < 0.25 ? '#26344a' : '#08060d';
            drawSkyBg(ctx, w, h, flash, '#050308');
            // Fuse box
            ctx.fillStyle = '#475569'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            roundRectPath(ctx, w * 0.36, h * 0.28, u * 0.28, u * 0.32, 8);
            ctx.fill(); ctx.stroke();
            if (t < 0.55) drawSparks(ctx, w * 0.5, h * 0.44, t * 2, 10, '#38bdf8');
            // Pepa's glowing yellow eyes in the dark
            ctx.fillStyle = COL.neonY;
            ctx.beginPath();
            ctx.ellipse(w * 0.26, h * 0.58, 12, 10, 0, 0, Math.PI * 2);
            ctx.ellipse(w * 0.32, h * 0.58, 12, 10, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = COL.ink;
            ctx.beginPath(); ctx.arc(w * 0.26, h * 0.58, 4, 0, Math.PI * 2); ctx.arc(w * 0.32, h * 0.58, 4, 0, Math.PI * 2); ctx.fill();
          }
        },
        {
          dur: 2.4,
          cue: 'pop',
          shake: 0.15,
          stamp: { text: 'PST!', x: 0.24, y: 0.25, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Dělej okurku, Pepo, vůbec se nehýbej!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#090710', '#161224');
            // Landlord in boxers on left with flashlight
            drawLandlord(ctx, w * 0.24, h * 0.54, u / 340, { mode: 'boxers', t: t });
            // Flashlight cone sweeping toward jar
            var sweep = Math.sin(t * 2.6) * 0.12;
            ctx.save();
            ctx.translate(w * 0.33, h * 0.52);
            ctx.rotate(sweep);
            var cg = ctx.createLinearGradient(0, 0, u * 0.65, 0);
            cg.addColorStop(0, 'rgba(255,245,170,0.62)');
            cg.addColorStop(1, 'rgba(255,245,170,0.02)');
            ctx.fillStyle = cg;
            ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(u * 0.65, -u * 0.24); ctx.lineTo(u * 0.65, u * 0.24); ctx.lineTo(0, 8); ctx.closePath(); ctx.fill();
            ctx.restore();
            // Big pickle jar with Pepa squeezed inside!
            ctx.save();
            ctx.translate(w * 0.72, h * 0.52);
            ctx.fillStyle = 'rgba(130, 210, 120, 0.35)';
            ctx.strokeStyle = '#d8f3dc'; ctx.lineWidth = 4;
            roundRectPath(ctx, -46, -62, 92, 124, 18); ctx.fill(); ctx.stroke();
            drawPepa(ctx, -6, 6, u / 420, { mood: 'jar', t: t, headOnly: true, noTail: true });
            ctx.fillStyle = '#e63946'; ctx.strokeStyle = COL.ink;
            roundRectPath(ctx, -50, -76, 100, 18, 5); ctx.fill(); ctx.stroke();
            ctx.restore();
          }
        }
      ]
    },

    world_w5: {
      title: 'SVĚT 5: TEPELNÉ ČERPADLO',
      beats: [
        {
          dur: 2.6,
          cue: 'crunch',
          shake: 0.5,
          stamp: { text: 'KŘUP!', x: 0.74, y: 0.25, bg: COL.orange, col: '#ffffff', rot: 0.14 },
          text: '„Sklep vybranej. Jdem ještě hlouběji pod zahradu!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#241410', '#3d2219');
            // Brick cellar wall on left, dark soil on right
            ctx.fillStyle = '#7c3626'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 3;
            for (var by = 0; by < h; by += 36) {
              for (var bx = 0; bx < w * 0.45; bx += 64) {
                var ox = (Math.floor(by / 36) % 2) * 32;
                ctx.fillRect(bx - ox, by, 62, 34); ctx.strokeRect(bx - ox, by, 62, 34);
              }
            }
            ctx.fillStyle = '#2e1b12'; ctx.fillRect(w * 0.45, 0, w * 0.55, h);
            drawStarburst(ctx, w * 0.45, h * 0.52, u * 0.2, u * 0.13, 12, '#140c0a', COL.ink);
            drawPepa(ctx, lerp(w * 0.34, w * 0.54, easeOutCubic(clamp(t * 0.9, 0, 1))), h * 0.52, u / 330, { mood: 'leap', t: t });
            drawSparks(ctx, w * 0.47, h * 0.52, t, 8, '#a35d42');
          }
        },
        {
          dur: 2.6,
          cue: 'hiss',
          shake: 0.25,
          stamp: { text: 'AHA!', x: 0.24, y: 0.25, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Tepelný čerpadlo! Udělám si v hnízdě tropy!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1a1014', '#2c191a');
            // Glowing hot (red-orange) and cold (cyan-blue) ground collector pipes
            var pulse = 0.65 + Math.sin(t * 8) * 0.35;
            ctx.lineCap = 'round';
            // Cold pipe
            ctx.strokeStyle = '#00b4d8'; ctx.lineWidth = 22;
            ctx.beginPath(); ctx.moveTo(0, h * 0.34); ctx.lineTo(w, h * 0.34); ctx.stroke();
            ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(0, h * 0.34 - 11); ctx.lineTo(w, h * 0.34 - 11); ctx.moveTo(0, h * 0.34 + 11); ctx.lineTo(w, h * 0.34 + 11); ctx.stroke();
            // Hot pipe
            ctx.strokeStyle = 'rgba(255, 80, 40, ' + pulse + ')'; ctx.lineWidth = 34;
            ctx.beginPath(); ctx.moveTo(0, h * 0.58); ctx.lineTo(w, h * 0.58); ctx.stroke();
            ctx.strokeStyle = '#ff5938'; ctx.lineWidth = 22;
            ctx.beginPath(); ctx.moveTo(0, h * 0.58); ctx.lineTo(w, h * 0.58); ctx.stroke();
            ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(0, h * 0.58 - 11); ctx.lineTo(w, h * 0.58 - 11); ctx.moveTo(0, h * 0.58 + 11); ctx.lineTo(w, h * 0.58 + 11); ctx.stroke();
            drawPepa(ctx, w * 0.5, h * 0.46, u / 320, { mood: 'grin', t: t });
          }
        }
      ]
    },

    pre_l45: {
      title: 'RYCHLOVKA: PARNÍ RODEO',
      beats: [
        {
          dur: 2.4,
          cue: 'hiss',
          shake: 0.55,
          stamp: { text: 'SYK!', x: 0.74, y: 0.25, bg: '#ffffff', col: COL.ink, rot: 0.14 },
          text: '„Tenhle ventil to už nedává, pozor na páru!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#241418', '#42201d');
            // Copper pipe & red valve wheel
            ctx.fillStyle = '#c96f3b'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.fillRect(0, h * 0.54, w, 34); ctx.strokeRect(0, h * 0.54, w, 34);
            ctx.save();
            ctx.translate(w * 0.56, h * 0.54);
            ctx.rotate(t * 9);
            ctx.strokeStyle = '#e63946'; ctx.lineWidth = 8;
            ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(28, 0); ctx.moveTo(0, -28); ctx.lineTo(0, 28); ctx.stroke();
            ctx.restore();
            drawSteam(ctx, w * 0.56, h * 0.5, t * 1.5, 10, 0.2, -1.2);
            drawPepa(ctx, w * 0.28, h * 0.48, u / 340, { mood: 'scared', t: t });
          }
        },
        {
          dur: 2.4,
          cue: 'cackle',
          shake: 0.5,
          stamp: { text: 'JÍHÁ!', x: 0.25, y: 0.25, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Parní raketa! Krtci, uhněte z cesty!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#1f1218', '#4a211c');
            drawSpeedLines(ctx, w * 0.75, h * 0.48, u * 0.9, 20, 'rgba(255,255,255,0.18)', t * 1.2);
            var rx = lerp(w * 0.26, w * 0.62, easeOutCubic(clamp(t * 0.85, 0, 1)));
            var ry = h * 0.54 + Math.sin(t * 20) * 6;
            // Flying copper pipe rocket
            ctx.fillStyle = '#c96f3b'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            roundRectPath(ctx, rx - 70, ry, 140, 28, 10); ctx.fill(); ctx.stroke();
            drawSteam(ctx, rx - 74, ry + 14, t * 1.8, 9, -1.3, 0);
            drawPepa(ctx, rx + 4, ry - 26, u / 330, { mood: 'leap', t: t });
          }
        }
      ]
    },

    pre_l50: {
      title: 'VELKÉ FINÁLE: TERMOSTATOVÁ VÁLKA',
      beats: [
        {
          dur: 1.9,
          cue: 'clink',
          shake: 0.35,
          stamp: { text: 'BRRR!', x: 0.74, y: 0.24, bg: '#38bdf8', col: COL.ink, rot: 0.12 },
          text: '„Proč je tu jak v mrazáku?! Topím naplno!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#0f2744', '#2b5876');
            // Icicles at top
            ctx.fillStyle = '#bae6fd';
            for (var ix = 20; ix < w; ix += 58) {
              ctx.beginPath(); ctx.moveTo(ix, h * 0.12); ctx.lineTo(ix + 16, h * 0.12 + 34 + (ix % 20)); ctx.lineTo(ix + 32, h * 0.12); ctx.closePath(); ctx.fill();
            }
            // Thermostat on wall
            ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            roundRectPath(ctx, w * 0.66, h * 0.36, 68, 68, 12); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.arc(w * 0.66 + 34, h * 0.36 + 34, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            drawLandlord(ctx, w * 0.4, h * 0.54, u / 300, { mode: 'freezing', t: t });
          }
        },
        {
          dur: 1.9,
          cue: 'cackle_win',
          shake: 0.15,
          stamp: { text: 'AÁÁH!', x: 0.24, y: 0.24, bg: COL.neonY, col: COL.ink, rot: -0.14 },
          text: '„Dole pěkně třicet stupňů, díky za topení, šéfe!“',
          draw: function (ctx, w, h, u, t) {
            drawSkyBg(ctx, w, h, '#4a1810', '#9c3d1e');
            // Warm glowing pipe behind nest
            ctx.strokeStyle = '#ff6b35'; ctx.lineWidth = 24;
            ctx.beginPath(); ctx.moveTo(0, h * 0.42); ctx.lineTo(w, h * 0.42); ctx.stroke();
            // Cozy dandelion nest
            ctx.fillStyle = '#e9c46a'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.66, u * 0.28, u * 0.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            drawPepa(ctx, w * 0.46, h * 0.52, u / 300, { mood: 'cool', t: t, trunks: 'swim', sunglasses: true });
            // Tropical cocktail glass
            ctx.save();
            ctx.translate(w * 0.66, h * 0.54);
            ctx.fillStyle = '#ff2bd6'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(-16, -16); ctx.lineTo(16, -16); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 22); ctx.moveTo(-10, 22); ctx.lineTo(10, 22); ctx.stroke();
            ctx.restore();
          }
        },
        {
          dur: 1.85,
          cue: 'hiss',
          shake: 0.5,
          stamp: { text: 'DO BOJE!', x: 0.5, y: 0.48, bg: COL.neonM, col: '#ffffff', rot: -0.08 },
          text: '„Teď mu ukradnu i poslední stupeň tepla!“',
          draw: function (ctx, w, h, u, t) {
            // Dramatic split-screen: cold upstairs left, hot downstairs right
            ctx.fillStyle = '#14365c'; ctx.fillRect(0, 0, w * 0.5, h);
            ctx.fillStyle = '#7a1f18'; ctx.fillRect(w * 0.5, 0, w * 0.5, h);
            // Jagged comic divider
            ctx.strokeStyle = COL.neonY; ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(w * 0.52, 0); ctx.lineTo(w * 0.47, h * 0.35); ctx.lineTo(w * 0.53, h * 0.62); ctx.lineTo(w * 0.48, h);
            ctx.stroke();
            drawLandlord(ctx, w * 0.25, h * 0.52, u / 350, { mode: 'freezing', t: t });
            drawPepa(ctx, w * 0.74, h * 0.54, u / 340, { mood: 'cool', t: t, flip: true, trunks: 'swim', sunglasses: true });
          }
        }
      ]
    }
  };

  // ---- Word-wrapped comic speech bubble ----
  function drawSpeechBubble(ctx, text, w, h, barBot, t) {
    if (!text) return;
    var pop = easeOutBack(clamp(t * 5, 0, 1));
    var padX = Math.max(16, w * 0.04);
    var maxW = Math.min(w - padX * 2, 620);
    var fontSize = clamp(Math.round(Math.min(w, h) * 0.04), 15, 22);
    ctx.font = '800 ' + fontSize + 'px ' + FONT_BODY;

    // Wrap lines
    var words = text.split(' ');
    var lines = [];
    var line = '';
    var innerW = maxW - 36;
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > innerW && line) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);

    var lh = fontSize * 1.32;
    var bh = lines.length * lh + 24;
    var bx = (w - maxW) * 0.5;
    var by = h - barBot - bh - 14;

    ctx.save();
    ctx.translate(bx + maxW * 0.5, by + bh * 0.5);
    ctx.scale(0.92 + pop * 0.08, 0.92 + pop * 0.08);
    ctx.translate(-(bx + maxW * 0.5), -(by + bh * 0.5));

    // Drop shadow
    roundRectPath(ctx, bx + 4, by + 5, maxW, bh, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fill();

    // Comic paper bubble
    roundRectPath(ctx, bx, by, maxW, bh, 16);
    ctx.fillStyle = COL.paper;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = COL.ink;
    ctx.stroke();

    // Text
    ctx.fillStyle = COL.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var li = 0; li < lines.length; li++) {
      ctx.fillText(lines[li], bx + maxW * 0.5, by + 12 + (li + 0.5) * lh);
    }
    ctx.restore();
  }

  // ---- Active player singleton guard ----
  var activeHandle = null;

  function play(cutsceneId, options) {
    options = options || {};
    var force = !!options.force;
    var onDone = typeof options.onDone === 'function' ? options.onDone : function () {};
    var audio = options.audio || null;

    var def = cutsceneId && CUTSCENES[cutsceneId];
    if (!def || (!force && hasSeen(cutsceneId))) {
      onDone();
      return { destroy: function () {} };
    }

    if (activeHandle && typeof activeHandle.destroy === 'function') {
      try { activeHandle.destroy(); } catch (e) {}
    }

    var doc = root.document;
    if (!doc || !doc.body) {
      markSeen(cutsceneId);
      onDone();
      return { destroy: function () {} };
    }

    var overlay = doc.createElement('div');
    overlay.setAttribute('data-sycak-cutscene', cutsceneId);
    overlay.style.cssText =
      'position:fixed;inset:0;z-index:9999;background:#09050c;overflow:hidden;' +
      'touch-action:manipulation;-webkit-user-select:none;user-select:none;cursor:pointer;';

    var canvas = doc.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    overlay.appendChild(canvas);

    var skipBtn = doc.createElement('button');
    skipBtn.type = 'button';
    skipBtn.textContent = 'Přeskočit >>';
    skipBtn.style.cssText =
      'position:absolute;top:max(12px,env(safe-area-inset-top,12px));right:14px;z-index:3;' +
      'padding:10px 18px;min-height:44px;border:3px solid #120b08;border-radius:12px;' +
      'background:#ffe600;color:#120b08;font:800 16px ' + FONT_BODY + ';' +
      'box-shadow:0 4px 0 #120b08;cursor:pointer;letter-spacing:0.3px;';
    overlay.appendChild(skipBtn);

    doc.body.appendChild(overlay);

    var ctx = canvas.getContext('2d');
    var rafId = 0;
    var destroyed = false;
    var finished = false;
    var beatIdx = 0;
    var beatStart = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
    var lastCueIdx = -1;
    var w = 360, h = 640, dpr = 1;

    function resize() {
      w = Math.max(240, root.innerWidth || overlay.clientWidth || 360);
      h = Math.max(240, root.innerHeight || overlay.clientHeight || 640);
      dpr = Math.min(2, root.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    resize();

    function finish() {
      if (finished) return;
      finished = true;
      markSeen(cutsceneId);
      destroy();
      onDone();
    }

    function advanceBeat() {
      if (finished || destroyed) return;
      if (beatIdx + 1 < def.beats.length) {
        beatIdx++;
        beatStart = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
      } else {
        finish();
      }
    }

    function onSkipClick(ev) {
      if (ev) {
        ev.preventDefault();
        ev.stopPropagation();
      }
      finish();
    }

    function onOverlayTap(ev) {
      if (ev && ev.target === skipBtn) return;
      advanceBeat();
    }

    function onKeyDown(ev) {
      if (!ev) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        finish();
      } else if (ev.key === ' ' || ev.key === 'Enter' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        advanceBeat();
      }
    }

    skipBtn.addEventListener('click', onSkipClick);
    overlay.addEventListener('click', onOverlayTap);
    root.addEventListener('resize', resize);
    root.addEventListener('keydown', onKeyDown);

    function render(now) {
      if (destroyed) return;
      var ts = typeof now === 'number' ? now : Date.now();
      var beat = def.beats[beatIdx];
      var elapsed = Math.max(0, (ts - beatStart) / 1000);

      if (lastCueIdx !== beatIdx) {
        lastCueIdx = beatIdx;
        playAudioCue(audio, beat.cue);
      }

      if (elapsed >= beat.dur) {
        if (beatIdx + 1 < def.beats.length) {
          beatIdx++;
          beatStart = ts;
          beat = def.beats[beatIdx];
          elapsed = 0;
          lastCueIdx = beatIdx;
          playAudioCue(audio, beat.cue);
        } else {
          finish();
          return;
        }
      }

      var u = Math.min(w, h);
      var barTop = Math.max(58, h * 0.11);
      var barBot = Math.max(52, h * 0.11);
      var shakeAmp = (beat.shake || 0) * Math.max(0, 1 - elapsed * 2.8) * 14;
      var sx = shakeAmp ? (Math.random() - 0.5) * shakeAmp : 0;
      var sy = shakeAmp ? (Math.random() - 0.5) * shakeAmp : 0;
      var zoom = 1 + (elapsed / beat.dur) * 0.045;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#09050c';
      ctx.fillRect(0, 0, w, h);

      // Scene clipped between letterbox bars with subtle zoom & shake
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, barTop, w, h - barTop - barBot);
      ctx.clip();
      ctx.translate(w * 0.5 + sx, h * 0.5 + sy);
      ctx.scale(zoom, zoom);
      ctx.translate(-w * 0.5, -h * 0.5);

      beat.draw(ctx, w, h, u, elapsed);

      // Subtle dark vignette
      var vig = ctx.createRadialGradient(w * 0.5, h * 0.48, u * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();

      // Comic onomatopoeia stamp
      if (beat.stamp) {
        drawStamp(
          ctx,
          beat.stamp.text,
          w * beat.stamp.x,
          Math.max(barTop + 42, h * beat.stamp.y),
          clamp(u / 540, 0.72, 1.15),
          beat.stamp.rot,
          beat.stamp.bg,
          beat.stamp.col,
          elapsed
        );
      }

      // Speech bubble
      drawSpeechBubble(ctx, beat.text, w, h, barBot, elapsed);

      // Cinematic black letterbox bars
      ctx.fillStyle = '#09050c';
      ctx.fillRect(0, 0, w, barTop);
      ctx.fillRect(0, h - barBot, w, barBot);
      ctx.fillStyle = COL.neonY;
      ctx.fillRect(0, barTop - 2, w, 2);
      ctx.fillRect(0, h - barBot, w, 2);

      // Top title badge
      ctx.font = '900 ' + clamp(Math.round(u * 0.044), 17, 26) + 'px ' + FONT_TITLE;
      ctx.fillStyle = COL.neonY;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.title, 16, barTop * 0.54);

      // Bottom beat progress pills & tap hint
      var pillCount = def.beats.length;
      var pillW = 46, pillGap = 10;
      var totalW = pillCount * pillW + (pillCount - 1) * pillGap;
      var startX = (w - totalW) * 0.5;
      var py = h - barBot * 0.62;
      for (var p = 0; p < pillCount; p++) {
        var px = startX + p * (pillW + pillGap);
        roundRectPath(ctx, px, py, pillW, 6, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fill();
        var fillFrac = p < beatIdx ? 1 : p === beatIdx ? clamp(elapsed / beat.dur, 0, 1) : 0;
        if (fillFrac > 0) {
          roundRectPath(ctx, px, py, pillW * fillFrac, 6, 3);
          ctx.fillStyle = COL.neonY;
          ctx.fill();
        }
      }
      ctx.font = '700 12px ' + FONT_BODY;
      ctx.fillStyle = 'rgba(245,235,214,0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Ťukni pro další', w * 0.5, h - barBot * 0.26);

      ctx.restore();
      rafId = root.requestAnimationFrame(render);
    }

    rafId = root.requestAnimationFrame(render);

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId && root.cancelAnimationFrame) root.cancelAnimationFrame(rafId);
      skipBtn.removeEventListener('click', onSkipClick);
      overlay.removeEventListener('click', onOverlayTap);
      root.removeEventListener('resize', resize);
      root.removeEventListener('keydown', onKeyDown);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (activeHandle && activeHandle.destroy === destroy) activeHandle = null;
    }

    activeHandle = { destroy: destroy };
    return activeHandle;
  }

  root.SYCAK_CUTSCENES = {
    hasSeen: hasSeen,
    markSeen: markSeen,
    resetSeen: resetSeen,
    getCutsceneForLevel: getCutsceneForLevel,
    play: play,
    list: function () { return Object.keys(CUTSCENES); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
