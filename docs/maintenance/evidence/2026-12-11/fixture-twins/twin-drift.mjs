// node twin-drift.mjs <active catalogue read, .json or .json.gz> [twin id] [command id]
// Prints every member where a fixture twin's served document differs from its command's, with the twin's id read as the command's.
// A twin stays faithful while the only differences are the binding of the step it mocks, its meaning and its graph's digest.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
const [file, twinId = 'read-estate-sql-object-fixture', commandId = 'read-estate-sql-object'] = process.argv.slice(2);
const bytes = readFileSync(file), active = JSON.parse((file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8'));
const doc = (id) => active.documents.find((d) => d.document.capabilityId === id)?.document ?? (() => { throw Error(`${id} is not served`); })();
const twin = JSON.parse(JSON.stringify(doc(twinId)).replaceAll(twinId, commandId)), command = doc(commandId), out = [];
const diff = (x, y, at) => {
  if (JSON.stringify(x) === JSON.stringify(y)) return;
  if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) diff(x[k], y[k], at + (Array.isArray(x) ? `[${k}]` : '.' + k));
  } else out.push(`${at}\n  twin:    ${JSON.stringify(x)?.slice(0, 120) ?? '(absent)'}\n  command: ${JSON.stringify(y)?.slice(0, 120) ?? '(absent)'}`);
};
diff(twin, command, '');
console.log(`${active.manifest.generation}@${active.catalogDigest.slice(7, 15)}: ${twinId} against ${commandId}, ${out.length} members differ`);
console.log(out.join('\n'));
