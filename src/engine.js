// Vrstvené odkousávání kabelů v motoru · Realistické prohnuté zkrabacené kabely s kovovými pacičkami · Syčák lasičák
import { W, H } from './const.js?v=20261220e';
import { t } from './i18n.js?v=20261220e';
import { FONT_T, FONT_B, INK, PAPER, NEON_Y, NEON_M, rr, wrap, hit, comicText, button, roundBtn, grimeRR, star, tooth } from './ui.js?v=20261220e';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function distToSeg(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1;
  const u = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
  return Math.hypot(px - (x1 + u * dx), py - (y1 + u * dy));
}

function orient(ax, ay, bx, by, cx, cy) {
  return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
}

function segsIntersectXY(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
  const o1 = orient(ax1, ay1, ax2, ay2, bx1, by1);
  const o2 = orient(ax1, ay1, ax2, ay2, bx2, by2);
  const o3 = orient(bx1, by1, bx2, by2, ax1, ay1);
  const o4 = orient(bx1, by1, bx2, by2, ax2, ay2);
  return ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0));
}

function segSegDistXY(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
  if (segsIntersectXY(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2)) return 0;
  return Math.min(
    distToSeg(ax1, ay1, bx1, by1, bx2, by2),
    distToSeg(ax2, ay2, bx1, by1, bx2, by2),
    distToSeg(bx1, by1, ax1, ay1, ax2, ay2),
    distToSeg(bx2, by2, ax1, ay1, ax2, ay2)
  );
}

// Sample a gently curved, subtly crinkled automotive cable polyline (28 segments)
function buildCablePoints(x1, y1, x2, y2, bend = 10, seed = 1, steps = 28) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const cx = (x1 + x2) * 0.5 + nx * bend;
  const cy = (y1 + y2) * 0.5 + ny * bend;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const inv = 1 - u;
    let px = inv * inv * x1 + 2 * inv * u * cx + u * u * x2;
    let py = inv * inv * y1 + 2 * inv * u * cy + u * u * y2;
    // Natural hand-bent automotive wire micro-wave (tapers smoothly to 0 at clamped ends)
    const env = Math.sin(u * Math.PI);
    const wave = (Math.sin(u * Math.PI * 2 + seed * 1.9) * 3.2 + Math.sin(u * Math.PI * 4 + seed * 0.7) * 1.1) * env;
    px += nx * wave;
    py += ny * wave;
    pts.push({ x: px, y: py });
  }
  return pts;
}

function distToPolyline(px, py, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSeg(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    if (d < best) best = d;
  }
  return best;
}

function polylineDist(ptsA, ptsB) {
  let best = 1e9;
  for (let i = 0; i < ptsA.length - 1; i++) {
    const a1 = ptsA[i], a2 = ptsA[i + 1];
    for (let j = 0; j < ptsB.length - 1; j++) {
      const b1 = ptsB[j], b2 = ptsB[j + 1];
      const d = segSegDistXY(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y, b2.x, b2.y);
      if (d === 0) return 0;
      if (d < best) best = d;
    }
  }
  return best;
}

export class EnginePrototype {
  constructor(G, sfx, onExit) {
    this.G = G;
    this.sfx = sfx;
    this.onExit = onExit;
    this.ui = {};
    this.reset(true);
  }

  reset(showLegend = false) {
    this.phase = showLegend ? 'legend' : 'play'; // 'legend' | 'play' | 'win_run' | 'won' | 'failed'
    this.t = 0;
    this.endT = 0;
    this.failCause = null; // 'shock' | 'alarm' | 'teeth'
    this.powerOn = true;
    this.alarmFlash = 0;
    this.shake = 0;
    this.flash = 0;
    this.chewedCount = 0;
    this.parts = [];
    this.falling = [];
    this.quip = null;
    this.highlightBlockers = new Set();
    this.highlightT = 0;
    this.jiggleId = null;
    this.jiggleT = 0;

    // Tight teeth budget: optimal path = 10z (3 stars <= 10z), budget = 12z
    const bonusTeeth = (this.G.save && this.G.save.pepa && this.G.save.pepa.upgrades && this.G.save.pepa.upgrades.enamel) ? 1 : 0;
    this.teeth = { budget: 12 + bonusTeeth, par: 10, used: 0 };

    // Target at layer 0: glowing warm insulation-wool nest buried beneath the cable pile
    this.nest = { x: 270, y: 525, r: 58 };

    // Pepa perched at top-left edge, darts to each chewed cable and finally leaps into the uncovered nest
    this.pepa = {
      x: 92, y: 146,
      tx: 92, ty: 146,
      facing: 1,
      chewingT: 0,
      busy: false,
      pendingCable: null,
      shocked: false,
    };

    // 14 slender, gently curved, crinkled automotive cables & rubber hoses (layers 1..5, ZERO steel wires!)
    const defs = [
      // --- LAYER 1 (bottom-most cables directly pinning the Golden Nest) ---
      { id: 'hose_mid_1', layer: 1, kind: 'hose', cost: 1, thick: 7, bend: -8, seed: 1, x1: 270, y1: 375, x2: 270, y2: 675,
        color: '#2fa866', dark: '#14532d', hi: '#7be3a8', label: 'Spodní chladicí hadice', badgeT: 0.15 },
      { id: 'live_goal_2', layer: 1, kind: 'live', cost: 1, thick: 6.5, bend: 10, seed: 2, x1: 145, y1: 635, x2: 395, y2: 415,
        color: '#e11d48', dark: '#7f1d1d', hi: '#fda4af', label: 'Spodní 12V kabel přes pelíšek', badgeT: 0.78 },

      // --- LAYER 2 (12V Battery disconnect + peripheral decoy) ---
      { id: 'bat_main', layer: 2, kind: 'power_main', cost: 1, thick: 7.5, bend: 8, seed: 3, x1: 95, y1: 290, x2: 360, y2: 290,
        color: '#eab308', dark: '#713f12', hi: '#fef08a', label: '12V kabel od baterky', badgeT: 0.50 },
      { id: 'decoy_low', layer: 2, kind: 'hose', cost: 2, thick: 8.5, bend: -9, seed: 4, x1: 82, y1: 645, x2: 175, y2: 785,
        color: '#4d7c66', dark: '#1f3a2e', hi: '#94c5ad', label: 'Okrajová hadice', badgeT: 0.45 },

      // --- LAYER 3 (pinning bat_main, hose_mid_1 & live_goal_1 over nest) ---
      { id: 'bundle_bat_L', layer: 3, kind: 'bundle', cost: 1, thick: 6.5, bend: -7, seed: 5, x1: 160, y1: 190, x2: 160, y2: 395,
        color: '#2563eb', dark: '#1e3a8a', hi: '#93c5fd', label: 'Levej signální svazek', badgeT: 0.76 },
      { id: 'hose_bat_R', layer: 3, kind: 'hose', cost: 1, thick: 6.5, bend: 8, seed: 6, x1: 300, y1: 195, x2: 345, y2: 435,
        color: '#0d9488', dark: '#134e4a', hi: '#5eead4', label: 'Pravá gumová hadice', badgeT: 0.68 },
      { id: 'hose_mid_2', layer: 3, kind: 'hose', cost: 1, thick: 7, bend: -8, seed: 7, x1: 112, y1: 445, x2: 428, y2: 445,
        color: '#16a34a', dark: '#052e16', hi: '#86efac', label: 'Příčná chladicí hadice', badgeT: 0.80 },
      { id: 'live_goal_1', layer: 3, kind: 'live', cost: 1, thick: 6.5, bend: 9, seed: 8, x1: 102, y1: 508, x2: 438, y2: 522,
        color: '#dc2626', dark: '#7f1d1d', hi: '#fca5a5', label: 'Živej 12V kabel nad pelíškem', badgeT: 0.78 },
      { id: 'decoy_right', layer: 3, kind: 'bundle', cost: 2, thick: 8.5, bend: -7, seed: 9, x1: 456, y1: 305, x2: 468, y2: 695,
        color: '#ea580c', dark: '#7c2d12', hi: '#fdba74', label: 'Boční svazek k čidlům', badgeT: 0.52 },

      // --- LAYER 4 (Alarm trap over nest + key battery unlocker + bottom decoy) ---
      { id: 'hose_top_bat', layer: 4, kind: 'hose', cost: 1, thick: 7, bend: -7, seed: 10, x1: 98, y1: 225, x2: 372, y2: 225,
        color: '#0284c7', dark: '#0c4a6e', hi: '#7dd3fc', label: 'Vrchní podtlaková hadice', badgeT: 0.50 },
      { id: 'alarm_top', layer: 4, kind: 'alarm', cost: 1, thick: 6.5, bend: 8, seed: 11, x1: 120, y1: 605, x2: 422, y2: 605,
        color: '#a21caf', dark: '#4a044e', hi: '#f0abfc', label: 'Drát k autoalarmu', badgeT: 0.50 },
      { id: 'decoy_top_1', layer: 4, kind: 'bundle', cost: 2, thick: 9, bend: -7, seed: 12, x1: 98, y1: 748, x2: 442, y2: 748,
        color: '#ca8a04', dark: '#713f12', hi: '#fde047', label: 'Spodní návnadovej svazek', badgeT: 0.50 },

      // --- LAYER 5 (top-most cables, FREE at start!) ---
      { id: 'hose_crown', layer: 5, kind: 'hose', cost: 1, thick: 6.5, bend: -8, seed: 13, x1: 188, y1: 398, x2: 238, y2: 538,
        color: '#65a30d', dark: '#365314', hi: '#bef264', label: 'Vrchní zelená hadice', badgeT: 0.30 },
      { id: 'decoy_top_2', layer: 5, kind: 'hose', cost: 2, thick: 8.5, bend: 9, seed: 14, x1: 398, y1: 170, x2: 468, y2: 342,
        color: '#475569', dark: '#0f172a', hi: '#cbd5e1', label: 'Rohová sací hadice', badgeT: 0.50 },
    ];

    this.cables = defs.map((d) => {
      const pts = buildCablePoints(d.x1, d.y1, d.x2, d.y2, d.bend, d.seed, 28);
      const bt = d.badgeT ?? 0.5;
      const bi = clamp(Math.round(bt * (pts.length - 1)), 2, pts.length - 3);
      const mid = pts[Math.floor(pts.length / 2)];
      return {
        ...d,
        removed: false,
        pts,
        mx: pts[bi].x,
        my: pts[bi].y,
        cx: mid.x,
        cy: mid.y,
      };
    });

    if (!showLegend) {
      this.say('Odkousávej kabely shora dolů, až odkryješ zlatej pelíšek! Nejdřív se ale prokousej k 12V baterce.', 4.6);
    }
  }

  teethLeft() { return Math.max(0, this.teeth.budget - this.teeth.used); }

  // Exact geometric blockers evaluated on the actual rendered curved polylines!
  getBlockers(c) {
    if (c.removed) return [];
    const blockers = [];
    for (const o of this.cables) {
      if (o.removed || o.id === c.id || o.layer <= c.layer) continue;
      const d = polylineDist(c.pts, o.pts);
      if (d <= Math.max(10, (c.thick + o.thick) * 0.72)) blockers.push(o);
    }
    return blockers;
  }

  isFree(c) { return !c.removed && this.getBlockers(c).length === 0; }

  nestCoverCables() {
    return this.cables.filter((c) => !c.removed && distToPolyline(this.nest.x, this.nest.y, c.pts) <= this.nest.r + c.thick * 0.5);
  }

  say(text, dur = 3.2) { this.quip = { text, t: 0, dur }; }

  emit(kind, x, y, n = 10, color = null) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 200;
      this.parts.push({
        kind, x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 70,
        r: kind === 'bolt' ? 4.2 : 2.8 + Math.random() * 4,
        t: 0,
        dur: 0.35 + Math.random() * 0.4,
        color: color || (kind === 'spark' ? (Math.random() < 0.5 ? '#ffe600' : '#7dd3fc') : kind === 'bolt' ? '#e2e8f0' : '#cbd5e1'),
      });
    }
  }

  // Pick top-most intact cable under tap point p (generous mobile hit radius)
  cableAt(p) {
    const sorted = this.cables.filter((c) => !c.removed).sort((a, b) => b.layer - a.layer);
    for (const c of sorted) {
      const d = distToPolyline(p.x, p.y, c.pts);
      if (d <= Math.max(20, c.thick + 14)) return c;
    }
    return null;
  }

  onDown(p) {
    const U = this.ui;
    if (this.phase === 'legend') {
      if (hit(U.legendGo, p) || p.y > 140) {
        this.sfx.click();
        this.phase = 'play';
        this.say('Odkousávej kabely shora dolů, až odkryješ zlatej pelíšek! Nejdřív se ale prokousej k 12V baterce.', 4.6);
      }
      return;
    }
    if (this.phase === 'won' || this.phase === 'failed') {
      if (U.endRetry && hit(U.endRetry, p)) { this.sfx.click(); this.reset(false); return; }
      if (U.endMenu && hit(U.endMenu, p)) { this.sfx.click(); this.sfx.music(null); this.onExit(); return; }
      return;
    }
    if (U.back && hit(U.back, p)) { this.sfx.click(); this.sfx.music(null); this.onExit(); return; }
    if (U.retry && hit(U.retry, p)) { this.sfx.click(); this.reset(false); return; }
    if (U.info && hit(U.info, p)) { this.sfx.click(); this.phase = 'legend'; return; }
    if (U.mute && hit(U.mute, p)) {
      this.G.save.muted = !this.G.save.muted;
      this.sfx.setMuted(this.G.save.muted);
      try { localStorage.setItem('sycak_save_v1', JSON.stringify(this.G.save)); } catch (_) {}
      return;
    }
    if (this.phase !== 'play' || this.pepa.busy) return;
    const c = this.cableAt(p);
    if (c) this.tryBiteCable(c);
  }

  onMove() {}
  onUp() {}

  tryBiteCable(c) {
    if (this.phase !== 'play' || c.removed || this.pepa.busy) return false;
    const blockers = this.getBlockers(c);
    if (blockers.length > 0) {
      this.sfx.clink ? this.sfx.clink() : this.sfx.click();
      this.jiggleId = c.id;
      this.jiggleT = 0.35;
      this.highlightBlockers = new Set(blockers.map((b) => b.id));
      this.highlightT = 0.85;
      this.say('Tenhle drží shora jiný kabely, nejdřív odkousej vršek!', 2.8);
      return false;
    }
    if (this.teethLeft() < c.cost) {
      this.sfx.click();
      this.say('Na tenhle kabel už nemáš zuby! Zbývá jen ' + this.teethLeft() + 'z.', 2.6);
      this._triggerFail('teeth');
      return false;
    }
    this.pepa.tx = clamp(c.cx, 76, W - 76);
    this.pepa.ty = clamp(c.cy, 150, H - 110);
    this.pepa.facing = this.pepa.tx >= this.pepa.x ? 1 : -1;
    this.pepa.busy = true;
    this.pepa.pendingCable = c;
    this.pepa.chewingT = 0;
    return true;
  }

  _executeBite(c) {
    if (c.kind === 'alarm' && this.powerOn) {
      this.teeth.used += c.cost;
      this.alarmFlash = 1;
      this.shake = 0.7;
      this.sfx.spark();
      this.emit('spark', c.cx, c.cy, 24, '#e879f9');
      this.say('TÚ-TÚ-TÚ! Kousl jsi do živýho autoalarmu! Nejdřív zhasni 12V baterku!', 3.8);
      this.sfx.music('fail');
      this._triggerFail('alarm');
      return;
    }

    if (c.kind === 'live' && this.powerOn) {
      this.teeth.used += c.cost;
      this.pepa.shocked = true;
      this.shake = 0.75;
      this.flash = 0.4;
      this.sfx.spark();
      this.emit('spark', c.cx, c.cy, 30);
      this.say('Au! Nejdřív zhasni tu 12V baterku, než budeš chroupat červený dráty!', 3.8);
      this.sfx.music('fail');
      this._triggerFail('shock');
      return;
    }

    c.removed = true;
    this.chewedCount++;
    this.teeth.used += c.cost;

    this.sfx.crunch(c.cost >= 2, false);
    this.emit('insul', c.cx, c.cy, 12, c.color);
    // Screws & bracket sparks fly off both ends!
    this.emit('bolt', c.x1, c.y1, 5, '#f2c14e');
    this.emit('bolt', c.x2, c.y2, 5, '#f2c14e');
    this.shake = Math.max(this.shake, 0.22);

    this.falling.push({
      ...c,
      x: 0, y: 0,
      vx: (Math.random() - 0.5) * 90,
      vy: -115 - Math.random() * 60,
      rot: 0,
      vrot: (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.4),
    });

    if (c.kind === 'power_main') {
      this.powerOn = false;
      this.sfx.spark();
      this.flash = 0.26;
      this.emit('spark', c.cx, c.cy, 22);
      this.say('12V baterka vypnutá! Červený kabely i autoalarm zhasly, teď je můžeš v klidu shodit!', 4.0);
    }

    if (this.nestCoverCables().length === 0) {
      this.phase = 'win_run';
      this.pepa.tx = this.nest.x;
      this.pepa.ty = this.nest.y;
      this.pepa.facing = this.pepa.tx >= this.pepa.x ? 1 : -1;
      this.pepa.busy = true;
      this.say('Pelíšek je volnej! Pán zítra nenastartuje a Pepa má luxusní pelech!', 3.4);
      return;
    }

    const minFreeCost = this.cables
      .filter((k) => !k.removed && this.isFree(k))
      .reduce((m, k) => Math.min(m, k.cost), 99);
    const minNeededToUncover = this.nestCoverCables().length + (this.powerOn ? 1 : 0);
    if (this.teethLeft() < minFreeCost || this.teethLeft() < minNeededToUncover) {
      this.say('Došly zuby! Zbytečný kabely ti sežraly rozpočet, na pelíšek už nezbylo.', 3.6);
      this.sfx.music('fail');
      this._triggerFail('teeth');
    }
  }

  _triggerFail(cause) {
    this.phase = 'failed';
    this.failCause = cause;
    this.endT = 0;
    this.sfx.failSting();
    setTimeout(() => this.sfx.vox('fail'), 350);
  }

  _computeStars() {
    if (this.teeth.used <= this.teeth.par) return 3;
    if (this.teeth.used <= this.teeth.budget) return 2;
    return 1;
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.quip) { this.quip.t += dt; if (this.quip.t > this.quip.dur) this.quip = null; }
    if (this.highlightT > 0) { this.highlightT -= dt; if (this.highlightT <= 0) this.highlightBlockers.clear(); }
    if (this.jiggleT > 0) { this.jiggleT -= dt; if (this.jiggleT <= 0) this.jiggleId = null; }

    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.vy += 1350 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.rot += f.vrot * dt;
      if (f.cy + f.y > H + 180) this.falling.splice(i, 1);
    }

    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.t += dt;
      if (p.t >= p.dur) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 460 * dt;
    }

    if (this.pepa.busy) {
      const dx = this.pepa.tx - this.pepa.x, dy = this.pepa.ty - this.pepa.y;
      const d = Math.hypot(dx, dy);
      const speed = 640;
      if (d > 8) {
        const step = Math.min(d, speed * dt);
        this.pepa.x += (dx / d) * step;
        this.pepa.y += (dy / d) * step;
      } else {
        this.pepa.x = this.pepa.tx;
        this.pepa.y = this.pepa.ty;
        if (this.phase === 'win_run') {
          this.pepa.busy = false;
          this.phase = 'won';
          this.endT = 0;
          this.sfx.music(null);
          this.sfx.winSting();
          const st = this._computeStars();
          setTimeout(() => this.sfx.vox('win', { stars: st }), 320);
        } else if (this.pepa.pendingCable) {
          if (this.pepa.chewingT <= 0) this.pepa.chewingT = 0.14;
          else {
            this.pepa.chewingT -= dt;
            if (this.pepa.chewingT <= 0) {
              const c = this.pepa.pendingCable;
              this.pepa.pendingCable = null;
              this.pepa.busy = false;
              this._executeBite(c);
            }
          }
        } else {
          this.pepa.busy = false;
        }
      }
    }

    if (this.phase === 'won' || this.phase === 'failed') this.endT += dt;
  }

  // ---------- RENDER ----------
  draw(ctx) {
    const I = this.G.A.imgs;
    ctx.save();
    if (this.shake > 0) ctx.translate((Math.random() - 0.5) * 14 * this.shake, (Math.random() - 0.5) * 14 * this.shake);

    if (I.engine_bg) ctx.drawImage(I.engine_bg, 0, 0, W, H);
    else { ctx.fillStyle = '#12151a'; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = 'rgba(6,8,12,0.5)';
    ctx.fillRect(0, 0, W, H);

    // Metallic bolted engine bay recess frame
    ctx.save();
    ctx.fillStyle = 'rgba(14,17,24,0.38)';
    rr(ctx, 44, 118, W - 88, 704, 26); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.28)'; ctx.lineWidth = 2.5;
    rr(ctx, 44, 118, W - 88, 704, 26); ctx.stroke();
    ctx.fillStyle = '#64748b';
    for (const [bx, by] of [[62, 136], [W - 62, 136], [62, 804], [W - 62, 804]]) {
      ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.restore();

    // LAYER 0: Golden Warm Nest
    this._drawNestTarget(ctx);

    // Intact cables strictly from Layer 1 -> Layer 5 with deep 3D shadows & metal mounting tabs
    const sorted = this.cables.filter((c) => !c.removed).sort((a, b) => a.layer - b.layer);
    for (const c of sorted) this._drawCable(ctx, c, false);

    // Falling detached cables
    for (const f of this.falling) {
      ctx.save();
      ctx.translate(f.cx + f.x, f.cy + f.y);
      ctx.rotate(f.rot);
      ctx.translate(-f.cx, -f.cy);
      this._drawCable(ctx, f, true);
      ctx.restore();
    }

    this._drawPepa(ctx);
    this._drawParticles(ctx);

    if (this.alarmFlash > 0) {
      const a = 0.22 + Math.sin(this.t * 22) * 0.14;
      ctx.fillStyle = 'rgba(255,30,60,' + a + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (this.flash > 0) {
      ctx.fillStyle = 'rgba(255,248,180,' + (this.flash * 0.72) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();

    this._drawHUD(ctx);
    if (this.quip && this.phase === 'play') this._drawQuip(ctx);
    if (this.phase === 'legend') this._drawLegend(ctx);
    else if (this.phase === 'won' || this.phase === 'failed') this._drawEndModal(ctx);
  }

  _drawNestTarget(ctx) {
    const n = this.nest;
    const coverCnt = this.nestCoverCables().length;
    ctx.save();
    ctx.translate(n.x, n.y);
    const pulse = 1 + Math.sin(this.t * 3.2) * 0.06;
    const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, (n.r + 36) * pulse);
    glow.addColorStop(0, coverCnt === 0 ? 'rgba(255,230,90,0.78)' : 'rgba(255,195,60,0.48)');
    glow.addColorStop(0.6, 'rgba(255,140,20,0.16)');
    glow.addColorStop(1, 'rgba(255,120,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, (n.r + 36) * pulse, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.sin(this.t * 1.4 + i) * 0.03;
      ctx.fillStyle = i % 2 ? '#f2c14e' : '#c98a2c';
      ctx.beginPath(); ctx.arc(Math.cos(a) * 34, Math.sin(a) * 28, 22, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#4a2610';
    ctx.beginPath(); ctx.ellipse(0, 2, 30, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(0, 0, n.r - 4, n.r - 12, 0, 0, Math.PI * 2); ctx.stroke();
    comicText(ctx, '★ ZLATÝ PELÍŠEK ★', 0, n.r + 18, 15, NEON_Y, INK, { lw: 4 });
    ctx.font = '800 11px ' + FONT_B; ctx.fillStyle = coverCnt === 0 ? '#4ade80' : '#fde68a'; ctx.textAlign = 'center';
    ctx.fillText(coverCnt === 0 ? 'ODKRYTO!' : 'Překrývá ho ještě ' + coverCnt + ' kabelů', 0, n.r + 34);
    ctx.restore();
  }

  _tracePts(ctx, pts, ox = 0, oy = 0) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x + ox, pts[0].y + oy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + ox, pts[i].y + oy);
  }

  // Draw realistic bolted metal P-clamp / mounting tab ("přidělávací pacička se šroubkem")
  _drawMountingTab(ctx, x, y, ang, thick, free, isFalling) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    // 1) Protruding sleek metal mounting tab (ouško / pacička)
    const tabLen = 13, tabW = 9.5;
    const tg = ctx.createLinearGradient(0, -tabW / 2, 0, tabW / 2);
    tg.addColorStop(0, '#cbd5e1'); tg.addColorStop(0.5, '#64748b'); tg.addColorStop(1, '#334155');
    ctx.fillStyle = tg;
    rr(ctx, -2, -tabW / 2, tabLen + 3, tabW, 4.5); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();

    // 2) Crisp Phillips screw head (+) seated in the tab's eye
    if (!isFalling) {
      const sx = tabLen - 3.5, sy = 0;
      const sg = ctx.createRadialGradient(sx - 1.2, sy - 1.2, 0.6, sx, sy, 4.4);
      if (free) {
        sg.addColorStop(0, '#fef08a'); sg.addColorStop(0.55, '#eab308'); sg.addColorStop(1, '#854d0e');
      } else {
        sg.addColorStop(0, '#f1f5f9'); sg.addColorStop(0.55, '#94a3b8'); sg.addColorStop(1, '#334155');
      }
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sx, sy, 4.3, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.strokeStyle = 'rgba(15,23,42,0.88)'; ctx.lineWidth = 1.25; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 2.2, sy); ctx.lineTo(sx + 2.2, sy);
      ctx.moveTo(sx, sy - 2.2); ctx.lineTo(sx, sy + 2.2);
      ctx.stroke();
    }

    // 3) Metal U-strap / crimp collar wrapping tightly around the thin wire end
    const colH = thick + 4.5, colW = 6;
    const cg = ctx.createLinearGradient(-colW, -colH / 2, -colW, colH / 2);
    cg.addColorStop(0, '#e2e8f0'); cg.addColorStop(0.45, '#94a3b8'); cg.addColorStop(1, '#334155');
    ctx.fillStyle = cg;
    rr(ctx, -colW - 1, -colH / 2, colW, colH, 2); ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();

    // 4) Small black heat-shrink tubing sleeve right next to the crimp collar
    ctx.fillStyle = '#18181b';
    rr(ctx, -colW - 7.5, -(thick + 1) / 2, 7, thick + 1, 1.2); ctx.fill();

    ctx.restore();
  }

  _drawCable(ctx, c, isFalling) {
    const free = !isFalling && this.isFree(c);
    const isBlockerFlash = !isFalling && this.highlightBlockers.has(c.id);
    const isJiggle = !isFalling && this.jiggleId === c.id;
    const isLiveActive = c.kind === 'live' && this.powerOn;
    const isAlarmActive = c.kind === 'alarm' && this.powerOn;

    const jx = isJiggle ? Math.sin(this.t * 58) * 4.5 : 0;
    const jy = isJiggle ? Math.cos(this.t * 58) * 2.5 : 0;
    const pts = c.pts;

    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // 1) Deep layered drop-shadow cast onto lower layers
    if (!isFalling) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 9 + c.layer * 3.0;
      ctx.shadowOffsetX = 3 + c.layer * 1.0;
      ctx.shadowOffsetY = 5 + c.layer * 2.2;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = c.thick + 2.5;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
      ctx.restore();
    }

    // 2) Subtle glow on FREE top cables or bright yellow flash on blocking upper cables
    if (isBlockerFlash) {
      ctx.strokeStyle = 'rgba(255,230,0,0.88)';
      ctx.lineWidth = c.thick + 11;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
    } else if (free && this.phase === 'play') {
      const p = 0.22 + 0.12 * Math.sin(this.t * 5 + c.layer);
      ctx.strokeStyle = isLiveActive ? 'rgba(255,65,85,' + (p + 0.16) + ')' : isAlarmActive ? 'rgba(232,121,249,' + (p + 0.16) + ')' : 'rgba(255,230,120,' + p + ')';
      ctx.lineWidth = c.thick + 7;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
    }

    // 3) Fine comic dark outline
    ctx.strokeStyle = INK;
    ctx.lineWidth = c.thick + 2.6;
    this._tracePts(ctx, pts, jx, jy); ctx.stroke();

    // 4) Smooth glossy PVC colored wire body (NO ribbed caterpillar lines!)
    let bodyCol = c.color, darkCol = c.dark, hiCol = c.hi;
    if (c.kind === 'live' && !this.powerOn) { bodyCol = '#7f3a40'; darkCol = '#3f191d'; hiCol = '#a3646a'; }
    if (c.kind === 'alarm' && !this.powerOn) { bodyCol = '#6b4c7a'; darkCol = '#362340'; hiCol = '#9a7ca8'; }

    // Darker underside edge for 3D cylindrical wire depth
    ctx.strokeStyle = darkCol;
    ctx.lineWidth = c.thick;
    this._tracePts(ctx, pts, jx, jy); ctx.stroke();

    // Vibrant smooth PVC insulation body
    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = c.thick * 0.78;
    this._tracePts(ctx, pts, jx - 0.5, jy - 0.7); ctx.stroke();

    // Crisp continuous glossy PVC specular sheen along upper edge
    ctx.strokeStyle = free ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1.2, c.thick * 0.22);
    this._tracePts(ctx, pts, jx - 1.0, jy - 1.4); ctx.stroke();

    // 7) Live 12V subtle crackling electric pulse along red wires
    if (isLiveActive && !isFalling) {
      ctx.strokeStyle = 'rgba(254,240,138,0.88)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4, 15]);
      ctx.lineDashOffset = -this.t * 72;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
      ctx.setLineDash([]);
    }

    // 8) Metal mounting brackets + Phillips screws ("přidělávací pacičky se šroubkama") at BOTH ends!
    const p0 = pts[0], p1 = pts[1];
    const pN = pts[pts.length - 1], pPrev = pts[pts.length - 2];
    const angStart = Math.atan2(p0.y - p1.y, p0.x - p1.x);
    const angEnd = Math.atan2(pN.y - pPrev.y, pN.x - pPrev.x);
    this._drawMountingTab(ctx, p0.x + jx, p0.y + jy, angStart, c.thick, free, isFalling);
    this._drawMountingTab(ctx, pN.x + jx, pN.y + jy, angEnd, c.thick, free, isFalling);

    // 9) Compact readable badge sitting neatly on the cable curve
    if (!isFalling) {
      const bx = c.mx + jx, by = c.my + jy;
      const isBat = c.kind === 'power_main';
      const bw = isBat ? 58 : 34, bh = 18;
      ctx.fillStyle = free ? 'rgba(18,12,16,0.94)' : 'rgba(18,16,22,0.82)';
      rr(ctx, bx - bw / 2, by - bh / 2, bw, bh, 7); ctx.fill();
      ctx.lineWidth = free ? 1.9 : 1.3;
      ctx.strokeStyle = isLiveActive ? '#ff4d6d' : isAlarmActive ? '#e879f9' : isBat ? NEON_Y : free ? '#f2c14e' : '#64748b';
      ctx.stroke();

      ctx.font = '800 10px ' + FONT_B; ctx.textAlign = 'center';
      const lbl = isBat ? '🔌12V·' + c.cost + 'z'
        : isLiveActive ? '⚡' + c.cost + 'z'
        : isAlarmActive ? '🔔' + c.cost + 'z'
        : c.cost + 'z';
      ctx.fillStyle = free ? '#fff7d6' : '#94a3b8';
      ctx.fillText(lbl, bx, by + 3.4);
    }

    ctx.restore();
  }

  _drawPepa(ctx) {
    const I = this.G.A.imgs;
    const p = this.pepa;
    const img = p.chewingT > 0 && I.hero_chew ? I.hero_chew : I.hero_crawl;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.shocked) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
    ctx.scale(p.facing, 1);
    if (img) {
      const ww = 76, hh = ww * img.height / img.width;
      ctx.drawImage(img, -ww / 2, -hh / 2, ww, hh);
    }
    ctx.restore();
  }

  _drawParticles(ctx) {
    ctx.save();
    for (const p of this.parts) {
      const a = 1 - p.t / p.dur;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a + 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  _drawHUD(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(14,10,16,0.92)';
    ctx.fillRect(0, 0, W, 72);
    ctx.strokeStyle = 'rgba(242,193,78,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 72); ctx.lineTo(W, 72); ctx.stroke();

    this.ui.back = { x: 12, y: 14, w: 44, h: 44 }; roundBtn(ctx, this.ui.back, 'back');
    this.ui.retry = { x: 62, y: 14, w: 44, h: 44 }; roundBtn(ctx, this.ui.retry, '');
    ctx.strokeStyle = NEON_Y; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(84, 36, 10, 0.4, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(91, 26); ctx.lineTo(95, 32); ctx.lineTo(88, 33); ctx.stroke();
    this.ui.info = { x: 112, y: 14, w: 44, h: 44 }; roundBtn(ctx, this.ui.info, '');
    comicText(ctx, 'i', 134, 37, 24, NEON_Y, INK, { lw: 3 });

    const rem = this.teethLeft();
    ctx.fillStyle = rem <= 2 ? 'rgba(90,14,26,0.95)' : 'rgba(28,20,24,0.95)';
    rr(ctx, 164, 14, 182, 44, 13); ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = rem <= 2 ? '#ff4d6d' : '#f2c14e'; ctx.stroke();
    ctx.save(); ctx.translate(186, 36); tooth(ctx, 0, 0, 0.9); ctx.restore();
    comicText(ctx, rem + '/' + this.teeth.budget, 236, 35, 22, rem <= 2 ? '#ff6b81' : '#fff', INK, { lw: 4 });
    ctx.font = '800 10.5px ' + FONT_B; ctx.fillStyle = '#f2c14e'; ctx.textAlign = 'center';
    ctx.fillText('★3 ≤ ' + this.teeth.par + 'z', 308, 40);

    ctx.fillStyle = this.powerOn ? 'rgba(96,16,28,0.95)' : 'rgba(16,66,38,0.95)';
    rr(ctx, 354, 14, 120, 44, 13); ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = this.powerOn ? '#ef4444' : '#4ade80'; ctx.stroke();
    ctx.font = '800 12px ' + FONT_B; ctx.fillStyle = this.powerOn ? '#fecaca' : '#bbf7d0'; ctx.textAlign = 'center';
    ctx.fillText(this.powerOn ? '⚡ 12V ZAP' : '✓ 12V VYP', 414, 41);

    this.ui.mute = { x: W - 56, y: 14, w: 44, h: 44 }; roundBtn(ctx, this.ui.mute, 'sound', !this.G.save.muted);
    ctx.restore();
  }

  _drawQuip(ctx) {
    const q = this.quip;
    ctx.save();
    ctx.font = '800 14px ' + FONT_B;
    const lines = wrap(ctx, q.text, W - 76);
    const bh = 22 + lines.length * 19;
    const y = H - bh - 18;
    ctx.fillStyle = 'rgba(16,10,18,0.94)'; rr(ctx, 22, y, W - 44, bh, 14); ctx.fill();
    ctx.strokeStyle = NEON_Y; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = NEON_Y; ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, W / 2, y + 23 + i * 19));
    ctx.restore();
  }

  _drawLegend(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,4,10,0.8)'; ctx.fillRect(0, 0, W, H);
    const px = 28, py = 148, pw = W - 56, ph = 610;
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    comicText(ctx, 'VRSTVENÉ KABELY', W / 2, py + 44, 32, NEON_Y, INK, { shadow: NEON_M, lw: 6 });

    const items = [
      ['📦 Odkousávej shora dolů', 'Kabel pod jiným kabelem nepovolí. Sleduj stíny a uvolňuj vrstvy postupně.'],
      ['🔌 12V baterka (schovaná pod vrstvou)', 'Až se k ní prokoušeš a odpojíš ji, zhasne proud v celým motoru.'],
      ['⚡ Červený kabely pod proudem', 'Dokud jede 12V baterka, dostaneš ránu! Bez proudu jdou v klidu shodit.'],
      ['🔔 Fialovej autoalarm', 'Pod proudem spustí houkačku. Počkej na vypnutí baterky!'],
      ['🦷 Těsnej rozpočet ZUBŮ', 'Máš 12 zubů (3★ za max 10). Zbytečný okrajový kabely nech ležet!'],
    ];
    let y = py + 92;
    for (const [hdr, desc] of items) {
      ctx.font = '800 15px ' + FONT_B; ctx.fillStyle = '#5c1824'; ctx.textAlign = 'left';
      ctx.fillText(hdr, px + 24, y);
      ctx.font = '700 13.5px ' + FONT_B; ctx.fillStyle = '#1e140e';
      const ls = wrap(ctx, desc, pw - 48);
      ls.forEach((l, i) => ctx.fillText(l, px + 24, y + 19 + i * 17));
      y += 28 + ls.length * 17 + 10;
    }

    this.ui.legendGo = { x: px + 44, y: py + ph - 76, w: pw - 88, h: 56 };
    button(ctx, this.ui.legendGo, 'JDU ODKOUSÁVAT!', { size: 25, pulse: true });
    ctx.restore();
  }

  _drawEndModal(ctx) {
    const won = this.phase === 'won';
    const stars = won ? this._computeStars() : 0;
    ctx.save();
    ctx.fillStyle = 'rgba(6,2,12,0.74)'; ctx.fillRect(0, 0, W, H);
    const px = 36, py = 256, pw = W - 72, ph = won ? 414 : 360;
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();

    comicText(ctx, won ? 'PELÍŠEK JE VOLNEJ!' : 'PRŮŠVIH V MOTORU!', W / 2, py + 44, 33, won ? NEON_Y : '#ff4d6d', INK, { shadow: won ? NEON_M : '#000', lw: 7 });

    if (won) {
      for (let i = 0; i < 3; i++) star(ctx, W / 2 - 64 + i * 64, py + 104, 24, i < stars);
    }

    const failMsg = {
      shock: 'Au! Nejdřív zhasni tu 12V baterku, než budeš chroupat červený dráty!',
      alarm: 'TÚ-TÚ-TÚ! Přeštípl jsi živej autoalarm a domácí už běží s koštětem!',
      teeth: 'Došly zuby! Zbytečný kabely na okraji ti vyžraly rozpočet dřív, než jsi odkryl pelíšek.',
    }[this.failCause] || 'Tenhle pokus nevyšel.';

    const winMsg = stars === 3
      ? 'Čistá práce bez jedinýho zbytečnýho kousnutí! Domácí zítra fakt nikam nejede.'
      : 'Pelíšek je tvůj! Pár zubů padlo na zbytečný dráty, ale Pepa už spokojeně chrápe.';

    ctx.font = '800 15.5px ' + FONT_B; ctx.fillStyle = '#1e140e'; ctx.textAlign = 'center';
    wrap(ctx, '„' + (won ? winMsg : failMsg) + '“', pw - 44).forEach((l, i) => ctx.fillText(l, W / 2, py + (won ? 166 : 108) + i * 22));

    if (won) {
      ctx.font = '700 14px ' + FONT_B; ctx.fillStyle = '#5c1824';
      ctx.fillText('Spotřeba zubů: ' + this.teeth.used + ' / ' + this.teeth.budget + ' · Limit na 3★: ' + this.teeth.par, W / 2, py + 244);
    }

    const yb = py + ph - 128;
    this.ui.endRetry = { x: px + 28, y: yb, w: pw - 56, h: 52 };
    button(ctx, this.ui.endRetry, won ? 'HRÁT ZNOVA' : 'ZKUSIT ZNOVA', { size: 23, pulse: !won });
    this.ui.endMenu = { x: W / 2 - 90, y: yb + 64, w: 180, h: 46 };
    button(ctx, this.ui.endMenu, t('ui.menu'), { size: 21, alt: true });
    ctx.restore();
  }

  snapshot() {
    return {
      phase: this.phase,
      failCause: this.failCause,
      powerOn: this.powerOn,
      chewedCount: this.chewedCount,
      teeth: { ...this.teeth, left: this.teethLeft() },
      stars: this.phase === 'won' ? this._computeStars() : 0,
      nestCoverCount: this.nestCoverCables().length,
      quip: this.quip ? this.quip.text : null,
      cables: this.cables.map((c) => ({
        id: c.id,
        layer: c.layer,
        kind: c.kind,
        cost: c.cost,
        removed: c.removed,
        free: this.isFree(c),
        blockers: this.getBlockers(c).map((b) => b.id),
        x: Math.round(c.mx),
        y: Math.round(c.my),
      })),
    };
  }
}
