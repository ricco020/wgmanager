import type { Metadata } from "next";
import { recordHit } from "@/lib/stats";
import { FREE_LIMITS, SITE, TRIAL_DAYS } from "@/lib/site";

export const dynamic = "force-dynamic";

// Version FR du guide /wireguard-contabo. Requetes : "installer wireguard sur un vps" (Google Suggest hl=fr) et
// "contabo wireguard vps" (Suggest gl=fr), loggees 14/12/2026. Memes commandes, meme test reel du 14/12/2026 sur un VPS Cloud
// Contabo (Ubuntu 24.04.5, noyau 6.8.0-149, wireguard-tools 1.0.20210914, iptables 1.8.10 nf_tables). Premier jet Le Chat, relu.

export const metadata: Metadata = {
  title: "Installer WireGuard sur un VPS Contabo (Ubuntu 24.04), testé sur un vrai VPS",
  description: "WireGuard sur un VPS Cloud Contabo en 7 commandes : wireguard-tools, clés, wg0.conf avec NAT sur eth0, forwarding IP, systemd. Chaque étape exécutée sur un vrai VPS Contabo le 14 décembre 2026.",
  alternates: {
    canonical: `${SITE}/fr/wireguard-contabo`,
    languages: { en: `${SITE}/wireguard-contabo`, fr: `${SITE}/fr/wireguard-contabo`, de: `${SITE}/de/wireguard-contabo`, es: `${SITE}/es/wireguard-contabo`, "x-default": `${SITE}/wireguard-contabo` },
  },
};

const faq: [string, string][] = [
  ["Ai-je besoin de l'add-on WireGuard 1-clic de Contabo ?", "Non. WireGuard est intégré au noyau 6.8 d'Ubuntu 24.04 sur un VPS Cloud Contabo, donc une installation manuelle ne demande que le paquet wireguard-tools. L'add-on est un confort : Contabo le décrit comme un script basé sur Docker avec Caddy, Let's Encrypt, WireGuard et WGDashboard, où le mot de passe défini pour le VPS est aussi celui de l'application."],
  ["Pourquoi le MTU du tunnel est-il de 1420 chez Contabo ?", "L'interface publique eth0 a un MTU de 1500 sur notre VPS Contabo, wg-quick retire la surcharge WireGuard et règle wg0 à 1420 tout seul. Laissez le MTU hors du wg0.conf, sauf si un réseau client (PPPoE, mobile) exige une valeur plus basse."],
  ["Quel port doit être ouvert ?", "Seulement le port UDP indiqué dans ListenPort, 51820 dans ce guide. Sur notre VPS, ni ufw ni la commande nft n'étaient installés, donc rien ne le bloquait. Si vous avez ajouté ufw vous-même, lancez ufw allow 51820/udp avant de monter le tunnel."],
];

const T = {
  kicker: "Exécuté sur un VPS Cloud Contabo, 14 décembre 2026",
  h1: "Installer WireGuard sur un VPS Contabo, étape par étape",
  intro: "Sept commandes sur Ubuntu 24.04, chacune exécutée sur un vrai VPS Cloud Contabo avant d'être écrite ici : noyau 6.8 avec WireGuard intégré, interface publique eth0, wg-quick qui choisit seul un MTU de 1420. Le test s'est terminé par un handshake et du trafic routé à travers le serveur avec NAT.",
  ctaTop: "Importer le wg0.conf et ajouter des appareils par QR code",
  aff: "Pas encore de VPS ? VPS Contabo pour WireGuard (lien affilié)",
  envH: "Ce que tournait le VPS de test",
  env: "Ubuntu 24.04.5 LTS, noyau 6.8.0-149-generic, wireguard-tools 1.0.20210914, iptables 1.8.10 avec le backend nf_tables, interface publique eth0 en MTU 1500 avec un /64 IPv6 configuré. Si ip -br link affiche un autre nom qu'eth0 sur votre VPS, remplacez-le à l'étape 3.",
  s1: "Le module noyau est déjà présent, aucune compilation DKMS :",
  s3: "Le tunnel utilise 10.8.0.0/24. PostUp laisse sortir le trafic du tunnel par eth0 avec NAT, PostDown retire les règles :",
  s6: "Générez la paire du client de la même façon (wg genkey | tee client.key | wg pubkey > client.pub), mettez sa clé publique dans le [Peer] du serveur, puis :",
  s7: "Dans notre test, le handshake est apparu 2 secondes après le démarrage du client, 2 pings sur 2 ont atteint 10.8.0.1, et 2 sur 2 ont atteint un hôte derrière le serveur via la règle MASQUERADE. Aucune ligne de handshake signifie que le paquet n'est jamais arrivé : vérifiez l'IP de l'Endpoint, le port UDP et les deux clés publiques, que ",
  s7b: "le vérificateur de configuration",
  s7c: " compare pour vous sans compte.",
  afterH: "Après le premier appareil",
  after: `Chaque nouveau téléphone ou ordinateur demande une nouvelle paire de clés, un /32 libre dans 10.8.0.0/24, un bloc [Peer] sur le serveur et un .conf ou un QR code sur l'appareil. WireGuard Manager (interface en anglais) s'en charge : importez ce wg0.conf, il attribue l'IP suivante, génère les clés (stockées chiffrées) et donne à chaque appareil son fichier et son QR code. Rien n'est installé sur le VPS. Gratuit pour ${FREE_LIMITS.servers} serveur et ${FREE_LIMITS.peers} pairs, chaque compte démarre avec ${TRIAL_DAYS} jours de Pro, sans carte.`,
  note: "Test réalisé le 14 décembre 2026 : serveur, client et un hôte amont dans trois espaces de noms réseau sur le noyau du VPS Contabo, le client n'était donc pas un appareil distant. Détails de l'add-on tirés de l'article d'aide Contabo sur WireGuard et WGDashboard, lu le même jour. Le lien Contabo est un lien affilié : un achat par ce lien peut nous verser une commission, sans surcoût pour vous.",
};

const C = ({ children }: { children: string }) => (
  <pre style={{ overflowX: "auto", background: "rgba(0,0,0,0.35)", padding: "12px 14px", borderRadius: 8, fontSize: 14, margin: "8px 0 14px" }}><code>{children}</code></pre>
);

export default async function WireguardContaboFrPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  await recordHit("/fr/wireguard-contabo", ref);
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "fr", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "HowTo", inLanguage: "fr", name: "Installer un serveur WireGuard sur un VPS Contabo (Ubuntu 24.04)", step: ["Installer wireguard-tools", "Générer les clés du serveur", "Écrire /etc/wireguard/wg0.conf", "Activer le forwarding IP", "Démarrer wg-quick@wg0", "Ajouter un client", "Vérifier le handshake"].map((name, i) => ({ "@type": "HowToStep", position: i + 1, name })) },
  ];
  return (
    <div lang="fr">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section style={{ padding: "48px 0 20px" }}>
        <div className="fade" style={{ color: "var(--amber)", textTransform: "uppercase", letterSpacing: "0.14em", fontSize: 12, marginBottom: 14 }}>{T.kicker}</div>
        <h1 className="fade d1">{T.h1}</h1>
        <p className="fade d2 muted" style={{ maxWidth: "64ch", fontSize: "1.05rem" }}>{T.intro}</p>
        <p className="fade d3" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn sm" href="/signup?ref=guide-contabo-fr-top">{T.ctaTop}</a>
          <a href="/out/vps?from=guide-contabo-fr" rel="sponsored nofollow">{T.aff}</a>
        </p>
        <p className="muted" style={{ fontSize: 14 }}><a href="/wireguard-contabo" hrefLang="en">English version</a> · <a href="/de/wireguard-contabo" hrefLang="de">Deutsche Version</a> · <a href="/es/wireguard-contabo" hrefLang="es">Versión en español</a></p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>{T.envH}</h2>
        <p className="muted">{T.env}</p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>1. Installer les outils</h2>
        <p className="muted">{T.s1}</p>
        <C>{"sudo apt update\nsudo apt install -y wireguard-tools iptables"}</C>
        <h2>2. Générer les clés du serveur</h2>
        <C>{"sudo -i\ncd /etc/wireguard\numask 077\nwg genkey | tee server.key | wg pubkey > server.pub"}</C>
        <h2>3. Écrire /etc/wireguard/wg0.conf</h2>
        <p className="muted">{T.s3}</p>
        <C>{"[Interface]\nAddress = 10.8.0.1/24\nListenPort = 51820\nPrivateKey = <contenu de server.key>\nPostUp = iptables -A FORWARD -i wg0 -j ACCEPT; iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE\nPostDown = iptables -D FORWARD -i wg0 -j ACCEPT; iptables -t nat -D POSTROUTING -o eth0 -j MASQUERADE\n\n[Peer]\nPublicKey = <clé publique du client>\nAllowedIPs = 10.8.0.2/32"}</C>
        <h2>4. Activer le forwarding IP, de façon permanente</h2>
        <C>{"echo 'net.ipv4.ip_forward=1' > /etc/sysctl.d/99-wireguard.conf\nsysctl --system | grep ip_forward"}</C>
        <h2>5. Démarrer maintenant et à chaque boot</h2>
        <C>{"systemctl enable --now wg-quick@wg0\nip link show wg0   # affiche mtu 1420"}</C>
        <h2>6. Le fichier du client</h2>
        <p className="muted">{T.s6}</p>
        <C>{"[Interface]\nAddress = 10.8.0.2/32\nPrivateKey = <contenu de client.key>\nDNS = 1.1.1.1\n\n[Peer]\nPublicKey = <contenu de server.pub>\nEndpoint = <IPv4 du VPS>:51820\nAllowedIPs = 0.0.0.0/0\nPersistentKeepalive = 25"}</C>
        <h2>7. Vérifier que ça marche vraiment</h2>
        <C>{"wg show wg0            # 'latest handshake: N seconds ago' et compteurs de transfert qui bougent\nping -c2 10.8.0.1      # depuis le client"}</C>
        <p className="muted">{T.s7}<a href="/check?ref=guide-contabo-fr">{T.s7b}</a>{T.s7c}</p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>{T.afterH}</h2>
        <p className="muted">{T.after}</p>
        <p style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn" href="/signup?ref=guide-contabo-fr">Importer wg0.conf, gratuit</a>
          <a href="/pricing?ref=guide-contabo-fr">Offres Pro</a>
          <a href="/qr?ref=guide-contabo-fr">QR code depuis un .conf</a>
          <a href="/wgdashboard?ref=guide-contabo-fr">Add-on 1-clic choisi ? Connexion WGDashboard</a>
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 40 }}>
        <h2>Réponses rapides</h2>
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
