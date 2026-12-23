// Speciál L20: "Majzni Syčáka!" (window.SpecialWhack)
// Obrácení rolí! Hraješ za pana domácího s gumovou palicí proti vysmátýmu Pepovi v garáži.
// API: window.SpecialWhack.mount(container, { onWin, onFail, onExit, audio, targetHits }) -> { destroy, restart, snapshot }
// Obsahuje i EggShooter-kompatibilní třídu SpecialWhack.Game(G, sfx, persist, onExit).
(function (global) {
  'use strict';

  const W = 540;
  const H = 960;
  const INK = '#160d18';
  const PAPER = '#fff7e6';
  const NEON_Y = '#ffe600';
  const NEON_M = '#ff2bd6';
  const FONT_T = '"Bangers", "Comic Relief", "Impact", sans-serif';
  const FONT_B = '"Comic Relief", "Nunito", system-ui, sans-serif';

  const QUIPS_HIT = ['PRÁSK!', 'BÁC!', 'AU, MOJE HLAVA!', 'TREFIL JSI MĚ!', 'ŠLUPKA!'];
  const QUIPS_GOLD = ['ZLATÁ ŠLUPKA! +2', 'MEGA BÁC! +2', 'BOULE JAK MELOUN! +2'];
  const QUIPS_TAUNT = ['HEHE!', 'VEDLE!', 'POMALEJ!', 'CHACHA!'];
  const QUIPS_CAT = ['MŇAU! TO BYLA MICKA!', 'KOČKU NEBIJ!', 'DRÁPY!'];
  const QUIPS_PAINT = ['BARVA V KSICHTĚ!', 'ŠPLOUCH! NEONOVÁ SPRCHA!', 'TO SE NEVYPERE!'];

  const HOLES = [
    { id: 'exhaust', label: 'VÝFUK', x: 145, y: 270, col: '#475569' },
    { id: 'trunk',   label: 'KUFR', x: 395, y: 270, col: '#b91c1c' },
    { id: 'drain',   label: 'KANÁL', x: 145, y: 475, col: '#334155' },
    { id: 'crate',   label: 'BEDNA', x: 395, y: 475, col: '#92400e' },
    { id: 'barrel',  label: 'OLEJOVÝ SUD', x: 145, y: 685, col: '#1d4ed8' },
    { id: 'tire',    label: 'PNEUMATIKA', x: 395, y: 685, col: '#18181b' },
  ];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function hitRect(r, p) {
    return !!r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  }

  function comicText(ctx, text, x, y, size, fill, stroke, opts) {
    const o = opts || {};
    ctx.save();
    ctx.font = '900 ' + size + 'px ' + (o.font || FONT_T);
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'middle';
    ctx.lineJoin = 'round';
    if (o.shadow) {
      ctx.fillStyle = o.shadow;
      ctx.fillText(text, x + 3, y + 4);
    }
    ctx.lineWidth = o.lw || Math.max(4, size * 0.22);
    ctx.strokeStyle = stroke || INK;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill || NEON_Y;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawBtn(ctx, r, label, opts) {
    const o = opts || {};
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, r.x + 3, r.y + 5, r.w, r.h, 16);
    ctx.fill();
    const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    if (o.alt) {
      g.addColorStop(0, '#3a2d4c');
      g.addColorStop(1, '#20162d');
    } else {
      g.addColorStop(0, '#ffe84d');
      g.addColorStop(1, '#f59e0b');
    }
    ctx.fillStyle = g;
    rr(ctx, r.x, r.y, r.w, r.h, 16);
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    comicText(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, o.size || 24, o.alt ? '#fff7e6' : INK, o.alt ? INK : '#fff7e6', { lw: o.alt ? 4 : 2.5 });
    ctx.restore();
  }

  function safeAudio(audio, name, ...args) {
    try {
      if (audio && typeof audio[name] === 'function') {
        audio[name](...args);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function makeSynthFallback() {
    let ac = null;
    function beep(freq, dur, type, vol, endFreq) {
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return;
        if (!ac) ac = new AC();
        if (ac.state === 'suspended') ac.resume();
        const o = ac.createOscillator();
        const g = ac.createGain();
        o.type = type || 'triangle';
        o.frequency.setValueAtTime(freq, ac.currentTime);
        if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, ac.currentTime + dur);
        g.gain.setValueAtTime(vol || 0.11, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(); o.stop(ac.currentTime + dur);
      } catch (_) {}
    }
    return {
      bonk() { beep(220, 0.11, 'square', 0.12, 90); },
      miss() { beep(160, 0.08, 'sine', 0.06, 120); },
      bad() { beep(300, 0.24, 'sawtooth', 0.12, 110); },
      win() { beep(440, 0.12, 'triangle', 0.12, 660); setTimeout(() => beep(660, 0.22, 'triangle', 0.14, 900), 110); },
      fail() { beep(240, 0.18, 'sawtooth', 0.11, 130); setTimeout(() => beep(140, 0.3, 'sawtooth', 0.11, 75), 160); },
    };
  }

  class SpecialWhackGame {
    constructor(G, sfx, persist, onExit, opts) {
      this.G = G || { save: { muted: false } };
      this.sfx = sfx || {};
      this.persist = typeof persist === 'function' ? persist : () => {};
      this.onExit = typeof onExit === 'function' ? onExit : () => {};
      this.opts = opts || {};
      this.targetHits = this.opts.targetHits || 18;
      this.synth = makeSynthFallback();
      this.ui = {};
      this.phase = 'intro'; // intro | play | won | failed
      this.resetRunState();
    }

    start() { this.openIntro(); }
    openIntro() { this.phase = 'intro'; this.resetRunState(); }

    resetRunState() {
      this.t = 0;
      this.timeLeft = 50;
      this.hits = 0;
      this.score = 0;
      this.combo = 0;
      this.hearts = 3;
      this.maxHearts = 3;
      this.shake = 0;
      this.paintSplashT = 0;
      this.spawnTimer = 0.55;
      this.mallets = []; // active swing animations
      this.particles = [];
      this.popups = [];
      this.slots = HOLES.map((h) => ({
        hole: h,
        kind: null, // 'pepa' | 'gold' | 'cat' | 'paint'
        state: 'idle', // idle | up | bonked
        prog: 0, // 0..1 popup height
        stayT: 0,
        bonkT: 0,
        taunt: '',
      }));
      this.resultSent = false;
    }

    startRun() {
      this.resetRunState();
      this.phase = 'play';
      safeAudio(this.sfx, 'click');
    }

    addPopup(text, x, y, color) {
      this.popups.push({ text, x, y, vy: -56, t: 0, dur: 1.05, color: color || NEON_Y });
    }

    emitStars(x, y, color, count) {
      for (let i = 0; i < (count || 12); i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 80 + Math.random() * 190;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 60,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
          color: color || NEON_Y,
          r: 3 + Math.random() * 4,
        });
      }
    }

    _spawnPop() {
      const idle = this.slots.filter((s) => s.state === 'idle');
      if (!idle.length) return;
      const slot = pick(idle);
      const roll = Math.random();
      let kind = 'pepa';
      if (roll < 0.16) kind = 'cat';
      else if (roll < 0.28) kind = 'paint';
      else if (roll < 0.44) kind = 'gold';
      slot.kind = kind;
      slot.state = 'up';
      slot.prog = 0;
      const pace = 1 - clamp(this.hits / this.targetHits, 0, 0.8) * 0.42;
      slot.stayT = (kind === 'gold' ? 0.92 : (kind === 'pepa' ? 1.28 : 1.45)) * pace;
      slot.taunt = kind === 'pepa' || kind === 'gold' ? pick(QUIPS_TAUNT) : '';
    }

    onDown(p) {
      if (this.phase === 'intro') {
        if (hitRect(this.ui.startBtn, p)) { this.startRun(); return; }
        if (hitRect(this.ui.exitBtn, p)) { this._exit(); return; }
        this.startRun();
        return;
      }
      if (this.phase === 'won' || this.phase === 'failed') {
        if (hitRect(this.ui.retryBtn, p)) { this.startRun(); return; }
        if (hitRect(this.ui.exitBtn, p)) { this._exit(); return; }
        return;
      }
      if (hitRect(this.ui.hudExit, p)) { this._exit(); return; }
      if (hitRect(this.ui.hudRetry, p)) { this.startRun(); return; }

      // Swing rubber mallet at tap position!
      this.mallets.push({ x: p.x, y: p.y, t: 0, dur: 0.26 });

      // Check hole collision
      let struck = false;
      for (const slot of this.slots) {
        if (slot.state !== 'up' || slot.prog < 0.22) continue;
        const hx = slot.hole.x;
        const hy = slot.hole.y - 36 * slot.prog;
        if (Math.hypot(p.x - hx, p.y - hy) < 76) {
          struck = true;
          this._whackSlot(slot);
          break;
        }
      }
      if (!struck) {
        this.combo = 0;
        if (!safeAudio(this.sfx, 'click')) this.synth.miss();
      }
    }

    onMove() {}
    onUp() {}

    onKey(ev, down) {
      if (!down) return;
      if (ev.key === 'Escape') this._exit();
      if (ev.key === 'r' || ev.key === 'R') this.startRun();
      if ((ev.key === ' ' || ev.key === 'Enter') && this.phase === 'intro') this.startRun();
      // Keyboard shortcuts 1-6 for the 6 holes on desktop
      const idx = parseInt(ev.key, 10) - 1;
      if (this.phase === 'play' && idx >= 0 && idx < this.slots.length) {
        const h = this.slots[idx].hole;
        this.onDown({ x: h.x, y: h.y - 30 });
      }
    }

    _whackSlot(slot) {
      const hx = slot.hole.x;
      const hy = slot.hole.y - 34;
      slot.state = 'bonked';
      slot.bonkT = 0.36;

      if (slot.kind === 'pepa' || slot.kind === 'gold') {
        const add = slot.kind === 'gold' ? 2 : 1;
        this.hits = Math.min(this.targetHits, this.hits + add);
        this.combo++;
        this.score += (slot.kind === 'gold' ? 250 : 100) * this.combo;
        this.shake = 0.22;
        this.emitStars(hx, hy, slot.kind === 'gold' ? '#fde047' : '#4ade80', 16);
        this.addPopup(slot.kind === 'gold' ? pick(QUIPS_GOLD) : pick(QUIPS_HIT), hx, hy - 34, slot.kind === 'gold' ? NEON_Y : '#4ade80');
        if (!safeAudio(this.sfx, 'pickup')) this.synth.bonk();
        if (this.hits >= this.targetHits) {
          this._triggerWin();
        }
      } else if (slot.kind === 'cat') {
        this.hearts--;
        this.combo = 0;
        this.shake = 0.42;
        this.emitStars(hx, hy, '#ff4d6d', 16);
        this.addPopup(pick(QUIPS_CAT), hx, hy - 34, '#ff4d6d');
        if (!safeAudio(this.sfx, 'fail')) this.synth.bad();
        if (this.hearts <= 0) this._triggerFail('decoys');
      } else if (slot.kind === 'paint') {
        this.hearts--;
        this.combo = 0;
        this.shake = 0.45;
        this.paintSplashT = 2.0;
        this.emitStars(hx, hy, NEON_M, 24);
        this.addPopup(pick(QUIPS_PAINT), hx, hy - 34, NEON_M);
        if (!safeAudio(this.sfx, 'fail')) this.synth.bad();
        if (this.hearts <= 0) this._triggerFail('decoys');
      }
    }

    _triggerWin() {
      if (this.phase !== 'play') return;
      this.phase = 'won';
      if (!safeAudio(this.sfx, 'win')) this.synth.win();
      if (!this.resultSent) {
        this.resultSent = true;
        if (typeof this.opts.onWin === 'function') {
          this.opts.onWin({ score: this.score, hits: this.hits, timeLeft: Math.ceil(this.timeLeft) });
        }
      }
    }

    _triggerFail(reason) {
      if (this.phase !== 'play') return;
      this.phase = 'failed';
      this.failReason = reason || 'time';
      if (!safeAudio(this.sfx, 'fail')) this.synth.fail();
      if (!this.resultSent) {
        this.resultSent = true;
        if (typeof this.opts.onFail === 'function') {
          this.opts.onFail({ reason: this.failReason, score: this.score, hits: this.hits });
        }
      }
    }

    _exit() {
      safeAudio(this.sfx, 'click');
      if (typeof this.opts.onExit === 'function') this.opts.onExit();
      else this.onExit();
    }

    update(dt) {
      const stepDt = Math.min(dt, 0.05);
      this.t += stepDt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - stepDt);
      if (this.paintSplashT > 0) this.paintSplashT = Math.max(0, this.paintSplashT - stepDt);

      for (let i = this.mallets.length - 1; i >= 0; i--) {
        this.mallets[i].t += stepDt;
        if (this.mallets[i].t >= this.mallets[i].dur) this.mallets.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * stepDt; pt.y += pt.vy * stepDt; pt.vy += 460 * stepDt; pt.life -= stepDt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pp = this.popups[i];
        pp.t += stepDt; pp.y += pp.vy * stepDt;
        if (pp.t >= pp.dur) this.popups.splice(i, 1);
      }

      if (this.phase !== 'play') return;

      this.timeLeft = Math.max(0, this.timeLeft - stepDt);
      if (this.timeLeft <= 0) {
        this._triggerFail('time');
        return;
      }

      // Spawn new popups with escalating speed
      this.spawnTimer -= stepDt;
      if (this.spawnTimer <= 0) {
        this._spawnPop();
        const prog = clamp(this.hits / this.targetHits, 0, 1);
        this.spawnTimer = Math.max(0.32, 0.78 - prog * 0.36) + Math.random() * 0.22;
      }

      for (const s of this.slots) {
        if (s.state === 'up') {
          if (s.stayT > 0) {
            s.prog = Math.min(1, s.prog + stepDt * 6.5);
            s.stayT -= stepDt;
          } else {
            s.prog = Math.max(0, s.prog - stepDt * 5.2);
            if (s.prog <= 0) { s.state = 'idle'; s.kind = null; }
          }
        } else if (s.state === 'bonked') {
          s.bonkT -= stepDt;
          s.prog = Math.max(0, s.prog - stepDt * 4.0);
          if (s.bonkT <= 0) { s.state = 'idle'; s.kind = null; s.prog = 0; }
        }
      }
    }

    draw(ctx) {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate((Math.random() - 0.5) * 14 * this.shake, (Math.random() - 0.5) * 14 * this.shake);
      }

      // 1. Gritty comic garage floor & wall
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#2a2230');
      bg.addColorStop(0.28, '#3a303d');
      bg.addColorStop(1, '#1c1824');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Garage hazard stripes along top wall
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, 74, W, 22);
      ctx.fillStyle = INK;
      for (let x = -20; x < W + 40; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 74); ctx.lineTo(x + 20, 74); ctx.lineTo(x + 6, 96); ctx.lineTo(x - 14, 96);
        ctx.closePath(); ctx.fill();
      }

      // Concrete floor oil stains
      ctx.fillStyle = 'rgba(10,8,15,0.35)';
      ctx.beginPath(); ctx.ellipse(270, 390, 140, 50, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(260, 810, 175, 55, -0.1, 0, Math.PI * 2); ctx.fill();

      // 2. Draw all 6 garage holes + popping characters
      for (const slot of this.slots) {
        this._drawSlot(ctx, slot);
      }

      // 3. Swinging rubber mallets
      for (const m of this.mallets) {
        this._drawMallet(ctx, m);
      }

      // 4. Impact stars & comic popups
      for (const pt of this.particles) {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const pp of this.popups) {
        const a = clamp(1 - pp.t / pp.dur, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        comicText(ctx, pp.text, pp.x, pp.y, 24, pp.color, INK, { lw: 5 });
        ctx.restore();
      }

      // 5. Neon paint splatter overlay if player whacked a paint can!
      if (this.paintSplashT > 0) {
        const a = clamp(this.paintSplashT / 2.0, 0, 1) * 0.65;
        ctx.save();
        ctx.fillStyle = 'rgba(255,43,214,' + a.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(160, 310, 115, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(380, 540, 130, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(240, 680, 95, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 6. HUD & modals
      this._drawHUD(ctx);
      if (this.phase === 'intro') this._drawIntro(ctx);
      else if (this.phase === 'won' || this.phase === 'failed') this._drawEnd(ctx);

      ctx.restore();
    }

    _drawSlot(ctx, slot) {
      const h = slot.hole;
      ctx.save();
      ctx.translate(h.x, h.y);

      // Back rim of prop (tire/barrel/crate/exhaust/etc.)
      ctx.fillStyle = h.col;
      rr(ctx, -84, -18, 168, 72, 26); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();

      // Dark hole interior
      ctx.fillStyle = '#09060d';
      ctx.beginPath(); ctx.ellipse(0, 0, 66, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();

      // Clip character popping out from inside the hole
      if (slot.kind && slot.prog > 0.01) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-95, -135, 190, 145);
        ctx.clip();
        const py = 58 - slot.prog * 88;
        ctx.translate(0, py);
        if (slot.state === 'bonked') {
          ctx.scale(1.25, 0.65);
        }
        if (slot.kind === 'pepa' || slot.kind === 'gold') {
          this._drawPepaHead(ctx, slot.kind === 'gold', slot.state === 'bonked', slot.taunt);
        } else if (slot.kind === 'cat') {
          this._drawCatHead(ctx, slot.state === 'bonked');
        } else if (slot.kind === 'paint') {
          this._drawPaintCan(ctx);
        }
        ctx.restore();
      }

      // Front lip covering bottom of character
      ctx.fillStyle = h.col;
      ctx.beginPath();
      ctx.ellipse(0, 18, 76, 22, 0, 0, Math.PI);
      ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();

      // Label plate
      ctx.fillStyle = 'rgba(15,10,22,0.88)';
      rr(ctx, -64, 34, 128, 24, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(255,230,0,0.45)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.font = '800 12px ' + FONT_B;
      ctx.fillStyle = '#fde68a';
      ctx.textAlign = 'center';
      ctx.fillText(h.label, 0, 50);

      ctx.restore();
    }

    _drawPepaHead(ctx, golden, bonked, taunt) {
      // Shoulders + head
      ctx.fillStyle = golden ? '#f59e0b' : '#a86432';
      ctx.beginPath(); ctx.ellipse(0, 26, 36, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3.8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -14, 34, 28, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Ears
      ctx.beginPath(); ctx.arc(-26, -34, 10, 0, Math.PI * 2); ctx.arc(26, -34, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Golden crown for bonus Pepa
      if (golden) {
        ctx.fillStyle = NEON_Y;
        ctx.beginPath();
        ctx.moveTo(-18, -38); ctx.lineTo(-14, -56); ctx.lineTo(0, -45); ctx.lineTo(14, -56); ctx.lineTo(18, -38);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // Eyes (dizzy X when bonked, sneaky grin when up)
      if (bonked) {
        ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        for (const ex of [-11, 11]) {
          ctx.beginPath();
          ctx.moveTo(ex - 5, -23); ctx.lineTo(ex + 5, -13);
          ctx.moveTo(ex + 5, -23); ctx.lineTo(ex - 5, -13);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(-11, -18, 7, 0, Math.PI * 2); ctx.arc(11, -18, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(-10, -18, 3.2, 0, Math.PI * 2); ctx.arc(12, -18, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(-20, -28); ctx.lineTo(-4, -24); ctx.moveTo(20, -28); ctx.lineTo(4, -24); ctx.stroke();
      }
      // Big laughing mouth + sticking-out tongue
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath(); ctx.arc(0, -2, 13, 0, Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath(); ctx.ellipse(4, 10, 6, 8, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      if (taunt && !bonked) {
        comicText(ctx, taunt, 0, -56, 15, golden ? NEON_Y : '#fff7e6', INK, { lw: 3.5 });
      }
    }

    _drawCatHead(ctx, bonked) {
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.ellipse(0, 12, 32, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
      // Pointy ears
      ctx.beginPath(); ctx.moveTo(-26, -12); ctx.lineTo(-30, -40); ctx.lineTo(-8, -22); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(26, -12); ctx.lineTo(30, -40); ctx.lineTo(8, -22); ctx.fill(); ctx.stroke();
      // Eyes
      ctx.fillStyle = bonked ? '#ef4444' : '#facc15';
      ctx.beginPath(); ctx.ellipse(-11, -8, 6, 8, 0, 0, Math.PI * 2); ctx.ellipse(11, -8, 6, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      comicText(ctx, 'MICKA! NE!', 0, -52, 14, '#fda4af', INK, { lw: 3.5 });
    }

    _drawPaintCan(ctx) {
      ctx.fillStyle = '#cbd5e1';
      rr(ctx, -26, -34, 52, 62, 8); ctx.fill();
      ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
      // Neon magenta dripping paint on top
      ctx.fillStyle = NEON_M;
      rr(ctx, -26, -34, 52, 20, 6); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(-10, -10, 6, 0, Math.PI * 2); ctx.arc(12, -8, 7, 0, Math.PI * 2); ctx.fill();
      comicText(ctx, 'BARVA! NE!', 0, -50, 14, NEON_M, INK, { lw: 3.5 });
    }

    _drawMallet(ctx, m) {
      const p = m.t / m.dur;
      const swing = p < 0.35 ? -0.9 + (p / 0.35) * 1.35 : 0.45 - ((p - 0.35) / 0.65) * 0.6;
      ctx.save();
      ctx.translate(m.x + 36, m.y + 34);
      ctx.rotate(swing);
      ctx.globalAlpha = clamp(1 - p * 0.7, 0, 1);
      // Wooden handle
      ctx.fillStyle = '#b45309';
      rr(ctx, -8, -10, 16, 86, 6); ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
      // Chunky red rubber head
      ctx.fillStyle = '#dc2626';
      rr(ctx, -44, -44, 88, 42, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fca5a5';
      rr(ctx, -34, -38, 68, 10, 4); ctx.fill();
      ctx.restore();
    }

    _drawHUD(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(15,10,22,0.92)';
      ctx.fillRect(0, 0, W, 74);
      ctx.strokeStyle = NEON_Y; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 74); ctx.lineTo(W, 74); ctx.stroke();

      this.ui.hudExit = { x: 10, y: 14, w: 66, h: 44 };
      drawBtn(ctx, this.ui.hudExit, 'ZPĚT', { alt: true, size: 17 });
      this.ui.hudRetry = { x: W - 76, y: 14, w: 66, h: 44 };
      drawBtn(ctx, this.ui.hudRetry, '↻', { alt: true, size: 22 });

      comicText(ctx, '🔨 ' + this.hits + '/' + this.targetHits, 148, 36, 24, NEON_Y, INK, { lw: 4.5 });
      comicText(ctx, Math.ceil(this.timeLeft) + 's', 270, 36, 25, this.timeLeft < 10 ? '#ff4d6d' : '#fff7e6', INK, { lw: 4.5 });
      comicText(ctx, '❤'.repeat(Math.max(0, this.hearts)) + '✖'.repeat(Math.max(0, this.maxHearts - this.hearts)), 390, 36, 20, '#ff4d6d', INK, { lw: 4 });

      if (this.phase === 'play') {
        ctx.font = '800 13px ' + FONT_B;
        ctx.fillStyle = 'rgba(255,247,230,0.85)';
        ctx.textAlign = 'center';
        ctx.fillText('Majzni vysmátýho Pepu! Kočku Micku a plechovku barvy nech být!', W / 2, H - 24);
      }
      ctx.restore();
    }

    _drawIntro(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,6,16,0.8)';
      ctx.fillRect(0, 0, W, H);
      const px = 38, py = 200, pw = W - 76, ph = 490;
      ctx.fillStyle = PAPER;
      rr(ctx, px, py, pw, ph, 24); ctx.fill();
      ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();

      comicText(ctx, 'SPECIÁL · L20 · FINÁLE GARÁŽE', W / 2, py + 44, 18, NEON_M, INK, { lw: 4 });
      comicText(ctx, 'MAJZNI SYČÁKA!', W / 2, py + 94, 39, NEON_Y, INK, { lw: 6, shadow: INK });

      ctx.font = '800 16px ' + FONT_B;
      ctx.fillStyle = '#1e140e';
      ctx.textAlign = 'center';
      const lines = [
        'Role se obracejí! Hraješ za pana domácího',
        's pořádnou gumovou palicí!',
        'Majzni vysmátýho Pepu ' + this.targetHits + 'x,',
        'než ti zdrhne z garáže.',
        'Zlatej Pepa s korunkou je za 2 body.',
        'Kočku Micku a barvu NESMÍŠ trefit!',
      ];
      lines.forEach((l, i) => ctx.fillText(l, W / 2, py + 162 + i * 28));

      this.ui.startBtn = { x: px + 34, y: py + ph - 130, w: pw - 68, h: 56 };
      drawBtn(ctx, this.ui.startBtn, 'POPADNOUT PALICI!', { size: 25 });
      this.ui.exitBtn = { x: W / 2 - 90, y: py + ph - 62, w: 180, h: 44 };
      drawBtn(ctx, this.ui.exitBtn, 'ZPĚT DO MAPY', { alt: true, size: 18 });
      ctx.restore();
    }

    _drawEnd(ctx) {
      const won = this.phase === 'won';
      ctx.save();
      ctx.fillStyle = 'rgba(10,6,16,0.82)';
      ctx.fillRect(0, 0, W, H);
      const px = 38, py = 240, pw = W - 76, ph = 420;
      ctx.fillStyle = PAPER;
      rr(ctx, px, py, pw, ph, 24); ctx.fill();
      ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();

      comicText(ctx, won ? 'SYČÁK VYHNÁN!' : 'PEPA SE CHECHTÁ!', W / 2, py + 62, 36, won ? NEON_Y : '#ff4d6d', INK, { lw: 6, shadow: INK });
      ctx.font = '800 17px ' + FONT_B;
      ctx.fillStyle = '#1e140e';
      ctx.textAlign = 'center';
      const msg = won
        ? 'Pepa má bouli jak meloun a maže pryč z garáže!'
        : (this.failReason === 'decoys' ? 'Rozbil jsi kočku i barvu a Pepa ti ukradl klíčky!' : 'Vypršel čas! Pepa ti zamával z výfuku.');
      ctx.fillText(msg.slice(0, 46), W / 2, py + 135);
      if (msg.length > 46) ctx.fillText(msg.slice(46), W / 2, py + 162);

      comicText(ctx, 'SKÓRE: ' + this.score + ' · ZÁSAHY: ' + this.hits + '/' + this.targetHits, W / 2, py + 216, 22, '#0f172a', '#fde047', { lw: 3 });

      this.ui.retryBtn = { x: px + 34, y: py + ph - 134, w: pw - 68, h: 54 };
      drawBtn(ctx, this.ui.retryBtn, won ? 'HRÁT ZNOVA' : 'ZKUSIT ZNOVA', { size: 24 });
      this.ui.exitBtn = { x: W / 2 - 96, y: py + ph - 66, w: 192, h: 46 };
      drawBtn(ctx, this.ui.exitBtn, won ? 'POKRAČOVAT' : 'ZPĚT DO MAPY', { alt: true, size: 19 });
      ctx.restore();
    }

    snapshot() {
      return {
        phase: this.phase,
        hits: this.hits,
        target: this.targetHits,
        hearts: this.hearts,
        timeLeft: Math.ceil(this.timeLeft),
        score: this.score,
      };
    }
  }

  function mount(container, opts) {
    const o = opts || {};
    const host = typeof container === 'string' ? document.querySelector(container) : container;
    if (!host) throw new Error('SpecialWhack.mount: container not found');

    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0b0610;touch-action:none;user-select:none;';
    const canvas = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.cssText = 'display:block;max-width:100%;max-height:100%;aspect-ratio:9/16;touch-action:none;';
    wrap.appendChild(canvas);
    host.innerHTML = '';
    host.appendChild(wrap);

    const ctx = canvas.getContext('2d');
    const game = new SpecialWhackGame(null, o.audio || {}, null, o.onExit, o);
    game.openIntro();

    let rafId = 0;
    let last = performance.now();
    let destroyed = false;

    function toLogical(ev) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / (rect.width || 1)) * W,
        y: ((ev.clientY - rect.top) / (rect.height || 1)) * H,
      };
    }

    const onPointerDown = (ev) => { ev.preventDefault(); game.onDown(toLogical(ev)); };
    const onKeyDown = (ev) => game.onKey(ev, true);

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);

    function frame(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      game.update(dt);
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      game.draw(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(frame);
    }
    rafId = requestAnimationFrame(frame);

    return {
      game,
      restart() { game.startRun(); },
      snapshot() { return game.snapshot(); },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('keydown', onKeyDown);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      },
    };
  }

  global.SpecialWhack = { mount, Game: SpecialWhackGame };
})(typeof window !== 'undefined' ? window : globalThis);
