// Generate batches for API catalogue > SQL > estate. The existing
// revisions publish RETURNED, but their providers return typed dispositions.
// Extend only the pinned outcome rows that model.declare_scenario owns.
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const entries = [
  ['apply-declared-change', 'c126323dc4c2a19249fe3d80bb77872a73b4fb5a60de3ff5545e40b7ee8005a8', 'COMMITTED'],
  ['ask-model', '6830faaa9d2e3fbcdadc05977fd9e4a474cdf64dc11996cdb716bc266d6c8418', 'MODEL_RESPONSE_OBTAINED'],
  ['deliver-estate-artifact', '250bbff07e07747f01d73069a2bb4c54025ec6036832741df2fe30ec0ab59aad', 'DELIVERED'],
  ['download-artifact', '552424e420808fd726a70a2cac049cfbecc19f56ac72758b044fbdccffa60fb9', 'DELIVERED'],
];
// This contract returns a nonempty effect lineage instead of contacting an
// unnecessary provider. Its disposition belongs only to this revision.
const fallback = [['skip-provider-exchange', '8dcc3d15527e4053daf3c55c28212b6f860a0c2e5376d6bc96b41ccfb93c45c4', 'skipped']];

export function batch(action, group = 'original') {
  if (!['publish', 'activate', 'readback', 'rollback'].includes(action)) throw Error('Unknown action');
  if (!['original', 'fallback'].includes(group)) throw Error('Unknown outcome group');
  const scenarios = (group === 'fallback' ? fallback : entries).map(([scenarioId, definitionDigest, variantId]) => ({
    scenarioId, definitionDigest,
    variants: [{ variantId: 'RETURNED', classification: 'success' }, { variantId, classification: 'success' }],
  }));
  const document = JSON.stringify({ contractId: 'scenario-outcome-registration.v1', namespaceId: 'sidefx:capabilities', scenarios });
  const digest = group === 'fallback' ? 'e995a66ca51a45b74a0fa017e90da4c6f78d7e114fa80ae0d0f9b72ffa8aebd1'
    : '1e3f3cfcb9e38fa567c2fac4c840a5ad4ce251e1118b126309e167e9982e7ea7';
  if (createHash('sha256').update(document,'utf16le').digest('hex') !== digest) throw Error('Declaration changed');
  const journal = 'fixture-evidence-v1:' + digest;
  const ledger = `(SELECT TOP(1) document FROM model.declaration_document WHERE capability_id=N'${journal}' AND digest='sha256:${digest}' ORDER BY ordinal DESC)`;

  const read = action === 'readback', publish = action === 'publish';
  const guard = `SELECT CAST(NULL AS nvarchar(40)) status,CAST(NULL AS nvarchar(71)) digest WHERE 1=0;
SET NOCOUNT ON;
IF DB_NAME()<>'sidefx' OR @@TRANCOUNT=0 THROW 51000,'WRONG_TARGET',1;
DECLARE @lock int;
EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode='Update',@LockOwner='Transaction',@LockTimeout=15000;
IF @lock<0 THROW 51000,'BUSY',1;`;
  const select = `DECLARE @doc nvarchar(max)=${publish ? "N'" + document + "'" : ledger};
IF ISNULL(HASHBYTES('SHA2_256',@doc),0x)<>0x${digest} THROW 51000,'DIGEST_MISMATCH',1;
DECLARE @changes TABLE(id nvarchar(400),pk bigint PRIMARY KEY,own bigint,outcome nvarchar(400));
INSERT @changes SELECT d.scenarioId,v.scenario_version_pk,v._owner_definition_pk,d.outcome
FROM OPENJSON(@doc,'$.scenarios') WITH(scenarioId nvarchar(400),definitionDigest varchar(64),outcome nvarchar(400) '$.variants[1].variantId') d
JOIN model.scenario s ON s.scenario_id=d.scenarioId COLLATE Latin1_General_100_BIN2
JOIN model.capability_scenario a ON a.scenario_pk=s.scenario_pk
JOIN model.scenario_version v ON v.scenario_version_pk=a.scenario_version_pk AND v.definition_digest=CONVERT(binary(32),d.definitionDigest,2)
JOIN model.estate_capability ec ON ec.capability_version_pk=a.capability_version_pk AND ec.estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)
JOIN model.capability c ON c.capability_pk=ec.capability_pk AND c.capability_id=s.scenario_id
JOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk AND n.namespace_id=JSON_VALUE(@doc,'$.namespaceId')
WHERE v._owner_definition_pk=v.semantic_object_definition_pk;
IF @@ROWCOUNT<>${scenarios.length} THROW 51000,'OUTCOME_SELECTION_CHANGED',1;`;
  const match = `FROM @changes x JOIN model.outcome_variant o ON o.scenario_version_pk=x.pk AND o._owner_definition_pk=x.own
WHERE o.variant_id=x.outcome COLLATE Latin1_General_100_BIN2 AND o.terminal=1 AND o.classification='success' AND o._canonical_pointer=N'/variants/1'`;
  if (read) return select + '\nSELECT id,pk,outcome ' + match;
  const original = `IF (SELECT COUNT(*) FROM @changes x JOIN model.outcome_variant o ON o.scenario_version_pk=x.pk AND o._owner_definition_pk=x.own
WHERE o.variant_id=N'RETURNED' AND o.terminal=1 AND o.classification='success' AND o._canonical_pointer=N'/variants/0')<>${scenarios.length}
OR (SELECT COUNT(*) FROM @changes x JOIN model.outcome_variant o ON o.scenario_version_pk=x.pk)<>${scenarios.length} THROW 51000,'VARIANTS_CHANGED',1;`;
  const check = `IF (SELECT COUNT(*) ${match})<>${scenarios.length} THROW 51000,'REGISTRATION_MISMATCH',1;`;
  const save = `EXEC model.store_declaration @capability_id=N'${journal}',@digest='sha256:${digest}',@expected=NULL,@document=@doc;
IF ISNULL(HASHBYTES('SHA2_256',${ledger}),0x)<>0x${digest} THROW 51000,'PUBLICATION_FAILED',1;`;
  const activate = `INSERT model.outcome_variant(scenario_version_pk,variant_id,classification,terminal,_owner_definition_pk,_canonical_pointer)
SELECT pk,outcome,'success',1,own,N'/variants/1' FROM @changes;`;
  const parts = publish ? [original, save] : action === 'activate' ? [original, activate, check] : [check, 'DELETE o ' + match + ';', original];
  return [guard, select, ...parts].join('\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(batch(process.argv[2], process.argv[3]));
