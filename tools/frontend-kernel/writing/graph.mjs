// Read static links through the declared parser and pass only verified SEJ
// export bindings to the writer. Client source is always parser data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { CIRCUIT_FILES } from '../../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT, mine } from '../compose.mjs';
import { attachmentOf } from './attachment.mjs';

const circuitPrefix = '/circuit/';
const scripts = file => file.endsWith('.js') || file.endsWith('.mjs');
const tests = file => file.endsWith('.test.js') || file.endsWith('.test.mjs');
const text = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const livePath = (file, specifier) => {
  const address = specifier.split(/[?#]/, 1)[0];
  if (address.includes('\\')) return;
  let relative;
  if (address.startsWith(circuitPrefix)) relative = path.posix.normalize(address.slice(circuitPrefix.length));
  else if (address.startsWith('./') || address.startsWith('../'))
    relative = path.posix.join(path.posix.dirname(file), address);
  if (!relative || path.posix.isAbsolute(relative) || relative === '..' ||
      relative.startsWith('../') || relative.startsWith('retirement/')) return;
  return relative;
};

function* testFiles(dir = '') {
  for (const entry of fs.readdirSync(path.join(CIRCUIT, dir), { withFileTypes: true })) {
    const file = path.posix.join(dir, entry.name);
    if (entry.isDirectory() && file !== 'retirement') yield* testFiles(file);
    else if (entry.isFile() && tests(file)) yield file;
  }
}

// Whole modules link as scenarios. A separate, declaration-only reading can
// contribute a closed expression for a named import, never a partial module.
function exportsOf(answer, selected) {
  const written = answer?.written;
  if (written?.original.kind !== 'library' || !written.original.construct.length) return;
  if (!selected && written.holes.length) return;
  if (selected && written.holes.some(h => h.source.endsWith('-initialize') && h.node !== 'ImportSpecifier')) return;
  const descriptors = new Map(written.original.construct.map(entry => [entry.port, entry]));
  const bindings = [];
  for (const [name, port] of Object.entries(written.original.out)) {
    if (selected && !selected.has(name)) continue;
    const descriptor = descriptors.get(port);
    const { source } = written.app.ports[port] ?? {};
    if (!descriptor || !source || !written.sources[source] || !written.trace[source]?.length) return;
    const { type, params } = descriptor;
    if (type !== 'function' && type !== 'value') return;
    const { steps, named, outcomes } = written.sources[source];
    const pure = type === 'function' && !descriptor.returnArgument && !descriptor.projectArguments &&
      steps.length === 1 && steps[0].expression && !steps[0].runs && !steps[0].provider &&
      outcomes.length === 1 && outcomes[0].when === true && outcomes[0].classification === 'success';
    const constant = written.n >= 22 && type === 'value' && steps.length === 1 &&
      steps[0].expression?.op === 'object' && Number.isFinite(steps[0].expression.fields.value) &&
      outcomes.length === 1 && outcomes[0].when === true && outcomes[0].classification === 'success';
    if (selected && ((!pure && !constant) || written.holes.some(h => h.source === source))) return;
    bindings.push([name, { source, params: params.map(param => param.name), type,
      ...(constant ? { number: steps[0].expression.fields.value } : {}),
      ...(pure ? { transform: { expression: steps[0].expression, named: named ?? [] } } : {}),
      ...(outcomes.some(o => o.classification === 'failure') ? { fallible: true } : {}) }]);
  }
  if (bindings.length !== (selected?.size ?? descriptors.size)) return;
  return Object.fromEntries(bindings);
}

// From revision 25 a name links by itself: its function was written whole, whatever else its file still holds as code.
function exportsAlone(answer, names) {
  const written = answer?.written;
  if (written?.original.kind !== 'library') return {};
  const bindings = {};
  for (const name of names) {
    const port = written.original.out[name], descriptor = written.original.construct.find(entry => entry.port === port);
    const id = written.app.ports[port]?.source, source = id && written.sources[id];
    if (!descriptor || !source || descriptor.type !== 'function' || descriptor.returnArgument || descriptor.projectArguments || !written.trace[id]?.length) continue;
    if (!descriptor.params.every(param => param.mode === 'value') || written.holes.some(h => h.source === id)) continue;
    const { steps, named, outcomes } = source;
    const pure = steps.length === 1 && steps[0].expression && !steps[0].runs && !steps[0].provider &&
      outcomes.length === 1 && outcomes[0].when === true && outcomes[0].classification === 'success';
    bindings[name] = { source: id, params: descriptor.params.map(param => param.name), type: descriptor.type,
      ...(pure ? { transform: { expression: steps[0].expression, named: named ?? [] } } : {}),
      ...(outcomes.some(o => o.classification === 'failure') ? { fallible: true } : {}) };
  }
  return bindings;
}

function addRuns(written, linked) {
  const { sources, trace } = written;
  const queue = Object.values(sources);
  for (const source of queue) {
    for (const { runs } of source.steps) {
      if (!runs) continue;
      const candidates = linked.get(runs) ?? [];
      const child = candidates[0];
      const present = Object.hasOwn(sources, runs);
      if (present && !child) continue;
      assert(child, 'No declared source for ' + runs);
      const [executable, credit] = child;
      for (const [other, otherTrace] of candidates)
        assert(isDeepStrictEqual(executable, other) && isDeepStrictEqual(credit, otherTrace), 'Conflicting source ' + runs);
      if (present) {
        assert(isDeepStrictEqual(executable, sources[runs]) && isDeepStrictEqual(credit, trace[runs]), 'Conflicting source ' + runs);
        continue;
      }
      sources[runs] = executable;
      trace[runs] = credit;
      queue.push(executable);
    }
  }
}

const latestOf = reader => reader.mechanics?.writes.revisions.at(-1).n ?? 0;

export async function graphOf(reader, targets) {
  const assets = new Set([...CIRCUIT_FILES.keys()].filter(route => route.startsWith(circuitPrefix))
    .map(route => route.slice(circuitPrefix.length)).filter(file => !file.startsWith('retirement/')
      // A page's part stands as SEJ alone: it has no source to read.
      && !(CIRCUIT_FILES.get(circuitPrefix + file)[0].endsWith('.sej.json') && !fs.existsSync(path.join(CIRCUIT, 'retirement', file)))));
  const ids = new Map();
  const paths = new Map();
  function add(relative, id = 'client/' + relative) {
    if (ids.has(relative)) return;
    const active = path.join(CIRCUIT, relative);
    const retired = path.join(CIRCUIT, 'retirement', relative);
    const location = fs.existsSync(active) ? active : retired;
    assert(fs.existsSync(location), 'Missing client source ' + relative);
    ids.set(relative, id);
    paths.set(id, location);
  }
  for (const folder of mine('data/inventory.json').folders)
    for (const [name] of folder.files) add(path.posix.join(folder.path, name), folder.id + '/' + name);
  for (const file of assets) if (scripts(file)) add(file);
  for (const file of testFiles()) add(file);

  const files = new Map();
  const users = new Map();
  const roots = ['boot', 'kernel', 'hosts', 'stand-in'].map(entry => ids.get('kernel/js/' + entry + '.js'));
  // A single-file read only needs the forward dependency closure and the
  // kernel bootstrap. A proof still requires every possible reverse import.
  function indexSource(relative, id, pending) {
    if (files.has(id)) return;
    const source = text(paths.get(id));
    let imports;
    try {
      imports = reader.index(id, source).map(item => ({ ...item, relative: livePath(relative, item.specifier) }));
    } catch (error) {
      throw Error('Cannot index ' + id, { cause: error });
    }
    files.set(id, { source, imports });
    for (const item of imports) {
      if (item.relative && !ids.has(item.relative) && scripts(item.relative) &&
          fs.existsSync(path.join(CIRCUIT, item.relative))) add(item.relative);
      const dependency = ids.get(item.relative);
      if (!dependency) continue;
      if (pending) pending.set(item.relative, dependency);
      if (!users.has(dependency)) users.set(dependency, new Map());
      const callers = users.get(dependency);
      if (!callers.has(id)) callers.set(id, new Set());
      for (const binding of item.bindings) callers.get(id).add(binding.name);
    }
  }
  let indexedAll = false;
  function indexAll() {
    if (indexedAll) return;
    for (const [relative, id] of ids) indexSource(relative, id);
    indexedAll = true;
  }
  if (targets) {
    const wanted = new Set([...roots, ...targets]);
    const pending = new Map([...ids].filter(([, id]) => wanted.has(id)));
    for (const [relative, id] of pending) indexSource(relative, id, pending);
  } else indexAll();

  function fileOf(id) {
    const file = files.get(id);
    if (!file) throw Error('Unknown frontend source ' + id);
    return file;
  }
  const dependencies = new Map([...files].map(([id, file]) =>
    [id, file.imports.map(item => ids.get(item.relative)).filter(Boolean)]));
  const bootstrap = new Set();
  function protect(id) {
    if (bootstrap.has(id)) return;
    bootstrap.add(id);
    for (const dependency of dependencies.get(id)) protect(dependency);
  }
  for (const entry of roots) protect(entry);

  // Cycles are never fed back into the writer as successful dependency links.
  // Discover them by testing reachability within the static import graph.
  const cycle = new Set();
  for (const id of files.keys()) {
    const seen = new Set();
    function reachesId(node) {
      if (node === id) return true;
      if (seen.has(node)) return false;
      seen.add(node);
      return dependencies.get(node).some(reachesId);
    }
    if (dependencies.get(id).some(reachesId)) cycle.add(id);
  }

  const answers = new Map(), unresolved = new Map();
  const inert = new Map(), importsOf = new Map(), libraries = new Map();
  function declarationsOnly(id) {
    if (inert.has(id)) return inert.get(id);
    const { source, imports } = fileOf(id);
    inert.set(id, false);
    const ok = !cycle.has(id) && reader.declarationsOnly?.(id, source) &&
      imports.every(item => {
        const child = ids.get(item.relative);
        const out = answers.get(child)?.written?.original?.out;
        return out && item.bindings.length && item.bindings.every(b => Object.hasOwn(out, b.name)) &&
          declarationsOnly(child);
      });
    inert.set(id, ok);
    return ok;
  }
  // The conversation names only the requested file's sources. Attach the
  // dependency closure after writing them, without retyping imported helpers.
  // The file with every file it links to, as the app attaches them.
  const relativeOf = new Map([...ids].map(([relative, id]) => [id, relative]));
  const attached = id => attachmentOf({ name: id, path: relativeOf.get(id), source: fileOf(id).source });
  const merged = linked => writing => ({ ...writing, sources: { ...writing.sources, ...linked?.sources }, trace: { ...writing.trace, ...linked?.trace } });
  let every = null;
  function everyFile() {
    const [first, ...rest] = [...files.keys()];
    every ??= reader.linked({ file: attached(first), links: rest.map(attached), every: true }).every;
    return every;
  }
  function write(id, frontend) {
    if (!dependencies.has(id)) throw Error('Source outside the requested dependency closure: ' + id);
    if (reader.linked) {
      const closure = new Set([id]);
      for (const one of closure) for (const dependency of dependencies.get(one)) closure.add(dependency);
      closure.delete(id);
      const { linked, links = [], ...answer } = frontend ? reader.linked({ file: attached(id), links: [...closure].map(attached), frontend }) : everyFile()[id];
      unresolved.set(id, links);
      return { answer, complete: merged(linked) };
    }
    const { source, imports } = fileOf(id);
    const links = Object.create(null);
    const linked = new Map();
    const bySpecifier = new Map();
    for (const item of imports) {
      if (!bySpecifier.has(item.specifier)) bySpecifier.set(item.specifier, []);
      bySpecifier.get(item.specifier).push(item);
    }
    const blocked = [];
    unresolved.set(id, blocked);
    for (const [specifier, records] of bySpecifier) {
      const dependency = ids.get(records[0].relative);
      const reason = !dependency ? 'outside graph' : cycle.has(dependency) ? 'cycle' :
        records.some(item => !item.bindings.length) ? 'side effects' :
        records.some(item => item.bindings.some(binding => binding.name === '*')) ? 'namespace' : '';
      if (reason) {
        blocked.push({ dependency: dependency ?? specifier, reason });
        continue;
      }
      const names = new Set(records.flatMap(item => item.bindings.map(binding => binding.name)));
      let answer = read(dependency);
      let available = exportsOf(answer);
      if (!available && declarationsOnly(dependency)) {
        if (!libraries.has(dependency)) libraries.set(dependency, reader.read(dependency,
          fileOf(dependency).source, undefined, importsOf.get(dependency), true));
        answer = libraries.get(dependency);
        available = exportsOf(answer, names);
      }
      if (!available || [...names].some(name => !Object.hasOwn(available, name))) {
        const alone = latestOf(reader) >= 25 ? exportsAlone(read(dependency), names) : {}, left = [...names].filter(name => !Object.hasOwn(alone, name));
        if (left.length) blocked.push({ dependency, reason: available ? 'missing export' : 'incomplete dependency' });
        if (left.length === names.size) continue;
        available = alone;
        answer = read(dependency);
        for (const name of left) names.delete(name);
      }
      links[specifier] = Object.fromEntries([...names].map(name => [name, available[name]]));
      for (const [key, child] of Object.entries(answer.written.sources)) {
        if (!linked.has(key)) linked.set(key, []);
        linked.get(key).push([child, answer.written.trace[key]]);
      }
    }
    importsOf.set(id, links);
    const answer = reader.read(id, source, frontend, links);
    function complete(writing) {
      const result = { ...writing, sources: { ...writing.sources }, trace: { ...writing.trace } };
      addRuns(result, linked);
      return result;
    }
    return { answer, complete };
  }
  function read(id) {
    if (answers.has(id)) return answers.get(id);
    const { answer, complete } = write(id);
    if (answer.written) answer.written = complete(answer.written);
    answers.set(id, answer);
    return answer;
  }

  return {
    read, write, paths, bootstrap, cycle,
    index: id => fileOf(id).imports,
    // An explicit write resolves the requested module's measured imports.
    // Don't overwrite those diagnostics with a declaration-only graph read.
    unresolved(id) { if (!unresolved.has(id)) read(id); return unresolved.get(id); },
    imports: id => [...new Set(fileOf(id).imports.map(item => item.relative)
      .filter(file => assets.has(file) || ids.has(file)))].sort(),
    callers(id) {
      fileOf(id);
      indexAll();
      const callers = users.get(id) ?? new Map();
      return Object.fromEntries([...callers.keys()].sort().map(caller => [caller, [...callers.get(caller)].sort()]));
    },
  };
}
