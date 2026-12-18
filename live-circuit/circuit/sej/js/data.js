// @ts-check
// The one SEJ engine's own data, sfx-platform's own source in sej/: every document its registry lists, each held at load to the contract
// its $schema names, read as Maintenance reads its own (workbench/js/data.js registryData). A departure stops the page and is said in full.
//   J: sej (how a circuit is drawn from SEJ, where each part holds it, the strip), operators (what the kernels evaluate, and their evaluator),
//      vectors (what sej/js/sej.js is held to); and contracts, by file, for the edits and sources a page or a test holds to them
import { registryData } from '../../workbench/js/registry.js';

const data = await registryData(new URL('../', import.meta.url));
export const { registry, contracts } = data;
export const J = data.docs;
