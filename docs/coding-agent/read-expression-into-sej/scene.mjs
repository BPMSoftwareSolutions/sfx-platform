// The Edit scene's states the expression commands' fixtures are taken from: each consumer fixture of read-expression-into-sej and
// verify-expression-projection (tools/frontend-kernel/page/fixtures/consumers/) played as the consumer runner plays it
// (consumer-bases.mjs langOf): the scene's beats through the fixture's own, then its actions. Each state gives what the page answered
// (agent/js/language.js langDocs) and what a command is handed: the working circuit, the profile as it is served, the draft and its
// change. Qualification material only.
import { readFileSync } from 'node:fs';
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { act, beatsOf, begin, seek } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { projectData, scenarioRunDoc, worldOf, workOf } from '../../../live-circuit/circuit/agent/js/build.js';
import { langDocs } from '../../../live-circuit/circuit/agent/js/language.js';

export const D = bundle();
const fixtures = (/** @type {string} */ consumer) => JSON.parse(readFileSync(new URL(`../../../tools/frontend-kernel/page/fixtures/consumers/${consumer}.json`, import.meta.url), 'utf8')).fixtures;
/** The profile a digest names, as it is served: the language's profile document. @param {string} digest */
export function servedProfile(digest) {
  const p = Object.values(D.language.profiles).find((x) => /** @type {any} */ (x).digest === digest);
  if (!p) throw Error('PROFILE_NOT_FOUND: ' + digest);
  const { digest: _d, ...plain } = /** @type {any} */ (p);
  return plain;
}

/**
 * One consumer fixture's state: the documents the page answers there, the circuit and the profile; and, where its last press was the
 * engineer's decision, the documents as they stood when it was pressed, which the decision was made on (`decided`). @param {any} f
 */
export function stateOf(f) {
  const beats = beatsOf(D.scenes.language), k = f.change.beat ? beats.findIndex((b) => b.id === f.change.beat) + 1 : 1;
  if (!k) throw Error('NOT_FOUND: ' + f.change.beat);
  let s = begin(D, seek(D, 'language', k - 1), k - 1), before = /** @type {any} */ (null), verified = null;
  const play = (/** @type {any} */ a) => { before = langDocs(D, s); verified = before?.verification ?? verified; s = act(D, s, a); };
  for (const a of beats[k - 1].do) play(a);
  s = { ...s, at: k };
  if (f.change.extra) s = { ...s, build: { ...s.build, extra: [...(s.build.extra ?? []), ...Object.entries(f.change.extra).map(([to, sej]) => ({ source: s.build.spec.id, change: to, to: sej }))] } };
  const actions = (f.change.do ?? []).flatMap((/** @type {any} */ a) => (typeof a === 'string' ? beats.find((b) => b.id === a)?.do ?? [] : [a]));
  for (const a of actions) play(a);
  const last = actions.at(-1) ?? beats[k - 1].do.at(-1), docs = langDocs(D, s), circuit = worldOf(projectData(D, s.build.project), workOf(s.build))[s.build.spec.id];
  const decided = ['lang:accept', 'lang:discard'].includes(last?.click) ? before : null;
  const runs = docs?.runs ? docs.runs.map((/** @type {any} */ x) => scenarioRunDoc(projectData(D, s.build.project), s.build, circuit, x.f, x.r)) : null;
  return { id: f.id, expect: f.expect, reason: f.reason ?? null, docs, decided, verified, runs, circuit, profile: docs?.draft ? servedProfile(docs.draft.profile) : null };
}

/** Every state a consumer's fixtures name, by fixture id. @param {string} consumer */
export const statesOf = (consumer) => fixtures(consumer).map(stateOf);

/**
 * The commands' fixture states, as states.json keeps them: each consumer fixture's request to its command and what the page answered there.
 * Each request holds exactly the members its request contract settles (the owner's decision of 2026-12-23). A reader's is the draft and
 * its projection; a verifier's the projection, the change and the scenario runner's runs of the candidate, kept only where the page
 * compared the change; a projector's the circuit alone, a bare sej-source, kept where the page wrote a projection; an applier's the edit
 * request, the change, the verification the decision names and the decision, kept where the engineer decided. Beside a reader's and a
 * verifier's request is what project-store would hand it by digest once a member names it (`stored`): qualification material only.
 */
export function keptStates() {
  const read = statesOf('read-expression-into-sej').filter((s) => s.docs?.change).map((s) => ({ consumer: 'read-expression-into-sej', id: s.id, expect: s.expect, reason: s.reason,
    request: { contractId: 'read-expression-into-sej-request.v1', draft: s.docs.draft, projection: s.docs.projection }, stored: { circuit: s.circuit }, page: s.docs.change }));
  const verify = statesOf('verify-expression-projection').filter((s) => s.docs?.verification).map((s) => ({ consumer: 'verify-expression-projection', id: s.id, expect: s.expect, reason: s.reason,
    request: { contractId: 'verify-expression-projection-request.v1', projection: s.docs.projection, change: s.docs.change, runs: s.runs },
    stored: { draft: s.docs.draft, circuit: s.circuit }, page: s.docs.verification }));
  const project = statesOf('project-sej-expression').filter((s) => s.docs?.projection).map((s) => ({ consumer: 'project-sej-expression', id: s.id, expect: s.expect, reason: s.reason,
    request: s.circuit, page: s.docs.projection }));
  const apply = statesOf('apply-circuit-edit').filter((s) => s.docs?.result && s.decided?.change).map((s) => ({ consumer: 'apply-circuit-edit', id: s.id, expect: s.expect, reason: s.reason,
    request: { contractId: 'apply-circuit-edit-request.v1', request: s.decided.request, change: s.decided.change, verification: s.decided.verification ?? s.verified,
      decision: s.docs.decision }, page: s.docs.result }));
  return JSON.parse(JSON.stringify([...read, ...verify, ...project, ...apply]));
}

// node --import ./tools/frontend-kernel/register.mjs docs/coding-agent/read-expression-into-sej/scene.mjs   writes states.json beside it
if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].replaceAll('\\', '/').replace(/^[A-Za-z]:/, ''))) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(new URL('states.json', import.meta.url), JSON.stringify({ about: 'The Edit scene\'s states the expression commands\' fixtures are taken from, written by scene.mjs. Never edited by hand.', states: keptStates() }, null, 1) + '\n');
  console.log('wrote states.json');
}
