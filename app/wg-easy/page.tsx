import type { Metadata } from "next";
import { recordHit } from "@/lib/stats";
import { FREE_LIMITS, PRO_PRICE_EUR, SITE, TRIAL_DAYS } from "@/lib/site";

export const dynamic = "force-dynamic";

// Page built on Google Suggest queries read on 23/12/2026 ("wg-easy reset password", "wg-easy port", "wg-easy alternative",
// "wg-easy environment variables"). Facts read on 23/12/2026 in the wg-easy repository (latest release v15.5.0, 24/10/2026):
// docs/content/guides/cli.md (cli db:admin:reset), guides/setup.md (setup wizard, 12 characters), advanced/config/optional-config.md
// (PORT 51821, HOST, INSECURE), advanced/config/unattended-setup.md (INIT_*), guides/2fa.md; tag v14: README.md and
// How_to_generate_an_bcrypt_hash.md (PASSWORD_HASH, wgpw).

export const metadata: Metadata = {
  title: "wg-easy reset password, default port and login (v15 and v14)",
  description: "wg-easy v15 has no default password: reset it with cli db:admin:reset. Web UI on TCP 51821, WireGuard on UDP 51820. v14 PASSWORD_HASH explained, checked in the source.",
  alternates: { canonical: `${SITE}/wg-easy` },
};

const faq = [
  ["What is the wg-easy default password?", "There is none in v15. The first visit to the web UI opens a setup wizard where you choose the admin username and a password of at least 12 characters. Only the unattended setup (INIT_USERNAME and INIT_PASSWORD) skips it."],
  ["How do I reset the wg-easy admin password?", "In v15, from the folder of your compose file: docker compose exec -it wg-easy cli db:admin:reset. It asks for the new password, or takes it with --password. In v14, put a new bcrypt hash in PASSWORD_HASH and recreate the container."],
  ["Which port does wg-easy use?", "TCP 51821 for the web UI (PORT variable) and UDP 51820 for WireGuard itself. Only 51820/udp needs to be reachable by clients."],
];

export default async function WgEasyPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  await recordHit("/wg-easy", ref);
  const ld = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section style={{ padding: "48px 0 20px" }}>
        <div className="fade" style={{ color: "var(--amber)", textTransform: "uppercase", letterSpacing: "0.14em", fontSize: 12, marginBottom: 14 }}>wg-easy, checked in the v15.5.0 docs</div>
        <h1 className="fade d1">wg-easy password reset: one command in v15</h1>
        <p className="fade d2 muted" style={{ maxWidth: "64ch", fontSize: "1.05rem" }}>
          Locked out of wg-easy v15? Run <code>docker compose exec -it wg-easy cli db:admin:reset</code> from the folder of your compose
          file and type a new password. There is no default password to try: v15 asks you to create the admin account on first visit.
        </p>
        <p className="fade d3" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn sm" href="/signup?ref=wge-top">Several servers? Manage them in one account</a>
          <a href="#v14">Still on v14?</a>
        </p>
      </section>

      <section className="panel" id="reset" style={{ marginBottom: 24 }}>
        <h2>Reset the admin password (v15)</h2>
        <ol className="stack" style={{ paddingLeft: 20 }}>
          <li>Open a shell on the server and go to the folder that holds the wg-easy <code>docker-compose.yml</code> (the official guide uses <code>/etc/docker/containers/wg-easy</code>).</li>
          <li>Run <code>docker compose exec -it wg-easy cli db:admin:reset</code> and enter the new password when asked.</li>
          <li>Or pass it in one line: <code>docker compose exec -it wg-easy cli db:admin:reset --password &apos;NewLongPassword&apos;</code>. Quote it if it holds special characters, and clear your shell history afterwards.</li>
          <li>Log in again on the web UI. If two-factor authentication was on, the wg-easy guide only describes turning it off from the account page, with the current password.</li>
        </ol>
        <p className="muted">
          Started with <code>docker run</code> instead of compose? Run the same <code>cli db:admin:reset</code> inside a one-off
          container that mounts your data folder: <code>docker run --rm -it -v ~/.wg-easy:/etc/wireguard ghcr.io/wg-easy/wg-easy:15 cli db:admin:reset</code>.
        </p>
      </section>

      <section className="panel" id="v14" style={{ marginBottom: 24 }}>
        <h2>wg-easy v14: the password is an environment variable</h2>
        <p className="muted">
          Version 14 has no admin account: the login is the bcrypt hash in <code>PASSWORD_HASH</code>. To change or recover it, generate a
          new hash, for example with <code>docker run --rm ghcr.io/wg-easy/wg-easy:14 wgpw &apos;YOUR_PASSWORD&apos;</code>, put it in
          <code> PASSWORD_HASH</code> and recreate the container. In a compose file every <code>$</code> of the hash must be doubled
          (<code>$$</code>), otherwise compose eats it and the login fails. Moving to v15 replaces this variable with the setup wizard.
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>Ports and the variables people look for</h2>
        <ul className="stack" style={{ paddingLeft: 20 }}>
          <li><code>PORT</code>: web UI, TCP <strong>51821</strong> by default. Keep it closed to the internet when you can and reach it through the tunnel or <code>ssh -L 51821:127.0.0.1:51821 user@server</code>.</li>
          <li>UDP <strong>51820</strong>: the WireGuard port clients connect to (<code>INIT_PORT</code> at unattended setup, then the admin panel).</li>
          <li><code>HOST</code>: address the web UI binds to, <code>0.0.0.0</code> by default.</li>
          <li><code>INSECURE</code>: <code>false</code> by default, so the session cookie needs HTTPS. Over plain HTTP the login does not hold: set <code>INSECURE=true</code> or, better, put a reverse proxy with HTTPS in front.</li>
          <li><code>INIT_ENABLED</code>, <code>INIT_USERNAME</code>, <code>INIT_PASSWORD</code>: create the admin without the wizard. They are read only on the first start, while the database is empty: editing <code>INIT_PASSWORD</code> on an existing install changes nothing, which is why a password that matches the compose file can still be refused. Use <code>cli db:admin:reset</code> instead. The docs ask you to remove these variables once setup is done.</li>
        </ul>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>wg-easy or a hosted manager?</h2>
        <p className="muted">
          wg-easy is free, open source and runs on the WireGuard server: one container, one web UI and one login per server, with live
          client status. {" "}
          <strong>WireGuard Manager</strong> is the alternative when you run several servers: nothing is installed on them. You import each
          wg0.conf (or create a server), it allocates peer IPs, generates keys stored encrypted, and gives each device its .conf and QR
          code, all servers in one account and no web port to expose. It does not show live handshakes. Free for {FREE_LIMITS.servers} server
          and {FREE_LIMITS.peers} peers, Pro {PRO_PRICE_EUR} EUR/month, every new account starts with {TRIAL_DAYS} days of Pro, no card.
        </p>
        <p style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn" href="/signup?ref=wge-page">Import a wg0.conf, free</a>
          <a href="/check?ref=wge-page">Or check a config first, no account</a>
          <a href="/wgdashboard?ref=wge-page">Using WGDashboard instead?</a>
        </p>
        <p className="muted" style={{ margin: "14px 0 0" }}>
          Dropping the panel for plain wg-quick files? The <a href="https://packs.vpnsmith.com/wireguard-config-pack?src=wgm-wge" target="_blank" rel="noopener">WireGuard config pack</a> has
          7 commented files (server, client, split tunnel, site to site, Linux kill switch) with a placeholder for each key: 4.90 EUR, one payment, no account.
          <img src="https://packs.vpnsmith.com/px?pack=wireguard-config-pack&src=wgm-wge" alt="" width={1} height={1} style={{ display: "none" }} />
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
        <p className="muted" style={{ fontSize: 14 }}>Source: wg-easy repository (github.com/wg-easy/wg-easy), docs guides/cli.md, guides/setup.md, advanced/config/optional-config.md and unattended-setup.md (release v15.5.0), README and How_to_generate_an_bcrypt_hash.md of tag v14, read on 23 December 2026. wg-easy is an independent project, not affiliated with WireGuard Manager.</p>
      </section>
    </>
  );
}
