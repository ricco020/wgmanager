#!/usr/bin/env python3
"""Encrypt a VPN delivery to a customer's independently verified OpenPGP key."""
import argparse
import io
import os
from pathlib import Path
import re
import subprocess
import tarfile
import tempfile


def encrypt(source, public_key, fingerprint, output):
    fingerprint = fingerprint.replace(' ', '').upper()
    if not re.fullmatch(r'[0-9A-F]{40}|[0-9A-F]{64}', fingerprint):
        raise ValueError('A full, independently verified fingerprint is required')
    source = Path(source)
    files = []
    for name in ('client.conf', 'client-qr.png'):
        path = source / name
        if path.is_symlink() or not path.is_file() or path.stat().st_size > 1024 * 1024:
            raise ValueError('Missing or unsafe delivery file')
        files.append((name, path.read_bytes()))
    payload = io.BytesIO()
    with tarfile.open(fileobj=payload, mode='w:gz') as archive:
        for name, contents in files:
            info = tarfile.TarInfo(name)
            info.size = len(contents)
            info.mode = 0o600
            archive.addfile(info, io.BytesIO(contents))
    with tempfile.TemporaryDirectory(prefix='vpn-delivery-gpg-') as home:
        os.chmod(home, 0o700)
        base = ['gpg', '--homedir', home, '--batch', '--no-tty']
        subprocess.run(base + ['--import', str(public_key)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
        secrets = subprocess.run(base + ['--with-colons', '--list-secret-keys'], check=True, capture_output=True, text=True, timeout=30).stdout
        if any(line.startswith('sec:') for line in secrets.splitlines()):
            raise ValueError('Only a public key may be imported')
        listing = subprocess.run(base + ['--with-colons', '--fingerprint', '--list-keys'], check=True, capture_output=True, text=True, timeout=30).stdout
        # Only a primary-key fingerprint can authorize this delivery.
        keys, awaiting = [], False
        for line in listing.splitlines():
            fields = line.split(':')
            if fields[0] == 'pub':
                awaiting = True
            elif fields[0] == 'fpr' and awaiting:
                keys.append(fields[9])
                awaiting = False
        if keys != [fingerprint]:
            raise ValueError('Public key must contain exactly the verified primary fingerprint')
        encrypted = subprocess.run(base + ['--trust-model', 'always', '--recipient', fingerprint, '--encrypt'], input=payload.getvalue(), check=True, capture_output=True, timeout=30).stdout
    # No overwrite and never leave an incomplete output after an I/O failure.
    fd = os.open(output, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    try:
        with os.fdopen(fd, 'wb') as out:
            out.write(encrypted)
    except BaseException:
        Path(output).unlink(missing_ok=True)
        raise


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path)
    parser.add_argument('--public-key', required=True, type=Path)
    parser.add_argument('--fingerprint', required=True, help='Full primary fingerprint verified with the customer independently')
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    try:
        encrypt(args.source, args.public_key, args.fingerprint, args.output)
    except (OSError, ValueError, subprocess.SubprocessError):
        parser.exit(1, 'Encryption failed; no delivery was made.\n')
    print('Encrypted package created. Send only through the agreed channel; verify receipt before removing local secrets.')


if __name__ == '__main__':
    main()
