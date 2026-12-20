// The IDE links catalogue answers. It never parses or evaluates an attachment.
import { canonical } from '../../sej/js/declaration.js';
import { checkDecision } from './qualification.js';
import { projectRequest, accepts } from '../../kernel/js/page-policy.js';

export async function readPageProject({ entry, files, attach, invoke, contract, kernel, controllerDigest }) {
  const inputs = new Map(), visiting = new Set(), done = new Map(), readings = [];
  const ports = {}, sources = {}, trace = {}, imports = [];
  let authority;
  for (const path of Object.keys(files).sort()) {
    if (/\.m?[jt]s$/.test(path)) inputs.set(path, await attach(path, files[path]));
  }
  async function link(path) {
    if (done.has(path)) return done.get(path);
    const file = inputs.get(path);
    if (!file || visiting.has(path)) throw Error('UNRESOLVED_PAGE_MODULE ' + path);
    visiting.add(path);
    const links = [...inputs.values()].filter(x => x.path !== path);
    const frontend = { includeSource: false, model: { names: {}, types: {}, failures: [] } };
    const { output: a, runId, code } = await invoke({ file, links, frontend });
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
      for (const step of src.steps) {
        if (!step.provider) continue;
        const fields = step.expression?.fields;
        if (step.provider !== 'embody' || !accepts(fields)) throw Error('PAGE_OPERATION ' + path + ' ' + step.name);
      }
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
  const modules = [...done].map(([path, written]) => ({ path, written }));
  const embody = kernel.hosts.find(h => h.id === 'embody');
  const contracts = { embody: { request: projectRequest, answer: embody.answer } };
  const profiles = { embody: { kernel: kernel.kernel.id, profile: kernel.kernel.id + '/embody',
    entry: 'kernel/js/controller.js#embody', digest: controllerDigest } };
  // Only the index is combined for the board. The frame receives the original module boundaries.
  return { written: { sources, trace, app: { ports, views: [] }, original: { imports }, holes: [] },
    readings, page: { entry, modules, profiles, contracts, authority } };
}
