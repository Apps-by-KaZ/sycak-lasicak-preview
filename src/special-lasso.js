// Speciál L15: "Kabelový laso na klobásu" (window.SpecialLasso)
// Komiksová Canvas 2D minihra pro mobil i desktop.
// API: window.SpecialLasso.mount(container, { onWin, onFail, onExit, audio, targetSausages }) -> { destroy, restart, snapshot }
// Obsahuje i EggShooter-kompatibilní třídu SpecialLasso.Game(G, sfx, persist, onExit).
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

  const QUIPS_WIN_CATCH = ['UZENÁČ V KAPSE!', 'MŇAM, TO VONÍ!', 'SOUSED BUDE BREČET!', 'KABELOVÁ KLASIKA!', 'ZLATÁ KLOBÁSA!'];
  const QUIPS_CAT = ['MŇAU! TO NEBYLA KLOBÁSA!', 'KOČKA VRČÍ!', 'DRÁPY NA KABELU!'];
  const QUIPS_TRAP = ['CVAK! PAST!', 'ALARM ŘVE!', 'SOUSED UŽ BĚŽÍ!'];
  const QUIPS_MISS = ['VEDLE JAK TA JEDLE!', 'VÍTR TO SFOUKL!', 'TĚSNĚ VEDLE!'];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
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
        g.gain.setValueAtTime(vol || 0.1, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(); o.stop(ac.currentTime + dur);
      } catch (_) {}
    }
    return {
      throw() { beep(240, 0.16, 'sawtooth', 0.08, 520); },
      catch() { beep(520, 0.12, 'triangle', 0.12, 880); },
      bad() { beep(190, 0.28, 'sawtooth', 0.12, 95); },
      win() { beep(440, 0.12, 'triangle', 0.12, 660); setTimeout(() => beep(660, 0.22, 'triangle', 0.14, 880), 110); },
      fail() { beep(260, 0.18, 'sawtooth', 0.11, 140); setTimeout(() => beep(150, 0.3, 'sawtooth', 0.11, 80), 160); },
    };
  }

  class SpecialLassoGame {
    constructor(G, sfx, persist, onExit, opts) {
      this.G = G || { save: { muted: false } };
      this.sfx = sfx || {};
      this.persist = typeof persist === 'function' ? persist : () => {};
      this.onExit = typeof onExit === 'function' ? onExit : () => {};
      this.opts = opts || {};
      this.targetSausages = this.opts.targetSausages || 6;
      this.synth = makeSynthFallback();
      this.ui = {};
      this.phase = 'intro'; // intro | play | won | failed
      this.resetRunState();
    }

    start() { this.openIntro(); }
    openIntro() { this.phase = 'intro'; this.resetRunState(); }

    resetRunState() {
      this.t = 0;
      this.timeLeft = 65;
      this.caught = 0;
      this.score = 0;
      this.combo = 0;
      this.alarms = 0;
      this.maxAlarms = 3;
      this.wind = 0.25;
      this.windTarget = 0.35;
      this.windTimer = 3.5;
      this.shake = 0;
      this.flash = 0;
      this.pepaX = W * 0.5;
      this.pepaY = H - 148;
      this.pepaGrinT = 0;
      this.aiming = false;
      this.aimStart = null;
      this.aimCur = null;
      this.aimAngle = -Math.PI / 2;
      this.aimPower = 0.65;
      this.lasso = null; // { state: 'fly'|'reel'|'miss', x, y, vx, vy, caughtItem, pts }
      this.sparks = [];
      this.popups = [];
      this.sausages = [];
      this.hazards = [];
      this.smoke = [];
      this.resultSent = false;
      this._spawnInitialTargets();
    }

    _spawnInitialTargets() {
      this.sausages = [];
      for (let i = 0; i < 4; i++) {
        this._spawnSausage(i);
      }
      this.hazards = [
        { kind: 'cat', x: 110, y: 468, vx: 92, r: 30, dir: 1, phase: 0 },
        { kind: 'trap', x: 390, y: 318, vx: -62, r: 24, dir: -1, phase: 1.5 },
        { kind: 'hand', x: 260, y: 386, vx: 112, r: 28, dir: 1, phase: 3.1, activeT: 0 },
      ];
    }

    _spawnSausage(slot) {
      const laneY = [195, 255, 315, 225][slot % 4] + (Math.random() - 0.5) * 26;
      const golden = Math.random() < 0.22;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const speed = (58 + Math.random() * 58) * (golden ? 1.25 : 1);
      this.sausages.push({
        id: Math.random().toString(36).slice(2),
        x: 70 + Math.random() * (W - 140),
        y: laneY,
        vx: dir * speed,
        r: golden ? 25 : 28,
        golden,
        sway: Math.random() * Math.PI * 2,
        caught: false,
      });
    }

    startRun() {
      this.resetRunState();
      this.phase = 'play';
      safeAudio(this.sfx, 'click');
    }

    addPopup(text, x, y, color) {
      this.popups.push({ text, x, y, vy: -48, t: 0, dur: 1.25, color: color || NEON_Y });
    }

    emitSparks(x, y, color, count) {
      for (let i = 0; i < (count || 12); i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 190;
        this.sparks.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color: color || NEON_Y,
          r: 2.5 + Math.random() * 3.5,
        });
      }
    }

    throwLasso(angle, power) {
      if (this.lasso || this.phase !== 'play') return;
      const spd = 620 + clamp(power, 0.2, 1.0) * 520;
      this.lasso = {
        state: 'fly',
        x: this.pepaX + 18,
        y: this.pepaY - 46,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        t: 0,
        maxT: 0.92,
        caughtItem: null,
        loopR: 26,
      };
      this.emitSparks(this.pepaX + 18, this.pepaY - 46, '#38bdf8', 10);
      if (!safeAudio(this.sfx, 'click')) this.synth.throw();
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
      if (this.lasso) return;

      this.aiming = true;
      this.aimStart = { x: p.x, y: p.y };
      this.aimCur = { x: p.x, y: p.y };
      this._updateAimFromPoint(p);
    }

    onMove(p) {
      if (!this.aiming || this.phase !== 'play') return;
      this.aimCur = { x: p.x, y: p.y };
      this._updateAimFromPoint(p);
    }

    onUp() {
      if (!this.aiming || this.phase !== 'play') return;
      this.aiming = false;
      this.throwLasso(this.aimAngle, this.aimPower);
    }

    onKey(ev, down) {
      if (!down) return;
      if (ev.key === 'Escape') this._exit();
      if (ev.key === 'r' || ev.key === 'R') this.startRun();
      if ((ev.key === ' ' || ev.key === 'Enter') && this.phase === 'intro') this.startRun();
    }

    _updateAimFromPoint(p) {
      // Support both direct-aim (tap/drag above Pepa) and slingshot pullback (drag below start)
      const ox = this.pepaX + 18;
      const oy = this.pepaY - 46;
      const pullDy = p.y - (this.aimStart ? this.aimStart.y : p.y);
      let dx, dy, dist;
      if (pullDy > 28 && this.aimStart && this.aimStart.y > H * 0.56) {
        dx = this.aimStart.x - p.x;
        dy = this.aimStart.y - p.y;
        dist = Math.hypot(dx, dy);
        this.aimPower = clamp(dist / 170, 0.25, 1.0);
      } else {
        dx = p.x - ox;
        dy = p.y - oy;
        dist = Math.hypot(dx, dy);
        this.aimPower = clamp(dist / 620, 0.28, 1.0);
      }
      let ang = Math.atan2(dy, dx);
      if (ang > -0.25) ang = -0.25;
      if (ang < -Math.PI + 0.25) ang = -Math.PI + 0.25;
      this.aimAngle = ang;
    }

    _triggerWin() {
      if (this.phase !== 'play') return;
      this.phase = 'won';
      this.pepaGrinT = 3.0;
      if (!safeAudio(this.sfx, 'win')) this.synth.win();
      if (!this.resultSent) {
        this.resultSent = true;
        if (typeof this.opts.onWin === 'function') {
          this.opts.onWin({ score: this.score, caught: this.caught, timeLeft: Math.ceil(this.timeLeft) });
        }
      }
    }

    _triggerFail(reason) {
      if (this.phase !== 'play') return;
      this.phase = 'failed';
      this.failReason = reason || 'alarm';
      this.shake = 0.5;
      if (!safeAudio(this.sfx, 'fail')) this.synth.fail();
      if (!this.resultSent) {
        this.resultSent = true;
        if (typeof this.opts.onFail === 'function') {
          this.opts.onFail({ reason: this.failReason, score: this.score, caught: this.caught });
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
      if (this.flash > 0) this.flash = Math.max(0, this.flash - stepDt);
      if (this.pepaGrinT > 0) this.pepaGrinT = Math.max(0, this.pepaGrinT - stepDt);

      // Ambient grill smoke
      if (Math.random() < stepDt * 6) {
        this.smoke.push({ x: 86 + (Math.random() - 0.5) * 34, y: 158, r: 8 + Math.random() * 8, vy: -26 - Math.random() * 18, vx: this.wind * 42, a: 0.45 });
      }
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const s = this.smoke[i];
        s.x += s.vx * stepDt; s.y += s.vy * stepDt; s.r += stepDt * 12; s.a -= stepDt * 0.22;
        if (s.a <= 0) this.smoke.splice(i, 1);
      }

      // Sparks & popups
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.x += sp.vx * stepDt; sp.y += sp.vy * stepDt; sp.vy += 420 * stepDt;
        sp.life -= stepDt;
        if (sp.life <= 0) this.sparks.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pp = this.popups[i];
        pp.t += stepDt; pp.y += pp.vy * stepDt;
        if (pp.t >= pp.dur) this.popups.splice(i, 1);
      }

      if (this.phase !== 'play') return;

      // Timer & wind gusts
      this.timeLeft = Math.max(0, this.timeLeft - stepDt);
      if (this.timeLeft <= 0) {
        this._triggerFail('time');
        return;
      }

      this.windTimer -= stepDt;
      if (this.windTimer <= 0) {
        this.windTimer = 3.2 + Math.random() * 2.8;
        this.windTarget = (Math.random() * 2 - 1) * 1.15;
      }
      this.wind = lerp(this.wind, this.windTarget, stepDt * 1.4);

      // Move sausages
      for (const s of this.sausages) {
        if (s.caught) continue;
        s.sway += stepDt * 3.4;
        s.x += (s.vx + this.wind * 24) * stepDt;
        if (s.x < 46) { s.x = 46; s.vx = Math.abs(s.vx); }
        if (s.x > W - 46) { s.x = W - 46; s.vx = -Math.abs(s.vx); }
      }

      // Move hazards (cat on fence, trap, neighbor's hand)
      for (const hz of this.hazards) {
        hz.phase += stepDt * 4.5;
        hz.x += hz.vx * stepDt;
        if (hz.x < 54) { hz.x = 54; hz.vx = Math.abs(hz.vx); hz.dir = 1; }
        if (hz.x > W - 54) { hz.x = W - 54; hz.vx = -Math.abs(hz.vx); hz.dir = -1; }
      }

      // Update active lasso
      if (this.lasso) {
        const L = this.lasso;
        L.t += stepDt;
        if (L.state === 'fly') {
          L.vx += this.wind * 260 * stepDt;
          L.vy += 310 * stepDt;
          L.x += L.vx * stepDt;
          L.y += L.vy * stepDt;

          if (Math.random() < 0.45) {
            this.sparks.push({ x: L.x, y: L.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.22, maxLife: 0.22, color: '#fde047', r: 2.2 });
          }

          // Check hazard hit first (cat / trap / neighbor hand)
          for (const hz of this.hazards) {
            if (Math.hypot(L.x - hz.x, L.y - hz.y) < hz.r + 18) {
              this.alarms++;
              this.combo = 0;
              this.shake = 0.35;
              this.flash = 0.25;
              this.emitSparks(hz.x, hz.y, '#ff3b5c', 18);
              this.addPopup(hz.kind === 'cat' ? pick(QUIPS_CAT) : pick(QUIPS_TRAP), hz.x, hz.y - 26, '#ff4d6d');
              if (!safeAudio(this.sfx, 'fail')) this.synth.bad();
              L.state = 'miss';
              if (this.alarms >= this.maxAlarms) {
                this.lasso = null;
                this._triggerFail('alarm');
                return;
              }
              break;
            }
          }

          // Check sausage catch
          if (L.state === 'fly') {
            for (const s of this.sausages) {
              if (s.caught) continue;
              if (Math.hypot(L.x - s.x, L.y - s.y) < s.r + 22) {
                s.caught = true;
                L.caughtItem = s;
                L.state = 'reel';
                this.emitSparks(s.x, s.y, NEON_Y, 16);
                if (!safeAudio(this.sfx, 'pickup')) this.synth.catch();
                break;
              }
            }
          }

          if (L.state === 'fly' && (L.x < 12 || L.x > W - 12 || L.y < 92 || L.y > H - 90 || L.t > L.maxT)) {
            L.state = 'miss';
            this.combo = 0;
            this.addPopup(pick(QUIPS_MISS), clamp(L.x, 90, W - 90), clamp(L.y, 160, H - 220), '#cbd5e1');
          }
        } else if (L.state === 'reel' || L.state === 'miss') {
          const tx = this.pepaX + 18;
          const ty = this.pepaY - 46;
          const dx = tx - L.x;
          const dy = ty - L.y;
          const d = Math.hypot(dx, dy) || 1;
          const speed = L.state === 'reel' ? 780 : 980;
          if (d <= speed * stepDt + 12) {
            if (L.caughtItem) {
              const s = L.caughtItem;
              const pts = s.golden ? 2 : 1;
              this.caught = Math.min(this.targetSausages, this.caught + pts);
              this.combo++;
              this.score += pts * 100 * this.combo;
              this.pepaGrinT = 1.1;
              this.addPopup(s.golden ? 'ZLATÁ KLOBÁSA! +2' : pick(QUIPS_WIN_CATCH), this.pepaX, this.pepaY - 95, s.golden ? '#fde047' : '#4ade80');
              const idx = this.sausages.indexOf(s);
              if (idx >= 0) this.sausages.splice(idx, 1);
              this._spawnSausage(this.caught);
              if (this.caught >= this.targetSausages) {
                this.lasso = null;
                this._triggerWin();
                return;
              }
            }
            this.lasso = null;
          } else {
            L.x += (dx / d) * speed * stepDt;
            L.y += (dy / d) * speed * stepDt;
            if (L.caughtItem) {
              L.caughtItem.x = L.x;
              L.caughtItem.y = L.y;
            }
          }
        }
      }
    }

    draw(ctx) {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate((Math.random() - 0.5) * 14 * this.shake, (Math.random() - 0.5) * 14 * this.shake);
      }

      // 1. Twilight backyard sky
      const sky = ctx.createLinearGradient(0, 0, 0, 520);
      sky.addColorStop(0, '#1e1033');
      sky.addColorStop(0.55, '#6b2358');
      sky.addColorStop(1, '#d96b38');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Moon & clouds
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.arc(445, 138, 32, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();

      // Neighbor's backyard lawn + smoking grill
      ctx.fillStyle = '#264d2b';
      ctx.fillRect(0, 290, W, 210);
      // Grill silhouette on left
      ctx.fillStyle = '#1f2937';
      rr(ctx, 56, 152, 62, 34, 8); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(64, 148, 46, 6);
      for (const sm of this.smoke) {
        ctx.fillStyle = 'rgba(241,245,249,' + sm.a.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); ctx.fill();
      }

      // Clothesline / smokehouse wire holding sausages
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      for (const ly of [195, 255, 315]) {
        ctx.beginPath();
        ctx.moveTo(0, ly - 16);
        ctx.quadraticCurveTo(W / 2, ly - 4, W, ly - 16);
        ctx.stroke();
      }

      // 2. Wooden + wire fence across middle (y = 468..595)
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(0, 480, W, 110);
      for (let x = 0; x < W; x += 36) {
        ctx.fillStyle = (x / 36) % 2 ? '#7c4a26' : '#693d1e';
        rr(ctx, x + 2, 476, 32, 116, 5);
        ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      // Horizontal rails
      ctx.fillStyle = '#4e2c15';
      ctx.fillRect(0, 502, W, 14);
      ctx.fillRect(0, 558, W, 14);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.strokeRect(0, 502, W, 14);
      ctx.strokeRect(0, 558, W, 14);

      // Garage asphalt foreground
      const gnd = ctx.createLinearGradient(0, 588, 0, H);
      gnd.addColorStop(0, '#2a2234');
      gnd.addColorStop(1, '#130e1a');
      ctx.fillStyle = gnd;
      ctx.fillRect(0, 588, W, H - 588);

      // Open car hood corner on bottom-left (source of car cables)
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(0, H - 205);
      ctx.lineTo(155, H - 155);
      ctx.lineTo(130, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();

      // 3. Draw sausages
      for (const s of this.sausages) {
        this._drawSausage(ctx, s);
      }

      // 4. Draw hazards (cat, mousetrap, neighbor hand)
      for (const hz of this.hazards) {
        this._drawHazard(ctx, hz);
      }

      // 5. Aim trajectory preview (with wind curve)
      if (this.aiming && this.phase === 'play' && !this.lasso) {
        this._drawAimArc(ctx);
      }

      // 6. Active braided car-cable lasso
      if (this.lasso) {
        this._drawLasso(ctx, this.lasso);
      }

      // 7. Pepa the sneaky weasel with spinning cable lasso
      this._drawPepa(ctx);

      // 8. Sparks & comic popups
      for (const sp of this.sparks) {
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1);
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (const pp of this.popups) {
        const a = clamp(1 - pp.t / pp.dur, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        comicText(ctx, pp.text, pp.x, pp.y, 24, pp.color, INK, { lw: 5 });
        ctx.restore();
      }

      if (this.flash > 0) {
        ctx.fillStyle = 'rgba(255,40,80,' + (this.flash * 0.9).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
      }

      // 9. HUD & modals
      this._drawHUD(ctx);
      if (this.phase === 'intro') this._drawIntro(ctx);
      else if (this.phase === 'won' || this.phase === 'failed') this._drawEnd(ctx);

      ctx.restore();
    }

    _drawSausage(ctx, s) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.sin(s.sway) * 0.22);
      // String up to clothesline
      if (!s.caught) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, -34); ctx.stroke();
      }
      // Glow for golden sausage
      if (s.golden) {
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 18;
      }
      // Plump smoked sausage link
      ctx.fillStyle = s.golden ? '#f59e0b' : '#b43c1e';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 13, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
      // Gloss highlight
      ctx.fillStyle = s.golden ? '#fef08a' : '#fdba74';
      ctx.beginPath();
      ctx.ellipse(-6, -4, 12, 4, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // Twisted ends
      ctx.fillStyle = s.golden ? '#d97706' : '#7c2d12';
      ctx.beginPath(); ctx.arc(-26, 3, 4.5, 0, Math.PI * 2); ctx.arc(26, -3, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.stroke();
      if (s.golden) {
        comicText(ctx, '2x', 0, -20, 15, NEON_Y, INK, { lw: 3.5 });
      }
      ctx.restore();
    }

    _drawHazard(ctx, hz) {
      ctx.save();
      ctx.translate(hz.x, hz.y);
      if (hz.kind === 'cat') {
        ctx.scale(hz.dir, 1);
        const bob = Math.sin(hz.phase * 2) * 3;
        ctx.translate(0, bob);
        // Grumpy black cat walking on fence
        ctx.fillStyle = '#18181b';
        ctx.beginPath(); ctx.ellipse(0, 4, 24, 15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        // Head + pointy ears
        ctx.beginPath(); ctx.arc(18, -8, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(10, -18); ctx.lineTo(13, -30); ctx.lineTo(20, -19); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(20, -19); ctx.lineTo(27, -30); ctx.lineTo(29, -15); ctx.fill(); ctx.stroke();
        // Tail
        ctx.strokeStyle = '#18181b'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-22, 0); ctx.quadraticCurveTo(-36, -18, -28, -32); ctx.stroke();
        // Angry yellow eyes
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(22, -10, 3.2, 0, Math.PI * 2); ctx.fill();
      } else if (hz.kind === 'trap') {
        // Red alarm bell / mousetrap
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
        comicText(ctx, 'PAST!', 0, -28, 13, '#ff4d6d', INK, { lw: 3.5 });
      } else {
        // Neighbor's angry hand waving a broom/spoon
        ctx.rotate(Math.sin(hz.phase) * 0.2);
        ctx.fillStyle = '#f4b589';
        rr(ctx, -22, -14, 44, 28, 10); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        comicText(ctx, 'RUKA!', 0, -24, 13, '#fda4af', INK, { lw: 3.5 });
      }
      ctx.restore();
    }

    _drawAimArc(ctx) {
      const ox = this.pepaX + 18;
      const oy = this.pepaY - 46;
      const spd = 620 + clamp(this.aimPower, 0.2, 1.0) * 520;
      let vx = Math.cos(this.aimAngle) * spd;
      let vy = Math.sin(this.aimAngle) * spd;
      let x = ox, y = oy;
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const dt = 0.042;
        vx += this.wind * 260 * dt;
        vy += 310 * dt;
        x += vx * dt;
        y += vy * dt;
        ctx.fillStyle = i % 2 ? NEON_Y : '#38bdf8';
        ctx.globalAlpha = 1 - i / 18;
        ctx.beginPath(); ctx.arc(x, y, 5.5 - i * 0.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    _drawLasso(ctx, L) {
      const ox = this.pepaX + 18;
      const oy = this.pepaY - 46;
      ctx.save();
      // Braided 3-color car cable rope
      const colors = ['#dc2626', '#2563eb', '#eab308'];
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = colors[k];
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        const mx = (ox + L.x) / 2 + Math.sin(this.t * 16 + k * 2.1) * 14;
        const my = (oy + L.y) / 2 + Math.cos(this.t * 14 + k * 2.1) * 10;
        ctx.quadraticCurveTo(mx, my, L.x, L.y);
        ctx.stroke();
      }
      // Glowing lasso loop at tip
      ctx.strokeStyle = INK; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.ellipse(L.x, L.y, L.loopR, L.loopR * 0.65, this.t * 8, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = NEON_Y; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(L.x, L.y, L.loopR, L.loopR * 0.65, this.t * 8, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    _drawPepa(ctx) {
      ctx.save();
      ctx.translate(this.pepaX, this.pepaY);
      const bob = Math.sin(this.t * 6) * 3;
      ctx.translate(0, bob);

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(0, 44, 48, 14, 0, 0, Math.PI * 2); ctx.fill();

      // Body (sleazy brown-ochre weasel)
      ctx.fillStyle = '#9a5b2c';
      ctx.beginPath(); ctx.ellipse(0, 10, 34, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3.6; ctx.strokeStyle = INK; ctx.stroke();
      // Cream belly
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.ellipse(0, 16, 18, 28, 0, 0, Math.PI * 2); ctx.fill();

      // Head
      ctx.fillStyle = '#a86432';
      ctx.beginPath(); ctx.ellipse(0, -34, 30, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Ears
      ctx.beginPath(); ctx.arc(-22, -52, 9, 0, Math.PI * 2); ctx.arc(22, -52, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Mischievous eyes + slanted brows
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-10, -38, 6.5, 0, Math.PI * 2); ctx.arc(10, -38, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(-9, -38, 3, 0, Math.PI * 2); ctx.arc(11, -38, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-18, -46); ctx.lineTo(-4, -43); ctx.moveTo(18, -46); ctx.lineTo(4, -43); ctx.stroke();

      // Big toothy grin
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath(); ctx.arc(0, -24, this.pepaGrinT > 0 ? 14 : 11, 0, Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.fillRect(-7, -24, 14, 5);

      // Spinning cable lasso above head when idle
      if (!this.lasso) {
        ctx.save();
        ctx.translate(22, -62);
        ctx.strokeStyle = INK; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.ellipse(0, 0, 32, 11, Math.sin(this.t * 10) * 0.25, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.ellipse(0, 0, 32, 11, Math.sin(this.t * 10) * 0.25, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    _drawHUD(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(15,10,22,0.88)';
      ctx.fillRect(0, 0, W, 74);
      ctx.strokeStyle = NEON_Y; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, 74); ctx.lineTo(W, 74); ctx.stroke();

      // Exit & Retry buttons
      this.ui.hudExit = { x: 10, y: 14, w: 66, h: 44 };
      drawBtn(ctx, this.ui.hudExit, 'ZPĚT', { alt: true, size: 17 });
      this.ui.hudRetry = { x: W - 76, y: 14, w: 66, h: 44 };
      drawBtn(ctx, this.ui.hudRetry, '↻', { alt: true, size: 22 });

      // Sausages counter
      comicText(ctx, '🌭 ' + this.caught + '/' + this.targetSausages, 146, 36, 24, NEON_Y, INK, { lw: 4.5 });
      // Timer
      comicText(ctx, Math.ceil(this.timeLeft) + 's', 270, 36, 25, this.timeLeft < 12 ? '#ff4d6d' : '#fff7e6', INK, { lw: 4.5 });
      // Alarm strikes remaining
      const left = this.maxAlarms - this.alarms;
      comicText(ctx, '🔔'.repeat(Math.max(0, left)) + '✖'.repeat(Math.min(this.maxAlarms, this.alarms)), 386, 36, 20, '#fda4af', INK, { lw: 4 });

      // Wind banner under HUD
      const wDir = this.wind > 0.08 ? '→→' : this.wind < -0.08 ? '←←' : '·';
      const wStr = Math.round(Math.abs(this.wind) * 10);
      ctx.fillStyle = 'rgba(15,10,22,0.78)';
      rr(ctx, W / 2 - 96, 82, 192, 30, 12); ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = '800 13px ' + FONT_B; ctx.fillStyle = '#bae6fd'; ctx.textAlign = 'center';
      ctx.fillText('VÍTR: ' + wDir + ' síla ' + wStr, W / 2, 102);

      // Bottom hint
      if (this.phase === 'play' && !this.lasso) {
        ctx.font = '800 13px ' + FONT_B;
        ctx.fillStyle = 'rgba(255,247,230,0.85)';
        ctx.textAlign = 'center';
        ctx.fillText('Namiř prstem nebo myší a pusť laso přes plot!', W / 2, H - 24);
      }
      ctx.restore();
    }

    _drawIntro(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(10,6,16,0.78)';
      ctx.fillRect(0, 0, W, H);
      const px = 38, py = 210, pw = W - 76, ph = 470;
      ctx.fillStyle = PAPER;
      rr(ctx, px, py, pw, ph, 24); ctx.fill();
      ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();

      comicText(ctx, 'SPECIÁL · L15', W / 2, py + 44, 20, NEON_M, INK, { lw: 4 });
      comicText(ctx, 'KABELOVÝ LASO', W / 2, py + 90, 38, NEON_Y, INK, { lw: 6, shadow: INK });
      comicText(ctx, 'NA KLOBÁSU!', W / 2, py + 132, 34, '#ef4444', INK, { lw: 6 });

      ctx.font = '800 16px ' + FONT_B;
      ctx.fillStyle = '#1e140e';
      ctx.textAlign = 'center';
      const lines = [
        'Pepa spletl autokabely v laso!',
        'Namiř přes plot a ulov ' + this.targetSausages + ' klobás.',
        'Pozor na vítr, kočku Micku,',
        'pastičku a sousedovu ruku!',
        'Zlatá klobása se počítá za 2.',
      ];
      lines.forEach((l, i) => ctx.fillText(l, W / 2, py + 195 + i * 28));

      this.ui.startBtn = { x: px + 34, y: py + ph - 130, w: pw - 68, h: 56 };
      drawBtn(ctx, this.ui.startBtn, 'ROZTOČIT LASO!', { size: 26 });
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

      comicText(ctx, won ? 'KLOBÁSY V KAPSE!' : 'SOUSED VYBĚHL!', W / 2, py + 62, 36, won ? NEON_Y : '#ff4d6d', INK, { lw: 6, shadow: INK });
      ctx.font = '800 17px ' + FONT_B;
      ctx.fillStyle = '#1e140e';
      ctx.textAlign = 'center';
      const msg = won
        ? 'Pepa má narvaný břicho a soused kouká na prázdnej gril!'
        : (this.failReason === 'time' ? 'Došel čas! Soused už schoval zbytek klobás.' : 'Třikrát jsi spustil poplach a domácí už mává koštětem!');
      ctx.fillText(msg.slice(0, 44), W / 2, py + 135);
      if (msg.length > 44) ctx.fillText(msg.slice(44), W / 2, py + 162);

      comicText(ctx, 'SKÓRE: ' + this.score + ' · KLOBÁSY: ' + this.caught + '/' + this.targetSausages, W / 2, py + 216, 22, '#0f172a', '#fde047', { lw: 3 });

      this.ui.retryBtn = { x: px + 34, y: py + ph - 134, w: pw - 68, h: 54 };
      drawBtn(ctx, this.ui.retryBtn, won ? 'HRÁT ZNOVA' : 'ZKUSIT ZNOVA', { size: 24 });
      this.ui.exitBtn = { x: W / 2 - 96, y: py + ph - 66, w: 192, h: 46 };
      drawBtn(ctx, this.ui.exitBtn, won ? 'POKRAČOVAT' : 'ZPĚT DO MAPY', { alt: true, size: 19 });
      ctx.restore();
    }

    snapshot() {
      return {
        phase: this.phase,
        caught: this.caught,
        target: this.targetSausages,
        alarms: this.alarms,
        timeLeft: Math.ceil(this.timeLeft),
        score: this.score,
      };
    }
  }

  function mount(container, opts) {
    const o = opts || {};
    const host = typeof container === 'string' ? document.querySelector(container) : container;
    if (!host) throw new Error('SpecialLasso.mount: container not found');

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
    const game = new SpecialLassoGame(null, o.audio || {}, null, o.onExit, o);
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

    const onPointerDown = (ev) => { ev.preventDefault(); canvas.setPointerCapture?.(ev.pointerId); game.onDown(toLogical(ev)); };
    const onPointerMove = (ev) => { if (game.aiming) { ev.preventDefault(); game.onMove(toLogical(ev)); } };
    const onPointerUp = (ev) => { if (game.aiming) { ev.preventDefault(); game.onUp(); } };
    const onKeyDown = (ev) => game.onKey(ev, true);

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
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
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        window.removeEventListener('keydown', onKeyDown);
        if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      },
    };
  }

  global.SpecialLasso = { mount, Game: SpecialLassoGame };
})(typeof window !== 'undefined' ? window : globalThis);
