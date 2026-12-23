// The Edit scene's states the expression commands' fixtures are taken from: each consumer fixture of read-expression-into-sej and
// verify-expression-projection (tools/frontend-kernel/page/fixtures/consumers/) played as the consumer runner plays it
// (consumer-bases.mjs langOf): the scene's beats through the fixture's own, then its actions. Each state gives what the page answered
// (agent/js/language.js langDocs) and what a command is handed: the working circuit, the profile as it is served, the draft and its
// change. Qualification material only.
import { readFileSync } from 'node:fs';
import { bundle } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { act, beatsOf, begin, seek } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { worldOf, workOf } from '../../../live-circuit/circuit/agent/js/build.js';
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

/** One consumer fixture's state. @param {any} f */
export function stateOf(f) {
  const beats = beatsOf(D.scenes.language), k = f.change.beat ? beats.findIndex((b) => b.id === f.change.beat) + 1 : 1;
  if (!k) throw Error('NOT_FOUND: ' + f.change.beat);
  let s = begin(D, seek(D, 'language', k - 1), k - 1);
  for (const a of beats[k - 1].do) s = act(D, s, a);
  s = { ...s, at: k };
  for (const a of (f.change.do ?? []).flatMap((/** @type {any} */ a) => (typeof a === 'string' ? beats.find((b) => b.id === a)?.do ?? [] : [a]))) s = act(D, s, a);
  const docs = langDocs(D, s), circuit = worldOf(D, workOf(s.build))[s.build.spec.id];
  return { id: f.id, expect: f.expect, reason: f.reason ?? null, docs, circuit, profile: docs?.draft ? servedProfile(docs.draft.profile) : null };
}

/** Every state a consumer's fixtures name, by fixture id. @param {string} consumer */
export const statesOf = (consumer) => fixtures(consumer).map(stateOf);

/**
 * What a fixture's run read, as the scenario runner reported it: the given, and each step's value on the run (a call's answer, else what
 * the step worked out). @param {any} f the fixture @param {any} run its run on the candidate
 */
const scopeOf = (f, run) => ({ ...(f.given ?? {}), ...Object.fromEntries((run?.steps ?? []).map((/** @type {any} */ st) => [st.name, st.calls?.[0]?.answer ?? st.value ?? null])) });

/**
 * The commands' fixture states, as states.json keeps them: each consumer fixture's request to its command and what the page answered there.
 * A reader's request is the draft with its projection, circuit and profile; a verifier's is the draft, the change, the circuit, the profile,
 * what each fixture reached and what each run read, kept only where the page compared the change.
 */
export function keptStates() {
  const read = statesOf('read-expression-into-sej').filter((s) => s.docs?.change).map((s) => ({ consumer: 'read-expression-into-sej', id: s.id, expect: s.expect, reason: s.reason,
    request: { draft: s.docs.draft, projection: s.docs.projection, circuit: s.circuit, profile: s.profile }, page: s.docs.change }));
  const verify = statesOf('verify-expression-projection').filter((s) => s.docs?.verification).map((s) => ({ consumer: 'verify-expression-projection', id: s.id, expect: s.expect, reason: s.reason,
    request: { draft: s.docs.draft, change: s.docs.change, circuit: s.circuit, profile: s.profile, runs: s.docs.verification.fixtures,
      scopes: s.docs.runs.map((/** @type {any} */ x) => scopeOf(x.f, x.r)) }, page: s.docs.verification }));
  return JSON.parse(JSON.stringify([...read, ...verify]));
}

// node --import ./tools/frontend-kernel/register.mjs docs/coding-agent/read-expression-into-sej/scene.mjs   writes states.json beside it
if (process.argv[1] && new URL(import.meta.url).pathname.endsWith(process.argv[1].replaceAll('\\', '/').replace(/^[A-Za-z]:/, ''))) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(new URL('states.json', import.meta.url), JSON.stringify({ about: 'The Edit scene\'s states the expression commands\' fixtures are taken from, written by scene.mjs. Never edited by hand.', states: keptStates() }, null, 1) + '\n');
  console.log('wrote states.json');
}
