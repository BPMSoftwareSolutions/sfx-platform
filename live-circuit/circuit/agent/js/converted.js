// @ts-check
/**
 * A file of the list converted on the person's word: what it is sent with, and what comes back as the document's screen draws it. The rules
 * read and write it in parse-frontend-syntax. Nothing here reads code: the links only say which files go with it.
 *
 *   linksIn(text)                    each module a file links to by a static import or export, as it names it
 *   closureOf(path, read)            the file with every file it links to, each read once
 *   convertedOf({ answer, code, path, linked })   the writing as the document's screen draws a document
 *   leftOf(d)                        what the rules left as code, by the kind of syntax, the most first
 */
import { sha256 } from '../../sej/js/declaration.js';

/** Static links only: an import of its own line or lines, or an export from another module. @param {string} text @returns {string[]} */
export function linksIn(text) {
  const out = new Set();
  for (const m of text.matchAll(/^\s*(?:import|export)\b[^;'"]*?(?:\bfrom\s*)?(['"])([^'"\n]+)\1/gm)) out.add(m[2]);
  return [...out];
}

/** Where a link leads, under /circuit/, or null when it leaves it. @param {string} path @param {string} link */
export function linkedPath(path, link) {
  const bare = link.split(/[?#]/, 1)[0];
  if (!/^(\.{1,2}\/|\/circuit\/)/.test(bare) || !/\.m?js$/.test(bare)) return null;
  const at = new URL(bare, `http://app/circuit/${path}`).pathname;
  return at.startsWith('/circuit/') ? at.slice('/circuit/'.length) : null;
}

/**
 * The file with every file it links to, each read once. One that can't be read is left out: the reader says which it needed.
 * @param {string} path @param {(path: string) => Promise<string | null>} read @param {(n: number) => void} [progress]
 * @returns {Promise<Map<string, string>>}
 */
export async function closureOf(path, read, progress = () => {}) {
  /** @type {Map<string, string>} */
  const held = new Map();
  const seen = new Set([path]);
  for (let next = [path]; next.length;) {
    const texts = await Promise.all(next.map(async (p) => /** @type {[string, string | null]} */ ([p, await read(p)])));
    next = [];
    for (const [p, text] of texts) {
      if (text == null) continue;
      held.set(p, text);
      for (const link of linksIn(text)) {
        const to = linkedPath(p, link);
        if (to && !seen.has(to)) { seen.add(to); next.push(to); }
      }
    }
    progress(held.size);
  }
  return held;
}

/**
 * What the rules wrote, as the document's screen draws a document. It has no proof, no approval and no spec yet, and never says it has.
 * @param {{ answer: any, code: string, path: string, run: string | null }} o
 */
export function convertedOf({ answer, code, path, run }) {
  const { written, file, reading } = answer, { app, original, sources, trace, holes } = written;
  // A library is its exported functions. A class is its ports and, where it draws, its view.
  const library = original.kind === 'library';
  const functions = library ? original.construct.filter((/** @type {any} */ c) => c.type !== 'value') : [...Object.values(app.ports).filter((/** @type {any} */ p) => p.source), ...(app.views ?? [])];
  const sourceOf = (/** @type {any} */ c) => (library ? app.ports[c.port]?.source : c.source) ?? null;
  // The sources its ports start stand first, in the order the file exports them, then what those run.
  const first = [...Object.values(app.ports), ...(app.views ?? [])].map((/** @type {any} */ p) => p.source).filter((/** @type {any} */ id) => id && sources[id]);
  const order = [...new Set([...first, ...Object.keys(sources)])];
  return {
    id: path.replace(/\.m?js$/, ''), path, file, run, code, digest: reading?.digest ?? sha256(code), bytes: new TextEncoder().encode(code).length,
    kind: original.kind, revision: written.n, order, sources, ports: app.ports, views: app.views ?? [], original, trace, holes, callers: {}, unresolved: answer.links ?? [],
    // The circuits of the files it links to, which its own steps run: as the reader wrote them, never drawn as its own.
    linked: answer.linked?.sources ?? {},
    ...(written.controller ? { bindings: written.controller.bindings, entries: written.controller.entries,
      ...(written.controller.probes ? {probes:written.controller.probes} : {}) } : {}),
    members: reading?.members ?? [],
    ...(reading?.sourceReading ? { sourceReading: reading.sourceReading } : {}),
    ...(written.circuits ? { circuits: written.circuits } : {}),
    functions: functions.length, whole: functions.filter((/** @type {any} */ c) => sourceOf(c) && !holes.some((/** @type {any} */ h) => h.source === sourceOf(c))).length,
    fixtures: [], examples: [], retained: [],
  };
}

/** @param {any} d @returns {{ kind: string, count: number, lines: number[], sources: string[] }[]} */
export function leftOf(d) {
  /** @type {Map<string, { kind: string, count: number, lines: number[], sources: string[] }>} */
  const by = new Map();
  for (const h of d.holes) {
    const kind = h.node ?? h.kind, x = by.get(kind) ?? { kind, count: 0, lines: [], sources: [] };
    x.count++;
    if (!x.lines.includes(h.line)) x.lines.push(h.line);
    if (h.source && !x.sources.includes(h.source)) x.sources.push(h.source);
    by.set(kind, x);
  }
  return [...by.values()].map((x) => ({ ...x, lines: x.lines.sort((a, b) => a - b) })).sort((a, b) => b.count - a.count || a.kind.localeCompare(b.kind));
}
