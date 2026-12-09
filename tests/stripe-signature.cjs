const assert = require('node:assert/strict');
const crypto = require('node:crypto');
async function main() {
const { signatureValid } = await import('../lib/stripe-signature.ts');
const raw = '{"type":"customer.subscription.created"}';
const secret = 'whsec_test';
const t = Math.floor(Date.now() / 1000);
const sign = (stamp, body = raw) => crypto.createHmac('sha256', secret).update(`${stamp}.${body}`).digest('hex');
const valid = sign(t);
const invalid = '0'.repeat(64);
assert.equal(signatureValid(raw, `t=${t},v1=${valid},v1=${invalid}`, secret), true);
assert.equal(signatureValid(raw, `t=${t},v1=${invalid},v1=${valid}`, secret), true);
assert.equal(signatureValid(raw, `t=${t},v1=${invalid}`, secret), false);
assert.equal(signatureValid(raw + ' ', `t=${t},v1=${valid}`, secret), false);
assert.equal(signatureValid(raw, `t=${t-301},v1=${sign(t-301)}`, secret), false);
assert.equal(signatureValid(raw, `t=${t},v1=bad`, secret), false);
console.log('6 signature cases passed');

}
main().catch((err) => { console.error(err); process.exitCode = 1; });
