// Generate isolated qualification input only. Never connects to SQL.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/^\uFEFF/,''),json=n=>JSON.parse(read(n)),lit=s=>"N'"+s.replaceAll("'","''")+"'";
const target=process.argv[2],mode=process.argv[3]||'parse',m=json('manifest.json');
assert.ok(target&&['parse','fixture'].includes(mode));
const script=n=>read(n).replace("DB_NAME()<>N'sidefx'","DB_NAME()<>N'SfxTypedLoopFixture'");
let s=':ON ERROR EXIT\n';
if(mode==='parse')s+='SET PARSEONLY ON;\nGO\n'+m.executionOrder.map(read).join('\nGO\n')+'\nGO\nSET PARSEONLY OFF;\n';
else{
 s+="SET NOCOUNT ON; IF DB_NAME()<>N'SfxTypedLoopFixture' OR OBJECT_ID(N'analysis.fixture_definitions') IS NULL THROW 51000,N'ISOLATED_PRIOR_FIXTURE_REQUIRED',1;\n";
 s+=`DELETE analysis.fixture_definitions WHERE declared_id=N'${m.repairId}';\nIF OBJECT_ID(N'analysis.objective_entry_transition_v1') IS NOT NULL DROP PROCEDURE analysis.objective_entry_transition_v1;\n`;
 for(const n of ['entry','controller'])s+='EXEC sys.sp_executesql '+lit(read('../structured-objective/inputs/'+n+'.sql').replace(/^CREATE/,'ALTER'))+';\n';
 const p=json('../structured-objective/inputs/profile.json');s+=`UPDATE analysis.fixture_definitions SET definition_json=${lit(JSON.stringify({semantics:p}))} WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND declared_id=N'${m.baseCandidate}.activation.1';\nGO\n`;
 for(const f of m.executionOrder)s+=script(f)+'\nGO\n';
 const evidence=json('../../../docs/sla/agent-loop-verifications/2026-11-08-structured-objective-native/retained-turn-read.json');
 const rows=evidence.value||evidence.rows;assert.ok(Array.isArray(rows));const r=rows.find(r=>r.retainedRef.endsWith('#35'));
 s+='CREATE TABLE #native_failure(objective nvarchar(max),prior_control nvarchar(max),conversation nvarchar(64));\n';
 s+=`INSERT #native_failure VALUES(${lit(json('resume-input.json').objective)},${lit(JSON.stringify(r.record.control))},${lit(json('resume-input.json').conversationId)});\nGO\n`;
 s+=read('regression-tests.sql')+'\nGO\n';
 // Exercise all prior semantic, narrowing, business authority and full three-turn cases,
 // changing only the first fixed transport return to reflect the repaired graph dispatch.
 let full=read('../structured-objective/contract-tests.sql').replace(/\r\n/g,'\n');
 const needle=" DELETE @out; INSERT @out EXEC analysis.objective_agent_step_typed_v1 @input=@selection,@estate_model_pk=34,@step=N'turn-select'; SET @variation=(SELECT value FROM @out);";
 assert.equal(full.split(needle).length,2);
 full=full.replace(needle," IF @stage=1 SET @selection=N'{\"executionTarget\":\"read-dsl-authoring-fingerprint\",\"disposition\":\"terminated\",\"result\":{}}';\n"+needle+"\n SET @ctx=JSON_QUERY(@variation,'$.context');");
 s+=full+'\nGO\n';
 s+=`CREATE TABLE #receipts(n int); INSERT #receipts SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'${m.repairId}';\nGO\n`;
 for(const f of m.executionOrder)s+=script(f)+'\nGO\n';
 s+=`IF (SELECT n FROM #receipts)<>(SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'${m.repairId}') THROW 51000,N'REPLAY_DUPLICATED_EFFECTS',1;\nPRINT N'PASS forward packet exact replay adds no engineering effects';\nGO\n`;
 s+="DECLARE @saved nvarchar(max),@before binary(32),@caught bit=0; SELECT @saved=definition_json FROM analysis.fixture_definitions WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nSET @before=HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_contract_entry_v1'))));\nUPDATE analysis.fixture_definitions SET definition_json=JSON_MODIFY(definition_json,'$.semantics.conflict',1) WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nBEGIN TRY EXEC sys.sp_executesql "+lit(script('03-activate-entry.sql'))+"; END TRY BEGIN CATCH IF ERROR_MESSAGE()<>N'ENTRY_REPAIR_PROFILE_REVISION_CONFLICT' THROW; SET @caught=1; END CATCH;\nIF @caught=0 OR OBJECT_ID(N'analysis.objective_entry_transition_v1') IS NULL OR @before<>HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_contract_entry_v1')))) THROW 51000,N'CONFLICT_LOST_COMPLETED_WORK',1;\nUPDATE analysis.fixture_definitions SET definition_json=@saved WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nPRINT N'PASS later activation conflict preserves completed helper and entry revisions';\n";
}
fs.writeFileSync(target,'\uFEFF'+s);console.log('Wrote '+mode+' qualification input; no SQL executed.');
