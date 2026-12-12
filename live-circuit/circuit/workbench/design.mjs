// The circuit maintenance design's estate (docs/maintenance/design/workbench.json.gz, the design's own bundle() at the adopted revision),
// under Maintenance's own documents (W), as Maintenance's reads answer it (design-estate.js). Design reference for the tests only: neither
// client reads it.
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { designEstate } from './design-estate.js';

export const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/workbench.json.gz', import.meta.url))).toString('utf8'));

const consoleRegistry = JSON.parse(await readFile(new URL('../console/registry.json', import.meta.url), 'utf8'));
/** The platform's own documents over the design's estate: its circuits, each with its spec and emblems, models, run, review and MCP catalogue as read. */
export const D = await designEstate(design, consoleRegistry.emblems ?? {});
