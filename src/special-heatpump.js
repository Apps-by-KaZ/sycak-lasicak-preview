// Speciální minihry Světa 5 (Tepelné čerpadlo):
// - L45: window.SpecialSteamRodeo ("Parní rodeo")
// - L50: window.SpecialThermostatWar ("Termostatová válka" - Velké finále!)
// Podporují jak SpecialX.mount(container, opts), tak přímé EggShooter rozhraní new SpecialX(G, sfx, persist, onExit).
(function () {
  'use strict';

  const W = 540;
  const H = 960;
  const HUD_H = 70;
  const FONT_T = '"Bangers", "Impact", "Arial Black", sans-serif';
  const FONT_B = '"Fredoka", "Nunito", system-ui, -apple-system, sans-serif';
  const INK = '#120b16';
  const PAPER = '#fff8e7';
  const NEON_Y = '#ffe600';
  const NEON_M = '#ff2bd6';

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function safeSfx(sfx, fn) {
    try {
      if (sfx && typeof sfx[fn] === 'function') {
        const args = Array.prototype.slice.call(arguments, 2);
        return sfx[fn].apply(sfx, args);
      }
    } catch (_) {}
    return false;
  }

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

  function hit(box, x, y) {
    return !!(box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h);
  }

  function comicText(ctx, text, x, y, size, fill, stroke, align) {
    ctx.save();
    ctx.font = '900 ' + size + 'px ' + FONT_T;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, Math.round(size * 0.16));
    ctx.strokeStyle = stroke || INK;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill || NEON_Y;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawButton(ctx, x, y, w, h, label, bg, fg) {
    ctx.save();
    rr(ctx, x + 4, y + 6, w, h, 18);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fill();
    rr(ctx, x, y, w, h, 18);
    ctx.fillStyle = bg || NEON_Y;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = fg || INK;
    ctx.font = '900 28px ' + FONT_T;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.restore();
    return { x, y, w, h };
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || '').split(' ');
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function mountSpecial(ClassRef, container, opts) {
    opts = opts || {};
    const host = container || document.body;
    const isCanvas = host && host.tagName === 'CANVAS';
    const canvas = isCanvas ? host : document.createElement('canvas');
    if (!isCanvas) {
      canvas.width = W * 2;
      canvas.height = H * 2;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.maxWidth = '540px';
      canvas.style.maxHeight = '960px';
      canvas.style.display = 'block';
      canvas.style.margin = '0 auto';
      canvas.style.touchAction = 'none';
      canvas.style.userSelect = 'none';
      host.innerHTML = '';
      host.appendChild(canvas);
    }
    const ctx = canvas.getContext('2d');
    const inst = new ClassRef(opts.G, opts.sfx, opts.persist, opts.onExit, opts);
    inst.openIntro();

    let rafId = 0;
    let lastT = performance.now();
    let destroyed = false;

    function toLogical(ev) {
      const rect = canvas.getBoundingClientRect();
      const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
      const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * W,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * H,
      };
    }

    const onPointerDown = (ev) => {
      ev.preventDefault();
      const p = toLogical(ev);
      inst.onDown(p.x, p.y);
    };
    const onPointerMove = (ev) => {
      const p = toLogical(ev);
      inst.onMove(p.x, p.y);
    };
    const onPointerUp = (ev) => {
      const p = ev.changedTouches
        ? (function () {
            const rect = canvas.getBoundingClientRect();
            return {
              x: ((ev.changedTouches[0].clientX - rect.left) / Math.max(1, rect.width)) * W,
              y: ((ev.changedTouches[0].clientY - rect.top) / Math.max(1, rect.height)) * H,
            };
          })()
        : toLogical(ev);
      inst.onUp(p.x, p.y);
    };
    const onKeyDown = (ev) => { inst.onKey(ev.code, true); };
    const onKeyUp = (ev) => { inst.onKey(ev.code, false); };

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      inst.update(dt);
      ctx.save();
      const sx = canvas.width / W;
      const sy = canvas.height / H;
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      inst.draw(ctx);
      ctx.restore();
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (!isCanvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
      if (typeof inst.destroy === 'function') inst.destroy();
    }

    return {
      instance: inst,
      destroy,
      start: () => inst.startRun(),
      openIntro: () => inst.openIntro(),
    };
  }

  // ============================================================================
  // L45: PARNÍ RODEO (SpecialSteamRodeo)
  // ============================================================================
  const RODEO_QUIPS = [
    'JÍÍÍHÁÁÁ! Trubka jede jak drak!',
    'Krtku, uhni z kolejí!',
    'Pára na max! Tady to pálí!',
    'Bacha, mrzne mi ocas!',
    'PRÁSK! Krtinec na maděru!',
  ];

  class SpecialSteamRodeo {
    constructor(G, sfx, persist, onExit, opts) {
      this.G = G || { save: { lives: 5, maxLives: 5, lup: 0, muted: false } };
      this.sfx = sfx || {};
      this.persist = typeof persist === 'function' ? persist : () => {};
      this.onExit = typeof onExit === 'function' ? onExit : () => {};
      this.opts = opts || {};
      this.phase = 'intro'; // intro | play | win | fail
      this.ui = {};
      this.holdingSteam = false;
      this.keySteam = false;
      this.resetRunState();
    }

    static mount(container, opts) {
      return mountSpecial(SpecialSteamRodeo, container, opts);
    }

    mount(container, opts) {
      return mountSpecial(SpecialSteamRodeo, container, opts || this.opts);
    }

    destroy() {}

    resetRunState() {
      this.t = 0;
      this.distance = 0; // 0..1000 m
      this.goalDist = 1000;
      this.pepaY = 470;
      this.pepaVy = 0;
      this.temp = 52; // 0..100 (zelená zóna 28..76)
      this.lives = 3;
      this.hurtCD = 0;
      this.extremeT = 0; // čas mimo optimální zónu
      this.molesSmashed = 0;
      this.objects = []; // { type: 'mole'|'rock'|'ice'|'geyser', x, y, r, hit }
      this.spawnCD = 0.8;
      this.puffs = [];
      this.sparks = [];
      this.quip = '';
      this.quipT = 0;
      this.shake = 0;
      this.scroll = 0;
      this.stars = 3;
      this.reportedEnd = false;
    }

    start() { this.openIntro(); }
    openIntro() {
      this.resetRunState();
      this.phase = 'intro';
    }

    startRun() {
      this.resetRunState();
      this.phase = 'play';
      safeSfx(this.sfx, 'click');
      this.showQuip('JÍÍÍHÁÁÁ! Drž se trubky!');
    }

    showQuip(txt) {
      this.quip = txt;
      this.quipT = 1.9;
    }

    spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 210;
        this.sparks.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 4 + Math.random() * 6,
          color,
          life: 0.6 + Math.random() * 0.4,
          maxLife: 1.0,
        });
      }
    }

    update(dt) {
      this.t += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);
      if (this.hurtCD > 0) this.hurtCD = Math.max(0, this.hurtCD - dt);
      if (this.quipT > 0) this.quipT = Math.max(0, this.quipT - dt);

      // Částice páry a jisker
      for (let i = this.puffs.length - 1; i >= 0; i--) {
        const p = this.puffs[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += dt * 18;
        p.life -= dt;
        if (p.life <= 0) this.puffs.splice(i, 1);
      }
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 320 * dt;
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }

      if (this.phase !== 'play') return;

      const steamOn = this.holdingSteam || this.keySteam;
      const inGreen = this.temp >= 28 && this.temp <= 76;
      const speed = inGreen ? 38 : 26; // m/s
      this.distance = Math.min(this.goalDist, this.distance + speed * dt);
      this.scroll += speed * 8.5 * dt;

      // Regulace páry a teploty
      if (steamOn) {
        this.pepaVy -= 760 * dt;
        this.temp = clamp(this.temp + 34 * dt, 0, 100);
        if (Math.random() < dt * 26) {
          this.puffs.push({
            x: 112,
            y: this.pepaY + 8 + (Math.random() - 0.5) * 14,
            vx: -170 - Math.random() * 80,
            vy: (Math.random() - 0.5) * 40,
            r: 8 + Math.random() * 6,
            color: this.temp > 76 ? 'rgba(255,140,80,0.65)' : 'rgba(240,250,255,0.65)',
            life: 0.45,
          });
        }
      } else {
        this.pepaVy += 640 * dt;
        this.temp = clamp(this.temp - 28 * dt, 0, 100);
      }

      this.pepaVy = clamp(this.pepaVy, -340, 340);
      this.pepaY += this.pepaVy * dt;
      if (this.pepaY < 210) { this.pepaY = 210; this.pepaVy = Math.max(0, this.pepaVy); }
      if (this.pepaY > 750) { this.pepaY = 750; this.pepaVy = Math.min(0, this.pepaVy); }

      // Přehřátí nebo zamrznutí
      if (this.temp <= 8 || this.temp >= 92) {
        this.extremeT += dt;
        if (this.extremeT >= 1.15 && this.hurtCD <= 0) {
          this.extremeT = 0;
          this.takeDamage(this.temp >= 92 ? 'AU! Trubka je rozžhavená!' : 'BRRR! Přimrzl jsem k ventilu!');
          this.temp = clamp(this.temp, 30, 70);
        }
      } else {
        this.extremeT = Math.max(0, this.extremeT - dt * 1.5);
      }

      // Generování krtinců, balvanů, ledu a gejzírů
      this.spawnCD -= dt;
      if (this.spawnCD <= 0) {
        this.spawnCD = 0.72 + Math.random() * 0.48;
        const r = Math.random();
        let type = 'mole';
        if (r < 0.36) type = 'mole';
        else if (r < 0.72) type = 'rock';
        else if (r < 0.86) type = 'ice';
        else type = 'geyser';

        const y = 235 + Math.random() * 485;
        this.objects.push({
          type,
          x: W + 65,
          y,
          r: type === 'rock' ? 32 : (type === 'mole' ? 30 : 26),
          hit: false,
        });
      }

      // Pohyb a kolize objektů
      const pepaX = 165;
      for (let i = this.objects.length - 1; i >= 0; i--) {
        const o = this.objects[i];
        o.x -= speed * 8.5 * dt;
        if (!o.hit && Math.hypot(o.x - pepaX, o.y - this.pepaY) < o.r + 34) {
          o.hit = true;
          if (o.type === 'mole') {
            this.molesSmashed++;
            this.distance = Math.min(this.goalDist, this.distance + 22);
            this.spawnBurst(o.x, o.y, '#8d5524', 18);
            this.shake = 0.35;
            safeSfx(this.sfx, 'crunch', 2.0);
            this.showQuip(pick(['PRÁSK! Krtinec vzduchem!', 'Krtku, sorry jako!', 'BOOM! +22 m!']));
          } else if (o.type === 'ice') {
            this.temp = clamp(this.temp - 24, 15, 100);
            this.spawnBurst(o.x, o.y, '#74c0fc', 14);
            safeSfx(this.sfx, 'hiss');
            this.showQuip('CHLADIVÁ KRYSTALKA! Pšššt!');
          } else if (o.type === 'geyser') {
            this.temp = clamp(this.temp + 24, 0, 88);
            this.spawnBurst(o.x, o.y, '#ff922b', 14);
            safeSfx(this.sfx, 'spark');
            this.showQuip('HORKÁ PÁRA! Jede to!');
          } else if (o.type === 'rock' && this.hurtCD <= 0) {
            this.spawnBurst(o.x, o.y, '#adb5bd', 16);
            this.takeDamage('AU! Žulovej šutr pod zahradou!');
          }
        }
        if (o.x < -80 || (o.hit && o.type !== 'rock')) {
          this.objects.splice(i, 1);
        }
      }

      if (this.distance >= this.goalDist) {
        this.phase = 'win';
        this.stars = this.lives >= 3 ? 3 : (this.lives === 2 ? 2 : 1);
        safeSfx(this.sfx, 'winSting');
        if (!this.reportedEnd) {
          this.reportedEnd = true;
          if (typeof this.opts.onWin === 'function') this.opts.onWin({ stars: this.stars, moles: this.molesSmashed });
          if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: true, stars: this.stars });
        }
      }
    }

    takeDamage(msg) {
      this.lives--;
      this.hurtCD = 1.4;
      this.shake = 0.85;
      this.showQuip(msg);
      safeSfx(this.sfx, 'splat');
      if (this.lives <= 0) {
        this.phase = 'fail';
        safeSfx(this.sfx, 'failSting');
        if (!this.reportedEnd) {
          this.reportedEnd = true;
          if (typeof this.opts.onFail === 'function') this.opts.onFail({ reason: 'crashed', dist: Math.round(this.distance) });
          if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: false, stars: 0 });
        }
      }
    }

    drawPipePepa(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      const tilt = clamp(this.pepaVy / 650, -0.35, 0.35);
      ctx.rotate(tilt);

      // Barva trubky podle teploty (modrá = mráz, měděná = ok, žhavá červená = přehřátí)
      let pipeCol = '#d97736';
      if (this.temp < 25) pipeCol = '#4dabf7';
      else if (this.temp > 78) pipeCol = '#ff3b30';

      // Raketová trubka kolektoru
      rr(ctx, -64, -14, 128, 32, 12);
      ctx.fillStyle = pipeCol;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Příruba a tryska vzadu
      ctx.fillStyle = '#495057';
      ctx.fillRect(-72, -18, 16, 40);
      ctx.strokeRect(-72, -18, 16, 40);
      // Špička vpředu (prorazí krtince)
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(60, -16);
      ctx.lineTo(86, 2);
      ctx.lineTo(60, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pepa sedí rozkročmo na trubce jak kovboj!
      if (this.hurtCD > 0 && Math.floor(this.t * 16) % 2 === 0) ctx.globalAlpha = 0.55;
      // Tělo
      rr(ctx, -22, -56, 44, 46, 18);
      ctx.fillStyle = '#b86528';
      ctx.fill();
      ctx.stroke();
      // Hlava s brýlemi pro letce!
      ctx.beginPath(); ctx.ellipse(4, -68, 26, 21, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Kovbojský klobouk / helma
      ctx.fillStyle = '#6f3e1d';
      ctx.beginPath(); ctx.ellipse(4, -84, 34, 8, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      rr(ctx, -14, -104, 36, 20, 8); ctx.fill(); ctx.stroke();
      // Letecké brýle + široký škodolibý škleb
      ctx.fillStyle = '#74c0fc';
      ctx.beginPath(); ctx.arc(14, -71, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(16, -73, 3, 0, Math.PI * 2); ctx.fill();
      // Šála vlající ve větru
      ctx.strokeStyle = '#ff2bd6';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -52);
      ctx.quadraticCurveTo(-45, -56 + Math.sin(this.t * 20) * 10, -72, -46 + Math.cos(this.t * 18) * 12);
      ctx.stroke();
      ctx.restore();
    }

    draw(ctx) {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate((Math.random() - 0.5) * this.shake * 14, (Math.random() - 0.5) * this.shake * 14);
      }

      // Podzemní vrstva pod zahradou (horní pruh trávníku + hluboká hlína + vrstvy hornin)
      ctx.fillStyle = '#24140d';
      ctx.fillRect(0, 0, W, H);

      // Horní okraj trávníku (zahrada nad kolektorem)
      ctx.fillStyle = '#2b8a3e';
      ctx.fillRect(0, HUD_H + 14, W, 92);
      ctx.fillStyle = '#40c057';
      for (let i = 0; i < 10; i++) {
        const gx = ((i * 75 - (this.scroll * 0.6) % 75) + 75) % (W + 75) - 40;
        ctx.beginPath();
        ctx.arc(gx, HUD_H + 106, 26, Math.PI, 0);
        ctx.fill();
      }

      // Podzemní pruhy a potrubí v pozadí (paralaxa)
      ctx.fillStyle = '#382015';
      ctx.fillRect(0, 178, W, 620);
      ctx.strokeStyle = 'rgba(255, 160, 80, 0.14)';
      ctx.lineWidth = 10;
      for (let r = 0; r < 5; r++) {
        const yy = 240 + r * 125;
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
      }
      // Kamínky v hlíně
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let k = 0; k < 18; k++) {
        const sx = ((k * 97 - this.scroll * 0.7) % (W + 100) + (W + 100)) % (W + 100) - 50;
        const sy = 200 + (k * 53) % 560;
        ctx.beginPath(); ctx.arc(sx, sy, 6 + (k % 5) * 2, 0, Math.PI * 2); ctx.fill();
      }

      // Pára za trubkou
      for (let i = 0; i < this.puffs.length; i++) {
        const p = this.puffs[i];
        ctx.globalAlpha = clamp(p.life / 0.45, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Objekty (krtince, kameny, led, gejzíry)
      for (let i = 0; i < this.objects.length; i++) {
        const o = this.objects[i];
        ctx.save();
        ctx.translate(o.x, o.y);
        if (o.type === 'mole') {
          // Krtinec s vykuleným krtkem!
          ctx.fillStyle = '#6b3e1b';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 10, o.r, Math.PI, 0);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Krtek
          ctx.fillStyle = '#2b2d42';
          ctx.beginPath(); ctx.arc(0, -10, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ff8787';
          ctx.beginPath(); ctx.arc(0, -8, 5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(-6, -15, 4, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(6, -15, 4, 0, Math.PI * 2); ctx.fill();
        } else if (o.type === 'rock') {
          ctx.fillStyle = '#6c757d';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(-28, 12); ctx.lineTo(-22, -24); ctx.lineTo(14, -28); ctx.lineTo(30, -2); ctx.lineTo(18, 26); ctx.lineTo(-18, 24);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (o.type === 'ice') {
          ctx.fillStyle = '#74c0fc';
          ctx.strokeStyle = '#e7f5ff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, -26); ctx.lineTo(22, 0); ctx.lineTo(0, 26); ctx.lineTo(-22, 0);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (o.type === 'geyser') {
          ctx.fillStyle = '#ff6b2b';
          ctx.strokeStyle = NEON_Y;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          comicText(ctx, 'HOT', 0, 2, 16, NEON_Y, INK);
        }
        ctx.restore();
      }

      // Pepa na raketové trubce
      this.drawPipePepa(ctx, 165, this.pepaY);

      // Jiskry a hlína
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i];
        ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Vertikální teploměr vpravo!
      const tx = W - 44, ty = 210, th = 420, tw = 26;
      rr(ctx, tx - 4, ty - 4, tw + 8, th + 8, 16);
      ctx.fillStyle = 'rgba(10,8,18,0.85)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
      // Zóny teploměru (červená nahoře, zelená uprostřed, modrá dole)
      ctx.fillStyle = '#ff3b30'; ctx.fillRect(tx, ty, tw, th * 0.24);
      ctx.fillStyle = '#51cf66'; ctx.fillRect(tx, ty + th * 0.24, tw, th * 0.48);
      ctx.fillStyle = '#339af0'; ctx.fillRect(tx, ty + th * 0.72, tw, th * 0.28);
      // Ukazatel aktuální teploty
      const markerY = ty + th * (1 - this.temp / 100);
      ctx.fillStyle = NEON_Y;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tx - 14, markerY);
      ctx.lineTo(tx + 4, markerY - 9);
      ctx.lineTo(tx + 4, markerY + 9);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Hláška
      if (this.quipT > 0 && this.phase === 'play') {
        rr(ctx, 52, 185, W - 120, 48, 14);
        ctx.fillStyle = PAPER;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '800 19px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.quip, (W - 16) / 2, 209);
      }

      // Ovládací tlačítko PÁRA pro mobil
      if (this.phase === 'play') {
        const on = this.holdingSteam || this.keySteam;
        rr(ctx, 36, H - 116, W - 72, 90, 22);
        ctx.fillStyle = on ? '#ff6b2b' : '#1c7ed6';
        ctx.fill();
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        comicText(ctx, on ? 'PÁRA NA PLNO! ▲ (HŘEJE)' : 'DRŽ = PŘIDAT PÁRU ▲ · PUSŤ = CHLADIT ▼', W / 2, H - 70, 24, PAPER, INK);
      }

      this.drawHud(ctx);
      if (this.phase === 'intro') this.drawIntro(ctx);
      else if (this.phase === 'win') this.drawEnd(ctx, true);
      else if (this.phase === 'fail') this.drawEnd(ctx, false);

      ctx.restore();
    }

    drawHud(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(12, 18, 28, 0.92)';
      ctx.fillRect(0, 0, W, HUD_H + 14);
      ctx.fillStyle = '#38d9ff';
      ctx.fillRect(0, HUD_H + 12, W, 3);

      rr(ctx, 14, 14, 82, 46, 12);
      ctx.fillStyle = '#1e2c3e';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
      ctx.fillStyle = PAPER;
      ctx.font = '900 20px ' + FONT_T;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ZPĚT', 55, 38);
      this.ui.back = { x: 14, y: 14, w: 82, h: 46 };

      const bx = 110, by = 18, bw = 240, bh = 24;
      rr(ctx, bx, by, bw, bh, 12);
      ctx.fillStyle = '#1b2638';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
      rr(ctx, bx + 3, by + 3, Math.max(8, (bw - 6) * (this.distance / this.goalDist)), bh - 6, 9);
      ctx.fillStyle = '#ff922b';
      ctx.fill();
      ctx.fillStyle = PAPER;
      ctx.font = '800 15px ' + FONT_B;
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(this.distance) + ' / ' + this.goalDist + ' m · KRTINCE: ' + this.molesSmashed, bx + bw / 2, by + bh + 16);

      const hearts = '♥'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, 3 - this.lives));
      comicText(ctx, hearts, W - 78, 38, 30, '#ff4d6d', INK);
      ctx.restore();
    }

    drawIntro(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.8)';
      ctx.fillRect(0, 0, W, H);
      rr(ctx, 36, 195, W - 72, 530, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      comicText(ctx, 'L45 · PÁRA SPECIÁL', W / 2, 250, 30, '#ff6b2b', INK);
      comicText(ctx, 'PARNÍ RODEO', W / 2, 310, 50, NEON_Y, INK);

      ctx.fillStyle = INK;
      ctx.font = '700 21px ' + FONT_B;
      ctx.textAlign = 'center';
      const lines = wrapLines(ctx, 'Pepa osedlal vystřelenou trubku ze zemního kolektoru jak raketu! Reguluj páru držením a pouštěním, drž teploměr v zelený zóně (ani uvařit, ani zamrznout), prostřeluj krtince a vyhni se šutrům!', W - 130);
      lines.forEach((ln, idx) => ctx.fillText(ln, W / 2, 385 + idx * 30));

      ctx.font = '800 18px ' + FONT_B;
      ctx.fillStyle = '#c94a10';
      ctx.fillText('Drž prst / Mezerník = pára nahoru · Pusť = dolů a chladit', W / 2, 588);

      this.ui.play = drawButton(ctx, 110, 622, W - 220, 68, 'JÍÍÍHÁÁÁ!', NEON_Y, INK);
      ctx.restore();
    }

    drawEnd(ctx, won) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.8)';
      ctx.fillRect(0, 0, W, H);
      rr(ctx, 40, 230, W - 80, 460, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      comicText(ctx, won ? 'RODEO POKOŘENÝ!' : 'TRUBKA V KOUŘI!', W / 2, 300, 42, won ? '#51cf66' : '#ff4d4d', INK);

      if (won) {
        const st = '★'.repeat(this.stars) + '☆'.repeat(3 - this.stars);
        comicText(ctx, st, W / 2, 370, 56, NEON_Y, INK);
        ctx.fillStyle = INK;
        ctx.font = '700 22px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('Prostřelených krtinců: ' + this.molesSmashed + '!', W / 2, 438);
        ctx.fillText('Zahrada pana domácího vypadá jak po granátu.', W / 2, 472);
      } else {
        ctx.fillStyle = INK;
        ctx.font = '700 22px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('Uletěl jsi ' + Math.round(this.distance) + ' z ' + this.goalDist + ' metrů.', W / 2, 412);
        ctx.fillText('Hlídáš teploměr v zelený zóně?', W / 2, 448);
      }

      this.ui.retry = drawButton(ctx, 70, 520, 185, 64, 'ZNOVU', NEON_Y, INK);
      this.ui.exit = drawButton(ctx, W - 255, 520, 185, 64, won ? 'POKRAČOVAT' : 'ZPĚT', won ? '#51cf66' : '#ff8787', INK);
      ctx.restore();
    }

    onDown(x, y) {
      if (hit(this.ui.back, x, y)) {
        safeSfx(this.sfx, 'click');
        this.onExit({ won: this.phase === 'win' });
        return;
      }
      if (this.phase === 'intro') {
        if (hit(this.ui.play, x, y) || y > 200) this.startRun();
        return;
      }
      if (this.phase === 'win' || this.phase === 'fail') {
        if (hit(this.ui.retry, x, y)) { this.startRun(); return; }
        if (hit(this.ui.exit, x, y)) { this.onExit({ won: this.phase === 'win', stars: this.stars }); return; }
        return;
      }
      this.holdingSteam = true;
    }

    onMove() {}
    onUp() { this.holdingSteam = false; }

    onKey(code, down) {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
        if (this.phase === 'intro' && down) { this.startRun(); return; }
        this.keySteam = down;
      }
    }
  }

  // ============================================================================
  // L50: TERMOSTATOVÁ VÁLKA - VELKÉ FINÁLE! (SpecialThermostatWar)
  // ============================================================================
  const ATTACK_TYPES = [
    { kind: 'cat', label: 'KOČKA!', color: '#ff922b', speed: 125 },
    { kind: 'hose', label: 'HADICE!', color: '#339af0', speed: 145 },
    { kind: 'pest', label: 'DERATIZÁTOR!', color: '#e64980', speed: 112 },
  ];

  const FINALE_QUIPS = [
    'Tady je jak na Bahamách! Hehehe!',
    'Domácí, vem si druhý palčáky!',
    'PÁPÁ! Pošli radši drink!',
    'Ventily k sobě, teplíčko do hnízda!',
    'Třicet stupňů dole, mínus deset nahoře!',
  ];

  class SpecialThermostatWar {
    constructor(G, sfx, persist, onExit, opts) {
      this.G = G || { save: { lives: 5, maxLives: 5, lup: 0, muted: false } };
      this.sfx = sfx || {};
      this.persist = typeof persist === 'function' ? persist : () => {};
      this.onExit = typeof onExit === 'function' ? onExit : () => {};
      this.opts = opts || {};
      this.phase = 'intro'; // intro | play | win | fail
      this.ui = {};
      this.resetRunState();
    }

    static mount(container, opts) {
      return mountSpecial(SpecialThermostatWar, container, opts);
    }

    mount(container, opts) {
      return mountSpecial(SpecialThermostatWar, container, opts || this.opts);
    }

    destroy() {}

    resetRunState() {
      this.t = 0;
      this.nestHeat = 18; // 0..100 % (100 % = VÝHRA!)
      this.lives = 4;
      // 3 ventily (sloupce 0, 1, 2): toPepa = true znamená teplo proudí dolů k Pepovi!
      this.valves = [
        { lane: 0, x: 115, y: 486, toPepa: true, spin: 0 },
        { lane: 1, x: 270, y: 486, toPepa: false, spin: 0 },
        { lane: 2, x: 425, y: 486, toPepa: true, spin: 0 },
      ];
      this.valveFlipCD = 2.6;
      this.attackCD = 2.1;
      this.attacks = []; // { id, lane, x, y, kind, label, color, speed, deflected, vy }
      this.nextAtkId = 1;
      this.deflectedCount = 0;
      this.confetti = [];
      this.sparks = [];
      this.quip = '';
      this.quipT = 0;
      this.landlordYell = '';
      this.landlordYellT = 0;
      this.shake = 0;
      this.stars = 3;
      this.reportedEnd = false;
    }

    start() { this.openIntro(); }
    openIntro() {
      this.resetRunState();
      this.phase = 'intro';
    }

    startRun() {
      this.resetRunState();
      this.phase = 'play';
      safeSfx(this.sfx, 'click');
      this.showQuip('Lehátko, brýle, koktejl... a kradu ti teplo!');
      this.landlordYell = 'PROČ JE TU ZIMA?! TOČÍM NA 30°C!';
      this.landlordYellT = 2.4;
    }

    showQuip(txt) {
      this.quip = txt;
      this.quipT = 2.0;
    }

    toggleValve(idx) {
      const v = this.valves[idx];
      if (!v) return;
      v.toPepa = !v.toPepa;
      v.spin = 1.0;
      safeSfx(this.sfx, 'clink');
      if (v.toPepa) {
        this.spawnSparks(v.x, v.y, '#ff922b', 10);
      }
    }

    spawnSparks(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 160;
        this.sparks.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 4 + Math.random() * 5,
          color,
          life: 0.55 + Math.random() * 0.3,
          maxLife: 0.85,
        });
      }
    }

    spawnConfetti() {
      const cols = [NEON_Y, NEON_M, '#51cf66', '#38d9ff', '#ff6b2b'];
      for (let i = 0; i < 65; i++) {
        this.confetti.push({
          x: Math.random() * W,
          y: -20 - Math.random() * 260,
          vx: (Math.random() - 0.5) * 90,
          vy: 110 + Math.random() * 160,
          rot: Math.random() * 6.28,
          vrot: (Math.random() - 0.5) * 8,
          w: 8 + Math.random() * 8,
          h: 5 + Math.random() * 5,
          color: cols[i % cols.length],
        });
      }
    }

    deflectAttack(atk) {
      if (atk.deflected) return;
      atk.deflected = true;
      atk.vy = -520;
      this.deflectedCount++;
      this.nestHeat = Math.min(100, this.nestHeat + 2.5);
      this.spawnSparks(atk.x, atk.y, NEON_Y, 16);
      safeSfx(this.sfx, 'pop');
      this.showQuip(pick(FINALE_QUIPS));
    }

    update(dt) {
      this.t += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);
      if (this.quipT > 0) this.quipT = Math.max(0, this.quipT - dt);
      if (this.landlordYellT > 0) this.landlordYellT = Math.max(0, this.landlordYellT - dt);

      for (let i = 0; i < this.valves.length; i++) {
        if (this.valves[i].spin > 0) this.valves[i].spin = Math.max(0, this.valves[i].spin - dt * 3.5);
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }
      for (let i = 0; i < this.confetti.length; i++) {
        const c = this.confetti[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
        if (c.y > H + 30) c.y = -20;
      }

      if (this.phase !== 'play') return;

      // Kolik ventilů posílá teplo k Pepovi?
      let pepaValves = 0;
      for (let i = 0; i < this.valves.length; i++) if (this.valves[i].toPepa) pepaValves++;

      // Rychlost vyhřívání hnízda (3 ventily = rychle nahoru, 0 ventilů = klesá!)
      const rate = (pepaValves - 1.05) * 2.55;
      this.nestHeat = clamp(this.nestHeat + rate * dt, 0, 100);

      // Pan domácí nahoře zuřivě přepíná ventily zpět k sobě!
      this.valveFlipCD -= dt;
      if (this.valveFlipCD <= 0) {
        this.valveFlipCD = Math.max(1.35, 2.75 - (this.nestHeat / 100) * 1.15);
        const pepaOpen = this.valves.filter((v) => v.toPepa);
        if (pepaOpen.length > 0) {
          const target = pick(pepaOpen);
          target.toPepa = false;
          target.spin = 1.0;
          this.landlordYell = pick([
            'TOČÍM NA 30°C! KDO MI KRADE TEPLO?!',
            'DRKOTÁM ZUBAMA! VENTIL ZPÁTKY!',
            'MÁM RAMPOUCH U NOSU!',
          ]);
          this.landlordYellT = 1.9;
          safeSfx(this.sfx, 'rumble');
        }
      }

      // Pan domácí posílá dolů překážky (kočka, hadice, deratizátor)
      this.attackCD -= dt;
      if (this.attackCD <= 0) {
        this.attackCD = Math.max(1.25, 2.4 - (this.nestHeat / 100) * 0.9);
        const tpl = pick(ATTACK_TYPES);
        const lane = Math.floor(Math.random() * 3);
        this.attacks.push({
          id: this.nextAtkId++,
          lane,
          x: this.valves[lane].x,
          y: 525,
          kind: tpl.kind,
          label: tpl.label,
          color: tpl.color,
          speed: tpl.speed * (1 + (this.nestHeat / 100) * 0.35),
          deflected: false,
          vy: 0,
        });
      }

      // Pohyb útoků
      for (let i = this.attacks.length - 1; i >= 0; i--) {
        const a = this.attacks[i];
        if (a.deflected) {
          a.y += a.vy * dt;
          if (a.y < 360) this.attacks.splice(i, 1);
          continue;
        }
        a.y += a.speed * dt;
        // Dopadl útok až na Pepovo lehátko!
        if (a.y >= 770) {
          this.attacks.splice(i, 1);
          this.lives--;
          this.nestHeat = Math.max(0, this.nestHeat - 8);
          this.shake = 0.85;
          this.spawnSparks(a.x, 765, '#ff4d4d', 16);
          safeSfx(this.sfx, 'splat');
          this.showQuip('AU! ' + a.label + ' mi polila koktejl!');
          if (this.lives <= 0) {
            this.phase = 'fail';
            safeSfx(this.sfx, 'failSting');
            if (!this.reportedEnd) {
              this.reportedEnd = true;
              if (typeof this.opts.onFail === 'function') this.opts.onFail({ reason: 'defeated', heat: Math.round(this.nestHeat) });
              if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: false, stars: 0 });
            }
            return;
          }
        }
      }

      // VELKÉ FINÁLNÍ VÍTĚZSTVÍ: hnízdo na 100 % a domácí v rampouchách!
      if (this.nestHeat >= 100) {
        this.phase = 'win';
        this.stars = this.lives >= 4 ? 3 : (this.lives >= 2 ? 2 : 1);
        this.spawnConfetti();
        safeSfx(this.sfx, 'winSting');
        if (!this.reportedEnd) {
          this.reportedEnd = true;
          if (typeof this.opts.onWin === 'function') this.opts.onWin({ stars: this.stars, deflected: this.deflectedCount, campaignComplete: true });
          if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: true, stars: this.stars, campaignComplete: true });
        }
      }
    }

    drawUpperLivingRoom(ctx) {
      const frost = clamp(this.nestHeat / 100, 0, 1); // 0 = teplo, 1 = zmrzlý v rampouchy!
      const topY = HUD_H + 14;
      const roomH = 380;

      // Tapeta obýváku postupně modrá mrazem
      const r = Math.round(lerp(90, 28, frost));
      const g = Math.round(lerp(72, 68, frost));
      const b = Math.round(lerp(56, 128, frost));
      ctx.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
      ctx.fillRect(0, topY, W, roomH);

      // Okno s jinovatkou
      rr(ctx, 36, topY + 34, 130, 130, 12);
      ctx.fillStyle = frost > 0.5 ? '#a5d8ff' : '#334e68';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Termostat na zdi ukazující 30 °C (ale klesající reálná teplota!)
      const roomTemp = Math.round(lerp(22, -10, frost));
      rr(ctx, W - 150, topY + 38, 118, 84, 14);
      ctx.fillStyle = '#f8f9fa';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#e03131';
      ctx.font = '900 13px ' + FONT_B;
      ctx.textAlign = 'center';
      ctx.fillText('NASTAVENO: 30°C', W - 91, topY + 58);
      comicText(ctx, roomTemp + '°C', W - 91, topY + 94, 34, roomTemp <= 0 ? '#339af0' : '#ff6b2b', INK);

      // Radiátor
      rr(ctx, 50, topY + 265, 115, 76, 8);
      ctx.fillStyle = frost > 0.4 ? '#74c0fc' : '#dee2e6';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Pan domácí v kulichu a palčácích (klepe se zimou!)
      const shiver = (frost > 0.15 ? Math.sin(this.t * 36) * (2 + frost * 6) : 0);
      ctx.save();
      ctx.translate(W / 2 + shiver, topY + 268);
      // Kabát/svetr
      rr(ctx, -44, -68, 88, 112, 22);
      ctx.fillStyle = '#3b5bdb';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Šála
      rr(ctx, -38, -74, 76, 22, 10);
      ctx.fillStyle = '#f03e3e';
      ctx.fill(); ctx.stroke();
      // Modrající hlava
      ctx.fillStyle = frost > 0.65 ? '#a5d8ff' : '#f3bfa0';
      ctx.beginPath(); ctx.arc(0, -104, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Kulich s bambulí!
      ctx.fillStyle = '#e03131';
      ctx.beginPath(); ctx.arc(0, -114, 31, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, -148, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Palčáky
      ctx.fillStyle = '#fcc419';
      ctx.beginPath(); ctx.arc(-48, -20, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(48, -20, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Oči a drkotající zuby
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-11, -108, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(11, -108, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(-11, -108, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(11, -108, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(-14, -90, 28, 10);
      ctx.strokeRect(-14, -90, 28, 10);

      // Pokud je výhra (frost === 1), je celý v ledové kostce!
      if (frost >= 0.99) {
        rr(ctx, -68, -162, 136, 224, 16);
        ctx.fillStyle = 'rgba(140, 225, 255, 0.45)';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#e7f5ff';
        ctx.stroke();
      }
      ctx.restore();

      // Rampouchy rostoucí ze stropu obýváku podle mrazu!
      if (frost > 0.15) {
        ctx.fillStyle = 'rgba(180, 235, 255, 0.88)';
        ctx.strokeStyle = '#74c0fc';
        ctx.lineWidth = 2;
        for (let i = 0; i < 11; i++) {
          const ix = 18 + i * 50;
          const len = (24 + (i % 3) * 26) * frost;
          ctx.beginPath();
          ctx.moveTo(ix - 12, topY);
          ctx.lineTo(ix + 12, topY);
          ctx.lineTo(ix, topY + len);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
      }

      // Bublina pana domácího
      if (this.landlordYellT > 0 && this.phase === 'play') {
        rr(ctx, 44, topY + 322, W - 88, 44, 12);
        ctx.fillStyle = '#e7f5ff';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '800 17px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.landlordYell, W / 2, topY + 344);
      }
    }

    drawLowerTropics(ctx) {
      const splitY = 464;
      const heat = clamp(this.nestHeat / 100, 0, 1);

      // Pozadí Pepova hnízda postupně hřeje do tropické zlaté!
      const bgGrad = ctx.createLinearGradient(0, splitY, 0, H);
      bgGrad.addColorStop(0, '#2a1810');
      bgGrad.addColorStop(1, heat > 0.5 ? '#7c3214' : '#3a1d12');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, splitY, W, H - splitY);

      // Podlahový přechod mezi obývákem a podzemím (trubky a 3 ventily!)
      ctx.fillStyle = '#343a40';
      ctx.fillRect(0, splitY - 12, W, 56);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.strokeRect(0, splitY - 12, W, 56);

      // 3 svislé trubky a klikací kola ventilů
      for (let i = 0; i < this.valves.length; i++) {
        const v = this.valves[i];
        // Svislá trubka
        ctx.fillStyle = v.toPepa ? '#ff6b2b' : '#339af0';
        ctx.fillRect(v.x - 16, splitY - 26, 32, 92);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(v.x - 16, splitY - 26, 32, 92);

        // Šipka směru proudění
        comicText(ctx, v.toPepa ? '▼' : '▲', v.x, v.y + 44, 24, v.toPepa ? NEON_Y : '#a5d8ff', INK);

        // Kolo ventilu
        ctx.save();
        ctx.translate(v.x, v.y);
        ctx.rotate(v.spin * Math.PI * 2 + (v.toPepa ? 0.4 : 0));
        ctx.fillStyle = v.toPepa ? '#ffd43b' : '#74c0fc';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Loukotě
        ctx.beginPath();
        ctx.moveTo(-26, 0); ctx.lineTo(26, 0);
        ctx.moveTo(0, -26); ctx.lineTo(0, 26);
        ctx.stroke();
        ctx.fillStyle = v.toPepa ? '#e03131' : '#1864ab';
        ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Pepovo lehátko a Pepa v plavkách a slunečních brýlích s koktejlem!
      ctx.save();
      ctx.translate(W / 2, 856);
      // Plážový ručník / pampeliškové lehátko
      rr(ctx, -118, -14, 236, 36, 14);
      ctx.fillStyle = '#fcc419';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Pepa relaxuje!
      rr(ctx, -56, -64, 112, 56, 26);
      ctx.fillStyle = '#b86528';
      ctx.fill(); ctx.stroke();
      // Havajské plavky!
      ctx.fillStyle = '#20c997';
      ctx.fillRect(-16, -62, 42, 52);
      ctx.strokeRect(-16, -62, 42, 52);
      // Hlava se slunečními brýlemi
      ctx.fillStyle = '#b86528';
      ctx.beginPath(); ctx.ellipse(-56, -74, 30, 24, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Sluneční brýle
      ctx.fillStyle = '#111';
      rr(ctx, -78, -84, 20, 13, 4); ctx.fill();
      rr(ctx, -54, -84, 20, 13, 4); ctx.fill();
      ctx.strokeStyle = NEON_Y;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-78, -84, 20, 13);
      ctx.strokeRect(-54, -84, 20, 13);
      // Koktejl s paraplíčkem v tlapce!
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath(); ctx.moveTo(42, -62); ctx.lineTo(66, -62); ctx.lineTo(54, -38); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ff2bd6';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(58, -62); ctx.lineTo(72, -88); ctx.stroke();
      ctx.fillStyle = NEON_Y;
      ctx.beginPath(); ctx.arc(72, -88, 12, Math.PI, 0); ctx.fill();
      ctx.restore();

      // Padající útoky pana domácího (kočka, hadice, deratizátor)
      for (let i = 0; i < this.attacks.length; i++) {
        const a = this.attacks[i];
        ctx.save();
        ctx.translate(a.x, a.y);
        if (a.deflected) ctx.rotate(this.t * 14);
        rr(ctx, -46, -34, 92, 68, 16);
        ctx.fillStyle = a.color;
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        const icon = a.kind === 'cat' ? 'KOČKA' : (a.kind === 'hose' ? 'VODA' : 'SÍŤKA');
        comicText(ctx, icon, 0, -4, 22, PAPER, INK);
        ctx.fillStyle = NEON_Y;
        ctx.font = '900 13px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('ŤUKNI!', 0, 20);
        ctx.restore();
      }

      // Pepova hláška
      if (this.quipT > 0 && this.phase === 'play') {
        rr(ctx, 44, 718, W - 88, 44, 12);
        ctx.fillStyle = PAPER;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '800 18px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.quip, W / 2, 740);
      }

      // Nápověda dole
      if (this.phase === 'play') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(0, H - 38, W, 38);
        ctx.fillStyle = PAPER;
        ctx.font = '800 15px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('Ťukej na ventily (▼ = teplo k Pepovi) a odpaluj útoky domácího!', W / 2, H - 18);
      }
    }

    draw(ctx) {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate((Math.random() - 0.5) * this.shake * 14, (Math.random() - 0.5) * this.shake * 14);
      }

      this.drawUpperLivingRoom(ctx);
      this.drawLowerTropics(ctx);

      // Jiskry a konfety
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i];
        ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < this.confetti.length; i++) {
        const c = this.confetti[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
        ctx.restore();
      }

      this.drawHud(ctx);
      if (this.phase === 'intro') this.drawIntro(ctx);
      else if (this.phase === 'win') this.drawEnd(ctx, true);
      else if (this.phase === 'fail') this.drawEnd(ctx, false);

      ctx.restore();
    }

    drawHud(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(12, 16, 26, 0.94)';
      ctx.fillRect(0, 0, W, HUD_H + 14);
      ctx.fillStyle = NEON_Y;
      ctx.fillRect(0, HUD_H + 12, W, 3);

      rr(ctx, 14, 14, 82, 46, 12);
      ctx.fillStyle = '#1e2c3e';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
      ctx.fillStyle = PAPER;
      ctx.font = '900 20px ' + FONT_T;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ZPĚT', 55, 38);
      this.ui.back = { x: 14, y: 14, w: 82, h: 46 };

      const bx = 110, by = 18, bw = 240, bh = 24;
      rr(ctx, bx, by, bw, bh, 12);
      ctx.fillStyle = '#1d1424';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
      rr(ctx, bx + 3, by + 3, Math.max(8, (bw - 6) * (this.nestHeat / 100)), bh - 6, 9);
      ctx.fillStyle = '#ff6b2b';
      ctx.fill();
      ctx.fillStyle = PAPER;
      ctx.font = '800 15px ' + FONT_B;
      ctx.textAlign = 'center';
      ctx.fillText('TEPLO V HNÍZDĚ: ' + Math.round(this.nestHeat) + ' %', bx + bw / 2, by + bh + 16);

      const hearts = '♥'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, 4 - this.lives));
      comicText(ctx, hearts, W - 78, 38, 28, '#ff4d6d', INK);
      ctx.restore();
    }

    drawIntro(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.82)';
      ctx.fillRect(0, 0, W, H);
      rr(ctx, 36, 180, W - 72, 560, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      comicText(ctx, 'L50 · VELKÉ FINÁLE!', W / 2, 236, 32, NEON_M, INK);
      comicText(ctx, 'TERMOSTATOVÁ VÁLKA', W / 2, 294, 42, '#ff6b2b', INK);

      ctx.fillStyle = INK;
      ctx.font = '700 20px ' + FONT_B;
      ctx.textAlign = 'center';
      const lines = wrapLines(ctx, 'Nahoře mrzne pan domácí v kulichu a palčácích a zuřivě točí termostatem na 30 °C. Dole se Pepa vyvaluje v plavkách s koktejlem! Přepínej všechny 3 ventily dolů k Pepovi a ťukáním odpaluj kočku, hadici i deratizátora. Vyhřej hnízdo na 100 %!', W - 126);
      lines.forEach((ln, idx) => ctx.fillText(ln, W / 2, 364 + idx * 29));

      ctx.font = '800 17px ' + FONT_B;
      ctx.fillStyle = '#1864ab';
      ctx.fillText('Ťukej na ventily (PC: 1, 2, 3) a na padající překážky!', W / 2, 598);

      this.ui.play = drawButton(ctx, 100, 636, W - 200, 68, 'DO FINÁLE!', NEON_Y, INK);
      ctx.restore();
    }

    drawEnd(ctx, won) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.78)';
      ctx.fillRect(0, 0, W, H);
      rr(ctx, 36, 200, W - 72, 520, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      comicText(ctx, won ? 'KRÁL TEPELNÝHO ČERPADLA!' : 'DOMÁCÍ ZATOČIL S TOPĚNÍM!', W / 2, 268, won ? 34 : 30, won ? '#51cf66' : '#ff4d4d', INK);

      if (won) {
        const st = '★'.repeat(this.stars) + '☆'.repeat(3 - this.stars);
        comicText(ctx, st, W / 2, 336, 56, NEON_Y, INK);
        ctx.fillStyle = INK;
        ctx.font = '700 21px ' + FONT_B;
        ctx.textAlign = 'center';
        const lines = wrapLines(ctx, 'Obývák pana domácího je na kost v rampouchách a Pepa má dole tropickej ráj! Odražených útoků: ' + this.deflectedCount + '. Celá kampaň Syčáka lasičáka pokořena!', W - 126);
        lines.forEach((ln, idx) => ctx.fillText(ln, W / 2, 405 + idx * 30));
      } else {
        ctx.fillStyle = INK;
        ctx.font = '700 22px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('Hnízdo bylo vyhřátý na ' + Math.round(this.nestHeat) + ' %.', W / 2, 412);
        ctx.fillText('Nenech domácího vyhrát, otoč ventily zpět!', W / 2, 448);
      }

      this.ui.retry = drawButton(ctx, 64, 576, 190, 64, 'ZNOVU', NEON_Y, INK);
      this.ui.exit = drawButton(ctx, W - 254, 576, 190, 64, won ? 'SLAVIT V MENU' : 'ZPĚT', won ? '#51cf66' : '#ff8787', INK);
      ctx.restore();
    }

    onDown(x, y) {
      if (hit(this.ui.back, x, y)) {
        safeSfx(this.sfx, 'click');
        this.onExit({ won: this.phase === 'win' });
        return;
      }
      if (this.phase === 'intro') {
        if (hit(this.ui.play, x, y) || y > 200) this.startRun();
        return;
      }
      if (this.phase === 'win' || this.phase === 'fail') {
        if (hit(this.ui.retry, x, y)) { this.startRun(); return; }
        if (hit(this.ui.exit, x, y)) { this.onExit({ won: this.phase === 'win', stars: this.stars }); return; }
        return;
      }

      // 1. Nejdřív zkontroluj kliknutí na padající překážku (štědrý hitbox pro mobil!)
      for (let i = this.attacks.length - 1; i >= 0; i--) {
        const a = this.attacks[i];
        if (!a.deflected && Math.abs(x - a.x) <= 68 && Math.abs(y - a.y) <= 58) {
          this.deflectAttack(a);
          return;
        }
      }

      // 2. Zkontroluj kliknutí na ventil
      for (let i = 0; i < this.valves.length; i++) {
        const v = this.valves[i];
        if (Math.hypot(x - v.x, y - v.y) <= 58) {
          this.toggleValve(i);
          return;
        }
      }
    }

    onMove() {}
    onUp() {}

    onKey(code, down) {
      if (!down) return;
      if (this.phase === 'intro' && (code === 'Space' || code === 'Enter')) { this.startRun(); return; }
      if (this.phase !== 'play') return;
      if (code === 'Digit1') this.toggleValve(0);
      if (code === 'Digit2') this.toggleValve(1);
      if (code === 'Digit3') this.toggleValve(2);
      // Šipky odráží útok v příslušném pruhu
      const laneMap = { ArrowLeft: 0, KeyA: 0, ArrowDown: 1, KeyS: 1, ArrowRight: 2, KeyD: 2 };
      if (laneMap[code] != null) {
        const lane = laneMap[code];
        const target = this.attacks.find((a) => !a.deflected && a.lane === lane);
        if (target) this.deflectAttack(target);
      }
    }
  }

  window.SpecialSteamRodeo = SpecialSteamRodeo;
  window.SpecialThermostatWar = SpecialThermostatWar;
})();
