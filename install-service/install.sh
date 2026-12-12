#!/bin/bash
# Remote installer for a fresh Debian/Ubuntu IPv4 VPS. Input: client public key.
set -Eeuo pipefail
export DEBIAN_FRONTEND=noninteractive
client_key=${1:?client public key required}
[[ "$client_key" =~ ^[A-Za-z0-9+/]{43}=$ ]] || exit 2
[[ $(id -u) = 0 ]] || { echo 'Root SSH access required' >&2; exit 2; }
. /etc/os-release
[[ "${ID:-}" = ubuntu || "${ID:-}" = debian ]] || { echo 'Only Debian and Ubuntu are supported' >&2; exit 2; }
[[ ! -e /etc/wireguard/wg0.conf && ! -e /etc/sysctl.d/90-vpnsmith-wireguard.conf ]] || { echo 'Existing WireGuard or forwarding configuration, refusing to overwrite' >&2; exit 2; }
command -v systemctl >/dev/null || { echo 'systemd required' >&2; exit 2; }
ip route get 1.1.1.1 >/dev/null
iface=$(ip -4 route get 1.1.1.1 | awk '{for(i=1;i<=NF;i++) if($i=="dev") {print $(i+1); exit}}')
[[ "$iface" =~ ^[A-Za-z0-9_.-]+$ ]] || exit 2
if ip link show wg0 >/dev/null 2>&1 || ss -H -lun | awk '{print $5}' | grep -Eq '(^|:)51820$'; then
  echo 'WireGuard interface or UDP port 51820 already in use' >&2; exit 2
fi
apt-get update -qq >&2
apt-get install -y -qq wireguard iptables >&2
mkdir -p -m 700 /etc/wireguard
umask 077
server_private=$(wg genkey)
server_public=$(printf '%s' "$server_private" | wg pubkey)
created=0
old_forward=$(sysctl -n net.ipv4.ip_forward)
cleanup() {
  if [[ $created = 1 ]]; then
    systemctl stop wg-quick@wg0 >/dev/null 2>&1 || true
    systemctl disable wg-quick@wg0 >/dev/null 2>&1 || true
    rm -f /etc/wireguard/wg0.conf /etc/sysctl.d/90-vpnsmith-wireguard.conf
    sysctl -w "net.ipv4.ip_forward=$old_forward" >/dev/null 2>&1 || true
  fi
}
trap cleanup ERR
# Do not change the default firewall policy, nor remove any existing rules.
created=1
cat > /etc/wireguard/wg0.conf <<CONF
[Interface]
Address = 10.77.0.1/24
ListenPort = 51820
PrivateKey = $server_private
PostUp = iptables -A FORWARD -i %i -j ACCEPT; iptables -A FORWARD -o %i -m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT; iptables -t nat -A POSTROUTING -s 10.77.0.0/24 -o $iface -j MASQUERADE
PostDown = iptables -D FORWARD -i %i -j ACCEPT; iptables -D FORWARD -o %i -m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT; iptables -t nat -D POSTROUTING -s 10.77.0.0/24 -o $iface -j MASQUERADE

[Peer]
PublicKey = $client_key
AllowedIPs = 10.77.0.2/32
CONF
printf 'net.ipv4.ip_forward=1\n' > /etc/sysctl.d/90-vpnsmith-wireguard.conf
sysctl -w net.ipv4.ip_forward=1 >&2
systemctl enable --now wg-quick@wg0 >&2
wg show wg0 >/dev/null
printf 'SERVER_PUBLIC_KEY=%s\n' "$server_public"
trap - ERR
