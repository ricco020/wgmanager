#!/usr/bin/env python3
"""Provision one fresh VPS over pinned SSH. Never expose this CLI as a web endpoint."""
import argparse
import ipaddress
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
KEY = re.compile(r"^[A-Za-z0-9+/]{43}=$")
HOST_KEY = re.compile(r"^(ssh-ed25519|ecdsa-sha2-nistp256|ssh-rsa) ([A-Za-z0-9+/]+={0,2})$")


def run(args, *, data=None, timeout=30):
    return subprocess.run(args, input=data, text=True, capture_output=True, check=True, timeout=timeout).stdout.strip()


def public_ipv4(text):
    try:
        address = ipaddress.IPv4Address(text)
    except ipaddress.AddressValueError as exc:
        raise argparse.ArgumentTypeError('A public IPv4 address is required') from exc
    if not address.is_global or address.is_multicast:
        raise argparse.ArgumentTypeError('A public IPv4 address is required')
    return str(address)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', required=True, type=public_ipv4)
    parser.add_argument('--port', type=int, default=22)
    parser.add_argument('--host-key', required=True, help='Host public key: type and base64, independently verified with VPS provider')
    parser.add_argument('--identity', required=True, type=Path, help='Temporary SSH private key file with root access')
    parser.add_argument('--output', required=True, type=Path, help='New private directory for client secrets')
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error('Invalid SSH port')
    if not HOST_KEY.fullmatch(args.host_key):
        parser.error('Invalid host public key')
    if not args.identity.is_file():
        parser.error('SSH identity file is missing')
    # Atomic mkdir prevents accidental overwrites and restricts all files from inception.
    args.output.mkdir(mode=0o700, parents=False, exist_ok=False)
    os.chmod(args.output, 0o700)
    known_hosts = args.output / 'known_hosts'
    known_hosts.write_text(f'[{args.host}]:{args.port} {args.host_key}\n', encoding='ascii')
    os.chmod(known_hosts, 0o600)
    client_private = run(['wg', 'genkey'])
    if not KEY.fullmatch(client_private):
        raise ValueError('Invalid generated client key')
    client_public = run(['wg', 'pubkey'], data=client_private + '\n')
    if not KEY.fullmatch(client_public):
        raise ValueError('Invalid client public key')
    ssh = ['ssh', '-F', '/dev/null', '-i', str(args.identity), '-p', str(args.port),
           '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
           '-o', f'UserKnownHostsFile={known_hosts.resolve()}', '-o', 'GlobalKnownHostsFile=/dev/null',
           '-o', 'ConnectTimeout=15', '-o', 'ForwardAgent=no', '-o', 'ClearAllForwardings=yes',
           f'root@{args.host}', 'bash', '-s', '--', client_public]
    result = run(ssh, data=(ROOT / 'install.sh').read_text(encoding='utf-8'), timeout=600)
    lines = result.splitlines()
    if len(lines) != 1 or not lines[0].startswith('SERVER_PUBLIC_KEY='):
        raise ValueError('Unexpected server response; inspect VPS before retrying')
    server_public = lines[0].split('=', 1)[1]
    if not KEY.fullmatch(server_public):
        raise ValueError('Invalid server public key; inspect VPS before retrying')
    config = ('[Interface]\nPrivateKey = ' + client_private + '\nAddress = 10.77.0.2/32\nDNS = 1.1.1.1\n\n'
              '[Peer]\nPublicKey = ' + server_public + f'\nEndpoint = {args.host}:51820\n'
              'AllowedIPs = 0.0.0.0/0\nPersistentKeepalive = 25\n')
    try:
        fd = os.open(args.output / 'client.conf', os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        with os.fdopen(fd, 'w', encoding='ascii') as f:
            f.write(config)
        run(['node', str(ROOT / 'qr.cjs'), str(args.output.resolve())])
    except (OSError, subprocess.SubprocessError):
        # A partial delivery must not leave the private configuration or QR behind.
        (args.output / 'client.conf').unlink(missing_ok=True)
        (args.output / 'client-qr.png').unlink(missing_ok=True)
        raise
    print('Server interface started. Client configuration and QR saved with mode 0600.')
    print('Verify UDP 51820 in all firewalls, then test a handshake and internet access from the client.')
    print('Remove the temporary SSH authorization on the VPS after verification; protect and delete local secrets after delivery.')


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        # Never print command output or exceptions containing the script, credentials, or client key.
        print(f'Provisioning failed ({type(exc).__name__}). The VPS state may be unknown; inspect it before retrying.', file=sys.stderr)
        sys.exit(1)
