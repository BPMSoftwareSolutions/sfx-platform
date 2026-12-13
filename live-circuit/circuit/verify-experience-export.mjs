// Verifies an experience playback export (experience-export.js, experience/contracts/experience-export.schema.json)
// from its sources alone: holds it to its contract, requires the vocabulary and authored contracts it was made with to
// be this checkout's, derives every layer again from the run read, records, output read and circuit reads it carries,
// compares each with the layer it carries, and holds the tie-out again. Reads no API and writes nothing. Its words are
// the experience's (experience/data/words.json export verify).
//   node live-circuit/circuit/verify-experience-export.mjs <export.json>
//   exit 0: it reproduces and ties out; 1: it reproduces, with findings; 2: it does not reproduce, departs from its
//   contract, cannot be read, or was made with a vocabulary or an authored contract whose digest is not the checkout's.
import { readFile } from 'node:fs/promises';
// Register the client resolver before linking any transitive browser imports.
import '../../tools/frontend-kernel/register.mjs';
const { verifyExport, RULES } = await import('./experience-export.js');
const { W, fill } = await import('./experience-data.js');

const V = W.export.verify;
const file = process.argv[2];
if (!file) { console.error(V.usage); process.exit(2); }
let doc;
try { doc = JSON.parse(await readFile(file, 'utf8')); }
catch (e) { console.error(fill(V.unreadable, { why: e.message })); process.exit(2); }

let verified;
try { verified = await verifyExport(doc); }
catch (e) { console.error(fill(V.unreadable, { why: e.message })); process.exit(2); }
const { reproduces, digests, recorded, tieOut } = verified;
const departs = tieOut.findings.some(f => f.rule === 'export-contract');
const yes = v => v ? V.yes : V.no;
console.log(fill(V.head, { run: doc.run?.id ?? '?', capability: doc.run?.capability ?? '?', at: doc.exported?.at ?? '?' }));
console.log([fill(V.reproduces, { said: yes(reproduces) }), fill(V.digests, { said: yes(digests) }), fill(V.recorded, { said: recorded ? V.again : V.notAgain })].join(' '));
const wide = Math.max(...RULES.map(r => r.id.length));
for (const r of tieOut.rules) {
  const n = tieOut.findings.filter(f => f.rule === r.id).length;
  console.log((n ? '  ✗ ' : '  ✓ ') + r.id.padEnd(wide) + '  ' + fill(V.checked, { n: r.checked }).padStart(12) + (n ? ', ' + fill(V.found, { n }) : ''));
}
for (const id of RULES.map(r => r.id)) {
  const found = tieOut.findings.filter(f => f.rule === id);
  if (!found.length) continue;
  console.log('\n' + id + ' (' + found.length + ')');
  for (const f of found) console.log('  ' + f.said);
}
console.log('\n' + (tieOut.tiedOut ? V.ties : fill(V.findings, { n: tieOut.findings.length, r: new Set(tieOut.findings.map(f => f.rule)).size, rules: tieOut.rules.length })));
process.exit(!reproduces || !digests || departs ? 2 : tieOut.tiedOut ? 0 : 1);
