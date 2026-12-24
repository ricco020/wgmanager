import { PRO_FOR_SALE, PRO_PRICE_ANNUAL_EUR, PRO_PRICE_EUR } from "@/lib/site";

/** Shown where a free account meets a limit (peer form, server form, import): one click to Stripe Checkout instead of a
 *  detour through /pricing. `from` is counted by the checkout route as /pro:checkout-<from>. */
export function UpgradeNow({ text, from, serverId }: { text: string; from: string; serverId?: string }) {
  return (
    <div className="panel" style={{ padding: 16 }}>
      <p style={{ margin: "0 0 10px" }}>{text}</p>
      {PRO_FOR_SALE ? (
        <>
          <form action="/api/stripe/checkout" method="post" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <input type="hidden" name="from" value={from} />
            {serverId && <input type="hidden" name="serverId" value={serverId} /> }
            <button className="btn" type="submit">Start Pro free for 7 days</button>
            <span className="muted">Nothing charged today, then {PRO_PRICE_EUR} EUR/month. Unlimited servers and peers, cancel any time. <a href="/pricing">Details</a></span>
          </form>
          <form action="/api/stripe/checkout" method="post" style={{ marginTop: 8 }}>
            <input type="hidden" name="from" value={from} />
            {serverId && <input type="hidden" name="serverId" value={serverId} /> }
            <input type="hidden" name="plan" value="annual" />
            <button className="btn ghost sm" type="submit">Or pay {PRO_PRICE_ANNUAL_EUR} EUR/year (2 months free)</button>
          </form>
          <form action="/api/stripe/checkout" method="post" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
            <input type="hidden" name="plan" value="once" />
            <select name="months" defaultValue="1" aria-label="Period" style={{ padding: "6px 8px" }}>
              <option value="1">1 month, 9 EUR</option>
              <option value="12">12 months, 79 EUR</option>
            </select>
            <button className="btn ghost sm" type="submit">Pay once, no subscription</button>
            <span className="muted" style={{ fontSize: 14 }}>Nothing renews, no card kept.</span>
          </form>
        </>
      ) : (
        <p className="muted" style={{ margin: 0 }}>Pro is closed to new subscriptions.</p>
      )}
    </div>
  );
}
