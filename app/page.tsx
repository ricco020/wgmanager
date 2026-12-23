import type { Metadata } from "next";
import { FREE_LIMITS, PRO_FOR_SALE, PRO_PRICE_EUR, SITE, TRIAL_DAYS } from "@/lib/site";
import { recordHit } from "@/lib/stats";
import { JsonLd, productLd } from "@/lib/jsonld";
import { ContaboBfLine } from "@/lib/offers";

// ?ref= variants of / (vpnsmith boxes) must fold into one URL.
export const metadata: Metadata = { alternates: { canonical: `${SITE}/` } };

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  await recordHit("/", ref);
  return (
    <>
      <JsonLd data={productLd("Hosted WireGuard configuration manager: servers and peers in one dashboard, automatic IP allocation, keys stored encrypted, .conf downloads and QR codes, import of an existing wg0.conf.")} />
      <section className="hero">
        <div>
          <div className="kicker fade">Hosted WireGuard configuration manager</div>
          <h1 className="fade d1">Every server, every peer, one dashboard.</h1>
          <p className="lead fade d2">
            Stop juggling wg0.conf files by hand: add your servers and devices once, then download each config or scan its QR code.
            Addresses are allocated for you and keys are stored encrypted.
          </p>
          <p className="fade d3">
            <a className="btn" href="/signup">Start free: {FREE_LIMITS.servers} server, {FREE_LIMITS.peers} peers</a>
            {" "}
            <a className="btn ghost" href="/pricing">Compare plans</a>
          </p>
          <p className="muted fade d3">No card. Every new account has Pro limits lifted for {TRIAL_DAYS} days, so a server of any size can be imported.{PRO_FOR_SALE && ` Pro: unlimited servers and peers, ${PRO_PRICE_EUR} EUR/month, cancel anytime.`} Only need the config files once? <a href="https://www.vpnsmith.com/en/tools/wireguard-config-generator?ref=wgm-home">the generator is free</a>, or take the <a href="https://packs.vpnsmith.com/wireguard-config-pack?src=wgm-home-hero" target="_blank" rel="noopener">WireGuard config pack</a>: 7 commented templates (server, client, split tunnel, site to site, Linux kill switch), 4.90 EUR, one payment.<img src="https://packs.vpnsmith.com/px?pack=wireguard-config-pack&src=wgm-home-hero" alt="" width={1} height={1} style={{ display: "none" }} /></p>
          <p className="muted fade d3">
            Coming from WGDashboard? <a href="/wgdashboard?ref=home">Its default login, password reset and how it compares</a>. From wg-easy? <a href="/wg-easy?ref=home">Reset its password in v15 and v14</a>.{" "}
            Installing it by hand on Contabo? <a href="/wireguard-contabo?ref=home">The 7 commands, run on a Contabo VPS</a>.{" "}
            No server yet? WireGuard needs a Linux VPS with a public IP:{" "}
            <a href="/out/vps?from=home-top" rel="sponsored nofollow">Contabo Cloud VPS 4</a>,{" "}
            <a href="/out/vps?from=home-top&p=hp" rel="sponsored nofollow">HostPapa VPS Lite, 2.95 USD/month on 3 years</a>, or{" "}
            <a href="/out/vps?from=home-top&p=hg" rel="sponsored nofollow">Hostinger KVM 1 with 4 GB RAM for Docker too</a>{" "}
            (affiliate links, details below). <ContaboBfLine from="home-top" />
          </p>
        </div>
        <figure className="fade d2" style={{ margin: 0 }}>
          <img
            src="/dashboard-demo.webp"
            width={1005}
            height={876}
            alt="WireGuard Manager server page: endpoint vpn.example.com:51820, server address 10.8.0.1/24, download buttons for wg0.conf and a zip of peer files, then two peers, Laptop 10.8.0.2 and iPhone 10.8.0.3, each with its public key, Download .conf, Rotate keys, Delete and a QR code"
            style={{ width: "100%", height: "auto", display: "block", border: "1px solid #2B3540", borderRadius: 12 }}
          />
          <figcaption className="muted" style={{ fontSize: 13, marginTop: 8 }}>
            Real screenshot of a demo server (vpn.example.com, demo account deleted afterwards): addresses allocated in order, one QR code per device.
          </figcaption>
        </figure>
      </section>

      <section className="grid3">
        <div className="panel">
          <h3>No more IP collisions</h3>
          <p className="muted">Each server owns a subnet. New peers get the next free address automatically, and the server config is regenerated with every peer listed.</p>
        </div>
        <div className="panel">
          <h3>QR code for phones</h3>
          <p className="muted">Scan from the WireGuard app on iOS or Android. No file transfer, no typing keys on a phone keyboard.</p>
        </div>
        <div className="panel">
          <h3>Rotate, revoke, re-issue</h3>
          <p className="muted">Lost a laptop? Delete the peer, download the server config again, reload the interface. Done in under a minute.</p>
        </div>
      </section>

      <section className="panel" style={{ marginBottom: 40 }}>
        <h2>How it works</h2>
        <ol>
          <li>Create a server: a name, its public hostname or IP, the UDP port (51820 by default) and a tunnel subnet.</li>
          <li>Add peers: laptop, phone, office router. Choose full tunnel or split tunnel per peer.</li>
          <li>Download <code>wg0.conf</code> for the server and one <code>.conf</code> (or QR code) per peer.</li>
          <li>On the server: <code>wg-quick up wg0</code>. On each device: import the file or scan the code.</li>
          <li>Already running WireGuard? Paste your existing <code>wg0.conf</code>: keys and peers are imported as they are, nothing changes on the devices. Running wg-easy v14 and not ready for the v15 migration? Paste its <code>wg0.json</code> instead: it holds each client&apos;s private key, so every device&apos;s .conf and QR code are ready at once. Not sure the file is clean? Run it through the free <a href="/check">config checker</a> first.</li>
        </ol>
        <p className="muted">
          Need a server first? WireGuard needs a machine with a public IP that stays on; a small Linux VPS is enough for a household
          or a small team. Our first pick:{" "}
          <a href="/out/vps?from=home" rel="sponsored nofollow">Contabo Cloud VPS 4 with WireGuard preinstalled</a> (current price on the Contabo order page),{" "}
          <a href="/out/vps?from=home&p=hp" rel="sponsored nofollow">HostPapa VPS Lite</a> (1 core, 1 GB RAM, 25 GB NVMe,
          2.95 USD/month on the 3-year term on 2 December 2026, 30-day money-back),{" "}
          <a href="/out/vps?from=home&p=hg" rel="sponsored nofollow">Hostinger KVM 1</a> if you also run Docker (1 vCPU, 4 GB RAM,
          50 GB NVMe, 6.49 USD/month paid for 24 months on 18 November 2026, renewing at 11.99){" "}
          (affiliate links: VPNSmith may earn a commission, the price is the same for you). To compare the usual options, the free
          {" "}<a href="https://www.vpnsmith.com/en/tools/self-hosted-vpn-cost-calculator" rel="noopener">self-hosted VPN cost calculator</a>
          {" "}on VPNSmith lists them.
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 40 }}>
        <h2>What we store, and what we do not</h2>
        <p className="muted">
          Private keys and preshared keys are encrypted at rest with AES-256-GCM and only decrypted to render your config files.
          We never see your tunnel traffic: this service generates text files, it is not a VPN provider and nothing goes through our servers.
          You can delete a server or your account at any time, which erases all its keys.
        </p>
      </section>
    </>
  );
}
