#!/usr/bin/env node
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { collectComparison, renderTsv } from './comparison.mjs';

const usage = `Usage: node tools/reconcile/reconcile.mjs --base <ref> --snapshot <ref> --main <ref>
  [--repo <directory>] [--compare <label>=<ref>]... [--all-branches] [--out <receipt.json>] [--tsv <report.tsv>]
Reads local immutable Git trees only. Output files must not already exist.
`;
try {
  const { values } = parseArgs({ options: { repo: { type: 'string' }, base: { type: 'string' }, snapshot: { type: 'string' }, main: { type: 'string' },
    compare: { type: 'string', multiple: true, default: [] }, 'all-branches': { type: 'boolean' }, out: { type: 'string' }, tsv: { type: 'string' }, help: { type: 'boolean' } } });
  if (values.help) process.stdout.write(usage);
  else {
    const comparisons = values.compare.map(value => { const index = value.indexOf('='); return { name: value.slice(0, index), ref: index < 0 ? '' : value.slice(index + 1) }; });
    const receipt = collectComparison({ ...values, comparisons, allBranches: values['all-branches'] });
    const json = `${JSON.stringify(receipt, null, 2)}\n`;
    // Exclusive creation also rejects dangling symlinks; never overwrite retained evidence.
    if (values.out) fs.writeFileSync(values.out, json, { flag: 'wx' });
    if (values.tsv) fs.writeFileSync(values.tsv, renderTsv(receipt), { flag: 'wx' });
    if (!values.out) process.stdout.write(json);
    else process.stdout.write(`${receipt.receiptDigest}\n${receipt.scope.pathCount} changed paths; ${receipt.summaries[0].matchedPaths} match the pinned main revision.\n`);
  }
} catch (error) { process.stderr.write(`[reconcile] ${error.message}\n`); process.exitCode = 1; }
