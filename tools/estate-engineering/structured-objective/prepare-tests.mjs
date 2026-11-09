// Writes fixture input only. No connection or database client dependency.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),target=process.argv[2],mode=process.argv[3]||'parse';
if(!target||!['parse','fixture'].includes(mode))throw Error('Usage: node prepare-tests.mjs <output.sql> [parse|fixture]');
const read=n=>fs.readFileSync(path.join(dir,n),'utf8').replace(/^\uFEFF/,'');
const json=n=>JSON.parse(read(n)),lit=s=>"N'"+s.replaceAll("'","''")+"'",m=json('manifest.json');
const script=n=>read(n).replace("DB_NAME()<>N'sidefx'","DB_NAME()<>N'SfxTypedLoopFixture'");
let s=':ON ERROR EXIT\n';
if(mode==='parse')s+='SET PARSEONLY ON;\nGO\n'+m.executionOrder.map(read).join('\nGO\n')+'\nGO\nSET PARSEONLY OFF;\n';
else{
 s+="SET NOCOUNT ON;\nIF DB_NAME()<>N'SfxTypedLoopFixture' OR OBJECT_ID(N'analysis.fixture_definitions') IS NULL THROW 51000,N'ISOLATED_PRIOR_FIXTURE_REQUIRED',1;\n";
 s+=`DELETE analysis.fixture_definitions WHERE declared_id IN(N'${m.repairId}',N'structured-objective.v1',N'objective-entry-variation');\n`;
 for(const mod of m.modules.slice(0,4))s+=`IF OBJECT_ID(N'${mod.name}') IS NOT NULL EXEC(N'DROP PROCEDURE ${mod.name}');\n`;
 s+='EXEC sys.sp_executesql '+lit(read('../session-state-repair/inputs/controller-repaired.sql').replace(/^CREATE/,'ALTER'))+';\n';
 const prior=json('../session-state-repair/inputs/profile-repaired.json');
 s+=`UPDATE analysis.fixture_definitions SET definition_json=${lit(JSON.stringify({semantics:prior}))} WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND declared_id=N'${m.baseCandidate}.activation.1';\n`;
 s+="IF NOT EXISTS(SELECT 1 FROM analysis.fixture_definitions WHERE object_kind=N'MODEL_PROVIDER' AND declared_id=N'deepseek/deepseek-flash') INSERT analysis.fixture_definitions VALUES(34,N'MODEL_PROVIDER',N'sidefx:model-providers',N'deepseek/deepseek-flash',N'{}');\nGO\n";
 for(const f of m.executionOrder)s+=script(f)+'\nGO\n';
 s+=read('contract-tests.sql')+'\nGO\n';
 s+=`CREATE TABLE #receipt_count(n int); INSERT #receipt_count SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'${m.repairId}';\nGO\n`;
 for(const f of m.executionOrder)s+=script(f)+'\nGO\n';
 s+=`IF (SELECT n FROM #receipt_count)<>(SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'${m.repairId}') THROW 51000,N'REPLAY_DUPLICATED_EFFECTS',1;\nPRINT N'PASS full packet replay preserves engineering receipts';\nGO\n`;
 s+="DECLARE @saved nvarchar(max),@hash binary(32),@caught bit=0;\nSELECT @saved=definition_json FROM analysis.fixture_definitions WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nSET @hash=HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'))));\nUPDATE analysis.fixture_definitions SET definition_json=JSON_MODIFY(definition_json,'$.semantics.conflict',1) WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nBEGIN TRY EXEC sys.sp_executesql "+lit(script('06-activate-controller.sql'))+"; END TRY BEGIN CATCH IF ERROR_MESSAGE()<>N'OBJECTIVE_REPAIR_PROFILE_REVISION_CONFLICT' THROW; SET @caught=1; END CATCH;\n"+
 "IF @caught=0 OR OBJECT_ID(N'analysis.objective_contract_entry_v1') IS NULL OR @hash<>HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')))) THROW 51000,N'CONFLICT_LOST_COMPLETED_WORK',1;\nUPDATE analysis.fixture_definitions SET definition_json=@saved WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nPRINT N'PASS later-unit conflict preserves completed helper and controller revisions';\n";
}
fs.writeFileSync(target,'\uFEFF'+s);console.log('Wrote '+mode+' fixture input; no SQL executed.');
