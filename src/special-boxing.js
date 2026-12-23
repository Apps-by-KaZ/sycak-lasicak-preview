// Speciální level L30 (w3-l10): "Ring proti garážový kryse"
// Exportuje window.SpecialBoxing s mount(container, opts) i rozhraním kompatibilním s EggShooter.
(function (global) {
  'use strict';

  const W = 540;
  const H = 960;
  const HUD_H = 112;

  const INK = '#160d07';
  const PAPER = '#fff7e6';
  const NEON_Y = '#ffe600';
  const NEON_M = '#ff2bd6';
  const FONT_T = '"Arial Black", "Impact", system-ui, sans-serif';
  const FONT_B = 'system-ui, -apple-system, "Segoe UI", sans-serif';

  const HIT_WORDS = ['PRÁSK!', 'BUM!', 'KŘUP!', 'PLÁSK!', 'ŘACH!'];
  const DODGE_WORDS = ['VEDLE!', 'HŮŮ!', 'MIMO!', 'ŠVUNK!'];
  const SPECIAL_WORDS = ['ZLOTŘILOST!', 'CHICHICHI!', 'TROJHÁK!', 'NA KRYSO!'];

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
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

  function drawButton(ctx, x, y, w, h, label, bg, fg, fontSize) {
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
    ctx.font = '900 ' + (fontSize || 20) + 'px ' + FONT_T;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fg || INK;
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
    return { x, y, w, h };
  }

  function drawStar(ctx, x, y, r, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = fill || NEON_Y;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.restore();
  }

  class BoxingAudio {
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
    bell() {
      const c = this.ensure(); if (!c) return;
      const now = c.currentTime;
      [880, 1320, 1760].forEach(function (f, i) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.14 / (i + 1), now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + 0.88);
      });
    }
    punch(heavy) {
      const c = this.ensure(); if (!c) return;
      const now = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = heavy ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(heavy ? 185 : 240, now);
      o.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.16 : 0.11));
      g.gain.setValueAtTime(heavy ? 0.28 : 0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.18 : 0.12));
      o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + 0.2);
    }
    whoosh() {
      const c = this.ensure(); if (!c) return;
      const now = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(420, now);
      o.frequency.exponentialRampToValueAtTime(160, now + 0.09);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      o.connect(g); g.connect(c.destination); o.start(now); o.stop(now + 0.11);
    }
    winFanfare() {
      const c = this.ensure(); if (!c) return;
      const now = c.currentTime;
      // Úderná vítězná fanfára (žádné kýčovité cinkání)
      const notes = [293.7, 370.0, 440.0, 587.3, 740.0];
      notes.forEach(function (f, i) {
        const o = c.createOscillator(), g = c.createGain();
        o.type = i === notes.length - 1 ? 'sawtooth' : 'triangle';
        const t0 = now + i * 0.09;
        const dur = i === notes.length - 1 ? 0.6 : 0.13;
        o.frequency.setValueAtTime(f, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.19, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
      });
    }
  }

  class SpecialBoxing {
    constructor(G, sfx, persist, onExit) {
      this.G = G || { save: { lives: 5, maxLives: 5, lup: 0, muted: false } };
      this.sfx = sfx || {};
      this.audio = new BoxingAudio(sfx);
      this.persist = typeof persist === 'function' ? persist : function () {};
      this.onExit = typeof onExit === 'function' ? onExit : function () {};
      this.opts = {};
      this.phase = 'intro'; // 'intro' | 'play' | 'ko_win' | 'ko_lose' | 'win' | 'gameover'
      this.ui = {};
      this.swipeStart = null;
      this.resetBout();
    }

    resetBout() {
      this.t = 0;
      this.score = 0;
      this.hitsLanded = 0;
      this.dodges = 0;
      this.shake = 0;
      this.hitstop = 0;
      this.flashCol = null;
      this.flashA = 0;
      this.koTimer = 0;

      // Pepa stav
      this.pepa = {
        hp: 100, maxHp: 100,
        stamina: 100, maxStamina: 100,
        special: 25, // 0..100 Škodolibost
        state: 'idle', // 'idle' | 'dodge_l' | 'dodge_r' | 'block' | 'punch_l' | 'punch_r' | 'special' | 'hurt' | 'ko'
        stateT: 0,
        blocking: false,
        xOff: 0,
        specialHitsLeft: 0
      };

      // Garážová krysa ("Krysák Ruda")
      this.rat = {
        hp: 160, maxHp: 160,
        state: 'idle', // 'idle' | 'windup_l' | 'windup_r' | 'windup_smash' | 'strike_l' | 'strike_r' | 'strike_smash' | 'stunned' | 'hurt' | 'ko'
        stateT: 0,
        aiWait: 1.05,
        guard: false,
        rage: false,
        xOff: 0,
        hitDone: false
      };

      this.bursts = []; // { text, x, y, col, size, rot, life, maxLife }
      this.parts = [];
    }

    start() { this.openIntro(); }
    openIntro() {
      this.resetBout();
      this.phase = 'intro';
    }
    startRun() {
      this.resetBout();
      this.phase = 'play';
      this.audio.bell();
      this.emitBurst('GONG! DO NÍ!', W / 2, 300, NEON_Y, 34);
    }

    emitBurst(text, x, y, col, size) {
      this.bursts.push({
        text: text, x: x, y: y,
        col: col || NEON_Y,
        size: size || 30,
        rot: rand(-0.22, 0.22),
        life: 0.72, maxLife: 0.72
      });
    }

    emitParts(x, y, n, colA, colB) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2);
        const sp = rand(90, 320);
        this.parts.push({
          x: x, y: y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70,
          r: rand(3, 6.5),
          col: Math.random() < 0.5 ? colA : colB,
          life: rand(0.25, 0.55), maxLife: 0.55
        });
      }
    }

    // ---------- AKCE HRÁČE ----------
    doDodge(dir) {
      if (this.phase !== 'play') return;
      const p = this.pepa;
      if (p.state === 'hurt' || p.state === 'special' || p.state === 'ko') return;
      p.blocking = false;
      p.state = dir < 0 ? 'dodge_l' : 'dodge_r';
      p.stateT = 0.42;
      this.audio.whoosh();
    }

    setBlock(on) {
      if (this.phase !== 'play') return;
      const p = this.pepa;
      if (p.state === 'hurt' || p.state === 'special' || p.state === 'ko') return;
      p.blocking = on;
      if (on) {
        p.state = 'block';
        p.stateT = 0.25;
      } else if (p.state === 'block') {
        p.state = 'idle';
      }
    }

    doPunch(side) {
      if (this.phase !== 'play') return;
      const p = this.pepa;
      if (p.state === 'hurt' || p.state === 'special' || p.state === 'ko' || p.state === 'punch_l' || p.state === 'punch_r') return;
      if (p.stamina < 12) {
        this.emitBurst('DECH!', W / 2, 590, '#93c5fd', 22);
        return;
      }
      p.blocking = false;
      p.stamina = Math.max(0, p.stamina - 14);
      p.state = side === 'left' ? 'punch_l' : 'punch_r';
      p.stateT = 0.24;

      const r = this.rat;
      const hitX = W / 2 + (side === 'left' ? -36 : 36);
      const hitY = 395;

      // Když krysa kryje a není omráčená, rána se ztlumí
      if (r.guard && r.state === 'idle') {
        this.audio.punch(false);
        this.emitBurst('KRYT!', hitX, hitY - 25, '#cbd5e1', 24);
        this.emitParts(hitX, hitY, 6, '#e2e8f0', '#60a5fa');
        r.hp = Math.max(1, r.hp - 2);
        return;
      }

      const isCounter = r.state === 'stunned' || r.state === 'windup_l' || r.state === 'windup_r' || r.state === 'windup_smash';
      const dmg = isCounter ? 15 : 9;
      r.hp = Math.max(0, r.hp - dmg);
      this.hitsLanded++;
      this.score += isCounter ? 180 : 100;
      p.special = Math.min(100, p.special + (isCounter ? 16 : 9));

      this.audio.punch(isCounter);
      this.shake = isCounter ? 10 : 5;
      this.hitstop = isCounter ? 0.045 : 0.02;
      this.emitParts(hitX, hitY, isCounter ? 18 : 10, NEON_Y, '#ffffff');
      this.emitBurst(isCounter ? 'KŘUP! KONTR!' : pick(HIT_WORDS), hitX, hitY - 35, isCounter ? NEON_Y : '#fff', isCounter ? 30 : 26);

      if (r.hp <= r.maxHp * 0.5 && !r.rage) {
        r.rage = true;
        this.emitBurst('KRYSA ZUŘÍ!', W / 2, 260, '#ff453a', 32);
      }

      if (r.hp <= 0) {
        this.triggerRatKO();
      } else if (r.state !== 'stunned') {
        r.state = 'hurt';
        r.stateT = 0.22;
      }
    }

    doSpecial() {
      if (this.phase !== 'play') return;
      const p = this.pepa;
      if (p.special < 100 || p.state === 'hurt' || p.state === 'special' || p.state === 'ko') return;
      p.special = 0;
      p.blocking = false;
      p.state = 'special';
      p.stateT = 0.85;
      p.specialHitsLeft = 4;
      this.emitBurst(pick(SPECIAL_WORDS), W / 2, 320, NEON_M, 34);
    }

    triggerRatKO() {
      this.rat.state = 'ko';
      this.rat.stateT = 0;
      this.phase = 'ko_win';
      this.koTimer = 0;
      this.shake = 18;
      this.flashCol = '#ffe600';
      this.flashA = 0.7;
      this.score += 1000;
      this.audio.bell();
      this.audio.winFanfare();
      this.emitBurst('K.O.!!', W / 2, 310, NEON_Y, 54);
      this.emitParts(W / 2, 380, 36, NEON_Y, '#60a5fa');
    }

    triggerPepaKO() {
      this.pepa.state = 'ko';
      this.pepa.stateT = 0;
      this.phase = 'ko_lose';
      this.koTimer = 0;
      this.shake = 18;
      this.flashCol = '#ff3b30';
      this.flashA = 0.75;
      this.audio.bell();
      this.emitBurst('K.O.!', W / 2, 480, '#ff453a', 52);
    }

    // ---------- SIMULACE ----------
    step(dt) {
      const d = Math.min(dt, 0.05);
      this.t += d;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - d * 36);
      if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - d * 2.5);

      for (let i = this.bursts.length - 1; i >= 0; i--) {
        const b = this.bursts[i];
        b.y -= 36 * d;
        b.life -= d;
        if (b.life <= 0) this.bursts.splice(i, 1);
      }
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const pt = this.parts[i];
        pt.x += pt.vx * d; pt.y += pt.vy * d;
        pt.vy += 460 * d;
        pt.life -= d;
        if (pt.life <= 0) this.parts.splice(i, 1);
      }

      if (this.phase === 'ko_win') {
        this.koTimer += d;
        if (this.koTimer > 2.1) {
          this.phase = 'win';
          if (this.opts && typeof this.opts.onWin === 'function') {
            this.opts.onWin({ score: this.score, hits: this.hitsLanded, dodges: this.dodges });
          }
          if (this.opts && typeof this.opts.onComplete === 'function') {
            this.opts.onComplete({ won: true, score: this.score, hits: this.hitsLanded, dodges: this.dodges });
          }
        }
        return;
      }

      if (this.phase === 'ko_lose') {
        this.koTimer += d;
        if (this.koTimer > 1.9) {
          this.phase = 'gameover';
          if (this.opts && typeof this.opts.onFail === 'function') {
            this.opts.onFail({ score: this.score, hits: this.hitsLanded });
          }
        }
        return;
      }

      if (this.phase !== 'play') return;
      if (this.hitstop > 0) { this.hitstop -= d; return; }

      const p = this.pepa;
      const r = this.rat;

      // Regenerace výdrže Pepy
      if (p.state === 'idle' || p.state === 'block') {
        p.stamina = Math.min(p.maxStamina, p.stamina + (p.state === 'block' ? 14 : 30) * d);
      }

      // Speciální zlotřilé kombo Pepy (4 rychlé rány)
      if (p.state === 'special') {
        p.stateT -= d;
        const stepThreshold = (p.specialHitsLeft - 1) * 0.19;
        if (p.specialHitsLeft > 0 && p.stateT <= stepThreshold) {
          p.specialHitsLeft--;
          r.hp = Math.max(0, r.hp - 11);
          r.state = 'hurt';
          r.stateT = 0.25;
          this.score += 150;
          this.shake = 10;
          this.audio.punch(true);
          const hx = W / 2 + (p.specialHitsLeft % 2 === 0 ? -42 : 42);
          this.emitParts(hx, 385, 14, NEON_M, NEON_Y);
          this.emitBurst(pick(HIT_WORDS), hx, 345, NEON_M, 30);
          if (r.hp <= 0) { this.triggerRatKO(); return; }
        }
        if (p.stateT <= 0) {
          p.state = 'idle';
          r.state = 'stunned';
          r.stateT = 0.8;
        }
      } else if (p.state !== 'idle' && p.state !== 'block') {
        p.stateT -= d;
        if (p.stateT <= 0) p.state = p.blocking ? 'block' : 'idle';
      }

      // Plynulý boční posun Pepy při úhybu
      const targetX = p.state === 'dodge_l' ? -115 : p.state === 'dodge_r' ? 115 : 0;
      p.xOff += (targetX - p.xOff) * Math.min(1, d * 18);

      // AI Garážové krysy s jasnou telegrafií úderů
      if (r.state === 'idle') {
        r.aiWait -= d * (r.rage ? 1.38 : 1.0);
        // Občas zvedne kryt
        r.guard = Math.sin(this.t * 2.2) > 0.35;
        if (r.aiWait <= 0) {
          r.guard = false;
          const roll = Math.random();
          if (roll < 0.38) {
            r.state = 'windup_l';
            r.stateT = r.rage ? 0.52 : 0.66;
          } else if (roll < 0.76) {
            r.state = 'windup_r';
            r.stateT = r.rage ? 0.52 : 0.66;
          } else {
            r.state = 'windup_smash';
            r.stateT = r.rage ? 0.68 : 0.84;
          }
          r.hitDone = false;
        }
      } else if (r.state === 'windup_l' || r.state === 'windup_r' || r.state === 'windup_smash') {
        r.stateT -= d;
        if (r.stateT <= 0) {
          const kind = r.state.replace('windup_', 'strike_');
          r.state = kind;
          r.stateT = 0.28;
          this.resolveRatStrike(kind);
        }
      } else if (r.state === 'strike_l' || r.state === 'strike_r' || r.state === 'strike_smash') {
        r.stateT -= d;
        if (r.stateT <= 0) {
          if (!r.hitDone) {
            // Krysa minula, krátce je otevřená pro protiúder!
            r.state = 'stunned';
            r.stateT = r.rage ? 0.78 : 1.02;
          } else {
            r.state = 'idle';
            r.aiWait = rand(0.65, 1.15);
          }
        }
      } else if (r.state === 'stunned' || r.state === 'hurt') {
        r.stateT -= d;
        if (r.stateT <= 0) {
          r.state = 'idle';
          r.aiWait = rand(0.55, 1.05);
        }
      }
    }

    resolveRatStrike(kind) {
      const p = this.pepa;
      const r = this.rat;
      if (p.state === 'special') return;

      // Vyhodnocení úhybu:
      // strike_l = krysa dává levý hák (z pohledu hráče letí zprava -> uhni DOLEVA!)
      // strike_r = krysa dává pravý hák (letí zleva -> uhni DOPRAVA!)
      // strike_smash = obouruční kladivo středem -> uhni DOLEVA NEBO DOPRAVA (prorazí kryt!)
      const dodged = (kind === 'strike_l' && p.state === 'dodge_l')
        || (kind === 'strike_r' && p.state === 'dodge_r')
        || (kind === 'strike_smash' && (p.state === 'dodge_l' || p.state === 'dodge_r'));

      if (dodged) {
        r.hitDone = false;
        this.dodges++;
        this.score += 120;
        p.special = Math.min(100, p.special + 20);
        this.audio.whoosh();
        this.emitBurst(pick(DODGE_WORDS), W / 2 + p.xOff, 545, '#4cff7a', 26);
        return;
      }

      if (p.state === 'block' && kind !== 'strike_smash') {
        r.hitDone = true;
        p.hp = Math.max(1, p.hp - 4);
        p.stamina = Math.max(0, p.stamina - 10);
        p.special = Math.min(100, p.special + 8);
        this.shake = 6;
        this.audio.punch(false);
        this.emitBurst('VYKRYTO!', W / 2, 560, '#93c5fd', 26);
        this.emitParts(W / 2, 590, 8, '#93c5fd', '#ffffff');
        return;
      }

      // Přímý zásah do Pepy!
      r.hitDone = true;
      const dmg = kind === 'strike_smash' ? 24 : 15;
      p.hp = Math.max(0, p.hp - dmg);
      p.state = 'hurt';
      p.stateT = 0.36;
      this.shake = kind === 'strike_smash' ? 16 : 11;
      this.flashCol = '#ff3b30';
      this.flashA = 0.45;
      this.audio.punch(true);
      this.emitBurst(kind === 'strike_smash' ? 'BUM! PRŮRAZ!' : 'AU! PRÁSK!', W / 2, 560, '#ff453a', 32);
      this.emitParts(W / 2, 590, 18, '#ff453a', NEON_Y);

      if (p.hp <= 0) {
        this.triggerPepaKO();
      }
    }

    // ---------- KRESLENÍ RINGU A POSTAV ----------
    drawGarageRing(ctx) {
      // Tmavé pozadí garáže
      const bg = ctx.createLinearGradient(0, HUD_H, 0, H);
      bg.addColorStop(0, '#1c1512');
      bg.addColorStop(0.55, '#2b2019');
      bg.addColorStop(1, '#120c09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Zadní police s plechovkami a vercajkem (siluety v pološeru)
      ctx.fillStyle = '#140e0b';
      ctx.fillRect(0, 165, W, 14);
      ctx.fillRect(36, 128, 28, 37);
      ctx.fillRect(76, 136, 22, 29);
      ctx.fillRect(430, 124, 34, 41);
      ctx.fillRect(474, 138, 24, 27);

      // Kužel garážové lampy shora na ring
      const spot = ctx.createRadialGradient(W / 2, 220, 20, W / 2, 430, 320);
      spot.addColorStop(0, 'rgba(255, 232, 165, 0.32)');
      spot.addColorStop(0.65, 'rgba(255, 195, 90, 0.08)');
      spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, HUD_H, W, H - HUD_H);

      // Plátno / podlaha ringu z garážových palet
      ctx.fillStyle = '#c89b6e';
      ctx.beginPath();
      ctx.moveTo(46, 505);
      ctx.lineTo(W - 46, 505);
      ctx.lineTo(W + 30, 760);
      ctx.lineTo(-30, 760);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();

      // Křídové čáry a olejový flek uprostřed ringu
      ctx.strokeStyle = 'rgba(255, 248, 230, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(W / 2, 600, 135, 34, 0, 0, Math.PI * 2);
      ctx.stroke();

      // PROVAZY RINGU Z ORANŽOVÝCH A ŽLUTÝCH PRODLUŽOVAČEK!
      const ropeY = [340, 410, 478];
      const ropeCols = ['#ff6b00', '#ffd000', '#ff6b00'];
      for (let i = 0; i < ropeY.length; i++) {
        const y = ropeY[i];
        const sag = 8 + Math.sin(this.t * 3 + i) * 2;
        ctx.strokeStyle = INK; ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(46, y); ctx.quadraticCurveTo(W / 2, y + sag, W - 46, y); ctx.stroke();
        ctx.strokeStyle = ropeCols[i]; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(46, y); ctx.quadraticCurveTo(W / 2, y + sag, W - 46, y); ctx.stroke();
      }

      // ROHOVÉ SLOUPKY Z HYDRAULICKÝCH HEVERŮ (červený hever s pístem)!
      const drawJackPost = (x) => {
        ctx.save();
        ctx.translate(x, 315);
        // Základna heveru
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
        rr(ctx, -22, 182, 44, 18, 5); ctx.fill(); ctx.stroke();
        // Červené tělo heveru
        ctx.fillStyle = '#dc2626';
        rr(ctx, -16, 48, 32, 136, 7); ctx.fill(); ctx.stroke();
        // Stříbrný píst nahoře
        ctx.fillStyle = '#cbd5e1';
        rr(ctx, -9, 6, 18, 44, 4); ctx.fill(); ctx.stroke();
        // Hlavice heveru
        ctx.fillStyle = '#1e293b';
        rr(ctx, -18, -4, 36, 14, 4); ctx.fill(); ctx.stroke();
        // Visící zásuvka prodlužovačky na sloupku
        ctx.fillStyle = '#111827';
        rr(ctx, x < W / 2 ? 12 : -28, 86, 16, 26, 4); ctx.fill(); ctx.stroke();
        ctx.restore();
      };
      drawJackPost(46);
      drawJackPost(W - 46);
    }

    drawBoxingGlove(ctx, x, y, r, mainCol, hiCol, flip) {
      ctx.save();
      ctx.translate(x, y);
      if (flip) ctx.scale(-1, 1);

      // Bílá šněrovací manžeta
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      rr(ctx, -r * 0.52, r * 0.55, r * 1.04, r * 0.48, 6);
      ctx.fill(); ctx.stroke();

      // Velká nafouklá boxerská rukavice
      const g = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.12, 0, 0, r * 1.15);
      g.addColorStop(0, hiCol);
      g.addColorStop(0.55, mainCol);
      g.addColorStop(1, '#1a0a0a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.02, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // Palec rukavice
      ctx.fillStyle = mainCol;
      ctx.beginPath();
      ctx.ellipse(r * 0.72, r * 0.18, r * 0.36, r * 0.44, -0.35, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // Lesklý komiksový odlesk
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.32, r * 0.34, r * 0.18, -0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawRat(ctx) {
      const r = this.rat;
      ctx.save();
      const bob = r.state === 'ko' ? 0 : Math.sin(this.t * (r.rage ? 10 : 6)) * 6;
      const hurtX = r.state === 'hurt' ? Math.sin(this.t * 60) * 14 : 0;
      const koY = r.state === 'ko' ? Math.min(90, this.koTimer * 180) : 0;
      ctx.translate(W / 2 + hurtX, 430 + bob + koY);
      if (r.state === 'ko') ctx.rotate(0.45);

      // Růžový krysí ocas mrskající vzadu
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(58, 70);
      ctx.quadraticCurveTo(118, 45 + Math.sin(this.t * 8) * 18, 126, 8);
      ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();

      // Nohy krysy
      ctx.fillStyle = '#64748b';
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      rr(ctx, -56, 108, 32, 34, 10); ctx.fill(); ctx.stroke();
      rr(ctx, 24, 108, 32, 34, 10); ctx.fill(); ctx.stroke();

      // MODRO-ZLATÉ BOXERSKÉ TRENKY KRYSY!
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(-66, 52); ctx.lineTo(66, 52);
      ctx.lineTo(74, 118); ctx.lineTo(8, 118); ctx.lineTo(0, 96);
      ctx.lineTo(-8, 118); ctx.lineTo(-74, 118);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Zlaté pruhy po stranách trenek + šampionský pás
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-68, 56, 11, 58);
      ctx.fillRect(57, 56, 11, 58);
      rr(ctx, -68, 46, 136, 18, 5); ctx.fill(); ctx.stroke();
      // Zlatá spona
      ctx.fillStyle = '#fef08a';
      rr(ctx, -20, 44, 40, 22, 6); ctx.fill(); ctx.stroke();

      // Svalnatý trup garážové krysy
      const torsoG = ctx.createLinearGradient(-60, -40, 60, 50);
      torsoG.addColorStop(0, '#6b7280');
      torsoG.addColorStop(0.5, '#9ca3af');
      torsoG.addColorStop(1, '#4b5563');
      ctx.fillStyle = torsoG;
      ctx.beginPath();
      ctx.ellipse(0, 6, 72, 62, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // Světlejší břicho
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.ellipse(0, 14, 42, 36, 0, 0, Math.PI * 2); ctx.fill();

      // Hlava krysy
      ctx.fillStyle = '#7c8594';
      ctx.beginPath(); ctx.ellipse(0, -68, 54, 46, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Velké kulaté krysí uši (levé natržené od rvaček!)
      ctx.fillStyle = '#6b7280';
      ctx.beginPath(); ctx.arc(-48, -104, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(48, -104, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath(); ctx.arc(-48, -104, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(48, -104, 15, 0, Math.PI * 2); ctx.fill();

      // Špičatý čumák a vousky
      ctx.fillStyle = '#9ca3af';
      ctx.beginPath(); ctx.ellipse(0, -48, 28, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f472b6';
      ctx.beginPath(); ctx.ellipse(0, -54, 11, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Oči a naštvané obočí
      if (r.state === 'ko' || r.state === 'stunned') {
        ctx.strokeStyle = INK; ctx.lineWidth = 4;
        const dx = (cx, cy) => {
          ctx.beginPath();
          ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy + 7);
          ctx.moveTo(cx + 7, cy - 7); ctx.lineTo(cx - 7, cy + 7);
          ctx.stroke();
        };
        dx(-19, -76); dx(19, -76);
      } else {
        ctx.fillStyle = r.rage ? '#fef08a' : '#fff';
        ctx.beginPath(); ctx.arc(-19, -76, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(19, -76, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = r.rage ? '#dc2626' : '#111';
        ctx.beginPath(); ctx.arc(-17, -75, 5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(17, -75, 5, 0, Math.PI * 2); ctx.fill();
        // Zuřivé obočí
        ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-34, -92); ctx.lineTo(-8, -82);
        ctx.moveTo(34, -92); ctx.lineTo(8, -82);
        ctx.stroke();
      }

      // Zlatý zub v šklebu
      ctx.fillStyle = '#fff';
      rr(ctx, -14, -40, 12, 13, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#facc15';
      rr(ctx, 2, -40, 12, 13, 3); ctx.fill(); ctx.stroke();

      // Kroužící hvězdičky při omráčení nebo KO
      if (r.state === 'ko' || r.state === 'stunned') {
        for (let k = 0; k < 4; k++) {
          const a = this.t * 5.2 + (k * Math.PI * 2) / 4;
          drawStar(ctx, Math.cos(a) * 58, -124 + Math.sin(a) * 14, 10, NEON_Y);
        }
      }

      // VELKÉ NAFOUKLÉ MODRO-ZLATÉ BOXERSKÉ RUKAVICE KRYSY + TELEGRAFIE ÚDERŮ!
      let lx = -84, ly = 10, lr = 36;
      let rx = 84, ry = 10, rrSize = 36;

      if (r.guard && r.state === 'idle') {
        lx = -34; ly = -24; rx = 34; ry = -24;
      } else if (r.state === 'windup_r') {
        // Krysa natahuje svou pravou ruku (vlevo na obrazovce)
        lx = -132; ly = -32; lr = 44;
      } else if (r.state === 'strike_r') {
        lx = -12; ly = 96; lr = 56;
      } else if (r.state === 'windup_l') {
        // Krysa natahuje svou levou ruku (vpravo na obrazovce)
        rx = 132; ry = -32; rrSize = 44;
      } else if (r.state === 'strike_l') {
        rx = 12; ry = 96; rrSize = 56;
      } else if (r.state === 'windup_smash') {
        lx = -46; ly = -126; lr = 44;
        rx = 46; ry = -126; rrSize = 44;
      } else if (r.state === 'strike_smash') {
        lx = -32; ly = 108; lr = 56;
        rx = 32; ry = 108; rrSize = 56;
      }

      this.drawBoxingGlove(ctx, lx, ly, lr, '#2563eb', '#93c5fd', false);
      this.drawBoxingGlove(ctx, rx, ry, rrSize, '#2563eb', '#93c5fd', true);

      // Čitelná komiksová telegrafie úderu krysy
      if (r.state === 'windup_r') {
        comicText(ctx, 'UHNĚTE DOPRAVA! ►', 0, -145, 22, NEON_Y, 5);
      } else if (r.state === 'windup_l') {
        comicText(ctx, '◄ UHNĚTE DOLEVA!', 0, -145, 22, NEON_Y, 5);
      } else if (r.state === 'windup_smash') {
        comicText(ctx, 'POZOR! DRTIČ! UHNĚTE!', 0, -162, 24, '#ff453a', 5);
      }

      ctx.restore();
    }

    drawPepa(ctx) {
      const p = this.pepa;
      ctx.save();
      const bob = p.state === 'ko' ? 0 : Math.sin(this.t * 9) * 5;
      const tilt = p.state === 'dodge_l' ? -0.24 : p.state === 'dodge_r' ? 0.24 : 0;
      const koDrop = p.state === 'ko' ? Math.min(85, this.koTimer * 180) : 0;
      ctx.translate(W / 2 + p.xOff, 650 + bob + koDrop);
      ctx.rotate(tilt);

      // Lasičí ocas
      ctx.strokeStyle = '#6b3e1e';
      ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, 62);
      ctx.quadraticCurveTo(-78, 86, -98, 48 + Math.sin(this.t * 10) * 10);
      ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke();

      // ČERVENO-BÍLÉ PRUHOVANÉ BOXERSKÉ TRENKY PEPY!
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-54, 40); ctx.lineTo(54, 40);
      ctx.lineTo(62, 108); ctx.lineTo(8, 108); ctx.lineTo(0, 86);
      ctx.lineTo(-8, 108); ctx.lineTo(-62, 108);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Bílé svislé pruhy na trenkách
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-38, 48, 10, 56);
      ctx.fillRect(-10, 48, 10, 38);
      ctx.fillRect(18, 48, 10, 56);
      // Černý pas trenek s nápisem PEPA
      ctx.fillStyle = '#140c08';
      rr(ctx, -56, 32, 112, 18, 5); ctx.fill(); ctx.stroke();
      ctx.font = '900 12px ' + FONT_T;
      ctx.fillStyle = NEON_Y; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('PEPA', 0, 42);

      // Tělo Pepy (pohled zezadu / 3/4 Punch-Out)
      ctx.fillStyle = '#8b5228';
      ctx.beginPath(); ctx.ellipse(0, 2, 46, 44, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Hlava Pepy a špičatá lasičí ouška
      ctx.fillStyle = '#9c5d2e';
      ctx.beginPath(); ctx.ellipse(0, -48, 36, 30, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7a451e';
      ctx.beginPath(); ctx.ellipse(-26, -72, 11, 16, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(26, -72, 11, 16, 0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Hvězdičky nad Pepou při KO
      if (p.state === 'ko') {
        for (let k = 0; k < 3; k++) {
          const a = this.t * 5 + (k * Math.PI * 2) / 3;
          drawStar(ctx, Math.cos(a) * 44, -95 + Math.sin(a) * 10, 9, NEON_Y);
        }
      }

      // VELKÉ NAFOUKLÉ ČERVENÉ BOXERSKÉ RUKAVICE PEPY!
      let lx = -66, ly = -22, lr = 36;
      let rx = 66, ry = -22, rrSize = 36;
      if (p.state === 'block') {
        lx = -26; ly = -54; lr = 40;
        rx = 26; ry = -54; rrSize = 40;
      } else if (p.state === 'punch_l') {
        lx = -18; ly = -168; lr = 46;
      } else if (p.state === 'punch_r') {
        rx = 18; ry = -168; rrSize = 46;
      } else if (p.state === 'special') {
        const fl = Math.sin(this.t * 48) > 0;
        lx = fl ? -24 : -68; ly = fl ? -175 : -30; lr = fl ? 48 : 36;
        rx = !fl ? 24 : 68; ry = !fl ? -175 : -30; rrSize = !fl ? 48 : 36;
      }

      this.drawBoxingGlove(ctx, lx, ly, lr, '#dc2626', '#fca5a5', false);
      this.drawBoxingGlove(ctx, rx, ry, rrSize, '#dc2626', '#fca5a5', true);

      ctx.restore();
    }

    drawHUD(ctx) {
      ctx.fillStyle = '#140c08';
      ctx.fillRect(0, 0, W, HUD_H);
      ctx.fillStyle = NEON_Y;
      ctx.fillRect(0, HUD_H - 4, W, 4);

      // ZPĚT tlačítko uprostřed nahoře
      this.ui.back = drawButton(ctx, W / 2 - 42, 10, 84, 34, 'ZPĚT', '#f3e5cc', INK, 15);

      // Pepa HP (vlevo)
      comicText(ctx, 'PEPA', 18, 24, 18, '#ff6b6b', 3.5, 'left');
      ctx.fillStyle = '#2d1a1a';
      rr(ctx, 16, 38, 198, 22, 8); ctx.fill();
      const pw = Math.max(0, (this.pepa.hp / this.pepa.maxHp) * 194);
      if (pw > 0) { ctx.fillStyle = '#ef4444'; rr(ctx, 18, 40, pw, 18, 6); ctx.fill(); }
      ctx.lineWidth = 2.5; ctx.strokeStyle = INK; rr(ctx, 16, 38, 198, 22, 8); ctx.stroke();

      // Škodolibost / Speciál bar (vlevo pod HP)
      ctx.fillStyle = '#241830';
      rr(ctx, 16, 66, 198, 16, 7); ctx.fill();
      const sw = Math.max(0, (this.pepa.special / 100) * 194);
      if (sw > 0) {
        ctx.fillStyle = this.pepa.special >= 100 ? NEON_M : NEON_Y;
        rr(ctx, 18, 68, sw, 12, 5); ctx.fill();
      }
      ctx.lineWidth = 2; ctx.strokeStyle = INK; rr(ctx, 16, 66, 198, 16, 7); ctx.stroke();
      ctx.font = '800 11px ' + FONT_B; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
      ctx.fillText(this.pepa.special >= 100 ? 'ZLOTŘILÝ KOMBO PŘIPRAVENO!' : 'ŠKODOLIBOST', 18, 95);

      // Garážová krysa HP (vpravo)
      comicText(ctx, 'KRYSÁK RUDA', W - 18, 24, 18, '#60a5fa', 3.5, 'right');
      ctx.fillStyle = '#172033';
      rr(ctx, W - 214, 38, 198, 22, 8); ctx.fill();
      const rw = Math.max(0, (this.rat.hp / this.rat.maxHp) * 194);
      if (rw > 0) { ctx.fillStyle = this.rat.rage ? '#f97316' : '#3b82f6'; rr(ctx, W - 212, 40, rw, 18, 6); ctx.fill(); }
      ctx.lineWidth = 2.5; ctx.strokeStyle = INK; rr(ctx, W - 214, 38, 198, 22, 8); ctx.stroke();

      // Skóre vpravo dole v HUD
      comicText(ctx, 'SKÓRE ' + this.score, W - 18, 86, 16, NEON_Y, 3, 'right');
    }

    drawControls(ctx) {
      // Spodní ovládací panel pro mobil i myš
      ctx.fillStyle = '#160d07';
      ctx.fillRect(0, 760, W, H - 760);
      ctx.fillStyle = '#3b2618';
      ctx.fillRect(0, 760, W, 4);

      // Horní řada: LEVÝ HÁK · ZLOTŘILÝ KOMBO · PRAVÝ HÁK
      this.ui.punchL = drawButton(ctx, 16, 774, 164, 74, 'LEVÝ HÁK', '#ef4444', '#fff', 20);
      const specReady = this.pepa.special >= 100;
      const specBg = specReady ? (Math.sin(this.t * 14) > 0 ? NEON_M : NEON_Y) : '#3f3547';
      this.ui.special = drawButton(ctx, 192, 774, 156, 74, specReady ? 'KOMBO!' : Math.floor(this.pepa.special) + '%', specBg, specReady ? INK : '#9ca3af', 22);
      this.ui.punchR = drawButton(ctx, 360, 774, 164, 74, 'PRAVÝ HÁK', '#ef4444', '#fff', 20);

      // Dolní řada: ◄ UHYB · KRYT · UHYB ►
      this.ui.dodgeL = drawButton(ctx, 16, 862, 164, 78, '◄ UHYB', NEON_Y, INK, 22);
      this.ui.block = drawButton(ctx, 192, 862, 156, 78, 'KRYT', this.pepa.blocking ? '#60a5fa' : '#cbd5e1', INK, 22);
      this.ui.dodgeR = drawButton(ctx, 360, 862, 164, 78, 'UHYB ►', NEON_Y, INK, 22);
    }

    drawOverlay(ctx) {
      if (this.phase === 'intro') {
        ctx.fillStyle = 'rgba(10, 6, 4, 0.76)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PAPER;
        rr(ctx, 34, 170, W - 68, 540, 22); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

        ctx.fillStyle = NEON_M;
        rr(ctx, W / 2 - 80, 148, 160, 38, 12); ctx.fill(); ctx.stroke();
        comicText(ctx, 'FINÁLE L30', W / 2, 168, 18, '#fff', 3.5);

        comicText(ctx, 'GARÁŽOVEJ RING', W / 2, 228, 34, NEON_Y, 6);

        ctx.font = '700 17px ' + FONT_B;
        ctx.fillStyle = INK;
        ctx.textAlign = 'center';
        const lines = [
          'Krysák Ruda si myslí, že mu patří celá dílna!',
          'Hevery v rozích, provazy z prodlužovaček, jde se na věc.',
          '',
          'Sleduj krysu: když se rozmáchne, uhni (◄ / ►)',
          'nebo drž KRYT. Na drtič shora musíš uhnout!',
          'Nabij ŠKODOLIBOST na 100 % a pusť ZLOTŘILÝ KOMBO!',
          'Klávesnice: A/D uhyb · S kryt · J/K háky · Mezerník kombo'
        ];
        lines.forEach(function (ln, i) {
          ctx.fillText(ln, W / 2, 286 + i * 31);
        });

        this.ui.play = drawButton(ctx, 88, 540, W - 176, 62, 'VLEZT DO RINGU!', NEON_Y, INK, 22);
        this.ui.exit = drawButton(ctx, 130, 618, W - 260, 48, 'ZPĚT DO DÍLNY', '#e2d4bc', INK, 18);
      } else if (this.phase === 'gameover') {
        ctx.fillStyle = 'rgba(14, 5, 4, 0.76)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PAPER;
        rr(ctx, 42, 230, W - 84, 430, 22); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

        comicText(ctx, 'K.O.! KRYSA VEDLA', W / 2, 294, 30, '#ff453a', 6);
        ctx.font = '700 18px ' + FONT_B;
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        ctx.fillText('Ruda tě trefil pořádně tvrdě, ale odvetu dáš!', W / 2, 355);
        ctx.fillText('Zásahy: ' + this.hitsLanded + ' · Úhyby: ' + this.dodges + ' · Skóre: ' + this.score, W / 2, 395);

        this.ui.retry = drawButton(ctx, 96, 465, W - 192, 60, 'ODVETA V RINGU', NEON_Y, INK, 21);
        this.ui.exit = drawButton(ctx, 136, 542, W - 272, 48, 'ZPĚT DO DÍLNY', '#e2d4bc', INK, 18);
      } else if (this.phase === 'win') {
        ctx.fillStyle = 'rgba(10, 12, 6, 0.76)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PAPER;
        rr(ctx, 42, 215, W - 84, 465, 22); ctx.fill();
        ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

        comicText(ctx, 'ŠAMPION DÍLNY!', W / 2, 282, 33, '#4cff7a', 6);
        ctx.font = '700 18px ' + FONT_B;
        ctx.fillStyle = INK; ctx.textAlign = 'center';
        ctx.fillText('Krysák Ruda počítá hvězdičky a dílna je tvoje!', W / 2, 344);
        ctx.fillText('Skóre: ' + this.score + ' · Zásahy: ' + this.hitsLanded + ' · Úhyby: ' + this.dodges, W / 2, 384);

        this.ui.next = drawButton(ctx, 96, 452, W - 192, 60, 'DALŠÍ SVĚT', '#4cff7a', INK, 22);
        this.ui.retry = drawButton(ctx, 96, 528, W - 192, 52, 'DÁT SI ODVETU', NEON_Y, INK, 19);
        this.ui.exit = drawButton(ctx, 136, 596, W - 272, 44, 'ZPĚT DO DÍLNY', '#e2d4bc', INK, 17);
      }
    }

    draw(ctx) {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
      }

      this.drawGarageRing(ctx);
      this.drawRat(ctx);
      this.drawPepa(ctx);

      // Částice potu a jisker
      for (const pt of this.parts) {
        ctx.save();
        ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        ctx.fillStyle = pt.col;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Komiksová citoslovce (PRÁSK!, BUM!, KŘUP!)
      for (const b of this.bursts) {
        ctx.save();
        ctx.globalAlpha = clamp(b.life / b.maxLife, 0, 1);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        comicText(ctx, b.text, 0, 0, b.size, b.col, 5.5);
        ctx.restore();
      }

      if (this.flashA > 0 && this.flashCol) {
        ctx.fillStyle = this.flashCol;
        ctx.globalAlpha = this.flashA * 0.45;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      this.drawHUD(ctx);
      this.drawControls(ctx);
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
      if (this.phase !== 'play') return;

      if (hit(this.ui.dodgeL, p)) { this.doDodge(-1); return; }
      if (hit(this.ui.dodgeR, p)) { this.doDodge(1); return; }
      if (hit(this.ui.block, p)) { this.setBlock(true); return; }
      if (hit(this.ui.punchL, p)) { this.doPunch('left'); return; }
      if (hit(this.ui.punchR, p)) { this.doPunch('right'); return; }
      if (hit(this.ui.special, p)) { this.doSpecial(); return; }

      // Tap přímo na ring / krysu nebo swipe pro úhyb
      if (p.y > HUD_H && p.y < 760) {
        this.swipeStart = { x: p.x, y: p.y };
      }
    }

    onMove(p) {
      if (this.phase !== 'play' || !this.swipeStart) return;
      const dx = p.x - this.swipeStart.x;
      if (Math.abs(dx) > 46) {
        this.doDodge(dx < 0 ? -1 : 1);
        this.swipeStart = null;
      }
    }

    onUp() {
      if (this.pepa.blocking) this.setBlock(false);
      if (this.swipeStart && this.phase === 'play') {
        // Krátké ťuknutí na krysu = levý nebo pravý hák
        this.doPunch(this.swipeStart.x < W / 2 ? 'left' : 'right');
      }
      this.swipeStart = null;
    }

    onKey(code, down) {
      if (code === 'KeyS' || code === 'ArrowDown' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.setBlock(down);
        return;
      }
      if (!down) return;
      if (this.phase === 'intro' || this.phase === 'gameover') {
        if (code === 'Enter' || code === 'Space') this.startRun();
        return;
      }
      if (code === 'ArrowLeft' || code === 'KeyA') this.doDodge(-1);
      else if (code === 'ArrowRight' || code === 'KeyD') this.doDodge(1);
      else if (code === 'KeyJ' || code === 'KeyZ') this.doPunch('left');
      else if (code === 'KeyK' || code === 'KeyX') this.doPunch('right');
      else if (code === 'Space' || code === 'KeyE') this.doSpecial();
    }

    exitNow() {
      if (this.opts && typeof this.opts.onExit === 'function') this.opts.onExit();
      else if (this.opts && typeof this.opts.onBack === 'function') this.opts.onBack();
      else this.onExit();
    }

    static mount(container, opts) {
      const o = opts || {};
      const inst = new SpecialBoxing(o.G, o.sfx || o.audio, o.persist, o.onExit || o.onBack);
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
    global.SpecialBoxing = SpecialBoxing;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SpecialBoxing;
  }
})(typeof window !== 'undefined' ? window : globalThis);
