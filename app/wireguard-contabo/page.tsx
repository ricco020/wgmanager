import type { Metadata } from "next";
import { recordHit } from "@/lib/stats";
import { FREE_LIMITS, SITE, TRIAL_DAYS } from "@/lib/site";

export const dynamic = "force-dynamic";

// Query: "contabo wireguard setup" / "contabo wireguard server" (Google Suggest, logged 14/12/2026 in keyword-validation-log.csv).
// Every command below was run on 14/12/2026 on a Contabo Cloud VPS (AS51167 Contabo GmbH): Ubuntu 24.04.5 LTS, kernel
// 6.8.0-149-generic, wireguard-tools 1.0.20210914-1ubuntu4, iptables 1.8.10 (nf_tables). Test: server, client and upstream host in
// three network namespaces on that kernel, wg-quick up, handshake, ping 10.8.0.1 2/2, forward + MASQUERADE to the upstream host 2/2.
// 1-click add-on facts: help.contabo.com article 103000368955 read on 14/12/2026.

export const metadata: Metadata = {
  title: "Contabo WireGuard setup on Ubuntu 24.04, tested on a Contabo VPS",
  description: "WireGuard on a Contabo Cloud VPS in 7 commands: wireguard-tools, keys, wg0.conf with NAT on eth0, IP forwarding, systemd. Every step run on a real Contabo VPS on 14 December 2026.",
  alternates: {
    canonical: `${SITE}/wireguard-contabo`,
    languages: { en: `${SITE}/wireguard-contabo`, fr: `${SITE}/fr/wireguard-contabo`, de: `${SITE}/de/wireguard-contabo`, es: `${SITE}/es/wireguard-contabo`, "x-default": `${SITE}/wireguard-contabo` },
  },
};

const faq: [string, string][] = [
  ["Do I need the Contabo 1-click WireGuard add-on?", "No. WireGuard is built into the 6.8 kernel of Ubuntu 24.04 on a Contabo Cloud VPS, so a manual install only needs the wireguard-tools package. The add-on is a convenience: Contabo describes it as a Docker-based script with Caddy, Let's Encrypt, WireGuard and WGDashboard, where the password you set for the VPS is also the application password."],
  ["Why is the tunnel MTU 1420 on Contabo?", "The public interface eth0 has an MTU of 1500 on our Contabo VPS, and wg-quick subtracts the WireGuard overhead and sets wg0 to 1420 on its own. Leave MTU out of wg0.conf unless a client network (PPPoE, mobile) needs a lower value."],
  ["Which port must be open?", "Only the UDP port in ListenPort, 51820 in this guide. On our VPS neither ufw nor the nft command was installed, so nothing blocked it. If you added ufw yourself, run ufw allow 51820/udp before bringing the tunnel up."],
];

const C = ({ children }: { children: string }) => (
  <pre style={{ overflowX: "auto", background: "rgba(0,0,0,0.35)", padding: "12px 14px", borderRadius: 8, fontSize: 14, margin: "8px 0 14px" }}><code>{children}</code></pre>
);

export default async function WireguardContaboPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  await recordHit("/wireguard-contabo", ref);
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "HowTo", name: "Set up a WireGuard server on a Contabo VPS (Ubuntu 24.04)", step: ["Install wireguard-tools", "Generate the server keys", "Write /etc/wireguard/wg0.conf", "Enable IP forwarding", "Start wg-quick@wg0", "Add a client", "Check the handshake"].map((name, i) => ({ "@type": "HowToStep", position: i + 1, name })) },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section style={{ padding: "48px 0 20px" }}>
        <div className="fade" style={{ color: "var(--amber)", textTransform: "uppercase", letterSpacing: "0.14em", fontSize: 12, marginBottom: 14 }}>Run on a Contabo Cloud VPS, 14 December 2026</div>
        <h1 className="fade d1">WireGuard on a Contabo VPS, step by step</h1>
        <p className="fade d2 muted" style={{ maxWidth: "64ch", fontSize: "1.05rem" }}>
          Seven commands on Ubuntu 24.04, each one run on a real Contabo Cloud VPS before being written here: kernel 6.8 with WireGuard
          built in, public interface <code>eth0</code>, wg-quick picking MTU 1420 on its own. The test ended with a handshake and traffic
          routed through the server with NAT.
        </p>
        <p className="fade d3" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn sm" href="/signup?ref=guide-contabo-top">Import the wg0.conf and add devices with QR codes</a>
          <a href="/out/vps?from=guide-contabo" rel="sponsored nofollow">No VPS yet? Contabo WireGuard VPS (affiliate link)</a>
        </p>
        <p className="muted" style={{ fontSize: 14 }}><a href="/fr/wireguard-contabo" hrefLang="fr">Version française</a> · <a href="/de/wireguard-contabo" hrefLang="de">Deutsche Version</a> · <a href="/es/wireguard-contabo" hrefLang="es">Versión en español</a></p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>What the test VPS ran</h2>
        <p className="muted">
          Ubuntu 24.04.5 LTS, kernel 6.8.0-149-generic, <code>wireguard-tools</code> 1.0.20210914, <code>iptables</code> 1.8.10 with the
          nf_tables backend, public interface <code>eth0</code> at MTU 1500 with an IPv6 /64 configured. If <code>ip -br link</code> shows
          another name than eth0 on your VPS, replace it in step 3.
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>1. Install the tools</h2>
        <p className="muted">The kernel module is already there, no DKMS build:</p>
        <C>{"sudo apt update\nsudo apt install -y wireguard-tools iptables"}</C>
        <h2>2. Generate the server keys</h2>
        <C>{"sudo -i\ncd /etc/wireguard\numask 077\nwg genkey | tee server.key | wg pubkey > server.pub"}</C>
        <h2>3. Write /etc/wireguard/wg0.conf</h2>
        <p className="muted">The tunnel uses 10.8.0.0/24. PostUp lets tunnel traffic out through eth0 with NAT, PostDown removes the rules:</p>
        <C>{"[Interface]\nAddress = 10.8.0.1/24\nListenPort = 51820\nPrivateKey = <content of server.key>\nPostUp = iptables -A FORWARD -i wg0 -j ACCEPT; iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE\nPostDown = iptables -D FORWARD -i wg0 -j ACCEPT; iptables -t nat -D POSTROUTING -o eth0 -j MASQUERADE\n\n[Peer]\nPublicKey = <client public key>\nAllowedIPs = 10.8.0.2/32"}</C>
        <h2>4. Enable IP forwarding, permanently</h2>
        <C>{"echo 'net.ipv4.ip_forward=1' > /etc/sysctl.d/99-wireguard.conf\nsysctl --system | grep ip_forward"}</C>
        <h2>5. Start it now and at every boot</h2>
        <C>{"systemctl enable --now wg-quick@wg0\nip link show wg0   # shows mtu 1420"}</C>
        <h2>6. The client file</h2>
        <p className="muted">Generate the client pair the same way (<code>wg genkey | tee client.key | wg pubkey &gt; client.pub</code>), put its public key in the server [Peer], then:</p>
        <C>{"[Interface]\nAddress = 10.8.0.2/32\nPrivateKey = <content of client.key>\nDNS = 1.1.1.1\n\n[Peer]\nPublicKey = <content of server.pub>\nEndpoint = <VPS IPv4>:51820\nAllowedIPs = 0.0.0.0/0\nPersistentKeepalive = 25"}</C>
        <h2>7. Check it really works</h2>
        <C>{"wg show wg0            # 'latest handshake: N seconds ago' and transfer counters moving\nping -c2 10.8.0.1      # from the client"}</C>
        <p className="muted">
          In our run the handshake appeared 2 seconds after the client came up, 2 pings out of 2 reached 10.8.0.1, and 2 out of 2 reached a
          host behind the server through the MASQUERADE rule. No handshake line at all means the packet never arrived: check the Endpoint
          IP, the UDP port and the two public keys, which <a href="/check?ref=guide-contabo">the config checker</a> compares for you
          without an account.
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>After the first device</h2>
        <p className="muted">
          Every new phone or laptop means a new key pair, a free /32 in 10.8.0.0/24, a [Peer] block on the server and a .conf or QR code
          on the device. <strong>WireGuard Manager</strong> does that part: import this wg0.conf, it allocates the next IP, generates the keys
          (stored encrypted) and gives each device its file and QR code. Nothing is installed on the VPS. Free for {FREE_LIMITS.servers} server
          and {FREE_LIMITS.peers} peers, every account starts with {TRIAL_DAYS} days of Pro, no card.
        </p>
        <p style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn" href="/signup?ref=guide-contabo">Import wg0.conf, free</a>
          <a href="/pricing?ref=guide-contabo">Pro plans</a>
          <a href="/qr?ref=guide-contabo">QR code from a .conf</a>
          <a href="/wgdashboard?ref=guide-contabo">Chose the 1-click add-on? WGDashboard login</a>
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
        <p className="muted" style={{ fontSize: 14 }}>
          Test run on 14 December 2026: server, client and an upstream host in three network namespaces on the Contabo VPS kernel, so the
          client was not a remote device. Add-on details from Contabo&apos;s help article on WireGuard and WGDashboard, read the same day.
          The Contabo link is an affiliate link: a purchase through it may pay us a commission at no extra cost to you.
        </p>
      </section>
    </>
  );
}
