import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { createCheckout, isPro, stripeReady } from "@/lib/stripe";
import { SITE } from "@/lib/site";
import { recordHit } from "@/lib/stats";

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
  const plan = form?.get("plan") === "annual" ? "annual" : "monthly";
  const from = String(form?.get("from") ?? next ?? "pricing").replace(/[^a-z0-9-]/gi, "").slice(0, 30) || "pricing";
  await recordHit(`/pro:checkout-${from}${plan === "annual" ? "-annual" : ""}`);
  const al = (req.headers.get("accept-language") ?? "").toLowerCase();
  const locale = al.split(",")[0]?.split("-")[0]?.replace(/[^a-z]/g, "") || "en";
  const url = await createCheckout(user, next, locale, plan, peerId).catch(() => null);
  if (!url) return NextResponse.redirect(retryUrl, 303);
  return NextResponse.redirect(url, 303);
}
