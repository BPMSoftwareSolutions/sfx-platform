// Emits a local regression fixture only. No database client or SQL execution.
// Prerequisite: historical SfxTypedLoopFixture with completed 01–05 modules.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),target=process.argv[2];
if(!target)throw new Error('Usage: node prepare-reconciliation-fixture.mjs <output-sql-path>');
const read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/^\uFEFF/,'');
const lit=s=>"N'"+s.replaceAll("'","''")+"'";
const cap='request-capability-from-objective-v3';
let sql="SET NOCOUNT ON;\nIF DB_NAME()<>N'SfxTypedLoopFixture' THROW 51000,'ISOLATED_FIXTURE_REQUIRED',1;\n";
sql+="IF OBJECT_ID('analysis.fixture_definitions') IS NULL THROW 51000,'PRIOR_MODULE_FIXTURE_REQUIRED',1;\n";
sql+="DELETE analysis.fixture_definitions WHERE declared_id=N'ov3-typed-loop-20261108.1.activation';\n";
sql+="DELETE model.estate_capability WHERE capability_pk=980001;\nDELETE model.capability_scenario WHERE capability_version_pk=980001;\nDELETE model.scenario_input WHERE scenario_version_pk BETWEEN 980001 AND 980006;\n";
sql+="DELETE model.scenario WHERE scenario_pk BETWEEN 980001 AND 980006;\nDELETE model.capability WHERE capability_pk=980001;\nDELETE model.identity_namespace WHERE namespace_pk=980001;\n";
sql+="INSERT model.identity_namespace VALUES(980001,N'sidefx:capabilities');\n";
sql+="INSERT model.capability(capability_pk,namespace_pk,capability_id) VALUES(980001,980001,"+lit(cap)+");\nINSERT model.estate_capability VALUES(34,980001,980001,980001);\n";
sql+="IF COL_LENGTH('model.contract_version','contract_pk') IS NULL ALTER TABLE model.contract_version ADD contract_pk bigint;\n";
sql+="IF COL_LENGTH('model.contract_version','schema_object_pk') IS NULL ALTER TABLE model.contract_version ADD schema_object_pk bigint;\nGO\n";
sql+="IF OBJECT_ID('model.contract') IS NULL CREATE TABLE model.contract(contract_pk bigint,contract_id nvarchar(400));\n";
sql+="IF OBJECT_ID('model.schema_object') IS NULL CREATE TABLE model.schema_object(schema_object_pk bigint,content_object_pk bigint);\n";
sql+="IF OBJECT_ID('model.scenario_outcome_contract') IS NULL CREATE TABLE model.scenario_outcome_contract(scenario_version_pk bigint,contract_version_pk bigint);\n";
sql+="IF OBJECT_ID('model.outcome_variant') IS NULL CREATE TABLE model.outcome_variant(scenario_version_pk bigint,variant_id nvarchar(400),classification nvarchar(40));\n";
sql+="DELETE model.contract WHERE contract_pk IN(980001,980002); DELETE model.contract_version WHERE contract_version_pk IN(980001,980002); DELETE model.schema_object WHERE schema_object_pk IN(980001,980002);\n";
sql+="DELETE model.scenario_outcome_contract WHERE scenario_version_pk BETWEEN 980001 AND 980006; DELETE model.outcome_variant WHERE scenario_version_pk BETWEEN 980001 AND 980006;\n";
const base=JSON.parse(read('inputs/compile-result.json')).document.scenarios.map(s=>s.scenarioId);
const extra=['deterministic','model'].map(k=>{
 const s=JSON.parse(read('inputs/evidence/'+k+'-scenario.json')).rows[0],a=JSON.parse(read('inputs/evidence/'+k+'-authority.json')).rows[0];
 for(const row of [s,a]){
   sql+="DELETE analysis.fixture_definitions WHERE object_kind="+lit(row.object_kind)+" AND declared_id="+lit(row.declared_id)+";\n";
   sql+="INSERT analysis.fixture_definitions VALUES(34,"+[row.object_kind,row.namespace_id,row.declared_id,row.body].map(lit).join(',')+");\n";
 }
 return s.declared_id;
});
for(const [i,id]of [...base,...extra].entries()){
 const pk=980001+i;
 sql+="INSERT model.scenario VALUES("+pk+','+lit(id)+"); INSERT model.capability_scenario VALUES(980001,"+pk+','+pk+");\n";
 if(i>=4){
  sql+="INSERT model.scenario_input VALUES("+pk+",980001); INSERT model.scenario_outcome_contract VALUES("+pk+",980002);\n";
  for(const status of ['RETURNED','REFUSED','FAILED','UNKNOWN','NO_DISPATCH_EVIDENCE'])
   sql+="INSERT model.outcome_variant VALUES("+pk+','+lit(status)+','+lit(status==='RETURNED'?'success':'failure')+");\n";
 }
}
for(const portId of ['compose-governed-model-invocation-port','summarize-results-model-port']){
 const env={address:{kind:'PORT',namespace:'sidefx:capability:'+cap,id:portId},format:'sidefx-semantic-definition.v1',semantics:{portId,platformCapability:{namespaceId:'sidefx:platform-capabilities',capabilityId:'fixture-only'},config:{}}};
 sql+="DELETE analysis.fixture_definitions WHERE object_kind=N'PORT' AND declared_id="+lit(portId)+";\n";
 sql+="INSERT analysis.fixture_definitions VALUES(34,N'PORT',"+lit(env.address.namespace)+','+lit(portId)+','+lit(JSON.stringify(env))+");\n";
}
for(const [i,id]of ['objective-summary-route.v1','objective-capability-result.v1'].entries()){
 const pk=980001+i;
 sql+="DECLARE @schema"+i+" varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),N'{\"type\":\"object\"}'));\n";
 sql+="IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=HASHBYTES('SHA2_256',@schema"+i+")) INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(HASHBYTES('SHA2_256',@schema"+i+"),@schema"+i+",DATALENGTH(@schema"+i+"));\n";
 sql+="INSERT model.contract VALUES("+pk+','+lit(id)+"); INSERT model.contract_version VALUES("+pk+','+pk+','+pk+','+pk+");\n";
 sql+="INSERT model.schema_object SELECT "+pk+",content_object_pk FROM source.content_object WHERE content_digest=HASHBYTES('SHA2_256',@schema"+i+");\n";
}
sql+="DELETE analysis.fixture_switches WHERE k=N'reconcileFails'; INSERT analysis.fixture_switches VALUES(N'reconcileFails',N'1');\nGO\n";
sql+="CREATE OR ALTER PROCEDURE analysis.check_capability_feature_conformance @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max) OUTPUT,@emit bit=1 AS BEGIN SET NOCOUNT ON; IF (SELECT v FROM analysis.fixture_switches WHERE k=N'reconcileFails')=N'1' OR (SELECT COUNT(*) FROM OPENJSON(@input,'$.document.scenarios'))<>6 SET @result=N'{\"status\":\"DRIFT\"}'; ELSE SET @result=N'{\"status\":\"CONFORMANT\"}'; END;\nGO\n";
const stage=read('06a-reconcile-activation.sql').replace("DB_NAME()<>N'sidefx'","DB_NAME()<>N'SfxTypedLoopFixture'");
sql+="DECLARE @caught bit=0; BEGIN TRY EXEC sys.sp_executesql "+lit(stage)+"; END TRY BEGIN CATCH IF ERROR_MESSAGE() NOT LIKE N'%LOOP_ACTIVATION_COMPOSITION_FEATURE_DRIFT%' THROW; SET @caught=1; END CATCH;\n";
sql+="IF @caught=0 THROW 51000,'EXPECTED_NATIVE_CHECK_FAILURE',1;\nIF EXISTS(SELECT 1 FROM analysis.fixture_definitions WHERE declared_id=N'ov3-typed-loop-20261108.1.activation') THROW 51000,'FAILED_RECONCILIATION_LEAKED_CHECKPOINT',1;\n";
sql+="IF (SELECT COUNT(*) FROM analysis.fixture_definitions WHERE declared_id IN(N'ov3-typed-loop-20261108.1.feature',N'ov3-typed-loop-20261108.1.source',N'ov3-typed-loop-20261108.1.compiled'))<>3 THROW 51000,'PRIOR_WORK_LOST',1;\nPRINT 'PASS rejected composition preserves earlier checkpoints';\n";
sql+="UPDATE analysis.fixture_switches SET v=N'0' WHERE k=N'reconcileFails'; EXEC sys.sp_executesql "+lit(stage)+";\n";
sql+="DECLARE @composition nvarchar(max)=(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM analysis.fixture_definitions d JOIN source.content_object co ON co.content_digest=TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(d.definition_json,'$.semantics.payloadDigest'),8,64),2) WHERE d.declared_id=N'ov3-typed-loop-20261108.1.activation');\n";
sql+="IF (SELECT COUNT(*) FROM OPENJSON(@composition,'$.document.scenarios'))<>6 THROW 51000,'COMPOSITION_MEMBERS_LOST',1;\nPRINT 'PASS actual reconciliation SQL retains all six scenarios';\n";
sql+="DECLARE @before int=(SELECT COUNT(*) FROM source.content_object); EXEC sys.sp_executesql "+lit(stage)+";\n";
sql+="IF @before<>(SELECT COUNT(*) FROM source.content_object) THROW 51000,'REPLAY_DUPLICATED_CONTENT',1;\nPRINT 'PASS replay reuses retained composition without duplicate content';\n";
const bind=read('06b-bind-activation.sql').replace("DB_NAME()<>N'sidefx'","DB_NAME()<>N'SfxTypedLoopFixture'");
sql+="EXEC sys.sp_executesql "+lit(bind)+";\n";
sql+="IF (SELECT COUNT(*) FROM analysis.fixture_definitions WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND declared_id IN(N'ov3-typed-loop-20261108.1',N'ov3-typed-loop-20261108.1.activation.1'))<>2 THROW 51000,'BASE_PROFILE_NOT_PRESERVED',1;\nPRINT 'PASS forward bindings preserve base profile';\n";
sql+="DECLARE @definitionsBefore int=(SELECT COUNT(*) FROM analysis.fixture_definitions); EXEC sys.sp_executesql "+lit(bind)+";\n";
sql+="IF @definitionsBefore<>(SELECT COUNT(*) FROM analysis.fixture_definitions) THROW 51000,'BINDING_REPLAY_DUPLICATED_DEFINITION',1;\nPRINT 'PASS forward binding replay is idempotent';\n";
fs.writeFileSync(path.resolve(target),sql);
console.log('Wrote isolated fixture SQL; no SQL executed.');
