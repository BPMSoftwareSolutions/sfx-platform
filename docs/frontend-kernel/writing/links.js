// Read one file with the files it links to, in one request. The caller attaches
// the files, and each is measured here before it is read (measure.js). Each is
// parser data: nothing attached is loaded or evaluated. respond is the answer
// this same program gives for one file, so a linked file is read and written
// exactly as it is when it is asked for alone. Unless the caller names a
// revision, every file is written by the newest one the mapping holds.
(function link(request) {
  // The writer reads its own request by name, so each reading stands in its place.
  const respond = asked => globalThis.respond(globalThis.request = asked);
  if (!Array.isArray(request.links)) return respond(request);
  let own, attached;
  try { [own, ...attached] = [request.file, ...request.links].map(globalThis.measured); }
  catch (error) {
    if (!error.refused) throw error;
    return { contractId: 'agent-occurrence.v1', command: 'read-code-into-circuit', status: 'REFUSED', code: error.refused };
  }
  const { path: root, ...subject } = own, { file: _, links, frontend, project, ...shared } = request;
  const files = new Map([[root, subject], ...attached.map(({ path, ...x }) => [path, x])]);
  const folded = (path, specifier) => {
    const address = specifier.split(/[?#]/, 1)[0];
    const own = '/circuit/';
    const parts = address.startsWith(own) ? address.slice(own.length).split('/')
      : /^\.{1,2}\//.test(address) ? [...path.split('/').slice(0, -1), ...address.split('/')] : null;
    if (!parts || address.includes('\\')) return null;
    const out = [];
    for (const part of parts) {
      if (part === '' || part === '.') continue;
      if (part !== '..') out.push(part);
      else if (!out.length) return null;
      else out.pop();
    }
    return out.join('/');
  };
  const imports = new Map();
  for (const [path, x] of files) {
    let found;
    try { found = respond({ ...shared, file: x.file, source: x.source, moduleIndex: true }); }
    catch (error) { if (error instanceof SyntaxError) found = []; else throw error; }
    imports.set(path, found.map(item => ({ ...item, path: folded(path, item.specifier) })));
  }
  const dependencies = path => imports.get(path).map(item => item.path).filter(p => files.has(p));
  const cycle = new Set();
  for (const path of files.keys()) {
    const seen = new Set();
    const reaches = node => node === path || !seen.has(node) && (seen.add(node), dependencies(node).some(reaches));
    if (dependencies(path).some(reaches)) cycle.add(path);
  }
  const revision = shared.mapping.writes.revisions.at(-1).n;
  const plain = { revision, includeSource: false, model: { names: {}, failures: [], types: {} } };
  const read = (path, asked, bound, more) => {
    const x = files.get(path);
    return respond({ ...shared, ...x, frontend: asked, links: bound ?? {}, linkOnly: false, ...more });
  };

  // Whole files link as scenarios. A separate reading of declarations alone can
  // give a closed expression for a named import, never a part of a file.
  function exportsOf(answer, selected) {
    const written = answer && answer.written;
    if (!written || written.original.kind !== 'library' || !written.original.construct.length) return null;
    if (!selected && written.holes.length) return null;
    if (selected && written.holes.some(h => h.source.endsWith('-initialize') && h.node !== 'ImportSpecifier')) return null;
    const descriptors = new Map(written.original.construct.map(entry => [entry.port, entry]));
    const bindings = [];
    for (const [name, port] of Object.entries(written.original.out)) {
      if (selected && !selected.has(name)) continue;
      const descriptor = descriptors.get(port), { source: id } = written.app.ports[port] ?? {};
      if (!descriptor || !id || !written.sources[id] || !written.trace[id] || !written.trace[id].length) return null;
      const { type, params } = descriptor;
      if (type !== 'function' && type !== 'value') return null;
      const { steps, named, outcomes } = written.sources[id];
      const one = outcomes.length === 1 && outcomes[0].when === true && outcomes[0].classification === 'success';
      const pure = type === 'function' && !descriptor.returnArgument && !descriptor.projectArguments &&
        steps.length === 1 && steps[0].expression && !steps[0].runs && !steps[0].provider && one;
      const constant = written.n >= 22 && type === 'value' && steps.length === 1 && steps[0].expression?.op === 'object' &&
        Number.isFinite(steps[0].expression.fields.value) && one;
      if (selected && (!pure && !constant || written.holes.some(h => h.source === id))) return null;
      bindings.push([name, { source: id, params: params.map(param => param.name), type,
        ...(constant ? { number: steps[0].expression.fields.value } : {}),
        ...(pure ? { transform: { expression: steps[0].expression, named: named ?? [] } } : {}),
        ...(outcomes.some(o => o.classification === 'failure') ? { fallible: true } : {}) }]);
    }
    return bindings.length === (selected ? selected.size : descriptors.size) ? Object.fromEntries(bindings) : null;
  }
  // From revision 25 a name links by itself. What it runs was written whole,
  // and anything in its file that is left as code is not part of it.
  function exportsAlone(answer, names) {
    const written = answer && answer.written;
    if (!written || written.original.kind !== 'library') return {};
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
  const answers = new Map(), inert = new Map(), boundOf = new Map(), libraries = new Map();
  function declarationsOnly(path) {
    if (inert.has(path)) return inert.get(path);
    inert.set(path, false);
    const initialized = !cycle.has(path) && read(path, plain, {}, { checkInitialization: true }).written?.original;
    const ok = !!initialized && initialized.kind === 'initialization' && initialized.inert === true &&
      imports.get(path).every(item => {
        const out = answers.get(item.path)?.written?.original?.out;
        return out && item.bindings.length > 0 && item.bindings.every(b => Object.hasOwn(out, b.name)) && declarationsOnly(item.path);
      });
    inert.set(path, ok);
    return ok;
  }
  // From revision 26 a ring of files that link to each other is read in rounds.
  // Each round can link what the one before it wrote whole, until none adds
  // anything. A function that truly calls itself through the ring never is.
  const rings = revision >= 26;
  function write(path, asked) {
    const { bound, linked, blocked } = linksOf(path);
    return { answer: read(path, asked, bound), linked, blocked };
  }
  function linksOf(path) {
    const bound = Object.create(null), linked = new Map(), blocked = [], bySpecifier = new Map();
    for (const item of imports.get(path)) bySpecifier.set(item.specifier, [...(bySpecifier.get(item.specifier) ?? []), item]);
    for (const [specifier, records] of bySpecifier) {
      const to = records[0].path;
      const reason = !files.has(to) ? 'outside graph' : cycle.has(to) && !rings ? 'cycle'
        : records.some(item => !item.bindings.length) ? 'side effects'
          : records.some(item => item.bindings.some(b => b.name === '*')) ? 'namespace' : '';
      if (reason) { blocked.push({ dependency: files.get(to)?.file ?? specifier, reason }); continue; }
      const names = new Set(records.flatMap(item => item.bindings.map(b => b.name)));
      let answer = whole(to), available = exportsOf(answer);
      if (!available && declarationsOnly(to)) {
        if (!libraries.has(to)) libraries.set(to, read(to, plain, boundOf.get(to), { linkOnly: true }));
        answer = libraries.get(to);
        available = exportsOf(answer, names);
      }
      if (!available || [...names].some(name => !Object.hasOwn(available, name))) {
        const alone = revision >= 25 ? exportsAlone(whole(to), names) : {}, left = [...names].filter(name => !Object.hasOwn(alone, name));
        if (left.length) blocked.push({ dependency: files.get(to).file, reason: available ? 'missing export' : 'incomplete dependency', ...(revision >= 25 ? { names: left } : {}) });
        if (left.length === names.size) continue;
        available = alone;
        answer = whole(to);
        for (const name of left) names.delete(name);
      }
      bound[specifier] = Object.fromEntries([...names].map(name => [name, available[name]]));
      for (const [id, child] of Object.entries(answer.written.sources)) if (!linked.has(id)) linked.set(id, [child, answer.written.trace[id]]);
    }
    boundOf.set(path, bound);
    return { bound, linked, blocked };
  }
  // A source another file owns stands with its own trace, once, under its own name.
  function complete(written, linked) {
    const sources = { ...written.sources }, trace = { ...written.trace }, queue = Object.values(sources);
    for (const source of queue) for (const { runs } of source.steps) {
      if (!runs || Object.hasOwn(sources, runs)) continue;
      const child = linked.get(runs);
      if (!child) throw Error('No declared source for ' + runs);
      [sources[runs], trace[runs]] = child;
      queue.push(child[0]);
    }
    return { ...written, sources, trace };
  }
  function settle() {
    const order = [], seen = new Set();
    (request.every ? [...files.keys()] : [root]).forEach((function visitFile(path) {
      if (seen.has(path)) return;
      seen.add(path);
      dependencies(path).forEach(visitFile);
      order.push(path);
    }));
    const held = new Map();
    for (let round = 0, more = true; more && round < 12; round++) {
      more = false;
      for (const path of order) {
        const { bound } = linksOf(path), key = JSON.stringify(Object.entries(bound).map(([from, names]) => [from, Object.keys(names).sort()]));
        if (held.get(path) === key) continue;
        held.set(path, key);
        answers.set(path, read(path, plain, bound));
        more = true;
      }
    }
  }
  // Each source belongs to one file, and stands as that file was last written.
  function owned() {
    const all = new Map();
    for (const answer of [...answers.values(), ...libraries.values()])
      for (const [id, source] of Object.entries(answer.written?.sources ?? {})) if (!all.has(id)) all.set(id, [source, answer.written.trace[id]]);
    return all;
  }
  function whole(path) {
    if (rings) return answers.get(path);
    if (answers.has(path)) return answers.get(path);
    const { answer, linked } = write(path, plain);
    const done = answer.written ? { ...answer, written: complete(answer.written, linked) } : answer;
    answers.set(path, done);
    return done;
  }
  // What a linked file holds is never reported, so only the file asked about is searched for its mechanics.
  const { detect } = globalThis;
  globalThis.detect = () => null;
  if (rings) settle();
  else for (const item of imports.get(root)) if (files.has(item.path) && !cycle.has(item.path)) whole(item.path);
  globalThis.detect = detect;
  const outside = (written, blocked) => {
    // What its functions run in other files, so each can be opened and run where it is called.
    const its = new Set(Object.keys(written.sources)), { sources, trace } = complete(written, owned());
    const away = all => Object.fromEntries(Object.entries(all).filter(([id]) => !its.has(id)));
    return { links: blocked, linked: { sources: away(sources), trace: away(trace) } };
  };
  // The whole list at once, for the tools that count what the rules reach.
  if (request.every) return { every: Object.fromEntries([...files].map(([path, x]) => {
    const answer = answers.get(path), { blocked } = linksOf(path);
    return [x.file, { ...answer, ...(answer.written ? outside(answer.written, blocked) : {}) }];
  })) };
  // A project's files are read together: the one asked about, and any it links to in its own place.
  const { parser } = shared.mapping;
  shared.path = root;
  shared.project = project;
  shared.sourceOf = at => files.get(at)?.source;
  shared.tree = (from, specifier) => {
    const to = folded(from, specifier);
    if (!to) return null;
    return files.has(to) ? { path: to, syntax: globalThis.acorn.parse(files.get(to).source, { ...parser.options, sourceFile: to }) } : { path: to, missing: true };
  };
  const { answer, blocked } = write(root, { ...frontend, revision: frontend.revision ?? revision });
  if (!rings || !answer.written) return { ...answer, links: blocked };
  return { ...answer, ...outside(answer.written, blocked) };
})(request);
