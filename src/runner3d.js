// True 3D WebGL Magical Twilight Garden Renderer for "Rychlá zdrhačka" (Three.js r170)
// Organic, asymmetrical evening garden with wooden picket fences, apple trees, solitary lanterns,
// stepping stones, fireflies, and 720 swaying 3D grass blades that physically part around Pepa!
import * as THREE from '../vendor/three.module.min.js';

const VER = '20261222a';
const PATH_HALF = 2.05;
const WORLD_Z_NEAR = -0.35;
const WORLD_Z_SPAN = 56;
const LOOP_LEN = 68;

// Exact same quadratic 3D curve used for terrain, fences, trees, grass, stepping stones, and obstacle projection!
// At worldZ >= 0 (Pepa's collision plane), curveOffset === 0 so 1:1 touch controls & pixel hitboxes stay exact.
export function curveOffset(worldZ, curve) {
  const d = Math.max(0, -worldZ) / 52;
  return curve * d * d * 2.2;
}

export function normZToWorldZ(zNorm) {
  return WORLD_Z_NEAR - zNorm * WORLD_Z_SPAN;
}

function makeRadialTexture(innerColor, midColor, outerColor, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.42, midColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#090d2a');
  g.addColorStop(0.28, '#1a1847');
  g.addColorStop(0.55, '#3b255c');
  g.addColorStop(0.78, '#8f475e');
  g.addColorStop(0.92, '#e39264');
  g.addColorStop(1.0, '#ffd485');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6; i++) {
    const cx = 60 + i * 82, cy = 220 + (i % 3) * 48;
    const cg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 78);
    cg.addColorStop(0, 'rgba(255,186,140,0.22)');
    cg.addColorStop(1, 'rgba(80,45,95,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(cx, cy, 90, 24, 0, 0, 6.2832); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHorizonSilhouetteTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 256);

  // Soft distant twilight garden hills
  ctx.fillStyle = '#1b173d';
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.quadraticCurveTo(150, 120, 320, 185);
  ctx.quadraticCurveTo(510, 105, 700, 175);
  ctx.quadraticCurveTo(880, 118, 1024, 170);
  ctx.lineTo(1024, 256); ctx.closePath(); ctx.fill();

  // Cozy storybook garden cottage with warm glowing golden windows
  const hx = 690, hy = 212;
  ctx.fillStyle = '#14112e';
  ctx.fillRect(hx - 48, hy - 58, 96, 62);
  ctx.beginPath();
  ctx.moveTo(hx - 64, hy - 54); ctx.lineTo(hx, hy - 106); ctx.lineTo(hx + 64, hy - 54);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(hx + 22, hy - 100, 14, 34);
  for (const wx of [hx - 24, hx + 12]) {
    const wg = ctx.createRadialGradient(wx + 8, hy - 30, 2, wx + 8, hy - 30, 26);
    wg.addColorStop(0, 'rgba(255,230,130,0.95)');
    wg.addColorStop(0.5, 'rgba(255,175,65,0.45)');
    wg.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = wg; ctx.fillRect(wx - 18, hy - 56, 52, 52);
    ctx.fillStyle = '#fff0a6'; ctx.fillRect(wx, hy - 40, 16, 20);
  }

  // Distant garden trees & hedge silhouette
  const trees = [95, 250, 410, 560, 860, 965];
  for (let i = 0; i < trees.length; i++) {
    const tx = trees[i], tr = 42 + (i % 3) * 14;
    ctx.fillStyle = '#121833';
    ctx.fillRect(tx - 8, 178, 16, 52);
    ctx.beginPath();
    ctx.arc(tx, 165, tr, 0, 6.2832);
    ctx.arc(tx - tr * 0.6, 182, tr * 0.72, 0, 6.2832);
    ctx.arc(tx + tr * 0.6, 182, tr * 0.72, 0, 6.2832);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,190,120,0.16)';
    ctx.beginPath(); ctx.arc(tx, 158, tr * 0.85, -2.5, -0.5); ctx.fill();
  }
  ctx.fillStyle = '#101b2e';
  ctx.fillRect(0, 210, 1024, 48);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCurvedGrassGeometry() {
  const g = new THREE.BufferGeometry();
  const verts = new Float32Array([
    -0.075, 0.0,  0.0,   0.075, 0.0,  0.0,
    -0.055, 0.34, 0.04,  0.055, 0.34, 0.04,
    -0.028, 0.68, 0.14,  0.028, 0.68, 0.14,
     0.000, 1.00, 0.28,
  ]);
  const cols = new Float32Array([
    0.08, 0.24, 0.17,   0.08, 0.24, 0.17,
    0.15, 0.46, 0.23,   0.15, 0.46, 0.23,
    0.32, 0.70, 0.29,   0.32, 0.70, 0.29,
    0.72, 0.92, 0.50,
  ]);
  const idx = [0,1,2, 1,3,2, 2,3,4, 3,5,4, 4,5,6];
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function makeSteppingStoneAlphaMask() {
  // Organic softly-feathered pebble patch mask so stone patches blend naturally into grass (ZERO straight edges!)
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 60);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.62, 'rgba(255,255,255,0.72)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class Garden3DRenderer {
  constructor(logicalW, logicalH) {
    this.W = logicalW;
    this.H = logicalH;
    this.ready = false;
    this.failed = false;

    try {
      const domGl = document.getElementById('runner-gl');
      this.canvas = domGl || document.createElement('canvas');
      this.isDomLayer = !!domGl;
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(logicalW, logicalH, false);
      this.renderer.shadowMap.enabled = false;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.24;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x141333);
      this.scene.fog = new THREE.FogExp2(0x1c173c, 0.0175);

      // Natural 48° FOV (no fisheye edge distortion), perched slightly behind & above Pepa's ears for clear forward view!
      this.camera = new THREE.PerspectiveCamera(48, logicalW / logicalH, 0.25, 135);
      this.camera.position.set(0, 3.85, 6.1);
      this.camera.lookAt(0, 1.05, -24);
      this.camera.rotation.z = 0;
      this.camera.updateMatrixWorld();

      this._buildLighting();
      this._loadTextures();
      this._buildSkyAndHorizon();
      this._buildTerrain();
      this._buildSteppingStones();
      this._buildAsymmetricalGarden();
      this._buildGrassInstances();
      this._buildFireflies();
      this._buildObjectPools();

      this.ready = true;
    } catch (err) {
      console.warn('Garden3DRenderer WebGL init failed, using 2D fallback:', err);
      this.failed = true;
    }
  }

  _buildLighting() {
    const hemi = new THREE.HemisphereLight(0x8eaaff, 0x263c2c, 1.15);
    this.scene.add(hemi); this.hemi = hemi;

    const moon = new THREE.DirectionalLight(0xc8ddff, 1.0); this.moonLight = moon;
    moon.position.set(-14, 28, -18);
    this.scene.add(moon);

    const duskFill = new THREE.DirectionalLight(0xffb873, 0.58); this.duskFill = duskFill;
    duskFill.position.set(8, 10, -45);
    this.scene.add(duskFill);

    // Warm golden ambient boost instead of 3 costly per-pixel PointLights (lantern glow sprites remain lush!)
    this.lanternLights = [];
  }

  _loadTextures() {
    const loader = new THREE.TextureLoader();
    const load = (path, repeat = false) => {
      const tex = loader.load(path + '?v=' + VER);
      tex.colorSpace = THREE.SRGBColorSpace;
      if (repeat) {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
      }
      return tex;
    };

    this.texGrass = load('assets/img/tex_twilight_grass.jpg', true);
    this.texGrass.repeat.set(7, 16);

    this.texPebbles = load('assets/img/tex_twilight_pebbles.jpg', true);
    this.texPebbles.repeat.set(1.2, 1.2);

    this.texProps = {
      gnome: load('assets/img/prop_gnome.png'),
      can: load('assets/img/prop_can.png'),
      cat: load('assets/img/prop_cat.png'),
      mower: load('assets/img/prop_mower.png'),
      boulder: load('assets/img/prop_boulder.png'),
      rake: load('assets/img/prop_boulder.png'),
      fluff: load('assets/img/prop_dandelion.png'),
      egg: load('assets/img/prop_egg.png'),
      sausage: load('assets/img/prop_sausage.png'),
    };

    this.texLanternGlow = makeRadialTexture('rgba(255,250,200,1)', 'rgba(255,180,60,0.45)', 'rgba(255,130,30,0)', 128);
    this.texItemGlow = makeRadialTexture('rgba(255,248,180,0.95)', 'rgba(255,205,70,0.38)', 'rgba(255,170,40,0)', 128);
    this.texFirefly = makeRadialTexture('rgba(255,255,210,1)', 'rgba(255,220,90,0.55)', 'rgba(255,190,40,0)', 64);
    this.texShadow = makeRadialTexture('rgba(5,8,22,0.68)', 'rgba(5,8,22,0.34)', 'rgba(5,8,22,0)', 64);
    this.texPatchAlpha = makeSteppingStoneAlphaMask();
  }

  _buildSkyAndHorizon() {
    const skyGeo = new THREE.PlaneGeometry(180, 95);
    const skyMat = new THREE.MeshBasicMaterial({ map: makeSkyTexture(), fog: false, depthWrite: false });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.position.set(0, 29, -86);
    this.scene.add(this.skyMesh);

    // Glowing crescent moon with unbroken lunar halo
    const moonCanvas = document.createElement('canvas');
    moonCanvas.width = moonCanvas.height = 128;
    const mctx = moonCanvas.getContext('2d');
    const mg = mctx.createRadialGradient(60, 64, 10, 64, 64, 62);
    mg.addColorStop(0, 'rgba(255,248,215,0.62)');
    mg.addColorStop(0.45, 'rgba(175,205,255,0.22)');
    mg.addColorStop(1, 'rgba(120,150,255,0)');
    mctx.fillStyle = mg; mctx.fillRect(0, 0, 128, 128);
    const disc = document.createElement('canvas');
    disc.width = disc.height = 128;
    const dctx = disc.getContext('2d');
    dctx.fillStyle = '#fff9e0';
    dctx.beginPath(); dctx.arc(64, 64, 23, 0, 6.2832); dctx.fill();
    dctx.globalCompositeOperation = 'destination-out';
    dctx.beginPath(); dctx.arc(75, 57, 20, 0, 6.2832); dctx.fill();
    mctx.drawImage(disc, 0, 0);
    const moonTex = new THREE.CanvasTexture(moonCanvas);
    moonTex.colorSpace = THREE.SRGBColorSpace;
    this.moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, fog: false, depthWrite: false }));
    this.moonSprite.scale.set(16, 16, 1);
    this.moonSprite.position.set(-14, 27, -76);
    this.scene.add(this.moonSprite);

    const starCount = 75;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (hash(i * 3.7) - 0.5) * 95;
      starPos[i * 3 + 1] = 15 + hash(i * 7.1) * 32;
      starPos[i * 3 + 2] = -78;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      map: this.texFirefly,
      size: 1.35,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      fog: false,
      depthWrite: false,
      color: 0xe6f0ff,
    }));
    this.scene.add(this.stars);

    this.horizonTex = makeHorizonSilhouetteTexture();
    const hGeo = new THREE.PlaneGeometry(145, 32);
    const hMat = new THREE.MeshBasicMaterial({ map: this.horizonTex, transparent: true, fog: false, depthWrite: false });
    this.horizonMesh = new THREE.Mesh(hGeo, hMat);
    this.horizonMesh.position.set(0, 7.6, -72);
    this.scene.add(this.horizonMesh);
  }

  _buildTerrain() {
    // ONE continuous, lush, wide evening garden lawn — baked static mounds ONCE (0 per-frame vertex uploads!)
    const segX = 12, segZ = 16;
    this.meadowGeo = new THREE.PlaneGeometry(40, 84, segX, segZ);
    this.meadowGeo.rotateX(-Math.PI / 2);
    const mAttr = this.meadowGeo.attributes.position;
    for (let i = 0; i < mAttr.count; i++) {
      const bx = mAttr.getX(i);
      const bank = Math.max(0, Math.abs(bx) - PATH_HALF - 0.8);
      const hillY = bank > 0 ? Math.min(2.2, Math.pow(bank * 0.24, 1.38)) : 0;
      mAttr.setY(i, hillY);
    }
    this.meadowGeo.computeVertexNormals();
    const meadowMat = new THREE.MeshLambertMaterial({
      map: this.texGrass,
      color: 0xd8f2df,
    });
    this.meadowMesh = new THREE.Mesh(this.meadowGeo, meadowMat);
    this.meadowMesh.position.set(0, -0.02, -37);
    this.scene.add(this.meadowMesh);
  }

  _buildSteppingStones() {
    // Organic garden stepping stones & soft mossy pebble patches scattered naturally in the grass (ZERO straight road edges!)
    this.steppingStones = [];
    const stoneGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.09, 9);
    const stoneMats = [
      new THREE.MeshLambertMaterial({ color: 0x8f887d }),
      new THREE.MeshLambertMaterial({ color: 0xa49b8d }),
      new THREE.MeshLambertMaterial({ color: 0x76726a }),
    ];
    const patchGeo = new THREE.PlaneGeometry(2.6, 2.2);
    patchGeo.rotateX(-Math.PI / 2);
    const patchMat = new THREE.MeshLambertMaterial({
      map: this.texPebbles,
      alphaMap: this.texPatchAlpha,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      color: 0xf5e2c6,
    });

    for (let i = 0; i < 20; i++) {
      const g = new THREE.Group();
      const isPatch = i % 4 === 0;
      if (isPatch) {
        // Irregular soft-edged garden pebble/gravel patch blended into the lawn
        const patch = new THREE.Mesh(patchGeo, patchMat);
        patch.scale.set(0.85 + hash(i * 3.3) * 0.7, 1, 0.8 + hash(i * 5.1) * 0.7);
        patch.rotation.y = hash(i * 9.7) * 6.2832;
        patch.position.y = 0.02;
        g.add(patch);
      } else {
        // Irregular natural flagstone stepping stone
        const st = new THREE.Mesh(stoneGeo, stoneMats[i % stoneMats.length]);
        st.scale.set(0.65 + hash(i * 4.1) * 0.65, 1, 0.55 + hash(i * 6.7) * 0.55);
        st.rotation.y = hash(i * 11.3) * 6.2832;
        st.position.y = 0.015;
        g.add(st);
      }
      this.scene.add(g);
      this.steppingStones.push({
        group: g,
        isPatch,
        xOff: (hash(i * 13.7) * 2 - 1) * 1.75,
        zOff: (i / 20) * LOOP_LEN + hash(i * 7.3) * 2.2,
      });
    }
  }

  _buildAsymmetricalGarden() {
    // Organic, asymmetrical garden scenery: intermittent wooden picket fence sections,
    // overhanging garden apple trees, varied flowerbeds/hydrangeas/sunflowers, and only 4 solitary cozy lanterns!
    this.gardenProps = [];

    // Shared painterly PBR materials
    const woodPostMat = new THREE.MeshLambertMaterial({ color: 0x5d3d23 });
    const woodSlatMat = new THREE.MeshLambertMaterial({ color: 0x7a5130 });
    const woodLightMat = new THREE.MeshLambertMaterial({ color: 0x8f623c });
    const barkMat = new THREE.MeshLambertMaterial({ color: 0x422b1a });
    const canopyMat1 = new THREE.MeshLambertMaterial({ color: 0x163d2d });
    const canopyMat2 = new THREE.MeshLambertMaterial({ color: 0x1f523a });
    const bushMat1 = new THREE.MeshLambertMaterial({ color: 0x163e30 });
    const bushMat2 = new THREE.MeshLambertMaterial({ color: 0x21553c });
    const blueFlMat = new THREE.MeshLambertMaterial({ color: 0x89b4ff, emissive: 0x1e326e });
    const pinkFlMat = new THREE.MeshLambertMaterial({ color: 0xff9ad0, emissive: 0x52193a });
    const sunPetalMat = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x4a3200 });
    const sunCoreMat = new THREE.MeshLambertMaterial({ color: 0x3b1e0a });
    const ironMat = new THREE.MeshLambertMaterial({ color: 0x1d2029 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0a8 });

    const bushGeo = new THREE.SphereGeometry(0.68, 9, 7);
    const flowerGeo = new THREE.SphereGeometry(0.22, 7, 6);
    const postGeo = new THREE.BoxGeometry(0.18, 1.35, 0.18);
    const slatGeo = new THREE.BoxGeometry(0.08, 1.15, 0.24);
    const railGeo = new THREE.BoxGeometry(0.07, 0.1, 5.2);

    const buildFenceSection = (side) => {
      const g = new THREE.Group();
      // 2 sturdy end posts + 2 horizontal wooden rails + 7 picket slats running along Z!
      for (const pz of [-2.5, 2.5]) {
        const post = new THREE.Mesh(postGeo, woodPostMat);
        post.position.set(0, 0.66, pz);
        g.add(post);
      }
      for (const ry of [0.36, 0.88]) {
        const rail = new THREE.Mesh(railGeo, woodPostMat);
        rail.position.set(side * 0.04, ry, 0);
        g.add(rail);
      }
      for (let s = 0; s < 7; s++) {
        const sz = -2.1 + s * 0.7;
        const slat = new THREE.Mesh(slatGeo, s % 2 ? woodSlatMat : woodLightMat);
        slat.position.set(-side * 0.04, 0.6 + (s % 2) * 0.03, sz);
        g.add(slat);
      }
      // Tuck a cozy hydrangea bush beside one end of the fence
      const b = new THREE.Mesh(bushGeo, bushMat2);
      b.scale.set(1.0, 0.78, 1.0);
      b.position.set(-side * 0.35, 0.38, 1.4);
      g.add(b);
      for (const [fx, fy, fz] of [[-0.2, 0.78, 1.2], [-0.45, 0.72, 1.55], [-0.15, 0.68, 1.75]]) {
        const fl = new THREE.Mesh(flowerGeo, side < 0 ? blueFlMat : pinkFlMat);
        fl.position.set(side * fx, fy, fz);
        g.add(fl);
      }
      return g;
    };

    const buildTree = (side) => {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 3.4, 8), barkMat);
      trunk.position.set(0, 1.65, 0);
      trunk.rotation.z = side * 0.12;
      g.add(trunk);
      // Lush multi-sphere apple tree canopy gently leaning toward the garden
      for (const [cx, cy, cz, cr, cm] of [
        [0, 3.7, 0, 1.75, canopyMat1],
        [-side * 1.15, 3.35, 0.45, 1.35, canopyMat2],
        [side * 0.9, 3.45, -0.5, 1.3, canopyMat1],
        [-side * 0.4, 4.35, -0.2, 1.25, canopyMat2],
      ]) {
        const c = new THREE.Mesh(new THREE.SphereGeometry(cr, 10, 8), cm);
        c.scale.set(1.1, 0.85, 1.05);
        c.position.set(cx, cy, cz);
        g.add(c);
      }
      return g;
    };

    const buildSolitaryLantern = (side) => {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 2.35, 6), ironMat);
      pole.position.y = 1.15;
      g.add(pole);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), ironMat);
      arm.position.set(-side * 0.26, 2.26, 0);
      g.add(arm);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 6), ironMat);
      cap.position.set(-side * 0.5, 2.15, 0);
      g.add(cap);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bulbMat);
      bulb.position.set(-side * 0.5, 1.98, 0);
      g.add(bulb);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.texLanternGlow,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.92,
      }));
      halo.scale.set(2.7, 2.7, 1);
      halo.position.set(-side * 0.5, 1.98, 0);
      g.add(halo);
      // Nestle a lush flowering bush around the base of the lantern
      const b = new THREE.Mesh(bushGeo, bushMat1);
      b.scale.set(1.1, 0.78, 1.0);
      b.position.set(side * 0.45, 0.36, 0.15);
      g.add(b);
      return g;
    };

    const buildFlowerBed = (side, variant) => {
      const g = new THREE.Group();
      for (const [bx, by, bz, bs, bm] of [
        [0, 0.42, 0, 1.15, bushMat1],
        [side * 0.75, 0.56, -0.5, 1.4, bushMat2],
        [-side * 0.35, 0.3, 0.55, 0.85, bushMat2],
      ]) {
        const b = new THREE.Mesh(bushGeo, bm);
        b.scale.set(bs * 1.15, bs * 0.8, bs);
        b.position.set(bx, by, bz);
        g.add(b);
      }
      if (variant % 2 === 0) {
        const flMat = variant % 4 === 0 ? pinkFlMat : blueFlMat;
        for (const [fx, fy, fz, fs] of [[-0.2, 0.82, 0.25, 1.0], [0.1, 0.92, -0.1, 0.95], [0.35, 0.8, 0.35, 1.05], [-0.05, 0.75, 0.55, 0.85]]) {
          const fl = new THREE.Mesh(flowerGeo, flMat);
          fl.scale.setScalar(fs);
          fl.position.set(side * fx, fy, fz);
          g.add(fl);
        }
      } else {
        // Pair of tall nodding garden sunflowers!
        for (const [sx, sz, sh] of [[0.1, 0.2, 1.85], [0.55, -0.3, 2.15]]) {
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, sh, 6), canopyMat2);
          stem.position.set(side * sx, sh / 2, sz);
          g.add(stem);
          const head = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 10), sunPetalMat);
          head.rotation.x = Math.PI / 2 - 0.35;
          head.position.set(side * sx, sh, sz + 0.05);
          g.add(head);
          const core = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 10), sunCoreMat);
          core.rotation.x = Math.PI / 2 - 0.35;
          core.position.set(side * sx, sh, sz + 0.07);
          g.add(core);
        }
      }
      return g;
    };

    // Hand-curated ASYMMETRICAL layout around the 68m garden loop!
    // Mix of left fence runs, right fence runs, apple trees, flowerbeds, and only 4 solitary cozy lanterns.
    const layout = [
      { z: 3,  side: -1, x: 2.65, kind: 'fence' },
      { z: 8,  side: -1, x: 2.65, kind: 'fence' },
      { z: 6,  side:  1, x: 2.85, kind: 'bush' },
      { z: 12, side:  1, x: 3.40, kind: 'tree' },
      { z: 15, side: -1, x: 2.75, kind: 'lantern' },
      { z: 19, side:  1, x: 2.65, kind: 'fence' },
      { z: 24, side:  1, x: 2.65, kind: 'fence' },
      { z: 22, side: -1, x: 2.95, kind: 'bush' },
      { z: 28, side: -1, x: 3.65, kind: 'tree' },
      { z: 31, side:  1, x: 2.75, kind: 'lantern' },
      { z: 35, side: -1, x: 2.65, kind: 'fence' },
      { z: 37, side:  1, x: 3.10, kind: 'bush' },
      { z: 42, side:  1, x: 3.55, kind: 'tree' },
      { z: 45, side: -1, x: 2.80, kind: 'bush' },
      { z: 48, side: -1, x: 2.70, kind: 'lantern' },
      { z: 51, side:  1, x: 2.65, kind: 'fence' },
      { z: 56, side:  1, x: 2.65, kind: 'fence' },
      { z: 55, side: -1, x: 3.45, kind: 'tree' },
      { z: 61, side: -1, x: 2.85, kind: 'bush' },
      { z: 64, side:  1, x: 2.80, kind: 'lantern' },
    ];

    layout.forEach((item, idx) => {
      let g;
      if (item.kind === 'fence') g = buildFenceSection(item.side);
      else if (item.kind === 'tree') g = buildTree(item.side);
      else if (item.kind === 'lantern') g = buildSolitaryLantern(item.side);
      else g = buildFlowerBed(item.side, idx);
      this.scene.add(g);
      this.gardenProps.push({
        group: g,
        side: item.side,
        xDist: item.x,
        baseOffset: item.z,
        isLantern: item.kind === 'lantern',
      });
    });
  }

  _buildGrassInstances() {
    // 720 real 3D curved swaying grass blades:
    // - 460 tall lush blades along the garden borders & around bushes/fences
    // - 260 softer, lower playable-lawn blades scattered RIGHT ACROSS the open lawn so Pepa pushes through grass!
    const count = 260;
    const geo = makeCurvedGrassGeometry();
    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
    });
    this.grassMesh = new THREE.InstancedMesh(geo, mat, count);
    this.grassMeta = [];
    for (let i = 0; i < count; i++) {
      const isCenterLawn = i >= 170;
      let xOff, scale;
      if (isCenterLawn) {
        // Scattered organically across the playable garden lawn (kept lower so obstacles pop clearly!)
        xOff = (hash(i * 5.3) * 2 - 1) * 2.25;
        scale = 0.34 + hash(i * 17.9) * 0.28;
      } else {
        const side = i % 2 === 0 ? -1 : 1;
        xOff = side * (1.85 + Math.pow(hash(i * 5.7), 1.3) * 4.8);
        scale = 0.62 + hash(i * 17.9) * 0.92;
      }
      this.grassMeta.push({
        xOff,
        zOff: hash(i * 11.3) * LOOP_LEN,
        scale,
        rotY: (hash(i * 23.1) - 0.5) * 3.14,
        ph: hash(i * 31.7) * 6.2832,
        isCenterLawn,
      });
    }
    this.scene.add(this.grassMesh);
    this._dummy = new THREE.Object3D();
  }

  _buildFireflies() {
    const count = 56;
    const pos = new Float32Array(count * 3);
    this.fireflyMeta = [];
    for (let i = 0; i < count; i++) {
      const m = {
        x: (hash(i * 4.3) - 0.5) * 16,
        y: 0.45 + hash(i * 8.9) * 4.0,
        z: 1.5 - hash(i * 13.1) * 58,
        ph: hash(i * 19.7) * 6.2832,
        sp: 0.8 + hash(i * 27.3) * 1.4,
      };
      this.fireflyMeta.push(m);
      pos[i * 3] = m.x; pos[i * 3 + 1] = m.y; pos[i * 3 + 2] = m.z;
    }
    this.fireflyGeo = new THREE.BufferGeometry();
    this.fireflyGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.fireflyMat = new THREE.PointsMaterial({
      map: this.texFirefly,
      size: 0.58,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xffe678,
    });
    this.fireflies = new THREE.Points(this.fireflyGeo, this.fireflyMat);
    this.scene.add(this.fireflies);
  }

  _buildObjectPools() {
    this.objPool = [];
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    shadowGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 28; i++) {
      const g = new THREE.Group();
      const shadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({
        map: this.texShadow,
        transparent: true,
        depthWrite: false,
      }));
      shadow.position.y = 0.05;
      g.add(shadow);

      const aura = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.texItemGlow,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.85,
      }));
      g.add(aura);

      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.texProps.gnome,
        transparent: true,
        alphaTest: 0.03,
      }));
      g.add(sprite);

      g.visible = false;
      this.scene.add(g);
      this.objPool.push({ group: g, shadow, aura, sprite });
    }
    this._projVec = new THREE.Vector3();
  }

  // Night variant (Level 10): deep moonlit yard, colder fog, no warm dusk fill.
  setNight(on) {
    if (!this.ready || this.night === !!on) return; this.night = !!on;
    this.scene.background = new THREE.Color(on ? 0x05071a : 0x141333);
    this.scene.fog = new THREE.FogExp2(on ? 0x070b24 : 0x1c173c, on ? 0.024 : 0.0175);
    if (this.hemi) this.hemi.intensity = on ? 0.62 : 1.15;
    if (this.moonLight) { this.moonLight.intensity = on ? 1.25 : 1.0; this.moonLight.color.setHex(on ? 0xa8c4ff : 0xc8ddff); }
    if (this.duskFill) this.duskFill.intensity = on ? 0.08 : 0.58;
    this.renderer.toneMappingExposure = on ? 1.02 : 1.24;
  }

  setVisible(v) {
    if (this.isDomLayer) {
      this.canvas.style.display = v ? 'block' : 'none';
      if (!v) this.canvas.style.transform = '';
    }
  }

  getRenderStats() {
    const r = this.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles, isDomLayer: this.isDomLayer, fov: this.camera.fov };
  }

  projectToScreen(zNorm, laneX, curve) {
    const wz = normZToWorldZ(zNorm);
    const wx = curveOffset(wz, curve) + laneX * (PATH_HALF * 0.94);
    this._projVec.set(wx, 0.05, wz);
    this._projVec.project(this.camera);
    const sx = (this._projVec.x * 0.5 + 0.5) * this.W;
    const sy = (-this._projVec.y * 0.5 + 0.5) * this.H;
    return { x: sx, y: sy, wz, wx };
  }

  render(state) {
    if (!this.ready) return;
    const { t, scroll, curve, horizonX, pebbleMix, px = 0, objs, crashedObj, phase } = state;
    const pepaWorldX = px * (PATH_HALF * 0.94);

    // 1. Parallax twilight sky & cottage horizon
    this.horizonTex.offset.x = -(horizonX * 0.0012);
    this.moonSprite.position.x = -14 + ((horizonX * 0.04) % 18);
    this.stars.material.opacity = 0.72 + Math.sin(t * 2.1) * 0.16;

    // 2. Scroll continuous lush garden grass texture
    this.texGrass.offset.y = -(scroll * 0.55);

    // 3. Static baked meadow terrain (zero per-frame CPU vertex deformation!)

    const worldTravel = scroll * 5.6;

    // 4. Update irregular stepping stones & soft pebble patches nestled naturally in the grass
    for (const st of this.steppingStones) {
      const wz = 4 - ((st.zOff - worldTravel) % LOOP_LEN + LOOP_LEN) % LOOP_LEN;
      // Show stepping stones subtly everywhere, and reveal the mossy pebble patches more during pebble garden zones!
      st.group.visible = !st.isPatch || pebbleMix > 0.25;
      if (st.group.visible) {
        st.group.position.set(curveOffset(wz, curve) + st.xOff, 0, wz);
      }
    }

    // 5. Update asymmetrical fences, trees, flowerbeds & sparse solitary lanterns
    const activeLanterns = [];
    for (const gp of this.gardenProps) {
      const wz = 4 - ((gp.baseOffset - worldTravel) % LOOP_LEN + LOOP_LEN) % LOOP_LEN;
      const wx = curveOffset(wz, curve) + gp.side * gp.xDist;
      gp.group.position.set(wx, 0, wz);
      // Align fence sections smoothly along the local tangent of the garden curve!
      const tangent = (curveOffset(wz - 2, curve) - curveOffset(wz + 2, curve)) * 0.25;
      gp.group.rotation.y = Math.atan2(tangent, -1) + Math.PI;
      if (gp.isLantern && wz > -42 && wz < 2) {
        activeLanterns.push({ wx: wx - gp.side * 0.5, wz });
      }
    }
    activeLanterns.sort((a, b) => b.wz - a.wz);
    for (let i = 0; i < this.lanternLights.length; i++) {
      const L = this.lanternLights[i];
      if (activeLanterns[i]) {
        L.position.set(activeLanterns[i].wx, 2.0, activeLanterns[i].wz);
        L.intensity = 11.5 + Math.sin(t * 7 + i * 1.9) * 1.3;
      } else {
        L.intensity = 0;
      }
    }

    // 6. Update 720 real 3D swaying grass blades — blades near Pepa physically bend & part outward!
    const dummy = this._dummy;
    for (let i = 0; i < this.grassMeta.length; i++) {
      const g = this.grassMeta[i];
      const wz = 4 - ((g.zOff - worldTravel) % LOOP_LEN + LOOP_LEN) % LOOP_LEN;
      const wx = curveOffset(wz, curve) + g.xOff;
      const bank = Math.max(0, Math.abs(g.xOff) - PATH_HALF - 0.8);
      const yBase = bank > 0 ? Math.min(2.0, Math.pow(bank * 0.24, 1.38)) * 0.85 : 0;
      const sway = Math.sin(t * 4.2 + g.ph + wz * 0.35) * 0.28;

      // Physical parting push when Pepa charges through lawn grass!
      let partZ = 0;
      if (wz > -3.4 && wz < 2.2) {
        const dx = wx - pepaWorldX;
        const dist = Math.abs(dx);
        if (dist < 1.25) {
          const push = (1 - dist / 1.25);
          partZ = (dx >= 0 ? -1 : 1) * push * 0.95;
        }
      }

      dummy.position.set(wx, yBase, wz);
      dummy.rotation.set(sway * 0.65, g.rotY, sway + partZ);
      dummy.scale.setScalar(g.scale);
      dummy.updateMatrix();
      this.grassMesh.setMatrixAt(i, dummy.matrix);
    }
    this.grassMesh.instanceMatrix.needsUpdate = true;

    // 7. Animate 110 golden fireflies floating across the entire evening garden
    const fAttr = this.fireflyGeo.attributes.position;
    for (let i = 0; i < this.fireflyMeta.length; i++) {
      const m = this.fireflyMeta[i];
      const wz = 2 - (((-m.z + worldTravel * 0.45) % 58) + 58) % 58;
      const fx = curveOffset(wz, curve) + m.x + Math.sin(t * m.sp + m.ph) * 1.1;
      const fy = m.y + Math.cos(t * (m.sp * 1.2) + m.ph) * 0.42;
      fAttr.setXYZ(i, fx, fy, wz);
    }
    fAttr.needsUpdate = true;

    // 8. Render Pixar/DreamWorks obstacles & collectibles with soft ground shadows & golden halos
    const list = objs.slice();
    if (phase === 'crash' && crashedObj) list.push(crashedObj);
    let idx = 0;
    for (const o of list) {
      if (idx >= this.objPool.length) break;
      if (o.z > 1.02 || o.z < -0.18) continue;
      const slot = this.objPool[idx++];
      const wz = normZToWorldZ(o.z);
      const wx = curveOffset(wz, curve) + o.lane * (PATH_HALF * 0.94);
      slot.group.visible = true;
      slot.group.position.set(wx, 0, wz);

      const tex = this.texProps[o.kind] || this.texProps.gnome;
      if (slot.sprite.material.map !== tex) {
        slot.sprite.material.map = tex;
        slot.sprite.material.needsUpdate = true;
      }

      if (o.cat === 'item') {
        const bob = Math.sin(t * 6.5 + (o.wob || 0)) * 0.16;
        const sz = o.kind === 'sausage' ? 0.96 : o.kind === 'egg' ? 0.82 : 0.98;
        slot.sprite.scale.set(sz, sz, 1);
        slot.sprite.position.set(0, sz * 0.55 + 0.18 + bob, 0);
        slot.aura.visible = true;
        slot.aura.scale.set(sz * 1.65, sz * 1.65, 1);
        slot.aura.position.set(0, sz * 0.55 + 0.18 + bob, -0.05);
        slot.shadow.scale.set(1.1, 0.9, 1);
      } else {
        const sz = o.kind === 'mower' ? 1.42 : o.kind === 'gnome' ? 1.38 : o.kind === 'boulder' ? 1.25 : 1.28;
        slot.sprite.scale.set(sz, sz, 1);
        slot.sprite.position.set(0, sz * 0.46, 0);
        slot.aura.visible = o.kind === 'gnome';
        if (slot.aura.visible) {
          slot.aura.scale.set(0.95, 0.95, 1);
          slot.aura.position.set(-0.22, 0.58, 0.05);
        }
        slot.shadow.scale.set(sz * 0.95, sz * 0.65, 1);
      }
    }
    for (let i = idx; i < this.objPool.length; i++) {
      this.objPool[i].group.visible = false;
    }

    this.camera.rotation.z = 0;
    this.renderer.render(this.scene, this.camera);
  }
}
