// Ostrý Stripe katalog, dobíjení životů a vyřízení návratu ?paid=<sku>
export const NORMAL_MAX_LIVES = 5;
export const NORMAL_REGEN_MS = 20 * 60 * 1000; // 20 minut (1200 s)
export const CLUB_MAX_LIVES = 8;
export const CLUB_REGEN_MS = 10 * 60 * 1000;   // 10 minut (600 s)

const PENDING_KEY = 'sycak.pendingCheckout.v1';
const PAID_GUARD_KEY = 'sycak.paidGuard.v1';

// ---------- Časovač životů ----------
export function syncLives(save, nowMs = Date.now()) {
  if (!save) {
    return { lives: NORMAL_MAX_LIVES, maxLives: NORMAL_MAX_LIVES, regenMs: NORMAL_REGEN_MS, nextLifeInMs: 0, unlimitedMs: 0, isUnlimited: false, isClub: false, changed: false };
  }
  const isClub = Boolean(save.clubMember);
  const maxLives = isClub ? CLUB_MAX_LIVES : NORMAL_MAX_LIVES;
  const regenMs = isClub ? CLUB_REGEN_MS : NORMAL_REGEN_MS;
  let changed = false;

  if (save.maxLives !== maxLives) { save.maxLives = maxLives; changed = true; }
  if (typeof save.lives !== 'number' || !Number.isFinite(save.lives)) {
    save.lives = maxLives;
    save.livesUpdatedAt = null;
    changed = true;
  }
  if (save.lives > maxLives) { save.lives = maxLives; changed = true; }
  if (save.lives < 0) { save.lives = 0; changed = true; }

  const unlimitedUntil = Number(save.unlimitedLivesUntil) || 0;
  const unlimitedMs = Math.max(0, unlimitedUntil - nowMs);
  if (unlimitedUntil > 0 && unlimitedMs === 0) {
    save.unlimitedLivesUntil = 0;
    changed = true;
  }

  let nextLifeInMs = 0;
  if (save.lives < maxLives) {
    if (!save.livesUpdatedAt || !Number.isFinite(save.livesUpdatedAt) || save.livesUpdatedAt > nowMs) {
      save.livesUpdatedAt = nowMs;
      changed = true;
    }
    const elapsed = Math.max(0, nowMs - save.livesUpdatedAt);
    const gained = Math.floor(elapsed / regenMs);
    if (gained > 0) {
      save.lives = Math.min(maxLives, save.lives + gained);
      if (save.lives >= maxLives) {
        save.livesUpdatedAt = null;
      } else {
        save.livesUpdatedAt = save.livesUpdatedAt + gained * regenMs;
      }
      changed = true;
    }
    if (save.lives < maxLives && save.livesUpdatedAt) {
      nextLifeInMs = Math.max(0, regenMs - (nowMs - save.livesUpdatedAt));
    }
  } else if (save.livesUpdatedAt) {
    save.livesUpdatedAt = null;
    changed = true;
  }

  return {
    lives: save.lives,
    maxLives,
    regenMs,
    nextLifeInMs,
    unlimitedMs,
    isUnlimited: unlimitedMs > 0,
    isClub,
    changed,
  };
}

export function spendLife(save, nowMs = Date.now()) {
  const st = syncLives(save, nowMs);
  if (st.isUnlimited) return { ok: true, spent: false, state: st };
  if (save.lives <= 0) return { ok: false, spent: false, state: st };
  const wasFull = save.lives >= st.maxLives;
  save.lives = Math.max(0, save.lives - 1);
  if (wasFull || !save.livesUpdatedAt) save.livesUpdatedAt = nowMs;
  return { ok: true, spent: true, state: syncLives(save, nowMs) };
}

export function grantUnlimitedLives(save, durationMs, nowMs = Date.now()) {
  const base = Math.max(nowMs, Number(save.unlimitedLivesUntil) || 0);
  save.unlimitedLivesUntil = base + durationMs;
  return syncLives(save, nowMs);
}

export function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return hrs > 0 ? (hrs + ':' + pad(mins) + ':' + pad(secs)) : (pad(mins) + ':' + pad(secs));
}

// ---------- Ostrý CZK Stripe katalog ----------
export const STRIPE_CATALOG = [
  {
    sku: 'emergency_teeth',
    category: 'boost',
    name: 'Nouzovej chrup',
    shortTitle: 'Zubařská pohotovost',
    priceCzk: 29,
    priceLabel: '29 Kč',
    billing: 'one_time',
    billingLabel: 'Jednorázová platba',
    paymentLinkUrl: 'https://buy.stripe.com/3cIbJ25uud0W3bfbGq93y0g',
    whatYouGet: '+6 zubů hned do rozehranýho levelu, 15 minut neomezených životů a 1× každej booster (VD-41, kafe, plechovka barvy).',
    whatYouSupport: 'Podporuješ nezávislou českou hru Apps by KaZ bez jediné reklamy.',
    chips: ['+6 zubů hned', '15 min ∞ životy', '1× VD-41, kafe, barva'],
  },
  {
    sku: 'evening_energy',
    category: 'boost',
    name: 'Plná energie na večer',
    shortTitle: 'Plná energie',
    priceCzk: 49,
    priceLabel: '49 Kč',
    billing: 'one_time',
    billingLabel: 'Jednorázová platba',
    paymentLinkUrl: 'https://buy.stripe.com/8x228s0aa9OKcLP6m693y0h',
    whatYouGet: '2 hodiny neomezených životů pro všechny hádanky i 3D zdrhačky a 1× každej booster (VD-41, kafe, plechovka barvy).',
    whatYouSupport: 'Podporuješ další vývoj české hry Apps by KaZ bez reklam.',
    chips: ['2 hod ∞ životy', '1× VD-41', '1× kafe + barva'],
  },
  {
    sku: 'handyman_kit',
    category: 'boost',
    name: 'Kufřík kutila',
    shortTitle: 'Kufřík kutila',
    priceCzk: 59,
    priceLabel: '59 Kč',
    billing: 'one_time',
    billingLabel: 'Jednorázová platba',
    paymentLinkUrl: 'https://buy.stripe.com/9B67sMf541ie4fjeSC93y0i',
    whatYouGet: '3× VD-41, 3× kávová sedlina, 3× plechovka barvy a 1× náhradní chrup (+6 zubů) do zásoby kdykoli do hry.',
    whatYouSupport: 'Podporuješ tvorbu dalších levelů a vychytávek od Apps by KaZ.',
    chips: ['3× každej booster', '1× chrup +6 do zásoby'],
  },
  {
    sku: 'pepa_club',
    category: 'club',
    name: 'Pepův tajnej klub',
    shortTitle: 'Tajnej klub',
    priceCzk: 149,
    priceLabel: '149 Kč / měsíc',
    billing: 'monthly',
    billingLabel: 'Měsíční členství (kdykoli zrušíš)',
    paymentLinkUrl: 'https://buy.stripe.com/28E9AU6yy5yu7rv11M93y0n',
    whatYouGet: 'Max 8 životů s dobíjením za 10 min, 3× každej booster, 2× náhradní chrup (+6 zubů), +50 % Lupu ze zdrhaček a exkluzivní Klubovej klobouk.',
    whatYouSupport: 'Přímo financuješ pravidelné nové levely, světy a hru 100 % bez reklam.',
    chips: ['Max 8 ♥ (10 min)', '+50 % Lupu', '3× boostery + 2× chrup', 'Klubovej klobouk'],
  },
  {
    sku: 'support_coffee',
    category: 'support',
    name: 'Kafe pro Zuzku a Kubu',
    shortTitle: 'Kafe pro tvůrce',
    priceCzk: 79,
    priceLabel: '79 Kč',
    billing: 'one_time',
    billingLabel: 'Dobrovolná jednorázová podpora',
    paymentLinkUrl: 'https://buy.stripe.com/28E14og98bWS7rvfWG93y0k',
    whatYouGet: 'Odemkne kosmetický Plecháček na turka pro Pepu a dobrý pocit z podpory českých tvůrců.',
    whatYouSupport: 'Kupuješ kafe Zuzce a Kubovi na noční ladění dalších gagů bez reklam.',
    chips: ['Plecháček na turka', '100 % bez reklam'],
  },
  {
    sku: 'support_voices',
    category: 'support',
    name: 'Nový hlášky a Pepův smích',
    shortTitle: 'Hlášky a smích',
    priceCzk: 199,
    priceLabel: '199 Kč',
    billing: 'one_time',
    billingLabel: 'Dobrovolná jednorázová podpora',
    paymentLinkUrl: 'https://buy.stripe.com/5kQ4gAf54bWS5jn25Q93y0l',
    whatYouGet: 'Odemkne Zlatej řetěz veksláka pro Pepu a přispěje na další dabingové hlášky.',
    whatYouSupport: 'Podporuješ nahrávání nových Kubových hlášek, zvuků a škodolibýho smíchu.',
    chips: ['Zlatej řetěz veksláka', 'Nový dabing a zvuky'],
  },
  {
    sku: 'support_patron',
    category: 'support',
    name: 'Zlatej mecenáš Syčáka',
    shortTitle: 'Zlatej mecenáš',
    priceCzk: 499,
    priceLabel: '499 Kč',
    billing: 'one_time',
    billingLabel: 'Dobrovolná jednorázová podpora',
    paymentLinkUrl: 'https://buy.stripe.com/7sY5kE5uu8KG5jn6m693y0m',
    whatYouGet: 'Odemkne zlatou misku do pelíšku, tvoje jméno v titulcích a balík 3× od každého boosteru.',
    whatYouSupport: 'Stáváš se hlavním patronem nezávislé české hry Syčák lasičák od Apps by KaZ.',
    chips: ['Zlatá miska', 'Jméno v titulcích', '3× každej booster'],
  },
];

export const STRIPE_BY_SKU = Object.fromEntries(STRIPE_CATALOG.map((item) => [item.sku, item]));

export function getStripeItem(sku) {
  return STRIPE_BY_SKU[sku] || null;
}

// ---------- Uložení stavu před odchodem na Stripe ----------
function savePendingCheckout(sku, G) {
  try {
    const payload = {
      sku,
      savedAt: Date.now(),
      state: G ? G.state : 'select',
      levelId: G && G.level ? G.level.id : null,
      teethUsed: G && G.world ? G.world.teeth.used : 0,
      teethBudget: G && G.world ? G.world.teeth.budget : 0,
      worldStatus: G && G.world ? G.world.status : null,
    };
    localStorage.setItem(PENDING_KEY, JSON.stringify(payload));
  } catch (_) {}
}

function popPendingCheckout() {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    localStorage.removeItem(PENDING_KEY);
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - (parsed.savedAt || 0) > 60 * 60 * 1000) return null;
    return parsed;
  } catch (_) {
    return null;
  }
}

export function openStripeCheckout(sku, opts = {}) {
  const item = getStripeItem(sku);
  if (!item) return null;
  const G = opts.G || window.SYCAK || null;
  savePendingCheckout(sku, G);
  if (opts.dryRun) return item.paymentLinkUrl;
  window.location.href = item.paymentLinkUrl;
  return item.paymentLinkUrl;
}

// ---------- Připsání odměn po návratu ?paid=<sku> ----------
function addBoosters(save, count) {
  if (!save.pantry || typeof save.pantry !== 'object') {
    save.pantry = { coffee: 0, vd41: 0, gum: 0, paintcan: 0 };
  }
  save.pantry.vd41 = (save.pantry.vd41 || 0) + count;
  save.pantry.coffee = (save.pantry.coffee || 0) + count;
  save.pantry.paintcan = (save.pantry.paintcan || 0) + count;
  save.vd41Stock = (save.vd41Stock ?? 3) + count;
}

function unlockAcc(save, accId) {
  if (!Array.isArray(save.ownedAcc)) save.ownedAcc = [];
  if (!save.ownedAcc.includes(accId)) save.ownedAcc.push(accId);
}

export function consumePaidReturn(G, persist, hooks) {
  const params = new URLSearchParams(window.location.search);
  const sku = params.get('paid');
  if (!sku) return null;
  const item = getStripeItem(sku);

  // Vyčistit parametr ?paid z URL ihned, aby refresh nepřipsal odměnu podruhé
  const cleanParams = new URLSearchParams(window.location.search);
  cleanParams.delete('paid');
  cleanParams.delete('session_id');
  const qs = cleanParams.toString();
  const cleanUrl = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
  try {
    window.history.replaceState(null, '', cleanUrl);
  } catch (_) {}

  if (!item) return null;

  // Dodatečná idempotence pro případné duplicitní volání ve stejné relaci
  const sessionToken = params.get('session_id') || (sku + '@' + Math.floor(Date.now() / 4000));
  try {
    if (sessionStorage.getItem(PAID_GUARD_KEY) === sessionToken) return null;
    sessionStorage.setItem(PAID_GUARD_KEY, sessionToken);
  } catch (_) {}

  const save = G.save;
  const now = Date.now();
  const pending = popPendingCheckout();
  const rewards = [];
  let resumeLevelId = null;
  let pendingBonusTeeth = 0;

  if (sku === 'emergency_teeth') {
    if (G.world && (G.world.status === 'play' || (G.world.status === 'failed' && G.world.failCause === 'teeth'))) {
      if (G.world.status === 'failed') G.world.reviveTeeth(6);
      else G.world.addTeeth(6);
      rewards.push('+6 zubů rovnou do rozehranýho levelu');
    } else if (pending && pending.levelId) {
      resumeLevelId = pending.levelId;
      pendingBonusTeeth = 6;
      rewards.push('+6 zubů rovnou do tvýho levelu');
    } else {
      save.spareTeeth = (save.spareTeeth || 0) + 1;
      rewards.push('1× náhradní chrup (+6 zubů) do zásoby');
    }
    grantUnlimitedLives(save, 15 * 60 * 1000, now);
    rewards.push('15 minut neomezených životů (∞)');
    addBoosters(save, 1);
    rewards.push('1× VD-41, 1× Káva, 1× Plechovka barvy');
  } else if (sku === 'evening_energy') {
    grantUnlimitedLives(save, 2 * 60 * 60 * 1000, now);
    rewards.push('2 hodiny neomezených životů (∞)');
    addBoosters(save, 1);
    rewards.push('1× VD-41, 1× Káva, 1× Plechovka barvy');
  } else if (sku === 'handyman_kit') {
    addBoosters(save, 3);
    save.spareTeeth = (save.spareTeeth || 0) + 1;
    rewards.push('3× VD-41, 3× Káva, 3× Plechovka barvy');
    rewards.push('1× náhradní chrup (+6 zubů) do zásoby');
  } else if (sku === 'pepa_club') {
    save.clubMember = true;
    save.maxLives = CLUB_MAX_LIVES;
    save.lives = CLUB_MAX_LIVES;
    save.livesUpdatedAt = null;
    save.clubLupMult = 1.5;
    addBoosters(save, 3);
    save.spareTeeth = (save.spareTeeth || 0) + 2;
    unlockAcc(save, 'fedora');
    rewards.push('Pepův tajnej klub aktivní (max 8 ♥, dobíjení 10 min)');
    rewards.push('3× každej booster + 2× náhradní chrup (+6 zubů)');
    rewards.push('+50 % Lupu v 3D zdrhačkách');
    rewards.push('Odemčen Klubovej klobouk v Můj Syčák');
  } else if (sku === 'support_coffee') {
    unlockAcc(save, 'mug');
    rewards.push('Odemčen Plecháček na turka v Můj Syčák');
    rewards.push('Díky za podporu nezávislé české hry bez reklam!');
  } else if (sku === 'support_voices') {
    unlockAcc(save, 'chain');
    rewards.push('Odemčen Zlatej řetěz veksláka v Můj Syčák');
    rewards.push('Díky za podporu nových hlášek a Pepova smíchu!');
  } else if (sku === 'support_patron') {
    unlockAcc(save, 'bowl');
    save.patron = true;
    addBoosters(save, 3);
    rewards.push('Odemčena Zlatá miska v Můj Syčák');
    rewards.push('3× VD-41, 3× Káva, 3× Plechovka barvy');
    rewards.push('Tvoje jméno zařadíme do titulků hry!');
  }

  save.purchases = Array.isArray(save.purchases) ? save.purchases : [];
  save.purchases.push({ sku, at: now, amountCzk: item.priceCzk });
  syncLives(save, now);
  if (typeof persist === 'function') persist();
  if (hooks && typeof hooks.track === 'function') {
    hooks.track('stripe_paid_return', { sku, amountCzk: item.priceCzk });
  }

  G.paidModal = {
    sku,
    item,
    rewards,
    t: 0,
  };

  return { sku, item, rewards, resumeLevelId, pendingBonusTeeth };
}

window.SYCAK_STRIPE = {
  catalog: STRIPE_CATALOG,
  bySku: STRIPE_BY_SKU,
  getItem: getStripeItem,
  checkout: openStripeCheckout,
  consumePaidReturn,
};

window.SYCAK_LIVES = {
  syncLives,
  spendLife,
  grantUnlimitedLives,
  formatCountdown,
  NORMAL_MAX_LIVES,
  NORMAL_REGEN_MS,
  CLUB_MAX_LIVES,
  CLUB_REGEN_MS,
};
