// Offline: compares saved capability outputs with expectations. Nothing is sent.
//   node check.mjs <output.json> <$.path> <expected>          one output
//   node check.mjs --firstcalls <outputs dir>                  every delivery/10-firstcall-*.json, reading
//                                                              <outputs dir>/<input name>.out.json
//   node check.mjs --parity <outputs dir>                      <dir>/30-parity-<case>.source.out.json and
//                                                              .clone.out.json against capabilities.json clone cases
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const at = (value, p) => p.replace(/^\$\.?/, '').split('.').filter(Boolean).reduce((v, seg) => {
  const m = /^([^[\]]+)?((?:\[\d+\])*)$/.exec(seg);
  let x = m[1] === undefined ? v : v?.[m[1]];
  for (const i of (m[2].match(/\d+/g) ?? [])) x = x?.[Number(i)];
  return x;
}, value);
const verdict = (out, p, want) => { const got = at(out, p); return {got, pass: String(got) === String(want)}; };
let failed = 0;
const line = (label, p, want, r) => { if (!r.pass) failed++; console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${label}  ${p} = ${JSON.stringify(r.got)}${r.pass ? '' : '  (expected ' + JSON.stringify(want) + ')'}`); };
const [mode, a, b] = process.argv.slice(2);
if (mode === '--firstcalls') {
  for (const e of read(path.join(here, 'delivery', '10-firstcall-expectations.json'))) {
    const f = path.join(a, e.input.replace(/\.json$/, '.out.json'));
    if (!fs.existsSync(f)) { failed++; console.log(`MISSING  ${e.capabilityId}  ${f}`); continue; }
    line(e.capabilityId, e.expectPath, e.expectEquals, verdict(read(f), e.expectPath, e.expectEquals));
  }
} else if (mode === '--parity') {
  for (const k of read(path.join(here, 'capabilities.json')).clone.cases) for (const side of ['source', 'clone']) {
    const f = path.join(a, `30-parity-${k.name}.${side}.out.json`);
    if (!fs.existsSync(f)) { failed++; console.log(`MISSING  ${k.name} ${side}  ${f}`); continue; }
    line(`${k.name} ${side}`, k.expectPath, k.expectEquals, verdict(read(f), k.expectPath, k.expectEquals));
  }
} else {
  if (!b) { console.error('usage: node check.mjs <output.json> <$.path> <expected> | --firstcalls <dir> | --parity <dir>'); process.exit(2); }
  line(path.basename(mode), a, b, verdict(read(mode), a, b));
}
process.exit(failed ? 1 : 0);
