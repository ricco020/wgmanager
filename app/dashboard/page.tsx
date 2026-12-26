import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { FREE_LIMITS } from "@/lib/site";
import { isPro, inTrial, trialEnd } from "@/lib/stripe";
import { ServerForm } from "./ServerForm";
import { ImportForm } from "./ImportForm";
import { createSample, deleteServer } from "../actions";
import { recordHit } from "@/lib/stats";
import { UpgradeNow } from "@/lib/upgrade";
import { makeSample } from "@/lib/sample";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string; sample?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const pro = await isPro(user);
  const trial = !pro && inTrial(user);
  const trialUntil = trialEnd(user).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const { welcome, sample } = await searchParams;
  const servers = await db.server.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" }, include: { _count: { select: { peers: true } } } });
  // Right after signup (19/11, ndd-saas-2): 13 of 21 accounts never created anything, so a new account lands on a
  // sample server with its QR codes instead of an empty form. Only once: with any server, sample=1 is ignored.
  if (sample === "1" && servers.length === 0) {
    const id = await makeSample(user.id);
    await recordHit("/dashboard:sample-auto");
    redirect(`/dashboard/servers/${id}?first=1`);
  }
  await recordHit(servers.length ? "/dashboard" : "/dashboard:empty");
  // Trial end banner (19/11, ndd-saas-2): the funnel shows 1 account of 21 above the free limits, inside its trial, and
  // 6 trials ending within 7 days; the only notice was a muted line under the forms. Shown at the top, only when the
  // trial date changes something for this account (above the free limits) or in its last 4 days with a server of its own.
  const own = servers.filter((s) => s.endpoint !== "vpn.example.com");
  const ownPeers = own.reduce((n, s) => n + s._count.peers, 0);
  const daysLeft = Math.max(0, Math.ceil((trialEnd(user).getTime() - Date.now()) / 86400000));
  const above = own.length > FREE_LIMITS.servers || ownPeers > FREE_LIMITS.peers;
  const trialBanner = trial && own.length > 0 && (above || daysLeft <= 4);
  if (trialBanner) await recordHit(above ? "/dashboard:trial-banner-above" : "/dashboard:trial-banner-end");
  // After the trial (10/12, ndd-saas-2): 1 account of 29 keeps 5 peers on its own servers once the trial is over, and
  // the banner above stopped at the trial date, so this account saw nothing to buy. Same offer, shown after the trial.
  const afterBanner = !pro && !trial && above;
  if (afterBanner) await recordHit("/dashboard:after-trial-above");
  const canAdd = pro || trial || servers.filter((s) => s.endpoint !== "vpn.example.com").length < FREE_LIMITS.servers;
  if (!canAdd) await recordHit("/dashboard:limit-servers");
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 40 }}>
        <h1>Servers</h1>
        <span className={pro ? "tag pro" : "tag"}>{pro ? "Pro" : trial ? `Pro trial until ${trialUntil}` : `Free: ${FREE_LIMITS.servers} server, ${FREE_LIMITS.peers} peers`}</span>
      </div>
      {trialBanner && (
        <div className="panel" style={{ marginTop: 18, borderColor: "var(--amber)" }}>
          <p style={{ margin: 0 }}>
            <strong>Your Pro trial ends {daysLeft <= 1 ? "within a day" : `in ${daysLeft} days`} ({trialUntil}).</strong>{" "}
            {above
              ? `This account has ${own.length} server${own.length > 1 ? "s" : ""} and ${ownPeers} peers; the free plan allows ${FREE_LIMITS.servers} server and ${FREE_LIMITS.peers} peers. Everything here stays, with its .conf files and QR codes, but adding a server or a peer after that date needs Pro.`
              : `After that date you keep what is here; adding more than ${FREE_LIMITS.servers} server or ${FREE_LIMITS.peers} peers needs Pro.`}
          </p>
          <form action="/api/stripe/checkout" method="post" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
            <button className="btn" type="submit">Keep Pro: 9 EUR/month</button>
            <span className="muted" style={{ fontSize: 14 }}>Card through Stripe, cancel any time from this dashboard.</span>
          </form>
        </div>
      )}
      {afterBanner && (
        <div className="panel" style={{ marginTop: 18, borderColor: "var(--amber)" }}>
          <p style={{ margin: 0 }}>
            <strong>Your Pro trial ended on {trialUntil}.</strong>{" "}
            {`This account has ${own.length} server${own.length > 1 ? "s" : ""} and ${ownPeers} peers; the free plan allows ${FREE_LIMITS.servers} server and ${FREE_LIMITS.peers} peers. Everything here stays, with its .conf files and QR codes. Adding a server or a peer needs Pro.`}
          </p>
          {!user.stripeCustomerId && (
            <form action="/api/stripe/checkout" method="post" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
              <input type="hidden" name="from" value="after-trial" />
              <input type="hidden" name="nocard" value="1" />
              <button className="btn" type="submit">Try Pro 7 more days, no card</button>
              <span className="muted" style={{ fontSize: 14 }}>No card asked. It stops on its own after 7 days unless you add one.</span>
            </form>
          )}
          <form action="/api/stripe/checkout" method="post" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
            <input type="hidden" name="from" value="after-trial" />
            <button className={user.stripeCustomerId ? "btn" : "btn ghost"} type="submit">Get Pro: 9 EUR/month</button>
            <span className="muted" style={{ fontSize: 14 }}>Card through Stripe, cancel any time from this dashboard.</span>
          </form>
          <form action="/api/stripe/checkout" method="post" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
            <input type="hidden" name="plan" value="once" />
            <select name="months" defaultValue="1" aria-label="Period" style={{ padding: "6px 8px" }}>
              <option value="1">1 month, 9 EUR</option>
              <option value="12">12 months, 79 EUR</option>
            </select>
            <button className="btn ghost sm" type="submit">Pay once, no subscription</button>
            <span className="muted" style={{ fontSize: 14 }}>Nothing renews, no card kept.</span>
          </form>
        </div>
      )}
      {welcome === "pro" && <p className="ok">Pro is active. Limits are lifted on this account.</p>}
      {servers.length === 0 && (
        <div className="panel" style={{ marginTop: 18 }}>
          <h2>Start here: which case are you in?</h2>
          <form action={createSample} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", margin: "4px 0 16px" }}>
            <button className="btn" type="submit">Just looking? Open a sample server</button>
            <span className="muted" style={{ fontSize: 14 }}>One click, nothing to type: a server with two devices, their .conf files and QR codes. Delete it when you add your own.</span>
          </form>
          <ol className="stack" style={{ paddingLeft: 20 }}>
            <li>
              <strong>WireGuard already runs on a server.</strong> <a href="#import">Paste its wg0.conf below</a>: keys and peer IPs stay as
              they are, and you can add the next device from here.
            </li>
            <li>
              <strong>You have a server (VPS, Raspberry Pi, home box) but no WireGuard yet.</strong> <a href="#new">Create it below</a> with its
              public hostname or IP; the next page gives the wg0.conf and the four commands that install it.
            </li>
            <li>
              <strong>No server yet.</strong> WireGuard needs a machine with a public IP that stays on. A small Linux VPS is enough for a
              household or a small team: WireGuard runs in the kernel and a single vCPU is usually
              enough for that traffic. Compare the current price, renewal terms and server specifications before choosing:{" "}
              <a className="btn sm" href="/out/vps?from=empty" rel="sponsored nofollow">See Contabo Cloud VPS 4</a>{" "}
              or check <a href="/out/vps?from=empty&p=hp" rel="sponsored nofollow">HostPapa VPS Lite</a> and{" "}
              <a href="/out/vps?from=empty&p=hg" rel="sponsored nofollow">Hostinger KVM 1</a>.{" "}
              <span className="muted">(affiliate links: VPNSmith may earn a commission, the price is the same for you). Then come back and
              create the server here with its IP. Step by step on Contabo: <a href="/wireguard-contabo?ref=dash-empty">tested WireGuard guide</a>.</span>
            </li>
          </ol>
        </div>
      )}
      {servers.length > 0 && (
        <div style={{ overflowX: "auto" }}>
        <table>
          <thead><tr><th>Name</th><th>Endpoint</th><th>Subnet</th><th>Peers</th><th></th></tr></thead>
          <tbody>
            {servers.map((s) => (
              <tr key={s.id}>
                <td><a href={`/dashboard/servers/${s.id}`}>{s.name}</a></td>
                <td>{s.endpoint}:{s.port}</td>
                <td>{s.subnet}</td>
                <td>{s._count.peers}</td>
                <td>
                  <form action={deleteServer}><input type="hidden" name="id" value={s.id} /><button className="btn danger sm" type="submit">Delete</button></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      )}
      <div className="panel" id="new" style={{ marginTop: 30 }}>
        <h2>New server</h2>
        {canAdd ? <ServerForm /> : <UpgradeNow from="limit-servers" noCard={!user.stripeCustomerId && own.length >= 1} text={`The free plan includes ${FREE_LIMITS.servers} server. Pro adds more servers and unlimited peers.`} />}
      </div>
      <div className="panel" id="import" style={{ marginTop: 18 }}>
        <h2>Already running WireGuard? Import your wg0.conf (PiVPN too) or wg-easy wg0.json</h2>
        {canAdd ? <ImportForm pro={pro || trial} /> : <p className="muted">Importing another server needs Pro (button above).</p>}
      </div>
      {trial && <p className="muted" style={{ marginTop: 20 }}>Pro trial until {trialUntil}: unlimited servers and peers, no card asked. After that date everything you added stays here with its files; adding more than {FREE_LIMITS.servers} server or {FREE_LIMITS.peers} peers needs <a href="/pricing">Pro, 9 EUR/month</a>.</p>}
      {!pro && !trial && <p className="muted" style={{ marginTop: 20 }}>Need more? <a href="/pricing">Pro: unlimited servers and peers for 9 EUR/month</a>.</p>}
      {user.stripeCustomerId && (
        <form action="/api/stripe/portal" method="post" style={{ marginTop: 20 }}>
          <button className="btn ghost sm" type="submit">Manage subscription (invoices, card, cancel)</button>
        </form>
      )}
    </>
  );
}
