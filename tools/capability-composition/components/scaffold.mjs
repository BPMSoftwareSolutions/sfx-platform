// Executable scaffold: analysis.capability_composition_scaffold (procedures/08-scaffold.sql).
// capability-scaffold-request.v1 {capabilityId, feature, contracts, sampleInput?, procedureName?} → capability-candidate.v1
// whose mechanic returns the declared outcome contract and echoes its input, and whose proof is that envelope:
// called with sampleInput (default {}), the outcome's contractId is the outcome contract. Buildable before any logic.
import {assembleCandidate} from './assemble.mjs';
import {capabilityIdOf} from './feature.mjs';
import {forJsonText, isRequestObject, jsonQuery, jsonValue, nullIfEmpty, requestText, truncate} from './sql-json.mjs';

export async function composeScaffold(input, ports) {
  const text = requestText(input);
  const ok = isRequestObject(text);
  const estateModel = ports.estateModel ?? await ports.estate.currentModel();
  let request = '{}';
  if (ok) {
    const cap = capabilityIdOf(text);
    const outcome = truncate(nullIfEmpty(jsonValue(text, '$.contracts.output.contractId')) ?? (cap === null ? null : cap + '.v1'), 400);
    const envelope = forJsonText([['name', 'scaffold-envelope'], ['input', {json: jsonQuery(text, '$.sampleInput') ?? '{}'}],
      ['expectPath', '$.contractId'], ['expectEquals', outcome]]);
    request = forJsonText([
      ['capabilityId', cap],
      ['feature', {json: jsonQuery(text, '$.feature')}],
      ['contracts', {json: jsonQuery(text, '$.contracts')}],
      ['mechanic', {json: forJsonText([['procedureName', nullIfEmpty(jsonValue(text, '$.procedureName'))]])}],
      ['proof', {json: forJsonText([['cases', {json: '[' + envelope + ']'}]])}],
    ]);
  }
  const candidate = await assembleCandidate(request, {...ports, estateModel});
  return {...candidate, contractId: 'capability-candidate.v1', scaffoldOrigin: 'executable-scaffold'};
}
