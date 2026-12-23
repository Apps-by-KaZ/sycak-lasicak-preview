// Painterly renderer: textured terrain masks, 3D carved tunnels with inked rims & AO, metaball fluids, lighting, particles.
import { CELL, COLS, ROWS, W, H, S, cx } from './const.js?v=20261223a';

const FW = COLS * 4, FH = ROWS * 4, FS = 4; // 180x320 fluid metaball buffer (4px per cell, 3x upscale to 540x960)

function mk(w, h) { const c = document.createElement('canvas'); c.width = w * S; c.height = h * S; const x = c.getContext('2d'); x.scale(S, S); return [c, x]; }
function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export class Renderer {
  constructor(canvas, A) {
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.A = A; this.imgs = A.imgs;
    this.parts = []; this.shake = 0; this.flash = 0; this.time = 0;
    [this.light, this.lx] = (() => { const c = document.createElement('canvas'); c.width = 135; c.height = 240; return [c, c.getContext('2d')]; })();
    // High-res organic metaball fluid buffer (180x320)
    [this.fc, this.fx] = (() => { const c = document.createElement('canvas'); c.width = FW; c.height = FH; return [c, c.getContext('2d', { willReadFrequently: true })]; })();
    this.visW = new Float32Array(COLS * ROWS);
    this.visY = new Float32Array(COLS * ROWS);
    this.colDepth = new Int16Array(FW);
    // Pre-baked smooth Gaussian radial blob sprite for fast GPU-accelerated metaball accumulation
    const bc = document.createElement('canvas'); bc.width = 32; bc.height = 32;
    const bx = bc.getContext('2d');
    const bg = bx.createRadialGradient(16, 16, 1, 16, 16, 16);
    bg.addColorStop(0, 'rgba(255,255,255,1)');
    bg.addColorStop(0.38, 'rgba(255,255,255,0.78)');
    bg.addColorStop(0.7, 'rgba(255,255,255,0.28)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    bx.fillStyle = bg; bx.fillRect(0, 0, 32, 32);
    this.blob = bc;
    [this.vig, this.vx] = mk(W, H);
    const g = this.vx.createRadialGradient(W / 2, H * 0.45, H * 0.3, W / 2, H * 0.5, H * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)'); this.vx.fillStyle = g; this.vx.fillRect(0, 0, W, H);
  }
  pat(ctx, img, sc) { const p = ctx.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix().scale(sc || 0.5)); return p; }
  buildLevel(world) {
    this.world = world; this.parts = [];
    this.visW.fill(0); this.visY.fill(0);
    const isFull = world.layout === 'fullscreen';
    const sy = (isFull ? world.topRow : world.surfaceRow) * CELL, bg = this.imgs[world.level.background] || this.imgs.bg_garden;
    const R = rnd(1234 + (world.level.index || 1) * 97);

    // 1. BACK LAYER: sky/garden + deep painterly cavernous tunnel interior
    const [back, bx] = mk(W, H); this.back = back;
    if (!isFull && bg) bx.drawImage(bg, 0, 0, W, H);
    else { bx.fillStyle = '#14090e'; bx.fillRect(0, 0, W, H); }
    bx.save(); bx.beginPath(); bx.rect(0, isFull ? 0 : sy - 4, W, H); bx.clip();
    if (this.imgs.tex_soil) { bx.fillStyle = this.pat(bx, this.imgs.tex_soil, 0.58); bx.fillRect(0, sy - 4, W, H); }
    // Deep atmospheric cave tint (warm dark umber near top -> cool subterranean plum-charcoal deep down)
    const cg = bx.createLinearGradient(0, sy, 0, H);
    cg.addColorStop(0, 'rgba(42,20,18,0.62)');
    cg.addColorStop(0.45, 'rgba(28,14,16,0.70)');
    cg.addColorStop(1, 'rgba(14,7,12,0.80)');
    bx.fillStyle = cg; bx.fillRect(0, sy - 4, W, H);
    // Subtle recessed cave strata bands so tunnel walls have depth
    for (let k = 0; k < 10; k++) {
      const y0 = sy + 28 + k * 78 + (R() - 0.5) * 20;
      bx.fillStyle = k % 2 ? 'rgba(88,48,34,0.22)' : 'rgba(10,4,8,0.24)';
      bx.beginPath(); bx.moveTo(0, y0);
      for (let x = 0; x <= W; x += 60) bx.lineTo(x, y0 + Math.sin(x * 0.015 + k * 1.7) * 14);
      bx.lineTo(W, y0 + 42); bx.lineTo(0, y0 + 42); bx.closePath(); bx.fill();
    }
    // Recessed pebbles & cave grit in tunnel background
    for (let k = 0; k < 95; k++) {
      const px = R() * W, py = sy + 14 + R() * (H - sy - 30);
      const rx = 2.5 + R() * 5.5, ry = 1.8 + R() * 3.5, rot = (R() - 0.5) * 1.2;
      bx.save(); bx.translate(px, py); bx.rotate(rot);
      bx.fillStyle = 'rgba(98,62,46,0.30)';
      bx.beginPath(); bx.ellipse(0, 0, rx, ry, 0, 0, 6.2832); bx.fill();
      bx.fillStyle = 'rgba(5,2,4,0.38)';
      bx.beginPath(); bx.ellipse(0, ry * 0.35, rx * 0.9, ry * 0.65, 0, 0, 6.2832); bx.fill();
      bx.restore();
    }
    bx.restore();

    if (world.level.theme === 'henhouse') {
      // Cozy wooden henhouse interior strip at very top edge (HUD_H .. sy)
      const hy = 70, hh = Math.max(24, sy - hy);
      const L0 = 150, R0 = 390; // henhouse span
      // garden sky (warm evening)
      const sk = bx.createLinearGradient(0, hy, 0, sy);
      sk.addColorStop(0, '#2c3d5c'); sk.addColorStop(0.6, '#c9785a'); sk.addColorStop(1, '#e8a96a');
      bx.fillStyle = sk; bx.fillRect(0, hy, W, hh);
      // distant bushes
      bx.fillStyle = '#1f3a22';
      for (let k = 0; k < 14; k++) { const x = (k * 41) % W; bx.beginPath(); bx.arc(x, sy - 16, 16 + (k * 7 % 9), 0, Math.PI * 2); bx.fill(); }
      bx.fillStyle = '#2d5a2c';
      for (let k = 0; k < 14; k++) { const x = (k * 53 + 20) % W; bx.beginPath(); bx.arc(x, sy - 10, 11 + (k * 5 % 7), 0, Math.PI * 2); bx.fill(); }
      // rustic picket fence
      for (let x = 4; x < W; x += 17) {
        bx.fillStyle = '#8a6a48'; bx.beginPath(); bx.moveTo(x, sy - 6); bx.lineTo(x, sy - 34); bx.lineTo(x + 5, sy - 40); bx.lineTo(x + 10, sy - 34); bx.lineTo(x + 10, sy - 6); bx.fill();
        bx.strokeStyle = '#1a0d06'; bx.lineWidth = 1.5; bx.stroke();
      }
      bx.fillStyle = '#6e5236'; bx.fillRect(0, sy - 30, W, 5); bx.fillRect(0, sy - 16, W, 5);
      // henhouse body
      const wg = bx.createLinearGradient(0, hy, 0, sy);
      wg.addColorStop(0, '#3a2212'); wg.addColorStop(0.55, '#5b371d'); wg.addColorStop(1, '#2d190c');
      bx.fillStyle = wg; bx.fillRect(L0, hy, R0 - L0, hh);
      bx.strokeStyle = 'rgba(18,8,4,0.65)'; bx.lineWidth = 2;
      for (let x = L0 + 34; x < R0; x += 34) { bx.beginPath(); bx.moveTo(x, hy); bx.lineTo(x, sy); bx.stroke(); }
      // golden straw inside henhouse
      bx.strokeStyle = '#e5b84b'; bx.lineWidth = 2.2;
      for (let x = L0 + 8; x < R0 - 8; x += 9) { bx.beginPath(); bx.moveTo(x, sy - 3); bx.lineTo(x + ((x * 13) % 15) - 7, sy - 9 - ((x * 7) % 6)); bx.stroke(); }
      // thick exterior wooden wall posts framing henhouse
      for (const px of [L0 - 10, R0]) {
        const pg = bx.createLinearGradient(px, 0, px + 10, 0);
        pg.addColorStop(0, '#2a160b'); pg.addColorStop(0.5, '#7a4b26'); pg.addColorStop(1, '#1d0e06');
        bx.fillStyle = pg; bx.fillRect(px, hy, 10, hh);
        bx.strokeStyle = '#120804'; bx.lineWidth = 2; bx.strokeRect(px, hy, 10, hh);
      }
      // garden grass along soil seam outside henhouse
      for (let x = 0; x < W; x += 3) {
        if (x > L0 - 14 && x < R0 + 14) continue;
        const h = 8 + ((x * 37) % 13); bx.strokeStyle = (x % 2) ? '#4f8f2e' : '#78b83c'; bx.lineWidth = 2;
        bx.beginPath(); bx.moveTo(x, sy + 1); bx.quadraticCurveTo(x + 2, sy - h / 2, x + ((x % 5) - 2), sy - h); bx.stroke();
      }
      bx.fillStyle = '#4e2d16'; bx.fillRect(L0 - 12, sy - 6, R0 - L0 + 24, 6);
      bx.fillStyle = '#120804'; bx.fillRect(0, sy - 2, W, 3);
    }

    // 2. TERRAIN LAYER: painterly comic soil, sculpted 3D stone/concrete, riveted metal, rich roots
    const [ter, tx] = mk(W, H); this.ter = ter; this.tx = tx;
    for (let mIdx = 0; mIdx < world.mats.length; mIdx++) {
      const m = world.mats[mIdx]; if (m.open) continue;
      const cells = []; for (let p = 0; p < world.grid.length; p++) if (world.grid[p] === mIdx) cells.push(p);
      if (!cells.length) continue;
      const soft = m.id === 'soil';
      const radii = cells.map(() => CELL * (soft ? 0.78 : 0.7) + R() * (soft ? 1.5 : 2.6));
      // Bold comic ink outline for non-soil materials
      if (!soft) {
        tx.fillStyle = m.ink || '#0e0708'; tx.beginPath();
        cells.forEach((p, k) => { const x = cx(p % COLS), y = cx((p / COLS) | 0), r = radii[k] + 2.7; tx.moveTo(x + r, y); tx.arc(x, y, r, 0, 6.2832); });
        tx.fill();
      }
      const [tmp, mx] = mk(W, H);
      const maskPath = () => { mx.beginPath(); cells.forEach((p, k) => { const x = cx(p % COLS), y = cx((p / COLS) | 0), r = radii[k]; mx.moveTo(x + r, y); mx.arc(x, y, r, 0, 6.2832); }); };
      mx.fillStyle = '#000'; maskPath(); mx.fill();
      mx.globalCompositeOperation = 'source-in';
      const img = this.imgs[m.texture];
      mx.fillStyle = img ? this.pat(mx, img, m.texScale) : '#6b4a2b'; mx.fillRect(0, 0, W, H);
      mx.globalCompositeOperation = 'source-atop';
      if (m.tint) { mx.fillStyle = m.tint; mx.fillRect(0, 0, W, H); }
      mx.globalCompositeOperation = 'screen'; mx.fillStyle = m.lift || 'rgb(40,36,40)'; mx.fillRect(0, 0, W, H);
      mx.globalCompositeOperation = 'destination-in'; mx.fillStyle = '#000'; maskPath(); mx.fill();
      mx.globalCompositeOperation = 'source-atop';

      if (soft) {
        // Organic geological soil strata bands to break up tile repetition & add rich hand-painted depth
        const strataCols = ['rgba(155,96,48,0.16)', 'rgba(64,32,16,0.18)', 'rgba(132,78,38,0.14)', 'rgba(46,22,12,0.19)'];
        for (let k = 0; k < 11; k++) {
          const y0 = sy + 20 + k * 74 + (R() - 0.5) * 18;
          const bh = 30 + R() * 44;
          mx.fillStyle = strataCols[k % strataCols.length];
          mx.beginPath(); mx.moveTo(0, y0);
          for (let x = 0; x <= W; x += 45) mx.lineTo(x, y0 + Math.sin(x * 0.013 + k * 1.9) * 15 + Math.cos(x * 0.027 - k) * 6);
          for (let x = W; x >= 0; x -= 45) mx.lineTo(x, y0 + bh + Math.sin(x * 0.014 + k * 2.3) * 13);
          mx.closePath(); mx.fill();
        }
        // Soft painterly earth mottling patches (breaks any remaining texture symmetry)
        for (let k = 0; k < 55; k++) {
          const px = R() * W, py = sy + R() * (H - sy), pr = 18 + R() * 36;
          const pg = mx.createRadialGradient(px, py, 2, px, py, pr);
          pg.addColorStop(0, k % 2 ? 'rgba(175,112,60,0.13)' : 'rgba(28,12,6,0.18)');
          pg.addColorStop(1, 'rgba(0,0,0,0)');
          mx.fillStyle = pg; mx.beginPath(); mx.arc(px, py, pr, 0, 6.2832); mx.fill();
        }
        // Warm topsoil sunlight bleed fading into cool deep earth
        const sg = mx.createLinearGradient(0, sy, 0, H);
        sg.addColorStop(0, 'rgba(235,168,88,0.16)');
        sg.addColorStop(0.18, 'rgba(120,68,30,0.04)');
        sg.addColorStop(0.75, 'rgba(18,8,12,0.14)');
        sg.addColorStop(1, 'rgba(8,3,10,0.34)');
        mx.fillStyle = sg; mx.fillRect(0, sy, W, H - sy);
        // Embedded painterly pebbles with top highlight & dark underside shadow
        const pebCols = ['#7e6855', '#967c63', '#625349', '#8a6246', '#56473d'];
        for (let k = 0; k < 135; k++) {
          const px = R() * W, py = sy + 12 + R() * (H - sy - 24);
          const rx = 2.2 + R() * 4.4, ry = 1.6 + R() * 2.9, rot = (R() - 0.5) * 1.4;
          mx.save(); mx.translate(px, py); mx.rotate(rot);
          mx.fillStyle = 'rgba(14,6,3,0.48)';
          mx.beginPath(); mx.ellipse(0.6, 1.3, rx + 0.6, ry + 0.5, 0, 0, 6.2832); mx.fill();
          mx.fillStyle = pebCols[k % pebCols.length];
          mx.beginPath(); mx.ellipse(0, 0, rx, ry, 0, 0, 6.2832); mx.fill();
          mx.fillStyle = 'rgba(245,220,185,0.32)';
          mx.beginPath(); mx.ellipse(-rx * 0.22, -ry * 0.28, rx * 0.55, ry * 0.36, 0, 0, 6.2832); mx.fill();
          mx.restore();
        }
        // Delicate subterranean rootlets near upper/mid layers
        mx.strokeStyle = 'rgba(140,86,44,0.36)'; mx.lineCap = 'round';
        for (let k = 0; k < 40; k++) {
          const px = R() * W, py = sy + 6 + R() * ((H - sy) * 0.65);
          mx.lineWidth = 0.9 + R() * 1.1;
          mx.beginPath(); mx.moveTo(px, py);
          mx.quadraticCurveTo(px + (R() - 0.5) * 26, py + 8 + R() * 18, px + (R() - 0.5) * 34, py + 16 + R() * 26);
          mx.stroke();
        }
      } else {
        // Non-soil sculpted 3D comic lighting (stone, bedrock, roots, metal)
        const lg = mx.createLinearGradient(0, 0, 0, H);
        lg.addColorStop(0, 'rgba(255,228,175,0.12)');
        lg.addColorStop(1, 'rgba(0,0,0,0.28)');
        mx.fillStyle = lg; mx.fillRect(0, 0, W, H);

        // Directional per-edge 3D bevels (sunlit top rim, deep bottom contact shadow, subtle side shading)
        const isConcrete = m.id === 'stone' || m.id === 'bedrock';
        for (let k = 0; k < cells.length; k++) {
          const p = cells[k], i = p % COLS, j = (p / COLS) | 0, x = cx(i), y = cx(j), r = radii[k];
          const topOpen = j === 0 || world.grid[p - COLS] !== mIdx;
          const botOpen = j === ROWS - 1 || world.grid[p + COLS] !== mIdx;
          const leftOpen = i === 0 || world.grid[p - 1] !== mIdx;
          const rightOpen = i === COLS - 1 || world.grid[p + 1] !== mIdx;
          if (topOpen) {
            mx.fillStyle = m.id === 'metal' ? 'rgba(235,248,255,0.44)' : m.id === 'roots' ? 'rgba(235,165,95,0.28)' : 'rgba(238,240,235,0.32)';
            mx.fillRect(x - CELL * 0.6, y - r, CELL * 1.2, 3.6);
          }
          if (botOpen) {
            mx.fillStyle = 'rgba(8,4,10,0.46)';
            mx.fillRect(x - CELL * 0.6, y + r - 4.2, CELL * 1.2, 4.8);
          }
          if (leftOpen) {
            mx.fillStyle = 'rgba(230,232,226,0.15)';
            mx.fillRect(x - r, y - CELL * 0.55, 3, CELL * 1.1);
          }
          if (rightOpen) {
            mx.fillStyle = 'rgba(10,6,14,0.26)';
            mx.fillRect(x + r - 3.2, y - CELL * 0.55, 3.4, CELL * 1.1);
          }
          // Subtle painterly color variation + cracks + comic cross-hatching on stone/concrete
          if (isConcrete) {
            if (R() < 0.3) {
              mx.fillStyle = R() < 0.5 ? 'rgba(215,222,230,0.08)' : 'rgba(15,12,20,0.12)';
              mx.beginPath(); mx.arc(x + (R() - 0.5) * 6, y + (R() - 0.5) * 6, 4 + R() * 5, 0, 6.2832); mx.fill();
            }
            if (R() < 0.14) {
              // Crisp hairline concrete crack
              mx.strokeStyle = 'rgba(14,10,16,0.45)'; mx.lineWidth = 1.0;
              mx.beginPath(); mx.moveTo(x - 4, y - 3); mx.lineTo(x + (R() - 0.5) * 5, y + 1); mx.lineTo(x + 4, y + 4); mx.stroke();
              mx.strokeStyle = 'rgba(240,242,245,0.18)'; mx.lineWidth = 0.8;
              mx.beginPath(); mx.moveTo(x - 3.5, y - 2.2); mx.lineTo(x + 4.4, y + 4.6); mx.stroke();
            }
            if (botOpen && R() < 0.55) {
              // Comic ink cross-hatching ticks along lower concrete shadow
              mx.strokeStyle = 'rgba(10,6,12,0.38)'; mx.lineWidth = 1.1;
              mx.beginPath(); mx.moveTo(x - 3, y + 1); mx.lineTo(x - 5, y + 5); mx.moveTo(x + 2, y + 1); mx.lineTo(x, y + 5); mx.stroke();
            }
            if (m.id === 'bedrock' && i % 4 === 0) {
              // Expansion-joint concrete seam lines
              mx.strokeStyle = 'rgba(12,10,18,0.38)'; mx.lineWidth = 1.2;
              mx.beginPath(); mx.moveTo(x - 5, y - 6); mx.lineTo(x - 5, y + 6); mx.stroke();
              mx.strokeStyle = 'rgba(220,230,240,0.16)'; mx.lineWidth = 0.9;
              mx.beginPath(); mx.moveTo(x - 3.8, y - 6); mx.lineTo(x - 3.8, y + 6); mx.stroke();
            }
          } else if (m.id === 'roots' && R() < 0.35) {
            // Twisted warm bark grain lines
            mx.strokeStyle = 'rgba(230,152,82,0.26)'; mx.lineWidth = 1.2;
            mx.beginPath(); mx.moveTo(x - 5, y - 2); mx.quadraticCurveTo(x, y - 5, x + 5, y - 1); mx.stroke();
          }
        }
      }

      if (m.id === 'metal') {
        // Brushed steel & warm rust plating sheen + diagonal reflection + 3D domed rivets
        mx.globalCompositeOperation = 'source-atop';
        const mg = mx.createLinearGradient(0, sy, 0, sy + 28);
        mg.addColorStop(0, 'rgba(210,228,245,0.38)');
        mg.addColorStop(0.45, 'rgba(125,148,170,0.24)');
        mg.addColorStop(0.75, 'rgba(148,72,32,0.30)');
        mg.addColorStop(1, 'rgba(26,34,46,0.45)');
        mx.fillStyle = mg; mx.fillRect(0, 0, W, H);
        // Diagonal metallic specular sheen bands
        mx.fillStyle = 'rgba(240,250,255,0.16)';
        for (let sx = 170; sx < 380; sx += 44) {
          mx.beginPath(); mx.moveTo(sx, sy - 4); mx.lineTo(sx + 16, sy - 4); mx.lineTo(sx + 2, sy + 32); mx.lineTo(sx - 14, sy + 32); mx.closePath(); mx.fill();
        }
        // Sheet-metal vertical plate seams + 3D domed rivets
        cells.forEach((p, k) => {
          const i = p % COLS, j = (p / COLS) | 0, x = cx(i), y = cx(j);
          if (i % 4 === 0) {
            mx.strokeStyle = 'rgba(12,16,24,0.6)'; mx.lineWidth = 1.4;
            mx.beginPath(); mx.moveTo(x - 6, y - 6); mx.lineTo(x - 6, y + 6); mx.stroke();
          }
          if (k % 2 === 0) {
            mx.fillStyle = 'rgba(8,10,16,0.55)'; mx.beginPath(); mx.arc(x + 0.8, y + 1.2, 2.5, 0, 6.2832); mx.fill();
            mx.fillStyle = '#c8d5e4'; mx.strokeStyle = '#121822'; mx.lineWidth = 1.1;
            mx.beginPath(); mx.arc(x, y, 2.3, 0, 6.2832); mx.fill(); mx.stroke();
            mx.fillStyle = '#ffffff'; mx.beginPath(); mx.arc(x - 0.7, y - 0.7, 0.85, 0, 6.2832); mx.fill();
          }
        });
      }
      if (m.id === 'wood') {
        // Chunky planks: horizontal grain, dark seams every 2 rows, nail heads
        mx.globalCompositeOperation = 'source-atop';
        cells.forEach((p) => {
          const i = p % COLS, j = (p / COLS) | 0, x = cx(i), y = cx(j);
          mx.strokeStyle = 'rgba(255,200,130,0.22)'; mx.lineWidth = 1; mx.beginPath(); mx.moveTo(x - 6, y - 2 + (i % 3)); mx.quadraticCurveTo(x, y - 4 + (i % 2) * 3, x + 6, y - 1); mx.stroke();
          if (j % 2 === 0) { mx.strokeStyle = 'rgba(30,12,2,0.7)'; mx.lineWidth = 1.6; mx.beginPath(); mx.moveTo(x - 6, y - 6); mx.lineTo(x + 6, y - 6); mx.stroke(); }
          if ((i * 7 + j * 3) % 9 === 0) { mx.fillStyle = '#d9d2c4'; mx.beginPath(); mx.arc(x, y + 1, 1.5, 0, 6.2832); mx.fill(); }
        });
      }
      if (m.id === 'rust_hatch') {
        // Rusty grate: dark gaps between orange-brown bars, bolts in the corners, rust drips
        mx.globalCompositeOperation = 'source-atop';
        const rg = mx.createLinearGradient(0, 0, W, H); rg.addColorStop(0, 'rgba(214,110,40,0.35)'); rg.addColorStop(1, 'rgba(90,36,10,0.35)'); mx.fillStyle = rg; mx.fillRect(0, 0, W, H);
        cells.forEach((p) => {
          const i = p % COLS, j = (p / COLS) | 0, x = cx(i), y = cx(j);
          mx.fillStyle = 'rgba(10,4,2,0.85)'; mx.fillRect(x - 2, y - 6, 4, 12); mx.fillRect(x - 6, y - 2, 12, 4);
          mx.fillStyle = 'rgba(255,170,90,0.5)'; mx.fillRect(x - 6, y - 6, 3, 3);
          if ((i + j) % 3 === 0) { mx.fillStyle = '#5a5048'; mx.beginPath(); mx.arc(x + 4, y + 4, 1.8, 0, 6.2832); mx.fill(); mx.fillStyle = '#d8c8b0'; mx.beginPath(); mx.arc(x + 3.6, y + 3.6, 0.7, 0, 6.2832); mx.fill(); }
          if ((i * 5 + j) % 4 === 0) { mx.fillStyle = 'rgba(160,60,14,0.8)'; mx.beginPath(); mx.moveTo(x - 1, y + 5); mx.quadraticCurveTo(x + 1, y + 9, x, y + 12); mx.quadraticCurveTo(x - 2, y + 9, x - 1, y + 5); mx.fill(); }
        });
      }
      if (m.id === 'hot_pipe' || m.id === 'cold_pipe') {
        // Steel boiler pipe: cylindrical highlight, flange rings every 6 cells
        mx.globalCompositeOperation = 'source-atop';
        cells.forEach((p) => {
          const i = p % COLS, x = cx(i), y = cx((p / COLS) | 0);
          const g = mx.createLinearGradient(0, y - 6, 0, y + 6); g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(0.4, 'rgba(160,170,185,0.15)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
          mx.fillStyle = g; mx.fillRect(x - 6, y - 6, 12, 12);
          if (i % 6 === 0) { mx.fillStyle = 'rgba(20,22,28,0.75)'; mx.fillRect(x - 2, y - 7, 4, 14); mx.fillStyle = 'rgba(230,235,240,0.5)'; mx.fillRect(x - 2, y - 7, 1.2, 14); }
        });
      }
      tx.drawImage(tmp, 0, 0, W, H);
    }

    // Overall depth shading over terrain
    tx.save(); tx.globalCompositeOperation = 'source-atop';
    const dg = tx.createLinearGradient(0, sy, 0, H);
    dg.addColorStop(0, 'rgba(255,205,130,0.06)');
    dg.addColorStop(0.18, 'rgba(0,0,0,0)');
    dg.addColorStop(1, 'rgba(5,0,10,0.34)');
    tx.fillStyle = dg; tx.fillRect(0, sy, W, H - sy);
    tx.restore();

    // 3. PRE-DUG TUNNELS: clean cutout + crisp comic ink rim + deep 3D ambient occlusion
    const openCells = [];
    for (let p = 0; p < world.grid.length; p++) {
      const j = (p / COLS) | 0;
      if (j >= world.surfaceRow && world.mats[world.grid[p]].open) openCells.push(p);
    }
    if (openCells.length) {
      tx.save();
      tx.globalCompositeOperation = 'destination-out';
      tx.beginPath();
      for (const p of openCells) {
        const x = cx(p % COLS), y = cx((p / COLS) | 0);
        tx.moveTo(x + 10.5, y); tx.arc(x, y, 10.5, 0, 6.2832);
      }
      tx.fill();
      // Paint clean comic ink edge + soft ambient occlusion ONLY around boundary open cells
      tx.globalCompositeOperation = 'source-atop';
      for (const p of openCells) {
        const i = p % COLS, j = (p / COLS) | 0;
        const edge = (i > 0 && !world.isOpenIdx(p - 1)) || (i < COLS - 1 && !world.isOpenIdx(p + 1)) ||
                     (j > 0 && !world.isOpenIdx(p - COLS)) || (j < ROWS - 1 && !world.isOpenIdx(p + COLS));
        if (!edge) continue;
        const x = cx(i), y = cx(j);
        // Deep soft AO
        const ao = tx.createRadialGradient(x, y, 9.5, x, y, 22);
        ao.addColorStop(0, 'rgba(12,5,3,0.68)');
        ao.addColorStop(0.28, 'rgba(12,5,3,0.34)');
        ao.addColorStop(1, 'rgba(12,5,3,0)');
        tx.fillStyle = ao; tx.beginPath(); tx.arc(x, y, 22, 0, 6.2832); tx.fill();
        // Crisp comic dark ink edge
        tx.strokeStyle = 'rgba(16,7,4,0.82)'; tx.lineWidth = 2.6;
        tx.beginPath(); tx.arc(x, y, 11.2, 0, 6.2832); tx.stroke();
      }
      tx.restore();
    }

    // grass fringe (drawn in front)
    const [fr, fx] = mk(W, 40); this.fringe = fr;
    for (let x = -4; x < W + 4; x += 2.2) {
      const h = 6 + R() * 14, lean = (R() - 0.5) * 8; fx.strokeStyle = R() < 0.5 ? 'rgba(30,60,25,0.95)' : 'rgba(55,95,35,0.9)'; fx.lineWidth = 1 + R() * 1.4;
      fx.beginPath(); fx.moveTo(x, 34); fx.quadraticCurveTo(x + lean * 0.3, 34 - h * 0.6, x + lean, 34 - h); fx.stroke();
    }
    fx.fillStyle = 'rgba(12,6,3,0.9)'; fx.fillRect(0, 33, W, 3);
  }
  carve(x, y, r, quiet) {
    const t = this.tx; t.save();
    t.globalCompositeOperation = 'destination-out'; t.beginPath(); t.arc(x, y, r, 0, 6.2832); t.fill();
    if (!quiet) { for (let k = 0; k < 2; k++) { const a = Math.random() * 6.28; t.beginPath(); t.arc(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, r * 0.32, 0, 6.2832); t.fill(); } }
    t.globalCompositeOperation = 'source-atop';
    // Deep 3D ambient occlusion around freshly dug tunnel
    const g = t.createRadialGradient(x, y, r - 1, x, y, r + 13);
    g.addColorStop(0, 'rgba(14,5,3,0.68)');
    g.addColorStop(0.28, 'rgba(12,5,3,0.34)');
    g.addColorStop(1, 'rgba(12,5,3,0)');
    t.fillStyle = g; t.beginPath(); t.arc(x, y, r + 13, 0, 6.2832); t.fill();
    // Crisp dark hand-inked comic rim
    t.strokeStyle = 'rgba(18,7,3,0.75)'; t.lineWidth = 2.4;
    t.beginPath(); t.arc(x, y, r + 0.8, 0, 6.2832); t.stroke();
    // Subtle warm catchlight on bottom tunnel ledge
    t.strokeStyle = 'rgba(225,165,100,0.16)'; t.lineWidth = 1.6;
    t.beginPath(); t.arc(x, y, r + 2.6, 0.35, 2.79); t.stroke();
    t.restore();
  }
  // ---------- particles ----------
  emit(type, x, y, n) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, s = Math.random();
      if (type === 'dirt') this.parts.push({ t: 'dirt', x, y, vx: Math.cos(a) * 90 * s, vy: Math.sin(a) * 90 * s - 40, g: 520, life: 0.5 + Math.random() * 0.4, size: 1.5 + Math.random() * 2.8, col: ['#5a3a22', '#3b2414', '#7a5634', '#2a1a0e'][k % 4] });
      else if (type === 'spark') this.parts.push({ t: 'spark', x, y, vx: Math.cos(a) * 240 * s, vy: Math.sin(a) * 240 * s - 60, g: 300, life: 0.25 + Math.random() * 0.35, size: 1.5, col: Math.random() < 0.75 ? '#fff27a' : '#ff3fd2' });
      else if (type === 'fluff') this.parts.push({ t: 'fluff', x, y, vx: Math.cos(a) * 60 * s, vy: Math.sin(a) * 60 * s - 30, g: -20, life: 0.9 + Math.random() * 0.8, size: 2 + Math.random() * 2.5, col: '#fffbe8' });
      else if (type === 'dust') this.parts.push({ t: 'dust', x: x + (Math.random() - 0.5) * 50, y, vx: (Math.random() - 0.5) * 120, vy: -Math.random() * 60, g: 40, life: 0.8 + Math.random() * 0.6, size: 6 + Math.random() * 10, col: 'rgba(120,95,70,0.35)' });
      else if (type === 'neon') this.parts.push({ t: 'spark', x, y, vx: Math.cos(a) * 160 * s, vy: Math.sin(a) * 160 * s, g: 0, life: 0.5 + Math.random() * 0.5, size: 2.5, col: ['#ffe600', '#ff2bd6', '#2bf0ff'][k % 3] });
    }
  }
  stepParts(dt) {
    for (const p of this.parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; }
    this.parts = this.parts.filter((p) => p.life > 0); if (this.parts.length > 600) this.parts.splice(0, this.parts.length - 600);
  }
  // ---------- frame ----------
  draw(world, view) {
    const ctx = this.ctx; this.time += view.dt;
    while (world.carves.length) { const c = world.carves.shift(); this.carve(c.x, c.y, c.r, c.pin); }
    let ox = 0, oy = 0;
    if (this.shake > 0) { ox = (Math.random() - 0.5) * this.shake * 14; oy = (Math.random() - 0.5) * this.shake * 14; this.shake = Math.max(0, this.shake - view.dt * 2.5); }
    const h = world.hero, fr = h.effects.frenzy > 0, come = h.effects.comedown > 0;
    if (come) { ox += Math.sin(this.time * 2.1) * 4; oy += Math.cos(this.time * 1.7) * 3; }
    if (fr) { ox += (Math.random() - 0.5) * 3; }
    ctx.setTransform(S, 0, 0, S, ox * S, oy * S);
    ctx.drawImage(this.back, 0, 0, W, H);
    ctx.drawImage(this.ter, 0, 0, W, H);
    this.drawCellar(world);
    this.drawHotPipes(world);
    this.drawColdPipes(world);
    this.drawWater(world);
    this.drawEntities(world);
    if (world.layout !== 'fullscreen' || world.level.grassFringe) ctx.drawImage(this.fringe, 0, world.surfaceRow * CELL - 34, W, 40);
    this.drawParts();
    this.drawLight(world);
    if (view.path) this.drawPath(world);
    this.drawHero(world, view);
    if (h.effects.vd41 > 0) this.drawOil(world);
    if (fr) this.drawFrenzy(world);
    if (come) { ctx.fillStyle = 'rgba(40,10,60,0.18)'; ctx.fillRect(0, 0, W, H); }
    ctx.drawImage(this.vig, 0, 0, W, H);
    if (this.flash > 0) { ctx.fillStyle = 'rgba(255,255,230,' + Math.min(0.8, this.flash) + ')'; ctx.fillRect(0, 0, W, H); this.flash -= view.dt * 2; }
    if (view.debug) this.drawDebug(world);
    ctx.setTransform(S, 0, 0, S, 0, 0);
  }
  // Level 2: rectangular brick root cellar (visual only). Room = level rect [32,63,13,14] -> x 384..540, y 756..924.
  drawCellar(world) {
    const img = this.imgs.cellar;
    if (!img || !world.entities.some((e) => e.variant === 'pumpkin')) return;
    const ctx = this.ctx;
    const x0 = 384, y0 = 756, x1 = 540, y1 = 924, w = x1 - x0, h = y1 - y0;
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    // painterly cellar art, scaled to cover the room (crop outer side walls a bit)
    const iw = img.width, ih = img.height;
    ctx.drawImage(img, iw * 0.06, ih * 0.0, iw * 0.88, ih * 0.97, x0, y0, w, h);
    // warm bulb glow
    const g = ctx.createRadialGradient(462, 790, 4, 462, 800, 120);
    g.addColorStop(0, 'rgba(255,214,120,0.42)'); g.addColorStop(0.5, 'rgba(255,170,70,0.16)'); g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h); ctx.globalCompositeOperation = 'source-over';
    // stone floor slab
    ctx.fillStyle = '#5a5048'; ctx.fillRect(x0, y1 - 12, w, 12);
    ctx.fillStyle = 'rgba(200,185,165,0.35)'; ctx.fillRect(x0, y1 - 12, w, 2);
    ctx.strokeStyle = 'rgba(20,12,8,0.7)'; ctx.lineWidth = 1.5;
    for (let x = x0 + 22; x < x1; x += 30) { ctx.beginPath(); ctx.moveTo(x, y1 - 12); ctx.lineTo(x - 4, y1); ctx.stroke(); }
    ctx.restore();
    // wooden ceiling beam across the top with an open gap on the upper-left (Pepa's entry)
    const gapA = x0 + 10, gapB = x0 + 52;
    const beam = (xa, xb) => {
      if (xb <= xa) return;
      const gr = ctx.createLinearGradient(0, y0 - 7, 0, y0 + 9);
      gr.addColorStop(0, '#8a5a30'); gr.addColorStop(0.5, '#6a3f1f'); gr.addColorStop(1, '#3e2210');
      ctx.fillStyle = gr; ctx.fillRect(xa, y0 - 7, xb - xa, 16);
      ctx.strokeStyle = '#140a05'; ctx.lineWidth = 2.5; ctx.strokeRect(xa, y0 - 7, xb - xa, 16);
      ctx.strokeStyle = 'rgba(230,170,100,0.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(xa + 3, y0 - 3); ctx.lineTo(xb - 3, y0 - 3); ctx.stroke();
    };
    beam(x0 - 3, gapA); beam(gapB, x1);
    // broken beam ends at the gap
    ctx.fillStyle = '#2a160a';
    ctx.beginPath(); ctx.moveTo(gapA, y0 - 7); ctx.lineTo(gapA + 5, y0 - 2); ctx.lineTo(gapA, y0 + 3); ctx.lineTo(gapA + 4, y0 + 9); ctx.lineTo(gapA, y0 + 9); ctx.closePath(); ctx.fill();
    // crisp rectangular brick frame outline
    ctx.strokeStyle = '#120806'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x0, y0 + 9); ctx.lineTo(x0, y1); ctx.lineTo(x1, y1); ctx.lineTo(x1, y0); ctx.stroke();
    ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(gapA, y0); ctx.moveTo(gapB, y0); ctx.lineTo(x1, y0); ctx.stroke();
  }
  cellarMask(carved) {
    if (!this.cmCv) { const [c, x] = mk(W, H); this.cmCv = c; this.cmCx = x; }
    const m = this.cmCx;
    m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, W, H);
    m.fillStyle = '#fff'; m.fillRect(0, 0, W, H);
    if (carved) { m.globalCompositeOperation = 'destination-out'; m.drawImage(this.ter, 0, 0, W, H); }
    m.globalCompositeOperation = 'source-over';
    return this.cmCv;
  }
  // ---------- High-res organic metaball fluid renderer (Water + Viscous Golden Egg Yolks) ----------
  drawWater(world) {
    const w = world.water, yk = world.yolk, el = world.elec, t = this.time;
    const vw = this.visW, vy = this.visY;
    let anyW = false, anyY = false;
    // Temporally smooth fluid densities so falling streams stay continuous without altering physics
    for (let p = 0; p < w.length; p++) {
      const tw = w[p] > 0.008 ? Math.min(1.2, w[p]) : 0;
      const nw = tw > vw[p] ? vw[p] + (tw - vw[p]) * 0.82 : vw[p] * 0.56 + tw * 0.44;
      vw[p] = nw > 0.015 ? nw : 0;
      if (vw[p] > 0.025) anyW = true;
      if (yk) {
        const ty = yk[p] > 0.008 ? Math.min(1.2, yk[p]) : 0;
        const ny = ty > vy[p] ? vy[p] + (ty - vy[p]) * 0.84 : vy[p] * 0.68 + ty * 0.32;
        vy[p] = ny > 0.015 ? ny : 0;
        if (vy[p] > 0.02) anyY = true;
      }
    }
    if (!anyW && !anyY) return;
    if (anyW) this.renderMetaballWater(world, vw, el, t);
    if (anyY) this.renderMetaballYolk(world, vy, t);
  }
  renderMetaballWater(world, vw, el, t) {
    const fx = this.fx, blob = this.blob;
    fx.globalCompositeOperation = 'source-over';
    fx.clearRect(0, 0, FW, FH);
    fx.globalCompositeOperation = 'lighter';
    let minY = FH, maxY = 0;
    const surfCells = [], fallCells = [], poolCells = [];

    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        const p = j * COLS + i;
        let v = vw[p];
        const open = world.isOpenIdx(p);
        // Multi-cell vertical stream bridging (up to 5 open cells) -> continuous rushing waterfalls, zero disconnected dots!
        let bridged = false;
        if (open && v < 0.14) {
          let up = 0, dn = 0;
          for (let k = 1; k <= 5 && j - k >= 0; k++) {
            const idx = (j - k) * COLS + i;
            if (!world.isOpenIdx(idx)) break;
            if (vw[idx] > 0.06) { up = vw[idx]; break; }
          }
          if (up > 0) {
            for (let k = 1; k <= 5 && j + k < ROWS; k++) {
              const idx = (j + k) * COLS + i;
              if (!world.isOpenIdx(idx)) break;
              if (vw[idx] > 0.06) { dn = vw[idx]; break; }
            }
          }
          if (up > 0 && dn > 0) { v = Math.max(v, Math.min(0.75, (up + dn) * 0.55)); bridged = true; }
        }
        if (v < 0.025) continue;
        const bx = i * FS + 2, by = j * FS + 2;
        const hasAbove = j > 0 && vw[p - COLS] > 0.12;
        const hasAbove2 = j > 1 && vw[p - COLS * 2] > 0.08;
        const hasBelow = j < ROWS - 1 && vw[p + COLS] > 0.06;
        const hasLeft = i > 0 && vw[p - 1] > 0.12;
        const hasRight = i < COLS - 1 && vw[p + 1] > 0.12;
        const falling = bridged || (!hasLeft && !hasRight && (hasBelow || (j < ROWS - 1 && world.isOpenIdx(p + COLS) && vw[p + COLS] < 0.65)));

        const waveY = !hasAbove && !hasAbove2 ? Math.sin(t * 4.8 + i * 0.72) * 0.85 : 0;
        const swayX = falling ? Math.sin(t * 8.5 - j * 0.55 + i) * 0.55 : 0;
        const r = falling ? 3.5 + Math.min(1, v) * 2.1 : 4.2 + Math.min(1, v) * 3.0;
        fx.globalAlpha = Math.min(0.95, 0.5 + v * 0.46);
        fx.drawImage(blob, bx + swayX - r, by + waveY - r, r * 2, r * 2);

        if (hasRight) {
          const r2 = 3.9 + Math.min(1, (v + vw[p + 1]) * 0.5) * 2.5;
          fx.globalAlpha = 0.66;
          fx.drawImage(blob, bx + 2 - r2, by + waveY - r2, r2 * 2, r2 * 2);
        }
        if (hasBelow || falling) {
          const r3 = falling ? 3.4 + Math.min(1, v) * 1.7 : 4.6;
          fx.globalAlpha = falling ? 0.56 : 0.72;
          fx.drawImage(blob, bx + swayX * 0.8 - r3, by + 2 - r3, r3 * 2, r3 * 2);
        }

        if (by - 10 < minY) minY = Math.max(0, (by - 10) | 0);
        if (by + 10 > maxY) maxY = Math.min(FH - 1, (by + 10) | 0);
        if (!hasAbove && !hasAbove2 && v > 0.25 && (hasLeft || hasRight)) surfCells.push(p);
        else if (falling && v > 0.08) fallCells.push(p);
        else if (hasAbove && hasBelow && hasLeft && hasRight && v > 0.68) poolCells.push(p);
      }
    }
    fx.globalAlpha = 1;
    fx.globalCompositeOperation = 'source-over';
    if (maxY <= minY) return;

    const bh = maxY - minY + 1;
    const img = fx.getImageData(0, minY, FW, bh);
    const d = img.data;
    const fl = Math.random() < 0.5;
    const colD = this.colDepth; colD.fill(0);

    const al = new Uint8Array(FW * bh);
    for (let k = 0, o = 3; k < al.length; k++, o += 4) al[k] = d[o];

    for (let y = 0; y < bh; y++) {
      const gy = minY + y, row = y * FW, jCell = (gy >> 2);
      for (let x = 0; x < FW; x++) {
        const idx = row + x, a = al[idx], o = idx * 4;
        if (a < 74) { d[o + 3] = 0; colD[x] = 0; continue; }
        const depth = ++colD[x];
        const iCell = (x >> 2);
        const isElec = el && el[jCell * COLS + iCell];
        if (isElec) {
          d[o] = fl ? 255 : 180; d[o + 1] = fl ? 245 : 255; d[o + 2] = 95; d[o + 3] = 242;
          continue;
        }
        if (a < 98) {
          d[o] = 8; d[o + 1] = 48; d[o + 2] = 88;
          d[o + 3] = Math.min(246, ((a - 74) / 24) * 246);
          continue;
        }
        const nx = (x > 0 ? al[idx - 1] : a) - (x < FW - 1 ? al[idx + 1] : a);
        const ny = (y > 0 ? al[idx - FW] : 0) - (y < bh - 1 ? al[idx + FW] : a);
        const spec = (-nx * 0.65 - ny * 0.76) * 0.012;

        // Authentic undulating swimming-pool caustic light ribbons (wavy bright ridges, NOT polka dots!)
        const w1 = Math.sin(x * 0.14 + gy * 0.06 - t * 2.8 + Math.sin(gy * 0.08 + t * 1.4) * 1.6);
        const w2 = Math.sin(x * 0.09 - gy * 0.08 + t * 2.1 + Math.cos(x * 0.07 - t * 1.2) * 1.4);
        const ridge = Math.max(0, 1 - Math.abs(w1 + w2 * 0.65));
        const cGlow = ridge * ridge * ridge * 58;

        const df = Math.min(1, depth / 38);
        let r = 36 * (1 - df) + 10 * df + cGlow * 0.55;
        let g = 204 * (1 - df) + 92 * df + cGlow * 0.92;
        let b = 248 * (1 - df) + 174 * df + cGlow * 0.85;

        const waveMod = Math.sin(x * 0.32 + t * 5.0) * 0.7;
        if (depth <= 2 + waveMod) {
          r = 216 + (depth === 1 ? 36 : 0);
          g = 250;
          b = 255;
        } else if (depth <= 5) {
          r += 44; g += 36; b += 18;
        }

        if (spec > 0.22) {
          const s = Math.min(1, (spec - 0.22) * 1.9);
          r += (248 - r) * s * 0.86;
          g += (253 - g) * s * 0.86;
          b += (255 - b) * s * 0.86;
        }

        d[o] = r > 255 ? 255 : r;
        d[o + 1] = g > 255 ? 255 : g;
        d[o + 2] = b > 255 ? 255 : b;
        d[o + 3] = Math.min(234, 186 + df * 48);
      }
    }
    fx.putImageData(img, 0, minY);

    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fc, 0, minY, FW, bh, 0, minY * 3, W, bh * 3);

    ctx.strokeStyle = 'rgba(238,253,255,0.78)'; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
    for (let k = 0; k < surfCells.length; k += 2) {
      const p = surfCells[k], sx = (p % COLS) * CELL, sy = ((p / COLS) | 0) * CELL + 2.5 + Math.sin(t * 4.8 + (p % COLS) * 0.72) * 2.0;
      ctx.beginPath(); ctx.moveTo(sx + 1, sy); ctx.quadraticCurveTo(sx + 6, sy - 1.6, sx + 11, sy); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220,250,255,0.72)'; ctx.lineWidth = 1.8;
    for (let k = 0; k < fallCells.length; k++) {
      const p = fallCells[k], fx0 = cx(p % COLS) + Math.sin(t * 8 + k) * 2.0, fy0 = ((p / COLS) | 0) * CELL;
      const ph = ((t * 4.0 + k * 0.37) % 1);
      ctx.beginPath(); ctx.moveTo(fx0, fy0 + ph * 6); ctx.lineTo(fx0, fy0 + ph * 6 + 7); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(215,248,255,0.52)'; ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
    for (let k = 0; k < poolCells.length; k++) {
      const p = poolCells[k], i = p % COLS, j = (p / COLS) | 0;
      if (((i * 73 + j * 139) & 15) !== 0) continue;
      const ph = ((t * 0.55 + (i * 0.17 + j * 0.23)) % 1);
      const bx = cx(i) + Math.sin(t * 2.6 + i + j) * 3.2;
      const by = cx(j) + 5 - ph * 11;
      const br = 1.2 + ((i + j) % 3) * 0.5;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.2832); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  renderMetaballYolk(world, vy, t) {
    const fx = this.fx, blob = this.blob;
    fx.globalCompositeOperation = 'source-over';
    fx.clearRect(0, 0, FW, FH);
    fx.globalCompositeOperation = 'lighter';
    let minY = FH, maxY = 0;
    const streamCells = [], poolTopCells = [];

    for (let j = 0; j < ROWS; j++) {
      for (let i = 0; i < COLS; i++) {
        const p = j * COLS + i;
        let v = vy[p];
        const open = world.isOpenIdx(p);
        let inStream = false;
        if (open) {
          let up = 0, dn = 0;
          for (let k = 1; k <= 6 && j - k >= 0; k++) {
            const idx = (j - k) * COLS + i;
            if (!world.isOpenIdx(idx)) break;
            if (vy[idx] > 0.04) { up = vy[idx]; break; }
          }
          if (up > 0) {
            for (let k = 1; k <= 6 && j + k < ROWS; k++) {
              const idx = (j + k) * COLS + i;
              if (!world.isOpenIdx(idx)) break;
              if (vy[idx] > 0.04) { dn = vy[idx]; break; }
            }
          }
          if (up > 0 && dn > 0) {
            inStream = true;
            const pulse = 0.65 + 0.35 * Math.sin(t * 4.2 - j * 0.48 + i * 1.4);
            v = Math.max(v, Math.min(0.88, Math.max(up, dn) * 0.85 * pulse));
          }
        }
        if (v < 0.02) continue;

        const hasAbove = j > 0 && vy[p - COLS] > 0.05;
        const hasBelowSolid = j === ROWS - 1 || !world.isOpenIdx(p + COLS);
        const hasLeft = i > 0 && vy[p - 1] > 0.1;
        const hasRight = i < COLS - 1 && vy[p + 1] > 0.1;
        const pooled = hasBelowSolid || (j < ROWS - 1 && vy[p + COLS] > 0.68 && (hasLeft || hasRight));
        const streaming = !pooled && (inStream || (j < ROWS - 1 && world.isOpenIdx(p + COLS) && vy[p + COLS] < 0.55));

        const bx = i * FS + 2, by = j * FS + 2;
        if (streaming) {
          const glob = 0.82 + 0.28 * Math.sin(t * 3.8 - j * 0.55 + i * 1.7);
          const swayX = Math.sin(t * 2.8 - j * 0.38 + i * 0.9) * 0.9;
          const r = (3.4 + Math.min(1, v) * 2.3) * glob;
          fx.globalAlpha = Math.min(0.95, 0.54 + v * 0.4);
          fx.drawImage(blob, bx + swayX - r, by - r, r * 2, r * 2);
          const rN = r * 0.88;
          fx.globalAlpha = 0.62;
          fx.drawImage(blob, bx + swayX * 0.85 - rN, by + 2 - rN, rN * 2, rN * 2);
          if (v > 0.12 && (i + j) % 2 === 0) streamCells.push(p);
        } else {
          const r = 4.4 + Math.min(1, v) * 3.1;
          fx.globalAlpha = Math.min(0.96, 0.58 + v * 0.4);
          fx.drawImage(blob, bx - r, by - r, r * 2, r * 2);
          if (hasRight) {
            const r2 = 4.2 + Math.min(1, (v + vy[p + 1]) * 0.5) * 2.6;
            fx.globalAlpha = 0.72;
            fx.drawImage(blob, bx + 2 - r2, by - r2, r2 * 2, r2 * 2);
          }
          if (!hasAbove && v > 0.25) poolTopCells.push(p);
        }
        if (by - 11 < minY) minY = Math.max(0, (by - 11) | 0);
        if (by + 11 > maxY) maxY = Math.min(FH - 1, (by + 11) | 0);
      }
    }
    fx.globalAlpha = 1;
    fx.globalCompositeOperation = 'source-over';
    if (maxY <= minY) return;

    const bh = maxY - minY + 1;
    const img = fx.getImageData(0, minY, FW, bh);
    const d = img.data;
    const al = new Uint8Array(FW * bh);
    for (let k = 0, o = 3; k < al.length; k++, o += 4) al[k] = d[o];

    for (let y = 0; y < bh; y++) {
      const gy = minY + y, row = y * FW;
      for (let x = 0; x < FW; x++) {
        const idx = row + x, a = al[idx], o = idx * 4;
        if (a < 66) { d[o + 3] = 0; continue; }
        if (a < 94) {
          d[o] = 115; d[o + 1] = 44; d[o + 2] = 4;
          d[o + 3] = Math.min(252, ((a - 66) / 28) * 252);
          continue;
        }
        const nx = (x > 0 ? al[idx - 1] : a) - (x < FW - 1 ? al[idx + 1] : a);
        const ny = (y > 0 ? al[idx - FW] : 0) - (y < bh - 1 ? al[idx + FW] : a);
        const spec = (-nx * 0.65 - ny * 0.76) * 0.015;
        const rimT = Math.min(1, (a - 94) / 46);
        const swirl = Math.sin(x * 0.16 - gy * 0.12 + t * 2.2) * 0.5 + 0.5;

        let r = 236 * (1 - rimT) + 255 * rimT;
        let g = 116 * (1 - rimT) + (196 + swirl * 28) * rimT;
        let b = 6 * (1 - rimT) + (22 + swirl * 22) * rimT;

        if (spec > 0.16) {
          const s = Math.min(1, (spec - 0.16) * 2.4);
          const s2 = s * s;
          r += (255 - r) * s2 * 0.96;
          g += (252 - g) * s2 * 0.92;
          b += (220 - b) * s2 * 0.88;
        }

        d[o] = r > 255 ? 255 : r;
        d[o + 1] = g > 255 ? 255 : g;
        d[o + 2] = b > 255 ? 255 : b;
        d[o + 3] = 248;
      }
    }
    fx.putImageData(img, 0, minY);

    const ctx = this.ctx;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fc, 0, minY, FW, bh, 0, minY * 3, W, bh * 3);

    ctx.strokeStyle = 'rgba(255,253,225,0.85)'; ctx.lineWidth = 2.3; ctx.lineCap = 'round';
    for (let k = 0; k < streamCells.length; k += 2) {
      const p = streamCells[k], i = p % COLS, j = (p / COLS) | 0;
      const sx = cx(i) - 2.4 + Math.sin(t * 2.8 - j * 0.38 + i * 0.9) * 2.2;
      const sy = j * CELL + ((t * 22 + k * 7) % 10);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 0.4, sy + 8.5); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,252,218,0.78)'; ctx.lineWidth = 2.1;
    for (let k = 0; k < poolTopCells.length; k += 2) {
      const p = poolTopCells[k], sx = (p % COLS) * CELL + 2, sy = ((p / COLS) | 0) * CELL + 3.5;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 4, sy - 1.5, sx + 8, sy); ctx.stroke();
    }
    ctx.restore();
  }
  drawOil(world) {
    const ctx = this.ctx, h = world.hero, t = this.time; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, 30); g.addColorStop(0, 'rgba(80,160,255,0.28)'); g.addColorStop(0.6, 'rgba(255,200,60,0.14)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(h.x, h.y, 30, 0, 6.3); ctx.fill();
    for (let k = 0; k < 9; k++) { const a = t * 2.4 + k * 0.7, rr = 14 + 6 * Math.sin(t * 3 + k); ctx.fillStyle = k % 2 ? 'rgba(255,215,80,0.75)' : 'rgba(110,190,255,0.75)'; ctx.beginPath(); ctx.arc(h.x + Math.cos(a) * rr, h.y + Math.sin(a) * rr * 0.7, 1.6, 0, 6.3); ctx.fill(); }
    ctx.restore();
  }
  drawHotPipes(world) {
    const hp = world.mi.hot_pipe; if (hp == null) return; const ctx = this.ctx, t = this.time;
    if (!this._hpCells || this._hpTick !== world.tick) { this._hpTick = world.tick; this._hpCells = []; for (let p = 0; p < world.grid.length; p++) if (world.grid[p] === hp) this._hpCells.push(p); }
    if (!this._hpCells.length) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of this._hpCells) {
      const i = p % COLS, j = (p / COLS) | 0, x = cx(i), y = cx(j), pulse = 0.55 + 0.25 * Math.sin(t * 5 + i * 0.6);
      ctx.fillStyle = 'rgba(255,' + (70 + ((i * 13) % 50)) + ',10,' + pulse.toFixed(2) + ')'; ctx.fillRect(x - 6, y - 5, 12, 10);
      ctx.fillStyle = 'rgba(255,220,120,' + (pulse * 0.45).toFixed(2) + ')'; ctx.fillRect(x - 6, y - 3, 12, 2);
      if (i % 3 === 0) { const g = ctx.createRadialGradient(x, y, 1, x, y, 22); g.addColorStop(0, 'rgba(255,90,20,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - 22, y - 22, 44, 44); }
      if (i % 5 === 0) { const k = (t * 0.7 + i * 0.13) % 1; ctx.strokeStyle = 'rgba(255,200,150,' + (0.25 * (1 - k)).toFixed(2) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.quadraticCurveTo(x + 5 * Math.sin(t * 3 + i), y - 12 - k * 10, x, y - 18 - k * 16); ctx.stroke(); }
    }
    ctx.restore();
  }
  drawColdPipes(world) {
    const cp = world.mi.cold_pipe; if (cp == null) return; const ctx = this.ctx, t = this.time;
    if (!this._cpCells || this._cpTick !== world.tick) { this._cpTick = world.tick; this._cpCells = []; for (let p = 0; p < world.grid.length; p++) if (world.grid[p] === cp) this._cpCells.push(p); }
    if (!this._cpCells.length) return;
    ctx.save();
    for (const p of this._cpCells) {
      const i = p % COLS, j = (p / COLS) | 0, x = cx(i), y = cx(j), shimmer = 0.45 + 0.2 * Math.sin(t * 3.5 + i * 0.7 + j * 0.4);
      ctx.fillStyle = 'rgba(72,196,255,' + shimmer.toFixed(2) + ')'; ctx.fillRect(x - 6, y - 5, 12, 10);
      ctx.fillStyle = 'rgba(215,246,255,' + (shimmer * 0.65).toFixed(2) + ')'; ctx.fillRect(x - 6, y - 4, 12, 2);
      if ((i + j) % 4 === 0) {
        ctx.fillStyle = 'rgba(230,250,255,0.85)';
        ctx.fillRect(x - 2, y - 6, 3, 2);
        ctx.fillRect(x + 2, y + 4, 2, 2);
      }
      if (i % 6 === 0) {
        const k = (t * 0.55 + i * 0.17) % 1;
        ctx.fillStyle = 'rgba(180,235,255,' + (0.28 * (1 - k)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x + Math.sin(t * 2 + i) * 2, y + 6 + k * 9, 1.8, 0, 6.2832); ctx.fill();
      }
    }
    ctx.restore();
  }
  drawEntities(world) {
    const ctx = this.ctx, I = this.imgs, t = this.time;
    for (const e of world.entities) {
      if (e.done && e.type !== 'pin') continue;
      const spriteKey = e.variant === 'pumpkin' ? 'pumpkin' : e.def.sprite;
      const img = I[spriteKey];
      ctx.save(); ctx.translate(e.x, e.y);
      if (e.def.glow && !e.done) {
        const gr = e.variant === 'pumpkin' ? 54 : 34;
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, gr); g.addColorStop(0, e.def.glow); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, gr, 0, 6.3); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
      }
      if (e.type === 'fluff') { ctx.translate(0, Math.sin(t * 2 + e.x) * 2); ctx.rotate(Math.sin(t * 1.3 + e.y) * 0.12); }
      if (e.type === 'nest' && world.goalsComplete() && world.status === 'play') { const s = 1 + Math.sin(t * 6) * 0.045; ctx.scale(s, s); }
      if (e.type === 'boulder') { if (e.state === 'wobble') ctx.rotate(Math.sin(t * 45) * 0.08); if (e.state === 'fall') ctx.rotate(e.y * 0.01); }
      if (e.variant === 'pumpkin') ctx.translate(8, 2);
      if (img) {
        let w, hh;
        if (e.variant === 'pumpkin') { w = 92; hh = w * img.height / img.width; }
        else if (e.def.h) { hh = e.def.h; w = hh * img.width / img.height; }
        else { w = e.def.w || e.r * 2.3; hh = w * img.height / img.width; }
        if (e.type === 'boulder') { w = e.r * 2.5; hh = w * img.height / img.width; }
        ctx.drawImage(img, -w / 2, -hh / 2, w, hh);
        const rim = this.rimSprite(img);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45; ctx.drawImage(rim, -w / 2, -hh / 2, w, hh); ctx.restore();
        if (e.variant === 'pumpkin') this.drawPumpkinOverlay(ctx, world, t);
        if (e.type === 'pepa_bowl' && world.yolkFill > 0.02) {
          const f = Math.min(1, world.yolkFill);
          // Glossy rising golden yolk pool right inside Pepa's bowl rim
          const rx = 20 + f * 12, ry = 5 + f * 3.5, py = -6 - f * 5 + Math.sin(t * 4.2) * 0.7;
          const yg = ctx.createRadialGradient(-rx * 0.25, py - 2, 2, 0, py, rx);
          yg.addColorStop(0, '#ffe868'); yg.addColorStop(0.65, '#ffba08'); yg.addColorStop(1, '#d96b06');
          ctx.fillStyle = yg; ctx.strokeStyle = '#742e04'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.ellipse(0, py, rx, ry, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
          // Wet glossy cream highlight crescent
          ctx.strokeStyle = 'rgba(255,253,225,0.88)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.ellipse(-rx * 0.18, py - ry * 0.22, rx * 0.52, ry * 0.38, -0.1, 3.4, 5.4); ctx.stroke();
          // Golden yolk fill bar above bowl
          ctx.fillStyle = 'rgba(18,10,6,0.82)'; ctx.strokeStyle = '#ffe600'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(-34, -46, 68, 12, 6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffbe0b';
          ctx.beginPath(); ctx.roundRect(-32, -44, Math.max(4, 64 * f), 8, 4); ctx.fill();
        }
      } else this.drawIcon(ctx, e, t);
      ctx.restore();
    }
  }
  drawPumpkinOverlay(ctx, world, t) {
    // Readable prize ribbon tag ("1. MÍSTO") on the county-fair rosette
    ctx.save();
    ctx.translate(22, -4);
    ctx.rotate(0.1);
    ctx.fillStyle = '#ffe27a'; ctx.strokeStyle = '#180c06'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-24, -10, 48, 17, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2a0f04'; ctx.font = '900 9.5px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((window.SYCAK_TAG || '1. MÍSTO'), 0, -1);
    ctx.restore();
    // Victory gag: Pepa's solid dark bushy tail (no raccoon rings!) sticking out + Zzz snoring bubbles
    if (world.status === 'won') {
      ctx.save();
      const wag = Math.sin(t * 4.5) * 0.14;
      ctx.translate(-12, 8);
      ctx.rotate(-0.55 + wag);
      // Solid dark brown-charcoal bushy weasel/marten tail
      ctx.fillStyle = '#241711'; ctx.strokeStyle = '#0d0705'; ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-18, -12, -38, -16, -46, -4);
      ctx.bezierCurveTo(-50, 5, -36, 15, -18, 12);
      ctx.bezierCurveTo(-8, 10, -2, 6, 0, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Subtle warm fur highlight along upper edge of tail
      ctx.strokeStyle = 'rgba(130,88,58,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-6, -3); ctx.quadraticCurveTo(-24, -10, -39, -3); ctx.stroke();
      ctx.restore();
      // Floating Zzz snoring bubbles rising from the pumpkin
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.7 + k * 0.33) % 1;
        const zx = -8 + Math.sin(ph * 5 + k) * 9 + k * 7;
        const zy = -34 - ph * 44;
        const a = Math.sin(ph * Math.PI);
        ctx.save(); ctx.globalAlpha = a * 0.95;
        ctx.font = '900 ' + Math.round(13 + ph * 9) + 'px Bangers, sans-serif';
        ctx.textAlign = 'center'; ctx.lineWidth = 3.5; ctx.strokeStyle = '#12080a'; ctx.fillStyle = '#ffe600';
        ctx.strokeText('Z', zx, zy); ctx.fillText('Z', zx, zy);
        ctx.restore();
      }
    }
  }
  drawIcon(ctx, e, t) { // vector placeholders for not-yet-painted items (lab / later levels)
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#120a06';
    if (e.type === 'coffee') { ctx.fillStyle = '#2a170c'; ctx.beginPath(); ctx.ellipse(0, 4, 14, 7, 0, 0, 6.3); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#5b3a22'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc(-8 + k * 3.2, 1 + (k % 2) * 3, 2, 0, 6.3); ctx.fill(); } ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(-3, -6); ctx.quadraticCurveTo(0, -12 + Math.sin(t * 4) * 2, -2, -18); ctx.stroke(); }
    else if (e.type === 'vd41') {
      ctx.rotate(-0.18 + Math.sin(t * 2.2) * 0.06); ctx.lineWidth = 2.4; ctx.strokeStyle = '#08101c';
      const cg = ctx.createLinearGradient(-10, 0, 10, 0); cg.addColorStop(0, '#0f2f8a'); cg.addColorStop(0.35, '#3d7bff'); cg.addColorStop(0.55, '#8fb6ff'); cg.addColorStop(1, '#122f7a');
      ctx.fillStyle = cg; rrPath(ctx, -10, -16, 20, 34, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd21a'; ctx.fillRect(-10, -5, 20, 11); ctx.strokeRect(-10, -5, 20, 11);
      ctx.fillStyle = '#c9ced8'; rrPath(ctx, -6, -22, 12, 7, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#e8121e'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(4, -20); ctx.lineTo(19, -27); ctx.stroke();
      ctx.fillStyle = '#0a1430'; ctx.font = '900 7px Nunito'; ctx.textAlign = 'center'; ctx.fillText('VD-41', 0, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(-7, -14, 2.5, 26);
      for (let k = 0; k < 3; k++) { const a = (t * 1.6 + k / 3) % 1; ctx.fillStyle = 'rgba(' + (k % 2 ? '255,210,60' : '90,170,255') + ',' + (0.7 * (1 - a)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(19 + a * 14, -27 - a * 8 + k * 3, 1.5 + a * 3, 0, 6.3); ctx.fill(); }
    }
    else if (e.type === 'gum') { ctx.fillStyle = '#ff6fc8'; ctx.beginPath(); ctx.ellipse(0, 0, 11, 8, 0.3, 0, 6.3); ctx.fill(); ctx.stroke(); }
    else if (e.type === 'paintcan') { ctx.fillStyle = '#9aa3ad'; ctx.fillRect(-11, -12, 22, 24); ctx.strokeRect(-11, -12, 22, 24); ctx.fillStyle = '#ff2bd6'; ctx.fillRect(-11, -12, 22, 6); ctx.fillStyle = '#ffe600'; ctx.beginPath(); ctx.arc(0, 3, 5, 0, 6.3); ctx.fill(); ctx.strokeStyle = 'rgba(255,43,214,0.6)'; ctx.beginPath(); for (let k = 0; k < 3; k++) { ctx.moveTo(-6 + k * 6, -14); ctx.quadraticCurveTo(-10 + k * 6, -22, -4 + k * 6 + Math.sin(t * 3 + k) * 3, -30); } ctx.stroke(); }
    else if (e.type === 'source' || e.type === 'leak') {
      // Gritty comic green garden irrigation hose with brass collar & animated water stream
      ctx.fillStyle = '#2d5e34'; ctx.strokeStyle = '#0e160d'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(-20, -18, 40, 14, 5); ctx.fill(); ctx.stroke();
      // Pipe highlight
      ctx.fillStyle = 'rgba(130,210,120,0.35)'; ctx.fillRect(-17, -15, 34, 4);
      // Brass nozzle collar pointing down
      ctx.fillStyle = '#c8922c';
      ctx.beginPath(); ctx.roundRect(-10, -6, 20, 11, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1b1208'; ctx.fillRect(-6, 3, 12, 4);
      if (e.plugged) {
        ctx.fillStyle = '#ff6fc8'; ctx.beginPath(); ctx.arc(0, 5, 6, 0, 6.3); ctx.fill(); ctx.stroke();
      } else {
        // Animated dripping/streaming water jet below nozzle
        const g = ctx.createLinearGradient(0, 5, 0, 34);
        g.addColorStop(0, 'rgba(140,225,255,0.92)'); g.addColorStop(1, 'rgba(40,145,220,0.18)');
        ctx.fillStyle = g;
        const w0 = 5 + Math.sin(t * 14) * 1.2;
        ctx.beginPath(); ctx.moveTo(-w0, 5); ctx.lineTo(w0, 5); ctx.lineTo(w0 * 1.35, 34); ctx.lineTo(-w0 * 1.35, 34); ctx.closePath(); ctx.fill();
        // Falling droplets
        ctx.fillStyle = 'rgba(190,240,255,0.95)';
        for (let k = 0; k < 3; k++) {
          const ph = (t * 2.4 + k * 0.33) % 1;
          ctx.beginPath(); ctx.arc(Math.sin(t * 7 + k * 2) * 3, 8 + ph * 26, 2.2 - ph * 0.8, 0, 6.3); ctx.fill();
        }
      }
    }
    else if (e.type === 'pin') {
      const anim = e.done ? (e.pullAnim || 0) : 0;
      if (anim >= 1) return;
      const dir = e.dir || [-1, 0];
      const slide = anim * 95;
      ctx.save();
      ctx.translate(dir[0] * slide, dir[1] * slide);
      ctx.globalAlpha = 1 - anim * 0.85;
      // Metallic rod spanning the pinbar rect
      if (e.rect) {
        const [rx, ry, rw, rh] = e.rect;
        const bx = rx * CELL - e.x, by = ry * CELL - e.y, bw = rw * CELL, bh = rh * CELL;
        const mg = ctx.createLinearGradient(bx, by, bx, by + bh);
        mg.addColorStop(0, '#ffd84d'); mg.addColorStop(0.5, '#d49a1a'); mg.addColorStop(1, '#7a5108');
        ctx.fillStyle = mg; ctx.strokeStyle = '#120806'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.roundRect(bx - 3, by + 2, bw + 6, bh - 4, 5); ctx.fill(); ctx.stroke();
        // stem from bar to ring handle
        ctx.fillStyle = '#c88c18';
        const sx = dir[0] < 0 ? 0 : bx + bw;
        const ex = dir[0] < 0 ? bx : 0;
        ctx.fillRect(Math.min(sx, ex), -4, Math.abs(ex - sx) + 4, 8);
        ctx.strokeRect(Math.min(sx, ex), -4, Math.abs(ex - sx) + 4, 8);
      }
      // Prominent pulsing golden-red ring handle at (0,0)
      const pulse = 1 + Math.sin(t * 5 + e.x) * 0.06;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ff3b30'; ctx.strokeStyle = '#120806'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe600';
      ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, 6.2832); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1c1012';
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
  }
  heroPose(world) {
    const h = world.hero; const sp = Math.hypot(h.vx, h.vy);
    if (sp > 0.2) { const a = Math.atan2(h.vy, Math.abs(h.vx)); h.ang += (Math.max(-1.1, Math.min(1.1, a)) - h.ang) * 0.2; }
    else h.ang *= 0.9;
  }
  // Pose sprites. tip = cable tip / mouth position relative to the sprite (0..1), measured from the art.
  heroFrame(world) {
    const h = world.hero, I = this.imgs, t = this.time, K = 1.15; // K = hero size boost (visual only, hitbox unchanged)
    if (!h.alive && world.failCause === 'squash') return { id: 'sq', img: I.hero_squashed, w: 128 * K / 1.15, tip: null, dy: 10, upright: true };
    if (h.gloat > 0 && h.alive) return { id: 'ck', img: I.hero_cackle, w: 70, tip: [0.881, 0.383], upright: true, dy: -12 };
    if (h.effects.frenzy > 0) return { id: 'fr', img: I.hero_frenzy, w: 124, tip: [0.934, 0.639], noSpark: true };
    if (h.chewVis > 0) return { id: 'ch', img: I.hero_chew, w: 120, tip: [0.95, 0.5], noSpark: true, chew: true };
    if (h.moving) { const fast = h.effects.coffee > 0 ? 14 : 7; return (Math.floor(t * fast) % 2) ? { id: 'c2', img: I.hero_crawl2, w: 115, tip: [0.961, 0.609] } : { id: 'c1', img: I.hero_crawl, w: 115, tip: [0.932, 0.653] }; }
    return { id: 'c1', img: I.hero_crawl, w: 115, tip: [0.932, 0.653] };
  }
  heroMouth(world) {
    const h = world.hero, f = this._frame || this.heroFrame(world); const img = f.img; const w = f.w, hh = img ? w * img.height / img.width : w * 0.5;
    const tip = f.tip || [0.9, 0.5]; const fl = f.flip ? -1 : 1; const lx = (tip[0] - 0.5) * w * h.dir * fl, ly = (tip[1] - 0.5) * hh; const r = f.upright ? 0 : h.ang * h.dir;
    return { x: h.x + Math.cos(r) * lx - Math.sin(r) * ly, y: h.y + Math.sin(r) * lx + Math.cos(r) * ly - 4 + (f.dy || 0) };
  }
  rimSprite(img) {
    this._rim = this._rim || new Map(); if (this._rim.has(img)) return this._rim.get(img);
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const q = c.getContext('2d');
    q.drawImage(img, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = 'rgb(255,190,110)'; q.fillRect(0, 0, c.width, c.height);
    q.globalCompositeOperation = 'destination-out'; q.drawImage(img, 2.2, 3.2);
    this._rim.set(img, c); return c;
  }
  drawSprite(f, h, world, alpha, jx, jy, sx, sy) {
    const ctx = this.ctx, img = f.img; if (!img) return; const w = f.w, hh = w * img.height / img.width;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(h.x + jx, h.y + jy - 4 + (f.dy || 0)); if (!f.upright) ctx.rotate(h.ang * h.dir); ctx.scale((f.flip ? -h.dir : h.dir) * sx, sy);
    if (h.effects.vd41 > 0) { ctx.scale(1.12, 0.74); ctx.shadowColor = (Math.floor(this.time * 8) % 2) ? '#ffd23a' : '#3d9bff'; ctx.shadowBlur = 16; }
    else { ctx.shadowColor = h.effects.frenzy > 0 ? 'rgba(255,43,214,0.9)' : 'rgba(255,196,110,0.85)'; ctx.shadowBlur = h.effects.frenzy > 0 ? 14 : 9; }
    if (!h.alive && world.failCause === 'zap') ctx.filter = 'brightness(0.4) contrast(1.6)';
    ctx.drawImage(img, -w / 2, -hh / 2, w, hh);
    ctx.restore();
  }
  drawHero(world, view) {
    const ctx = this.ctx, h = world.hero, t = this.time, dt = view.dt || 0;
    this.heroPose(world);
    if (h.chewing) h.chewVis = 0.18; else h.chewVis = Math.max(0, (h.chewVis || 0) - dt);
    if (h.gloat > 0) h.gloat -= dt;
    const f = this.heroFrame(world);
    if (this._frame && this._frame.id !== f.id && dt > 0) { this._prevF = this._frame; this._fade = 0; }
    this._frame = f;
    if (this._prevF) { this._fade += dt; if (this._fade >= 0.1) this._prevF = null; }
    let jx = 0, jy = 0, sx = 1, sy = 1;
    if (f.chew) { jx = (Math.random() - 0.5) * 2.5; jy = (Math.random() - 0.5) * 2; const snap = Math.sin(t * 38); sx = 1 + snap * 0.035; sy = 1 - snap * 0.03; }
    else if (h.moving) { jy = -Math.abs(Math.sin(t * 14)) * 2; }
    else if (h.alive) { sy = 1 + Math.sin(t * 3) * 0.025; }
    if (h.effects.coffee > 0 || h.effects.frenzy > 0) { jx += (Math.random() - 0.5) * 4; jy += (Math.random() - 0.5) * 4; }
    if (!h.alive && world.failCause === 'zap') { jx += (Math.random() - 0.5) * 8; }
    const m = this.heroMouth(world);
    // no cable in gameplay: no cable glow
    const inPumpkinWin = world.status === 'won' && world.entities.some((e) => e.variant === 'pumpkin');
    if (!inPumpkinWin) {
      if (this._prevF) { const a = Math.max(0, 1 - this._fade / 0.1); this.drawSprite(this._prevF, h, world, a, jx, jy, sx, sy); this.drawSprite(f, h, world, 1 - a * 0.5, jx, jy, sx, sy); }
      else this.drawSprite(f, h, world, 1, jx, jy, sx, sy);
    }
    if (h.alive && f.chew && Math.random() < 0.5) this.emit('dirt', m.x, m.y, 1);
    // Paint-Can Frenzy 8.0s countdown ring around Pepa
    if (h.alive && h.effects.frenzy > 0) {
      const dur = (world.cat.boosters.paintcan && world.cat.boosters.paintcan.duration) || 8;
      const frac = Math.max(0, Math.min(1, h.effects.frenzy / dur));
      ctx.save();
      ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 4; ctx.shadowColor = '#ffe600'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(h.x, h.y, 28, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // Drowning warning oxygen ring + rising bubbles
    if (h.alive && h.wetT > 0.08) {
      const frac = Math.min(1, h.wetT / (world.cat.hero.drownTime || 2.5));
      const rx = h.x, ry = h.y - 38;
      ctx.save();
      ctx.fillStyle = 'rgba(10,16,28,0.82)'; ctx.strokeStyle = '#10080a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(rx, ry, 13, 0, 6.2832); ctx.fill(); ctx.stroke();
      const col = frac > 0.7 ? (Math.sin(t * 22) > 0 ? '#ff3344' : '#ffe600') : frac > 0.4 ? '#ffe600' : '#4be8ff';
      ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(rx, ry, 9.5, -Math.PI / 2, -Math.PI / 2 + (1 - frac) * Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 3; k++) {
        const ph = (t * 2.2 + k * 0.33) % 1;
        ctx.fillStyle = 'rgba(170,240,255,' + (0.85 * (1 - ph)).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(h.x + Math.sin(t * 6 + k * 2) * 10, h.y - 8 - ph * 28, 2.5 + k * 0.6, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
    }
  }
  drawParts() {
    const ctx = this.ctx;
    for (const p of this.parts) {
      const a = Math.min(1, p.life * 2.5);
      if (p.t === 'spark') { ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = p.col; ctx.globalAlpha = a; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke(); ctx.globalCompositeOperation = 'source-over'; }
      else if (p.t === 'fluff') { ctx.globalAlpha = a; ctx.strokeStyle = p.col; ctx.lineWidth = 0.8; ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = k * 1.047; ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(an) * p.size * 2, p.y + Math.sin(an) * p.size * 2); } ctx.stroke(); }
      else { ctx.globalAlpha = a; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 6.3); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  drawLight(world) {
    const L = this.lx, k = 135 / W, sy = world.surfaceRow * CELL * k, h = world.hero;
    L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, 135, 240);
    const g = L.createLinearGradient(0, 0, 0, 240); g.addColorStop(0, 'rgba(8,4,22,0.10)'); g.addColorStop(sy / 240, 'rgba(8,4,22,0.12)'); g.addColorStop(Math.min(1, sy / 240 + 0.08), 'rgba(6,2,12,0.22)'); g.addColorStop(1, 'rgba(4,0,10,0.42)');
    L.fillStyle = g; L.fillRect(0, 0, 135, 240);
    L.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => { const gg = L.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k); gg.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gg.addColorStop(1, 'rgba(0,0,0,0)'); L.fillStyle = gg; L.beginPath(); L.arc(x * k, y * k, r * k, 0, 6.3); L.fill(); };
    hole(h.x, h.y, 200, 0.95);
    for (const e of world.entities) if (!e.done && e.def.glow) hole(e.x, e.y, 60, 0.7);
    const ctx = this.ctx; ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(this.light, 0, 0, W, H); ctx.restore();
  }
  drawPath(world) {
    const h = world.hero; if (!h.path.length || !h.alive) return; const ctx = this.ctx;
    // direction of travel = toward the first path point still ahead
    let nx = h.path[0].x, ny = h.path[0].y;
    for (const p of h.path) { if (Math.hypot(p.x - h.x, p.y - h.y) > 6) { nx = p.x; ny = p.y; break; } }
    const dl = Math.hypot(nx - h.x, ny - h.y) || 1, ux = (nx - h.x) / dl, uy = (ny - h.y) / dl;
    // keep-out around the body: an ellipse stretched along the body axis, centre shifted toward the tail
    const A = 70, B = 34, BACK = 14;
    const cx0 = h.x - ux * BACK, cy0 = h.y - uy * BACK, ang = Math.atan2(uy, ux);
    const inside = (x, y) => { const dx = x - cx0, dy = y - cy0, c = Math.cos(ang), s2 = Math.sin(ang); const u = dx * c + dy * s2, v = -dx * s2 + dy * c; return (u / A) ** 2 + (v / B) ** 2 < 1; };
    const pts = [{ x: h.x, y: h.y }].concat(h.path);
    // resample and cut away everything that lies over the hero
    const rs = [];
    for (let k = 1; k < pts.length; k++) { const a = pts[k - 1], b = pts[k]; const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4)); for (let q = k === 1 ? 0 : 1; q <= n; q++) rs.push({ x: a.x + (b.x - a.x) * q / n, y: a.y + (b.y - a.y) * q / n }); }
    let start = 0; while (start < rs.length && inside(rs[start].x, rs[start].y)) start++;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (start < rs.length) {
      ctx.beginPath(); ctx.moveTo(rs[start].x, rs[start].y); for (let k = start + 1; k < rs.length; k++) ctx.lineTo(rs[k].x, rs[k].y);
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4.5; ctx.stroke();
      ctx.setLineDash([2, 9]); ctx.lineDashOffset = -this.time * 40; ctx.strokeStyle = '#ffe600'; ctx.shadowColor = '#ffe600'; ctx.shadowBlur = 6; ctx.lineWidth = 2.6; ctx.stroke();
    }
    // target ring: at the end of the path, but if that is over the hero, put it ahead of his snout
    const last = h.path[h.path.length - 1]; let tx = last.x, ty = last.y;
    if (inside(tx, ty)) { tx = h.x + ux * (A + 6); ty = h.y + uy * (A + 6); }
    ctx.setLineDash([]); ctx.globalAlpha = 0.62; ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 5; ctx.strokeStyle = '#ff2bd6'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(tx, ty, 4.5 + Math.sin(this.time * 8) * 0.8, 0, 6.3); ctx.stroke();
    ctx.restore();
    this.pathTarget = { x: tx, y: ty, overHero: inside(tx, ty) };
  }
  drawFrenzy(world) {
    const ctx = this.ctx, t = this.time;
    ctx.save();
    // Vibrant neon border pulse + subtle psychedelic tint (keeps map crisp & readable!)
    const g = ctx.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, H * 0.65);
    g.addColorStop(0, 'rgba(255,43,214,0)');
    g.addColorStop(1, 'hsla(' + ((t * 260) % 360) + ',100%,55%,0.36)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    if (Math.random() < 0.6) this.emit('neon', world.hero.x, world.hero.y, 2);
  }
  drawDebug(world) {
    const ctx = this.ctx; ctx.save(); ctx.globalAlpha = 0.3;
    const cols = { soil: '#a0522d', roots: '#d2691e', stone: '#888', tunnel: '#000', air: null };
    for (let p = 0; p < world.grid.length; p++) { const m = world.mats[world.grid[p]]; const c = cols[m.id]; if (c === null) continue; ctx.fillStyle = c || '#f0f'; ctx.fillRect((p % COLS) * CELL, ((p / COLS) | 0) * CELL, CELL - 1, CELL - 1); }
    ctx.restore();
  }
}
function rrPath(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
