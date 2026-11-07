#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { prepareBatch, readBatch, runBatch } from './retained-requests.mjs';

try {
  const [command, ...args] = process.argv.slice(2);
  const { values } = parseArgs({ args, options: { file: { type: 'string' }, store: { type: 'string' }, cli: { type: 'string' },
    timeout: { type: 'string', default: '630' }, 'replay-uncertain': { type: 'boolean' } } });
  if (!values.store || !['prepare', 'inspect', 'run'].includes(command)) throw new Error('Usage: requests.mjs prepare --file <batch.json> --store <new-directory> | inspect --store <directory> | run --store <directory> [--cli <installed-launcher>] [--timeout <seconds>] [--replay-uncertain]');
  const store = path.resolve(values.store);
  let result;
  if (command === 'prepare') {
    if (!values.file) throw new Error('REQUEST_SPECIFICATION_FILE_REQUIRED');
    result = prepareBatch(JSON.parse(fs.readFileSync(values.file, 'utf8')), store);
  } else if (command === 'inspect') result = readBatch(store);
  else {
    result = await runBatch(store, { cli: values.cli, timeout: Number(values.timeout), replayUncertain: values['replay-uncertain'] });
    if (result.results.some(item => item.clientExitCode !== 0 || item.clientError || !item.runId)) process.exitCode = 1;
  }
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
} catch (error) { process.stderr.write(`[requests] ${error.message}\n`); process.exitCode = 1; }
