import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { createCheckout, isPro, stripeReady } from "@/lib/stripe";
import { SITE } from "@/lib/site";
import { recordHit } from "@/lib/stats";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(`${SITE}/signup?next=pro`, 303);
  // A stale form or a repeated POST must not create another subscription for an active subscriber.
  if (await isPro(user)) return NextResponse.redirect(`${SITE}/dashboard`, 303);
  if (!stripeReady()) return NextResponse.json({ error: "payment unavailable" }, { status: 503 });
  // "import": the visitor hit the free limit while importing; the file waits in the tab and the form reopens after payment.
  const form = await req.formData().catch(() => null);
  const next = form?.get("next") === "import" ? "import" : undefined;
  const plan = form?.get("plan") === "annual" ? "annual" : "monthly";
  const from = String(form?.get("from") ?? next ?? "pricing").replace(/[^a-z0-9-]/gi, "").slice(0, 30) || "pricing";
  await recordHit(`/pro:checkout-${from}${plan === "annual" ? "-annual" : ""}`);
  const al = (req.headers.get("accept-language") ?? "").toLowerCase();
  const locale = al.split(",")[0]?.split("-")[0]?.replace(/[^a-z]/g, "") || "en";
  const url = await createCheckout(user, next, locale, plan);
  if (!url) return NextResponse.json({ error: "payment unavailable" }, { status: 502 });
  return NextResponse.redirect(url, 303);
}
