// @ts-check
/**
 * A project as Project code reads it from its kept files, pure: its place in the person's list, and what its own document declares, each
 * member held to the project contract (agent/frontend/contracts/project.schema.json). Nothing here parses, reads into circuits or runs any
 * code of a project, and nothing here names a project, a file, a provider or a property: they are the project's data.
 *
 *   projectFrom(record, files, contract, kernels) → { P, refused }   the project, and each member of its document that doesn't hold
 *   slugOf(name) → id                                                a name as an id
 *   DECLARED                                                         the file a project keeps its own document in, beside its code
 */
import { sha256 } from '../../sej/js/declaration.js';
import { problems } from '../../contract-check.js';

/** A name as an id. @param {string} name */
export const slugOf = (name) => `${/^[^a-z]/i.test(name) ? 'p-' : ''}${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
/** What a project declares about itself, each held to its own member of the project contract. */
const DECLARES = ['id', 'entry', 'intent', 'operations', 'examples', 'fixtures', 'live', 'page', 'github'];
/**
 * A coding agent project as Project code opens it: the place's record of it (list-agent-conversations), and its draft, the files it holds with
 * every edit line folded over them. What it declares about itself (its entry, intent, operations, examples, fixtures and live grant) is its
 * own document among its files, the declaration (DECLARED below), each member held to the project contract; a member that isn't declared,
 * or doesn't hold, is read as nothing declared, and said. Only its code is a file it opens. Nothing here reads or runs any code.
 * @param {any} record { projectId, name } @param {Record<string, string>} files the draft @param {any} contract the project contract
 * @param {{ kernels: any, profiles: any }} kernels the kernels every provider can stand under
 * @returns {{ P: any, refused: string[] }}
 */
export function projectFrom(record, files, contract, kernels) {
  /** @type {any} */
  let own = {};
  const refused = [];
  if (DECLARED in files) {
    try {
      own = JSON.parse(files[DECLARED]);
      if (!own || typeof own !== 'object' || Array.isArray(own)) throw Error('Invalid project document');
    } catch { refused.push(DECLARED); own = {}; }
  }
  for (const k of DECLARES) if (k in own && problems({ $defs: contract.$defs, ...contract.properties[k] }, own[k]).length) { refused.push(k); delete own[k]; }
  // The files it opens: its code, and its declaration, which the person edits like any other.
  const code = Object.fromEntries(Object.entries(files).filter(([f]) => f === DECLARED || /\.m?[jt]s$/.test(f)));
  // An edit line ends with LF. Restore a missing final newline only when
  // removing that added LF reproduces the original verified bytes.
  for (const { path, digest } of own.github?.sources ?? []) {
    const text = code[path];
    if (text?.endsWith('\n') && sha256(text.slice(0, -1)) === digest) code[path] = text.slice(0, -1);
  }
  const first = Object.keys(code).filter((f) => f !== DECLARED).sort()[0] ?? null, operations = own.operations ?? [];
  const P = {
    // What its circuits are named by (sales-dashboard-draw): its own id where it declares one, which renaming it leaves alone, else its name.
    ...(own.page === true ? { page: true } : {}),
    ...(own.github ? { github: own.github } : {}),
    slug: own.id ?? slugOf(record.name),
    // A project's revisions are counted from its first: each is numbered the last plus one.
    id: record.projectId, name: record.name, glyph: 'cube', about: '', revision: 1, entry: own.entry ?? first, open: own.entry && own.entry in code ? own.entry : first ?? (DECLARED in code ? DECLARED : null),
    texts: code, intent: own.intent ?? { asks: '', only: '', outcomes: [], properties: [] }, operations, examples: own.examples ?? {},
    fixtures: (own.fixtures ?? []).map((/** @type {any} */ f) => { const { added: _, ...rest } = f; return rest; }), live: own.live ?? null, names: {},
    contracts: Object.fromEntries(operations.map((/** @type {any} */ o) => [o.provider, { request: o.request, answer: o.answer }])),
    kernels: { kernels: kernels.kernels, profiles: { ...kernels.profiles, ...Object.fromEntries(operations.map((/** @type {any} */ o) => [o.provider, { kernel: o.kernel }])) } },
  };
  if (own.page) {
    if (P.fixtures.length || P.live || operations.length) refused.push('page');
    P.fixtures = [];
    P.live = null;
  }
  return { P, refused };
}
/** The file a project keeps its own declaration in, beside its code. */
export const DECLARED = 'project.json';
