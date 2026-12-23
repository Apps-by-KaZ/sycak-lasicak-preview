// Speciální level L25 (w3-l5): "Jízda na rozjetý flexe"
// Exportuje window.SpecialGrinder s mount(container, opts) i rozhraním kompatibilním s EggShooter.
(function (global) {
  'use strict';

  const W = 540;
  const H = 960;
  const HUD_H = 74;
  const BENCH_L = 46;
  const BENCH_R = W - 46;
  const GRINDER_Y = 720;
  const GOAL_CUTS = 18;

  const INK = '#160d07';
  const PAPER = '#fff7e6';
  const NEON_Y = '#ffe600';
  const NEON_M = '#ff2bd6';
  const FONT_T = '"Arial Black", "Impact", system-ui, sans-serif';
  const FONT_B = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  const QUIPS_GOOD = ['ŠMIK!', 'JAK MÁSLO!', 'FIK!', 'BZZZT!', 'JISKRY LÍTAJ!', 'ŘEŽU JAK PÁN!'];
  const QUIPS_BAD = ['AU! KALENÁ OCEL!', 'KOTOUČ V HÁJI!', 'TO NEBYLA MOSAZ!', 'AUU, ZASEKLO SE TO!'];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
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

  function hit(box, p) {
    return !!(box && p && p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h);
  }

  function comicText(ctx, text, x, y, size, fill, strokeW, align) {
    ctx.save();
    ctx.font = '900 ' + size + 'px ' + FONT_T;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeW != null ? strokeW : Math.max(4, size * 0.16);
    ctx.strokeStyle = INK;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill || '#fff';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawButton(ctx, x, y, w, h, label, bg, fg) {
    ctx.save();
    ctx.fillStyle = INK;
    rr(ctx, x + 3, y + 5, w, h, 14);
    ctx.fill();
    ctx.fillStyle = bg || NEON_Y;
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.font = '900 22px ' + FONT_T;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fg || INK;
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
    return { x, y, w, h };
  }

  // Jednoduchý WebAudio generátor pro komiksové zvuky flexy a vítěznou fanfáru
  class GrinderAudio {
    constructor(extSfx) {
      this.ext = extSfx || null;
      this.ctx = null;
      this.muted = false;
    }
    ensure() {
      if (this.muted) return null;
      if (!this.ctx && typeof AudioContext !== 'undefined') {
        try { this.ctx = new (global.AudioContext || global.webkitAudioContext)(); } catch (_) {}
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        try { this.ctx.resume(); } catch (_) {}
      }
      return this.ctx;
    }
    click() {
      if (this.ext && typeof this.ext.click === 'function') { try { this.ext.click(); } catch (_) {} }
      const c = this.ensure(); if (!c) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(520, c.currentTime);
      o.frequency.exponentialRampToValueAtTime(220, c.currentTime + 0.05);
      g.gain.setValueAtTime(0.14, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.06);
      o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.065);
    }
    cut(isWood) {
      const c = this.ensure(); if (!c) return;
      const now = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = isWood ? 'sawtooth' : 'square';
      o.frequency.setValueAtTime(isWood ? 310 : 780, now);
      o.frequency.exponentialRampToValueAtTime(isWood ? 140 : 1480, now + 0.09);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + 0.13);
    }
    jamCrash() {
      const c = this.ensure(); if (!c) return;
      const now = c.currentTime;
      // Skřípnutí kotouče + komiksové splácnutí
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(920, now);
      o.frequency.exponentialRampToValueAtTime(75, now + 0.38);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + 0.44);
    }
    winFanfare() {
      const c = this.ensure(); if (!c) return;
      const now = c.currentTime;
      // Vítězná rockovo-žesťová fanfára (ne kýčovitá, úderná v durové pentatonice)
      const notes = [261.6, 329.6, 392.0, 523.3, 659.3];
      notes.forEach(function (f, i) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = i === notes.length - 1 ? 'sawtooth' : 'triangle';
        const t0 = now + i * 0.095;
        const dur = i === notes.length - 1 ? 0.55 : 0.13;
        o.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        o.connect(g); g.connect(c.destination);
        o.start(t0); o.stop(t0 + dur + 0.02);
      });
    }
  }

  class SpecialGrinder {
    constructor(G, sfx, persist, onExit) {
      this.G = G || { save: { lives: 5, maxLives: 5, lup: 0, muted: false } };
      this.sfx = sfx || {};
      this.audio = new GrinderAudio(sfx);
      this.persist = typeof persist === 'function' ? persist : function () {};
      this.onExit = typeof onExit === 'function' ? onExit : function () {};
      this.opts = {};
      this.phase = 'intro'; // 'intro' | 'play' | 'splat' | 'gameover' | 'win'
      this.ui = {};
      this.keys = { left: false, right: false };
      this.pointerActive = false;
      this.pointerTargetX = W / 2;
      this.scrollY = 0;
      this.resetRun();
    }

    resetRun() {
      this.t = 0;
      this.cuts = 0;
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.speed = 290;
      this.gx = W / 2;
      this.gvx = 0;
      this.gtilt = 0;
      this.discAngle = 0;

      // Nevyvážený tah flexy ze strany na stranu
      this.pullDir = Math.random() < 0.5 ? -1 : 1;
      this.pullStrength = 195;
      this.pullTimer = 1.15;
      this.pullWavePh = Math.random() * Math.PI * 2;
      this.currentPull = 0;

      this.rods = [];
      this.halves = [];
      this.sparks = [];
      this.bloodDrops = [];
      this.popups = [];
      this.spawnTimer = 0.7;
      this.waveCount = 0;
      this.shake = 0;
      this.flash = 0;
      this.splatT = 0;
      this.splatCause = '';
      this.pepaDeadX = W / 2;
      this.pepaDeadY = GRINDER_Y;
      this.pepaDeadRot = 0;
    }

    start() { this.openIntro(); }
    openIntro() {
      this.resetRun();
      this.phase = 'intro';
    }
    startRun() {
      this.resetRun();
      this.phase = 'play';
      this.audio.click();
    }

    spawnWave() {
      this.waveCount++;
      const progress = clamp(this.cuts / GOAL_CUTS, 0, 1);
      const trackW = BENCH_R - BENCH_L;
      const lanes = 3;
      const laneW = trackW / lanes;

      // Vybereme 1 správnou tyč a 1 až 2 špatné kusy, vždy ale necháme průjezdný pruh
      const goodLane = Math.floor(Math.random() * lanes);
      const goodTypes = ['brass', 'wood', 'copper'];
      const goodKind = goodTypes[Math.floor(Math.random() * goodTypes.length)];
      const badTypes = ['steel', 'girder', 'brick'];

      const addItem = (lane, kind, good, yOff) => {
        const cx = BENCH_L + laneW * (lane + 0.5) + rand(-16, 16);
        const w = good ? rand(76, 98) : rand(84, 106);
        const h = good ? 24 : 34;
        this.rods.push({
          x: clamp(cx, BENCH_L + w / 2 + 6, BENCH_R - w / 2 - 6),
          y: -40 - (yOff || 0),
          w: w,
          h: h,
          kind: kind,
          good: good,
          rot: rand(-0.08, 0.08),
          hit: false
        });
      };

      addItem(goodLane, goodKind, true, 0);

      // Špatný materiál do jiného pruhu
      const otherLanes = [0, 1, 2].filter(function (l) { return l !== goodLane; });
      const badLane1 = pick(otherLanes);
      addItem(badLane1, pick(badTypes), false, rand(10, 42));

      // Od vyššího tempa občas přihodíme druhý špatný kus o kousek výš (nikdy neucpe celou šířku)
      if (progress > 0.35 && Math.random() < 0.55) {
        const rem = otherLanes.filter(function (l) { return l !== badLane1; });
        if (rem.length) addItem(rem[0], pick(badTypes), false, rand(110, 165));
      }
    }

    emitSparks(x, y, count, colorA, colorB, speedScale) {
      const sc = speedScale || 1;
      for (let i = 0; i < count; i++) {
        const a = rand(-Math.PI, Math.PI);
        const sp = rand(90, 340) * sc;
        this.sparks.push({
          x: x, y: y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 60,
          life: rand(0.22, 0.58),
          maxLife: 0.58,
          r: rand(2.2, 5.5),
          col: Math.random() < 0.55 ? colorA : colorB
        });
      }
    }

    emitPopup(text, x, y, col, size) {
      this.popups.push({
        text: text, x: x, y: y, vy: -85,
        life: 0.95, maxLife: 0.95,
        col: col || NEON_Y, size: size || 26
      });
    }

    triggerBadHit(rod) {
      this.phase = 'splat';
      this.splatT = 0;
      this.splatCause = rod.kind;
      this.shake = 18;
      this.flash = 0.85;
      this.pepaDeadX = clamp(this.gx, BENCH_L + 60, BENCH_R - 60);
      this.pepaDeadY = GRINDER_Y - 12;
      this.pepaDeadRot = rand(-0.45, 0.45);
      this.audio.jamCrash();

      // Velká sprcha jisker ze zakousnutého kotouče
      this.emitSparks(this.gx, GRINDER_Y - 46, 44, '#fff7a0', '#ff6a00', 1.4);

      // Malý komiksový cák krve na ponku (stylizované kapičky)
      this.bloodDrops = [];
      for (let i = 0; i < 14; i++) {
        const ang = rand(0, Math.PI * 2);
        const dist = rand(8, 56);
        this.bloodDrops.push({
          x: this.pepaDeadX + Math.cos(ang) * dist,
          y: this.pepaDeadY + Math.sin(ang) * dist * 0.7,
          r: rand(3.5, 11.5),
          stretch: rand(1.0, 1.5),
          ang: ang
        });
      }

      this.emitPopup(pick(QUIPS_BAD), W / 2, GRINDER_Y - 120, '#ff4d4d', 30);
    }

    step(dt) {
      const d = Math.min(dt, 0.05);
      this.t += d;
      this.discAngle += d * (this.phase === 'play' ? 42 : 16);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - d * 36);
      if (this.flash > 0) this.flash = Math.max(0, this.flash - d * 2.8);

      // Částice a popupy běží i ve splat/win
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const p = this.sparks[i];
        p.x += p.vx * d; p.y += p.vy * d;
        p.vy += 420 * d;
        p.life -= d;
        if (p.life <= 0) this.sparks.splice(i, 1);
      }
      for (let i = this.halves.length - 1; i >= 0; i--) {
        const h = this.halves[i];
        h.x += h.vx * d; h.y += h.vy * d;
        h.rot += h.vr * d;
        h.life -= d;
        if (h.life <= 0) this.halves.splice(i, 1);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const u = this.popups[i];
        u.y += u.vy * d;
        u.life -= d;
        if (u.life <= 0) this.popups.splice(i, 1);
      }

      if (this.phase === 'splat') {
        this.splatT += d;
        if (this.splatT > 1.45) {
          this.phase = 'gameover';
          if (this.opts && typeof this.opts.onFail === 'function') {
            this.opts.onFail({ score: this.score, cuts: this.cuts, cause: this.splatCause });
          }
        }
        return;
      }

      if (this.phase !== 'play') return;

      const prog = clamp(this.cuts / GOAL_CUTS, 0, 1);
      this.speed = lerp(295, 455, prog);
      this.scrollY = (this.scrollY + this.speed * d) % 120;

      // NEVYVÁŽENÁ FYZIKA FLEXY: hází a táhne nepředvídatelně do stran!
      this.pullTimer -= d;
      if (this.pullTimer <= 0) {
        this.pullDir = Math.random() < 0.72 ? -this.pullDir : this.pullDir;
        this.pullStrength = rand(210, 340) * (1 + prog * 0.45);
        this.pullTimer = rand(0.65, 1.35);
      }
      const wobble = Math.sin(this.t * 6.4 + this.pullWavePh) * (135 + prog * 95)
        + Math.sin(this.t * 13.7) * 55;
      this.currentPull = this.pullDir * this.pullStrength + wobble;

      // Hráč koriguje tah klávesnicí nebo tažením prstem/myší
      let steerForce = 0;
      if (this.keys.left) steerForce -= 1280;
      if (this.keys.right) steerForce += 1280;
      if (this.pointerActive) {
        const diff = this.pointerTargetX - this.gx;
        steerForce += clamp(diff * 14.5, -1450, 1450);
      }

      this.gvx += (this.currentPull + steerForce) * d;
      this.gvx *= Math.pow(0.08, d); // silné tření o ponk, ale tah pořád cítíš
      this.gx += this.gvx * d;

      const minX = BENCH_L + 38;
      const maxX = BENCH_R - 38;
      if (this.gx < minX) {
        this.gx = minX;
        this.gvx = Math.max(0, this.gvx * -0.3);
        this.emitSparks(BENCH_L + 6, GRINDER_Y - 35, 3, '#ffe680', '#ff8800', 0.6);
      } else if (this.gx > maxX) {
        this.gx = maxX;
        this.gvx = Math.min(0, this.gvx * -0.3);
        this.emitSparks(BENCH_R - 6, GRINDER_Y - 35, 3, '#ffe680', '#ff8800', 0.6);
      }
      this.gtilt = clamp(this.gvx / 520, -0.38, 0.38);

      // Stálé jemné jiskřičky od kotouče
      if (Math.random() < 0.45) {
        this.emitSparks(this.gx + rand(-8, 8), GRINDER_Y - 46, 1, '#fff2a8', '#ff9900', 0.45);
      }

      // Spawn tyčí
      this.spawnTimer -= d;
      if (this.spawnTimer <= 0) {
        this.spawnWave();
        this.spawnTimer = lerp(1.08, 0.68, prog);
      }

      // Pohyb a kolize tyčí s kotoučem flexy
      const discX = this.gx;
      const discY = GRINDER_Y - 44;
      for (let i = this.rods.length - 1; i >= 0; i--) {
        const r = this.rods[i];
        r.y += this.speed * d;

        if (!r.hit && Math.abs(r.y - discY) < r.h * 0.55 + 22 && Math.abs(r.x - discX) < r.w * 0.5 + 16) {
          r.hit = true;
          if (r.good) {
            this.cuts++;
            this.combo++;
            if (this.combo > this.maxCombo) this.maxCombo = this.combo;
            const pts = (r.kind === 'copper' ? 150 : r.kind === 'brass' ? 110 : 85) + this.combo * 15;
            this.score += pts;
            this.shake = 5;
            this.audio.cut(r.kind === 'wood');

            // Rozříznutí tyče na dvě odlétající půlky
            const halfW = r.w * 0.48;
            this.halves.push(
              { x: r.x - halfW * 0.5, y: r.y, w: halfW, h: r.h, kind: r.kind, vx: -190 - rand(0, 70), vy: -90, rot: r.rot, vr: -5.5, life: 0.65 },
              { x: r.x + halfW * 0.5, y: r.y, w: halfW, h: r.h, kind: r.kind, vx: 190 + rand(0, 70), vy: -90, rot: r.rot, vr: 5.5, life: 0.65 }
            );

            if (r.kind === 'wood') {
              this.emitSparks(discX, discY, 18, '#f0c67a', '#b57b38', 0.9);
            } else if (r.kind === 'copper') {
              this.emitSparks(discX, discY, 24, '#ffd29d', '#4df0ff', 1.15);
            } else {
              this.emitSparks(discX, discY, 22, '#fff59d', '#ffb300', 1.1);
            }

            this.emitPopup(pick(QUIPS_GOOD) + ' +' + pts, discX, discY - 34, NEON_Y, 24);
            this.rods.splice(i, 1);

            if (this.cuts >= GOAL_CUTS) {
              this.phase = 'win';
              this.audio.winFanfare();
              if (this.opts && typeof this.opts.onWin === 'function') {
                this.opts.onWin({ score: this.score, cuts: this.cuts, maxCombo: this.maxCombo });
              }
              if (this.opts && typeof this.opts.onComplete === 'function') {
                this.opts.onComplete({ won: true, score: this.score, cuts: this.cuts, maxCombo: this.maxCombo });
              }
              return;
            }
            continue;
          } else {
            this.triggerBadHit(r);
            return;
          }
        }

        if (r.y > H + 60) {
          if (r.good && !r.hit) this.combo = 0;
          this.rods.splice(i, 1);
        }
      }
    }

    // ---------- KRESLENÍ ----------
    drawWorkbench(ctx) {
      // Pozadí stěn dílny po stranách
      ctx.fillStyle = '#1b1410';
      ctx.fillRect(0, 0, W, H);

      // Boční kovové lišty ponku
      ctx.fillStyle = '#3c434d';
      ctx.fillRect(BENCH_L - 16, 0, 16, H);
      ctx.fillRect(BENCH_R, 0, 16, H);

      // Dřevěná deska ponku
      const bg = ctx.createLinearGradient(BENCH_L, 0, BENCH_R, 0);
      bg.addColorStop(0, '#6b4527');
      bg.addColorStop(0.25, '#8c5d35');
      bg.addColorStop(0.5, '#9b6a3e');
      bg.addColorStop(0.75, '#855730');
      bg.addColorStop(1, '#5d3b20');
      ctx.fillStyle = bg;
      ctx.fillRect(BENCH_L, 0, BENCH_R - BENCH_L, H);

      // Rychle běžící spáry prken a letokruhy
      ctx.strokeStyle = 'rgba(26, 13, 5, 0.35)';
      ctx.lineWidth = 3;
      const plankW = (BENCH_R - BENCH_L) / 3;
      for (let i = 1; i < 3; i++) {
        const px = BENCH_L + plankW * i;
        ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke();
      }

      // Příčné škrábance a olejové skvrny posouvající se dolů
      ctx.strokeStyle = 'rgba(35, 18, 8, 0.24)';
      ctx.lineWidth = 2;
      for (let y = -120 + this.scrollY; y < H + 120; y += 120) {
        ctx.beginPath();
        ctx.moveTo(BENCH_L + 14, y);
        ctx.lineTo(BENCH_R - 14, y + 6);
        ctx.stroke();

        // Šrouby v bočních lištách
        ctx.fillStyle = '#798594';
        ctx.beginPath(); ctx.arc(BENCH_L - 8, y + 40, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(BENCH_R + 8, y + 40, 4, 0, Math.PI * 2); ctx.fill();
      }

      // Teplý kužel garážové lampy shora
      const lamp = ctx.createRadialGradient(W / 2, 340, 40, W / 2, 420, 380);
      lamp.addColorStop(0, 'rgba(255, 226, 145, 0.22)');
      lamp.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
      ctx.fillStyle = lamp;
      ctx.fillRect(BENCH_L, 0, BENCH_R - BENCH_L, H);

      // Silné komiksové okraje ponku
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(BENCH_L, 0); ctx.lineTo(BENCH_L, H);
      ctx.moveTo(BENCH_R, 0); ctx.lineTo(BENCH_R, H);
      ctx.stroke();
    }

    drawRod(ctx, r) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot || 0);
      const x = -r.w / 2, y = -r.h / 2;

      // Stín na ponku
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      rr(ctx, x + 5, y + 7, r.w, r.h, 6);
      ctx.fill();

      if (r.kind === 'brass') {
        const g = ctx.createLinearGradient(0, y, 0, y + r.h);
        g.addColorStop(0, '#fff4a8');
        g.addColorStop(0.35, '#e8b923');
        g.addColorStop(0.8, '#9a6e08');
        g.addColorStop(1, '#614203');
        ctx.fillStyle = g;
        rr(ctx, x, y, r.w, r.h, 11); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        // Zelený odlesk "ŘEŽ!"
        ctx.fillStyle = '#4cff7a';
        ctx.beginPath(); ctx.arc(x + 12, 0, 4.5, 0, Math.PI * 2); ctx.fill();
      } else if (r.kind === 'wood') {
        const g = ctx.createLinearGradient(0, y, 0, y + r.h);
        g.addColorStop(0, '#f2cf94');
        g.addColorStop(0.5, '#d49d54');
        g.addColorStop(1, '#9c6626');
        ctx.fillStyle = g;
        rr(ctx, x, y, r.w, r.h, 6); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        ctx.strokeStyle = 'rgba(85,45,10,0.45)'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 8, -3); ctx.lineTo(x + r.w - 8, -2);
        ctx.moveTo(x + 12, 5); ctx.lineTo(x + r.w - 14, 4);
        ctx.stroke();
      } else if (r.kind === 'copper') {
        const g = ctx.createLinearGradient(0, y, 0, y + r.h);
        g.addColorStop(0, '#ffd4b8');
        g.addColorStop(0.4, '#de6e36');
        g.addColorStop(1, '#7a2f10');
        ctx.fillStyle = g;
        rr(ctx, x, y, r.w, r.h, 11); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      } else if (r.kind === 'steel') {
        // Kalená ocel I-traverza s černo-žlutým varováním
        ctx.fillStyle = '#2d3540';
        rr(ctx, x, y, r.w, r.h, 4); ctx.fill();
        ctx.fillStyle = '#4e5b6e';
        ctx.fillRect(x + 3, y + 3, r.w - 6, 7);
        ctx.fillRect(x + 3, y + r.h - 10, r.w - 6, 7);
        // Varovné pruhy
        ctx.fillStyle = '#ff3b30';
        for (let sx = x + 10; sx < x + r.w - 16; sx += 22) {
          ctx.fillRect(sx, -5, 10, 10);
        }
        ctx.lineWidth = 3.5; ctx.strokeStyle = INK;
        rr(ctx, x, y, r.w, r.h, 4); ctx.stroke();
      } else if (r.kind === 'girder') {
        ctx.fillStyle = '#5e321d';
        rr(ctx, x, y, r.w, r.h, 4); ctx.fill();
        ctx.fillStyle = '#8c4723';
        ctx.fillRect(x + 4, y + 4, r.w - 8, r.h - 8);
        // Nýty
        ctx.fillStyle = '#2a160c';
        for (let sx = x + 12; sx < x + r.w - 10; sx += 20) {
          ctx.beginPath(); ctx.arc(sx, 0, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.lineWidth = 3.5; ctx.strokeStyle = INK;
        rr(ctx, x, y, r.w, r.h, 4); ctx.stroke();
      } else {
        // Pálená cihla
        ctx.fillStyle = '#b53422';
        rr(ctx, x, y, r.w, r.h, 4); ctx.fill();
        ctx.fillStyle = '#d44c37';
        ctx.fillRect(x + 5, y + 5, r.w - 10, 9);
        ctx.fillStyle = '#52150c';
        ctx.beginPath();
        ctx.arc(-18, 3, 5, 0, Math.PI * 2);
        ctx.arc(0, 3, 5, 0, Math.PI * 2);
        ctx.arc(18, 3, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3.5; ctx.strokeStyle = INK;
        rr(ctx, x, y, r.w, r.h, 4); ctx.stroke();
      }

      ctx.restore();
    }

    drawGrinderAndPepa(ctx) {
      if (this.phase === 'splat' || this.phase === 'gameover') {
        this.drawDeadPepa(ctx);
        return;
      }

      ctx.save();
      const vibX = this.phase === 'play' ? Math.sin(this.t * 58) * 2.2 : 0;
      const vibY = this.phase === 'play' ? Math.cos(this.t * 64) * 1.4 : 0;
      ctx.translate(this.gx + vibX, GRINDER_Y + vibY);
      ctx.rotate(this.gtilt);

      // Indikátor bočního tahu flexy (komiksová šipka tahu)
      if (this.phase === 'play' && Math.abs(this.currentPull) > 120) {
        const dir = this.currentPull > 0 ? 1 : -1;
        const alpha = clamp((Math.abs(this.currentPull) - 100) / 300, 0.25, 0.85);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ff6b00';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(dir * 52, -12);
        ctx.lineTo(dir * 72, 0);
        ctx.lineTo(dir * 52, 12);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Stín flexy
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath(); ctx.ellipse(4, 16, 44, 58, 0, 0, Math.PI * 2); ctx.fill();

      // Napájecí kabel vlající vzadu
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 62);
      ctx.quadraticCurveTo(Math.sin(this.t * 12) * 26, 98, Math.sin(this.t * 9 + 1) * 34, 138);
      ctx.stroke();

      // Roztočený řezný kotouč vpředu
      ctx.save();
      ctx.translate(0, -46);
      ctx.rotate(this.discAngle);
      const dg = ctx.createRadialGradient(0, 0, 4, 0, 0, 32);
      dg.addColorStop(0, '#ffffff');
      dg.addColorStop(0.5, '#cbd5e1');
      dg.addColorStop(0.85, '#64748b');
      dg.addColorStop(1, '#ff9800');
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.arc(0, 0, 31, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      // Zuby / rýhy rotace kotouče
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.5;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 9, Math.sin(a) * 9);
        ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Ochranný kryt kotouče (kovový půlměsíc)
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, -46, 35, 0.15, Math.PI - 0.15);
      ctx.lineTo(-22, -32);
      ctx.lineTo(22, -32);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Boční rukojeť flexy
      ctx.fillStyle = '#1f2937';
      rr(ctx, -56, -24, 34, 14, 6); ctx.fill(); ctx.stroke();

      // Tělo úhlové brusky (modrozelený průmyslový plast)
      const bg = ctx.createLinearGradient(-22, 0, 22, 0);
      bg.addColorStop(0, '#0f766e');
      bg.addColorStop(0.5, '#14b8a6');
      bg.addColorStop(1, '#115e59');
      ctx.fillStyle = bg;
      rr(ctx, -22, -34, 44, 96, 16); ctx.fill(); ctx.stroke();

      // Větrací mřížka a vypínač
      ctx.fillStyle = '#111827';
      rr(ctx, -14, 24, 28, 22, 5); ctx.fill();
      ctx.fillStyle = '#ef4444';
      rr(ctx, 14, -8, 10, 20, 4); ctx.fill(); ctx.stroke();

      // PEPA LASIČÁK NA FLEXE!
      // Vlající ocas
      ctx.strokeStyle = '#6b3e1e';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 44);
      ctx.quadraticCurveTo(Math.sin(this.t * 18) * 20, 74, Math.sin(this.t * 14) * 26, 95);
      ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();

      // Tělíčko lasičáka držící se brusky
      ctx.fillStyle = '#8b5228';
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 14, 21, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Světlé bříško a tlapky svírající tělo flexy
      ctx.fillStyle = '#5c3315';
      ctx.beginPath(); ctx.ellipse(-22, -4, 9, 12, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(22, -4, 9, 12, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Hlava Pepy (pofidérní zlotřilý výraz + ochranné brýle na čele)
      ctx.fillStyle = '#9c5d2e';
      ctx.beginPath(); ctx.ellipse(0, -14, 22, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Oušká vlající dozadu
      ctx.fillStyle = '#7a451e';
      ctx.beginPath(); ctx.ellipse(-18, -22, 8, 12, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(18, -22, 8, 12, 0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Dílenské brýle s oranžovými skly
      ctx.fillStyle = '#334155';
      rr(ctx, -20, -25, 40, 12, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.ellipse(-9, -19, 7, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(9, -19, 7, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Zlotřilý škodolibý úsměv se zuby
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, -7, 11, 0.1, Math.PI - 0.1);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1f1008';
      ctx.beginPath(); ctx.ellipse(0, -12, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    }

    drawDeadPepa(ctx) {
      // Malý komiksový cák krve na ponku
      ctx.save();
      for (const d of this.bloodDrops) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.ang);
        ctx.fillStyle = '#d91e2a';
        ctx.beginPath();
        ctx.ellipse(0, 0, d.r * d.stretch, d.r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#5c070c'; ctx.stroke();
        ctx.restore();
      }

      // Zakousnutá flexa odhozená opodál
      ctx.save();
      ctx.translate(this.pepaDeadX + 54, this.pepaDeadY - 46);
      ctx.rotate(0.75);
      ctx.fillStyle = '#14b8a6';
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      rr(ctx, -16, -24, 32, 54, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath(); ctx.arc(0, -28, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();

      // Rozpláclý Pepa: oči do křížku (X X) a vyplázlý jazyk!
      ctx.save();
      ctx.translate(this.pepaDeadX, this.pepaDeadY);
      ctx.rotate(this.pepaDeadRot);

      // Tělo + rozhozené tlapky
      ctx.fillStyle = '#8b5228';
      ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.ellipse(0, 26, 26, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-28, 18, 12, 7, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(28, 18, 12, 7, 0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Hlava
      ctx.fillStyle = '#a36131';
      ctx.beginPath(); ctx.ellipse(0, -6, 27, 23, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Oči do křížku (X X)
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
      const drawX = (cx, cy) => {
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 6); ctx.lineTo(cx + 6, cy + 6);
        ctx.moveTo(cx + 6, cy - 6); ctx.lineTo(cx - 6, cy + 6);
        ctx.stroke();
      };
      drawX(-10, -11);
      drawX(10, -11);

      // Vyplázlý růžový jazyk na stranu!
      ctx.fillStyle = '#ff5e8a';
      ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(2, 4);
      ctx.quadraticCurveTo(22, 6, 24, 20);
      ctx.quadraticCurveTo(14, 26, 4, 15);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Středová rýha jazyka
      ctx.beginPath(); ctx.moveTo(6, 9); ctx.lineTo(17, 17); ctx.stroke();

      // Čumáček
      ctx.fillStyle = '#1a0e08';
      ctx.beginPath(); ctx.ellipse(0, -1, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();

      // Kroužící komiksové hvězdičky nad hlavou
      for (let k = 0; k < 3; k++) {
        const a = this.t * 4.5 + (k * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 32;
        const sy = -36 + Math.sin(a) * 9;
        ctx.fillStyle = NEON_Y;
        ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      }

      ctx.restore();
      ctx.restore();
    }

    drawHUD(ctx) {
      // Horní lišta
      ctx.fillStyle = '#140c08';
      ctx.fillRect(0, 0, W, HUD_H);
      ctx.fillStyle = NEON_Y;
      ctx.fillRect(0, HUD_H - 4, W, 4);

      // Zpět tlačítko
      this.ui.back = drawButton(ctx, 14, 14, 84, 42, 'ZPĚT', '#f3e5cc', INK);

      // Progress bar řezání
      const barX = 114, barY = 16, barW = 240, barH = 26;
      ctx.fillStyle = '#2d1f16';
      rr(ctx, barX, barY, barW, barH, 10); ctx.fill();
      const fillW = Math.max(0, (this.cuts / GOAL_CUTS) * (barW - 4));
      if (fillW > 0) {
        ctx.fillStyle = '#4cff7a';
        rr(ctx, barX + 2, barY + 2, fillW, barH - 4, 8); ctx.fill();
      }
      ctx.lineWidth = 3; ctx.strokeStyle = INK;
      rr(ctx, barX, barY, barW, barH, 10); ctx.stroke();
      comicText(ctx, 'NAŘEZÁNO: ' + this.cuts + ' / ' + GOAL_CUTS, barX + barW / 2, barY + barH / 2 + 1, 15, '#fff', 3.5);

      // Skóre vpravo
      comicText(ctx, String(this.score), W - 20, 30, 26, NEON_Y, 4.5, 'right');
      if (this.combo > 1) {
        comicText(ctx, 'KOMBO x' + this.combo, W - 20, 56, 14, NEON_M, 3, 'right');
      }

      // Malý legenda pruh pod HUD
      ctx.fillStyle = 'rgba(18, 10, 6, 0.86)';
      rr(ctx, 56, HUD_H + 8, W - 112, 30, 10); ctx.fill();
      ctx.font = '800 13px ' + FONT_B;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#86efac';
      ctx.fillText('ŘEŽ: MOSAZ · DŘEVO · MĚĎ     NE: OCEL · TRAVERZA · CIHLA', W / 2, HUD_H + 23);
    }

    drawOverlay(ctx) {
      if (this.phase === 'intro') {
        ctx.fillStyle = 'rgba(10, 6, 4, 0.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PAPER;
        rr(ctx, 36, 190, W - 72, 520, 22); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

        // Badge
        ctx.fillStyle = NEON_M;
        rr(ctx, W / 2 - 72, 168, 144, 38, 12); ctx.fill(); ctx.stroke();
        comicText(ctx, 'SPECIÁL L25', W / 2, 188, 18, '#fff', 3.5);

        comicText(ctx, 'JÍZDA NA FLEXE', W / 2, 250, 36, NEON_Y, 6);

        ctx.font = '700 17px ' + FONT_B;
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        const lines = [
          'Pepa osedlal rozjetou úhlovou brusku!',
          'Flexa je nevyvážená a pořád táhne do stran.',
          'Táhni prstem nebo šipkami a drž směr!',
          '',
          'ŘEŽ: zlatou mosaz, dřevo a měděný trubky.',
          'VYHNI SE: kalený oceli, traverzám a cihlám!',
          'Cíl: přeřízni ' + GOAL_CUTS + ' správných tyčí.'
        ];
        lines.forEach(function (ln, idx) {
          ctx.fillText(ln, W / 2, 315 + idx * 30);
        });

        this.ui.play = drawButton(ctx, 96, 560, W - 192, 62, 'ROZJET FLEXU!', NEON_Y, INK);
        this.ui.exit = drawButton(ctx, 136, 636, W - 272, 48, 'ZPĚT DO DÍLNY', '#e2d4bc', INK);
      } else if (this.phase === 'gameover') {
        ctx.fillStyle = 'rgba(14, 5, 4, 0.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PAPER;
        rr(ctx, 42, 230, W - 84, 430, 22); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

        comicText(ctx, 'KOTOUČ V HÁJI!', W / 2, 292, 34, '#ff453a', 6);
        ctx.font = '700 18px ' + FONT_B;
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        ctx.fillText('Trefil jsi tvrdej kus a flexa Pepu rozsekala!', W / 2, 355);
        ctx.fillText('Nařezáno: ' + this.cuts + ' / ' + GOAL_CUTS + '  ·  Skóre: ' + this.score, W / 2, 395);

        this.ui.retry = drawButton(ctx, 96, 465, W - 192, 60, 'ZKUSIT ZNOVA', NEON_Y, INK);
        this.ui.exit = drawButton(ctx, 136, 542, W - 272, 48, 'ZPĚT DO DÍLNY', '#e2d4bc', INK);
      } else if (this.phase === 'win') {
        ctx.fillStyle = 'rgba(10, 12, 6, 0.72)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PAPER;
        rr(ctx, 42, 220, W - 84, 460, 22); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

        comicText(ctx, 'PONK ROZŘEZANEJ!', W / 2, 285, 32, '#4cff7a', 6);
        ctx.font = '700 18px ' + FONT_B;
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        ctx.fillText('Chichichi! Všechna tyčovina na padrť!', W / 2, 345);
        ctx.fillText('Skóre: ' + this.score + '  ·  Max kombo: x' + this.maxCombo, W / 2, 385);

        this.ui.next = drawButton(ctx, 96, 455, W - 192, 60, 'POKRAČOVAT', '#4cff7a', INK);
        this.ui.retry = drawButton(ctx, 96, 530, W - 192, 52, 'HRÁT ZNOVA', NEON_Y, INK);
        this.ui.exit = drawButton(ctx, 136, 598, W - 272, 44, 'ZPĚT DO DÍLNY', '#e2d4bc', INK);
      }
    }

    draw(ctx) {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
      }

      this.drawWorkbench(ctx);

      // Odlétající rozříznuté půlky
      for (const h of this.halves) {
        ctx.save();
        ctx.globalAlpha = clamp(h.life / 0.65, 0, 1);
        this.drawRod(ctx, h);
        ctx.restore();
      }

      // Přijíždějící tyče
      for (const r of this.rods) this.drawRod(ctx, r);

      // Flexa a Pepa
      this.drawGrinderAndPepa(ctx);

      // Jiskry a piliny
      for (const p of this.sparks) {
        ctx.save();
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Komiksové hlášky
      for (const u of this.popups) {
        ctx.save();
        ctx.globalAlpha = clamp(u.life / u.maxLife, 0, 1);
        comicText(ctx, u.text, u.x, u.y, u.size, u.col, 4.5);
        ctx.restore();
      }

      if (this.flash > 0) {
        ctx.fillStyle = 'rgba(255, 110, 40, ' + (this.flash * 0.45).toFixed(2) + ')';
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();

      this.drawHUD(ctx);
      this.drawOverlay(ctx);
    }

    // ---------- OVLÁDÁNÍ ----------
    onDown(p) {
      if (hit(this.ui.back, p)) {
        this.audio.click();
        this.exitNow();
        return;
      }
      if (this.phase === 'intro') {
        if (hit(this.ui.play, p)) { this.startRun(); return; }
        if (hit(this.ui.exit, p)) { this.audio.click(); this.exitNow(); return; }
        return;
      }
      if (this.phase === 'gameover') {
        if (hit(this.ui.retry, p)) { this.startRun(); return; }
        if (hit(this.ui.exit, p)) { this.audio.click(); this.exitNow(); return; }
        return;
      }
      if (this.phase === 'win') {
        if (hit(this.ui.next, p)) {
          this.audio.click();
          if (this.opts && typeof this.opts.onNext === 'function') this.opts.onNext();
          else this.exitNow();
          return;
        }
        if (hit(this.ui.retry, p)) { this.startRun(); return; }
        if (hit(this.ui.exit, p)) { this.audio.click(); this.exitNow(); return; }
        return;
      }
      if (this.phase === 'play') {
        this.pointerActive = true;
        this.pointerTargetX = p.x;
      }
    }

    onMove(p) {
      if (this.phase === 'play' && this.pointerActive) {
        this.pointerTargetX = p.x;
      }
    }

    onUp() {
      this.pointerActive = false;
    }

    onKey(code, down) {
      if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = down;
      if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = down;
      if (down && (code === 'Enter' || code === 'Space')) {
        if (this.phase === 'intro' || this.phase === 'gameover') this.startRun();
      }
    }

    exitNow() {
      if (this.opts && typeof this.opts.onExit === 'function') this.opts.onExit();
      else if (this.opts && typeof this.opts.onBack === 'function') this.opts.onBack();
      else this.onExit();
    }

    // Samostatné mount(container, opts) API pro snadné připojení
    static mount(container, opts) {
      const o = opts || {};
      const inst = new SpecialGrinder(o.G, o.sfx || o.audio, o.persist, o.onExit || o.onBack);
      inst.opts = o;

      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#0b0610;overflow:hidden;touch-action:none;';
      const canvas = document.createElement('canvas');
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.cssText = 'max-width:100%;max-height:100%;aspect-ratio:540/960;display:block;touch-action:none;';
      wrap.appendChild(canvas);
      container.innerHTML = '';
      container.appendChild(wrap);

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const toLogical = function (ev) {
        const rect = canvas.getBoundingClientRect();
        return {
          x: ((ev.clientX - rect.left) / rect.width) * W,
          y: ((ev.clientY - rect.top) / rect.height) * H
        };
      };

      const onPointerDown = function (ev) {
        ev.preventDefault();
        try { canvas.setPointerCapture(ev.pointerId); } catch (_) {}
        inst.onDown(toLogical(ev));
      };
      const onPointerMove = function (ev) {
        if (ev.buttons === 0 && ev.pointerType === 'mouse') return;
        inst.onMove(toLogical(ev));
      };
      const onPointerUp = function () { inst.onUp(); };
      const onKeyDown = function (ev) { inst.onKey(ev.code, true); };
      const onKeyUp = function (ev) { inst.onKey(ev.code, false); };

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('pointercancel', onPointerUp);
      global.addEventListener('keydown', onKeyDown);
      global.addEventListener('keyup', onKeyUp);

      let rafId = 0;
      let lastTs = performance.now();
      let destroyed = false;

      const loop = function (ts) {
        if (destroyed) return;
        const dt = Math.min((ts - lastTs) / 1000, 0.05);
        lastTs = ts;
        inst.step(dt);
        inst.draw(ctx);
        rafId = global.requestAnimationFrame(loop);
      };
      inst.openIntro();
      rafId = global.requestAnimationFrame(loop);

      return {
        instance: inst,
        openIntro: function () { inst.openIntro(); },
        startRun: function () { inst.startRun(); },
        destroy: function () {
          destroyed = true;
          global.cancelAnimationFrame(rafId);
          canvas.removeEventListener('pointerdown', onPointerDown);
          canvas.removeEventListener('pointermove', onPointerMove);
          canvas.removeEventListener('pointerup', onPointerUp);
          canvas.removeEventListener('pointercancel', onPointerUp);
          global.removeEventListener('keydown', onKeyDown);
          global.removeEventListener('keyup', onKeyUp);
          if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
        }
      };
    }
  }

  if (typeof global !== 'undefined') {
    global.SpecialGrinder = SpecialGrinder;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SpecialGrinder;
  }
})(typeof window !== 'undefined' ? window : globalThis);
