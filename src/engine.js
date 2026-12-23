// Vrstvené odkousávání kabelů v motoru · Mohutné pacičky + 3 stupňované hlavolamy (Rozehřátí -> Přepínač -> Gordickej uzel)
import { W, H } from './const.js?v=20261223a';
import { t } from './i18n.js?v=20261223a';
import { FONT_T, FONT_B, INK, PAPER, NEON_Y, NEON_M, rr, wrap, hit, comicText, button, roundBtn, grimeRR, star, tooth } from './ui.js?v=20261223a';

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

function segIntersectPoint(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
  const denom = (ax1 - ax2) * (by1 - by2) - (ay1 - ay2) * (bx1 - bx2);
  if (Math.abs(denom) < 1e-6) return { x: (ax1 + ax2 + bx1 + bx2) * 0.25, y: (ay1 + ay2 + by1 + by2) * 0.25 };
  const tVal = ((ax1 - bx1) * (by1 - by2) - (ay1 - by1) * (bx1 - bx2)) / denom;
  return { x: ax1 + tVal * (ax2 - ax1), y: ay1 + tVal * (ay2 - ay1) };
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

// Find approximate crossing point between two polylines if they cross/overlap
function polylineCrossingPoint(ptsA, ptsB, thresh) {
  let bestD = 1e9, bestPt = null;
  for (let i = 0; i < ptsA.length - 1; i++) {
    const a1 = ptsA[i], a2 = ptsA[i + 1];
    for (let j = 0; j < ptsB.length - 1; j++) {
      const b1 = ptsB[j], b2 = ptsB[j + 1];
      if (segsIntersectXY(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y, b2.x, b2.y)) {
        return segIntersectPoint(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y, b2.x, b2.y);
      }
      const d = segSegDistXY(a1.x, a1.y, a2.x, a2.y, b1.x, b1.y, b2.x, b2.y);
      if (d < bestD) {
        bestD = d;
        bestPt = { x: (a1.x + a2.x + b1.x + b2.x) * 0.25, y: (a1.y + a2.y + b1.y + b2.y) * 0.25 };
      }
    }
  }
  return bestD <= thresh ? bestPt : null;
}

function boxDistToPoint(bx, by, hw, hh, px, py) {
  const dx = Math.max(0, Math.abs(px - bx) - hw);
  const dy = Math.max(0, Math.abs(py - by) - hh);
  return Math.hypot(dx, dy);
}

// =========================================================================
// 3 STAGES:
// - DÍL 1 (classic, relaxed opener, 14 wires, 5 layers, 12V battery)
// - DÍL 2 (toggle, hard 20-wire 7-layer dense knot, 🔀 PŘEPÍNAČ swaps red vs alarm!)
// - DÍL 3 (gordian, adult 22-wire 8-layer 2-target Gordian knot, 🔀 PŘEPÍNAČ + ⏱ 4-turn capacitor!)
// =========================================================================
const STAGES = [
  {
    num: 1,
    shortName: 'DÍL 1',
    title: 'Zlatý pelíšek',
    mode: 'classic',
    budget: 12,
    par: 10,
    introQuip: 'Rozcvička na pohodu! Odkousávej dráty shora dolů, odpoj 12V baterku a odkryj zlatej pelíšek.',
    winTitle: 'PELÍŠEK JE VOLNEJ!',
    winQuip: 'Rozcvička v kapse! Teď přitvrdíme, v dalším dílu už to bude pořádnej uzel.',
    targets: [
      { id: 'nest', kind: 'nest', title: '★ ZLATÝ PELÍŠEK ★', x: 270, y: 525, r: 58 },
    ],
    defs: [
      { id: 'hose_mid_1', layer: 1, kind: 'hose', cost: 1, thick: 7, bend: -8, seed: 1, x1: 270, y1: 375, x2: 270, y2: 675, color: '#2fa866', dark: '#14532d' },
      { id: 'live_goal_2', layer: 1, kind: 'live', cost: 1, thick: 6.5, bend: 10, seed: 2, x1: 145, y1: 635, x2: 395, y2: 415, color: '#e11d48', dark: '#7f1d1d' },
      { id: 'bat_main', layer: 2, kind: 'power_main', cost: 1, thick: 7.5, bend: 8, seed: 3, x1: 95, y1: 290, x2: 360, y2: 290, color: '#eab308', dark: '#713f12' },
      { id: 'decoy_low', layer: 2, kind: 'hose', cost: 2, thick: 8.5, bend: -9, seed: 4, x1: 82, y1: 645, x2: 175, y2: 785, color: '#4d7c66', dark: '#1f3a2e' },
      { id: 'bundle_bat_L', layer: 3, kind: 'bundle', cost: 1, thick: 6.5, bend: -7, seed: 5, x1: 160, y1: 190, x2: 160, y2: 395, color: '#2563eb', dark: '#1e3a8a' },
      { id: 'hose_bat_R', layer: 3, kind: 'hose', cost: 1, thick: 6.5, bend: 8, seed: 6, x1: 300, y1: 195, x2: 345, y2: 435, color: '#0d9488', dark: '#134e4a' },
      { id: 'hose_mid_2', layer: 3, kind: 'hose', cost: 1, thick: 7, bend: -8, seed: 7, x1: 112, y1: 445, x2: 428, y2: 445, color: '#16a34a', dark: '#052e16' },
      { id: 'live_goal_1', layer: 3, kind: 'live', cost: 1, thick: 6.5, bend: 9, seed: 8, x1: 102, y1: 508, x2: 438, y2: 522, color: '#dc2626', dark: '#7f1d1d' },
      { id: 'decoy_right', layer: 3, kind: 'bundle', cost: 2, thick: 8.5, bend: -7, seed: 9, x1: 456, y1: 305, x2: 468, y2: 695, color: '#ea580c', dark: '#7c2d12' },
      { id: 'hose_top_bat', layer: 4, kind: 'hose', cost: 1, thick: 7, bend: -7, seed: 10, x1: 98, y1: 225, x2: 372, y2: 225, color: '#0284c7', dark: '#0c4a6e' },
      { id: 'alarm_top', layer: 4, kind: 'alarm', cost: 1, thick: 6.5, bend: 8, seed: 11, x1: 120, y1: 605, x2: 422, y2: 605, color: '#a21caf', dark: '#4a044e' },
      { id: 'decoy_top_1', layer: 4, kind: 'bundle', cost: 2, thick: 9, bend: -7, seed: 12, x1: 98, y1: 748, x2: 442, y2: 748, color: '#ca8a04', dark: '#713f12' },
      { id: 'hose_crown', layer: 5, kind: 'hose', cost: 1, thick: 6.5, bend: -8, seed: 13, x1: 188, y1: 398, x2: 238, y2: 538, color: '#65a30d', dark: '#365314' },
      { id: 'decoy_top_2', layer: 5, kind: 'hose', cost: 2, thick: 8.5, bend: 9, seed: 14, x1: 398, y1: 170, x2: 468, y2: 342, color: '#475569', dark: '#0f172a' },
    ],
  },
  {
    num: 2,
    shortName: 'DÍL 2',
    title: 'Přepínač okruhů',
    mode: 'toggle',
    budget: 18,
    par: 17,
    introQuip: 'Teď zostra! Alarm je teď VYP, červený dráty ZAP. Až kousneš do 🔀 PŘEPÍNAČE, okruhy se PROHODÍ!',
    winTitle: 'PŘEPÍNAČ POKOŘEN!',
    winQuip: 'Čistá strategie! Všechny fialový dráty pryč dřív, než jsi přehodil výhybku!',
    targets: [
      { id: 'snack', kind: 'snack', title: '★ KAPSA SE SVAČINOU ★', x: 270, y: 500, r: 52 },
    ],
    defs: [
      // L1: Bottom-most pinning Snack Pocket (2 red live + 1 green hose)
      { id: 's2_live_1',  layer: 1, kind: 'live',   cost: 1, thick: 6.5, bend: 8,  seed: 101, x1: 118, y1: 608, x2: 418, y2: 392, color: '#e11d48', dark: '#7f1d1d' },
      { id: 's2_live_2',  layer: 1, kind: 'live',   cost: 1, thick: 6.5, bend: -7, seed: 104, x1: 96,  y1: 500, x2: 444, y2: 500, color: '#dc2626', dark: '#7f1d1d' },
      { id: 's2_hose_b',  layer: 1, kind: 'hose',   cost: 1, thick: 7,   bend: 7,  seed: 103, x1: 270, y1: 350, x2: 270, y2: 650, color: '#2fa866', dark: '#14532d' },
      // L2: Deep purple alarm wires pinning live_1 & live_2 + internal 2z trap
      { id: 's2_alarm_1', layer: 2, kind: 'alarm',  cost: 1, thick: 6.5, bend: -9, seed: 102, x1: 122, y1: 396, x2: 422, y2: 602, color: '#a21caf', dark: '#4a044e' },
      { id: 's2_alarm_2', layer: 2, kind: 'alarm',  cost: 1, thick: 6.5, bend: 7,  seed: 105, x1: 215, y1: 348, x2: 325, y2: 635, color: '#c026d3', dark: '#4a044e' },
      { id: 's2_trap_1',  layer: 2, kind: 'bundle', cost: 2, thick: 8.5, bend: -8, seed: 106, x1: 95,  y1: 695, x2: 375, y2: 745, color: '#ea580c', dark: '#7c2d12' },
      // L3: Circuit Toggle INSIDE the knot + cross-wires pinning alarm_1 & alarm_2
      { id: 's2_toggle',  layer: 3, kind: 'toggle', cost: 1, thick: 7.5, bend: 6,  seed: 107, x1: 108, y1: 265, x2: 428, y2: 265, color: '#06b6d4', dark: '#164e63' },
      { id: 's2_pin_a1',  layer: 3, kind: 'hose',   cost: 1, thick: 6.5, bend: -6, seed: 108, x1: 146, y1: 220, x2: 215, y2: 645, color: '#0d9488', dark: '#134e4a' },
      { id: 's2_pin_a2',  layer: 3, kind: 'bundle', cost: 1, thick: 6.5, bend: 7,  seed: 109, x1: 386, y1: 225, x2: 322, y2: 642, color: '#2563eb', dark: '#1e3a8a' },
      // L4: Mid-knot weave (3rd purple alarm + horizontal hose + 2z trap)
      { id: 's2_alarm_3', layer: 4, kind: 'alarm',  cost: 1, thick: 6.5, bend: -7, seed: 110, x1: 104, y1: 572, x2: 436, y2: 572, color: '#a855f7', dark: '#3b0764' },
      { id: 's2_mid_h',   layer: 4, kind: 'hose',   cost: 1, thick: 7,   bend: 6,  seed: 111, x1: 98,  y1: 424, x2: 442, y2: 424, color: '#16a34a', dark: '#052e16' },
      { id: 's2_trap_2',  layer: 4, kind: 'bundle', cost: 2, thick: 8.5, bend: -7, seed: 112, x1: 122, y1: 768, x2: 446, y2: 675, color: '#ca8a04', dark: '#713f12' },
      // L5: Heavy upper weave
      { id: 's2_up_L',    layer: 5, kind: 'bundle', cost: 1, thick: 6.5, bend: 7,  seed: 113, x1: 174, y1: 175, x2: 144, y2: 615, color: '#3b82f6', dark: '#1e3a8a' },
      { id: 's2_up_R',    layer: 5, kind: 'hose',   cost: 1, thick: 6.5, bend: -7, seed: 114, x1: 368, y1: 180, x2: 396, y2: 625, color: '#10b981', dark: '#064e3b' },
      { id: 's2_up_diag', layer: 5, kind: 'hose',   cost: 1, thick: 6.5, bend: 8,  seed: 115, x1: 120, y1: 252, x2: 424, y2: 465, color: '#0284c7', dark: '#0c4a6e' },
      { id: 's2_trap_3',  layer: 5, kind: 'hose',   cost: 2, thick: 8.5, bend: 6,  seed: 116, x1: 100, y1: 190, x2: 442, y2: 205, color: '#475569', dark: '#0f172a' },
      // L6: Upper locking struts
      { id: 's2_lock_1',  layer: 6, kind: 'hose',   cost: 1, thick: 6.5, bend: -6, seed: 117, x1: 104, y1: 356, x2: 438, y2: 356, color: '#65a30d', dark: '#365314' },
      { id: 's2_lock_2',  layer: 6, kind: 'bundle', cost: 1, thick: 6.5, bend: 6,  seed: 118, x1: 250, y1: 172, x2: 295, y2: 622, color: '#0ea5e9', dark: '#0c4a6e' },
      // L7: Top-most crown wires (FREE at start!)
      { id: 's2_crown_1', layer: 7, kind: 'hose',   cost: 1, thick: 6.5, bend: -7, seed: 119, x1: 132, y1: 205, x2: 405, y2: 538, color: '#84cc16', dark: '#365314' },
      { id: 's2_crown_2', layer: 7, kind: 'hose',   cost: 1, thick: 6.5, bend: 7,  seed: 120, x1: 412, y1: 220, x2: 128, y2: 525, color: '#14b8a6', dark: '#134e4a' },
    ],
  },
  {
    num: 3,
    shortName: 'DÍL 3',
    title: 'Gordickej uzel',
    mode: 'gordian',
    budget: 21,
    par: 20,
    introQuip: 'Gordickej uzel! 🔀 PŘEPÍNAČ prohodí okruhy a ⏱12V KONDENZÁTOR zhasne úplně VŠECHNO, ale jen na 4 kousnutí!',
    winTitle: 'GORDICKEJ UZEL ROZSEKNUT!',
    winQuip: 'Oba cíle holý na chirurgickej rozpočet! Tady už ani automechanik nepomůže!',
    targets: [
      { id: 'nest', kind: 'nest', title: '★ ZLATÝ PELÍŠEK ★', x: 222, y: 388, r: 46 },
      { id: 'ign', kind: 'ignition', title: '★ ZAPALOVÁNÍ ★', x: 320, y: 625, r: 46 },
    ],
    defs: [
      // L1: Bottom-most pinning BOTH targets (alarm_B sits UNDER live_B -> forces capacitor climax!) + internal 6-cross trap
      { id: 's3_alarm_B', layer: 1, kind: 'alarm',  cost: 1, thick: 6.5, bend: -8, seed: 201, x1: 165, y1: 695, x2: 415, y2: 560, color: '#a21caf', dark: '#4a044e' },
      { id: 's3_live_A',  layer: 1, kind: 'live',   cost: 1, thick: 6.5, bend: 8,  seed: 202, x1: 102, y1: 452, x2: 368, y2: 318, color: '#e11d48', dark: '#7f1d1d' },
      { id: 's3_alarm_C', layer: 1, kind: 'alarm',  cost: 1, thick: 6.5, bend: 7,  seed: 203, x1: 185, y1: 310, x2: 355, y2: 710, color: '#c026d3', dark: '#4a044e' },
      { id: 's3_trap_2',  layer: 1, kind: 'bundle', cost: 2, thick: 8.5, bend: -7, seed: 216, x1: 382, y1: 440, x2: 448, y2: 762, color: '#ea580c', dark: '#7c2d12' },
      // L2: Live red wire over alarm_B + 4-turn 12V Capacitor buried deep
      { id: 's3_live_B',  layer: 2, kind: 'live',     cost: 1, thick: 6.5, bend: 7,  seed: 204, x1: 170, y1: 622, x2: 418, y2: 622, color: '#dc2626', dark: '#7f1d1d' },
      { id: 's3_cap',     layer: 2, kind: 'cap_main', cost: 1, thick: 7.5, bend: -6, seed: 205, x1: 92,  y1: 728, x2: 345, y2: 728, color: '#eab308', dark: '#713f12' },
      { id: 's3_hose_m1', layer: 2, kind: 'hose',     cost: 1, thick: 7,   bend: -7, seed: 206, x1: 225, y1: 245, x2: 225, y2: 555, color: '#2fa866', dark: '#14532d' },
      // L3: Circuit Toggle + purple alarm over Target A + fake fuse decoy
      { id: 's3_toggle',  layer: 3, kind: 'toggle',    cost: 1, thick: 7.5, bend: 6,  seed: 207, x1: 180, y1: 235, x2: 432, y2: 235, color: '#06b6d4', dark: '#164e63' },
      { id: 's3_alarm_A', layer: 3, kind: 'alarm',     cost: 1, thick: 6.5, bend: -6, seed: 208, x1: 96,  y1: 388, x2: 382, y2: 388, color: '#a855f7', dark: '#3b0764' },
      { id: 's3_trap_1',  layer: 3, kind: 'fake_fuse', cost: 2, thick: 8.5, bend: 7,  seed: 209, x1: 88,  y1: 205, x2: 205, y2: 305, color: '#d97706', dark: '#78350f' },
      // L4: Structural pins
      { id: 's3_pin_cL',  layer: 4, kind: 'bundle', cost: 1, thick: 6.5, bend: -6, seed: 210, x1: 148, y1: 540, x2: 148, y2: 795, color: '#2563eb', dark: '#1e3a8a' },
      { id: 's3_pin_cR',  layer: 4, kind: 'hose',   cost: 1, thick: 6.5, bend: 6,  seed: 211, x1: 278, y1: 530, x2: 278, y2: 795, color: '#16a34a', dark: '#052e16' },
      { id: 's3_pin_tL',  layer: 4, kind: 'bundle', cost: 1, thick: 6.5, bend: -6, seed: 212, x1: 288, y1: 162, x2: 288, y2: 460, color: '#3b82f6', dark: '#1e3a8a' },
      { id: 's3_pin_tR',  layer: 4, kind: 'hose',   cost: 1, thick: 6.5, bend: 6,  seed: 213, x1: 402, y1: 168, x2: 402, y2: 525, color: '#0d9488', dark: '#134e4a' },
      // L5: Central horizontal web
      { id: 's3_mid_h',   layer: 5, kind: 'hose',   cost: 1, thick: 7,   bend: -7, seed: 214, x1: 98,  y1: 505, x2: 422, y2: 505, color: '#10b981', dark: '#064e3b' },
      { id: 's3_top_h',   layer: 5, kind: 'hose',   cost: 1, thick: 7,   bend: 6,  seed: 215, x1: 195, y1: 185, x2: 432, y2: 185, color: '#0284c7', dark: '#0c4a6e' },
      // L6: Cross-locking struts
      { id: 's3_lock_A',  layer: 6, kind: 'hose',   cost: 1, thick: 6.5, bend: 7,  seed: 217, x1: 112, y1: 325, x2: 398, y2: 462, color: '#65a30d', dark: '#365314' },
      { id: 's3_lock_B',  layer: 6, kind: 'bundle', cost: 1, thick: 6.5, bend: -7, seed: 218, x1: 108, y1: 668, x2: 416, y2: 545, color: '#0ea5e9', dark: '#0c4a6e' },
      // L7: Upper vertical weave
      { id: 's3_up_1',    layer: 7, kind: 'hose',   cost: 1, thick: 6.5, bend: 6,  seed: 219, x1: 165, y1: 270, x2: 165, y2: 590, color: '#84cc16', dark: '#365314' },
      { id: 's3_up_2',    layer: 7, kind: 'hose',   cost: 1, thick: 6.5, bend: -6, seed: 220, x1: 356, y1: 350, x2: 356, y2: 725, color: '#475569', dark: '#0f172a' },
      // L8: Top-most crown cables (FREE at start!)
      { id: 's3_crown_1', layer: 8, kind: 'hose',   cost: 1, thick: 6.5, bend: 8,  seed: 221, x1: 120, y1: 295, x2: 412, y2: 655, color: '#14b8a6', dark: '#134e4a' },
      { id: 's3_crown_2', layer: 8, kind: 'hose',   cost: 1, thick: 6.5, bend: -8, seed: 222, x1: 414, y1: 290, x2: 122, y2: 660, color: '#22c55e', dark: '#14532d' },
    ],
  },
  {
    num: 4,
    shortName: 'DÍL 4',
    title: 'Řídicí jednotka',
    tabTitle: 'Řídicí jedn.',
    mode: 'gordian',
    budget: 22,
    par: 20,
    introQuip: 'Finální svazek pod kapotou! 9 vrstev drátů, tři slepý pasti a ⏱12V KONDENZÁTOR jen na 4 kousnutí. Tady se ukáže, kdo má mozek!',
    winTitle: 'ŘÍDICÍ JEDNOTKA KO!',
    winQuip: 'Komplet mrtvá elektronika! Tohle už nerozchodí ani odtahovka, zlato!',
    targets: [
      { id: 'nest', kind: 'nest', title: '★ ZLATÝ PELÍŠEK ★', x: 186, y: 372, r: 44 },
      { id: 'ign', kind: 'ignition', title: '★ ŘÍDICÍ JEDNOTKA ★', x: 350, y: 632, r: 44 },
    ],
    defs: [
      // L1: Deepest locks on both targets (opposite polarities!)
      { id: 's4_alarm_T1',  layer: 1, kind: 'alarm',     cost: 1, thick: 6.5, bend: -7, seed: 301, x1: 88,  y1: 420, x2: 315, y2: 318, color: '#a21caf', dark: '#4a044e' },
      { id: 's4_live_T2',   layer: 1, kind: 'live',      cost: 1, thick: 6.5, bend: 8,  seed: 302, x1: 215, y1: 695, x2: 452, y2: 565, color: '#e11d48', dark: '#7f1d1d' },
      { id: 's4_hose_diag', layer: 1, kind: 'hose',      cost: 1, thick: 7,   bend: -6, seed: 303, x1: 155, y1: 315, x2: 382, y2: 695, color: '#2fa866', dark: '#14532d' },
      { id: 's4_trap_bot',  layer: 1, kind: 'bundle',    cost: 2, thick: 9,   bend: 6,  seed: 304, x1: 82,  y1: 775, x2: 268, y2: 792, color: '#ea580c', dark: '#7c2d12' },
      // L2: Cross-polarity locks + buried 4-turn 12V Capacitor
      { id: 's4_live_T1',   layer: 2, kind: 'live',      cost: 1, thick: 6.5, bend: 7,  seed: 305, x1: 86,  y1: 365, x2: 342, y2: 388, color: '#dc2626', dark: '#7f1d1d' },
      { id: 's4_alarm_T2',  layer: 2, kind: 'alarm',     cost: 1, thick: 6.5, bend: -7, seed: 306, x1: 205, y1: 628, x2: 452, y2: 635, color: '#c026d3', dark: '#4a044e' },
      { id: 's4_cap',       layer: 2, kind: 'cap_main',  cost: 1, thick: 7.5, bend: -6, seed: 307, x1: 88,  y1: 698, x2: 278, y2: 722, color: '#eab308', dark: '#713f12' },
      // L3: Circuit Toggle + mid alarm + fake fuse decoy
      { id: 's4_toggle',    layer: 3, kind: 'toggle',    cost: 1, thick: 7.5, bend: 6,  seed: 308, x1: 225, y1: 215, x2: 448, y2: 230, color: '#06b6d4', dark: '#164e63' },
      { id: 's4_alarm_M',   layer: 3, kind: 'alarm',     cost: 1, thick: 6.5, bend: -6, seed: 309, x1: 110, y1: 495, x2: 432, y2: 505, color: '#a855f7', dark: '#3b0764' },
      { id: 's4_trap_f1',   layer: 3, kind: 'fake_fuse', cost: 2, thick: 8.5, bend: 7,  seed: 310, x1: 422, y1: 305, x2: 468, y2: 495, color: '#d97706', dark: '#78350f' },
      // L4: Vertical structural pins
      { id: 's4_v_L1',      layer: 4, kind: 'bundle',    cost: 1, thick: 6.5, bend: -6, seed: 311, x1: 142, y1: 268, x2: 142, y2: 745, color: '#2563eb', dark: '#1e3a8a' },
      { id: 's4_v_C',       layer: 4, kind: 'hose',      cost: 1, thick: 6.5, bend: 6,  seed: 312, x1: 262, y1: 185, x2: 248, y2: 748, color: '#16a34a', dark: '#052e16' },
      { id: 's4_v_R1',      layer: 4, kind: 'bundle',    cost: 1, thick: 6.5, bend: -6, seed: 313, x1: 378, y1: 185, x2: 378, y2: 715, color: '#3b82f6', dark: '#1e3a8a' },
      // L5: Upper alarm + horizontal rail + top trap
      { id: 's4_alarm_U',   layer: 5, kind: 'alarm',     cost: 1, thick: 6.5, bend: 6,  seed: 314, x1: 95,  y1: 282, x2: 425, y2: 295, color: '#9333ea', dark: '#3b0764' },
      { id: 's4_h_mid',     layer: 5, kind: 'hose',      cost: 1, thick: 7,   bend: -7, seed: 315, x1: 96,  y1: 562, x2: 438, y2: 552, color: '#10b981', dark: '#064e3b' },
      { id: 's4_trap_top',  layer: 5, kind: 'bundle',    cost: 2, thick: 8.5, bend: 6,  seed: 316, x1: 86,  y1: 176, x2: 225, y2: 192, color: '#ca8a04', dark: '#713f12' },
      // L6: Diagonal locking struts
      { id: 's4_diag_A',    layer: 6, kind: 'hose',      cost: 1, thick: 6.5, bend: 7,  seed: 317, x1: 105, y1: 332, x2: 418, y2: 462, color: '#65a30d', dark: '#365314' },
      { id: 's4_diag_B',    layer: 6, kind: 'bundle',    cost: 1, thick: 6.5, bend: -7, seed: 318, x1: 108, y1: 658, x2: 418, y2: 440, color: '#0ea5e9', dark: '#0c4a6e' },
      // L7: Upper clamp bars
      { id: 's4_bar_top',   layer: 7, kind: 'hose',      cost: 1, thick: 7,   bend: -6, seed: 319, x1: 185, y1: 178, x2: 445, y2: 345, color: '#0284c7', dark: '#0c4a6e' },
      { id: 's4_bar_bot',   layer: 7, kind: 'hose',      cost: 1, thick: 7,   bend: 6,  seed: 320, x1: 102, y1: 610, x2: 432, y2: 678, color: '#0d9488', dark: '#134e4a' },
      // L8: Upper weave
      { id: 's4_up_1',      layer: 8, kind: 'hose',      cost: 1, thick: 6.5, bend: 6,  seed: 321, x1: 198, y1: 230, x2: 198, y2: 665, color: '#84cc16', dark: '#365314' },
      { id: 's4_up_2',      layer: 8, kind: 'hose',      cost: 1, thick: 6.5, bend: -6, seed: 322, x1: 325, y1: 240, x2: 325, y2: 685, color: '#475569', dark: '#0f172a' },
      // L9: Top-most crown cables (FREE at start!)
      { id: 's4_crown_1',   layer: 9, kind: 'hose',      cost: 1, thick: 6.5, bend: 7,  seed: 323, x1: 112, y1: 255, x2: 425, y2: 615, color: '#14b8a6', dark: '#134e4a' },
      { id: 's4_crown_2',   layer: 9, kind: 'hose',      cost: 1, thick: 6.5, bend: -7, seed: 324, x1: 422, y1: 262, x2: 115, y2: 625, color: '#22c55e', dark: '#14532d' },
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
    this.failCause = null;
    this.powerOn = true;      // classic: 12V battery ON
    this.toggled = false;     // toggle/gordian: false => red ON, alarm OFF; true => red OFF, alarm ON
    this.capLeft = 0;         // gordian: 4-turn capacitor blackout counter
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
      x: 92, y: 152, tx: 92, ty: 152,
      facing: 1, chewingT: 0, busy: false, pendingCable: null, shocked: false,
    };

    this.cables = st.defs.map((d) => {
      const pts = buildCablePoints(d.x1, d.y1, d.x2, d.y2, d.bend, d.seed, 28);
      const mid = pts[Math.floor(pts.length / 2)];
      return {
        ...d,
        removed: false,
        pts,
        mx: mid.x, my: mid.y,
        cx: mid.x, cy: mid.y,
        badge: null,
      };
    });
    this._recomputeBadges();

    if (!showLegend) this.say(st.introQuip, 5.2);
  }

  teethLeft() { return Math.max(0, this.teeth.budget - this.teeth.used); }

  isRedHot() {
    if (this.stage.mode === 'classic') return this.powerOn;
    if (this.capLeft > 0) return false;
    return !this.toggled;
  }

  isAlarmHot() {
    if (this.stage.mode === 'classic') return this.powerOn;
    if (this.capLeft > 0) return false;
    return this.toggled;
  }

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

  _badgeSpec(c) {
    const isLiveHot = c.kind === 'live' && this.isRedHot();
    const isAlarmHot = c.kind === 'alarm' && this.isAlarmHot();
    if (c.kind === 'power_main') return { text: '🔌12V', bw: 44, bh: 16, stroke: NEON_Y };
    if (c.kind === 'cap_main') return { text: '⏱12V·4', bw: 52, bh: 16, stroke: NEON_Y };
    if (c.kind === 'toggle') return { text: '🔀PŘEP', bw: 52, bh: 16, stroke: '#22d3ee' };
    if (c.kind === 'fake_fuse') return { text: '🔌?·2z', bw: 46, bh: 16, stroke: '#f59e0b' };
    if (isLiveHot) return { text: '⚡', bw: 20, bh: 16, stroke: '#ff4d6d' };
    if (isAlarmHot) return { text: '🔔', bw: 20, bh: 16, stroke: '#e879f9' };
    if (c.cost >= 2) return { text: c.cost + 'z', bw: 24, bh: 16, stroke: '#f2c14e' };
    // Plain 1z safe wires stay sleek & uncluttered (no badge covering crossings!)
    return null;
  }

  // Compute all active wire-crossing points and place every badge strictly CLEAR of every crossing!
  _recomputeBadges() {
    const active = this.cables.filter((c) => !c.removed);
    const crossings = [];
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const thresh = Math.max(10, (active[i].thick + active[j].thick) * 0.72);
        const pt = polylineCrossingPoint(active[i].pts, active[j].pts, thresh);
        if (pt) crossings.push(pt);
      }
    }
    this._crossings = crossings;
    const placed = [];

    for (const c of active) {
      const spec = this._badgeSpec(c);
      if (!spec) { c.badge = null; continue; }
      const hw = spec.bw * 0.5, hh = spec.bh * 0.5;
      const pts = c.pts;
      const end0 = pts[0], end1 = pts[pts.length - 1];

      let best = null;
      let bestScore = -1e9;

      // Sample 23 positions along the wire (both on-wire and small ±16px perpendicular offsets if needed)
      for (let si = 4; si <= pts.length - 5; si++) {
        const p = pts[si];
        const prevP = pts[si - 1], nextP = pts[si + 1];
        const tdx = nextP.x - prevP.x, tdy = nextP.y - prevP.y;
        const tl = Math.hypot(tdx, tdy) || 1;
        const nx = -tdy / tl, ny = tdx / tl;

        for (const off of [0, 15, -15, 22, -22]) {
          const bx = p.x + nx * off;
          const by = p.y + ny * off;
          if (bx - hw < 52 || bx + hw > W - 52 || by - hh < 130 || by + hh > 820) continue;

          let minCross = 1e9;
          for (const cr of crossings) {
            const d = boxDistToPoint(bx, by, hw, hh, cr.x, cr.y);
            if (d < minCross) minCross = d;
          }
          const minEnd = Math.min(
            boxDistToPoint(bx, by, hw, hh, end0.x, end0.y),
            boxDistToPoint(bx, by, hw, hh, end1.x, end1.y)
          );
          let minPlaced = 1e9;
          for (const pb of placed) {
            const dx = Math.max(0, Math.abs(bx - pb.x) - (hw + pb.hw));
            const dy = Math.max(0, Math.abs(by - pb.y) - (hh + pb.hh));
            const d = Math.hypot(dx, dy);
            if (d < minPlaced) minPlaced = d;
          }

          // Strongly prefer ZERO crossing overlap (minCross >= 8), clear of clamps (minEnd >= 16), clear of other badges, and on-wire (off === 0)
          const crossScore = minCross < 8 ? -500 + minCross * 25 : Math.min(minCross, 26) * 2.2;
          const endScore = minEnd < 16 ? -200 + minEnd * 10 : 12;
          const badgeScore = minPlaced < 6 ? -180 + minPlaced * 20 : 10;
          const offPenalty = Math.abs(off) * 0.6;
          const score = crossScore + endScore + badgeScore - offPenalty;
          if (score > bestScore) {
            bestScore = score;
            best = { x: bx, y: by, ax: p.x, ay: p.y, off, hw, hh, ...spec, minCross };
          }
        }
      }
      c.badge = best;
      if (best) placed.push(best);
    }
  }

  countBadgeCrossingOverlaps() {
    let bad = 0;
    for (const c of this.cables) {
      if (c.removed || !c.badge) continue;
      for (const cr of (this._crossings || [])) {
        if (boxDistToPoint(c.badge.x, c.badge.y, c.badge.hw, c.badge.hh, cr.x, cr.y) < 4) {
          bad++;
          break;
        }
      }
    }
    return bad;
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
        this.say(this.stage.introQuip, 5.2);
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
          if (i !== this.stageIdx) { this.sfx.click(); this.setStage(i, false); }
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
      const hint = this.stage.mode === 'toggle'
        ? 'TÚ-TÚ-TÚ! Přepínač jsi přehodil moc brzo, fialovej alarm už byl pod proudem!'
        : this.stage.mode === 'gordian'
          ? 'TÚ-TÚ-TÚ! Fialovej alarm je pod proudem! Použij ⏱12V KONDENZÁTOR ve správnej moment!'
          : 'TÚ-TÚ-TÚ! Kousl jsi do živýho autoalarmu! Nejdřív zhasni 12V baterku!';
      this.say(hint, 4.2);
      this.sfx.music('fail');
      this._triggerFail('alarm');
      return;
    }

    if (c.kind === 'live' && this.isRedHot()) {
      this.teeth.used += c.cost;
      this.pepa.shocked = true;
      this.shake = 0.75;
      this.flash = 0.4;
      this.sfx.spark();
      this.emit('spark', c.cx, c.cy, 30);
      const hint = this.stage.mode === 'classic'
        ? 'Au! Nejdřív zhasni tu 12V baterku, než budeš chroupat červený dráty!'
        : 'Au! Červenej okruh je pod proudem! Nejdřív ho přepni přes 🔀 PŘEPÍNAČ!';
      this.say(hint, 4.0);
      this.sfx.music('fail');
      this._triggerFail('shock');
      return;
    }

    c.removed = true;
    this.chewedCount++;
    this.teeth.used += c.cost;

    this.sfx.crunch(c.cost >= 2, false);
    this.emit('insul', c.cx, c.cy, 12, c.color);
    this.emit('bolt', c.x1, c.y1, 6, '#f2c14e');
    this.emit('bolt', c.x2, c.y2, 6, '#cbd5e1');
    this.shake = Math.max(this.shake, 0.22);

    this.falling.push({
      ...c, x: 0, y: 0,
      vx: (Math.random() - 0.5) * 90,
      vy: -115 - Math.random() * 60,
      rot: 0,
      vrot: (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.4),
    });

    // Decrement 4-turn capacitor blackout before handling new switch
    const hadCap = this.capLeft > 0;
    if (this.capLeft > 0) this.capLeft--;

    if (c.kind === 'power_main') {
      this.powerOn = false;
      this.sfx.spark();
      this.flash = 0.26;
      this.emit('spark', c.cx, c.cy, 22);
      this.say('12V baterka vypnutá! Červený dráty i autoalarm zhasly!', 3.8);
    } else if (c.kind === 'toggle') {
      this.toggled = !this.toggled;
      this.sfx.spark();
      this.flash = 0.26;
      this.emit('spark', c.cx, c.cy, 24, '#22d3ee');
      this.say('CVAK! Okruhy prohozený: červený dráty zhasly, fialovej alarm se ZAPNUL!', 4.2);
    } else if (c.kind === 'cap_main') {
      this.capLeft = 4;
      this.sfx.spark();
      this.flash = 0.30;
      this.emit('spark', c.cx, c.cy, 28, '#fde047');
      this.say('⏱ KONDENZÁTOR! Všechno je bez proudu přesně na 4 další kousnutí, makej!', 4.2);
    } else if (c.kind === 'fake_fuse') {
      this.sfx.clink ? this.sfx.clink() : this.sfx.click();
      this.emit('spark', c.cx, c.cy, 12, '#fbbf24');
      this.say('Falešná pojistka! Nevede nikam, jen ti sežrala 2 zuby!', 4.0);
    } else if (hadCap && this.capLeft === 0) {
      this.sfx.spark();
      this.say('⏱ Kondenzátor vypršel! Záložní proud zase naskočil!', 3.6);
    }

    this._recomputeBadges();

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
    const minNeeded = this.nestCoverCables().length;
    if (this.teethLeft() < minFreeCost || this.teethLeft() < minNeeded) {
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
      f.vy += 1350 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vrot * dt;
      if (f.cy + f.y > H + 180) this.falling.splice(i, 1);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.t += dt;
      if (p.t >= p.dur) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 460 * dt;
    }

    if (this.pepa.busy) {
      const dx = this.pepa.tx - this.pepa.x, dy = this.pepa.ty - this.pepa.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        const step = Math.min(d, 640 * dt);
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
    ctx.fillStyle = 'rgba(14,17,24,0.42)';
    rr(ctx, 40, 120, W - 80, 712, 26); ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.28)'; ctx.lineWidth = 2.5;
    rr(ctx, 40, 120, W - 80, 712, 26); ctx.stroke();
    ctx.fillStyle = '#64748b';
    for (const [bx, by] of [[58, 138], [W - 58, 138], [58, 814], [W - 58, 814]]) {
      ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.restore();

    for (const tg of this.targets) this._drawTarget(ctx, tg);

    // Intact cables strictly Layer 1 -> Layer 8 (wires & chunky clamps first, badges drawn cleanly AFTER so crossings stay 100% readable!)
    const sorted = this.cables.filter((c) => !c.removed).sort((a, b) => a.layer - b.layer);
    for (const c of sorted) this._drawCable(ctx, c, false);
    for (const c of sorted) this._drawBadge(ctx, c);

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
      glow.addColorStop(0.6, 'rgba(37,99,235,0.16)'); glow.addColorStop(1, 'rgba(37,99,235,0)');
    } else if (isSnack) {
      glow.addColorStop(0, coverCnt === 0 ? 'rgba(134,239,172,0.8)' : 'rgba(250,204,21,0.48)');
      glow.addColorStop(0.6, 'rgba(245,158,11,0.18)'); glow.addColorStop(1, 'rgba(245,158,11,0)');
    } else {
      glow.addColorStop(0, coverCnt === 0 ? 'rgba(255,230,90,0.78)' : 'rgba(255,195,60,0.48)');
      glow.addColorStop(0.6, 'rgba(255,140,20,0.16)'); glow.addColorStop(1, 'rgba(255,120,0,0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, (tg.r + 32) * pulse, 0, Math.PI * 2); ctx.fill();

    if (isIgn) {
      ctx.fillStyle = '#1e293b';
      rr(ctx, -tg.r * 0.72, -tg.r * 0.58, tg.r * 1.44, tg.r * 1.16, 12); ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#7dd3fc'; ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      for (const ox of [-18, 0, 18]) {
        ctx.beginPath(); ctx.arc(ox, 0, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
      }
    } else if (isSnack) {
      ctx.fillStyle = '#b45309';
      rr(ctx, -tg.r * 0.78, -tg.r * 0.58, tg.r * 1.56, tg.r * 1.16, 14); ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#fef08a'; ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.ellipse(0, 0, tg.r * 0.52, tg.r * 0.36, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.arc(-10, -4, 7, 0, Math.PI * 2); ctx.arc(9, 4, 6, 0, Math.PI * 2); ctx.fill();
    } else {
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

  // CHUNKY, WIDE, BOLTED METAL MOUNTING BRACKET ("mohutná kovová pacička se šroubkem")
  _drawMountingTab(ctx, x, y, ang, thick, free, isFalling) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    if (!isFalling) {
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.68)';
      rr(ctx, -11, -10.5, 34, 21, 7);
      ctx.translate(2.5, 4);
      ctx.fill();
      ctx.restore();
    }

    const tabLen = 20, tabW = 16;
    const tg = ctx.createLinearGradient(0, -tabW / 2, 0, tabW / 2);
    if (free) {
      tg.addColorStop(0, '#f8fafc'); tg.addColorStop(0.45, '#cbd5e1'); tg.addColorStop(0.8, '#64748b'); tg.addColorStop(1, '#334155');
    } else {
      tg.addColorStop(0, '#cbd5e1'); tg.addColorStop(0.5, '#64748b'); tg.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = tg;
    rr(ctx, -4, -tabW / 2, tabLen + 4, tabW, 6.5); ctx.fill();
    ctx.lineWidth = 2.0; ctx.strokeStyle = INK; ctx.stroke();

    ctx.strokeStyle = free ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.1;
    rr(ctx, -1.5, -tabW / 2 + 2.2, tabLen - 1, tabW - 4.4, 4.5); ctx.stroke();

    const sx = 9.8, sy = 0;
    if (!isFalling) {
      ctx.fillStyle = free ? '#e2e8f0' : '#94a3b8';
      ctx.beginPath(); ctx.arc(sx, sy, 6.8, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();

      const sg = ctx.createRadialGradient(sx - 1.8, sy - 1.8, 0.8, sx, sy, 5.6);
      if (free) {
        sg.addColorStop(0, '#fef9c3'); sg.addColorStop(0.5, '#eab308'); sg.addColorStop(1, '#713f12');
      } else {
        sg.addColorStop(0, '#e2e8f0'); sg.addColorStop(0.55, '#64748b'); sg.addColorStop(1, '#1e293b');
      }
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sx, sy, 5.4, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();

      ctx.strokeStyle = 'rgba(15,23,42,0.92)'; ctx.lineWidth = 1.85; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - 3.0, sy); ctx.lineTo(sx + 3.0, sy);
      ctx.moveTo(sx, sy - 3.0); ctx.lineTo(sx, sy + 3.0);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#09090b';
      ctx.beginPath(); ctx.arc(sx, sy, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 1.3; ctx.strokeStyle = '#64748b'; ctx.stroke();
    }

    const colH = Math.max(17.5, thick + 10.5), colW = 10;
    const cg = ctx.createLinearGradient(-colW, -colH / 2, -colW, colH / 2);
    if (free) {
      cg.addColorStop(0, '#f8fafc'); cg.addColorStop(0.35, '#cbd5e1'); cg.addColorStop(0.75, '#64748b'); cg.addColorStop(1, '#334155');
    } else {
      cg.addColorStop(0, '#cbd5e1'); cg.addColorStop(0.45, '#64748b'); cg.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = cg;
    rr(ctx, -colW - 1, -colH / 2, colW, colH, 3.2); ctx.fill();
    ctx.lineWidth = 1.9; ctx.strokeStyle = INK; ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-colW + 2.2, -colH / 2 + 2.5); ctx.lineTo(-colW + 2.2, colH / 2 - 2.5); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-colW * 0.5 - 1, -colH / 2 + 3.0, 1.4, 0, Math.PI * 2);
    ctx.arc(-colW * 0.5 - 1, colH / 2 - 3.0, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#18181b';
    rr(ctx, -colW - 8.5, -(thick + 2.5) / 2, 8, thick + 2.5, 1.8); ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.restore();
  }

  _drawCable(ctx, c, isFalling) {
    const free = !isFalling && this.isFree(c);
    const isBlockerFlash = !isFalling && this.highlightBlockers.has(c.id);
    const isJiggle = !isFalling && this.jiggleId === c.id;
    const isLiveActive = c.kind === 'live' && this.isRedHot();
    const isAlarmActive = c.kind === 'alarm' && this.isAlarmHot();

    const jx = isJiggle ? Math.sin(this.t * 58) * 4.5 : 0;
    const jy = isJiggle ? Math.cos(this.t * 58) * 2.5 : 0;
    const pts = c.pts;

    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    if (!isFalling) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.88)';
      ctx.shadowBlur = 7 + c.layer * 2.4;
      ctx.shadowOffsetX = 2.5 + c.layer * 0.8;
      ctx.shadowOffsetY = 4.5 + c.layer * 1.8;
      ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      ctx.lineWidth = c.thick + 2.6;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
      ctx.restore();
    }

    if (isBlockerFlash) {
      ctx.strokeStyle = 'rgba(255,230,0,0.9)';
      ctx.lineWidth = c.thick + 11;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
    } else if (free && this.phase === 'play') {
      const p = 0.22 + 0.12 * Math.sin(this.t * 5 + c.layer);
      ctx.strokeStyle = isLiveActive ? 'rgba(255,65,85,' + (p + 0.16) + ')'
        : isAlarmActive ? 'rgba(232,121,249,' + (p + 0.16) + ')'
        : c.kind === 'toggle' ? 'rgba(34,211,238,' + (p + 0.18) + ')'
        : 'rgba(255,230,120,' + p + ')';
      ctx.lineWidth = c.thick + 6.5;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
    }

    ctx.strokeStyle = INK;
    ctx.lineWidth = c.thick + 2.6;
    this._tracePts(ctx, pts, jx, jy); ctx.stroke();

    let bodyCol = c.color, darkCol = c.dark;
    if (c.kind === 'live' && !this.isRedHot()) { bodyCol = '#7f3a40'; darkCol = '#3f191d'; }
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

    if (isLiveActive && !isFalling) {
      ctx.strokeStyle = 'rgba(254,240,138,0.88)';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4, 15]);
      ctx.lineDashOffset = -this.t * 72;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
      ctx.setLineDash([]);
    } else if (isAlarmActive && !isFalling) {
      ctx.strokeStyle = 'rgba(245,208,254,0.88)';
      ctx.lineWidth = 1.9;
      ctx.setLineDash([3, 14]);
      ctx.lineDashOffset = this.t * 64;
      this._tracePts(ctx, pts, jx, jy); ctx.stroke();
      ctx.setLineDash([]);
    }

    const p0 = pts[0], p1 = pts[1];
    const pN = pts[pts.length - 1], pPrev = pts[pts.length - 2];
    this._drawMountingTab(ctx, p0.x + jx, p0.y + jy, Math.atan2(p0.y - p1.y, p0.x - p1.x), c.thick, free, isFalling);
    this._drawMountingTab(ctx, pN.x + jx, pN.y + jy, Math.atan2(pN.y - pPrev.y, pN.x - pPrev.x), c.thick, free, isFalling);
    ctx.restore();
  }

  _drawBadge(ctx, c) {
    const b = c.badge;
    if (!b) return;
    const free = this.isFree(c);
    const isJiggle = this.jiggleId === c.id;
    const jx = isJiggle ? Math.sin(this.t * 58) * 4.5 : 0;
    const jy = isJiggle ? Math.cos(this.t * 58) * 2.5 : 0;
    const bx = b.x + jx, by = b.y + jy;

    ctx.save();
    if (b.off !== 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(b.ax + jx, b.ay + jy); ctx.lineTo(bx, by); ctx.stroke();
    }
    ctx.fillStyle = free ? 'rgba(18,12,16,0.95)' : 'rgba(18,16,22,0.88)';
    rr(ctx, bx - b.hw, by - b.hh, b.bw, b.bh, 6); ctx.fill();
    ctx.lineWidth = free ? 1.8 : 1.3;
    ctx.strokeStyle = b.stroke;
    ctx.stroke();

    ctx.font = '800 9.5px ' + FONT_B;
    ctx.textAlign = 'center';
    ctx.fillStyle = free ? '#fff7d6' : '#cbd5e1';
    ctx.fillText(b.text, bx, by + 3.2);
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
      const ww = 70, hh = ww * img.height / img.width;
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
      if (p.kind === 'bolt') { ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.stroke(); }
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
    const isClassic = this.stage.mode === 'classic';
    const tW = isClassic ? 182 : 158;
    ctx.fillStyle = rem <= 2 ? 'rgba(90,14,26,0.95)' : 'rgba(28,20,24,0.95)';
    rr(ctx, 154, 14, tW, 44, 13); ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = rem <= 2 ? '#ff4d6d' : '#f2c14e'; ctx.stroke();
    ctx.save(); ctx.translate(174, 36); tooth(ctx, 0, 0, 0.85); ctx.restore();
    comicText(ctx, rem + '/' + this.teeth.budget, isClassic ? 224 : 216, 35, 20, rem <= 2 ? '#ff6b81' : '#fff', INK, { lw: 4 });
    ctx.font = '800 10px ' + FONT_B; ctx.fillStyle = '#f2c14e'; ctx.textAlign = 'center';
    ctx.fillText('★3 ≤ ' + this.teeth.par + 'z', isClassic ? 298 : 282, 40);

    if (isClassic) {
      ctx.fillStyle = this.powerOn ? 'rgba(96,16,28,0.95)' : 'rgba(16,66,38,0.95)';
      rr(ctx, 344, 14, 132, 44, 13); ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = this.powerOn ? '#ef4444' : '#4ade80'; ctx.stroke();
      ctx.font = '800 12px ' + FONT_B; ctx.fillStyle = this.powerOn ? '#fecaca' : '#bbf7d0'; ctx.textAlign = 'center';
      ctx.fillText(this.powerOn ? '⚡ 12V ZAP' : '✓ 12V VYP', 410, 41);
    } else if (this.capLeft > 0) {
      // Flashing capacitor blackout countdown!
      ctx.fillStyle = 'rgba(16,74,42,0.96)';
      rr(ctx, 318, 14, 160, 44, 12); ctx.fill();
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#fde047'; ctx.stroke();
      ctx.font = '900 12.5px ' + FONT_B; ctx.fillStyle = '#fef08a'; ctx.textAlign = 'center';
      ctx.fillText('⏱ VŠE VYP (' + this.capLeft + ')', 398, 41);
    } else {
      const rHot = this.isRedHot(), aHot = this.isAlarmHot();
      ctx.fillStyle = rHot ? 'rgba(96,16,28,0.95)' : 'rgba(16,66,38,0.95)';
      rr(ctx, 318, 14, 76, 44, 11); ctx.fill();
      ctx.lineWidth = 2.0; ctx.strokeStyle = rHot ? '#ef4444' : '#4ade80'; ctx.stroke();
      ctx.font = '800 11px ' + FONT_B; ctx.fillStyle = rHot ? '#fecaca' : '#bbf7d0'; ctx.textAlign = 'center';
      ctx.fillText(rHot ? '⚡ZAP' : '✓VYP', 356, 40);

      ctx.fillStyle = aHot ? 'rgba(82,16,96,0.95)' : 'rgba(16,66,38,0.95)';
      rr(ctx, 399, 14, 79, 44, 11); ctx.fill();
      ctx.lineWidth = 2.0; ctx.strokeStyle = aHot ? '#e879f9' : '#4ade80'; ctx.stroke();
      ctx.font = '800 11px ' + FONT_B; ctx.fillStyle = aHot ? '#f5d0fe' : '#bbf7d0'; ctx.textAlign = 'center';
      ctx.fillText(aHot ? '🔔ZAP' : '🔔VYP', 438.5, 40);
    }

    this.ui.mute = { x: W - 54, y: 14, w: 42, h: 42 }; roundBtn(ctx, this.ui.mute, 'sound', !this.G.save.muted);
    ctx.restore();
  }

  _drawStageBar(ctx) {
    ctx.save();
    this.ui.stageTabs = [];
    const gap = STAGES.length > 3 ? 6 : 10;
    const bw = Math.min(152, Math.floor((W - 20 - (STAGES.length - 1) * gap) / STAGES.length));
    const bh = 30;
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
      ctx.font = (STAGES.length > 3 ? '800 10.5px ' : '800 11.5px ') + FONT_B;
      ctx.textAlign = 'center';
      ctx.fillStyle = active ? INK : '#e2e8f0';
      ctx.fillText(st.shortName + ' · ' + (st.tabTitle || st.title), r.x + r.w / 2, r.y + 19);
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
    const px = 26, py = 122, pw = W - 52, ph = 668;
    ctx.fillStyle = PAPER; rr(ctx, px, py, pw, ph, 22); ctx.fill(); grimeRR(ctx, px, py, pw, ph, 22);
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    comicText(ctx, 'HLAVOLAMY V MOTORU', W / 2, py + 42, 30, NEON_Y, INK, { shadow: NEON_M, lw: 6 });

    const items = [
      ['📦 Vrstvené dráty (obyčejný = 1 zub)', 'Drát pod jiným drátem nepovolí. Sleduj křížení a stíny a uvolňuj uzel shora dolů.'],
      ['🔌 12V baterka (Díl 1)', 'Rozcvička na pohodu: po odpojení zhasnou červený dráty i alarm.'],
      ['🔀 PŘEPÍNAČ OKRUHŮ (Díl 2 a 3)', 'Prohodí proud! Červený dráty zhasnou, ale fialovej alarm se ZAPNE. Fialový dráty vyčisti PŘED přepnutím!'],
      ['⏱ 12V KONDENZÁTOR · 4 TAHY (Díl 3)', 'Zhasne ÚPLNĚ VŠECHNO, ale jen na přesně 4 další kousnutí! Nejdřív si připrav uzel, pak ho spust.'],
      ['🦷 Tlustý 2z dráty & falešná pojistka', 'Vnitřní pasti uvnitř uzlu žerou 2 zuby. Na 3★ musíš najít čistou trasu!'],
    ];
    let y = py + 86;
    for (const [hdr, desc] of items) {
      ctx.font = '800 14px ' + FONT_B; ctx.fillStyle = '#5c1824'; ctx.textAlign = 'left';
      ctx.fillText(hdr, px + 22, y);
      ctx.font = '700 12.8px ' + FONT_B; ctx.fillStyle = '#1e140e';
      const ls = wrap(ctx, desc, pw - 44);
      ls.forEach((l, i) => ctx.fillText(l, px + 22, y + 17 + i * 16));
      y += 24 + ls.length * 16 + 9;
    }

    this.ui.legendGo = { x: px + 44, y: py + ph - 72, w: pw - 88, h: 52 };
    button(ctx, this.ui.legendGo, 'JDU NA HLAVOLAM!', { size: 24, pulse: true });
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

    comicText(ctx, won ? this.stage.winTitle : 'PRŮŠVIH V MOTORU!', W / 2, py + 44, 29, won ? NEON_Y : '#ff4d6d', INK, { shadow: won ? NEON_M : '#000', lw: 7 });

    if (won) {
      for (let i = 0; i < 3; i++) star(ctx, W / 2 - 64 + i * 64, py + 102, 24, i < stars);
    }

    const failMsg = {
      shock: this.stage.mode === 'classic'
        ? 'Au! Nejdřív zhasni tu 12V baterku, než budeš chroupat červený dráty!'
        : 'Au! Červenej okruh je pod proudem! Nejdřív ho shoď přes 🔀 PŘEPÍNAČ!',
      alarm: this.stage.mode === 'toggle'
        ? 'TÚ-TÚ-TÚ! Přehodil jsi 🔀 PŘEPÍNAČ dřív, než jsi vyčistil fialový dráty!'
        : this.stage.mode === 'gordian'
          ? 'TÚ-TÚ-TÚ! Fialovej alarm tě prásknul! Nech si ⏱ 12V KONDENZÁTOR na závěrečný 4 tahy!'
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
      mode: this.stage.mode,
      stagesCount: STAGES.length,
      phase: this.phase,
      failCause: this.failCause,
      powerOn: this.powerOn,
      toggled: this.toggled,
      capLeft: this.capLeft,
      redHot: this.isRedHot(),
      alarmHot: this.isAlarmHot(),
      chewedCount: this.chewedCount,
      teeth: { ...this.teeth, left: this.teethLeft() },
      stars: this.phase === 'won' ? this._computeStars() : 0,
      nestCoverCount: this.nestCoverCables().length,
      badgeCrossingOverlaps: this.countBadgeCrossingOverlaps(),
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
        x: Math.round(c.cx),
        y: Math.round(c.cy),
      })),
    };
  }
}
