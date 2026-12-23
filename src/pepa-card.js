// Celostránková karta "Můj Syčák" · šatník, dílna na zuby, špajz, trofeje & hlášky a 100% bezreklamní butik
import { W, H } from './const.js?v=20261223a';
import { FONT_T, FONT_B, INK, PAPER, NEON_Y, rr, wrap, hit, comicText, button, roundBtn, grimeRR } from './ui.js?v=20261223a';
import { syncLives, formatCountdown, openStripeCheckout } from './stripe.js?v=20261223a';

const BOUTIQUE_SKU_MAP = {
  sup_1: 'support_coffee',
  sup_2: 'support_voices',
  sup_3: 'support_patron',
  em_teeth: 'emergency_teeth',
  em_energy: 'evening_energy',
  em_kit: 'handyman_kit',
  club: 'pepa_club',
};

const GOLD = '#f2c14e';
const GOLD_BRIGHT = '#ffe48f';
const GOLD_DIM = '#b58b32';
const WINE = '#7a283b';
const CARD_BG = '#f2e8d5';
const DARK_PANEL = '#1d1419';

export const WARDROBE_CATS = [
  { id: 'head', label: 'Hlava' },
  { id: 'eyes', label: 'Oči a masky' },
  { id: 'neck', label: 'Krk a šperky' },
  { id: 'lair', label: 'Pelíšek' },
];

export const ACCESSORIES = [
  // Hlava
  {
    id: 'beanie',
    cat: 'head',
    slot: 'head',
    name: 'Zlodějskej kulich',
    cost: 60,
    source: 'lup',
    desc: 'Když lezeš do kurníku, chce to aspoň trochu úrovně.',
    quip: '„V tomhle kulichu mě nepozná ani vlastní máma.“',
  },
  {
    id: 'helmet',
    cat: 'head',
    slot: 'head',
    name: 'Kutilská helma s čelovkou',
    cost: 95,
    source: 'lup',
    desc: 'Svítí přímo do sklepa. Pan domácí neví, odkud to přišlo.',
    quip: '„Bezpečnost práce? Hlavně ať nepadá omítka do zavařenin.“',
  },
  {
    id: 'fedora',
    cat: 'head',
    slot: 'head',
    name: 'Klubovej klobouk',
    cost: 0,
    source: 'club',
    badge: 'PEPŮV KLUB',
    boutiqueTab: 'club',
    desc: 'Mafiánskej šmrnc pro členy Pepova tajnýho klubu.',
    quip: '„Takhle už bych klidně mohl kandidovat na starostu.“',
  },

  // Oči a masky
  {
    id: 'mask',
    cat: 'eyes',
    slot: 'eyes',
    name: 'Zlodějská škraboška',
    cost: 45,
    source: 'lup',
    desc: 'Klasika s výřezem na oči. Nikdo tě nepozná, jen podle smíchu.',
    quip: '„Škraboška sedí jak ulitá. Pan domácí nemá šanci.“',
  },
  {
    id: 'shades',
    cat: 'eyes',
    slot: 'eyes',
    name: 'Černý brýle z tržnice',
    cost: 30,
    source: 'lup',
    desc: 'Tváříš se tajemně i ve tři odpoledne za kůlnou.',
    quip: '„Brýle z tržnice za třicet, ale respekt jako z filmu.“',
  },

  // Krk a šperky
  {
    id: 'chain',
    cat: 'neck',
    slot: 'neck',
    name: 'Zlatej řetěz veksláka',
    cost: 0,
    source: 'support',
    badge: 'PODPORA HRY',
    boutiqueTab: 'sup_2',
    desc: 'Poctivý zlatý články. Dárek za podporu dalších hlášek a smíchu.',
    quip: '„Čistý zlato z bazaru. Teda skoro čistý, ale blyští se parádně.“',
  },
  {
    id: 'collar',
    cat: 'neck',
    slot: 'neck',
    name: 'Koženej obojek s cvočky',
    cost: 140,
    source: 'lup',
    desc: 'Aby kočky ze sousedství věděly, s kým maj tu čest.',
    quip: '„Cvočky se lesknou, kočky radši přecházej na druhej chodník.“',
  },
  {
    id: 'scarf',
    cat: 'neck',
    slot: 'neck',
    name: 'Károvaná šála z půdy',
    cost: 70,
    source: 'lup',
    desc: 'Našel ji v kufru po dědovi. Hřeje při nočních výpadech.',
    quip: '„Děda by měl radost, že šála zase slouží dobrý věci.“',
  },

  // Pelíšek
  {
    id: 'cushion',
    cat: 'lair',
    slot: 'lair',
    name: 'Pampeliškovej polštářek',
    cost: 55,
    source: 'lup',
    desc: 'První krok k pořádně měkkýmu hnízdečku v garáži.',
    quip: '„Měkký jak z pampelišek. Tady se bude kout pikle samo.“',
  },
  {
    id: 'mug',
    cat: 'lair',
    slot: 'lair',
    name: 'Plecháček na turka',
    cost: 0,
    source: 'support',
    badge: 'KAFE PRO TVŮRCE',
    boutiqueTab: 'sup_1',
    desc: 'Stylovej hrnek horkýho kafe. Dárek za podporu tvůrců hry.',
    quip: '„Po třech turcích z tohohle hrnku překousnu i okap.“',
  },
  {
    id: 'bowl',
    cat: 'lair',
    slot: 'lair',
    name: 'Zlatá miska mecenáše',
    cost: 0,
    source: 'support',
    badge: 'MECENÁŠ',
    boutiqueTab: 'sup_3',
    desc: 'Královskej žlab se zlatým leskem přímo do Pepova doupěte.',
    quip: '„Zlatá miska přímo u nohou. Teď už jen plnou spíž.“',
  },
];

export const UPGRADES = [
  { id: 'enamel', name: 'Leštěná sklovina', cost: 80,  badge: '+1 ZUB', desc: '+1 startovní zub navíc do každýho levelu.' },
  { id: 'fangs',  name: 'Tvrdší špičáky',   cost: 140, badge: '-10 %',  desc: 'Zuby při kousání ubývaj o 10 % pomalejc.' },
];

export const PANTRY = [
  { id: 'coffee',   name: 'Kávová sedlina',  cost: 25, desc: 'Na 6 s zpomalí vodu a šetří zuby.' },
  { id: 'vd41',     name: 'Sprej VD-41',     cost: 30, desc: 'Povolí rezavou klapku a pomůže proklouznout.' },
  { id: 'gum',      name: 'Žvýkačka',        cost: 25, desc: 'Zalepí díru líp než instalatér.' },
  { id: 'paintcan', name: 'Plechovka barvy', cost: 45, desc: '8 sekund amoku i přes plech.' },
];

export const TROPHIES = [
  { id: 'pumpkin', name: 'Křupavá dýně',          source: 'Level 1',  desc: 'Krtek si myslel, že má zásoby v bezpečí. Neměl.', check: (s) => !!(s.levels && s.levels['w1-l1'] && s.levels['w1-l1'].stars) },
  { id: 'jar',     name: 'Zavařovačka ze sklepa', source: 'Level 2',  desc: 'Okresní soutěž skončila dřív, než začala.', check: (s) => !!(s.levels && s.levels['w1-l2'] && s.levels['w1-l2'].stars) },
  { id: 'feather', name: 'Pírko z kurníku',       source: 'Level 3',  desc: 'Slepice můžou podat stížnost u krtka.', check: (s) => !!(s.levels && s.levels['w1-l3'] && s.levels['w1-l3'].stars) },
  { id: 'gnome',   name: 'Zahradní trpaslík',     source: 'Zdrhačka', desc: 'Jedinej svědek nočního úprku přes záhon.', check: (s) => (s.runnerBest || 0) >= 25 },
  { id: 'wire',    name: 'Jiskřící drát',         source: 'Motor',    desc: 'Překousnout a tvářit se, že to tak bylo vždycky.', check: (s) => !!s.engineWon },
];

export const VOX_CLIPS = [
  { id: 'v1', label: 'Škodolibej chechot', file: 'assets/audio/vox/01_chechot_kratky.mp3' },
  { id: 'v2', label: 'Vítězný „Jó!“',      file: 'assets/audio/vox/02_vitezne_jo.mp3' },
  { id: 'v3', label: '„Boží!“',            file: 'assets/audio/vox/06_hlaska_bozi.mp3' },
  { id: 'v4', label: 'Smích se zakuckáním', file: 'assets/audio/vox/07_chechot_se_zakuckanim.mp3' },
  { id: 'v5', label: 'Kávová sedlina',     file: 'assets/audio/vox/11_mlaskani_kavova_sedlina.mp3' },
];

const TABS = [
  { id: 'tuning',   label: 'ŠATNÍK' },
  { id: 'workshop', label: 'DÍLNA & ŠPAJZ' },
  { id: 'trophies', label: 'TROFEJE' },
  { id: 'boutique', label: 'BUTIK' },
];

const ACC_BY_ID = Object.fromEntries(ACCESSORIES.map((a) => [a.id, a]));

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

// =========================================================================
// KOMIKSOVÉ KRESLENÍ DOPLŇKŮ (přesně mapováno na 512x640 pepa_fullbody.png)
// =========================================================================
// Osa očí Pepy: levé oko (182,122), pravé oko (238,106) -> sklon -0.278 rad
// Temeno mezi ušima: (176,84) .. (276,56) -> střed (224,62), sklon -0.26 rad
// Krk: vlevo (194,182), střed krku (240,196), vpravo (294,174)
// Hruď pro řetěz: (193,184) -> (226,252) -> (295,180)
// Volné místo v pelíšku vlevo u tlap: (88, 566)

function evalQuad(p0, p1, p2, t) {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
    dx: 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
    dy: 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
  };
}

function drawGoldChainOnPepa(ctx, px, py, sx, sy) {
  const p0 = { x: px + 195 * sx, y: py + 183 * sy };
  const p1 = { x: px + 230 * sx, y: py + 314 * sy };
  const p2 = { x: px + 292 * sx, y: py + 178 * sy };

  ctx.save();
  // 1. Měkký vržený stín na kožich pod řetězem
  ctx.save();
  ctx.strokeStyle = 'rgba(12, 6, 3, 0.50)';
  ctx.lineWidth = 14 * sx;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p0.x + 2 * sx, p0.y + 7 * sy);
  ctx.quadraticCurveTo(p1.x + 3 * sx, p1.y + 9 * sy, p2.x + 2 * sx, p2.y + 7 * sy);
  ctx.stroke();
  ctx.restore();

  // 2. Vekslácký kubánský řetěz ze 17 plastických propletených článků
  const links = 17;
  for (let i = 0; i <= links; i++) {
    const t = i / links;
    const pt = evalQuad(p0, p1, p2, t);
    const ang = Math.atan2(pt.dy, pt.dx);
    // Perspektivní zmenšení u krajů krku, plnější vepředu na hrudi
    const depth = 0.78 + 0.28 * Math.sin(t * Math.PI);
    const rx = 8.4 * sx * depth;
    const ry = 5.4 * sy * depth;
    const tilted = (i % 2 === 0) ? 0.16 : -0.16;

    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(ang + tilted);

    // Tmavý tušový obrys článku
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx + 1.6 * sx, ry + 1.5 * sy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Teplý kovový zlatý gradient článku
    const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
    g.addColorStop(0, '#fff5b8');
    g.addColorStop(0.28, '#f8c94c');
    g.addColorStop(0.68, '#c88318');
    g.addColorStop(1, '#6f4007');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Vnitřní tmavý průhled článku (propletený efekt)
    ctx.fillStyle = '#2d1a0a';
    ctx.beginPath();
    ctx.ellipse(0, 0.3 * sy, rx * 0.46, ry * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b540c';
    ctx.lineWidth = Math.max(0.8, 1.0 * sx);
    ctx.stroke();

    // Ostrý bílý komiksový odlesk na horní hraně
    ctx.fillStyle = 'rgba(255, 252, 232, 0.90)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.22, -ry * 0.46, rx * 0.36, ry * 0.20, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // 3. Malý vkusný zlatý medailon (zlatý zub/placka) na spodním vrcholu řetězu
  const mid = evalQuad(p0, p1, p2, 0.48);
  ctx.save();
  ctx.translate(mid.x, mid.y + 12 * sy);
  // Stín medailonu
  ctx.fillStyle = 'rgba(10, 5, 2, 0.52)';
  ctx.beginPath();
  ctx.arc(2 * sx, 4 * sy, 12.5 * sx, 0, Math.PI * 2);
  ctx.fill();
  // Očko
  ctx.fillStyle = '#e5aa2b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, 2 * sx);
  ctx.beginPath();
  ctx.roundRect(-3.5 * sx, -15 * sy, 7 * sx, 7 * sy, 2 * sx);
  ctx.fill();
  ctx.stroke();
  // Tělo medailonu
  const mg = ctx.createRadialGradient(-4 * sx, -4 * sy, 1, 0, 0, 13 * sx);
  mg.addColorStop(0, '#fff7c6');
  mg.addColorStop(0.45, '#f5c03d');
  mg.addColorStop(0.85, '#b67110');
  mg.addColorStop(1, '#6c3e06');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(0, 0, 12 * sx, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Vnitřní zlatý okraj
  ctx.strokeStyle = 'rgba(255, 248, 210, 0.72)';
  ctx.lineWidth = Math.max(0.8, 1.3 * sx);
  ctx.beginPath();
  ctx.arc(0, 0, 8.8 * sx, 0, Math.PI * 2);
  ctx.stroke();
  // Vyryté "P" uprostřed medailonu
  ctx.fillStyle = '#5c3305';
  ctx.font = '900 ' + Math.round(13 * sx) + 'px ' + FONT_B;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', 0, 0.8 * sy);
  // Třpytka na okraji medailonu
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-5 * sx, -5 * sy, 2.2 * sx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawCollarOnPepa(ctx, px, py, sx, sy) {
  const p0 = { x: px + 194 * sx, y: py + 179 * sy };
  const p1 = { x: px + 240 * sx, y: py + 218 * sy };
  const p2 = { x: px + 294 * sx, y: py + 171 * sy };

  ctx.save();
  // Vržený stín na krk
  ctx.strokeStyle = 'rgba(8, 4, 2, 0.55)';
  ctx.lineWidth = 22 * sy;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y + 5 * sy);
  ctx.quadraticCurveTo(p1.x, p1.y + 6 * sy, p2.x, p2.y + 5 * sy);
  ctx.stroke();

  // Tušový obrys obojku
  ctx.strokeStyle = INK;
  ctx.lineWidth = 22 * sy;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  ctx.stroke();

  // Kožený pásek s gradientem
  const lg = ctx.createLinearGradient(p0.x, p0.y - 10 * sy, p2.x, p1.y + 10 * sy);
  lg.addColorStop(0, '#44282b');
  lg.addColorStop(0.5, '#25181b');
  lg.addColorStop(1, '#120b0d');
  ctx.strokeStyle = lg;
  ctx.lineWidth = 17 * sy;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  ctx.stroke();

  // Prošití horní a spodní hrany
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.35)';
  ctx.lineWidth = Math.max(1, 1.3 * sx);
  ctx.setLineDash([4 * sx, 4 * sx]);
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y - 5.5 * sy);
  ctx.quadraticCurveTo(p1.x, p1.y - 5.5 * sy, p2.x, p2.y - 5.5 * sy);
  ctx.stroke();
  ctx.setLineDash([]);

  // 5 plastických zlatých cvočků po křivce
  for (const t of [0.14, 0.32, 0.50, 0.68, 0.86]) {
    const pt = evalQuad(p0, p1, p2, t);
    const r = (t === 0.5 ? 5.6 : 4.8) * sx;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.3 * sx, 0, Math.PI * 2);
    ctx.fill();
    const sg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0.5, 0, 0, r);
    sg.addColorStop(0, '#fff7cc');
    sg.addColorStop(0.5, '#e8b63c');
    sg.addColorStop(1, '#7c4c0a');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawScarfOnPepa(ctx, px, py, sx, sy) {
  ctx.save();
  // Visící cíp šály přes levou část hrudi
  ctx.save();
  ctx.fillStyle = 'rgba(10, 4, 2, 0.42)';
  ctx.beginPath();
  ctx.moveTo(px + 204 * sx, py + 196 * sy);
  ctx.quadraticCurveTo(px + 196 * sx, py + 236 * sy, px + 188 * sx, py + 276 * sy);
  ctx.lineTo(px + 220 * sx, py + 272 * sy);
  ctx.quadraticCurveTo(px + 225 * sx, py + 232 * sy, px + 232 * sx, py + 198 * sy);
  ctx.closePath();
  ctx.fill();

  const tg = ctx.createLinearGradient(px + 190 * sx, py + 194 * sy, px + 225 * sx, py + 272 * sy);
  tg.addColorStop(0, '#9c2c3e');
  tg.addColorStop(1, '#5e1724');
  ctx.fillStyle = tg;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.5, 2.6 * sx);
  ctx.beginPath();
  ctx.moveTo(px + 200 * sx, py + 194 * sy);
  ctx.quadraticCurveTo(px + 192 * sx, py + 234 * sy, px + 185 * sx, py + 270 * sy);
  ctx.lineTo(px + 216 * sx, py + 266 * sy);
  ctx.quadraticCurveTo(px + 222 * sx, py + 230 * sy, px + 228 * sx, py + 194 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Károvaný vzor na cípu
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.65)';
  ctx.lineWidth = Math.max(1, 2.2 * sx);
  ctx.beginPath();
  ctx.moveTo(px + 207 * sx, py + 196 * sy);
  ctx.lineTo(px + 196 * sx, py + 266 * sy);
  ctx.moveTo(px + 193 * sx, py + 225 * sy);
  ctx.lineTo(px + 221 * sx, py + 223 * sy);
  ctx.moveTo(px + 189 * sx, py + 249 * sy);
  ctx.lineTo(px + 218 * sx, py + 247 * sy);
  ctx.stroke();

  // Třásně na konci cípu
  ctx.strokeStyle = '#e8c47a';
  ctx.lineWidth = Math.max(1.2, 2.0 * sx);
  for (let i = 0; i < 5; i++) {
    const fx = px + (188 + i * 6.5) * sx;
    const fy = py + (269 - i * 0.8) * sy;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx - 2 * sx, fy + 11 * sy);
    ctx.stroke();
  }
  ctx.restore();

  // Hlavní omotaný pás kolem krku
  const p0 = { x: px + 192 * sx, y: py + 182 * sy };
  const p1 = { x: px + 242 * sx, y: py + 222 * sy };
  const p2 = { x: px + 296 * sx, y: py + 172 * sy };
  ctx.strokeStyle = INK;
  ctx.lineWidth = 28 * sy;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  ctx.stroke();

  const sg = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
  sg.addColorStop(0, '#a83244');
  sg.addColorStop(0.5, '#7e2030');
  sg.addColorStop(1, '#4f121d');
  ctx.strokeStyle = sg;
  ctx.lineWidth = 22 * sy;
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
  ctx.stroke();

  // Zlatý proužek uprostřed šály
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.72)';
  ctx.lineWidth = Math.max(1.2, 2.4 * sy);
  ctx.beginPath();
  ctx.moveTo(p0.x + 2 * sx, p0.y);
  ctx.quadraticCurveTo(p1.x, p1.y, p2.x - 2 * sx, p2.y);
  ctx.stroke();
  ctx.restore();
}

function drawMaskOnPepa(ctx, px, py, sx, sy) {
  // Škraboška přesně podél osy očí (levé oko 182,122; pravé oko 238,106)
  // S vyříznutými otvory (evenodd), aby Pepův škodolibý pohled zůstal 100 % vidět!
  ctx.save();

  // Vlající cíp/uzel stuhy za pravým spánkem u ucha
  ctx.fillStyle = '#18141a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.4, 2.4 * sx);
  ctx.beginPath();
  ctx.moveTo(px + 280 * sx, py + 86 * sy);
  ctx.quadraticCurveTo(px + 306 * sx, py + 76 * sy, px + 322 * sx, py + 92 * sy);
  ctx.quadraticCurveTo(px + 306 * sx, py + 96 * sy, px + 284 * sx, py + 95 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(px + 282 * sx, py + 91 * sy);
  ctx.quadraticCurveTo(px + 304 * sx, py + 98 * sy, px + 314 * sx, py + 114 * sy);
  ctx.quadraticCurveTo(px + 296 * sx, py + 109 * sy, px + 280 * sx, py + 98 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Měkký vržený stín masky na obličej
  const defineMaskPath = (ox, oy) => {
    ctx.beginPath();
    // Vnější silueta zlodějské škrabošky (kopíruje obočí a lícní kosti)
    ctx.moveTo(px + (165 + ox) * sx, py + (116 + oy) * sy);
    ctx.quadraticCurveTo(px + (182 + ox) * sx, py + (100 + oy) * sy, px + (203 + ox) * sx, py + (103 + oy) * sy);
    ctx.quadraticCurveTo(px + (234 + ox) * sx, py + (84 + oy) * sy, px + (278 + ox) * sx, py + (84 + oy) * sy);
    ctx.quadraticCurveTo(px + (286 + ox) * sx, py + (94 + oy) * sy, px + (277 + ox) * sx, py + (108 + oy) * sy);
    ctx.quadraticCurveTo(px + (246 + ox) * sx, py + (126 + oy) * sy, px + (212 + ox) * sx, py + (122 + oy) * sy);
    ctx.quadraticCurveTo(px + (192 + ox) * sx, py + (138 + oy) * sy, px + (166 + ox) * sx, py + (132 + oy) * sy);
    ctx.quadraticCurveTo(px + (160 + ox) * sx, py + (124 + oy) * sy, px + (165 + ox) * sx, py + (116 + oy) * sy);
    ctx.closePath();

    // Levý oční výřez (přesně na Pepovo levé oko 182, 122)
    ctx.moveTo(px + (171 + ox) * sx, py + (124 + oy) * sy);
    ctx.quadraticCurveTo(px + (181 + ox) * sx, py + (113 + oy) * sy, px + (194 + ox) * sx, py + (119 + oy) * sy);
    ctx.quadraticCurveTo(px + (183 + ox) * sx, py + (131 + oy) * sy, px + (171 + ox) * sx, py + (124 + oy) * sy);
    ctx.closePath();

    // Pravý oční výřez (přesně na Pepovo pravé oko 238, 106)
    ctx.moveTo(px + (218 + ox) * sx, py + (110 + oy) * sy);
    ctx.quadraticCurveTo(px + (236 + ox) * sx, py + (95 + oy) * sy, px + (259 + ox) * sx, py + (101 + oy) * sy);
    ctx.quadraticCurveTo(px + (241 + ox) * sx, py + (118 + oy) * sy, px + (218 + ox) * sx, py + (110 + oy) * sy);
    ctx.closePath();
  };

  // Stín pod maskou
  defineMaskPath(2, 4);
  ctx.fillStyle = 'rgba(8, 4, 2, 0.48)';
  ctx.fill('evenodd');

  // Samotná látková škraboška s malířským stíněním
  defineMaskPath(0, 0);
  const mg = ctx.createLinearGradient(px + 166 * sx, py + 90 * sy, px + 280 * sx, py + 126 * sy);
  mg.addColorStop(0, '#362f3b');
  mg.addColorStop(0.45, '#1f1a24');
  mg.addColorStop(1, '#100d13');
  ctx.fillStyle = mg;
  ctx.fill('evenodd');
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.4, 2.5 * sx);
  ctx.stroke();

  // Jemný zlatavý / látkový lesk po horní hraně škrabošky
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.22)';
  ctx.lineWidth = Math.max(1, 1.8 * sx);
  ctx.beginPath();
  ctx.moveTo(px + 174 * sx, py + 109 * sy);
  ctx.quadraticCurveTo(px + 200 * sx, py + 103 * sy, px + 204 * sx, py + 105 * sy);
  ctx.moveTo(px + 216 * sx, py + 96 * sy);
  ctx.quadraticCurveTo(px + 244 * sx, py + 87 * sy, px + 271 * sx, py + 88 * sy);
  ctx.stroke();

  ctx.restore();
}

function drawShadesOnPepa(ctx, px, py, sx, sy) {
  // Brýle přesně na očích: levé (180, 122), pravé (238, 106), úhel -0.278 rad
  ctx.save();
  // Nožička směrem k pravému uchu
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2.2, 4.4 * sx);
  ctx.beginPath();
  ctx.moveTo(px + 260 * sx, py + 96 * sy);
  ctx.lineTo(px + 292 * sx, py + 78 * sy);
  ctx.stroke();
  ctx.strokeStyle = '#c89b38';
  ctx.lineWidth = Math.max(1.2, 2.2 * sx);
  ctx.beginPath();
  ctx.moveTo(px + 260 * sx, py + 96 * sy);
  ctx.lineTo(px + 292 * sx, py + 78 * sy);
  ctx.stroke();

  // Lokální souřadný systém podél osy očí se středem na kořeni nosu (206, 114)
  ctx.translate(px + 206 * sx, py + 114 * sy);
  ctx.rotate(-0.278);

  // Vržený stín obrouček na obličej
  ctx.fillStyle = 'rgba(8, 4, 2, 0.42)';
  ctx.beginPath();
  ctx.roundRect(-41 * sx, -9 * sy, 32 * sx, 23 * sy, [6 * sx, 6 * sx, 11 * sx, 10 * sx]);
  ctx.roundRect(7 * sx, -11 * sy, 46 * sx, 25 * sy, [7 * sx, 7 * sx, 13 * sx, 12 * sx]);
  ctx.fill();

  // Zlatý dvojitý můstek přes nos
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, 4.2 * sx);
  ctx.beginPath();
  ctx.moveTo(-11 * sx, -5 * sy);
  ctx.quadraticCurveTo(-2 * sx, -10 * sy, 9 * sx, -6 * sy);
  ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = Math.max(1.2, 2.2 * sx);
  ctx.beginPath();
  ctx.moveTo(-11 * sx, -5 * sy);
  ctx.quadraticCurveTo(-2 * sx, -10 * sy, 9 * sx, -6 * sy);
  ctx.stroke();

  const drawLens = (x, y, w, h) => {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#2a2b36');
    g.addColorStop(0.45, '#12131b');
    g.addColorStop(1, '#09090d');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#d8a944';
    ctx.lineWidth = Math.max(1.5, 2.8 * sx);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, [6 * sx, 6 * sx, 12 * sx, 11 * sx]);
    ctx.fill();
    ctx.stroke();

    // Vnější tmavá kontura
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, 1.4 * sx);
    ctx.stroke();

    // Ostré diagonální komiksové odlesky na skle
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 2 * sx, y + 2 * sy, w - 4 * sx, h - 4 * sy, 6 * sx);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 245, 215, 0.34)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.14, y - 2 * sy);
    ctx.lineTo(x + w * 0.36, y - 2 * sy);
    ctx.lineTo(x + w * 0.08, y + h + 2 * sy);
    ctx.lineTo(x - w * 0.06, y + h + 2 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 215, 0.18)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.44, y - 2 * sy);
    ctx.lineTo(x + w * 0.54, y - 2 * sy);
    ctx.lineTo(x + w * 0.26, y + h + 2 * sy);
    ctx.lineTo(x + w * 0.18, y + h + 2 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Levá očnice (užší v perspektivě) a pravá očnice (plnější)
  drawLens(-41 * sx, -12 * sy, 32 * sx, 22 * sy);
  drawLens(6 * sx, -14 * sy, 46 * sx, 24 * sy);
  ctx.restore();
}

function drawBeanieOnPepa(ctx, px, py, sx, sy) {
  // Kulich sedí přesně mezi ušima: střed temene (223, 62), úhel -0.26 rad
  ctx.save();
  ctx.translate(px + 223 * sx, py + 62 * sy);
  ctx.rotate(-0.26);

  // Vržený stín lemu na čelo
  ctx.fillStyle = 'rgba(8, 4, 2, 0.46)';
  ctx.beginPath();
  ctx.ellipse(0, 12 * sy, 53 * sx, 11 * sy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Kopule kulichu
  const bg = ctx.createLinearGradient(-20 * sx, -46 * sy, 25 * sx, 14 * sy);
  bg.addColorStop(0, '#504754');
  bg.addColorStop(0.55, '#2b2530');
  bg.addColorStop(1, '#151218');
  ctx.fillStyle = bg;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.6, 3.0 * sx);
  ctx.beginPath();
  ctx.moveTo(-48 * sx, 4 * sy);
  ctx.bezierCurveTo(-50 * sx, -40 * sy, -16 * sx, -48 * sy, 4 * sx, -46 * sy);
  ctx.bezierCurveTo(32 * sx, -44 * sy, 50 * sx, -30 * sy, 50 * sx, 4 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Švy na kopuli
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = Math.max(1, 1.6 * sx);
  for (const cxOff of [-18, 16]) {
    ctx.beginPath();
    ctx.moveTo(2 * sx, -45 * sy);
    ctx.quadraticCurveTo(cxOff * sx, -24 * sy, cxOff * 1.4 * sx, 0);
    ctx.stroke();
  }

  // Ohrnutý žebrovaný lem
  const lg = ctx.createLinearGradient(0, -6 * sy, 0, 16 * sy);
  lg.addColorStop(0, '#3a333f');
  lg.addColorStop(1, '#1c1820');
  ctx.fillStyle = lg;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.6, 2.8 * sx);
  ctx.beginPath();
  ctx.roundRect(-54 * sx, -6 * sy, 108 * sx, 20 * sy, 8 * sx);
  ctx.fill();
  ctx.stroke();

  // Žebrování lemu
  ctx.strokeStyle = 'rgba(255, 245, 230, 0.14)';
  ctx.lineWidth = Math.max(1, 1.5 * sx);
  for (let rx = -42; rx <= 42; rx += 10) {
    ctx.beginPath();
    ctx.moveTo(rx * sx, -4 * sy);
    ctx.lineTo(rx * sx, 12 * sy);
    ctx.stroke();
  }

  // Malá našitá zlatá cedulka na lemu
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, 1.5 * sx);
  ctx.beginPath();
  ctx.roundRect(18 * sx, -2 * sy, 18 * sx, 11 * sy, 3 * sx);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawHelmetOnPepa(ctx, px, py, sx, sy) {
  // Žlutá kutilská helma s čelovkou na temeni mezi ušima
  ctx.save();
  ctx.translate(px + 223 * sx, py + 60 * sy);
  ctx.rotate(-0.26);

  // Stín na čelo
  ctx.fillStyle = 'rgba(8, 4, 2, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-4 * sx, 14 * sy, 56 * sx, 10 * sy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Kopule helmy
  const hg = ctx.createRadialGradient(-12 * sx, -28 * sy, 4 * sx, 0, -10 * sy, 58 * sx);
  hg.addColorStop(0, '#fff29a');
  hg.addColorStop(0.45, '#f5c230');
  hg.addColorStop(0.88, '#c28012');
  hg.addColorStop(1, '#855008');
  ctx.fillStyle = hg;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.6, 3.0 * sx);
  ctx.beginPath();
  ctx.moveTo(-50 * sx, 4 * sy);
  ctx.bezierCurveTo(-52 * sx, -44 * sy, -16 * sx, -50 * sy, 4 * sx, -48 * sy);
  ctx.bezierCurveTo(34 * sx, -46 * sy, 52 * sx, -30 * sy, 52 * sx, 4 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Středové žebro helmy
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath();
  ctx.roundRect(-8 * sx, -48 * sy, 16 * sx, 42 * sy, 6 * sx);
  ctx.fill();
  ctx.stroke();

  // Kšilt helmy (mírně dopředu doleva)
  ctx.fillStyle = '#d49118';
  ctx.beginPath();
  ctx.ellipse(-6 * sx, 6 * sy, 60 * sx, 10 * sy, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Popruh čelovky
  ctx.fillStyle = '#241e26';
  ctx.beginPath();
  ctx.roundRect(-52 * sx, -10 * sy, 104 * sx, 10 * sy, 3 * sx);
  ctx.fill();
  ctx.stroke();

  // Svítilna čelovky + jemný světelný kužel
  ctx.save();
  const beam = ctx.createRadialGradient(-24 * sx, -4 * sy, 2 * sx, -54 * sx, 6 * sy, 46 * sx);
  beam.addColorStop(0, 'rgba(255, 252, 210, 0.60)');
  beam.addColorStop(1, 'rgba(255, 240, 160, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(-18 * sx, -6 * sy);
  ctx.lineTo(-78 * sx, -22 * sy);
  ctx.lineTo(-72 * sx, 28 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#3b3540';
  ctx.beginPath();
  ctx.roundRect(-24 * sx, -15 * sy, 20 * sx, 16 * sy, 5 * sx);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff9d6';
  ctx.beginPath();
  ctx.ellipse(-20 * sx, -7 * sy, 5 * sx, 6 * sy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawFedoraOnPepa(ctx, px, py, sx, sy) {
  // Mafiánská klubová fedora se zlatou stuhou na temeni
  ctx.save();
  ctx.translate(px + 224 * sx, py + 58 * sy);
  ctx.rotate(-0.24);

  // Stín krempy na čelo
  ctx.fillStyle = 'rgba(8, 4, 2, 0.50)';
  ctx.beginPath();
  ctx.ellipse(-4 * sx, 12 * sy, 68 * sx, 12 * sy, 0, 0, Math.PI * 2);
  ctx.fill();

  // Krempa (zadní a přední zakřivení)
  const bg = ctx.createLinearGradient(-70 * sx, 0, 70 * sx, 12 * sy);
  bg.addColorStop(0, '#3a1b26');
  bg.addColorStop(0.5, '#22131a');
  bg.addColorStop(1, '#12090d');
  ctx.fillStyle = bg;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.6, 3.0 * sx);
  ctx.beginPath();
  ctx.moveTo(-74 * sx, 6 * sy);
  ctx.quadraticCurveTo(-20 * sx, -8 * sy, 70 * sx, 4 * sy);
  ctx.quadraticCurveTo(10 * sx, 20 * sy, -74 * sx, 6 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Koruna klobouku s promáčklinou
  const cg = ctx.createLinearGradient(-34 * sx, -46 * sy, 38 * sx, 4 * sy);
  cg.addColorStop(0, '#4f2434');
  cg.addColorStop(0.55, '#2a141d');
  cg.addColorStop(1, '#140a0e');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-46 * sx, 2 * sy);
  ctx.quadraticCurveTo(-40 * sx, -44 * sy, -14 * sx, -46 * sy);
  ctx.quadraticCurveTo(2 * sx, -36 * sy, 16 * sx, -44 * sy);
  ctx.quadraticCurveTo(42 * sx, -42 * sy, 46 * sx, 2 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Zlatá klubová stuha
  const sg = ctx.createLinearGradient(-46 * sx, -10 * sy, 46 * sx, 2 * sy);
  sg.addColorStop(0, '#ffe899');
  sg.addColorStop(0.5, '#f2c14e');
  sg.addColorStop(1, '#a66b14');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(-46 * sx, -10 * sy);
  ctx.quadraticCurveTo(0, -4 * sy, 46 * sx, -10 * sy);
  ctx.lineTo(47 * sx, 2 * sy);
  ctx.quadraticCurveTo(0, 8 * sy, -47 * sx, 2 * sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Malá bílá hrací karta / lístek za stuhou
  ctx.save();
  ctx.translate(26 * sx, -18 * sy);
  ctx.rotate(0.28);
  ctx.fillStyle = '#fff5dc';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1, 1.8 * sx);
  ctx.beginPath();
  ctx.roundRect(-7 * sx, -11 * sy, 14 * sx, 19 * sy, 2 * sx);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9c2233';
  ctx.beginPath();
  ctx.arc(0, -2 * sy, 2.5 * sx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawLairPropOnPepa(ctx, id, px, py, sx, sy, t) {
  // Volné místo v pelíšku vlevo dole u Pepových nohou (x ~ 82, y ~ 566)
  const cx = px + 68 * sx;
  const cy = py + 514 * sy;

  ctx.save();
  ctx.translate(cx, cy);

  // Stín na zemi
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 26 * sy, 52 * sx, 12 * sy, 0, 0, Math.PI * 2);
  ctx.fill();

  if (id === 'bowl') {
    // Zlatá miska mecenáše s nápisem PEPA
    const bg = ctx.createLinearGradient(-46 * sx, -10 * sy, 46 * sx, 26 * sy);
    bg.addColorStop(0, '#fff2ad');
    bg.addColorStop(0.38, '#f5c03c');
    bg.addColorStop(0.8, '#b67110');
    bg.addColorStop(1, '#6e3f06');
    ctx.fillStyle = bg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.6, 3.0 * sx);
    ctx.beginPath();
    ctx.moveTo(-42 * sx, -8 * sy);
    ctx.lineTo(-50 * sx, 22 * sy);
    ctx.quadraticCurveTo(0, 34 * sy, 50 * sx, 22 * sy);
    ctx.lineTo(42 * sx, -8 * sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vnitřek misky s dobrotami
    ctx.fillStyle = '#4f2c12';
    ctx.beginPath();
    ctx.ellipse(0, -8 * sy, 42 * sx, 12 * sy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Křupavé pamlsky v misce
    ctx.fillStyle = '#d98c36';
    for (const [ox, oy] of [[-18, -10], [-4, -13], [12, -10], [22, -7], [-8, -6], [6, -6]]) {
      ctx.beginPath();
      ctx.arc(ox * sx, oy * sy, 6.5 * sx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Nápis PEPA na misce
    ctx.fillStyle = '#5c3104';
    ctx.font = '900 ' + Math.round(14 * sx) + 'px ' + FONT_B;
    ctx.textAlign = 'center';
    ctx.fillText('PEPA', 0, 16 * sy);

    // Odlesk
    ctx.fillStyle = 'rgba(255, 255, 240, 0.72)';
    ctx.beginPath();
    ctx.roundRect(-34 * sx, 0, 9 * sx, 18 * sy, 4 * sx);
    ctx.fill();
  } else if (id === 'mug') {
    // Plecháček na turka s jemnou parou
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.6, 3.0 * sx);
    // Ucho hrnku
    ctx.beginPath();
    ctx.arc(26 * sx, 2 * sy, 14 * sx, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(3, 7 * sx);
    ctx.stroke();
    ctx.strokeStyle = '#d94d3a';
    ctx.lineWidth = Math.max(1.8, 3.6 * sx);
    ctx.stroke();

    // Tělo hrnku
    const mg = ctx.createLinearGradient(-28 * sx, -20 * sy, 28 * sx, 24 * sy);
    mg.addColorStop(0, '#f4ede0');
    mg.addColorStop(0.5, '#e2d2ba');
    mg.addColorStop(1, '#b5a086');
    ctx.fillStyle = mg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.6, 2.8 * sx);
    ctx.beginPath();
    ctx.roundRect(-28 * sx, -20 * sy, 56 * sx, 46 * sy, [4 * sx, 4 * sx, 10 * sx, 10 * sx]);
    ctx.fill();
    ctx.stroke();

    // Červený smaltovaný okraj + káva uvnitř
    ctx.fillStyle = '#3b1e0e';
    ctx.beginPath();
    ctx.ellipse(0, -19 * sy, 28 * sx, 7 * sy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b02a2a';
    ctx.lineWidth = Math.max(1.6, 3.2 * sx);
    ctx.stroke();

    // Srdíčko / emblém na hrnku
    ctx.fillStyle = '#b02a2a';
    ctx.font = '900 ' + Math.round(13 * sx) + 'px ' + FONT_B;
    ctx.textAlign = 'center';
    ctx.fillText('KAFE', 0, 10 * sy);

    // Stoupající pára
    const drift = Math.sin((t || 0) * 2.5) * 3 * sx;
    ctx.strokeStyle = 'rgba(255, 248, 235, 0.55)';
    ctx.lineWidth = Math.max(1.2, 2.2 * sx);
    ctx.lineCap = 'round';
    for (const ox of [-10, 4]) {
      ctx.beginPath();
      ctx.moveTo(ox * sx, -30 * sy);
      ctx.quadraticCurveTo((ox + 5) * sx + drift, -42 * sy, (ox - 2) * sx, -54 * sy);
      ctx.stroke();
    }
  } else if (id === 'cushion') {
    // Pampeliškový polštářek
    const pg = ctx.createRadialGradient(-10 * sx, -6 * sy, 4 * sx, 0, 6 * sy, 52 * sx);
    pg.addColorStop(0, '#ffe875');
    pg.addColorStop(0.55, '#e8a828');
    pg.addColorStop(1, '#9c5f0c');
    ctx.fillStyle = pg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.6, 3.0 * sx);
    ctx.beginPath();
    ctx.ellipse(0, 6 * sy, 48 * sx, 22 * sy, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Středový knoflík
    ctx.fillStyle = '#7a283b';
    ctx.beginPath();
    ctx.arc(0, 4 * sy, 6 * sx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

// Mini vektorová komiksová ikona pro kartu předmětu v šatníku (žádné ošklivé emoji)
function drawAccessoryIcon(ctx, id, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);

  // Teplé tmavé pozadí medailonu ikony
  const bg = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r);
  bg.addColorStop(0, '#3a2832');
  bg.addColorStop(1, '#1b1217');
  ctx.fillStyle = bg;
  rr(ctx, -r, -r, r * 2, r * 2, 12);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.35)';
  ctx.stroke();

  if (id === 'chain') {
    const p0 = { x: -r * 0.62, y: -r * 0.42 };
    const p1 = { x: 0, y: r * 0.88 };
    const p2 = { x: r * 0.62, y: -r * 0.42 };
    for (let i = 0; i <= 10; i++) {
      const pt = evalQuad(p0, p1, p2, i / 10);
      const ang = Math.atan2(pt.dy, pt.dx);
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5c242';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.8, 3.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff7cc';
      ctx.beginPath();
      ctx.ellipse(-1.2, -1.2, 1.8, 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#f5c03d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, r * 0.38, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5c3305';
    ctx.font = '900 10px ' + FONT_B;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', 0, r * 0.39);
  } else if (id === 'collar') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.56, 0.35, Math.PI - 0.35);
    ctx.stroke();
    ctx.strokeStyle = '#332024';
    ctx.lineWidth = 9;
    ctx.stroke();
    for (const a of [0.85, 1.57, 2.29]) {
      ctx.fillStyle = GOLD;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.56, -4 + Math.sin(a) * r * 0.56, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (id === 'scarf') {
    ctx.fillStyle = '#9c2c3e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-r * 0.58, -r * 0.34, r * 1.16, r * 0.42, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-r * 0.14, 0, r * 0.38, r * 0.62, 5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.52, -r * 0.13);
    ctx.lineTo(r * 0.52, -r * 0.13);
    ctx.moveTo(r * 0.05, 0);
    ctx.lineTo(r * 0.05, r * 0.58);
    ctx.stroke();
  } else if (id === 'mask') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.68, -r * 0.12);
    ctx.quadraticCurveTo(-r * 0.34, -r * 0.42, 0, -r * 0.22);
    ctx.quadraticCurveTo(r * 0.34, -r * 0.42, r * 0.68, -r * 0.12);
    ctx.quadraticCurveTo(r * 0.62, r * 0.28, 0, r * 0.16);
    ctx.quadraticCurveTo(-r * 0.62, r * 0.28, -r * 0.68, -r * 0.12);
    ctx.closePath();
    ctx.moveTo(-r * 0.48, -r * 0.04);
    ctx.quadraticCurveTo(-r * 0.30, -r * 0.20, -r * 0.12, -r * 0.04);
    ctx.quadraticCurveTo(-r * 0.30, r * 0.10, -r * 0.48, -r * 0.04);
    ctx.closePath();
    ctx.moveTo(r * 0.12, -r * 0.04);
    ctx.quadraticCurveTo(r * 0.30, -r * 0.20, r * 0.48, -r * 0.04);
    ctx.quadraticCurveTo(r * 0.30, r * 0.10, r * 0.12, -r * 0.04);
    ctx.closePath();
    ctx.fillStyle = '#25202b';
    ctx.fill('evenodd');
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else if (id === 'shades') {
    ctx.fillStyle = '#12131b';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-r * 0.68, -r * 0.22, r * 0.58, r * 0.44, [4, 4, 9, 9]);
    ctx.roundRect(r * 0.10, -r * 0.22, r * 0.58, r * 0.44, [4, 4, 9, 9]);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.10, -r * 0.08);
    ctx.lineTo(r * 0.10, -r * 0.08);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,245,215,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, -r * 0.12);
    ctx.lineTo(-r * 0.36, r * 0.10);
    ctx.moveTo(r * 0.24, -r * 0.12);
    ctx.lineTo(r * 0.43, r * 0.10);
    ctx.stroke();
  } else if (id === 'beanie') {
    ctx.fillStyle = '#3b3440';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.52, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#252029';
    ctx.beginPath();
    ctx.roundRect(-r * 0.58, 0, r * 1.16, r * 0.34, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillRect(r * 0.16, r * 0.08, r * 0.22, r * 0.16);
  } else if (id === 'helmet') {
    ctx.fillStyle = '#f5c230';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, r * 0.10, r * 0.54, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d49118';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.14, r * 0.68, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9d6';
    ctx.beginPath();
    ctx.arc(-r * 0.16, -r * 0.06, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'fedora') {
    ctx.fillStyle = '#3b1c28';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.18, r * 0.72, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r * 0.44, r * 0.12);
    ctx.lineTo(-r * 0.32, -r * 0.38);
    ctx.quadraticCurveTo(0, -r * 0.26, r * 0.32, -r * 0.38);
    ctx.lineTo(r * 0.44, r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.fillRect(-r * 0.42, -r * 0.02, r * 0.84, r * 0.14);
  } else if (id === 'bowl') {
    ctx.fillStyle = '#f5c03c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.56, -r * 0.12);
    ctx.lineTo(-r * 0.66, r * 0.36);
    ctx.quadraticCurveTo(0, r * 0.52, r * 0.66, r * 0.36);
    ctx.lineTo(r * 0.56, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5c3305';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.12, r * 0.56, r * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (id === 'mug') {
    ctx.strokeStyle = '#d94d3a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(r * 0.36, r * 0.06, r * 0.22, -1.3, 1.3);
    ctx.stroke();
    ctx.fillStyle = '#ede2d0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-r * 0.42, -r * 0.34, r * 0.78, r * 0.74, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4a2610';
    ctx.beginPath();
    ctx.ellipse(-r * 0.03, -r * 0.32, r * 0.38, r * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'cushion') {
    ctx.fillStyle = '#f2be38';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, r * 0.62, r * 0.34, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = WINE;
    ctx.beginPath();
    ctx.arc(0, r * 0.06, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export class PepaCard {
  constructor(G, sfx, persist, onExit) {
    this.G = G;
    this.sfx = sfx;
    this.persist = persist;
    this.onExit = onExit;
    this.tab = 'tuning'; // 'tuning' | 'workshop' | 'trophies' | 'boutique'
    this.wardrobeCat = 'head'; // 'head' | 'eyes' | 'neck' | 'lair'
    this.previewAcc = []; // Dočasný náhled exkluzivních kousků na Pepovi ("Zkusit na Pepovi")
    this.boutiqueHighlight = null;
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

  openBoutiqueFor(target = null) {
    this.boutiqueHighlight = target;
    if (typeof window !== 'undefined' && typeof window.openPepaBoutique === 'function') {
      window.openPepaBoutique(target || 'boutique');
      return;
    }
    this.tab = 'boutique';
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

  // Vrátí aktivní doplňky na Pepovi (oblečené + náhledy s předností náhledu ve stejném slotu)
  getActiveDisplayAcc(S) {
    const bySlot = {};
    for (const id of S.equippedAcc || []) {
      const a = ACC_BY_ID[id];
      if (a) bySlot[a.slot] = id;
    }
    for (const id of this.previewAcc) {
      const a = ACC_BY_ID[id];
      if (a) bySlot[a.slot] = id;
    }
    return Object.values(bySlot);
  }

  equipInSlot(S, acc) {
    const already = S.equippedAcc.includes(acc.id);
    // Vyčistit případný náhled ve stejném slotu
    this.previewAcc = this.previewAcc.filter((id) => ACC_BY_ID[id]?.slot !== acc.slot);
    if (already) {
      S.equippedAcc = S.equippedAcc.filter((id) => id !== acc.id);
      this.toast(acc.name + ' dolů. Pepa jde zase nalehko.');
    } else {
      S.equippedAcc = S.equippedAcc.filter((id) => ACC_BY_ID[id]?.slot !== acc.slot);
      S.equippedAcc.push(acc.id);
      this.toast(acc.name + ' je na něm. Sluší mu to, syčákovi.');
    }
    this.sfx.click();
    this.saveLup();
  }

  togglePreview(acc) {
    if (this.previewAcc.includes(acc.id)) {
      this.previewAcc = this.previewAcc.filter((id) => id !== acc.id);
      this.toast('Náhled sundán.');
    } else {
      this.previewAcc = this.previewAcc.filter((id) => ACC_BY_ID[id]?.slot !== acc.slot);
      this.previewAcc.push(acc.id);
      this.toast('Zkoušíš na Pepovi: ' + acc.name + '!');
    }
    this.sfx.click();
  }

  onDown(p) {
    const U = this.ui;
    const S = ensurePepaSave(this.G.save);

    if (hit(U.back, p)) { this.sfx.click(); this.onExit(); return; }

    // Tlačítko reset outfitu na portrétu
    if (U.clearOutfit && hit(U.clearOutfit, p)) {
      S.equippedAcc = [];
      this.previewAcc = [];
      this.sfx.click();
      this.toast('Všechno dolů. Pepa je zase v přírodním kožichu.');
      this.saveLup();
      return;
    }

    // Pilulka "Náhled · Získat v butiku" přímo na portrétu
    if (U.previewBanner && hit(U.previewBanner, p)) {
      const firstPrev = ACC_BY_ID[this.previewAcc[this.previewAcc.length - 1]];
      this.openBoutiqueFor(firstPrev ? firstPrev.boutiqueTab : 'boutique');
      return;
    }

    for (const tb of TABS) {
      if (hit(U['tab_' + tb.id], p)) {
        this.tab = tb.id;
        this.sfx.click();
        return;
      }
    }

    if (this.tab === 'tuning') {
      // Kategorie šatníku
      for (const cat of WARDROBE_CATS) {
        if (hit(U['cat_' + cat.id], p)) {
          this.wardrobeCat = cat.id;
          this.sfx.click();
          return;
        }
      }

      // Spodní nenásilná lišta do butiku
      if (U.boutiqueNudge && hit(U.boutiqueNudge, p)) {
        this.openBoutiqueFor('boutique');
        return;
      }

      // Položky v aktuální kategorii
      const items = ACCESSORIES.filter((a) => a.cat === this.wardrobeCat);
      for (const acc of items) {
        const owned = S.ownedAcc.includes(acc.id);
        if (hit(U['acc_get_' + acc.id], p)) {
          this.openBoutiqueFor(acc.boutiqueTab || 'boutique');
          return;
        }
        if (hit(U['acc_try_' + acc.id], p)) {
          this.togglePreview(acc);
          return;
        }
        if (hit(U['acc_' + acc.id], p)) {
          if (owned) {
            this.equipInSlot(S, acc);
          } else if (acc.source === 'lup') {
            if (S.lup >= acc.cost) {
              S.lup -= acc.cost;
              S.ownedAcc.push(acc.id);
              S.equippedAcc = S.equippedAcc.filter((id) => ACC_BY_ID[id]?.slot !== acc.slot);
              S.equippedAcc.push(acc.id);
              this.previewAcc = this.previewAcc.filter((id) => ACC_BY_ID[id]?.slot !== acc.slot);
              this.sfx.collect();
              this.toast('Nasazeno: ' + acc.name + '!');
              this.saveLup();
            } else {
              this.sfx.clink();
              this.toast('Ještě ti chybí ' + (acc.cost - S.lup) + ' Lupu. Hoď si Zdrhačku!');
            }
          } else {
            this.togglePreview(acc);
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
          const sku = BOUTIQUE_SKU_MAP[k];
          if (sku) {
            if (typeof window !== 'undefined' && window.SYCAK_STRIPE && typeof window.SYCAK_STRIPE.checkout === 'function') {
              window.SYCAK_STRIPE.checkout(sku, { G: this.G });
            } else {
              openStripeCheckout(sku, { G: this.G });
            }
          }
          return;
        }
      }
    }
  }

  // ---------- RENDER ----------
  draw(ctx) {
    const S = ensurePepaSave(this.G.save);
    this.ui = {};

    // 1. Tmavé teplé pozadí doupěte (komiksová atmosféra)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#181016');
    bg.addColorStop(0.42, '#24181e');
    bg.addColorStop(1, '#110b0e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. Horní lišta
    ctx.fillStyle = 'rgba(16,10,14,0.96)';
    ctx.fillRect(0, 0, W, 60);
    ctx.fillStyle = GOLD_DIM;
    ctx.fillRect(0, 58, W, 2);

    this.ui.back = { x: 12, y: 9, w: 42, h: 42 };
    roundBtn(ctx, this.ui.back, 'back');
    comicText(ctx, 'MŮJ SYČÁK', W / 2 - 24, 34, 29, GOLD, INK, { lw: 5.5 });

    // Peněženka LUP
    const lx = W - 136, ly = 11, lw = 124, lh = 38;
    ctx.fillStyle = '#241818';
    rr(ctx, lx, ly, lw, lh, 12);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = GOLD;
    ctx.stroke();
    comicText(ctx, '★ ' + S.lup + ' LUP', lx + lw / 2, ly + 22, 18.5, GOLD, INK, { lw: 3.5 });

    // 3. Zarámovaný portrét Pepy + karta Spis škůdce
    this.drawHeroStage(ctx, S);

    // 4. Čtyři přehledné hlavní záložky
    const tabY = 360, tabH = 38, gap = 6, padX = 14;
    const widths = [112, 146, 114, 122];
    let tx = padX;
    TABS.forEach((tb, i) => {
      const tw = widths[i];
      const active = this.tab === tb.id;
      this.ui['tab_' + tb.id] = { x: tx, y: tabY, w: tw, h: tabH };
      ctx.fillStyle = active ? GOLD : '#271c22';
      rr(ctx, tx, tabY, tw, tabH, 10);
      ctx.fill();
      ctx.lineWidth = active ? 2.8 : 1.8;
      ctx.strokeStyle = active ? INK : 'rgba(242,193,78,0.34)';
      ctx.stroke();
      ctx.font = '900 11.5px ' + FONT_B;
      ctx.fillStyle = active ? '#180f0a' : '#e8dcc8';
      ctx.textAlign = 'center';
      ctx.fillText(tb.label, tx + tw / 2, tabY + 23.5);
      tx += tw + gap;
    });

    // 5. Obsah aktivní záložky
    if (this.tab === 'tuning') this.drawTuningTab(ctx, S);
    else if (this.tab === 'workshop') this.drawWorkshopTab(ctx, S);
    else if (this.tab === 'trophies') this.drawTrophiesTab(ctx, S);
    else this.drawBoutiqueTab(ctx, S);
  }

  drawHeroStage(ctx, S) {
    // Levý zarámovaný portrét Pepy (x: 14..266, y: 68..350)
    const fx = 14, fy = 68, fw = 252, fh = 282;
    ctx.save();
    rr(ctx, fx, fy, fw, fh, 16);
    const frameBg = ctx.createRadialGradient(fx + fw * 0.5, fy + fh * 0.42, 18, fx + fw * 0.5, fy + fh * 0.45, 175);
    frameBg.addColorStop(0, '#3a272d');
    frameBg.addColorStop(0.58, '#20151b');
    frameBg.addColorStop(1, '#120b0f');
    ctx.fillStyle = frameBg;
    ctx.fill();
    ctx.save();
    ctx.clip();

    // Jemný teplý kužel světla za Pepou
    const glow = ctx.createRadialGradient(fx + fw * 0.5, fy + 112, 12, fx + fw * 0.5, fy + 128, 130);
    glow.addColorStop(0, 'rgba(242,193,78,0.24)');
    glow.addColorStop(0.6, 'rgba(138,58,72,0.10)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx, fy, fw, fh);

    // Podlaha doupěte
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(fx + fw * 0.5, fy + fh - 16, 86, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pepa + doplňky
    const img = this.G.A && this.G.A.imgs ? this.G.A.imgs.pepa_fullbody : null;
    const breath = Math.sin(this.t * 2.2) * 1.8;
    const drawH = 266;
    const drawW = img ? drawH * (img.width / img.height) : 213;
    const px = fx + fw * 0.52 - drawW / 2;
    const py = fy + 10 + breath;
    const sx = drawW / 512;
    const sy = drawH / 640;

    const active = this.getActiveDisplayAcc(S);

    // Rekvizita v pelíšku (za / vedle tlap)
    for (const id of active) {
      if (ACC_BY_ID[id]?.slot === 'lair') {
        drawLairPropOnPepa(ctx, id, px, py, sx, sy, this.t);
      }
    }

    if (img) ctx.drawImage(img, px, py, drawW, drawH);

    // Doplňky na těle v přesném anatomickém pořadí: krk -> oči/maska -> hlava
    if (active.includes('scarf')) drawScarfOnPepa(ctx, px, py, sx, sy);
    if (active.includes('collar')) drawCollarOnPepa(ctx, px, py, sx, sy);
    if (active.includes('chain')) drawGoldChainOnPepa(ctx, px, py, sx, sy);
    if (active.includes('mask')) drawMaskOnPepa(ctx, px, py, sx, sy);
    if (active.includes('shades')) drawShadesOnPepa(ctx, px, py, sx, sy);
    if (active.includes('beanie')) drawBeanieOnPepa(ctx, px, py, sx, sy);
    if (active.includes('helmet')) drawHelmetOnPepa(ctx, px, py, sx, sy);
    if (active.includes('fedora')) drawFedoraOnPepa(ctx, px, py, sx, sy);

    ctx.restore(); // konec clipu

    // Rámeček portrétu
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(242,193,78,0.52)';
    rr(ctx, fx, fy, fw, fh, 16);
    ctx.stroke();

    // Tlačítko "Sundat" v pravém horním rohu portrétu (pokud má něco na sobě)
    if (active.length > 0) {
      const rb = { x: fx + fw - 72, y: fy + 8, w: 64, h: 24 };
      this.ui.clearOutfit = rb;
      ctx.fillStyle = 'rgba(18,11,14,0.82)';
      rr(ctx, rb.x, rb.y, rb.w, rb.h, 8);
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(242,193,78,0.45)';
      ctx.stroke();
      ctx.font = '800 10.5px ' + FONT_B;
      ctx.fillStyle = '#e8dcc8';
      ctx.textAlign = 'center';
      ctx.fillText('Sundat ✕', rb.x + rb.w / 2, rb.y + 15.5);
    }

    // Jemná pilulka náhledu dole v portrétu (když zkouší exkluzivní kousek)
    if (this.previewAcc.length > 0) {
      const lastPrev = ACC_BY_ID[this.previewAcc[this.previewAcc.length - 1]];
      if (lastPrev) {
        const pb = { x: fx + 8, y: fy + fh - 32, w: fw - 16, h: 24 };
        this.ui.previewBanner = pb;
        ctx.fillStyle = 'rgba(242,193,78,0.94)';
        rr(ctx, pb.x, pb.y, pb.w, pb.h, 8);
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.font = '900 10.5px ' + FONT_B;
        ctx.fillStyle = '#180f0a';
        ctx.textAlign = 'center';
        ctx.fillText('NÁHLED · Získat v butiku →', pb.x + pb.w / 2, pb.y + 15.5);
      }
    }
    ctx.restore();

    // Pravá karta: Spis škůdce (x: 276..526, y: 68..350)
    const dx = 276, dy = 68, dw = W - dx - 14, dh = 282;
    ctx.fillStyle = DARK_PANEL;
    rr(ctx, dx, dy, dw, dh, 16);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(242,193,78,0.42)';
    ctx.stroke();

    const lSt = syncLives(S);
    ctx.textAlign = 'left';
    ctx.font = '900 12px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('SPIS ŠKŮDCE · PEPA', dx + 14, dy + 23);
    if (lSt.isClub) {
      const bx = dx + dw - 96, by = dy + 9, bw = 84, bh = 18;
      ctx.fillStyle = GOLD;
      rr(ctx, bx, by, bw, bh, 9);
      ctx.fill();
      ctx.font = '900 9.5px ' + FONT_B;
      ctx.fillStyle = '#180f0a';
      ctx.textAlign = 'center';
      ctx.fillText('KLUB AKTIVNÍ', bx + bw / 2, by + 12.5);
    }
    ctx.fillStyle = 'rgba(242,193,78,0.22)';
    ctx.fillRect(dx + 14, dy + 31, dw - 28, 1.5);

    const unlockedTrophies = TROPHIES.filter((tr) => tr.check(S)).length;
    const toothBonus = S.upgrades.enamel ? '+1 start' : 'základ';
    const livesLabel = lSt.isUnlimited
      ? ('∞ ' + formatCountdown(lSt.unlimitedMs))
      : ('♥ ' + lSt.lives + '/' + lSt.maxLives);
    const livesColor = lSt.isUnlimited ? GOLD_BRIGHT : '#ff7b9c';
    const rows = [
      ['Měna Lup', '★ ' + S.lup, GOLD],
      ['Dílna chrupu', S.upgrades.fangs ? toothBonus + ' · -10%' : toothBonus, '#f5e9d4'],
      ['Rekord Zdrhačky', (S.runnerBest || 0) + ' b.', '#f5e9d4'],
      ['Trofeje', unlockedTrophies + ' / ' + TROPHIES.length, '#9ce8a4'],
      ['Životy', livesLabel, livesColor],
    ];
    rows.forEach(([k, v, col], idx) => {
      const ry = dy + 55 + idx * 30;
      ctx.font = '700 12px ' + FONT_B;
      ctx.fillStyle = '#b9a899';
      ctx.textAlign = 'left';
      ctx.fillText(k, dx + 14, ry);
      ctx.font = '900 13px ' + FONT_B;
      ctx.fillStyle = col;
      ctx.textAlign = 'right';
      ctx.fillText(v, dx + dw - 14, ry);
    });

    // Dynamická hláška Pepy podle posledního oblečeného/zkoušeného kousku
    ctx.fillStyle = 'rgba(242,193,78,0.09)';
    rr(ctx, dx + 10, dy + 204, dw - 20, 68, 11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,0.20)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const lastAccId = this.previewAcc[this.previewAcc.length - 1] || (S.equippedAcc && S.equippedAcc[S.equippedAcc.length - 1]);
    const quote = (lastAccId && ACC_BY_ID[lastAccId]?.quip)
      ? ACC_BY_ID[lastAccId].quip
      : '„V Zdrhačce nahrabej Lup, v dílně si nabrus chrup.“';
    ctx.font = '700 11.8px ' + FONT_B;
    ctx.fillStyle = '#ece0cd';
    ctx.textAlign = 'left';
    wrap(ctx, quote, dw - 34).slice(0, 3).forEach((l, i) => ctx.fillText(l, dx + 18, dy + 224 + i * 16.5));
  }

  drawTuningTab(ctx, S) {
    // 1. Podkategorie šatníku (4 čisté pilulky: Hlava, Oči a masky, Krk a šperky, Pelíšek)
    const catY = 410, catH = 32, gap = 6, padX = 14;
    const catWidths = [96, 138, 146, 114];
    let cx = padX;
    WARDROBE_CATS.forEach((cat, i) => {
      const cw = catWidths[i];
      const active = this.wardrobeCat === cat.id;
      this.ui['cat_' + cat.id] = { x: cx, y: catY, w: cw, h: catH };
      ctx.fillStyle = active ? WINE : '#22171d';
      rr(ctx, cx, catY, cw, catH, 16);
      ctx.fill();
      ctx.lineWidth = active ? 2.2 : 1.4;
      ctx.strokeStyle = active ? GOLD : 'rgba(242,193,78,0.26)';
      ctx.stroke();
      ctx.font = '800 12px ' + FONT_B;
      ctx.fillStyle = active ? GOLD_BRIGHT : '#cfc0b2';
      ctx.textAlign = 'center';
      ctx.fillText(cat.label, cx + cw / 2, catY + 20.5);
      cx += cw + gap;
    });

    // 2. Karty předmětů v aktivní kategorii (čistý 1-sloupcový přehled s vektorovým náhledem)
    const items = ACCESSORIES.filter((a) => a.cat === this.wardrobeCat);
    items.forEach((acc, i) => {
      const y = 454 + i * 136;
      const x = 14, w = W - 28, h = 124;
      const owned = S.ownedAcc.includes(acc.id);
      const equipped = S.equippedAcc.includes(acc.id);
      const previewing = this.previewAcc.includes(acc.id);
      const isExclusive = acc.source !== 'lup';

      // Podklad karty
      ctx.fillStyle = isExclusive && !owned ? '#261a21' : CARD_BG;
      rr(ctx, x, y, w, h, 15);
      ctx.fill();
      if (!isExclusive || owned) grimeRR(ctx, x, y, w, h, 15);
      ctx.lineWidth = (equipped || previewing) ? 3.2 : 2.2;
      ctx.strokeStyle = previewing ? GOLD_BRIGHT : equipped ? GOLD : (isExclusive ? 'rgba(242,193,78,0.55)' : INK);
      ctx.stroke();

      // Vektorová ikona předmětu vlevo
      drawAccessoryIcon(ctx, acc.id, x + 52, y + h / 2, 38);

      // Textový sloupec uprostřed
      const tx = x + 104;
      const maxTextW = w - 252;
      ctx.textAlign = 'left';

      // Volitelný elegantní štítek u exkluzivních kousků
      let titleY = y + 34;
      if (isExclusive && !owned) {
        const badgeText = acc.badge || 'EXKLUZIVNÍ';
        ctx.font = '900 9.5px ' + FONT_B;
        const bw = Math.ceil(ctx.measureText(badgeText).width) + 18;
        ctx.fillStyle = acc.source === 'club' ? WINE : 'rgba(242,193,78,0.18)';
        rr(ctx, tx, y + 12, bw, 19, 6);
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = GOLD;
        ctx.stroke();
        ctx.fillStyle = GOLD_BRIGHT;
        ctx.fillText(badgeText, tx + 9, y + 25);
        titleY = y + 52;
      }

      ctx.font = '900 17px ' + FONT_B;
      ctx.fillStyle = (isExclusive && !owned) ? '#f7ecd8' : '#1b110d';
      ctx.fillText(acc.name, tx, titleY);

      ctx.font = '600 12.5px ' + FONT_B;
      ctx.fillStyle = (isExclusive && !owned) ? '#c8b8a8' : '#4a3a30';
      wrap(ctx, acc.desc, maxTextW).slice(0, 2).forEach((l, li) => {
        ctx.fillText(l, tx, titleY + 21 + li * 16.5);
      });

      // Pravá akční zóna
      if (!isExclusive || owned) {
        const btn = { x: x + w - 134, y: y + 36, w: 120, h: 52 };
        this.ui['acc_' + acc.id] = btn;
        ctx.fillStyle = equipped ? '#2b593f' : owned ? '#3d2c33' : (S.lup >= acc.cost ? GOLD : '#c9bca8');
        rr(ctx, btn.x, btn.y, btn.w, btn.h, 11);
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.font = '900 13.5px ' + FONT_B;
        ctx.fillStyle = equipped ? '#e8ffef' : owned ? '#f5ead6' : '#180f0a';
        ctx.textAlign = 'center';
        ctx.fillText(equipped ? 'OBLEČENO ✓' : owned ? 'OBLÉCT' : '★ ' + acc.cost + ' LUP', btn.x + btn.w / 2, btn.y + 31);
      } else {
        // Exkluzivní kousek: dvě přehledná tlačítka (Zkusit na Pepovi + Získat v butiku)
        const tryBtn = { x: x + w - 138, y: y + 18, w: 124, h: 40 };
        const getBtn = { x: x + w - 138, y: y + 66, w: 124, h: 38 };
        this.ui['acc_try_' + acc.id] = tryBtn;
        this.ui['acc_get_' + acc.id] = getBtn;

        // Tlačítko "Zkusit na Pepovi"
        ctx.fillStyle = previewing ? '#2b593f' : '#3a2a33';
        rr(ctx, tryBtn.x, tryBtn.y, tryBtn.w, tryBtn.h, 10);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = previewing ? '#8ae0a5' : 'rgba(242,193,78,0.55)';
        ctx.stroke();
        ctx.font = '900 11.5px ' + FONT_B;
        ctx.fillStyle = previewing ? '#e8ffef' : '#f5ead6';
        ctx.textAlign = 'center';
        ctx.fillText(previewing ? 'V NÁHLEDU ✓' : 'ZKUSIT NA PEPOVI', tryBtn.x + tryBtn.w / 2, tryBtn.y + 24.5);

        // Tlačítko "Získat →" (jemně otevře butik)
        ctx.fillStyle = GOLD;
        rr(ctx, getBtn.x, getBtn.y, getBtn.w, getBtn.h, 10);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = INK;
        ctx.stroke();
        ctx.font = '900 11.5px ' + FONT_B;
        ctx.fillStyle = '#180f0a';
        ctx.fillText('ZÍSKAT →', getBtn.x + getBtn.w / 2, getBtn.y + 23.5);
      }
    });

    // 3. Minimalistická, vkusná a nenásilná lišta pro propojení s butikem dole pod šatníkem
    const ny = 876, nx = 14, nw = W - 28, nh = 68;
    this.ui.boutiqueNudge = { x: nx, y: ny, w: nw, h: nh };
    const ng = ctx.createLinearGradient(nx, ny, nx + nw, ny);
    ng.addColorStop(0, '#291720');
    ng.addColorStop(1, '#1c1218');
    ctx.fillStyle = ng;
    rr(ctx, nx, ny, nw, nh, 14);
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(242,193,78,0.52)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '900 14px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('Chceš Pepovi dopřát víc?', nx + 16, ny + 26);
    ctx.font = '600 12px ' + FONT_B;
    ctx.fillStyle = '#d9cab8';
    ctx.fillText('Mrkni do Pepova butiku a klubu · 100 % bez reklam.', nx + 16, ny + 48);

    const nb = { x: nx + nw - 116, y: ny + 15, w: 102, h: 38 };
    ctx.fillStyle = GOLD;
    rr(ctx, nb.x, nb.y, nb.w, nb.h, 10);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.font = '900 13px ' + FONT_B;
    ctx.fillStyle = '#180f0a';
    ctx.textAlign = 'center';
    ctx.fillText('BUTIK →', nb.x + nb.w / 2, nb.y + 24);
  }

  drawWorkshopTab(ctx, S) {
    ctx.textAlign = 'left';
    ctx.font = '900 12.5px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('DÍLNA NA ZUBY · VYLEPŠENÍ NAPOŘÁD', 18, 426);

    UPGRADES.forEach((up, i) => {
      const y = 438 + i * 94;
      const x = 16, w = W - 32, h = 84;
      const done = !!S.upgrades[up.id];
      ctx.fillStyle = CARD_BG;
      rr(ctx, x, y, w, h, 14);
      ctx.fill();
      grimeRR(ctx, x, y, w, h, 14);
      ctx.lineWidth = done ? 3 : 2.5;
      ctx.strokeStyle = done ? '#3d8f5a' : INK;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 17px ' + FONT_B;
      ctx.fillStyle = '#1b110d';
      ctx.fillText(up.name, x + 16, y + 31);
      ctx.font = '700 13px ' + FONT_B;
      ctx.fillStyle = '#4a3a30';
      ctx.fillText(up.desc, x + 16, y + 56);

      const btn = { x: x + w - 134, y: y + 19, w: 120, h: 46 };
      this.ui['up_' + up.id] = btn;
      ctx.fillStyle = done ? '#2b593f' : (S.lup >= up.cost ? GOLD : '#c9bca8');
      rr(ctx, btn.x, btn.y, btn.w, btn.h, 11);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.font = '900 14px ' + FONT_B;
      ctx.fillStyle = done ? '#e8ffef' : '#1b110d';
      ctx.textAlign = 'center';
      ctx.fillText(done ? 'HOTOVO ✓' : '★ ' + up.cost + ' LUP', btn.x + btn.w / 2, btn.y + 28);
    });

    ctx.textAlign = 'left';
    ctx.font = '900 12.5px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('PEPŮV ŠPAJZ · BOOSTERY ZA LUP', 18, 650);

    const bw = (W - 44) / 2, bh = 122;
    PANTRY.forEach((it, idx) => {
      const col = idx % 2, row = (idx / 2) | 0;
      const x = 16 + col * (bw + 12), y = 662 + row * (bh + 12);
      const qty = (S.pantry && S.pantry[it.id]) || 0;

      ctx.fillStyle = '#251a20';
      rr(ctx, x, y, bw, bh, 14);
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(242,193,78,0.4)';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 15px ' + FONT_B;
      ctx.fillStyle = '#f5ead6';
      ctx.fillText(it.name, x + 12, y + 26);
      ctx.textAlign = 'right';
      ctx.font = '900 14px ' + FONT_B;
      ctx.fillStyle = GOLD;
      ctx.fillText('×' + qty, x + bw - 12, y + 26);

      ctx.textAlign = 'left';
      ctx.font = '600 12px ' + FONT_B;
      ctx.fillStyle = '#bfb0a0';
      wrap(ctx, it.desc, bw - 24).forEach((l, li) => ctx.fillText(l, x + 12, y + 48 + li * 16));

      const btn = { x: x + 12, y: y + bh - 40, w: bw - 24, h: 30 };
      this.ui['pan_' + it.id] = btn;
      ctx.fillStyle = S.lup >= it.cost ? GOLD : '#473a3e';
      rr(ctx, btn.x, btn.y, btn.w, btn.h, 8);
      ctx.fill();
      ctx.font = '900 12.5px ' + FONT_B;
      ctx.fillStyle = S.lup >= it.cost ? '#180f0a' : '#b8a8a0';
      ctx.textAlign = 'center';
      ctx.fillText('SMĚNIT · ★ ' + it.cost + ' LUP', btn.x + btn.w / 2, btn.y + 20);
    });
  }

  drawTrophiesTab(ctx, S) {
    ctx.textAlign = 'left';
    ctx.font = '900 12.5px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('TROFEJE Z PANOVA BARÁKU · ŤUKNI A DOZVÍŠ SE VÍC', 18, 426);

    TROPHIES.forEach((tr, i) => {
      const y = 438 + i * 56;
      const x = 16, w = W - 32, h = 48;
      const got = tr.check(S);
      this.ui['tr_' + tr.id] = { x, y, w, h };

      ctx.fillStyle = got ? CARD_BG : '#23191e';
      rr(ctx, x, y, w, h, 11);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = got ? GOLD : 'rgba(255,255,255,0.14)';
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 14.5px ' + FONT_B;
      ctx.fillStyle = got ? '#1b110d' : '#a89a90';
      ctx.fillText((got ? '★ ' : '○ ') + tr.name, x + 14, y + 22);
      ctx.font = '600 11.5px ' + FONT_B;
      ctx.fillStyle = got ? '#574538' : '#7e7068';
      ctx.fillText(tr.desc, x + 14, y + 39);

      ctx.textAlign = 'right';
      ctx.font = '800 11px ' + FONT_B;
      ctx.fillStyle = got ? '#2b593f' : '#8a7a70';
      ctx.fillText(got ? 'UKOŘISTĚNO' : tr.source.toUpperCase(), x + w - 12, y + 28);
    });

    ctx.textAlign = 'left';
    ctx.font = '900 12.5px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('KUBOVY HLÁŠKY & PEPŮV SMÍCH · ŤUKNI A POSLOUCHEJ', 18, 740);

    VOX_CLIPS.forEach((vc, idx) => {
      const col = idx % 2, row = (idx / 2) | 0;
      const w = idx === 4 ? W - 32 : (W - 44) / 2;
      const x = idx === 4 ? 16 : 16 + col * (w + 12);
      const y = 752 + row * 58;
      const h = 48;
      this.ui['vox_' + vc.id] = { x, y, w, h };

      const active = this.lastVoxId === vc.id;
      ctx.fillStyle = active ? WINE : '#291d23';
      rr(ctx, x, y, w, h, 11);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = active ? GOLD : 'rgba(242,193,78,0.35)';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '800 13.5px ' + FONT_B;
      ctx.fillStyle = '#f5ead6';
      ctx.fillText('▶  ' + vc.label, x + w / 2, y + 29);
    });
  }

  drawBoutiqueTab(ctx) {
    // 1. Vkusné, lidské bezreklamní představení
    ctx.fillStyle = 'rgba(242,193,78,0.09)';
    rr(ctx, 16, 412, W - 32, 68, 13);
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(242,193,78,0.34)';
    ctx.stroke();
    ctx.font = '600 11.8px ' + FONT_B;
    ctx.fillStyle = '#eee1cf';
    ctx.textAlign = 'left';
    const note = 'V Syčákovi tě nebudou otravovat žádný reklamy. Když tě baví, můžeš dobrovolně podpořit nezávislou českou tvorbu nebo si vybrat vychytávku pro Pepu.';
    wrap(ctx, note, W - 56).forEach((l, li) => ctx.fillText(l, 28, 431 + li * 16));

    // 2. Dobrovolná podpora vývojářů (s jasně popsaným dárkem!)
    ctx.textAlign = 'left';
    ctx.font = '900 11.8px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('DOBROVOLNÁ PODPORA TVŮRCŮ · VČETNĚ DÁRKU DO ŠATNÍKU', 18, 500);

    const sponsors = [
      { k: 'sup_1', title: 'Kafe pro Zuzku a Kubu', price: '79 Kč',  sub: '+ Plecháček na turka' },
      { k: 'sup_2', title: 'Nový hlášky & smích',   price: '199 Kč', sub: '+ Zlatej řetěz veksláka' },
      { k: 'sup_3', title: 'Zlatej mecenáš',        price: '499 Kč', sub: '+ Zlatá miska & balík' },
    ];
    const sw = (W - 48) / 3, sh = 88;
    sponsors.forEach((sp, idx) => {
      const sx = 16 + idx * (sw + 8), sy = 510;
      const hi = this.boutiqueHighlight === sp.k;
      this.ui['shop_' + sp.k] = { x: sx, y: sy, w: sw, h: sh };
      ctx.fillStyle = hi ? '#38202c' : '#261b21';
      rr(ctx, sx, sy, sw, sh, 12);
      ctx.fill();
      ctx.lineWidth = hi ? 2.8 : 1.8;
      ctx.strokeStyle = hi ? GOLD_BRIGHT : 'rgba(242,193,78,0.48)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '900 11.8px ' + FONT_B;
      ctx.fillStyle = '#f5ead6';
      wrap(ctx, sp.title, sw - 12).slice(0, 2).forEach((l, li) => ctx.fillText(l, sx + sw / 2, sy + 20 + li * 14));
      ctx.font = '700 10.2px ' + FONT_B;
      ctx.fillStyle = '#d9c49d';
      ctx.fillText(sp.sub, sx + sw / 2, sy + 55);
      ctx.font = '900 14px ' + FONT_B;
      ctx.fillStyle = GOLD;
      ctx.fillText(sp.price, sx + sw / 2, sy + 76);
    });

    // 3. Zubařská pohotovost (přesně dle schváleného ceníku)
    ctx.textAlign = 'left';
    ctx.font = '900 11.8px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('ZUBAŘSKÁ POHOTOVOST · KDYŽ UŽ MELEŠ Z DÁSNÍ', 18, 620);

    const emergency = [
      { k: 'em_teeth',  title: 'Nouzovej chrup',           price: '29 Kč', desc: '+6 zubů hned · 15 min životů · 1× od každýho boosteru' },
      { k: 'em_energy', title: 'Plná energie na večer',    price: '49 Kč', desc: '2 h neomezených životů · 1× od každýho boosteru' },
      { k: 'em_kit',    title: 'Kufřík kutila',            price: '59 Kč', desc: '3× VD-41, 3× kafe, 3× barva + 1× rezervní +6 zubů' },
    ];
    emergency.forEach((it, i) => {
      const y = 630 + i * 60;
      const x = 16, w = W - 32, h = 52;
      this.ui['shop_' + it.k] = { x, y, w, h };

      ctx.fillStyle = CARD_BG;
      rr(ctx, x, y, w, h, 12);
      ctx.fill();
      grimeRR(ctx, x, y, w, h, 12);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.font = '900 14.5px ' + FONT_B;
      ctx.fillStyle = '#1b110d';
      ctx.fillText(it.title, x + 14, y + 21);
      ctx.font = '600 11.2px ' + FONT_B;
      ctx.fillStyle = '#4f3f34';
      ctx.fillText(it.desc, x + 14, y + 39);

      const bx = x + w - 84, by = y + 10, bw = 72, bh = 32;
      ctx.fillStyle = '#25181d';
      rr(ctx, bx, by, bw, bh, 9);
      ctx.fill();
      ctx.font = '900 13.5px ' + FONT_B;
      ctx.fillStyle = GOLD;
      ctx.textAlign = 'center';
      ctx.fillText(it.price, bx + bw / 2, by + 21);
    });

    // 4. Pepův tajnej klub (149 Kč / měsíc)
    const cy = 820, cx = 16, cw = W - 32, ch = 92;
    const hiClub = this.boutiqueHighlight === 'club';
    this.ui.shop_club = { x: cx, y: cy, w: cw, h: ch };
    const cg = ctx.createLinearGradient(cx, cy, cx + cw, cy + ch);
    cg.addColorStop(0, '#3f1c2b');
    cg.addColorStop(1, '#23131c');
    ctx.fillStyle = cg;
    rr(ctx, cx, cy, cw, ch, 14);
    ctx.fill();
    ctx.lineWidth = hiClub ? 3.2 : 2.4;
    ctx.strokeStyle = hiClub ? GOLD_BRIGHT : GOLD;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '900 15.5px ' + FONT_B;
    ctx.fillStyle = GOLD;
    ctx.fillText('PEPŮV TAJNEJ KLUB', cx + 14, cy + 24);
    ctx.font = '600 11.5px ' + FONT_B;
    ctx.fillStyle = '#eee2d0';
    wrap(ctx, 'Max 8 životů (2× rychlejší dobíjení), +50 % Lupu, měsíční balík boosterů a Klubovej klobouk.', cw - 128)
      .forEach((l, li) => ctx.fillText(l, cx + 14, cy + 43 + li * 15));
    const cbx = cx + cw - 110, cby = cy + 24, cbw = 96, cbh = 44;
    ctx.fillStyle = GOLD;
    rr(ctx, cbx, cby, cbw, cbh, 10);
    ctx.fill();
    ctx.font = '900 13px ' + FONT_B;
    ctx.fillStyle = '#180f0a';
    ctx.textAlign = 'center';
    ctx.fillText('149 Kč/měs', cbx + cbw / 2, cby + 27);

    // Klidná patička
    ctx.font = '600 11px ' + FONT_B;
    ctx.fillStyle = '#9c8c80';
    ctx.textAlign = 'center';
    ctx.fillText('Všechno je čistě dobrovolný · Žádný reklamy, žádný chytáky · Apps by KaZ', W / 2, 938);
  }

  snapshot() {
    const S = ensurePepaSave(this.G.save);
    return {
      tab: this.tab,
      wardrobeCat: this.wardrobeCat,
      lup: S.lup,
      ownedAcc: S.ownedAcc.slice(),
      equippedAcc: S.equippedAcc.slice(),
      previewAcc: this.previewAcc.slice(),
      upgrades: { ...S.upgrades },
      pantry: { ...S.pantry },
      ui: this.ui,
    };
  }
}
