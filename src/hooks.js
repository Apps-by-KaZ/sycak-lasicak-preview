// Monetization and analytics hooks. Intentionally no-ops in the free prototype.
// Later: Stripe checkout (web), Google Play Billing, rewarded ads, battle pass.
export const hooks = {
  track(event, data) { if (window.SYCAK_DEBUG_EVENTS) console.log('[track]', event, data || ''); },
  // Called where a store/booster purchase will be offered later. Returns false = no store yet.
  async openStore(context) { this.track('store_open_stub', { context }); return false; },
  // Rewarded ad placeholder (e.g. "extra teeth" after a fail). Returns false = not available.
  async showRewardedAd(placement) { this.track('rewarded_stub', { placement }); return false; },
  // Inventory boosters granted from outside a level (store, daily reward, battle pass).
  grantedBoosters() { return {}; },
};
