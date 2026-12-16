// Only the locally built, archive-verified reader executes. Attached files are parser input.
import { createHash } from 'node:crypto';
import { stepsOf, revisedOf } from '../../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { sameValue } from '../../../live-circuit/circuit/api-catalogue/js/publication.js';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { dependency, hash } from '../mapping.mjs';
import { linkedReader } from '../writing/linked.mjs';
import { identityOf, providerPlan } from './binding.mjs';
import { guardOf } from './held.mjs';

const bytes = value => Buffer.byteLength(JSON.stringify(value));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export async function readParserProvider(get) {
  const id = dependency.semantics.realization.providerProfileId;
  const { digest } = identityOf(await get('providers/' + id + '/inspection'), id);
  if (!digest) throw Error('Parser provider selection unverified');
  const provider = await get('declarations/' + digest);
  if (provider.digest !== digest) throw Error('Unexpected parser provider readback');
  return readParserDependency(get, provider);
}

export async function readParserDependency(get, provider) {
  const semantics = provider.declaration?.semantics;
  const ref = (semantics?.catalog ?? semantics)?.dependency?.definitionDigest;
  if (!/^sha256:[a-f0-9]{64}$/.test(ref)) throw Error('Unexpected parser provider readback');
  const selected = await get('declarations/' + ref);
  if (selected.digest !== ref) throw Error('Unexpected parser dependency readback');
  return { provider, selected };
}

// Compare the entire declaration with the local profile, allowing the exact ordered
// list of program digests in the selected guard. Never execute a downloaded guard.
export function checkParserProvider(reader, serving, { provider, selected }) {
  const text = selected?.declaration?.semantics?.operations?.[0]?.programs?.node?.[0]?.arguments?.[0]?.value;
  const digests = typeof text === 'string' && text.match(/sha256:[a-f0-9]{64}/g);
  if (!digests || guardOf(digests) !== text) throw Error('Unrecognized parser program guard');
  const active = 'sha256:' + createHash('sha256').update(serving).digest('hex');
  if (!digests.includes(active)) throw Error('Parser provider does not admit the active program');
  if (!digests.includes(reader.bundleDigest)) throw Error('Parser provider does not admit the proposed program');
  const local = structuredClone({ entry: reader.entry, dependency: reader.dependency });
  local.entry.operations[0].program[0].arguments[0].value = guardOf(digests);
  local.dependency.operations[0].programs.node[0].arguments[0].value = guardOf(digests);
  if (!providerPlan(local, selected, provider).binding) throw Error('Parser provider selection unverified');
  return { provider: provider.digest, dependency: selected.digest, activeProgram: active };
}

export function checkParserCases(cases, replay) {
  if (!Array.isArray(cases) || !cases.length) throw Error('Parser cases required');
  return cases.map((fixture, index) => {
    const ordinal = index + 1;
    if (!object(fixture?.input) || !object(fixture.expected)) throw Error('Invalid parser case ' + ordinal);
    const { input, expected } = fixture;
    const actual = replay(input);
    if (actual?.status !== 'WRITTEN' || actual.code != null || !Array.isArray(actual.written?.holes)
        || actual.written.holes.length || !object(actual.written.sources) || !Object.keys(actual.written.sources).length)
      throw Error('Parser case ' + ordinal + ' did not produce a complete writing');
    if (!sameValue(actual, expected)) throw Error('Parser case ' + ordinal + ' differs from the expected answer');
    return { ordinal, inputBytes: bytes(input), expectedBytes: bytes(expected), answerDigest: hash(actual) };
  });
}

export async function preflightParser(active, selection, cases, proposedSteps) {
  const entry = active.originals.get('parse-frontend-syntax');
  if (!entry) throw Error('Parser absent from active catalogue');
  const fixtures = cases === undefined ? entry.fixtures : cases;
  if (Array.isArray(fixtures) && fixtures.length < entry.fixtures.length)
    throw Error('Replacement would drop parser cases. Check the complete ordered list.');
  const document = proposedSteps === undefined ? entry.document : revisedOf(entry.document, proposedSteps);
  const steps = stepsOf(document);
  const transform = 'sda-authority-transformation-port.v1';
  if (steps?.map(s => s.name).join() !== 'prepare,read,answer' || steps[0].platform !== transform ||
      steps[1].platform !== 'frontend-parser-v1-port.v1' || steps[2].platform !== transform)
    throw Error('Unexpected parser steps');
  const reader = await linkedReader();
  if (!sameValue(steps[1].configuration, reader.step)) throw Error('Parser step differs from the locally built reader');
  const serving = stepsOf(entry.document)?.find(s => s.name === 'read')?.configuration.program;
  if (typeof serving !== 'string') throw Error('Unexpected active parser program');
  const verified = checkParserProvider(reader, serving, selection);
  const checked = checkParserCases(fixtures, root => {
    const { request } = evaluate(steps[0].configuration.expression, { root, input: root });
    for (const [key, value] of Object.entries(reader.declared)) {
      if (!sameValue(request?.[key], value)) throw Error('Parser declaration mismatch for ' + key);
    }
    const input = reader.readPrepared(structuredClone(request));
    return evaluate(steps[2].configuration.expression, { root, input });
  });
  return { generation: active.manifest.generation, basis: active.catalogDigest, ...verified, program: reader.bundleDigest,
    revision: reader.declared.authority.revision, activeFixtureBytes: bytes(entry.fixtures),
    proposedFixtureBytes: bytes(fixtures), casesDigest: hash(fixtures), cases: checked };
}
