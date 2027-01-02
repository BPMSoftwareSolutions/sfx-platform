// @ts-check
// How the coding agent's page and every feature it draws are held to contracts. This only checks: it reads the registry, the features, the
// experience contracts and js/page.js, and works out what each one names. Nothing the page runs, serves or keeps depends on it.
//   featuresOf()        → Map<feature id, { file, spec, consumers, sides, kind, by }>, every feature the registry names with its consumers
//   schemaOf(id)        → the schema a contract id names, with where it is kept, or null
//   lawOf(F, consumers) → what breaks the flow from a feature's input to its outcome
//   callsIn(text, …)    → the providers a piece of the page's code calls, itself or through a module it hands its client to
//   rangesOf(units, page) → where each range of the binding begins now, by the line it starts with
//   headerOf(unit, features) → the comment that stands above a range in the page, naming what it is bound to
import { readFileSync } from 'node:fs';
import { providersAsked } from '../../sej/js/experience.js';
import { featureOfGherkin, WORKED_OUT } from '../../sej/js/feature.js';

const AGENT = new URL('../', import.meta.url);
export const read = (/** @type {string} */ file) => readFileSync(new URL(file, AGENT), 'utf8');
export const json = (/** @type {string} */ file) => JSON.parse(read(file));
export const registry = json('registry.json');
const FLOW = 'frontend/contracts/flow/';

/** Where each contract id's schema is kept: a flow contract by its file's name, any other as the registry indexes it. @type {Map<string, string>} */
export const kept = new Map([
  ...registry.contracts.filter((/** @type {string} */ f) => f.startsWith(FLOW)).map((/** @type {string} */ f) => [f.slice(FLOW.length).replace(/\.schema\.json$/, ''), f]),
  ...Object.entries(registry.interfaceContracts),
]);
/** @param {string} id */
export const schemaOf = (id) => (kept.has(id) ? { file: /** @type {string} */ (kept.get(id)), schema: json(/** @type {string} */ (kept.get(id))) } : null);

/** Every registered feature with the consumers downstream of it, from the one contract that binds it. */
export function featuresOf() {
  const scenes = json('frontend/data/resolution/experience-contract.json'), behavior = json('frontend/data/project-behavior.json');
  const own = new Map(registry.interfaceBindings.map((/** @type {string} */ f) => [f, json(f)]).filter((/** @type {any} */ [, d]) => d.feature).map((/** @type {any} */ [f, d]) => [d.feature, { file: f, doc: d }]));
  return new Map([...registry.features, ...registry.interface].map((/** @type {string} */ file) => {
    const text = read(file), spec = featureOfGherkin(text).spec, mine = own.get(file);
    // A feature may hold the rules that work its circuit out: what it asks of each provider is then read from those rules.
    if (/^\s*#@/m.test(text)) spec.providers = [...spec.providers.filter((/** @type {any} */ p) => p.id === WORKED_OUT), ...providersAsked(spec, text)];
    // A step the feature's own rules work out is the circuit's: it holds its consumer contract under the capability's name.
    const itself = (/** @type {string} */ id) => (id === WORKED_OUT ? spec.id.replace(/\.v\d+$/, '') : id);
    for (const p of spec.providers) p.id = itself(p.id);
    for (const s of spec.scenarios) s.providers = s.providers?.map(itself);
    const [by, consumers] = registry.features.includes(file) ? ['frontend/data/resolution/experience-contract.json', scenes.consumers]
      : mine ? [mine.file, mine.doc.consumers]
        : behavior[spec.id] || behavior[spec.input.contract] ? ['frontend/data/project-behavior.json', behavior.consumers] : [null, []];
    return [spec.id, { file, spec, by, consumers, doc: mine?.doc ?? null }];
  }));
}

/**
 * The law of docs/scenario-driven-architecture.md, for one feature: every provider holds a consumer contract that serves exactly the
 * scenarios naming it, what one consumes another produces, one consumer decides the outcome, and each stands on a path to it.
 * @param {any} F a feature @param {any[]} consumers those of its service @param {any[]} [all] the features of that service
 */
export function lawOf(F, consumers, all = [F]) {
  /** @type {string[]} */ const off = [];
  const say = (/** @type {boolean} */ ok, /** @type {string} */ what) => { if (!ok) off.push(`${F.id}: ${what}`); };
  const by = new Map(consumers.map((c) => [c.id, c])), IN = F.input.contract, OUT = F.outcomeContract;
  say(by.size === consumers.length, 'a consumer is named twice');
  // A step the feature's own rules work out is the circuit itself. Where no consumer holds a contract under its name, it is nobody's to declare.
  const own = new Set(F.providers.filter((/** @type {any} */ p) => p.spec === WORKED_OUT && !by.has(p.id)).map((/** @type {any} */ p) => p.step)), asked = F.providers.filter((/** @type {any} */ p) => !own.has(p.step));
  const table = [...new Set(asked.map((/** @type {any} */ p) => p.id))], tagged = new Set(F.scenarios.flatMap((/** @type {any} */ x) => x.providers));
  say(JSON.stringify([...tagged].sort()) === JSON.stringify([...table].sort()), `its table declares ${table.filter((/** @type {string} */ p) => !tagged.has(p)).join(', ') || 'nothing'} unused and leaves ${[...tagged].filter((p) => !table.includes(p)).join(', ') || 'nothing'} undeclared`);
  for (const p of asked) {
    const c = by.get(p.id);
    if (!c) { say(false, `${p.id} holds no consumer contract`); continue; }
    say(p.kind === c.kind, `${p.id} is a ${p.kind} here and a ${c.kind} in its contract`);
    say(c.never.length > 0, `${p.id}'s contract forbids it nothing`);
    for (const k of p.takes ?? []) if (!kept.has(k)) say(false, `${p.id} takes ${k}, which is no contract`);
      else if (/\.v\d+$/.test(k)) say(c.consumes.includes(k) || c.produces.includes(k), `${p.id} takes ${k}, which its contract neither consumes nor produces`);
  }
  for (const s of F.scenarios) for (const p of s.providers) say(!!by.get(p)?.serves.includes(s.id), `${p} does not serve ${s.id}, whose caption names it`);
  const mine = new Set(F.scenarios.map((/** @type {any} */ s) => s.id)), known = new Set(all.flatMap((x) => x.scenarios.map((/** @type {any} */ s) => s.id)));
  for (const c of consumers) for (const s of c.serves) say(known.has(s) && (!mine.has(s) || F.scenarios.find((/** @type {any} */ x) => x.id === s).providers.includes(c.id)), `${c.id} serves ${s}, whose caption doesn't name it`);
  // The flow: the consumers serving this feature, with those of the service that hand it its input or carry its outcome.
  const S = consumers.filter((c) => c.serves.some((/** @type {string} */ s) => mine.has(s)) || [...c.consumes, ...c.produces].some((k) => k === IN || k === OUT));
  const inputs = new Set(all.map((x) => x.input.contract)), ends = new Set(all.map((x) => x.outcomeContract));
  const made = new Set(consumers.flatMap((c) => c.produces)), used = new Set(consumers.flatMap((c) => c.consumes));
  for (const c of S) for (const k of c.consumes) say(inputs.has(k) || made.has(k), `${c.id} consumes ${k}, which nothing produces`);
  for (const c of S) for (const k of c.produces) say(ends.has(k) || used.has(k), `${c.id} produces ${k}, which nothing consumes`);
  const down = new Set(S.filter((c) => c.produces.includes(IN)).map((c) => c.id)), have = new Set([IN]);
  for (const c of S) if (down.has(c.id)) c.produces.forEach((/** @type {string} */ k) => have.add(k));
  for (let grew = true; grew;) { grew = false; for (const c of S) if (!down.has(c.id) && c.consumes.some((/** @type {string} */ k) => have.has(k))) { down.add(c.id); c.produces.forEach((/** @type {string} */ k) => have.add(k)); grew = true; } }
  const up = new Set(S.filter((c) => c.consumes.includes(OUT) || c.produces.includes(OUT)).map((c) => c.id)), need = new Set([OUT]);
  for (const c of S) if (up.has(c.id)) c.consumes.forEach((/** @type {string} */ k) => need.add(k));
  for (let grew = true; grew;) { grew = false; for (const c of S) if (!up.has(c.id) && c.produces.some((/** @type {string} */ k) => need.has(k))) { up.add(c.id); c.consumes.forEach((/** @type {string} */ k) => need.add(k)); grew = true; } }
  for (const c of S) say(down.has(c.id) && up.has(c.id), `${c.id} stands on no path from ${IN} to ${OUT}`);
  const decides = consumers.filter((c) => c.produces.includes(OUT));
  // Where the consumer that decides the outcome is a step of the feature, each outcome's condition reads that step, or one the feature's own
  // rules work out from it, and no other.
  const steps = F.providers.filter((/** @type {any} */ p) => p.id === decides[0]?.id).map((/** @type {any} */ p) => p.step);
  if (steps.length) for (const o of F.outcomes) if (o.decidedBy) say(steps.includes(o.decidedBy.step) || own.has(o.decidedBy.step), `${o.id} is decided by ${o.decidedBy.step}, and ${decides[0].id} (${steps.join(', ')}) decides ${OUT}`);
  say(decides.length === 1, `${OUT} is decided by ${decides.map((c) => c.id).join(', ') || 'nothing'}, and one consumer decides an outcome`);
  say(S.some((c) => c.side === 'micro-frontend' && (c.consumes.includes(OUT) || c.produces.includes(OUT))), `${OUT} reaches the engineer through no module of the page`);
  return off;
}

/** What answers each published path. @type {Record<string, string>} */
const PATHS = {
  'circuits': 'estate-circuits', 'fixture-circuits': 'estate-circuits', 'declarations': 'estate-circuits', 'ontology': 'estate-circuits', 'catalogue': 'search-catalogue',
  'runs': 'run-reads', 'retained-runs': 'run-reads', 'agent-projects': 'read-agent-project', 'project-documents': 'project-store',
  'conversations': 'list-agent-conversations', 'conversations/': 'read-agent-conversation', 'conversations/events': 'follow-agent-conversations',
};
/** Two paths each answer two different reads, so the function says which. @type {Record<string, string>} */
const AT = { 'publication.js#INDEX': 'host-catalog-index', 'publication.js#ACTIVE': 'host-catalog-active', 'page.js#keepConversion': 'keep-sej-conversion', 'review.js#keepReview': 'keep-sej-conversion', 'review.js#readReviews': 'read-sej-conversion', 'remaining.js#readConversion': 'read-sej-conversion' };
/** Who answers a command whose name the code computes: each by the function that admits it and the words it admits. One not named here is
 * reported, so a new one can't pass unseen. @type {Record<string, string[]>} */
const ADMITS = {
  'page.js#arrange command': ['arrange-agent-conversation'],
  'page.js#admit s.command': ['send-agent-message', 'keep-agent-attachment', 'stop-agent-turn', 'resume-agent-turn', 'withdraw-agent-message', 'arrange-agent-conversation'],
  'estate-project.js#convertEstate CONVERTER': ['convert-estate-capabilities'], 'estate-project.js#runConverted CONVERTER': ['convert-estate-capabilities'],
  'estate-project.js#runConverted capabilityId': ['run-scenario-circuit'],
  'convert-module.js#convertModule policy.reader': ['parse-frontend-syntax'], 'convert-module.js#typeQuestions policy.capability': ['ask-system-one'],
  'frontend-loop.js#modelAdmission role.capability': ['ask-model'], 'ask-model.js#questionFor capability': ['ask-model'],
  'page-provider.js#compileSavedFeature provider': ['compile-gherkin'], 'page-provider.js#runRequest provider': ['run-scenario-circuit'],
  'sources.js#requestOf command[action]': ['read-public-source-repository'], 'sources.js#requestOf command.public': [],
  'page-provider.js#checkRequest b.provider': [],
  'project-verbs.js#runProjectVerb b.provider': ['transformation-agent', 'assemble-software', 'verify-scenario', 'publish-project-scenarios', 'run-scenario-circuit'],
  'transform-checkpoint.js#recoverTransform b.provider': ['transformation-agent'], 'transform-checkpoint.js#checkedCall port.provider': ['transformation-agent'],
  // The input a declaration takes, put in its envelope: what is admitted is said where it is called.
  'runs.js#inputAdmissionOf subject': [], 'conversion-candidate.js#askEstate provider': [],
};
/** Code without its comments and imports, so words about a call are never taken for one. @param {string} text */
const code = (text) => text.replace(/^import\b[^;]*;/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((l) => !/^\s*(\/\/|\*)/.test(l)).join('\n');
/** A module's functions by name, each with its code, and what it imports. @type {Map<string, { functions: Map<string, string>, imports: Map<string, [string, string]> }>} */
const modules = new Map();
const JS = new URL('js/', AGENT);
/** Modules loaded at once: `const [{ a }, { b }] = await Promise.all([import('…'), import('…')])`, each paired with the names taken from it. @param {string} text @returns {string[][]} */
const together = (text) => [...text.matchAll(/\[((?:\s*\{[^{}]*\}\s*,?)+)\]\s*=\s*await Promise\.all\(\[((?:\s*import\('[^']+'\)\s*,?)+)\]\)/g)]
  .flatMap(([, names, files]) => { const from = [...files.matchAll(/'([^']+)'/g)]; return [...names.matchAll(/\{([^{}]*)\}/g)].map((m, i) => ['', m[1], from[i][1]]); });
/** @param {string} text @param {URL} at */
const importsOf = (text, at) => new Map([...together(text), ...text.matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']+)'/g), ...text.matchAll(/\{([^{}]*)\}\s*=\s*await import\('([^']+)'\)/g)]
  .flatMap(([, names, from]) => names.split(',').map((n) => n.trim()).filter(Boolean).map((n) => { const [name, as] = n.split(/\s+as\s+|\s*:\s*/); return /** @type {[string, [string, string]]} */ ([as ?? name, [name, new URL(from, at).href]]); })));
/** @param {string} href */
function moduleOf(href) {
  const had = modules.get(href);
  if (had) return had;
  /** @type {string} */ let text = '';
  try { text = readFileSync(new URL(href), 'utf8'); } catch { /* A file served by another name declares nothing here. */ }
  const functions = new Map();
  /** @type {string | null} */ let at = null;
  for (const l of text.split('\n')) {
    const m = /^(?:export )?(?:async )?(?:function\*?|const|let|class) ([A-Za-z_$][\w$]*)/.exec(l);
    if (m) functions.set(at = m[1], '');
    if (at) functions.set(at, functions.get(at) + l + '\n');
  }
  const mod = { functions: new Map([...functions].map(([k, v]) => [k, code(v)])), imports: importsOf(text, new URL(href)) };
  modules.set(href, mod);
  return mod;
}
/** What one piece of code asks for itself, by the function it stands in. @param {string} text @param {string} where @param {Set<string>} unknown */
function asksOf(text, where, unknown) {
  /** @type {string[]} */ const ids = where === 'sources.js#fileRequestOf' ? ['read-public-source-file'] : []; // By the route its command declares.
  for (const [, path] of text.matchAll(/['`]\/workspace\/([a-z-]+(?:\/events|\/)?)/g)) {
    const kept = /^(sej-conversions|host-catalog)/.test(path) ? AT[where] : PATHS[path] ?? PATHS[path.replace(/\/$/, '')];
    if (kept) ids.push(kept); else unknown.add(`${where} reads /workspace/${path}`);
  }
  for (const [, name] of text.matchAll(/\b(?:hostAdmissionOf|inputAdmissionOf|admissionOf)\(\s*([^,()]+?)\s*,/g)) {
    if (/^'/.test(name)) ids.push(name.slice(1, -1));
    else if (ADMITS[`${where} ${name}`]) ids.push(...ADMITS[`${where} ${name}`]);
    else unknown.add(`${where} admits ${name}`);
  }
  // A run a circuit's provider makes is named where it is asked (conversion-candidate.js askEstate).
  if (/\baskEstate\(/.test(text)) for (const [, name] of text.matchAll(/\bask\('([^']+)'/g)) ids.push(name);
  return ids;
}
/** The admitter every command goes through reads the run it admitted: that is the command's own answer, not another read. The project's
 * commands are named where they are pressed (HELD), and the shell is a surface of its own, with contracts of its own. */
const CLIENT = new Set(['started', 'hostAdmissionOf', 'admissionOf', 'projectCommands']);
/** What a served press admits: each capability or agent resolution-needs.json names for it (served.js catalogued). */
export function servedBy() {
  const kinds = new Map(json('frontend/data/resolution/experience-contract.json').consumers.map((/** @type {any} */ c) => [c.id, c.kind]));
  return json('frontend/data/resolution/needs.json').needs.flatMap((/** @type {any} */ n) => n.by.filter((/** @type {string} */ id) => ['capability', 'agent'].includes(kinds.get(id))).map((/** @type {string} */ id) => ({ id, beats: n.beats })));
}
/** @param {string} href @param {string} name @param {Set<string>} seen @param {Set<string>} unknown @returns {string[]} */
function reached(href, name, seen, unknown) {
  if (CLIENT.has(name) || href.endsWith('/shell.js') || seen.has(href + '#' + name)) return [];
  seen.add(href + '#' + name);
  const mod = moduleOf(href), text = mod.functions.get(name);
  if (text === undefined) return [];
  return [...asksOf(text, `${href.split('/').pop()}#${name}`, unknown), ...heldIn(text), ...namesIn(text).flatMap((n) => (n === name ? [] : mod.functions.has(n) ? reached(href, n, seen, unknown)
    : mod.imports.has(n) ? reached(/** @type {any} */ (mod.imports.get(n))[1], /** @type {any} */ (mod.imports.get(n))[0], seen, unknown) : []))];
}
/** The names a piece of code uses. One inside a quoted reference ('page-provider.js#runRequest') is a word, not a call. @param {string} text */
const namesIn = (text) => [...new Set([...text.replace(/'[\w./-]+\.js#\w+'/g, "''").matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)\b/g)].map((m) => m[1]))];
/** What the page, or a module it hands its client to, asks for through a value it holds, not an imported name. @type {[RegExp, string[]][]} */
const HELD = [
  [/\bfetched\(INDEX\)/, ['host-catalog-index']], [/\bfetched\(ACTIVE\)/, ['host-catalog-active']],
  [/\bprojectCommands\([^)]*\)\.keep\(/, ['send-agent-message']], [/\bprojectCommands\([^)]*\)\.start\(/, servedBy().map((/** @type {any} */ s) => s.id)],
  [/\bOUTPUT_PATH\(/, ['run-reads']], [/\brunBuilt\(/, ['run-scenario-circuit']], [/\bm\.runCircuits\b/, ['run-reads', 'estate-circuits']],
];
const heldIn = (/** @type {string} */ text) => HELD.filter(([r]) => r.test(text)).flatMap(([, ids]) => ids);
/**
 * The providers a range of the page calls: by a path or a command its own code names, or through a function of a module it hands its
 * client to. A helper of the page's own answers for its calls in its own range.
 * @param {string} text the range's code @param {string[]} within the functions it stands in @param {string} page the whole page
 * @param {Set<string>} [unknown] filled with each call nothing here can name
 */
export function callsIn(text, within, page, unknown = new Set()) {
  const t = code(text), imports = new Map([...importsOf(page, JS), ...importsOf(text, JS)]), seen = new Set();
  const own = within.map((n) => `page.js#${n}`), where = own.find((w) => Object.keys(ADMITS).some((k) => k.startsWith(w + ' ')) || AT[w]) ?? own[0] ?? 'page.js#';
  return [...new Set([...asksOf(t, where, unknown), ...heldIn(t),
    ...namesIn(t).flatMap((n) => { const from = imports.get(n); return from ? reached(from[1], from[0], seen, unknown) : []; })])].sort();
}

/** The contracts a range carries: the input and outcome of each feature it serves, and what each provider it calls answers. @param {any} unit @param {Map<string, any>} features */
export function contractsOf(unit, features) {
  const ids = new Set(), at = [...new Set(unit.scenarios.map((/** @type {string} */ s) => s.split('#')[0]))];
  for (const id of at) { const F = features.get(id); if (!F) continue; ids.add(F.spec.input.contract).add(F.spec.outcomeContract);
    for (const c of F.consumers) if (unit.calls.includes(c.id) && F.spec.providers.some((/** @type {any} */ p) => p.id === c.id)) c.produces.forEach((/** @type {string} */ k) => ids.add(k)); }
  return [...ids].sort();
}

const WIDE = 150;
/** A line of a range's header, without its indent. */
export const HEADER = /^\/\/ (@capability:|  (@scenario:|calls |backend ))/;
/**
 * What stands above a range in the page, so its links are read with its code: each feature it serves and that feature's scenarios, by the
 * tags its .feature file writes them with, the contracts the feature takes and ends in, and each provider it calls with what that answers.
 * @param {any} unit @param {Map<string, any>} features @returns {string[]}
 */
export function headerOf(unit, features) {
  const answers = new Map(unit.calls.map((/** @type {string} */ id) => [id, new Set()])), at = new Set(unit.scenarios.map((/** @type {string} */ s) => s.split('#')[0]));
  const served = [...at].flatMap((id) => {
    const { spec, consumers } = features.get(id), rows = [`// @capability:${id} (${spec.input.contract} → ${spec.outcomeContract})`];
    for (const c of consumers) if (spec.providers.some((/** @type {any} */ p) => p.id === c.id)) c.produces.forEach((/** @type {string} */ k) => answers.get(c.id)?.add(k));
    for (const s of unit.scenarios) if (s.startsWith(id + '#')) {
      const tag = ' @scenario:' + s.split('#')[1];
      if (/** @type {string} */ (rows.at(-1)).length + tag.length > WIDE) rows.push('//  ' + tag); else rows[rows.length - 1] += tag;
    }
    return rows;
  });
  return [...served, ...[...answers].map(([id, made]) => `//   calls ${id}${made.size ? ' → ' + [...made].sort().join(', ') : ''}`), ...(unit.backend ?? []).map((/** @type {string} */ b) => '//   backend ' + b)];
}

/**
 * What each circuit written from the page serves, so its links are read with it as a range's are: the features and scenarios of the lines its
 * trace credits, each feature with the contracts it takes and ends in.
 * @param {Record<string, { line?: number }[]>} trace @param {any[]} units @param {Map<string, any>} features @returns {Record<string, any>}
 */
export function servesOf(trace, units, features) {
  const at = (/** @type {number | undefined} */ line) => (line ? units.find((u) => u.lines[0] <= line && line <= u.lines[1])?.scenarios ?? [] : []);
  return Object.fromEntries(Object.entries(trace).map(([circuit, credits]) => {
    /** @type {Record<string, any>} */
    const serves = {};
    for (const s of [...new Set(credits.flatMap((c) => at(c.line)))].sort()) {
      const [id, scenario] = s.split('#'), { spec } = features.get(id);
      (serves[id] ??= { request: spec.input.contract, outcome: spec.outcomeContract, scenarios: [] }).scenarios.push(scenario);
    }
    return [circuit, serves];
  }));
}

/** Where each range stands in the page as it is now: each begins at the next line that reads as the binding says it starts, with its header above it. @param {any[]} units @param {string} page */
export function rangesOf(units, page) {
  const lines = page.split('\n').map((l) => l.trim());
  if (lines.at(-1) === '') lines.pop();
  /** @type {string[]} */ const lost = [];
  let from = 0;
  const starts = units.map((u, i) => {
    const want = u.starts, k = lines.findIndex((_, n) => n >= from && want.every((/** @type {string} */ w, /** @type {number} */ j) => lines[n + j] === w));
    if (k < 0) { lost.push(`${u.does} (it started “${want.find((/** @type {string} */ w) => w).slice(0, 70)}”)`); return null; }
    from = k + 1;
    let top = k;
    while (HEADER.test(lines[top - 1] ?? '')) top--;
    return i === 0 ? 1 : top + 1; // What is put above the first range is in it.
  });
  return { lost, ranges: starts.map((s, i) => [s, (starts.slice(i + 1).find((x) => x !== null) ?? lines.length + 1) - 1]) };
}
