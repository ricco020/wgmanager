import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { customerFromSession, grantPaidMonth, refreshPro } from "@/lib/stripe";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Stripe sends the browser back here. The session id is only a lookup key: Stripe decides. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const s = q.get("s") ?? "";
  const after = q.get("next") === "import" ? "#import" : "";
  const peer = q.get("peer") ?? "";
  const peerId = /^c[a-z0-9]{20,31}$/.test(peer) ? peer : undefined;
  const found = await customerFromSession(s);
  if (found) {
    const user = await db.user.findUnique({ where: { id: found.userId } });
    if (user) {
      const u = await db.user.update({ where: { id: user.id }, data: { stripeCustomerId: found.customer } });
      // Paid session: Pro opens now for a month, then Stripe refines the date when the key can read
      // subscriptions; when it cannot, the signed webhook does. Trial session (paid=false): no free
      // month here — customer.subscription.created with status trialing sets proUntil to the trial end.
      // One payment, no subscription: Stripe has no subscription to read back, so refreshPro is skipped (it would
      // take the paid period away when the key can list subscriptions and finds none).
      if (found.onceDays) await grantPaidMonth(u, found.created, found.onceDays);
      else if (found.paid) await refreshPro(await grantPaidMonth(u, found.created, found.plan === "annual" ? 366 : 31));
      else await refreshPro(u);
      return NextResponse.redirect(peerId ? `${SITE}/dashboard/servers/${peerId}#add-peer` : `${SITE}/dashboard?welcome=pro${after}`, 303);
    }
  }
  return NextResponse.redirect(`${SITE}/pricing?error=1`, 303);
}
