// @ts-check
// What answers the capability finder (agent/js/find-capability.sej.json, written from frontend/data/interface/find-capability.v1.feature) in a
// project of the engineer's own: this project's features, their other projects, the capabilities the API catalogue publishes, and the estate's
// search and contracts. Every answer is a published read, so searching starts no run. The circuit decides which words count, whose contracts
// are read, what order the matches stand in and what is said of a source that didn't answer. Here each document is only read into its parts.
import { sha256 } from '../../sej/js/declaration.js';
import { WORKED_OUT, featureOfGherkin } from '../../sej/js/feature.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { readProjectCode } from './ide.js';
import { entryOf, fileOf, filesOf } from './native.js';

const FEATURE = /^features\/.+\.feature$/, codeOf = (/** @type {any} */ err) => String(err?.message ?? err);
/** How long what a read answered is used again, and how long typing rests before it is searched for, in milliseconds. */
const FRESH = 300000, RESTS = 400;
/** What came of one step, or the code that says why nothing did. @param {(step: any) => any} answer */
const gives = (answer) => async (/** @type {any} */ step) => { try { return { code: null, ...await answer(step) }; } catch (err) { return { code: err instanceof TypeError ? 'API_UNREACHABLE' : codeOf(err) }; } };

// @capability:find-capability.v1 @scenario:find-estate @scenario:find-here
/** A schema's fields, each with its type, whether it must be given, and the values it allows. @param {any} schema @returns {any[]} */
const fieldsOf = (schema) => Object.entries(schema?.properties ?? {}).map(([name, /** @type {any} */ x]) => ({ name, type: [x.type ?? (x.enum ? [...new Set(x.enum.map((/** @type {any} */ v) => (v === null ? 'null' : typeof v)))] : 'object')].flat(),
  items: typeof x.items?.type === 'string' ? x.items.type : null, required: (schema.required ?? []).includes(name), ...(x.const !== undefined && typeof x.const !== 'object' ? { fixed: x.const } : {}), values: x.enum?.filter((/** @type {any} */ v) => typeof v === 'string') ?? null }));
const typed = (/** @type {any[]} */ fields) => fields.map(({ values, ...f }) => f);
/** What a contract takes: its own fields, or its payload's where it is an envelope (workbench/js/runs.js inputAdmissionOf). @param {string | null} contract @param {any} schema */
const takes = (contract, schema) => { const wrapped = !!(schema?.properties?.contractId && schema.properties.payload); return { contract, wrapped, fields: typed(fieldsOf(wrapped ? schema.properties.payload : schema)) }; };

// @capability:find-capability.v1 @scenario:find-here @scenario:find-in-projects
/** One feature read into its parts, or null where it doesn't read. @param {string} text @returns {any} */
export function partsOf(text) {
  /** @type {any} */ let read;
  try { read = featureOfGherkin(text); } catch { return null; }
  const spec = read.refused ? null : read.spec, answer = /^ *#@answer (.+)$/m.exec(text)?.[1];
  if (!spec) return null;
  return { id: spec.id, title: spec.title, purpose: spec.purpose || spec.title, digest: sha256(text), calls: [...new Set(spec.providers.map((/** @type {any} */ p) => p.id))].filter((p) => p !== WORKED_OUT),
    input: { contract: spec.input.contract ?? null, wrapped: false, fields: spec.input.fields.map((/** @type {any} */ f) => ({ ...typed(fieldsOf({ properties: { [f.name]: f.schema ?? {} } }))[0], required: f.required !== false })) },
    ends: spec.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification ?? null })), answer: answer ? fieldsOf(JSON.parse(answer)) : [], code: null };
}
// @capability:find-capability.v1 @scenario:find-estate @scenario:contract-unread
/** A capability of the estate read into the same parts: what it takes from its operations, how it ends from its feature where that says so.
 * @param {string} id @param {any} operations capability-operations.v1 @param {any} feature capability-feature.v1, or null where the estate has none */
export function estatePartsOf(id, operations, feature) {
  const main = operations.scenarios.find((/** @type {any} */ s) => s.id === id) ?? operations.scenarios[0], own = feature?.text ? partsOf(feature.text) : null;
  const input = main?.inputs?.find((/** @type {any} */ i) => i.state === 'RESOLVED' && i.schema) ?? null, one = (/** @type {any} */ x) => (typeof x === 'string' && x.trim() ? x.replace(/\s+/g, ' ').trim() : null);
  return { id, title: own?.title ?? one(/^ *Feature: (.+)$/m.exec(feature?.text ?? '')?.[1]) ?? id, purpose: own?.purpose ?? one(/^ *I want (.+)$/m.exec(feature?.text ?? '')?.[1]) ?? one(feature?.description),
    digest: 'sha256:' + operations.digest, calls: [...new Set(operations.scenarios.flatMap((/** @type {any} */ s) => (s.ports ?? []).map((/** @type {any} */ p) => p.platform ?? p.id)))].filter((p) => p !== WORKED_OUT),
    input: input ? takes(input.contract, input.schema) : null, ends: own?.ends ?? [], answer: own?.answer ?? [], code: input ? null : 'CONTRACT_NOT_RESOLVED' };
}

/** @param {any} on the page: what is on its screen (`now`), what it reads with (`fetched`, `holder`), the engineer's projects, and what changes and draws it */
export function projectFinder(on) {
  /** What each read answered. A read that failed is asked again. @type {Map<string, { at: number, said: Promise<any> }>} */
  const reads = new Map();
  const fresh = (/** @type {string} */ key) => Date.now() - (reads.get(key)?.at ?? 0) < FRESH;
  /** @template T @param {string} key @param {() => Promise<T>} read @returns {Promise<T>} */
  function once(key, read) {
    if (fresh(key)) return /** @type {any} */ (reads.get(key)).said;
    const said = read();
    reads.set(key, { at: Date.now(), said });
    said.catch(() => { if (reads.get(key)?.said === said) reads.delete(key); });
    return said;
  }
  /** The text of each feature that was read, by the match it is of. @type {Map<string, string>} */
  const texts = new Map();
  /** What the estate answered for each contract asked. @type {Map<string, any>} */
  const contracts = new Map();

  /** One capability's contract and feature. A feature the estate doesn't have leaves the contract as it stands. @param {any} c */
  async function contractOf(c) {
    const at = '/workspace/circuits/' + encodeURIComponent(c.id), [ops, feature] = await Promise.all([on.fetched(at + '/operations'), on.fetched(at + '/feature').catch(() => null)]);
    if ((await on.holder.answer('capability-operations.v1', ops)).capabilityId !== c.id || !ops.scenarios?.length) throw Error('CONTRACT_NOT_RESOLVED');
    if (feature?.text) texts.set(c.identity, feature.text);
    return estatePartsOf(c.id, ops, feature);
  }
  /** The features of another project, each in its parts. @param {{ id: string, name: string }} p */
  async function featuresOf(p) {
    const files = readProjectCode(p.id, await on.fetched('/workspace/agent-projects/' + encodeURIComponent(p.id)), {})?.files;
    if (!files) throw Error('PROJECT_NOT_READ');
    return Object.entries(files).filter(([path]) => FEATURE.test(path)).flatMap(([, text]) => { const part = partsOf(text); if (part) texts.set(`unpublished/${part.id}@${part.digest.slice(7, 17)}`, text); return part ? [{ ...part, project: p.id, name: p.name }] : []; });
  }

  // @capability:find-capability.v1 @scenario:find-estate @scenario:find-catalogue @scenario:find-here @scenario:find-in-projects @scenario:tell-apart
  //   @scenario:open-match @scenario:contract-unread @scenario:source-unread @scenario:nothing-read @scenario:none-found @scenario:not-asked
  /** One search, from the words to the matches. @param {string} project @param {string} words @param {Record<string, string>} features this project's own, by path
   * @param {string[]} opened the matches whose contracts are read whatever their place @param {boolean} reading false to answer with the contracts already read */
  async function search(project, words, features, opened, reading) {
    const { findCapability } = await openSej('agent/js/find-capability.sej.json');
    const others = on.list().filter((/** @type {any} */ p) => !p.archived && p.projectId !== project).map((/** @type {any} */ p) => ({ id: p.projectId, name: p.name ?? '' }));
    const ended = await findCapability(words, project, Object.entries(features).map(([path, text]) => ({ path, digest: sha256(text) })), others, opened, {
      'ide-js': gives(async (step) => { const { ok, says } = await on.holder.request(step.asked); return { holds: ok, says: ok ? null : says }; }),
      'feature-reader': gives((step) => ({ circuits: step.files.flatMap((/** @type {string} */ path) => { const part = partsOf(features[path]); if (part) texts.set(`unpublished/${part.id}@${part.digest.slice(7, 17)}`, features[path]); return part ? [part] : []; }) })),
      'read-agent-project': gives(async (step) => {
        const read = await Promise.all(step.projects.map((/** @type {any} */ p) => once('project ' + p.id, () => featuresOf(p)).then((circuits) => ({ circuits }), (err) => ({ circuits: [], lost: { name: p.name, code: codeOf(err) } }))));
        return { circuits: read.flatMap((r) => r.circuits), unread: read.flatMap((r) => r.lost ?? []) };
      }),
      'host-catalog-index': gives(async () => ({ listed: (await once('catalogue', on.listed)).map((/** @type {any} */ c) => c.id) })),
      'search-catalogue': gives(async (step) => {
        const said = await once('words ' + step.text, () => on.fetched('/workspace/catalogue/search?' + new URLSearchParams({ text: step.text, kinds: 'capability', offset: '0' })));
        if (said?.contractId !== 'catalogue-search.v1' || !Array.isArray(said.matches)) throw Error('CATALOGUE_SEARCH_CONTRACT_MISMATCH');
        return { matches: said.matches.filter((/** @type {any} */ m) => m.family === 'capability').map((/** @type {any} */ m) => ({ id: m.id, namespace: m.namespace })), more: said.matches.length >= 50 };
      }),
      'estate-circuits': gives(async (step) => {
        if (reading) await Promise.all(step.capabilities.map(async (/** @type {any} */ c) => contracts.set(c.identity, await once('contract ' + c.identity, () => contractOf(c)).catch((err) => ({ id: c.id, title: null, purpose: null, digest: null, calls: null, input: null, ends: [], answer: [], code: codeOf(err) })))));
        return { circuits: step.capabilities.filter((/** @type {any} */ c) => contracts.has(c.identity) && (reading || fresh('contract ' + c.identity))).map((/** @type {any} */ c) => ({ ...contracts.get(c.identity), identity: c.identity })) };
      }),
    });
    void on.holder.outcome(ended);
    return { ...ended, entries: ended.entries.map((/** @type {any} */ e) => ({ ...e, text: texts.get(e.key) ?? null })) };
  }

  let asked = '', turn = 0;
  /** @type {any} */ let waits;
  // @capability:discover-capability.v1 @scenario:search-at-caret @scenario:resolve-same-name @scenario:search-elsewhere
  /** Each state the project is shown in: what is typed is searched for once it rests, and a match opened before its contract was read is read then. The
   * names are shown first, and the contracts as they come. @param {any} D @param {any} s */
  return (D, s) => {
    const n = s.nat;
    if (!n || !D.native?.finds) return;
    const words = n.query.trim(), sel = entryOf(D, n, n.sel), opened = [...new Set([...(n.found?.words === words ? n.found.opened : []), ...(sel?.found && sel.published && !sel.contract && !sel.code ? [sel.identity] : [])])], key = JSON.stringify([n.project, words, opened]);
    if (key === asked) return;
    const typing = JSON.parse(asked || '[]')[1] !== words, mine = ++turn;
    asked = key;
    clearTimeout(waits);
    if (!words) return;
    const features = Object.fromEntries(filesOf(D, n, n.project).filter((path) => FEATURE.test(path)).map((path) => [path, /** @type {any} */ (fileOf(D, n, `${n.project}/${path}`)).text]));
    const found = (/** @type {any} */ ended, /** @type {boolean} */ reads) => {
      if (mine !== turn || on.now()?.D.resolution !== D) return;
      const { entries, unread, more, status } = ended;
      on.moves((/** @type {any} */ R, /** @type {any} */ now) => (now.nat?.query.trim() !== words ? now : { ...now, nat: { ...now.nat, found: { words, opened, status, unread, more, reads, keys: entries.map((/** @type {any} */ e) => e.key) },
        met: { ...now.nat.met, ...Object.fromEntries(entries.map((/** @type {any} */ e) => [e.key, metOf(e)])) } } }));
      on.draw();
    };
    waits = setTimeout(async () => {
      try {
        const first = await search(n.project, words, features, opened, false), lacks = first.entries.some((/** @type {any} */ e) => e.published && !e.contract && !e.code);
        found(first, lacks);
        if (lacks && mine === turn) found(await search(n.project, words, features, opened, true), false);
      } catch (err) { found({ entries: [], unread: [{ source: 'estate', name: null, code: codeOf(err) }], more: false, status: 'NOT_READ' }, false); }
    }, typing ? RESTS : 0);
  };
}
/** A match as the workspace holds it beside what it already knows of a capability. What no read says stays unsaid. @param {any} e */
export const metOf = (e) => ({ ...e, found: true, authority: { scope: null, owner: null, granted: [] }, effects: null, usages: null });
