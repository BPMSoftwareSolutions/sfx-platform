// Generate an API catalogue "New command" form using the two reviewed
// projections. These are generation-time substitutions, never dynamic SQL.
import { readFileSync } from 'node:fs';
import { estateRead } from '../../docs/coding-agent/estate-read.mjs';

const pins = {
  operations: 'a766ae01d3d061595ec85ff211a169eadedead91d204a2fc490e82520c2db140',
  fixtures: '5c09a94102c7ee0c8a805fb1ea85eadc25d3e8faf15f7bf2eec14a7741d8d0ac',
};

// The details reader's #newest and @rv_tx selection, restricted to
// transformation references on the ports of this capability.
const rules = `
 OUTER APPLY (
   SELECT LOWER(CONVERT(varchar(64),tv.definition_digest,2)) digest,
    CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body
   FROM model.transformation t
   JOIN model.identity_namespace ns ON ns.namespace_pk=t.namespace_pk
   JOIN model.transformation_version tv ON tv.transformation_pk=t.transformation_pk
    AND tv.semantic_object_definition_pk=(
      SELECT MAX(d.semantic_object_definition_pk) FROM model.semantic_object_definition d
      JOIN model.estate_definition ed ON ed.estate_model_pk=@model AND ed.semantic_object_definition_pk=d.semantic_object_definition_pk
      WHERE d.semantic_object_pk=t.semantic_object_pk)
   JOIN model.semantic_object_definition td ON td.semantic_object_definition_pk=tv.semantic_object_definition_pk
   JOIN source.content_object co ON co.content_object_pk=td.canonical_content_pk
   WHERE JSON_VALUE(pj.body,'$.semantics.platformCapabilityId')='sda-authority-transformation-port.v1'
    AND ns.namespace_id=JSON_VALUE(pj.body,'$.address.namespace') COLLATE Latin1_General_100_BIN2
    AND ns.namespace_id=N'sidefx:capability:'+@cap COLLATE Latin1_General_100_BIN2
    AND t.transformation_id=JSON_VALUE(pj.body,'$.semantics.configuration.transformationId') COLLATE Latin1_General_100_BIN2
 ) tx`;

function project(active, kind) {
  const entry = active.documents.find(x => x.document.capabilityId === 'read-capability-' + kind);
  if (entry?.digest !== 'sha256:' + pins[kind]) throw Error('Review changed ' + kind + ' projection');
  const prepare = entry.document.graphSource.interfaceAuthority.portBindings[0].configuration.expression;
  const sql = prepare.fields.dispatchRequest.fields.statement.value;
  const ops = kind === 'operations';
  let body = sql.slice(sql.indexOf(ops ? 'DECLARE @capPk ' : 'DECLARE @capSod '))
    .replace("SELECT (SELECT N'RETURNED' AS status,", 'SET ' + (ops ? '@opsBody' : '@fxBody') +
      "=(SELECT N'capability-" + kind + ".v1' AS contractId, @cap AS capabilityId,")
    .replace(/ AS value;\s*$/, ';');
  if (ops) {
    body = body.replace('DECLARE @capPk bigint,', 'DECLARE @capPk bigint=NULL,')
      .replace(' AS configuration\n', ' AS configuration,tx.digest AS ruleDigest,JSON_QUERY(tx.body) AS [rule]\n')
      .replace('pj.sod = p.port_sod', 'pj.sod = p.port_sod' + rules);
    if (!body.includes('tx.digest AS ruleDigest')) throw Error('Missing port rule projection');
  } else {
    body = body.replace('DECLARE @capSod bigint;', 'DECLARE @capSod bigint=NULL;')
      .replaceAll('@json', '@fixtureJson').replaceAll('@defs', '@fixtureDefs');
  }
  if (!body.includes(' AS contractId,') || body.includes('@input,')) throw Error('Unexpected projection source');
  // A T-SQL table variable survives another trip around the loop.
  return body + '\n' + [...body.matchAll(/DECLARE (@\w+) TABLE /g)].map(m => 'DELETE FROM ' + m[1] + ';').join('\n');
}

export function statement(active) {
  const template = readFileSync(new URL('./circuits.sql', import.meta.url), 'utf8');
  return template.replace('  -- operations', () => project(active, 'operations'))
    .replace('  -- fixtures', () => project(active, 'fixtures'));
}

export function form(active) {
  const output = 'fixture-circuits.v1';
  const ports = estateRead(statement(active), ['selections'],
    { contractId: output, model: 'model', stamp: 'stamp', capabilities: 'capabilities', boards: 'boards' },
    [['INVALID',400,'FIXTURE_SELECTION_INVALID'],['NOT_FOUND',404,'FIXTURE_CIRCUIT_NOT_FOUND'],
      ['CHANGED',409,'FIXTURE_SELECTION_CHANGED']], 'FIXTURE_CIRCUITS_UNAVAILABLE');
  const meaning = 'Read the selected scenario drawings, operations, transformation rules and fixture cases for a single estate revision. Selections are capability and scenario pairs.';
  return { id: 'read-fixture-circuits', path: '/fixture-circuits', output, meaning, routeMeaning: meaning,
    telemetry: 'fixture.circuits.read', routeInput: '{"selections":"$query.selections"}', ports: JSON.stringify(ports) };
}
