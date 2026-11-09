// Offline amendment of the retained, installed estate sources. No network or DB client.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const dir=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,dir),'utf8');
const put=(n,v)=>fs.writeFileSync(new URL(n,dir),typeof v==='string'?v:JSON.stringify(v,null,2)+'\n');
const hash=(s,e)=>crypto.createHash('sha256').update(s,e).digest('hex');
const lit=s=>`N'${s.replace(/'/g,"''")}'`;
const id='ov3-single-selection-20261109.1',cap='request-capability-from-objective-v3';
const base=JSON.parse(read('inputs/base-document.json')),doc=structuredClone(base);
assert.equal(hash(JSON.stringify(base)),'b8f3b868067f9e83bee6cdf7642601c0abe30dbf1de85021da681cbe0744f8a9');
const defs=JSON.parse(read('inputs/base-definitions.json'));
const effective=id=>defs.find(d=>d.object_kind==='PORT'&&d.declared_id===id).definition.semantics;
const oldPrepare=effective(cap+'-intent-compose').configuration.statement;
// Reuse the proven lexical candidate ordering. It orders; it neither selects a tool nor excludes one.
const lexical=oldPrepare.slice(oldPrepare.indexOf('SET NOCOUNT ON;'),oldPrepare.indexOf('DECLARE @tools nvarchar(max)='));
const prepare=`-- Deterministic catalogue preparation; the turn selector is the only inference entry.\n${lexical}
DECLARE @rank nvarchar(max)=(SELECT N'['+STRING_AGG(CONVERT(nvarchar(max),N'"'+STRING_ESCAPE(t.id,'json')+N'"'),N',') WITHIN GROUP(ORDER BY t.hits DESC,t.id)+N']'
 FROM (SELECT TOP(40) k.id,m.hits FROM @catalog k
 CROSS APPLY(SELECT COUNT(*) hits FROM @words w WHERE k.haystack LIKE N'%'+w.w+N'%') m
 WHERE m.hits>0 ORDER BY m.hits DESC,k.id) t);
DECLARE @out nvarchar(max)=@input;
IF JSON_QUERY(@out,'$.visibleCapabilities') IS NULL AND JSON_QUERY(@out,'$.payload.visibleCapabilities') IS NULL
 AND JSON_QUERY(@out,'$.rankedCapabilities') IS NULL AND @rank IS NOT NULL
 SET @out=JSON_MODIFY(@out,'$.rankedCapabilities',JSON_QUERY(@rank));
SET @out=JSON_MODIFY(JSON_MODIFY(@out,'$.route',N'LOOP'),'$.status',N'LOOP');
SELECT @out value;
`;
put('inputs/catalogue.sql',prepare);
const root=doc.scenarios.find(s=>s.root),turn=doc.scenarios.find(s=>s.scenarioId===cap+'-turn');
root.operations=[{operationId:cap+'.prepare-catalogue',kind:'invoke-port',portId:cap+'-prepare-catalogue'}];
root.portBindings=[{portId:cap+'-prepare-catalogue',platformCapabilityId:'sda-embodiment-plan-port.v1',configuration:{statement:prepare,resultColumn:'value',providerId:'sda-declared-read-graph-provider.v1'}}];
root.variants=[{variantId:'LOOP',classification:'success'}];
root.when='the estate orders existing candidates deterministically and carries the original request into the turn loop';
root.then='the unchanged objective and supplied context reach the single System One selector; preparation makes no inference call';
turn.operations=turn.operations.filter(o=>!['.retain-intent','.issue'].some(s=>o.operationId===cap+s));
turn.portBindings=turn.portBindings.filter(p=>p.portId!==cap+'-issue-port');
turn.when='System One selects the capability once, bounded argument variation supplies its input, and the selected capability executes directly';
turn.then='the actual outcome determines success; retain the result and original request, or continue unfinished work without repeating completed effects';
// Preserve unrelated scenario membership, existing providers, summary scenarios and history.
doc.routing=doc.routing.filter(r=>r.transitionId!=='route-'+cap+'-ROUTED');
doc.meaning.intent='Pursue the unchanged objective: one System One selection per needed action, bounded generative arguments, direct capability invocation and outcome-driven completion. Retain actual results and resume completed work.';
doc.meaning.outcome='objective-pursuit.v1 with the actual capability result, retained request and turns, and an answer or continuation. No repeated initial ranking, pre-dispatch artifact call or post-outcome confidence vote.';
// Effective selected port bindings take precedence over embedded historical bindings.
for(const s of doc.scenarios)for(let i=0;i<(s.portBindings||[]).length;i++){
 const p=s.portBindings[i];if(p.portId===cap+'-prepare-catalogue')continue;
 const d=defs.find(d=>d.object_kind==='PORT'&&d.declared_id===p.portId);
 if(d)s.portBindings[i]={portId:p.portId,platformCapabilityId:d.definition.semantics.platformCapabilityId,configuration:d.definition.semantics.configuration};
}
let feature=read('inputs/base-feature.feature');
const replaceOnce=(s,a,b)=>{assert.equal(s.split(a).length,2,`source span: ${a.slice(0,100)}`);return s.replace(a,b);};
feature=replaceOnce(feature,base.meaning.intent,doc.meaning.intent);
feature=replaceOnce(feature,base.meaning.outcome,doc.meaning.outcome);
for(const index of [0,1])for(const key of ['when','then'])feature=replaceOnce(feature,base.scenarios[index][key],doc.scenarios[index][key]);
feature=replaceOnce(feature,cap+'.intent-decide',cap+'.prepare-catalogue');
put('inputs/workflow.feature',feature);doc.feature.digest='sha256:'+hash(feature);
put('inputs/workflow.json',doc);
// DSL contribution for the four objective scenarios; two existing summary scenarios
// are composed unchanged from the retained authority document, as in the base packet.
let dsl=`capability ${cap}\nintent: ${doc.meaning.intent}\noutcome: ${doc.meaning.outcome}\n`;
for(const q of doc.inquiries||[])dsl+=`inquiry: ${typeof q==='string'?q:JSON.stringify(q)}\n`;
for(const c of doc.contracts.slice(0,2))dsl+=`${doc.scenarios.some(s=>s.inputContract===c.id)?'input':'output'} contract ${c.id} ${JSON.stringify(c.schema)}\n`;
for(const s of doc.scenarios.slice(0,4)){
 dsl+=`scenario ${s.scenarioId}${s.root?' root':''}${s.terminal?' terminal':''} input=${s.inputContract} output=${s.outcomeContract}\ngiven: ${s.given}\nwhen: ${s.when}\nthen: ${s.then}\n`;
 if(s.variants)dsl+='variants: '+s.variants.map(v=>v.variantId+':'+v.classification).join(', ')+'\n';
 for(const o of s.operations)dsl+=`operation ${o.operationId} kind ${o.kind} port ${o.portId}\n`;
 for(const p of s.portBindings||[])dsl+=`platform bind ${p.portId}\nplatform: ${p.platformCapabilityId}\nconfig: ${JSON.stringify(p.configuration)}\n`;
}
for(const r of doc.routing)if(r.topologyKind!=='recurrence')dsl+=`route ${r.fromScenario} ${r.variant} to ${r.toScenario}\n`;
dsl+=`recur ${cap}-turn while CONTINUE until STOP max 2147483647\n`;put('inputs/workflow.dsl',dsl);
const oldController=read('../remove-state-revalidation/inputs/controller.sql'),oldSelection=read('../outcome-contract/inputs/tool-selection.sql');
let controller=oldController.replace(/\r\n/g,'\n');
const start=controller.indexOf('  DECLARE @intentDoc nvarchar(max)='),end=controller.indexOf(" IF @step=N'turn-observe'",start);
assert.ok(start>0&&end>start);
controller=controller.slice(0,start)+`  -- The generic dispatch consumes the already prepared envelope directly.\n  SELECT @dout value; RETURN;\n END\n`+controller.slice(end);
// Once the child result is saved, that same record carries source identity even if finish is interrupted.
controller=replaceOnce(controller,'   IF @rootDoc IS NULL SET @rootDoc=@retainedIntent;',`   IF @rootDoc IS NULL SET @rootDoc=@retainedIntent;
   IF @rootDoc IS NULL SELECT TOP(1) @rootDoc=CONVERT(nvarchar(max),v) FROM @rows ORDER BY turn DESC;`);
controller=replaceOnce(controller,"  SET @opend=JSON_MODIFY(@opend,'$.control.observedAt'",`  SET @opend=JSON_MODIFY(@opend,'$.originalRequest',JSON_QUERY(analysis.objective_loop_state_get_v1(@pk+N'original')));
  SET @opend=JSON_MODIFY(@opend,'$.objective',analysis.objective_loop_state_get_v1(@pk+N'obj'));
  SET @opend=JSON_MODIFY(@opend,'$.principalId',analysis.objective_loop_state_get_v1(@pk+N'principal'));
  SET @opend=JSON_MODIFY(@opend,'$.originalStartedAt',analysis.objective_loop_state_get_v1(@pk+N'start'));
  SET @opend=JSON_MODIFY(@opend,'$.control.observedAt'`);
controller=controller.replace(/\n/g,'\r\n');
const selection=oldSelection.replace("N'objective-dispatch:'+@conv+N'#'","N'objective-pursuit:'+@conv+N'#'").replace('bounded arguments, retained intent and native effect.','bounded arguments and native effect; the actual result retains source identity.');
put('inputs/controller.sql',controller);put('inputs/tool-selection.sql',selection);
const modules=[['analysis.objective_agent_step_typed_v1','inputs/controller.sql',oldController,controller],['analysis.objective_tool_selection_v1','inputs/tool-selection.sql',oldSelection,selection]].map(([name,source,old,next])=>({name,source,priorDefinitionDigestUtf16le:hash(old,'utf16le'),definitionDigestUtf16le:hash(next,'utf16le'),sourceDigestUtf8:hash(next)}));
const candidate={repairId:id,baseCandidate:'ov3-typed-loop-20261108.1',requiresRepair:'ov3-remove-state-revalidation-20261109.1',priorWorkflowDigest:hash(JSON.stringify(base)),workflowDigest:hash(JSON.stringify(doc)),featureDigest:hash(feature),modules,runtimeChecksAdded:0,removedRootOperations:8,removedTurnOperations:2,performanceTarget:{admissionToVisibleReplySeconds:15,operator:'less-than',attainment:'NOT_ESTABLISHED'}};
put('candidate.json',candidate);
const content=[...modules.map(m=>({label:m.name,text:read(m.source),digest:m.sourceDigestUtf8})),{label:'workflow',text:JSON.stringify(doc),digest:candidate.workflowDigest},{label:'feature',text:feature,digest:candidate.featureDigest},{label:'dsl',text:dsl,digest:hash(dsl)}];
// Module source is built from exact installed text; large unchanged controller bodies are not embedded again.
const norm=name=>`CASE WHEN LEFT(OBJECT_DEFINITION(OBJECT_ID(N'${name}')),5)=N'ALTER' THEN STUFF(OBJECT_DEFINITION(OBJECT_ID(N'${name}')),1,5,N'CREATE') ELSE OBJECT_DEFINITION(OBJECT_ID(N'${name}')) END`;
const lfOld=oldController.replace(/\r\n/g,'\n'),removed=lfOld.slice(start,end).replace(/\n/g,'\r\n');
const changes=[[
 [removed,`  -- The generic dispatch consumes the already prepared envelope directly.\r\n  SELECT @dout value; RETURN;\r\n END\r\n`],
 ['   IF @rootDoc IS NULL SET @rootDoc=@retainedIntent;','   IF @rootDoc IS NULL SET @rootDoc=@retainedIntent;\r\n   IF @rootDoc IS NULL SELECT TOP(1) @rootDoc=CONVERT(nvarchar(max),v) FROM @rows ORDER BY turn DESC;'],
 ["  SET @opend=JSON_MODIFY(@opend,'$.control.observedAt'",controller.slice(controller.indexOf("  SET @opend=JSON_MODIFY(@opend,'$.originalRequest'"),controller.indexOf(",CONVERT(nvarchar(40),SYSUTCDATETIME(),127));",controller.indexOf("  SET @opend=JSON_MODIFY(@opend,'$.originalRequest'")))]] ,[
 ["N'objective-dispatch:'+@conv+N'#'","N'objective-pursuit:'+@conv+N'#'"],['bounded arguments, retained intent and native effect.','bounded arguments and native effect; the actual result retains source identity.']]];
for(let i=0;i<modules.length;i++){let x=i===0?oldController:oldSelection;for(const [a,b]of changes[i])x=replaceOnce(x,a,b);assert.equal(x,read(modules[i].source));}
let retain=`-- Run in sidefx. Retains reviewed sources only; current execution stays selected.\nSET NOCOUNT ON; SET XACT_ABORT ON;\nDECLARE @source nvarchar(max),@bytes varbinary(max);\n`;
for(let i=0;i<modules.length;i++){
 const m=modules[i];retain+=`IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=0x${m.sourceDigestUtf8})\nBEGIN\n SET @source=${norm(m.name)};\n IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))<>0x${m.priorDefinitionDigestUtf16le} OR @source IS NULL THROW 51000,N'SINGLE_SELECTION_BASE_SOURCE_DIFFERS',1;\n`;
 for(const [a,b]of changes[i])retain+=` SET @source=REPLACE(@source,${lit(a)},${lit(b)});\n`;
 retain+=` SET @bytes=CONVERT(varbinary(max),CONVERT(varchar(max),@source COLLATE Latin1_General_100_BIN2_UTF8));\n INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(0x${m.sourceDigestUtf8},@bytes,DATALENGTH(@bytes));\nEND;\n`;
}
for(const c of content.slice(2)){retain+=`-- ${c.label}\nIF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=0x${c.digest})\nBEGIN\n SET @source=CONVERT(nvarchar(max),N'')`;
 for(let i=0;i<c.text.length;i+=3000)retain+='\n  +'+lit(c.text.slice(i,i+3000));
 retain+=`;\n SET @bytes=CONVERT(varbinary(max),CONVERT(varchar(max),@source COLLATE Latin1_General_100_BIN2_UTF8));\n INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(0x${c.digest},@bytes,DATALENGTH(@bytes));\nEND;\n`;
}
retain+="SELECT N'SOURCES_RETAINED' status,N'02-activate.sql' next_script;\n";put('01-retain-sources.sql',retain);
// Activation template keeps the bounded module/graph change atomic; the prior retained unit is not rolled back.
let activate=read('inputs/activate.template.sql').replaceAll('{{ID}}',id).replaceAll('{{BASE}}',candidate.priorWorkflowDigest).replaceAll('{{WORKFLOW}}',candidate.workflowDigest).replaceAll('{{FEATURE}}',candidate.featureDigest);
let moduleSql='';
for(const m of modules)moduleSql+=` SET @source=${norm(m.name)};\n IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))=0x${m.definitionDigestUtf16le} SET @source=NULL;\n ELSE\n BEGIN\n  IF @source IS NULL OR HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))<>0x${m.priorDefinitionDigestUtf16le} THROW 51000,N'SINGLE_SELECTION_MODULE_REVISION_DIFFERS',1;\n  SET @source=NULL;\n  SELECT @source=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0x${m.sourceDigestUtf8};\n  IF @source IS NULL THROW 51000,N'SINGLE_SELECTION_RUN_01_FIRST',1;\n  SET @source=STUFF(@source,1,6,N'ALTER'); EXEC sys.sp_executesql @source;\n END;\n`;
const profileModules=modules.map((m,i)=>`   DECLARE @moduleIndex${i} nvarchar(12)=(SELECT TOP(1) [key] FROM OPENJSON(@body,'$.modules') WHERE JSON_VALUE(value,'$.name')=N'${m.name}');
   IF @moduleIndex${i} IS NOT NULL
   BEGIN
    DECLARE @modulePath${i} nvarchar(100)=N'$.modules['+@moduleIndex${i}+N'].sourceDigestUtf8';
    SET @body=JSON_MODIFY(@body,@modulePath${i},N'sha256:${m.sourceDigestUtf8}');
    SET @modulePath${i}=N'$.modules['+@moduleIndex${i}+N'].definitionDigestUtf16le';
    SET @body=JSON_MODIFY(@body,@modulePath${i},N'sha256:${m.definitionDigestUtf16le}');
   END;`).join('\n');
activate=activate.replace('{{MODULES}}',moduleSql).replace('{{PROFILE_MODULES}}',profileModules);put('02-activate.sql',activate);
let readback=read('inputs/readback.template.sql').replaceAll('{{WORKFLOW}}',candidate.workflowDigest).replaceAll('{{FEATURE}}',candidate.featureDigest);
readback=readback.replace('{{MODULES}}',modules.map(m=>`SELECT N'${m.name}' module,CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),${norm(m.name)}))=0x${m.definitionDigestUtf16le} THEN N'MATCH' ELSE N'DIFFERS' END source_status;`).join('\n'));
put('03-readback.sql',readback);
const files=['01-retain-sources.sql','02-activate.sql','03-readback.sql'].map(file=>{const b=fs.readFileSync(new URL(file,dir));return {file,bytes:b.length,sha256:hash(b)};});
put('manifest.json',{format:'single-selection-repair.v1',repairId:id,baseCandidate:candidate.baseCandidate,requiresRepair:candidate.requiresRepair,candidateDigest:'sha256:'+hash(JSON.stringify(candidate)),executionOrder:files.map(f=>f.file),files,modules,content:content.map(({label,digest})=>({label,digest})),pendingContinuation:{sourceRunId:'036ff7e4-b3f0-0745-6d72-3e992b40c243',conversationId:'be78cfa1-b4cb-4884-a6e9-be68d85a443e',resumeInputDigest:'sha256:'+hash(read('resume-input.json'))}});
console.log(JSON.stringify({files,candidateDigest:'sha256:'+hash(JSON.stringify(candidate)),removedOperations:10,addedRuntimeChecks:0}));
