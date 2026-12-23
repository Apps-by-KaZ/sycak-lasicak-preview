import { CONFIG } from './config.js?v=20261223a';
import { hooks } from './hooks.js?v=20261223a';
import { loadLocale, t } from './i18n.js?v=20261223a';
import { Sfx } from './audio.js?v=20261223a';
import { World } from './world.js?v=20261223a';
import { Renderer } from './render.js?v=20261223a';
import { GardenRunner } from './runner.js?v=20261223a';
import { EggShooter } from './egg-shooter.js?v=20261223a';
import { EnginePrototype } from './engine.js?v=20261223a';
import { PepaCard, ensurePepaSave } from './pepa-card.js?v=20261223a';
import { W, H, S, CELL, HUD_H } from './const.js?v=20261223a';
import { FONT_T, FONT_B, INK, PAPER, NEON_Y, NEON_M, rr, wrap, hit, comicText, button, roundBtn, chrup, tooth, star, bubble, setGrime, grimeRR, dirtyText, speckles, hudTeethJaw, drawGlowingChrupIcon, drawUnlimitedHeartIcon, drawMiniBoostersIcon } from './ui.js?v=20261223a';
import { syncLives, spendLife, formatCountdown, openStripeCheckout, consumePaidReturn } from './stripe.js?v=20261223a';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sfx = new Sfx();
const IMG_LIST = ['pepa_frenzy_face', 'bg_garden', 'title_art', 'tex_soil', 'tex_stone', 'tex_roots', 'hero_crawl', 'hero_crawl2', 'hero_chew', 'hero_frenzy', 'hero_squashed', 'hero_portrait', 'hero_portrait_cable', 'hero_cackle', 'boulder', 'fluff', 'food', 'nest', 'pumpkin', 'cellar', 'egg_basket', 'paintcan', 'pepa_bowl', 'runner_intro', 'pepa_runner_back', 'engine_bg', 'pepa_fullbody'];
const JPG = new Set(['bg_garden', 'title_art', 'tex_soil', 'tex_stone', 'tex_roots', 'cellar', 'engine_bg']);

const G = { state: 'loading', world: null, level: null, renderer: null, A: null, save: null, modal: null, quip: null, banner: null, result: null, lastChance: null, boosterModal: null, paintFlash: null, paidModal: null, livesModal: null, lastChewVox: 0,
  pending: null, ui: {}, introQueue: [], firedIntros: new Set(), seenEvents: new Set(), quipCD: {}, lastQuip: 0, toast: null, menuParts: [], resultT: 0, levelTime: 0, tick: 0, mapScroll: 0, mapDrag: null };
window.SYCAK = G;
const UNLOCK_ALL = new URLSearchParams(location.search).get('unlock') === '1';
G.unlockAll = UNLOCK_ALL;
G.selectedWorldIdx = 0;
G.activeSpecial = null;
G.activeSpecialLevelId = null;
G.lastSpecialWon = null;

const WORLD_TABS = [
  { id: 'w1', num: 1, short: 'Zahrada', icon: '🌱', accent: '#ffe600', bg: '#203618' },
  { id: 'w2', num: 2, short: 'Garáž', icon: '🚗', accent: '#ff9d2b', bg: '#222e3d' },
  { id: 'w3', num: 3, short: 'Dílna', icon: '🔧', accent: '#ffb74d', bg: '#382214' },
  { id: 'w4', num: 4, short: 'Sklípek', icon: '🫙', accent: '#e8a838', bg: '#2b1914' },
  { id: 'w5', num: 5, short: 'Čerpadlo', icon: '♨️', accent: '#38d9ff', bg: '#102436' },
];

const SPECIAL_MAP = {
  'special-lasso': { global: 'SpecialLasso', badge: 'LASO', col0: '#ffae42', col1: '#b83227' },
  'special-whack': { global: 'SpecialWhack', badge: 'MAJZNI', col0: '#ff6b9d', col1: '#a0105a' },
  'special-grinder': { global: 'SpecialGrinder', badge: 'FLEXA', col0: '#ffcf48', col1: '#b84b14' },
  'special-boxing': { global: 'SpecialBoxing', badge: 'RING', col0: '#ff5c5c', col1: '#8c1028' },
  'special-cellar-balance': { global: 'SpecialCellarBalance', badge: 'KOMPOTY', col0: '#f5b041', col1: '#7d3c18' },
  'special-cellar-flashlight': { global: 'SpecialCellarFlashlight', badge: 'BATERKA', col0: '#85c1e9', col1: '#1b3a5c' },
  'special-steam-rodeo': { global: 'SpecialSteamRodeo', badge: 'RODEO', col0: '#48dbfb', col1: '#1b4f72' },
  'special-thermostat-war': { global: 'SpecialThermostatWar', badge: 'FINÁLE', col0: '#ff6a2b', col1: '#8e1b4d' },
};

function allCampaignLevels() {
  return G.A ? G.A.index.worlds.flatMap((w) => w.levels) : [];
}
function worldOfLevel(id) {
  if (!G.A) return null;
  for (const w of G.A.index.worlds) if (w.levels.some((l) => l.id === id)) return w;
  return null;
}
function isLevelUnlocked(id) {
  if (UNLOCK_ALL) return true;
  const all = allCampaignLevels();
  const idx = all.findIndex((l) => l.id === id);
  if (idx <= 0) return true;
  if (G.save && G.save.levels && G.save.levels[id] && G.save.levels[id].done) return true;
  const prev = all[idx - 1];
  return !!(G.save && G.save.levels && prev && G.save.levels[prev.id] && G.save.levels[prev.id].done);
}
function levelName(l) {
  if (!l) return '';
  if (l.name) return l.name;
  const k = 'levels.' + l.id + '.name';
  const v = t(k);
  return v === k ? l.id : v;
}
function levelStory(l) {
  if (!l) return '';
  if (l.story) return l.story;
  if (l.subtitle) return l.subtitle;
  const k = 'levels.' + l.id + '.story';
  const v = t(k);
  return v === k ? '' : v;
}
function resolveQuipText(val) {
  if (!val) return '';
  const k = 'quips.' + val;
  const v = t(k);
  return v !== k ? v : val;
}
function specialAudioAdapter() {
  return {
    click: () => sfx.click(),
    pickup: () => sfx.collect(),
    collect: () => sfx.collect(),
    pop: () => sfx.pop(),
    spark: () => sfx.spark(),
    splash: () => sfx.splash(),
    crunch: (h, r) => sfx.crunch(h, r),
    thud: () => sfx.thud(),
    win: () => sfx.winSting(),
    winSting: () => sfx.winSting(),
    fail: () => sfx.failSting(),
    failSting: () => sfx.failSting(),
    vox: (ev, o) => sfx.vox(ev, o),
  };
}
function destroyActiveSpecial() {
  if (G.activeSpecial) {
    try { if (typeof G.activeSpecial.destroy === 'function') G.activeSpecial.destroy(); } catch (e) { console.warn(e); }
    G.activeSpecial = null;
  }
  const host = document.getElementById('special-host');
  if (host) { host.style.display = 'none'; host.innerHTML = ''; }
}
function openBoutiqueThanks() {
  if (!window.SYCAK_OVERLAYS) return;
  sfx.music(null);
  window.SYCAK_OVERLAYS.openBoutiqueThanks({
    onClick: () => sfx.click(),
    onMap: () => { G.state = 'select'; G.menuT = 0; },
    onSupport: () => { G.state = 'pepa'; G.pepaCard.open('boutique'); },
  });
}
function openFeedback(context = 'map-menu') {
  if (!window.SYCAK_OVERLAYS) return;
  window.SYCAK_OVERLAYS.openFeedbackModal({
    context,
    onClick: () => sfx.click(),
  });
}
function markLevelDone(id, stars = 3) {
  if (!id || !G.save) return;
  const prev = G.save.levels[id] || {};
  G.save.levels[id] = { done: true, stars: Math.max(stars, prev.stars || 0), best: prev.best || 0 };
  persist();
}
function afterWorldLevelExit(id, wasWon) {
  if (!wasWon || !id) return;
  if (id === 'w5-l10') {
    openBoutiqueThanks();
    return;
  }
  const w = worldOfLevel(id);
  if (w && w.levels.length && w.levels[w.levels.length - 1].id === id && window.SYCAK_OVERLAYS) {
    window.SYCAK_OVERLAYS.maybePromptWorldFeedback(w.id, w.name || t(w.nameKey || w.id), {
      onClick: () => sfx.click(),
    });
  }
}
function mountSpecial(entry) {
  const spec = SPECIAL_MAP[entry.type];
  const Cls = spec ? window[spec.global] : null;
  const host = document.getElementById('special-host');
  if (!Cls || typeof Cls.mount !== 'function' || !host) {
    G.toast = { text: 'Speciál se nepodařilo načíst.', t: 0 };
    G.state = 'select';
    return;
  }
  destroyActiveSpecial();
  host.style.display = 'block';
  G.state = 'special';
  G.activeSpecialLevelId = entry.id;
  G.lastSpecialWon = null;
  sfx.resetLevelVox();
  sfx.music('bgm', { restart: true });
  const audio = specialAudioAdapter();
  G.activeSpecial = Cls.mount(host, {
    G,
    sfx: audio,
    audio,
    persist,
    onWin: (res) => {
      const st = (res && res.stars) || 3;
      markLevelDone(entry.id, st);
      G.lastSpecialWon = entry.id;
      sfx.music(null);
      sfx.winSting();
      setTimeout(() => sfx.vox('win', { stars: st }), 320);
      hooks.track('level_win', { id: entry.id, special: entry.type });
    },
    onFail: () => {
      spendLife(G.save);
      persist();
      sfx.music('fail');
      sfx.failSting();
      setTimeout(() => sfx.vox('fail'), 320);
      hooks.track('level_fail', { id: entry.id, special: entry.type });
    },
    onExit: (info) => {
      const won = G.lastSpecialWon === entry.id || !!(info && info.won);
      if (won) markLevelDone(entry.id, (info && info.stars) || 3);
      destroyActiveSpecial();
      sfx.music(null);
      G.state = 'select';
      G.menuT = 0;
      afterWorldLevelExit(entry.id, won);
    },
  });
}
function startAnyLevel(id, opts = {}) {
  const entry = levelEntry(id);
  if (!entry) return;
  if (entry.comingSoon) { G.toast = { text: t('ui.soonText'), t: 0 }; return; }
  if (!opts.skipCutscene && window.SYCAK_CUTSCENES && typeof window.SYCAK_CUTSCENES.getCutsceneForLevel === 'function') {
    const csId = window.SYCAK_CUTSCENES.getCutsceneForLevel(id);
    if (csId && !window.SYCAK_CUTSCENES.hasSeen(csId)) {
      sfx.music(null);
      window.SYCAK_CUTSCENES.play(csId, {
        onDone: () => startAnyLevel(id, Object.assign({}, opts, { skipCutscene: true })),
      });
      return;
    }
  }
  if (entry.type === 'runner') {
    G.result = null;
    G.activeSpecialLevelId = id;
    sfx.resetLevelVox();
    G.state = 'runner';
    G.runner.openIntro(entry.variant || 'garden');
    return;
  }
  if (entry.type === 'egg-shooter') {
    G.result = null;
    G.activeSpecialLevelId = id;
    sfx.resetLevelVox();
    G.state = 'egg-shooter';
    G.eggShooter.openIntro();
    return;
  }
  if (entry.type === 'engine') {
    G.result = null;
    G.activeSpecialLevelId = id;
    sfx.resetLevelVox();
    G.state = 'engine';
    G.engine.setStage(entry.engineStage || 0, true);
    sfx.music('bgm', { restart: true });
    return;
  }
  if (entry.type && SPECIAL_MAP[entry.type]) {
    G.result = null;
    mountSpecial(entry);
    return;
  }
  startLevel(id, opts.bonusTeeth || 0);
}
G.startAnyLevel = startAnyLevel;
G.openBoutiqueThanks = openBoutiqueThanks;
G.openFeedback = openFeedback;
G.selectWorld = (idx) => { G.selectedWorldIdx = Math.max(0, Math.min((G.A ? G.A.index.worlds.length - 1 : 4), idx | 0)); G.mapScroll = 0; };
G.destroyActiveSpecial = destroyActiveSpecial;

// ---------- save ----------
function loadSave() {
  if (CONFIG.freshStart) localStorage.removeItem(CONFIG.storageKey);
  try { G.save = JSON.parse(localStorage.getItem(CONFIG.storageKey)) || null; } catch (e) { G.save = null; }
  G.save = ensurePepaSave(Object.assign({ levels: {}, seen: {}, muted: false, lives: 5, maxLives: 5, livesUpdatedAt: null, unlimitedLivesUntil: 0, clubMember: false, spareTeeth: 0, runnerBest: 0 }, G.save || {}));
  syncLives(G.save);
}
function persist() { try { localStorage.setItem(CONFIG.storageKey, JSON.stringify(G.save)); } catch (e) {} }

// ---------- boot ----------
async function boot() {
  resize(); window.addEventListener('resize', resize);
  loadSave(); sfx.setMuted(G.save.muted); sfx.preload();
  await loadLocale(CONFIG.locale);
  const imgs = {};
  await Promise.all(IMG_LIST.map((n) => new Promise((res) => { const im = new Image(); im.onload = () => { imgs[n] = im; res(); }; im.onerror = () => { console.warn('missing image', n); res(); }; im.src = 'assets/img/' + n + (JPG.has(n) ? '.jpg' : '.png') + '?v=20261223a'; })));
  for (const f of [new FontFace('Bangers', 'url(assets/fonts/Bangers-Regular.ttf)'), new FontFace('Comic Relief', 'url(assets/fonts/ComicRelief-Bold.ttf)', { weight: '700' }), new FontFace('Nunito', 'url(assets/fonts/Nunito.ttf)', { weight: '200 1000' })]) { try { document.fonts.add(await f.load()); } catch (e) { console.warn(e); } }
  const json = async (p) => (await fetch(p + (p.includes('?') ? '&' : '?') + 'v=20261223a', { cache: 'no-store' })).json();
  const [catalog, index] = await Promise.all([json('data/elements.json'), json('data/levels/index.json')]);
  // Merge Světy 2 až 5 (L11 až L50) into index.worlds
  if (index.worlds && index.worlds[0]) {
    index.worlds[0].levels.forEach((l, i) => { l.globalNum = i + 1; });
  }
  for (const wk of ['SYCAK_WORLD2', 'SYCAK_WORLD3', 'SYCAK_WORLD4', 'SYCAK_WORLD5']) {
    const wd = window[wk];
    if (wd && Array.isArray(wd.levels) && !index.worlds.some((w) => w.id === wd.id)) {
      index.worlds.push(wd);
    }
  }
  G.A = { imgs, catalog, index, json }; setGrime(imgs.tex_soil);
  G.renderer = new Renderer(canvas, G.A);
  G.runner = new GardenRunner(G, sfx, persist, () => {
    const won = G.runner && (G.runner.phase === 'won' || G.runner.won);
    if (won && G.activeSpecialLevelId) markLevelDone(G.activeSpecialLevelId, 3);
    G.state = 'select'; G.menuT = 0;
  });
  G.eggShooter = new EggShooter(G, sfx, persist, () => {
    const won = G.eggShooter && (G.eggShooter.phase === 'won' || G.eggShooter.won);
    if (won && G.activeSpecialLevelId) markLevelDone(G.activeSpecialLevelId, 3);
    G.state = 'select'; G.menuT = 0;
    afterWorldLevelExit(G.activeSpecialLevelId, won);
  });
  G.pepaCard = new PepaCard(G, sfx, persist, () => { G.state = 'select'; G.menuT = 0; });
  G.engine = new EnginePrototype(G, sfx, () => {
    if (G.engine && (G.engine.phase === 'won' || G.engine.status === 'won')) {
      const stIdx = G.engine.stageIdx || 0;
      markLevelDone('w2-l' + (stIdx + 1), 3);
    }
    G.state = 'select'; G.menuT = 0;
  });
  document.getElementById('boot').remove();
  document.title = t('game.title');
  const paidRes = consumePaidReturn(G, persist, hooks);
  if (paidRes && paidRes.resumeLevelId) {
    await startLevel(paidRes.resumeLevelId, paidRes.pendingBonusTeeth || 0);
  } else if (CONFIG.startLevel) {
    await startLevel(CONFIG.startLevel);
  } else if (paidRes) {
    G.state = 'select';
  } else {
    G.state = 'title';
  }
  last = performance.now(); requestAnimationFrame(frame);
}
function resize() {
  const sw = Math.min(window.innerWidth, window.innerHeight * W / H);
  canvas.style.width = sw + 'px'; canvas.style.height = (sw * H / W) + 'px';
}
function levelEntry(id) {
  for (const w of G.A.index.worlds) for (const l of w.levels) if (l.id === id) return l;
  return (G.A.index.hidden || []).find((l) => l.id === id);
}
async function startLevel(id, bonusTeeth = 0) {
  const entry = levelEntry(id); if (!entry) return;
  const level = entry.file ? await G.A.json('data/levels/' + entry.file) : entry;
  if (!level || !level.grid && !level.fill) return;
  G.level = level; G.world = new World(level, G.A.catalog);
  if (bonusTeeth > 0) G.world.addTeeth(bonusTeeth);
  G.renderer.buildLevel(G.world);
  G.state = 'play'; G.modal = null; G.quip = null; G.result = null; G.lastChance = null; G.boosterModal = null; G.paintFlash = null; G.lastChewVox = 0; G.pending = null; G.firedIntros = new Set(); G.seenEvents = new Set(); G.quipCD = {}; G.levelTime = 0;
  G.banner = { t: 0 }; G.introQueue = []; G.startQuip = false; G.nearBoulder = false; G.endQuip = false; G.lastBubble = 0;
  window.SYCAK_TAG = t('ui.prizeTag');
  sfx.resetLevelVox();
  sfx.music('bgm', { restart: true }); // Retry / restart / new level: BGM from the beginning, fail loop off
  if (level.startQuip) {
    G.startQuip = true;
    const sq = resolveQuipText(level.startQuip);
    if (sq) G.quip = { text: sq, t: 0, ttl: 4.2, seed: Math.random() * 10 };
  }
  hooks.track('level_start', { id });
}

// ---------- loop ----------
let last = 0, acc = 0; const STEP = 1 / 60;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  update(dt);
  draw(dt);
  requestAnimationFrame(frame);
}
// Music follows the game state: level play -> bgm_level1, failed -> fail_loop, win/menus -> silence.
function syncMusic() {
  if (G.state === 'runner' || G.state === 'egg-shooter' || G.state === 'engine' || G.state === 'pepa' || G.state === 'special') return;
  if (G.state !== 'play' || !G.world) { sfx.music(null); return; }
  const st = G.world.status;
  if (st === 'play') sfx.music('bgm');
  else if (st === 'failed') sfx.music('fail');
  else sfx.music(null); // won: let the win fanfare & victory voice shine
}
function update(dt) {
  syncMusic();
  if (G.save) { const ls = syncLives(G.save); if (ls.changed) persist(); }
  if (G.state === 'engine') { G.engine.update(dt); if (G.toast) { G.toast.t += dt; if (G.toast.t > 3.2) G.toast = null; } return; }
  if (G.state === 'runner') { G.runner.update(dt); if (G.toast) { G.toast.t += dt; if (G.toast.t > 3.2) G.toast = null; } return; }
  if (G.state === 'egg-shooter') { G.eggShooter.update(dt); if (G.toast) { G.toast.t += dt; if (G.toast.t > 3.2) G.toast = null; } return; }
  if (G.state === 'pepa') { G.pepaCard.update(dt); if (G.toast) { G.toast.t += dt; if (G.toast.t > 3.2) G.toast = null; } return; }
  if (G.state === 'special') { if (G.toast) { G.toast.t += dt; if (G.toast.t > 3.2) G.toast = null; } return; }
  if (G.state !== 'play') { G.menuT = (G.menuT || 0) + dt; if (G.toast) { G.toast.t += dt; if (G.toast.t > 3.2) G.toast = null; } return; }
  const w = G.world;
  const paused = !!(G.modal || G.lastChance || G.boosterModal || G.paintFlash || G.paidModal || G.livesModal);
  if (!paused) {
    acc += dt; let n = 0;
    while (acc >= STEP && n++ < 6) { w.step(STEP); acc -= STEP; G.levelTime += STEP; handleEvents(); }
    if (n >= 6) acc = 0;
    if (G.levelTime > 1.0 && G.tick++ % 5 === 0) checkIntros();
    if (!G.startQuip && G.levelTime > 3.4 && !G.modal) { G.startQuip = true; quip('start', true); }
    if (w.status === 'play' && !G.modal) { const b = w.entities.find((e) => e.type === 'boulder' && !e.done); if (b && !G.nearBoulder && Math.hypot(b.x - w.hero.x, b.y - w.hero.y) < 120) { G.nearBoulder = true; quip('boulderNear', true); sfx.vox('boulderNear'); } }
    if (w.status !== 'play' && !G.endQuip) { G.endQuip = true; if (w.status === 'won') quip('win', true); else G.quip = { text: t('quips.fail_' + w.failCause), t: 0, ttl: 1.4, seed: 3 }; }
  } else acc = 0;
  G.renderer.stepParts(paused ? 0 : dt);
  if (G.quip) { G.quip.t += dt; if (G.quip.t > G.quip.ttl) G.quip = null; }
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 3.2) G.banner = null; }
  if (G.toast) { G.toast.t += dt; if (G.toast.t > 3.2) G.toast = null; }
  if (w.status !== 'play' && !G.result && !G.lastChance) {
    G.resultT += dt;
    if (w.status === 'failed' && w.failCause === 'teeth') {
      if (G.resultT > 0.65) G.lastChance = { t: 0 };
    } else if (G.resultT > (w.status === 'won' ? 1.7 : 1.3)) {
      showResult();
    }
  }
  if (w.effect('frenzy')) { G.frenzyCackle = (G.frenzyCackle || 0) - dt; if (G.frenzyCackle <= 0) { sfx.cackle(1.6); G.frenzyCackle = 2.4; } }
  sfx.water(w.hasWater ? 0.08 + Math.min(0.12, w.waterTotal / 500) : 0);
  if (w.hero.alive && w.hero.wetT > 0.25 && G.levelTime - (G.lastBubble || 0) > 0.38) { G.lastBubble = G.levelTime; sfx.bubble(); }
  if (Math.random() < dt * 0.35) sfx.cricket();
}

// ---------- events -> sound, particles, quips, intros ----------
function quip(key, force) {
  const now = G.levelTime;
  if (!force && G.quipCD[key] && now - G.quipCD[key] < 9) return;
  if (!force && now - G.lastQuip < 1.6 && G.quip) return;
  G.quipCD[key] = now; G.lastQuip = now; G.quip = { text: t('quips.' + key), t: 0, ttl: 3.4, seed: Math.random() * 10 };
}
function handleEvents() {
  const w = G.world, R = G.renderer;
  while (w.events.length) {
    const e = w.events.shift(); G.seenEvents.add(e.name);
    switch (e.name) {
      case 'chew': {
        const isRoots = e.mats.includes('roots');
        sfx.crunch(e.hard, isRoots);
        const m = R.heroMouth(w); if (Math.random() < 0.5) R.emit('dirt', m.x, m.y, 3);
        if (!G.seenEvents.has('firstChew')) { G.seenEvents.add('firstChew'); quip('chew'); sfx.vox('chewMilestone'); G.lastChewVox = w.teeth.used; }
        else if (w.teeth.used - G.lastChewVox >= 4.5 && Math.ceil(w.teethLeft()) > 3) { G.lastChewVox = w.teeth.used; sfx.vox('chewMilestone'); }
        if (isRoots && !G.seenEvents.has('chewRoots')) { G.seenEvents.add('chewRoots'); quip('roots', true); sfx.vox('roots'); }
        if (e.mats.some((m2) => m2 === 'stone' || m2 === 'metal')) R.emit('spark', m.x, m.y, 3);
        break; }
      case 'chewLive': sfx.spark(); R.emit('spark', e.x, e.y, 14); break;
      case 'blocked': if (e.mat === 'metal') { sfx.clink(); quip('blocked_metal', true); sfx.vox('blocked'); } else if (e.mat === 'rust_hatch') { sfx.clink(); quip('blocked_hatch', true); } else if (e.mat === 'hot_pipe') { sfx.spark(); quip('blocked_pipe', true); } else { sfx.click(); if (e.mat === 'stone' || e.mat === 'bedrock') { quip('blocked_stone'); sfx.vox('blocked'); } else if (e.mat === 'boulder') { quip('blocked_boulder'); sfx.vox('blocked'); } else if (e.mat === 'sky') quip('blocked_sky'); } break;
      case 'collect': w.hero.gloat = 0.9; sfx.collect(); R.emit(e.type === 'fluff' ? 'fluff' : 'neon', e.x, e.y, 18); R.emit('neon', e.x, e.y, 8); quip(e.type === 'fluff' ? 'fluff' : 'food', true); sfx.vox(e.type === 'fluff' ? 'fluff' : 'food'); break;
      case 'goalsDone': quip('goalsDone', true); setTimeout(() => sfx.vox('goalsDone'), 380); break;
      case 'boulderWobble': sfx.rumble(); sfx.vox('boulderWobble'); R.shake = Math.max(R.shake, 0.25); quip('boulderWobble', true); R.emit('dust', e.x, e.y + 20, 4); break;
      case 'boulderFall': sfx.vox('boulderFall'); break;
      case 'boulderLand': sfx.thud(); R.shake = 0.9; R.emit('dust', e.x, e.y, 14); if (w.hero.alive) quip('boulderLand'); break;
      case 'needGoals': quip('needGoals', true); sfx.vox('blocked'); break;
      case 'lowTeeth': quip('lowTeeth', true); sfx.lowTeethCue(); break;
      case 'coffee': sfx.slurp(); quip('coffee', true); break;
      case 'vd41': if (sfx.hiss) sfx.hiss(); else sfx.spark(); R.emit('neon', e.x, e.y, 26); quip('vd41', true); break;
      case 'steam': sfx.splash(); R.emit('dust', e.x, e.y, 16); quip('steam', true); break;
      case 'item': sfx.pop(); quip(e.item, true); break;
      case 'plug': sfx.pop(); break;
      case 'pin': sfx.pinPull(); break;
      case 'eggsCrack': sfx.eggCrack(); R.shake = 0.35; R.emit('neon', e.x, e.y, 18); quip('eggs_crack', true); break;
      case 'frenzy': sfx.vox('frenzy'); G.paintFlash = { t: 0, sniff: 3.072, first: !(G.save && G.save.seenPaintFlash) }; if (G.save) G.save.seenPaintFlash = true; R.flash = 0.12; R.shake = 0.6; R.emit('neon', e.x, e.y, 40); quip('frenzy', true); G.frenzyCackle = 2.6; break;
      case 'comedown': quip('comedown', true); sfx.vox('comedown'); break;
      case 'win': {
        const u = w.teeth.used, p = w.teeth.par; const st = u <= p ? 3 : u <= p * 1.25 ? 2 : 1;
        sfx.winSting(); setTimeout(() => sfx.vox('win', { stars: st }), 320);
        R.emit('fluff', e.x, e.y, 40); R.emit('neon', e.x, e.y, 30); G.resultT = 0; hooks.track('level_win', { id: G.level.id }); break; }
      case 'waterEnter': sfx.splash(); quip('water'); break;
      case 'fail': G.resultT = 0; R.shake = 1;
        if (e.cause === 'squash') { sfx.splat(); setTimeout(() => sfx.failSting(), 300); setTimeout(() => sfx.vox('fail'), 550); }
        else if (e.cause === 'burn') { sfx.spark(); R.emit('spark', e.x, e.y, 30); setTimeout(() => sfx.failSting(), 300); setTimeout(() => sfx.vox('fail'), 520); }
        else if (e.cause === 'zap') { sfx.zap(); R.emit('spark', e.x, e.y, 40); setTimeout(() => sfx.failSting(), 350); }
        else if (e.cause === 'flood' || e.cause === 'drown' || e.cause === 'mud_eggs') { sfx.splash(); setTimeout(() => sfx.failSting(), 250); setTimeout(() => sfx.vox('fail'), 480); }
        else if (e.cause === 'teeth') { sfx.failSting(); setTimeout(() => sfx.vox('fail'), 280); }
        else { sfx.failSting(); setTimeout(() => sfx.vox('fail'), 350); }
        hooks.track('level_fail', { id: G.level.id, cause: e.cause }); break;
    }
  }
}
function introTarget(it) {
  const w = G.world;
  if (it.target === 'hero' || !it.target) return { x: w.hero.x, y: w.hero.y };
  if (it.target === 'mat') { const c = w.nearestCell(it.mat, w.hero.x, w.hero.y); return c ? { x: c.x, y: c.y } : { x: w.hero.x, y: w.hero.y }; }
  const e = w.entities.find((x) => x.id === it.target); return e ? { x: e.x, y: e.y } : { x: w.hero.x, y: w.hero.y };
}
function checkIntros() {
  if (CONFIG.noIntros || G.modal || G.world.status !== 'play') return;
  const w = G.world, h = w.hero;
  const wd = worldOfLevel(G.level.id);
  for (const it of G.level.intros || []) {
    const key = it.el; if (G.firedIntros.has(key)) continue;
    if (G.save.seen[key]) { G.firedIntros.add(key); continue; }
    let go = false;
    if (it.on === 'start') go = true;
    else if (it.on === 'near') { const e = w.entities.find((x) => x.id === it.id); go = e && !e.done && Math.hypot(e.x - h.x, e.y - h.y) < (it.dist || 100); }
    else if (it.on === 'nearMat') { const c = w.nearestCell(it.mat, h.x, h.y); go = c && c.d < (it.dist || 40); }
    else if (it.on === 'event') go = G.seenEvents.has(it.name);
    if (go) {
      G.firedIntros.add(key); G.save.seen[key] = true; persist();
      let custom = null;
      if (it.title || it.text) custom = { title: it.title || key, text: it.text || '' };
      else if (it.bubble) custom = { title: it.bubble.name || key, text: it.bubble.what || '' };
      else if (wd && wd.bubbles && wd.bubbles[key]) custom = { title: wd.bubbles[key].name || key, text: wd.bubbles[key].what || '' };
      openInfo(key, introTarget(it), true, custom);
      return;
    }
  }
  for (const b of (Array.isArray(G.level.bubbles) ? G.level.bubbles : [])) {
    const key = G.level.id + ':' + (b.id || b.title);
    if (G.firedIntros.has(key)) continue;
    if (G.save.seen[key]) { G.firedIntros.add(key); continue; }
    const e = b.target ? w.entities.find((x) => x.id === b.target) : null;
    const go = !b.trigger || b.trigger === 'start' || (b.trigger === 'near' && e && !e.done && Math.hypot(e.x - h.x, e.y - h.y) < (b.dist || 125));
    if (go) {
      G.firedIntros.add(key); G.save.seen[key] = true; persist();
      const anchor = e ? { x: e.x, y: e.y } : { x: h.x, y: h.y };
      openInfo(key, anchor, true, { title: b.title || '', text: b.text || '' });
      return;
    }
  }
}
function openInfo(id, anchor, isIntro, custom) {
  G.modal = { id, anchor, intro: !!isIntro, custom: custom || null, t: 0 }; G.pending = null; sfx.pop();
}

// ---------- results ----------
function showResult() {
  const w = G.world, won = w.status === 'won';
  let stars = 0;
  if (won) {
    const u = w.teeth.used, p = w.teeth.par; stars = u <= p ? 3 : u <= p * 1.25 ? 2 : 1;
    const prev = G.save.levels[G.level.id] || {}; G.save.levels[G.level.id] = { done: true, stars: Math.max(stars, prev.stars || 0), best: Math.min(u, prev.best || 1e9) }; persist();
  }
  const gag = won && !G.level.winQuip && Math.random() < 0.2;
  G.result = { won, stars, gag, quip: gag ? t('quips.cableGag') : won ? (G.level.winQuip ? resolveQuipText(G.level.winQuip) : t('winQuips')) : t('fail.' + w.failCause), t: 0 };
}

// ---------- input ----------
function toLogical(ev) { const r = canvas.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; }
// Touch: the drawn route sits a bit above the finger, so the finger never hides Syčák. UI taps use the real point.
const TOUCH_LIFT = 46;
function liftForTouch(ev, p) { return ev.pointerType === 'touch' ? { x: p.x, y: Math.max(G.world ? G.world.topBoundY : HUD_H, p.y - TOUCH_LIFT) } : p; }
function touchToLogical(touch) { const r = canvas.getBoundingClientRect(); return { x: (touch.clientX - r.left) / r.width * W, y: (touch.clientY - r.top) / r.height * H }; }
canvas.addEventListener('touchstart', (ev) => {
  if (G.state !== 'runner' || !ev.touches.length) return;
  ev.preventDefault(); sfx.unlock();
  G.runner.onDown(touchToLogical(ev.touches[0]));
}, { passive: false });
canvas.addEventListener('touchmove', (ev) => {
  if (G.state !== 'runner' || !ev.touches.length) return;
  ev.preventDefault();
  G.runner.onMove(touchToLogical(ev.touches[0]), true);
}, { passive: false });
canvas.addEventListener('touchend', (ev) => {
  if (G.state !== 'runner') return;
  ev.preventDefault();
  if (!ev.touches.length) G.runner.onUp();
}, { passive: false });
canvas.addEventListener('touchcancel', () => { if (G.state === 'runner') G.runner.onUp(); });

canvas.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'touch' && G.state === 'runner') return; ev.preventDefault(); canvas.setPointerCapture && canvas.setPointerCapture(ev.pointerId); sfx.unlock(); onDown(toLogical(ev), ev); }, { passive: false });
canvas.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'touch' && G.state === 'runner') return; ev.preventDefault(); const ce = ev.getCoalescedEvents ? ev.getCoalescedEvents() : null; const lastEv = ce && ce.length ? ce[ce.length - 1] : ev; onMove(liftForTouch(lastEv, toLogical(lastEv))); }, { passive: false });
canvas.addEventListener('pointerup', (ev) => { if (ev.pointerType === 'touch' && G.state === 'runner') return; ev.preventDefault(); onUp(toLogical(ev)); }, { passive: false });
canvas.addEventListener('pointercancel', () => { G.pending = null; if (G.state === 'runner') G.runner.onUp(); if (G.state === 'egg-shooter') G.eggShooter.onUp(); if (G.world) { const h = G.world.hero; h.drawing = false; h.follow = false; h.path = []; } });
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas.addEventListener('wheel', (ev) => {
  if (G.state !== 'select' || G.livesModal || G.paidModal) return;
  ev.preventDefault();
  G.mapScroll = Math.max(0, Math.min(MAP_MAX_SCROLL, (G.mapScroll || 0) + ev.deltaY * 0.65));
}, { passive: false });
window.addEventListener('keydown', (ev) => { if (G.state === 'runner') { G.runner.onKey(ev, true); if (ev.key === 'm') toggleMute(); return; } if (G.state === 'egg-shooter') { G.eggShooter.onKey(ev, true); if (ev.key === 'm') toggleMute(); return; } if (ev.key === 'r' && G.state === 'play') startLevel(G.level.id); if (ev.key === 'm') toggleMute(); });
window.addEventListener('keyup', (ev) => { if (G.state === 'runner') G.runner.onKey(ev, false); if (G.state === 'egg-shooter') G.eggShooter.onKey(ev, false); });

function toggleMute() { G.save.muted = !G.save.muted; sfx.setMuted(G.save.muted); persist(); }
const LONG = 480;
const DRAG_START = 6; // px of finger travel before steering starts (was 9)
function onDown(p, ev) {
  const U = G.ui;
  if (G.paidModal) {
    if (hit(U.paidOk, p) || G.paidModal.t > 0.45) { sfx.click(); G.paidModal = null; }
    return;
  }
  if (G.livesModal) {
    if (hit(U.lmEnergy, p)) { sfx.click(); openStripeCheckout('evening_energy', { G }); return; }
    if (hit(U.lmClub, p)) { sfx.click(); G.livesModal = null; G.state = 'pepa'; G.pepaCard.open('boutique'); return; }
    if (hit(U.lmClose, p)) { sfx.click(); G.livesModal = null; return; }
    return;
  }
  if (G.state === 'title') { if (hit(U.mute, p)) return toggleMute(); if (hit(U.play, p) || p.y > 200) { sfx.click(); sfx.vox('title'); if (window.SYCAK_CUTSCENES && !window.SYCAK_CUTSCENES.hasSeen('intro_game')) { window.SYCAK_CUTSCENES.play('intro_game', { onDone: () => { G.state = 'select'; G.menuT = 0; } }); } else { G.state = 'select'; G.menuT = 0; } } return; }
  if (G.state === 'engine') { G.engine.onDown(p); return; }
  if (G.state === 'runner') { G.runner.onDown(p); return; }
  if (G.state === 'egg-shooter') { G.eggShooter.onDown(p); return; }
  if (G.state === 'pepa') { G.pepaCard.onDown(p); return; }
  if (G.state === 'select') {
    if (hit(U.back, p)) { sfx.click(); G.state = 'title'; return; }
    if (hit(U.mute, p)) return toggleMute();
    if (U.pepaBtn && hit(U.pepaBtn, p)) { sfx.click(); G.state = 'pepa'; G.pepaCard.open('tuning'); return; }
    if (U.supportBtn && hit(U.supportBtn, p)) { sfx.click(); G.state = 'pepa'; G.pepaCard.open('boutique'); return; }
    if (U.livesBtn && hit(U.livesBtn, p)) { sfx.click(); G.livesModal = { t: 0 }; return; }
    for (const tb of U.worldTabs || []) {
      if (hit(tb.r, p)) { sfx.click(); G.selectedWorldIdx = tb.idx; G.mapScroll = 0; return; }
    }
    if (U.replayIntroBtn && hit(U.replayIntroBtn, p)) {
      sfx.click();
      if (window.SYCAK_CUTSCENES) window.SYCAK_CUTSCENES.play('intro_game', { force: true });
      return;
    }
    if (U.feedbackBtn && hit(U.feedbackBtn, p)) {
      sfx.click();
      openFeedback('map-menu');
      return;
    }
    if (p.y >= 146) {
      G.mapDrag = { y0: p.y, scroll0: G.mapScroll || 0, moved: false, p0: p };
    }
    return;
  }
  if (G.state !== 'play') return;
  if (G.paintFlash) { if (G.paintFlash.sniff <= 0 && G.paintFlash.t > 0.45) G.paintFlash = null; return; }
  if (G.lastChance) {
    if (U.lcSpare && hit(U.lcSpare, p) && (G.save.spareTeeth || 0) > 0) {
      sfx.click();
      G.save.spareTeeth -= 1;
      persist();
      if (G.world.addTeeth(6)) {
        G.lastChance = null; G.endQuip = false; G.resultT = 0;
        sfx.vox('revive', { shop: true });
        G.toast = { text: 'Rezervní chrup nasazen! +6 zubů hned do tlamy.', t: 0 };
      }
      return;
    }
    if (hit(U.lcShop, p)) {
      sfx.click();
      hooks.track('dentist_stripe_checkout', { id: G.level.id, sku: 'emergency_teeth' });
      openStripeCheckout('emergency_teeth', { G });
      return;
    }
    if (hit(U.lcRetry, p)) {
      sfx.click();
      if (G.lastChance.manual) {
        G.lastChance = null;
        return;
      }
      const spent = spendLife(G.save);
      persist();
      if (!spent.ok) {
        G.lastChance = null;
        G.livesModal = { t: 0, retryLevelId: G.level.id };
        return;
      }
      startLevel(G.level.id);
      return;
    }
    return;
  }
  if (G.boosterModal) {
    if (hit(U.bmBoutique, p)) {
      G.boosterModal = null;
      G.state = 'pepa';
      G.pepaCard.open('workshop');
      return;
    }
    if (hit(U.bmShop, p)) {
      sfx.click();
      G.boosterModal = null;
      G.world.applyBooster('paintcan', G.world.hero);
      G.toast = { text: t('ui.boosterShopToast'), t: 0 };
      hooks.track('booster_shop_demo', { id: 'paintcan', level: G.level.id });
      return;
    }
    if (hit(U.bmBack, p)) { sfx.click(); G.boosterModal = null; return; }
    return;
  }
  if (G.result) {
    if (hit(U.rRetry, p)) { sfx.click(); startLevel(G.level.id); }
    else if (hit(U.rNext, p)) {
      sfx.click();
      const all = allCampaignLevels();
      const cur = all.findIndex((l) => l.id === G.level.id);
      const nxt = cur >= 0 ? all[cur + 1] : null;
      if (nxt && !nxt.comingSoon) {
        G.result = null;
        startAnyLevel(nxt.id);
      } else {
        G.result = null;
        G.state = 'select';
        openBoutiqueThanks();
      }
    }
    else if (U.rSupport && hit(U.rSupport, p)) { sfx.click(); G.result = null; G.state = 'pepa'; G.pepaCard.open('boutique'); }
    else if (hit(U.rMenu, p)) { sfx.click(); G.state = 'select'; }
    return;
  }
  if (G.modal) {
    if (G.modal.intro) { if (hit(U.modalBtn, p)) { sfx.click(); G.modal = null; } }
    else if (G.modal.t > 0.15) G.modal = null;
    return;
  }
  if (U.teethPlus && hit(U.teethPlus, p)) { sfx.click(); G.lastChance = { t: 0, manual: true }; return; }
  if (G.level && G.level.boosterBtn === 'paintcan' && U.boosterBtn && hit(U.boosterBtn, p)) { sfx.click(); G.boosterModal = { t: 0 }; return; }
  if (U.vdBtn && hit(U.vdBtn, p)) { useVD41(); return; }
  const pinHit = G.world.entities.find((e) => e.type === 'pin' && !e.done && Math.hypot(e.x - p.x, e.y - p.y) < 34);
  if (pinHit) { G.pending = { kind: 'pin', pin: pinHit, p, timer: setTimeout(() => { if (G.pending && G.pending.pin === pinHit && !G.pending.pulled) { G.pending.info = true; openInfo('pin', { x: pinHit.x, y: pinHit.y }, false); } }, LONG) }; return; }
  const uiId = hudHit(p);
  G.pending = { kind: uiId ? 'ui' : 'world', id: uiId, p, lp: ev ? liftForTouch(ev, p) : p, t0: performance.now(), drawing: false, info: false };
  const pend = G.pending;
  pend.timer = setTimeout(() => {
    if (G.pending !== pend || pend.drawing) return;
    pend.info = true;
    if (pend.kind === 'ui') openInfo(pend.id, centerOf(G.ui[uiKey(pend.id)]), false);
    else { const inf = G.world.infoAt(p.x, p.y); if (inf) openInfo(inf.id, { x: inf.x, y: inf.y }, false); }
  }, LONG);
}
function centerOf(r) { return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : { x: W / 2, y: 100 }; }
function uiKey(id) { return { ui_menu: 'menu', ui_restart: 'restart', ui_mute: 'mute', ui_teeth: 'teeth', ui_goals: 'goals' }[id]; }
function hudHit(p) {
  const U = G.ui;
  if (hit(U.menu, p)) return 'ui_menu'; if (hit(U.restart, p)) return 'ui_restart'; if (hit(U.mute, p)) return 'ui_mute';
  if (hit(U.teeth, p)) return 'ui_teeth'; if (hit(U.goals, p)) return 'ui_goals';
  if (p.y < HUD_H) return 'ui_goals';
  return null;
}
// Real-time finger following: while the finger is down and dragging, Syčák heads for ONE live target point
// (touch: lifted by TOUCH_LIFT so the finger never hides him). His speed depends on how far the target is,
// so he matches the finger's pace. When the finger lifts he stops immediately (no draw-ahead, no coasting).
const NEAR_ANCHOR = 60; // drag starting within this distance of Syčák may use the relative anchor
function setFollowTarget(h, pt) { h.follow = true; h.path = [{ x: pt.x, y: pt.y }]; }
function onMove(p) {
  if (G.state === 'select' && G.mapDrag) {
    const dy = p.y - G.mapDrag.y0;
    if (Math.abs(dy) > 7) G.mapDrag.moved = true;
    G.mapScroll = Math.max(0, Math.min(MAP_MAX_SCROLL, G.mapDrag.scroll0 - dy));
    return;
  }
  if (G.state === 'engine') { G.engine.onMove(p); return; }
  if (G.state === 'runner') { G.runner.onMove(p); return; }
  if (G.state === 'egg-shooter') { G.eggShooter.onMove(p); return; }
  const pd = G.pending; if (!pd || pd.info) return;
  if (pd.kind === 'pin') { if (!pd.pulled && Math.hypot(p.x - pd.p.x, p.y - pd.p.y) > 10) { clearTimeout(pd.timer); pd.pulled = true; G.world.pullPin(pd.pin); } return; }
  if (pd.kind !== 'world') return;
  const h = G.world.hero;
  if (G.world.status !== 'play') return;
  if (!pd.drawing) {
    if (Math.hypot(p.x - (pd.lp || pd.p).x, p.y - (pd.lp || pd.p).y) < DRAG_START) return;
    pd.drawing = true; clearTimeout(pd.timer);
    const s0 = pd.lp || pd.p;
    // Touch lift puts the target 46 px above the finger. If the drag starts on/near Syčák and that lifted start
    // lies inside a boulder/stone (e.g. finger on Syčák right under the boulder), a target above him would make
    // him ram UP into it. Only then anchor relatively: target = Syčák + (finger movement since drag start).
    const near = Math.hypot(s0.x - h.x, s0.y - h.y) <= NEAR_ANCHOR || Math.hypot(pd.p.x - h.x, pd.p.y - h.y) <= NEAR_ANCHOR;
    // Near Syčák: always anchor relatively, so the target starts AT him and moves exactly like the finger
    // (no sudden jump 46 px up at drag start, which made him dart upwards and feel wobbly).
    const anchor = near;
    pd.rel = anchor ? { x: h.x - s0.x, y: h.y - s0.y } : { x: 0, y: 0 };
    h.drawing = true; h.steering = false; h.routeStopped = false; h.blockedT = 0;
  }
  const pt = { x: p.x + (pd.rel ? pd.rel.x : 0), y: Math.max(p.y + (pd.rel ? pd.rel.y : 0), G.world.topBoundY) };
  setFollowTarget(h, pt);
  pd.last = pt;
}
function onUp(p) {
  if (G.state === 'select' && G.mapDrag) {
    const drag = G.mapDrag; G.mapDrag = null;
    if (!drag.moved) {
      const U = G.ui;
      if (U.nextWorldBtn && hit(U.nextWorldBtn, p)) {
        sfx.click();
        if (G.selectedWorldIdx < G.A.index.worlds.length - 1) {
          G.selectedWorldIdx++;
          G.mapScroll = 0;
        } else {
          openBoutiqueThanks();
        }
        return;
      }
      for (const c of U.cards || []) {
        if (hit(c.r, p)) {
          sfx.click();
          if (c.soon) { G.toast = { text: t('ui.soonText'), t: 0 }; }
          else if (c.locked) { G.toast = { text: 'Nejdřív prokousej předchozí level! (Pro test: ?unlock=1)', t: 0 }; }
          else startAnyLevel(c.id);
          return;
        }
      }
    }
    return;
  }
  if (G.state === 'engine') { G.engine.onUp(); return; }
  if (G.state === 'runner') { G.runner.onUp(); return; }
  if (G.state === 'egg-shooter') { G.eggShooter.onUp(); return; }
  const pd = G.pending; G.pending = null; if (!pd) return; clearTimeout(pd.timer);
  if (pd.info) return;
  if (pd.drawing) { // finger lifted: stop right here, immediately
    const h = G.world.hero;
    h.drawing = false; h.follow = false; h.path = []; h.routeStopped = false; h.blockedT = 0;
    return;
  }
  if (pd.kind === 'pin') { if (!pd.pulled) G.world.pullPin(pd.pin); return; }
  if (pd.kind === 'ui') {
    sfx.click();
    if (pd.id === 'ui_menu') G.state = 'select';
    else if (pd.id === 'ui_restart') startLevel(G.level.id);
    else if (pd.id === 'ui_mute') toggleMute();
    return;
  }
  const pin = G.world.entities.find((e) => e.type === 'pin' && !e.done && Math.hypot(e.x - p.x, e.y - p.y) < 30);
  if (pin) { G.world.pullPin(pin); return; }
  // plain tap: leave the current route alone (no tap-to-stop)
}

// ---------- drawing ----------
function draw(dt) {
  if (G.state !== 'runner' && G.runner && G.runner.gl) G.runner.gl.setVisible(false);
  ctx.setTransform(S, 0, 0, S, 0, 0);
  if (G.state === 'title') drawTitle(dt);
  else if (G.state === 'select') drawSelect(dt);
  else if (G.state === 'runner') G.runner.draw(ctx);
  else if (G.state === 'egg-shooter') G.eggShooter.draw(ctx);
  else if (G.state === 'pepa') G.pepaCard.draw(ctx);
  else if (G.state === 'engine') G.engine.draw(ctx);
  else if (G.state === 'play') {
    G.renderer.draw(G.world, { dt: (G.modal || G.lastChance || G.boosterModal || G.paintFlash || G.paidModal || G.livesModal) ? 0 : dt, path: true, debug: CONFIG.debug });
    drawHUD(); drawBanner(); if (!G.paintFlash) drawQuip();
    if (G.modal) drawModal(dt);
    if (G.lastChance) drawLastChance(dt);
    if (G.boosterModal) drawBoosterModal(dt);
    if (G.paintFlash) drawPaintFlash(dt);
    if (G.result) drawResult(dt);
  }
  if (G.livesModal) drawLivesModal(dt);
  if (G.paidModal) drawPaidModal(dt);
  if (G.toast) drawToast();
}
function menuParticles(dt) {
  const P = G.menuParts; if (P.length < 40 && Math.random() < 0.5) P.push({ x: Math.random() * W, y: H + 10, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 40, s: 2 + Math.random() * 3, a: Math.random() * 6 });
  ctx.save(); ctx.strokeStyle = 'rgba(255,252,235,0.8)'; ctx.lineWidth = 0.9;
  for (const p of P) { p.x += p.vx * dt + Math.sin(p.a + p.y * 0.02) * 0.4; p.y += p.vy * dt; ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = k * 1.047 + p.a; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(an) * p.s * 2, p.y + Math.sin(an) * p.s * 2); } ctx.stroke(); }
  ctx.restore(); G.menuParts = P.filter((p) => p.y > -20);
}
function drawTitle(dt) {
  const I = G.A.imgs, tt = G.menuT || 0;
  if (I.title_art) ctx.drawImage(I.title_art, 0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(5,0,10,0.75)'); g.addColorStop(0.35, 'rgba(5,0,10,0.05)'); g.addColorStop(0.75, 'rgba(5,0,10,0.1)'); g.addColorStop(1, 'rgba(5,0,10,0.9)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  menuParticles(dt);
  ctx.save(); ctx.globalAlpha = 0.9; ctx.drawImage(speckles(), 0, 0, 540, 960); ctx.globalAlpha = 0.35; ctx.globalCompositeOperation = 'multiply'; if (G.A.imgs.tex_soil) ctx.drawImage(G.A.imgs.tex_soil, 0, 0, 512, 512, 0, 0, 540, 960); ctx.restore();
  const vg = ctx.createRadialGradient(W / 2, H * 0.5, H * 0.25, W / 2, H * 0.5, H * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  const tl = t('game.titleLines').split('|');
  ctx.save(); ctx.translate(W / 2, 96); ctx.rotate(-0.06); const s = 1 + Math.sin(tt * 2) * 0.015; ctx.scale(s, s);
  dirtyText(ctx, (q) => { comicText(q, tl[0], -40, 0, 84, '#e6cf2a', INK, { shadow: '#a0187f', lw: 13 }); comicText(q, tl[1] || '', 30, 74, 84, '#e6cf2a', INK, { shadow: '#a0187f', lw: 13 }); }, -260, -60, 520, 190);
  ctx.restore();
  ctx.save(); ctx.font = 'italic 700 16px ' + FONT_B; ctx.fillStyle = '#f3e7d0'; ctx.textAlign = 'center'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText(t('ui.tagline'), W / 2, 236); ctx.restore();
  if (G.titleGag === undefined) G.titleGag = Math.random() < 0.2;
  G.ui.play = { x: W / 2 - 120, y: H - 200, w: 240, h: 74 }; button(ctx, G.ui.play, t('ui.play'), { size: 44, pulse: true });
  // 18+ badge
  ctx.save(); ctx.translate(W - 52, H - 260); ctx.rotate(0.2); ctx.fillStyle = NEON_M; ctx.beginPath(); ctx.arc(0, 0, 32, 0, 6.3); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); comicText(ctx, CONFIG.ageRating, 0, 2, 30, '#fff', INK, { lw: 5 }); ctx.restore();
  ctx.save(); ctx.font = '700 13px ' + FONT_B; ctx.fillStyle = 'rgba(255,240,220,0.75)'; ctx.textAlign = 'center'; ctx.fillText(t('ui.age') + '  ·  ' + CONFIG.brand + '  ·  prototyp', W / 2, H - 40); ctx.restore();
  if (G.titleGag) { // rare cable gag, only outside gameplay
    const p = I.hero_portrait_cable; const a = Math.min(1, G.menuT * 2);
    ctx.save(); ctx.globalAlpha = a;
    if (p) { ctx.save(); ctx.beginPath(); ctx.arc(62, H - 250, 44, 0, 6.3); ctx.fillStyle = '#1b1020'; ctx.fill(); ctx.clip(); ctx.drawImage(p, 16, H - 296, 92, 100); ctx.restore(); ctx.beginPath(); ctx.arc(62, H - 250, 44, 0, 6.3); ctx.lineWidth = 3; ctx.strokeStyle = NEON_Y; ctx.stroke(); }
    const bx = 118, by = H - 290, bw = W - 140; ctx.font = '700 15px ' + FONT_B;
    const lines = wrap(ctx, t('quips.cableGag'), bw - 28); const bh = 18 + lines.length * 19;
    ctx.fillStyle = PAPER; rr(ctx, bx, by, bw, bh, 14); ctx.fill(); grimeRR(ctx, bx, by, bw, bh, 14); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#1e140e'; ctx.textAlign = 'left'; lines.forEach((l, i) => ctx.fillText(l, bx + 14, by + 24 + i * 19));
    ctx.restore();
  }
  G.ui.mute = { x: W - 58, y: 14, w: 44, h: 44 }; roundBtn(ctx, G.ui.mute, 'sound', !G.save.muted);
}
const MAP_MAX_SCROLL = 390;
const W1_ZIGZAG_NODES = [
  [158, 198], // L1 (vlevo - ladí i s testy)
  [364, 266], // L2 (prudce vpravo)
  [216, 358], // L3 (střed-vlevo)
  [394, 448], // L4 (hluboko vpravo)
  [146, 540], // L5 3D Zdrhačka (výrazně vlevo)
  [336, 636], // L6 (vpravo-střed)
  [150, 734], // L7 (vlevo)
  [386, 826], // L8 (vpravo)
  [208, 922], // L9 (střed-vlevo)
  [368, 1020], // L10 3D Noční zdrhačka (vpravo)
];

function drawSelect(dt) {
  const I = G.A.imgs, tt = G.menuT || 0;
  const scroll = G.mapScroll || 0;
  const lSt = syncLives(G.save);
  const worlds = G.A.index.worlds || [];
  const wIdx = Math.max(0, Math.min(worlds.length - 1, G.selectedWorldIdx || 0));
  const world = worlds[wIdx] || worlds[0];
  const tabMeta = WORLD_TABS[wIdx] || WORLD_TABS[0];

  if (I.bg_garden) ctx.drawImage(I.bg_garden, 0, 0, W, H);
  // Subtle themed atmosphere tint per world
  const bgTints = ['rgba(8,3,14,0.60)', 'rgba(10,16,28,0.72)', 'rgba(24,14,8,0.70)', 'rgba(20,10,16,0.72)', 'rgba(6,18,30,0.72)'];
  ctx.fillStyle = bgTints[wIdx] || bgTints[0];
  ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = 0.78; ctx.drawImage(speckles(), 0, 0, 540, 960); ctx.restore();
  menuParticles(dt);

  const offsetY = 48;
  const pos = world.levels.map((l, i) => {
    const base = W1_ZIGZAG_NODES[i] || [i % 2 ? 360 : 170, 198 + i * 94];
    return [base[0], base[1] + offsetY - scroll];
  });
  const ebY = 1114 + offsetY - scroll;
  const eb = { x: W / 2 - 216, y: ebY, w: 432, h: 86 };

  // Scrollable organic underground map viewport (clipped cleanly under header + world tabs)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 146, W, H - 146);
  ctx.clip();

  const wTitle = world.name || (world.nameKey ? t(world.nameKey) : ('SVĚT ' + (wIdx + 1)));
  comicText(ctx, tabMeta.icon + ' ' + wTitle.toUpperCase(), W / 2, 178 - scroll, 26, tabMeta.accent, INK, { shadow: NEON_M, lw: 6 });

  // Organic winding burrow path (dug-out dirt tunnel + animated golden dotted trail)
  const trailPts = [...pos, [W / 2, eb.y + 8]];
  const strokePath = () => {
    ctx.beginPath();
    ctx.moveTo(trailPts[0][0], trailPts[0][1]);
    for (let i = 0; i < trailPts.length - 1; i++) {
      const [x1, y1] = trailPts[i], [x2, y2] = trailPts[i + 1];
      const midY = (y1 + y2) / 2;
      const sway = (i % 2 === 0 ? 1 : -1) * 26;
      ctx.bezierCurveTo(x1 + sway, midY, x2 - sway, midY, x2, y2);
    }
    ctx.stroke();
  };

  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.lineWidth = 28; ctx.strokeStyle = 'rgba(14,7,4,0.78)';
  strokePath();
  ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(96,58,34,0.78)';
  strokePath();
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(136,86,48,0.42)';
  strokePath();
  ctx.setLineDash([5, 11]); ctx.lineDashOffset = -tt * 28;
  ctx.lineWidth = 3.8; ctx.strokeStyle = tabMeta.accent;
  strokePath();
  ctx.restore();

  G.ui.cards = []; G.ui.runnerBtn = null;
  world.levels.forEach((l, i) => {
    const [x, y] = pos[i];
    const soon = !!l.comingSoon;
    const unlocked = isLevelUnlocked(l.id);
    const locked = !soon && !unlocked;
    const sv = G.save.levels[l.id];
    const is3d = l.type === 'runner';
    const isEgg = l.type === 'egg-shooter';
    const isEng = l.type === 'engine';
    const spSpec = l.type ? SPECIAL_MAP[l.type] : null;
    const isSpecial = is3d || isEgg || isEng || !!spSpec;
    const globalNum = l.globalNum || l.globalIndex || (wIdx * 10 + i + 1);
    const badge = l.badge || (is3d ? '3D' : isEgg ? 'VAJÍČKA' : isEng ? 'KABELY' : spSpec ? spSpec.badge : null);

    const r = { x: x - 48, y: y - 42, w: 96, h: 90 };
    if (y > 110 && y < H + 60) G.ui.cards.push({ r, id: l.id, soon, locked });
    if (is3d && !G.ui.runnerBtn) G.ui.runnerBtn = r;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.76, 0.76);
    if (!soon && !locked) ctx.scale(1 + Math.sin(tt * 3 + i * 0.9) * 0.03, 1 + Math.sin(tt * 3 + i * 0.9) * 0.03);
    ctx.fillStyle = 'rgba(0,0,0,0.52)'; ctx.beginPath(); ctx.arc(4, 7, 46, 0, 6.3); ctx.fill();
    const gg = ctx.createRadialGradient(-12, -14, 4, 0, 0, 48);
    if (soon || locked) { gg.addColorStop(0, '#5d5560'); gg.addColorStop(1, '#2a2430'); }
    else if (is3d) { gg.addColorStop(0, '#ff7be6'); gg.addColorStop(1, '#a0107f'); }
    else if (isEgg) { gg.addColorStop(0, '#ffae42'); gg.addColorStop(1, '#c42034'); }
    else if (isEng) { gg.addColorStop(0, '#72c2ff'); gg.addColorStop(1, '#1c4d8c'); }
    else if (spSpec) { gg.addColorStop(0, spSpec.col0); gg.addColorStop(1, spSpec.col1); }
    else { gg.addColorStop(0, '#fff36b'); gg.addColorStop(1, '#e09a00'); }
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 6.3); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    if (!soon && !locked) {
      ctx.shadowColor = isSpecial ? NEON_Y : tabMeta.accent; ctx.shadowBlur = 14;
      ctx.strokeStyle = isSpecial ? NEON_Y : tabMeta.accent; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, 51, 0, 6.3); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    comicText(ctx, locked ? '🔒' : String(globalNum), 0, 2, locked ? 34 : 44, (soon || locked) ? '#b8b0bc' : '#fff', INK, { lw: 7 });
    if (badge) {
      const bw = Math.max(54, badge.length * 11 + 18);
      ctx.fillStyle = locked ? '#6e6573' : NEON_Y;
      rr(ctx, 48 - bw * 0.65, -56, bw, 28, 8); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
      comicText(ctx, badge, 48 - bw * 0.15, -41, 17, INK, NEON_Y, { lw: 2 });
    }
    ctx.restore();

    if (!soon && !locked && sv && sv.done) {
      for (let k = 0; k < 3; k++) star(ctx, x - 18 + k * 18, y - 42, 7.2, sv.stars > k);
    }

    const nameTxt = levelName(l);
    ctx.save();
    ctx.font = '800 13px ' + FONT_B;
    const nw = Math.min(200, ctx.measureText(nameTxt).width + 20);
    ctx.fillStyle = 'rgba(14,8,12,0.84)';
    rr(ctx, x - nw / 2, y + 38, nw, 22, 8); ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = isSpecial ? 'rgba(255,230,0,0.65)' : 'rgba(255,255,255,0.22)'; ctx.stroke();
    ctx.fillStyle = (soon || locked) ? '#b9b0bb' : (isSpecial ? NEON_Y : '#fff7e6');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(nameTxt, x, y + 49);
    ctx.restore();
  });

  // End-of-world card at the bottom of the winding trail
  G.ui.nextWorldBtn = eb.y < H + 40 && eb.y + eb.h > 140 ? eb : null;
  ctx.save();
  ctx.translate(W / 2, eb.y + eb.h / 2); ctx.rotate(0.008);
  ctx.fillStyle = 'rgba(0,0,0,0.58)'; rr(ctx, -eb.w / 2 + 5, -eb.h / 2 + 7, eb.w, eb.h, 16); ctx.fill();
  const eg = ctx.createLinearGradient(-eb.w / 2, -eb.h / 2, eb.w / 2, eb.h / 2);
  eg.addColorStop(0, '#3a4a5e'); eg.addColorStop(0.55, '#253140'); eg.addColorStop(1, '#161d26');
  ctx.fillStyle = eg; rr(ctx, -eb.w / 2, -eb.h / 2, eb.w, eb.h, 16); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = tabMeta.accent; ctx.lineWidth = 2.2; rr(ctx, -eb.w / 2 + 5, -eb.h / 2 + 5, eb.w - 10, eb.h - 10, 12); ctx.stroke();
  if (wIdx < worlds.length - 1) {
    const nextTab = WORLD_TABS[wIdx + 1];
    comicText(ctx, 'DALŠÍ SVĚT: ' + nextTab.icon + ' ' + nextTab.short.toUpperCase(), 0, -10, 25, '#ffd166', INK, { shadow: '#10141c', lw: 6 });
    ctx.font = '800 13px ' + FONT_B; ctx.fillStyle = '#dbe7f5'; ctx.textAlign = 'center';
    ctx.fillText('Levely L' + ((wIdx + 1) * 10 + 1) + ' až L' + ((wIdx + 2) * 10) + ' včetně dvou rychlovek!', 0, 22);
  } else {
    comicText(ctx, '★ VZKAZ OD SYČÁKA (50/50)', 0, -10, 24, NEON_Y, INK, { shadow: '#10141c', lw: 6 });
    ctx.font = '800 13px ' + FONT_B; ctx.fillStyle = '#dbe7f5'; ctx.textAlign = 'center';
    ctx.fillText('Ručně piplaná butikovka · nový levely už se pečou!', 0, 22);
  }
  ctx.restore();

  ctx.restore(); // end scrollable map clip

  // Bottom bar: subtle scroll hint + utility buttons (Přehrát úvod + Názor)
  ctx.save();
  const bgFade = ctx.createLinearGradient(0, H - 72, 0, H);
  bgFade.addColorStop(0, 'rgba(8,3,14,0)');
  bgFade.addColorStop(1, 'rgba(8,3,14,0.94)');
  ctx.fillStyle = bgFade;
  ctx.fillRect(0, H - 72, W, 72);

  const introR = { x: 14, y: H - 46, w: 148, h: 34 };
  G.ui.replayIntroBtn = introR;
  ctx.fillStyle = 'rgba(24,14,30,0.92)'; rr(ctx, introR.x, introR.y, introR.w, introR.h, 11); ctx.fill();
  ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(255,230,0,0.7)'; ctx.stroke();
  ctx.font = '800 12.5px ' + FONT_B; ctx.fillStyle = '#fff5d6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('▶ Přehrát úvod', introR.x + introR.w / 2, introR.y + introR.h / 2);

  const fbR = { x: W - 146, y: H - 46, w: 132, h: 34 };
  G.ui.feedbackBtn = fbR;
  ctx.fillStyle = 'rgba(38,14,34,0.92)'; rr(ctx, fbR.x, fbR.y, fbR.w, fbR.h, 11); ctx.fill();
  ctx.lineWidth = 1.8; ctx.strokeStyle = NEON_M; ctx.stroke();
  ctx.fillStyle = '#ffd9f5';
  ctx.fillText('💬 Napsat názor', fbR.x + fbR.w / 2, fbR.y + fbR.h / 2);

  if (scroll < MAP_MAX_SCROLL - 20) {
    const bob = Math.sin(tt * 4) * 2;
    ctx.fillStyle = 'rgba(18,10,16,0.92)';
    rr(ctx, W / 2 - 86, H - 44 + bob, 172, 30, 12); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,230,0,0.7)'; ctx.stroke();
    ctx.font = '800 11.5px ' + FONT_B; ctx.fillStyle = NEON_Y;
    ctx.fillText('▼ POSUŇ DOLŮ ▼', W / 2, H - 29 + bob);
  }
  ctx.restore();

  // Pinned top header backdrop (covers header + 5-world switcher)
  const hg = ctx.createLinearGradient(0, 0, 0, 152);
  hg.addColorStop(0, 'rgba(10,5,14,0.98)');
  hg.addColorStop(0.88, 'rgba(10,5,14,0.92)');
  hg.addColorStop(1, 'rgba(10,5,14,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, 152);

  // Row 1: MŮJ SYČÁK + ♥ PODPOŘ NÁS
  const pb = { x: 68, y: 14, w: 196, h: 44 };
  G.ui.pepaBtn = pb;
  ctx.save();
  ctx.fillStyle = 'rgba(30,20,24,0.95)'; rr(ctx, pb.x, pb.y, pb.w, pb.h, 13); ctx.fill();
  ctx.lineWidth = 2.8; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  if (I.hero_portrait) {
    ctx.save();
    ctx.beginPath(); ctx.arc(pb.x + 22, pb.y + 22, 17, 0, 6.2832); ctx.fillStyle = '#140c10'; ctx.fill(); ctx.clip();
    ctx.drawImage(I.hero_portrait, pb.x + 4, pb.y + 4, 36, 38);
    ctx.restore();
    ctx.beginPath(); ctx.arc(pb.x + 22, pb.y + 22, 17, 0, 6.2832); ctx.lineWidth = 2; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  }
  comicText(ctx, 'MŮJ SYČÁK', pb.x + 114, pb.y + 24, 19, '#f2c14e', INK, { lw: 4 });
  ctx.restore();

  const sb = { x: 274, y: 14, w: 198, h: 44 };
  G.ui.supportBtn = sb;
  ctx.save();
  const sbg = ctx.createLinearGradient(sb.x, sb.y, sb.x + sb.w, sb.y + sb.h);
  sbg.addColorStop(0, '#6a1830'); sbg.addColorStop(1, '#3d0e1e');
  ctx.fillStyle = sbg; rr(ctx, sb.x, sb.y, sb.w, sb.h, 13); ctx.fill();
  ctx.lineWidth = 2.8; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  comicText(ctx, '♥ PODPOŘ NÁS', sb.x + sb.w / 2, sb.y + 24, 18, '#ffd984', INK, { lw: 4 });
  ctx.restore();

  // Row 2: Compact centered status strip (LUP + real Lives countdown / ∞)
  ctx.save();
  ctx.fillStyle = 'rgba(24,16,18,0.94)'; rr(ctx, 68, 65, 132, 30, 10); ctx.fill();
  ctx.lineWidth = 1.8; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  comicText(ctx, '★ ' + (G.save.lup || 0) + ' LUP', 134, 81, 15, '#f2c14e', INK, { lw: 3 });

  const lb = { x: 210, y: 65, w: 262, h: 30 };
  G.ui.livesBtn = lb;
  ctx.fillStyle = lSt.isUnlimited ? 'rgba(54,36,8,0.96)' : 'rgba(26,10,20,0.94)';
  rr(ctx, lb.x, lb.y, lb.w, lb.h, 10); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = lSt.isUnlimited ? NEON_Y : (lSt.isClub ? '#f2c14e' : '#ff4d7d'); ctx.stroke();

  let livesLabel;
  let livesCol = '#ff6b93';
  if (lSt.isUnlimited) {
    livesLabel = '∞ NEOMEZENÝ · ' + formatCountdown(lSt.unlimitedMs);
    livesCol = NEON_Y;
  } else if (lSt.lives < lSt.maxLives) {
    livesLabel = '♥ ' + lSt.lives + '/' + lSt.maxLives + '  ·  +1 za ' + formatCountdown(lSt.nextLifeInMs);
    livesCol = '#ff85a6';
  } else {
    livesLabel = '♥ ' + lSt.lives + '/' + lSt.maxLives + (lSt.isClub ? ' · TAJNEJ KLUB' : ' ŽIVOTŮ');
    livesCol = lSt.isClub ? '#ffd97a' : '#ff6b93';
  }
  comicText(ctx, livesLabel, lb.x + lb.w / 2, lb.y + 16, 14.5, livesCol, INK, { lw: 3.2 });
  ctx.restore();

  // Row 3: 5-world switcher strip (1 Zahrada .. 5 Čerpadlo)
  G.ui.worldTabs = [];
  const tabCount = Math.min(WORLD_TABS.length, worlds.length);
  const gap = 6;
  const tabW = Math.floor((W - 28 - (tabCount - 1) * gap) / tabCount);
  for (let i = 0; i < tabCount; i++) {
    const tm = WORLD_TABS[i];
    const tx = 14 + i * (tabW + gap), ty = 102, th = 36;
    const active = i === wIdx;
    const r = { x: tx, y: ty, w: tabW, h: th };
    G.ui.worldTabs.push({ idx: i, r });
    ctx.save();
    ctx.fillStyle = active ? tm.bg : 'rgba(20,14,24,0.88)';
    rr(ctx, tx, ty, tabW, th, 10); ctx.fill();
    ctx.lineWidth = active ? 2.6 : 1.5;
    ctx.strokeStyle = active ? tm.accent : 'rgba(255,255,255,0.22)';
    ctx.stroke();
    ctx.font = (active ? '900' : '700') + ' 11.5px ' + FONT_B;
    ctx.fillStyle = active ? tm.accent : '#cfc4d6';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(tm.num + ' ' + tm.short, tx + tabW / 2, ty + th / 2 + 1);
    ctx.restore();
  }

  G.ui.back = { x: 14, y: 14, w: 44, h: 44 }; roundBtn(ctx, G.ui.back, 'back');
  G.ui.mute = { x: W - 58, y: 14, w: 44, h: 44 }; roundBtn(ctx, G.ui.mute, 'sound', !G.save.muted);
}
function drawHUD() {
  const w = G.world, U = G.ui, I = G.A.imgs;
  const now = performance.now() / 1000;
  // Slim dark grimy metal/wood top bar (70px)
  const g = ctx.createLinearGradient(0, 0, 0, HUD_H);
  g.addColorStop(0, 'rgba(14,7,18,0.94)');
  g.addColorStop(1, 'rgba(22,12,24,0.82)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = INK;
  ctx.fillRect(0, HUD_H - 3, W, 3);
  ctx.fillStyle = 'rgba(255,43,214,0.75)';
  ctx.fillRect(0, HUD_H - 1.5, W, 1.5);

  // Left & Right buttons (40x40 centered vertically)
  U.menu = { x: 8, y: 15, w: 40, h: 40 }; roundBtn(ctx, U.menu, 'menu');
  U.restart = { x: W - 96, y: 15, w: 40, h: 40 }; roundBtn(ctx, U.restart, 'restart');
  U.mute = { x: W - 48, y: 15, w: 40, h: 40 }; roundBtn(ctx, U.mute, 'sound', !G.save.muted);

  // Goal pills (compact, high-contrast)
  const types = Object.keys(w.goals);
  const pillW = types.length > 2 ? 56 : 74;
  let gx = 55;
  U.goals = { x: 53, y: 12, w: Math.max(76, types.length * (pillW + 5)), h: 46 };
  for (const k of types) {
    const gl = w.goals[k], img = I[k], done = gl.have >= gl.need;
    ctx.fillStyle = done ? 'rgba(255,230,0,0.22)' : 'rgba(255,255,255,0.08)';
    rr(ctx, gx, 14, pillW, 42, 11); ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = done ? NEON_Y : 'rgba(255,255,255,0.26)'; ctx.stroke();
    if (img) {
      const sc = Math.min(28 / img.width, 28 / img.height), ww = img.width * sc, hh = img.height * sc;
      ctx.drawImage(img, gx + 4 + (28 - ww) / 2, 14 + (42 - hh) / 2, ww, hh);
    }
    comicText(ctx, gl.have + '/' + gl.need, gx + pillW - 21, 36, 22, done ? NEON_Y : '#fff', INK, { lw: 4.5 });
    gx += pillW + 5;
  }

  // Expressive comic chrup HUD (actual glossy comic teeth + numeric fraction + golden '+' button)
  const leftRaw = Math.max(0, w.teethLeft());
  const tx = Math.max(204, gx + 4);
  const plusSize = 34;
  const plusX = W - 104 - plusSize;
  const tw = Math.max(150, plusX - 5 - tx);
  const ty = 10, th = 50;
  U.teeth = { x: tx, y: ty, w: tw, h: th };
  hudTeethJaw(ctx, tx, ty, tw, th, leftRaw, w.teeth.budget, w.teeth.par, now);

  // Small round golden '+' button right next to chrup -> opens Zubařská pohotovost
  U.teethPlus = { x: plusX, y: ty + (th - plusSize) / 2, w: plusSize, h: plusSize };
  ctx.save();
  const pcx = U.teethPlus.x + plusSize / 2, pcy = U.teethPlus.y + plusSize / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath(); ctx.arc(pcx + 1, pcy + 2, plusSize / 2, 0, 6.2832); ctx.fill();
  const pg = ctx.createRadialGradient(pcx - 4, pcy - 5, 2, pcx, pcy, plusSize / 2);
  pg.addColorStop(0, '#fff48f');
  pg.addColorStop(0.55, '#f2c14e');
  pg.addColorStop(1, '#c4830e');
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.arc(pcx, pcy, plusSize / 2, 0, 6.2832); ctx.fill();
  ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pcx - 7, pcy); ctx.lineTo(pcx + 7, pcy);
  ctx.moveTo(pcx, pcy - 7); ctx.lineTo(pcx, pcy + 7);
  ctx.stroke();
  ctx.restore();

  // Active booster pills (below slim HUD)
  const h = w.hero; let ex = 14; const ey = HUD_H + 10;
  for (const [k, col] of [['frenzy', NEON_M], ['coffee', '#c08040'], ['vd41', '#2bf0ff'], ['comedown', '#8a6fb0']]) if (h.effects[k] > 0) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; rr(ctx, ex, ey, 112, 24, 10); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = '800 12px ' + FONT_B; ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(t('el.' + (k === 'frenzy' ? 'paintcan' : k === 'comedown' ? 'paintcan' : k) + '.name').slice(0, 11) + ' ' + h.effects[k].toFixed(1), ex + 8, ey + 16); ex += 120;
  }
  if (h.inv.gum > 0) { ctx.fillStyle = '#ff6fc8'; ctx.font = '800 12px ' + FONT_B; ctx.fillText(t('el.gum.name') + ' x' + h.inv.gum, ex + 6, ey + 16); }
  if (G.level && G.level.boosterBtn === 'paintcan' && w.status === 'play') {
    const br = { x: 12, y: H - 72, w: 58, h: 58 }; U.boosterBtn = br;
    ctx.save();
    ctx.fillStyle = 'rgba(22,12,26,0.92)'; rr(ctx, br.x, br.y, br.w, br.h, 14); ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = h.effects.frenzy > 0 ? NEON_Y : NEON_M; ctx.stroke();
    const img = I.paintcan;
    if (img) { const sc = Math.min(40 / img.width, 40 / img.height); ctx.drawImage(img, br.x + (br.w - img.width * sc) / 2, br.y + 5, img.width * sc, img.height * sc); }
    ctx.fillStyle = NEON_Y; rr(ctx, br.x + 28, br.y + 39, 28, 16, 6); ctx.fill();
    ctx.fillStyle = INK; ctx.font = '900 10px ' + FONT_B; ctx.textAlign = 'center'; ctx.fillText('8s', br.x + 42, br.y + 50);
    ctx.restore();
  } else U.boosterBtn = null;
  // VD-41 in the booster bar (from Level 6 on): one tap = Pepa oils up and slips through rusty grates
  if (G.level && G.level.vd41 && w.status === 'play') {
    const vb = { x: U.boosterBtn ? 80 : 12, y: H - 72, w: 58, h: 58 }; U.vdBtn = vb; const stock = G.save.vd41Stock ?? 3, on = h.effects.vd41 > 0;
    ctx.save();
    ctx.fillStyle = 'rgba(10,18,40,0.92)'; rr(ctx, vb.x, vb.y, vb.w, vb.h, 14); ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = on ? NEON_Y : '#3d9bff'; ctx.stroke();
    ctx.translate(vb.x + 26, vb.y + 28); ctx.rotate(-0.2);
    ctx.fillStyle = '#2f6bff'; rr(ctx, -8, -14, 16, 27, 4); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#ffd21a'; ctx.fillRect(-8, -5, 16, 8); ctx.fillStyle = '#c9ced8'; ctx.fillRect(-5, -19, 10, 5);
    ctx.strokeStyle = '#e8121e'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(3, -18); ctx.lineTo(15, -24); ctx.stroke();
    ctx.rotate(0.2); ctx.translate(-(vb.x + 26), -(vb.y + 28));
    ctx.fillStyle = stock > 0 ? NEON_Y : '#ff4d6d'; rr(ctx, vb.x + 30, vb.y + 39, 26, 16, 6); ctx.fill();
    ctx.fillStyle = INK; ctx.font = '900 11px ' + FONT_B; ctx.textAlign = 'center'; ctx.fillText(stock > 0 ? 'x' + stock : '+', vb.x + 43, vb.y + 51);
    ctx.restore();
  } else U.vdBtn = null;
}
function useVD41() {
  const w = G.world; if (!w || w.status !== 'play') return false;
  const stock = G.save.vd41Stock ?? 3;
  if (stock <= 0) { sfx.click(); G.toast = { text: t('ui.vdEmpty'), t: 0 }; hooks.track('booster_empty', { id: 'vd41' }); return false; }
  G.save.vd41Stock = stock - 1; persist(); w.applyBooster('vd41', w.hero); hooks.track('booster_use', { id: 'vd41', from: 'bar' }); return true;
}
function drawBoosterModal(dt) {
  const bm = G.boosterModal; bm.t += dt; const I = G.A.imgs;
  ctx.fillStyle = 'rgba(8,3,12,' + Math.min(0.84, bm.t * 4) + ')'; ctx.fillRect(0, 0, W, H);
  const pw = 456, ph = 390, px = (W - pw) / 2, py = (H - ph) / 2;
  ctx.save(); ctx.translate(W / 2, H / 2); const sc = Math.min(1, 0.72 + bm.t * 2.2); ctx.scale(sc, sc); ctx.translate(-W / 2, -H / 2);
  ctx.fillStyle = '#1b0f22'; rr(ctx, px, py, pw, ph, 22); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = NEON_M; ctx.stroke();
  comicText(ctx, t('ui.boosterTitle'), W / 2, py + 44, 44, NEON_Y, INK, { shadow: NEON_M, lw: 9 });
  ctx.font = '700 16px ' + FONT_B; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.fillText(t('ui.boosterSub'), W / 2, py + 86);
  if (I.paintcan) { const k = 74 / I.paintcan.height; ctx.drawImage(I.paintcan, W / 2 - I.paintcan.width * k / 2, py + 98, I.paintcan.width * k, 74); }
  U.bmBoutique = { x: px + 26, y: py + 184, w: pw - 52, h: 58 };
  button(ctx, U.bmBoutique, 'OTEVŘÍT PEPŮV ŠPAJZ', { size: 24, pulse: true });
  U.bmShop = { x: px + 26, y: py + 252, w: pw - 52, h: 54 };
  button(ctx, U.bmShop, t('ui.boosterShop'), { size: 24, alt: true });
  U.bmBack = { x: px + 90, y: py + 318, w: pw - 180, h: 46 };
  button(ctx, U.bmBack, t('ui.boosterBack'), { size: 22 });
  ctx.restore();
}
function drawBanner() {
  const b = G.banner; if (!b) return; const a = Math.min(1, b.t * 3, (3.2 - b.t) * 2); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a; const y = 190 - (1 - Math.min(1, b.t * 3)) * 30;
  comicText(ctx, t('ui.level') + ' ' + G.level.world + '-' + G.level.index, W / 2, y - 46, 24, NEON_M, INK, { lw: 5 });
  comicText(ctx, levelName(G.level), W / 2, y, 44, NEON_Y, INK, { shadow: NEON_M, lw: 9 });
  ctx.font = 'italic 700 16px ' + FONT_B; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.shadowColor = '#000'; ctx.shadowBlur = 6; ctx.fillText(levelStory(G.level), W / 2, y + 40);
  ctx.restore();
}
function drawQuip() {
  const q = G.quip; if (!q || G.modal || !G.world) return;
  const w = G.world, h = w.hero;
  const a = Math.min(1, (q.ttl - q.t) * 3); if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.font = '700 19px "Comic Relief", Nunito, sans-serif';
  const maxW = 250, lines = wrap(ctx, q.text, maxW);
  const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const bw = Math.max(120, tw + 44), bh = 22 + lines.length * 23;
  // anchor: above the head; if no room (under HUD) put it beside him
  const headY = h.y - 34;
  let below = false, side = 0;
  const topMin = HUD_H + 8;
  let by = headY - 22 - bh;
  if (by < topMin) { by = Math.max(topMin, h.y - bh - 70); if (by + bh > headY - 14) { side = h.x < W / 2 ? 1 : -1; by = Math.max(topMin, h.y - bh - 40); } }
  by = Math.min(by, H - bh - 14);
  let bx = side ? (side > 0 ? h.x + 40 : h.x - 40 - bw) : h.x - bw / 2 + (h.dir > 0 ? 14 : -14);
  bx = Math.max(10, Math.min(W - 10 - bw, bx));
  // pop-in bounce + slight jitter
  const k = Math.min(1, q.t / 0.32); const ease = k < 1 ? 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2) : 1;
  const jit = q.t < 0.5 ? Math.sin(q.t * 60) * (0.5 - q.t) * 4 : Math.sin(q.t * 3.1) * 0.6;
  const px = bx + bw / 2, py = by + bh;
  ctx.translate(px + jit, py); ctx.rotate(jit * 0.004 - 0.015); ctx.scale(ease, ease); ctx.translate(-px, -py);
  // wobbly hand-inked outline path
  const seed = q.seed || 1;
  const wob = (u) => Math.sin(u * 9 + seed) * 1.6 + Math.sin(u * 17 + seed * 2.3) * 0.9;
  const path = () => {
    ctx.beginPath(); const N = 56, rx = bw / 2 + 6, ry = bh / 2 + 4, cx0 = bx + bw / 2, cy0 = by + bh / 2;
    for (let i = 0; i <= N; i++) { const u = i / N * Math.PI * 2; const rr2 = 1 + wob(u) / 60; const x = cx0 + Math.cos(u) * rx * rr2, y = cy0 + Math.sin(u) * ry * rr2; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.closePath();
  };
  // pointer tail toward his head
  const hx = h.x + h.dir * 22, hy = headY + 6;
  const baseX = Math.max(bx + 24, Math.min(bx + bw - 24, hx + (side ? -side * 10 : 0)));
  const tailBaseY = side ? by + bh * 0.7 : by + bh + 2;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.save(); ctx.translate(4, 5); path(); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#efe2bf';
  ctx.beginPath();
  if (side) { const sx = side > 0 ? bx + 2 : bx + bw - 2; ctx.moveTo(sx, tailBaseY - 9); ctx.lineTo(hx, hy); ctx.lineTo(sx, tailBaseY + 9); }
  else { ctx.moveTo(baseX - 11, tailBaseY - 4); ctx.quadraticCurveTo(baseX - 4, (tailBaseY + hy) / 2, hx, hy); ctx.quadraticCurveTo(baseX + 8, (tailBaseY + hy) / 2 + 2, baseX + 11, tailBaseY - 4); }
  ctx.closePath(); ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#14100c'; ctx.stroke();
  ctx.save(); ctx.shadowColor = 'rgba(255,240,200,0.34)'; ctx.shadowBlur = 12; path(); ctx.fillStyle = '#f2e5c3'; ctx.fill(); ctx.restore();
  ctx.save(); path(); ctx.clip();
  if (G.A.imgs.tex_soil) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = a * 0.16; ctx.drawImage(G.A.imgs.tex_soil, bx - 20, by - 20, bw + 40, bh + 40); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; }
  // dirt smears + scuffs
  let s = Math.floor(seed * 97) + 5; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 7; i++) { ctx.fillStyle = 'rgba(70,45,20,' + (0.08 + R() * 0.14) + ')'; ctx.beginPath(); ctx.ellipse(bx + R() * bw, by + R() * bh, 6 + R() * 16, 2 + R() * 5, R() * 3, 0, 6.3); ctx.fill(); }
  for (let i = 0; i < 14; i++) { ctx.fillStyle = 'rgba(30,18,8,' + (0.2 + R() * 0.4) + ')'; ctx.beginPath(); ctx.arc(bx + R() * bw, by + R() * bh, 0.5 + R() * 1.3, 0, 6.3); ctx.fill(); }
  const vg = ctx.createRadialGradient(px, by + bh / 2, bh * 0.3, px, by + bh / 2, bw * 0.6); vg.addColorStop(0, 'rgba(60,35,10,0)'); vg.addColorStop(1, 'rgba(60,35,10,0.32)'); ctx.fillStyle = vg; ctx.fillRect(bx - 8, by - 8, bw + 16, bh + 16);
  // magenta accent underline scribble
  ctx.strokeStyle = 'rgba(255,43,214,0.55)'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(bx + 18, by + bh - 7); ctx.quadraticCurveTo(px, by + bh - 3, bx + bw - 18, by + bh - 8); ctx.stroke();
  ctx.restore();
  // cover tail base seam
  ctx.fillStyle = '#f2e5c3';
  if (!side) ctx.fillRect(baseX - 9, tailBaseY - 6, 18, 5);
  // ink outline, double pass = hand-inked
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#14100c'; ctx.lineWidth = 3.2; path(); ctx.stroke();
  ctx.globalAlpha = a * 0.45; ctx.lineWidth = 1.2; ctx.save(); ctx.translate(1.2, -0.8); path(); ctx.stroke(); ctx.restore(); ctx.globalAlpha = a;
  // text
  ctx.fillStyle = '#1a120b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => { const yy = by + 14 + i * 23 + 11; ctx.save(); ctx.translate(px, yy); ctx.rotate((i % 2 ? 1 : -1) * 0.008); ctx.fillText(l, 0, 0); ctx.restore(); });
  ctx.restore();
}
function infoSpec(id, intro, custom) {
  const L = (k) => t('ui.labels.' + k);
  if (custom && (custom.title || custom.text)) {
    return { tag: intro ? t('ui.newIntro') : t('ui.info'), tagColor: intro ? NEON_M : '#2b8cff', title: custom.title || id,
      rows: [{ label: L('what'), text: custom.text || '' }] };
  }
  const v = (k) => { const s = t('el.' + id + '.' + k); return s === 'el.' + id + '.' + k ? '' : s; };
  return { tag: intro ? t('ui.newIntro') : t('ui.info'), tagColor: intro ? NEON_M : '#2b8cff', title: v('name') || id,
    rows: [{ label: L('what'), text: v('what') }, { label: L('use'), text: v('use') }, { label: L('behaves'), text: v('behaves') }, { label: L('combo'), text: v('combo') }] };
}
function drawModal(dt) {
  const m = G.modal; m.t += dt;
  ctx.fillStyle = 'rgba(5,0,10,' + (m.intro ? 0.34 : 0.25) + ')'; ctx.fillRect(0, 0, W, H);
  // highlight ring around the subject
  ctx.save(); ctx.strokeStyle = NEON_Y; ctx.lineWidth = 3; ctx.shadowColor = NEON_Y; ctx.shadowBlur = 12; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -m.t * 30;
  ctx.beginPath(); ctx.arc(m.anchor.x, m.anchor.y, 30 + Math.sin(m.t * 6) * 3, 0, 6.3); ctx.stroke(); ctx.restore();
  const spec = infoSpec(m.id, m.intro, m.custom); spec.anchor = m.anchor;
  const sc = Math.min(1, 0.6 + m.t * 4);
  ctx.save(); ctx.translate(m.anchor.x * (1 - sc), m.anchor.y * (1 - sc)); ctx.scale(sc, sc);
  if (m.intro) spec.button = t('ui.ok'); else spec.footer = t('ui.tapClose');
  const r = bubble(ctx, spec); ctx.restore();
  G.ui.modalBtn = r.btn && sc >= 1 ? r.btn : null; G.ui.modalBox = r.box;
}
function drawLastChance(dt) {
  const lc = G.lastChance; lc.t += dt; const I = G.A.imgs;
  const manual = Boolean(lc.manual);
  ctx.fillStyle = 'rgba(6,2,14,' + Math.min(0.84, lc.t * 3) + ')'; ctx.fillRect(0, 0, W, H);
  const k = Math.min(1, lc.t * 3.8), ease = 1 - Math.pow(1 - k, 3);
  ctx.save(); ctx.translate(0, (1 - ease) * 80); ctx.globalAlpha = k;

  const heroImg = I.hero_cackle || I.hero_crawl;
  if (heroImg) {
    const s = 1 + Math.sin(lc.t * 5.5) * 0.015;
    const ww = 210 * s, hh = ww * heroImg.height / heroImg.width;
    ctx.save(); ctx.translate(W / 2 - 58, 176); ctx.rotate(-0.04 + Math.sin(lc.t * 4) * 0.02);
    ctx.drawImage(heroImg, -ww / 2, -hh / 2, ww, hh);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(W / 2 + 94, 160 + Math.sin(lc.t * 4.5) * 5);
  ctx.rotate(0.16);
  tooth(ctx, 0, 0, 2.35);
  if (!manual) {
    ctx.strokeStyle = '#ff2b4a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-4, -14); ctx.lineTo(3, -2); ctx.lineTo(-3, 8); ctx.stroke();
  }
  comicText(ctx, manual ? '+6!' : '0!', 28, -20, 32, manual ? NEON_Y : '#ff453a', INK, { lw: 6 });
  ctx.restore();

  const hasSpare = (G.save.spareTeeth || 0) > 0;
  const px = 22, py = 278, pw = W - 44, ph = hasSpare ? (manual ? 580 : 618) : (manual ? 520 : 562);
  ctx.fillStyle = 'rgba(0,0,0,0.62)'; rr(ctx, px + 6, py + 8, pw, ph, 24); ctx.fill();
  ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 24); ctx.fill();
  grimeRR(ctx, px, py, pw, ph, 24);
  ctx.lineWidth = 4.2; ctx.strokeStyle = INK; ctx.stroke();

  comicText(ctx, 'ZUBAŘSKÁ POHOTOVOST', W / 2, py + 12, 36, '#ff453a', INK, { shadow: NEON_Y, lw: 7.5 });

  ctx.fillStyle = '#241219';
  rr(ctx, W / 2 - 148, py + 48, 296, 30, 11); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  comicText(ctx, 'NOUZOVEJ CHRUP  ·  29 KČ', W / 2, py + 64, 18, '#ffd86b', INK, { lw: 3.5 });

  const gap = 10;
  const cw = Math.floor((pw - 36 - gap * 2) / 3);
  const ch = 166;
  const cx0 = px + 18;
  const cy = py + 96;
  const cards = [
    { title: '+6 ZUBŮ', sub1: 'hned do', sub2: 'levelu', draw: drawGlowingChrupIcon },
    { title: '15 MIN ∞', sub1: 'neomezený', sub2: 'životy', draw: drawUnlimitedHeartIcon },
    { title: '1× KAŽDEJ', sub1: 'VD-41, kafe', sub2: 'a barva', draw: drawMiniBoostersIcon },
  ];

  cards.forEach((c, idx) => {
    const x = cx0 + idx * (cw + gap);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)'; rr(ctx, x + 3, cy + 4, cw, ch, 15); ctx.fill();
    const cg = ctx.createLinearGradient(x, cy, x, cy + ch);
    cg.addColorStop(0, '#321822');
    cg.addColorStop(1, '#190b12');
    ctx.fillStyle = cg; rr(ctx, x, cy, cw, ch, 15); ctx.fill();
    ctx.lineWidth = 2.8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(242,193,78,0.58)'; rr(ctx, x + 3, cy + 3, cw - 6, ch - 6, 12); ctx.stroke();

    c.draw(ctx, x + cw / 2, cy + 46, 1.05);
    comicText(ctx, c.title, x + cw / 2, cy + 104, 21, NEON_Y, INK, { lw: 4.5 });

    ctx.font = '800 13px ' + FONT_B;
    ctx.fillStyle = '#f8ecd4';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.sub1, x + cw / 2, cy + 131);
    ctx.fillText(c.sub2, x + cw / 2, cy + 148);
    ctx.restore();
  });

  const U = G.ui;
  const bx = px + 22, bw = pw - 44;
  let btnY = cy + ch + 18;

  if (hasSpare) {
    U.lcSpare = { x: bx, y: btnY, w: bw, h: 52 };
    button(ctx, U.lcSpare, 'POUŽÍT REZERVNÍ CHRUP (+6) · MÁŠ ' + G.save.spareTeeth + '×', { size: 20, alt: true });
    btnY += 64;
  } else {
    U.lcSpare = null;
  }

  U.lcShop = { x: bx, y: btnY, w: bw, h: 66 };
  button(ctx, U.lcShop, 'KOUPIT ZA 29 KČ', { size: 28, pulse: true });

  ctx.save();
  ctx.font = '700 12px ' + FONT_B;
  ctx.fillStyle = '#3c2416';
  ctx.textAlign = 'center';
  const noteLines = wrap(ctx, 'Jednorázová platba přes Stripe · 100 % bez reklam · Podporuješ nezávislou českou hru Apps by KaZ', bw - 4);
  noteLines.forEach((line, i) => ctx.fillText(line, W / 2, btnY + 86 + i * 16));
  ctx.restore();

  const retryY = btnY + 132;
  U.lcRetry = { x: bx + 18, y: retryY, w: bw - 36, h: 52 };
  button(ctx, U.lcRetry, manual ? 'ZAVŘÍT A HRÁT DÁL' : 'ZKUSIT ZNOVA ZADARMO', { size: 21, alt: true });

  if (!manual) {
    const lSt = syncLives(G.save);
    ctx.font = '700 12px ' + FONT_B;
    ctx.fillStyle = '#5c2632';
    ctx.textAlign = 'center';
    const lifeHint = lSt.isUnlimited
      ? 'Máš neomezený životy (∞ ' + formatCountdown(lSt.unlimitedMs) + ') · restart tě nic nestojí'
      : 'Restart levelu za 1 život · Máš ♥ ' + lSt.lives + '/' + lSt.maxLives + (lSt.lives < lSt.maxLives ? (' (+1 za ' + formatCountdown(lSt.nextLifeInMs) + ')') : '');
    ctx.fillText(lifeHint, W / 2, retryY + 70);
  }

  ctx.restore();
}

function drawLivesModal(dt) {
  const m = G.livesModal; m.t += dt;
  const lSt = syncLives(G.save);
  ctx.fillStyle = 'rgba(6,2,14,' + Math.min(0.82, m.t * 3) + ')'; ctx.fillRect(0, 0, W, H);
  const k = Math.min(1, m.t * 4), ease = 1 - Math.pow(1 - k, 3);
  ctx.save(); ctx.translate(0, (1 - ease) * 60); ctx.globalAlpha = k;

  const px = 28, py = 200, pw = W - 56, ph = 528;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(ctx, px + 6, py + 8, pw, ph, 24); ctx.fill();
  ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 24); ctx.fill();
  grimeRR(ctx, px, py, pw, ph, 24);
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();

  comicText(ctx, lSt.lives <= 0 ? 'DOŠLY ŽIVOTY!' : 'ENERGIE A ŽIVOTY', W / 2, py + 12, 36, '#ff4d7d', INK, { shadow: NEON_Y, lw: 7.5 });

  const sx = px + 22, sy = py + 56, sw = pw - 44, sh = 112;
  ctx.fillStyle = '#241219'; rr(ctx, sx, sy, sw, sh, 16); ctx.fill();
  ctx.lineWidth = 2.6; ctx.strokeStyle = lSt.isUnlimited ? NEON_Y : '#f2c14e'; ctx.stroke();

  drawUnlimitedHeartIcon(ctx, sx + 52, sy + sh / 2, 1.15);
  ctx.textAlign = 'left';
  if (lSt.isUnlimited) {
    comicText(ctx, '∞ NEOMEZENÝ ŽIVOTY', sx + 104, sy + 36, 23, NEON_Y, INK, { align: 'left', lw: 4.5 });
    ctx.font = '800 16px ' + FONT_B; ctx.fillStyle = '#fff5d6';
    ctx.fillText('Zbývá ještě: ' + formatCountdown(lSt.unlimitedMs), sx + 104, sy + 70);
  } else {
    comicText(ctx, '♥ ' + lSt.lives + ' / ' + lSt.maxLives + (lSt.isClub ? ' (TAJNEJ KLUB)' : ' ŽIVOTŮ'), sx + 104, sy + 34, 24, '#ff7ba0', INK, { align: 'left', lw: 4.5 });
    ctx.font = '800 15px ' + FONT_B; ctx.fillStyle = '#fff5d6';
    if (lSt.lives < lSt.maxLives) {
      ctx.fillText('+1 ♥ za ' + formatCountdown(lSt.nextLifeInMs), sx + 104, sy + 64);
    } else {
      ctx.fillText('Plná nádrž! Můžeš hned vyrazit.', sx + 104, sy + 64);
    }
    ctx.font = '700 12px ' + FONT_B; ctx.fillStyle = '#d4bca0';
    ctx.fillText(lSt.isClub ? 'Klubový dobíjení: 1 život každých 10 minut' : 'Dobíjení: 1 život / 20 min (v Klubu za 10 min)', sx + 104, sy + 90);
  }

  const ox = px + 22, oy = sy + sh + 18, ow = pw - 44, oh = 152;
  ctx.fillStyle = '#1b1124'; rr(ctx, ox, oy, ow, oh, 16); ctx.fill();
  ctx.lineWidth = 2.6; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  comicText(ctx, 'PLNÁ ENERGIE NA VEČER · 49 KČ', W / 2, oy + 26, 22, '#ffd86b', INK, { lw: 4.5 });
  ctx.font = '700 14px ' + FONT_B; ctx.fillStyle = '#f6ead8'; ctx.textAlign = 'center';
  wrap(ctx, '2 hodiny neomezených životů na všechny hádanky i zdrhačky + 1× VD-41, Káva a Barva.', ow - 28).forEach((l, i) => ctx.fillText(l, W / 2, oy + 58 + i * 20));

  const U = G.ui;
  U.lmEnergy = { x: ox + 16, y: oy + 96, w: ow - 32, h: 46 };
  button(ctx, U.lmEnergy, 'KOUPIT ZA 49 KČ (STRIPE)', { size: 22, pulse: true });

  U.lmClub = { x: px + 22, y: oy + oh + 16, w: pw - 44, h: 50 };
  button(ctx, U.lmClub, 'PEPŮV TAJNEJ KLUB (MAX 8 ♥ · 10 MIN)', { size: 19, alt: true });

  U.lmClose = { x: W / 2 - 105, y: oy + oh + 80, w: 210, h: 48 };
  button(ctx, U.lmClose, 'ZAVŘÍT', { size: 22 });

  ctx.restore();
}

function drawPaidModal(dt) {
  const m = G.paidModal; m.t += dt; const I = G.A.imgs;
  ctx.fillStyle = 'rgba(6,2,14,' + Math.min(0.86, m.t * 3) + ')'; ctx.fillRect(0, 0, W, H);
  const k = Math.min(1, m.t * 4), ease = 1 - Math.pow(1 - k, 3);
  ctx.save(); ctx.translate(0, (1 - ease) * 70); ctx.globalAlpha = k;

  const heroImg = I.hero_cackle || I.hero_portrait;
  if (heroImg) {
    const ww = 215, hh = ww * heroImg.height / heroImg.width;
    ctx.save(); ctx.translate(W / 2, 182); ctx.rotate(Math.sin(m.t * 5) * 0.03);
    ctx.drawImage(heroImg, -ww / 2, -hh / 2, ww, hh);
    ctx.restore();
  }

  const rewards = m.rewards || [];
  const px = 26, py = 286, pw = W - 52, ph = Math.max(410, 290 + rewards.length * 42);
  ctx.fillStyle = 'rgba(0,0,0,0.62)'; rr(ctx, px + 6, py + 8, pw, ph, 24); ctx.fill();
  ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 24); ctx.fill();
  grimeRR(ctx, px, py, pw, ph, 24);
  ctx.lineWidth = 4.2; ctx.strokeStyle = INK; ctx.stroke();

  comicText(ctx, 'DÍKY ZA PODPORU!', W / 2, py + 10, 40, NEON_Y, INK, { shadow: NEON_M, lw: 8 });
  ctx.fillStyle = '#241219'; rr(ctx, px + 26, py + 48, pw - 52, 32, 11); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#f2c14e'; ctx.stroke();
  comicText(ctx, (m.item ? m.item.name.toUpperCase() : 'BALÍČEK') + ' AKTIVNÍ', W / 2, py + 65, 18, '#ffd86b', INK, { lw: 3.5 });

  let ry = py + 104;
  for (const rText of rewards) {
    ctx.fillStyle = 'rgba(30,16,22,0.92)';
    rr(ctx, px + 22, ry, pw - 44, 34, 10); ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(242,193,78,0.65)'; ctx.stroke();
    ctx.font = '800 13.5px ' + FONT_B;
    ctx.fillStyle = NEON_Y; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('✓', px + 34, ry + 18);
    ctx.fillStyle = '#fff8e6';
    ctx.fillText(rText, px + 54, ry + 18);
    ry += 42;
  }

  ctx.font = '700 12.5px ' + FONT_B; ctx.fillStyle = '#3c2416'; ctx.textAlign = 'center';
  ctx.fillText('Díky tobě zůstává Syčák lasičák 100 % bez reklam · Apps by KaZ', W / 2, py + ph - 92);

  G.ui.paidOk = { x: px + 46, y: py + ph - 72, w: pw - 92, h: 56 };
  button(ctx, G.ui.paidOk, 'JEDEM DÁL!', { size: 28, pulse: true });

  ctx.restore();
}
function drawResult(dt) {
  const r = G.result; r.t += dt; const I = G.A.imgs, w = G.world;
  ctx.fillStyle = 'rgba(5,0,10,' + Math.min(0.72, r.t * 2) + ')'; ctx.fillRect(0, 0, W, H);
  const k = Math.min(1, r.t * 3), ease = 1 - Math.pow(1 - k, 3);
  ctx.save(); ctx.translate(0, (1 - ease) * 120); ctx.globalAlpha = k;
  if (r.won && r.gag && I.hero_portrait_cable) { const p = I.hero_portrait_cable; const ww = 250, hh = ww * p.height / p.width; ctx.save(); ctx.translate(W / 2, 250); ctx.rotate(Math.sin(r.t * 7) * 0.03); ctx.drawImage(p, -ww / 2, -hh / 2 + 10, ww, hh); ctx.restore(); }
  else if (r.won && I.hero_cackle) { const s = 1 + Math.sin(r.t * 10) * 0.02; const ww = 300 * s, hh = ww * I.hero_cackle.height / I.hero_cackle.width; ctx.save(); ctx.translate(W / 2, 250); ctx.rotate(Math.sin(r.t * 7) * 0.04); ctx.drawImage(I.hero_cackle, -ww / 2, -hh / 2, ww, hh); ctx.restore(); }
  else if (w.failCause === 'squash' && I.hero_squashed) { ctx.save(); ctx.translate(W / 2, 300); ctx.rotate(Math.sin(r.t * 3) * 0.03); ctx.drawImage(I.hero_squashed, -170, -66, 340, 132); ctx.restore(); }
  else if (I.hero_crawl) { ctx.save(); ctx.translate(W / 2, 290); ctx.scale(-1, 1); ctx.rotate(0.3); ctx.globalAlpha = k * 0.95; ctx.filter = 'grayscale(0.6)'; ctx.drawImage(I.hero_crawl, -160, -70, 320, 139); ctx.restore(); }
  const showSupportLink = !!(r.won && G.level && G.level.id === 'w1-l3');
  const px = 40, py = showSupportLink ? 404 : 420, pw = W - 80, ph = r.won ? (showSupportLink ? 434 : 400) : 300;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, px + 6, py + 8, pw, ph, 22); ctx.fill(); ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  comicText(ctx, r.won ? t('ui.win') : t('ui.fail'), W / 2, py + 4, 54, r.won ? NEON_Y : NEON_M, INK, { shadow: r.won ? NEON_M : '#000', lw: 10 });
  if (r.won) for (let i = 0; i < 3; i++) { const sc = Math.min(1, Math.max(0, (r.t - 0.4 - i * 0.25) * 4)); ctx.save(); ctx.translate(W / 2 - 70 + i * 70, py + 82); ctx.scale(sc || 0.001, sc || 0.001); star(ctx, 0, 0, 28, i < r.stars); ctx.restore(); }
  ctx.font = '800 19px ' + FONT_B; ctx.fillStyle = '#1e140e'; ctx.textAlign = 'center';
  const lines = wrap(ctx, '„' + r.quip + '“', pw - 50); lines.forEach((l, i) => ctx.fillText(l, W / 2, py + (r.won ? 150 : 90) + i * 25));
  if (r.won) {
    ctx.font = '700 14px ' + FONT_B; ctx.fillStyle = 'rgba(30,20,14,0.75)';
    ctx.fillText(t('ui.teethUsed', { used: Math.round(w.teeth.used), budget: w.teeth.budget, par: w.teeth.par }), W / 2, py + 216);
    const rem = Math.max(0, w.teethLeft()).toFixed(1).replace('.', ',');
    const remLine = w.teethLeft() >= 3 ? 'Zbylo ti ' + rem + ' zubu. Zubař by brečel radostí.' : 'Zbylo ti jen ' + rem + ' zubu. Tak tak, skoro na dásně!';
    ctx.font = '800 13.5px ' + FONT_B; ctx.fillStyle = '#5e2330';
    ctx.fillText(remLine, W / 2, py + 240);
  }
  const U = G.ui; const yb = py + ph - (showSupportLink ? 174 : 140);
  U.rRetry = { x: px + 24, y: yb, w: (pw - 64) / 2, h: 56 }; button(ctx, U.rRetry, t('ui.retry'), { size: 26, alt: !r.won });
  U.rNext = r.won ? { x: px + 40 + (pw - 64) / 2, y: yb, w: (pw - 64) / 2, h: 56 } : null; if (U.rNext) button(ctx, U.rNext, t('ui.next'), { size: 24, pulse: true });
  U.rMenu = { x: W / 2 - 90, y: yb + 70, w: 180, h: 48 }; button(ctx, U.rMenu, t('ui.menu'), { size: 22, disabled: false, alt: r.won });
  if (showSupportLink) {
    U.rSupport = { x: px + 26, y: yb + 128, w: pw - 52, h: 32 };
    ctx.fillStyle = 'rgba(92,24,42,0.12)'; rr(ctx, U.rSupport.x, U.rSupport.y, U.rSupport.w, U.rSupport.h, 10); ctx.fill();
    ctx.font = '800 14px ' + FONT_B; ctx.fillStyle = '#7a1c36'; ctx.textAlign = 'center';
    ctx.fillText('Baví tě Syčák bez reklam? Podpoř tvůrce ♥', W / 2, U.rSupport.y + 21);
  } else {
    U.rSupport = null;
  }
  ctx.restore();
}
function drawToast() {
  const q = G.toast; const a = Math.min(1, q.t * 5, (2.8 - q.t) * 3); ctx.save(); ctx.globalAlpha = Math.max(0, a);
  ctx.font = '800 16px ' + FONT_B; const lines = wrap(ctx, q.text, W - 100); const bh = 20 + lines.length * 21; const y = H - 150;
  ctx.fillStyle = INK; rr(ctx, 30, y, W - 60, bh, 14); ctx.fill(); ctx.strokeStyle = NEON_Y; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = NEON_Y; ctx.textAlign = 'center'; lines.forEach((l, i) => ctx.fillText(l, W / 2, y + 25 + i * 21)); ctx.restore();
}

// ---------- test/debug API (used by tools/verify.mjs) ----------
G.api = {
  toClient(x, y) { const r = canvas.getBoundingClientRect(); return { x: r.left + x / W * r.width, y: r.top + y / H * r.height }; },
  cellToClient(i, j) { return this.toClient(i * CELL + CELL / 2, j * CELL + CELL / 2); },
  snapshot() {
    const w = G.world; return { state: G.state, modal: G.modal && { id: G.modal.id, intro: G.modal.intro }, modalBtn: G.ui.modalBtn, lastChance: !!G.lastChance, paintFlash: !!G.paintFlash, paintFace: !!(G.paintFlash && G.paintFlash.sniff <= 0), quip: G.quip && G.quip.text, result: G.result && { won: G.result.won, stars: G.result.stars },
      status: w && w.status, cause: w && w.failCause, hero: w && { x: w.hero.x, y: w.hero.y, path: w.hero.path.length, frenzy: w.hero.effects.frenzy || 0 }, yolkFill: w && w.yolkFill, eggsCracked: !!(w && w.entities.find((e) => e.type === 'egg_basket' && e.cracked)), goals: w && w.goals, teeth: w && w.teeth, time: G.levelTime, boulders: w && w.entities.filter((e) => e.type === 'boulder').map((e) => ({ y: Math.round(e.y), state: e.state, done: e.done })) };
  },
  ui() { return G.ui; },
  waterMap() { const w = G.world; if (!w) return null; const rows = []; for (let j = 13; j < 75; j++) { let line = ''; for (let i = 0; i < 45; i++) { const p = j * 45 + i; const v = w.water[p]; line += !w.isOpenIdx(p) ? (w.mat(i, j).id === 'soil' ? '.' : '#') : v > 0.5 ? 'W' : v > 0.1 ? 'w' : ' '; } rows.push(String(j).padStart(2) + ' ' + line); } return rows.join('\n'); },
  startLevel,
  triggerQuip(k) { quip(k, true); },
  music() { return sfx.musicState(); },
  runner() { return G.runner ? G.runner.snapshot() : null; },
  openRunner(variant = 'garden') { G.state = 'runner'; G.runner.openIntro(variant); },
  eggShooter() { return G.eggShooter ? G.eggShooter.snapshot() : null; },
  openEggShooter() { G.state = 'egg-shooter'; G.eggShooter.openIntro(); },
  useVD41() { return useVD41(); },
  world() { return G.world; },
  engine() { return G.engine ? G.engine.snapshot() : null; },
  openEngine(showLegend = true) { G.state = 'engine'; G.engine.reset(showLegend); },
  pepaCard() { return G.pepaCard ? G.pepaCard.snapshot() : null; },
  openPepaCard(tab = 'tuning') { G.state = 'pepa'; G.pepaCard.open(tab); },
};
boot();

const PF_DUR = 1.5, PF_EYES = [[0.22, 0.185], [0.482, 0.2146]], PF_ER = 0.05, PF_AR = 591 / 1016;
function drawPaintFlash(dt) {
  const f = G.paintFlash; if (f.sniff > 0) { f.sniff -= dt; return; } f.t += dt; if (f.t >= PF_DUR) { G.paintFlash = null; return; }
  const img = G.A.imgs.pepa_frenzy_face; const tt = f.t;
  const pop = tt < 0.18 ? tt / 0.18 : tt > PF_DUR - 0.2 ? (PF_DUR - tt) / 0.2 : 1;
  const sc = (tt < 0.18 ? 0.6 + 0.55 * (tt / 0.18) : 1.05 + 0.03 * Math.sin(tt * 40)) ;
  ctx.save();
  // subtle edge pulse only, map stays visible
  const hue = (tt * 720) % 360; const eg = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
  eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'hsla(' + hue + ',100%,60%,' + (0.35 * pop) + ')'); ctx.fillStyle = eg; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = Math.max(0, Math.min(1, pop));
  const sh = 600 * sc, sw = sh * PF_AR, s = sw; const cx = W / 2 + (Math.random() - 0.5) * 6, cy = 175 + 300 + (Math.random() - 0.5) * 6;
  // speed lines
  ctx.strokeStyle = 'hsla(' + hue + ',100%,65%,0.8)'; ctx.lineWidth = 4;
  for (let k = 0; k < 18; k++) { const an = k / 18 * Math.PI * 2 + tt * 3; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * sh * 0.5, cy + Math.sin(an) * sh * 0.5); ctx.lineTo(cx + Math.cos(an) * sh * 0.7, cy + Math.sin(an) * sh * 0.7); ctx.stroke(); }
  if (img) {
    const x0 = cx - sw / 2, y0 = cy - sh / 2; ctx.drawImage(img, x0, y0, sw, sh);
    for (const [ex, ey] of PF_EYES) {
      const px = x0 + ex * sw, py = y0 + ey * sh, r = PF_ER * sw;
      ctx.save(); ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.clip();
      for (let k = 0; k < 12; k++) { ctx.fillStyle = 'hsl(' + ((k * 30 + tt * 900) % 360) + ',100%,55%)'; ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, r, k / 12 * Math.PI * 2 + tt * 14, (k + 1) / 12 * Math.PI * 2 + tt * 14); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let a = 0; a < 18; a += 0.15) { const rr2 = r * a / 18, an = a - tt * 16; ctx.lineTo(px + Math.cos(an) * rr2, py + Math.sin(an) * rr2); } ctx.stroke();
      ctx.restore();
    }
  }
  { const txt = t('ui.paintFlashBubble'); ctx.font = '900 34px ' + FONT_T; const bw = ctx.measureText(txt).width + 44, bx = W / 2 - bw / 2, by = HUD_H + 10;
    ctx.fillStyle = PAPER; rr(ctx, bx, by, bw, 60, 20); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W / 2 - 14, by + 58); ctx.lineTo(W / 2 + 4, by + 84); ctx.lineTo(W / 2 + 18, by + 58); ctx.fillStyle = PAPER; ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, W / 2, by + 32); }
  if (f.first) {
    const by = 790; ctx.font = '900 20px ' + FONT_T; const tw = ctx.measureText(t('ui.paintFlashBadge')).width + 30;
    ctx.fillStyle = INK; rr(ctx, W / 2 - tw / 2, by, tw, 38, 10); ctx.fill(); ctx.strokeStyle = NEON_Y; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = NEON_Y; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t('ui.paintFlashBadge'), W / 2, by + 20);
  }
  ctx.restore();
}
