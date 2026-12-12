import importlib.util
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('provision', HERE / 'provision.py')
p = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)
PRIVATE = 'A' * 43 + '='
PUBLIC = 'B' * 43 + '='
SERVER = 'C' * 43 + '='


class ProvisionTests(unittest.TestCase):
    def test_public_only(self):
        for host in ('127.0.0.1', '10.0.0.1', '169.254.169.254', '224.0.0.1', 'example.com', '::1'):
            with self.subTest(host=host), self.assertRaises(Exception):
                p.public_ipv4(host)
        self.assertEqual(p.public_ipv4('1.1.1.1'), '1.1.1.1')

    def test_pins_host_and_keeps_secret_off_ssh_command(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            identity = root / 'id'
            identity.write_text('private ssh material')
            target = root / 'result'
            ssh_seen = []
            def fake_run(args, *, data=None, timeout=30):
                if args[:2] == ['wg', 'genkey']:
                    return PRIVATE
                if args[:2] == ['wg', 'pubkey']:
                    self.assertEqual(data, PRIVATE + '\n')
                    return PUBLIC
                if args[0] == 'node':
                    self.assertTrue((target / 'client.conf').exists())
                    return ''
                ssh_seen.append(args)
                self.assertIn('StrictHostKeyChecking=yes', args)
                self.assertNotIn(PRIVATE, ' '.join(args))
                self.assertNotIn(PRIVATE, data)
                self.assertEqual((target / 'known_hosts').read_text(), '[1.1.1.1]:22 ssh-ed25519 QUJD\n')
                return 'SERVER_PUBLIC_KEY=' + SERVER
            argv = ['provision.py', '--host', '1.1.1.1', '--identity', str(identity), '--output', str(target), '--host-key', 'ssh-ed25519 QUJD']
            with patch.object(sys, 'argv', argv), patch.object(p, 'run', side_effect=fake_run):
                p.main()
            self.assertEqual(len(ssh_seen), 1)
            self.assertFalse((target / 'client-private.key').exists())
            self.assertEqual((target / 'client.conf').stat().st_mode & 0o777, 0o600)
            self.assertEqual(target.stat().st_mode & 0o777, 0o700)
            conf = (target / 'client.conf').read_text()
            self.assertIn('PrivateKey = ' + PRIVATE, conf)
            self.assertIn('PublicKey = ' + SERVER, conf)
            self.assertIn('Endpoint = 1.1.1.1:51820', conf)

    def test_qr_failure_removes_partial_secret_files(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            identity = root / 'id'
            identity.touch()
            target = root / 'result'
            def fake_run(args, *, data=None, timeout=30):
                if args[:2] == ['wg', 'genkey']:
                    return PRIVATE
                if args[:2] == ['wg', 'pubkey']:
                    return PUBLIC
                if args[0] == 'node':
                    (target / 'client-qr.png').write_bytes(b'partial secret')
                    raise subprocess.CalledProcessError(1, args)
                return 'SERVER_PUBLIC_KEY=' + SERVER
            argv = ['provision.py', '--host', '1.1.1.1', '--identity', str(identity), '--output', str(target), '--host-key', 'ssh-ed25519 QUJD']
            with patch.object(sys, 'argv', argv), patch.object(p, 'run', side_effect=fake_run), self.assertRaises(subprocess.CalledProcessError):
                p.main()
            self.assertEqual([x.name for x in target.iterdir()], ['known_hosts'])

    def test_never_overwrites_output(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            identity = root / 'id'
            identity.touch()
            argv = ['provision.py', '--host', '1.1.1.1', '--identity', str(identity), '--output', str(root), '--host-key', 'ssh-ed25519 QUJD']
            with patch.object(sys, 'argv', argv), patch.object(p, 'run') as run, self.assertRaises(FileExistsError):
                p.main()
            run.assert_not_called()

    def test_real_qr_is_private_png(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / 'client.conf').write_text('test-only-client-config')
            subprocess.run(['node', str(HERE / 'qr.cjs'), str(root)], check=True)
            image = root / 'client-qr.png'
            self.assertEqual(image.stat().st_mode & 0o777, 0o600)
            self.assertTrue(image.read_bytes().startswith(b'\x89PNG\r\n\x1a\n'))

    def test_network_preflight_rejects_overlaps_and_bad_inspection(self):
        script = (HERE / 'install.sh').read_text().split("python3 - <<'PYNET'\n", 1)[1].split('\nPYNET', 1)[0]
        with tempfile.TemporaryDirectory() as temp:
            fake_ip = Path(temp) / 'ip'
            fake_ip.write_text("#!/bin/sh\ncase \"$*\" in *route*) printf '%s' \"$ROUTES\";; *) printf '%s' \"$ADDRS\";; esac\n")
            fake_ip.chmod(0o700)
            env = dict(os.environ, PATH=temp + ':' + os.environ['PATH'], ADDRS='[]')
            for routes, expected in [('[{"dst":"default"},{"dst":"192.168.1.0/24"}]', 0), ('[{"dst":"10.77.0.128/25"}]', 2), ('[{"dst":"10.0.0.0/8"}]', 2), ('invalid', 2)]:
                env['ROUTES'] = routes
                with self.subTest(routes=routes):
                    result = subprocess.run([sys.executable, '-c', script], env=env, capture_output=True)
                    self.assertEqual(result.returncode, expected)
            env.update(ROUTES='[]', ADDRS='[{"addr_info":[{"family":"inet","local":"10.77.0.1","prefixlen":32}]}]')
            self.assertEqual(subprocess.run([sys.executable, '-c', script], env=env, capture_output=True).returncode, 2)

    def test_script_syntax(self):
        subprocess.run(['bash', '-n', str(HERE / 'install.sh')], check=True)


if __name__ == '__main__':
    unittest.main()
