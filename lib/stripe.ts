import type { User } from "@prisma/client";
import { db } from "./db";
import { PRO_PRICE_ANNUAL_EUR, PRO_PRICE_EUR, SITE, TRIAL_DAYS } from "./site";

const API = "https://api.stripe.com/v1";
export const PROJECT = "wgmanager";
const GRACE_S = 3 * 24 * 3600;

function headers(sk: string) {
  return { Authorization: `Bearer ${sk}`, "Content-Type": "application/x-www-form-urlencoded" };
}

export function stripeReady(): boolean {
  const sk = process.env.STRIPE_SECRET_KEY;
  return !!sk && /^(sk|rk)_(live|test)_/.test(sk) && !!process.env.STRIPE_PRICE_PRO;
}

/** Checkout copy in the visitor's language: 3 of the first 5 one-time buyers came from DE/IT and the
 *  subscription page used to be English-only for everyone (the one-time page was localized 27/10). */
const COPY: Record<string, { terms: string; submit: string; submitAnnual: string }> = {
  en: {
    terms: "I agree to the [terms of sale](TERMS) and ask for the service to start now.",
    submit: "7 days free, then 9 EUR per month. Cancel anytime from Manage subscription on your dashboard; Pro stays open until the end of the paid period.",
    submitAnnual: "7 days free, then 79 EUR per year (2 months free vs monthly). Cancel anytime from Manage subscription on your dashboard; Pro stays open until the end of the paid period.",
  },
  fr: {
    terms: "J'accepte les [conditions de vente](TERMS) et demande le démarrage immédiat du service.",
    submit: "7 jours gratuits, puis 9 EUR par mois. Résiliable à tout moment depuis « Gérer l'abonnement » ; Pro reste actif jusqu'à la fin de la période payée.",
    submitAnnual: "7 jours gratuits, puis 79 EUR par an (2 mois offerts vs mensuel). Résiliable à tout moment depuis « Gérer l'abonnement » ; Pro reste actif jusqu'à la fin de la période payée.",
  },
  es: {
    terms: "Acepto las [condiciones de venta](TERMS) y solicito el inicio inmediato del servicio.",
    submit: "7 días gratis, luego 9 EUR al mes. Cancela cuando quieras desde « Gestionar suscripción »; Pro sigue activo hasta el final del periodo pagado.",
    submitAnnual: "7 días gratis, luego 79 EUR al año (2 meses gratis vs mensual). Cancela cuando quieras desde « Gestionar suscripción »; Pro sigue activo hasta el final del periodo pagado.",
  },
  de: {
    terms: "Ich akzeptiere die [Verkaufsbedingungen](TERMS) und verlange den sofortigen Start des Dienstes.",
    submit: "7 Tage gratis, dann 9 EUR pro Monat. Jederzeit kündbar über « Abonnement verwalten »; Pro bleibt bis zum Ende des bezahlten Zeitraums aktiv.",
    submitAnnual: "7 Tage gratis, dann 79 EUR pro Jahr (2 Monate gratis gegenüber monatlich). Jederzeit kündbar über « Abonnement verwalten »; Pro bleibt bis zum Ende des bezahlten Zeitraums aktiv.",
  },
  it: {
    terms: "Accetto le [condizioni di vendita](TERMS) e chiedo l'avvio immediato del servizio.",
    submit: "7 giorni gratis, poi 9 EUR al mese. Annullabile quando vuoi da « Gestisci abbonamento »; Pro resta attivo fino alla fine del periodo pagato.",
    submitAnnual: "7 giorni gratis, poi 79 EUR all'anno (2 mesi gratis rispetto al mensile). Annullabile quando vuoi da « Gestisci abbonamento »; Pro resta attivo fino alla fine del periodo pagato.",
  },
  pt: {
    terms: "Aceito as [condições de venda](TERMS) e peço o início imediato do serviço.",
    submit: "7 dias grátis, depois 9 EUR por mês. Cancelável a qualquer momento em « Gerir subscrição »; Pro fica ativo até ao fim do período pago.",
    submitAnnual: "7 dias grátis, depois 79 EUR por ano (2 meses grátis vs mensal). Cancelável a qualquer momento em « Gerir subscrição »; Pro fica ativo até ao fim do período pago.",
  },
};

/** Creates a Checkout session for the Pro subscription. The user's email is pre-filled;
 *  metadata[projet] isolates this product from the other products on the same Stripe account.
 *  locale comes from the visitor's Accept-Language. */
export type Plan = "monthly" | "annual";
/** Days of Pro bought by a one-payment session (metadata plan=once, months=1|12). */
export function onceDays(months: string | undefined): number | undefined {
  return months === "12" ? 366 : months === "1" ? 31 : undefined;
}

/** No-card trial copy (26/12, ndd-wgmanager): the user above the free plan with 24 servers opened 6 card trials and
 *  1 one-time payment without ever submitting a card (6 setup_intents canceled, 0 decline). */
const NOCARD: Record<string, string> = {
  en: "No card today. Pro for 7 days, then the subscription ends on its own unless you add a card (9 EUR per month). Your servers and peers stay either way.",
  fr: "Aucune carte aujourd'hui. Pro pendant 7 jours, puis l'abonnement s'arrête de lui-même sauf si vous ajoutez une carte (9 EUR par mois). Vos serveurs et pairs restent dans tous les cas.",
  es: "Sin tarjeta hoy. Pro durante 7 días, luego la suscripción termina sola salvo que añadas una tarjeta (9 EUR al mes). Tus servidores y pares se quedan en cualquier caso.",
  de: "Heute keine Karte. 7 Tage Pro, danach endet das Abonnement von selbst, außer Sie hinterlegen eine Karte (9 EUR pro Monat). Ihre Server und Peers bleiben in jedem Fall.",
  it: "Nessuna carta oggi. Pro per 7 giorni, poi l'abbonamento termina da solo a meno che tu non aggiunga una carta (9 EUR al mese). I tuoi server e peer restano comunque.",
  pt: "Sem cartão hoje. Pro durante 7 dias, depois a subscrição termina sozinha salvo se adicionar um cartão (9 EUR por mês). Os seus servidores e pares ficam em qualquer caso.",
};

export async function createCheckout(user: User, next?: "import", locale = "en", plan: Plan = "monthly", peerId?: string, noCard = false): Promise<string | null> {
  const sk = process.env.STRIPE_SECRET_KEY;
  // Never substitute a different billing interval when the requested price is missing.
  const price = plan === "annual" ? process.env.STRIPE_PRICE_PRO_ANNUAL : process.env.STRIPE_PRICE_PRO;
  if (!sk || !price) return null;
  const lang = locale in COPY ? locale : "en";
  const c = COPY[lang];
  const params: Record<string, string> = {
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    // 7-day card trial: the 58 sessions abandoned at 9 EUR/mois (mesure 06/12) never passed the
    // immediate charge; a 0 EUR first screen is the standard lever on that goulot. proFromSubscription
    // already counts status "trialing" as Pro, and the charge after 7 j reactivates via the same events.
    "subscription_data[trial_period_days]": "7",
    "metadata[projet]": PROJECT,
    "metadata[userId]": user.id,
    "metadata[plan]": plan,
    "subscription_data[metadata][projet]": PROJECT,
    "subscription_data[metadata][userId]": user.id,
    "subscription_data[metadata][plan]": plan,
    success_url: `${SITE}/api/billing/return?s={CHECKOUT_SESSION_ID}${next ? `&next=${next}` : peerId ? `&peer=${peerId}` : ""}`,
    cancel_url: next === "import" ? `${SITE}/dashboard#import` : peerId ? `${SITE}/dashboard/servers/${peerId}#add-peer` : `${SITE}/pricing`,
    locale: lang,
    "branding_settings[display_name]": "WireGuard Manager",
    "branding_settings[button_color]": "#ffb224",
    "consent_collection[terms_of_service]": "required",
    "custom_text[terms_of_service_acceptance][message]": c.terms.replace("TERMS", `${SITE}/terms`),
    // Same reassurance as the one-time checkout, from /terms section 3.
    "custom_text[submit][message]": noCard ? NOCARD[lang] : plan === "annual" ? c.submitAnnual : c.submit,
  };
  if (noCard) {
    // Card asked only if Stripe needs it; without a card the trial ends in cancel (webhook deleted sets proUntil null).
    params.payment_method_collection = "if_required";
    params["subscription_data[trial_settings][end_behavior][missing_payment_method]"] = "cancel";
    params["metadata[nocard]"] = "1";
  }
  // Klarna is accepted in subscription mode (probe 27/10) and DE/IT buyers use it; card brings Apple/Google Pay along.
  ["card", "link", "klarna"].forEach((t, i) => {
    params[`payment_method_types[${i}]`] = t;
  });
  if (user.stripeCustomerId) params.customer = user.stripeCustomerId;
  else params.customer_email = user.email;
  const r = await fetch(`${API}/checkout/sessions`, { method: "POST", headers: headers(sk), body: new URLSearchParams(params) });
  if (!r.ok) { console.error("stripe checkout", r.status, await r.text()); return null; }
  const s = (await r.json()) as { url?: string };
  return s.url ?? null;
}

/** One payment, no subscription (24/12, ndd-saas-2): the only real buyer above the free plan opened 7 subscription
 *  Checkouts in 8 days and never submitted a card; many debit cards refuse recurring mandates. Same prices as the
 *  plans (9 EUR for 1 month, 79 EUR for 12 months), Pro for that period, nothing renews. */
export async function createOneTimeCheckout(user: User, months: 1 | 12, locale = "en"): Promise<string | null> {
  const sk = process.env.STRIPE_SECRET_KEY;
  if (!sk) return null;
  const lang = locale in COPY ? locale : "en";
  const c = COPY[lang];
  const eur = months === 12 ? PRO_PRICE_ANNUAL_EUR : PRO_PRICE_EUR;
  const params: Record<string, string> = {
    mode: "payment",
    "line_items[0][price_data][currency]": "eur",
    "line_items[0][price_data][unit_amount]": String(eur * 100),
    "line_items[0][price_data][product_data][name]": months === 12 ? "WireGuard Manager Pro, 12 months (one payment, no renewal)" : "WireGuard Manager Pro, 1 month (one payment, no renewal)",
    "line_items[0][quantity]": "1",
    "metadata[projet]": PROJECT,
    "metadata[userId]": user.id,
    "metadata[plan]": "once",
    "metadata[months]": String(months),
    "payment_intent_data[metadata][projet]": PROJECT,
    "payment_intent_data[metadata][userId]": user.id,
    success_url: `${SITE}/api/billing/return?s={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SITE}/pricing#once`,
    locale: lang,
    "branding_settings[display_name]": "WireGuard Manager",
    "branding_settings[button_color]": "#ffb224",
    "consent_collection[terms_of_service]": "required",
    "custom_text[terms_of_service_acceptance][message]": c.terms.replace("TERMS", `${SITE}/terms`),
  };
  ["card", "link"].forEach((t, i) => { params[`payment_method_types[${i}]`] = t; });
  if (user.stripeCustomerId) params.customer = user.stripeCustomerId;
  else { params.customer_email = user.email; params.customer_creation = "always"; }
  const r = await fetch(`${API}/checkout/sessions`, { method: "POST", headers: headers(sk), body: new URLSearchParams(params) });
  if (!r.ok) { console.error("stripe checkout once", r.status, await r.text()); return null; }
  const s = (await r.json()) as { url?: string };
  return s.url ?? null;
}

/** Billing portal configuration created for this product (headline, terms, cancel at period end). */
const PORTAL_CONFIG = "bpc_1URVXfIjutMXe9x88HgOpA97";

/** Opens the Stripe customer portal: invoices, card update, cancellation in one click. */
export async function createPortal(user: User): Promise<string | null> {
  const sk = process.env.STRIPE_SECRET_KEY;
  if (!sk || !user.stripeCustomerId) return null;
  const params: Record<string, string> = { customer: user.stripeCustomerId, return_url: `${SITE}/dashboard`, configuration: PORTAL_CONFIG };
  const r = await fetch(`${API}/billing_portal/sessions`, { method: "POST", headers: headers(sk), body: new URLSearchParams(params) });
  if (!r.ok) { console.error("stripe portal", r.status, await r.text()); return null; }
  const s = (await r.json()) as { url?: string };
  return s.url ?? null;
}

/** Looks up a completed session (id comes from the URL, so Stripe is the judge, not the URL).
 *  paid=false covers the 7-day trial: status complete, mode subscription, payment_status no_payment_required or unpaid at
 *  completion — the access itself comes from the signed subscription webhook, not from this flag. */
export async function customerFromSession(sessionId: string): Promise<{ customer: string; userId: string; paid: boolean; plan: Plan; created: number; onceDays?: number } | null> {
  const sk = process.env.STRIPE_SECRET_KEY;
  if (!sk || !/^cs_(live|test)_[A-Za-z0-9]+$/.test(sessionId)) return null;
  const r = await fetch(`${API}/checkout/sessions/${sessionId}`, { headers: headers(sk), cache: "no-store" });
  if (!r.ok) return null;
  const s = (await r.json()) as { status?: string; payment_status?: string; amount_total?: number | null; mode?: string; customer?: string; created?: number; metadata?: Record<string, string> };
  const once = s.mode === "payment" && s.metadata?.plan === "once" && onceDays(s.metadata?.months) !== undefined;
  if (s.metadata?.projet !== PROJECT || s.status !== "complete" || (s.mode !== "subscription" && !once) || !s.customer || !s.metadata?.userId || !Number.isSafeInteger(s.created) || !s.created || s.created > Math.floor(Date.now() / 1000)) return null;
  // A no-card trial session (if_required) comes back payment_status "paid" with amount_total 0 (mesure 26/12): not a paid month.
  const paid = s.payment_status === "paid" && (s.amount_total ?? 0) > 0;
  if (once && !paid) return null;
  if (!paid && s.payment_status !== "no_payment_required" && s.payment_status !== "unpaid" && s.payment_status !== "paid") return null;
  return { customer: s.customer, userId: s.metadata.userId, paid, plan: s.metadata?.plan === "annual" ? "annual" : "monthly", created: s.created, onceDays: once ? onceDays(s.metadata?.months) : undefined };
}

type Sub = { status?: string; metadata?: Record<string, string>; current_period_end?: number; items?: { data?: { current_period_end?: number }[] } };

function periodEnd(s: Sub): number {
  return s.current_period_end ?? s.items?.data?.[0]?.current_period_end ?? Math.floor(Date.now() / 1000) + 30 * 86400;
}

/** Asks Stripe for the live subscription of this customer. Returns period end (s), null when Stripe says
 *  there is none, undefined when Stripe could not be read (a restricted key without subscription_read
 *  answers 403): the caller must then keep what it knows instead of taking Pro away. */
export async function activePeriodEnd(customer: string): Promise<number | null | undefined> {
  const sk = process.env.STRIPE_SECRET_KEY;
  if (!sk) return undefined;
  const r = await fetch(`${API}/subscriptions?customer=${encodeURIComponent(customer)}&status=all&limit=10`,
    { headers: headers(sk), cache: "no-store" }).catch(() => null);
  if (!r || !r.ok) return undefined;
  const d = (await r.json()) as { data?: Sub[] };
  let best: number | null = null;
  for (const s of d.data ?? []) {
    if (s.metadata?.projet !== PROJECT) continue;
    if (s.status !== "active" && s.status !== "trialing") continue;
    const end = periodEnd(s);
    if (!best || end > best) best = end;
  }
  return best;
}

/** Refreshes user.proUntil from Stripe and returns the updated user. Unreadable Stripe = no change. */
export async function refreshPro(user: User): Promise<User> {
  if (!user.stripeCustomerId) return user;
  const end = await activePeriodEnd(user.stripeCustomerId);
  if (end === undefined) return user;
  const proUntil = end ? new Date((end + GRACE_S) * 1000) : null;
  return db.user.update({ where: { id: user.id }, data: { proUntil } });
}

/** Pro end date read from a subscription object delivered by a signed webhook (no API read needed).
 *  Date = paid period plus grace, null = subscription over, undefined = status that changes nothing. */
export function proFromSubscription(s: Sub, deleted = false): Date | null | undefined {
  if (s.metadata?.projet !== PROJECT) return undefined;
  if (deleted || s.status === "canceled" || s.status === "unpaid" || s.status === "incomplete_expired") return null;
  if (s.status === "active" || s.status === "trialing") return new Date((periodEnd(s) + GRACE_S) * 1000);
  return undefined;
}

/** Anchor the fallback to Stripe session creation so replaying the return URL cannot extend it.
 *  Signed subscription events provide the authoritative renewal and cancellation dates. */
export async function grantPaidMonth(user: User, created: number, days = 31): Promise<User> {
  const until = new Date((created + days * 86400 + GRACE_S) * 1000);
  if (user.proUntil && user.proUntil.getTime() >= until.getTime()) return user;
  return db.user.update({ where: { id: user.id }, data: { proUntil: until } });
}

/** End of the no-card Pro trial: TRIAL_DAYS after the account was created. */
export function trialEnd(user: User): Date {
  return new Date(user.createdAt.getTime() + TRIAL_DAYS * 86400000);
}

export function inTrial(user: User): boolean {
  return trialEnd(user).getTime() > Date.now();
}

/** Limits lifted: paying Pro, or inside the trial. Use isPro alone for anything that says "you are a subscriber". */
export async function proAccess(user: User): Promise<boolean> {
  return inTrial(user) || (await isPro(user));
}

/** Pro if proUntil is in the future. When it has lapsed but a customer exists, re-ask Stripe once. */
export async function isPro(user: User): Promise<boolean> {
  const now = Date.now();
  if (user.proUntil && user.proUntil.getTime() > now) return true;
  if (!user.stripeCustomerId) return false;
  const u = await refreshPro(user);
  return !!u.proUntil && u.proUntil.getTime() > now;
}
