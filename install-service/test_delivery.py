import importlib.util
import io
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import unittest

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('encrypt_delivery', HERE / 'encrypt_delivery.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class DeliveryTest(unittest.TestCase):
    def test_real_encryption_roundtrip_and_fingerprint_rejection(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            home = root / 'customer'
            home.mkdir(mode=0o700)
            base = ['gpg', '--homedir', str(home), '--batch', '--no-tty']
            subprocess.run(base + ['--passphrase', '', '--quick-generate-key', 'VPN test <vpn-test@example.invalid>', 'ed25519', 'default', '1d'], check=True, capture_output=True, timeout=30)
            listing = subprocess.run(base + ['--with-colons', '--fingerprint', '--list-keys'], check=True, capture_output=True, text=True).stdout
            fingerprint = next(line.split(':')[9] for line in listing.splitlines() if line.startswith('fpr:'))
            subprocess.run(base + ['--passphrase', '', '--quick-add-key', fingerprint, 'cv25519', 'encr', '1d'], check=True, capture_output=True, timeout=30)
            key = root / 'public.asc'
            key.write_bytes(subprocess.run(base + ['--armor', '--export', fingerprint], check=True, capture_output=True).stdout)
            source = root / 'source'
            source.mkdir()
            (source / 'client.conf').write_bytes(b'private-example')
            (source / 'client-qr.png').write_bytes(b'qr-example')
            dest = root / 'delivery.gpg'
            with self.assertRaises(ValueError):
                module.encrypt(source, key, '0' * 40, dest)
            self.assertFalse(dest.exists())
            module.encrypt(source, key, fingerprint, dest)
            self.assertEqual(dest.stat().st_mode & 0o777, 0o600)
            self.assertNotIn(b'private-example', dest.read_bytes())
            plain = subprocess.run(base + ['--decrypt', str(dest)], check=True, capture_output=True).stdout
            with tarfile.open(fileobj=io.BytesIO(plain), mode='r:gz') as archive:
                self.assertEqual(sorted(archive.getnames()), ['client-qr.png', 'client.conf'])
                self.assertEqual(archive.extractfile('client.conf').read(), b'private-example')
            with self.assertRaises(FileExistsError):
                module.encrypt(source, key, fingerprint, dest)


if __name__ == '__main__':
    unittest.main()
