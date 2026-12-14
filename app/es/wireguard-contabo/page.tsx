import type { Metadata } from "next";
import { recordHit } from "@/lib/stats";
import { FREE_LIMITS, SITE, TRIAL_DAYS } from "@/lib/site";

export const dynamic = "force-dynamic";

// Version ES du guide /wireguard-contabo. Meme test reel du 14/12/2026 sur un VPS Cloud Contabo (Ubuntu 24.04.5,
// noyau 6.8.0-149, wireguard-tools 1.0.20210914, iptables 1.8.10 nf_tables). Texte redige directement, relu.

export const metadata: Metadata = {
  title: "Instalar WireGuard en un VPS de Contabo (Ubuntu 24.04), probado en un VPS real",
  description: "WireGuard en un VPS Cloud de Contabo en 7 comandos: wireguard-tools, claves, wg0.conf con NAT en eth0, reenvío de IP, systemd. Cada paso ejecutado el 14 de diciembre de 2026 en un VPS real de Contabo.",
  alternates: {
    canonical: `${SITE}/es/wireguard-contabo`,
    languages: { en: `${SITE}/wireguard-contabo`, fr: `${SITE}/fr/wireguard-contabo`, de: `${SITE}/de/wireguard-contabo`, es: `${SITE}/es/wireguard-contabo`, "x-default": `${SITE}/wireguard-contabo` },
  },
};

const faq: [string, string][] = [
  ["¿Necesito el complemento WireGuard de 1 clic de Contabo?", "No. WireGuard viene en el kernel 6.8 de Ubuntu 24.04 en un VPS Cloud de Contabo, así que una instalación manual solo necesita el paquete wireguard-tools. El complemento es una comodidad: Contabo lo describe como un script basado en Docker con Caddy, Let's Encrypt, WireGuard y WGDashboard, donde la contraseña definida para el VPS es también la de la aplicación."],
  ["¿Por qué la MTU del túnel es 1420 en Contabo?", "La interfaz pública eth0 de nuestro VPS de Contabo tiene una MTU de 1500, wg-quick resta la sobrecarga de WireGuard y fija wg0 en 1420 por sí solo. Omita MTU en wg0.conf salvo que la red del cliente (PPPoE, móvil) exija un valor menor."],
  ["¿Qué puerto debe estar abierto?", "Solo el puerto UDP de ListenPort, 51820 en esta guía. En nuestro VPS no había ufw ni el comando nft instalados, así que nada bloqueaba. Si configuró ufw usted mismo, ejecute ufw allow 51820/udp antes de iniciar el túnel."],
];

const T = {
  kicker: "Ejecutado en un VPS Cloud de Contabo, 14 de diciembre de 2026",
  h1: "Instalar WireGuard en un VPS de Contabo, paso a paso",
  intro: "Siete comandos en Ubuntu 24.04, cada uno ejecutado en un VPS Cloud real de Contabo antes de publicarlo aquí: kernel 6.8 con WireGuard integrado, interfaz pública eth0, wg-quick elige por sí solo una MTU de 1420. La prueba terminó con un handshake y tráfico que salió a través del servidor mediante NAT.",
  ctaTop: "Importar wg0.conf y añadir dispositivos con código QR",
  aff: "¿Aún sin VPS? VPS de Contabo para WireGuard (enlace de afiliado)",
  envH: "Qué había en el VPS de prueba",
  env: "Ubuntu 24.04.5 LTS, kernel 6.8.0-149-generic, wireguard-tools 1.0.20210914, iptables 1.8.10 con backend nf_tables, interfaz pública eth0 con MTU 1500 e IPv6 /64 configurado. Si ip -br link muestra otro nombre que eth0 en su VPS, sustitúyalo en el paso 3.",
  s1: "El módulo del kernel ya está presente, sin compilación DKMS:",
  s3: "El túnel usa 10.8.0.0/24. PostUp saca el tráfico del túnel por eth0 mediante NAT, PostDown elimina las reglas:",
  s6: "Genere el par de claves del cliente igual (wg genkey | tee client.key | wg pubkey > client.pub), añada la clave pública en el [Peer] del servidor y luego:",
  s7: "En nuestra prueba el handshake llegó 2 segundos después de iniciar el cliente, 2 de 2 pings llegaron a 10.8.0.1 y 2 de 2 a un host detrás del servidor gracias a la regla MASQUERADE. Si no aparece ninguna línea de handshake, el paquete nunca llegó: compruebe la IP del Endpoint, el puerto UDP y las dos claves públicas, que ",
  s7b: "el verificador de configuración",
  s7c: " compara por usted sin cuenta.",
  afterH: "Después del primer dispositivo",
  after: `Cada móvil u ordenador nuevo necesita un par de claves nuevo, un /32 libre en 10.8.0.0/24, un bloque [Peer] en el servidor y un .conf o un código QR en el dispositivo. WireGuard Manager (interfaz en inglés) lo hace por usted: importe su wg0.conf, asigna la siguiente IP, genera las claves (almacenadas cifradas) y entrega a cada dispositivo su archivo y su QR. No se instala nada en el VPS. Gratis para ${FREE_LIMITS.servers} servidor y ${FREE_LIMITS.peers} peers, cada cuenta empieza con ${TRIAL_DAYS} días de Pro, sin tarjeta.`,
  note: "Prueba del 14 de diciembre de 2026: servidor, cliente y un host aguas arriba en tres espacios de nombres de red sobre el kernel del VPS de Contabo, por lo que el cliente no era un dispositivo remoto. Datos del complemento tomados del artículo de ayuda de Contabo sobre WireGuard y WGDashboard, leído el mismo día. El enlace de Contabo es de afiliado: una compra a través de él puede darnos una comisión, sin coste adicional para usted.",
};

const C = ({ children }: { children: string }) => (
  <pre style={{ overflowX: "auto", background: "rgba(0,0,0,0.35)", padding: "12px 14px", borderRadius: 8, fontSize: 14, margin: "8px 0 14px" }}><code>{children}</code></pre>
);

export default async function WireguardContaboEsPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  await recordHit("/es/wireguard-contabo", ref);
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: "es", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "HowTo", inLanguage: "es", name: "Instalar un servidor WireGuard en un VPS de Contabo (Ubuntu 24.04)", step: ["Instalar wireguard-tools", "Generar las claves del servidor", "Escribir /etc/wireguard/wg0.conf", "Activar el reenvío de IP", "Iniciar wg-quick@wg0", "Añadir un cliente", "Comprobar el handshake"].map((name, i) => ({ "@type": "HowToStep", position: i + 1, name })) },
  ];
  return (
    <div lang="es">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section style={{ padding: "48px 0 20px" }}>
        <div className="fade" style={{ color: "var(--amber)", textTransform: "uppercase", letterSpacing: "0.14em", fontSize: 12, marginBottom: 14 }}>{T.kicker}</div>
        <h1 className="fade d1">{T.h1}</h1>
        <p className="fade d2 muted" style={{ maxWidth: "64ch", fontSize: "1.05rem" }}>{T.intro}</p>
        <p className="fade d3" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn sm" href="/signup?ref=guide-contabo-es-top">{T.ctaTop}</a>
          <a href="/out/vps?from=guide-contabo-es" rel="sponsored nofollow">{T.aff}</a>
        </p>
        <p className="muted" style={{ fontSize: 14 }}><a href="/wireguard-contabo" hrefLang="en">English version</a> · <a href="/fr/wireguard-contabo" hrefLang="fr">Version française</a> · <a href="/de/wireguard-contabo" hrefLang="de">Deutsche Version</a></p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>{T.envH}</h2>
        <p className="muted">{T.env}</p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>1. Instalar las herramientas</h2>
        <p className="muted">{T.s1}</p>
        <C>{"sudo apt update\nsudo apt install -y wireguard-tools iptables"}</C>
        <h2>2. Generar las claves del servidor</h2>
        <C>{"sudo -i\ncd /etc/wireguard\numask 077\nwg genkey | tee server.key | wg pubkey > server.pub"}</C>
        <h2>3. Escribir /etc/wireguard/wg0.conf</h2>
        <p className="muted">{T.s3}</p>
        <C>{"[Interface]\nAddress = 10.8.0.1/24\nListenPort = 51820\nPrivateKey = <contenido de server.key>\nPostUp = iptables -A FORWARD -i wg0 -j ACCEPT; iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE\nPostDown = iptables -D FORWARD -i wg0 -j ACCEPT; iptables -t nat -D POSTROUTING -o eth0 -j MASQUERADE\n\n[Peer]\nPublicKey = <clave pública del cliente>\nAllowedIPs = 10.8.0.2/32"}</C>
        <h2>4. Activar el reenvío de IP de forma permanente</h2>
        <C>{"echo 'net.ipv4.ip_forward=1' > /etc/sysctl.d/99-wireguard.conf\nsysctl --system | grep ip_forward"}</C>
        <h2>5. Iniciar ahora y en cada arranque</h2>
        <C>{"systemctl enable --now wg-quick@wg0\nip link show wg0   # muestra mtu 1420"}</C>
        <h2>6. El archivo del cliente</h2>
        <p className="muted">{T.s6}</p>
        <C>{"[Interface]\nAddress = 10.8.0.2/32\nPrivateKey = <contenido de client.key>\nDNS = 1.1.1.1\n\n[Peer]\nPublicKey = <contenido de server.pub>\nEndpoint = <IPv4 del VPS>:51820\nAllowedIPs = 0.0.0.0/0\nPersistentKeepalive = 25"}</C>
        <h2>7. Comprobar que funciona de verdad</h2>
        <C>{"wg show wg0            # 'latest handshake: N seconds ago' y los contadores de transferencia suben\nping -c2 10.8.0.1      # desde el cliente"}</C>
        <p className="muted">{T.s7}<a href="/check?ref=guide-contabo-es">{T.s7b}</a>{T.s7c}</p>
      </section>

      <section className="panel" style={{ marginBottom: 24 }}>
        <h2>{T.afterH}</h2>
        <p className="muted">{T.after}</p>
        <p style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
          <a className="btn" href="/signup?ref=guide-contabo-es">Importar wg0.conf, gratis</a>
          <a href="/pricing?ref=guide-contabo-es">Planes Pro</a>
          <a href="/qr?ref=guide-contabo-es">Código QR desde un .conf</a>
          <a href="/wgdashboard?ref=guide-contabo-es">¿Eligió el complemento de 1 clic? Acceso a WGDashboard</a>
        </p>
      </section>

      <section className="panel" style={{ marginBottom: 40 }}>
        <h2>Respuestas breves</h2>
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
