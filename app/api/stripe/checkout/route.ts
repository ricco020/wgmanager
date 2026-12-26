import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { createCheckout, createOneTimeCheckout, isPro, stripeReady } from "@/lib/stripe";
import { SITE } from "@/lib/site";
import { recordHit } from "@/lib/stats";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  // Read the intent before redirecting: the import file waits in this browser tab.
  const form = await req.formData().catch(() => null);
  const serverId = String(form?.get("serverId") ?? "");
  const peerId = form?.get("from") === "limit-peers" && /^c[a-z0-9]{20,31}$/.test(serverId) ? serverId : undefined;
  const next = form?.get("next") === "import" ? "import" : undefined;
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${SITE}/signup?next=${next ?? "pro"}`, 303);
  // A stale form must not create another subscription for an active subscriber.
  if (await isPro(user)) return NextResponse.redirect(peerId ? `${SITE}/dashboard/servers/${peerId}#add-peer` : `${SITE}/dashboard${next ? "#import" : ""}`, 303);
  const retryUrl = `${SITE}/pricing?error=1${next ? "&next=import" : ""}`;
  if (!stripeReady()) return NextResponse.redirect(retryUrl, 303);
  const al0 = (req.headers.get("accept-language") ?? "").toLowerCase();
  const loc0 = al0.split(",")[0]?.split("-")[0]?.replace(/[^a-z]/g, "") || "en";
  // One payment, no subscription (plan=once, months=1|12): for cards that refuse a recurring mandate.
  if (form?.get("plan") === "once") {
    const months = form?.get("months") === "12" ? 12 : 1;
    await recordHit(`/pro:checkout-once-${months}`);
    const u = await createOneTimeCheckout(user, months, loc0).catch(() => null);
    return NextResponse.redirect(u ?? `${SITE}/pricing?error=1#once`, 303);
  }
  const plan = form?.get("plan") === "annual" ? "annual" : "monthly";
  const from = String(form?.get("from") ?? next ?? "pricing").replace(/[^a-z0-9-]/gi, "").slice(0, 30) || "pricing";
  // No-card trial: one per account (no Stripe customer yet) and only with a server of its own (sample excluded).
  const noCard = plan === "monthly" && form?.get("nocard") === "1" && !user.stripeCustomerId
    && (await db.server.count({ where: { userId: user.id, NOT: { endpoint: "vpn.example.com" } } })) >= 1;
  await recordHit(`/pro:checkout-${noCard ? "nocard-" : ""}${from}${plan === "annual" ? "-annual" : ""}`);
  const al = (req.headers.get("accept-language") ?? "").toLowerCase();
  const locale = al.split(",")[0]?.split("-")[0]?.replace(/[^a-z]/g, "") || "en";
  const url = await createCheckout(user, next, locale, plan, peerId, noCard).catch(() => null);
  if (!url) return NextResponse.redirect(retryUrl, 303);
  return NextResponse.redirect(url, 303);
}
