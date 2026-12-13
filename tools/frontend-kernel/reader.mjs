// Catalogue authoring only. A request with no frontend object follows all nine
// existing steps. The four existing database/capability crossings stay in order.
import { readFileSync } from 'node:fs';
import { stepsOf, revisedOf, invokesOf, invokedOf, documentOf } from '../../live-circuit/circuit/api-catalogue/js/declaration.js';
import { foundation, dependency } from './mapping.mjs';
import { authorityJournalKey, storageRecords, readDeclarationSteps, storageRequest } from './authority/selection.mjs';

const lit = value => ({ op: 'literal', value });
const path = (path, from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const object = fields => ({ op: 'object', fields });
const merge = (...values) => ({ op: 'merge', values });
const select = (when, yes, no) => ({ op: 'if', when, then: yes, else: no });
const is = (value, type) => ({ op: 'structural-equals', left: { op: 'type', value }, right: lit(type) });
const frontend = path('frontend', 'root');
const namespace = 'sidefx:capabilities';
const parse = 'parse-frontend-syntax';
const transform = 'sda-authority-transformation-port.v1';
const step = (name, expression) => ({ name, platform: transform, configuration: { expression } });
const text = file => readFileSync(new URL('../../docs/frontend-kernel/reading/' + file + '.sql', import.meta.url), 'utf8')
  .replaceAll('\r\n', '\n').trimEnd();
const sql = (statement, input) => object({
  executionTarget: lit('sql-database-reader'), executionNamespace: lit(namespace), executionScenario: lit('sql-database-reader'),
  inputType: lit('json'), dispatchRequest: object({ dataSource: lit('sfx-estate-database'), statement: lit(statement),
    resultColumn: lit('value'), input }),
});

export function readerSql(providerBytes) {
  const [authority, dep, archive, member] = storageRecords(providerBytes).records;
  const a = foundation.addition, profile = dependency.semantics.realization.providerProfileId;
  if (authority.digest !== a.canonical) throw Error('Unexpected authority pin');
  const values = { dependencyKey: dep.key, dependencyDigest: dep.digest, dependencyHash: dep.digest.slice(7),
    archiveKey: archive.key, archiveEnvelope: archive.digest, memberKey: member.key, memberEnvelope: member.digest,
    profile, dependency: dependency.address.id, authority: a.authority, authorityKey: authorityJournalKey,
    authorityDigest: authority.digest, authorityHash: authority.digest.slice(7), priorHash: a.basis.digest.slice(7),
    revision: a.basis.revision + 1 };
  const render = name => text(name).replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const value = values[key];
    if (!value || !/^[A-Za-z0-9._:/-]+$/.test(String(value))) throw Error('Invalid reading SQL field ' + key);
    return value;
  });
  return { measure: render('measure'), dependency: render('dependency'), mapping: render('select') };
}

export function readingSteps(prior, statements) {
  if (prior?.map(x => x.name).join() !== 'check,measure,parse,parsed,observe,observed,name,named,answer'
    || prior.some((x, i) => i % 2 ? x.platform !== 'generic-capability-invocation.v1' : x.platform !== transform))
    throw Error('Published reading steps changed');
  if (prior.some(x => x.configuration.expression?.when?.left?.value?.path === 'frontend'))
    throw Error('Reading already revised');
  const page = prior[2].configuration.expression.bindings?.m;
  if (!page || page.op !== 'if') throw Error('Missing SQL result decoder');
  const stages = {
    check: sql(statements.measure, path('file', 'root')),
    parse: sql(statements.dependency, page),
    observe: sql(statements.mapping, page),
    name: object({ executionTarget: lit(parse), executionNamespace: lit(namespace), executionScenario: lit(parse),
      inputType: lit('json'), dispatchRequest: object({ request: merge(page, object({ frontend })) }) }),
    answer: path('result'),
  };
  return prior.map(x => {
    if (x.platform !== transform) return structuredClone(x);
    const old = x.configuration.expression;
    return step(x.name, select(is(frontend, 'object'), stages[x.name], old));
  });
}

function command(id, meaning, output, ports) {
  const body = documentOf({
    id, namespace, given: { contract: id + '-request.v1' }, event: { id: id + '-requested' },
    then: { contract: output, variants: [{ id: 'answered', classification: 'success' }] }, words: { intent: meaning },
    operations: ports.map(x => ({ name: x.name, slot: id + '-' + x.name, binding: JSON.stringify(x.configuration) })),
    slots: ports.map(x => ({ id: id + '-' + x.name, platform: x.platform })),
  });
  if (!stepsOf(body)) throw Error('Command failed catalogue round trip ' + id);
  return { id, meaning, output, ports, document: body };
}

export function readerDraft(active, parser) {
  const reader = active.originals.get('read-code-into-circuit')?.document;
  const lookup = active.originals.get('read-declaration')?.document;
  if (!reader || !lookup || !active.catalogDigest || active.originals.has(parse)) throw Error('Changed catalogue basis');
  const { providerBytes, entry } = parser;
  const { providerProfileId } = dependency.semantics.realization;
  if (entry.providerProfileId !== providerProfileId) throw Error('Wrong parser profile');
  const original = stepsOf(reader);
  const reading = readingSteps(original, readerSql(providerBytes));
  const selection = readDeclarationSteps(stepsOf(lookup));
  const child = command(parse, 'Read a measured JavaScript attachment by the selected Node rules.', 'agent-occurrence.v1', [
    step('prepare', object({ request: path('request', 'root') })),
    { name: 'read', platform: providerProfileId + '-port.v1', configuration: {
      providerId: providerProfileId, dependency: { objectKind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id: entry.providerProfileId },
    } },
    step('answer', path('')),
  ]);
  const store = command('store-frontend-reading', 'Store the checked frontend authority, dependency and artifacts.',
    'frontend-reading-store.v1', [
      step('prepare', lit(storageRequest(providerBytes))), { ...original[1], name: 'store' },
      step('answer', original[2].configuration.expression.bindings.m),
    ]);
  const calls = [...invokesOf(reader), parse];
  const rows = invokedOf(calls, id => id === parse ? child.document : active.originals.get(id)?.document, reader.capabilityId);
  if (!stepsOf(revisedOf(reader, reading, rows)) || !stepsOf(revisedOf(lookup, selection)))
    throw Error('Revision failed catalogue round trip');
  return { basis: active.catalogDigest, generation: active.manifest.generation, store, child, reading, selection, calls };
}
