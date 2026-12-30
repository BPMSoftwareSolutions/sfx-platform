// The IDE links catalogue answers. It never parses or evaluates an attachment.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { checkDecision } from './qualification.js';
import { projectRequest, waitRequest, refusedSteps } from '../../kernel/js/page-policy.js';
import { languageOf } from './syntax.js';

// A file the frontend reading reads into SEJ: a script or a typed script. Every other file is inventoried as data.
const readable = path => /\.m?[jt]s$/.test(path);
const frontendOf = () => ({ includeSource: false, model: { names: {}, types: {}, failures: [] } });

/** languages: the profiles a file's language is named by (data/languages.json's languages). */
export async function readPageProject({ entry, files, attach, invoke, contract, kernel, controllerDigest, languages }) {
  const inputs = new Map(), visiting = new Set(), done = new Map(), readings = [];
  const ports = {}, sources = {}, trace = {}, imports = [];
  let authority;
  if (!languages || typeof languages !== 'object') throw Error('PAGE_LANGUAGES');
  for (const path of Object.keys(files).sort()) {
    if (readable(path)) inputs.set(path, await attach(path, files[path]));
  }
  async function link(path) {
    if (done.has(path)) return done.get(path);
    const file = inputs.get(path);
    if (!file || visiting.has(path)) throw Error('UNRESOLVED_PAGE_MODULE ' + path);
    visiting.add(path);
    const links = [...inputs.values()].filter(x => x.path !== path);
    const { output: a, runId, code } = await invoke({ file, links, frontend: frontendOf() });
    const w = a?.written;
    if (w?.holes?.length) throw Error('INCOMPLETE_PAGE_MODULE ' + path + ' (' + w.holes.length + ')');
    if (!runId || a?.status !== 'WRITTEN' || a.code !== null || !w || a.file !== path ||
        a.reading?.digest !== file.digest || !w.controller?.module || !Array.isArray(w.holes) ||
        a.links?.length || w.controller.loads?.length || w.original.async)
      throw Error((a?.code || code || 'INCOMPLETE_PAGE_MODULE') + ' ' + path);
    const check = contract.forRevision(w.n);
    checkDecision(check, w.decision, w.n, a.authority);
    authority ??= a.authority;
    if (w.decision.finding || w.n < 39 || canonical(authority) !== canonical(a.authority) ||
        (/\.m?ts$/.test(path) && w.n < 40)) throw Error('PAGE_AUTHORITY ' + path);
    for (const b of w.controller.bindings) {
      if (!inputs.has(b.path) || inputs.get(b.path).digest !== b.digest) throw Error('PAGE_LINK ' + path);
      const dependency = await link(b.path);
      if (!b.sideEffect && !Object.hasOwn(dependency.original.out, b.name)) throw Error('PAGE_EXPORT ' + b.path);
      let imported = imports.find(i => i.file === path && i.to === b.path);
      if (!imported) {
        imported = { file: path, from: b.path, to: b.path, names: [] };
        imports.push(imported);
      }
      if (b.name) imported.names.push(b.name);
    }
    const { n, app, original, controller } = w;
    for (const [port, spec] of Object.entries(app.ports)) {
      const id = spec.source, src = w.sources[id];
      if (!src || id !== src.id || Object.hasOwn(sources, id) || check(src, 'source').length ||
          !Object.hasOwn(controller.entries, port) || controller.entries[port].async || controller.entries[port].generator)
        throw Error('PAGE_SOURCE ' + path);
      for (const step of refusedSteps(src)) throw Error('PAGE_OPERATION ' + path + ' ' + step.name);
      ports[id] = spec;
      sources[id] = src;
      trace[id] = w.trace[id].map(f => ({ ...f, file: path }));
    }
    if (!Object.hasOwn(app.ports, original.call) || Object.keys(w.sources).length !== Object.keys(app.ports).length)
      throw Error('PAGE_ENTRY ' + path);
    const written = { n, app, original, controller, sources: w.sources };
    done.set(path, written);
    readings.push({ path, digest: file.digest, runId });
    visiting.delete(path);
    return written;
  }
  await link(entry);
  // Every other file is read too, as project-facts.v1 inventories it: code a reading profile covers by the same reader, and every
  // other file as data. A construct no rule writes is a hole listed for the model, and it leaves its file unread. A file the reader
  // refuses is left unread with the reader's code. A file read whole beside the page is kept unlinked: the frame runs only what the
  // entry reaches.
  const entries = [], holes = [], unread = [], unlinked = [];
  for (const path of Object.keys(files).sort()) {
    const file = inputs.get(path) ?? await attach(path, files[path]);
    entries.push({ path, digest: file.digest, language: inputs.has(path) ? languageOf(languages, path) : null });
    if (!inputs.has(path) || done.has(path)) continue;
    const { output: a, runId, code } = await invoke({ file, links: [...inputs.values()].filter(x => x.path !== path), frontend: frontendOf() });
    const w = a?.written;
    if (!runId || a?.status !== 'WRITTEN' || a.code !== null || !w || a.file !== path || a.reading?.digest !== file.digest || !Array.isArray(w.holes)) {
      unread.push({ path, code: a?.code || code || 'NOT_WRITTEN' });
      continue;
    }
    readings.push({ path, digest: file.digest, runId });
    for (const h of w.holes) holes.push({ path, lines: [h.line, h.line], construct: h.node });
    if (w.holes.length) unread.push({ path, code: 'INCOMPLETE_MODULE' });
    else unlinked.push({ path, written: w });
  }
  const inventory = { files: entries.length, read: entries.length - unread.length, holes, complete: !unread.length, entries };
  const modules = [...done].map(([path, written]) => ({ path, written }));
  // Only the index is combined for the board. The frame receives the original module boundaries.
  return { written: { sources, trace, app: { ports, views: [] }, original: { imports }, holes: [] },
    readings, page: { entry, modules, ...pageHost(kernel, controllerDigest), authority }, inventory, unread, unlinked };
}

/** What the page's frame runs a project's steps with: the page kernel's own contract and profile, pinned by the controller's digest. A page that
 * waits for an answer also has the host its waits go through, and no other request reaches it. */
export function pageHost(kernel, controllerDigest, waits = false) {
  const requests = { embody: projectRequest, ...(waits ? { exchange: waitRequest } : {}) }, ids = Object.keys(requests);
  const contracts = Object.fromEntries(ids.map(id => [id, { request: requests[id], answer: kernel.hosts.find(h => h.id === id).answer }]));
  const profiles = Object.fromEntries(ids.map(id => [id, { kernel: kernel.kernel.id, profile: kernel.kernel.id + '/' + id,
    entry: 'kernel/js/controller.js#' + id, digest: controllerDigest }]));
  return { profiles, contracts };
}

export const PAGE_LINKS = 'scenarios/page.json';

// Keep the reader's module boundaries, never a second copy of executable SEJ.
// The digest covers the *complete* original page, including every source and the host.
export function pageLinks(page) {
  const { entry, authority } = page;
  const modules = page.modules.map(({ path, written: { n, app, original, controller } }) =>
    ({ path, n, app, original, controller }));
  return { contractId: 'project-page-links.v1', entry, authority, modules, digest: sha256(canonical(page)) };
}

export function linkedPage(D, controllerDigest) {
  const links = JSON.parse(D.pageText), { entry, authority } = links, world = D.answered.world;
  const seen = new Set(), loaded = new Map();
  if (links.contractId !== 'project-page-links.v1' || entry !== D.project.from.entry ||
      links.modules.at(-1)?.path !== entry) throw Error('PAGE_ENTRY');
  const modules = links.modules.map(({ path, n, app, original, controller }) => {
    const m = world.modules.find(x => x.path === path);
    if (!m || loaded.has(path) || m.digest !== sha256(D.code[path]) || !controller.module ||
        controller.loads.length || original.async || original.call !== m.start || n !== authority.revision ||
        canonical(original.out) !== canonical(m.out) || canonical(controller.bindings) !== canonical(m.imports))
      throw Error('PAGE_MODULE');
    for (const b of m.imports) if (loaded.get(b.path) !== b.digest) throw Error('PAGE_LINK');
    const sources = {};
    for (const [port, { source }] of Object.entries(app.ports)) {
      const src = world.sources[source], row = controller.entries[port];
      if (!src || seen.has(source) || source !== src.id || !Object.hasOwn(m.lines, source) ||
          !row || row.async || row.generator) throw Error('PAGE_SOURCE');
      if (refusedSteps(src).length) throw Error('PAGE_OPERATION');
      seen.add(source);
      sources[source] = src;
    }
    if (!Object.hasOwn(app.ports, original.call)) throw Error('PAGE_ENTRY');
    loaded.set(path, m.digest);
    return { path, written: { n, app, original, controller, sources } };
  });
  const page = { entry, modules, ...pageHost(D.pageKernel, controllerDigest), authority };
  if (sha256(canonical(page)) !== links.digest) throw Error('STALE_PAGE');
  return page;
}
