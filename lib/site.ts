export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const PRODUCT = "WireGuard Manager";
export const BRAND = "by VPNSmith";
export const PRO_PRICE_EUR = 9;
/** Annual plan: 79 EUR/year = 6.58 EUR/month, 2 months free vs monthly (created 07/12, price_1UjqxuIjutMXe9x8FSKWDt0F). */
export const PRO_PRICE_ANNUAL_EUR = 79;
/** Verdict du 03/12/2026 (NDD scripts/wgmanager-verdict.py) : false = Pro n est plus vendu sur les pages publiques
 *  (accueil, pricing, qr, allowedips) ; abonnes existants et portail Stripe inchanges. */
export const PRO_FOR_SALE = true;
export const FREE_LIMITS = { servers: 1, peers: 3 };
/** Every new account has Pro limits lifted for this many days, no card. After that the free limits apply to what is
 *  added (servers and peers already there stay, with their downloads). Aligné sur l'essai carte Stripe
 *  (subscription_data[trial_period_days] = 7 dans lib/stripe.ts) : toute copie publique doit annoncer 7 jours. */
export const TRIAL_DAYS = 7;
/** Name of the one-click sample server (app/actions.ts makeSample), counted apart in /api/stats. */
export const SAMPLE_NAME = "Sample server (delete me)";
export const EMAIL = "ads.ericgerard@gmail.com";
export const LEGAL_PUBLISHER = {
  name: "Eric LEROY",
  status: "sole trader (entrepreneur individuel, micro-entreprise) registered in France",
  address: "18bis rue Bricka, 06160 Juan-les-Pins, France",
  phone: "+33 6 79 04 78 65",
  phoneHref: "+33679047865",
  siret: "504 527 763 00024",
  siren: "504 527 763",
} as const;
export const LEGAL_HOST = {
  name: "Railway Corporation",
  address: "548 Market St PMB 68956, San Francisco, CA 94104, United States",
  url: "https://railway.com",
} as const;
