// @ts-check
/**
 * Offline qualification only: never served. Repository transformation's scenes as the design plays them, put together from Project code's
 * served data (agent/registry.json: frontend/data/resolution/, the experience contract and each scene's canonical feature among them), the
 * design's simulation kept as design evidence (docs/frontend-kernel/design/resolution.json.gz: the scenes, the drawing project with its first
 * revision as taken and the later ones as SEJ edits, the original files it was imported from, the declarations and the assembly's members,
 * the evidence sets, the inferences, the recorded runs and the output each left, the screens each declared run's steps left, the source
 * review's ranges, the qualification's
 * measurements, the wording, and the resolver with its fixtures), and what this repository already keeps: the shared engine's kernels,
 * drawing and experience reader, the coding agent's language profiles and the one navigation. Edit's words and the language profiles a
 * circuit is written in are served (language.json, languages/<id>.json), each profile held to the shared engine's language-profile contract
 * and named by its digest (agent/js/language.js languageData, as the page's own address puts it together). Every document is held to its contract, and
 * every file a document names with its bytes is held to them. Nothing is typed: agent/js/resolution.js works every disposition out of this
 * by running the resolver through the kernel, and every step's caption is its scenario's (sej/js/experience.js).
 *
 *   import { bundle, checked, hold } from './resolution-design.mjs'   bundle() → the data agent/js/resolution.js and resolution-view.js read
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { inlined, problems, unknown } from '../../contract-check.js';
import { W } from '../../workbench/js/data.js';
import { J } from '../../sej/js/data.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { experienceOf, stepCaptions } from '../../sej/js/experience.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { applySejEdits, takesOf } from '../../sej/js/from-sej.js';
import { adapterOf, rulesAt } from '../../sej/js/adapter.js';
import { languageData } from '../js/language.js';

const AGENT = new URL('../', import.meta.url);
const text = (/** @type {string} */ f, base = AGENT) => fs.readFileSync(new URL(f, base), 'utf8');
const own = (/** @type {string} */ f) => JSON.parse(text(f));
/** The design's kept evidence, by the path its data names each document under, relative to the design. */
export const inputs = /** @type {Record<string, string>} */ (JSON.parse(gunzipSync(fs.readFileSync(new URL('../../../../docs/frontend-kernel/design/resolution.json.gz', import.meta.url))).toString('utf8')));
const registry = own('registry.json');
/** Project code's served documents, by the design's name for each (data/<name>.json). */
const SERVED = new Map(registry.documents.filter((/** @type {any} */ d) => d.file.startsWith('frontend/data/resolution/')).map((/** @type {any} */ d) => [d.file.replace('frontend/data/resolution/', 'data/'), d.file]));
/** A document by the name the design's data gives it: served where Project code serves it, else kept. @param {string} name */
export function read(name) {
  const served = SERVED.get(name);
  if (served) return own(served);
  if (Object.hasOwn(inputs, name)) return JSON.parse(inputs[name]);
  throw new Error(`no document ${name}`);
}
/** A kept document, never the served one: where Project code serves part of it. @param {string} name */
const keptDoc = (name) => { if (!Object.hasOwn(inputs, name)) throw new Error(`no kept ${name}`); return JSON.parse(inputs[name]); };
/** A kept file's own bytes, digested, as the documents that name it record them. @param {string} name */
const bytesOf = (name) => { if (!Object.hasOwn(inputs, name)) throw new Error(`no kept ${name}`); return `sha256:${crypto.createHash('sha256').update(Buffer.from(inputs[name], 'utf8')).digest('hex')}`; };
/** A kept file held to the bytes a document names it with. @param {string} name @param {string} bytes */
function pinned(name, bytes) {
  const got = bytesOf(name);
  if (got !== bytes) throw new Error(`${name} is ${got}, not the ${bytes} it is named with`);
  return JSON.parse(inputs[name]);
}
/** Every kept name under a folder of the design's. @param {string} dir */
const dir = (dir) => Object.keys(inputs).filter((k) => k.startsWith(dir + '/') && k.endsWith('.json')).sort();

// ---------------------------------------------------------------- contracts

/** The contracts the design's documents are held to: Project code's resolution-<name>, by the design's name, and the shared engine's. */
const contracts = new Map();
const take = (/** @type {string} */ name, /** @type {any} */ schema, /** @type {string} */ file) => {
  const refused = unknown(schema);
  if (refused.length) throw new Error(`${file}: ${refused.join(', ')}`);
  if (!contracts.has(name)) contracts.set(name, schema);
};
for (const file of registry.contracts) {
  const m = /^frontend\/contracts\/resolution-([a-z-]+)\.schema\.json$/.exec(file);
  if (m) take(m[1], own(file), file);
}
const sejRegistry = JSON.parse(text('../sej/registry.json'));
for (const file of sejRegistry.contracts) take(file.replace(/^contracts\//, '').replace(/\.schema\.json$/, ''), JSON.parse(text('../sej/' + file)), 'sej/' + file);

/** How many documents each contract held. @type {Map<string, number>} */
export const checked = new Map();
/** A document held to a contract by name, or to one of its definitions (name#/$defs/x). @param {string} id @param {any} doc @param {string} where */
export function hold(id, doc, where) {
  const [name, frag] = id.split('#'), schema = contracts.get(name);
  if (!schema) throw new Error(`no contract ${name}`);
  const whole = inlined(schema, contracts.values()), found = problems(frag ? { $defs: whole.$defs, $ref: '#' + frag } : whole, doc);
  if (found.length) throw new Error(`${where} breaks ${id}: ${found.slice(0, 3).join('; ')}`);
  checked.set(name, (checked.get(name) ?? 0) + 1);
}

// ---------------------------------------------------------------- the bundle

/** The resolver's fixtures, each its facts and declarations put together from the example and its change. @param {any} F */
function fixturesOf(F) {
  const decl = (/** @type {any} */ x) => ({ ...F.declarations.stock, ...F.declarations[x.as], ...(x.change ?? {}) });
  return F.fixtures.map((/** @type {any} */ f) => ({ id: f.id, label: f.label, about: f.twin ? `${f.twin}` : f.label, expect: f.expect, ...(f.twin ? { twin: f.twin } : {}), given: { facts: { ...F.facts, ...f.facts }, declarations: f.declarations.map(decl), project: F.project } }));
}

/** The one shell's words the page's own drawing names: navigation.json's, read as the page reads it. */
export function shellOf() {
  const nav = JSON.parse(text('../shell/data/navigation.json'));
  return { places: nav.places, bar: nav.bar, status: nav.status, session: nav.session, trail: nav.trail, dock: nav.dock, rail: nav.rail };
}

/** The experience contract as served, with each scene's feature read from the .feature file Project code serves for it. */
export function experienceServed() {
  const contract = read('data/experience-contract.json');
  const texts = Object.fromEntries(registry.features.map((/** @type {string} */ f) => [f.replace(/^.*\//, '').replace(/\.feature$/, ''), text(f)]));
  return experienceOf(contract, texts);
}

/**
 * The software the design's Build scene builds, as kept evidence only (data/build.json, held to the build contract): its canonical features
 * each a .feature file held to the shared feature spec, and each step's SEJ edits after the scaffold held to the SEJ edit contract. Build
 * reads none of it: build-live.test.mjs holds what Build's rules derive from what the engineer typed to what these edits produced. A port's
 * contract named by reference ({"$ref": "flow/<id>"}) is Project code's flow contract itself (frontend/contracts/flow/<id>.schema.json): the
 * kernel holds each request and answer to it.
 */
export function keptBuild() {
  const kept = keptDoc('data/build.json');
  hold('build', kept, 'data/build.json');
  const features = kept.features.map((/** @type {string} */ p) => {
    if (!Object.hasOwn(inputs, p)) throw new Error(`no kept ${p}`);
    const text = inputs[p], { spec } = featureOfGherkin(text);
    hold('feature-spec', spec, p);
    return { path: p, text, spec };
  });
  const flow = (/** @type {string} */ id) => own(`frontend/contracts/flow/${id}.schema.json`);
  /** @type {(v: any) => any} */
  const resolved = (v) => (Array.isArray(v) ? v.map(resolved) : v && typeof v === 'object'
    ? (typeof v.$ref === 'string' && v.$ref.startsWith('flow/') ? flow(v.$ref.slice(5)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolved(x)])))
    : v);
  const stages = kept.stages.map((/** @type {any} */ st) => {
    const edits = keptDoc(st.edits);
    hold('sej-edit', edits, st.edits);
    return { ...st, file: st.edits, kept: edits, edits: resolved(edits) };
  });
  // The answers recorded on the example's own input, by provider step: the kernel holds each to its port's contract when the software runs.
  return { ...kept, features, stages, run: { ...kept.run, file: kept.run.answers, answers: keptDoc(kept.run.answers) } };
}

/**
 * What Build draws for any project, as Project code serves it (data/build-words.json), held to be the words the design took; and the port
 * each capability the example's feature calls declares, as the catalogue would serve it to the binder: its request and answer contracts
 * resolved, and as declared (`declared`, a contract named by reference where it names one so), from the declarations the design kept. The
 * binder reads only the port; every edit after it is Build's own rule.
 */
function buildOf() {
  const kept = keptBuild(), served = read('data/build-words.json');
  hold('build-words', served, 'data/build-words.json');
  const { $schema: _s, about: _a, ...words } = served;
  for (const [k, v] of Object.entries(words)) {
    const mine = k === 'stages' ? kept.stages.map(({ edits: _e, file: _f, kept: _k, ...st }) => st) : kept[k];
    if (canonical(v) !== canonical(mine)) throw new Error(`the served build words' ${k} are not the ${k} the design took`);
  }
  const binder = kept.stages.find((/** @type {any} */ st) => st.how === 'press');
  const ports = (binder?.edits ?? []).flatMap((/** @type {any} */ e, /** @type {number} */ i) => (e.provider ? [{ ...e.provider, declared: binder.kept[i].provider }] : []));
  // What the example's providers answered on its own input, kept evidence only, so a replay can generate its fixtures from real runs: the
  // served page has none until a project's own run is recorded, and offers Generate fixtures only then.
  return { build: { ...served, run: { given: kept.run.given, answers: kept.run.answers } }, ports };
}

/**
 * The languages a circuit is written in: Edit's words (data/language.json, held to its contract) and each profile it names, served at
 * data/languages/<id>.json, held to the shared engine's language-profile contract, naming itself by its file's id, painted in colour by an
 * editor profile the bundle paints, and named by its digest. @param {Record<string, any>} languages the editor profiles the bundle paints
 */
function languageOf(languages) {
  // What Project code serves is what the design took, each document less the contract it names.
  const taken = (/** @type {string} */ name, /** @type {any} */ x) => {
    const { $schema: _k, ...kept } = keptDoc(name), { $schema: _s, ...served } = x;
    if (canonical(kept) !== canonical(served)) throw new Error(`the served ${name} is not the ${name} the design took`);
    return x;
  };
  const X = taken('data/language.json', read('data/language.json'));
  hold('language', X, 'data/language.json');
  const docs = X.profiles.map((/** @type {string} */ id) => {
    const file = `data/languages/${id}.json`, p = taken(file, read(file));
    hold('language-profile', p, file);
    if (p.id !== id) throw new Error(`${file} names itself ${p.id}`);
    if (!(/** @type {any} */ (languages))[p.colour]) throw new Error(`${file} is painted as ${p.colour}, which no language profile is`);
    return p;
  });
  return languageData(X, docs);
}

/**
 * Project code in the engineer's own language (data/native.json), as the design's nine scenes play it, kept evidence only but for what
 * Project code serves: each language's template and binding rules, and the workspace's words, each held to what the design took. The
 * projects with their files, what the finder searches, the rule the engineer writes with its feature, the walkthrough and the recording
 * are the design's demonstration, never served. Each is held to its contract and to what it names. The design's scripts/bundle.mjs
 * nativeOf, reading only the kept evidence. @param {Record<string, any>} languages the editor profiles the bundle paints
 */
function nativeOf(languages) {
  const doc = (/** @type {string} */ name, /** @type {string} */ file) => { const x = keptDoc(file); hold(name, x, file); const { $schema: _s, ...rest } = x; return rest; };
  // What a new project starts from, and what its bindings are written by, are served in words of their own. The design's are kept evidence: a
  // template names its example, and a binding names a client library nobody publishes. The scenes replay the design's.
  const taken = (/** @type {string} */ name, /** @type {string} */ file) => {
    const { $schema: _s, ...kept } = keptDoc(file), mine = name === 'native-binding' ? bindingAsRead(kept) : kept;
    hold(name, mine, file);
    hold(name, read(file), `the served ${file}`);
    return mine;
  };
  const painted = (/** @type {any} */ f, /** @type {string} */ where) => { if (!languages[f.language]) throw new Error(`${where} is painted as ${f.language}, which no language profile is`); };
  const N = doc('native', 'data/native.json');
  // What the language service is handed to read a file by is served in words of its own: the page reads each language's row from the document
  // Project code serves, so a check reads it from there too. What the scenes replay of a language is still the design's.
  const served = read('data/native.json');
  hold('native-words', served, 'the served data/native.json');
  const rows = Object.fromEntries(Object.entries(N.languages).map(([id, row]) => [id, { .../** @type {any} */ (row), service: served.languages[id].service }]));
  for (const id of N.colours) doc('native-colour', `data/native/${id}.json`);
  const projects = Object.fromEntries(doc('native-projects', N.projects).projects.map((/** @type {any} */ p) => [p.id, { ...p, files: Object.fromEntries(p.files.map((/** @type {any} */ f) => {
    const at = `data/native/projects/${p.id}/${f.path}`;
    painted(f, at);
    if (!Object.hasOwn(inputs, at)) throw new Error(`no kept ${at}`);
    return [f.path, { language: f.language, text: inputs[at] }];
  })) }]));
  for (const p of Object.values(projects)) for (const k of [p.entry, p.manifest]) if (!p.files[k]) throw new Error(`${N.projects} ${p.id} names ${k}, which it has no file for`);
  const byLanguage = (/** @type {string} */ name, /** @type {string} */ folder) => Object.fromEntries(N[folder].map((/** @type {string} */ id) => {
    const file = `data/native/${folder}/${id}.json`, x = taken(name, file);
    if (x.language !== id) throw new Error(`${file} is for ${x.language}`);
    for (const f of Array.isArray(x.files) ? x.files : []) painted(f, file);
    return [id, x];
  }));
  const index = doc('native-index', N.index), rule = doc('native-rule', N.rule), walk = doc('native-walk', N.walk), recording = doc('native-recording', N.recording);
  const { spec } = featureOfGherkin(inputs[rule.feature]);
  hold('feature-spec', spec, rule.feature);
  for (const e of index.entries) if (!index.sources.some((/** @type {any} */ x) => x.id === e.source)) throw new Error(`${N.index} ${e.identity} is from ${e.source}, which is no source`);
  if (!projects[rule.project]?.files[rule.path]?.text.includes(rule.method)) throw new Error(`${N.rule} reads ${rule.method}, which ${rule.project} doesn't hold`);
  return { ...N, languages: rows, projects, templates: byLanguage('native-template', 'templates'), bindings: byLanguage('native-binding', 'bindings'), index, rule: { ...rule, spec }, walk, recording };
}

/** The design's binding rules as the generator reads them: each pattern that finds a line is what the line starts and ends with. @param {any} kept */
function bindingAsRead(kept) {
  const line = (/** @type {string} */ re) => { const [starts, ends] = re.replace(/^\^/, '').replace(/^\\s\*/, '').replace(/\$$/, '').split('.*').map((x) => x.replace(/\\(.)/g, '$1')); return { ...(starts ? { starts } : {}), ...(ends ? { ends } : {}) }; };
  const shaped = (/** @type {any} */ { after, before, swap, replace, through, ...r }) => (swap ? { ...r, at: 'within', has: '{Entry}(', lines: [swap.to.slice(1, -1)] }
    : replace ? { ...r, at: 'instead', has: replace, through: line(through).starts, beside: r.lines.slice(0, 1) } : { ...r, at: after ? 'after' : 'before', ...line(after ?? before) });
  return { ...kept, dependency: shaped(kept.dependency), edits: kept.edits.map(shaped) };
}

/**
 * The projects Build keeps beside its own, as kept evidence only (data/projects/<project>.json, each held to the build-project contract):
 * the Prove scene's backend and frontend. Each one's canonical features held to the shared feature spec, its steps' SEJ edits held to the
 * SEJ edit contract with every port's contract named by reference resolved (a flow contract is Project code's own; another project's
 * capability is what it takes, #given, or answers, #answer, read from that capability's circuit as its own project writes it), and each
 * port's implementation in the language of every kernel its profile names, named by its bytes. The design's scripts/bundle.mjs projectsOf,
 * reading only the kept evidence. @param {Record<string, any>} languages the colour profiles
 */
export function projectsOf(languages) {
  const flow = (/** @type {string} */ id) => own(`frontend/contracts/flow/${id}.schema.json`);
  /** @type {Record<string, any>} */ const capabilities = {}, projects = {}, worlds = {};
  /** The ports each project's binder declares, as Build's own are read (buildOf): what the binder binds the project's providers by. @type {any[]} */
  const ports = [];
  /** @type {(v: any) => any} */
  const resolved = (v) => {
    if (Array.isArray(v)) return v.map(resolved);
    if (!v || typeof v !== 'object') return v;
    if (typeof v.$ref === 'string' && v.$ref.startsWith('flow/')) return flow(v.$ref.slice(5));
    if (typeof v.$ref === 'string' && v.$ref.startsWith('capability/')) {
      const [id, part] = v.$ref.slice(11).split('#'), src = capabilities[id];
      if (!src) throw new Error(`no project builds the capability ${id}`);
      if (part !== 'given' && part !== 'answer') throw new Error(`${v.$ref}: a capability is named by what it takes (#given) or answers (#answer)`);
      return structuredClone(part === 'given' ? takesOf(src) : src.answer);
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolved(x)]));
  };
  const refsOf = (/** @type {any} */ v) => [...JSON.stringify(v).matchAll(/"\$ref":"capability\/([^"#]+)/g)].map((m) => m[1]);
  let pending = dir('data/projects').filter((f) => f.split('/').length === 3).map((f) => {
    const P = keptDoc(f);
    hold('build-project', P, f);
    if (`data/projects/${P.project}.json` !== f) throw new Error(`${f} names itself ${P.project}`);
    return { P, kept: P.stages.map((/** @type {any} */ st) => { const kept = keptDoc(st.edits); hold('sej-edit', kept, st.edits); return kept; }) };
  });
  // A project that binds another's capability is written after it, so the capability's port is read from its circuit as written.
  while (pending.length) {
    const ready = pending.filter((x) => x.kept.flatMap(refsOf).every((id) => capabilities[id]));
    if (!ready.length) throw new Error(`${pending.map((x) => x.P.project).join(', ')} bind a capability no project builds`);
    for (const { P, kept } of ready) {
      const features = P.features.map((/** @type {string} */ p) => {
        if (!Object.hasOwn(inputs, p)) throw new Error(`no kept ${p}`);
        const text = inputs[p], { spec } = featureOfGherkin(text);
        hold('feature-spec', spec, p);
        return { path: p, text, spec };
      });
      const stages = P.stages.map((/** @type {any} */ st, /** @type {number} */ i) => ({ ...st, file: st.edits, kept: kept[i], edits: resolved(kept[i]) }));
      for (const st of stages.filter((/** @type {any} */ x) => x.how === 'press')) st.edits.forEach((/** @type {any} */ e, /** @type {number} */ i) => { if (e.provider && !ports.some((p) => p.id === e.provider.id)) ports.push({ ...e.provider, declared: st.kept[i].provider }); });
      let world = applySejEdits({}, features.map((/** @type {any} */ f) => ({ source: f.spec.id, feature: f.spec })));
      for (const st of stages) world = applySejEdits(world, st.edits);
      for (const [id, src] of Object.entries(world)) capabilities[id] = src;
      const repair = P.repair ? keptDoc(P.repair) : null;
      const implementations = P.implementations.map((/** @type {any} */ x) => {
        if (!languages[x.language]) throw new Error(`${x.path ?? x.recipe} is painted as ${x.language}, which no language profile is`);
        if (x.path) return { ...x, text: inputs[x.path], digest: bytesOf(x.path) };
        // A port written by the adapter generator (the shared engine's js/adapter.js): from its recipe, its circuit's contracts, the database's
        // schema and the kernel language's adapter rules, every line credited to its rule; the rules before the project's repair write it as it
        // stood before.
        const recipe = keptDoc(x.recipe), rulesPath = `data/adapters/${x.kernel}.json`, rules = keptDoc(rulesPath), language = read(`data/languages/${x.kernel}.json`);
        hold('adapter-recipe', recipe, x.recipe);
        hold('adapter-profile', rules, rulesPath);
        const src = /** @type {any} */ (Object.values(world).find((/** @type {any} */ c) => (c.providers ?? []).some((/** @type {any} */ q) => String(q.id).startsWith(`${recipe.port}/`))));
        if (!src) throw new Error(`${x.recipe}: no circuit of ${P.project} calls the ${recipe.port} port`);
        const schema = P.database ? inputs[P.database.schema] : '';
        const written = (/** @type {any} */ r) => {
          const a = adapterOf({ src, port: recipe.port, recipe, schema, rules: r, language });
          if (!a.text) throw new Error(`${x.recipe} on the ${x.kernel} kernel: ${a.findings.map((/** @type {any} */ g) => `${g.at} ${g.says}`).join('; ')}`);
          return { file: a.file, text: a.text, credits: a.credits, revision: r.revision, digest: `sha256:${crypto.createHash('sha256').update(a.text).digest('hex')}`, rules: { id: r.id, revision: r.revision, digest: sha256(canonical(r)) } };
        };
        const now = written(rules), before = repair?.rules === x.kernel ? written(rulesAt(rules, repair.edits, true)) : null;
        return { ...x, path: `data/projects/${P.project}/providers/${now.file}`, text: now.text, digest: now.digest, credits: now.credits, rules: { path: rulesPath, id: rules.id, revision: now.revision, digest: bytesOf(rulesPath) }, written: now.rules, ...(before ? { before } : {}) };
      });
      const extra = (/** @type {string | undefined} */ p, /** @type {string} */ language) => (p ? { path: p, language, text: inputs[p], digest: bytesOf(p) } : null);
      // Each recipe the engineer wrote, by its path: what the adapter generator wrote each port from.
      const recipes = Object.fromEntries([...new Set(P.implementations.filter((/** @type {any} */ x) => x.recipe).map((/** @type {any} */ x) => x.recipe))].map((r) => [r, keptDoc(r)]));
      projects[P.project] = { ...P, features, stages, implementations, recipes, ...(P.database ? { database: { ...P.database, ...extra(P.database.schema, 'sql') } } : {}), ...(repair ? { repair: { path: P.repair, ...repair } } : {}) };
      worlds[P.project] = world;
    }
    pending = pending.filter((x) => !ready.includes(x));
  }
  return { projects, worlds, ports };
}

/**
 * The inputs a proof names that are the design's engine (../circuit-maintenance/js/), proved at the design's revision: the platform keeps
 * its own copy of each, never the design's bytes, so the proof is evidence of the design's engine, not of the platform's.
 */
export const ENGINE_INPUT = /^\.\.\/circuit-maintenance\//;
/**
 * What the proof proved (data/prove/proof.json, held to the prove contract), held to every input it names by its bytes: a proof of anything
 * since changed is no proof, and the bundle stops. An input that is the design's engine is not kept (ENGINE_INPUT). A failure the proof
 * records is no proof either. @param {any} proof @param {(name: string) => string | null} bytes each kept input's digest, null where none is kept
 */
export function proofOf(proof, bytes = (name) => (Object.hasOwn(inputs, name) ? bytesOf(name) : null)) {
  hold('prove#/$defs/proof', proof, 'data/prove/proof.json');
  const stale = Object.entries(proof.inputs ?? {}).filter(([p, d]) => !ENGINE_INPUT.test(p) && bytes(p) !== d).map(([p]) => p);
  if (stale.length) throw new Error(`data/prove/proof.json proves what has since changed (${stale.join(', ')})`);
  if (proof.failures.length) throw new Error(`data/prove/proof.json is ${proof.verdict}: ${proof.failures.join('; ')}`);
  return proof;
}
/**
 * The Prove scene's data: its words and glyph roles, as Project code serves them (data/prove.json, held to be what the design took and to the
 * prove contract's view), the plan the proof ran and what it proved, each kept evidence only.
 */
function proveOf() {
  const { $schema: _k, ...taken } = keptDoc('data/prove.json'), served = read('data/prove.json'), { $schema: _s, ...view } = served;
  if (canonical(taken) !== canonical(view)) throw new Error('the served prove words are not the words the design took');
  hold('prove#/$defs/view', served, 'data/prove.json');
  const plan = keptDoc('data/prove/plan.json');
  hold('prove#/$defs/plan', plan, 'data/prove/plan.json');
  return { ...view, plan, proof: proofOf(keptDoc('data/prove/proof.json')) };
}

/** Whether every rule taken still stands in what is served, in its order: a list may have grown, and a class of effect by its methods.
 * @param {any} taken @param {any} served @returns {boolean} */
const keepsRules = (taken, served) => {
  if (Array.isArray(taken)) { let from = 0; return Array.isArray(served) && taken.every((x) => { const n = served.slice(from).findIndex((y) => keepsRules(x, y)); from += n + 1; return n >= 0; }); }
  if (taken && typeof taken === 'object') return !!served && typeof served === 'object' && Object.keys(taken).every((k) => k === 'about' || keepsRules(taken[k], served[k]));
  return taken === served;
};

export function bundle() {
  checked.clear();
  const doc = (/** @type {string} */ name, /** @type {string} */ file) => { const x = read(file); hold(name, x, file); return x; };
  const kept = doc('project', 'data/project.json'), evidence = doc('evidence', 'data/evidence.json'), obligations = doc('obligations', 'data/obligations.json');
  // How a project is read is served (data/resolution/reading.json): the kept project reads it as Project code serves it. Rules may join it since.
  const { $schema: _, ...reading } = doc('reading', 'data/reading.json');
  if (!keepsRules(kept.reading, reading)) throw new Error('the served reading drops or changes a rule the design took');
  const project = { ...kept, reading };
  const ruleset = doc('ruleset', 'data/ruleset.json'), F = doc('fixtures', 'data/fixtures.json'), dispositions = doc('dispositions', 'data/dispositions.json');
  const acts = doc('acts', 'data/acts.json'), wording = doc('wording', 'data/wording.json'), inference = doc('inference', 'data/inference.json');
  for (const x of inference.inferences) for (const c of x.candidates) {
    const o = obligations.obligations.find((/** @type {any} */ y) => y.id === c);
    if (!o) throw new Error(`data/inference.json infers ${c}, which no obligation declares`);
    if (!o.evidence.cases.some((/** @type {any} */ k) => k.case === x.tells)) throw new Error(`data/inference.json tells ${x.action}'s candidates apart on ${x.tells}, which ${c} declares no case for`);
  }
  // The first upstream contract: the service every scene is a view of, and each scene's own feature its captions speak for.
  const { experience, sources } = experienceServed();
  hold('experience-contract', experience, 'data/experience-contract.json');
  const model = experience.consumers.find((/** @type {any} */ c) => c.id === inference.by);
  if (model?.kind !== 'model' || !model.produces.includes(inference.contract)) throw new Error(`${inference.by} must produce ${inference.contract}`);
  if (new Set(inference.inferences.map((/** @type {any} */ x) => x.action)).size !== inference.inferences.length) throw new Error('Expected one recommendation per action');
  for (const x of inference.inferences) if (!x.candidates.includes(x.default)) throw new Error(`${x.action}: the proposed default must be a candidate`);
  // The assembly's members, and the runs the assembly review kept for it, held to their bytes and to the part of the contract they are.
  const asm = doc('assembly', 'data/assembly.json'), traces = pinned(asm.runs.file, asm.runs.bytes).traces;
  hold('assembly#/$defs/traces', traces, asm.runs.file);
  // What each recorded run left for the person, tied to the run, its input, its circuit and the visits responsible.
  const output = doc('run-output', 'data/run-output.json');
  const digest = (/** @type {string} */ value) => 'sha256:' + crypto.createHash('sha256').update(value).digest('hex');
  for (const t of traces) {
    const matches = output.records.filter((/** @type {any} */ r) => r.run === t.test && r.revision === t.revision);
    const r = matches[0], root = t.visits.find((/** @type {any} */ v) => !v.parent);
    if (matches.length !== 1 || r.root !== root.id || r.circuit !== root.chip || r.outcome !== root.result || r.trace !== digest(JSON.stringify(t))) throw Error(`No unique output for ${t.test} and its recorded visits`);
    if (digest(JSON.stringify(r.input)) !== r.inputDigest) throw Error(`Wrong input for ${t.test}`);
    if (r.file && (!t.visits.some((/** @type {any} */ v) => v.id === r.file.visit && v.digest === r.file.digest) || digest(r.file.text) !== r.file.digest)) throw Error(`Wrong readback for ${t.test}`);
    if (r.reopened && (!r.file || !t.visits.some((/** @type {any} */ v) => v.id !== r.file.visit && v.digest === r.file.digest) || JSON.stringify(r.ui.facts) !== JSON.stringify(r.reopened.facts)))
      throw Error(`The restored application does not match the verified file for ${t.test}`);
  }
  if (output.records.length !== traces.length) throw Error('Unmatched invocation output');
  // What the user sees after each step of a run, captured from the project's own code: every declared run captured, every screen a capture
  // names held once, and a page held to the digest it is named by, its rendered image's.
  const screens = doc('screens', 'data/screens.json');
  for (const r of screens.runs) if (!screens.captures.some((/** @type {any} */ c) => c.revision === r.revision && c.circuit === r.circuit && c.case === r.case)) throw Error(`data/screens.json declares ${r.circuit} ${r.case} at ${r.revision}, never captured`);
  for (const c of screens.captures) for (const ref of [c.before, ...Object.values(c.after)]) if (!Object.hasOwn(screens.frames, ref)) throw Error(`data/screens.json: ${c.circuit} ${c.case} at ${c.revision} names ${ref}, which it doesn't hold`);
  for (const [ref, f] of Object.entries(screens.frames)) if (/** @type {any} */ (f).image != null && digest(/** @type {any} */ (f).image) !== ref) throw Error(`data/screens.json: the screen named ${ref} is ${digest(/** @type {any} */ (f).image)}`);
  const suite = asm.runs.suite, cases = new Set(suite.cases.map((/** @type {any} */ c) => c.id));
  const entry = obligations.obligations.find((/** @type {any} */ d) => d.intent.scenario === output.records[0].circuit);
  if (!entry || cases.size !== suite.cases.length || cases.size !== entry.evidence.cases.length || !entry.evidence.cases.every((/** @type {any} */ c) => cases.has(c.case)))
    throw Error('The integrated set must cover every fixture of its entry circuit exactly once');
  for (const c of suite.cases) {
    const r = output.records.find((/** @type {any} */ item) => item.run === c.id), visits = traces.find((/** @type {any} */ t) => t.test === c.id)?.visits;
    if (!r || !visits || r.circuit !== entry.intent.scenario || !new RegExp(suite.request.pattern).test(r.input[suite.request.field])) throw Error(`Missing fixture input for ${c.id}`);
    if (r.file && (!cases.has(c.onMatch) || !cases.has(c.onDifference) || !r.payload ||
        !visits.some((/** @type {any} */ v) => v.via === suite.write && v.digest === digest(r.payload)) ||
        !visits.some((/** @type {any} */ v) => v.via === suite.read && v.id === r.file.visit) ||
        (r.payload === r.file.text ? c.onMatch : c.onDifference) !== c.id))
      throw Error(`Missing or inconsistent external response for ${c.id}`);
    if (!r.file && (c.onMatch || r.payload || visits.some((/** @type {any} */ v) => [suite.read, suite.write].includes(v.via)))) throw Error(`Unexpected external effect for ${c.id}`);
  }
  for (const t of traces) if (!obligations.cases.some((/** @type {any} */ c) => c.id === t.test)) throw new Error(`${asm.runs.file} runs ${t.test}, which no case declares`);
  for (const m of asm.members) if (!obligations.obligations.some((/** @type {any} */ o) => o.id === m)) throw new Error(`data/assembly.json names ${m}, which no obligation declares`);
  /** @type {Record<string, any>} */ const taken = {}, edits = {};
  for (const r of project.revisions) {
    if (r.taken) { taken[r.taken.file] = pinned(r.taken.file, r.taken.bytes); hold('taken', taken[r.taken.file], r.taken.file); }
    if (r.edits) { edits[r.edits] = read(r.edits); hold('sej-edit', edits[r.edits], r.edits); }
  }
  for (const o of obligations.obligations) hold('feature-spec', o.spec, `data/obligations.json ${o.id} spec`);
  for (const [k, d] of Object.entries(F.declarations)) if (/** @type {any} */ (d).spec) hold('feature-spec', /** @type {any} */ (d).spec, `data/fixtures.json ${k} spec`);
  const resolver = read(ruleset.source);
  hold('sej-source', resolver, ruleset.source);
  // The qualification's measurements, held to the digest the evidence names, and the oracle and tests the resolver and fixtures were taken from.
  const qualification = pinned(evidence.real.file, evidence.real.bytes);
  for (const from of [ruleset.from, F.from]) if (bytesOf(from.file) !== from.bytes) throw new Error(`${from.file} is ${bytesOf(from.file)}, not ${from.bytes}`);
  // The original code the project holds from its commit, each file held to its bytes: a part's lines are shown from it beside its circuit.
  const code = Object.fromEntries(project.from.files.map((/** @type {any} */ x) => { if (bytesOf(x.file) !== x.bytes) throw new Error(`${x.file} is ${bytesOf(x.file)}, not the ${x.bytes} it is named with`); return [x.path, inputs[x.file]]; }));
  // The import records each port's function range; a component may point at a smaller interval within it, or a checked excerpt from an adapter.
  const review = keptDoc('data/source-review.json');
  hold('source-review', review, 'data/source-review.json');
  const words = doc('source-words', 'data/source-review.json').words;
  if (canonical(words) !== canonical(review.words)) throw new Error('the served source review words are not the words the design took');
  const base = project.revisions.find((/** @type {any} */ r) => r.id === review.revision)?.taken;
  if (!base || base.bytes !== review.sej) throw new Error('Source ranges must belong to the imported revision');
  const origins = /** @type {Record<string, any>} */ ({});
  for (const f of project.from.files) {
    const first = f.origin?.first ?? 1;
    origins[f.path] = { path: f.path, from: first, to: first + code[f.path].split('\n').length - 1 };
  }
  for (const m of taken[base.file].modules) {
    for (const binding of m.written.controller.bindings) {
      const file = project.from.files.find((/** @type {any} */ f) => f.path === binding.path);
      if (file && file.bytes !== binding.digest) throw new Error(`Different library bytes for ${binding.path}`);
    }
    for (const [name, port] of Object.entries(m.written.app.ports)) {
      const loc = m.written.controller.entries[name], file = origins[m.path];
      if (!file || loc.line < file.from || loc.end > file.to) throw new Error(`Original function missing for ${m.path} / ${name}`);
      origins[/** @type {any} */ (port).source] = { path: m.path, from: loc.line, to: loc.end };
    }
  }
  for (const [scenario, parts] of Object.entries(review.parts)) for (const [part, spans] of Object.entries(/** @type {any} */ (parts))) {
    for (const a of /** @type {any[]} */ (spans)) {
      const w = origins[a.source];
      if (!w || a.line < w.from || a.end > w.to || a.line > a.end) throw new Error(`${scenario} ${part}: outside ${a.source}`);
    }
  }

  // Every circuit is drawn with the shared engine's drawing, the page kernel among its kernels.
  const K = JSON.parse(text('../sej/data/kernels.json'));
  const cm = { ...W, kernels: { kernels: K.kernels, profiles: K.profiles }, models: { providers: [] }, sej: J.sej, strip: W.surface.panels.strip, panels: W.surface.panels };
  // Code in colour: the app's language profiles.
  const L = own('data/languages.json').languages;
  const languages = { json: L.json, javascript: L.javascript, typescript: L.typescript, gherkin: L.gherkin, java: L.java, python: L.python, csharp: L.csharp, sql: L.sql, xml: L.xml, toml: L.toml };
  for (const x of project.from.files) if (!(/** @type {any} */ (languages))[x.language]) throw new Error(`${x.path} is painted as ${x.language}, which no language profile is`);

  const surface = doc('surface', 'data/surface.json'), look = doc('look', 'data/look.json'), uses = doc('uses', 'data/uses.json'), needs = doc('needs', 'data/needs.json');
  doc('fit', 'data/fit.json');
  const glyphs = doc('glyphs', 'data/glyphs.json');
  // Every window of Project code and each mode's first arrangement, as the shared engine's one layout engine reads them (sej/js/windows.js).
  const windows = doc('windows', 'data/windows.json');
  const { build, ports: buildPorts } = buildOf(), language = languageOf(languages), { projects, worlds, ports: declared } = projectsOf(languages), prove = proveOf();
  // A capability a kept project builds is found with its circuit, as its own edits wrote it.
  const native = { ...nativeOf(languages), circuits: Object.fromEntries(Object.entries(worlds).map(([id, world]) => [id, Object.values(world)[0]])) };
  // The binder binds a provider by the port its capability declares: Build's own, and each the kept projects' binders declare.
  const ports = [...buildPorts, ...declared.filter((p) => !buildPorts.some((/** @type {any} */ q) => q.id === p.id))];
  /** @type {Record<string, any>} */ const found = {};
  for (const f of dir('data/scenes')) { const x = read(f); hold('scene', x, f); found[x.id] = x; }
  const scenes = Object.fromEntries([...uses.uses.map((/** @type {any} */ u) => u.scene), ...Object.keys(found)].filter((id, i, a) => found[id] && a.indexOf(id) === i).map((id) => [id, found[id]]));
  // Every step's caption is its scenario's, in its own scene's feature, with the providers that drive it.
  const captions = stepCaptions(experience, Object.values(scenes), obligations.obligations);
  for (const scene of Object.values(scenes)) for (const chapter of scene.chapters) for (const beat of chapter.beats) Object.assign(beat, captions.get(beat.serves.scenario));

  return {
    project, taken, edits, evidence, qualification: { observed: qualification.observed, counterexample: qualification.counterexample, coverage: qualification.coverage },
    obligations, resolver, ruleset: { ...ruleset, digest: sha256(canonical(resolver)) }, fixtures: { about: F.about, fixtures: fixturesOf(F) },
    dispositions, acts: acts.acts, wording, inference, experience, assembly: { about: asm.about, members: asm.members, runs: { ...asm.runs, traces: traces.map((/** @type {any} */ t) => ({ test: t.test, revision: t.revision, visits: t.visits, capture: t.capture ?? [] })) } },
    cm, languages, code, output, screens, review: { ...review, origins }, featureFiles: sources, build, ports, projects, prove, language, native,
    surface, look, glyphs, windows, uses: uses.uses, usesAbout: uses.about, needs: needs.needs, needsAbout: needs.about, scenes, shell: shellOf(),
  };
}
