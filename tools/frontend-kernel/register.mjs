// Load before resolving the caller's static imports, including in test workers.
import { register } from 'node:module';
import { recordingOf } from './record.mjs';

const registered = Symbol.for('sidefx.frontend-kernel.node-loader');
if (!globalThis[registered]) {
  const recording = recordingOf();
  const targets = recording ? [...recording.targets].map(([file, target]) => ({
    file, names: [...target.exports.keys()], hasDefault: target.hasDefault,
  })) : [];
  register('./node-loader.mjs', { parentURL: import.meta.url, data: { targets } });
  register('../kernel/loader.mjs', { parentURL: import.meta.url });
  globalThis[registered] = true;
}
