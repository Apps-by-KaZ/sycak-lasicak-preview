// Special Bonus Level L10: "Střelba vajíčky do lasičí tlamy"
// Samostatný komiksový modul se stejným rozhraním jako GardenRunner.
import { W, H, HUD_H } from './const.js?v=20261222b';
import { FONT_T, FONT_B, INK, PAPER, NEON_Y, NEON_M, rr, wrap, hit, comicText, button, roundBtn, grimeRR } from './ui.js?v=20261222b';

// Malířské komiksové assety (načítají se samostatně relativně k tomuto modulu, fungují v hlavní hře i v testu)
const ES_ASSET_FILES = {
  bg: 'egg_yard_bg.jpg',
  cannon: 'egg_cannon.png',
  pepaHungry: 'egg_pepa_hungry.png',
  pepaBarf: 'egg_pepa_barf.png',
  chicken: 'egg_chicken.png',
  gnome: 'egg_gnome.png',
  grenade: 'egg_grenade.png',
};
const ES_IMGS = {};
for (const [k, fn] of Object.entries(ES_ASSET_FILES)) {
  const im = new Image();
  im.src = new URL('../assets/img/' + fn + '?v=20261222b', import.meta.url).href;
  ES_IMGS[k] = im;
}
function esImg(G, key) {
  const fromG = G && G.A && G.A.imgs && (G.A.imgs['egg_' + key] || G.A.imgs[key]);
  if (fromG && fromG.complete && fromG.naturalWidth > 0) return fromG;
  const im = ES_IMGS[key];
  return (im && im.complete && im.naturalWidth > 0) ? im : null;
}

const PEPA_MIN_X = 76;
const PEPA_MAX_X = W - 76;
const PEPA_BASE_Y = 562;     // Zem pod Pepovými tlapkami v hloubce dvorku
const PEPA_MOUTH_Y = 428;    // Výška otevřené lasičí tlamy (cílová rovina projektilů)
const BARREL_PIVOT_X = W / 2;
const BARREL_PIVOT_Y = H + 28;
const CATCH_RADIUS_X = 62;

const CHEW_DURATION = 2.8;   // Dlouhé přežvykování celé slepice
const NECK_DURATION = 2.4;   // Průjezd zahradního trpaslíka / nejedlého kusu krkem
const GRENADE_SWELL_T = 0.72;
const GRENADE_GAG_TOTAL = 2.45;

const QUIPS_EGG = ['KŘUP!', 'MŇAM!', 'HAM!', 'SLUP!', 'BOŽÍ!'];
const QUIPS_GOLD = ['ZLATÝ KUS!', 'LUXUS!', 'JACKPOT!'];
const QUIPS_CHICKEN = ['PŘÍLIŠ VELKÝ!', 'PEŘÍ VŠUDE!', 'ŽVEJK!'];
const QUIPS_GNOME = ['TO NEBYLO VEJCE!', 'ŠPIČATÁ ČEPICE!', 'TRPASLÍK V KRKU!'];
const QUIPS_JUNK = ['FUJ, ZAHRADNÍ ŠROT!', 'ZASEKLO SE TO!', 'TVRDÝ SOUSTO!'];
const QUIPS_MISS = ['UFRNKLO!', 'VEDLE!', 'MIMO TLAMU!'];

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function safeSfx(sfx, fn, ...args) {
  try {
    if (sfx && typeof sfx[fn] === 'function') return sfx[fn](...args);
  } catch (_) {}
  return false;
}

export class EggShooter {
  constructor(G, sfx, persist, onExit) {
    this.G = G || { save: { lives: 5, maxLives: 5, lup: 0, muted: false } };
    if (!this.G.save) this.G.save = { lives: 5, maxLives: 5, lup: 0, muted: false };
    this.sfx = sfx || {};
    this.persist = typeof persist === 'function' ? persist : () => {};
    this.onExit = typeof onExit === 'function' ? onExit : () => {};
    this.phase = 'intro'; // 'intro' | 'play' | 'pause' | 'grenade_gag' | 'gameover'
    this.ui = {};
    this.keys = { left: false, right: false };
    this.dragging = false;
    this.lastDragX = null;

    // Dekorativní prostředí (stébla trávy, mraky, prachové částečky)
    this.grassTufts = Array.from({ length: 28 }, (_, i) => ({
      x: 18 + hash(i * 4.7) * (W - 36),
      y: 410 + hash(i * 9.3) * 280,
      s: 0.7 + hash(i * 6.1) * 0.7,
      ph: hash(i * 11.3) * 6.28,
    }));
    this.motes = Array.from({ length: 16 }, (_, i) => ({
      x: hash(i * 3.1) * W,
      y: HUD_H + 30 + hash(i * 7.7) * 520,
      vx: 10 + hash(i * 5.3) * 18,
      vy: -5 + hash(i * 9.1) * 10,
      r: 2 + hash(i * 13.7) * 3,
      ph: hash(i * 17.1) * 6.28,
    }));

    this.resetRunState();
  }

  resetRunState() {
    this.t = 0;
    this.playTime = 0;
    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.eggsCaught = 0;
    this.goldEggsCaught = 0;
    this.chickensCaught = 0;
    this.gnomesSwallowed = 0;
    this.missedWhileBlocked = 0;
    this.lupAwarded = 0;
    this.newRecord = false;
    this.scorePop = 0;

    // Pepa stav
    this.pepaX = W / 2;
    this.pepaVx = 0;
    this.pepaLean = 0;
    this.pepaStep = 0;
    this.mouthOpen = 0.25;   // 0..1 rozevření tlamy
    this.chewT = 0;          // > 0: ucpaná huba celou slepicí
    this.chewDur = CHEW_DURATION;
    this.neckT = 0;          // > 0: průjezd nejedlého kusu krkem
    this.neckDur = NECK_DURATION;
    this.neckKind = 'gnome'; // 'gnome' | 'boot' | 'pot'
    this.happyT = 0;
    this.sootFace = false;

    // Granátový konec
    this.gagT = 0;
    this.gagSpitDone = false;
    this.spitObj = null;     // letící vyplivnutý granát

    // Hlaveň a zaměřovač
    this.tempo = 1.0;        // plynule roste od 1.0 do ~2.4
    this.shotCount = 0;
    this.aimX = W / 2;
    this.aimTargetX = W / 2 + 70;
    this.aimY = PEPA_MOUTH_Y;
    this.barrelAngle = 0;
    this.recoil = 0;
    this.muzzleFlash = 0;
    this.lockT = 0;          // odpočet před výstřelem (červené bliknutí křížku)
    this.nextKind = 'egg_white';
    this.fireCooldown = 0.65;
    this.grenadeWarnT = 0;

    // Aktivní objekty, částice, hlášky
    this.projectiles = [];   // { id, kind, startX, startY, targetX, targetY, t, dur, spin, rot, done }
    this.parts = [];
    this.popups = [];
    this.smokeRings = [];
    this.shake = 0;
    this.flash = 0;
    this.nextProjId = 1;
  }

  // Podporujeme obě jména vstupu (start() i openIntro()) pro snadné zapojení v game.js
  start() { this.openIntro(); }
  openIntro() {
    this.resetRunState();
    this.phase = 'intro';
    safeSfx(this.sfx, 'music', null);
  }

  startRun() {
    this.resetRunState();
    this.phase = 'play';
    safeSfx(this.sfx, 'click');
    safeSfx(this.sfx, 'music', 'bgm', { restart: true });
    safeSfx(this.sfx, 'vox', 'title');
    this.queueNextShot(true);
  }

  // Volba dalšího projektilu se vzrůstajícím tempem a rizikem granátu
  pickNextKind() {
    this.shotCount++;
    if (this.shotCount <= 2) return this.shotCount === 2 ? 'egg_brown' : 'egg_white';
    if (this.shotCount === 4) return 'chicken';
    if (this.shotCount === 6) return 'gnome';

    const r = Math.random();
    const grenadeChance = this.shotCount < 7 ? 0 : Math.min(0.19, 0.08 + (this.tempo - 1) * 0.09);
    const chickenChance = 0.14;
    const gnomeChance = 0.16;
    const goldChance = 0.10;

    if (r < grenadeChance) return 'grenade';
    if (r < grenadeChance + chickenChance) return 'chicken';
    if (r < grenadeChance + chickenChance + gnomeChance) {
      const j = Math.random();
      return j < 0.66 ? 'gnome' : j < 0.85 ? 'boot' : 'pot';
    }
    if (r < grenadeChance + chickenChance + gnomeChance + goldChance) return 'egg_gold';
    return Math.random() < 0.5 ? 'egg_white' : 'egg_brown';
  }

  queueNextShot(isFirst = false) {
    this.nextKind = isFirst ? 'egg_white' : this.pickNextKind();
    // Vyber zajímavou cílovou pozici v poli tak, aby se hráč hýbal
    let tx = PEPA_MIN_X + 20 + Math.random() * (PEPA_MAX_X - PEPA_MIN_X - 40);
    if (!isFirst && Math.abs(tx - this.aimTargetX) < 65) {
      tx = this.aimTargetX > W / 2 ? tx - 110 : tx + 110;
    }
    this.aimTargetX = clamp(tx, PEPA_MIN_X + 18, PEPA_MAX_X - 18);
    // Tempo postupně zrychluje interval střelby
    const baseDelay = isFirst ? 0.55 : lerp(1.18, 0.52, clamp((this.tempo - 1) / 1.35, 0, 1));
    this.fireCooldown = baseDelay;
    this.lockT = 0.36 / Math.sqrt(this.tempo);
    if (this.nextKind === 'grenade') {
      this.grenadeWarnT = 0.55;
      safeSfx(this.sfx, 'pinPull');
    }
  }

  fireProjectile(kind, targetX) {
    const tip = this.getBarrelTip(targetX);
    const flightDur = clamp(0.74 / Math.pow(this.tempo, 0.42), 0.44, 0.78);
    this.projectiles.push({
      id: this.nextProjId++,
      kind,
      startX: tip.x,
      startY: tip.y,
      targetX,
      targetY: PEPA_MOUTH_Y,
      t: 0,
      dur: flightDur,
      rot: (Math.random() - 0.5) * 0.4,
      spin: (Math.random() < 0.5 ? -1 : 1) * (kind === 'grenade' ? 6.5 : kind === 'chicken' ? 4.2 : 5.5),
      done: false,
    });

    // Zpětný ráz, záblesk, kouřový kroužek
    this.recoil = 1.0;
    this.muzzleFlash = 1.0;
    this.shake = Math.max(this.shake, kind === 'grenade' ? 0.36 : 0.22);
    this.smokeRings.push({ x: tip.x, y: tip.y, r: 10, maxR: 52, life: 0.45, maxLife: 0.45 });
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const sp = 60 + Math.random() * 140;
      this.parts.push({
        x: tip.x, y: tip.y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        g: 120, life: 0.32 + Math.random() * 0.22, maxLife: 0.54,
        sz: 6 + Math.random() * 7,
        col: kind === 'grenade' ? (i % 2 ? '#ff6a00' : '#4a433d') : (i % 2 ? '#f3ead8' : '#b7aa96'),
        shape: 'puff', rot: 0, vr: 0,
      });
    }
    if (kind === 'grenade') {
      safeSfx(this.sfx, 'thud');
      safeSfx(this.sfx, 'hiss');
    } else {
      safeSfx(this.sfx, 'pop');
    }
  }

  // Testovací pomocná metoda pro deterministické ověření všech 4 stavů v Playwrightu
  debugSpawn(kind, targetX = this.pepaX) {
    this.aimX = targetX;
    this.aimTargetX = targetX;
    this.nextKind = kind;
    this.fireProjectile(kind, targetX);
  }

  getBarrelTip(tx = this.aimX) {
    const dx = tx - BARREL_PIVOT_X;
    const dy = PEPA_MOUTH_Y - BARREL_PIVOT_Y;
    const ang = clamp(Math.atan2(dx, -dy), -0.62, 0.62);
    const len = 186 - this.recoil * 26;
    return {
      x: BARREL_PIVOT_X + Math.sin(ang) * len,
      y: BARREL_PIVOT_Y - Math.cos(ang) * len,
      ang,
    };
  }

  emitBurst(kind, x, y, n) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 70 + Math.random() * 210;
      if (kind === 'shell') {
        this.parts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90, g: 520,
          life: 0.45 + Math.random() * 0.35, maxLife: 0.8,
          sz: 5 + Math.random() * 5,
          col: k % 3 === 0 ? '#ffd43b' : '#fff8e8',
          shape: 'shard', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
        });
      } else if (kind === 'gold') {
        this.parts.push({
          x, y, vx: Math.cos(a) * sp * 1.15, vy: Math.sin(a) * sp - 110, g: 360,
          life: 0.55 + Math.random() * 0.35, maxLife: 0.9,
          sz: 5 + Math.random() * 5,
          col: k % 2 ? '#ffe600' : '#fff5b0',
          shape: 'star', rot: Math.random() * 6, vr: 8,
        });
      } else if (kind === 'feather') {
        this.parts.push({
          x, y, vx: (Math.random() - 0.5) * 210, vy: -80 - Math.random() * 140, g: 95,
          life: 0.9 + Math.random() * 0.8, maxLife: 1.7,
          sz: 8 + Math.random() * 7,
          col: k % 3 === 0 ? '#f4e8d1' : k % 3 === 1 ? '#d98a3c' : '#fffdf8',
          shape: 'feather', rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6,
        });
      } else if (kind === 'sweat') {
        this.parts.push({
          x, y, vx: (Math.random() - 0.5) * 140, vy: -110 - Math.random() * 80, g: 440,
          life: 0.45 + Math.random() * 0.25, maxLife: 0.7,
          sz: 5 + Math.random() * 3,
          col: '#7be3ff', shape: 'drop', rot: 0, vr: 0,
        });
      } else if (kind === 'barf') {
        const shapes = ['feather', 'shard', 'drumstick', 'puff', 'spark'];
        const sh = shapes[k % shapes.length];
        const col = sh === 'feather' ? (k % 2 ? '#fff8e8' : '#d67e2f')
          : sh === 'shard' ? '#fff4d4'
          : sh === 'drumstick' ? '#c97834'
          : sh === 'spark' ? '#ffe600' : '#7ac74f';
        this.parts.push({
          x, y,
          vx: (Math.random() - 0.5) * 320,
          vy: -60 + Math.random() * 240,
          g: sh === 'puff' ? -40 : sh === 'feather' ? 110 : 420,
          life: 0.85 + Math.random() * 0.9, maxLife: 1.75,
          sz: sh === 'drumstick' ? 13 : sh === 'puff' ? 14 + Math.random() * 10 : 7 + Math.random() * 6,
          col, shape: sh, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 11,
        });
      }
    }
  }

  addPopup(text, x, y, col = NEON_Y, size = 30) {
    let py = clamp(y, HUD_H + 34, H - 180);
    // Zabránit překrývání plovoucích hlášek (čisté vlastní řádky)
    for (let guard = 0; guard < 6; guard++) {
      let clash = false;
      for (const p of this.popups) {
        if (p.t < p.dur * 0.88 && Math.abs(p.x - x) < 165 && Math.abs(p.y - py) < 36) {
          py -= 36;
          clash = true;
          break;
        }
      }
      if (!clash) break;
    }
    py = Math.max(HUD_H + 28, py);
    const px = clamp(x, 84, W - 84);
    this.popups.push({ text, x: px, y: py, t: 0, dur: 1.05, col, size });
  }

  isMouthBlocked() {
    return this.chewT > 0 || this.neckT > 0;
  }

  handleImpact(pr) {
    const dist = Math.abs(pr.targetX - this.pepaX);
    const caught = dist <= CATCH_RADIUS_X;

    // Pokud Pepa zrovna přežvykuje slepici nebo mu krkem jede trpaslík, vajíčka ufrnknou!
    if (caught && this.isMouthBlocked() && pr.kind !== 'grenade') {
      this.missedWhileBlocked++;
      const sideOff = pr.targetX >= this.pepaX ? Math.max(pr.targetX, this.pepaX + 118) : Math.min(pr.targetX, this.pepaX - 118);
      this.addPopup(pick(QUIPS_MISS), clamp(sideOff, 76, W - 76), PEPA_MOUTH_Y - 70, '#ffd2a8', 20);
      this.emitBurst('shell', pr.targetX, PEPA_MOUTH_Y - 12, 6);
      safeSfx(this.sfx, 'eggCrack');
      return;
    }

    if (!caught) {
      // Projektil dopadl za Pepu na dvorek
      if (pr.kind === 'grenade') {
        // Bezpečně se vyhnul granátu! Malý kouřový puf vzadu
        this.addPopup('TĚSNĚ!', pr.targetX, PEPA_MOUTH_Y - 16, '#8cff9b', 24);
        this.smokeRings.push({ x: pr.targetX, y: PEPA_BASE_Y - 14, r: 6, maxR: 34, life: 0.35, maxLife: 0.35 });
      } else if (pr.kind === 'egg_white' || pr.kind === 'egg_brown' || pr.kind === 'egg_gold') {
        this.combo = 1;
        this.emitBurst('shell', pr.targetX, PEPA_BASE_Y - 12, 6);
        safeSfx(this.sfx, 'eggCrack');
      } else if (pr.kind === 'chicken') {
        this.emitBurst('feather', pr.targetX, PEPA_BASE_Y - 18, 6);
      }
      return;
    }

    // CHYCENO DO TLAMY!
    if (pr.kind === 'egg_white' || pr.kind === 'egg_brown' || pr.kind === 'egg_gold') {
      const isGold = pr.kind === 'egg_gold';
      const base = isGold ? 35 : 10;
      const pts = base * this.combo;
      this.score += pts;
      this.scorePop = 1.0;
      this.eggsCaught++;
      if (isGold) this.goldEggsCaught++;
      this.combo = Math.min(8, this.combo + 1);
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.happyT = 0.45;
      this.emitBurst(isGold ? 'gold' : 'shell', this.pepaX, PEPA_MOUTH_Y, isGold ? 18 : 11);
      this.addPopup('+' + pts + (this.combo > 2 ? ' ×' + this.combo : ''), this.pepaX, PEPA_MOUTH_Y - 58, isGold ? '#ffe600' : '#fff4a8', isGold ? 36 : 28);
      if (Math.random() < 0.38 || isGold) {
        this.addPopup(pick(isGold ? QUIPS_GOLD : QUIPS_EGG), this.pepaX + (Math.random() - 0.5) * 30, PEPA_MOUTH_Y - 94, isGold ? NEON_M : '#9cff8f', 22);
      }
      safeSfx(this.sfx, 'eggCrack');
      safeSfx(this.sfx, 'crunch', 1.2);
      safeSfx(this.sfx, 'collect');
      if (isGold) safeSfx(this.sfx, 'vox', 'food');
      else if (this.eggsCaught % 4 === 0) safeSfx(this.sfx, 'vox', 'chewMilestone');
    } else if (pr.kind === 'chicken') {
      // CELÁ SLEPICE: balík bodů, ale ucpe celou hubu na ~2.8 s!
      const pts = 60 * Math.min(4, this.combo);
      this.score += pts;
      this.scorePop = 1.25;
      this.chickensCaught++;
      this.chewDur = CHEW_DURATION;
      this.chewT = CHEW_DURATION;
      this.shake = 0.42;
      this.emitBurst('feather', this.pepaX - 58, PEPA_MOUTH_Y - 4, 6);
      this.emitBurst('feather', this.pepaX + 58, PEPA_MOUTH_Y - 4, 6);
      this.addPopup('+' + pts + ' SLEPICE!', this.pepaX, PEPA_MOUTH_Y - 168, '#ffbe0b', 32);
      this.addPopup(pick(QUIPS_CHICKEN), this.pepaX, PEPA_MOUTH_Y - 208, '#ff77c8', 21);
      safeSfx(this.sfx, 'splat');
      safeSfx(this.sfx, 'crunch', 2.2);
      safeSfx(this.sfx, 'vox', 'food');
    } else if (pr.kind === 'gnome' || pr.kind === 'boot' || pr.kind === 'pot') {
      // ZAHRADNÍ TRPASLÍK / NEJEDLÝ KUS: 0 bodů, nuluje kombo, projede krkem ve svém obrysu!
      this.combo = 1;
      this.gnomesSwallowed++;
      this.neckKind = pr.kind;
      this.neckDur = NECK_DURATION;
      this.neckT = NECK_DURATION;
      this.shake = 0.48;
      this.emitBurst('sweat', this.pepaX - 56, PEPA_MOUTH_Y - 72, 4);
      this.emitBurst('sweat', this.pepaX + 56, PEPA_MOUTH_Y - 72, 4);
      this.addPopup('0 b. · AU!', this.pepaX, PEPA_MOUTH_Y - 216, '#ff5964', 30);
      this.addPopup(pick(pr.kind === 'gnome' ? QUIPS_GNOME : QUIPS_JUNK), this.pepaX, PEPA_MOUTH_Y - 256, '#ffd6a5', 21);
      safeSfx(this.sfx, 'thud');
      safeSfx(this.sfx, 'vox', 'blocked');
    } else if (pr.kind === 'grenade') {
      // ZAPÁLENÝ GRANÁT: jediný konec rychlovky!
      this.triggerGrenadeEnd();
    }
  }

  triggerGrenadeEnd() {
    this.phase = 'grenade_gag';
    this.gagT = 0;
    this.gagSpitDone = false;
    this.spitObj = null;
    this.chewT = 0;
    this.neckT = 0;
    this.projectiles = [];
    this.shake = 0.9;
    this.flash = 0.7;

    // Zapsat Lup, rekord a odemknutí L10/L11
    this.lupAwarded = Math.max(10, Math.round(this.score * 0.6));
    this.G.save.lup = (this.G.save.lup || 0) + this.lupAwarded;
    try { localStorage.setItem('sycak_lup', String(this.G.save.lup)); } catch (_) {}
    if (this.score > (this.G.save.eggShooterBest || 0)) {
      this.G.save.eggShooterBest = this.score;
      this.newRecord = true;
    }
    if ((this.G.save.unlocked || 1) < 11) {
      this.G.save.unlocked = Math.max(this.G.save.unlocked || 1, 11);
    }
    this.persist();

    safeSfx(this.sfx, 'hiss');
    safeSfx(this.sfx, 'rumble');
    safeSfx(this.sfx, 'vox', 'boulderFall');
  }

  update(dt) {
    dt = Math.min(0.05, Math.max(0, dt || 0));
    this.t += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.0);
    if (this.scorePop > 0) this.scorePop = Math.max(0, this.scorePop - dt * 4.0);
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 4.6);
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt * 7.5);
    if (this.happyT > 0) this.happyT = Math.max(0, this.happyT - dt);
    if (this.grenadeWarnT > 0) this.grenadeWarnT = Math.max(0, this.grenadeWarnT - dt);

    // Ambientní částečky
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += (m.vy + Math.sin(this.t * 2 + m.ph) * 10) * dt;
      if (m.x > W + 16) m.x = -16;
      if (m.y < HUD_H) m.y = 580;
    }

    // Částice, kouřové kroužky a textové bubliny
    for (const p of this.parts) {
      p.life -= dt;
      p.vy += p.g * dt;
      if (p.shape === 'feather') {
        p.vx *= (1 - dt * 1.4);
        p.x += (p.vx + Math.sin(this.t * 8 + p.rot) * 28) * dt;
      } else {
        p.x += p.vx * dt;
      }
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);

    for (const r of this.smokeRings) {
      r.life -= dt;
      r.r = lerp(10, r.maxR, 1 - r.life / r.maxLife);
      r.y -= 36 * dt;
    }
    this.smokeRings = this.smokeRings.filter((r) => r.life > 0);

    for (const q of this.popups) {
      q.t += dt;
      q.y -= 48 * dt;
    }
    this.popups = this.popups.filter((q) => q.t < q.dur);

    if (this.phase === 'grenade_gag') {
      this.gagT += dt;
      if (this.gagT >= GRENADE_SWELL_T && !this.gagSpitDone) {
        this.gagSpitDone = true;
        this.sootFace = true;
        this.shake = 1.0;
        this.flash = 0.85;
        this.spitObj = {
          x: this.pepaX,
          y: PEPA_MOUTH_Y + 6,
          vx: (this.pepaX > W / 2 ? -1 : 1) * 145,
          vy: 140,
          rot: 0,
          scale: 1.0,
        };
        this.emitBurst('barf', this.pepaX, PEPA_MOUTH_Y + 8, 34);
        this.smokeRings.push({ x: this.pepaX, y: PEPA_MOUTH_Y, r: 12, maxR: 92, life: 0.7, maxLife: 0.7 });
        this.addPopup('BLUUURGH! PTFUJ!', this.pepaX, PEPA_MOUTH_Y - 82, '#8cff54', 36);
        safeSfx(this.sfx, 'splat');
        safeSfx(this.sfx, 'music', 'fail', { restart: true });
        safeSfx(this.sfx, 'vox', 'fail', { priority: true });
      }
      if (this.spitObj) {
        this.spitObj.x += this.spitObj.vx * dt;
        this.spitObj.y += this.spitObj.vy * dt;
        this.spitObj.vy += 310 * dt;
        this.spitObj.rot += 9 * dt;
        this.spitObj.scale += 0.9 * dt;
      }
      if (this.gagT >= GRENADE_GAG_TOTAL) {
        this.phase = 'gameover';
      }
      return;
    }

    if (this.phase !== 'play') return;

    this.playTime += dt;
    // Postupné zrychlování hry
    this.tempo = clamp(1.0 + this.playTime * 0.028, 1.0, 2.45);

    // Klávesnice A/D nebo šipky
    const keyDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    if (keyDir !== 0) {
      const prevX = this.pepaX;
      this.pepaX = clamp(this.pepaX + keyDir * 440 * dt, PEPA_MIN_X, PEPA_MAX_X);
      this.pepaVx = (this.pepaX - prevX) / Math.max(dt, 0.001);
    } else {
      this.pepaVx *= Math.max(0, 1 - dt * 12);
    }

    // Pepovo pobíhání a naklánění
    const speedNorm = clamp(this.pepaVx / 480, -1, 1);
    this.pepaLean = lerp(this.pepaLean, speedNorm * 0.22, clamp(dt * 14, 0, 1));
    this.pepaStep += (Math.abs(this.pepaVx) * 0.032 + 2.8) * dt;

    // Přežvykování slepice (občas odlétne pírko!)
    if (this.chewT > 0) {
      this.chewT = Math.max(0, this.chewT - dt);
      if (Math.random() < dt * 7.5) {
        this.emitBurst('feather', this.pepaX + (Math.random() < 0.5 ? -44 : 44), PEPA_MOUTH_Y - 4, 1);
      }
    }
    // Průjezd trpaslíka krkem
    if (this.neckT > 0) {
      this.neckT = Math.max(0, this.neckT - dt);
      if (Math.random() < dt * 4.5) {
        this.emitBurst('sweat', this.pepaX + (Math.random() < 0.5 ? -48 : 48), PEPA_MOUTH_Y - 54, 1);
      }
    }

    // Pohyb zaměřovacího křížku a hlavně
    this.aimX = lerp(this.aimX, this.aimTargetX, clamp(dt * (7.5 * Math.sqrt(this.tempo)), 0, 1));
    const tip = this.getBarrelTip(this.aimX);
    this.barrelAngle = tip.ang;

    // Odpočet dalšího výstřelu
    this.fireCooldown -= dt;
    if (this.fireCooldown <= 0) {
      this.fireProjectile(this.nextKind, this.aimTargetX);
      this.queueNextShot(false);
    }

    // Let projektilů a reakce Pepovy tlamy
    let nearestThreat = 0;
    for (const pr of this.projectiles) {
      pr.t += dt;
      pr.rot += pr.spin * dt;
      const frac = pr.t / pr.dur;
      if (frac > 0.35 && frac < 1.0 && Math.abs(pr.targetX - this.pepaX) < 115 && pr.kind !== 'grenade') {
        nearestThreat = Math.max(nearestThreat, frac);
      }
      if (pr.t >= pr.dur && !pr.done) {
        pr.done = true;
        this.handleImpact(pr);
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.done);

    const targetMouth = this.isMouthBlocked() ? 0.1 : clamp(0.22 + nearestThreat * 0.85, 0.22, 1.0);
    this.mouthOpen = lerp(this.mouthOpen, targetMouth, clamp(dt * 14, 0, 1));
  }

  // ---------- INPUT ----------
  onDown(p) {
    if (!p) return;
    const U = this.ui;
    if (this.phase === 'intro') {
      if (hit(U.esStart, p)) return this.startRun();
      if (hit(U.esBack, p)) { safeSfx(this.sfx, 'click'); this.onExit(); }
      return;
    }
    if (this.phase === 'pause') {
      if (hit(U.epResume, p)) { safeSfx(this.sfx, 'click'); this.phase = 'play'; safeSfx(this.sfx, 'music', 'bgm'); return; }
      if (hit(U.epMenu, p)) { safeSfx(this.sfx, 'click'); safeSfx(this.sfx, 'music', null); this.onExit(); return; }
      return;
    }
    if (this.phase === 'gameover') {
      if (hit(U.esRetry, p)) return this.startRun();
      if (hit(U.esMenu, p)) { safeSfx(this.sfx, 'click'); safeSfx(this.sfx, 'music', null); this.onExit(); return; }
      return;
    }
    if (this.phase !== 'play') return;

    if (hit(U.esPause, p)) { safeSfx(this.sfx, 'click'); this.phase = 'pause'; safeSfx(this.sfx, 'music', null); return; }
    if (hit(U.esMute, p)) {
      this.G.save.muted = !this.G.save.muted;
      safeSfx(this.sfx, 'setMuted', this.G.save.muted);
      this.persist();
      return;
    }
    this.dragging = true;
    this.lastDragX = p.x;
    // Okamžitý responzivní přesun směrem k prstu při ťuknutí do pole
    const nextX = clamp(p.x, PEPA_MIN_X, PEPA_MAX_X);
    this.pepaVx = (nextX - this.pepaX) * 8;
    this.pepaX = nextX;
  }

  onMove(p, forceActive = false) {
    if (!p || this.phase !== 'play') return;
    if (!this.dragging && !forceActive) return;
    const prevX = this.pepaX;
    if (this.lastDragX !== null) {
      const dx = p.x - this.lastDragX;
      this.pepaX = clamp(this.pepaX + dx * 1.05, PEPA_MIN_X, PEPA_MAX_X);
    } else {
      this.pepaX = clamp(p.x, PEPA_MIN_X, PEPA_MAX_X);
    }
    this.lastDragX = p.x;
    this.pepaVx = (this.pepaX - prevX) * 42;
  }

  onUp() {
    this.dragging = false;
    this.lastDragX = null;
  }

  onKey(ev, down) {
    if (!ev) return;
    if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') this.keys.left = down;
    if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') this.keys.right = down;
    if (down && (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P')) {
      if (this.phase === 'play') { this.phase = 'pause'; safeSfx(this.sfx, 'music', null); }
      else if (this.phase === 'pause') { this.phase = 'play'; safeSfx(this.sfx, 'music', 'bgm'); }
    }
  }

  // ---------- RENDER ----------
  draw(ctx) {
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake * 18, (Math.random() - 0.5) * this.shake * 18);
    }

    // 1. Podvečerní zlatavý dvorek za kurníkem
    this.drawBackyard(ctx);

    // 2. Zaměřovací křížek v rovině Pepovy tlamy (za projektily, ale nad pozadím)
    if (this.phase === 'play' || this.phase === 'pause') {
      this.drawCrosshair(ctx);
    }

    // 3. Pepa lasičák (včetně celé slepice v tlamě / trpaslíka v krku / granátového zezelenání!)
    this.drawPepa(ctx);

    // 4. Letící projektily v perspektivě z hlavně vpřed
    this.drawProjectiles(ctx);

    // 5. Vyplivnutý granát při konci kola
    if (this.spitObj) {
      this.drawSpitGrenade(ctx, this.spitObj);
    }

    // 6. Částice, kouřové kroužky a komiksové hlášky
    this.drawSmokeRings(ctx);
    this.drawParticles(ctx);
    this.drawPopups(ctx);

    // 7. Kutilská kovová hlaveň z pohledu střelce dole uprostřed
    this.drawBarrel(ctx);

    // 8. Krátký záblesk obrazovky při zásahu / granátu
    if (this.flash > 0.01) {
      ctx.fillStyle = this.phase === 'grenade_gag'
        ? 'rgba(140,255,70,' + (this.flash * 0.34).toFixed(3) + ')'
        : 'rgba(255,245,190,' + (this.flash * 0.28).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();

    // 9. HUD a překryvné karty (bez otřesu kamery)
    if (this.phase !== 'intro') this.drawHUD(ctx);
    if (this.phase === 'intro') this.drawIntro(ctx);
    else if (this.phase === 'pause') this.drawPause(ctx);
    else if (this.phase === 'gameover') this.drawGameOver(ctx);
  }

  drawBackyard(ctx) {
    const bg = esImg(this.G, 'bg');
    if (bg) {
      ctx.drawImage(bg, 0, 0, W, H);
    } else {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#181326');
      sky.addColorStop(0.45, '#593332');
      sky.addColorStop(1, '#182414');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
    }

    // Živé teplé pulzování lucerny na kurníku vlevo
    const flicker = 0.85 + 0.15 * Math.sin(this.t * 6.4) + 0.06 * Math.sin(this.t * 17.3);
    const lGlow = ctx.createRadialGradient(68, 290, 8, 68, 290, 175);
    lGlow.addColorStop(0, 'rgba(255,205,95,' + (0.26 * flicker).toFixed(3) + ')');
    lGlow.addColorStop(0.45, 'rgba(255,145,45,' + (0.10 * flicker).toFixed(3) + ')');
    lGlow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = lGlow;
    ctx.fillRect(0, 110, 260, 360);

    // Teplé dopadové světlo na vyšlapané cestičce pod Pepou
    const pathGlow = ctx.createRadialGradient(W * 0.44, PEPA_BASE_Y - 10, 18, W * 0.44, PEPA_BASE_Y - 10, 220);
    pathGlow.addColorStop(0, 'rgba(255,190,90,0.12)');
    pathGlow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = pathGlow;
    ctx.fillRect(0, 400, W, 240);

    // Světlušky / zlatá prachová smítka v podvečerním vzduchu
    for (const m of this.motes) {
      const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(this.t * 2.8 + m.ph));
      const gr = ctx.createRadialGradient(m.x, m.y, 0.5, m.x, m.y, m.r * 3.4);
      gr.addColorStop(0, 'rgba(255,244,160,' + a.toFixed(2) + ')');
      gr.addColorStop(0.4, 'rgba(255,200,80,' + (a * 0.45).toFixed(2) + ')');
      gr.addColorStop(1, 'rgba(255,180,50,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jemná temná komiksová viněta pro hloubku scény (zvýrazní Pepu, křížek i hlaveň)
    const vig = ctx.createRadialGradient(W / 2, H * 0.48, 170, W / 2, H * 0.5, 580);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.75, 'rgba(8,6,12,0.14)');
    vig.addColorStop(1, 'rgba(6,4,10,0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  drawCrosshair(ctx) {
    const x = this.aimX;
    const y = this.aimY;
    const imminent = this.fireCooldown <= this.lockT;
    const isDanger = this.nextKind === 'grenade';
    const isChicken = this.nextKind === 'chicken';
    const isGnome = this.nextKind === 'gnome' || this.nextKind === 'boot' || this.nextKind === 'pot';

    const pulse = imminent ? 1 + Math.sin(this.t * 36) * 0.14 : 1;
    const col = isDanger ? '#ff2a3c'
      : imminent ? '#ff3b3b'
      : isChicken ? '#ffae00'
      : isGnome ? '#d6683a'
      : '#ffe600';

    // Přerušovaná zaměřovací dráha od hlavně ke křížku (v logických souřadnicích před translate)
    ctx.save();
    const tip = this.getBarrelTip(x);
    ctx.strokeStyle = isDanger ? 'rgba(255,42,60,0.42)' : 'rgba(255,235,130,0.28)';
    ctx.lineWidth = isDanger ? 3 : 2.2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    // Tmavý obrys pro 100% čitelnost nad pozadím
    const r = imminent ? 34 : 40;
    ctx.strokeStyle = 'rgba(18,11,8,0.8)';
    ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();

    // Hlavní sniper křížek
    ctx.strokeStyle = col;
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();

    // Nitkový kříž s mezerou uprostřed
    ctx.beginPath();
    ctx.moveTo(-r - 12, 0); ctx.lineTo(-10, 0);
    ctx.moveTo(10, 0); ctx.lineTo(r + 12, 0);
    ctx.moveTo(0, -r - 12); ctx.lineTo(0, -10);
    ctx.moveTo(0, 10); ctx.lineTo(0, r + 12);
    ctx.stroke();

    // Středová tečka
    ctx.fillStyle = imminent || isDanger ? '#ff2a3c' : col;
    ctx.beginPath(); ctx.arc(0, 0, imminent ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();

    // Varovný štítek u granátu
    if (isDanger) {
      comicText(ctx, 'POZOR GRANÁT!', 0, -r - 20, 19, '#ff4545', INK, { lw: 4.5 });
    }
    ctx.restore();
  }

  // ---------- PEPA LASIČÁK (malířský komiksový sprite + všechny 4 gagy!) ----------
  drawPepa(ctx) {
    const x = this.pepaX;
    const bob = this.phase === 'play' ? Math.abs(Math.sin(this.pepaStep)) * 7 : Math.sin(this.t * 3) * 3;
    const y = PEPA_BASE_Y - bob;

    const isChewing = this.chewT > 0;
    const isNeck = this.neckT > 0;
    const isGrenadeGag = this.phase === 'grenade_gag';
    const isSwelling = isGrenadeGag && this.gagT < GRENADE_SWELL_T;
    const isSpitting = isGrenadeGag && this.gagT >= GRENADE_SWELL_T;

    const pepaHungry = esImg(this.G, 'pepaHungry');
    const pepaBarf = esImg(this.G, 'pepaBarf');

    ctx.save();
    ctx.translate(x, y);

    // Hluboký malířský vržený stín pod Pepovými tlapkami na hliněné cestičce
    const shGrad = ctx.createRadialGradient(0, bob + 4, 8, 0, bob + 4, 72);
    shGrad.addColorStop(0, 'rgba(10,5,2,0.68)');
    shGrad.addColorStop(0.65, 'rgba(12,6,3,0.34)');
    shGrad.addColorStop(1, 'rgba(12,6,3,0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(0, bob + 4, 72, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(this.pepaLean);

    // Rozměry malířského Pepy: výška 208px, nohy přesně na y=6, otevřená tlama přesně na y=-146 (~PEPA_MOUTH_Y)
    const ph = 208;
    const pw = pepaHungry ? ph * (pepaHungry.naturalWidth / pepaHungry.naturalHeight) : 160;
    const baseTopY = -ph + 12;

    if (isSpitting && pepaBarf) {
      // Zezelenalý vykulený malířský Pepa při vyplivování granátu (spodní nohy a ocas plynule navazují na bustu!)
      const bh = 152;
      const bw = bh * (pepaBarf.naturalWidth / pepaBarf.naturalHeight);
      const jitterX = (Math.random() - 0.5) * 4;
      const jitterY = (Math.random() - 0.5) * 3;
      ctx.save();
      ctx.translate(jitterX, jitterY);
      const gHalo = ctx.createRadialGradient(0, -104, 14, 0, -104, 114);
      gHalo.addColorStop(0, 'rgba(130,245,65,0.28)');
      gHalo.addColorStop(1, 'rgba(130,245,65,0)');
      ctx.fillStyle = gHalo;
      ctx.beginPath(); ctx.arc(0, -104, 114, 0, Math.PI * 2); ctx.fill();
      if (pepaHungry) {
        // Spodní polovina těla (nohy a ocas na hliněné cestičce)
        const sH = pepaHungry.naturalHeight;
        const sW = pepaHungry.naturalWidth;
        ctx.drawImage(pepaHungry, 0, sH * 0.56, sW, sH * 0.44, -pw / 2, baseTopY + ph * 0.56, pw, ph * 0.44);
      }
      ctx.drawImage(pepaBarf, -bw * 0.45, -ph + 6, bw, bh);
      ctx.restore();
    } else if (isNeck && pepaHungry) {
      // ---------- GAG 3: ZAHRADNÍ TRPASLÍK / NEJEDLÝ KUS PROJÍŽDÍ CHLUPATÝM KRKEM ----------
      const neckProg = clamp(1 - this.neckT / this.neckDur, 0, 1);
      const stretch = 74;
      const srcW = pepaHungry.naturalWidth;
      const srcH = pepaHungry.naturalHeight;
      const splitRatio = 0.315;
      const srcSplitY = Math.round(srcH * splitRatio);
      const dstSplitY = baseTopY + ph * splitRatio;

      const shakeX = Math.sin(this.t * 42) * 2.2;
      ctx.save();
      ctx.translate(shakeX, 0);

      // 1) Spodní část malířského Pepy (tělo, náprsenka, nohy, ocas)
      ctx.drawImage(
        pepaHungry,
        0, srcSplitY + 10, srcW, srcH - (srcSplitY + 10),
        -pw / 2, dstSplitY + 4, pw, ph * (1 - splitRatio) - 4
      );

      // 2) Roztáhnutý chlupatý malířský krk s jasně čitelným obrysem trpaslíka UVNITŘ!
      this.drawStretchedNeckWithObject(
        ctx,
        dstSplitY - stretch - 2,
        dstSplitY + 20,
        neckProg,
        this.neckKind
      );

      // 3) Horní část malířského Pepy (hlava posunutá nahoru o stretch, zaobleně oříznutá pod bradou bez ostrého švu!)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(2, baseTopY - stretch + ph * 0.16, pw * 0.34, ph * 0.175, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(
        pepaHungry,
        0, 0, srcW, srcSplitY + 18,
        -pw / 2, baseTopY - stretch, pw, ph * splitRatio + 7
      );
      ctx.restore();

      // 4) Obří vykulené oči s žilkami + pot na posunuté hlavě!
      this.drawPoppingEyesOverlay(ctx, 2, baseTopY - stretch + 31, true, 1.0);
      ctx.restore();
    } else if (pepaHungry) {
      // ---------- NORMÁLNÍ HLADOVÝ PEPA / SLEPICE V TLAMĚ / NAFOUKNUTÍ PŘED GRANÁTEM ----------
      const chewSq = isChewing ? Math.sin(this.t * 22) * 0.055 : 0;
      const openSq = (!isChewing && !isSwelling) ? this.mouthOpen * 0.035 : 0;
      const swellX = isSwelling ? 1 + (this.gagT / GRENADE_SWELL_T) * 0.48 : (1 + chewSq + openSq);
      const swellY = isSwelling ? 1 + (this.gagT / GRENADE_SWELL_T) * 0.14 : (1 - chewSq * 0.7 - openSq * 0.5);

      ctx.save();
      ctx.scale(swellX, swellY);
      if (isSwelling) {
        ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4);
      }
      ctx.drawImage(pepaHungry, -pw / 2, baseTopY, pw, ph);

      if (isSwelling) {
        const gProg = clamp(this.gagT / GRENADE_SWELL_T, 0, 1);
        const glow = ctx.createRadialGradient(0, -86, 6, 0, -86, 68);
        glow.addColorStop(0, 'rgba(255,235,70,' + (0.45 + gProg * 0.45).toFixed(2) + ')');
        glow.addColorStop(0.45, 'rgba(135,235,45,' + (0.35 + gProg * 0.35).toFixed(2) + ')');
        glow.addColorStop(1, 'rgba(90,190,30,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, -86, 68, 0, Math.PI * 2); ctx.fill();
        this.drawPoppingEyesOverlay(ctx, 2, baseTopY + 31, true, 1.05);
      }

      if (isChewing) {
        this.drawPoppingEyesOverlay(ctx, 2, baseTopY + 31, true, 1.08);
        this.drawChickenCloggedMouth(ctx, 2, baseTopY + 51);
      }
      ctx.restore();
    }

    // ---------- INDIKÁTOR PŘEŽVYKOVÁNÍ / PRŮJEZDU KRKEM ----------
    if (isChewing || isNeck) {
      const ratio = isChewing ? clamp(this.chewT / this.chewDur, 0, 1) : clamp(this.neckT / this.neckDur, 0, 1);
      const barY = isNeck ? (baseTopY - 94) : (baseTopY - 22);
      const bw = 128, bh = 12;
      ctx.fillStyle = 'rgba(14,9,7,0.88)';
      rr(ctx, -bw / 2 - 2, barY - 2, bw + 4, bh + 4, 7);
      ctx.fill();
      ctx.fillStyle = isChewing ? '#ffbe0b' : '#ff5964';
      rr(ctx, -bw / 2, barY, Math.max(8, bw * ratio), bh, 5);
      ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = INK;
      rr(ctx, -bw / 2, barY, bw, bh, 5); ctx.stroke();

      const lbl = isChewing ? 'ŽVEJKÁ SLEPICI!'
        : this.neckKind === 'gnome' ? 'TRPASLÍK V KRKU!'
        : this.neckKind === 'boot' ? 'BOTA V KRKU!' : 'KVĚTINÁČ V KRKU!';
      comicText(ctx, lbl, 0, barY - 12, 16, isChewing ? '#ffe066' : '#ff9ca3', INK, { lw: 4 });
    }

    ctx.restore();
  }

  drawPoppingEyesOverlay(ctx, cx, cy, bloodshot = true, scale = 1.0) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    const twitch = Math.sin(this.t * 34) * 1.4;
    for (const side of [-1, 1]) {
      const ex = side * 16;
      const ey = side === -1 ? 1 : -1;
      ctx.fillStyle = 'rgba(18,10,6,0.55)';
      ctx.beginPath(); ctx.arc(ex, ey + 2, 12.5, 0, Math.PI * 2); ctx.fill();
      const eg = ctx.createRadialGradient(ex - 3, ey - 3, 2, ex, ey, 12);
      eg.addColorStop(0, '#ffffff');
      eg.addColorStop(0.75, '#f2e8dc');
      eg.addColorStop(1, '#c8b39e');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(ex, ey, 11.5, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();

      if (bloodshot) {
        ctx.strokeStyle = '#d92638';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(ex - 9 * side, ey - 3); ctx.lineTo(ex - 4 * side, ey - 1);
        ctx.moveTo(ex - 8 * side, ey + 5); ctx.lineTo(ex - 3 * side, ey + 2);
        ctx.moveTo(ex + 8 * side, ey - 5); ctx.lineTo(ex + 4 * side, ey - 2);
        ctx.stroke();
      }
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + twitch * side, ey + Math.cos(this.t * 28) * 1.3, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ex + twitch * side - 1.1, ey - 1.2, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const side of [-1, 1]) {
      const sy = -10 + ((this.t * 48 + (side > 0 ? 10 : 0)) % 24);
      ctx.fillStyle = '#7fe7ff';
      ctx.beginPath();
      ctx.arc(side * 34, sy, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.restore();
  }

  drawChickenCloggedMouth(ctx, mx, my) {
    const chew = Math.sin(this.t * 22);
    const chickenImg = esImg(this.G, 'chicken');
    ctx.save();
    ctx.translate(mx, my);

    for (const side of [-1, 1]) {
      const cg = ctx.createRadialGradient(side * 22, -2, 3, side * 24, 0, 18);
      cg.addColorStop(0, '#9e6b40');
      cg.addColorStop(0.7, '#5c381c');
      cg.addColorStop(1, '#331d0e');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(side * 24, 0 + chew * 1.5, 14, 12, side * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    }

    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.translate(-22, -2 + chew * 2);
      ctx.rotate(-0.55 + i * 0.26 + Math.sin(this.t * 20 + i) * 0.14);
      const fg = ctx.createLinearGradient(-34, 0, 0, 0);
      fg.addColorStop(0, i % 2 ? '#fff4d6' : '#f29f3d');
      fg.addColorStop(0.65, i % 2 ? '#d98a36' : '#a84f18');
      fg.addColorStop(1, '#5c280b');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.ellipse(-20, 0, 20, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.restore();
    }

    for (const k of [-1, 1]) {
      ctx.save();
      ctx.translate(22, k * 5 + chew * 2);
      ctx.rotate(k * 0.24 + Math.sin(this.t * 28 + k) * 0.28);
      ctx.strokeStyle = INK; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(22, 0);
      ctx.moveTo(16, 0); ctx.lineTo(27, -7);
      ctx.moveTo(16, 0); ctx.lineTo(28, 1);
      ctx.moveTo(16, 0); ctx.lineTo(25, 8);
      ctx.stroke();
      ctx.strokeStyle = '#ffb81c'; ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, 25 + chew * 1.8, 18 - chew * 1.2, 0, 0, Math.PI * 2);
    ctx.save();
    ctx.clip();
    if (chickenImg) {
      ctx.drawImage(chickenImg, -36, -30, 72, 64);
    } else {
      ctx.fillStyle = '#c96f24';
      ctx.fillRect(-30, -24, 60, 48);
    }
    const lipSh = ctx.createLinearGradient(0, -18, 0, 18);
    lipSh.addColorStop(0, 'rgba(20,8,4,0.65)');
    lipSh.addColorStop(0.28, 'rgba(20,8,4,0)');
    lipSh.addColorStop(0.75, 'rgba(20,8,4,0)');
    lipSh.addColorStop(1, 'rgba(20,8,4,0.65)');
    ctx.fillStyle = lipSh;
    ctx.fillRect(-30, -22, 60, 44);
    ctx.restore();
    ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  drawStretchedNeckWithObject(ctx, topY, botY, prog, kind) {
    const objY = lerp(topY + 26, botY - 22, prog);
    const gnomeImg = esImg(this.G, 'gnome');
    ctx.save();

    const neckPath = () => {
      ctx.beginPath();
      ctx.moveTo(-22, topY);
      if (kind === 'gnome') {
        ctx.lineTo(-14, objY - 38);
        ctx.lineTo(-22, objY - 12);
        ctx.quadraticCurveTo(-36, objY + 2, -33, objY + 20);
        ctx.quadraticCurveTo(-30, objY + 34, -22, botY);
        ctx.lineTo(22, botY);
        ctx.quadraticCurveTo(30, objY + 34, 33, objY + 20);
        ctx.quadraticCurveTo(36, objY + 2, 22, objY - 12);
        ctx.lineTo(14, objY - 38);
      } else if (kind === 'boot') {
        ctx.lineTo(-22, objY - 24);
        ctx.lineTo(-22, objY + 6);
        ctx.quadraticCurveTo(-24, objY + 24, -18, botY);
        ctx.lineTo(22, botY);
        ctx.quadraticCurveTo(44, objY + 22, 42, objY + 6);
        ctx.lineTo(24, objY - 2);
        ctx.lineTo(22, objY - 24);
      } else {
        ctx.lineTo(-32, objY - 18);
        ctx.lineTo(-25, objY + 22);
        ctx.lineTo(-20, botY);
        ctx.lineTo(20, botY);
        ctx.lineTo(25, objY + 22);
        ctx.lineTo(32, objY - 18);
      }
      ctx.lineTo(22, topY);
      ctx.closePath();
    };

    const furGrad = ctx.createLinearGradient(-34, 0, 34, 0);
    furGrad.addColorStop(0, '#2a180b');
    furGrad.addColorStop(0.22, '#5c381c');
    furGrad.addColorStop(0.5, '#7a4d28');
    furGrad.addColorStop(0.78, '#543217');
    furGrad.addColorStop(1, '#241308');
    neckPath();
    ctx.fillStyle = furGrad;
    ctx.fill();

    ctx.save();
    neckPath();
    ctx.clip();

    const bibGrad = ctx.createLinearGradient(-14, 0, 14, 0);
    bibGrad.addColorStop(0, 'rgba(215,184,132,0)');
    bibGrad.addColorStop(0.3, 'rgba(232,206,158,0.62)');
    bibGrad.addColorStop(0.7, 'rgba(232,206,158,0.62)');
    bibGrad.addColorStop(1, 'rgba(215,184,132,0)');
    ctx.fillStyle = bibGrad;
    ctx.fillRect(-16, topY, 32, botY - topY);

    ctx.save();
    ctx.translate(0, objY);
    if (kind === 'gnome' && gnomeImg) {
      ctx.globalAlpha = 0.72;
      const gh = 78;
      const gw = gh * (gnomeImg.naturalWidth / gnomeImg.naturalHeight);
      ctx.drawImage(gnomeImg, -gw / 2, -gh / 2 - 4, gw, gh);
      ctx.globalAlpha = 0.36;
      ctx.fillStyle = '#6e4320';
      ctx.fillRect(-38, -46, 76, 92);
    } else if (kind === 'boot') {
      ctx.globalAlpha = 0.65;
      this.drawProjectileSprite(ctx, 'boot', this.t);
    } else {
      ctx.globalAlpha = 0.65;
      this.drawProjectileSprite(ctx, 'pot', this.t);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(28,15,6,0.42)';
    ctx.lineWidth = 1.6;
    for (let ry = topY + 10; ry < botY - 8; ry += 11) {
      ctx.beginPath();
      ctx.moveTo(-26, ry);
      ctx.quadraticCurveTo(0, ry + 3.5, 26, ry);
      ctx.stroke();
    }
    const rim = ctx.createLinearGradient(-34, 0, 34, 0);
    rim.addColorStop(0, 'rgba(12,6,2,0.58)');
    rim.addColorStop(0.24, 'rgba(12,6,2,0)');
    rim.addColorStop(0.76, 'rgba(12,6,2,0)');
    rim.addColorStop(1, 'rgba(12,6,2,0.58)');
    ctx.fillStyle = rim;
    ctx.fillRect(-40, topY, 80, botY - topY);
    ctx.restore();

    // Obrys pouze po bocích krku (nahoře a dole plynule navazuje do hlavy a trupu!)
    neckPath();
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Plynulý srstnatý přechod dole u ramen přes napojení krku a náprsenky
    const blendG = ctx.createLinearGradient(0, botY - 12, 0, botY + 4);
    blendG.addColorStop(0, 'rgba(92,56,28,0)');
    blendG.addColorStop(1, 'rgba(72,42,18,0.88)');
    ctx.fillStyle = blendG;
    ctx.beginPath();
    ctx.ellipse(0, botY - 2, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ---------- PROJEKTILY V PERSPEKTIVĚ ----------
  drawProjectiles(ctx) {
    // Kresli od nejdále k nejblíže
    const list = [...this.projectiles].sort((a, b) => (b.t / b.dur) - (a.t / a.dur));
    for (const pr of list) {
      const u = clamp(pr.t / pr.dur, 0, 1);
      // Letí v perspektivě z hlavně (velký, scale 1.45) směrem k Pepovi (scale 0.72) s parabolickým obloukem
      const x = lerp(pr.startX, pr.targetX, u);
      const arc = Math.sin(u * Math.PI) * 92;
      const y = lerp(pr.startY, pr.targetY, u) - arc;
      const sc = lerp(1.42, 0.78, Math.pow(u, 0.78));

      // Stín projektilu na trávníku
      ctx.save();
      const shadowY = lerp(H - 120, PEPA_BASE_Y - 6, u);
      ctx.fillStyle = 'rgba(12,8,4,' + (0.14 + u * 0.25).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(x, shadowY, 22 * sc, 7 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      ctx.rotate(pr.rot);
      this.drawProjectileSprite(ctx, pr.kind, this.t);
      ctx.restore();
    }
  }

  drawProjectileSprite(ctx, kind, t) {
    if (kind === 'egg_white' || kind === 'egg_brown' || kind === 'egg_gold') {
      const isGold = kind === 'egg_gold';
      const isBrown = kind === 'egg_brown';
      const cHi = isGold ? '#fff9bf' : isBrown ? '#f0b87a' : '#ffffff';
      const cMid = isGold ? '#f5b800' : isBrown ? '#bf7238' : '#efe7d6';
      const cSh = isGold ? '#9e5d00' : isBrown ? '#6b3814' : '#a89a82';

      if (isGold) {
        const ga = ctx.createRadialGradient(0, 0, 6, 0, 0, 32);
        ga.addColorStop(0, 'rgba(255,230,70,0.55)');
        ga.addColorStop(1, 'rgba(255,200,0,0)');
        ctx.fillStyle = ga;
        ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.fill();
      }

      const eggPath = () => {
        ctx.beginPath();
        ctx.moveTo(0, -23);
        ctx.bezierCurveTo(13, -22, 19, -4, 17, 10);
        ctx.bezierCurveTo(15, 20, 8, 23, 0, 23);
        ctx.bezierCurveTo(-8, 23, -15, 20, -17, 10);
        ctx.bezierCurveTo(-19, -4, -13, -22, 0, -23);
        ctx.closePath();
      };

      const eg = ctx.createRadialGradient(-6, -9, 2, 2, 4, 28);
      eg.addColorStop(0, cHi);
      eg.addColorStop(0.55, cMid);
      eg.addColorStop(1, cSh);
      eggPath();
      ctx.fillStyle = eg;
      ctx.fill();

      ctx.save();
      eggPath();
      ctx.clip();
      ctx.fillStyle = isGold ? 'rgba(255,250,180,0.35)' : 'rgba(255,215,150,0.22)';
      ctx.beginPath(); ctx.ellipse(4, 19, 13, 6, -0.15, 0, Math.PI * 2); ctx.fill();
      if (isBrown) {
        ctx.fillStyle = 'rgba(72,32,8,0.28)';
        for (const [sx, sy, sr] of [[-5, 4, 1.5], [6, -3, 1.8], [2, 11, 1.3], [-8, -6, 1.2], [9, 6, 1.4]]) {
          ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();

      eggPath();
      ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.beginPath();
      ctx.ellipse(-6, -10, 4.2, 8.2, -0.32, 0, Math.PI * 2);
      ctx.fill();
      if (isGold) {
        const sp = 0.7 + 0.3 * Math.sin(t * 14);
        ctx.fillStyle = '#fffce0';
        ctx.save();
        ctx.translate(10, -14);
        ctx.scale(sp, sp);
        ctx.beginPath();
        ctx.moveTo(0, -8); ctx.lineTo(2.2, -2.2); ctx.lineTo(8, 0); ctx.lineTo(2.2, 2.2);
        ctx.lineTo(0, 8); ctx.lineTo(-2.2, 2.2); ctx.lineTo(-8, 0); ctx.lineTo(-2.2, -2.2);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (kind === 'chicken') {
      const im = esImg(this.G, 'chicken');
      if (im) {
        const flap = 1 + Math.sin(t * 24) * 0.06;
        const h = 76;
        const w = h * (im.naturalWidth / im.naturalHeight);
        ctx.save();
        ctx.scale(flap, 2 - flap);
        ctx.drawImage(im, -w / 2, -h / 2, w, h);
        ctx.restore();
        return;
      }
    }

    if (kind === 'gnome') {
      const im = esImg(this.G, 'gnome');
      if (im) {
        const h = 84;
        const w = h * (im.naturalWidth / im.naturalHeight);
        ctx.drawImage(im, -w / 2, -h / 2, w, h);
        return;
      }
    }

    if (kind === 'grenade') {
      const im = esImg(this.G, 'grenade');
      const danger = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
      danger.addColorStop(0, 'rgba(255,60,30,' + (0.38 + 0.16 * Math.sin(t * 26)).toFixed(2) + ')');
      danger.addColorStop(1, 'rgba(255,40,20,0)');
      ctx.fillStyle = danger;
      ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();

      if (im) {
        const h = 78;
        const w = h * (im.naturalWidth / im.naturalHeight);
        ctx.drawImage(im, -w / 2, -h / 2, w, h);
        const sp = 0.75 + 0.4 * Math.sin(t * 36);
        ctx.save();
        ctx.translate(w * 0.31, -h * 0.16);
        ctx.scale(sp, sp);
        ctx.fillStyle = '#fff5a0';
        ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
    }

    if (kind === 'boot') {
      const bg = ctx.createLinearGradient(-16, -24, 24, 24);
      bg.addColorStop(0, '#8a5934');
      bg.addColorStop(0.55, '#59361c');
      bg.addColorStop(1, '#2b180b');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-14, -24); ctx.lineTo(8, -24); ctx.lineTo(10, 4);
      ctx.quadraticCurveTo(28, 6, 26, 20); ctx.lineTo(-16, 20); ctx.closePath();
      ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#1f1610';
      rr(ctx, -18, 16, 46, 7, 3); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d4b483'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(4, -14); ctx.lineTo(11, -11);
      ctx.moveTo(4, -6); ctx.lineTo(11, -3);
      ctx.stroke();
      return;
    }

    const pg = ctx.createLinearGradient(-22, 0, 22, 0);
    pg.addColorStop(0, '#7d3418');
    pg.addColorStop(0.32, '#de7745');
    pg.addColorStop(0.72, '#b34f25');
    pg.addColorStop(1, '#5e230e');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(-20, -14); ctx.lineTo(20, -14); ctx.lineTo(13, 22); ctx.lineTo(-13, 22); ctx.closePath();
    ctx.fill(); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke();
    rr(ctx, -24, -22, 48, 11, 4); ctx.fill(); ctx.stroke();
  }

  drawSpitGrenade(ctx, sp) {
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.scale(sp.scale, sp.scale);
    ctx.rotate(sp.rot);
    this.drawProjectileSprite(ctx, 'grenade', this.t);
    ctx.restore();
  }

  // ---------- KUTILSKÁ MALOVANÁ HLAVEŇ Z POHLEDU STŘELCE ----------
  drawBarrel(ctx) {
    const cannon = esImg(this.G, 'cannon');
    ctx.save();
    ctx.translate(BARREL_PIVOT_X, BARREL_PIVOT_Y);
    ctx.rotate(this.barrelAngle);
    const kick = this.recoil * 28;
    ctx.translate(0, kick);

    if (this.muzzleFlash > 0.05) {
      ctx.save();
      ctx.translate(0, -216);
      const s = 0.65 + this.muzzleFlash * 0.95;
      ctx.scale(s, s);
      const fg = ctx.createRadialGradient(0, 0, 6, 0, 0, 62);
      fg.addColorStop(0, 'rgba(255,252,200,0.95)');
      fg.addColorStop(0.45, 'rgba(255,150,30,0.8)');
      fg.addColorStop(1, 'rgba(255,80,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff5b5';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = i % 2 === 0 ? 52 : 18;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (cannon) {
      const ch = 264;
      const cw = ch * (cannon.naturalWidth / cannon.naturalHeight);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.68)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 8;
      ctx.drawImage(cannon, -cw * 0.44, -ch + 36, cw, ch);
      ctx.restore();

      const isSpecial = this.nextKind && this.nextKind !== 'egg_white' && this.nextKind !== 'egg_brown';
      if (isSpecial && (this.phase === 'play' || this.phase === 'pause')) {
        const winX = cw * 0.032;
        const winY = -ch + 36 + ch * 0.40;
        const isDanger = this.nextKind === 'grenade';
        ctx.save();
        ctx.translate(winX, winY);
        const pulse = isDanger ? 1 + Math.sin(this.t * 28) * 0.1 : 1;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = isDanger ? 'rgba(65,10,12,0.92)' : 'rgba(18,12,8,0.86)';
        rr(ctx, -23, -29, 46, 58, 10); ctx.fill();
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = isDanger ? '#ff3b3b' : '#ffe600';
        ctx.stroke();
        ctx.save();
        ctx.scale(0.56, 0.56);
        this.drawProjectileSprite(ctx, this.nextKind, this.t);
        ctx.restore();
        ctx.restore();
      }
    } else {
      ctx.fillStyle = '#3b3f46';
      rr(ctx, -40, -196, 80, 196, 8);
      ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    }

    ctx.restore();
  }

  drawSmokeRings(ctx) {
    ctx.save();
    for (const r of this.smokeRings) {
      ctx.globalAlpha = clamp(r.life / r.maxLife, 0, 1) * 0.65;
      ctx.strokeStyle = '#f3ead8';
      ctx.lineWidth = 5 * (r.life / r.maxLife);
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    ctx.save();
    for (const p of this.parts) {
      ctx.globalAlpha = clamp(p.life / (p.maxLife * 0.45), 0, 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      if (p.shape === 'feather') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.sz, p.sz * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      } else if (p.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(-p.sz, p.sz * 0.5); ctx.lineTo(0, -p.sz); ctx.lineTo(p.sz, p.sz * 0.4); ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      } else if (p.shape === 'drumstick') {
        // Vtipné kuřecí stehýnko vyletující při vyzvracení granátu!
        ctx.fillStyle = '#fff8e8';
        ctx.fillRect(-p.sz, -2.5, p.sz, 5);
        ctx.fillStyle = p.col;
        ctx.beginPath(); ctx.ellipse(p.sz * 0.35, 0, p.sz * 0.65, p.sz * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      } else if (p.shape === 'puff') {
        ctx.beginPath(); ctx.arc(0, 0, p.sz, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(0, 0, p.sz * 0.75, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  drawPopups(ctx) {
    ctx.save();
    for (const q of this.popups) {
      ctx.globalAlpha = clamp(1 - q.t / q.dur, 0, 1);
      comicText(ctx, q.text, q.x, q.y, q.size, q.col, INK, { lw: 5.5 });
    }
    ctx.restore();
  }

  // ---------- HUD ----------
  drawHUD(ctx) {
    const U = this.ui;
    const g = ctx.createLinearGradient(0, 0, 0, HUD_H);
    g.addColorStop(0, 'rgba(18,10,16,0.94)');
    g.addColorStop(1, 'rgba(28,16,22,0.82)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.fillStyle = NEON_Y;
    ctx.fillRect(0, HUD_H - 2, W, 2);

    U.esPause = { x: 8, y: 15, w: 40, h: 40 }; roundBtn(ctx, U.esPause, 'menu');
    U.esMute = { x: W - 48, y: 15, w: 40, h: 40 }; roundBtn(ctx, U.esMute, 'sound', !this.G.save.muted);

    // Skóre
    const sx = 62, sy = 12, sw = 214, sh = 46;
    ctx.save();
    ctx.fillStyle = 'rgba(20,10,18,0.92)'; rr(ctx, sx, sy, sw, sh, 14); ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = NEON_Y; ctx.stroke();
    const sc = 1 + this.scorePop * 0.16;
    ctx.translate(sx + sw / 2, sy + 24);
    ctx.scale(sc, sc);
    comicText(ctx, '★ ' + this.score + ' b.', 0, 2, 27, NEON_Y, INK, { lw: 5 });
    ctx.restore();

    // Kombo & tempo
    const cx = 286, cy = 14, cw = 196, ch = 42;
    ctx.fillStyle = 'rgba(20,10,18,0.88)'; rr(ctx, cx, cy, cw, ch, 12); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = this.combo >= 3 ? NEON_M : 'rgba(255,255,255,0.28)'; ctx.stroke();
    ctx.font = '800 14px ' + FONT_B;
    ctx.fillStyle = this.combo >= 3 ? '#ff9ee8' : '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('KOMBO ×' + this.combo + '  ·  ' + this.tempo.toFixed(1) + '×', cx + cw / 2, cy + 26);
  }

  // ---------- ÚVODNÍ KOMIKSOVÁ KARTA ----------
  drawIntro(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,4,12,0.58)';
    ctx.fillRect(0, 0, W, H);

    const pw = 456, ph = 568, px = (W - pw) / 2, py = 180;
    ctx.fillStyle = 'rgba(0,0,0,0.48)'; rr(ctx, px + 7, py + 9, pw, ph, 24); ctx.fill();
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 24); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 24);
    ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();

    comicText(ctx, 'SPECIÁL L10', W / 2, py + 34, 22, NEON_M, INK, { lw: 4 });
    comicText(ctx, 'STŘELBA VAJÍČKY', W / 2, py + 76, 44, NEON_Y, INK, { shadow: NEON_M, lw: 8 });
    comicText(ctx, 'DO LASIČÍ TLAMY', W / 2, py + 116, 34, '#fff', INK, { lw: 6.5 });

    ctx.font = '800 15px ' + FONT_B;
    ctx.fillStyle = '#24160e';
    ctx.textAlign = 'center';
    const introLines = wrap(ctx, 'Hlaveň pálí sama. Hýbej prstem Pepou a chytej do tlamy, co má cenu!', pw - 52);
    introLines.forEach((l, i) => ctx.fillText(l, W / 2, py + 150 + i * 21));

    // 4 mini komiksové řádky s ikonkami
    const rows = [
      { kind: 'egg_gold', title: 'Vejce (+10 / zlaté +35 b.)', desc: 'Základní žrádlo, roste kombo i Lup.' },
      { kind: 'chicken',  title: 'Celá slepice (+60 b.)',      desc: 'Balík bodů, ale ucpe mu hubu!' },
      { kind: 'gnome',    title: 'Zahradní trpaslík (0 b.)',   desc: 'Projede krkem ve svým obrysu a zdrží tě.' },
      { kind: 'grenade',  title: 'Zapálený granát (KONEC!)',   desc: 'Vyhni se, nebo letí ven i se slepicema!' },
    ];
    rows.forEach((row, i) => {
      const rx = px + 24, ry = py + 202 + i * 62, rw = pw - 48, rh = 54;
      ctx.fillStyle = i === 3 ? 'rgba(180,25,35,0.14)' : 'rgba(26,16,12,0.09)';
      rr(ctx, rx, ry, rw, rh, 12); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = i === 3 ? '#c92a2a' : 'rgba(18,11,8,0.28)'; ctx.stroke();
      ctx.save();
      ctx.translate(rx + 30, ry + rh / 2 + 2);
      ctx.scale(0.62, 0.62);
      this.drawProjectileSprite(ctx, row.kind, this.t);
      ctx.restore();
      ctx.textAlign = 'left';
      ctx.font = '900 15px ' + FONT_B;
      ctx.fillStyle = i === 3 ? '#a61e22' : '#1b110c';
      ctx.fillText(row.title, rx + 62, ry + 23);
      ctx.font = '700 13px ' + FONT_B;
      ctx.fillStyle = '#4a3525';
      ctx.fillText(row.desc, rx + 62, ry + 42);
    });

    this.ui.esStart = { x: px + 44, y: py + 458, w: pw - 88, h: 58 };
    button(ctx, this.ui.esStart, 'DO TOHO!', { size: 30, pulse: true });

    this.ui.esBack = { x: W / 2 - 96, y: py + 522, w: 192, h: 36 };
    button(ctx, this.ui.esBack, 'ZPĚT NA MAPU', { size: 17, alt: true });
    ctx.restore();
  }

  drawPause(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,2,10,0.62)'; ctx.fillRect(0, 0, W, H);
    const pw = 360, ph = 248, px = (W - pw) / 2, py = (H - ph) / 2;
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 20); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 20);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    comicText(ctx, 'PAUZA', W / 2, py + 48, 40, NEON_Y, INK, { shadow: NEON_M, lw: 7 });
    this.ui.epResume = { x: W / 2 - 120, y: py + 92, w: 240, h: 56 };
    button(ctx, this.ui.epResume, 'POKRAČOVAT', { size: 26, pulse: true });
    this.ui.epMenu = { x: W / 2 - 110, y: py + 166, w: 220, h: 50 };
    button(ctx, this.ui.epMenu, 'ZPĚT NA MAPU', { size: 22, alt: true });
    ctx.restore();
  }

  drawGameOver(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,4,12,0.72)';
    ctx.fillRect(0, 0, W, H);

    // Horní malířský komiksový panel: zezelenalý Pepa vyplivuje kouřící granát i se zbytkama slepic!
    const sx = 44, sy = HUD_H + 14, sw = W - 88, sh = 278;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, sx + 6, sy + 8, sw, sh, 20); ctx.fill();
    rr(ctx, sx, sy, sw, sh, 20);
    ctx.clip();

    const bg = esImg(this.G, 'bg');
    if (bg) {
      ctx.drawImage(bg, 0, 260, bg.naturalWidth, bg.naturalHeight * 0.45, sx, sy, sw, sh);
      ctx.fillStyle = 'rgba(18,12,24,0.48)';
      ctx.fillRect(sx, sy, sw, sh);
    } else {
      const sg = ctx.createLinearGradient(sx, sy, sx, sy + sh);
      sg.addColorStop(0, '#3a2234');
      sg.addColorStop(1, '#1d3017');
      ctx.fillStyle = sg;
      ctx.fillRect(sx, sy, sw, sh);
    }

    const puffBg = ctx.createRadialGradient(sx + 235, sy + 150, 14, sx + 235, sy + 150, 165);
    puffBg.addColorStop(0, 'rgba(150,255,70,0.34)');
    puffBg.addColorStop(0.55, 'rgba(195,215,175,0.22)');
    puffBg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = puffBg;
    ctx.fillRect(sx, sy, sw, sh);

    const barfImg = esImg(this.G, 'pepaBarf');
    if (barfImg) {
      const bh = 232;
      const bw = bh * (barfImg.naturalWidth / barfImg.naturalHeight);
      ctx.drawImage(barfImg, sx + 8, sy + sh - bh + 18, bw, bh);
    }

    const puffs = [
      { x: sx + 206, y: sy + 166, r: 26, c: 'rgba(145,220,90,0.52)' },
      { x: sx + 252, y: sy + 152, r: 36, c: 'rgba(218,224,205,0.56)' },
      { x: sx + 306, y: sy + 144, r: 44, c: 'rgba(235,232,218,0.52)' },
      { x: sx + 356, y: sy + 150, r: 34, c: 'rgba(190,195,180,0.42)' },
    ];
    for (const p of puffs) {
      const pg = ctx.createRadialGradient(p.x - 6, p.y - 6, 4, p.x, p.y, p.r);
      pg.addColorStop(0, p.c);
      pg.addColorStop(1, 'rgba(60,65,55,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    ctx.translate(sx + 344, sy + 156 + Math.sin(this.t * 6) * 5);
    ctx.rotate(0.26);
    ctx.scale(1.18, 1.18);
    this.drawProjectileSprite(ctx, 'grenade', this.t);
    ctx.restore();

    ctx.save();
    ctx.translate(sx + 252, sy + 216 + Math.cos(this.t * 5) * 4);
    ctx.rotate(-0.48);
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(-20, -4, 15, 8);
    ctx.beginPath(); ctx.arc(-20, -4, 4.5, 0, Math.PI * 2); ctx.arc(-20, 4, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    const dg = ctx.createRadialGradient(2, -4, 2, 6, 0, 18);
    dg.addColorStop(0, '#f2a449');
    dg.addColorStop(0.65, '#b85c1b');
    dg.addColorStop(1, '#5e2908');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.ellipse(7, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();

    const debris = [
      { x: sx + 228, y: sy + 94, rot: -0.6, kind: 'feather', c1: '#fff5df', c2: '#d99b4e' },
      { x: sx + 286, y: sy + 82, rot: 0.4, kind: 'feather', c1: '#f0a64c', c2: '#8c3f14' },
      { x: sx + 400, y: sy + 98, rot: 1.1, kind: 'feather', c1: '#fff5df', c2: '#c9883a' },
      { x: sx + 306, y: sy + 222, rot: -0.3, kind: 'feather', c1: '#e89d46', c2: '#7a3410' },
      { x: sx + 216, y: sy + 224, rot: 0.2, kind: 'shell', c1: '#fff9ec', c2: '#cfc2a8' },
      { x: sx + 382, y: sy + 228, rot: -0.8, kind: 'shell', c1: '#ffe666', c2: '#c48600' },
    ];
    for (const d of debris) {
      ctx.save();
      ctx.translate(d.x, d.y + Math.sin(this.t * 4 + d.x) * 3);
      ctx.rotate(d.rot);
      const gr = ctx.createLinearGradient(-14, 0, 14, 0);
      gr.addColorStop(0, d.c1); gr.addColorStop(1, d.c2);
      ctx.fillStyle = gr;
      if (d.kind === 'feather') {
        ctx.beginPath(); ctx.ellipse(0, 0, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(0, -10); ctx.lineTo(10, 6); ctx.closePath(); ctx.fill();
      }
      ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
      ctx.restore();
    }

    comicText(ctx, 'BLUUURGH! PTFUJ!', sx + sw - 126, sy + 36, 26, '#8cff54', INK, { lw: 5 });
    ctx.restore();

    ctx.lineWidth = 4.5; ctx.strokeStyle = INK;
    rr(ctx, sx, sy, sw, sh, 20); ctx.stroke();

    // Spodní výsledková karta
    const pw = 448, ph = 540, px = (W - pw) / 2, py = 382;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, px + 6, py + 8, pw, ph, 22); ctx.fill();
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22);
    ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();

    comicText(ctx, 'PTFUJ! GRANÁT VEN!', W / 2, py + 48, 42, '#ff4d5a', INK, { shadow: NEON_Y, lw: 8 });
    ctx.font = '800 15px ' + FONT_B;
    ctx.fillStyle = '#24160e';
    ctx.textAlign = 'center';
    wrap(ctx, '„Vyletěl i s peřím, skořápkama a zbytkama slepic! Ten čumák budu drhnout tejden.“', pw - 44)
      .forEach((l, i) => ctx.fillText(l, W / 2, py + 88 + i * 21));

    const bx = px + 26, by = py + 148, bw = pw - 52, bh = 186;
    ctx.fillStyle = '#1b0f1b'; rr(ctx, bx, by, bw, bh, 16); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = NEON_Y; ctx.stroke();
    ctx.font = '800 13px ' + FONT_B; ctx.fillStyle = '#ffb3e6';
    ctx.fillText('SKÓRE RYCHLOVKY', W / 2, by + 26);
    comicText(ctx, '★ ' + this.score, W / 2, by + 70, 52, NEON_Y, INK, { shadow: NEON_M, lw: 8 });
    if (this.newRecord) {
      comicText(ctx, 'NOVÝ REKORD!', W / 2, by + 106, 20, '#4dff91', INK, { lw: 4 });
    }
    ctx.font = '800 15px ' + FONT_B; ctx.fillStyle = '#9ce8a4';
    ctx.fillText('+' + this.lupAwarded + ' Lupu přistálo tvýmu Syčákovi!', W / 2, by + 134);
    ctx.font = '700 13.5px ' + FONT_B; ctx.fillStyle = '#f3e7d0';
    ctx.fillText(
      'Vejce: ' + this.eggsCaught + '  ·  Slepice: ' + this.chickensCaught + '  ·  Trpaslíci: ' + this.gnomesSwallowed + '  ·  Rekord: ' + (this.G.save.eggShooterBest || 0),
      W / 2, by + 164
    );

    this.ui.esRetry = { x: px + 36, y: py + 362, w: pw - 72, h: 64 };
    button(ctx, this.ui.esRetry, 'HRÁT ZNOVA', { size: 28, pulse: true });

    this.ui.esMenu = { x: W / 2 - 120, y: py + 446, w: 240, h: 54 };
    button(ctx, this.ui.esMenu, 'ZPĚT NA MAPU', { size: 22, alt: true });
    ctx.restore();
  }

  snapshot() {
    return {
      phase: this.phase,
      score: this.score,
      best: this.G.save.eggShooterBest || 0,
      lup: this.G.save.lup || 0,
      lupAwarded: this.lupAwarded,
      combo: this.combo,
      tempo: Number(this.tempo.toFixed(2)),
      pepaX: Math.round(this.pepaX),
      aimX: Math.round(this.aimX),
      nextKind: this.nextKind,
      chewT: Number(this.chewT.toFixed(2)),
      neckT: Number(this.neckT.toFixed(2)),
      neckKind: this.neckKind,
      gagT: Number(this.gagT.toFixed(2)),
      sootFace: this.sootFace,
      eggsCaught: this.eggsCaught,
      chickensCaught: this.chickensCaught,
      gnomesSwallowed: this.gnomesSwallowed,
      projectiles: this.projectiles.map((p) => ({ kind: p.kind, targetX: Math.round(p.targetX), frac: Number((p.t / p.dur).toFixed(2)) })),
      ui: this.ui,
    };
  }
}
