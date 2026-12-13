// Produces SQL for an operator's existing isolated fixture; opens no connection.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),target=process.argv[2],mode=process.argv[3]||'parse';
if(!target||!['parse','fixture'].includes(mode))throw new Error('Usage: node prepare-tests.mjs <output.sql> [parse|fixture]');
const read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/^\uFEFF/,'');
const json=n=>JSON.parse(read(n)),lit=s=>"N'"+s.replaceAll("'","''")+"'";
const manifest=json('manifest.json');
if(mode==='parse'){
 fs.writeFileSync(target,'\uFEFFSET PARSEONLY ON;\nGO\n'+manifest.executionOrder.map(read).join('\nGO\n')+'\nGO\nSET PARSEONLY OFF;\nGO\n');
}else{
 let sql=":ON ERROR EXIT\nSET NOCOUNT ON;\nIF DB_NAME()<>N'SfxTypedLoopFixture' THROW 51000,N'ISOLATED_STORAGE_FIXTURE_REQUIRED',1;\n"+
 "IF OBJECT_ID(N'analysis.fixture_definitions') IS NULL THROW 51000,N'PRIOR_TYPED_LOOP_FIXTURE_REQUIRED',1;\n";
 // The previous installation is restored only inside this explicitly named
 // disposable fixture, so both first installation and replay can be exercised.
 sql+="DELETE analysis.fixture_definitions WHERE object_kind=N'OBJECTIVE_LOOP_STORAGE_REPAIR' AND declared_id=N'"+manifest.repairId+"';\n";
 for(const m of manifest.modules.slice(0,3))sql+="IF OBJECT_ID(N'"+m.name+"') IS NOT NULL EXEC(N'DROP "+m.kind+" "+m.name+"');\n";
 sql+="IF OBJECT_ID(N'analysis.objective_loop_state_reference_v1',N'U') IS NOT NULL DROP TABLE analysis.objective_loop_state_reference_v1;\n";
 const old=json('inputs/evidence/controller.json').body;
 sql+="EXEC sys.sp_executesql "+lit(old.replace(/^CREATE/,'ALTER'))+";\n";
 const row=json('inputs/evidence/active-profile.json').rows[0];
 sql+="DELETE analysis.fixture_definitions WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND declared_id="+lit(row.declared_id)+";\n";
 sql+="INSERT analysis.fixture_definitions VALUES(34,"+[row.object_kind,row.namespace_id,row.declared_id,row.body].map(lit).join(',')+");\n";
 const verification=JSON.parse(fs.readFileSync(path.resolve(dir,'../../../docs/sla/agent-loop-verifications/2026-11-08-control-verification.json'),'utf8'));
 for(const role of verification.selectedRoles){
  sql+="DELETE analysis.fixture_definitions WHERE object_kind=N'MODEL_SELECTION' AND declared_id="+lit(role.id)+";\n";
  sql+="INSERT analysis.fixture_definitions VALUES(34,N'MODEL_SELECTION',N'sidefx:model-providers',"+lit(role.id)+','+lit(JSON.stringify({semantics:role.semantics}))+");\n";
 }
 sql+="DELETE analysis.fixture_definitions WHERE object_kind=N'CAPABILITY_DOCUMENT' AND declared_id=N'request-capability-from-objective-v3';\n";
 sql+="INSERT analysis.fixture_definitions VALUES(34,N'CAPABILITY_DOCUMENT',N'sidefx:capability-documents',N'request-capability-from-objective-v3',"+lit(JSON.stringify({semantics:{document_digest:manifest.workflowRevision.slice(7)}}))+");\n";
 sql+="GO\n";
 const chunked=json('inputs/evidence/session-writer.json').body.replace('CREATE   PROCEDURE analysis.put_session_text','CREATE OR ALTER PROCEDURE analysis.fixture_original_chunked_writer');
 sql+=chunked+"\nGO\n"+
 "CREATE OR ALTER PROCEDURE analysis.compose_objective_model_request @id nvarchar(100),@system nvarchar(max),@objective nvarchar(max),@schema nvarchar(max),@context nvarchar(max),@request nvarchar(max) OUTPUT AS BEGIN SET NOCOUNT ON; SET @request=(SELECT @id requestId,@system systemText,JSON_QUERY(@objective) input,JSON_QUERY(@schema) outputSchema,JSON_QUERY(@context) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER); END;\nGO\n"+
 "CREATE OR ALTER PROCEDURE analysis.check_capability_feature_conformance @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max) OUTPUT,@emit bit=1 AS BEGIN SET NOCOUNT ON; SET @result=N'{\"status\":\"CONFORMANT\",\"qualification\":\"fixture-only\"}'; END;\nGO\n";
 for(const name of manifest.executionOrder.filter(x=>x!=='00-progress.sql'))sql+=read(name).replace("DB_NAME()<>N'sidefx'","DB_NAME()<>N'SfxTypedLoopFixture'")+'\nGO\n';
 sql+=read('storage-tests.sql')+'\nGO\n';
 sql+="DECLARE @n int=(SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'"+manifest.repairId+"'); CREATE TABLE #replay_count(n int); INSERT #replay_count VALUES(@n);\nGO\n";
 for(const name of manifest.executionOrder.filter(x=>x!=='00-progress.sql'))sql+=read(name).replace("DB_NAME()<>N'sidefx'","DB_NAME()<>N'SfxTypedLoopFixture'")+'\nGO\n';
 sql+="IF (SELECT n FROM #replay_count)<>(SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'"+manifest.repairId+"') THROW 51000,N'REPAIR_REPLAY_DUPLICATED_ENGINEERING_RECEIPTS',1;\nPRINT N'PASS full repair replay preserves receipts';\n";
 sql+="GO\nDECLARE @previous nvarchar(max),@caught bit=0; SELECT @previous=definition_json FROM analysis.fixture_definitions WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND declared_id="+lit(row.declared_id)+";\n"+
 "UPDATE analysis.fixture_definitions SET definition_json=JSON_MODIFY(definition_json,'$.semantics.fixtureConflict',1) WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND declared_id="+lit(row.declared_id)+";\n"+
 "DECLARE @before varbinary(32)=HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'))));\n"+
 "BEGIN TRY\n EXEC sys.sp_executesql "+lit(read('03-activate-controller-repair.sql').replace("DB_NAME()<>N'sidefx'","DB_NAME()<>N'SfxTypedLoopFixture'"))+";\nEND TRY\nBEGIN CATCH\n IF ERROR_MESSAGE()<>N'LOOP_STATE_REPAIR_PROFILE_REVISION_CONFLICT' THROW; SET @caught=1;\nEND CATCH;\n"+
 "IF @caught=0 OR @before<>HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')))) OR OBJECT_ID(N'analysis.objective_loop_state_put_v1') IS NULL OR (SELECT n FROM #replay_count)<>(SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'"+manifest.repairId+"') THROW 51000,N'FAILED_UNIT_DAMAGED_COMPLETED_WORK',1;\n"+
 "UPDATE analysis.fixture_definitions SET definition_json=@previous WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND declared_id="+lit(row.declared_id)+";\nPRINT N'PASS profile conflict refuses activation without undoing completed units';\n";
 fs.writeFileSync(target,'\uFEFF'+sql);
}
console.log('Wrote '+mode+' input; no SQL executed.');
