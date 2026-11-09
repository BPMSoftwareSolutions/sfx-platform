// Offline owner-executed estate delivery. No database client or live mutation.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/^\uFEFF/,'');
const json=n=>JSON.parse(read(n));
const hash=(s,e='utf8')=>crypto.createHash('sha256').update(s,e).digest('hex');
const hex=s=>'sha256:'+hash(s);
const cap='request-capability-from-objective-v3',repair='ov3-session-state-20261108.1';
const profileId='ov3-typed-loop-20261108.1.activation.1';
const prior=json('inputs/evidence/controller.json').body;
assert.equal(hash(prior,'utf16le'),'9420b55de4e46bb0846adae50928580a880ce3fff0787c230b571bbf34e53d37');
const oldProfileRow=json('inputs/evidence/active-profile.json').rows[0];
const oldProfile=JSON.parse(oldProfileRow.body).semantics;
assert.equal(oldProfile.workflowRevision,'sha256:b8f3b868067f9e83bee6cdf7642601c0abe30dbf1de85021da681cbe0744f8a9');
const replacementMap=[
 ['analysis.fv_session_text','analysis.objective_loop_state_get_v1'],
 ['analysis.put_session_text','analysis.objective_loop_state_put_v1']
];
let controller=prior;
for(const [from,to] of replacementMap)controller=controller.replaceAll(from,to);
const stackAnchor=" DECLARE @stack nvarchar(max)=ISNULL(analysis.objective_loop_state_get_v1(N'oag_stack'),N'[]');";
assert.equal(controller.split(stackAnchor).length,2);
controller=controller.replace(stackAnchor,
 " -- Content-backed frames; session context holds one fixed-size session identity.\n"+
 " EXEC analysis.objective_loop_state_assert_v1 @keys=N'[\"oag_stack\"]';\n"+stackAnchor);
const frameAnchor=" DECLARE @nk nvarchar(120),@nn nvarchar(20);";
assert.equal(controller.split(frameAnchor).length,2);
controller=controller.replace(frameAnchor,frameAnchor+
 "\n DECLARE @frameKeys nvarchar(max)=(SELECT N'['+ISNULL(STRING_AGG(CONVERT(nvarchar(max),N'\"'+STRING_ESCAPE(N'oag_'+s.value+N'_'+n.n,'json')+N'\"'),N','),N'')+N']'\n"+
 "  FROM OPENJSON(@stack) s CROSS JOIN @names n);\n"+
 " EXEC analysis.objective_loop_state_assert_v1 @keys=@frameKeys;");
fs.writeFileSync(path.join(dir,'inputs/controller-repaired.sql'),controller);
const modules=[
 {name:'analysis.objective_loop_state_get_v1',kind:'FUNCTION',source:'inputs/state-reader.sql',script:'02a-install-state-reader.sql'},
 {name:'analysis.objective_loop_state_put_v1',kind:'PROCEDURE',source:'inputs/state-writer.sql',script:'02b-install-state-writer.sql'},
 {name:'analysis.objective_loop_state_assert_v1',kind:'PROCEDURE',source:'inputs/state-validator.sql',script:'02c-install-state-validator.sql'},
 {name:'analysis.objective_agent_step_typed_v1',kind:'PROCEDURE',source:'inputs/controller-repaired.sql',script:'03-activate-controller-repair.sql'}
].map(m=>({...m,sourceDigestUtf8:hex(read(m.source)),definitionDigestUtf16le:'sha256:'+hash(read(m.source),'utf16le')}));
const afterProfile=structuredClone(oldProfile);
afterProfile.revision='2026-11-08.2';
afterProfile.previousProfileDefinitionDigest='sha256:'+oldProfileRow.definition_digest;
afterProfile.repairId=repair;
afterProfile.modules=afterProfile.modules.map(m=>m.name===modules[3].name?{
 name:m.name,kind:m.kind,sourceDigestUtf8:modules[3].sourceDigestUtf8,
 definitionDigestUtf16le:modules[3].definitionDigestUtf16le}:m).concat(modules.slice(0,3).map(({name,kind,sourceDigestUtf8,definitionDigestUtf16le})=>({name,kind,sourceDigestUtf8,definitionDigestUtf16le})));
afterProfile.stateStorage={contractId:'objective-loop-content-state.v1',payloadStore:'source.content_object',payloadCodec:'UTF-16LE',
 referenceTable:'analysis.objective_loop_state_reference_v1',sessionKey:'ov3-loop-state-v1',sessionReferenceBytes:16,
 immutablePayloads:true,clearDeletesPayload:false,transactionPolicy:'Reference rows and payloads commit together; caller transactions are preserved.',
 readIntegrity:'Validate existing references at phase entry; missing/corrupt referenced bytes refuse.',
 durability:'Committed payloads are retained. The session nonce is ephemeral; logical request resumption uses original request and retained turns/dispatch intents.',
 qualification:'OWNER_READBACK_AND_OV3_OPERATIONAL_VERIFICATION_PENDING'};
fs.writeFileSync(path.join(dir,'inputs/profile-repaired.json'),JSON.stringify(afterProfile,null,2)+'\n');
const originalInput=json('inputs/original-verification-input.json');
const resume={...originalInput,conversationId:'c70a85e0-72a4-4980-8cb7-f5f74b7fb640',
 resumeFromRunId:'955d4235-38b1-74b7-f1d7-70dc21c76024'};
fs.writeFileSync(path.join(dir,'resume-input.json'),JSON.stringify(resume,null,2)+'\n');
const candidate={
 contractId:'objective-loop-storage-repair.v1',repairId:repair,capabilityId:cap,
 priorControllerDefinitionDigestUtf16le:'sha256:'+hash(prior,'utf16le'),
 priorControllerSourceDigestUtf8:hex(prior),
 priorProfileDefinitionDigest:'sha256:'+oldProfileRow.definition_digest,profileId,
 workflowRevision:oldProfile.workflowRevision,featureDigest:oldProfile.featureDigest,
 modules,stateReferenceSourceDigestUtf8:hex(read('inputs/state-reference.sql')),
 stateReferenceCheckDigestUtf8:hex(read('inputs/state-reference-check.sql')),
 profileSourceDigestUtf8:hex(JSON.stringify(afterProfile)),
 sourceRunId:resume.resumeFromRunId,originalConversationId:resume.conversationId,
 originalInputDigestUtf8:hex(read('inputs/original-verification-input.json')),
 resumeInputDigestUtf8:hex(read('resume-input.json')),
 completedWork:'Previous candidate checkpoints, feature, workflow document, model selections and retained evidence are preserved.',
 effectBoundary:'estate database',operationalAcceptance:'pending owner execution and OV3 continuation'
};
fs.writeFileSync(path.join(dir,'candidate.json'),JSON.stringify(candidate,null,2)+'\n');
function lit(s){return "CONVERT(nvarchar(max),N'')"+s.split(/(\r\n|\r|\n)/g).flatMap(p=>p==='\r\n'?['NCHAR(13)+NCHAR(10)']:p==='\r'?['NCHAR(13)']:p==='\n'?['NCHAR(10)']:Array.from({length:Math.ceil(p.length/3000)},(_,i)=>"N'"+p.slice(i*3000,(i+1)*3000).replaceAll("'","''")+"'")).map(p=>'\n +'+p).join('');}
function header(title,write=true){return '/* '+title+'\nEstate database sidefx. Execute this unit separately. Earlier successful units remain committed.\nRepair '+repair+'. No workflow rebuild, host, consumer, kernel or identity-schema change.\n*/\nSET NOCOUNT ON;\nSET XACT_ABORT ON;\n'+
 "IF DB_NAME()<>N'sidefx' THROW 51000,N'LOOP_STATE_REPAIR_REQUIRES_SIDEFX',1;\n"+
 (write?"IF @@TRANCOUNT<>0 THROW 51000,N'LOOP_STATE_REPAIR_REQUIRES_OWN_TRANSACTION',1;\n":'')+
 "DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);\nIF @estate IS NULL THROW 51000,N'LOOP_STATE_REPAIR_ESTATE_MISSING',1;\n"+
 "DECLARE @repair nvarchar(200)=N'"+repair+"',@cap nvarchar(400)=N'"+cap+"',@profileId nvarchar(400)=N'"+profileId+"';\n";}
const begin="BEGIN TRY\n BEGIN TRANSACTION;\n DECLARE @lock int;\n EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=15000;\n IF @lock<0 THROW 51000,N'LOOP_STATE_REPAIR_WRITER_BUSY_RETRY_UNIT',1;\n";
const end=" COMMIT TRANSACTION;\nEND TRY\nBEGIN CATCH\n IF XACT_STATE()<>0 ROLLBACK TRANSACTION;\n THROW;\nEND CATCH;\n";
function retain(variable,encoding='utf8'){
 return "\nDECLARE @"+variable+"Bytes varbinary(max)="+(encoding==='utf8'?"CONVERT(varbinary(max),CONVERT(varchar(max),@"+variable+" COLLATE Latin1_General_100_BIN2_UTF8))":"CONVERT(varbinary(max),@"+variable+")")+";\n"+
 "DECLARE @"+variable+"Digest binary(32)=HASHBYTES('SHA2_256',@"+variable+"Bytes);\n"+
 "IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@"+variable+"Digest AND (content_bytes<>@"+variable+"Bytes OR byte_length<>DATALENGTH(@"+variable+"Bytes))) THROW 51000,N'LOOP_STATE_REPAIR_CONTENT_CONFLICT',1;\n"+
 "IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@"+variable+"Digest) INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@"+variable+"Digest,@"+variable+"Bytes,DATALENGTH(@"+variable+"Bytes));\n"+
 "IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@"+variable+"Digest AND content_bytes=@"+variable+"Bytes AND byte_length=DATALENGTH(@"+variable+"Bytes)) THROW 51000,N'LOOP_STATE_REPAIR_CONTENT_READBACK_FAILED',1;\n";
}
const payload=JSON.stringify(candidate),candidateDigest=hex(payload);
function loadCandidate(){return "DECLARE @candidate nvarchar(max),@candidateRef nvarchar(71);\n"+
 "SELECT @candidateRef=JSON_VALUE(definition_json,'$.semantics.candidateDigest') FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_STORAGE_REPAIR' AND namespace_id=N'sidefx:objective-control-repairs' AND declared_id=@repair COLLATE Latin1_General_100_BIN2;\n"+
 "IF ISNULL(@candidateRef,N'')<>N'"+candidateDigest+"' THROW 51000,N'LOOP_STATE_REPAIR_RUN_01_RETAIN_CANDIDATE',1;\n"+
 "SELECT @candidate=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@candidateRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;\n"+
 "IF @candidate IS NULL THROW 51000,N'LOOP_STATE_REPAIR_CANDIDATE_BYTES_MISSING',1;\n";}
function moduleChecks(list){return list.map(m=>"IF OBJECT_DEFINITION(OBJECT_ID(N'"+m.name+"')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'"+m.name+"'))))<>0x"+m.definitionDigestUtf16le.slice(7)+" THROW 51000,N'LOOP_STATE_REPAIR_MODULE_MISMATCH_"+m.name.split('.').at(-1)+"',1;\n").join('');}
const profileDecl="DECLARE @newProfile nvarchar(max)="+lit(JSON.stringify(afterProfile))+";\n";
const profileRead="SELECT @selectedProfile=JSON_QUERY(definition_json,'$.semantics'),@selectedProfileDigest=LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),definition_json COLLATE Latin1_General_100_BIN2_UTF8))),2))\n FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control' AND declared_id=@profileId COLLATE Latin1_General_100_BIN2;\n";
const boundaryCheck="IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'CAPABILITY_DOCUMENT' AND namespace_id=N'sidefx:capability-documents' AND declared_id=@cap COLLATE Latin1_General_100_BIN2 AND JSON_VALUE(definition_json,'$.semantics.document_digest')=N'"+oldProfile.workflowRevision.slice(7)+"') THROW 51000,N'LOOP_STATE_REPAIR_WORKFLOW_REVISION_CHANGED',1;\n"+
 "IF (SELECT COUNT(*) FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'MODEL_SELECTION' AND namespace_id=N'sidefx:model-providers' AND declared_id IN(N'objective-argument-variation',N'objective-reply-variation') AND JSON_VALUE(definition_json,'$.semantics.workflowRevision')=N'"+oldProfile.workflowRevision+"' AND JSON_VALUE(definition_json,'$.semantics.modelProviderId')=N'deepseek/deepseek-flash' AND JSON_VALUE(definition_json,'$.semantics.controlAuthority')=N'false')<>2 THROW 51000,N'LOOP_STATE_REPAIR_VARIATION_BINDINGS_CHANGED',1;\n";
const files=[];
function write(name,sql){fs.writeFileSync(path.join(dir,name),'\uFEFF'+sql);const b=fs.readFileSync(path.join(dir,name));files.push({file:name,sha256:hash(b),bytes:b.length});}
let retainSQL=header('01 — Retain the reviewed repair, prior module source and original verification')+begin+
 "DECLARE @candidate nvarchar(max)="+lit(payload)+";\n"+retain('candidate');
const sources=[['priorController',prior],['referenceTable',read('inputs/state-reference.sql')],['referenceCheck',read('inputs/state-reference-check.sql')],...modules.map((m,i)=>['module'+i,read(m.source)]),['newProfileSource',JSON.stringify(afterProfile)],['resumeInput',read('resume-input.json')],['originalInput',read('inputs/original-verification-input.json')]];
for(const [v,s] of sources)retainSQL+="DECLARE @"+v+" nvarchar(max)="+lit(s)+";\n"+retain(v);
retainSQL+="DECLARE @record nvarchar(max)=(SELECT N'objective-loop-storage-repair-checkpoint.v1' contractId,@repair repairId,N'sha256:'+LOWER(CONVERT(varchar(64),@candidateDigest,2)) candidateDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);\n"+
 "DECLARE @priorRef nvarchar(71); SELECT @priorRef=JSON_VALUE(definition_json,'$.semantics.candidateDigest') FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_STORAGE_REPAIR' AND namespace_id=N'sidefx:objective-control-repairs' AND declared_id=@repair COLLATE Latin1_General_100_BIN2;\n"+
 "IF @priorRef IS NOT NULL AND @priorRef<>N'"+candidateDigest+"' THROW 51000,N'LOOP_STATE_REPAIR_CANDIDATE_CONFLICT_PRESERVE_PRIOR',1;\n"+
 "IF @priorRef IS NULL EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_STORAGE_REPAIR',@namespace_id=N'sidefx:objective-control-repairs',@declared_id=@repair,@semantics_json=@record;\n"+
 "IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_STORAGE_REPAIR' AND namespace_id=N'sidefx:objective-control-repairs' AND declared_id=@repair COLLATE Latin1_General_100_BIN2 AND JSON_VALUE(definition_json,'$.semantics.candidateDigest')=N'"+candidateDigest+"') THROW 51000,N'LOOP_STATE_REPAIR_CHECKPOINT_READBACK_FAILED',1;\n"+
 end+"SELECT N'REPAIR_CANDIDATE_RETAINED' status,N'02-create-state-reference.sql' next_script;\n";
write('01-retain-repair.sql',retainSQL);
const tableCheck=read('inputs/state-reference-check.sql');
write('02-create-state-reference.sql',header('02 — Create the private transactional frame-reference store')+begin+loadCandidate()+
 "IF OBJECT_ID(N'analysis.objective_loop_state_reference_v1') IS NULL\nBEGIN\n DECLARE @ddl nvarchar(max)="+lit(read('inputs/state-reference.sql'))+";\n EXEC sys.sp_executesql @ddl;\nEND;\n"+
 tableCheck+end+"SELECT N'STATE_REFERENCE_STORE_VERIFIED' status,N'02a-install-state-reader.sql' next_script;\n");
function loadBody(m){return "DECLARE @body nvarchar(max);\nSELECT @body=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0x"+m.sourceDigestUtf8.slice(7)+" AND HASHBYTES('SHA2_256',content_bytes)=content_digest;\n"+
 "IF @body IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@body))<>0x"+m.definitionDigestUtf16le.slice(7)+" THROW 51000,N'LOOP_STATE_REPAIR_MODULE_SOURCE_MISSING_OR_CHANGED',1;\n";}
function receipt(m,before){return "INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)\n"+
 "VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',0x"+m.sourceDigestUtf8.slice(7)+",N'"+before+"',N'"+m.name+"',N'"+m.kind+"',0x"+m.definitionDigestUtf16le.slice(7)+",@cap,N'writer',@repair,SYSUTCDATETIME());\n";}
for(const [i,m]of modules.slice(0,3).entries()){
 write(m.script,header('02 — Install '+m.name)+begin+loadCandidate()+tableCheck+loadBody(m)+
 "IF OBJECT_ID(N'"+m.name+"') IS NULL\nBEGIN\n EXEC sys.sp_executesql @body;\n"+receipt(m,'Independent storage helper; active controller unchanged.')+"END;\n"+
 moduleChecks([m])+end+"SELECT N'STORAGE_HELPER_VERIFIED' status,N'"+(modules[i+1].script)+"' next_script;\n");
}
const cm=modules[3];
write(cm.script,header('03 — Forward controller revision and matching profile; workflow and model roles preserved')+begin+loadCandidate()+tableCheck+moduleChecks(modules.slice(0,3))+boundaryCheck+
 "IF OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_canonical_json_v1')) IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_loop_canonical_json_v1'))))<>0x7cb877f5169b10b4a8af8555ab15ba6d13fbe209280ab653d716d23b9ec8e536 THROW 51000,N'LOOP_STATE_REPAIR_JSON_IDENTITY_CHANGED',1;\n"+
 loadBody(cm)+profileDecl+
 "DECLARE @before binary(32)=HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'"+cm.name+"'))));\n"+
 "IF @before IS NULL OR @before NOT IN(0x"+hash(prior,'utf16le')+",0x"+cm.definitionDigestUtf16le.slice(7)+") THROW 51000,N'LOOP_STATE_REPAIR_CONTROLLER_REVISION_CONFLICT',1;\n"+
 "DECLARE @selectedProfile nvarchar(max),@selectedProfileDigest varchar(64);\n"+profileRead+
 "IF @selectedProfile IS NULL OR (@selectedProfileDigest<>N'"+oldProfileRow.definition_digest+"' AND analysis.objective_loop_canonical_json_v1(@selectedProfile,0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@newProfile,0) COLLATE Latin1_General_100_BIN2) THROW 51000,N'LOOP_STATE_REPAIR_PROFILE_REVISION_CONFLICT',1;\n"+
 "IF @before<>0x"+cm.definitionDigestUtf16le.slice(7)+"\nBEGIN\n DECLARE @alter nvarchar(max)=STUFF(@body,1,6,N'ALTER');\n EXEC sys.sp_executesql @alter;\n"+
 receipt(cm,'Forward repair; previous module metadata UTF16LE sha256:'+hash(prior,'utf16le')+' retained by candidate.')+"END;\n"+
 moduleChecks([cm])+
 "IF analysis.objective_loop_canonical_json_v1(@selectedProfile,0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@newProfile,0) COLLATE Latin1_General_100_BIN2\n EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE',@namespace_id=N'sidefx:objective-control',@declared_id=@profileId,@semantics_json=@newProfile;\n"+
 profileRead+
 "IF @selectedProfile IS NULL OR analysis.objective_loop_canonical_json_v1(@selectedProfile,0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@newProfile,0) COLLATE Latin1_General_100_BIN2 THROW 51000,N'LOOP_STATE_REPAIR_PROFILE_READBACK_FAILED',1;\n"+
 end+"SELECT N'STORAGE_REPAIR_ACTIVATED_NOT_OPERATIONALLY_QUALIFIED' status,N'04-readback.sql' next_script;\n");
write('04-readback.sql',header('04 — Independent repair readback; no installation effects',false)+loadCandidate()+tableCheck+moduleChecks(modules)+boundaryCheck+profileDecl+
 "DECLARE @selectedProfile nvarchar(max),@selectedProfileDigest varchar(64);\n"+profileRead+
 "IF @selectedProfile IS NULL OR analysis.objective_loop_canonical_json_v1(@selectedProfile,0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@newProfile,0) COLLATE Latin1_General_100_BIN2 THROW 51000,N'LOOP_STATE_REPAIR_PROFILE_READBACK_FAILED',1;\n"+
 "DECLARE @conformance nvarchar(max),@check nvarchar(max)=(SELECT @cap capabilityId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);\nEXEC analysis.check_capability_feature_conformance @input=@check,@estate_model_pk=@estate,@result=@conformance OUTPUT,@emit=0;\n"+
 "IF ISNULL(JSON_VALUE(@conformance,'$.status'),N'')<>N'CONFORMANT' BEGIN SELECT @conformance conformance; THROW 51000,N'LOOP_STATE_REPAIR_EXISTING_FEATURE_DRIFT',1; END;\n"+
 "SELECT N'STORAGE_REPAIR_READBACK_VERIFIED_OV3_RESUME_PENDING' status,N'"+candidate.originalConversationId+"' conversation_id,N'"+candidate.sourceRunId+"' prior_failed_run_id,N'"+candidate.resumeInputDigestUtf8+"' resume_input_digest,N'Resume the retained verification through OV3 after this readback. No runtime model-role proof is claimed here.' next_obligation;\n");
let progress=header('00 — Inspect repair progress and report next unfinished unit',false)+
 "DECLARE @steps TABLE(ordinal int,script nvarchar(100),state nvarchar(60));\n"+
 "INSERT @steps SELECT 1,N'01-retain-repair.sql',CASE WHEN EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition d JOIN source.content_object co ON co.content_digest=TRY_CONVERT(binary(32),SUBSTRING(JSON_VALUE(d.definition_json,'$.semantics.candidateDigest'),8,64),2) WHERE d.estate_model_pk=@estate AND d.object_kind=N'OBJECTIVE_LOOP_STORAGE_REPAIR' AND d.namespace_id=N'sidefx:objective-control-repairs' AND d.declared_id=@repair COLLATE Latin1_General_100_BIN2 AND JSON_VALUE(d.definition_json,'$.semantics.candidateDigest')=N'"+candidateDigest+"' AND HASHBYTES('SHA2_256',co.content_bytes)=co.content_digest) THEN N'COMPLETE' ELSE N'RETAIN_OR_REVIEW' END;\n";
progress+="BEGIN TRY\n"+tableCheck+"INSERT @steps VALUES(2,N'02-create-state-reference.sql',N'COMPLETE');\nEND TRY\nBEGIN CATCH\n INSERT @steps VALUES(2,N'02-create-state-reference.sql',N'INSTALL_OR_REVIEW');\nEND CATCH;\n";
for(const [i,m]of modules.entries())progress+="INSERT @steps VALUES("+String(i+3)+",N'"+m.script+"',CASE WHEN OBJECT_DEFINITION(OBJECT_ID(N'"+m.name+"')) IS NULL THEN N'NOT_STARTED' WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'"+m.name+"'))))=0x"+m.definitionDigestUtf16le.slice(7)+" THEN N'COMPLETE' ELSE N'INSTALL_OR_REVIEW' END);\n";
progress+=profileDecl+"DECLARE @selectedProfile nvarchar(max),@selectedProfileDigest varchar(64);\n"+profileRead+
 "IF @selectedProfile IS NULL OR analysis.objective_loop_canonical_json_v1(@selectedProfile,0) COLLATE Latin1_General_100_BIN2<>analysis.objective_loop_canonical_json_v1(@newProfile,0) COLLATE Latin1_General_100_BIN2 UPDATE @steps SET state=N'INSTALL_OR_REVIEW' WHERE script=N'03-activate-controller-repair.sql';\n"+
 "SELECT * FROM @steps ORDER BY ordinal;\nSELECT COALESCE((SELECT TOP(1) script FROM @steps WHERE state<>N'COMPLETE' ORDER BY ordinal),N'04-readback.sql') next_script;\n";
write('00-progress.sql',progress);
files.sort((a,b)=>a.file.localeCompare(b.file));
fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({format:'ov3-session-state-repair.v1',repairId:repair,
 baseCandidate:'ov3-typed-loop-20261108.1',candidateDigest,workflowRevision:oldProfile.workflowRevision,featureDigest:oldProfile.featureDigest,
 executionOrder:files.map(f=>f.file),modules,files,pendingContinuation:{sourceRunId:candidate.sourceRunId,conversationId:candidate.originalConversationId,resumeInputDigest:candidate.resumeInputDigestUtf8},
 authority:'Owner executes SQL; no target installation or OV3 continuation performed by this build.'},null,2)+'\n');
console.log('Built '+files.length+' independently executable SQL units; original workflow and model bindings unchanged.');
