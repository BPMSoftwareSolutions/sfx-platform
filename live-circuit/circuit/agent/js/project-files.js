// @ts-check
// The import, executable tree and manifest share file identities. Editor-only
// state never becomes part of an SEJ file or its content digest.
import { gherkinOf } from '../../sej/js/feature.js';

/** Resolve by the field, step and outcome identities the feature declares.
 * Free prose has only its section as a proven source.
 * @param {string} text @param {number} offset @param {Map<string,any>} links */
export function gherkinPart(text, offset, links) {
  const lines = text.split('\n'), index = text.slice(0, offset).split('\n').length - 1;
  let section = 'capability';
  for (let i = 0; i <= index; i++) {
    const line = lines[i].trim();
    if (/^(@scenario:|Scenario:|Background:|Feature:|@capability:)/.test(line)) section = 'capability';
    if (/^(Given |@input[:-])/.test(line)) section = 'given';
    if (/^(When |@event[:-])/.test(line)) section = 'event';
    if (/^(Then |@outcome[:-])/.test(line)) section = 'then';
    if (/^And it calls its providers/.test(line)) section = 'legend-provider';
    if (i !== index) continue;
    const cell = /^\|\s*([^|]+)\|/.exec(line)?.[1].trim();
    const key = section === 'given' ? 'field:' : section === 'then' ? 'variant:' : 'operation:';
    if (cell && !['field','outcome','step'].includes(cell) && links.has(key + cell)) return key + cell;
    const provider = /@providers:([^\s,]+)(?:\s|$)/.exec(line)?.[1];
    if (provider && links.has('provider:' + provider)) return 'provider:' + provider;
    const ids = [...links.keys()].filter(k => k.startsWith(key) && line.split(/[^\w.-]+/).includes(k.slice(key.length)));
    if (ids.length === 1 && !cell) return ids[0];
  }
  return links.has(section) ? section : 'capability';
}
import { specificationOf, valuesOf } from './syntax.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { fact } from '../../sej/js/visual.js';
import { preview } from '../../sej/js/sej.js';
import { J } from '../../sej/js/data.js';
import { problems } from '../../contract-check.js';
import WORKING from '../frontend/contracts/flow/working-project.v1.schema.json' with { type: 'json' };

/** @param {string} path */
export const basename = path => path.split('/').at(-1) ?? path;
/** @param {any} value */
export function sourceText(value) {
  // Keep small records on one line, with each executable step on its own.
  /** @param {any} v @param {string} indent */
  function layout(v, indent) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    const array = Array.isArray(v), entries = Object.entries(v);
    const next = indent+'  ', left = array ? '[' : '{', right = array ? ']' : '}';
    const parts = entries.map(([k,x]) => (array ? '' : JSON.stringify(k)+': ')+layout(x,next));
    const inline = left+parts.join(', ')+right;
    if (!inline.includes('\n') && inline.length+indent.length <= 82 && !v.expression) return inline;
    return left+'\n'+next+parts.join(',\n'+next)+'\n'+indent+right;
  }
  return layout(value,'')+'\n';
}
/** @param {string} text @param {number} index */
const numberAt = (text, index) => text.slice(0,index).split('\n').length - 1;

/** @param {any} D @param {string} file */
export function openWorkspace(D, file) {
  return { file, hidden:false, tracked:file, enabled: !!file, tabs: file ? [file] : [], expanded: [...D.surface.workspace.expanded],
    edits: {}, saved: {}, compare: false, suggestions: [], frames: [], points: {}, focus: '', fixture: null, ...SESSION, editing: null };
}
/** A debugging session's own state, cleared whenever the session ends; breakpoints are the editor's and outlive it. */
const SESSION = { cursor: null, queue: [], results: [], skipped: [], hit: null, from: null };

const trees = new WeakMap();
/** @param {any} file @param {any} ide @param {string} [label] */
export const selectedFixture = (file, ide, label) => file.cases.find((/** @type {any} */ c) => c.id === ide.fixture)?.id ??
  file.cases.find((/** @type {any} */ c) => c.label === label)?.id ?? file.cases[0]?.id;
/** Build once per immutable revision and set of declarations.
 * @param {any} D @param {any} api */
export function projectFiles(D, api) {
  // A project the engineer is building holds its own files (js/build.js).
  if (api.files) return api.files;
  const draft = (D.imported ?? D).transformFeatures;
  const key = api.doc ?? D;
  if (trees.has(key)) return trees.get(key);
  const P = D.surface.workspace.paths;
  const files = /** @type {Record<string,any>} */ ({});
  const entry = (/** @type {string} */ path, /** @type {any} */ attrs) => {
    const text = attrs.text ?? sourceText(attrs.value);
    files[path] = { path, name: basename(path), language: valuesOf(D.languages), ...attrs, text, digest: sha256(text) };
  };
  for (const f of D.project.from.files) {
    const text = D.code[f.path];
    let value;
    if (f.path.endsWith(P.sej)) {
      try { value = JSON.parse(text); } catch { /* Keep the source readable. */ }
    }
    entry(P.repository + '/' + f.path, { language: f.language, kind: 'import', name: f.path, text, origin: f, value });
  }
  const circuit = (/** @type {string} */ id) => P.circuits + '/' + id + P.sej;
  if (api.doc) {
    for (const sc of api.doc.scenarios) {
      const d = api.declaration(sc), feature = P.features + '/' + d.spec.id + D.languages[specificationOf(D.languages)].extensions[0];
      const tests = P.fixtures + '/' + sc.id + D.languages[valuesOf(D.languages)].extensions[0];
      const cases = d.evidence.cases.map((/** @type {any} */ c) => ({ ...api.fixture(c.case), variant: c.variant }));
      const calls = sc.operations.filter((/** @type {any} */ op) => op.invokes).map((/** @type {any} */ op) => {
        const dest = api.doc.scenarios.find((/** @type {any} */ x) => x.obligation === op.invokes);
        return { operation: op.id, target: dest && circuit(dest.id) };
      });
      entry(feature, { kind: 'feature', text: gherkinOf(d.spec), language: specificationOf(D.languages), forCircuit: circuit(sc.id) });
      entry(tests, { kind: 'cases', value: cases, forCircuit: circuit(sc.id) });
      entry(circuit(sc.id), { kind: 'scenario', sc, cases, calls, feature, tests, value: api.sej(sc), editable: true });
    }
    for (const [id, value] of Object.entries(api.world.sources)) {
      entry(P.bindings + '/' + id + P.sej, { kind: 'binding', value, editable: true });
    }
    // Keep the feature, its circuit and fixtures adjacent. Append shared
    // bindings only once, even when several circuits call the same provider.
    const ordered = Object.values(files).filter(f=>f.sc).sort((a,b)=>a.feature.localeCompare(b.feature))
      .flatMap(f=>[files[f.feature], f, files[f.tests]]);
    const bindings = Object.values(files).filter(f=>f.kind==='binding').sort((a,b)=>a.path.localeCompare(b.path));
    const digests = [...new Set([...ordered, ...bindings])]
      .map(f => ({ path: f.path, digest: f.digest, ...(f.sc ? { feature: f.feature, fixtures: f.tests, calls: f.calls } : {}) }));
    // The shell can rename a project or append the short commit to its label.
    // A pinned import takes its executable manifest name from the repository.
    const origin = D.project.from;
    const project = origin.commit && origin.repo ? origin.repo.split('/').at(-1) : D.project.name;
    entry(P.manifest, { kind: 'manifest', value: { project, revision: api.world.digest, files: digests } });
  }
  if (draft) for (const [path,attrs] of Object.entries(draft.files)) {
    // A draft is outside the executable manifest. Keep an existing
    // Assembly reachable even when it uses the same capability name.
    const prefix = api.doc ? 'transform/' : '';
    const link = attrs.canonical;
    entry(prefix+path,{...attrs,feature:attrs.feature && prefix+attrs.feature,
      forCircuit:attrs.forCircuit && prefix+attrs.forCircuit,
      canonical:{...link,featurePath:prefix+link.featurePath,circuitPath:prefix+link.circuitPath}});
  }
  trees.set(key, files);
  return files;
}

/** @param {any} D @param {any} api */
export function refreshProjectFiles(D,api) {
  trees.delete(api.doc ?? D);
  return projectFiles(D,api);
}

/** @param {any} D @param {any} files @param {any} ide @param {string} path */
export function bufferOf(D, files, ide, path) {
  const f = files[path];
  if (!f) return null;
  if (f.kind === 'manifest' && Object.keys(ide.edits).length) {
    const value = { ...f.value, files: f.value.files.map((/** @type {any} */ item) => ide.edits[item.path] == null ? item :
      { ...item, digest: sha256(ide.edits[item.path]) }) };
    const text = sourceText(value);
    return { ...f, value, text, digest: sha256(text) };
  }
  const text = ide.edits[path];
  if (text == null) return f;
  const W = D.surface.workspace.words;
  let error = '', value;
  try {
    value = JSON.parse(text);
    const base = f.value;
    if (f.estate) {
      const steps = base.steps.map((/** @type {any} */ step, /** @type {number} */ i) =>
        step.expression && !step.provider && value?.steps?.[i]?.expression?.op
          ? { ...step, expression: value.steps[i].expression } : step);
      if (canonical({ ...base, steps }) !== canonical(value)) error = 'Only local expressions can change in this repair draft.';
      return { ...f, value: error ? base : value, text, digest: sha256(text), error };
    }
    if (value?.id !== base.id || !Array.isArray(value.given) || !Array.isArray(value.steps) || !Array.isArray(value.outcomes) ||
        value.steps.length !== base.steps.length || value.steps.some((/** @type {any} */ step, /** @type {number} */ i) => !step || step.name !== base.steps[i].name || !step.expression) ||
        JSON.stringify(value.given) !== JSON.stringify(base.given) ||
        value.outcomes.length !== base.outcomes.length || value.outcomes.some((/** @type {any} */ o, /** @type {number} */ i) => o?.id !== base.outcomes[i].id)) error = W.structure;
    else if (value.steps.some((/** @type {any} */ step, /** @type {number} */ i) =>
        step.provider !== base.steps[i].provider || step.expression.fields?.invokes?.value !== base.steps[i].expression?.fields?.invokes?.value)) error = W.unbound;
  } catch (e) { error = String(e); }
  return { ...f, value: f.estate && error ? f.value : value, text, digest: sha256(text), error };
}

/** Index the original JSON by exact path, including nested contract fields
 * and port bindings. Expressions can contain the same names as declarations.
 * @typedef {{ property:string, line:number, offset:number, from:number, to:number }} Site */
/** @param {string} path @param {string} key */
const member = (path, key) => /^[\w-]+$/.test(key) ? (path ? path + '.' : '') + key : path + '[' + JSON.stringify(key) + ']';
/** @type {WeakMap<object, Record<string,Site>>} */
const sites = new WeakMap();
// Object spans distinguish two steps on a compact line and keep the last
// operation from claiming an outcome, a blank line or the rest of the file.
/** @type {WeakMap<object, {ranges:Map<string, number[]>, reads:Map<string, Site[]>}>} */
const locationsOf = new WeakMap();
/** @param {any} file @returns {Record<string,Site>} */
export function circuitSites(file) {
  const cached = sites.get(file);
  if (cached) return cached;
  const found = Object.create(null), text = /** @type {string} */ (file.text);
  const stack = /** @type {any[]} */ ([]), ranges = new Map(), reads = new Map();
  let line = 0, start = 0, newline = text.indexOf('\n');
  for (const token of text.matchAll(/"(?:\\.|[^"\\])*"(\s*:)?|[{}\[\],]/g)) {
    const [raw, colon] = token;
    const parent = stack.at(-1);
    if (raw === '[' || raw === '{') {
      const path = parent?.array ? parent.path + '[' + parent.index + ']' : parent?.property ?? '';
      const value = parent ? parent.value?.[parent.array ? parent.index : parent.key] : file.value;
      const literal = parent?.literal || (parent?.value?.op === 'literal' && parent.key === 'value');
      stack.push({ path, property: '', array: raw === '[', index: 0, value, literal, start: token.index });
      continue;
    }
    if (raw === ']' || raw === '}') {
      const group = stack.pop();
      if (group && !group.array) ranges.set(group.path, [group.start, token.index + 1]);
      continue;
    }
    if (raw === ',' && parent?.array) parent.index++;
    if (!colon || !parent) continue;
    const literal = raw.slice(0, -colon.length);
    const property = parent.property = member(parent.path, parent.key = JSON.parse(literal));
    const offset = token.index;
    while (newline !== -1 && newline < offset) {
      line++;
      start = newline + 1;
      newline = text.indexOf('\n', start);
    }
    const from = offset - start;
    const site = found[property] = { property, line, offset, from, to: from + literal.length };
    // Only read paths in expressions share the input/step namespace. A
    // provider payload can itself contain a literal copy of an SEJ program.
    const x = parent.value;
    if (!parent.literal && parent.key === 'path' && x?.op === 'path' && (!x.from || x.from === 'input') &&
        typeof x.path === 'string' && /^(steps\[|answer\b|outcomes\[\d+\]\.when\b)/.test(property)) {
      const root = x.path.split(/[.\[]/, 1)[0];
      if (!reads.has(root)) reads.set(root, []);
      reads.get(root).push(site);
    }
  }
  locationsOf.set(file, { ranges, reads });
  sites.set(file, found);
  return found;
}

/** A location is meaningful only in the exact buffer that supplied it.
 * @param {any} ide @param {any} file */
export function fileSource(ide, file) {
  const at = ide.source;
  return at && ide.file === file.path && at.file === file.path && at.digest === file.digest ? at : null;
}

/** Read an estate declaration for inspection only. Each operation resolves
 * its own port by identity. Keep both ends in the original file, even when
 * the binding order differs from the order in which operations run.
 * @param {any} file @param {number} index */
function estateScenario(file, index) {
  const src = file.value;
  if (src?.document !== 'sidefx-capability-authority.v1' || !Array.isArray(src.scenarios)) return null;
  const sc = src.scenarios[index], scenario = 'scenarios[' + index + '].';
  if (!sc?.eventId || !Array.isArray(src.contracts) || !Array.isArray(sc.portBindings) ||
      !Array.isArray(sc.operations) || !Array.isArray(sc.variants)) return null;
  const input = src.contracts.findIndex((/** @type {any} */ c) => c?.id === sc.inputContract);
  const schema = src.contracts[input]?.schema;
  if (!schema || typeof src.capabilityId !== 'string') return null;
  const fields = Object.entries(schema.properties ?? {}).map(([name, field]) =>
    ({ name, type: field?.type, required: Array.isArray(schema.required) && schema.required.includes(name) }));
  const bindings = new Map(), ports = new Map(), providers = new Map();
  for (const [i, binding] of sc.portBindings.entries()) {
    const id = binding?.portId, platform = binding?.platformCapabilityId, target = binding?.configuration?.providerId;
    if (!id || !platform || ports.has(id)) return null;
    ports.set(id, { id, platform, provider: target || platform });
    bindings.set(id, scenario + 'portBindings[' + i + '].' + (target ? 'configuration.providerId' : 'platformCapabilityId'));
  }
  const operations = [];
  for (const op of sc.operations) {
    const port = ports.get(op?.portId);
    if (!port) return null;
    const { provider } = port;
    providers.set(provider, { id: provider, name: provider, declared: true });
    operations.push({ name: op.operationId ?? port.id, kind: 'invocation', slot: port.id, provider });
  }
  if (sc.variants.some((/** @type {any} */ v) => !v?.variantId)) return null;
  const variants = sc.variants.map((/** @type {any} */ v) => ({ id: v.variantId, classification: v.classification }));
  const doc = { id: src.capabilityId, label: 'current', words: { columns: 'filled', intent: src.meaning?.intent },
    source: { authority: { id: sc.eventAuthority } }, given: { contract: sc.inputContract, fields },
    event: { id: sc.eventId }, then: { contract: sc.outcomeContract, variants },
    operations, slots: [...ports.values()], providers: [...providers.values()] };
  return { doc, paths: { scenario, fields: 'contracts[' + input + '].schema.properties', steps: scenario + 'operations', bindings } };
}

/** The file tree and the drawing share one index. Keep the owning file and
 * its character positions, never a second document for a port or a field.
 * @param {any} D @param {any} file @param {number} [scenario] */
export function sejOutline(D, file, scenario = 0) {
  const links = new Map(), sections = /** @type {any[]} */ ([]), W = D.surface.workspace.words;
  const src = file.value;
  if (!src) return { links, sections, doc: null };
  const locations = circuitSites(file);
  const add = (/** @type {string} */ part, /** @type {string} */ label, /** @type {any[]} */ uses) => {
    const link = { part, label, uses: uses.filter(Boolean) };
    if (link.uses.length) links.set(part, link);
    return link;
  };
  const group = (/** @type {string} */ part, /** @type {string} */ label, /** @type {any[]} */ sites, /** @type {any[]} */ items) => {
    const link = add(part, label, sites);
    if (link.uses.length) sections.push({ ...link, items: items.filter(x => x.uses.length) });
  };
  const records = (/** @type {any} */ list) => /** @type {any[]} */ (Array.isArray(list) ? list : []);
  const declaration = estateScenario(file, scenario);
  const { doc, paths } = declaration ?? {};
  const inputs = records(doc?.given.fields ?? src.given).map((x,i) => add('field:' + x?.name, x?.name,
    [locations[paths ? member(paths.fields, x.name) : 'given[' + i + '].name']]));
  const outcomes = records(doc?.then.variants ?? src.outcomes).map((x,i) => add('variant:' + x?.id, x?.id,
    [locations[paths ? paths.scenario + 'variants[' + i + '].variantId' : 'outcomes[' + i + '].id']]));
  const providers = new Map(), calls = /** @type {any[]} */ ([]);
  const steps = records(doc?.operations ?? src.steps).map((x,i) => {
    const step = x?.name, prefix = paths ? paths.steps + '[' + i + '].' : 'steps[' + i + '].';
    const at = paths ? locations[prefix + 'operationId'] ?? locations[prefix + 'portId'] : locations[prefix + 'name'];
    const provider = x?.provider || x?.runs;
    const site = locations[paths ? paths.bindings.get(x.slot) : prefix + (x?.provider ? 'provider' : 'runs')];
    if (paths) add('slot:' + x.slot, x.slot, [locations[prefix + 'portId']]);
    if (provider && site) {
      const call = { ...site, step };
      calls.push(call);
      if (!providers.has(provider)) providers.set(provider, add('provider:' + provider, provider, [call]));
      else providers.get(provider).uses.push(call);
    }
    return add('operation:' + step, step, [at && { ...at, step }]);
  });
  const here = paths?.scenario ?? '';
  const operations = locations[paths?.steps ?? 'steps'];
  add('capability', doc?.id ?? src.id, [locations.capabilityId ?? locations.id]);
  add('authority', doc?.source.authority.id ?? src.id, [locations[here + 'eventAuthority'] ?? operations]);
  add('open-circuit', W.eventSection, [operations]);
  group('given', W.inputSection, [locations[here + 'inputContract'] ?? locations.given], inputs);
  group('event', W.eventSection, [locations[here + 'eventId'] ?? locations.intent ?? locations.id ?? operations], steps);
  group('legend-provider', W.providersSection, calls.length ? calls : [operations], [...providers.values()]);
  group('then', W.outcomesSection, [locations[here + 'outcomeContract'] ?? locations.outcomes], outcomes);
  return { links, sections, doc };
}

/** Each step of a circuit file by the line its name stands on. @param {any} file @returns {Record<string, number>} */
export function stepLines(file) {
  if (!file?.value?.steps || !Array.isArray(file.value.steps) || file.error) return {};
  const locations = circuitSites(file);
  return Object.fromEntries(file.value.steps.flatMap((/** @type {any} */ st, /** @type {number} */ i) => {
    const at = locations['steps[' + i + '].name'];
    return at ? [[st.name, at.line]] : [];
  }));
}
/** @param {any} file @param {number} offset */
function ownerAt(file, offset) {
  circuitSites(file);
  const index = locationsOf.get(file);
  if (index) for (const [path, [start, end]] of index.ranges) {
    if (start <= offset && offset < end && /^(steps|given|outcomes)\[\d+\]$/.test(path)) return path;
  }
  return '';
}

/** @param {any} file @param {number} line */
export function stepAtLine(file, line) {
  if (file.error || !file.value?.steps || line < 0) return null;
  const rows = file.text.split('\n'), row = rows[line];
  if (!row?.trim()) return null;
  const start = rows.slice(0, line).reduce((/** @type {number} */ n, /** @type {string} */ r) => n + r.length + 1, 0);
  const key = ownerAt(file, start + row.search(/\S/));
  return key.startsWith('steps[') ? file.value.steps[Number(key.slice(6, -1))]?.name ?? null : null;
}

/** Resolve a pointer in the actual working text. The expression being
 * executed and the value it reads can have different definitions.
 * @param {any} D @param {any} file @param {number} offset @param {number} [scenario] */
export function editorTarget(D, file, offset, scenario = 0) {
  if (!file?.value || file.error || offset < 0 || offset > file.text.length) return null;
  const { links } = sejOutline(D, file, scenario), src = file.value;
  const entries = Object.values(circuitSites(file)), index = locationsOf.get(file);
  const bol = file.text.lastIndexOf('\n', offset - 1) + 1;
  const tail = file.text.indexOf('\n', offset), eol = tail < 0 ? file.text.length : tail;
  const row = file.text.slice(bol, eol);
  if (!row.trim()) return null;
  const pos = Math.min(eol - 1, Math.max(offset, bol + row.search(/\S/)));
  const owner = ownerAt(file, pos), i = Number(owner.split('[')[1]?.slice(0, -1));
  const step = owner.startsWith('steps[') ? src.steps[i]?.name : null;
  const key = entries.findLast(k => k.offset <= pos && k.offset >= bol);
  const at = key?.property;
  const direct = [...links.values()].find(link => link.uses.some((/** @type {Site} */ x) => x.property === at));
  const part = direct?.part ?? (step ? 'operation:' + step : owner.startsWith('given[') ? 'field:' + src.given[i]?.name :
    owner.startsWith('outcomes[') ? 'variant:' + src.outcomes[i]?.id : null);
  const component = links.get(part);
  if (!component) return null;
  let definition = component;
  if (index && key) for (const [name, sites] of index.reads) {
    if (sites.includes(key)) definition = links.get('operation:' + name) ?? links.get('field:' + name) ?? component;
  }
  const references = definition.part.startsWith('provider:') ? definition.uses :
    /^(field|operation):/.test(definition.part) ? index?.reads.get(definition.label) ?? [] : [];
  return { component, definition, references, step, scenario, offset };
}

/** What the application shows where execution stands: the screen after the last step run, or before the run. @param {any} ide */
export function screenAt(ide, back = 0) {
  const top = ide.frames.at(-1), at = top && top.index - back;
  return top && at >= 0 ? (at > 0 ? top.events[at - 1].screen : top.before) ?? null : null;
}

/** Each fact a screen holds, by the name the debugger gives it: a list by its length. @param {string} prefix @param {any} facts */
const screenFacts = (prefix, facts) => Object.fromEntries(Object.entries(facts ?? {}).map(([k, v]) => [prefix + k[0].toUpperCase() + k.slice(1), Array.isArray(v) ? v.length : v]));

/**
 * The working project (working-project.v1), held to its contract where it is made: the revision it was opened from, its manifest of
 * files by path and digest (each SEJ file with the circuit it holds), every working buffer with the digest it was opened from and its
 * own, and its digest, the working manifest's, which an edit changes. A run names it, so every run is of the actual working content.
 * Null before Transform: a project with no SEJ files has nothing to work on.
 * @param {any} D @param {any} api @param {any} ide
 */
export function workingProjectOf(D, api, ide) {
  const files = projectFiles(D, api), manifest = bufferOf(D, files, ide, D.surface.workspace.paths.manifest);
  if (!manifest) return null;
  const circuitOf = (/** @type {any} */ f) => f?.kind === 'scenario' ? f.sc.id : f?.kind === 'binding' ? f.value.id : null;
  // The repository it was imported from, at the commit its import pinned, or the stored import's digest where that commit no longer stands.
  // A project with no import names none, and the contract says so.
  const from = D.project.from ?? {};
  const value = { contractId: WORKING.properties.contractId.const, project: D.project.id, ...(from.repo ? { repository: from.repo } : {}),
    commit: from.commit ?? sha256(canonical(D.code ?? {})), base: api.world.digest,
    manifest: manifest.value.files.map((/** @type {any} */ f) => { const c = circuitOf(files[f.path]); return { path: f.path, digest: f.digest, ...(c ? { circuit: c } : {}) }; }),
    buffers: Object.keys(ide.edits).sort().map((path) => ({ path, from: files[path].digest, digest: sha256(ide.edits[path]) })),
    digest: manifest.digest };
  const found = problems(WORKING, value);
  if (found.length) throw Error(`${value.contractId} breaks its contract: ${found.slice(0, 3).join('; ')}`);
  return value;
}

/** @param {any} D @param {any} s @param {any} api */
export function editorData(D, s, api) {
  const ide = s.ide, files = projectFiles(D, api), P = D.surface.workspace.paths;
  const file = bufferOf(D, files, ide, ide.file);
  if (!file) return {};
  const all = Object.values(files), frame = ide.frames.at(-1), spec = s.issue?.spec;
  const step = file.value?.steps?.find?.((/** @type {any} */ x) => x?.name === ide.focus);
  const current = ide.frames.length ? frame : ide.result;
  const span = ide.span;
  return { file: file.name, lines: file.text.split('\n').length, path: file.path, readonly: !file.editable,
    circuits: all.filter(f => f.sc).length, features: all.filter(f => f.kind === 'feature').length,
    count: files[P.manifest]?.value.files.length, verified: s.verified.includes(s.rev) && !Object.keys(ide.edits).length,
    digest: file.digest.slice(7,19), feature: file.feature && basename(file.feature), steps: file.value?.steps?.length,
    calls: file.calls?.length, via: ide.via, caller: ide.frames.length > 1 ? basename(ide.frames.at(-2).path) : ide.calledFrom && basename(ide.calledFrom),
    compare: ide.compare, source: span?.path, range: span?.lines.join('–'), commit: span?.commit?.slice(0,10), operation: span?.operation,
    value: spec && step ? fact(step, spec.value) : null, focus: ide.focus, dirty: ide.edits[file.path] != null,
    problems: file.error ? 1 : 0, suggestion: ide.suggestions[0]?.value, suggestionSource: ide.suggestions[0]?.from,
    runDigest: current?.digest, outcome: current?.outcome, fixture: current?.fixture, holds: current?.holds,
    depth: ide.frames.length, provider: frame?.events[frame.index]?.provider, input: frame?.input,
    returned: ide.last?.value, last: ide.last?.name, ...debugData(D, ide, files) };
}

/** Every breakpoint the editor holds, by file and step. @param {any} ide @returns {any[]} */
export const pointsOf = (ide) => Object.entries(ide.points).flatMap(([path, steps]) => Object.entries(/** @type {any} */ (steps)).map(([step, p]) => ({ path, step, ...p })));

/** What the debugger shows: its breakpoints and their conditions, where it stopped and why, what it passed, and the application's screen.
 * @param {any} D @param {any} ide @param {any} files */
function debugData(D, ide, files) {
  const all = pointsOf(ide), kept = all.find((p) => p.condition), file = kept && bufferOf(D, files, ide, kept.path);
  const reads = kept && breakpointConditionOf(D, file, kept.step, kept.condition).reads;
  const editing = ide.editing && breakpointConditionOf(D, bufferOf(D, files, ide, ide.editing.path), ide.editing.step, ide.editing.text);
  const screen = screenAt(ide), runs = ide.frames.length ? ide.results.length + 1 : ide.results.length;
  return { points: all.length, pointSteps: all.map((p) => p.step).join(' · '), conditional: all.filter((p) => p.condition).length,
    condition: kept?.condition, conditionOp: kept && JSON.parse(kept.condition).op, conditionReads: reads?.join(' · '), editing: !!ide.editing, conditionError: editing && ide.editing.text.trim() ? editing.error : undefined,
    hit: ide.hit?.step, debugCase: ide.frames[0]?.fixture, from: ide.from, conditionValue: ide.hit?.value, refused: ide.hit?.refused,
    skipped: ide.skipped.length, skippedCases: ide.skipped.map((/** @type {any} */ k) => k.label).join(' · '), skippedValue: ide.skipped[0]?.value,
    cursor: ide.cursor, fixtures: runs + ide.queue.length, fixtureAt: runs, screenDigest: screen?.ref?.slice(7, 19),
    ...screenFacts('screen', screen?.facts), ...screenFacts('prior', screenAt(ide, 1)?.facts) };
}

/** Keep tab history and files independent of which circuit is on the canvas. The page copies this state on its kernel, which refuses a field
 * named `caller` (page-sej.test.mjs), so where a file was opened from is `calledFrom`.
 * @param {any} ide @param {any} f @param {string} [focus] */
export function selectFile(ide, f, focus = '') {
  const dir = f.path.split('/')[0];
  return { ...ide, enabled: true, file: f.path, tabs: [...new Set([...ide.tabs, f.path])],
    expanded: [...new Set([...ide.expanded, dir])], focus, compare: false, span: null, calledFrom: null, via: null,
    highlight:null, suggestions: [], message: '', fixture: null, result: null, frames: [], last: null, ...SESSION, editing: null };
}

/** @param {any} s @param {string} text */
export function editBuffer(s, text) {
  const ide = s.ide;
  return { ...s, showing: false, ide: { ...ide, source: null, edits: { ...ide.edits, [ide.file]: text },
    result: null, repairResult:null, last: null, frames: [], highlight:null, suggestions: [], message: '', ...SESSION } };
}

/** IntelliSense uses the selected binding, the actual provider and the schema
 * keys. A completion edits exactly the token at the caret.
 * @param {any} D @param {any} s @param {any} api @param {any} file @param {number} [pos] */
export function completions(D, s, api, file, pos) {
  const W = D.surface.workspace.words, text = file.text, spec = s.issue?.spec;
  const suggestions = [];
  if (spec && file.value?.id === spec.source) {
    const target = file.value.steps?.find?.((/** @type {any} */ x) => x?.name === spec.step);
    const value = target && fact(target, spec.value), issue = api.issue;
    const from = text.indexOf('"name": "' + spec.step + '"');
    const start = from>=0 ? text.indexOf(String(value),from) : -1;
    if (from >= 0 && start >= from && value === issue.bad && (pos == null || (pos>=start && pos<=start+String(value).length))) {
      suggestions.push({ value: issue.good, from: issue.path + ' L' + issue.line, start, end: start + String(value).length, insert: String(issue.good) });
    }
  }
  if (pos == null && suggestions.length) return suggestions;
  const cursor = pos ?? text.indexOf('"steps"') + 2;
  const left = text.slice(0, cursor), prefix = left.match(/[a-zA-Z0-9_.-]*$/)?.[0] ?? '';
  const start = cursor - prefix.length, end = cursor + (text.slice(cursor).match(/^[a-zA-Z0-9_.-]*/)?.[0].length ?? 0);
  const provider = /"provider"\s*:\s*"$/.test(text.slice(0,start));
  const declared = projectFiles(D,api)[file.path].value.steps;
  const keys = provider ? [...new Set(declared.map((/** @type {any} */ x) => x.provider).filter(Boolean))] : D.surface.workspace.keys;
  for (const key of keys) if (key.startsWith(prefix)) suggestions.push({ value:key, from:provider ? W.why : W.key,
    insert:text[start-1] === '"' ? key : JSON.stringify(key), start, end });
  return suggestions.slice(0, 8);
}

/** A step's answer, as the run's scope holds it for the steps after it. @param {any} step */
const stepAnswer = (step) => step.skipped ? null : step.kind === 'value' ? step.value : step.kind === 'scenario' ? step.run?.result ?? null : step.calls?.[0]?.answer ?? null;

/** A file run executes the parsed buffer, with the source and answers tied to
 * this visit. Index calls by parent plus operation, never by provider alone.
 * Each event keeps the scope the kernel evaluates at it (the given, then every
 * earlier step's answer) and the screen the run's capture holds after it; a
 * called circuit shows the screen as its call began.
 * @param {any} D @param {any} api @param {any} ide @param {any} file @param {string} id @param {any} [visit] @param {any} [before] */
function frameFor(D, api, ide, file, id, visit = null, before = undefined) {
  const W = D.surface.workspace.words, files = projectFiles(D, api);
  if (file.error) throw Error(file.error);
  const fixture = file.program ? file.cases.find((/** @type {any} */ f) => f.id === id) : api.fixture(id);
  if (!fixture) throw Error(W.invalid);
  const trace = file.program ? null : api.trace(id), key = file.sc?.id ?? file.value.id;
  const capture = visit || file.program ? null : api.capture(key, id);
  const start = visit ? before : capture && api.screen(capture.before);
  const here = visit ?? trace?.visits.find((/** @type {any} */ v) => v.sc.id === key);
  const children = trace?.visits.filter((/** @type {any} */ v) => here && v.parent === here.id) ?? [];
  const nested = new Map();
  const at = (/** @type {string} */ name) => capture ? api.screen(capture.after[name]) : start;
  let shown = start;
  const order = file.value.steps.map((/** @type {any} */ x) => x.name);
  for (const child of [...children].sort((p, q) => order.indexOf(p.via) - order.indexOf(q.via))) {
    const path = file.calls.find((/** @type {any} */ c) => c.operation === child.via)?.target;
    const target = bufferOf(D, files, ide, path);
    if (!target || target.sc.id !== child.sc.id) throw Error(W.unbound);
    const began = capture ? api.screen(order.slice(0, order.indexOf(child.via)).reduce((/** @type {any} */ x, /** @type {string} */ n) => capture.after[n] ?? x, capture.before)) : shown;
    nested.set(child.via, frameFor(D, api, ide, target, id, child, began));
  }
  const returned = Object.fromEntries([...nested].map(([op, x]) => [op, x.outcome]));
  const given = capture?.given ?? {};
  const run = file.program ? api.buildRun(file, fixture.example) : api.run(file.sc, id, file.value, here, returned, given);
  if (!file.estate && (run.caught || !run.outcome)) throw Error([W.invalid,run.caught?.step,run.caught?.errors?.[0]?.message].filter(Boolean).join(' · '));
  const fault = run.caught;
  const detail = fault ? [fault.step, fault.side === 'unmocked' ? 'Missing provider answer' : fault.side,
    fault.errors?.[0]?.message].filter(Boolean).join(' · ') : run.detail || (!run.outcome ? 'No declared outcome reached' : '');
  let scope = { ...run.given };
  const events = [];
  for (const step of run.steps) {
    // circuitSteps already executed these calls. Its runs and the fixture's
    // children have the same ordinal within this phase and calling operation.
    // Reuse the evaluated frames so Step into never runs a provider again.
    const linked = file.estate && fixture.example?.circuit?.phases[0]?.children[step.name];
    const runs = linked && step.runs?.length ? step.runs : [null];
    if (!step.skipped) for (const [i,inner] of runs.entries()) {
      const call = step.calls?.[i], answer = call?.answer ?? step.value;
      let child = nested.get(step.name);
      if (inner && inner.steps[0]?.run) {
        const circuit = linked[i];
        const visit = circuit && D.estateProject?.suite?.visits.find((/** @type {any} */ v) =>
          v.entry && !v.issue && v.example?.circuit === circuit);
        const target = visit && files[visit.path];
        if (!target || target.scenario !== inner.steps[0].scenario || ide.edits[target.path] != null)
          throw Error('Matching saved child circuit unavailable at ' + step.name);
        const evaluated = { ...inner, steps:inner.steps[0].run.steps, given:visit.example.given, expect:visit.example.expect };
        child = frameFor(D,{ ...api, buildRun:() => evaluated },ide,target,'run-' + visit.cursor);
      } else if (file.estate && step.run) {
        const edge = file.calls.find((/** @type {any} */ item) => item.operation === step.name);
        const target = edge?.target && api.files[edge.target];
        if (target) child = frameFor(D, { ...api, buildRun: () => step.run }, ide, target, 'input');
      }
      shown = at(step.name);
      events.push({ name: step.name, provider: step.provider ?? run.kernel, input: call?.request, scope,
        ...(fault?.step === step.name ? { fault: detail } : {}),
        value: child?.outcome ?? answer?.change ?? JSON.stringify(answer ?? null), child, screen: shown });
    }
    scope = { ...scope, [step.name]: stepAnswer(step) };
  }
  const holds = (here ? run.outcome===here.variant.outcome : run.holds) && [...nested].every(([op, child]) => events.some((/** @type {any} */ e) => e.name === op)
    && child.holds && child.outcome === child.expected);
  if (!events.length) throw Error(detail || W.invalid);
  return { path:file.path, id, fixture:fixture.label, input:fixture.given ?? run.given, given:run.given, kernel:run.kernel, index:0, events, before:start,
    ...(file.estate ? { trial: !!run.trial, detail, response: run.result } : {}),
    ...(file.program ? { program:file.program } : {}),
    revision:file.digest, digest:file.digest.slice(7,19), expected:here?.variant.outcome ?? run.expect?.outcome, outcome:run.outcome, holds };
}

/** A run of a fixture from the root, named by the working project it ran on. @param {any} D @param {any} api @param {any} ide @param {any} file @param {string} id */
const rootFrame = (D, api, ide, file, id) => ({ ...frameFor(D, api, ide, file, id), working: file.program ? file.digest : workingProjectOf(D, api, ide)?.digest });

/** @param {any} ide @param {any[]} frames @param {any} last */
function pausedAt(ide, frames, last) {
  const top = frames.at(-1);
  if (!top) return { ...ide, frames, last, result:ide.frames[0], focus: ide.frames[0].events.at(-1)?.name ?? '', file:ide.frames[0].path, cursor:null };
  return { ...ide, frames, last, focus:top.events[top.index].name, file:top.path, cursor: ide.cursor === top.events[top.index].name ? null : ide.cursor,
    tabs:[...new Set([...ide.tabs,top.path])], result:null, compare:false, suggestions:[], message:'' };
}

/** One move of execution, in the order the kernel runs it: into a call, else on to the next step, returning from every finished frame.
 * Over runs a call whole. Out runs the rest of the frame. @param {any[]} frames @param {string} command */
function tick(frames, command) {
  const fs = frames.map((/** @type {any} */ f) => ({...f}));
  const top = fs.at(-1), event = top.events[top.index];
  if (command === 'into' && event.child) return { frames: [...fs, event.child], last: null };
  let last = {name:event.name, value:event.value};
  if (command === 'out') top.index = top.events.length;
  else top.index++;
  while (fs.length && fs.at(-1).index >= fs.at(-1).events.length) {
    const done = fs.pop();
    last = {name:basename(done.path),value:done.outcome};
    if (fs.length) fs.at(-1).index++;
  }
  return { frames: fs, last };
}

/** @param {any} ide @param {string} command */
function advance(ide, command) {
  const { frames, last } = tick(ide.frames, command);
  return frames.length ? pausedAt({ ...ide, hit:null }, frames, last) : finish(ide, last);
}

/** A breakpoint's condition, read by rule: an SEJ expression of the kernel's operators, reading only the circuit's given and the steps
 * before the breakpoint's. @param {any} D @param {any} file @param {string} step @param {string} text */
function breakpointConditionOf(D, file, step, text) {
  const W = D.surface.workspace.words;
  /** @type {any} */ let x;
  try { x = JSON.parse(text); } catch { return { error: W.conditionInvalid, reads: [] }; }
  if (!x || typeof x !== 'object' || Array.isArray(x) || typeof x.op !== 'string' || !Array.isArray(file?.value?.steps)) return { error: W.conditionInvalid, reads: [] };
  const known = new Set(J.operators.sej.operators.map((/** @type {any} */ o) => o.op)), reads = new Set(), bound = new Set(), unknown = new Set();
  const walk = (/** @type {any} */ n) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    if (typeof n.op === 'string' && !known.has(n.op)) unknown.add(n.op);
    if (n.as) bound.add(n.as);
    if (n.op === 'path' && !n.from) reads.add(String(n.path).split('.')[0]);
    Object.values(n).forEach(walk);
  };
  walk(x);
  const steps = file.value.steps, names = [...(file.value.given ?? []).map((/** @type {any} */ g) => g.name), ...steps.slice(0, steps.findIndex((/** @type {any} */ t) => t.name === step)).map((/** @type {any} */ t) => t.name)];
  const unread = [...reads].filter((r) => !bound.has(r) && !names.includes(r));
  const error = unknown.size ? `${W.conditionOperator} ${[...unknown].join(', ')}` : unread.length ? `${W.conditionUnread} ${unread.join(', ')}` : '';
  return { expression: x, reads: [...reads].filter((r) => !bound.has(r)), error };
}

/** A condition on a frame's scope, as the kernel's own evaluator answers it: its value, or the code it refused it with. The runner's
 * debug-pause.v1 answers in its place once the editor asks it. @param {string} condition @param {any} scope */
const evaluated = (condition, scope) => preview(JSON.parse(condition), { input: scope });

/** Where execution stands: the file and step it is paused before, and whether a breakpoint there stops it. A condition the kernel refuses
 * stops it, with the refusal shown. @param {any} ide @param {any[]} frames */
function stopOf(ide, frames) {
  const top = frames.at(-1), event = top.events[top.index], point = ide.points[top.path]?.[event.name];
  if (!point) return null;
  if (!point.condition) return { path: top.path, step: event.name, fixture: frames[0].id, stops: true };
  const r = evaluated(point.condition, event.scope);
  return { path: top.path, step: event.name, fixture: frames[0].id, condition: point.condition, ...(r.refused !== undefined ? { refused: r.refused, stops: true } : { value: r.value, stops: r.value === true }) };
}

/** Every file a run reaches. @param {any} frame @returns {string[]} */
const reached = (frame) => [frame.path, ...frame.events.flatMap((/** @type {any} */ e) => e.child ? reached(e.child) : [])];

/** A finished run, kept with its result. @param {any} done */
const keptResult = (done) => ({ fixture: done.id, label: done.fixture, outcome: done.outcome, expected: done.expected, holds: done.holds,
  ...(done.trial ? { trial: true } : {}) });

/** The session ends: every fixture it ran kept with its result. @param {any} ide @param {any} last */
function finish(ide, last) {
  return { ...pausedAt(ide, [], last), results: [...ide.results, keptResult(ide.frames[0])], queue: [], hit: null };
}

/** Run on until a breakpoint whose condition holds, the step under the cursor, or the end; in a session over every fixture, the next
 * fixture's run starts where the last ends. @param {any} D @param {any} api @param {any} ide @param {any} file @param {any[]} frames @param {boolean} entered */
function walk(D, api, ide, file, frames, entered) {
  let x = ide, fs = frames, last = null, check = entered;
  for (;;) {
    if (check) {
      const top = fs.at(-1), stop = stopOf(x, fs);
      if (stop?.stops || top.events[top.index].fault) return { ...pausedAt({ ...x, frames: fs }, fs, last), hit: stop?.stops ? stop : null };
      if (stop) x = { ...x, skipped: [...x.skipped, { ...stop, label: fs[0].fixture }] };
      if (x.cursor && top.path === x.file && top.events[top.index].name === x.cursor) return { ...pausedAt({ ...x, frames: fs }, fs, last), hit: null };
    }
    check = true;
    const next = tick(fs, 'into');
    last = next.last;
    if (next.frames.length) { fs = next.frames; continue; }
    const done = fs[0];
    x = { ...x, results: [...x.results, keptResult(done)] };
    if (!x.queue.length) return { ...pausedAt({ ...x, frames: [done] }, [], last), queue: [], hit: null, cursor: null };
    const [id, ...queue] = x.queue;
    x = { ...x, queue };
    fs = [rootFrame(D, api, x, file, id)];
  }
}

/** A session starts on one fixture, or on each in turn: at the first breakpoint whose condition holds, or, where no file the runs reach
 * holds a breakpoint, on entry. @param {any} D @param {any} api @param {any} ide @param {any} file @param {string[]} ids */
function start(D, api, ide, file, ids) {
  const runs = ids.map((id) => rootFrame(D, api, ide, file, id));
  const x = { ...ide, ...SESSION, message: '', editing: null, queue: ids.slice(1) };
  if (!runs.some((r) => reached(r).some((p) => Object.keys(x.points[p] ?? {}).length))) return { ...pausedAt(x, [runs[0]], null), queue: x.queue };
  return walk(D, api, x, file, [runs[0]], true);
}

/** @param {any} D @param {any} s @param {any} api @param {string} target */
export function workspaceAction(D, s, api, target) {
  const [command,...items] = target.split(':'), arg = items.join(':'), files = projectFiles(D, api);
  const P = D.surface.workspace.paths, W = D.surface.workspace.words;
  const ide = s.ide, file = bufferOf(D, files, ide, s.build || ide.enabled ? ide.file : ide.tracked);
  const change = (/** @type {any} */ part) => ({ ...s, ide: { ...ide, enabled:s.build ? ide.enabled : true, ...part } });
  const toggle = (/** @type {string[]} */ list, /** @type {string} */ x) => list.includes(x) ? list.filter(k=>k!==x) : [...list,x];
  switch(command) {
    case 'explorer': {
      const dir=(ide.enabled ? ide.file : ide.tracked).split('/')[0];
      const expanded=ide.hidden && dir && files[ide.enabled ? ide.file : ide.tracked]?.kind!=='manifest'
        ? [...new Set([...ide.expanded,dir])] : ide.expanded;
      return {...s,ide:{...ide,hidden:!ide.hidden,expanded}};
    }
    case 'open': {
      if (ide.frames.length && files[arg]) return change({ file: arg, tabs: [...new Set([...ide.tabs,arg])], compare:false, suggestions:[] });
      return change(arg===ide.file && !ide.enabled ? {compare:false} : selectFile(ide, files[arg]));
    }
    case 'folder': return {...s,ide:{...ide,expanded:toggle(ide.expanded,arg)}};
    case 'close': {
      const tabs = ide.tabs.filter((/** @type {string} */ t)=>t!==arg);
      if (arg !== ide.file) return change({tabs});
      const next = tabs.at(-1) ?? Object.keys(files)[0];
      return change(selectFile({...ide,tabs}, files[next]));
    }
    case 'follow': {
      const edge = file.calls.find((/** @type {any} */ c) => c.operation === arg);
      return change({ ...selectFile(ide,files[edge.target]), calledFrom:file.path, via:arg });
    }
    case 'compare': {
      const span = api.span(file.sc, ide.focus);
      return change({compare:!ide.compare,span,focus:span?.step ?? ide.focus});
    }
    case 'binding': {
      const spec = s.issue.spec;
      return change(selectFile(ide,files[P.bindings+'/'+spec.source+P.sej],spec.step));
    }
    case 'suggest': return change({suggestions:ide.suggestions.length && !arg ? [] : completions(D,s,api,file,arg ? Number(arg) : undefined),pick:0});
    case 'dismiss': return change({suggestions:[]});
    case 'next': case 'previous': return change({pick:(ide.pick+(command==='next'?1:-1)+ide.suggestions.length)%ide.suggestions.length});
    case 'accept': {
      const opt = ide.suggestions[Number(arg)];
      if (!opt) return s;
      const next = file.text.slice(0,opt.start)+opt.insert+file.text.slice(opt.end);
      const edited = editBuffer(s,next);
      return {...edited, ide:{...edited.ide, highlight:numberAt(next,opt.start)}};
    }
    case 'revert': {
      const edits={...ide.edits},saved={...ide.saved};
      delete edits[file.path];delete saved[file.path];
      return change({edits,saved,highlight:null,result:null,frames:[],message:'',suggestions:[]});
    }
    case 'save': return change({saved:{...ide.saved,[file.path]:file.digest},message:W.stored});
    // The request the engineer edits beside the circuit (run-page.v1 run-request): opened from Run, on the open circuit; nothing runs.
    case 'ask': return file?.program ? change({ ask: ide.ask === file.path ? null : file.path }) : s;
    case 'ask-close': return change({ ask: null });
    case 'fixture': return change({fixture:arg,compare:false,suggestions:[],highlight:null,result:null,frames:[],focus:'',last:null});
    case 'line': return change({focus:arg,highlight:null,compare:false,span:null,suggestions:[],frames:[],last:null});
    case 'run':
    case 'debug':
    case 'every': {
      const ids = command === 'every' ? file.cases.filter((/** @type {any} */ c) => !file.estate || c.example).map((/** @type {any} */ c) => c.id) : [selectedFixture(file, ide, s.build?.fixture)];
      if (!ids.length) return change({ message: 'No saved fixtures' });
      try {
        for (const path of Object.keys(ide.edits)) {
          const edited = bufferOf(D,files,ide,path);
          if (edited.error) throw Error(edited.error);
          if (edited.kind === 'binding' && edited.text !== files[path].text) throw Error(W.unsupported);
        }
        if (command !== 'run') return change(start(D, api, { ...ide, root: file.path }, file, ids));
        // The run is of the working content: the working project it ran on, by its digest.
        const frame=rootFrame(D,api,ide,file,ids[0]);
        return change({result:frame,runNumber:(ide.runNumber??0)+1,frames:[],last:null,message:'',suggestions:[],compare:false,focus:frame.events.at(-1)?.name, ...SESSION});
      } catch (err) { return change({result:null,frames:[],message:String(err)}); }
    }
    case 'into': case 'over': case 'out': {
      const x = { ...advance(ide,command), from: ide.focus };
      if (x.frames.length || !ide.queue.length) return change(x);
      // The run ended with fixtures still to run: the next one starts and runs to its first breakpoint.
      const root = bufferOf(D,files,ide,ide.root), [id, ...queue] = ide.queue;
      return change(walk(D, api, { ...x, queue }, root, [rootFrame(D, api, x, root, id)], true));
    }
    case 'resume': case 'to-cursor': return !ide.frames.length ? s : change(walk(D, api, { ...ide, from: ide.focus, cursor: command === 'resume' ? null : ide.cursor }, bufferOf(D,files,ide,ide.root), ide.frames, false));
    case 'stop': return change({frames:[],focus:'',result:null,last:null,...SESSION});
    case 'cursor': return change({cursor: arg});
    case 'until': {
      const frame = ide.frames.at(-1);
      if (!frame || frame.path !== file.path || !frame.events.slice(frame.index + 1).some((/** @type {any} */ e) => e.name === arg)) return s;
      return workspaceAction(D, change({ cursor: arg }), api, 'to-cursor');
    }
    case 'caret': return change({cursor: stepAtLine(file, Number(arg))});
    case 'point': {
      // A breakpoint is the editor's: set or cleared on a step of the open file, never written into the SEJ or its digest.
      const step = arg.startsWith('@') ? stepAtLine(file, Number(arg.slice(1))) : arg;
      if (!step || !Object.hasOwn(stepLines(file), step)) return s;
      const mine = { ...(ide.points[file.path] ?? {}) };
      if (mine[step]) delete mine[step]; else mine[step] = {};
      const points = { ...ide.points, [file.path]: mine };
      if (!Object.keys(mine).length) delete points[file.path];
      // Not paused, the line the breakpoint stands on comes into view.
      return change({ points, hit:ide.hit && !points[ide.hit.path]?.[ide.hit.step] ? null : ide.hit,
        editing: ide.editing && !points[ide.editing.path]?.[ide.editing.step] ? null : ide.editing, ...(ide.frames.length ? {} : { focus: step, highlight: null }) });
    }
    case 'unpoint': {
      const [path, step] = arg.split('#'), mine = { ...(ide.points[path] ?? {}) };
      delete mine[step];
      const points = { ...ide.points, [path]: mine };
      if (!Object.keys(mine).length) delete points[path];
      return change({ points, hit:ide.hit?.path === path && ide.hit.step === step ? null : ide.hit,
        editing: ide.editing?.path === path && ide.editing.step === step ? null : ide.editing });
    }
    case 'condition': {
      const [path, step] = arg.includes('#') ? arg.split('#') : [file.path, arg];
      const point = ide.points[path]?.[step] ?? {};
      return change({ points: { ...ide.points, [path]: { ...(ide.points[path] ?? {}), [step]: point } }, editing: { path, step, text: point.condition ?? '' } });
    }
    case 'keep': {
      const e = ide.editing;
      if (!e) return s;
      const c = breakpointConditionOf(D, bufferOf(D,files,ide,e.path), e.step, e.text);
      if (e.text.trim() && c.error) return s;
      return change({ points: { ...ide.points, [e.path]: { ...ide.points[e.path], [e.step]: e.text.trim() ? { condition: JSON.stringify(c.expression) } : {} } }, editing: null });
    }
    case 'cancel': return change({ editing: null });
    default: throw Error('Unknown editor action '+command);
  }
}

export { breakpointConditionOf as conditionOf };
