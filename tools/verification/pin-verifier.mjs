// Pin verify.js again after an edit: VERIFIER_MODULE becomes the sha256 of its own text with that value empty (line ends as \n), the pin
// verification/methods.test.mjs holds it to, so every result names the verifier that worked it out.
//   node --import ./tools/frontend-kernel/register.mjs tools/verification/pin-verifier.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';

const file = new URL('../../live-circuit/circuit/sej/js/verify.js', import.meta.url);
const raw = readFileSync(file, 'utf8'), crlf = raw.includes('\r\n'), text = raw.replace(/\r\n/g, '\n');
const line = /^export const VERIFIER_MODULE = '(?:sha256:[0-9a-f]{64})?';$/m;
if (!line.test(text)) throw new Error('verify.js has no VERIFIER_MODULE line to pin');
const pin = sha256(text.replace(line, "export const VERIFIER_MODULE = '';"));
const next = text.replace(line, `export const VERIFIER_MODULE = '${pin}';`);
writeFileSync(file, crlf ? next.replace(/\n/g, '\r\n') : next);
console.log(pin);
