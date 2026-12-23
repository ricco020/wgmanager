import type { Metadata } from "next";
import { recordHit } from "@/lib/stats";
import { FREE_LIMITS, PRO_PRICE_EUR, SITE, TRIAL_DAYS } from "@/lib/site";

export const dynamic = "force-dynamic";

// Page built on real GSC queries (28 days to 07/12/2026): "wgdashboard" pos 1, "wgdashboard default login" pos 4,
// "wgdashboard reset password" pos 1, all landing on the home page. Facts read in WGDashboard source v4.3.4 on 08/12/2026:
// src/modules/DashboardConfig.py (defaults admin/admin, app_port 10086, missing keys re-created at start, bcrypt),
// docker/entrypoint.sh (/data/wg-dashboard.ini, env username / password / wgd_port).

export const metadata: Metadata = {
  title: "WGDashboard default login (admin/admin) and password reset",
  description: "WGDashboard ships with username admin and password admin on port 10086. How to reset a lost password in wg-dashboard.ini or with Docker variables, checked in the v4.3.4 source.",
  alternates: { canonical: `${SITE}/wgdashboard` },
};

const faq = [
  ["What is the WGDashboard default username and password?", "admin and admin. They are the defaults written to the [Account] section of wg-dashboard.ini on first start (WGDashboard v4.3.4). Change them at the first login."],
  ["Which port does WGDashboard use?", "10086 over HTTP by default (app_port in the [Server] section, or wgd_port in Docker). It is the web panel port, not the WireGuard UDP port."],
  ["How do I reset a forgotten WGDashboard password?", "Stop WGDashboard, delete the password line under [Account] in wg-dashboard.ini, start it again: the missing key is re-created with the default admin. Log in and set a new password."],
];

export default async function WgDashboardPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  await recordHit("/wgdashboard", ref);
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section style={{ padding: "48px 0 20px" }}>
        <div className="fade" style={{ color: "var(--amber)", textTransform: "uppercase", letterSpacing: "0.14em", fontSize: 12, marginBottom: 14 }}>WGDashboard, checked in the v4.3.4 source</div>
        <h1 className="fade d1">WGDashboard default login: admin / admin</h1>
        <p className="fade d2 muted" style={{ maxWidth: "64ch", fontSize: "1.05rem" }}>
          A fresh WGDashboard install answers on <code>http://&lt;server-ip&gt;:10086</code> with username <strong>admin</strong> and
          password <strong>admin</strong>. Change them at the first login: the panel can add and delete peers on the server.
        </p>
        <p className="fade d3" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn sm" href="/signup?ref=wgd-top">Several servers? Manage them without a panel on each</a>
          <a href="#reset">Lost the password?</a>
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>Where the login is stored</h2>
        <p className="muted">
          WGDashboard keeps its settings in <code>wg-dashboard.ini</code>. On a script install (<code>./wgd.sh install</code>) the file sits
          in the <code>src</code> folder next to <code>wgd.sh</code>, unless <code>CONFIGURATION_PATH</code> points elsewhere. In the
          Docker image it is <code>/data/wg-dashboard.ini</code>, on the <code>data</code> volume. The account lives in the
          <code> [Account]</code> section: <code>username</code> in clear, <code>password</code> as a bcrypt hash, never in clear.
        </p>
      </section>

      <section className="panel" id="reset" style={{ marginBottom: 24 }}>
        <h2>Reset a forgotten password</h2>
        <p className="muted">At start, WGDashboard re-creates every missing key with its default value. Removing the password line therefore brings back <code>admin</code>:</p>
        <ol className="stack" style={{ paddingLeft: 20 }}>
          <li>Stop the panel: <code>./wgd.sh stop</code> (script install) or <code>docker stop wgdashboard</code>.</li>
          <li>Back up <code>wg-dashboard.ini</code>, then delete the line that starts with <code>password =</code> under <code>[Account]</code>. Leave the rest as is.</li>
          <li>Start it again (<code>./wgd.sh start</code> or <code>docker start wgdashboard</code>) and log in with your username and <code>admin</code>.</li>
          <li>Set a new password right away in Settings. If two-factor was on and the phone is lost, also set <code>enable_totp = false</code> before step 3.</li>
        </ol>
        <p className="muted">
          With Docker you can instead pass <code>username</code> and <code>password</code> as environment variables: the entrypoint hashes
          the password with bcrypt and writes it to <code>/data/wg-dashboard.ini</code> when the container starts.
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>Change the port, or stop exposing it</h2>
        <p className="muted">
          The port is <code>app_port = 10086</code> under <code>[Server]</code> (<code>wgd_port</code> in Docker). The panel speaks plain
          HTTP, so a login typed on <code>:10086</code> from outside crosses the internet unencrypted. Either put it behind a reverse proxy
          with HTTPS, or close 10086 in the firewall and open the panel through the tunnel or an SSH forward
          (<code>ssh -L 10086:127.0.0.1:10086 user@server</code>).
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>WGDashboard or a hosted manager?</h2>
        <p className="muted">
          WGDashboard runs on the WireGuard server itself: free and open source, with live peer status, but one panel per server, a web
          port to secure and a login to keep safe. {" "}
          <strong>WireGuard Manager</strong> takes the other route: nothing runs on your servers. You import each wg0.conf (or create a
          server), it allocates peer IPs, generates keys stored encrypted, and gives each device its .conf and QR code, for several
          servers in one account. It does not show live handshakes. Free for {FREE_LIMITS.servers} server and {FREE_LIMITS.peers} peers,
          Pro {PRO_PRICE_EUR} EUR/month, every new account starts with {TRIAL_DAYS} days of Pro, no card.
        </p>
        <p style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn" href="/signup?ref=wgd-page">Import a wg0.conf, free</a>
          <a href="/check?ref=wgd-page">Or check a config first, no account</a>
          <a href="/wireguard-contabo?ref=wgd-page">Manual WireGuard install on Contabo, tested</a>
          <a href="/wg-easy?ref=wgd-page">Running wg-easy instead? Reset its password (v15 and v14)</a>
        </p>
        <p className="muted" style={{ margin: "14px 0 0" }}>
          Dropping the panel for plain wg-quick files? The <a href="https://packs.vpnsmith.com/wireguard-config-pack?src=wgm-wgd" target="_blank" rel="noopener">WireGuard config pack</a> has
          7 commented files (server, client, split tunnel, site to site, Linux kill switch) with a placeholder for each key: 4.90 EUR, one payment, no account.
          <img src="https://packs.vpnsmith.com/px?pack=wireguard-config-pack&src=wgm-wgd" alt="" width={1} height={1} style={{ display: "none" }} />
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 40 }}>
        <h2>Quick answers</h2>
        {faq.map(([q, a]) => (
          <div key={q} style={{ marginBottom: 14 }}>
            <h3 style={{ marginBottom: 4 }}>{q}</h3>
            <p className="muted" style={{ margin: 0 }}>{a}</p>
          </div>
        ))}
        <p className="muted" style={{ fontSize: 14 }}>Source: WGDashboard repository (donaldzou/WGDashboard), files src/modules/DashboardConfig.py and docker/entrypoint.sh, version v4.3.4, read on 8 December 2026. WGDashboard is an independent project, not affiliated with VPNSmith.</p>
      </section>
    </>
  );
}
