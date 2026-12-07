// @ts-check
// The API catalogue's own data, sfx-platform's own source in api-catalogue/: every document its registry lists, each held at load to the
// contract its $schema names, read as the workbench reads its own (workbench/js/data.js registryData). A departure stops the page and is
// said in full. The engine that draws a command's circuit is the workbench's, and its documents are W.
//   A: the API catalogue's documents by what each is (catalogue, kinds, checks, surface, look)
import { registryData } from '../../workbench/js/data.js';

const data = await registryData(new URL('../', import.meta.url));
export const { registry, contracts } = data;
export const A = data.docs;
