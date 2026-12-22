// @ts-check
/**
 * The contracts check: whether each design contract a coverage plan adopts is held in the platform by the contract it became. A contract is
 * held when it is registered by the page that keeps it (its registry.json names it, so that page's contract test reads it), when it uses only
 * keywords the contract check knows (live-circuit/circuit/contract-check.js refuses any other, so nothing it says passes unchecked), and when
 * every document any page registers to it holds it. The number of documents is recorded as it is: a contract whose documents are made while
 * the page runs (an edit, a request, a scene) has no document registered to it, and says 0.
 *
 *   node tools/coverage/contracts.mjs <plan>                    each adopted contract: the file it became, held or not, and why
 *   SFX_COVERAGE=<plan> node tools/coverage/contracts.mjs <plan>   and write the plan's piece
 *
 * It exits 1 while any adopted contract is not held.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inlined, problems, unknown } from '../../live-circuit/circuit/contract-check.js';
import { recorder } from './evidence.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CIRCUIT = path.join(ROOT, 'live-circuit/circuit');

/**
 * Where each design's contracts live in the platform: the page whose contracts folder keeps them, and the name each one became where it is
 * not the design's own. The capability foundation's contracts are the API catalogue's Lifecycle (lifecycle-<name>); the coding agent's
 * repo and code-runs are its repository and code-run. The frontend kernel's are kept in two places: the kernel's own (its kernel, modules,
 * parity, fixtures, view, inventory and uses) and the coding agent's Frontend kernel view's (its words, look, rules and scenes), each
 * contract in the one that holds a file by its name. Deterministic scenario resolution's are Project code's, beside them (resolution-<name>).
 * @type {Record<string, { home: string | string[], as?: (name: string) => string }>}
 */
export const BECAME = {
  'sidefx-foundry': { home: 'estate-foundry' },
  'circuit-maintenance': { home: 'sej' },
  'api-catalogue-maintenance': { home: 'api-catalogue' },
  'capability-foundation': { home: 'api-catalogue', as: (n) => (n === 'lifecycle' ? n : `lifecycle-${n}`) },
  'coding-agent': { home: 'agent', as: (n) => ({ repo: 'repository', 'code-runs': 'code-run' })[n] ?? n },
  'run-analysis': { home: 'run-analysis' },
  'capability-experience': { home: 'experience' },
  'frontend-kernel': { home: ['kernel', 'agent/frontend'] },
  'sidefx-deterministic-scenario-resolution': { home: 'agent/frontend', as: (n) => `resolution-${n}` },
};

/** The platform contract a design contract became, from the repository's root. @param {string} design @param {string} name */
export function fileOf(design, name) {
  const b = BECAME[design];
  if (!b) throw new Error(`no page is named to keep ${design}'s contracts`);
  const at = (/** @type {string} */ home) => `live-circuit/circuit/${home}/contracts/${(b.as ?? ((/** @type {string} */ n) => n))(name)}.schema.json`;
  const homes = Array.isArray(b.home) ? b.home : [b.home];
  return at(homes.find((h) => existsSync(path.join(ROOT, at(h)))) ?? homes[0]);
}

const json = (/** @type {string} */ p) => JSON.parse(readFileSync(p, 'utf8'));
/** Every page's registry: the contracts it registers and the documents it registers, each with the contract its $schema names. */
export function registries() {
  /** @type {Map<string, string[]>} contract (from the root) → the pages that register it */
  const registered = new Map();
  /** @type {Map<string, { file: string, doc: any }[]>} contract (from the root) → the documents registered to it */
  const documents = new Map();
  const rel = (/** @type {string} */ p) => path.relative(ROOT, p).split(path.sep).join('/');
  for (const page of readdirSync(CIRCUIT).filter((d) => existsSync(path.join(CIRCUIT, d, 'registry.json')))) {
    const home = path.join(CIRCUIT, page), r = json(path.join(home, 'registry.json'));
    for (const c of r.contracts ?? []) { const k = rel(path.join(home, c)); registered.set(k, [...(registered.get(k) ?? []), page]); }
    for (const file of ['registry.json', ...[...(r.documents ?? []), ...(r.later ?? [])].map((/** @type {any} */ d) => d.file)]) {
      const doc = json(path.join(home, file));
      if (typeof doc?.$schema !== 'string') continue;
      // A document names its contract from its page (contracts/x.schema.json), or from its own folder (../contracts/x.schema.json).
      const own = path.join(home, doc.$schema), k = rel(existsSync(own) ? own : path.join(home, path.dirname(file), doc.$schema));
      documents.set(k, [...(documents.get(k) ?? []), { file: rel(path.join(home, file)), doc }]);
    }
  }
  return { registered, documents };
}

/** One adopted contract: the file it became, whether it is held, by how many documents, and what keeps it from being held. @param {string} design @param {string} name @param {ReturnType<typeof registries>} R */
export function heldOf(design, name, R) {
  const file = fileOf(design, name), at = path.join(ROOT, file);
  /** @type {string[]} */
  const why = [];
  if (!existsSync(at)) return { file, held: false, documents: 0, why: [`${file} is not there`] };
  const schema = json(at);
  if (!(R.registered.get(file) ?? []).length) why.push('no page registers it');
  const refused = unknown(schema);
  if (refused.length) why.push(`it uses keywords the contract check refuses: ${refused.slice(0, 4).join(', ')}`);
  const docs = R.documents.get(file) ?? [];
  // A contract that names another by $id is held with the registered contract it names drawn in.
  const whole = docs.length ? inlined(schema, [...R.registered.keys()].map((k) => json(path.join(ROOT, k)))) : schema;
  for (const { file: f, doc } of docs) for (const p of problems(whole, doc).slice(0, 3)) why.push(`${f} ${p}`);
  return { file, held: why.length === 0, documents: docs.length, why };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const plan = process.argv[2];
  if (!plan) { console.error('usage: node tools/coverage/contracts.mjs <plan>'); process.exit(2); }
  const map = json(path.join(ROOT, 'docs/coverage', `${plan}.json`));
  const rec = recorder({ id: 'contracts', tool: 'tools/coverage/contracts.mjs', client: 'node' });
  const R = registries();
  let open = 0;
  for (const { design, name } of map.adopted.contracts) {
    const key = `${design}/${name}`, h = heldOf(design, name, R);
    if (!h.held) open += 1;
    rec?.contract(key, { file: h.file, held: h.held, documents: h.documents });
    console.log(`${key}: ${h.held ? 'held' : 'not held'} by ${h.file}, ${h.documents} document${h.documents === 1 ? '' : 's'}${h.why.length ? `\n  ${h.why.join('\n  ')}` : ''}`);
  }
  console.log(`${plan}: ${map.adopted.contracts.length - open}/${map.adopted.contracts.length} contracts held`);
  process.exitCode = open ? 1 : 0;
}
