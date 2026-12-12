// The QR contains the client's private key. It is as sensitive as client.conf.
const fs = require('node:fs');
const QRCode = require('qrcode');
const dir = process.argv[2];
if (!dir) process.exit(2);
const config = fs.readFileSync(`${dir}/client.conf`, 'utf8');
QRCode.toBuffer(config, { type: 'png', errorCorrectionLevel: 'M', margin: 4, width: 768 })
  .then((png) => fs.writeFileSync(`${dir}/client-qr.png`, png, { mode: 0o600, flag: 'wx' }))
  .catch(() => { console.error('Unable to create QR image'); process.exitCode = 1; });
