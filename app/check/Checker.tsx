"use client";

import { useEffect, useRef, useState } from "react";
import { checkConfig, EP_KEY, HANDOFF_KEY, type CheckResult } from "@/lib/check";
import { FREE_LIMITS, PRO_PRICE_EUR, TRIAL_DAYS } from "@/lib/site";
import { HostBlock } from "./HostBlock";
import { AddPeer } from "./AddPeer";

const SAMPLE = `[Interface]
Address = 10.8.0.1/24
ListenPort = 51820
PrivateKey = aF0o53XJEjcl2+ZWL3E5wl7O7gGixHGQ5egSGSgt9Tc=
MTU = 1500

[Peer]
# laptop
PublicKey = qAXRCjpqAx8gnyC5NmNPgP7kiJjiYEbc/0/H8Z9oTXk=
AllowedIPs = 10.8.0.2/24

[Peer]
# phone
PublicKey = 6M4zx9ir7bsBjLrxe37ecnBl0stbQW4eCFYAwUvDn8o=
AllowedIPs = 10.8.0.3/32
`;

export function Checker({ signedIn }: { signedIn: boolean }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const diag = useRef<HTMLDivElement>(null);
  const [res, setRes] = useState<CheckResult | null>(null);
  const [text, setText] = useState("");
  const [endpoint, setEndpoint] = useState("");
  const [fromGen, setFromGen] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);

  /** Selects line n of the textarea and scrolls it into view, so the fix is applied where the problem is. */
  function goToLine(n: number) {
    const el = ta.current;
    if (!el) return;
    const ls = el.value.split("\n");
    if (n < 1 || n > ls.length) return;
    let start = 0;
    for (let i = 0; i < n - 1; i++) start += ls[i].length + 1;
    el.focus({ preventScroll: true });
    el.setSelectionRange(start, start + ls[n - 1].length);
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 20;
    el.scrollTop = Math.max(0, (n - 3) * lh);
    el.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function copy(code: string, i: number) {
    navigator.clipboard?.writeText(code).then(() => { setCopied(i); setTimeout(() => setCopied((c) => (c === i ? null : c)), 1500); }).catch(() => {});
  }

  function run(source = "") {
    const t = ta.current?.value ?? "";
    if (!t.trim()) return;
    const r = checkConfig(t);
    setRes(r);
    setText(t);
    setCopied(null);
    // One column under 900px: the report sits below the editor, so bring it into view.
    if (window.matchMedia("(max-width: 900px)").matches) {
      requestAnimationFrame(() => diag.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
    // Usage counter only: the file content is not part of the request.
    fetch(`/api/check-run?kind=${r.kind}&peers=${r.peers}${source ? `&from=${source}` : ""}`, { method: "POST", keepalive: true }).catch(() => {});
  }

  // A wg0.conf sent by the VPNSmith generator travels in the URL fragment (#conf=<base64url>&ep=<host:port>):
  // browsers never send a fragment to the server, and it is erased from the address bar as soon as it is read.
  useEffect(() => {
    const h = new URLSearchParams(window.location.hash.slice(1));
    const b64 = h.get("conf");
    if (!b64 || !ta.current) return;
    history.replaceState(null, "", window.location.pathname + window.location.search);
    try {
      const bin = atob(b64.replace(/-/g, "+").replace(/_/g, "/"));
      const conf = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
      if (!conf.includes("[Interface]")) return;
      ta.current.value = conf;
      const ep = (h.get("ep") ?? "").trim().slice(0, 253);
      if (ep) { setEndpoint(ep); try { sessionStorage.setItem(EP_KEY, ep); } catch { /* storage unavailable */ } }
      setFromGen(true);
      run("gen");
    } catch { /* malformed fragment: the visitor pastes the file */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function sendToImport(extra = "") {
    try { sessionStorage.setItem(HANDOFF_KEY, text.replace(/\s*$/, "\n") + extra); } catch { /* private mode: the user pastes again */ }
    const peers = (res?.peers ?? 0) + (extra ? 1 : 0);
    fetch(`/api/check-run?kind=import&peers=${peers}`, { method: "POST", keepalive: true }).catch(() => {});
    window.location.href = signedIn ? "/dashboard#import" : `/signup?next=import&peers=${peers}`;
  }

  // Client sending everything into the tunnel (0.0.0.0/0): the usual reason a LAN device stops answering once connected.
  const fullTunnel = /^\s*AllowedIPs\s*=.*\b0\.0\.0\.0\/0\b/im.test(text);
  const counts = res ? { error: 0, warn: 0, info: 0, ...Object.fromEntries((["error", "warn", "info"] as const).map((l) => [l, res.findings.filter((f) => f.level === l).length])) } : null;

  return (
    <div className="checker ck-grid">
      <div className="ck-edit">
      {fromGen && <div className="ok" style={{ marginBottom: 12 }}>The wg0.conf you just generated on VPNSmith is loaded below. It was read from the link in your browser and has not been uploaded.</div>}
      <div className="workspace">
        <div className="ws-head">
          <span className="ws-title">Configuration</span>
          <span className="muted ws-hint">wg0.conf or client .conf</span>
        </div>
        <p className="privacy" style={{ margin: 0, borderRadius: 0, borderLeft: 0, borderRight: 0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          <span><b>Analysed locally.</b> Your configuration and keys are not sent. <a href="#privacy">Privacy and telemetry</a></span>
        </p>
        <label className="sr" htmlFor="wgconf">Paste a wg0.conf (server) or a client .conf</label>
        <textarea id="wgconf" ref={ta} spellCheck={false} autoComplete="off" placeholder={"[Interface]\nPrivateKey = ...\nAddress = 10.8.0.2/32\n\n[Peer]\nPublicKey = ...\nEndpoint = vpn.example.com:51820\nAllowedIPs = 0.0.0.0/0, ::/0"} />
      </div>
      <p className="ws-actions">
        <button className="btn" type="button" onClick={() => run()}>Check this config</button>
        <button className="btn ghost ws-sample" type="button" onClick={() => { if (ta.current) ta.current.value = SAMPLE; run(); }}>Load a broken example</button>
        <span className="muted" style={{ fontSize: 14 }}>Server or client file, with or without comments.</span>
      </p>
      </div>

      <div className="ck-diag" ref={diag} style={{ scrollMarginTop: 12 }}>
      <div className="ck-diag-head"><span className="ws-title">Diagnostic</span><span className="muted ws-hint">{res ? (res.findings.length ? `${res.findings.length} finding${res.findings.length === 1 ? "" : "s"}` : "no finding") : "waiting for a file"}</span></div>

      {!res && (
        <div className="preview">
          <p className="pv-empty">Your diagnostic will appear here: a count of errors and warnings, then each problem with its consequence, a fix you can copy and a button that selects the line in your file.</p>
          <details className="pv-sample">
          <summary>See a sample report (broken example, not your file)</summary>
          <ul className="findings">
            <li className="f-error"><b>Error</b><span className="muted"> [Peer] laptop, line 10</span><div>On a server, AllowedIPs <code>10.8.0.2/24</code> overlaps the phone&apos;s <code>10.8.0.3/32</code>; a single client address is usually <code>/32</code>.</div></li>
            <li className="f-warn"><b>Warning</b><span className="muted"> [Interface], line 5</span><div><code>MTU = 1500</code> on a standard 1500 link fragments once WireGuard adds its headers; 1420 is the usual value.</div></li>
            <li className="f-pass"><b>Passed</b><span className="muted"> keys</span><div>3 keys of 44 base64 characters, 32 bytes each.</div></li>
          </ul>
          </details>
        </div>
      )}

      {res && counts && (
        <div className="panel fade" aria-live="polite">
          <div className={`fx-summary ${counts.error ? "bad" : counts.warn ? "mid" : "good"}`} role="status">
            <strong><span className="fx-n-err">{counts.error} error{counts.error === 1 ? "" : "s"}</span>, <span className="fx-n-warn">{counts.warn} warning{counts.warn === 1 ? "" : "s"}</span></strong>
            {counts.info ? <span>, {counts.info} note{counts.info === 1 ? "" : "s"}</span> : null}
            <span className="fx-sub">
              {res.kind === "wg-easy" ? "wg-easy data file: wg-quick does not read it." : counts.error ? "wg-quick refuses this file or the tunnel misroutes until the errors are fixed." : counts.warn ? "The file loads; the warnings cause known symptoms." : "Valid file. The connection itself is not tested here."}
              {" "}{res.kind === "unknown" ? "Type unclear" : `${res.kind[0].toUpperCase()}${res.kind.slice(1)} config`}, {res.peers} peer{res.peers === 1 ? "" : "s"}.
            </span>
          </div>
          {res.findings.length === 0 ? (
            <div className="ok">Keys are well-formed, addresses and routes are consistent.</div>
          ) : (
            <ol className="findings fx">
              {res.findings.map((f, i) => (
                <li key={i} className={`f-${f.level}`}>
                  <div className="fx-head">
                    <b>{f.level === "error" ? "Error" : f.level === "warn" ? "Warning" : "Note"}</b>
                    <span className="muted"> {f.where}{f.line ? `, line ${f.line}` : ""}</span>
                    {f.line ? <button type="button" className="fx-goto" onClick={() => goToLine(f.line as number)}>Go to line {f.line}</button> : null}
                  </div>
                  <dl className="fx-body">
                    <dt>Problem</dt><dd>{f.problem}</dd>
                    <dt>Consequence</dt><dd>{f.consequence}</dd>
                    <dt>Fix</dt><dd>{f.fix}</dd>
                  </dl>
                  {f.code && (
                    <div className="fx-code">
                      <pre><code>{f.code}</code></pre>
                      <button type="button" className="fx-copy" onClick={() => copy(f.code as string, i)}>{copied === i ? "Copied" : "Copy"}</button>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}

          {/* Paid WireGuard config pack (packs.vpnsmith.com, 4.90 EUR, our own product, 11/12/2026): placed right under the
              findings, the first useful output, as on the vpnsmith tools where the pack sold. The pixel counts result views
              (no cookie, no identifier); src=wgm-check-<kind> attributes the opens and sales. */}
          {res.kind !== "wg-easy" && (
            <div className="aside">
              <img src={`https://packs.vpnsmith.com/px?pack=wireguard-config-pack&src=wgm-check-${res.kind}`} alt="" width={1} height={1} style={{ display: "none" }} />
              <span className="tag">Paid templates, 4.90 EUR</span>
              <p className="muted" style={{ fontSize: 14, margin: "8px 0 0" }}>
                {res.kind === "client"
                  ? "Need another variant of this client? The WireGuard config pack has commented files for split tunnel (reach only a home or office LAN), a Linux kill switch, and hotel, 4G/5G and PPPoE networks (MTU method, port choice)."
                  : "Building the next setup? The WireGuard config pack has commented files for a road-warrior server (IPv4 + IPv6, NAT rules), site to site on both sides, split and full tunnel clients, and a Linux kill switch."}
                {" "}One payment, no subscription, ZIP of plain text files.{" "}
                <a href={`https://packs.vpnsmith.com/wireguard-config-pack?src=wgm-check-${res.kind}`} target="_blank" rel="noopener">See the 7 files</a>
              </p>
            </div>
          )}

          {res.privateEndpoint && (
            <div className="handoff">
              <h3>This Endpoint is a private address</h3>
              <p className="muted">
                Free fix first: behind a home router, forward the UDP port (51820 by default) on the router to the WireGuard machine and put your public IP
                or a dynamic DNS name in Endpoint. Behind a carrier-grade NAT (an address in 100.64.x.x, common on mobile and some fiber
                plans), port forwarding is impossible: the server needs a public IPv4, from your provider or from a small VPS.
              </p>
              <p className="muted" style={{ fontSize: 14 }}>
                Affiliate links, VPNSmith may earn a commission and the price is the same for you:{" "}
                <a href="/out/vps?from=check-private" rel="sponsored nofollow">Contabo Cloud VPS 4 with WireGuard preinstalled, public IPv4</a>
                {" "}or <a href="/out/vps?from=check-private&p=hp" rel="sponsored nofollow">HostPapa VPS Lite, 2.95 USD/month on 3 years</a>.
              </p>
            </div>
          )}
          {!res.privateEndpoint && res.kind !== "wg-easy" && counts.error === 0 && (
            <HostBlock
              from={res.kind === "server" ? "check-server" : "check-client"}
              title={res.kind === "server" ? "Where to run this wg0.conf" : "No server behind this Endpoint yet?"}
              lead={res.kind === "server"
                ? "This file needs a Linux machine with a public IP that stays on. A home box works if the router forwards the UDP port; otherwise a small VPS is enough for a household or a small team: copy the file to /etc/wireguard/wg0.conf, then wg-quick up wg0."
                : "A client file points to a server. If you do not have one yet, a small Linux VPS with a public IP is enough: install WireGuard, write its wg0.conf with the free generator on VPNSmith, then paste it here to check it."}
            />
          )}
          {res.kind === "client" && fullTunnel && (
            <div className="handoff">
              <h3>Full tunnel: your LAN goes through the server too</h3>
              <p className="muted">
                With <code>AllowedIPs = 0.0.0.0/0</code>, every address, including your home or office network, is routed into the tunnel while it is up:
                the printer, the NAS or the router admin page stop answering. WireGuard has no exclude option; the fix is a list of ranges that covers
                everything except your LAN.{" "}
                <a href="/allowedips?ref=check-full">Compute that AllowedIPs list for your subnet</a>, in the browser, ready to paste.
              </p>
            </div>
          )}
          {res.kind === "client" && counts.error === 0 && !res.privateEndpoint && (
            <div className="handoff">
              <h3>Valid file, still no handshake?</h3>
              <p className="muted">This page checks the file, not the connection. When the file is right, the cause is one of these four, in this order:</p>
              <ol className="diag">
                <li><b>The server knows this client.</b> On the server, <code>wg show</code> lists this client&apos;s public key under a peer.</li>
                <li><b>The UDP port is open twice.</b> The server firewall (ufw, nftables) and the cloud provider&apos;s firewall both allow the ListenPort over UDP.</li>
                <li><b>The Endpoint points to the server.</b> The name in Endpoint resolves to the server&apos;s current public IP.</li>
                <li><b>The network lets UDP out.</b> If it works on mobile data but not on one network (office, hotel, campus), that network blocks UDP. WireGuard has no obfuscation mode; nothing in this file changes that.</li>
              </ol>
              <div className="aside">
                <span className="tag">Affiliate link</span>
                <p className="muted" style={{ fontSize: 14, margin: "8px 0 0" }}>
                  Option for a network that blocks WireGuard, for your own device: a VPN app with an obfuscated protocol gets through.{" "}
                  <a href="/out/vpn?from=check-blocked" rel="sponsored nofollow">Proton VPN</a> has Stealth, on every plan including Free.
                  The paid plan adds 10 devices and every server country: on its offer page, read on 2 December 2026, Proton VPN Plus is{" "}
                  <a href="/out/vpn?from=check-plus" rel="sponsored nofollow">$9.99/month, $47.88 for the first 12 months ($3.99/month) or $71.76
                  for the first 24 months ($2.99/month, 70% off)</a>, then it renews every 12 months at $83.88, with a
                  30-day money-back guarantee. The order page shows the price for your country.
                  VPNSmith may earn a commission; the price is the same for you.
                </p>
              </div>
            </div>
          )}
          {res.kind === "wg-easy" && res.peers > 0 && !counts.error && (
            <div className="handoff">
              <h3>Get a wg0.conf and one .conf per device from it</h3>
              <p className="muted">
                Import it into WireGuard Manager: the server key and the {res.peers} enabled client{res.peers === 1 ? "" : "s"} come across as they are, and because the file
                holds each client&apos;s private key, every device&apos;s .conf and QR code are ready at once. Useful to stay on v14 (armv6 and armv7 hosts cannot run v15)
                or to retire the panel and run plain wg-quick. Nothing changes on the server.
                {res.peers > FREE_LIMITS.peers
                  ? ` A new account imports all ${res.peers} free for ${TRIAL_DAYS} days, no card. They stay afterwards; adding more then needs Pro (${PRO_PRICE_EUR} EUR/month).`
                  : ` Free for ${FREE_LIMITS.servers} server and ${FREE_LIMITS.peers} peers.`}
              </p>
              <button className="btn" type="button" onClick={() => sendToImport()}>Import this wg0.json</button>
            </div>
          )}
          {res.kind === "server" && res.peers > 0 && (
            <div className="handoff">
              <h3>Stop editing this file by hand</h3>
              <p className="muted">
                Import it into WireGuard Manager: the {res.peers} peer{res.peers === 1 ? "" : "s"} and keys stay exactly as they are, nothing changes on the devices.
                New peers get the next free IP (no more overlaps), and each one gets its .conf and QR code.
                {res.peers > FREE_LIMITS.peers
                  ? ` A new account imports all ${res.peers} free for ${TRIAL_DAYS} days, no card. They stay afterwards; adding more then needs Pro (${PRO_PRICE_EUR} EUR/month).`
                  : ` Free for ${FREE_LIMITS.servers} server and ${FREE_LIMITS.peers} peers.`}
              </p>
              <button className="btn" type="button" onClick={() => sendToImport()}>Import this wg0.conf</button>
            </div>
          )}
          {res.kind === "server" && <AddPeer key={text} text={text} peers={res.peers} signedIn={signedIn} onImport={sendToImport} defaultEndpoint={endpoint.replace(/:\d+$/, "")} />}
        </div>
      )}
      </div>
    </div>
  );
}
