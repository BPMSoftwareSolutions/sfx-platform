#!/usr/bin/env node
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { exportSource } from './comparison.mjs';

try {
  const { values } = parseArgs({ options: { repo: { type: 'string' }, ref: { type: 'string' }, path: { type: 'string' }, out: { type: 'string' }, receipt: { type: 'string' } } });
  if (!values.out || !values.receipt) throw new Error('Usage: node tools/reconcile/export-source.mjs --repo <repo> --ref <ref> --path <git/path> --out <new-file> --receipt <new-json>');
  const result = exportSource({ ...values, sourcePath: values.path });
  fs.writeFileSync(values.out, result.bytes, { flag: 'wx' });
  fs.writeFileSync(values.receipt, JSON.stringify(result.receipt, null, 2) + '\n', { flag: 'wx' });
  process.stdout.write(JSON.stringify(result.receipt) + '\n');
} catch (error) { process.stderr.write(`[source] ${error.message}\n`); process.exitCode = 1; }
