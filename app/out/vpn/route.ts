import { NextResponse } from "next/server";
import { recordHit } from "@/lib/stats";

/** Outbound click to a VPN offer, counted before leaving (`/out:vpn-<from>`). Affiliate link held by VPNSmith (/go/vpn, Surfshark CJ since the Proton account closed; 25/12 Eric 3050: no Proton link),
 *  the `src` travels to the network as aff_sub2 so a sale can be traced back to the WireGuard Manager screen that sent it. */
const FROM_RE = /^[a-z0-9-]{1,20}$/;

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("from") ?? "";
  const from = FROM_RE.test(raw) ? raw : "other";
  await recordHit(`/out:vpn-${from}`);
  return NextResponse.redirect(`https://www.vpnsmith.com/go/vpn?src=wgm-${from}`, 302);
}
