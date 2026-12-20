// Vrstvené odkousávání kabelů v motoru · Mohutné kovové pacičky + 3 záludné díly · Syčák lasičák
import { W, H } from './const.js?v=20261220g';
import { t } from './i18n.js?v=20261220g';
import { FONT_T, FONT_B, INK, PAPER, NEON_Y, NEON_M, rr, wrap, hit, comicText, button, roundBtn, grimeRR, star, tooth } from './ui.js?v=20261220g';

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

// Sample a gently curved, natural hand-bent automotive wire polyline (28 segments)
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

// =========================================================================
// 3 ESCALATING TRICKY ENGINE-BAY PUZZLES (mathematically verified DAGs!)
// =========================================================================
const STAGES = [
  {
    num: 1,
    shortName: 'DÍL 1',
    title: 'Zlatý pelíšek',
    dualCircuit: false,
    budget: 12,
    par: 10,
    introQuip: 'Odkousávej dráty shora dolů, až odkryješ zlatej pelíšek! Nejdřív se ale prokousej k 12V baterce.',
    winTitle: 'PELÍŠEK JE VOLNEJ!',
    winQuip: 'Pelíšek je volnej! Pán zítra nenastartuje a Pepa má luxusní pelech!',
    targets: [
      { id: 'nest', kind: 'nest', title: '★ ZLATÝ PELÍŠEK ★', x: 270, y: 525, r: 58 },
    ],
    defs: [
      // LAYER 1 (bottom-most directly pinning the Golden Nest)
      { id: 'hose_mid_1', layer: 1, kind: 'hose', cost: 1, thick: 7, bend: -8, seed: 1, x1: 270, y1: 375, x2: 270, y2: 675,
        color: '#2fa866', dark: '#14532d', hi: '#7be3a8', badgeT: 0.16 },
      { id: 'live_goal_2', layer: 1, kind: 'live', cost: 1, thick: 6.5, bend: 10, seed: 2, x1: 145, y1: 635, x2: 395, y2: 415,
        color: '#e11d48', dark: '#7f1d1d', hi: '#fda4af', badgeT: 0.78 },

      // LAYER 2 (12V Battery disconnect + peripheral decoy)
      { id: 'bat_main', layer: 2, kind: 'power_main', cost: 1, thick: 7.5, bend: 8, seed: 3, x1: 95, y1: 290, x2: 360, y2: 290,
        color: '#eab308', dark: '#713f12', hi: '#fef08a', badgeT: 0.50 },
      { id: 'decoy_low', layer: 2, kind: 'hose', cost: 2, thick: 8.5, bend: -9, seed: 4, x1: 82, y1: 645, x2: 175, y2: 785,
        color: '#4d7c66', dark: '#1f3a2e', hi: '#94c5ad', badgeT: 0.45 },

      // LAYER 3
      { id: 'bundle_bat_L', layer: 3, kind: 'bundle', cost: 1, thick: 6.5, bend: -7, seed: 5, x1: 160, y1: 190, x2: 160, y2: 395,
        color: '#2563eb', dark: '#1e3a8a', hi: '#93c5fd', badgeT: 0.76 },
      { id: 'hose_bat_R', layer: 3, kind: 'hose', cost: 1, thick: 6.5, bend: 8, seed: 6, x1: 300, y1: 195, x2: 345, y2: 435,
        color: '#0d9488', dark: '#134e4a', hi: '#5eead4', badgeT: 0.68 },
      { id: 'hose_mid_2', layer: 3, kind: 'hose', cost: 1, thick: 7, bend: -8, seed: 7, x1: 112, y1: 445, x2: 428, y2: 445,
        color: '#16a34a', dark: '#052e16', hi: '#86efac', badgeT: 0.80 },
      { id: 'live_goal_1', layer: 3, kind: 'live', cost: 1, thick: 6.5, bend: 9, seed: 8, x1: 102, y1: 508, x2: 438, y2: 522,
        color: '#dc2626', dark: '#7f1d1d', hi: '#fca5a5', badgeT: 0.78 },
      { id: 'decoy_right', layer: 3, kind: 'bundle', cost: 2, thick: 8.5, bend: -7, seed: 9, x1: 456, y1: 305, x2: 468, y2: 695,
        color: '#ea580c', dark: '#7c2d12', hi: '#fdba74', badgeT: 0.52 },

      // LAYER 4
      { id: 'hose_top_bat', layer: 4, kind: 'hose', cost: 1, thick: 7, bend: -7, seed: 10, x1: 98, y1: 225, x2: 372, y2: 225,
        color: '#0284c7', dark: '#0c4a6e', hi: '#7dd3fc', badgeT: 0.50 },
      { id: 'alarm_top', layer: 4, kind: 'alarm', cost: 1, thick: 6.5, bend: 8, seed: 11, x1: 120, y1: 605, x2: 422, y2: 605,
        color: '#a21caf', dark: '#4a044e', hi: '#f0abfc', badgeT: 0.50 },
      { id: 'decoy_top_1', layer: 4, kind: 'bundle', cost: 2, thick: 9, bend: -7, seed: 12, x1: 98, y1: 748, x2: 442, y2: 748,
        color: '#ca8a04', dark: '#713f12', hi: '#fde047', badgeT: 0.50 },

      // LAYER 5
      { id: 'hose_crown', layer: 5, kind: 'hose', cost: 1, thick: 6.5, bend: -8, seed: 13, x1: 188, y1: 398, x2: 238, y2: 538,
        color: '#65a30d', dark: '#365314', hi: '#bef264', badgeT: 0.30 },
      { id: 'decoy_top_2', layer: 5, kind: 'hose', cost: 2, thick: 8.5, bend: 9, seed: 14, x1: 398, y1: 170, x2: 468, y2: 342,
        color: '#475569', dark: '#0f172a', hi: '#cbd5e1', badgeT: 0.50 },
    ],
  },
  {
    num: 2,
    shortName: 'DÍL 2',
    title: 'Dvojitej okruh',
    dualCircuit: true,
    budget: 16,
    par: 14,
    introQuip: 'Pozor, dvojitej okruh! 🔌12V zhasne jen červený dráty, na fialovej alarm musíš odpojit tyrkysový 📡RELÉ!',
    winTitle: 'SVAČINA JE TVOJE!',
    winQuip: 'Oba okruhy mrtvý a kapsa se svačinou je naše! Teď jen nepozřít ten alobal.',
    targets: [
      { id: 'snack', kind: 'snack', title: '★ KAPSA SE SVAČINOU ★', x: 270, y: 498, r: 54 },
    ],
    defs: [
      // LAYER 1 (live + alarm directly pinning Snack Pocket)
      { id: 's2_live_low', layer: 1, kind: 'live', cost: 1, thick: 6.5, bend: 9, seed: 21, x1: 155, y1: 585, x2: 392, y2: 412,
        color: '#e11d48', dark: '#7f1d1d', hi: '#fda4af', badgeT: 0.78 },
      { id: 's2_alarm_low', layer: 1, kind: 'alarm', cost: 1, thick: 6.5, bend: -9, seed: 22, x1: 162, y1: 422, x2: 382, y2: 585,
        color: '#a21caf', dark: '#4a044e', hi: '#f0abfc', badgeT: 0.22 },

      // LAYER 2 (Independent 12V top-left + RELÉ bottom-right + center hose)
      { id: 's2_bat', layer: 2, kind: 'power_main', cost: 1, thick: 7.5, bend: 7, seed: 23, x1: 92, y1: 262, x2: 325, y2: 262,
        color: '#eab308', dark: '#713f12', hi: '#fef08a', badgeT: 0.50 },
      { id: 's2_relay', layer: 2, kind: 'relay_main', cost: 1, thick: 7.5, bend: -7, seed: 24, x1: 225, y1: 722, x2: 448, y2: 722,
        color: '#06b6d4', dark: '#164e63', hi: '#a5f3fc', badgeT: 0.24 },
      { id: 's2_hose_mid', layer: 2, kind: 'hose', cost: 1, thick: 7, bend: 8, seed: 25, x1: 270, y1: 358, x2: 270, y2: 635,
        color: '#2fa866', dark: '#14532d', hi: '#7be3a8', badgeT: 0.18 },

      // LAYER 3 (pinning switches & target)
      { id: 's2_pin_batL', layer: 3, kind: 'bundle', cost: 1, thick: 6.5, bend: -6, seed: 26, x1: 152, y1: 175, x2: 152, y2: 355,
        color: '#2563eb', dark: '#1e3a8a', hi: '#93c5fd', badgeT: 0.78 },
      { id: 's2_pin_batR', layer: 3, kind: 'hose', cost: 1, thick: 6.5, bend: 7, seed: 27, x1: 268, y1: 185, x2: 292, y2: 390,
        color: '#0d9488', dark: '#134e4a', hi: '#5eead4', badgeT: 0.72 },
      { id: 's2_pin_relL', layer: 3, kind: 'bundle', cost: 1, thick: 6.5, bend: -7, seed: 28, x1: 288, y1: 610, x2: 272, y2: 792,
        color: '#3b82f6', dark: '#1e3a8a', hi: '#93c5fd', badgeT: 0.80 },
      { id: 's2_pin_relR', layer: 3, kind: 'hose', cost: 1, thick: 6.5, bend: 6, seed: 29, x1: 398, y1: 615, x2: 398, y2: 790,
        color: '#16a34a', dark: '#052e16', hi: '#86efac', badgeT: 0.80 },
      { id: 's2_live_top', layer: 3, kind: 'live', cost: 1, thick: 6.5, bend: -8, seed: 30, x1: 108, y1: 498, x2: 432, y2: 498,
        color: '#dc2626', dark: '#7f1d1d', hi: '#fca5a5', badgeT: 0.82 },

      // LAYER 4
      { id: 's2_top_bar', layer: 4, kind: 'hose', cost: 1, thick: 7, bend: -6, seed: 31, x1: 96, y1: 212, x2: 340, y2: 212,
        color: '#0284c7', dark: '#0c4a6e', hi: '#7dd3fc', badgeT: 0.50 },
      { id: 's2_alarm_top', layer: 4, kind: 'alarm', cost: 1, thick: 6.5, bend: 7, seed: 32, x1: 120, y1: 552, x2: 425, y2: 552,
        color: '#c026d3', dark: '#4a044e', hi: '#f5d0fe', badgeT: 0.22 },
      { id: 's2_rel_bar', layer: 4, kind: 'hose', cost: 1, thick: 7, bend: 6, seed: 33, x1: 230, y1: 668, x2: 452, y2: 668,
        color: '#65a30d', dark: '#365314', hi: '#bef264', badgeT: 0.22 },
      { id: 's2_decoy_L', layer: 4, kind: 'bundle', cost: 2, thick: 8.5, bend: -8, seed: 34, x1: 78, y1: 605, x2: 175, y2: 765,
        color: '#ea580c', dark: '#7c2d12', hi: '#fdba74', badgeT: 0.50 },

      // LAYER 5
      { id: 's2_crown_R', layer: 5, kind: 'hose', cost: 1, thick: 6.5, bend: 8, seed: 35, x1: 355, y1: 610, x2: 355, y2: 755,
        color: '#84cc16', dark: '#365314', hi: '#d9f99d', badgeT: 0.30 },
      { id: 's2_decoy_TR', layer: 5, kind: 'hose', cost: 2, thick: 8.5, bend: 8, seed: 36, x1: 378, y1: 178, x2: 462, y2: 345,
        color: '#475569', dark: '#0f172a', hi: '#cbd5e1', badgeT: 0.50 },
    ],
  },
  {
    num: 3,
    shortName: 'DÍL 3',
    title: 'Mistrovskej uzel',
    dualCircuit: true,
    budget: 17,
    par: 16,
    introQuip: 'Dva cíle najednou, dva spínače a jedna falešná pojistka! Každý zbytečný kousnutí tě bude stát hru.',
    winTitle: 'MISTR MOTORU!',
    winQuip: 'Oba cíle holý a falešná pojistka nedotčená! Tohle auto už nikam nepojede!',
    targets: [
      { id: 'nest', kind: 'nest', title: '★ ZLATÝ PELÍŠEK ★', x: 222, y: 382, r: 48 },
      { id: 'ign', kind: 'ignition', title: '★ ZAPALOVÁNÍ ★', x: 322, y: 632, r: 48 },
    ],
    defs: [
      // LAYER 1 (pinning Target A & Target B)
      { id: 's3_live_A', layer: 1, kind: 'live', cost: 1, thick: 6.5, bend: 8, seed: 41, x1: 120, y1: 448, x2: 335, y2: 318,
        color: '#e11d48', dark: '#7f1d1d', hi: '#fda4af', badgeT: 0.80 },
      { id: 's3_alarm_B', layer: 1, kind: 'alarm', cost: 1, thick: 6.5, bend: -8, seed: 42, x1: 215, y1: 695, x2: 432, y2: 568,
        color: '#a21caf', dark: '#4a044e', hi: '#f0abfc', badgeT: 0.82 },

      // LAYER 2 (12V top-right, RELÉ bottom-left, cross-bridge pinning BOTH targets)
      { id: 's3_bat', layer: 2, kind: 'power_main', cost: 1, thick: 7.5, bend: 6, seed: 43, x1: 235, y1: 235, x2: 452, y2: 235,
        color: '#eab308', dark: '#713f12', hi: '#fef08a', badgeT: 0.50 },
      { id: 's3_relay', layer: 2, kind: 'relay_main', cost: 1, thick: 7.5, bend: -6, seed: 44, x1: 88, y1: 752, x2: 305, y2: 752,
        color: '#06b6d4', dark: '#164e63', hi: '#a5f3fc', badgeT: 0.50 },
      { id: 's3_bridge', layer: 2, kind: 'hose', cost: 1, thick: 7, bend: 7, seed: 45, x1: 205, y1: 315, x2: 340, y2: 705,
        color: '#2fa866', dark: '#14532d', hi: '#7be3a8', badgeT: 0.34 },

      // LAYER 3
      { id: 's3_pin_batL', layer: 3, kind: 'bundle', cost: 1, thick: 6.5, bend: -6, seed: 46, x1: 295, y1: 162, x2: 295, y2: 315,
        color: '#2563eb', dark: '#1e3a8a', hi: '#93c5fd', badgeT: 0.80 },
      { id: 's3_pin_batR', layer: 3, kind: 'hose', cost: 1, thick: 6.5, bend: 6, seed: 47, x1: 402, y1: 165, x2: 402, y2: 325,
        color: '#0d9488', dark: '#134e4a', hi: '#5eead4', badgeT: 0.80 },
      { id: 's3_pin_relL', layer: 3, kind: 'bundle', cost: 1, thick: 6.5, bend: -6, seed: 48, x1: 145, y1: 670, x2: 145, y2: 810,
        color: '#3b82f6', dark: '#1e3a8a', hi: '#93c5fd', badgeT: 0.22 },
      { id: 's3_pin_relR', layer: 3, kind: 'hose', cost: 1, thick: 6.5, bend: 6, seed: 49, x1: 248, y1: 668, x2: 248, y2: 808,
        color: '#16a34a', dark: '#052e16', hi: '#86efac', badgeT: 0.82 },
      { id: 's3_alarm_A', layer: 3, kind: 'alarm', cost: 1, thick: 6.5, bend: -7, seed: 50, x1: 105, y1: 382, x2: 358, y2: 382,
        color: '#c026d3', dark: '#4a044e', hi: '#f5d0fe', badgeT: 0.18 },
      { id: 's3_live_B', layer: 3, kind: 'live', cost: 1, thick: 6.5, bend: 7, seed: 51, x1: 192, y1: 632, x2: 446, y2: 632,
        color: '#dc2626', dark: '#7f1d1d', hi: '#fca5a5', badgeT: 0.84 },

      // LAYER 4 (upper blockers + FAKE YELLOW FUSE DECOY + right decoy)
      { id: 's3_top_bat', layer: 4, kind: 'hose', cost: 1, thick: 7, bend: -6, seed: 52, x1: 242, y1: 192, x2: 450, y2: 192,
        color: '#0284c7', dark: '#0c4a6e', hi: '#7dd3fc', badgeT: 0.50 },
      { id: 's3_low_rel', layer: 4, kind: 'hose', cost: 1, thick: 7, bend: 6, seed: 53, x1: 92, y1: 712, x2: 295, y2: 712,
        color: '#65a30d', dark: '#365314', hi: '#bef264', badgeT: 0.50 },
      { id: 's3_mid_cross', layer: 4, kind: 'hose', cost: 1, thick: 6.5, bend: -7, seed: 54, x1: 138, y1: 505, x2: 418, y2: 505,
        color: '#10b981', dark: '#064e3b', hi: '#6ee7b7', badgeT: 0.50 },
      { id: 's3_fake_fuse', layer: 4, kind: 'fake_fuse', cost: 2, thick: 8.5, bend: 7, seed: 55, x1: 88, y1: 215, x2: 212, y2: 278,
        color: '#d97706', dark: '#78350f', hi: '#fde68a', badgeT: 0.50 },
      { id: 's3_decoy_R', layer: 4, kind: 'bundle', cost: 2, thick: 8.5, bend: -6, seed: 56, x1: 454, y1: 355, x2: 454, y2: 548,
        color: '#ea580c', dark: '#7c2d12', hi: '#fdba74', badgeT: 0.50 },

      // LAYER 5 (top-most crown cables)
      { id: 's3_crown_A', layer: 5, kind: 'hose', cost: 1, thick: 6.5, bend: 7, seed: 57, x1: 185, y1: 325, x2: 185, y2: 535,
        color: '#84cc16', dark: '#365314', hi: '#d9f99d', badgeT: 0.20 },
      { id: 's3_crown_B', layer: 5, kind: 'hose', cost: 1, thick: 6.5, bend: -7, seed: 58, x1: 365, y1: 478, x2: 365, y2: 680,
        color: '#475569', dark: '#0f172a', hi: '#cbd5e1', badgeT: 0.24 },
    ],
  },
];

export class EnginePrototype {
  constructor(G, sfx, onExit) {
    this.G = G;
    this.sfx = sfx;
    this.onExit = onExit;
    this.ui = {};
    this.stageIdx = 0;
    this.reset(true);
  }

  setStage(idx, showLegend = false) {
    this.stageIdx = clamp(idx | 0, 0, STAGES.length - 1);
    this.reset(showLegend);
  }

  reset(showLegend = false) {
    const st = STAGES[this.stageIdx];
    this.stage = st;
    this.phase = showLegend ? 'legend' : 'play';
    this.t = 0;
    this.endT = 0;
    this.failCause = null; // 'shock' | 'alarm' | 'teeth'
    this.powerOn = true;
    this.relayOn = true;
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

    const bonusTeeth = (this.G.save && this.G.save.pepa && this.G.save.pepa.upgrades && this.G.save.pepa.upgrades.enamel) ? 1 : 0;
    this.teeth = { budget: st.budget + bonusTeeth, par: st.par, used: 0 };

    this.targets = st.targets.map((tg) => ({ ...tg }));
    this.nest = this.targets[0];

    this.pepa = {
      x: 92, y: 152,
      tx: 92, ty: 152,
      facing: 1,
      chewingT: 0,
      busy: false,
      pendingCable: null,
      shocked: false,
    };

    this.cables = st.defs.map((d) => {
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
      this.say(st.introQuip, 5.0);
    }
  }

  teethLeft() { return Math.max(0, this.teeth.budget - this.teeth.used); }

  isAlarmHot() {
    return this.stage.dualCircuit ? this.relayOn : this.powerOn;
  }

  // Exact geometric blockers evaluated on the actual rendered curved polylines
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

  targetCoverCables(tg) {
    return this.cables.filter((c) => !c.removed && distToPolyline(tg.x, tg.y, c.pts) <= tg.r + c.thick * 0.5);
  }

  nestCoverCables() {
    const seen = new Set();
    const out = [];
    for (const tg of this.targets) {
      for (const c of this.targetCoverCables(tg)) {
        if (!seen.has(c.id)) { seen.add(c.id); out.push(c); }
      }
    }
    return out;
  }

  say(text, dur = 3.2) { this.quip = { text, t: 0, dur }; }

  emit(kind, x, y, n = 10, color = null) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 65 + Math.random() * 210;
      this.parts.push({
        kind, x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 85,
        r: kind === 'bolt' ? 5.6 : 2.8 + Math.random() * 4,
        t: 0,
        dur: kind === 'bolt' ? 0.55 + Math.random() * 0.35 : 0.35 + Math.random() * 0.4,
        color: color || (kind === 'spark' ? (Math.random() < 0.5 ? '#ffe600' : '#7dd3fc') : kind === 'bolt' ? '#f2c14e' : '#cbd5e1'),
      });
    }
  }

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
        this.say(this.stage.introQuip, 5.0);
      }
      return;
    }
    if (this.phase === 'won' || this.phase === 'failed') {
      if (this.phase === 'won' && U.endNext && hit(U.endNext, p)) {
        this.sfx.click();
        this.setStage(this.stageIdx + 1, false);
        return;
      }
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
    if (U.stageTabs) {
      for (let i = 0; i < U.stageTabs.length; i++) {
        if (hit(U.stageTabs[i], p)) {
          if (i !== this.stageIdx) {
            this.sfx.click();
            this.setStage(i, false);
          }
          return;
        }
      }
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
      this.say('Tenhle drží shora jiný dráty, nejdřív odkousej vršek!', 2.8);
      return false;
    }
    if (this.teethLeft() < c.cost) {
      this.sfx.click();
      this.say('Na tenhle drát už nemáš zuby! Zbývá jen ' + this.teethLeft() + 'z.', 2.6);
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
    if (c.kind === 'alarm' && this.isAlarmHot()) {
      this.teeth.used += c.cost;
      this.alarmFlash = 1;
      this.shake = 0.7;
      this.sfx.spark();
      this.emit('spark', c.cx, c.cy, 24, '#e879f9');
      const hint = this.stage.dualCircuit
        ? 'TÚ-TÚ-TÚ! Na autoalarm 12V nestačí, musíš nejdřív odpojit tyrkysový RELÉ!'
        : 'TÚ-TÚ-TÚ! Kousl jsi do živýho autoalarmu! Nejdřív zhasni 12V baterku!';
      this.say(hint, 4.0);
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
    // Chunky screws & metal washers fly off both mounting tabs!
    this.emit('bolt', c.x1, c.y1, 6, '#f2c14e');
    this.emit('bolt', c.x2, c.y2, 6, '#cbd5e1');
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
      this.say(
        this.stage.dualCircuit
          ? '12V baterka vypnutá! Červený dráty zhasly, ale fialovej alarm pořád hlídá RELÉ!'
          : '12V baterka vypnutá! Červený dráty i autoalarm zhasly, teď je můžeš v klidu shodit!',
        4.2
      );
    } else if (c.kind === 'relay_main') {
      this.relayOn = false;
      this.sfx.spark();
      this.flash = 0.24;
      this.emit('spark', c.cx, c.cy, 22, '#22d3ee');
      this.say('RELÉ odpojený! Fialovej autoalarm je teď úplně hluchý!', 3.8);
    } else if (c.kind === 'fake_fuse') {
      this.sfx.clink ? this.sfx.clink() : this.sfx.click();
      this.emit('spark', c.cx, c.cy, 12, '#fbbf24');
      this.say('Falešná pojistka! Nevede vůbec nikam, jen ti sežrala 2 zuby!', 4.0);
    }

    if (this.nestCoverCables().length === 0) {
      this.phase = 'win_run';
      const lastTarget = this.targets[this.targets.length - 1];
      this.pepa.tx = lastTarget.x;
      this.pepa.ty = lastTarget.y;
      this.pepa.facing = this.pepa.tx >= this.pepa.x ? 1 : -1;
      this.pepa.busy = true;
      this.say(this.stage.winQuip, 3.6);
      return;
    }

    const minFreeCost = this.cables
      .filter((k) => !k.removed && this.isFree(k))
      .reduce((m, k) => Math.min(m, k.cost), 99);
    const needSwitches = (this.powerOn ? 1 : 0) + (this.stage.dualCircuit && this.relayOn ? 1 : 0);
    const minNeededToUncover = this.nestCoverCables().length + needSwitches;
    if (this.teethLeft() < minFreeCost || this.teethLeft() < minNeededToUncover) {
      this.say('Došly zuby! Zbytečný dráty ti sežraly rozpočet, na cíl už nezbylo.', 3.6);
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
    ctx.fillStyle = 'rgba(6,8,12,0.52)';
    ctx.fillRect(0, 0, W, H);

    // Metallic bolted engine bay recess frame
    ctx.save();
    ctx.fillStyle = 'rgba(14,17,24,0.40)';
    rr(ctx, 40, 120, W - 80, 712, 26); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.28)'; ctx.lineWidth = 2.5;
    rr(ctx, 40, 120, W - 80, 712, 26); ctx.stroke();
    ctx.fillStyle = '#64748b';
    for (const [bx, by] of [[58, 138], [W - 58, 138], [58, 814], [W - 58, 814]]) {
      ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.restore();

    // LAYER 0: Target(s) buried under the wire pile
    for (const tg of this.targets) this._drawTarget(ctx, tg);

    // Intact cables strictly from Layer 1 -> Layer 5 with deep 3D shadows & chunky metal mounting tabs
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
    this._drawStageBar(ctx);
    if (this.quip && this.phase === 'play') this._drawQuip(ctx);
    if (this.phase === 'legend') this._drawLegend(ctx);
    else if (this.phase === 'won' || this.phase === 'failed') this._drawEndModal(ctx);
  }

  _drawTarget(ctx, tg) {
    const coverCnt = this.targetCoverCables(tg).length;
    const isSnack = tg.kind === 'snack';
    const isIgn = tg.kind === 'ignition';
    ctx.save();
    ctx.translate(tg.x, tg.y);
    const pulse = 1 + Math.sin(this.t * 3.2 + tg.x * 0.01) * 0.055;
    const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, (tg.r + 32) * pulse);
    if (isIgn) {
      glow.addColorStop(0, coverCnt === 0 ? 'rgba(96,230,255,0.8)' : 'rgba(56,189,248,0.46)');
      glow.addColorStop(0.6, 'rgba(37,99,235,0.16)');
      glow.addColorStop(1, 'rgba(37,99,235,0)');
    } else if (isSnack) {
      glow.addColorStop(0, coverCnt === 0 ? 'rgba(134,239,172,0.8)' : 'rgba(250,204,21,0.48)');
      glow.addColorStop(0.6, 'rgba(245,158,11,0.18)');
      glow.addColorStop(1, 'rgba(245,158,11,0)');
    } else {
      glow.addColorStop(0, coverCnt === 0 ? 'rgba(255,230,90,0.78)' : 'rgba(255,195,60,0.48)');
      glow.addColorStop(0.6, 'rgba(255,140,20,0.16)');
      glow.addColorStop(1, 'rgba(255,120,0,0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, (tg.r + 32) * pulse, 0, Math.PI * 2); ctx.fill();

    if (isIgn) {
      // Metallic ignition coil pack core
      ctx.fillStyle = '#1e293b';
      rr(ctx, -tg.r * 0.72, -tg.r * 0.58, tg.r * 1.44, tg.r * 1.16, 12); ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#7dd3fc'; ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      for (const ox of [-18, 0, 18]) {
        ctx.beginPath(); ctx.arc(ox, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
      }
    } else if (isSnack) {
      // Cozy insulated foil snack pocket
      ctx.fillStyle = '#b45309';
      rr(ctx, -tg.r * 0.78, -tg.r * 0.58, tg.r * 1.56, tg.r * 1.16, 14); ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#fef08a'; ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.ellipse(0, 0, tg.r * 0.52, tg.r * 0.36, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.arc(-10, -4, 7, 0, Math.PI * 2); ctx.arc(9, 4, 6, 0, Math.PI * 2); ctx.fill();
    } else {
      // Golden dandelion insulation-wool nest
      const sc = tg.r / 58;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + Math.sin(this.t * 1.4 + i) * 0.03;
        ctx.fillStyle = i % 2 ? '#f2c14e' : '#c98a2c';
        ctx.beginPath(); ctx.arc(Math.cos(a) * 34 * sc, Math.sin(a) * 28 * sc, 21 * sc, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#4a2610';
      ctx.beginPath(); ctx.ellipse(0, 2, 28 * sc, 20 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, 0, tg.r - 4, tg.r - 11, 0, 0, Math.PI * 2); ctx.stroke();
    }

    comicText(ctx, tg.title, 0, tg.r + 17, 13.5, isIgn ? '#7dd3fc' : NEON_Y, INK, { lw: 4 });
    ctx.font = '800 10.5px ' + FONT_B; ctx.fillStyle = coverCnt === 0 ? '#4ade80' : '#fde68a'; ctx.textAlign = 'center';
    ctx.fillText(coverCnt === 0 ? 'ODKRYTO!' : 'Překrývá ho ještě ' + coverCnt + ' drátů', 0, tg.r + 32);
    ctx.restore();
  }

  _tracePts(ctx, pts, ox = 0, oy = 0) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x + ox, pts[0].y + oy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x + ox, pts[i].y + oy);
  }

  // CHUNKY, WIDE, BOLTED METAL MOUNTING BRACKET ("mohutná kovová přichycovací pacička se šroubkem")
  _drawMountingTab(ctx, x, y, ang, thick, free, isFalling) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    // 1) Heavy cast drop-shadow grounding the bolted bracket onto the engine block
    if (!isFalling) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      rr(ctx, -11, -10.5, 34, 21, 7);
      ctx.translate(2.5, 4);
      ctx.fill();
      ctx.restore();
    }

    // 2) Wide, beefy stamped metal mounting patka / foot ("mohutná pacička")
    const tabLen = 20, tabW = 16;
    const tg = ctx.createLinearGradient(0, -tabW / 2, 0, tabW / 2);
    if (free) {
      tg.addColorStop(0, '#f8fafc');
      tg.addColorStop(0.45, '#cbd5e1');
      tg.addColorStop(0.8, '#64748b');
      tg.addColorStop(1, '#334155');
    } else {
      tg.addColorStop(0, '#cbd5e1');
      tg.addColorStop(0.5, '#64748b');
      tg.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = tg;
    rr(ctx, -4, -tabW / 2, tabLen + 4, tabW, 6.5); ctx.fill();
    ctx.lineWidth = 2.0; ctx.strokeStyle = INK; ctx.stroke();

    // Inner stamped metal bevel highlight on the patka
    ctx.strokeStyle = free ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.1;
    rr(ctx, -1.5, -tabW / 2 + 2.2, tabLen - 1, tabW - 4.4, 4.5); ctx.stroke();

    // 3) Chunky washer + large Phillips screw head (+) bolted into the patka
    const sx = 9.8, sy = 0;
    if (!isFalling) {
      // Steel washer ring under the bolt head
      ctx.fillStyle = free ? '#e2e8f0' : '#94a3b8';
      ctx.beginPath(); ctx.arc(sx, sy, 6.8, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();

      // Raised chunky screw head (warm brass/gold when free, dark steel when blocked)
      const sg = ctx.createRadialGradient(sx - 1.8, sy - 1.8, 0.8, sx, sy, 5.6);
      if (free) {
        sg.addColorStop(0, '#fef9c3');
        sg.addColorStop(0.5, '#eab308');
        sg.addColorStop(1, '#713f12');
      } else {
        sg.addColorStop(0, '#e2e8f0');
        sg.addColorStop(0.55, '#64748b');
        sg.addColorStop(1, '#1e293b');
      }
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sx, sy, 5.4, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();

      // Crisp deep Phillips cross slot (+)
      ctx.strokeStyle = 'rgba(15,23,42,0.92)'; ctx.lineWidth = 1.85; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 3.0, sy); ctx.lineTo(sx + 3.0, sy);
      ctx.moveTo(sx, sy - 3.0); ctx.lineTo(sx, sy + 3.0);
      ctx.stroke();
    } else {
      // Empty bolt hole after the screw popped out!
      ctx.fillStyle = '#09090b';
      ctx.beginPath(); ctx.arc(sx, sy, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = '#64748b'; ctx.stroke();
    }

    // 4) Wide brushed steel U-strap / objímka clamping firmly over the slender wire (17-20 px wide!)
    const colH = Math.max(17.5, thick + 10.5), colW = 10;
    const cg = ctx.createLinearGradient(-colW, -colH / 2, -colW, colH / 2);
    if (free) {
      cg.addColorStop(0, '#f8fafc');
      cg.addColorStop(0.35, '#cbd5e1');
      cg.addColorStop(0.75, '#64748b');
      cg.addColorStop(1, '#334155');
    } else {
      cg.addColorStop(0, '#cbd5e1');
      cg.addColorStop(0.45, '#64748b');
      cg.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = cg;
    rr(ctx, -colW - 1, -colH / 2, colW, colH, 3.2); ctx.fill();
    ctx.lineWidth = 1.9; ctx.strokeStyle = INK; ctx.stroke();

    // Metallic specular ridge down the U-strap + 2 rivet dots on the flange ears
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-colW + 2.2, -colH / 2 + 2.5); ctx.lineTo(-colW + 2.2, colH / 2 - 2.5); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-colW * 0.5 - 1, -colH / 2 + 3.0, 1.4, 0, Math.PI * 2);
    ctx.arc(-colW * 0.5 - 1, colH / 2 - 3.0, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // 5) Crisp black rubber strain-relief boot hugging the slender wire right next to the U-strap
    ctx.fillStyle = '#18181b';
    rr(ctx, -colW - 8.5, -(thick + 2.5) / 2, 8, thick + 2.5, 1.8); ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();

    ctx.restore();
  }

  _drawCable(ctx, c, isFalling) {
    const free = !isFalling && this.isFree(c);
    const isBlockerFlash = !isFalling && this.highlightBlockers.has(c.id);
    const isJiggle = !isFalling && this.jiggleId === c.id;
    const isLiveActive = c.kind === 'live' && this.powerOn;
    const isAlarmActive = c.kind === 'alarm' && this.isAlarmHot();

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

    // 2) Subtle glow on FREE top wires or bright yellow flash on blocking upper wires
    if (isBlockerFlash) {
      ctx.strokeStyle = 'rgba(255,230,0,0.88)';
      ctx.lineWidth = c.thick + 11;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
    } else if (free && this.phase === 'play') {
      const p = 0.22 + 0.12 * Math.sin(this.t * 5 + c.layer);
      ctx.strokeStyle = isLiveActive ? 'rgba(255,65,85,' + (p + 0.16) + ')'
        : isAlarmActive ? 'rgba(232,121,249,' + (p + 0.16) + ')'
        : c.kind === 'relay_main' ? 'rgba(34,211,238,' + (p + 0.16) + ')'
        : 'rgba(255,230,120,' + p + ')';
      ctx.lineWidth = c.thick + 7;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
    }

    // 3) Fine comic dark outline
    ctx.strokeStyle = INK;
    ctx.lineWidth = c.thick + 2.6;
    this._tracePts(ctx, pts, jx, jy); ctx.stroke();

    // 4) Smooth glossy PVC slender colored wire body (6.5-9 px, preserved!)
    let bodyCol = c.color, darkCol = c.dark;
    if (c.kind === 'live' && !this.powerOn) { bodyCol = '#7f3a40'; darkCol = '#3f191d'; }
    if (c.kind === 'alarm' && !this.isAlarmHot()) { bodyCol = '#6b4c7a'; darkCol = '#362340'; }

    ctx.strokeStyle = darkCol;
    ctx.lineWidth = c.thick;
    this._tracePts(ctx, pts, jx, jy); ctx.stroke();

    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = c.thick * 0.78;
    this._tracePts(ctx, pts, jx - 0.5, jy - 0.7); ctx.stroke();

    ctx.strokeStyle = free ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = Math.max(1.2, c.thick * 0.22);
    this._tracePts(ctx, pts, jx - 1.0, jy - 1.4); ctx.stroke();

    // 5) Live 12V subtle crackling electric pulse along hot red wires
    if (isLiveActive && !isFalling) {
      ctx.strokeStyle = 'rgba(254,240,138,0.88)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4, 15]);
      ctx.lineDashOffset = -this.t * 72;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
      ctx.setLineDash([]);
    }

    // 6) Chunky, wide bolted metal mounting brackets ("mohutné pacičky se šroubkama") at BOTH ends!
    const p0 = pts[0], p1 = pts[1];
    const pN = pts[pts.length - 1], pPrev = pts[pts.length - 2];
    const angStart = Math.atan2(p0.y - p1.y, p0.x - p1.x);
    const angEnd = Math.atan2(pN.y - pPrev.y, pN.x - pPrev.x);
    this._drawMountingTab(ctx, p0.x + jx, p0.y + jy, angStart, c.thick, free, isFalling);
    this._drawMountingTab(ctx, pN.x + jx, pN.y + jy, angEnd, c.thick, free, isFalling);

    // 7) Compact readable badge sitting neatly on the cable curve
    if (!isFalling) {
      const bx = c.mx + jx, by = c.my + jy;
      const isBat = c.kind === 'power_main';
      const isRel = c.kind === 'relay_main';
      const isFake = c.kind === 'fake_fuse';
      const bw = isBat ? 60 : isRel ? 68 : isFake ? 54 : 34, bh = 18;
      ctx.fillStyle = free ? 'rgba(18,12,16,0.94)' : 'rgba(18,16,22,0.84)';
      rr(ctx, bx - bw / 2, by - bh / 2, bw, bh, 7); ctx.fill();
      ctx.lineWidth = free ? 1.9 : 1.3;
      ctx.strokeStyle = isLiveActive ? '#ff4d6d'
        : isAlarmActive ? '#e879f9'
        : isBat ? NEON_Y
        : isRel ? '#22d3ee'
        : isFake ? '#f59e0b'
        : free ? '#f2c14e' : '#64748b';
      ctx.stroke();

      ctx.font = '800 10px ' + FONT_B; ctx.textAlign = 'center';
      const lbl = isBat ? '🔌12V·' + c.cost + 'z'
        : isRel ? '📡RELÉ·' + c.cost + 'z'
        : isFake ? '🔌?·' + c.cost + 'z'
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
      const ww = 72, hh = ww * img.height / img.width;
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
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a + 1.2, 0, Math.PI * 2); ctx.fill();
      if (p.kind === 'bolt') {
        ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawHUD(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(14,10,16,0.92)';
    ctx.fillRect(0, 0, W, 72);
    ctx.strokeStyle = 'rgba(242,193,78,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 72); ctx.lineTo(W, 72); ctx.stroke();

    this.ui.back = { x: 10, y: 14, w: 42, h: 42 }; roundBtn(ctx, this.ui.back, 'back');
    this.ui.retry = { x: 58, y: 14, w: 42, h: 42 }; roundBtn(ctx, this.ui.retry, '');
    ctx.strokeStyle = NEON_Y; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(79, 35, 9.5, 0.4, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(86, 25); ctx.lineTo(90, 31); ctx.lineTo(83, 32); ctx.stroke();
    this.ui.info = { x: 106, y: 14, w: 42, h: 42 }; roundBtn(ctx, this.ui.info, '');
    comicText(ctx, 'i', 127, 36, 23, NEON_Y, INK, { lw: 3 });

    const rem = this.teethLeft();
    const dual = this.stage.dualCircuit;
    const tW = dual ? 160 : 182;
    ctx.fillStyle = rem <= 2 ? 'rgba(90,14,26,0.95)' : 'rgba(28,20,24,0.95)';
    rr(ctx, 154, 14, tW, 44, 13); ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = rem <= 2 ? '#ff4d6d' : '#f2c14e'; ctx.stroke();
    ctx.save(); ctx.translate(174, 36); tooth(ctx, 0, 0, 0.85); ctx.restore();
    comicText(ctx, rem + '/' + this.teeth.budget, dual ? 218 : 224, 35, 20, rem <= 2 ? '#ff6b81' : '#fff', INK, { lw: 4 });
    ctx.font = '800 10px ' + FONT_B; ctx.fillStyle = '#f2c14e'; ctx.textAlign = 'center';
    ctx.fillText('★3 ≤ ' + this.teeth.par + 'z', dual ? 284 : 298, 40);

    if (!dual) {
      ctx.fillStyle = this.powerOn ? 'rgba(96,16,28,0.95)' : 'rgba(16,66,38,0.95)';
      rr(ctx, 344, 14, 132, 44, 13); ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = this.powerOn ? '#ef4444' : '#4ade80'; ctx.stroke();
      ctx.font = '800 12px ' + FONT_B; ctx.fillStyle = this.powerOn ? '#fecaca' : '#bbf7d0'; ctx.textAlign = 'center';
      ctx.fillText(this.powerOn ? '⚡ 12V ZAP' : '✓ 12V VYP', 410, 41);
    } else {
      // Two crisp independent circuit indicators: 12V + RELÉ
      ctx.fillStyle = this.powerOn ? 'rgba(96,16,28,0.95)' : 'rgba(16,66,38,0.95)';
      rr(ctx, 320, 14, 74, 44, 11); ctx.fill();
      ctx.lineWidth = 2.0; ctx.strokeStyle = this.powerOn ? '#ef4444' : '#4ade80'; ctx.stroke();
      ctx.font = '800 11px ' + FONT_B; ctx.fillStyle = this.powerOn ? '#fecaca' : '#bbf7d0'; ctx.textAlign = 'center';
      ctx.fillText(this.powerOn ? '⚡12V' : '✓12V', 357, 40);

      ctx.fillStyle = this.relayOn ? 'rgba(82,16,96,0.95)' : 'rgba(16,66,38,0.95)';
      rr(ctx, 399, 14, 79, 44, 11); ctx.fill();
      ctx.lineWidth = 2.0; ctx.strokeStyle = this.relayOn ? '#e879f9' : '#4ade80'; ctx.stroke();
      ctx.font = '800 11px ' + FONT_B; ctx.fillStyle = this.relayOn ? '#f5d0fe' : '#bbf7d0'; ctx.textAlign = 'center';
      ctx.fillText(this.relayOn ? '📡RELÉ' : '✓RELÉ', 438.5, 40);
    }

    this.ui.mute = { x: W - 54, y: 14, w: 42, h: 42 }; roundBtn(ctx, this.ui.mute, 'sound', !this.G.save.muted);
    ctx.restore();
  }

  _drawStageBar(ctx) {
    ctx.save();
    this.ui.stageTabs = [];
    const bw = 152, bh = 30, gap = 10;
    const totalW = STAGES.length * bw + (STAGES.length - 1) * gap;
    const x0 = (W - totalW) / 2;
    const y0 = 81;
    for (let i = 0; i < STAGES.length; i++) {
      const st = STAGES[i];
      const active = i === this.stageIdx;
      const r = { x: x0 + i * (bw + gap), y: y0, w: bw, h: bh };
      this.ui.stageTabs.push(r);
      ctx.fillStyle = active ? 'rgba(242,193,78,0.96)' : 'rgba(20,16,26,0.88)';
      rr(ctx, r.x, r.y, r.w, r.h, 11); ctx.fill();
      ctx.lineWidth = active ? 2.2 : 1.5;
      ctx.strokeStyle = active ? INK : 'rgba(242,193,78,0.42)';
      ctx.stroke();
      ctx.font = '800 11.5px ' + FONT_B;
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? INK : '#e2e8f0';
      ctx.fillText(st.shortName + ' · ' + st.title, r.x + r.w / 2, r.y + 19);
    }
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
    ctx.fillStyle = 'rgba(6,4,10,0.82)'; ctx.fillRect(0, 0, W, H);
    const px = 28, py = 132, pw = W - 56, ph = 648;
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    comicText(ctx, 'VRSTVENÉ KABELY', W / 2, py + 42, 31, NEON_Y, INK, { shadow: NEON_M, lw: 6 });

    const items = [
      ['📦 Odkousávej shora dolů', 'Drát pod jiným drátem nepovolí. Sleduj stíny a uvolňuj vrstvy postupně.'],
      ['🔌 12V baterka (žlutej kabel)', 'Vypíná červený dráty pod proudem (⚡). V Dílu 1 vypne i alarm.'],
      ['📡 RELÉ (tyrkysovej kabel · Díl 2 a 3)', 'Nezávislej spínač! Vypíná jen fialovej autoalarm (🔔), červenej proud nechá zapnutej.'],
      ['🔌? Falešná pojistka (Díl 3)', 'Vypadá lákavě, ale nic nevypne a jen ti sežere 2 zuby!'],
      ['🦷 Těsnej rozpočet ZUBŮ', 'Návnadový okrajový dráty nech ležet, jinak nedojdeš na 3★!'],
    ];
    let y = py + 88;
    for (const [hdr, desc] of items) {
      ctx.font = '800 14.5px ' + FONT_B; ctx.fillStyle = '#5c1824'; ctx.textAlign = 'left';
      ctx.fillText(hdr, px + 22, y);
      ctx.font = '700 13px ' + FONT_B; ctx.fillStyle = '#1e140e';
      const ls = wrap(ctx, desc, pw - 44);
      ls.forEach((l, i) => ctx.fillText(l, px + 22, y + 18 + i * 16.5));
      y += 26 + ls.length * 16.5 + 9;
    }

    this.ui.legendGo = { x: px + 44, y: py + ph - 74, w: pw - 88, h: 54 };
    button(ctx, this.ui.legendGo, 'JDU ODKOUSÁVAT!', { size: 24, pulse: true });
    ctx.restore();
  }

  _drawEndModal(ctx) {
    const won = this.phase === 'won';
    const stars = won ? this._computeStars() : 0;
    const hasNext = won && this.stageIdx < STAGES.length - 1;
    ctx.save();
    ctx.fillStyle = 'rgba(6,2,12,0.74)'; ctx.fillRect(0, 0, W, H);
    const px = 36, py = 236, pw = W - 72, ph = won ? (hasNext ? 468 : 418) : 368;
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();

    comicText(ctx, won ? this.stage.winTitle : 'PRŮŠVIH V MOTORU!', W / 2, py + 44, 31, won ? NEON_Y : '#ff4d6d', INK, { shadow: won ? NEON_M : '#000', lw: 7 });

    if (won) {
      for (let i = 0; i < 3; i++) star(ctx, W / 2 - 64 + i * 64, py + 102, 24, i < stars);
    }

    const failMsg = {
      shock: 'Au! Nejdřív zhasni tu 12V baterku, než budeš chroupat červený dráty!',
      alarm: this.stage.dualCircuit
        ? 'TÚ-TÚ-TÚ! Na autoalarm 12V nestačí, nejdřív musíš odpojit tyrkysový RELÉ!'
        : 'TÚ-TÚ-TÚ! Přeštípl jsi živej autoalarm a domácí už běží s koštětem!',
      teeth: 'Došly zuby! Zbytečný dráty ti vyžraly rozpočet dřív, než jsi odkryl cíl.',
    }[this.failCause] || 'Tenhle pokus nevyšel.';

    const winMsg = stars === 3
      ? 'Čistá práce bez jedinýho zbytečnýho kousnutí! Domácí zítra fakt nikam nejede.'
      : 'Cíl je tvůj! Pár zubů padlo na zbytečný dráty, ale Pepa už spokojeně chrápe.';

    ctx.font = '800 15px ' + FONT_B; ctx.fillStyle = '#1e140e'; ctx.textAlign = 'center';
    wrap(ctx, '„' + (won ? winMsg : failMsg) + '“', pw - 44).forEach((l, i) => ctx.fillText(l, W / 2, py + (won ? 162 : 108) + i * 21));

    if (won) {
      ctx.font = '700 13.5px ' + FONT_B; ctx.fillStyle = '#5c1824';
      ctx.fillText(this.stage.shortName + ' · Spotřeba zubů: ' + this.teeth.used + ' / ' + this.teeth.budget + ' · Limit na 3★: ' + this.teeth.par, W / 2, py + 236);
    }

    let yb = py + ph - (hasNext ? 186 : 128);
    this.ui.endNext = null;
    if (hasNext) {
      this.ui.endNext = { x: px + 28, y: yb, w: pw - 56, h: 52 };
      button(ctx, this.ui.endNext, 'DALŠÍ DÍL →', { size: 23, pulse: true });
      yb += 62;
    }
    this.ui.endRetry = { x: px + 28, y: yb, w: pw - 56, h: 50 };
    button(ctx, this.ui.endRetry, won ? 'HRÁT ZNOVA' : 'ZKUSIT ZNOVA', { size: 22, pulse: !won, alt: hasNext });
    this.ui.endMenu = { x: W / 2 - 90, y: yb + 60, w: 180, h: 44 };
    button(ctx, this.ui.endMenu, t('ui.menu'), { size: 20, alt: true });
    ctx.restore();
  }

  snapshot() {
    return {
      stage: this.stageIdx + 1,
      stageTitle: this.stage.title,
      stagesCount: STAGES.length,
      dualCircuit: this.stage.dualCircuit,
      phase: this.phase,
      failCause: this.failCause,
      powerOn: this.powerOn,
      relayOn: this.relayOn,
      alarmHot: this.isAlarmHot(),
      chewedCount: this.chewedCount,
      teeth: { ...this.teeth, left: this.teethLeft() },
      stars: this.phase === 'won' ? this._computeStars() : 0,
      nestCoverCount: this.nestCoverCables().length,
      targets: this.targets.map((tg) => ({
        id: tg.id,
        title: tg.title,
        coverCount: this.targetCoverCables(tg).length,
      })),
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
