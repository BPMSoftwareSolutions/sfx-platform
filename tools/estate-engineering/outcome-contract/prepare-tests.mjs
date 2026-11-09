// Prepare isolated SQL test text. No network/database dependency.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const d=path.dirname(fileURLToPath(import.meta.url)),read=n=>fs.readFileSync(path.join(d,n),'utf8').replace(/^\uFEFF/,''),json=n=>JSON.parse(read(n));
const target=process.argv[2],mode=process.argv[3]||'fixture',m=json('manifest.json'),lit=s=>"N'"+s.replaceAll("'","''")+"'";
if(!target||!['parse','fixture'].includes(mode))throw Error('Usage: prepare-tests.mjs <output.sql> [parse|fixture]');
const script=n=>read(n).replace("DB_NAME()<>N'sidefx'","DB_NAME()<>N'SfxTypedLoopFixture'");
let s=':ON ERROR EXIT\n';
if(mode==='parse')s+='SET PARSEONLY ON;\nGO\n'+m.executionOrder.map(read).join('\nGO\n')+'\nGO\nSET PARSEONLY OFF;\n';
else {
 s+="SET NOCOUNT ON; IF DB_NAME()<>N'SfxTypedLoopFixture' OR OBJECT_ID(N'analysis.fixture_definitions') IS NULL THROW 51000,N'ISOLATED_PRIOR_FIXTURE_REQUIRED',1;\n";
 s+=`DELETE analysis.fixture_definitions WHERE declared_id IN(N'${m.repairId}');\nIF OBJECT_ID(N'analysis.objective_outcome_contract_v1') IS NOT NULL DROP PROCEDURE analysis.objective_outcome_contract_v1;\n`;
 s+='EXEC sys.sp_executesql '+lit(read('../two-turn-route/inputs/tool-selection.sql').replace(/^CREATE/,'ALTER'))+';\n';
 s+='EXEC sys.sp_executesql '+lit(read('../two-turn-route/inputs/controller.sql').replace(/^CREATE/,'ALTER'))+';\n';
 s+=`UPDATE analysis.fixture_definitions SET definition_json=${lit(JSON.stringify({semantics:json('../two-turn-route/inputs/profile.json')}))} WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND declared_id=N'${m.baseCandidate}.activation.1';\nGO\n`;
 for(const f of m.executionOrder.filter(f=>/^0[1-4]-/.test(f)))s+=script(f)+'\nGO\n';
 const ev2=json('../two-turn-route/inputs/evidence/ev2-document.json');
 const contracts=Array.isArray(ev2.document.contracts)?ev2.document.contracts:Object.values(ev2.document.contracts);
 const contract=contracts.find(c=>JSON.stringify(c).includes('live-equity-price-request.v1'));
 if(!contract)throw Error('Retained EV2 input schema required for regression fixture only');
 const schema=contract.schema??contract.jsonSchema;
 if(!schema)throw Error('Input schema missing: '+Object.keys(contract));
 s+=`DECLARE @schema nvarchar(max)=${lit(JSON.stringify(schema))},@bytes varbinary(max),@hash binary(32),@schemaPk bigint,@definitionPk bigint;
 SET @bytes=CONVERT(varbinary(max),CONVERT(varchar(max),@schema COLLATE Latin1_General_100_BIN2_UTF8));SET @hash=HASHBYTES('SHA2_256',@bytes);
 IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@hash) INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@hash,@bytes,DATALENGTH(@bytes));
 DECLARE @definition nvarchar(max)=N'{"semantics":{"schema_digest":"'+LOWER(CONVERT(varchar(64),@hash,2))+N'"}}';
 SET @bytes=CONVERT(varbinary(max),CONVERT(varchar(max),@definition COLLATE Latin1_General_100_BIN2_UTF8));SET @hash=HASHBYTES('SHA2_256',@bytes);
 IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@hash) INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@hash,@bytes,DATALENGTH(@bytes));
 SELECT @definitionPk=content_object_pk FROM source.content_object WHERE content_digest=@hash;
 IF NOT EXISTS(SELECT 1 FROM model.capability WHERE capability_pk=2)
 BEGIN
  INSERT model.capability VALUES(2,1,N'resolve-equity-market-price-evidence-v2',1,NULL,NULL,NULL);
  INSERT model.estate_capability VALUES(34,2,820002,1);
  INSERT model.semantic_object_definition VALUES(3,@definitionPk);
  INSERT model.capability_root_scenario VALUES(820002,22);
  INSERT model.scenario VALUES(22,N'resolve-equity-market-price-evidence-v2');
  INSERT model.capability_scenario VALUES(820002,22,23);
  INSERT model.scenario_input VALUES(23,31);
  INSERT model.contract_version VALUES(31,3,NULL,NULL);
 END;
 UPDATE model.estate_capability SET capability_version_pk=820002 WHERE capability_pk=2;
 UPDATE model.capability_root_scenario SET capability_version_pk=820002 WHERE scenario_pk=22;
 UPDATE model.capability_scenario SET capability_version_pk=820002 WHERE scenario_pk=22;
 GO\n`;
 s+=read('fixture-outcomes.sql')+'\nGO\n';
 s+=read('regression-tests.sql')+'\nGO\n';
 s+=`CREATE TABLE #receipt_count(n int); INSERT #receipt_count SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'${m.repairId}';\nGO\n`;
 for(const f of m.executionOrder.filter(f=>/^0[1-4]-/.test(f)))s+=script(f)+'\nGO\n';
 s+=`IF (SELECT n FROM #receipt_count)<>(SELECT COUNT(*) FROM model.engineering_change WHERE evidence_ref=N'${m.repairId}') THROW 51000,N'REPLAY_DUPLICATED_EFFECTS',1;\nPRINT N'PASS exact packet replay adds no engineering effects';\n`;
 s+=`DECLARE @saved nvarchar(max),@before varbinary(32),@caught bit=0; SELECT @saved=definition_json FROM analysis.fixture_definitions WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nSET @before=HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1'))));\nUPDATE analysis.fixture_definitions SET definition_json=JSON_MODIFY(definition_json,'$.semantics.conflict',1) WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nBEGIN TRY EXEC sys.sp_executesql ${lit(script('03-activate-controller.sql'))}; END TRY BEGIN CATCH IF ERROR_MESSAGE()<>N'OUTCOME_REPAIR_PROFILE_REVISION_CONFLICT' THROW;SET @caught=1;END CATCH;\nIF @caught=0 OR @before<>HASHBYTES('SHA2_256',CONVERT(varbinary(max),OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')))) THROW 51000,N'CONFLICT_LOST_COMPLETED_WORK',1;\nUPDATE analysis.fixture_definitions SET definition_json=@saved WHERE object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE';\nPRINT N'PASS later activation conflict preserves completed earlier units';\n`;
}
fs.writeFileSync(target,'\uFEFF'+s);console.log('Prepared '+mode+' SQL; no database connection.');
