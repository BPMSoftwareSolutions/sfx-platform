// @ts-check
// The API catalogue's own data, sfx-platform's own source in api-catalogue/: every document its registry lists, each held at load to the
// contract its $schema names, read as the workbench reads its own (workbench/js/data.js registryData). A departure stops the page and is
// said in full. The engine that draws a command's circuit is the workbench's, and its documents are W.
//   A: the API catalogue's documents by what each is (catalogue, kinds, checks, surface, look, commands, scale, art); consumers, each
//      consumer document the registry lists by its id; languages, the profiles code is drawn in (kinds.json languages), each by its id
import { registryData } from '../../workbench/js/data.js';
import { profilesOf } from '../../agent/js/profiles.js';

const data = await registryData(new URL('../', import.meta.url));
export const { registry, contracts } = data;

// The profiles code is drawn in, read where kinds.json `languages` says they are kept (agent/js/profiles.js), the ones these screens use.
const languages = await profilesOf(data.docs.kinds.languages);

const { consumer, ...docs } = data.docs;
const consumers = Object.fromEntries(registry.documents.filter((/** @type {any} */ d) => d.as === 'consumer').map((/** @type {any} */ d) => [data.files[d.file].id, data.files[d.file]]));
export const A = { ...docs, consumers, languages };
