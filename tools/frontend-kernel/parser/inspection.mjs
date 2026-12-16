// A positive check of the current declarations. Filtered search can never
// prove absence or reconstruct a previous estate selection. GETs only.
import { declaredRunBody } from '../../../clients/api/run-response.mjs';
import { storedText } from '../../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { activeRead } from '../../../live-circuit/circuit/api-catalogue/js/publication.js';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { dependency } from '../mapping.mjs';
import { identityOf } from './binding.mjs';
import { preflightParser, readParserDependency } from './preflight.mjs';

const parser = dependency.semantics.realization.providerProfileId;
const summary = ({ kind, namespace, id, digest, revision }) => ({ kind, namespace, id, digest, revision });

function checkBytes(read) {
  const text = storedText(read.declaration);
  if (Buffer.byteLength(text) !== read.bytes || sha256(text) !== read.digest)
    throw Error('Declaration bytes differ from the published digest');
}

export async function selectedDefinition(get, kind, namespace, id) {
  const seen = new Set();
  let digest, model;
  for (let offset = 0; ; offset += 50) {
    const query = new URLSearchParams({ text: id, kinds: kind.toLowerCase(), offset: String(offset) });
    const page = await get('catalogue/search?' + query);
    model ??= page.model;
    if (page.contractId !== 'catalogue-search.v1' || !Number.isSafeInteger(model) || page.model !== model ||
        page.offset !== offset || !Array.isArray(page.matches) || page.matches.length > 50)
      throw Error('Incomparable search page for ' + id);
    for (const row of page.matches) {
      const key = JSON.stringify([row.kind, row.namespace, row.id]);
      if (seen.has(key)) throw Error('Duplicate search key for ' + id);
      seen.add(key);
      if (row.kind === kind && row.namespace === namespace && row.id === id) digest = row.digest;
    }
    if (page.matches.length < 50) break;
  }
  if (!/^sha256:[a-f0-9]{64}$/.test(digest)) throw Error('Selection unverified for ' + id);
  const def = await get('declarations/' + digest);
  if (def.contractId !== 'agent-declaration.v1' || def.kind !== kind || def.namespace !== namespace || def.id !== id ||
      def.current !== true || !Number.isSafeInteger(def.revision) || def.revision < 1 ||
      def.revisions !== def.revision || def.digest !== digest) throw Error('Declaration mismatch for ' + id);
  checkBytes(def);
  if (kind === 'PROVIDER') {
    const inspection = await get('providers/' + id + '/inspection');
    const lookup = identityOf(inspection, id);
    const row = inspection.resultSets.find(r => r.name === inspection.identityResultSet).rows[0];
    if (row.object_kind !== kind || row.namespace_id !== namespace || lookup.digest !== digest)
      throw Error('Provider inspection conflicts with search for ' + id);
  }
  return { model, def };
}

// Verify event identities, chunk hashes and cursor continuity before attributing
// an answer. The trace identifies a profile, not its current definition digest.
export function parserTestimony(runId, run, trace) {
  const path = new URL('/sfx/v1/runs/' + runId, 'https://api-staging.sidefx.io');
  const state = declaredRunBody(path, run);
  const { events } = declaredRunBody(new URL(path.href + '/events'), trace);
  const reads = events.filter(e => e.kind === 'observation' &&
    e.payload?.testimonyType === 'cell-execution-testimony.v1' &&
    e.payload.cellId === 'cell:mechanic:parse-frontend-syntax.read');
  const fact = reads[0]?.payload;
  if (state.capability?.subject !== 'parse-frontend-syntax' || state.state !== 'completed' ||
      state.exitCode !== 0 || state.partial !== false || reads.length !== 1 || fact.providerProfileId !== parser ||
      fact.disposition !== 'completed' || fact.outcomeVariant !== 'WRITTEN')
    throw Error('No unambiguous successful parser testimony');
  return { runId, cursor: reads[0].cursor, profile: parser, outcome: fact.outcomeVariant };
}

export async function inspectParser(get, runId) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId)) throw Error('Invalid parser run ID');
  const started = new Date().toISOString();
  const [raw, provider, control, port, run, trace] = await Promise.all([
    get('host-catalog/active'),
    selectedDefinition(get, 'PROVIDER', 'sidefx:providers', parser),
    selectedDefinition(get, 'PROVIDER', 'sidefx:providers', 'ask-model'),
    selectedDefinition(get, 'CAPABILITY', 'sidefx:platform-capabilities', parser + '-port.v1'),
    get('runs/' + runId), get('runs/' + runId + '/events?after=0'),
  ]);
  if (provider.model !== control.model || provider.model !== port.model) throw Error('Estate model changed');
  const selection = await readParserDependency(get, provider.def);
  checkBytes(selection.selected);
  const { profile } = provider.def.declaration.semantics;
  const target = port.def.declaration.semantics;
  if (target.status !== 'DECLARED' || target.projectionTarget !== 'node' ||
      target.implementationRef !== profile.implementationRef || !profile.mechanicIds.includes(port.def.id))
    throw Error('Parser port differs from the selected profile');
  const active = activeRead(raw, new Date().toISOString());
  const proof = await preflightParser(active, selection);
  return { started, checked: new Date().toISOString(), model: provider.model,
    generation: proof.generation, catalogue: proof.basis, provider: summary(provider.def),
    control: summary(control.def), port: summary(port.def), dependency: summary(selection.selected),
    program: proof.activeProgram, reader: proof.revision, cases: proof.cases.length,
    retained: parserTestimony(runId, run, trace) };
}
