import fs from 'node:fs';
import {activationPacket} from './build-activation.mjs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const out=path.dirname(fileURLToPath(import.meta.url))+'/';
const base=out+'inputs/';
const read=n=>fs.readFileSync(base+n,'utf8').replace(/^\uFEFF/,'');
const hash=(s,e='utf8')=>crypto.createHash('sha256').update(s,e).digest('hex');
const feature=read('controller.feature');
const featureHash=hash(feature);
const dsl=read('controller.dsl')+`feature request-capability-from-objective-v3 sha256:${featureHash}\n`;
const dslHash=hash(dsl);
const preserved=read('preserved-bindings.json');

const cap='request-capability-from-objective-v3', candidate='ov3-typed-loop-20261108.1';
const moduleFiles=['canonical.sql','controller.sql','indicators.sql'];
const modules=JSON.parse(read('modules.json'));
const profile=JSON.parse(read('profile.json'));
profile.modules=modules;
profile.objectives=JSON.parse(fs.readFileSync(path.resolve(out,'../../../docs/sla/authoring-objectives.v1.json'),'utf8')).correctnessRequirements.filter(x=>x.id.startsWith('AUT-LOOP-'));
profile.governingCommit='183b324a1686c12ffa5fd2e24f291110f042a5d9';
function lit(s){return "CONVERT(nvarchar(max),N'')"+s.split(/(\r\n|\r|\n)/g).flatMap(p=>p==='\r\n'?['NCHAR(13)+NCHAR(10)']:p==='\r'?['NCHAR(13)']:p==='\n'?['NCHAR(10)']:Array.from({length:Math.ceil(p.length/3000)},(_,i)=>"N'"+p.slice(i*3000,(i+1)*3000).replaceAll("'","''")+"'")).map(p=>'\n +'+p).join('');}
const files=[];
function header(title,write=true){return `/* ${title}
Estate database [sidefx]. Execute this file separately; do not wrap the packet
in an outer transaction. Previously committed altitudes remain intact on failure.
Candidate ${candidate}. No consumer, API host, kernel or identity schema changes.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'LOOP_REPAIR_REQUIRES_SIDEFX_ESTATE_DATABASE',1;
${write?"IF @@TRANCOUNT<>0 THROW 51000,N'LOOP_ALTITUDE_REQUIRES_OWN_TRANSACTION',1;":''}
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'LOOP_REPAIR_CURRENT_ESTATE_REQUIRED',1;
DECLARE @cap nvarchar(400)=N'${cap}',@candidate nvarchar(200)=N'${candidate}';
DECLARE @candidateNs nvarchar(400)=N'sidefx:objective-control-candidates';
DECLARE @featureHex varchar(64)='${featureHash}',@dslHex varchar(64)='${dslHash}';
`;}
const begin=`BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51000,N'LOOP_ALTITUDE_WRITER_BUSY_RETRY_THIS_FILE',1;
`;
const end=` COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
`;
function retain(v,expected){return `
DECLARE @${v}Bytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@${v} COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @${v}Hash binary(32)=HASHBYTES('SHA2_256',@${v}Bytes);
${expected?`IF @${v}Hash<>${expected} THROW 51000,N'LOOP_ALTITUDE_SOURCE_HASH_MISMATCH',1;`:''}
IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@${v}Hash AND content_bytes<>@${v}Bytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@${v}Hash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@${v}Hash,@${v}Bytes,DATALENGTH(@${v}Bytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@${v}Hash AND content_bytes=@${v}Bytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;
`;}
function saveCheckpoint(stage,v){return `
DECLARE @checkpointId nvarchar(400)=@candidate+N'.${stage}';
DECLARE @checkpoint nvarchar(max)=(SELECT N'objective-loop-candidate-altitude.v1' contractId,@candidate candidateId,@cap capabilityId,
 N'${stage}' altitude,N'sha256:'+LOWER(CONVERT(varchar(64),@${v}Hash,2)) payloadDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
DECLARE @prior nvarchar(max);
SELECT @prior=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@checkpointId COLLATE Latin1_General_100_BIN2;
IF @prior IS NOT NULL AND (ISNULL(JSON_VALUE(@prior,'$.payloadDigest'),N'')<>JSON_VALUE(@checkpoint,'$.payloadDigest')
 OR ISNULL(JSON_VALUE(@prior,'$.candidateId'),N'')<>@candidate COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@prior,'$.capabilityId'),N'')<>@cap COLLATE Latin1_General_100_BIN2)
 THROW 51000,N'LOOP_ALTITUDE_CANDIDATE_DIFFERS_PRESERVE_COMPLETED_REVISION',1;
IF @prior IS NULL EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE',@namespace_id=@candidateNs,@declared_id=@checkpointId,@semantics_json=@checkpoint;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@checkpointId COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.payloadDigest')=JSON_VALUE(@checkpoint,'$.payloadDigest'))
 THROW 51000,N'LOOP_ALTITUDE_DECLARATION_READBACK_MISSING',1;
`;}
function loadCheckpoint(stage,v,required=true){return `
DECLARE @${v} nvarchar(max),@${v}Ref nvarchar(71);
SELECT @${v}Ref=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.${stage}' COLLATE Latin1_General_100_BIN2;
SELECT @${v}=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@${v}Ref,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
${required?`IF @${v} IS NULL THROW 51000,N'LOOP_ALTITUDE_${stage.toUpperCase()}_NOT_RETAINED_RUN_ITS_SCRIPT',1;`:`IF @${v}Ref IS NOT NULL AND @${v} IS NULL THROW 51000,N'LOOP_ALTITUDE_${stage.toUpperCase()}_RETAINED_BYTES_MISSING',1;`}
`;}
const loadSource=loadCheckpoint('source','source')+`
IF ISNULL(JSON_VALUE(@source,'$.dslDigest'),N'')<>N'sha256:'+@dslHex OR ISNULL(JSON_VALUE(@source,'$.featureDigest'),N'')<>N'sha256:'+@featureHex
 THROW 51000,N'LOOP_ALTITUDE_SOURCE_REVISION_DIFFERS',1;
DECLARE @dsl nvarchar(max);
SELECT @dsl=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=CONVERT(binary(32),@dslHex,2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @dsl IS NULL THROW 51000,N'LOOP_ALTITUDE_DSL_BYTES_MISSING',1;
`;
const loadCompiled=loadCheckpoint('compiled','compiled')+`
IF ISNULL(JSON_VALUE(@compiled,'$.status'),N'')<>N'COMPILED' OR ISNULL(JSON_VALUE(@compiled,'$.sourceDigest'),N'')<>N'sha256:'+@dslHex
 OR ISNULL(JSON_VALUE(@compiled,'$.document.capabilityId'),N'')<>@cap COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@compiled,'$.document.feature.digest'),N'')<>N'sha256:'+@featureHex
 THROW 51000,N'LOOP_ALTITUDE_COMPILED_REVISION_DIFFERS',1;
DECLARE @expectedDocument varchar(64)=SUBSTRING(JSON_VALUE(@compiled,'$.documentDigest'),8,64);
IF @expectedDocument IS NULL OR LEN(@expectedDocument)<>64 OR TRY_CONVERT(binary(32),@expectedDocument,2) IS NULL
 THROW 51000,N'LOOP_ALTITUDE_COMPILED_DIGEST_MISSING',1;
`;
function write(name,title,sql,altitude){fs.writeFileSync(out+name,'\uFEFF'+sql);files.push({file:name,title,altitude,sha256:hash(fs.readFileSync(out+name)),bytes:fs.statSync(out+name).size});}
function moduleChecks(){return modules.map(m=>`IF OBJECT_DEFINITION(OBJECT_ID(N'${m.name}')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'${m.name}'))))<>0x${m.definitionDigestUtf16le.slice(7)}
 THROW 51000,N'LOOP_ALTITUDE_MODULE_NOT_AT_EXPECTED_REVISION_${m.name.split('.').at(-1)}',1;`).join('\n');}
const roleIds=['objective-argument-variation','objective-reply-variation'];
const roleCheck=roleIds.map(role=>`IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION'
 AND namespace_id=N'sidefx:model-providers' AND declared_id=N'${role}' AND JSON_VALUE(definition_json,'$.semantics.modelProviderId')=N'deepseek/deepseek-flash'
 AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'sha256:'+@expectedDocument
 AND JSON_VALUE(definition_json,'$.semantics.workflowId')=@cap COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.roleId')=N'${role}' AND JSON_VALUE(definition_json,'$.semantics.controlAuthority')=N'false')
 THROW 51000,N'LOOP_ALTITUDE_MODEL_BINDING_NOT_READY',1;`).join('\n');
write('01-retain-feature.sql','Retain the canonical feature candidate',header('01 — Canonical feature candidate')+begin+`
DECLARE @feature nvarchar(max)=${lit(feature)};
${retain('feature','0x'+featureHash)}
DECLARE @featureCandidate nvarchar(max)=(SELECT N'objective-loop-feature-candidate.v1' contractId,@candidate candidateId,@cap capabilityId,N'sha256:'+@featureHex featureDigest,
 N'Pursue the original request with deterministic estate control, typed System One selection and bounded generative variation.' promise,
 N'Candidate retained; existing selected production feature remains unchanged until activation.' selectionState FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
${retain('featureCandidate')}${saveCheckpoint('feature','featureCandidate')}${end}
SELECT N'FEATURE_CANDIDATE_RETAINED' status,@checkpointId candidate_reference,N'sha256:'+@featureHex feature_digest,N'02-retain-workflow-source.sql' next_script;
`,'canonical feature');
write('02-retain-workflow-source.sql','Retain scenarios, contracts and DSL twin',header('02 — Scenario/contracts source and DSL twin')+begin+loadCheckpoint('feature','featureCandidate')+`
IF ISNULL(JSON_VALUE(@featureCandidate,'$.featureDigest'),N'')<>N'sha256:'+@featureHex THROW 51000,N'LOOP_ALTITUDE_FEATURE_REVISION_DIFFERS',1;
DECLARE @dsl nvarchar(max)=${lit(dsl)};
DECLARE @preserved nvarchar(max)=${lit(preserved)};
${retain('dsl','0x'+dslHash)}${retain('preserved','0x'+hash(preserved))}
DECLARE @source nvarchar(max)=(SELECT N'objective-loop-source-candidate.v1' contractId,@candidate candidateId,@cap capabilityId,
 N'sha256:'+@featureHex featureDigest,N'sha256:'+@dslHex dslDigest,N'sha256:'+LOWER(CONVERT(varchar(64),@preservedHash,2)) preservedBindingsDigest
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
${retain('source')}${saveCheckpoint('source','source')}${end}
SELECT N'SCENARIOS_CONTRACTS_DSL_RETAINED' status,@checkpointId candidate_reference,N'03-compile-workflow.sql' next_script;
`,'scenario and capability schema');
write('03-compile-workflow.sql','Compile and retain the exact workflow revision',header('03 — Compile retained workflow')+begin+loadSource+loadCheckpoint('compiled','compiled',false)+`
IF @compiled IS NULL
BEGIN
 DECLARE @compile TABLE(value nvarchar(max));
 DECLARE @compileInput nvarchar(max)=(SELECT @dsl source FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 INSERT @compile EXEC analysis.compile_capability_dsl @input=@compileInput,@estate_model_pk=@estate;
 IF (SELECT COUNT(*) FROM @compile)<>1 THROW 51000,N'LOOP_ALTITUDE_COMPILER_RESULT_COUNT_INVALID',1;
 SELECT @compiled=value FROM @compile;
END;
IF ISNULL(JSON_VALUE(@compiled,'$.status'),N'')<>N'COMPILED'
BEGIN SELECT @compiled compiler_diagnostics; THROW 51000,N'LOOP_ALTITUDE_COMPILE_UNFINISHED_PRIOR_SOURCE_RETAINED',1; END;
IF ISNULL(JSON_VALUE(@compiled,'$.sourceDigest'),N'')<>N'sha256:'+@dslHex
 OR ISNULL(JSON_VALUE(@compiled,'$.document.capabilityId'),N'')<>@cap COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@compiled,'$.document.feature.digest'),N'')<>N'sha256:'+@featureHex
 THROW 51000,N'LOOP_ALTITUDE_COMPILED_REVISION_DIFFERS',1;
DECLARE @document nvarchar(max)=JSON_QUERY(@compiled,'$.document');
${retain('document',"TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(@compiled,'$.documentDigest'),8,64),2)")}
IF ISNULL(JSON_VALUE(@compiled,'$.documentDigest'),N'')<>N'sha256:'+LOWER(CONVERT(varchar(64),@documentHash,2)) THROW 51000,N'LOOP_ALTITUDE_DOCUMENT_HASH_INVALID',1;
${retain('compiled')}${saveCheckpoint('compiled','compiled')}${end}
SELECT N'COMPILED_CANDIDATE_RETAINED' status,JSON_VALUE(@compiled,'$.documentDigest') workflow_digest,N'04a-install-json-identity.sql' next_script;
`,'capability and profile schema');
const moduleNames=['04a-install-json-identity.sql','04b-install-controller.sql','04c-install-indicators.sql'];
for(let i=0;i<modules.length;i++){
 const m=modules[i],body=read(moduleFiles[i]);
 const grants=i===1?read('templates/grants.sql'):'';
 const install=`
DECLARE @module nvarchar(400)=N'${m.name}',@kind nvarchar(20)=N'${m.kind}';
DECLARE @body nvarchar(max)=${lit(body)};
DECLARE @sourceExpected binary(32)=0x${m.sourceDigestUtf16le.slice(7)},@expected binary(32)=0x${m.definitionDigestUtf16le.slice(7)};
DECLARE @before nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(@module));
IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),@body))<>@sourceExpected THROW 51000,N'LOOP_REPAIR_EMBEDDED_MODULE_BYTES_CHANGED',1;
IF OBJECT_ID(@module) IS NOT NULL AND (@before IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@before))<>@expected)
 THROW 51000,N'LOOP_REPAIR_HELPER_REVISION_DIFFERS_PRESERVE_CURRENT_WORK',1;
${retain('body','0x'+m.sourceDigestUtf8.slice(7))}
IF @before IS NULL
BEGIN
 EXEC sys.sp_executesql @body;
 INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)
 VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',@bodyHash,N'Independent authoring altitude; workflow activation is separate.',@module,@kind,@expected,@cap,N'writer',@candidate,SYSUTCDATETIME());
END;
DECLARE @after nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(@module));
IF @after IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@after))<>@expected
BEGIN SELECT @module module_name,CONVERT(varchar(64),@expected,2) expected_sha256_utf16le,CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@after)),2) actual_sha256_utf16le;
 THROW 51000,N'LOOP_REPAIR_MODULE_READBACK_MISMATCH',1; END;
DECLARE @grantee sysname,@grantState char(1),@grantSql nvarchar(max);
${grants}`;
 write(moduleNames[i],'Install '+m.name,header('04 — Independently install '+m.name)+begin+loadCompiled+(i===1?moduleChecks().split('\n').slice(0,2).join('\n'):'')+install+end+`
SELECT CASE WHEN @before IS NULL THEN N'MODULE_COMMITTED' ELSE N'MODULE_ALREADY_PRESENT_VERIFIED' END status,@module module_name,N'sha256:'+CONVERT(varchar(64),@expected,2) definition_digest_utf16le,
 N'${moduleNames[i+1]??'05-bind-models-and-profile.sql'}' next_script;
`,'resolution and executable implementation');
}
const roleBlock=read('templates/roles.sql');
const profileDecl=`DECLARE @profile nvarchar(max)=${lit(JSON.stringify(profile))};
SET @profile=JSON_MODIFY(@profile,'$.workflowRevision',N'sha256:'+@expectedDocument);
SET @profile=JSON_MODIFY(@profile,'$.featureDigest',N'sha256:'+@featureHex);
`;
write('05-bind-models-and-profile.sql','Bind bounded inference roles and the control profile',header('05 — Model selections and control profile')+begin+loadCompiled+moduleChecks()+`
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'MODEL_PROVIDER'
 AND namespace_id=N'sidefx:model-providers' AND declared_id=N'deepseek/deepseek-flash')
 THROW 51000,N'LOOP_REPAIR_DECLARED_VARIATION_PROVIDER_NOT_RESOLVED',1;
${roleBlock}${roleCheck}
${profileDecl}
DECLARE @priorProfile nvarchar(max);
SELECT @priorProfile=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2;
IF @priorProfile IS NOT NULL AND analysis.objective_loop_canonical_json_v1(@priorProfile,0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@profile,0) COLLATE Latin1_General_100_BIN2
 THROW 51000,N'LOOP_ALTITUDE_PROFILE_REVISION_DIFFERS_PRESERVE_WORK',1;
IF @priorProfile IS NULL EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE',@namespace_id=N'sidefx:objective-control',@declared_id=@candidate,@semantics_json=@profile;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE'
 AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2
 AND analysis.objective_loop_canonical_json_v1(JSON_QUERY(definition_json,'$.semantics'),0) COLLATE Latin1_General_100_BIN2=analysis.objective_loop_canonical_json_v1(@profile,0) COLLATE Latin1_General_100_BIN2)
 THROW 51000,N'LOOP_ALTITUDE_PROFILE_READBACK_MISSING',1;
${end}
SELECT N'MODEL_SELECTIONS_AND_PROFILE_COMMITTED' status,N'sha256:'+@expectedDocument workflow_digest,N'06a-reconcile-activation.sql' next_script;
`,'profile binding');
const installedSelect=`SELECT @installed=JSON_VALUE(d.definition_json,'$.semantics.document_digest')
 FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=N'CAPABILITY_DOCUMENT'
 AND d.namespace_id=N'sidefx:capability-documents' AND d.declared_id=@cap COLLATE Latin1_General_100_BIN2;`;
const preservedGuard=read('templates/preserved-guard.sql');
const activation=activationPacket({read,hash,lit,feature,header,begin,end,loadCompiled,moduleChecks,retain,saveCheckpoint,loadCheckpoint,write,profileDecl,roleCheck});
const writerBlock=read('templates/activate-composition.sql');
write('06-activate-workflow.sql','Activate the exact compiled workflow',header('06 — Atomic activation only; all earlier altitudes are already committed')+begin+loadSource+loadCompiled+activation.load+moduleChecks()+roleCheck+profileDecl+activation.guard+`
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE'
 AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2
 AND analysis.objective_loop_canonical_json_v1(JSON_QUERY(definition_json,'$.semantics'),0) COLLATE Latin1_General_100_BIN2=analysis.objective_loop_canonical_json_v1(@profile,0) COLLATE Latin1_General_100_BIN2)
 THROW 51000,N'LOOP_ALTITUDE_PROFILE_NOT_READY',1;
DECLARE @installed varchar(64),@preserved nvarchar(max);
${installedSelect}
IF ISNULL(@installed,'')<>@expectedDocument
BEGIN
 DECLARE @baseDefinition nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step'));
 IF @baseDefinition IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@baseDefinition))<>0xc4bc9bedb52ed8e25230439fe56fc1421eff37599d653f692bb0c68aa53619a9
  THROW 51000,N'LOOP_REPAIR_BASE_REVISION_CHANGED_PRESERVE_CURRENT_WORK',1;
 SELECT @preserved=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
  FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(@source,'$.preservedBindingsDigest'),8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
 IF @preserved IS NULL THROW 51000,N'LOOP_ALTITUDE_PRESERVED_BINDINGS_MISSING',1;
${preservedGuard}
END;
${writerBlock}
${installedSelect}
IF @installed IS NULL OR @installed<>@expectedDocument THROW 51000,N'LOOP_REPAIR_DECLARATION_READBACK_MISMATCH',1;
${end}
SELECT N'WORKFLOW_ACTIVATED_NOT_OPERATIONALLY_QUALIFIED' status,N'sha256:'+@installed workflow_digest,N'07-readback.sql' next_script;
`,'resolution and activation');
const conformance=read('templates/readback.sql').replace('IF @installed<>@expectedDocument THROW','IF @installed IS NULL OR @installed<>@expectedDocument THROW');
write('07-readback.sql','Independently read back activated declarations',header('07 — Read-only qualification; a failed check cannot undo prior commits',false)+loadCompiled+activation.load+moduleChecks()+roleCheck+profileDecl+activation.guard+`
DECLARE @installed varchar(64);
${conformance}
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE'
 AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2
 AND analysis.objective_loop_canonical_json_v1(JSON_QUERY(definition_json,'$.semantics'),0) COLLATE Latin1_General_100_BIN2=analysis.objective_loop_canonical_json_v1(@profile,0) COLLATE Latin1_General_100_BIN2)
 THROW 51000,N'LOOP_ALTITUDE_PROFILE_READBACK_MISSING',1;
SELECT N'DECLARATION_READBACK_VERIFIED_OPERATIONAL_QUALIFICATION_OPEN' status,N'sha256:'+@installed workflow_digest,
 N'Resume the original retained OV3 request. Model/identity bindings, agency, fulfillment and SLO attainment still need operational evidence.' next_obligation;
EXEC analysis.read_objective_loop_indicators_v1;
`,'independent readback; operational flight evidence remains open');
let status=header('00 — Read-only progress and first unfinished altitude',false)+`
DECLARE @progress TABLE(ordinal int,script nvarchar(100),state nvarchar(80),detail nvarchar(400));
`;
for(const [i,stage,script,digest]of [[1,'feature','01-retain-feature.sql',null],[2,'source','02-retain-workflow-source.sql',null],[3,'compiled','03-compile-workflow.sql',null]]){
 status+=`INSERT @progress SELECT ${i},N'${script}',CASE WHEN d.definition_json IS NULL THEN N'NOT_STARTED' WHEN co.content_digest IS NULL THEN N'RETAINED_CONTENT_MISSING'
 WHEN ${stage==='feature'?`ISNULL(JSON_VALUE(x.j,'$.featureDigest'),N'')<>N'sha256:'+@featureHex`:stage==='source'?`ISNULL(JSON_VALUE(x.j,'$.dslDigest'),N'')<>N'sha256:'+@dslHex`:`ISNULL(JSON_VALUE(x.j,'$.status'),N'')<>N'COMPILED' OR ISNULL(JSON_VALUE(x.j,'$.sourceDigest'),N'')<>N'sha256:'+@dslHex`}
 THEN N'REVISION_MISMATCH' ELSE N'COMPLETE' END,JSON_VALUE(d.definition_json,'$.semantics.payloadDigest')
 FROM (VALUES(1)) one(n) OUTER APPLY(SELECT definition_json FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.${stage}' COLLATE Latin1_General_100_BIN2) d
 OUTER APPLY(SELECT content_digest,content_bytes FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(d.definition_json,'$.semantics.payloadDigest'),8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest) co
 CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) j) x;
`;
}
for(let i=0;i<modules.length;i++){const m=modules[i];status+=`INSERT @progress VALUES(${4+i},N'${moduleNames[i]}',CASE WHEN OBJECT_ID(N'${m.name}') IS NULL THEN N'NOT_STARTED'
 WHEN OBJECT_DEFINITION(OBJECT_ID(N'${m.name}')) IS NULL THEN N'UNVERIFIED'
 WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'${m.name}'))))=0x${m.definitionDigestUtf16le.slice(7)} THEN N'COMPLETE' ELSE N'REVISION_MISMATCH' END,N'${m.name}');\n`;}
status+=loadCheckpoint('compiled','compiled',false).replace("IF @compiledRef IS NOT NULL AND @compiled IS NULL THROW 51000,N'LOOP_ALTITUDE_COMPILED_RETAINED_BYTES_MISSING',1;",'')+`
DECLARE @expectedDocument varchar(64)=SUBSTRING(JSON_VALUE(@compiled,'$.documentDigest'),8,64),@installed varchar(64);
${installedSelect}
DECLARE @rolesReady bit=CASE WHEN @expectedDocument IS NOT NULL AND
 (SELECT COUNT(*) FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION' AND namespace_id=N'sidefx:model-providers'
 AND declared_id IN(N'objective-argument-variation',N'objective-reply-variation') AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'sha256:'+@expectedDocument
 AND JSON_VALUE(definition_json,'$.semantics.modelProviderId')=N'deepseek/deepseek-flash' AND JSON_VALUE(definition_json,'$.semantics.controlAuthority')=N'false')=2 THEN 1 ELSE 0 END;
INSERT @progress VALUES(7,N'05-bind-models-and-profile.sql',CASE WHEN @rolesReady=1 AND EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control' AND declared_id=@candidate COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'sha256:'+@expectedDocument) THEN N'COMPLETE' ELSE N'NOT_READY' END,N'Binding progress; script 07 performs exact readback.');
${read('templates/progress-activation.sql')}
SELECT * FROM @progress ORDER BY ordinal;
SELECT COALESCE((SELECT TOP(1) script FROM @progress WHERE state<>N'COMPLETE' ORDER BY ordinal),N'07-readback.sql') next_script,
 N'No new flight or attainment claim. Completed declaration/install altitudes remain committed. Readback is rerunnable; operational evidence remains open.' qualification;
`;
write('00-progress.sql','Inspect committed progress and identify the next step',status,'read only');
files.sort((a,b)=>a.file.localeCompare(b.file));
fs.writeFileSync(out+'manifest.json',JSON.stringify({format:'ov3-modular-delivery.v1',packetRevision:2,activationMode:'retained-native-document-composition',activationFeatureDigest:'sha256:'+activation.fullHash,executionOrder:['00-progress.sql','01-retain-feature.sql','02-retain-workflow-source.sql','03-compile-workflow.sql','04a-install-json-identity.sql','04b-install-controller.sql','04c-install-indicators.sql','05-bind-models-and-profile.sql','06a-reconcile-activation.sql','06b-bind-activation.sql','06-activate-workflow.sql','07-readback.sql'],candidateId:candidate,capabilityId:cap,featureDigest:'sha256:'+featureHash,dslDigest:'sha256:'+dslHash,
 transactionPolicy:'one independently committed unit per write script; no outer packet transaction',activeBoundary:'estate database',liveWrites:0,files},null,2)+'\n');
console.log(JSON.stringify(files.map(({file,bytes})=>({file,bytes})),null,2));
