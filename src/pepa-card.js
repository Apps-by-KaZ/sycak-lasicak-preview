// Celostránková "Karta Pepy" · doplňky, dílna na zuby, špajz, trofeje & hlášky a 100% bezreklamní butik
import { W, H } from './const.js?v=20261222a';
import { FONT_T, FONT_B, INK, PAPER, NEON_Y, rr, wrap, hit, comicText, button, roundBtn, grimeRR } from './ui.js?v=20261222a';

const GOLD = '#f2c14e';
const GOLD_DIM = '#b58b32';
const WINE = '#7a283b';
const CARD_BG = '#f2e8d5';
const DARK_PANEL = '#1d1419';

export const ACCESSORIES = [
  { id: 'shades',  name: 'Noir sluneční brýle',   cost: 30,  desc: 'Tváříš se tajemně i ve tři odpoledne za kůlnou.' },
  { id: 'beanie',  name: 'Tmavá zlodějská čepice', cost: 60,  desc: 'Když lezeš do kurníku, chce to aspoň trochu úrovně.' },
  { id: 'chain',   name: 'Zlatá retázka',          cost: 120, desc: 'Našel ji u popelnice. Přísahá, že je pravá.' },
  { id: 'collar',  name: 'Koženej obojek s cvočky', cost: 200, desc: 'Aby kočky ze sousedství věděly, s kým maj tu čest.' },
];

export const UPGRADES = [
  { id: 'enamel', name: 'Leštěná sklovina', cost: 80,  badge: '+1 ZUB', desc: '+1 startovní zub navíc do každýho levelu.' },
  { id: 'fangs',  name: 'Tvrdší špičáky',   cost: 140, badge: '-10 %',  desc: 'Zuby při kousání ubývaj o 10 % pomalejc.' },
];

export const PANTRY = [
  { id: 'coffee',   name: 'Kávová sedlina', cost: 25, desc: 'Rychlejší nohy, nervy v kýblu.' },
  { id: 'vd41',     name: 'Sprej VD-41',    cost: 30, desc: 'Povolí i rezavej závit.' },
  { id: 'gum',      name: 'Žvýkačka',       cost: 25, desc: 'Zalepí díru líp než instalatér.' },
  { id: 'paintcan', name: 'Plechovka barvy', cost: 45, desc: '8 sekund amoku i přes plech.' },
];

export const TROPHIES = [
  { id: 'pumpkin', name: 'Křupavá dýně',        source: 'Level 1',  desc: 'Krtek si myslel, že má zásoby v bezpečí. Neměl.', check: (s) => !!(s.levels && s.levels['w1-l1'] && s.levels['w1-l1'].stars) },
  { id: 'jar',     name: 'Zavařovačka ze sklepa', source: 'Level 2', desc: 'Okresní soutěž skončila dřív, než začala.', check: (s) => !!(s.levels && s.levels['w1-l2'] && s.levels['w1-l2'].stars) },
  { id: 'feather', name: 'Pírko z kurníku',      source: 'Level 3',  desc: 'Slepice můžou podat stížnost u krtka.', check: (s) => !!(s.levels && s.levels['w1-l3'] && s.levels['w1-l3'].stars) },
  { id: 'gnome',   name: 'Zahradní trpaslík',    source: 'Zdrhačka', desc: 'Jedinej svědek nočního úprku přes záhon.', check: (s) => (s.runnerBest || 0) >= 25 },
  { id: 'wire',    name: 'Jiskřící drát',        source: 'Motor',    desc: 'Překousnout a tvářit se, že to tak bylo vždycky.', check: (s) => !!s.engineWon },
];

export const VOX_CLIPS = [
  { id: 'v1', label: 'Škodolibej chechot', file: 'assets/audio/vox/01_chechot_kratky.mp3' },
  { id: 'v2', label: 'Vítězný „Jó!“',      file: 'assets/audio/vox/02_vitezne_jo.mp3' },
  { id: 'v3', label: '„Boží!“',            file: 'assets/audio/vox/06_hlaska_bozi.mp3' },
  { id: 'v4', label: 'Smích se zakuckáním', file: 'assets/audio/vox/07_chechot_se_zakuckanim.mp3' },
  { id: 'v5', label: 'Kávová sedlina',     file: 'assets/audio/vox/11_mlaskani_kavova_sedlina.mp3' },
];

const TABS = [
  { id: 'tuning',   label: 'DOPLŇKY' },
  { id: 'workshop', label: 'DÍLNA & ŠPAJZ' },
  { id: 'trophies', label: 'TROFEJE' },
  { id: 'boutique', label: 'BUTIK & PODPORA' },
];

export function ensurePepaSave(save) {
  if (typeof save.lup !== 'number') {
    const lsLup = Number(localStorage.getItem('sycak_lup'));
    save.lup = Number.isFinite(lsLup) && lsLup > 0 ? lsLup : 0;
  }
  save.ownedAcc = Array.isArray(save.ownedAcc) ? save.ownedAcc : [];
  save.equippedAcc = Array.isArray(save.equippedAcc) ? save.equippedAcc : [];
  save.upgrades = save.upgrades && typeof save.upgrades === 'object' ? save.upgrades : {};
  save.pantry = save.pantry && typeof save.pantry === 'object' ? save.pantry : { coffee: 0, vd41: 0, gum: 0, paintcan: 0 };
  return save;
}

export class PepaCard {
  constructor(G, sfx, persist, onExit) {
    this.G = G;
    this.sfx = sfx;
    this.persist = persist;
    this.onExit = onExit;
    this.tab = 'tuning'; // 'tuning' | 'workshop' | 'trophies' | 'boutique'
    this.t = 0;
    this.ui = {};
    this.voxPlayer = null;
    this.lastVoxId = null;
  }

  open(initialTab = 'tuning') {
    ensurePepaSave(this.G.save);
    this.tab = initialTab;
    this.ui = {};
    this.sfx.click();
  }

  saveLup() {
    try { localStorage.setItem('sycak_lup', String(this.G.save.lup || 0)); } catch (_) {}
    this.persist();
  }

  toast(text) {
    this.G.toast = { text, t: 0 };
  }

  playVox(clip) {
    try {
      if (this.voxPlayer) { this.voxPlayer.pause(); this.voxPlayer.currentTime = 0; }
      const a = new Audio(clip.file);
      a.volume = this.G.save.muted ? 0 : 0.9;
      a.play().catch(() => {});
      this.voxPlayer = a;
      this.lastVoxId = clip.id;
      this.toast('Pepa: „' + clip.label + '“');
    } catch (_) {}
  }

  update(dt) {
    this.t += dt;
  }

  onDown(p) {
    const U = this.ui;
    const S = ensurePepaSave(this.G.save);

    if (hit(U.back, p)) { this.sfx.click(); this.onExit(); return; }
    for (const tb of TABS) {
      if (hit(U['tab_' + tb.id], p)) {
        this.tab = tb.id;
        this.sfx.click();
        return;
      }
    }

    if (this.tab === 'tuning') {
      for (const acc of ACCESSORIES) {
        if (hit(U['acc_' + acc.id], p)) {
          const owned = S.ownedAcc.includes(acc.id);
          if (owned) {
            const idx = S.equippedAcc.indexOf(acc.id);
            if (idx >= 0) {
              S.equippedAcc.splice(idx, 1);
              this.toast(acc.name + ' dolů. Pepa jde zase nalehko.');
            } else {
              S.equippedAcc.push(acc.id);
              this.toast(acc.name + ' je na něm. Sluší mu to, syčákovi.');
            }
            this.sfx.click();
            this.saveLup();
          } else if (S.lup >= acc.cost) {
            S.lup -= acc.cost;
            S.ownedAcc.push(acc.id);
            S.equippedAcc.push(acc.id);
            this.sfx.collect();
            this.toast('Nasazeno: ' + acc.name + '!');
            this.saveLup();
          } else {
            this.sfx.clink();
            this.toast('Ještě ti chybí ' + (acc.cost - S.lup) + ' Lupu. Hoď si Zdrhačku!');
          }
          return;
        }
      }
    } else if (this.tab === 'workshop') {
      for (const up of UPGRADES) {
        if (hit(U['up_' + up.id], p)) {
          if (S.upgrades[up.id]) {
            this.toast(up.name + ' už máš v chrupu napořád.');
            return;
          }
          if (S.lup >= up.cost) {
            S.lup -= up.cost;
            S.upgrades[up.id] = true;
            this.sfx.collect();
            this.toast('Hotovo, máš to: ' + up.name + ' (' + up.badge + ')!');
            this.saveLup();
          } else {
            this.sfx.clink();
            this.toast('Na tohle ti chybí ještě ' + (up.cost - S.lup) + ' Lupu.');
          }
          return;
        }
      }
      for (const item of PANTRY) {
        if (hit(U['pan_' + item.id], p)) {
          if (S.lup >= item.cost) {
            S.lup -= item.cost;
            S.pantry[item.id] = (S.pantry[item.id] || 0) + 1;
            this.sfx.collect();
            this.toast('Máš to ve špajzu: ' + item.name + ' (×' + S.pantry[item.id] + ').');
            this.saveLup();
          } else {
            this.sfx.clink();
            this.toast('Na špajz ti chybí ' + (item.cost - S.lup) + ' Lupu.');
          }
          return;
        }
      }
    } else if (this.tab === 'trophies') {
      for (const tr of TROPHIES) {
        if (hit(U['tr_' + tr.id], p)) {
          this.sfx.click();
          this.toast(tr.name + ': ' + tr.desc);
          return;
        }
      }
      for (const vc of VOX_CLIPS) {
        if (hit(U['vox_' + vc.id], p)) {
          this.playVox(vc);
          return;
        }
      }
    } else if (this.tab === 'boutique') {
      for (const k of ['em_teeth', 'em_kit', 'em_energy', 'club', 'sup_1', 'sup_2', 'sup_3']) {
        if (hit(U['shop_' + k], p)) {
          this.sfx.click();
          this.toast('Tohle je zatím jen ukázka butiku. Ostrý platby přes Stripe a Google Play zapneme až před spuštěním.');
          return;
        }
      }
    }
  }

  // ---------- RENDER ----------
  draw(ctx) {
    const S = ensurePepaSave(this.G.save);
    this.ui = {};

    // 1. Warm dark lair backdrop (sophisticated adult comic feel)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#181016');
    bg.addColorStop(0.42, '#24181e');
    bg.addColorStop(1, '#110b0e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle warm spotlight behind Pepa
    const spot = ctx.createRadialGradient(152, 224, 18, 152, 224, 210);
    spot.addColorStop(0, 'rgba(242,193,78,0.20)');
    spot.addColorStop(0.55, 'rgba(138,58,72,0.09)');
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 66, W, 310);

    // 2. Top Header Bar
    ctx.fillStyle = 'rgba(16,10,14,0.95)';
    ctx.fillRect(0, 0, W, 64);
    ctx.fillStyle = GOLD_DIM;
    ctx.fillRect(0, 62, W, 2);

    this.ui.back = { x: 12, y: 11, w: 42, h: 42 };
    roundBtn(ctx, this.ui.back, 'back');
    comicText(ctx, 'MŮJ SYČÁK', W / 2 - 22, 35, 30, GOLD, INK, { lw: 5.5 });

    // Live LUP wallet pill
    const lx = W - 134, ly = 13, lw = 122, lh = 38;
    ctx.fillStyle = '#241818'; rr(ctx, lx, ly, lw, lh, 12); ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = GOLD; ctx.stroke();
    comicText(ctx, '★ ' + S.lup + ' LUP', lx + lw / 2, ly + 22, 19, GOLD, INK, { lw: 3.5 });

    // 3. Full-glory Hero Stage (Pepa standing + live equipped accessories + dossier stats)
    this.drawHeroStage(ctx, S);

    // 4. Four Clean Thumb-Friendly Tabs
    const tabY = 368, tabH = 40, gap = 6, padX = 14;
    const widths = [110, 134, 106, 144];
    let tx = padX;
    TABS.forEach((tb, i) => {
      const tw = widths[i];
      const active = this.tab === tb.id;
      this.ui['tab_' + tb.id] = { x: tx, y: tabY, w: tw, h: tabH };
      ctx.fillStyle = active ? GOLD : '#271c22';
      rr(ctx, tx, tabY, tw, tabH, 10); ctx.fill();
      ctx.lineWidth = active ? 3 : 2;
      ctx.strokeStyle = active ? INK : 'rgba(242,193,78,0.35)';
      ctx.stroke();
      ctx.font = '900 11.5px ' + FONT_B;
      ctx.fillStyle = active ? '#180f0a' : '#e8dcc8';
      ctx.textAlign = 'center';
      ctx.fillText(tb.label, tx + tw / 2, tabY + 25);
      tx += tw + gap;
    });

    // 5. Active Tab Content Panel (418..950px)
    if (this.tab === 'tuning') this.drawTuningTab(ctx, S);
    else if (this.tab === 'workshop') this.drawWorkshopTab(ctx, S);
    else if (this.tab === 'trophies') this.drawTrophiesTab(ctx, S);
    else this.drawBoutiqueTab(ctx, S);
  }

  drawHeroStage(ctx, S) {
    const img = this.G.A.imgs.pepa_fullbody;
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(148, 352, 72, 13, 0, 0, 6.2832); ctx.fill();

    const breath = Math.sin(this.t * 2.2) * 2.2;
    const drawH = 282;
    const drawW = img ? drawH * (img.width / img.height) : 226;
    const px = 148 - drawW / 2;
    const py = 72 + breath;

    ctx.save();
    if (img) ctx.drawImage(img, px, py, drawW, drawH);

    // Live equipped tasteful adult accessories mapped cleanly to Pepa's 512x640 coordinates
    const sx = drawW / 512, sy = drawH / 640;
    const eq = S.equippedAcc || [];
    if (eq.includes('collar')) {
      ctx.save();
      ctx.translate(px + 225 * sx, py + 178 * sy);
      ctx.rotate(-0.10);
      ctx.fillStyle = '#1c1517'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(-42 * sx, -9 * sy, 84 * sx, 17 * sy, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d4a64a';
      for (const ox of [-26, -9, 9, 26]) {
        ctx.beginPath(); ctx.arc(ox * sx, 0, 3.0, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
    }
    if (eq.includes('chain')) {
      ctx.save();
      ctx.translate(px + 224 * sx, py + 190 * sy);
      ctx.strokeStyle = '#6b4710'; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.arc(0, -14 * sy, 42 * sx, 0.35, Math.PI - 0.35); ctx.stroke();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3.6;
      ctx.setLineDash([5, 3]);
      ctx.beginPath(); ctx.arc(0, -14 * sy, 42 * sx, 0.35, Math.PI - 0.35); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (eq.includes('shades')) {
      ctx.save();
      ctx.translate(px + 212 * sx, py + 114 * sy);
      ctx.rotate(-0.22);
      ctx.fillStyle = '#101218'; ctx.strokeStyle = '#3a3438'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-46 * sx, -14 * sy, 40 * sx, 24 * sy, 6); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.roundRect(6 * sx, -14 * sy, 40 * sx, 24 * sy, 6); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-6 * sx, -4 * sy); ctx.lineTo(6 * sx, -4 * sy); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,245,215,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-36 * sx, -8 * sy); ctx.lineTo(-22 * sx, 2 * sy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(16 * sx, -8 * sy); ctx.lineTo(30 * sx, 2 * sy); ctx.stroke();
      ctx.restore();
    }
    if (eq.includes('beanie')) {
      ctx.save();
      ctx.translate(px + 224 * sx, py + 62 * sy);
      ctx.rotate(-0.22);
      const bg = ctx.createLinearGradient(0, -40 * sy, 0, 14 * sy);
      bg.addColorStop(0, '#3a353d'); bg.addColorStop(1, '#19161c');
      ctx.fillStyle = bg; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-54 * sx, 8 * sy);
      ctx.quadraticCurveTo(-48 * sx, -46 * sy, 2 * sx, -44 * sy);
      ctx.quadraticCurveTo(50 * sx, -42 * sy, 54 * sx, 8 * sy);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#262129';
      ctx.beginPath(); ctx.roundRect(-58 * sx, -4 * sy, 116 * sx, 19 * sy, 7); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.4;
      for (let rx = -44; rx <= 44; rx += 14) {
        ctx.beginPath(); ctx.moveTo(rx * sx, -2 * sy); ctx.lineTo(rx * sx, 12 * sy); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();

    // Right-hand Dossier Stats Card
    const dx = 278, dy = 80, dw = W - dx - 16, dh = 274;
    ctx.fillStyle = DARK_PANEL; rr(ctx, dx, dy, dw, dh, 15); ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(242,193,78,0.45)'; ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '900 12px ' + FONT_B; ctx.fillStyle = GOLD;
    ctx.fillText('SPIS ŠKŮDCE · PEPA', dx + 14, dy + 23);
    ctx.fillStyle = 'rgba(242,193,78,0.22)'; ctx.fillRect(dx + 14, dy + 31, dw - 28, 1.5);

    const unlockedTrophies = TROPHIES.filter((tr) => tr.check(S)).length;
    const toothBonus = S.upgrades.enamel ? '+1 start' : 'základ';
    const rows = [
      ['Měna Lup', '★ ' + S.lup, GOLD],
      ['Dílna chrupu', S.upgrades.fangs ? toothBonus + ' · -10%' : toothBonus, '#f5e9d4'],
      ['Rekord Zdrhačky', (S.runnerBest || 0) + ' b.', '#f5e9d4'],
      ['Trofeje', unlockedTrophies + ' / ' + TROPHIES.length, '#9ce8a4'],
      ['Životy', '♥ ' + (S.lives ?? 5) + '/' + (S.maxLives || 5), '#ff7b9c'],
    ];
    rows.forEach(([k, v, col], idx) => {
      const ry = dy + 54 + idx * 31;
      ctx.font = '700 12.5px ' + FONT_B; ctx.fillStyle = '#b9a899'; ctx.textAlign = 'left';
      ctx.fillText(k, dx + 14, ry);
      ctx.font = '900 13.5px ' + FONT_B; ctx.fillStyle = col; ctx.textAlign = 'right';
      ctx.fillText(v, dx + dw - 14, ry);
    });

    ctx.fillStyle = 'rgba(242,193,78,0.09)';
    rr(ctx, dx + 10, dy + 202, dw - 20, 60, 10); ctx.fill();
    ctx.font = '700 12px ' + FONT_B; ctx.fillStyle = '#e8dcc8'; ctx.textAlign = 'left';
    const quote = eq.length >= 2
      ? '„Takhle už bych klidně mohl kandidovat na starostu.“'
      : '„V Zdrhačce nahrabej Lup, v dílně si nabrus chrup.“';
    wrap(ctx, quote, dw - 34).forEach((l, i) => ctx.fillText(l, dx + 18, dy + 222 + i * 17));
  }

  drawTuningTab(ctx, S) {
    ctx.textAlign = 'left';
    ctx.font = '800 12.5px ' + FONT_B; ctx.fillStyle = '#c8b8a6';
    ctx.fillText('VKUSNEJ KRIMINÁLNICKEJ ŠMRNC · ODEMYKÁŠ ZA LUP ZE ZDRHAČKY', 18, 434);

    ACCESSORIES.forEach((acc, i) => {
      const y = 448 + i * 120;
      const x = 16, w = W - 32, h = 108;
      const owned = S.ownedAcc.includes(acc.id);
      const equipped = S.equippedAcc.includes(acc.id);

      ctx.fillStyle = CARD_BG; rr(ctx, x, y, w, h, 14); ctx.fill(); grimeRR(ctx, x, y, w, h, 14);
      ctx.lineWidth = equipped ? 3.5 : 2.5;
      ctx.strokeStyle = equipped ? GOLD : INK; ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 18px ' + FONT_B; ctx.fillStyle = '#1b110d';
      ctx.fillText(acc.name, x + 16, y + 34);

      ctx.font = '600 13.5px ' + FONT_B; ctx.fillStyle = '#4a3a30';
      wrap(ctx, acc.desc, w - 168).forEach((l, li) => ctx.fillText(l, x + 16, y + 58 + li * 18));

      const btn = { x: x + w - 134, y: y + 30, w: 120, h: 48 };
      this.ui['acc_' + acc.id] = btn;
      ctx.fillStyle = equipped ? '#2b593f' : owned ? '#3d2c33' : (S.lup >= acc.cost ? GOLD : '#c9bca8');
      rr(ctx, btn.x, btn.y, btn.w, btn.h, 11); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.font = '900 14px ' + FONT_B;
      ctx.fillStyle = equipped ? '#e8ffef' : owned ? '#f5ead6' : '#1b110d';
      ctx.textAlign = 'center';
      ctx.fillText(equipped ? 'NASAZENO ✓' : owned ? 'NASADIT' : '★ ' + acc.cost + ' LUP', btn.x + btn.w / 2, btn.y + 30);
    });
  }

  drawWorkshopTab(ctx, S) {
    ctx.textAlign = 'left';
    ctx.font = '900 12.5px ' + FONT_B; ctx.fillStyle = GOLD;
    ctx.fillText('DÍLNA NA ZUBY · VYLEPŠENÍ NAPOŘÁD', 18, 434);

    UPGRADES.forEach((up, i) => {
      const y = 446 + i * 94;
      const x = 16, w = W - 32, h = 84;
      const done = !!S.upgrades[up.id];
      ctx.fillStyle = CARD_BG; rr(ctx, x, y, w, h, 14); ctx.fill(); grimeRR(ctx, x, y, w, h, 14);
      ctx.lineWidth = done ? 3 : 2.5; ctx.strokeStyle = done ? '#3d8f5a' : INK; ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 17px ' + FONT_B; ctx.fillStyle = '#1b110d';
      ctx.fillText(up.name, x + 16, y + 31);
      ctx.font = '700 13px ' + FONT_B; ctx.fillStyle = '#4a3a30';
      ctx.fillText(up.desc, x + 16, y + 56);

      const btn = { x: x + w - 134, y: y + 19, w: 120, h: 46 };
      this.ui['up_' + up.id] = btn;
      ctx.fillStyle = done ? '#2b593f' : (S.lup >= up.cost ? GOLD : '#c9bca8');
      rr(ctx, btn.x, btn.y, btn.w, btn.h, 11); ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.font = '900 14px ' + FONT_B; ctx.fillStyle = done ? '#e8ffef' : '#1b110d'; ctx.textAlign = 'center';
      ctx.fillText(done ? 'HOTOVO ✓' : '★ ' + up.cost + ' LUP', btn.x + btn.w / 2, btn.y + 28);
    });

    ctx.textAlign = 'left';
    ctx.font = '900 12.5px ' + FONT_B; ctx.fillStyle = GOLD;
    ctx.fillText('PEPŮV ŠPAJZ · BOOSTERY ZA LUP', 18, 656);

    const bw = (W - 44) / 2, bh = 122;
    PANTRY.forEach((it, idx) => {
      const col = idx % 2, row = (idx / 2) | 0;
      const x = 16 + col * (bw + 12), y = 668 + row * (bh + 12);
      const qty = (S.pantry && S.pantry[it.id]) || 0;

      ctx.fillStyle = '#251a20'; rr(ctx, x, y, bw, bh, 14); ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(242,193,78,0.4)'; ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 15px ' + FONT_B; ctx.fillStyle = '#f5ead6';
      ctx.fillText(it.name, x + 12, y + 26);
      ctx.textAlign = 'right';
      ctx.font = '900 14px ' + FONT_B; ctx.fillStyle = GOLD;
      ctx.fillText('×' + qty, x + bw - 12, y + 26);

      ctx.textAlign = 'left';
      ctx.font = '600 12px ' + FONT_B; ctx.fillStyle = '#bfb0a0';
      wrap(ctx, it.desc, bw - 24).forEach((l, li) => ctx.fillText(l, x + 12, y + 48 + li * 16));

      const btn = { x: x + 12, y: y + bh - 40, w: bw - 24, h: 30 };
      this.ui['pan_' + it.id] = btn;
      ctx.fillStyle = S.lup >= it.cost ? GOLD : '#473a3e';
      rr(ctx, btn.x, btn.y, btn.w, btn.h, 8); ctx.fill();
      ctx.font = '900 12.5px ' + FONT_B; ctx.fillStyle = S.lup >= it.cost ? '#180f0a' : '#b8a8a0'; ctx.textAlign = 'center';
      ctx.fillText('SMĚNIT · ★ ' + it.cost + ' LUP', btn.x + btn.w / 2, btn.y + 20);
    });
  }

  drawTrophiesTab(ctx, S) {
    ctx.textAlign = 'left';
    ctx.font = '900 12.5px ' + FONT_B; ctx.fillStyle = GOLD;
    ctx.fillText('TROFEJE Z PANOVA BARÁKU · ŤUKNI A DOZVÍŠ SE VÍC', 18, 434);

    TROPHIES.forEach((tr, i) => {
      const y = 446 + i * 56;
      const x = 16, w = W - 32, h = 48;
      const got = tr.check(S);
      this.ui['tr_' + tr.id] = { x, y, w, h };

      ctx.fillStyle = got ? CARD_BG : '#23191e';
      rr(ctx, x, y, w, h, 11); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = got ? GOLD : 'rgba(255,255,255,0.14)'; ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 14.5px ' + FONT_B; ctx.fillStyle = got ? '#1b110d' : '#a89a90';
      ctx.fillText((got ? '★ ' : '○ ') + tr.name, x + 14, y + 22);
      ctx.font = '600 11.5px ' + FONT_B; ctx.fillStyle = got ? '#574538' : '#7e7068';
      ctx.fillText(tr.desc, x + 14, y + 39);

      ctx.textAlign = 'right';
      ctx.font = '800 11px ' + FONT_B; ctx.fillStyle = got ? '#2b593f' : '#8a7a70';
      ctx.fillText(got ? 'UKOŘISTĚNO' : tr.source.toUpperCase(), x + w - 12, y + 28);
    });

    ctx.textAlign = 'left';
    ctx.font = '900 12.5px ' + FONT_B; ctx.fillStyle = GOLD;
    ctx.fillText('KUBOVY HLÁŠKY & PEPŮV SMÍCH · ŤUKNI A POSLOUCHEJ', 18, 746);

    VOX_CLIPS.forEach((vc, idx) => {
      const col = idx % 2, row = (idx / 2) | 0;
      const w = idx === 4 ? W - 32 : (W - 44) / 2;
      const x = idx === 4 ? 16 : 16 + col * (w + 12);
      const y = 758 + row * 58;
      const h = 48;
      this.ui['vox_' + vc.id] = { x, y, w, h };

      const active = this.lastVoxId === vc.id;
      ctx.fillStyle = active ? WINE : '#291d23';
      rr(ctx, x, y, w, h, 11); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = active ? GOLD : 'rgba(242,193,78,0.35)'; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '800 13.5px ' + FONT_B; ctx.fillStyle = '#f5ead6';
      ctx.fillText('▶  ' + vc.label, x + w / 2, y + 29);
    });
  }

  drawBoutiqueTab(ctx) {
    // 1. Warm, human, non-commercial ad-free note right at the top!
    ctx.fillStyle = 'rgba(242,193,78,0.09)';
    rr(ctx, 16, 420, W - 32, 74, 13); ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(242,193,78,0.34)'; ctx.stroke();
    ctx.font = '600 12px ' + FONT_B; ctx.fillStyle = '#eee1cf'; ctx.textAlign = 'left';
    const note = 'V Syčákovi tě nebudou otravovat žádný reklamy. Jestli tě baví, budeme moc rádi, když nám dobrovolně přihodíš na další vývoj a podpoříš nezávislý umělce a kreativce. Nebo si prostě vyber nějakou vychytávku pro Pepu, je to čistě na tobě.';
    wrap(ctx, note, W - 56).forEach((l, li) => ctx.fillText(l, 28, 439 + li * 16));

    // 2. Dobrovolný příspěvek na vývoj · Podpoř umělce a kreativce (Apps by KaZ)
    ctx.textAlign = 'left';
    ctx.font = '900 12px ' + FONT_B; ctx.fillStyle = GOLD;
    ctx.fillText('DOBROVOLNEJ PŘÍSPĚVEK · PODPOŘ NEZÁVISLÝ UMĚLCE A KREATIVCE', 18, 514);

    const sponsors = [
      { k: 'sup_1', title: 'Kafe pro tvůrce',      price: '79 Kč',  sub: 'Ať maj sílu na další průšvihy' },
      { k: 'sup_2', title: 'Na nový hlášky a levely', price: '199 Kč', sub: 'Víc jízlivosti a srandy' },
      { k: 'sup_3', title: 'Mecenáš Syčáka',       price: '499 Kč', sub: 'Pán celýho doupěte' },
    ];
    const sw = (W - 48) / 3, sh = 86;
    sponsors.forEach((sp, idx) => {
      const sx = 16 + idx * (sw + 8), sy = 524;
      this.ui['shop_' + sp.k] = { x: sx, y: sy, w: sw, h: sh };
      ctx.fillStyle = '#261b21'; rr(ctx, sx, sy, sw, sh, 12); ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(242,193,78,0.48)'; ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '900 12px ' + FONT_B; ctx.fillStyle = '#f5ead6';
      wrap(ctx, sp.title, sw - 12).forEach((l, li) => ctx.fillText(l, sx + sw / 2, sy + 20 + li * 14));
      ctx.font = '600 10.5px ' + FONT_B; ctx.fillStyle = '#b4a395';
      ctx.fillText(sp.sub, sx + sw / 2, sy + 54);
      ctx.font = '900 14px ' + FONT_B; ctx.fillStyle = GOLD;
      ctx.fillText(sp.price, sx + sw / 2, sy + 75);
    });

    // 3. Zubařská pohotovost (tasteful, dry humor, zero pressure)
    ctx.textAlign = 'left';
    ctx.font = '900 12px ' + FONT_B; ctx.fillStyle = GOLD;
    ctx.fillText('ZUBAŘSKÁ POHOTOVOST · KDYŽ UŽ MELEŠ Z DÁSNÍ', 18, 632);

    const emergency = [
      { k: 'em_teeth',  title: 'Nouzovej chrup (+6 zubů)',    price: '29 Kč', desc: 'Rychlá záplata, než se domácí vrátí ze sklepa.' },
      { k: 'em_kit',    title: 'Kufřík kutila (sada boosterů)', price: '59 Kč', desc: 'Poctivá výbava pro každýho slušnýho škůdce.' },
      { k: 'em_energy', title: 'Plná energie na večer (2 h)',  price: '49 Kč', desc: 'Dvě hoďky bez čekání, ať to doma pěkně odsýpá.' },
    ];
    emergency.forEach((it, i) => {
      const y = 642 + i * 60;
      const x = 16, w = W - 32, h = 52;
      this.ui['shop_' + it.k] = { x, y, w, h };

      ctx.fillStyle = CARD_BG; rr(ctx, x, y, w, h, 12); ctx.fill(); grimeRR(ctx, x, y, w, h, 12);
      ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 14.5px ' + FONT_B; ctx.fillStyle = '#1b110d';
      ctx.fillText(it.title, x + 14, y + 21);
      ctx.font = '600 12px ' + FONT_B; ctx.fillStyle = '#4f3f34';
      ctx.fillText(it.desc, x + 14, y + 39);

      const bx = x + w - 90, by = y + 10, bw = 78, bh = 32;
      ctx.fillStyle = '#25181d'; rr(ctx, bx, by, bw, bh, 9); ctx.fill();
      ctx.font = '900 13.5px ' + FONT_B; ctx.fillStyle = GOLD; ctx.textAlign = 'center';
      ctx.fillText(it.price, bx + bw / 2, by + 21);
    });

    // 4. Pepův tajný klub (monthly pass)
    const cy = 830, cx = 16, cw = W - 32, ch = 82;
    this.ui.shop_club = { x: cx, y: cy, w: cw, h: ch };
    const cg = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
    cg.addColorStop(0, '#3a1b28'); cg.addColorStop(1, '#23131c');
    ctx.fillStyle = cg; rr(ctx, cx, cy, cw, ch, 14); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = GOLD; ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '900 15.5px ' + FONT_B; ctx.fillStyle = GOLD;
    ctx.fillText('PEPŮV TAJNEJ KLUB', cx + 14, cy + 24);
    ctx.font = '600 12px ' + FONT_B; ctx.fillStyle = '#eee2d0';
    wrap(ctx, 'Pro ty, co maj rádi klid, tempo a cizí špajz bez čekání. +50 % Lupu, rychlejší životy a každej měsíc novej doplněk.', cw - 122)
      .forEach((l, li) => ctx.fillText(l, cx + 14, cy + 43 + li * 15));
    const cbx = cx + cw - 102, cby = cy + 21, cbw = 88, cbh = 40;
    ctx.fillStyle = GOLD; rr(ctx, cbx, cby, cbw, cbh, 10); ctx.fill();
    ctx.font = '900 13px ' + FONT_B; ctx.fillStyle = '#180f0a'; ctx.textAlign = 'center';
    ctx.fillText('99 Kč/měs', cbx + cbw / 2, cby + 25);

    // Subtle footer reassurance
    ctx.font = '600 11px ' + FONT_B; ctx.fillStyle = '#9c8c80'; ctx.textAlign = 'center';
    ctx.fillText('Všechno je čistě dobrovolný · Žádný reklamy, žádný chytáky · Apps by KaZ', W / 2, 936);
  }

  snapshot() {
    const S = ensurePepaSave(this.G.save);
    return {
      tab: this.tab,
      lup: S.lup,
      ownedAcc: S.ownedAcc.slice(),
      equippedAcc: S.equippedAcc.slice(),
      upgrades: { ...S.upgrades },
      pantry: { ...S.pantry },
      ui: this.ui,
    };
  }
}
