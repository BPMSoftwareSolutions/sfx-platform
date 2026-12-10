// Generate New command inputs from the active catalogue. Preserve the admitted declared-read
// binding and take the model pin before the SQL reader opens its committing connection.
import { estateRead } from '../../coding-agent/estate-read.mjs';

export function forms(active) {
  const source = active.documents.find(x => x.document.capabilityId === 'read-api-estate-scopes').document;
  const binding = source.graphSource.interfaceAuthority.portBindings.find(x => x.platformCapabilityId === 'sda-embodiment-plan-port.v1');
  const pin = { name: 'pin', platform: binding.platformCapabilityId, configuration: {
    ...binding.configuration, statement: "SELECT JSON_MODIFY(@input,'$.model',@estate_model_pk) AS value",
  } };
  const errors = [['INVALID',400,'CIRCUIT_SELECTION_INVALID'],['MISSING',404,'CIRCUIT_PROJECTION_MISSING'],['CHANGED',409,'CIRCUIT_PROJECTION_CHANGED']];
  return [
    ['version','read-circuit-drawing-version','/circuit-drawing-version',{},
      'Check the pinned estate, change tracking version and reading definitions before reusing circuit drawings.',
      { changeVersion: 'changeVersion' }],
    ['drawing','read-circuit-drawing','/circuits/{capabilityId}/drawing',
      { capabilityId: '$path.capabilityId', namespaceId: '$query.namespaceId', scenarioId: '$query.scenarioId', addresses: '$query.addresses' },
      'Read the entry and executed scenarios for a run circuit, with its words when already kept. The addresses are the executed scenario semantic addresses as a JSON array.',
      { scenarios: 'scenarios', details: 'details' }],
    ['details','read-kept-circuit-details','/circuits/{capabilityId}/kept-details',
      { capabilityId: '$path.capabilityId', namespaceId: '$query.namespaceId' },
      'Read the declaration sets used by the run circuit, keeping a successful projection under its source version.',
      { details: 'details' }],
  ].map(([kind,id,path,routeInput,meaning,fields]) => {
    const output = id + '-result.v1';
    const statement = "EXEC analysis.read_circuit_projection @input=@input,@kind='" + kind + "'";
    const ports = [pin, ...estateRead(statement, ['model', ...Object.keys(routeInput)],
      { contractId: output, stamp: 'stamp', estateModelPk: 'estateModelPk', ...fields }, errors, 'CIRCUIT_PROJECTION_UNAVAILABLE')];
    return { id, path, meaning, output, routeMeaning: meaning, telemetry: 'circuit.projection.' + kind,
      routeInput: JSON.stringify(Object.keys(routeInput).length ? routeInput : { principalId: '$caller.principalId' }),
      ports: JSON.stringify(ports) };
  });
}
