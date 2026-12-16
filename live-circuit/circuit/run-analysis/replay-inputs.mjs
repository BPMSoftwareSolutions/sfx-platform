// Test inputs only. The browser comparison supplies the same scene document in memory.
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
export { hooksOf, viewDigest } from '../../../tools/coverage/evidence.mjs';

const file = new URL('../../../docs/run-analysis/design/scenes.json.gz', import.meta.url);
export const kept = JSON.parse(gunzipSync(await readFile(file)).toString());
