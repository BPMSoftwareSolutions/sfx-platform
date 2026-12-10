// Catalogue steps. The immutable completion is the stored occurrence and the run is its ID.
// The read binds the authenticated principal, never an owner supplied in the claim.
import { readFileSync } from 'node:fs';
import { databaseRead } from '../../coding-agent/estate-read.mjs';

const lit = value => ({ op: 'literal', value });
const path = (path, from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const obj = fields => ({ op: 'object', fields });
const eq = (left, value) => ({ op: 'structural-equals', left, right: lit(value) });
const kind = (value, name) => eq({ op: 'type', value }, name);
const choose = (when, then, otherwise) => ({ op: 'if', when, then, else: otherwise });
const all = (...tests) => tests.reduceRight((next, test) => choose(test, next, lit(false)), lit(true));
const optional = (key, test) => choose(kind(path(key), 'null'), lit(true), test);
const string = key => kind(path(key), 'string');
const text = key => all(string(key), { op: 'greater-than', left: { op: 'length', value: path(key) }, right: lit(0) });
const id = key => all(string(key), { op: 'matches', value: path(key), pattern: '^[A-Za-z0-9-]{1,80}$' });
const fields = keys => Object.fromEntries(keys.map(k => [k, path(k)]));
const refs = path('references');
const metadata = ['speaker','model','at','session','harness','version'];
const validRefs = all(kind(refs, 'array'), eq({ op: 'some', from: refs, as: 'ref',
  where: eq(kind(path('', 'ref'), 'string'), false) }, false));

function keep(name, meaning, valid, content) {
  const contractId = name + '-occurrence.v1', code = name.toUpperCase().replaceAll('-','_') + '_INVALID';
  const refused = { contractId, status: 'REFUSED', code };
  const expression = choose(valid, obj({ contractId: lit(contractId), status: lit('KEPT'), code: lit(null), ...content }), lit(refused));
  return { id: 'keep-' + name, method: 'POST', path: '', callers: ['user','machine'], meaning,
    output: contractId, ports: [{ name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression } }],
    fixtures: [{ input: {}, expected: refused }] };
}

const claim = keep('run-claim', 'Keep the original statement about a run with its reported speaker, context and references.',
  all(id('run'), text('text'), ...metadata.map(k => optional(k, string(k))),
    optional('round', { op: 'matches', value: { op: 'json-stringify', value: path('round') }, pattern: '^[0-9]{1,9}$' }),
    optional('references', validRefs)),
  { ...fields(['run','text','round',...metadata]), references: choose(kind(refs,'array'), refs, { op: 'array', items: [path('run')] }) });

const finding = keep('run-claim-finding', 'Keep one assessment beside a claim, including its evidence and gaps. Each assessment has its own run.',
  all(id('claimId'), id('run'), text('proposition'), string('why'), kind(path('evidence'),'array'),
    optional('missing', string('missing')), optional('by', string('by')),
    { op: 'includes', in: lit(['supported','contradicted','unresolved','conflicting','unreviewed']), value: path('finding') }),
  fields(['claimId','run','proposition','finding','why','evidence','missing','by']));

const statement = readFileSync(new URL('read-run-claim.sql', import.meta.url),'utf8').replaceAll('\r\n','\n');
const read = {
  id: 'read-run-claim', method: 'GET', path: '/run-claims/{id}', callers: ['user'],
  meaning: 'Read the caller’s kept statement and all of its findings in recording order.',
  output: 'read-run-claim-result.v1', routeMeaning: 'Open one kept claim by the run that recorded it.',
  telemetry: 'analysis.claim.read', routeInput: { principalId: '$caller.principalId', id: '$path.id' },
  ports: databaseRead('sfx-identity-database', statement, ['principalId','id'],
    { contractId: 'run-claim.v1', claim: 'claim', findings: 'findings' },
    [['INVALID',400,'RUN_CLAIM_INVALID'],['NOT_FOUND',404,'RUN_CLAIM_NOT_FOUND']], 'RUN_CLAIM_UNAVAILABLE'),
  fixtures: [{ input: { principalId: '', id: '' }, expected: { contractId: 'api-response.v1', disposition: 'RESPONDED',
    status: 400, headers: { 'content-type': 'application/json; charset=utf-8' }, body: { error: { code: 'RUN_CLAIM_INVALID' } } } }],
};
export const forms = [claim, finding, read];
