// Special Bonus Level: "Rychlá zdrhačka" (Garden Sprint) — AAA Comic-Book Garden Chase!
import { W, H, HUD_H } from './const.js?v=20261223a';
import { t } from './i18n.js?v=20261223a';
import { FONT_T, FONT_B, INK, PAPER, NEON_Y, NEON_M, rr, wrap, hit, comicText, button, roundBtn, grimeRR } from './ui.js?v=20261223a';
import { syncLives, spendLife, formatCountdown, openStripeCheckout } from './stripe.js?v=20261223a';
import { Garden3DRenderer } from './runner3d.js?v=20261223a';

const HORIZON = 248;
const START_SPEED = 0.19; // Calm, inviting start with huge room to accelerate!
const DRAG_SENS = 1.0;    // Exact 1:1 pixel-for-pixel thumb movement, 0ms latency, 0 inertia
const PEPA_SPAN = 220;    // Foreground lawn half-span for Pepa screen X (aligned 1:1 with proj!)
const PLAYER_Y = 835;
const OB_TYPES = ['gnome', 'can', 'boulder', 'cat', 'mower'];
const ITEM_TYPES = [
  { kind: 'fluff', pts: 10, col: '#ffe600' },
  { kind: 'egg', pts: 25, col: '#ffbe0b' },
  { kind: 'sausage', pts: 50, col: '#ff4d9e' },
];

// Procedural repeating garden journey segments: curves + surface changes (lawn, pebble path, wooden deck)
const TRACK_SEGMENTS = [
  { len: 24, curve: 0.0,   surface: 'lawn' },
  { len: 34, curve: 0.18,  surface: 'pebble' },
  { len: 32, curve: -0.18, surface: 'lawn' },
  { len: 28, curve: 0.14,  surface: 'deck' },
  { len: 36, curve: -0.20, surface: 'pebble' },
  { len: 26, curve: 0.0,   surface: 'lawn' },
  { len: 34, curve: 0.20,  surface: 'lawn' },
  { len: 30, curve: -0.15, surface: 'deck' },
];
const TRACK_TOTAL_LEN = TRACK_SEGMENTS.reduce((s, g) => s + g.len, 0);

function getTrackAt(dist) {
  let d = ((dist % TRACK_TOTAL_LEN) + TRACK_TOTAL_LEN) % TRACK_TOTAL_LEN;
  for (let i = 0; i < TRACK_SEGMENTS.length; i++) {
    const seg = TRACK_SEGMENTS[i];
    if (d < seg.len) return seg;
    d -= seg.len;
  }
  return TRACK_SEGMENTS[0];
}

// OutRun-style pseudo-3D projection with smooth quadratic curve bending.
// At z <= 0 (Pepa's collision plane), curveShift === 0 so 1:1 finger steering & pixel hitboxes stay exact!
function proj(z, laneX, curve = 0) {
  const k = Math.pow(Math.max(0, Math.min(1.28, 1 - z)), 2.1);
  const y = HORIZON + k * (PLAYER_Y - HORIZON);
  const scale = 0.16 + k * 1.18;
  const halfW = 46 + k * 234;
  const zPos = Math.max(0, z);
  const curveShift = curve * zPos * zPos * 195;
  return { x: W / 2 + curveShift + laneX * halfW, y, scale, halfW, k };
}

// Fast deterministic hash for repeatable pebbles, wildflowers, and grass tufts
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class GardenRunner {
  constructor(G, sfx, persist, onExit) {
    this.G = G;
    this.sfx = sfx;
    this.persist = persist;
    this.onExit = onExit;
    this.phase = 'intro'; // 'intro' | 'play' | 'pause' | 'crash' | 'nolives'
    this.ui = {};
    // Pre-generate floating golden dandelion fluff motes for sunlit atmosphere
    this.motes = Array.from({ length: 18 }, (_, i) => ({
      x: hash(i * 3.1) * W,
      y: HUD_H + 40 + hash(i * 7.7) * (H - HUD_H - 180),
      vx: 14 + hash(i * 5.3) * 26,
      vy: -8 + hash(i * 9.1) * 16,
      r: 2.2 + hash(i * 11.3) * 3.4,
      ph: hash(i * 13.7) * 6.28,
    }));
    // Pre-generate foreground swaying grass blades (left, right, and low bottom edge)
    this.fgBlades = Array.from({ length: 34 }, (_, i) => {
      const side = i < 14 ? -1 : i < 28 ? 1 : 0;
      const x = side === -1
        ? -12 + hash(i * 4.1) * 125
        : side === 1
          ? W + 12 - hash(i * 4.7) * 125
          : 60 + hash(i * 6.3) * (W - 120);
      return {
        x,
        h: side === 0 ? 34 + hash(i * 8.3) * 34 : 68 + hash(i * 8.9) * 86,
        w: side === 0 ? 8 + hash(i * 5.9) * 6 : 11 + hash(i * 5.1) * 9,
        lean: side === -1 ? 18 + hash(i * 2.3) * 26 : side === 1 ? -(18 + hash(i * 2.9) * 26) : (hash(i * 3.7) - 0.5) * 24,
        hue: hash(i * 15.1),
        ph: hash(i * 17.3) * 6.28,
        flower: side !== 0 && hash(i * 19.7) > 0.72 ? (hash(i * 23.1) > 0.5 ? 'daisy' : 'dandelion') : null,
      };
    });
    this.gl = null;
    this.resetRunState();
    this.keys = { left: false, right: false };
    this.dragging = false;
  }
  resetRunState() {
    this.t = 0;
    this.dist = 0;
    this.scroll = 0;
    this.speed = START_SPEED * (this.variant === 'night' ? 1.4 : 1); // Calm start (0.19); night = faster start
    this.curve = 0;           // Active smoothed road curve (-1.3 .. +1.3)
    this.horizonX = 0;        // Parallax sky/horizon offset during curves
    this.surface = 'lawn';    // 'lawn' | 'pebble' | 'deck'
    this.pebbleMix = 0;       // Smooth 0..1 transition weight for pebble path
    this.deckMix = 0;         // Smooth 0..1 transition weight for wooden deck
    this.score = 0;
    this.newRecord = false;
    this.scorePop = 0;
    this.px = 0;       // player laneX in [-0.82, 0.82]
    this.lastDragX = null;
    this.tilt = 0;
    this.runPhase = 0;
    this.objs = [];    // { kind, cat: 'ob'|'item', lane, z, pts, hit, col, wob }
    this.popups = [];  // { text, x, y, t, col }
    this.parts = [];   // grass clippings / pebbles / crash stars
    this.nextObT = 1.55;
    this.nextItemT = 0.5;
    this.shake = 0;
    this.flash = 0;
    this.crashT = 0;
    this.crashedKind = null;
    this.crashedObj = null;
    this.crashedZ = null;
    this.crashedY = null;
    this.crashQuip = '';
  }
  ensure3D() {
    if (!this.gl) this.gl = new Garden3DRenderer(W, H);
    return this.gl && this.gl.ready ? this.gl : null;
  }
  projectObj(z, lane) {
    const gl = this.gl && this.gl.ready ? this.gl : null;
    if (gl) return gl.projectToScreen(z, lane, this.curve);
    return proj(z, lane, this.curve);
  }
  openIntro(variant = 'garden') {
    this.variant = variant === 'night' ? 'night' : 'garden';
    this.ensure3D();
    if (this.gl && this.gl.ready) this.gl.setNight(this.variant === 'night');
    this.resetRunState();
    const lSt = syncLives(this.G.save);
    this.phase = (!lSt.isUnlimited && lSt.lives <= 0) ? 'nolives' : 'intro';
    this.sfx.music(null);
  }
  startRun() {
    const lSt = syncLives(this.G.save);
    if (!lSt.isUnlimited && lSt.lives <= 0) { this.phase = 'nolives'; return; }
    this.ensure3D();
    if (this.gl && this.gl.ready) this.gl.setNight(this.variant === 'night');
    this.resetRunState();
    this.phase = 'play';
    this.sfx.click();
    this.sfx.music('bgm', { restart: true });
    // Inviting opening collectibles & first readable obstacle
    this.objs.push({ cat: 'item', kind: 'egg', pts: 25, col: '#ffbe0b', lane: 0, z: 0.78, wob: 0 });
    this.objs.push({ cat: 'item', kind: 'fluff', pts: 10, col: '#ffe600', lane: 0.36, z: 0.96, wob: 1.5 });
    this.objs.push({ cat: 'ob', kind: 'gnome', lane: -0.46, z: 1.12, wob: 0.4 });
  }
  refillLives(reason) {
    this.G.save.lives = this.G.save.maxLives || 5;
    this.persist();
    this.sfx.click();
    this.sfx.collect();
    this.G.toast = { text: t('runner.refillFreeToast'), t: 0 };
    this.phase = 'intro';
  }
  emit(kind, x, y, n) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, sp = 60 + Math.random() * 190;
      if (kind === 'grass') {
        this.parts.push({ x, y, vx: (Math.random() - 0.5) * 150, vy: -50 - Math.random() * 95, g: 380, life: 0.36 + Math.random() * 0.25, sz: 3.5 + Math.random() * 3.5, col: k % 2 ? '#59b232' : '#9ee845', shape: 'blade' });
      } else if (kind === 'pebble') {
        this.parts.push({ x, y, vx: (Math.random() - 0.5) * 165, vy: -65 - Math.random() * 110, g: 460, life: 0.32 + Math.random() * 0.22, sz: 3 + Math.random() * 3.2, col: ['#c9bca8', '#9c8f7d', '#e5d8c3'][k % 3], shape: 'pebble' });
      } else if (kind === 'deck') {
        this.parts.push({ x, y, vx: (Math.random() - 0.5) * 130, vy: -40 - Math.random() * 75, g: 340, life: 0.3 + Math.random() * 0.2, sz: 3 + Math.random() * 2.5, col: k % 2 ? '#d9a462' : '#a86b32', shape: 'blade' });
      } else if (kind === 'spark') {
        this.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, g: 240, life: 0.45 + Math.random() * 0.3, sz: 4 + Math.random() * 4, col: ['#ffe600', '#ff2bd6', '#fff'][k % 3], shape: 'star' });
      } else if (kind === 'crash') {
        this.parts.push({ x, y, vx: Math.cos(a) * (110 + Math.random() * 240), vy: Math.sin(a) * (110 + Math.random() * 220) - 90, g: 320, life: 0.7 + Math.random() * 0.5, sz: 5 + Math.random() * 6, col: ['#ffe600', '#ff4d9e', '#fff', '#ff8c2b'][k % 4], shape: 'star' });
      }
    }
  }
  triggerCrash(ob) {
    this.phase = 'crash';
    this.crashT = 0;
    this.crashedKind = ob.kind;
    this.crashQuip = t('runner.crash_' + ob.kind);
    this.shake = 1.0;
    this.flash = 0.85;
    this.emit('crash', W / 2 + this.px * PEPA_SPAN, PLAYER_Y - 30, 32);
    spendLife(this.G.save);
    const clubMult = this.G.save.clubMember ? 1.5 : 1;
    this.lupAwarded = Math.round(this.score * (this.variant === 'night' ? 1.5 : 1) * clubMult);
    if (this.score > 0) {
      this.G.save.lup = (this.G.save.lup || 0) + this.lupAwarded;
      try { localStorage.setItem('sycak_lup', String(this.G.save.lup)); } catch (_) {}
    }
    if (this.score > (this.G.save.runnerBest || 0)) {
      this.G.save.runnerBest = this.score;
      this.newRecord = true;
    }
    this.persist();
    this.sfx.splat();
    this.sfx.music('fail', { restart: true });
    this.sfx.vox('fail', { priority: true });
  }
  update(dt) {
    this.t += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.scorePop > 0) this.scorePop = Math.max(0, this.scorePop - dt * 4);
    // Update particles, popups, and ambient floating dandelion fluff motes
    for (const p of this.parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter((p) => p.life > 0);
    for (const q of this.popups) { q.t += dt; q.y -= 54 * dt; }
    this.popups = this.popups.filter((q) => q.t < 0.95);
    for (const m of this.motes) {
      m.x += (m.vx - this.curve * 42) * dt;
      m.y += (m.vy + Math.sin(this.t * 2.2 + m.ph) * 14) * dt;
      if (m.x > W + 16) m.x = -16;
      if (m.x < -16) m.x = W + 16;
      if (m.y < HUD_H + 15) m.y = H - 140;
      if (m.y > H - 120) m.y = HUD_H + 25;
    }

    if (this.phase === 'crash') { this.crashT += dt; return; }
    if (this.phase !== 'play') return;

    // Continuous speed ramp from calm 0.19 start up to thrilling 1.55 max!
    this.speed = Math.min(1.55, this.speed + 0.0175 * dt);
    this.dist += this.speed * 28 * dt;
    this.scroll += this.speed * 5.2 * dt;
    this.runPhase += dt * (8.5 + this.speed * 14.5);

    // Track curves & surface transitions (lawn <-> pebble path <-> wooden deck)
    const seg = getTrackAt(this.dist);
    this.surface = seg.surface;
    const ease = Math.min(1, dt * 2.2);
    this.curve += (seg.curve - this.curve) * ease;
    this.horizonX -= this.curve * this.speed * 95 * dt;
    const wantPebble = seg.surface === 'pebble' ? 1 : 0;
    const wantDeck = seg.surface === 'deck' ? 1 : 0;
    this.pebbleMix += (wantPebble - this.pebbleMix) * Math.min(1, dt * 2.8);
    this.deckMix += (wantDeck - this.deckMix) * Math.min(1, dt * 2.8);

    // Instant 0-inertia keyboard steering
    if (this.keys.left) { this.px = Math.max(-0.82, this.px - 2.1 * dt); this.tilt = -0.14; }
    if (this.keys.right) { this.px = Math.min(0.82, this.px + 2.1 * dt); this.tilt = 0.14; }
    // Visual-only head tilt decays cleanly when finger stops (position px has ZERO inertia!)
    this.tilt *= Math.max(0, 1 - dt * 22);

    // Surface-matched kicking particles behind Pepa's paws!
    if (Math.random() < dt * (11 + this.speed * 14)) {
      const pKind = this.pebbleMix > 0.5 ? 'pebble' : this.deckMix > 0.5 ? 'deck' : 'grass';
      this.emit(pKind, W / 2 + this.px * PEPA_SPAN + (Math.random() - 0.5) * 48, H - 16, 1);
    }

    // Spawn obstacles & special bonus collectibles
    this.nextObT -= dt;
    if (this.nextObT <= 0) {
      const kind = OB_TYPES[(Math.random() * OB_TYPES.length) | 0];
      const lane = (Math.random() * 2 - 1) * 0.72;
      this.objs.push({ cat: 'ob', kind, lane, z: 1.04, wob: Math.random() * 6.28 });
      if (this.speed > 0.75 && Math.random() < 0.35) {
        const lane2 = lane > 0 ? lane - 0.85 : lane + 0.85;
        if (Math.abs(lane2) <= 0.78) {
          this.objs.push({ cat: 'ob', kind: OB_TYPES[(Math.random() * OB_TYPES.length) | 0], lane: lane2, z: 1.08, wob: Math.random() * 6.28 });
        }
      }
      this.nextObT = Math.max(0.36, 1.52 - (this.speed - START_SPEED) * 0.85) * (0.82 + Math.random() * 0.36) * (this.variant === 'night' ? 0.76 : 1);
    }
    this.nextItemT -= dt;
    if (this.nextItemT <= 0) {
      const r = Math.random();
      const spec = r < 0.55 ? ITEM_TYPES[0] : r < 0.86 ? ITEM_TYPES[1] : ITEM_TYPES[2];
      let lane = (Math.random() * 2 - 1) * 0.72;
      for (let tries = 0; tries < 4; tries++) {
        if (!this.objs.some((o) => o.cat === 'ob' && o.z > 0.82 && Math.abs(o.lane - lane) < 0.36)) break;
        lane = (Math.random() * 2 - 1) * 0.72;
      }
      this.objs.push({ cat: 'item', kind: spec.kind, pts: spec.pts, col: spec.col, lane, z: 1.03, wob: Math.random() * 6.28 });
      this.nextItemT = Math.max(0.32, 0.94 - (this.speed - START_SPEED) * 0.42) * (0.75 + Math.random() * 0.5);
    }

    // Advance objects & check collisions in EXACT screen pixels at Pepa's head plane!
    // Pepa's head occupies y ≈ 770..960; obstacle base reaches Pepa's head at z in [-0.065, -0.01] (y ≈ 848..918)!
    const pepaX = W / 2 + this.px * PEPA_SPAN;
    for (const o of this.objs) {
      o.z -= this.speed * dt;
      if (o.hit) continue;
      if (o.cat === 'item' && o.z <= 0.04 && o.z >= -0.075) {
        const p = this.projectObj(o.z, o.lane);
        if (Math.abs(p.x - pepaX) < 92) {
          o.hit = true;
          this.score += o.pts;
          this.scorePop = 1.0;
          this.popups.push({ text: '+' + o.pts, x: p.x, y: p.y - 28, t: 0, col: o.col });
          this.emit('spark', p.x, p.y - 12, 12);
          this.sfx.collect();
        }
      } else if (o.cat === 'ob' && o.z <= -0.01 && o.z >= -0.065) {
        const p = this.projectObj(o.z, o.lane);
        // Fair ~70% visual-width X-hitbox (58px vs ~82px visual edge): grazing an ear survives, direct hit crashes!
        if (Math.abs(p.x - pepaX) < 58) {
          o.hit = true;
          this.crashedZ = o.z;
          this.crashedY = Math.round(p.y);
          this.crashedObj = { ...o, sx: p.x, sy: p.y, sc: p.scale };
          this.triggerCrash(o);
          return;
        }
      }
    }
    this.objs = this.objs.filter((o) => !o.hit && o.z > -0.18);
  }
  onDown(p) {
    const U = this.ui;
    if (this.phase === 'nolives') {
      if (U.nlEnergy && hit(U.nlEnergy, p)) {
        this.sfx.click();
        openStripeCheckout('evening_energy', { G: this.G });
        return;
      }
      if (U.nlBoutique && hit(U.nlBoutique, p)) { this.sfx.click(); this.G.state = 'pepa'; this.G.pepaCard.open('boutique'); return; }
      if (U.nlFree && hit(U.nlFree, p)) return this.refillLives('free');
      if (hit(U.nlBack, p)) { this.sfx.click(); this.onExit(); }
      return;
    }
    if (this.phase === 'intro') {
      if (hit(U.runnerGo, p)) return this.startRun();
      if (hit(U.runnerBack, p)) { this.sfx.click(); this.onExit(); }
      return;
    }
    if (this.phase === 'pause') {
      if (hit(U.rpResume, p)) { this.sfx.click(); this.phase = 'play'; this.sfx.music('bgm'); return; }
      if (hit(U.rpMenu, p)) { this.sfx.click(); this.sfx.music(null); this.onExit(); return; }
      return;
    }
    if (this.phase === 'crash') {
      if (this.crashT < 0.6) return;
      if (U.rcRetry && hit(U.rcRetry, p)) return this.startRun();
      if (U.rcRefill && hit(U.rcRefill, p)) { this.sfx.click(); this.phase = 'nolives'; return; }
      if (U.rcMenu && hit(U.rcMenu, p)) { this.sfx.click(); this.sfx.music(null); this.onExit(); return; }
      return;
    }
    if (hit(U.rPause, p)) { this.sfx.click(); this.phase = 'pause'; this.sfx.music(null); return; }
    if (hit(U.rMute, p)) { this.G.save.muted = !this.G.save.muted; this.sfx.setMuted(this.G.save.muted); this.persist(); return; }
    this.dragging = true;
    this.lastDragX = p.x;
  }
  onMove(p, forceActive = false) {
    if (this.phase !== 'play') return;
    if (!this.dragging && !forceActive) return;
    if (this.lastDragX === null) { this.lastDragX = p.x; return; }
    const dx = p.x - this.lastDragX;
    this.lastDragX = p.x;
    if (dx === 0) return;
    // Exact 1:1 pixel-to-Pepa finger tracking (move finger N px -> Pepa moves N px, ZERO inertia!)
    this.px = Math.max(-0.82, Math.min(0.82, this.px + (dx / PEPA_SPAN) * DRAG_SENS));
    this.tilt = Math.max(-0.14, Math.min(0.14, dx * 0.01));
  }
  onUp() { this.dragging = false; this.lastDragX = null; this.tilt = 0; }
  onKey(ev, down) {
    if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') this.keys.left = down;
    if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') this.keys.right = down;
    if (down && (ev.key === 'Escape' || ev.key === 'p')) {
      if (this.phase === 'play') { this.phase = 'pause'; this.sfx.music(null); }
      else if (this.phase === 'pause') { this.phase = 'play'; this.sfx.music('bgm'); }
    }
  }
  // ---------- RENDER ----------
  draw(ctx) {
    if (this.phase === 'intro') {
      if (this.gl) this.gl.setVisible(false);
      return this.drawIntro(ctx);
    }
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    let sx = 0, sy = 0;
    if (this.shake > 0) {
      sx = (Math.random() - 0.5) * this.shake * 18;
      sy = (Math.random() - 0.5) * this.shake * 18;
      ctx.translate(sx, sy);
    }
    const gl = this.ensure3D();
    if (gl) {
      gl.setVisible(true);
      if (gl.isDomLayer) {
        gl.canvas.style.transform = this.shake > 0 ? `translate(${(sx * 0.5).toFixed(1)}px,${(sy * 0.5).toFixed(1)}px)` : '';
      }
      gl.render({
        t: this.t,
        scroll: this.scroll,
        curve: this.curve,
        horizonX: this.horizonX,
        pebbleMix: this.pebbleMix,
        px: this.px,
        objs: this.objs,
        crashedObj: this.crashedObj,
        phase: this.phase,
      });
      if (!gl.isDomLayer) ctx.drawImage(gl.canvas, 0, 0, W, H);
      if (this.variant === 'night') this.drawFlashlight(ctx);
      // Draw floating glowing "+10/+25/+50" badges cleanly above collectibles in screen space
      this.drawItemBadges(ctx);
    } else {
      this.drawGardenWorld(ctx);
      this.drawObjects(ctx);
      this.drawAtmosphere(ctx);
    }
    this.drawPepaBack(ctx);
    this.drawForegroundGrass(ctx);
    this.drawSpeedLines(ctx);
    this.drawParticles(ctx);
    this.drawPopups(ctx);
    if (this.flash > 0) {
      ctx.fillStyle = 'rgba(255,250,225,' + Math.min(0.85, this.flash) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();

    this.drawRunnerHUD(ctx);
    if (this.phase === 'pause') this.drawPause(ctx);
    if (this.phase === 'crash') this.drawCrash(ctx);
    if (this.phase === 'nolives') this.drawNoLives(ctx);
  }
  // Night: the landlord's flashlight cone sweeps the yard (2D overlay, no WebGL readback).
  drawFlashlight(ctx) {
    const t = this.t, ox = W / 2 + Math.sin(t * 0.9) * 150 + Math.sin(t * 2.3) * 30, oy = HORIZON + 20;
    const ang = Math.sin(t * 1.3) * 0.35, len = 760, half = 0.24;
    ctx.save();
    ctx.fillStyle = 'rgba(2,4,18,0.30)'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(ox, oy, 6, ox, oy, len);
    g.addColorStop(0, 'rgba(255,248,200,0.42)'); g.addColorStop(0.45, 'rgba(255,236,160,0.16)'); g.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ox, oy);
    const a0 = Math.PI / 2 + ang - half, a1 = Math.PI / 2 + ang + half;
    ctx.lineTo(ox + Math.cos(a0) * len, oy + Math.sin(a0) * len); ctx.lineTo(ox + Math.cos(a1) * len, oy + Math.sin(a1) * len); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,220,0.9)'; ctx.beginPath(); ctx.arc(ox, oy, 5, 0, 6.3); ctx.fill();
    ctx.restore();
  }
  drawIntro(ctx) {
    const I = this.G.A.imgs;
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1e1026'); bg.addColorStop(0.5, '#3b1c24'); bg.addColorStop(1, '#12080d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    comicText(ctx, t('runner.specialBadge'), W / 2, 42, 22, NEON_M, INK, { lw: 5 });
    comicText(ctx, t(this.variant === 'night' ? 'runner.nightTitle' : 'runner.title'), W / 2, 82, this.variant === 'night' ? 40 : 48, NEON_Y, INK, { shadow: NEON_M, lw: 9 });

    const ix = 24, iy = 114, iw = W - 48, ih = 368;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, ix + 5, iy + 7, iw, ih, 18); ctx.fill();
    ctx.save(); rr(ctx, ix, iy, iw, ih, 18); ctx.clip();
    if (I.runner_intro) ctx.drawImage(I.runner_intro, ix, iy, iw, ih);
    else { ctx.fillStyle = '#3c5a2c'; ctx.fillRect(ix, iy, iw, ih); }
    ctx.restore();
    rr(ctx, ix, iy, iw, ih, 18); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();

    const hbX = 36, hbY = 126, hbW = 295, hbH = 66;
    ctx.fillStyle = '#fff5d6'; rr(ctx, hbX, hbY, hbW, hbH, 16); ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hbX + 115, hbY + hbH - 2); ctx.lineTo(hbX + 135, hbY + hbH + 18); ctx.lineTo(hbX + 150, hbY + hbH - 2);
    ctx.fillStyle = '#fff5d6'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a3001e'; ctx.font = '900 14.5px ' + FONT_B; ctx.textAlign = 'center';
    const hLines = wrap(ctx, t(this.variant === 'night' ? 'runner.nightLandlord' : 'runner.landlordBubble'), hbW - 22);
    hLines.forEach((l, i) => ctx.fillText(l, hbX + hbW / 2, hbY + 26 + i * 20));

    const pbW = 210, pbH = 44, pbX = W - pbW - 36, pbY = iy + ih - 58;
    ctx.fillStyle = PAPER; rr(ctx, pbX, pbY, pbW, pbH, 14); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = INK; ctx.font = '800 14.5px ' + FONT_B; ctx.textAlign = 'center';
    ctx.fillText(t(this.variant === 'night' ? 'runner.nightPepa' : 'runner.pepaBubble'), pbX + pbW / 2, pbY + 27);
    ctx.restore();

    const rx = 26, ry = 502, rw = W - 52, rh = 248;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, rx + 4, ry + 6, rw, rh, 18); ctx.fill();
    ctx.fillStyle = PAPER; rr(ctx, rx, ry, rw, rh, 18); ctx.fill();
    grimeRR(ctx, rx, ry, rw, rh, 18);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    comicText(ctx, t('runner.howTitle'), W / 2, ry + 30, 26, NEON_M, INK, { lw: 5 });

    const rules = [t('runner.rule1'), t('runner.rule2'), t('runner.rule3')];
    let cy = ry + 62;
    ctx.textAlign = 'left'; ctx.font = '700 15px ' + FONT_B; ctx.fillStyle = '#1e140e';
    for (const r of rules) {
      const lines = wrap(ctx, '• ' + r, rw - 38);
      for (const l of lines) { ctx.fillText(l, rx + 20, cy); cy += 21; }
      cy += 6;
    }
    const fy = ry + rh - 36;
    ctx.fillStyle = 'rgba(18,11,8,0.88)'; rr(ctx, rx + 16, fy, rw - 32, 28, 10); ctx.fill();
    ctx.font = '800 14px ' + FONT_B; ctx.fillStyle = NEON_Y; ctx.textAlign = 'center';
    ctx.fillText('♥ ' + (this.G.save.lives ?? 5) + '/' + (this.G.save.maxLives || 5) + ' ' + t('runner.livesWord') + '    ·    ★ ' + t('runner.bestLabel') + ': ' + (this.G.save.runnerBest || 0), W / 2, fy + 19);
    ctx.restore();

    this.ui.runnerGo = { x: W / 2 - 145, y: 774, w: 290, h: 72 };
    button(ctx, this.ui.runnerGo, t('runner.goBtn'), { size: 40, pulse: true });
    this.ui.runnerBack = { x: W / 2 - 90, y: 864, w: 180, h: 48 };
    button(ctx, this.ui.runnerBack, t('ui.menu'), { size: 22, alt: true });
  }

  // ---------- AAA COMIC GARDEN WORLD ----------
  drawGardenWorld(ctx) {
    const c = this.curve;
    const hShift = ((this.horizonX % 760) + 760) % 760;

    // 1. Painterly golden-hour sky
    const sk = ctx.createLinearGradient(0, HUD_H, 0, HORIZON + 8);
    sk.addColorStop(0, '#2c3d72');
    sk.addColorStop(0.32, '#7d4d6d');
    sk.addColorStop(0.68, '#de8252');
    sk.addColorStop(1, '#ffe08a');
    ctx.fillStyle = sk;
    ctx.fillRect(0, HUD_H, W, HORIZON - HUD_H + 10);

    // 2. Setting sun with parallax & warm golden god rays
    const sunX = W * 0.56 + ((this.horizonX * 0.25) % 420);
    const wrappedSunX = ((sunX + 120) % (W + 240)) - 120;
    const sunY = HORIZON - 36;
    const sunGlow = ctx.createRadialGradient(wrappedSunX, sunY, 12, wrappedSunX, sunY, 185);
    sunGlow.addColorStop(0, 'rgba(255,252,218,0.96)');
    sunGlow.addColorStop(0.22, 'rgba(255,220,120,0.68)');
    sunGlow.addColorStop(0.55, 'rgba(255,155,75,0.22)');
    sunGlow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(0, HUD_H, W, HORIZON - HUD_H + 10);

    // Soft diagonal sunbeams (god rays)
    ctx.save();
    ctx.beginPath(); ctx.rect(0, HUD_H, W, HORIZON - HUD_H + 4); ctx.clip();
    for (let r = 0; r < 5; r++) {
      const ang = -0.95 + r * 0.42 + Math.sin(this.t * 0.4 + r) * 0.03;
      ctx.fillStyle = 'rgba(255,244,195,0.09)';
      ctx.beginPath();
      ctx.moveTo(wrappedSunX, sunY);
      ctx.lineTo(wrappedSunX + Math.cos(ang - 0.09) * 460, sunY + Math.sin(ang - 0.09) * 460);
      ctx.lineTo(wrappedSunX + Math.cos(ang + 0.09) * 460, sunY + Math.sin(ang + 0.09) * 460);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Sun core disc
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath(); ctx.arc(wrappedSunX, sunY, 34, 0, 6.2832); ctx.fill();

    // Soft golden-rimmed clouds
    for (let cl = 0; cl < 4; cl++) {
      const cx0 = ((cl * 195 + hShift * 0.35 + this.t * 5) % (W + 180)) - 90;
      const cy0 = HUD_H + 26 + (cl % 2) * 32;
      ctx.fillStyle = 'rgba(255,214,172,0.52)';
      for (const [ox, oy, rx, ry] of [[0, 0, 52, 13], [-24, 4, 30, 10], [28, 5, 34, 10]]) {
        ctx.beginPath(); ctx.ellipse(cx0 + ox, cy0 + oy, rx, ry, 0, 0, 6.2832); ctx.fill();
      }
    }

    // 3. Parallax distant rolling garden hills, cottage & apple trees
    const drawHorizonLayer = (offsetX) => {
      // Far warm silhouette ridge
      ctx.fillStyle = '#5c4b51';
      ctx.beginPath();
      ctx.moveTo(offsetX - 40, HORIZON + 4);
      ctx.quadraticCurveTo(offsetX + 120, HORIZON - 52, offsetX + 280, HORIZON - 18);
      ctx.quadraticCurveTo(offsetX + 440, HORIZON - 62, offsetX + 610, HORIZON - 22);
      ctx.quadraticCurveTo(offsetX + 700, HORIZON - 40, offsetX + 760, HORIZON + 4);
      ctx.lineTo(offsetX + 760, HORIZON + 6);
      ctx.closePath();
      ctx.fill();

      // Cozy garden cottage / shed silhouette with glowing window
      const hx = offsetX + 470, hy = HORIZON - 6;
      ctx.fillStyle = '#3b2b34';
      ctx.fillRect(hx - 34, hy - 36, 68, 38);
      ctx.beginPath();
      ctx.moveTo(hx - 44, hy - 34); ctx.lineTo(hx, hy - 66); ctx.lineTo(hx + 44, hy - 34);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(hx + 16, hy - 62, 10, 22); // chimney
      // Warm glowing cottage window
      ctx.fillStyle = '#ffd56b';
      ctx.fillRect(hx - 18, hy - 24, 13, 14);
      ctx.fillRect(hx + 4, hy - 24, 13, 14);

      // Midground sunlit lush apple trees & hedge
      const trees = [90, 235, 360, 610, 710];
      for (let ti = 0; ti < trees.length; ti++) {
        const tx = offsetX + trees[ti];
        const tr = 26 + (ti % 3) * 8;
        ctx.fillStyle = '#3a261c';
        ctx.fillRect(tx - 5, HORIZON - 24, 10, 26);
        ctx.fillStyle = '#2d5c2b';
        ctx.beginPath();
        ctx.arc(tx, HORIZON - 32, tr, 0, 6.2832);
        ctx.arc(tx - tr * 0.6, HORIZON - 22, tr * 0.72, 0, 6.2832);
        ctx.arc(tx + tr * 0.6, HORIZON - 22, tr * 0.72, 0, 6.2832);
        ctx.fill();
        // Warm golden rim on tree canopy
        ctx.fillStyle = 'rgba(255,216,112,0.34)';
        ctx.beginPath();
        ctx.arc(tx + 3, HORIZON - 36, tr * 0.72, -2.5, 0.3);
        ctx.fill();
      }
      // Lush hedge band
      ctx.fillStyle = '#244d22';
      ctx.fillRect(offsetX, HORIZON - 10, 760, 14);
    };
    ctx.save();
    ctx.beginPath(); ctx.rect(0, HUD_H, W, HORIZON - HUD_H + 8); ctx.clip();
    drawHorizonLayer(hShift - 760);
    drawHorizonLayer(hShift);
    ctx.restore();

    // 4. Outer lush garden meadow backdrop below horizon
    const gr = ctx.createLinearGradient(0, HORIZON, 0, H);
    gr.addColorStop(0, '#3a7a26');
    gr.addColorStop(0.35, '#2b661d');
    gr.addColorStop(1, '#1c4a14');
    ctx.fillStyle = gr;
    ctx.fillRect(0, HORIZON, W, H - HORIZON);

    // 5. Curved pseudo-3D garden path bands (smooth blends: lush lawn <-> pebble path <-> wooden deck!)
    const BANDS = 28;
    const zMin = -0.18;
    const zSpan = 1.0 - zMin;
    const pMix = this.pebbleMix;
    const dMix = this.deckMix;

    for (let i = 0; i < BANDS; i++) {
      const z0 = 1.0 - (i / BANDS) * zSpan;
      const z1 = 1.0 - ((i + 1) / BANDS) * zSpan;
      const p0L = proj(z0, -1.06, c), p0R = proj(z0, 1.06, c);
      const p1L = proj(z1, -1.06, c), p1R = proj(z1, 1.06, c);
      const stripe = Math.floor(this.scroll + z0 * 9.5) % 2 === 0;

      // Outer deep meadow stripe for crisp speed feel
      const y0 = Math.max(HORIZON, p0L.y), y1 = p1L.y;
      if (y1 > HORIZON) {
        ctx.fillStyle = stripe ? 'rgba(130,210,68,0.16)' : 'rgba(18,52,14,0.18)';
        ctx.fillRect(0, y0, W, Math.max(1, y1 - y0 + 1));
      }

      // Soft dark verge shadow under path border
      const e0L = proj(z0, -1.16, c), e0R = proj(z0, 1.16, c);
      const e1L = proj(z1, -1.16, c), e1R = proj(z1, 1.16, c);
      ctx.fillStyle = 'rgba(16,38,10,0.42)';
      ctx.beginPath();
      ctx.moveTo(e0L.x, p0L.y); ctx.lineTo(e0R.x, p0R.y);
      ctx.lineTo(e1R.x, p1R.y + 1); ctx.lineTo(e1L.x, p1L.y + 1);
      ctx.closePath();
      ctx.fill();

      // Playable garden path surface (calm mid-corridor contrast so obstacles pop!)
      let col;
      if (pMix >= 0.5) {
        // Warm sunlit garden gravel/pebble path
        col = stripe ? '#c6b492' : '#b5a280';
      } else if (dMix >= 0.5) {
        // Warm honey-cedar garden deck planks
        col = stripe ? '#b87d43' : '#9e6732';
      } else {
        // Sunlit rich comic lawn
        col = stripe ? '#68b83a' : '#58a630';
      }
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(p0L.x, p0L.y); ctx.lineTo(p0R.x, p0R.y);
      ctx.lineTo(p1R.x, p1R.y + 1.2); ctx.lineTo(p1L.x, p1L.y + 1.2);
      ctx.closePath();
      ctx.fill();

      // Wooden deck plank seams & nails
      if (dMix > 0.25) {
        ctx.strokeStyle = 'rgba(48,24,8,' + (0.55 * dMix) + ')';
        ctx.lineWidth = Math.max(1, p1L.scale * 2.2);
        ctx.beginPath(); ctx.moveTo(p1L.x, p1L.y); ctx.lineTo(p1R.x, p1R.y); ctx.stroke();
      }

      // Soft sunlit center glow (enhances low-angle depth & readability)
      const m0L = proj(z0, -0.52, c), m0R = proj(z0, 0.52, c);
      const m1L = proj(z1, -0.52, c), m1R = proj(z1, 0.52, c);
      ctx.fillStyle = pMix >= 0.5
        ? 'rgba(255,244,210,0.14)'
        : dMix >= 0.5
          ? 'rgba(255,222,158,0.12)'
          : 'rgba(218,255,140,0.12)';
      ctx.beginPath();
      ctx.moveTo(m0L.x, p0L.y); ctx.lineTo(m0R.x, p0R.y);
      ctx.lineTo(m1R.x, p1R.y + 1); ctx.lineTo(m1L.x, p1L.y + 1);
      ctx.closePath();
      ctx.fill();

      // Crisp curved border edging stones/curb along ±1.06
      const b0L = proj(z0, -1.03, c), b1L = proj(z1, -1.03, c);
      const b0R = proj(z0, 1.03, c), b1R = proj(z1, 1.03, c);
      ctx.strokeStyle = pMix >= 0.5 ? (stripe ? '#8a7e6d' : '#6e6456') : dMix >= 0.5 ? '#5c3618' : (stripe ? '#9fe053' : '#3a7a22');
      ctx.lineWidth = Math.max(2, p1L.scale * 7);
      ctx.beginPath(); ctx.moveTo(b0L.x, p0L.y); ctx.lineTo(b1L.x, p1L.y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(b0R.x, p0R.y); ctx.lineTo(b1R.x, p1R.y); ctx.stroke();
    }

    // 6. Painted 3D river pebbles & stones rushing under Pepa's paws on pebble segments!
    if (pMix > 0.08) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, pMix * 1.15);
      const baseIdx = Math.floor(this.scroll * 2.4);
      const frac = (this.scroll * 2.4) - baseIdx;
      for (let slot = 20; slot >= 0; slot--) {
        const id = baseIdx + slot;
        const z = (slot - frac) / 18 - 0.14;
        if (z < -0.14 || z > 0.96) continue;
        // 3 painted pebbles per row
        for (let k = 0; k < 3; k++) {
          const h1 = hash(id * 13.7 + k * 5.1);
          const h2 = hash(id * 29.3 + k * 9.7);
          const lane = (h1 * 2 - 1) * 0.94;
          const pp = proj(z, lane, c);
          const rx = (5.5 + h2 * 7.5) * pp.scale;
          const ry = rx * (0.44 + hash(id + k * 3) * 0.2);
          if (rx < 1.3) continue;
          const stoneCols = ['#e0d5c1', '#b8ab96', '#9b9182', '#d4c3a3', '#8c8376'];
          const fill = stoneCols[Math.floor(hash(id * 7 + k * 11) * stoneCols.length)];
          ctx.fillStyle = 'rgba(40,30,18,0.28)';
          ctx.beginPath(); ctx.ellipse(pp.x + rx * 0.14, pp.y + ry * 0.28, rx, ry, 0, 0, 6.2832); ctx.fill();
          ctx.fillStyle = fill;
          ctx.strokeStyle = 'rgba(35,25,18,0.55)';
          ctx.lineWidth = Math.max(0.8, pp.scale * 1.5);
          ctx.beginPath(); ctx.ellipse(pp.x, pp.y, rx, ry, (h2 - 0.5) * 0.4, 0, 6.2832); ctx.fill(); ctx.stroke();
          // Warm golden-hour highlight on top of pebble
          ctx.fillStyle = 'rgba(255,248,225,0.45)';
          ctx.beginPath(); ctx.ellipse(pp.x - rx * 0.2, pp.y - ry * 0.28, rx * 0.42, ry * 0.3, 0, 0, 6.2832); ctx.fill();
        }
      }
      ctx.restore();
    }

    // 7. Roadside comic garden depth: picket fence, swaying grass tufts, hydrangeas, sunflowers!
    const propBase = Math.floor(this.scroll * 1.35);
    const propFrac = (this.scroll * 1.35) - propBase;
    for (let slot = 15; slot >= 0; slot--) {
      const id = propBase + slot;
      const z = (slot - propFrac) / 13.5 - 0.12;
      if (z < -0.14 || z > 0.98) continue;
      for (const side of [-1, 1]) {
        const seed = id * 17.3 + side * 41.9;
        // A) Continuous curved wooden picket fence with perspective rails!
        const fp = proj(z, side * 1.48, c);
        const zNext = ((slot - 1) - propFrac) / 13.5 - 0.12;
        const fpNext = zNext > -0.18 ? proj(zNext, side * 1.48, c) : null;
        if (fp.x > -90 && fp.x < W + 90) {
          const pw = 15 * fp.scale, ph = 68 * fp.scale;
          if (fpNext) {
            const ph2 = 68 * fpNext.scale;
            ctx.strokeStyle = '#6e401d';
            ctx.lineWidth = Math.max(1.5, 6.5 * fp.scale);
            ctx.beginPath();
            ctx.moveTo(fp.x, fp.y - ph * 0.66); ctx.lineTo(fpNext.x, fpNext.y - ph2 * 0.66);
            ctx.moveTo(fp.x, fp.y - ph * 0.28); ctx.lineTo(fpNext.x, fpNext.y - ph2 * 0.28);
            ctx.stroke();
            ctx.strokeStyle = '#c98e53';
            ctx.lineWidth = Math.max(0.8, 2.2 * fp.scale);
            ctx.beginPath();
            ctx.moveTo(fp.x, fp.y - ph * 0.69); ctx.lineTo(fpNext.x, fpNext.y - ph2 * 0.69);
            ctx.stroke();
          }
          ctx.save();
          ctx.translate(fp.x, fp.y);
          ctx.fillStyle = 'rgba(12,26,8,0.34)';
          ctx.beginPath(); ctx.ellipse(side * 4 * fp.scale, 2, pw * 1.1, 4 * fp.scale, 0, 0, 6.2832); ctx.fill();
          const fg = ctx.createLinearGradient(-pw / 2, 0, pw / 2, 0);
          fg.addColorStop(0, '#6a3e1c'); fg.addColorStop(0.6, '#a36836'); fg.addColorStop(1, '#e6b16a');
          ctx.fillStyle = fg;
          ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, 2.2 * fp.scale);
          ctx.beginPath();
          ctx.moveTo(-pw / 2, 0);
          ctx.lineTo(-pw / 2, -ph * 0.82);
          ctx.lineTo(0, -ph);
          ctx.lineTo(pw / 2, -ph * 0.82);
          ctx.lineTo(pw / 2, 0);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        // Extra lush swaying meadow grass tufts on outer verge
        const outerG = proj(z, side * (1.72 + hash(seed + 5) * 0.35), c);
        if (outerG.x > -40 && outerG.x < W + 40) {
          this.drawGrassTuft(ctx, outerG.x, outerG.y + 2, outerG.scale * 1.25, id * 2.1 + side, side);
        }

        // B) Blooming hydrangeas / sunflowers / leafy shrubs along ±1.28
        const kindRoll = hash(seed);
        const bp = proj(z, side * 1.28, c);
        if (bp.x > -80 && bp.x < W + 80) {
          const sway = Math.sin(this.t * 3.2 + id * 0.9 + side) * 6 * bp.scale;
          if (kindRoll < 0.34) {
            // Hydrangea bush (comic floral puffs!)
            const r = 24 * bp.scale;
            ctx.fillStyle = '#1f541a';
            ctx.beginPath(); ctx.arc(bp.x, bp.y - r * 0.55, r * 1.15, 0, 6.2832); ctx.fill();
            const hCol = hash(seed + 3) > 0.5 ? '#7a9cff' : '#f27eb6';
            const hHi = hash(seed + 3) > 0.5 ? '#c4d8ff' : '#ffc7e3';
            ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, 2.1 * bp.scale);
            for (const [ox, oy, sr] of [[-0.45, -0.85, 0.55], [0.42, -0.78, 0.52], [0, -1.15, 0.58]]) {
              ctx.fillStyle = hCol;
              ctx.beginPath(); ctx.arc(bp.x + ox * r + sway * 0.5, bp.y + oy * r, sr * r, 0, 6.2832); ctx.fill(); ctx.stroke();
              ctx.fillStyle = hHi;
              ctx.beginPath(); ctx.arc(bp.x + ox * r + sway * 0.5 - sr * r * 0.25, bp.y + oy * r - sr * r * 0.25, sr * r * 0.35, 0, 6.2832); ctx.fill();
            }
          } else if (kindRoll < 0.62) {
            // Tall nodding sunflower!
            const sh = 64 * bp.scale;
            ctx.strokeStyle = '#2d6e1e'; ctx.lineWidth = Math.max(1.5, 4.5 * bp.scale);
            ctx.beginPath(); ctx.moveTo(bp.x, bp.y); ctx.quadraticCurveTo(bp.x + sway * 0.5, bp.y - sh * 0.5, bp.x + sway, bp.y - sh); ctx.stroke();
            const fx = bp.x + sway, fy = bp.y - sh, fr = 15 * bp.scale;
            ctx.fillStyle = '#ffd024'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, 1.8 * bp.scale);
            for (let p = 0; p < 8; p++) {
              const a = (p / 8) * 6.2832;
              ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * fr * 0.85, fy + Math.sin(a) * fr * 0.85, fr * 0.45, fr * 0.25, a, 0, 6.2832); ctx.fill();
            }
            ctx.fillStyle = '#4f2810';
            ctx.beginPath(); ctx.arc(fx, fy, fr * 0.52, 0, 6.2832); ctx.fill(); ctx.stroke();
          }
        }

        // C) Realistic swaying comic grass tufts hugging the path edge (±1.04)
        const gp = proj(z, side * 1.05, c);
        if (gp.x > -60 && gp.x < W + 60) {
          this.drawGrassTuft(ctx, gp.x, gp.y + 2, gp.scale, id * 1.3 + side, side);
        }
      }
    }
  }

  drawGrassTuft(ctx, x, y, sc, seed, side) {
    const wind = Math.sin(this.t * 4.1 + seed * 1.7) * 9 * sc + this.curve * 4 * sc;
    const blades = 5;
    for (let b = 0; b < blades; b++) {
      const f = (b / (blades - 1)) - 0.5;
      const bh = (30 + hash(seed + b * 3.1) * 32) * sc;
      const bw = (4.2 + hash(seed + b * 2.3) * 2.6) * sc;
      const tipX = x + f * 24 * sc + wind + side * 4 * sc;
      const tipY = y - bh;
      const ctrlX = x + f * 10 * sc + wind * 0.45;
      const ctrlY = y - bh * 0.55;
      ctx.fillStyle = b % 2 === 0 ? '#357d21' : (b === 3 ? '#9fe848' : '#58b331');
      ctx.beginPath();
      ctx.moveTo(x + f * 10 * sc - bw * 0.5, y);
      ctx.quadraticCurveTo(ctrlX - bw * 0.25, ctrlY, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + bw * 0.35, ctrlY, x + f * 10 * sc + bw * 0.5, y);
      ctx.closePath();
      ctx.fill();
    }
    // Occasional tiny daisy or dandelion on grass verge
    if (hash(seed * 7.3) > 0.62 && sc > 0.32) {
      const dx = x + wind * 0.7, dy = y - 24 * sc;
      ctx.fillStyle = hash(seed * 9.1) > 0.5 ? '#fffdf2' : '#ffe038';
      ctx.beginPath(); ctx.arc(dx, dy, 4.5 * sc, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(dx, dy, 1.8 * sc, 0, 6.2832); ctx.fill();
    }
  }

  // Interactive low-angle foreground swaying grass blades that physically part around Pepa!
  drawForegroundGrass(ctx) {
    const pepaX = W / 2 + this.px * PEPA_SPAN;
    const rush = Math.sin(this.runPhase * 0.5) * 3;
    ctx.save();
    for (const b of this.fgBlades) {
      // Physical parting push when Pepa zips near a grass blade!
      const dx = b.x - pepaX;
      const dist = Math.abs(dx);
      let part = 0;
      if (dist < 140) {
        const push = (1 - dist / 140);
        part = (dx >= 0 ? 1 : -1) * push * push * 88;
      }
      const wind = Math.sin(this.t * 4.4 + b.ph) * 14 + Math.sin(this.t * 9.5 + b.ph * 2) * (3 + this.speed * 5);
      const tipX = b.x + b.lean + wind + part;
      const tipY = H + 8 - b.h + Math.abs(part) * 0.25 + rush;
      const ctrlX = b.x + (b.lean + wind + part) * 0.45;
      const ctrlY = H + 8 - b.h * 0.55;

      const grad = ctx.createLinearGradient(b.x, H + 8, tipX, tipY);
      if (b.hue < 0.35) {
        grad.addColorStop(0, '#0b1d1c'); grad.addColorStop(0.62, '#1d4f38'); grad.addColorStop(1, '#8ed67c');
      } else if (b.hue < 0.7) {
        grad.addColorStop(0, '#0e2422'); grad.addColorStop(0.62, '#246141'); grad.addColorStop(1, '#b8eb8a');
      } else {
        grad.addColorStop(0, '#091819'); grad.addColorStop(0.6, '#174031'); grad.addColorStop(1, '#79c478');
      }
      ctx.fillStyle = grad;
      ctx.strokeStyle = 'rgba(14,32,8,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(b.x - b.w * 0.5, H + 12);
      ctx.quadraticCurveTo(ctrlX - b.w * 0.28, ctrlY, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + b.w * 0.35, ctrlY, b.x + b.w * 0.5, H + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny backlit wildflower on side foreground blades
      if (b.flower) {
        ctx.fillStyle = b.flower === 'daisy' ? '#fffef5' : '#ffe438';
        ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(tipX, tipY, 6, 0, 6.2832); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ff9800';
        ctx.beginPath(); ctx.arc(tipX, tipY, 2.5, 0, 6.2832); ctx.fill();
      }
    }
    ctx.restore();
  }

  // Sunlit floating dandelion fluff & golden pollen motes
  drawAtmosphere(ctx) {
    ctx.save();
    for (const m of this.motes) {
      const glow = 0.45 + 0.35 * Math.sin(this.t * 3 + m.ph);
      ctx.fillStyle = 'rgba(255,248,205,' + glow.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  }

  drawObjects(ctx) {
    const list = this.objs.slice();
    if (this.phase === 'crash' && this.crashedObj) list.push(this.crashedObj);
    const sorted = list.sort((a, b) => b.z - a.z);
    for (const o of sorted) {
      if (o.z > 1.02 || o.z < -0.18) continue;
      const p = this.projectObj(o.z, o.lane);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale);
      if (o.cat === 'item') this.drawItem(ctx, o);
      else this.drawObstacle(ctx, o);
      ctx.restore();
    }
  }

  // Painterly glowing comic collectibles
  drawItem(ctx, o) {
    const bob = Math.sin(this.t * 7 + o.wob) * 6;
    // Soft ground shadow
    ctx.fillStyle = 'rgba(12,24,6,0.34)';
    ctx.beginPath(); ctx.ellipse(0, 4, 24, 7, 0, 0, 6.2832); ctx.fill();

    // Warm golden aura halo so bonuses pop from far away!
    const aura = ctx.createRadialGradient(0, -24 + bob, 4, 0, -24 + bob, 42);
    aura.addColorStop(0, o.col + 'aa');
    aura.addColorStop(0.55, o.col + '33');
    aura.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(0, -24 + bob, 42, 0, 6.2832); ctx.fill();

    ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
    if (o.kind === 'fluff') {
      // Glowing golden dandelion puffball
      ctx.strokeStyle = '#3c8c22'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(6, -12, 0, -22 + bob); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      const dg = ctx.createRadialGradient(-5, -31 + bob, 2, 0, -27 + bob, 20);
      dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.65, '#fff4b8'); dg.addColorStop(1, '#ffd43b');
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.arc(0, -27 + bob, 19, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
      for (let a = 0; a < 10; a++) {
        const ang = (a / 10) * 6.2832 + this.t * 0.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 5, -27 + bob + Math.sin(ang) * 5);
        ctx.lineTo(Math.cos(ang) * 16, -27 + bob + Math.sin(ang) * 16);
        ctx.stroke();
      }
    } else if (o.kind === 'egg') {
      // Glossy shaded farm egg with warm specular highlight
      const eg = ctx.createRadialGradient(-6, -34 + bob, 3, 0, -24 + bob, 26);
      eg.addColorStop(0, '#fffdf7'); eg.addColorStop(0.55, '#ffe8b8'); eg.addColorStop(1, '#d99f57');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.ellipse(0, -25 + bob, 17, 22, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath(); ctx.ellipse(-6, -33 + bob, 4.5, 8.5, -0.35, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(180,115,45,0.45)';
      ctx.beginPath(); ctx.arc(6, -18 + bob, 2, 0, 6.2832); ctx.arc(9, -24 + bob, 1.5, 0, 6.2832); ctx.fill();
    } else {
      // Juicy grilled klobása sausage (+50) with char stripes & glaze!
      ctx.save(); ctx.translate(0, -26 + bob); ctx.rotate(-0.32);
      const sg = ctx.createLinearGradient(0, -14, 0, 14);
      sg.addColorStop(0, '#ff8f5e'); sg.addColorStop(0.45, '#d94426'); sg.addColorStop(1, '#7a1b0e');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.roundRect(-24, -12, 48, 24, 12); ctx.fill(); ctx.stroke();
      // Char grill marks
      ctx.strokeStyle = '#3d0e06'; ctx.lineWidth = 3;
      for (const gx of [-11, 0, 11]) {
        ctx.beginPath(); ctx.moveTo(gx - 2, -9); ctx.lineTo(gx + 3, 9); ctx.stroke();
      }
      // Glossy glaze highlight
      ctx.strokeStyle = 'rgba(255,240,210,0.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(14, -6); ctx.stroke();
      ctx.restore();
    }
    comicText(ctx, '+' + o.pts, 0, -56 + bob, 19, o.col, INK, { lw: 4.5 });
  }

  // Deeply shaded painterly comic obstacles with crisp silhouettes & rim lighting!
  drawObstacle(ctx, o) {
    // Ground contact shadow
    ctx.fillStyle = 'rgba(10,22,6,0.46)';
    ctx.beginPath(); ctx.ellipse(0, 5, 42, 12, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    if (o.kind === 'gnome') {
      // Painterly Garden Gnome with glossy red cap, fluffy beard, brass belt & glowing lantern!
      const bg = ctx.createLinearGradient(-24, -40, 24, 0);
      bg.addColorStop(0, '#4f8df7'); bg.addColorStop(0.55, '#2656b8'); bg.addColorStop(1, '#163173');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.roundRect(-24, -46, 48, 46, 15); ctx.fill(); ctx.stroke();
      // Belt & brass buckle
      ctx.fillStyle = '#2e1a0e'; ctx.fillRect(-23, -20, 46, 8);
      ctx.fillStyle = '#ffd54f'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillRect(-7, -21, 14, 10); ctx.strokeRect(-7, -21, 14, 10);
      ctx.lineWidth = 3.4;
      // Fluffy shaded beard
      const beardG = ctx.createLinearGradient(0, -54, 0, -20);
      beardG.addColorStop(0, '#ffffff'); beardG.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = beardG;
      ctx.beginPath(); ctx.moveTo(-19, -46); ctx.quadraticCurveTo(0, -14, 19, -46); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Rosy bulbous nose
      ctx.fillStyle = '#ff9f87';
      ctx.beginPath(); ctx.arc(0, -49, 7.5, 0, 6.2832); ctx.fill(); ctx.stroke();
      // Glossy red pointed hat with warm sunset rim!
      const hg = ctx.createLinearGradient(-24, -95, 24, -50);
      hg.addColorStop(0, '#ff6363'); hg.addColorStop(0.55, '#d61c24'); hg.addColorStop(1, '#7a0a10');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.moveTo(-25, -50); ctx.quadraticCurveTo(-8, -98, 5, -102); ctx.quadraticCurveTo(22, -78, 25, -50); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Hat highlight streak
      ctx.strokeStyle = 'rgba(255,230,195,0.65)'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(-11, -58); ctx.quadraticCurveTo(-4, -78, 2, -90); ctx.stroke();
      // Little glowing garden lantern in hand
      const lx = 26, ly = -24;
      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 20);
      lg.addColorStop(0, 'rgba(255,236,120,0.85)'); lg.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 20, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffe566'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(lx - 6, ly - 8, 12, 16, 3); ctx.fill(); ctx.stroke();
    } else if (o.kind === 'can') {
      // Galvanized zinc watering can with cylindrical metal sheen & brass sprinkler rose!
      const cg = ctx.createLinearGradient(-26, -50, 26, -50);
      cg.addColorStop(0, '#5a6d7d'); cg.addColorStop(0.28, '#c5d6e3'); cg.addColorStop(0.55, '#eef5fa'); cg.addColorStop(0.85, '#6d8294'); cg.addColorStop(1, '#3e4e5c');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.roundRect(-26, -56, 52, 54, 10); ctx.fill(); ctx.stroke();
      // Dark oval top opening
      ctx.fillStyle = '#2d4050';
      ctx.beginPath(); ctx.ellipse(0, -54, 21, 6, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
      // Angled spout & brass sprinkler rose
      ctx.fillStyle = '#9bb1c2';
      ctx.beginPath(); ctx.moveTo(22, -26); ctx.lineTo(48, -60); ctx.lineTo(42, -66); ctx.lineTo(18, -38); ctx.closePath(); ctx.fill(); ctx.stroke();
      const rg = ctx.createLinearGradient(38, -72, 56, -54);
      rg.addColorStop(0, '#ffe066'); rg.addColorStop(1, '#b87616');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(48, -63, 7, 13, 0.78, 0, 6.2832); ctx.fill(); ctx.stroke();
      // Curved top & rear handle
      ctx.strokeStyle = '#7990a3'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(-6, -52, 24, Math.PI * 0.85, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(-6, -52, 27, Math.PI * 0.85, Math.PI * 1.95); ctx.stroke();
      ctx.beginPath(); ctx.arc(-6, -52, 21, Math.PI * 0.85, Math.PI * 1.95); ctx.stroke();
    } else if (o.kind === 'rake') {
      // Turned ash-wood garden rake with gleaming iron tines!
      const wg = ctx.createLinearGradient(-6, -98, 6, -98);
      wg.addColorStop(0, '#854d22'); wg.addColorStop(0.5, '#d99e5b'); wg.addColorStop(1, '#6e3c16');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.roundRect(-5.5, -96, 11, 80, 4); ctx.fill(); ctx.stroke();
      // Red grip cap
      ctx.fillStyle = '#d92626';
      ctx.beginPath(); ctx.roundRect(-6.5, -100, 13, 18, 5); ctx.fill(); ctx.stroke();
      // Iron crossbar
      ctx.fillStyle = '#536270';
      ctx.beginPath(); ctx.roundRect(-38, -22, 76, 11, 4); ctx.fill(); ctx.stroke();
      // 7 gleaming steel tines
      for (let tx = -33; tx <= 33; tx += 11) {
        ctx.fillStyle = '#d7e3ec';
        ctx.beginPath(); ctx.roundRect(tx - 2.5, -12, 5, 16, 2); ctx.fill(); ctx.stroke();
      }
    } else if (o.kind === 'boulder') {
      // Sculpted mossy granite garden boulder with sunlit rim & tiny daisy!
      const bg = ctx.createRadialGradient(-12, -46, 5, 0, -26, 46);
      bg.addColorStop(0, '#c4ccd4'); bg.addColorStop(0.45, '#86919c'); bg.addColorStop(1, '#434b54');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-40, 0); ctx.lineTo(-43, -24); ctx.lineTo(-28, -50); ctx.lineTo(4, -58); ctx.lineTo(32, -44); ctx.lineTo(42, -16); ctx.lineTo(36, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Facet shadow lines
      ctx.strokeStyle = 'rgba(25,30,36,0.45)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-18, -32); ctx.lineTo(2, -16); ctx.lineTo(24, -26); ctx.stroke();
      // Plush emerald moss cap
      const mg = ctx.createLinearGradient(0, -60, 0, -34);
      mg.addColorStop(0, '#8fe344'); mg.addColorStop(1, '#2f7822');
      ctx.fillStyle = mg; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-28, -46); ctx.quadraticCurveTo(-10, -64, 14, -55); ctx.quadraticCurveTo(26, -46, 18, -36); ctx.quadraticCurveTo(0, -40, -18, -36); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Tiny daisy on top
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(10, -56, 5, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffd024'; ctx.beginPath(); ctx.arc(10, -56, 2.2, 0, 6.2832); ctx.fill();
    } else if (o.kind === 'cat') {
      // Cozy curled ginger tabby cat with twitching tail & comic Zzz!
      const cg = ctx.createRadialGradient(-8, -30, 5, 0, -18, 38);
      cg.addColorStop(0, '#ffb454'); cg.addColorStop(0.55, '#e87d24'); cg.addColorStop(1, '#a6450d');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.ellipse(0, -18, 34, 21, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
      // Curled fluffy tail
      ctx.strokeStyle = '#d96918'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(14, -14, 20, -0.2, 1.3 + Math.sin(this.t * 3 + o.wob) * 0.12); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(14, -14, 24, -0.2, 1.3 + Math.sin(this.t * 3 + o.wob) * 0.12); ctx.stroke();
      // Tabby tiger stripes
      ctx.strokeStyle = '#7d2f06'; ctx.lineWidth = 3.5;
      for (const sx of [-10, 2, 14]) { ctx.beginPath(); ctx.moveTo(sx, -35); ctx.lineTo(sx + 3, -22); ctx.stroke(); }
      // Head + ears + pink inner ears
      ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      ctx.fillStyle = '#f28b2c'; ctx.beginPath(); ctx.arc(-18, -26, 15, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-29, -34); ctx.lineTo(-32, -48); ctx.lineTo(-19, -39); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, -39); ctx.lineTo(-5, -48); ctx.lineTo(-5, -33); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff9eb5';
      ctx.beginPath(); ctx.moveTo(-27, -36); ctx.lineTo(-29, -43); ctx.lineTo(-21, -38); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-12, -38); ctx.lineTo(-7, -43); ctx.lineTo(-7, -35); ctx.fill();
      // Sleeping closed happy eyes
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(-23, -26, 3.2, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-13, -26, 3.2, 0.2, Math.PI - 0.2); ctx.stroke();
      comicText(ctx, 'Zzz', 20, -48 + Math.sin(this.t * 4 + o.wob) * 4, 17, '#fff', INK, { lw: 4 });
    } else {
      // Glossy crimson-red push lawnmower with chrome handlebar & rugged wheels!
      const mg = ctx.createLinearGradient(0, -38, 0, -4);
      mg.addColorStop(0, '#ff5252'); mg.addColorStop(0.5, '#d91c1c'); mg.addColorStop(1, '#7a0b0b');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.roundRect(-30, -34, 60, 27, 9); ctx.fill(); ctx.stroke();
      // Glossy top deck highlight
      ctx.strokeStyle = 'rgba(255,235,215,0.65)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-22, -29); ctx.lineTo(22, -29); ctx.stroke();
      // Engine cowling
      ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      const eg = ctx.createLinearGradient(0, -50, 0, -30);
      eg.addColorStop(0, '#5a636e'); eg.addColorStop(1, '#1e2329');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.roundRect(-16, -48, 32, 18, 6); ctx.fill(); ctx.stroke();
      // Tubular chrome handlebar with black grip
      ctx.strokeStyle = '#d9e4ed'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-20, -32); ctx.lineTo(-24, -80); ctx.lineTo(24, -80); ctx.lineTo(20, -32); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-22, -32); ctx.lineTo(-26, -82); ctx.lineTo(26, -82); ctx.lineTo(22, -32); ctx.stroke();
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-16, -80); ctx.lineTo(16, -80); ctx.stroke();
      // Rugged rubber wheels with chrome hubcaps
      for (const wx of [-30, 30]) {
        ctx.fillStyle = '#1c1f24'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(wx, -9, 12, 0, 6.2832); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath(); ctx.arc(wx, -9, 5, 0, 6.2832); ctx.fill(); ctx.stroke();
      }
    }
  }

  drawPepaBack(ctx) {
    const img = this.G.A.imgs.pepa_runner_back;
    const px = W / 2 + this.px * PEPA_SPAN;
    const bob = this.phase === 'play' ? Math.abs(Math.sin(this.runPhase)) * 13 : 0;
    // Natural slight lean into turns + snappy steering tilt (purely visual, 0 effect on px!)
    const lean = this.tilt + this.curve * 0.055;
    const py = H + 34 - bob;

    ctx.save();
    // Ground shadow directly beneath Pepa
    ctx.fillStyle = 'rgba(8,18,6,0.48)';
    ctx.beginPath(); ctx.ellipse(px, H - 10, 88, 18, 0, 0, 6.2832); ctx.fill();

    ctx.translate(px, py);
    ctx.rotate(lean);
    if (this.phase === 'crash') {
      ctx.rotate(Math.sin(this.crashT * 24) * 0.25);
    }
    const w = 236, h = img ? w * img.height / img.width : 220;
    if (img) {
      // Subtle warm lantern rim halo behind Pepa's silhouette in twilight
      const rim = ctx.createRadialGradient(0, -h * 0.55, 20, 0, -h * 0.55, w * 0.62);
      rim.addColorStop(0, 'rgba(255,205,110,0.22)');
      rim.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = rim;
      ctx.beginPath(); ctx.arc(0, -h * 0.55, w * 0.62, 0, 6.2832); ctx.fill();
      ctx.drawImage(img, -w / 2, -h, w, h);
    }
    ctx.restore();
  }
  drawItemBadges(ctx) {
    for (const o of this.objs) {
      if (o.cat !== 'item' || o.z > 0.85 || o.z < -0.05) continue;
      const p = this.projectObj(o.z, o.lane);
      const sc = Math.max(0.45, Math.min(1.15, 1.05 - o.z * 0.85));
      comicText(ctx, '+' + o.pts, p.x, p.y - 68 * sc, Math.round(20 * sc), o.col, INK, { lw: 4.5 * sc });
    }
  }

  drawSpeedLines(ctx) {
    const intensity = Math.max(0, (this.speed - 0.52) / 0.85);
    if (intensity <= 0.02) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,250,220,' + (0.12 + intensity * 0.32) + ')';
    ctx.lineWidth = 2.5;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + Math.sin(this.t * 3 + k) * 0.06;
      const r0 = 180 + ((this.t * 480 + k * 73) % 140);
      const r1 = r0 + 55 + intensity * 75;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0, H * 0.48 + Math.sin(a) * r0 * 1.4);
      ctx.lineTo(W / 2 + Math.cos(a) * r1, H * 0.48 + Math.sin(a) * r1 * 1.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    ctx.save();
    for (const p of this.parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.col;
      if (p.shape === 'star') {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.sz, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      } else if (p.shape === 'pebble') {
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.sz * 1.2, p.sz * 0.75, 0.3, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = 'rgba(30,20,10,0.6)'; ctx.lineWidth = 1; ctx.stroke();
      } else {
        ctx.fillRect(p.x, p.y, p.sz, p.sz * 1.8);
      }
    }
    ctx.restore();
  }

  drawPopups(ctx) {
    ctx.save();
    for (const q of this.popups) {
      ctx.globalAlpha = Math.max(0, 1 - q.t / 0.95);
      comicText(ctx, q.text, q.x, q.y, 32, q.col, INK, { lw: 6 });
    }
    ctx.restore();
  }

  drawRunnerHUD(ctx) {
    const U = this.ui;
    const g = ctx.createLinearGradient(0, 0, 0, HUD_H);
    g.addColorStop(0, 'rgba(14,7,18,0.94)'); g.addColorStop(1, 'rgba(22,12,24,0.84)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = NEON_M; ctx.fillRect(0, HUD_H - 2, W, 2);

    U.rPause = { x: 8, y: 15, w: 40, h: 40 }; roundBtn(ctx, U.rPause, 'menu');
    U.rMute = { x: W - 48, y: 15, w: 40, h: 40 }; roundBtn(ctx, U.rMute, 'sound', !this.G.save.muted);

    const lx = 58, ly = 16, lw = 84, lh = 38;
    ctx.fillStyle = 'rgba(24,12,20,0.9)'; rr(ctx, lx, ly, lw, lh, 12); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff4d7d'; ctx.stroke();
    const rLst = syncLives(this.G.save);
    const rLivesTxt = rLst.isUnlimited ? ('∞ ' + formatCountdown(rLst.unlimitedMs)) : ('♥ ' + rLst.lives + '/' + rLst.maxLives);
    comicText(ctx, rLivesTxt, lx + lw / 2, ly + 21, rLst.isUnlimited ? 19 : 22, rLst.isUnlimited ? NEON_Y : '#ff6b93', INK, { lw: 4 });

    const sx = 154, sy = 12, sw = 216, sh = 46;
    ctx.save();
    ctx.fillStyle = 'rgba(20,10,18,0.92)'; rr(ctx, sx, sy, sw, sh, 14); ctx.fill();
    ctx.lineWidth = 2.8; ctx.strokeStyle = NEON_Y; ctx.stroke();
    const sc = 1 + this.scorePop * 0.18;
    ctx.translate(sx + sw / 2, sy + 24); ctx.scale(sc, sc);
    comicText(ctx, '★ ' + this.score + ' ' + t('runner.ptsShort'), 0, 2, 28, NEON_Y, INK, { lw: 5 });
    ctx.restore();

    const dx = 380, dy = 16, dw = 102, dh = 38;
    ctx.fillStyle = 'rgba(20,10,18,0.88)'; rr(ctx, dx, dy, dw, dh, 12); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.stroke();
    ctx.font = '800 13px ' + FONT_B; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(Math.floor(this.dist) + ' m · ' + (this.speed / START_SPEED).toFixed(1) + '×', dx + dw / 2, dy + 24);
  }

  drawPause(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,2,10,0.62)'; ctx.fillRect(0, 0, W, H);
    const pw = 360, ph = 250, px = (W - pw) / 2, py = (H - ph) / 2;
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 20); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 20);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    comicText(ctx, t('runner.paused'), W / 2, py + 48, 38, NEON_Y, INK, { shadow: NEON_M, lw: 7 });
    this.ui.rpResume = { x: W / 2 - 120, y: py + 94, w: 240, h: 56 }; button(ctx, this.ui.rpResume, t('runner.resume'), { size: 28, pulse: true });
    this.ui.rpMenu = { x: W / 2 - 110, y: py + 168, w: 220, h: 50 }; button(ctx, this.ui.rpMenu, t('ui.menu'), { size: 24, alt: true });
    ctx.restore();
  }

  drawCrash(ctx) {
    if (this.crashT < 0.6) {
      comicText(ctx, t('runner.bam'), W / 2, H * 0.45, 76, NEON_Y, INK, { shadow: NEON_M, lw: 12 });
      return;
    }
    const a = Math.min(1, (this.crashT - 0.6) * 4);
    ctx.save();
    ctx.fillStyle = 'rgba(8,2,12,' + (0.62 * a) + ')'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = a;
    const pw = 430, ph = 520, px = (W - pw) / 2, py = 210;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, px + 6, py + 8, pw, ph, 22); ctx.fill();
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22);
    ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();

    comicText(ctx, t('runner.crashedTitle'), W / 2, py + 48, 46, '#ff4d6d', INK, { shadow: NEON_Y, lw: 8 });
    ctx.font = '800 16px ' + FONT_B; ctx.fillStyle = '#1e140e'; ctx.textAlign = 'center';
    const qLines = wrap(ctx, '„' + this.crashQuip + '“', pw - 44);
    qLines.forEach((l, i) => ctx.fillText(l, W / 2, py + 94 + i * 22));

    const bx = px + 26, by = py + 150, bw = pw - 52, bh = 166;
    ctx.fillStyle = '#1a0e1a'; rr(ctx, bx, by, bw, bh, 16); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = NEON_Y; ctx.stroke();
    ctx.font = '800 13px ' + FONT_B; ctx.fillStyle = '#ffb3e6';
    ctx.fillText(t('runner.scoreLabel').toUpperCase(), W / 2, by + 26);
    comicText(ctx, '★ ' + this.score, W / 2, by + 68, 52, NEON_Y, INK, { shadow: NEON_M, lw: 8 });
    if (this.newRecord) {
      comicText(ctx, t('runner.newRecord'), W / 2, by + 106, 22, '#4dff91', INK, { lw: 4 });
    }
    ctx.font = '800 14px ' + FONT_B; ctx.fillStyle = '#9ce8a4';
    ctx.fillText('+' + (this.lupAwarded || 0) + ' Lupu cinklo tvýmu Syčákovi!', W / 2, by + 126);
    ctx.font = '700 14px ' + FONT_B; ctx.fillStyle = '#f3e7d0';
    ctx.fillText(t('runner.bestLabel') + ': ' + (this.G.save.runnerBest || 0) + '   ·   ' + Math.floor(this.dist) + ' m   ·   ♥ ' + (this.G.save.lives ?? 0) + '/' + (this.G.save.maxLives || 5), W / 2, by + 150);

    const cLst = syncLives(this.G.save);
    this.ui.rcRetry = null; this.ui.rcRefill = null;
    if (cLst.isUnlimited || cLst.lives > 0) {
      this.ui.rcRetry = { x: px + 36, y: py + 344, w: pw - 72, h: 64 };
      button(ctx, this.ui.rcRetry, t('runner.retryBtn'), { size: 30, pulse: true });
    } else {
      this.ui.rcRefill = { x: px + 36, y: py + 344, w: pw - 72, h: 64 };
      button(ctx, this.ui.rcRefill, t('runner.refillBtn'), { size: 28, pulse: true });
    }
    this.ui.rcMenu = { x: W / 2 - 115, y: py + 428, w: 230, h: 52 };
    button(ctx, this.ui.rcMenu, t('ui.menu'), { size: 24, alt: true });
    ctx.restore();
  }

  drawNoLives(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,2,10,0.68)'; ctx.fillRect(0, 0, W, H);
    const pw = 436, ph = 460, px = (W - pw) / 2, py = (H - ph) / 2;
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22);
    ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();
    comicText(ctx, t('runner.noLivesTitle'), W / 2, py + 44, 34, '#ff4d6d', INK, { shadow: NEON_Y, lw: 7 });
    ctx.font = '700 15px ' + FONT_B; ctx.fillStyle = '#1e140e'; ctx.textAlign = 'center';
    const nlSt = syncLives(this.G.save);
    const cdLine = nlSt.lives < nlSt.maxLives ? ('Další život: +1 ♥ za ' + formatCountdown(nlSt.nextLifeInMs)) : 'Životy jsou plné!';
    wrap(ctx, t('runner.noLivesText'), pw - 44).forEach((l, i) => ctx.fillText(l, W / 2, py + 80 + i * 20));
    ctx.font = '900 15px ' + FONT_B; ctx.fillStyle = '#9e1c40';
    ctx.fillText(cdLine, W / 2, py + 146);
    this.ui.nlEnergy = { x: px + 26, y: py + 168, w: pw - 52, h: 60 };
    button(ctx, this.ui.nlEnergy, 'PLNÁ ENERGIE NA VEČER · 49 KČ', { size: 20, pulse: true });
    this.ui.nlBoutique = { x: px + 26, y: py + 242, w: pw - 52, h: 54 };
    button(ctx, this.ui.nlBoutique, 'OTEVŘÍT BUTIK & PODPORU', { size: 20, alt: true });
    this.ui.nlFree = { x: px + 26, y: py + 310, w: pw - 52, h: 52 };
    button(ctx, this.ui.nlFree, t('runner.refillFreeBtn'), { size: 20 });
    this.ui.nlBack = { x: W / 2 - 90, y: py + 382, w: 180, h: 48 };
    button(ctx, this.ui.nlBack, t('ui.menu'), { size: 22, alt: true });
    ctx.restore();
  }

  snapshot() {
    return {
      phase: this.phase,
      score: this.score,
      best: this.G.save.runnerBest || 0,
      lives: this.G.save.lives ?? 5,
      speed: Number(this.speed.toFixed(3)),
      variant: this.variant || 'garden',
      dist: Math.floor(this.dist),
      curve: Number(this.curve.toFixed(3)),
      surface: this.surface,
      pebbleMix: Number(this.pebbleMix.toFixed(2)),
      webglReady: Boolean(this.gl && this.gl.ready),
      px: Number(this.px.toFixed(3)),
      crashedKind: this.crashedKind,
      crashedZ: this.crashedZ,
      crashedY: this.crashedY,
      pepaX: Math.round(W / 2 + this.px * PEPA_SPAN),
      items: this.objs.filter((o) => o.cat === 'item').map((o) => ({ kind: o.kind, lane: Number(o.lane.toFixed(2)), z: Number(o.z.toFixed(2)), pts: o.pts })),
      obstacles: this.objs.filter((o) => o.cat === 'ob').map((o) => { const p = this.projectObj(o.z, o.lane); return { kind: o.kind, lane: Number(o.lane.toFixed(2)), z: Number(o.z.toFixed(3)), sx: Math.round(p.x), sy: Math.round(p.y) }; }),
      ui: this.ui,
    };
  }
}
