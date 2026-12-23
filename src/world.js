// Pure simulation: grid of materials, cellular water, boulders, hero movement + chewing, goals.
// No drawing here; the renderer reads world.carves / world.events.
import { CELL, COLS, ROWS, W, H, HUD_H, cx } from './const.js?v=20261223a';

const FOLLOW_GAIN = 16;     // 1/s: speed = distance-to-target * gain (capped at chew speed)
const FOLLOW_DEADZONE = 3.5; // px: closer than this = standing at the target
export class World {
  constructor(level, cat, bonuses = {}) {
    this.level = level; this.cat = cat;
    this.mats = cat.materials; this.mi = {};
    this.mats.forEach((m, i) => (this.mi[m.id] = i));
    this.grid = new Uint8Array(COLS * ROWS);
    this.water = new Float32Array(COLS * ROWS);
    this.yolk = new Float32Array(COLS * ROWS);
    this.hasYolk = false; this.yolkFill = 0;
    this.elec = new Uint8Array(COLS * ROWS);
    this.layout = level.layout || 'garden_header';
    this.topRow = level.topRow != null ? level.topRow : (this.layout === 'fullscreen' ? Math.ceil(HUD_H / CELL) : 0);
    this.surfaceRow = level.surfaceRow != null ? level.surfaceRow : (this.layout === 'fullscreen' ? this.topRow : Math.round(ROWS * (level.skyFraction != null ? level.skyFraction : 0.35)));
    this.topBoundY = this.layout === 'fullscreen' ? (this.topRow * CELL + cat.hero.radius) : Math.max(HUD_H + 8, (this.surfaceRow - 2) * CELL);
    this.teethUnit = (cat.hero && cat.hero.teethUnit) || 25;
    this.events = []; this.carves = []; this.time = 0; this.tick = 0; this.status = 'play'; this.failCause = null;
    this.build();
    for (const r of level.initialWater || []) { const [wx, wy, ww, wh, amt] = r; for (let j = wy; j < wy + wh; j++) for (let i = wx; i < wx + ww; i++) if (this.inb(i, j) && this.isOpenIdx(j * COLS + i)) { this.water[j * COLS + i] = amt != null ? amt : 0.95; this.hasWater = true; } }
    const hc = cat.hero;
    this.hero = { x: cx(level.hero.x), y: cx(level.hero.y), r: hc.radius, chewR: hc.chewRadius, path: [], steering: false, dir: 1, ang: 0, vx: 0, vy: 0,
      moving: false, chewing: false, blockedT: 0, effects: {}, immune: 0, inv: {}, wetT: 0, alive: true, chewHard: 0 };
    this.entities = (level.entities || []).map((e) => {
      const def = cat.entities[e.type] || {};
      return Object.assign({}, e, { def, x: cx(e.x), y: cx(e.y), r: def.radius || 12, state: e.type === 'boulder' ? 'rest' : 'idle', vy: 0, t: 0, done: false });
    });
    const g = level.goals || {};
    this.goals = {};
    for (const k of Object.keys(g)) this.goals[k] = { need: g[k], have: 0 };
    const bonusTeeth = bonuses && bonuses.enamel ? 1 : 0;
    this.toothCostMult = bonuses && bonuses.fangs ? 0.9 : 1.0;
    this.teeth = { budget: ((level.teeth && level.teeth.budget) || 999) + bonusTeeth, par: (level.teeth && level.teeth.par) || 999, used: 0 };
  }
  // ---------- grid ----------
  idx(i, j) { return j * COLS + i; }
  inb(i, j) { return i >= 0 && j >= 0 && i < COLS && j < ROWS; }
  mat(i, j) { return this.inb(i, j) ? this.mats[this.grid[j * COLS + i]] : this.mats[this.mi.bedrock]; }
  matAt(x, y) { return this.mat(Math.floor(x / CELL), Math.floor(y / CELL)); }
  isOpenIdx(k) { return !!this.mats[this.grid[k]].open; }
  set(i, j, id) { if (this.inb(i, j)) this.grid[j * COLS + i] = this.mi[id]; }
  build() {
    const L = this.level, air = this.mi.air, bed = this.mi.bedrock, fill = this.mi[L.fill || 'soil'];
    const isFull = this.layout === 'fullscreen';
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      if (isFull) this.grid[j * COLS + i] = j < this.topRow ? (L.theme === 'henhouse' ? air : bed) : fill;
      else this.grid[j * COLS + i] = j < this.surfaceRow ? air : fill;
    }
    for (const s of L.terrain || []) this.applyShape(s);
  }
  applyShape(s) {
    const id = s.m;
    const each = (fn) => { for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (fn(i, j)) this.set(i, j, id); };
    const rough = s.rough || 0, sd = (s.seed || 0) + 1.7;
    const nz = (a) => Math.sin(a * 3 + sd) * 0.5 + Math.sin(a * 5 + sd * 2.3) * 0.3 + Math.sin(a * 9 + sd * 4.1) * 0.2; // -1..1
    if (s.rect) { const [x, y, w, h] = s.rect;
      each((i, j) => { if (i < x || i >= x + w) return false; const up = rough ? Math.round(Math.abs(nz(i * 0.37)) * rough * 2) : 0, dn = rough ? Math.round(Math.abs(nz(i * 0.41 + 7)) * rough * 2) : 0; return j >= y - up && j < y + h + dn; }); }
    else if (s.circle) { const [x, y, r] = s.circle; each((i, j) => { const k = 1 + rough * nz(Math.atan2(j - y, i - x)); return (i - x) ** 2 + (j - y) ** 2 <= (r * k) ** 2; }); }
    else if (s.blob) { const [x, y, rx, ry] = s.blob; each((i, j) => { const k = 1 + rough * nz(Math.atan2(j - y, i - x)); return ((i - x) / rx) ** 2 + ((j - y) / ry) ** 2 <= k * k; }); }
    else if (s.line) {
      const [x1, y1, x2, y2, th] = s.line; const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
      for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n;
        for (let dj = -th + 1; dj < th; dj++) for (let di = -th + 1; di < th; di++) this.set(Math.round(x + di), Math.round(y + dj), id); }
    }
  }
  emit(name, data) { this.events.push(Object.assign({ name }, data || {})); }
  teethLeft() { return this.teeth.budget - this.teeth.used; }
  effect(k) { return this.hero.effects[k] > 0; }
  canChew(m) { if (m.open) return false; if (this.effect('frenzy')) return m.frenzyChewable !== false && (m.chewable || m.frenzyChewable); return !!m.chewable; }
  passable(m) { if (m.open) return true; return !!(m.passableWith && this.effect(m.passableWith)); }
  goalsComplete() { return Object.values(this.goals).every((g) => g.have >= g.need); }
  // ---------- step ----------
  step(dt) {
    if (this.status !== 'play') { this.stepBoulders(dt); return; }
    this.time += dt; this.tick++;
    this.stepEffects(dt);
    this.stepHero(dt);
    this.stepBoulders(dt);
    this.stepEntities(dt);
    this.stepWater(); if (this.hasWater) this.stepWater();
    this.stepYolk(); if (this.hasYolk) { this.stepYolk(); this.stepYolk(); }
    for (const e of this.entities) if (e.type === 'pin' && e.done && (e.pullAnim || 0) < 1) e.pullAnim = Math.min(1, (e.pullAnim || 0) + dt * 5.5);
    if (this.tick % 6 === 0) this.stepElectric();
    if (this.tick % 4 === 0 && this.hasWater && this.mi.hot_pipe != null) this.stepSteam();
    this.stepHazards(dt);
  }
  stepEffects(dt) {
    const h = this.hero;
    for (const k of Object.keys(h.effects)) {
      h.effects[k] -= dt;
      if (h.effects[k] <= 0) {
        delete h.effects[k]; this.emit('effectEnd', { id: k });
        if (k === 'frenzy') { const b = this.cat.boosters.paintcan; h.effects.comedown = b.comedown; h.immune = 0; this.emit('comedown'); }
      }
    }
    const slick = this.cat.boosters.vd41;
    h.r = this.effect('vd41') ? slick.heroRadius : this.cat.hero.radius;
  }
  speedMul() {
    const B = this.cat.boosters; let m = 1;
    if (this.effect('coffee')) m *= B.coffee.speedMul;
    if (this.effect('frenzy')) m *= B.paintcan.speedMul;
    if (this.effect('comedown')) m *= B.paintcan.comedownMul;
    if (this.heroWater() > 0.5) m *= 0.6;
    return m;
  }
  stepHero(dt) {
    const h = this.hero; h.chewing = false; h.moving = false;
    if (!h.alive) return;
    let guard = 0;
    // Steering target reached: stop cleanly (small deadzone so finger jitter doesn't make him twitch).
    const arrive = 3; // reach each waypoint exactly, no overshoot
    while (!h.follow && h.path.length && guard++ < 4) {
      const tg = h.path[0]; if (Math.hypot(tg.x - h.x, tg.y - h.y) < arrive) h.path.shift(); else break;
    }
    if (h.follow && h.path.length && Math.hypot(h.path[0].x - h.x, h.path[0].y - h.y) <= FOLLOW_DEADZONE) { h.blockedT = 0; return; }
    this.skipUnreachableLead(h);
    this.separateFromObstacles(h);
    if (!h.path.length) { h.blockedT = 0; return; }
    const tg = h.path[0]; const dx = tg.x - h.x, dy = tg.y - h.y, d = Math.hypot(dx, dy);
    const ux = dx / d, uy = dy / d; const mul = this.speedMul(); const base = this.cat.hero.speed * mul;
    // probe hardness ahead
    const probe = this.scan(h.x + ux * 6, h.y + uy * 6, false);
    const hard = probe.chew.length ? Math.max(1, probe.maxHard) : 1;
    const maxSpeed = base / hard; // normal chew speed (hard roots stay slower)
    let speed = maxSpeed;
    if (h.follow) {
      // Real-time follow: proportional speed. Target close (slow finger) -> slow; far (fast finger) -> up to max.
      // No momentum: the step never exceeds the distance to the target, so a paused finger = immediate stop.
      speed = Math.min(maxSpeed, Math.max(0, d - FOLLOW_DEADZONE) * FOLLOW_GAIN);
    }
    const stepLen = Math.min(d, speed * dt);
    let res = this.tryMove(h.x + ux * stepLen, h.y + uy * stepLen);
    if (!res.ok) {
      // Grazing contact with stone / boulder: glide along the obstacle edge (tangent of the contact normal)
      // instead of snagging on pixel corners. Only slides that still make headway toward the waypoint count.
      const n = this.blockNormal(res.block);
      const slides = [];
      if (n) {
        const tx = -n.y, ty = n.x;
        const dot = ux * tx + uy * ty;
        const s1 = dot >= 0 ? 1 : -1;
        slides.push([tx * s1, ty * s1], [-tx * s1, -ty * s1]);
      }
      slides.push([ux, 0], [0, uy], [ux * 0.4 - uy * 0.9, uy * 0.4 + ux * 0.9], [ux * 0.4 + uy * 0.9, uy * 0.4 - ux * 0.9]);
      if (h.follow) {
        // Real-time follow: also try finer angles around the target direction so he never snags on a corner.
        for (const a of [0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]) {
          const c = Math.cos(a), sn = Math.sin(a);
          slides.push([ux * c - uy * sn, ux * sn + uy * c]);
        }
      }
      for (const [ax, ay] of slides) {
        const l = Math.hypot(ax, ay); if (l < 0.25) continue;
        const sx = ax / l, sy = ay / l;
        if (sx * ux + sy * uy < 0.12) continue; // never slide backwards / away from the route
        const r2 = this.tryMove(h.x + sx * stepLen * 0.85, h.y + sy * stepLen * 0.85);
        if (r2.ok) { res = r2; break; }
      }
    }
    if (!res.ok) {
      // Genuinely stuck: grunt once and drop the WHOLE remaining route, so he stops right here.
      // The player then draws a new route (a drag still in progress stops adding points until it ends).
      h.blockedT += dt;
      if (h.follow) {
        // Finger still down and pushing into stone/boulder: grunt once in a while (cooldown), keep the drag alive.
        if (h.blockedT > 0.22) {
          h.blockedT = 0;
          if (this.time - (h.lastGruntT == null ? -99 : h.lastGruntT) > 1.4) {
            h.lastGruntT = this.time;
            this.emit('blocked', { mat: res.block }); if (res.block) this.emit('blocked_' + res.block);
          }
        }
      } else if (h.blockedT > 0.22 && h.drawing) {
        // Finger still down: never throw away the stroke being drawn (its later points may lead away from
        // the obstacle). Just drop a leading waypoint he cannot reach, if a later one is reachable.
        if (h.path.length > 1) {
          const before = h.path.length; this.skipUnreachableLead(h, true);
          if (h.path.length !== before) h.blockedT = 0;
        }
      } else if (h.blockedT > 0.22) {
        h.path = []; h.blockedT = 0; h.routeStopped = true;
        this.emit('blocked', { mat: res.block }); if (res.block) this.emit('blocked_' + res.block);
      }
      return;
    }
    h.blockedT = 0;
  }
  // Touch draws the route 46 px above the finger, so a drag that starts on Syčák begins with waypoint(s)
  // ABOVE him - which can be inside a boulder/stone right over his head. If a leading waypoint lies inside
  // an unchewable obstacle (or inside his arrival radius but blocked) while a later waypoint is reachable,
  // drop the leading ones so he heads for the part of the route he can actually reach (e.g. the escape drag).
  pointInObstacle(x, y) {
    const h = this.hero;
    for (const b of this.entities) if (b.def.solid && !b.done && Math.hypot(b.x - x, b.y - y) < b.r + h.r) return true;
    const m = this.matAt(x, y);
    if (!m.open && !this.canChew(m) && !this.passable(m)) return true;
    return false;
  }
  skipUnreachableLead(h, force = false) {
    let guard = 0;
    while (h.path.length > 1 && guard++ < 12) {
      const p0 = h.path[0];
      // force: he is stuck against an obstacle heading for p0, so treat p0 as unreachable too
      const inside = force || this.pointInObstacle(p0.x, p0.y);
      // a leading point above/behind that is inside an obstacle: skip it if any later point is outside obstacles
      if (!inside) break;
      let laterFree = -1;
      for (let k = 1; k < h.path.length; k++) if (!this.pointInObstacle(h.path[k].x, h.path[k].y)) { laterFree = k; break; }
      if (laterFree < 0) break;
      h.path.shift();
    }
  }
  // Tiny overlaps (a resting boulder settling against him, pixel corners of stone) are gently pushed out,
  // so he never sits embedded in an obstacle. Deep overlap with a boulder is left alone (squash rules).
  separateFromObstacles(h) {
    for (const b of this.entities) if (b.def.solid && !b.done && b.state !== 'fall') {
      const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy), min = b.r + h.r - 1;
      if (d < min && d > min - 4 && d > 0.001) {
        const nx = h.x + dx / d * (min - d), ny = h.y + dy / d * (min - d);
        if (!this.scan(nx, ny, false).block) { h.x = nx; h.y = ny; }
      }
    }
  }
  // Outward normal from the nearest unchewable obstacle (stone, bedrock, boulder...) touching the hero.
  blockNormal(block) {
    const h = this.hero; let nx = 0, ny = 0, found = false;
    const R = h.r + 9, rr = Math.ceil(R / CELL) + 1;
    const ci = Math.floor(h.x / CELL), cj = Math.floor(h.y / CELL);
    for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) {
      if (!this.inb(i, j)) continue;
      const m = this.mat(i, j);
      if (m.open || this.canChew(m) || this.passable(m)) continue;
      const dx = cx(i) - h.x, dy = cx(j) - h.y, d = Math.hypot(dx, dy);
      if (d > R || d < 0.001) continue;
      const wgt = 1 / (d * d); nx -= dx * wgt; ny -= dy * wgt; found = true;
    }
    for (const b of this.entities) if (b.def.solid && !b.done) {
      const dx = b.x - h.x, dy = b.y - h.y, d = Math.hypot(dx, dy);
      if (d < b.r + h.r + 6 && d > 0.001) { const wgt = 2 / (d * d); nx -= dx * wgt; ny -= dy * wgt; found = true; }
    }
    const l = Math.hypot(nx, ny);
    return found && l > 1e-6 ? { x: nx / l, y: ny / l } : null;
  }
  // collect cells around (x,y): which would be chewed / which block
  scan(x, y, forMove) {
    const h = this.hero, R = h.chewR, rr = Math.ceil((R + 8) / CELL) + 1;
    const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL);
    const out = { chew: [], maxHard: 0, cost: 0, block: null, live: false };
    const frenzy = this.effect('frenzy');
    for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) {
      const m = this.mat(i, j); if (m.open) continue;
      const ccx = cx(i), ccy = cx(j); const dd = Math.hypot(ccx - x, ccy - y);
      if (this.passable(m)) continue;
      const chewable = this.canChew(m) && this.inb(i, j);
      if (!chewable) {
        if (dd < h.r + 5) { const dOld = Math.hypot(ccx - h.x, ccy - h.y); if (!forMove || dd < dOld) { out.block = out.block || m.id; } }
        continue;
      }
      if (dd <= R) { out.chew.push(j * COLS + i); out.maxHard = Math.max(out.maxHard, frenzy ? (m.chewable ? m.hardness : 0.8) : m.hardness); out.cost += frenzy ? 0 : m.cost; if (m.live) out.live = true; }
    }
    return out;
  }
  tryMove(nx, ny) {
    const h = this.hero;
    if (ny < this.topBoundY) return { ok: false, block: 'sky' };
    if (nx < h.r || nx > W - h.r || ny > H - h.r) return { ok: false, block: 'edge' };
    for (const b of this.entities) if (b.def.solid && !b.done) {
      const dn = Math.hypot(b.x - nx, b.y - ny), dO = Math.hypot(b.x - h.x, b.y - h.y);
      if (dn < b.r + h.r - 1 && dn < dO) return { ok: false, block: 'boulder' };
    }
    const sc = this.scan(nx, ny, true);
    if (sc.block) return { ok: false, block: sc.block };
    if (sc.chew.length) {
      if (this.teethLeft() <= 0) return { ok: false, block: 'noteeth' };
      const mats = new Set();
      for (const k of sc.chew) { mats.add(this.mats[this.grid[k]].id); this.grid[k] = this.mi.tunnel; }
      this.teeth.used += (sc.cost / this.teethUnit) * (this.toothCostMult || 1.0);
      this.carves.push({ x: nx, y: ny, r: h.chewR });
      h.chewing = true; h.chewHard = sc.maxHard;
      this.emit('chew', { mats: [...mats], hard: sc.maxHard, x: nx, y: ny });
      if (sc.live) this.emit('chewLive', { x: nx, y: ny });
      if (sc.live && !this.effect('frenzy')) { this.kill('zap'); }
      if (this.teethLeft() <= 0) { this.teeth.used = this.teeth.budget; this.kill('teeth'); }
    }
    h.vx = nx - h.x; h.vy = ny - h.y;
    if (Math.abs(h.vx) > 0.05) h.dir = h.vx > 0 ? 1 : -1;
    h.x = nx; h.y = ny; h.moving = true;
    return { ok: true };
  }
  // ---------- boulders ----------
  supportOpen(b) {
    const y = b.y + b.r + 2; const j = Math.floor(y / CELL); if (j >= ROWS) return false;
    const op = (dx) => this.mat(Math.floor((b.x + dx) / CELL), j).open;
    return op(0);
  }
  stepBoulders(dt) {
    for (const b of this.entities) {
      if (b.type !== 'boulder' || b.done) continue;
      const sup = this.supportOpen(b);
      if (b.state === 'rest') { if (sup) { b.state = 'wobble'; b.wt = 0.8; this.emit('boulderWobble', { id: b.id, x: b.x, y: b.y }); } }
      else if (b.state === 'wobble') { b.wt -= dt; if (!sup) b.state = 'rest'; else if (b.wt <= 0) { b.state = 'fall'; b.vy = 0; this.emit('boulderFall', { id: b.id }); } }
      else if (b.state === 'fall') {
        b.vy = Math.min(b.vy + 1100 * dt, 650); let move = b.vy * dt;
        while (move > 0) {
          if (!this.supportOpen(b)) { b.state = 'rest'; this.emit('boulderLand', { id: b.id, x: b.x, y: b.y + b.r, v: b.vy }); b.vy = 0; break; }
          const s = Math.min(1, move); b.y += s; move -= s; if (b.y > H + b.r) { b.done = true; break; }
        }
        // push soft material aside along the fall
        const ci = Math.floor(b.x / CELL), cj = Math.floor(b.y / CELL), rr = Math.ceil(b.r / CELL) + 1; let carved = false;
        for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) {
          if (!this.inb(i, j)) continue; const m = this.mat(i, j);
          if (!m.open && m.chewable && cx(j) < b.y + b.r * 0.4 && Math.hypot(cx(i) - b.x, cx(j) - b.y) < b.r) { this.grid[j * COLS + i] = this.mi.tunnel; carved = true; }
        }
        if (carved) this.carves.push({ x: b.x, y: b.y, r: b.r, soft: true });
        const h = this.hero;
        if (h.alive && this.status === 'play' && Math.hypot(h.x - b.x, h.y - b.y) < b.r + h.r - 2) {
          if (h.immune > 0) { h.immune--; this.emit('immuneHit'); h.y += 0; } else this.kill('squash');
        }
      }
    }
  }
  // ---------- entities (pickups, goals, sources) ----------
  stepEntities(dt) {
    const h = this.hero;
    for (const e of this.entities) {
      if (e.done) continue;
      e.t += dt;
      if ((e.type === 'source' || e.type === 'leak') && !e.plugged) {
        const i = Math.floor(e.x / CELL), j = Math.floor(e.y / CELL);
        if (this.inb(i, j) && this.isOpenIdx(j * COLS + i)) this.water[j * COLS + i] += (e.rate || 3) * dt;
      }
      if (e.type === 'egg_basket') {
        const ei = Math.floor(e.x / CELL), cj = e.crackRow != null ? e.crackRow : Math.floor(e.y / CELL) + 2;
        if (!e.cracked) {
          for (let i = ei - 3; i <= ei + 3; i++) if (this.inb(i, cj) && this.isOpenIdx(cj * COLS + i)) {
            e.cracked = true; e.yolkEmitted = 0; this.emit('eggsCrack', { x: e.x, y: cj * CELL }); break;
          }
        }
        if (e.cracked && (e.yolkEmitted || 0) < (e.maxYolk || 42)) {
          const openCols = [];
          for (let i = ei - 3; i <= ei + 3; i++) if (this.inb(i, cj) && this.isOpenIdx(cj * COLS + i)) openCols.push(i);
          if (openCols.length) {
            const add = (e.rate || 7.5) * dt;
            const per = add / openCols.length;
            for (const i of openCols) this.yolk[cj * COLS + i] += per;
            e.yolkEmitted = (e.yolkEmitted || 0) + add;
            this.hasYolk = true;
          }
        }
      }
      if (!h.alive || e.def.solid) continue;
      const near = Math.hypot(e.x - h.x, e.y - h.y) < e.r + h.r + 6;
      if (!near) { e.touch = false; continue; }
      if (e.def.goal) {
        const g = this.goals[e.def.goal]; e.done = true; if (g) g.have++;
        this.emit('collect', { type: e.type, goal: e.def.goal, x: e.x, y: e.y });
        if (this.goalsComplete()) this.emit('goalsDone');
      } else if (e.def.booster) {
        e.done = true; this.applyBooster(e.def.booster, e);
      } else if (e.def.item) {
        e.done = true; h.inv[e.def.item] = (h.inv[e.def.item] || 0) + 1; this.emit('item', { item: e.def.item, x: e.x, y: e.y });
      } else if (e.type === 'leak' && !e.plugged && h.inv.gum > 0) {
        h.inv.gum--; e.plugged = true; this.emit('plug', { x: e.x, y: e.y });
      } else if (e.def.finish && !e.touch) {
        e.touch = true;
        if (this.goalsComplete()) { this.status = 'won'; h.path = []; this.emit('win', { x: e.x, y: e.y }); }
        else this.emit('needGoals');
      }
    }
  }
  applyBooster(id, e) {
    const B = this.cat.boosters[id], h = this.hero;
    if (id === 'paintcan') { delete h.effects.comedown; h.immune = B.immuneHits || 0; h.effects.frenzy = B.duration; this.emit('frenzy', { x: e.x, y: e.y }); }
    else if (id === 'vd41') { this.sprayVD41(e); }
    else { h.effects[id] = B.duration; this.emit(id, { x: e.x, y: e.y }); }
    this.emit('booster', { id, x: e.x, y: e.y });
  }
  // VD-41: one sniff of the spray loosens EVERY rusted hatch in the level (they fall open, held water is released).
  sprayVD41(e) {
    const B = this.cat.boosters.vd41 || {}, h = this.hero, id = this.mi.rust_hatch; const opened = [];
    if (B.duration) h.effects.vd41 = B.duration;
    if (id != null && (B.opens || []).includes('rust_hatch')) for (let p = 0; p < this.grid.length; p++) if (this.grid[p] === id) {
      this.grid[p] = this.mi.tunnel; const x = cx(p % COLS), y = cx((p / COLS) | 0); this.carves.push({ x, y, r: 9, pin: true }); opened.push({ x, y });
    }
    this.vd41Used = true; this.hatchesOpened = opened.length;
    this.emit('vd41', { x: e.x, y: e.y, hatches: opened.length });
    if (opened.length) { const c = opened.reduce((a, o) => ({ x: a.x + o.x / opened.length, y: a.y + o.y / opened.length }), { x: 0, y: 0 }); this.emit('hatchOpen', { x: c.x, y: c.y, n: opened.length, cells: opened }); }
  }
  pullPin(e) {
    if (e.done || !e.rect) return false; const [x, y, w, hh] = e.rect;
    for (let j = y; j < y + hh; j++) for (let i = x; i < x + w; i++) if (this.mat(i, j).id === 'pinbar') { this.set(i, j, 'tunnel'); this.carves.push({ x: cx(i), y: cx(j), r: 9, pin: true }); }
    e.done = true; this.emit('pin', { x: e.x, y: e.y }); return true;
  }
  // Water touching a hot pipe turns to steam and cools that piece into a chewable cold pipe (the water is used up).
  stepSteam() {
    const hp = this.mi.hot_pipe, cp = this.mi.cold_pipe, w = this.water; let n = 0, sx = 0, sy = 0;
    for (let p = 0; p < this.grid.length; p++) if (this.grid[p] === hp) {
      const i = p % COLS, j = (p / COLS) | 0; let q = -1;
      for (const d of [-COLS, -2 * COLS, -1, 1, COLS]) { const k = p + d; if (k < 0 || k >= w.length || (d === -1 && i === 0) || (d === 1 && i === COLS - 1)) continue; if (w[k] > 0.2 && this.isOpenIdx(k)) { q = k; break; } }
      if (q < 0) continue;
      w[q] = Math.max(0, w[q] - 1.0);
      for (let a = i - 4; a <= i + 4; a++) if (a >= 0 && a < COLS && this.grid[j * COLS + a] === hp) { this.grid[j * COLS + a] = cp; n++; sx += cx(a); sy += cx(j); }
    }
    // freshly cooled pipe is still warm: water sitting on it keeps steaming away
    for (let p = 0; p < this.grid.length; p++) if (this.grid[p] === cp) for (const d of [-COLS, -2 * COLS]) { const k = p + d; if (k >= 0 && w[k] > 0.02) { w[k] = Math.max(0, w[k] - 0.18); this._steamT = (this._steamT || 0) + 1; } }
    if (this._steamT > 30) { this._steamT = 0; this.emit('steamHiss', {}); }
    if (n) this.emit('steam', { x: sx / n, y: sy / n, n });
  }
  // ---------- water ----------
  stepWater() {
    const w = this.water; let total = 0; const dir = (this.tick & 1) ? 1 : -1;
    for (let j = ROWS - 1; j >= 0; j--) for (let k = 0; k < COLS; k++) {
      const i = dir > 0 ? k : COLS - 1 - k; const p = j * COLS + i; let v = w[p];
      if (v < 0.004) { w[p] = 0; continue; }
      if (!this.isOpenIdx(p)) { w[p] = 0; continue; }
      total += v;
      if (j < ROWS - 1 && this.isOpenIdx(p + COLS)) { const f = Math.min(v, Math.max(0, 1.02 - w[p + COLS])); w[p + COLS] += f; v -= f; }
      if (v > 0) {
        if (i > 0 && this.isOpenIdx(p - 1)) { const f = (v - w[p - 1]) / 3; if (f > 0) { w[p - 1] += f; v -= f; } }
        if (i < COLS - 1 && this.isOpenIdx(p + 1)) { const f = (v - w[p + 1]) / 3; if (f > 0) { w[p + 1] += f; v -= f; } }
      }
      if (v > 1.02 && j > 0 && this.isOpenIdx(p - COLS)) { const f = (v - 1) / 2; w[p - COLS] += f; v -= f; }
      w[p] = v;
    }
    this.hasWater = total > 0.05; this.waterTotal = total;
  }
  stepYolk() {
    const yk = this.yolk; let total = 0; const dir = (this.tick & 1) ? 1 : -1;
    for (let j = ROWS - 1; j >= 0; j--) for (let k = 0; k < COLS; k++) {
      const i = dir > 0 ? k : COLS - 1 - k; const p = j * COLS + i; let v = yk[p];
      if (v < 0.004) { yk[p] = 0; continue; }
      if (!this.isOpenIdx(p)) { yk[p] = 0; continue; }
      total += v;
      if (j < ROWS - 1 && this.isOpenIdx(p + COLS)) { const f = Math.min(v, Math.max(0, 1.05 - yk[p + COLS])); yk[p + COLS] += f; v -= f; }
      if (v > 0) {
        if (i > 0 && this.isOpenIdx(p - 1)) { const f = (v - yk[p - 1]) / 2.6; if (f > 0) { yk[p - 1] += f; v -= f; } }
        if (i < COLS - 1 && this.isOpenIdx(p + 1)) { const f = (v - yk[p + 1]) / 2.6; if (f > 0) { yk[p + 1] += f; v -= f; } }
      }
      if (v > 1.05 && j > 0 && this.isOpenIdx(p - COLS)) { const f = (v - 1) / 2; yk[p - COLS] += f; v -= f; }
      yk[p] = v;
    }
    this.hasYolk = total > 0.05; this.yolkTotal = total;
  }
  stepElectric() {
    this.elec.fill(0); if (!this.hasWater) return;
    const q = []; const live = this.mi.cable_live;
    for (let p = 0; p < this.grid.length; p++) if (this.water[p] > 0.15) {
      const i = p % COLS, j = (p / COLS) | 0;
      if ([[1,0],[-1,0],[0,1],[0,-1]].some(([a, b]) => this.inb(i + a, j + b) && this.grid[(j + b) * COLS + i + a] === live)) { this.elec[p] = 1; q.push(p); }
    }
    while (q.length) { const p = q.pop(); const i = p % COLS, j = (p / COLS) | 0;
      for (const [a, b] of [[1,0],[-1,0],[0,1],[0,-1]]) { if (!this.inb(i + a, j + b)) continue; const n = (j + b) * COLS + i + a; if (!this.elec[n] && this.water[n] > 0.15) { this.elec[n] = 1; q.push(n); } } }
  }
  heroWater() {
    const h = this.hero; const i = Math.floor(h.x / CELL), j = Math.floor(h.y / CELL); let s = 0, n = 0, el = 0;
    for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) if (this.inb(a, b)) { s += Math.min(1, this.water[b * COLS + a]); n++; if (this.elec[b * COLS + a]) el++; }
    this.heroElec = el > 0; return n ? s / n : 0;
  }
  stepHazards(dt) {
    const h = this.hero; if (!h.alive) return;
    const wv = this.heroWater();
    // Hot pipe (kotelna): touching it = roasted weasel. Paint-can immunity soaks exactly one touch.
    if (this.mi.hot_pipe != null) {
      const hp = this.mi.hot_pipe, rr = h.r + 3, i0 = Math.floor((h.x - rr) / CELL), i1 = Math.floor((h.x + rr) / CELL), j0 = Math.floor((h.y - rr) / CELL), j1 = Math.floor((h.y + rr) / CELL);
      let hot = false;
      for (let b = j0; b <= j1 && !hot; b++) for (let a = i0; a <= i1; a++) if (this.inb(a, b) && this.grid[b * COLS + a] === hp) { const dx = Math.max(Math.abs(cx(a) - h.x) - CELL / 2, 0), dy = Math.max(Math.abs(cx(b) - h.y) - CELL / 2, 0); if (dx * dx + dy * dy < rr * rr) { hot = true; break; } }
      if (hot) { if (h.immune > 0 && !this._pipeSoaked) { h.immune--; this._pipeSoaked = true; this.emit('immuneHit'); } else if (!this._pipeSoaked || h.immune <= 0) { if (!this._pipeSoaked) return this.kill('burn'); } } else this._pipeSoaked = false;
    }
    if (this.heroElec && wv > 0.15) { if (h.immune > 0) { h.immune--; this.emit('immuneHit'); } else return this.kill('zap'); }
    if (wv > 0.42) {
      if (h.wetT === 0) this.emit('waterEnter', { x: h.x, y: h.y });
      h.wetT += dt;
      if (h.wetT > this.cat.hero.drownTime) return this.kill('drown');
    } else h.wetT = Math.max(0, h.wetT - dt * 1.8);
    // Flooded dry nest (e.g. Level 2 prize pumpkin): water entering the cavity ruins the nest
    for (const e of this.entities) if (!e.done && e.def.finish && (e.dry || e.variant === 'pumpkin')) {
      const ni = Math.floor(e.x / CELL), nj = Math.floor(e.y / CELL);
      let ws = 0;
      for (let b = nj - 2; b <= nj + 2; b++) for (let a = ni - 2; a <= ni + 2; a++) if (this.inb(a, b)) ws += Math.min(1, this.water[b * COLS + a]);
      if (ws > 1.8) return this.kill('flood');
    }
    // Water + golden yolk contamination -> mud_eggs fail
    if (this.hasWater && this.hasYolk) {
      const w = this.water, yk = this.yolk;
      for (let p = 0; p < w.length; p++) {
        if (w[p] > 0.12 && yk[p] > 0.12) return this.kill('mud_eggs');
        if (yk[p] > 0.2) {
          const i = p % COLS, j = (p / COLS) | 0;
          if ((i > 0 && w[p - 1] > 0.22) || (i < COLS - 1 && w[p + 1] > 0.22) || (j > 0 && w[p - COLS] > 0.22) || (j < ROWS - 1 && w[p + COLS] > 0.22)) return this.kill('mud_eggs');
        }
      }
    }
    // Pepa's bowl (Level 3): water spoils it, clean golden yolks win!
    for (const e of this.entities) if (!e.done && e.type === 'pepa_bowl') {
      const bi = Math.floor(e.x / CELL), bj = Math.floor(e.y / CELL);
      let ws = 0, ys = 0;
      for (let b = bj - 3; b <= bj + 3; b++) for (let a = bi - 4; a <= bi + 4; a++) if (this.inb(a, b)) {
        const idx = b * COLS + a;
        ws += Math.min(1, this.water[idx]);
        ys += Math.min(1, this.yolk[idx]);
      }
      if (ws > 1.2) return this.kill('mud_eggs');
      this.yolkFill = Math.min(1, ys / (e.needYolk || 8));
      if (this.yolkFill >= 1) { this.status = 'won'; this.hero.path = []; this.emit('win', { x: e.x, y: e.y }); return; }
    }
    if (!this._lowWarn && Math.ceil(this.teethLeft()) <= 3) { this._lowWarn = true; this.emit('lowTeeth'); }
  }
  reviveTeeth(amount) {
    if (this.status !== 'failed' || this.failCause !== 'teeth') return false;
    this.teeth.budget += amount;
    this.status = 'play';
    this.failCause = null;
    this.hero.alive = true;
    this.hero.path = [];
    this._lowWarn = Math.ceil(this.teethLeft()) <= 3;
    this.emit('revive', { amount });
    return true;
  }
  addTeeth(amount) {
    if (this.status === 'failed' && this.failCause === 'teeth') return this.reviveTeeth(amount);
    if (this.status !== 'play') return false;
    this.teeth.budget += amount;
    this._lowWarn = Math.ceil(this.teethLeft()) <= 3;
    this.emit('revive', { amount });
    return true;
  }
  kill(cause) {
    if (this.status !== 'play') return;
    this.hero.alive = false; this.status = 'failed'; this.failCause = cause; this.hero.path = [];
    this.emit('fail', { cause, x: this.hero.x, y: this.hero.y });
  }
  // what is at point (for long-press info)
  infoAt(x, y) {
    const h = this.hero;
    for (const e of this.entities) if (!e.done && Math.hypot(e.x - x, e.y - y) < (e.variant === 'pumpkin' ? 46 : e.type === 'egg_basket' ? 36 : e.type === 'pepa_bowl' ? 48 : e.type === 'pin' ? 34 : e.type === 'paintcan' ? 30 : e.r + 12)) return { id: e.info || e.def.info || e.type, x: e.x, y: e.y };
    if (Math.hypot(h.x - x, h.y - y) < 28) return { id: 'hero', x: h.x, y: h.y };
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
    if (this.inb(i, j) && this.water[j * COLS + i] > 0.2) return { id: 'water', x, y };
    const m = this.mat(i, j);
    if (m.info) return { id: m.info, x, y };
    return null;
  }
  nearestCell(matId, x, y) {
    let best = null, bd = 1e9; const id = this.mi[matId];
    for (let p = 0; p < this.grid.length; p++) if (this.grid[p] === id) { const px = cx(p % COLS), py = cx((p / COLS) | 0); const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = { x: px, y: py, d }; } }
    return best;
  }
}
