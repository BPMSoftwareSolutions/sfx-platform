// The workbench's own data (circuit maintenance), sfx-platform's own source in workbench/: every document its registry
// lists, each held at load to the contract its $schema names. A departure stops the page and is said in full, as the
// error. Environment-neutral: the page, the desktop and the Node tests load the same documents the same way.
//   registryData(base) → { registry, contracts: Map<file, schema>, docs: { [as]: document }, files: { [file]: document } } for any registry folder
//   holds(contracts, file, doc) → the departures of one document from the contract its $schema names (none: [])
//   W: the workbench's documents by what each is (kinds, checks, surface, look, experience, review-checks), and languages, the profiles
//      code is drawn in where kinds.json `languages` says they are kept (agent/js/profiles.js), each by its id
import { registryData } from './registry.js';
export { registryData, holds } from './registry.js';
import { profilesOf } from '../../agent/js/profiles.js';

const data = await registryData(new URL('../', import.meta.url));
export const { registry, contracts } = data;
export const W = { ...data.docs, languages: await profilesOf(data.docs.kinds.languages) };
