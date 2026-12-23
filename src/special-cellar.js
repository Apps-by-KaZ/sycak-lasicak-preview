// Speciální minihry Světa 4 (Sklípek a špajzka):
// - L35: window.SpecialCellarBalance ("Připitej balanc s kompotama")
// - L40: window.SpecialCellarFlashlight ("Baterka ve tmě")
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

  // Sdílený mount wrapper kompatibilní s containerem i standalone spuštěním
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
  // L35: PŘIPITEJ BALANC S KOMPOTAMA (SpecialCellarBalance)
  // ============================================================================
  const JAR_TYPES = [
    { name: 'Švestky', color: '#6b2d8b', fruit: '#3b1054', lid: '#d93838' },
    { name: 'Meruňky', color: '#f59e2d', fruit: '#d96b14', lid: '#2f9e44' },
    { name: 'Okurky', color: '#65b33d', fruit: '#2f6e1b', lid: '#e03131' },
    { name: 'Třešně', color: '#c92a49', fruit: '#7a0c23', lid: '#f08c00' },
    { name: 'Hrušky', color: '#d8cf4c', fruit: '#a89a20', lid: '#1971c2' },
  ];

  const HICCUP_QUIPS = [
    'ŠKYT! Ten burčák kope!',
    'Hej, proč se ta podlaha točí?!',
    'ŠKYT! Ještě krok, kompoty!',
    'Kdo postavil sklep křivě?!',
    'Držte se, meruňky!',
  ];

  class SpecialCellarBalance {
    constructor(G, sfx, persist, onExit, opts) {
      this.G = G || { save: { lives: 5, maxLives: 5, lup: 0, muted: false } };
      this.sfx = sfx || {};
      this.persist = typeof persist === 'function' ? persist : () => {};
      this.onExit = typeof onExit === 'function' ? onExit : () => {};
      this.opts = opts || {};
      this.phase = 'intro'; // intro | play | win | fail
      this.ui = {};
      this.keys = { left: false, right: false };
      this.pointerLean = 0; // -1..1
      this.pointerDown = false;
      this.resetRunState();
    }

    static mount(container, opts) {
      return mountSpecial(SpecialCellarBalance, container, opts);
    }

    mount(container, opts) {
      return mountSpecial(SpecialCellarBalance, container, opts || this.opts);
    }

    destroy() {}

    resetRunState() {
      this.t = 0;
      this.progress = 0; // 0..100 (%)
      this.duration = 28; // cca 28 s cesty ke dveřím
      this.jars = JAR_TYPES.map((j, idx) => Object.assign({ id: idx, wobble: 0 }, j));
      this.towerAngle = 0.04;
      this.towerVel = 0;
      this.cellarRoll = 0;
      this.pepaLean = 0;
      this.stepPhase = 0;
      this.hiccupCD = 3.2;
      this.hiccupFlash = 0;
      this.quip = '';
      this.quipT = 0;
      this.shake = 0;
      this.parts = [];
      this.bubbles = [];
      this.fallingJars = [];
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
      this.showQuip('ŠKYT! Jdeme na věc, sklenice!');
    }

    showQuip(txt) {
      this.quip = txt;
      this.quipT = 2.1;
    }

    spawnGlassSplash(x, y, jar) {
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 90 + Math.random() * 240;
        this.parts.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 110,
          r: 4 + Math.random() * 7,
          color: i % 3 === 0 ? '#e3f8ff' : (i % 2 === 0 ? jar.color : jar.fruit),
          life: 0.9 + Math.random() * 0.5,
          maxLife: 1.4,
        });
      }
    }

    spawnBubble() {
      this.bubbles.push({
        x: W / 2 + (Math.random() - 0.5) * 90,
        y: 660,
        vx: (Math.random() - 0.5) * 30,
        vy: -55 - Math.random() * 45,
        r: 5 + Math.random() * 9,
        life: 1.6,
      });
    }

    getInputLean() {
      let inp = 0;
      if (this.keys.left) inp -= 1;
      if (this.keys.right) inp += 1;
      if (this.pointerDown && this.pointerLean !== 0) inp = this.pointerLean;
      return clamp(inp, -1, 1);
    }

    update(dt) {
      this.t += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);
      if (this.quipT > 0) this.quipT = Math.max(0, this.quipT - dt);
      if (this.hiccupFlash > 0) this.hiccupFlash = Math.max(0, this.hiccupFlash - dt * 2.2);

      // Částice a bublinky
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 520 * dt;
        p.life -= dt;
        if (p.life <= 0) this.parts.splice(i, 1);
      }
      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        b.x += (b.vx + Math.sin(this.t * 5 + i) * 14) * dt;
        b.y += b.vy * dt;
        b.life -= dt;
        if (b.life <= 0) this.bubbles.splice(i, 1);
      }
      for (let i = this.fallingJars.length - 1; i >= 0; i--) {
        const fj = this.fallingJars[i];
        fj.x += fj.vx * dt;
        fj.y += fj.vy * dt;
        fj.vy += 760 * dt;
        fj.rot += fj.vrot * dt;
        if (fj.y > 830) {
          this.spawnGlassSplash(fj.x, 825, fj.jar);
          safeSfx(this.sfx, 'splat');
          this.shake = 0.65;
          this.fallingJars.splice(i, 1);
        }
      }

      if (this.phase !== 'play') {
        this.cellarRoll = Math.sin(this.t * 1.1) * 0.06;
        return;
      }

      // Postup sklepem (0..100 %)
      const speed = 100 / this.duration;
      this.progress = Math.min(100, this.progress + speed * dt);
      this.stepPhase += dt * 7.5;

      // Houpání sklepa zesiluje s postupem
      const intensity = 1 + (this.progress / 100) * 0.85;
      this.cellarRoll = (Math.sin(this.t * 1.35) * 0.11 + Math.sin(this.t * 2.45 + 1.2) * 0.055) * intensity;

      // Škytavka z burčáku!
      this.hiccupCD -= dt;
      if (this.hiccupCD <= 0) {
        this.hiccupCD = 2.6 + Math.random() * 2.2;
        const dir = Math.random() < 0.5 ? -1 : 1;
        this.towerVel += dir * (0.48 + (this.progress / 100) * 0.25);
        this.hiccupFlash = 1.0;
        this.spawnBubble();
        this.spawnBubble();
        safeSfx(this.sfx, 'bubble');
        this.showQuip(pick(HICCUP_QUIPS));
      }

      // Fyzika věže zavařovaček (obrácené kyvadlo)
      const inp = this.getInputLean();
      this.pepaLean = lerp(this.pepaLean, inp * 0.24, Math.min(1, dt * 10));

      const gravityTorque = Math.sin(this.towerAngle) * (2.6 + this.jars.length * 0.22);
      const rollTorque = this.cellarRoll * 3.1;
      const playerTorque = inp * 3.85;
      const damping = -this.towerVel * 1.65;

      this.towerVel += (gravityTorque + rollTorque + playerTorque + damping) * dt;
      this.towerAngle += this.towerVel * dt;

      // Spadla horní zavařovačka?
      const maxAngle = 0.68;
      if (Math.abs(this.towerAngle) > maxAngle) {
        const sign = this.towerAngle > 0 ? 1 : -1;
        const lost = this.jars.pop();
        if (lost) {
          this.fallingJars.push({
            jar: lost,
            x: W / 2 + Math.sin(this.towerAngle) * (120 + this.jars.length * 46),
            y: 590 - Math.cos(this.towerAngle) * (120 + this.jars.length * 46),
            vx: sign * 150,
            vy: -130,
            rot: this.towerAngle,
            vrot: sign * 6.5,
          });
          this.showQuip('CINK! ' + lost.name + ' v čudu!');
          safeSfx(this.sfx, 'clink');
        }
        // Zbytek věže se trochu srovná po odlehčení
        this.towerAngle = sign * 0.22;
        this.towerVel = -sign * 0.35;

        if (this.jars.length <= 2) {
          this.phase = 'fail';
          safeSfx(this.sfx, 'failSting');
          if (!this.reportedEnd) {
            this.reportedEnd = true;
            if (typeof this.opts.onFail === 'function') this.opts.onFail({ reason: 'jars_broken', progress: Math.round(this.progress) });
            if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: false, stars: 0 });
          }
          return;
        }
      }

      // Výhra u dveří sklepa!
      if (this.progress >= 100) {
        this.phase = 'win';
        this.stars = this.jars.length >= 5 ? 3 : (this.jars.length === 4 ? 2 : 1);
        safeSfx(this.sfx, 'winSting');
        if (!this.reportedEnd) {
          this.reportedEnd = true;
          if (typeof this.opts.onWin === 'function') this.opts.onWin({ stars: this.stars, jarsLeft: this.jars.length });
          if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: true, stars: this.stars });
        }
      }
    }

    drawJar(ctx, x, y, jar, w, h) {
      ctx.save();
      ctx.translate(x, y);
      // Sklenice
      rr(ctx, -w / 2, -h, w, h, 10);
      ctx.fillStyle = jar.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Kousky ovoce uvnitř
      ctx.fillStyle = jar.fruit;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        ctx.arc(k * (w * 0.22), -h * 0.45 + (k === 0 ? 5 : -4), w * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      // Lesk skla
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      rr(ctx, -w / 2 + 5, -h + 8, 7, h - 18, 4);
      ctx.fill();

      // Víčko s plátýnkem
      rr(ctx, -w / 2 - 3, -h - 9, w + 6, 13, 5);
      ctx.fillStyle = jar.lid;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }

    drawPepaTipsy(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);
      const bob = this.phase === 'play' ? Math.abs(Math.sin(this.stepPhase)) * 8 : 0;
      ctx.translate(0, -bob);

      // Stín
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(0, bob + 8, 62, 16, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(this.pepaLean);

      // Huňatý ocas mávající pro rovnováhu
      ctx.save();
      ctx.rotate(Math.sin(this.t * 6) * 0.2 - this.towerAngle * 0.8);
      ctx.fillStyle = '#9c5221';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(22, -25);
      ctx.quadraticCurveTo(90, -10, 82, -75);
      ctx.quadraticCurveTo(60, -85, 25, -45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Tělo lasičáka
      rr(ctx, -38, -110, 76, 98, 34);
      ctx.fillStyle = '#b86528';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Světlé bříško
      ctx.fillStyle = '#f5deb3';
      ctx.beginPath();
      ctx.ellipse(0, -56, 24, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      // Nohy (šlapání)
      const fl = Math.sin(this.stepPhase) * 10;
      ctx.fillStyle = '#5c2d10';
      rr(ctx, -30, -16 + Math.max(0, fl), 24, 18, 8); ctx.fill(); ctx.stroke();
      rr(ctx, 6, -16 + Math.max(0, -fl), 24, 18, 8); ctx.fill(); ctx.stroke();

      // Hlava
      ctx.fillStyle = '#b86528';
      ctx.beginPath();
      ctx.ellipse(0, -124, 36, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Uši
      ctx.beginPath(); ctx.arc(-26, -146, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(26, -146, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Připité růžové tváře
      ctx.fillStyle = 'rgba(255, 80, 130, 0.55)';
      ctx.beginPath(); ctx.arc(-20, -118, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(20, -118, 9, 0, Math.PI * 2); ctx.fill();

      // Oči (křivé, škodolibé, při velkém náklonu vykulené)
      const panic = Math.abs(this.towerAngle) > 0.38;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-13, -128, panic ? 10 : 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(13, -128, panic ? 10 : 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      const lookX = clamp(this.towerAngle * 6, -4, 4);
      ctx.beginPath(); ctx.arc(-13 + lookX, -130, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(13 + lookX, -126, 3.5, 0, Math.PI * 2); ctx.fill();

      // Křivý úsměv + čumák
      ctx.fillStyle = '#2a1208';
      ctx.beginPath(); ctx.ellipse(0, -119, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -114, 12, 0.15, Math.PI - 0.15);
      ctx.stroke();

      // Zvednuté tlapky držící tác pod kompoty
      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-30, -86); ctx.lineTo(-42, -158); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(30, -86); ctx.lineTo(42, -158); ctx.stroke();
      ctx.strokeStyle = '#b86528';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-30, -86); ctx.lineTo(-42, -158); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(30, -86); ctx.lineTo(42, -158); ctx.stroke();

      // Dřevěný tác nad hlavou
      ctx.save();
      ctx.translate(0, -162);
      ctx.rotate(this.towerAngle);
      rr(ctx, -56, -8, 112, 14, 6);
      ctx.fillStyle = '#7c4820';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Věž zavařovaček (s jemným prohnutím podle úhlu)
      let curY = -8;
      for (let i = 0; i < this.jars.length; i++) {
        const jw = 56 - i * 3;
        const jh = 46;
        const bend = Math.sin(this.towerAngle) * i * 7;
        this.drawJar(ctx, bend, curY, this.jars[i], jw, jh);
        curY -= jh + 4;
      }
      ctx.restore();
      ctx.restore();
    }

    draw(ctx) {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate((Math.random() - 0.5) * this.shake * 14, (Math.random() - 0.5) * this.shake * 14);
      }

      // Pozadí sklepa, které se houpe s Pepovou opicí!
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(this.cellarRoll);
      ctx.translate(-W / 2, -H / 2);

      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#1a0e0a');
      bgGrad.addColorStop(0.55, '#331c13');
      bgGrad.addColorStop(1, '#1a0f0a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-100, -100, W + 200, H + 200);

      // Klenuté cihly v pozadí
      ctx.strokeStyle = 'rgba(255, 195, 120, 0.08)';
      ctx.lineWidth = 2;
      for (let row = 0; row < 16; row++) {
        const yy = row * 56;
        ctx.beginPath(); ctx.moveTo(-80, yy); ctx.lineTo(W + 80, yy); ctx.stroke();
        for (let col = 0; col < 8; col++) {
          const xx = col * 84 + (row % 2) * 42 - 40;
          ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx, yy + 56); ctx.stroke();
        }
      }

      // Blížící se sklepní dveře v hloubce chodby (rostou s progress 0..100%)
      const doorScale = 0.45 + (this.progress / 100) * 0.95;
      ctx.save();
      ctx.translate(W / 2, 430);
      ctx.scale(doorScale, doorScale);
      rr(ctx, -78, -130, 156, 220, 74);
      ctx.fillStyle = '#4a2b14';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Zlatý průsvit ze dveří (cíl!)
      const glowA = 0.25 + (this.progress / 100) * 0.55;
      ctx.fillStyle = 'rgba(255, 230, 110, ' + glowA.toFixed(2) + ')';
      ctx.fillRect(-62, 82, 124, 12);
      ctx.fillStyle = NEON_Y;
      ctx.beginPath(); ctx.arc(46, -10, 9, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Dřevěné regály po stranách
      ctx.fillStyle = '#4c2b16';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      for (let s = 0; s < 3; s++) {
        const sy = 250 + s * 130;
        ctx.fillRect(-60, sy, 130, 16); ctx.strokeRect(-60, sy, 130, 16);
        ctx.fillRect(W - 70, sy, 130, 16); ctx.strokeRect(W - 70, sy, 130, 16);
      }

      // Kvasící demižon v rohu
      ctx.fillStyle = 'rgba(130, 210, 120, 0.35)';
      ctx.beginPath(); ctx.arc(62, 740, 36, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#9a1f40';
      ctx.beginPath(); ctx.arc(62, 748, 28, 0, Math.PI); ctx.fill();

      // Podlaha sklepa
      ctx.fillStyle = '#2d1c14';
      ctx.fillRect(-100, 770, W + 200, 280);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-100, 770); ctx.lineTo(W + 100, 770); ctx.stroke();

      // Houpe se žárovka na kabelu
      ctx.save();
      ctx.translate(W / 2, 0);
      ctx.rotate(-this.cellarRoll * 1.9);
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, 145); ctx.stroke();
      const lg = ctx.createRadialGradient(0, 160, 6, 0, 160, 210);
      lg.addColorStop(0, 'rgba(255, 240, 160, 0.72)');
      lg.addColorStop(1, 'rgba(255, 200, 80, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(0, 160, 210, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath(); ctx.arc(0, 155, 16, 0, Math.PI * 2); ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore(); // konec houpání pozadí

      // Padající zavařovačky
      for (let i = 0; i < this.fallingJars.length; i++) {
        const fj = this.fallingJars[i];
        ctx.save();
        ctx.translate(fj.x, fj.y);
        ctx.rotate(fj.rot);
        this.drawJar(ctx, 0, 20, fj.jar, 48, 42);
        ctx.restore();
      }

      // Pepa s věží zavařovaček
      this.drawPepaTipsy(ctx, W / 2, 810);

      // Bublinky burčáku + střepy
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        ctx.fillStyle = 'rgba(255, 150, 220, 0.55)';
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      for (let i = 0; i < this.parts.length; i++) {
        const p = this.parts[i];
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Hláška Pepy
      if (this.quipT > 0 && this.phase === 'play') {
        ctx.save();
        rr(ctx, 64, 178, W - 128, 52, 16);
        ctx.fillStyle = PAPER;
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '800 20px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.quip, W / 2, 204);
        ctx.restore();
      }

      // HUD
      this.drawHud(ctx);

      // Ovládací tlačítka pro mobil během hry
      if (this.phase === 'play') {
        const inp = this.getInputLean();
        ctx.save();
        rr(ctx, 22, H - 116, 236, 92, 20);
        ctx.fillStyle = inp < 0 ? 'rgba(255, 230, 0, 0.85)' : 'rgba(20, 12, 24, 0.55)';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = NEON_Y;
        ctx.stroke();
        comicText(ctx, '◄ VYVAŽ VLEVO', 140, H - 70, 26, inp < 0 ? INK : PAPER, inp < 0 ? NEON_Y : INK);

        rr(ctx, W - 258, H - 116, 236, 92, 20);
        ctx.fillStyle = inp > 0 ? 'rgba(255, 230, 0, 0.85)' : 'rgba(20, 12, 24, 0.55)';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = NEON_Y;
        ctx.stroke();
        comicText(ctx, 'VYVAŽ VPRAVO ►', W - 140, H - 70, 26, inp > 0 ? INK : PAPER, inp > 0 ? NEON_Y : INK);
        ctx.restore();
      }

      if (this.phase === 'intro') this.drawIntro(ctx);
      else if (this.phase === 'win') this.drawEnd(ctx, true);
      else if (this.phase === 'fail') this.drawEnd(ctx, false);

      ctx.restore();
    }

    drawHud(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 8, 18, 0.88)';
      ctx.fillRect(0, 0, W, HUD_H + 14);
      ctx.fillStyle = NEON_Y;
      ctx.fillRect(0, HUD_H + 12, W, 3);

      // Tlačítko zpět
      rr(ctx, 14, 14, 82, 46, 12);
      ctx.fillStyle = '#2d1c36';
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

      // Progress bar ke dveřím sklepa
      const bx = 112, by = 18, bw = 270, bh = 24;
      rr(ctx, bx, by, bw, bh, 12);
      ctx.fillStyle = '#2b1b14';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
      rr(ctx, bx + 3, by + 3, Math.max(8, (bw - 6) * (this.progress / 100)), bh - 6, 9);
      ctx.fillStyle = '#51cf66';
      ctx.fill();
      ctx.fillStyle = PAPER;
      ctx.font = '800 15px ' + FONT_B;
      ctx.textAlign = 'center';
      ctx.fillText('KE DVEŘÍM: ' + Math.round(this.progress) + ' %', bx + bw / 2, by + bh + 16);

      // Počet sklenic
      comicText(ctx, 'SKLENICE: ' + this.jars.length + '/5', W - 78, 38, 22, NEON_Y, INK);

      // Ukazatel rovnováhy (malý oblouček pod HUD)
      const gx = W / 2, gy = 136;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(gx, gy, 54, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      const warn = Math.abs(this.towerAngle) > 0.4;
      const needleA = -Math.PI / 2 + clamp(this.towerAngle / 0.7, -1, 1) * 1.05;
      ctx.strokeStyle = warn ? '#ff3b30' : '#51cf66';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(needleA) * 52, gy + Math.sin(needleA) * 52);
      ctx.stroke();
      ctx.restore();
    }

    drawIntro(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 6, 14, 0.76)';
      ctx.fillRect(0, 0, W, H);
      rr(ctx, 36, 200, W - 72, 520, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      comicText(ctx, 'L35 · KOMPOT SPECIÁL', W / 2, 256, 30, NEON_M, INK);
      comicText(ctx, 'PŘIPITEJ BALANC', W / 2, 312, 46, NEON_Y, INK);
      comicText(ctx, 'S KOMPOTAMA', W / 2, 358, 38, '#ff7a18', INK);

      ctx.fillStyle = INK;
      ctx.font = '700 21px ' + FONT_B;
      ctx.textAlign = 'center';
      const lines = wrapLines(ctx, 'Pepa cucnul z kvasícího demižonu a celej sklep se houpe! Vyvažuj věž zavařovaček nakláněním vlevo a vpravo, ať dojdeš ke dveřím bez rozbitýho skla.', W - 130);
      lines.forEach((ln, idx) => ctx.fillText(ln, W / 2, 430 + idx * 30));

      ctx.font = '800 18px ' + FONT_B;
      ctx.fillStyle = '#7a2e0e';
      ctx.fillText('Mobil: drž levý / pravý okraj · PC: šipky ← →', W / 2, 588);

      this.ui.play = drawButton(ctx, 110, 622, W - 220, 68, 'JDU BALANCOVAT!', NEON_Y, INK);
      ctx.restore();
    }

    drawEnd(ctx, won) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 6, 14, 0.78)';
      ctx.fillRect(0, 0, W, H);
      rr(ctx, 40, 230, W - 80, 460, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      comicText(ctx, won ? 'KOMPOTY ZACHRÁNĚNÝ!' : 'MARMELÁDA PO CELÝM SKLEPĚ!', W / 2, 300, won ? 38 : 31, won ? '#51cf66' : '#ff4d4d', INK);

      if (won) {
        const st = '★'.repeat(this.stars) + '☆'.repeat(3 - this.stars);
        comicText(ctx, st, W / 2, 370, 56, NEON_Y, INK);
        ctx.fillStyle = INK;
        ctx.font = '700 22px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('Donesl jsi ' + this.jars.length + ' z 5 zavařovaček!', W / 2, 438);
        ctx.fillText('ŠKYT! Ten burčák byl fakt prvotřídní.', W / 2, 472);
      } else {
        ctx.fillStyle = INK;
        ctx.font = '700 22px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('Rozbil jsi moc sklenic (' + Math.round(this.progress) + ' % cesty).', W / 2, 408);
        ctx.fillText('Domácí bude mít radost z nový podlahy.', W / 2, 444);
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
      this.pointerDown = true;
      this.pointerLean = x < W / 2 ? -1 : 1;
    }

    onMove(x) {
      if (this.phase === 'play' && this.pointerDown) {
        this.pointerLean = x < W / 2 ? -1 : 1;
      }
    }

    onUp() {
      this.pointerDown = false;
      this.pointerLean = 0;
    }

    onKey(code, down) {
      if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = down;
      if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = down;
      if (down && (code === 'Space' || code === 'Enter') && this.phase === 'intro') this.startRun();
    }
  }

  // ============================================================================
  // L40: BATERKA VE TMĚ (SpecialCellarFlashlight)
  // ============================================================================
  const LOOT_ITEMS = [
    { name: 'Uzený špek', color: '#e87a64' },
    { name: 'Domácí klobása', color: '#b53924' },
    { name: 'Babiččin sýr', color: '#ffd43b' },
    { name: 'Šunka od kosti', color: '#f08c8c' },
    { name: 'Krkovička', color: '#c25438' },
  ];

  const LANDLORD_QUIPS = [
    'Kdo tam zase šustí?!',
    'Slyšel jsem chroupání!',
    'Počkej, ty chlupatá potvoro!',
    'Kde jsou ty pojistky...',
    'Hmm... divná chlupatá okurka...',
  ];

  class SpecialCellarFlashlight {
    constructor(G, sfx, persist, onExit, opts) {
      this.G = G || { save: { lives: 5, maxLives: 5, lup: 0, muted: false } };
      this.sfx = sfx || {};
      this.persist = typeof persist === 'function' ? persist : () => {};
      this.onExit = typeof onExit === 'function' ? onExit : () => {};
      this.opts = opts || {};
      this.phase = 'intro'; // intro | play | win | fail
      this.ui = {};
      this.holdingHide = false;
      this.keyHide = false;
      this.resetRunState();
    }

    static mount(container, opts) {
      return mountSpecial(SpecialCellarFlashlight, container, opts);
    }

    mount(container, opts) {
      return mountSpecial(SpecialCellarFlashlight, container, opts || this.opts);
    }

    destroy() {}

    resetRunState() {
      this.t = 0;
      this.timeLeft = 45;
      this.eatProgress = 0; // 0..100 %
      this.lives = 3;
      this.hiding = false;
      this.hideAnim = 0; // 0 = venku chroupe, 1 = zmáčknutej ve sklenici
      this.beamX = -140; // aktuální střed kužele baterky
      this.beamTargetX = -140;
      this.beamState = 'away'; // away | warn | sweep | inspect
      this.beamTimer = 2.4;
      this.beamDir = 1;
      this.beamFakeout = false;
      this.caughtCD = 0;
      this.stealthedCount = 0;
      this.landlordText = '';
      this.landlordTextT = 0;
      this.pepaText = '';
      this.pepaTextT = 0;
      this.crumbs = [];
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
      this.pepaText = 'Tma jak v pytli! Rychle do špeku!';
      this.pepaTextT = 2.2;
    }

    spawnCrumbs() {
      for (let i = 0; i < 4; i++) {
        this.crumbs.push({
          x: W / 2 - 42 + (Math.random() - 0.5) * 30,
          y: 500 + (Math.random() - 0.5) * 20,
          vx: (Math.random() - 0.5) * 120,
          vy: -40 - Math.random() * 80,
          r: 3 + Math.random() * 4,
          color: Math.random() < 0.5 ? '#ffd43b' : '#e87a64',
          life: 0.65,
        });
      }
    }

    update(dt) {
      this.t += dt;
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);
      if (this.caughtCD > 0) this.caughtCD = Math.max(0, this.caughtCD - dt);
      if (this.landlordTextT > 0) this.landlordTextT = Math.max(0, this.landlordTextT - dt);
      if (this.pepaTextT > 0) this.pepaTextT = Math.max(0, this.pepaTextT - dt);

      for (let i = this.crumbs.length - 1; i >= 0; i--) {
        const c = this.crumbs[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 320 * dt;
        c.life -= dt;
        if (c.life <= 0) this.crumbs.splice(i, 1);
      }

      if (this.phase !== 'play') return;

      this.timeLeft = Math.max(0, this.timeLeft - dt);
      this.hiding = this.holdingHide || this.keyHide;
      this.hideAnim = lerp(this.hideAnim, this.hiding ? 1 : 0, Math.min(1, dt * 16));

      // Když není schovaný, chroupe špek a plní postup!
      if (!this.hiding && this.caughtCD <= 0) {
        this.eatProgress = Math.min(100, this.eatProgress + dt * 5.8);
        if (Math.random() < dt * 7) {
          this.spawnCrumbs();
          safeSfx(this.sfx, 'crunch', 1.2);
        }
      }

      // Logika kužele baterky pana domácího
      this.beamTimer -= dt;
      if (this.beamState === 'away') {
        this.beamX = lerp(this.beamX, this.beamDir > 0 ? -150 : W + 150, Math.min(1, dt * 4));
        if (this.beamTimer <= 0) {
          this.beamState = 'warn';
          this.beamDir = Math.random() < 0.5 ? 1 : -1;
          this.beamX = this.beamDir > 0 ? -120 : W + 120;
          this.beamTimer = 0.92; // férová 0.9s varovná doba před posvícením!
          this.beamFakeout = this.eatProgress > 42 && Math.random() < 0.35;
          this.landlordText = pick(LANDLORD_QUIPS.slice(0, 4));
          this.landlordTextT = 1.6;
          safeSfx(this.sfx, 'rumble');
        }
      } else if (this.beamState === 'warn') {
        const edgeX = this.beamDir > 0 ? 35 : W - 35;
        this.beamX = lerp(this.beamX, edgeX, Math.min(1, dt * 5));
        if (this.beamTimer <= 0) {
          this.beamState = 'sweep';
          this.beamTimer = 1.45;
        }
      } else if (this.beamState === 'sweep') {
        const target = W / 2;
        this.beamX = lerp(this.beamX, target, Math.min(1, dt * 5.5));
        if (this.beamTimer <= 0) {
          this.beamState = 'inspect';
          this.beamTimer = 0.95;
          if (this.hiding) {
            this.stealthedCount++;
            this.landlordText = 'Hmm... nějaká chlupatá okurka...';
            this.landlordTextT = 1.3;
            safeSfx(this.sfx, 'pop');
          }
        }
      } else if (this.beamState === 'inspect') {
        this.beamX = W / 2 + Math.sin(this.t * 9) * 18;
        if (this.beamTimer <= 0) {
          if (this.beamFakeout) {
            // Finta! Domácí odejde jen na půl vteřiny a pak se vrátí!
            this.beamFakeout = false;
            this.beamState = 'warn';
            this.beamDir = -this.beamDir;
            this.beamX = this.beamDir > 0 ? -90 : W + 90;
            this.beamTimer = 0.78;
            this.landlordText = 'Počkej... tam něco mrklo!';
            this.landlordTextT = 1.2;
          } else {
            this.beamState = 'away';
            this.beamTimer = 1.55 + Math.random() * 1.4;
          }
        }
      }

      // Detekce přistižení kuželem světla!
      const beamOnPepa = (this.beamState === 'sweep' || this.beamState === 'inspect') && Math.abs(this.beamX - W / 2) < 118;
      if (beamOnPepa && !this.hiding && this.caughtCD <= 0) {
        this.lives--;
        this.caughtCD = 1.6;
        this.shake = 0.9;
        this.landlordText = 'MÁM TĚ, SYČÁKU! VYPADNI!';
        this.landlordTextT = 1.7;
        this.pepaText = 'AU! Posvítil mi přímo do ksichtu!';
        this.pepaTextT = 1.6;
        safeSfx(this.sfx, 'zap');
        // Domácí po zásahu na chvíli uhne baterkou
        this.beamState = 'away';
        this.beamTimer = 1.9;

        if (this.lives <= 0) {
          this.phase = 'fail';
          safeSfx(this.sfx, 'failSting');
          if (!this.reportedEnd) {
            this.reportedEnd = true;
            if (typeof this.opts.onFail === 'function') this.opts.onFail({ reason: 'caught', progress: Math.round(this.eatProgress) });
            if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: false, stars: 0 });
          }
          return;
        }
      }

      // Vypršel čas?
      if (this.timeLeft <= 0 && this.eatProgress < 100) {
        this.phase = 'fail';
        safeSfx(this.sfx, 'failSting');
        if (!this.reportedEnd) {
          this.reportedEnd = true;
          if (typeof this.opts.onFail === 'function') this.opts.onFail({ reason: 'timeout', progress: Math.round(this.eatProgress) });
          if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: false, stars: 0 });
        }
        return;
      }

      // Výhra: všechno spořádáno!
      if (this.eatProgress >= 100) {
        this.phase = 'win';
        this.stars = this.lives >= 3 ? 3 : (this.lives === 2 ? 2 : 1);
        safeSfx(this.sfx, 'winSting');
        if (!this.reportedEnd) {
          this.reportedEnd = true;
          if (typeof this.opts.onWin === 'function') this.opts.onWin({ stars: this.stars, livesLeft: this.lives, stealthed: this.stealthedCount });
          if (typeof this.opts.onComplete === 'function') this.opts.onComplete({ won: true, stars: this.stars });
        }
      }
    }

    drawPicklePepa(ctx, x, y) {
      ctx.save();
      ctx.translate(x, y);

      // Prázdná / plná zavařovačka na polici (vpravo od špeku)
      const jarX = 48;
      const jarY = 10;

      // Když je Pepa venku, kreslíme ho vlevo u špeku; při schovávání se přesouvá do sklenice!
      const px = lerp(-46, jarX, this.hideAnim);
      const py = lerp(6, jarY - 12, this.hideAnim);

      // Visící špek & klobása (zmenšuje se podle eatProgress)
      const remain = Math.max(0.08, 1 - this.eatProgress / 100);
      ctx.save();
      ctx.translate(-92, -16);
      rr(ctx, -32, -55, 64 * remain + 12, 76, 18);
      ctx.fillStyle = '#c84b31';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Tukové proužky špeku
      ctx.fillStyle = '#ffe8d6';
      ctx.fillRect(-22, -34, 42 * remain + 8, 10);
      ctx.fillRect(-22, -12, 42 * remain + 8, 10);
      ctx.restore();

      // Pepa!
      ctx.save();
      ctx.translate(px, py);
      if (this.hideAnim > 0.6) {
        // Zavařená okurka v zavařovačce: zelený nádech + obří vykulený oči!
        const sq = 0.85;
        ctx.scale(sq, 1.05);
        rr(ctx, -32, -72, 64, 96, 28);
        ctx.fillStyle = '#6ea847';
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Lístek kopru na hlavě
        ctx.fillStyle = '#2b8a3e';
        ctx.beginPath(); ctx.ellipse(0, -76, 14, 7, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Obrovský vykulený oči
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(-13, -38, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(13, -38, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK;
        const look = clamp((this.beamX - W / 2) / 60, -4, 4);
        ctx.beginPath(); ctx.arc(-13 + look, -38, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(13 + look, -38, 4.5, 0, Math.PI * 2); ctx.fill();
        // Stažená pusa "ani nedutám"
        ctx.beginPath(); ctx.moveTo(-10, -14); ctx.lineTo(10, -14); ctx.stroke();
      } else {
        // Venku chroupe špek!
        const chomp = Math.abs(Math.sin(this.t * 16)) * 6;
        rr(ctx, -34, -84 + chomp * 0.4, 68, 96, 30);
        ctx.fillStyle = '#b86528';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        // Hlava
        ctx.beginPath(); ctx.ellipse(-10, -92, 34, 26, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Oči
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(-22, -98, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -98, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(-24, -98, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-2, -98, 3.5, 0, Math.PI * 2); ctx.fill();
        // Žvýkající tlama
        ctx.fillStyle = '#7a1625';
        ctx.beginPath(); ctx.ellipse(-26, -80, 12, 6 + chomp, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();

      // Skleněné tělo zavařovačky (kreslí se PŘES Pepu, když je uvnitř!)
      ctx.save();
      ctx.translate(jarX, jarY);
      rr(ctx, -46, -98, 92, 120, 16);
      ctx.fillStyle = this.hideAnim > 0.6 ? 'rgba(130, 235, 110, 0.34)' : 'rgba(200, 240, 255, 0.22)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#c8f0ff';
      ctx.stroke();
      // Odlesk skla
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      rr(ctx, -36, -86, 10, 92, 5);
      ctx.fill();
      // Etiketa "OKURKY 2026"
      ctx.fillStyle = '#fff4d6';
      ctx.fillRect(-30, -10, 60, 22);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(-30, -10, 60, 22);
      ctx.fillStyle = '#2b6e1f';
      ctx.font = '900 11px ' + FONT_B;
      ctx.textAlign = 'center';
      ctx.fillText('OKURKY', 0, 5);
      ctx.restore();

      ctx.restore();
    }

    draw(ctx) {
      ctx.save();
      if (this.shake > 0) {
        ctx.translate((Math.random() - 0.5) * this.shake * 14, (Math.random() - 0.5) * this.shake * 14);
      }

      // Temná špajzka
      ctx.fillStyle = '#090710';
      ctx.fillRect(0, 0, W, H);

      // Police v šeru
      ctx.fillStyle = '#241812';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 4;
      ctx.fillRect(0, 320, W, 22); ctx.strokeRect(0, 320, W, 22);
      ctx.fillRect(0, 560, W, 26); ctx.strokeRect(0, 560, W, 26);

      // Dekorativní zavařovačky na horní polici
      const decColors = ['#5c2751', '#7d4a1b', '#2f5e2e', '#782222', '#6b5f1e'];
      for (let i = 0; i < 5; i++) {
        rr(ctx, 42 + i * 96, 250, 54, 70, 10);
        ctx.fillStyle = decColors[i];
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#000';
        ctx.stroke();
      }

      // Hlavní scéna na střední polici: špek + Pepa + sklenice na okurky
      this.drawPicklePepa(ctx, W / 2, 530);

      // Drobky
      for (let i = 0; i < this.crumbs.length; i++) {
        const c = this.crumbs[i];
        ctx.fillStyle = c.color;
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      }

      // Tmavý závoj noci + KUŽEL BATERKY PANA DOMÁCÍHO
      const lightActive = this.beamState === 'warn' || this.beamState === 'sweep' || this.beamState === 'inspect';
      ctx.save();
      ctx.fillStyle = 'rgba(4, 3, 10, 0.72)';
      ctx.fillRect(0, HUD_H, W, H - HUD_H);

      if (lightActive) {
        // Kužel světla z baterky ze spodní části
        const lx = lerp(W / 2, this.beamX, 0.45);
        const ly = 860;
        const beamRadius = this.beamState === 'warn' ? 95 : 142;

        ctx.globalCompositeOperation = 'lighter';
        const coneGrad = ctx.createRadialGradient(this.beamX, 490, 18, this.beamX, 490, beamRadius * 1.45);
        coneGrad.addColorStop(0, this.beamState === 'warn' ? 'rgba(255, 220, 110, 0.48)' : 'rgba(255, 245, 170, 0.78)');
        coneGrad.addColorStop(0.65, 'rgba(255, 210, 80, 0.25)');
        coneGrad.addColorStop(1, 'rgba(255, 200, 60, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(lx - 18, ly);
        ctx.lineTo(this.beamX - beamRadius, 380);
        ctx.lineTo(this.beamX + beamRadius, 380);
        ctx.lineTo(lx + 18, ly);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.arc(this.beamX, 490, beamRadius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Pan domácí v trenkách dole v rohu (silueta + trenky s proužky!)
      ctx.save();
      const domX = clamp(lerp(W / 2, this.beamX, 0.4), 110, W - 110);
      ctx.translate(domX, 825);
      // Tělo v nátělníku
      rr(ctx, -38, -70, 76, 82, 16);
      ctx.fillStyle = '#e6e6e6';
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Pruhovaný trenky
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(-38, 0, 76, 36);
      ctx.fillStyle = '#fff';
      for (let s = -28; s <= 28; s += 16) ctx.fillRect(s, 0, 6, 36);
      ctx.strokeRect(-38, 0, 76, 36);
      // Rozcuchaná hlava
      ctx.fillStyle = '#f3bfa0';
      ctx.beginPath(); ctx.arc(0, -92, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Baterka v ruce
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(28, -54, 16, 34);
      ctx.strokeRect(28, -54, 16, 34);
      ctx.restore();

      // Varovný banner při přicházející baterce
      if (this.beamState === 'warn' && this.phase === 'play') {
        comicText(ctx, 'POZOR! BATERKA JDE!', W / 2, 175, 36, '#ff4d4d', INK);
      }

      // Bublina domácího
      if (this.landlordTextT > 0 && this.phase === 'play') {
        rr(ctx, 50, 636, W - 100, 50, 14);
        ctx.fillStyle = '#ffe3e3';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = '800 19px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Domácí: „' + this.landlordText + '“', W / 2, 661);
      }

      // Velké tlačítko DRŽ PRO SCHOVÁNÍ DO SKLENICE
      if (this.phase === 'play') {
        const active = this.hiding;
        rr(ctx, 36, H - 116, W - 72, 90, 22);
        ctx.fillStyle = active ? '#51cf66' : '#ff922b';
        ctx.fill();
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        comicText(ctx, active ? 'SCHOVANEJ JAK OKURKA!' : 'DRŽ PRST = SKOČ DO SKLENICE!', W / 2, H - 70, 28, active ? INK : PAPER, active ? '#b2f2bb' : INK);
      }

      this.drawHud(ctx);
      if (this.phase === 'intro') this.drawIntro(ctx);
      else if (this.phase === 'win') this.drawEnd(ctx, true);
      else if (this.phase === 'fail') this.drawEnd(ctx, false);

      ctx.restore();
    }

    drawHud(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 8, 18, 0.92)';
      ctx.fillRect(0, 0, W, HUD_H + 14);
      ctx.fillStyle = NEON_Y;
      ctx.fillRect(0, HUD_H + 12, W, 3);

      rr(ctx, 14, 14, 82, 46, 12);
      ctx.fillStyle = '#2d1c36';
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

      // Progress snědeného špeku
      const bx = 110, by = 18, bw = 240, bh = 24;
      rr(ctx, bx, by, bw, bh, 12);
      ctx.fillStyle = '#2a1616';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = PAPER;
      ctx.stroke();
      rr(ctx, bx + 3, by + 3, Math.max(8, (bw - 6) * (this.eatProgress / 100)), bh - 6, 9);
      ctx.fillStyle = '#ff922b';
      ctx.fill();
      ctx.fillStyle = PAPER;
      ctx.font = '800 15px ' + FONT_B;
      ctx.textAlign = 'center';
      ctx.fillText('SNĚDENO: ' + Math.round(this.eatProgress) + ' % · ČAS ' + Math.ceil(this.timeLeft) + 's', bx + bw / 2, by + bh + 16);

      // Životy
      const hearts = '♥'.repeat(Math.max(0, this.lives)) + '♡'.repeat(Math.max(0, 3 - this.lives));
      comicText(ctx, hearts, W - 78, 38, 30, '#ff4d6d', INK);
      ctx.restore();
    }

    drawIntro(ctx) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 16, 0.8)';
      ctx.fillRect(0, 0, W, H);
      rr(ctx, 36, 195, W - 72, 530, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      comicText(ctx, 'L40 · FINÁLE SKLÍPKU', W / 2, 250, 30, NEON_M, INK);
      comicText(ctx, 'BATERKA VE TMĚ', W / 2, 310, 48, NEON_Y, INK);

      ctx.fillStyle = INK;
      ctx.font = '700 21px ' + FONT_B;
      ctx.textAlign = 'center';
      const lines = wrapLines(ctx, 'Vypadly pojistky a pan domácí v trenkách šmejdí po špajzu baterkou! Když držíš prst, Pepa se vmáčkne do sklenice a dělá nehybnou okurku. Jakmile světlo zmizí, pusť a chroupej špek!', W - 130);
      lines.forEach((ln, idx) => ctx.fillText(ln, W / 2, 386 + idx * 30));

      ctx.font = '800 18px ' + FONT_B;
      ctx.fillStyle = '#2b6e1f';
      ctx.fillText('Drž prst / Mezerník = okurka · Pusť = chroupání', W / 2, 588);

      this.ui.play = drawButton(ctx, 110, 622, W - 220, 68, 'JDU DO TMY!', NEON_Y, INK);
      ctx.restore();
    }

    drawEnd(ctx, won) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 6, 16, 0.8)';
      ctx.fillRect(0, 0, W, H);
      rr(ctx, 40, 230, W - 80, 460, 26);
      ctx.fillStyle = PAPER;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      comicText(ctx, won ? 'NEVIDITELNÁ OKURKA!' : 'CHYCEN V TRENKÁCH!', W / 2, 300, 38, won ? '#51cf66' : '#ff4d4d', INK);

      if (won) {
        const st = '★'.repeat(this.stars) + '☆'.repeat(3 - this.stars);
        comicText(ctx, st, W / 2, 370, 56, NEON_Y, INK);
        ctx.fillStyle = INK;
        ctx.font = '700 22px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('Celá špajzka spořádaná! Domácí nic nepoznal.', W / 2, 438);
        ctx.fillText('Přežil jsi ' + this.stealthedCount + ' kontrol baterkou!', W / 2, 472);
      } else {
        ctx.fillStyle = INK;
        ctx.font = '700 22px ' + FONT_B;
        ctx.textAlign = 'center';
        ctx.fillText('Snědeno ' + Math.round(this.eatProgress) + ' % dobrot.', W / 2, 412);
        ctx.fillText('Příště vlez do sklenice o chlup dřív!', W / 2, 448);
      }

      this.ui.retry = drawButton(ctx, 70, 520, 185, 64, 'ZNOVU', NEON_Y, INK);
      this.ui.exit = drawButton(ctx, W - 255, 520, 185, 64, won ? 'DALŠÍ SVĚT' : 'ZPĚT', won ? '#51cf66' : '#ff8787', INK);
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
      this.holdingHide = true;
    }

    onMove() {}
    onUp() { this.holdingHide = false; }

    onKey(code, down) {
      if (code === 'Space' || code === 'ArrowDown' || code === 'KeyS') {
        if (this.phase === 'intro' && down) { this.startRun(); return; }
        this.keyHide = down;
      }
    }
  }

  window.SpecialCellarBalance = SpecialCellarBalance;
  window.SpecialCellarFlashlight = SpecialCellarFlashlight;
})();
