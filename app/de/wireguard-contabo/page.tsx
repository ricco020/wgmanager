import type { Metadata } from "next";
import { recordHit } from "@/lib/stats";
import { FREE_LIMITS, SITE, TRIAL_DAYS } from "@/lib/site";

export const dynamic = "force-dynamic";

// Version DE du guide /wireguard-contabo. Requetes : "wireguard auf vps einrichten" (Google Suggest hl=de) et
// "contabo wireguard vps" (Suggest gl=de), loggees 14/12/2026. Memes commandes, meme test reel du 14/12/2026 sur un VPS Cloud
// Contabo (Ubuntu 24.04.5, noyau 6.8.0-149, wireguard-tools 1.0.20210914, iptables 1.8.10 nf_tables). Premier jet Le Chat, relu.

export const metadata: Metadata = {
  title: "WireGuard auf einem Contabo VPS einrichten (Ubuntu 24.04), auf einem echten VPS getestet",
  description: "WireGuard auf einem Contabo Cloud VPS in 7 Befehlen: wireguard-tools, Schlüssel, wg0.conf mit NAT auf eth0, IP-Forwarding, systemd. Jeder Schritt am 14. Dezember 2026 auf einem echten Contabo VPS ausgeführt.",
  alternates: {
    canonical: `${SITE}/de/wireguard-contabo`,
    languages: { en: `${SITE}/wireguard-contabo`, fr: `${SITE}/fr/wireguard-contabo`, de: `${SITE}/de/wireguard-contabo`, es: `${SITE}/es/wireguard-contabo`, "x-default": `${SITE}/wireguard-contabo` },
  },
};

const faq: [string, string][] = [
  ["Brauche ich das 1-Klick-WireGuard-Add-on von Contabo?", "Nein. WireGuard ist im Kernel 6.8 von Ubuntu 24.04 auf einem Contabo Cloud VPS enthalten, eine manuelle Installation braucht daher nur das Paket wireguard-tools. Das Add-on ist eine Komfortlösung: Contabo beschreibt es als Docker-basiertes Skript mit Caddy, Let's Encrypt, WireGuard und WGDashboard, bei dem das für den VPS gesetzte Passwort auch das Passwort der Anwendung ist."],
  ["Warum ist die Tunnel-MTU bei Contabo 1420?", "Die öffentliche Schnittstelle eth0 hat auf unserem Contabo VPS eine MTU von 1500, wg-quick zieht den WireGuard-Overhead ab und setzt wg0 selbst auf 1420. Lassen Sie MTU aus der wg0.conf weg, außer ein Client-Netz (PPPoE, Mobilfunk) braucht einen niedrigeren Wert."],
  ["Welcher Port muss offen sein?", "Nur der UDP-Port aus ListenPort, in dieser Anleitung 51820. Auf unserem VPS waren weder ufw noch der Befehl nft installiert, also blockierte nichts. Haben Sie ufw selbst eingerichtet, führen Sie ufw allow 51820/udp aus, bevor Sie den Tunnel starten."],
];

const T = {
  kicker: "Ausgeführt auf einem Contabo Cloud VPS, 14. Dezember 2026",
  h1: "WireGuard auf einem Contabo VPS einrichten, Schritt für Schritt",
  intro: "Sieben Befehle auf Ubuntu 24.04, jeder auf einem echten Contabo Cloud VPS ausgeführt, bevor er hier stand: Kernel 6.8 mit integriertem WireGuard, öffentliche Schnittstelle eth0, wg-quick wählt selbst eine MTU von 1420. Der Test endete mit einem Handshake und Datenverkehr, der per NAT über den Server lief.",
  ctaTop: "wg0.conf importieren und Geräte per QR-Code hinzufügen",
  aff: "Noch kein VPS? Contabo VPS für WireGuard (Affiliate-Link)",
  envH: "Was auf dem Test-VPS lief",
  env: "Ubuntu 24.04.5 LTS, Kernel 6.8.0-149-generic, wireguard-tools 1.0.20210914, iptables 1.8.10 mit nf_tables-Backend, öffentliche Schnittstelle eth0 mit MTU 1500 und konfiguriertem IPv6 /64. Zeigt ip -br link auf Ihrem VPS einen anderen Namen als eth0, ersetzen Sie ihn in Schritt 3.",
  s1: "Das Kernelmodul ist schon vorhanden, kein DKMS-Build:",
  s3: "Der Tunnel nutzt 10.8.0.0/24. PostUp lässt den Tunnelverkehr per NAT über eth0 hinaus, PostDown entfernt die Regeln:",
  s6: "Erzeugen Sie das Schlüsselpaar des Clients genauso (wg genkey | tee client.key | wg pubkey > client.pub), tragen Sie den öffentlichen Schlüssel im [Peer] des Servers ein, dann:",
  s7: "In unserem Test kam der Handshake 2 Sekunden nach dem Start des Clients, 2 von 2 Pings erreichten 10.8.0.1 und 2 von 2 einen Host hinter dem Server über die MASQUERADE-Regel. Gar keine Handshake-Zeile heißt, dass das Paket nie ankam: Prüfen Sie Endpoint-IP, UDP-Port und die beiden öffentlichen Schlüssel, die ",
  s7b: "der Konfigurationsprüfer",
  s7c: " ohne Konto für Sie vergleicht.",
  afterH: "Nach dem ersten Gerät",
  after: `Jedes neue Handy oder Notebook braucht ein neues Schlüsselpaar, ein freies /32 in 10.8.0.0/24, einen [Peer]-Block auf dem Server und eine .conf oder einen QR-Code auf dem Gerät. WireGuard Manager (Oberfläche auf Englisch) übernimmt das: wg0.conf importieren, er vergibt die nächste IP, erzeugt die Schlüssel (verschlüsselt gespeichert) und liefert jedem Gerät seine Datei und seinen QR-Code. Auf dem VPS wird nichts installiert. Kostenlos für ${FREE_LIMITS.servers} Server und ${FREE_LIMITS.peers} Peers, jedes Konto startet mit ${TRIAL_DAYS} Tagen Pro, ohne Karte.`,
  note: "Test vom 14. Dezember 2026: Server, Client und ein Upstream-Host in drei Netzwerk-Namespaces auf dem Kernel des Contabo VPS, der Client war also kein entferntes Gerät. Angaben zum Add-on aus dem Contabo-Hilfeartikel zu WireGuard und WGDashboard, am selben Tag gelesen. Der Contabo-Link ist ein Affiliate-Link: Ein Kauf darüber kann uns eine Provision einbringen, ohne Mehrkosten für Sie.",
};

const C = ({ children }: { children: string }) => (
  <pre style={{ overflowX: "auto", background: "rgba(0,0,0,0.35)", padding: "12px 14px", borderRadius: 8, fontSize: 14, margin: "8px 0 14px" }}><code>{children}</code></pre>
);

export default async function WireguardContaboDePage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  await recordHit("/de/wireguard-contabo", ref);
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "de", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "HowTo", inLanguage: "de", name: "WireGuard-Server auf einem Contabo VPS einrichten (Ubuntu 24.04)", step: ["wireguard-tools installieren", "Server-Schlüssel erzeugen", "/etc/wireguard/wg0.conf schreiben", "IP-Forwarding aktivieren", "wg-quick@wg0 starten", "Client hinzufügen", "Handshake prüfen"].map((name, i) => ({ "@type": "HowToStep", position: i + 1, name })) },
  ];
  return (
    <div lang="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section style={{ padding: "48px 0 20px" }}>
        <div className="fade" style={{ color: "var(--amber)", textTransform: "uppercase", letterSpacing: "0.14em", fontSize: 12, marginBottom: 14 }}>{T.kicker}</div>
        <h1 className="fade d1">{T.h1}</h1>
        <p className="fade d2 muted" style={{ maxWidth: "64ch", fontSize: "1.05rem" }}>{T.intro}</p>
        <p className="fade d3" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn sm" href="/signup?ref=guide-contabo-de-top">{T.ctaTop}</a>
          <a href="/out/vps?from=guide-contabo-de" rel="sponsored nofollow">{T.aff}</a>
        </p>
        <p className="muted" style={{ fontSize: 14 }}><a href="/wireguard-contabo" hrefLang="en">English version</a> · <a href="/fr/wireguard-contabo" hrefLang="fr">Version française</a> · <a href="/es/wireguard-contabo" hrefLang="es">Versión en español</a></p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>{T.envH}</h2>
        <p className="muted">{T.env}</p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>1. Werkzeuge installieren</h2>
        <p className="muted">{T.s1}</p>
        <C>{"sudo apt update\nsudo apt install -y wireguard-tools iptables"}</C>
        <h2>2. Server-Schlüssel erzeugen</h2>
        <C>{"sudo -i\ncd /etc/wireguard\numask 077\nwg genkey | tee server.key | wg pubkey > server.pub"}</C>
        <h2>3. /etc/wireguard/wg0.conf schreiben</h2>
        <p className="muted">{T.s3}</p>
        <C>{"[Interface]\nAddress = 10.8.0.1/24\nListenPort = 51820\nPrivateKey = <Inhalt von server.key>\nPostUp = iptables -A FORWARD -i wg0 -j ACCEPT; iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE\nPostDown = iptables -D FORWARD -i wg0 -j ACCEPT; iptables -t nat -D POSTROUTING -o eth0 -j MASQUERADE\n\n[Peer]\nPublicKey = <öffentlicher Schlüssel des Clients>\nAllowedIPs = 10.8.0.2/32"}</C>
        <h2>4. IP-Forwarding dauerhaft aktivieren</h2>
        <C>{"echo 'net.ipv4.ip_forward=1' > /etc/sysctl.d/99-wireguard.conf\nsysctl --system | grep ip_forward"}</C>
        <h2>5. Jetzt und bei jedem Boot starten</h2>
        <C>{"systemctl enable --now wg-quick@wg0\nip link show wg0   # zeigt mtu 1420"}</C>
        <h2>6. Die Client-Datei</h2>
        <p className="muted">{T.s6}</p>
        <C>{"[Interface]\nAddress = 10.8.0.2/32\nPrivateKey = <Inhalt von client.key>\nDNS = 1.1.1.1\n\n[Peer]\nPublicKey = <Inhalt von server.pub>\nEndpoint = <IPv4 des VPS>:51820\nAllowedIPs = 0.0.0.0/0\nPersistentKeepalive = 25"}</C>
        <h2>7. Prüfen, ob es wirklich läuft</h2>
        <C>{"wg show wg0            # 'latest handshake: N seconds ago' und Transferzähler steigen\nping -c2 10.8.0.1      # vom Client"}</C>
        <p className="muted">{T.s7}<a href="/check?ref=guide-contabo-de">{T.s7b}</a>{T.s7c}</p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>{T.afterH}</h2>
        <p className="muted">{T.after}</p>
        <p style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn" href="/signup?ref=guide-contabo-de">wg0.conf importieren, kostenlos</a>
          <a href="/pricing?ref=guide-contabo-de">Pro-Tarife</a>
          <a href="/qr?ref=guide-contabo-de">QR-Code aus einer .conf</a>
          <a href="/wgdashboard?ref=guide-contabo-de">1-Klick-Add-on gewählt? WGDashboard-Login</a>
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 40 }}>
        <h2>Kurze Antworten</h2>
        {faq.map(([q, a]) => (
          <div key={q} style={{ marginBottom: 14 }}>
            <h3 style={{ marginBottom: 4 }}>{q}</h3>
            <p className="muted" style={{ margin: 0 }}>{a}</p>
          </div>
        ))}
        <p className="muted" style={{ fontSize: 14 }}>{T.note}</p>
      </section>
    </div>
  );
}
