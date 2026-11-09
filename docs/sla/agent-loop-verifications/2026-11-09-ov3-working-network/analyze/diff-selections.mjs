// Offline: compares two Q01 outputs (selected declarations) and writes every difference.
// Usage: node diff-selections.mjs <q01-v75.json> <q01-v76.json> <out.json>
// The full Q01 outputs (about 10 MB each) are not committed; their SHA-256 is recorded here.
import fs from 'node:fs';
import crypto from 'node:crypto';

const [aPath, bPath, outPath] = process.argv.slice(2);
const load = (p) => {
  const bytes = fs.readFileSync(p);
  const doc = JSON.parse(bytes.toString('utf8').replace(/^﻿/, ''));
  return { doc, sha256: crypto.createHash('sha256').update(bytes).digest('hex') };
};
const a = load(aPath), b = load(bPath);
const key = (r) => `${r.object_kind}|${r.namespace_id}|${r.declared_id}`;
const ma = new Map(a.doc.rows.map(r => [key(r), r]));
const mb = new Map(b.doc.rows.map(r => [key(r), r]));
const differences = [];
for (const k of new Set([...ma.keys(), ...mb.keys()])) {
  const x = ma.get(k), y = mb.get(k);
  const change = !x ? 'ADDED' : !y ? 'REMOVED' : x.definition_digest !== y.definition_digest ? 'CHANGED' : null;
  if (!change) continue;
  const [kind, namespace, id] = k.split('|');
  differences.push({ change, kind, namespace, id, v75DefinitionPk: x?.definition_pk ?? null, v76DefinitionPk: y?.definition_pk ?? null,
    v75Digest: x?.definition_digest ?? null, v76Digest: y?.definition_digest ?? null });
}
differences.sort((p, q) => (p.change + p.kind + p.id).localeCompare(q.change + q.kind + q.id));
const ov3Scoped = (d) => d.namespace === 'sidefx:capability:request-capability-from-objective-v3'
  || d.id === 'request-capability-from-objective-v3' || d.namespace.startsWith('sidefx:objective-control')
  || d.namespace === 'sidefx:model-providers' || d.namespace.startsWith('owner:');
const result = {
  generatedBy: 'diff-selections.mjs',
  inputs: [{ file: aPath.split(/[\\/]/).pop(), database: a.doc.database, executedAtUtc: a.doc.executedAtUtc, querySha256: a.doc.querySha256, rowCount: a.doc.rowCount, sha256: a.sha256 },
           { file: bPath.split(/[\\/]/).pop(), database: b.doc.database, executedAtUtc: b.doc.executedAtUtc, querySha256: b.doc.querySha256, rowCount: b.doc.rowCount, sha256: b.sha256 }],
  unchanged: [...ma.keys()].filter(k => mb.has(k) && ma.get(k).definition_digest === mb.get(k).definition_digest).length,
  differenceCount: differences.length,
  outsideOv3Scope: differences.filter(d => !ov3Scoped(d)).length,
  byChange: differences.reduce((m, d) => ((m[`${d.change} ${d.kind}`] = (m[`${d.change} ${d.kind}`] || 0) + 1), m), {}),
  differences
};
fs.writeFileSync(outPath, JSON.stringify(result, null, 1));
console.log(`unchanged=${result.unchanged} differences=${result.differenceCount} outsideOv3Scope=${result.outsideOv3Scope} -> ${outPath}`);
