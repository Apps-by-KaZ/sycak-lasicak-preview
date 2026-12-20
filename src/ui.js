// Canvas UI kit: comic paper bubbles, buttons, icons.
import { W, H, HUD_H } from './const.js?v=20261220f';

export const FONT_T = 'Bangers, Impact, sans-serif';
export const FONT_B = 'Nunito, Arial, sans-serif';
export const INK = '#120b08', PAPER = '#d6c59c', NEON_Y = '#ffe600', NEON_M = '#ff2bd6';


// ---- grime: dirty paper / metal look, shared by every panel ----
let GR = null; export function setGrime(img) { GR = img; }
let SPECK = null;
export function speckles() {
  if (SPECK) return SPECK; const c = document.createElement('canvas'); c.width = 540; c.height = 960; const x = c.getContext('2d'); let s = 77;
  const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let k = 0; k < 900; k++) { x.fillStyle = 'rgba(0,0,0,' + (0.25 + R() * 0.6) + ')'; x.beginPath(); x.arc(R() * 540, R() * 960, 0.5 + R() * R() * 3.2, 0, 6.3); x.fill(); }
  x.strokeStyle = 'rgba(0,0,0,0.7)'; for (let k = 0; k < 70; k++) { const px = R() * 540, py = R() * 960; x.lineWidth = 0.6 + R() * 1.1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - 0.5) * 60, py + (R() - 0.5) * 60); x.stroke(); }
  return (SPECK = c);
}
export function grimeRR(ctx, x, y, w, h, r, k) {
  k = k == null ? 1 : k; ctx.save(); rr(ctx, x, y, w, h, r); ctx.clip();
  if (GR) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.2 * k; ctx.drawImage(GR, 0, 0, 256, 256, x - 10, y - 10, w + 20, h + 20); ctx.globalCompositeOperation = 'source-over'; }
  const g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.25, x + w / 2, y + h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, 'rgba(40,20,5,0)'); g.addColorStop(1, 'rgba(60,30,8,' + (0.32 * k) + ')');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 0.28 * k; ctx.drawImage(speckles(), (x * 7) % 300, (y * 5) % 600, 200, 200, x, y, w, h); ctx.restore();
}
export function dirtyText(ctx, drawFn, x, y, w, h) {
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const q = c.getContext('2d'); q.scale(2, 2); q.translate(-x, -y); drawFn(q);
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-out'; q.globalAlpha = 0.85; q.drawImage(speckles(), 0, 0, 540, 300, 0, 0, w * 2, h * 2);
  q.globalCompositeOperation = 'source-atop'; q.globalAlpha = 0.3; if (GR) q.drawImage(GR, 0, 0, w * 2, h * 2);
  ctx.drawImage(c, x, y, w, h);
}

export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
export function wrap(ctx, text, maxW) {
  const words = String(text).split(' '); const lines = []; let cur = '';
  for (const w of words) { const test = cur ? cur + ' ' + w : w; if (ctx.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
  if (cur) lines.push(cur); return lines;
}
export function hit(r, p) { return r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
export function comicText(ctx, text, x, y, size, fill, stroke, opts) {
  opts = opts || {}; ctx.save(); ctx.font = size + 'px ' + FONT_T; ctx.textAlign = opts.align || 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  if (opts.shadow) { ctx.fillStyle = opts.shadow; ctx.fillText(text, x + size * 0.07, y + size * 0.09); }
  ctx.lineWidth = opts.lw || size * 0.16; ctx.strokeStyle = stroke || INK; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y); ctx.restore();
}
export function button(ctx, r, label, opts) {
  opts = opts || {}; const press = opts.pulse ? Math.sin(performance.now() / 180) * 1.5 : 0;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, r.x + 4, r.y + 6, r.w, r.h, 14); ctx.fill();
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  if (opts.disabled) { g.addColorStop(0, '#6b6359'); g.addColorStop(1, '#3d3832'); }
  else if (opts.alt) { g.addColorStop(0, '#d63fb8'); g.addColorStop(1, '#7d0063'); }
  else { g.addColorStop(0, '#f2d84a'); g.addColorStop(1, '#c48c12'); }
  ctx.fillStyle = g; rr(ctx, r.x, r.y - press, r.w, r.h, 14); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  grimeRR(ctx, r.x, r.y - press, r.w, r.h, 14, 0.8); ctx.fillStyle = 'rgba(255,240,180,0.14)'; rr(ctx, r.x + 6, r.y + 4 - press, r.w - 12, r.h * 0.2, 8); ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; rr(ctx, r.x, r.y - press, r.w, r.h, 14); ctx.stroke();
  ctx.font = (opts.size || 28) + 'px ' + FONT_T; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = opts.alt ? '#fff' : INK; if (opts.alt) { ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.strokeText(label, r.x + r.w / 2, r.y + r.h / 2 + 2 - press); }
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 2 - press); ctx.restore();
}
export function roundBtn(ctx, r, icon, on) {
  ctx.save(); ctx.fillStyle = 'rgba(8,4,12,0.75)'; ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, 6.3); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = NEON_Y; ctx.stroke();
  ctx.translate(r.x + r.w / 2, r.y + r.h / 2); ctx.strokeStyle = NEON_Y; ctx.fillStyle = NEON_Y; ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (icon === 'menu') { for (const y of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(-9, y); ctx.lineTo(9, y); ctx.stroke(); } }
  else if (icon === 'restart') { ctx.beginPath(); ctx.arc(0, 0, 9, -0.9, 4.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(4, -12); ctx.lineTo(7, -6); ctx.lineTo(0, -5); ctx.fill(); }
  else if (icon === 'sound') {
    ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(-5, -4); ctx.lineTo(1, -10); ctx.lineTo(1, 10); ctx.lineTo(-5, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
    if (on) { ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(2, 0, 6, -0.8, 0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(2, 0, 11, -0.8, 0.8); ctx.stroke(); }
    else { ctx.strokeStyle = NEON_M; ctx.beginPath(); ctx.moveTo(5, -6); ctx.lineTo(13, 6); ctx.moveTo(13, -6); ctx.lineTo(5, 6); ctx.stroke(); }
  }
  else if (icon === 'back') { ctx.beginPath(); ctx.moveTo(6, -10); ctx.lineTo(-5, 0); ctx.lineTo(6, 10); ctx.stroke(); }
  ctx.restore();
}
// Expressive comic chrup (row of 4 teeth) that cracks/chips/loses teeth as frac drops
export function chrup(ctx, x, y, frac, low) {
  ctx.save();
  ctx.translate(x, y);
  // dark comic jaw backdrop
  ctx.fillStyle = low ? '#4a0d16' : '#241418';
  rr(ctx, -20, -13, 40, 26, 8);
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = low ? '#ff453a' : INK;
  ctx.stroke();
  const missing = low ? 2 : frac < 0.35 ? 1 : 0; // gap index(es)
  const cracked = frac < 0.65;
  const xs = [-13, -4.5, 4.5, 13];
  xs.forEach((tx, idx) => {
    // Missing tooth slot(s) when low
    if ((missing >= 1 && idx === 2) || (missing >= 2 && idx === 0)) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(tx - 3.5, -9, 7, 13);
      return;
    }
    const chipped = cracked && idx === 1;
    const h = idx === 0 || idx === 3 ? 17 : 19;
    ctx.fillStyle = low ? '#ffe3cc' : (cracked ? '#f7eccb' : '#fffdf2');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(tx - 4.2, -10);
    ctx.lineTo(tx + 4.2, -10);
    ctx.lineTo(tx + 3.6, -10 + h - (chipped ? 4 : 0));
    if (chipped) { ctx.lineTo(tx + 0.5, -10 + h - 6); ctx.lineTo(tx - 1, -10 + h - 1); }
    ctx.quadraticCurveTo(tx, -10 + h + 2, tx - 3.6, -10 + h - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // shine highlight
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(tx - 2.4, -8, 1.8, 6);
    // comic crack line
    if (cracked && (idx === 1 || idx === 3)) {
      ctx.strokeStyle = '#3a2218';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tx - 1, -9); ctx.lineTo(tx + 1.2, -3); ctx.lineTo(tx - 0.8, 2);
      ctx.stroke();
    }
  });
  ctx.restore();
}
export function tooth(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = '#fffbe9'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-8, -8); ctx.quadraticCurveTo(0, -12, 8, -8); ctx.quadraticCurveTo(10, 0, 5, 4); ctx.lineTo(3, 11); ctx.lineTo(0, 5); ctx.lineTo(-3, 11); ctx.lineTo(-5, 4); ctx.quadraticCurveTo(-10, 0, -8, -8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}
export function star(ctx, x, y, r, filled) {
  ctx.save(); ctx.translate(x, y); ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rad = k % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  ctx.closePath(); ctx.fillStyle = filled ? NEON_Y : 'rgba(40,30,30,0.85)'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  if (filled) { ctx.shadowColor = NEON_Y; ctx.shadowBlur = 16; ctx.fill(); }
  ctx.restore();
}
// Info / intro bubble. spec: {tag, title, rows:[{label,text}], anchor:{x,y}, button}
export function bubble(ctx, spec) {
  const bw = Math.min(360, W - 24), pad = 16;
  ctx.save(); ctx.font = '600 15px ' + FONT_B;
  const rows = spec.rows.filter((r) => r.text).map((r) => ({ label: r.label, lines: wrap(ctx, r.text, bw - pad * 2) }));
  let bh = pad + 34; for (const r of rows) bh += 16 + r.lines.length * 19 + 6; if (spec.button) bh += 54; bh += pad - 6;
  const a = spec.anchor || { x: W / 2, y: H / 2 };
  const topMin = HUD_H + 10;
  let above = a.y - 26 - bh > topMin; let by = above ? a.y - 26 - bh : a.y + 26;
  if (!above && by + bh > H - 10) by = Math.max(topMin, H - 10 - bh);
  let bx = Math.max(12, Math.min(W - 12 - bw, a.x - bw / 2));
  // shadow + body
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, bx + 6, by + 8, bw, bh, 18); ctx.fill();
  ctx.fillStyle = PAPER; rr(ctx, bx, by, bw, bh, 18); ctx.fill(); grimeRR(ctx, bx, by, bw, bh, 18);
  // tail
  const tx = Math.max(bx + 30, Math.min(bx + bw - 30, a.x));
  ctx.beginPath(); if (above) { ctx.moveTo(tx - 12, by + bh - 1); ctx.lineTo(a.x, a.y - 8); ctx.lineTo(tx + 12, by + bh - 1); } else { ctx.moveTo(tx - 12, by + 1); ctx.lineTo(a.x, a.y + 8); ctx.lineTo(tx + 12, by + 1); }
  ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  rr(ctx, bx, by, bw, bh, 18); ctx.stroke();
  ctx.fillStyle = PAPER; ctx.fillRect(tx - 10, above ? by + bh - 4 : by + 1, 20, 4);
  // watercolor wash in corner
  const wg = ctx.createRadialGradient(bx + bw - 30, by + 20, 4, bx + bw - 30, by + 20, 120); wg.addColorStop(0, 'rgba(255,43,214,0.16)'); wg.addColorStop(1, 'rgba(255,43,214,0)'); ctx.fillStyle = wg; rr(ctx, bx, by, bw, bh, 18); ctx.fill();
  // tag + title
  let y = by + pad;
  if (spec.tag) { ctx.font = '22px ' + FONT_T; const tw = ctx.measureText(spec.tag).width + 18; ctx.fillStyle = spec.tagColor || NEON_M; rr(ctx, bx + pad, y - 2, tw, 26, 8); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(spec.tag, bx + pad + 9, y + 12); ctx.font = '28px ' + FONT_T; ctx.fillStyle = INK; ctx.fillText(spec.title, bx + pad + tw + 10, y + 12); }
  else { ctx.font = '28px ' + FONT_T; ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(spec.title, bx + pad, y + 12); }
  y += 38; ctx.textBaseline = 'alphabetic';
  for (const r of rows) {
    ctx.font = '900 11px ' + FONT_B; ctx.fillStyle = '#b0007f'; ctx.fillText(r.label.toUpperCase(), bx + pad, y + 10); y += 16;
    ctx.font = '600 15px ' + FONT_B; ctx.fillStyle = '#1e140e';
    for (const l of r.lines) { ctx.fillText(l, bx + pad, y + 13); y += 19; } y += 6;
  }
  let btn = null;
  if (spec.button) { btn = { x: bx + bw / 2 - 100, y: y + 2, w: 200, h: 44 }; ctx.restore(); button(ctx, btn, spec.button, { size: 24 }); ctx.save(); }
  else if (spec.footer) { ctx.font = 'italic 600 12px ' + FONT_B; ctx.fillStyle = 'rgba(30,20,14,0.55)'; ctx.textAlign = 'right'; ctx.fillText(spec.footer, bx + bw - pad, by + bh - 8); }
  ctx.restore();
  return { box: { x: bx, y: by, w: bw, h: bh }, btn };
}
