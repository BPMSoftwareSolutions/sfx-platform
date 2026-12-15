// Produce one reviewed batch for API catalogue > SQL > estate. This tool
// never connects to a database or admits a run. The two hashes pin the
// entire UTF-8 estate document, including its schema and disclosure rules.
import { pathToFileURL } from 'node:url';

const oldLimits = '"payloadByteBound":4096,"eventByteBudget":65536,"invocationByteBudget":524288';
const limits = '"payloadByteBound":262144,"eventByteBudget":655360,"invocationByteBudget":25165824';
const oldEnd = '"vaultKeyHandle","environment"]';
const end = '"vaultKeyHandle","environment","set-cookie","cookie","accessToken","refreshToken","clientSecret","private_key","accessKey","accountKey","connectionString","connection_string","api-key","id_token","idToken","sessionToken","bearerToken","sasToken","passwordHash","x-functions-key","x-auth-token"]';
// The original document encodes the quotes inside its JSON literal.
const encoded = text => text.replaceAll('"','\\u0022');
const basis = 'eb975af55e0f6bb4add1a7ecaf71eaae1c3ca3f55008b0e711ac9858244816cb';
const sourceOf = digest => `(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0x${digest} AND HASHBYTES('SHA2_256',content_bytes)=content_digest)`;
const hashOf = expression => `LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),${expression} COLLATE Latin1_General_100_BIN2_UTF8))),2))`;
const revised = `REPLACE(REPLACE(${sourceOf(basis)},N'${encoded(oldLimits)}',N'${encoded(limits)}'),N'${encoded(oldEnd)}',N'${encoded(end)}')`;

const candidate = 'd1cd6dc21192fe2c449b23aa5ba511a129877cd7b6be743d0a1230a9a3b159ec';
const authority = 'read-observation-telemetry-authority';
const journal = 'fixture-capture:' + candidate;
const selected = `(SELECT JSON_VALUE(definition_json,'$.semantics.document_digest')
 FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)
 AND object_kind=N'CAPABILITY_DOCUMENT' AND namespace_id=N'sidefx:capability-documents'
 AND declared_id=N'${authority}')`;
const published = `(SELECT TOP (1) document FROM model.declaration_document
 WHERE capability_id=N'${journal}' AND digest='sha256:${candidate}' ORDER BY ordinal DESC)`;

// Only the scenario's port configuration changes. Use the scenario and
// document ledger writers of model.declare_capability_document. Reissuing the
// unchanged contracts, meaning and interface produces incompatible rowsets
// in the catalogue's single-table collector. The hashes cover those too.
function selectScenario(digest) {
  return `DECLARE @bytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@doc COLLATE Latin1_General_100_BIN2_UTF8));
  IF NOT EXISTS (SELECT 1 FROM source.content_object WHERE content_digest=0x${digest})
    INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(0x${digest},@bytes,DATALENGTH(@bytes));
  DECLARE @scenario nvarchar(max)=JSON_QUERY(@doc,'$.scenarios[0]');
  DECLARE @ops nvarchar(max)=JSON_QUERY(@scenario,'$.operations'),@ports nvarchar(max)=JSON_QUERY(@scenario,'$.portBindings');
  SET @scenario=JSON_MODIFY(@scenario,'$.variants',JSON_QUERY((SELECT N'success' AS classification,N'RETURNED' AS variantId FOR JSON PATH)));
  EXEC model.declare_scenario @capability_id=N'${authority}',@scenario=@scenario,@operations=@ops,@port_bindings=@ports;
  DECLARE @obj bigint,@def bigint,@hash binary(32);
  DECLARE @ledger nvarchar(max)=(SELECT N'${authority}' AS capabilityId,'${digest}' AS document_digest FOR JSON PATH, WITHOUT_ARRAY_WRAPPER);
  EXEC model.put_semantic_definition 'CAPABILITY_DOCUMENT',N'sidefx:capability-documents',N'${authority}',@ledger,@obj OUTPUT,@def OUTPUT,@hash OUTPUT;`;
}

// The estate selects the latest definition. Rollback reissues the original
// settings with a SQL comment to give that restoration its own revision.
const restore = '3bf2a4c70dc8bdbee253f15a8daa6360974f8062a907994bf8d3585d628b30aa';
const original = `REPLACE(${sourceOf(basis)},N'FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value',N'FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value /* Restore original observation bounds */')`;

export function batch(action) {
  if (action === 'readback') return `SELECT ${selected} AS selectedDigest,
 ${hashOf('p.doc')} AS publishedDigest FROM (SELECT ${published} AS doc) p;`;
  if (!['publish', 'activate', 'rollback'].includes(action)) throw Error('Choose publish, activate, rollback or readback');
  const publish = action === 'publish', rollback = action === 'rollback';
  const before = rollback ? candidate : basis, target = rollback ? restore : candidate;
  const source = publish ? revised : rollback ? original : published;
  const write = publish ? `EXEC model.store_declaration @capability_id=N'${journal}',
    @digest='sha256:${candidate}',@expected=NULL,@document=@doc;
  SET @doc=${published};
  IF @doc IS NULL OR ${hashOf('@doc')}<>'${candidate}' THROW 51000,N'CAPTURE_PUBLICATION_FAILED',1;` :
    selectScenario(target);
  // execute-estate-sql owns the transaction and rolls it back on THROW.
  // Its result collector uses INSERT EXEC, which forbids a nested rollback.
  // Only the writer emits a rowset. Read both digests in a separate query.
  const columns = publish ? 'CAST(NULL AS nvarchar(32)) AS outcome,CAST(NULL AS nvarchar(71)) AS digest' :
    'CAST(NULL AS nvarchar(400)) AS declared_scenario,CAST(NULL AS bigint) AS scenario_version_pk';
  return `SELECT ${columns} WHERE 1=0;
  SET NOCOUNT ON;
  IF @@TRANCOUNT=0 THROW 51000,N'CATALOGUE_TRANSACTION_REQUIRED',1;
  DECLARE @lock int;
  EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode='Update',@LockOwner='Transaction',@LockTimeout=15000;
  IF @lock<0 THROW 51000,N'CAPTURE_LOCK_FAILED',1;
  IF ISNULL(${selected},'')<>'${before}' THROW 51000,N'CAPTURE_REVISION_CHANGED',1;
  DECLARE @doc nvarchar(max)=${source};
  IF @doc IS NULL OR ISJSON(@doc)<>1 OR ${hashOf('@doc')}<>'${target}'
    THROW 51000,N'CAPTURE_DOCUMENT_MISSING_OR_CHANGED',1;
  ${write}
  IF ISNULL(${selected},'')<>'${publish ? before : target}' THROW 51000,N'CAPTURE_VERIFICATION_FAILED',1;`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(batch(process.argv[2]));
