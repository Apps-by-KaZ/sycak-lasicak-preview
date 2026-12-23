// Audio engine: Kuba's 15 authentic voice clips + CC0 game SFX + WebAudio procedural fallbacks.
// Clean mobile Safari unlock on first pointer interaction, dedicated voice channel (never overlaps).

const VOX_FILES = {
  cackle_short: 'assets/audio/vox/01_chechot_kratky.mp3',
  win_jo: 'assets/audio/vox/02_vitezne_jo.mp3',
  grunt_deep: 'assets/audio/vox/03_pazvuk_zamruceni_hluboke.mp3',
  cackle_med: 'assets/audio/vox/05_chechot_stredni.mp3',
  bozi: 'assets/audio/vox/06_hlaska_bozi.mp3',
  cackle_cough: 'assets/audio/vox/07_chechot_se_zakuckanim.mp3',
  squeal_cough: 'assets/audio/vox/08_kasel_nebo_pazvuk_vysoky.mp3',
  sniff_redidlo: 'assets/audio/vox/09_nadechy_a_zakuckani_redidlo.mp3',
  vaa: 'assets/audio/vox/10_pazvuk_vaa.mp3',
  slurp_coffee: 'assets/audio/vox/11_mlaskani_kavova_sedlina.mp3',
  ehhh: 'assets/audio/vox/12_pazvuk_bozsky_ehhh.mp3',
  scared_short: 'assets/audio/vox/14_chechot_vydeseny_kratky.mp3',
  scared_chase: 'assets/audio/vox/15_chechot_vydeseny_honicka.mp3',
  jo_haha: 'assets/audio/vox/17_chechot_jo_haha.mp3',
  vav: 'assets/audio/vox/18_pazvuk_vav.mp3',
};

const SFX_FILES = {
  chew_soil: 'assets/audio/sfx/sfx_chew_crunch_soil.mp3',
  chew_roots: 'assets/audio/sfx/sfx_chew_roots_twigs.mp3',
  pickup: 'assets/audio/sfx/sfx_pickup.mp3',
  boulder_thud: 'assets/audio/sfx/sfx_boulder_thud.mp3',
  boulder_fall: 'assets/audio/sfx/sfx_boulder_stone_fall.mp3',
  win_jingle: 'assets/audio/sfx/sfx_win_jingle.mp3',
  fail_sting: 'assets/audio/sfx/sfx_fail_sting.mp3',
};


// Background music (Jamchestra, CC BY): gapless loops via AudioBufferSourceNode.
const MUSIC_FILES = {
  bgm: 'assets/audio/music/bgm_level1.mp3',
  fail: 'assets/audio/music/fail_loop.mp3',
};
const MUSIC_GAIN = { bgm: 0.68, fail: 0.78 };
const MUSIC_DUCK = 0.78; // music level while a Pepa voice clip plays (gentle dip)
const VOX_TRIM = 0.68; // Kuba's clips ~32% quieter so the music stays audible
const SFX_TRIM = 0.68; // loud SFX ~32% quieter

const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.last = {};
    this.waterGain = null;
    this.raw = {};       // key -> ArrayBuffer
    this.buffers = {};   // key -> AudioBuffer
    this.decoding = new Set();
    this.voxNode = null;
    this.voxEnd = 0;
    this.lastVoxTime = 0;
    this.lastActionVoxTime = 0;
    this.levelVoxCount = 0;
    this.MAX_LEVEL_VOX = 4;
    this.ACTION_VOX_COOLDOWN = 10000;
    this.preloaded = false;
    this.musicWanted = null;   // 'bgm' | 'fail' | null
    this.musicPlaying = null;  // track currently sounding
    this.musicNode = null;
    this.musicTrackGain = null;
    this.musicBus = null;
    this.musicStarts = 0;
  }

  preload() {
    if (this.preloaded) return;
    this.preloaded = true;
    const all = Object.entries(SFX_FILES).concat(Object.entries(VOX_FILES), Object.entries(MUSIC_FILES).map(([k, u]) => ['music_' + k, u]));
    for (const [k, url] of all) {
      fetch(url)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((buf) => {
          if (!buf) return;
          this.raw[k] = buf;
          if (this.ctx) this.decode(k);
        })
        .catch(() => {});
    }
  }

  decode(k) {
    if (!this.ctx || this.buffers[k] || this.decoding.has(k) || !this.raw[k]) return;
    this.decoding.add(k);
    const copy = this.raw[k].slice(0);
    this.ctx.decodeAudioData(
      copy,
      (ab) => { this.buffers[k] = ab; this.decoding.delete(k); if (k.startsWith('music_')) this.applyMusic(); },
      () => { this.decoding.delete(k); }
    );
  }

  unlock() {
    this.preload();
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      const b = this.ctx.createBuffer(1, len, len);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      // Silent 1-sample unlock for iOS Safari
      try {
        const s = this.ctx.createBufferSource();
        s.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        s.connect(this.ctx.destination);
        s.start(0);
      } catch (e) {}
      for (const k of Object.keys(this.raw)) this.decode(k);
    }
    if (this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
    this.applyMusic();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.02);
    if (m && this.voxNode) {
      try { this.voxNode.stop(); } catch (e) {}
      this.voxNode = null;
      this.voxEnd = 0;
    }
  }

  ok(name, gap) {
    if (!this.ctx || this.muted) return false;
    const n = performance.now();
    if (this.last[name] && n - this.last[name] < gap) return false;
    this.last[name] = n;
    return true;
  }

  playSample(key, opts = {}) {
    if (!this.ctx || this.muted) return false;
    const buf = this.buffers[key];
    if (!buf) { this.decode(key); return false; }
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.rate || 1;
    const g = c.createGain();
    g.gain.value = opts.gain != null ? opts.gain : 0.8;
    src.connect(g).connect(this.master);
    const offset = opts.offset != null ? Math.min(opts.offset, Math.max(0, buf.duration - 0.1)) : 0;
    if (opts.dur) {
      const t = c.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(opts.gain != null ? opts.gain : 0.8, t + 0.015);
      g.gain.setValueAtTime(opts.gain != null ? opts.gain : 0.8, t + Math.max(0.04, opts.dur - 0.05));
      g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
      src.start(t, offset, opts.dur + 0.02);
    } else {
      src.start(c.currentTime, offset);
    }
    return true;
  }

  // Dedicated voice channel for Kuba's clips (never overlaps!)
  playVox(key, opts = {}) {
    if (!this.ctx || this.muted) return false;
    const now = performance.now();
    const minGap = opts.cooldown != null ? opts.cooldown : 1800;
    if (!opts.priority && now < this.voxEnd) return false;
    if (!opts.priority && now - this.lastVoxTime < minGap) return false;
    if (opts.keyCooldown && this.last['vox_' + key] && now - this.last['vox_' + key] < opts.keyCooldown) return false;
    const buf = this.buffers[key];
    if (!buf) { this.decode(key); return false; }
    if (this.voxNode) {
      try { this.voxNode.stop(); } catch (e) {}
      this.voxNode = null;
    }
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.value = opts.gain != null ? opts.gain : 0.92 * VOX_TRIM;
    src.connect(g).connect(this.master);
    const dur = opts.maxDur ? Math.min(buf.duration, opts.maxDur) : buf.duration;
    if (opts.maxDur && buf.duration > opts.maxDur) {
      const t = c.currentTime;
      g.gain.setValueAtTime(opts.gain != null ? opts.gain : 0.92 * VOX_TRIM, t + Math.max(0.1, dur - 0.12));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.start(t, opts.offset || 0, dur + 0.02);
    } else {
      src.start(c.currentTime, opts.offset || 0);
    }
    this.voxNode = src;
    this.voxEnd = now + dur * 1000 + 180;
    this.duckMusic(dur * 1000);
    this.lastVoxTime = now;
    this.last['vox_' + key] = now;
    src.onended = () => { if (this.voxNode === src) this.voxNode = null; };
    return true;
  }

  resetLevelVox() {
    this.levelVoxCount = 0;
    this.lastActionVoxTime = 0;
  }

  // Semantic voice router for all 15 Kuba clips
  vox(event, opts = {}) {
    const ALWAYS_ALLOWED = new Set(['title', 'win', 'fail', 'goalsDone', 'revive']);
    const isAction = !ALWAYS_ALLOWED.has(event);
    const now = performance.now();
    if (isAction) {
      if (this.levelVoxCount >= this.MAX_LEVEL_VOX) return false;
      const urgent = event === 'frenzy' || event === 'coffee' || event === 'lowTeeth' || event === 'boulderFall';
      const minGap = urgent ? 6000 : this.ACTION_VOX_COOLDOWN;
      if (this.lastActionVoxTime && now - this.lastActionVoxTime < minGap) return false;
    }
    const played = this._voxDispatch(event, opts);
    if (played && isAction) {
      this.levelVoxCount++;
      this.lastActionVoxTime = now;
    }
    return played;
  }

  _voxDispatch(event, opts = {}) {
    switch (event) {
      case 'title':
        return this.playVox(pick(['cackle_short', 'cackle_med', 'jo_haha']), { priority: true, gain: 0.612 });
      case 'chewMilestone':
        return this.playVox(pick(['cackle_short', 'cackle_med']), { cooldown: 6000, keyCooldown: 9000, gain: 0.544 });
      case 'blocked':
      case 'roots':
        return this.playVox('grunt_deep', { cooldown: 3800, keyCooldown: 5000, gain: 0.578 });
      case 'fluff':
        return this.playVox(pick(['vav', 'cackle_short']), { priority: false, cooldown: 1400, gain: 0.598 });
      case 'food':
        return this.playVox('bozi', { priority: true, gain: 0.646 });
      case 'goalsDone':
        this.goalSting();
        return this.playVox(pick(['win_jo', 'jo_haha']), { priority: true, gain: 0.626 });
      case 'boulderNear':
      case 'boulderWobble':
        return this.playVox('squeal_cough', { priority: false, cooldown: 3500, keyCooldown: 8000, gain: 0.598 });
      case 'boulderFall':
        return this.playVox('vaa', { priority: true, gain: 0.626 });
      case 'lowTeeth':
        return this.playVox('scared_short', { priority: true, keyCooldown: 7000, gain: 0.626 });
      case 'win':
        return this.playVox(
          opts.stars === 3 ? pick(['cackle_cough', 'bozi']) : pick(['cackle_cough', 'jo_haha', 'win_jo']),
          { priority: true, gain: 0.646 }
        );
      case 'fail':
        return this.playVox('grunt_deep', { priority: true, gain: 0.612 });
      case 'revive':
        return this.playVox(opts.shop ? 'bozi' : 'win_jo', { priority: true, gain: 0.646 });
      case 'frenzy':
        return this.playVox('sniff_redidlo', { priority: true, gain: 0.74 });
      case 'coffee':
        return this.playVox('slurp_coffee', { priority: true, maxDur: 2.4, gain: 0.612 });
      case 'comedown':
        return this.playVox('ehhh', { priority: false, cooldown: 2000, gain: 0.578 });
      case 'chase':
        return this.playVox('scared_chase', { priority: true, gain: 0.612 });
      default:
        return false;
    }
  }

  // ---------- procedural helpers (fallbacks & UI micro-SFX) ----------
  nz(t, dur, type, freq, q, gain, dest) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.7 + Math.random() * 0.6;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest || this.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  tone(t, dur, type, f0, f1, gain, dest) {
    const c = this.ctx, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  // ---------- game SFX (CC0 samples with procedural fallback) ----------
  crunch(hard = 1.5, isRoots = false) {
    const gap = isRoots ? 200 : 155;
    if (!this.ok('crunch', gap)) return;
    const key = isRoots ? 'chew_roots' : 'chew_soil';
    const buf = this.buffers[key];
    if (buf) {
      const sliceDur = isRoots ? 0.28 : 0.22;
      const maxOff = Math.max(0, buf.duration - sliceDur - 0.1);
      this.playSample(key, { offset: Math.random() * maxOff, dur: sliceDur, rate: 0.92 + Math.random() * 0.2, gain: (isRoots ? 0.62 : 0.5) * SFX_TRIM });
      return;
    }
    const t = this.ctx.currentTime;
    const base = 2600 / Math.max(1, hard * 0.8);
    for (let k = 0; k < 3; k++) this.nz(t + k * 0.018 + Math.random() * 0.01, 0.035 + Math.random() * 0.03, 'bandpass', base * (0.6 + Math.random()), 1.2, 0.45);
    this.nz(t, 0.08, 'lowpass', 500, 0.7, 0.22);
  }
  collect() {
    if (!this.ok('collect', 60)) return;
    if (this.playSample('pickup', { gain: 0.75 * SFX_TRIM })) return;
    const t = this.ctx.currentTime;
    this.tone(t, 0.25, 'triangle', 880, 0, 0.25); this.tone(t + 0.07, 0.35, 'triangle', 1320, 0, 0.22);
  }
  rumble() {
    if (!this.ok('rumble', 250)) return;
    if (this.playSample('boulder_fall', { gain: 0.78 * SFX_TRIM })) return;
    const t = this.ctx.currentTime; this.nz(t, 0.7, 'lowpass', 180, 1, 0.5); this.tone(t, 0.6, 'sine', 55, 40, 0.25);
  }
  thud() {
    if (!this.ok('thud', 120)) return;
    if (this.playSample('boulder_thud', { gain: 0.88 * SFX_TRIM })) return;
    const t = this.ctx.currentTime; this.tone(t, 0.35, 'sine', 120, 35, 0.8); this.nz(t, 0.4, 'lowpass', 400, 0.8, 0.7);
  }
  // Victory jingle: procedural on purpose (the old win_jingle.mp3 sounded like a loss).
  // Cheeky, swingy rising motif in bright F major, warm brass-ish chords, solid final hit. No sad fall.
  brass(t, dur, f, gain) {
    const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.8;
    lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(3200, t + 0.06); lp.frequency.exponentialRampToValueAtTime(1400, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.025); g.gain.setValueAtTime(gain * 0.8, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g).connect(this.master);
    [-6, 6].forEach((det) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.03); });
  }
  winSting() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.02, G = 0.11 * SFX_TRIM;
    // swing pickup: C4 . F4 A4 C5 (short-long feel)
    [[0, 262, 0.1], [0.11, 349, 0.09], [0.2, 440, 0.09], [0.29, 523, 0.16]].forEach(([d, f, l]) => {
      this.brass(t + d, l + 0.05, f, G); this.tone(t + d, l, 'triangle', f * 2, 0, 0.06);
    });
    // cheeky blue-note wink Bb -> landing: F major add9 chord, sustained, bass F2
    this.tone(t + 0.48, 0.09, 'triangle', 932, 0, 0.07);
    const L = t + 0.58;
    [349, 440, 523, 784].forEach((f) => this.brass(L, 0.95, f, G * 0.85));
    this.tone(L, 0.9, 'triangle', 1046, 0, 0.06);
    this.tone(L, 0.5, 'sine', 87, 0, 0.32);
    this.nz(L, 0.18, 'highpass', 6000, 0.7, 0.12); // cymbal-ish splash
    this.nz(t, 0.06, 'lowpass', 300, 0.8, 0.3);    // kick on pickup
    this.nz(L, 0.08, 'lowpass', 260, 0.8, 0.45);   // kick on landing
  }
  // Short goal-complete cue (one goal of a level done): quick rising wink, clearly positive.
  goalSting() {
    if (!this.ok('goalSting', 600)) return;
    const t = this.ctx.currentTime + 0.01, G = 0.09 * SFX_TRIM;
    [[0, 523], [0.08, 659], [0.16, 784]].forEach(([d, f]) => this.brass(t + d, 0.14, f, G));
    [523, 659, 784, 1046].forEach((f) => this.brass(t + 0.26, 0.45, f, G * 0.7));
    this.tone(t + 0.26, 0.45, 'triangle', 1568, 0, 0.05);
  }
  failSting() {
    if (!this.ctx || this.muted) return;
    if (this.playSample('fail_sting', { gain: 0.78 * SFX_TRIM })) return;
    const t = this.ctx.currentTime; [392, 370, 349, 262].forEach((f, i) => this.tone(t + i * 0.22, i === 3 ? 0.7 : 0.22, 'sawtooth', f, i === 3 ? f * 0.9 : 0, 0.12));
  }
  lowTeethCue() {
    if (!this.ok('lowTeethCue', 1800)) return;
    const t = this.ctx.currentTime;
    this.tone(t, 0.12, 'triangle', 440, 330, 0.16);
    this.tone(t + 0.16, 0.15, 'triangle', 440, 300, 0.18);
    this.vox('lowTeeth');
  }
  spark() {
    if (!this.ok('spark', 120)) return; const t = this.ctx.currentTime;
    for (let k = 0; k < 6; k++) this.nz(t + Math.random() * 0.15, 0.015, 'highpass', 4000, 0.8, 0.35);
    this.tone(t, 0.12, 'square', 2400 + Math.random() * 1500, 900, 0.06);
  }
  hiss() {
    if (!this.ok('hiss', 300)) return; const t = this.ctx.currentTime;
    this.nz(t, 0.55, 'highpass', 5200, 0.7, 0.42 * SFX_TRIM); this.nz(t + 0.05, 0.4, 'bandpass', 7800, 2, 0.22 * SFX_TRIM);
    this.tone(t + 0.5, 0.08, 'triangle', 1800, 2600, 0.05);
  }
  click() { if (!this.ok('click', 30)) return; this.tone(this.ctx.currentTime, 0.05, 'square', 600, 300, 0.08); }
  pop() { if (!this.ok('pop', 50)) return; const t = this.ctx.currentTime; this.tone(t, 0.12, 'sine', 300, 900, 0.2); }
  splat() { if (!this.ctx || this.muted) return; this.thud(); const t = this.ctx.currentTime; this.tone(t, 0.25, 'sawtooth', 200, 50, 0.25); }
  zap() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; for (let k = 0; k < 14; k++) this.nz(t + k * 0.03, 0.03, 'highpass', 3000, 1, 0.4); this.tone(t, 0.6, 'sawtooth', 120, 60, 0.25); }
  slurp() { if (!this.ok('slurp', 100)) return; if (this.vox('coffee')) return; const t = this.ctx.currentTime; this.tone(t, 0.3, 'sine', 300, 1200, 0.2); }
  cackle() { this.vox('chewMilestone'); }
  water(level) {
    if (!this.ctx) return;
    if (!this.waterGain) {
      const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 3;
      const lfo = c.createOscillator(); lfo.frequency.value = 3.3; const lg = c.createGain(); lg.gain.value = 300; lfo.connect(lg).connect(f.frequency); lfo.start();
      this.waterGain = c.createGain(); this.waterGain.gain.value = 0; s.connect(f).connect(this.waterGain).connect(this.master); s.start();
    }
    this.waterGain.gain.setTargetAtTime(Math.min(0.15, level * SFX_TRIM), this.ctx.currentTime, 0.2);
  }
  splash() {
    if (!this.ok('splash', 160)) return;
    const t = this.ctx.currentTime;
    this.nz(t, 0.22, 'bandpass', 1100, 0.9, 0.34 * SFX_TRIM);
    this.tone(t, 0.14, 'sine', 340, 140, 0.18 * SFX_TRIM);
  }
  bubble() {
    if (!this.ok('bubble', 240)) return;
    const t = this.ctx.currentTime, f = 320 + Math.random() * 180;
    this.tone(t, 0.11, 'sine', f, f * 1.85, 0.2 * SFX_TRIM);
  }
  cricket() { if (!this.ctx || this.muted) return; const t = this.ctx.currentTime; for (let k = 0; k < 3; k++) this.tone(t + k * 0.06, 0.04, 'sine', 4600, 0, 0.02); }

  // ---------- music ----------
  ensureMusicBus() {
    if (this.musicBus || !this.ctx) return;
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 1;
    this.musicBus.connect(this.master);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend().catch(() => {});
      else this.ctx.resume().then(() => this.applyMusic()).catch(() => {});
    });
  }

  // Ask for a music track ('bgm' | 'fail' | null). Same track already playing -> no restart (no overlaps),
  // unless restart=true (Retry / new level starts the BGM from the beginning).
  music(name, opts = {}) {
    if (name && this.musicWanted === name && !opts.restart) { this.applyMusic(); return; }
    this.musicWanted = name;
    if (opts.restart) this.musicForceRestart = true;
    this.applyMusic();
  }

  applyMusic() {
    if (!this.ctx) return;
    this.ensureMusicBus();
    const want = this.musicWanted;
    if (this.musicPlaying === want && !(this.musicForceRestart && want)) return;
    if (this.musicPlaying && this.musicPlaying === want && this.musicForceRestart) {
      // restart same track from beginning
    }
    const fade = 0.35;
    if (this.musicNode) {
      const old = this.musicNode, og = this.musicTrackGain, t = this.ctx.currentTime;
      try {
        og.gain.cancelScheduledValues(t);
        og.gain.setValueAtTime(og.gain.value, t);
        og.gain.linearRampToValueAtTime(0.0001, t + fade);
        old.stop(t + fade + 0.02);
      } catch (e) {}
      this.musicNode = null; this.musicTrackGain = null;
    }
    this.musicPlaying = null;
    if (!want) { this.musicForceRestart = false; return; }
    const key = 'music_' + want;
    const buf = this.buffers[key];
    if (!buf) { this.decode(key); return; } // starts once decoded
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = buf.duration;
    const g = c.createGain();
    const t = c.currentTime;
    const target = MUSIC_GAIN[want] || 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(target, t + 0.25);
    src.connect(g).connect(this.musicBus);
    src.start(t);
    this.musicNode = src;
    this.musicTrackGain = g;
    this.musicPlaying = want;
    this.musicForceRestart = false;
    this.musicStarts++;
  }

  duckMusic(ms) {
    if (!this.musicBus || !this.ctx) return;
    const t = this.ctx.currentTime, end = t + Math.max(0.2, ms / 1000);
    const gp = this.musicBus.gain;
    gp.cancelScheduledValues(t);
    gp.setTargetAtTime(MUSIC_DUCK, t, 0.05);
    gp.setTargetAtTime(1, end, 0.25);
  }

  musicState() {
    return {
      wanted: this.musicWanted, playing: this.musicPlaying, starts: this.musicStarts,
      ctx: this.ctx ? this.ctx.state : null, muted: this.muted,
      master: this.master ? this.master.gain.value : null,
      loaded: { bgm: !!this.buffers.music_bgm, fail: !!this.buffers.music_fail },
      durations: { bgm: this.buffers.music_bgm && this.buffers.music_bgm.duration, fail: this.buffers.music_fail && this.buffers.music_fail.duration },
      loop: this.musicNode ? this.musicNode.loop : null,
    };
  }

  clink() {
    if (!this.ok()) return;
    const now = performance.now(); if (now - (this.last.clink || 0) < 160) return; this.last.clink = now;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(1180, t); o.frequency.exponentialRampToValueAtTime(640, t + 0.12);
    g.gain.setValueAtTime(0.18 * SFX_TRIM, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.15);
  }
  pinPull() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.14);
    g.gain.setValueAtTime(0.14 * SFX_TRIM, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + 0.17);
    this.click();
  }
  eggCrack() {
    if (!this.ok()) return;
    const t = this.ctx.currentTime;
    // crisp crack + wet yolk splat
    for (let k = 0; k < 2; k++) {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(680 - k * 240, t + k * 0.05); o.frequency.exponentialRampToValueAtTime(140, t + k * 0.05 + 0.09);
      g.gain.setValueAtTime(0.16 * SFX_TRIM, t + k * 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + k * 0.05 + 0.11);
      o.connect(g).connect(this.ctx.destination); o.start(t + k * 0.05); o.stop(t + k * 0.05 + 0.12);
    }
    this.splash();
  }
}
