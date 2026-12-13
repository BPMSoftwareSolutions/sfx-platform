// Verifies an estate playback export (estate-export.js, contracts/estate-export.schema.json) from its sources alone:
// holds it to its contract, derives every layer again from the records, run read and scenario reads it carries,
// compares each with the layer it carries, and holds the tie-out again. Reads no API and writes nothing.
//   node live-circuit/circuit/verify-estate-export.mjs <export.json>
//   exit 0: it reproduces and ties out; 1: it reproduces, with findings; 2: it does not reproduce, departs from its
//   contract, or cannot be read.
import { readFile } from 'node:fs/promises';
// Register the client resolver before linking any transitive browser imports.
import '../../tools/frontend-kernel/register.mjs';
const { verifyExport, RULES } = await import('./estate-export.js');

const file = process.argv[2];
if (!file) { console.error('Usage: node live-circuit/circuit/verify-estate-export.mjs <export.json>'); process.exit(2); }
let doc;
try { doc = JSON.parse(await readFile(file, 'utf8')); }
catch (e) { console.error('The export cannot be read: ' + e.message); process.exit(2); }

const { reproduces, recorded, tieOut } = verifyExport(doc);
const departs = tieOut.findings.some(f => f.rule === 'export-contract');
console.log('Run ' + (doc.run?.id ?? '?') + ' of ' + (doc.run?.capability ?? '?') + ', exported ' + (doc.exported?.at ?? '?'));
console.log('Reproduces from its sources: ' + (reproduces ? 'yes' : 'no') + '. Tie-out recorded in it: ' + (recorded ? 'the one found again' : 'not the one found again') + '.');
for (const r of tieOut.rules) {
  const n = tieOut.findings.filter(f => f.rule === r.id).length;
  console.log((n ? '  ✗ ' : '  ✓ ') + r.id.padEnd(22) + String(r.checked).padStart(5) + ' checked' + (n ? ', ' + n + ' found' : ''));
}
for (const id of RULES.map(r => r.id)) {
  const found = tieOut.findings.filter(f => f.rule === id);
  if (!found.length) continue;
  console.log('\n' + id + ' (' + found.length + ')');
  for (const f of found) console.log('  ' + f.said);
}
console.log('\n' + (tieOut.tiedOut ? 'It ties out.' : tieOut.findings.length + ' findings across ' + new Set(tieOut.findings.map(f => f.rule)).size + ' of ' + tieOut.rules.length + ' rules.'));
process.exit(!reproduces || departs ? 2 : tieOut.tiedOut ? 0 : 1);
