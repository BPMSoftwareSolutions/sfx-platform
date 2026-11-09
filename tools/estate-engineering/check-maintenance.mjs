// Offline artifact/contract consistency only. No API, database, admission or acceptance effects.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
export const repo=path.resolve(here,'../..');
const read=p=>JSON.parse(fs.readFileSync(path.join(repo,p),'utf8').replace(/^\uFEFF/,''));
const requireThat=(ok,message)=>{if(!ok)throw new Error(message);};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
export const readContract=()=>read('docs/sla/authoring-workloads.v1.json');

export function checkMaintenance(contract=readContract()){
 const objectives=new Set(read('docs/sla/authoring-objectives.v1.json').correctnessRequirements.map(o=>o.id));
 const profile=read('docs/sla/authoring-completeness-profile.v1.json');
 const foundation=contract.foundation;
 requireThat(foundation?.contract==='objective-routing-taxonomy.md'&&foundation.inheritedInvariants?.length&&foundation.variationDimensions?.length,'Engineering workloads lack the governing invariant/variation foundation');
 const taxonomy=fs.readFileSync(path.join(repo,'docs/sla',foundation.contract),'utf8');
 const taxonomyIds=new Set([...taxonomy.matchAll(/^\| ((?:OI|OV|OR)-\d{2})\b/gm)].map(m=>m[1]));
 for(const id of [...foundation.inheritedInvariants,...foundation.variationDimensions,...foundation.engineeringRouteFamilies])
  requireThat(taxonomyIds.has(id),'Unresolved foundational taxonomy identity: '+id);
 const packets=new Map(),ids=new Set();
 for(const id of contract.requirements.parentObjectives)requireThat(objectives.has(id),'Unknown parent objective: '+id);
 for(const p of contract.packets){
  requireThat(!packets.has(p.id),'Duplicate packet: '+p.id);
  const manifest=read(p.directory+'/'+p.manifest);
  requireThat((manifest.candidateId||manifest.repairId)===p.id,'Packet identity mismatch: '+p.id);
  const workloads=contract.workloads.filter(w=>w.packetId===p.id);
  requireThat(JSON.stringify(workloads.map(w=>w.script))===JSON.stringify(manifest.executionOrder),'Workload coverage/order mismatch: '+p.id);
  requireThat(new Set(workloads.map(w=>w.script)).size===workloads.length,'Duplicate script contract: '+p.id);
  for(const [i,w]of workloads.entries()){
   requireThat(!ids.has(w.id),'Duplicate workload identity: '+w.id);ids.add(w.id);
   requireThat(w.sequence===i&&w.inputs.length&&w.outputs.length&&w.permittedEffect&&w.unchangedReplay&&w.conflict,'Incomplete workload contract: '+w.id);
   requireThat(w.inferenceCalls===0,'Unaccounted inference in deterministic delivery: '+w.id);
   requireThat(w.performance.status==='proposed-not-active'&&w.performance.attainment==='UNEVALUATED','Unqualified workload performance claim: '+w.id);
   const f=manifest.files.find(f=>f.file===w.script),bytes=fs.readFileSync(path.join(repo,p.directory,w.script));
   requireThat(f&&hash(bytes)===f.sha256&&bytes.length===f.bytes,'Delivered SQL bytes changed: '+w.script);
  }
  const declared=new Set([...manifest.executionOrder,...(p.qualificationScripts||[])]);
  const actual=fs.readdirSync(path.join(repo,p.directory)).filter(f=>f.endsWith('.sql'));
  requireThat(actual.every(f=>declared.has(f))&&[...declared].every(f=>actual.includes(f)),'Unclassified or missing SQL artifact: '+p.id);
  requireThat(fs.existsSync(path.join(repo,p.directory,p.tests))&&fs.existsSync(path.join(repo,p.directory,p.qualification)),'Missing tests or qualification record: '+p.id);
  packets.set(p.id,{packet:p,manifest});
 }
 requireThat(contract.workloads.every(w=>packets.has(w.packetId)),'Workload references an unregistered packet');
 for(const d of fs.readdirSync(here,{withFileTypes:true}).filter(d=>d.isDirectory())){
  if(fs.readdirSync(path.join(here,d.name)).some(f=>f.endsWith('.sql')))
   requireThat(contract.packets.some(p=>path.resolve(repo,p.directory)===path.join(here,d.name)),'Unregistered engineering packet: '+d.name);
 }
 const requirements=new Set();
 for(const r of contract.runtimeRequirements){
  requireThat(!requirements.has(r.id)&&r.when&&r.predicate&&r.indicators.length,'Incomplete/duplicate runtime requirement: '+r.id);
  requirements.add(r.id);
  for(const id of r.objectives)requireThat(objectives.has(id),'Unknown runtime objective: '+id);
 }
 const completeness=profile.checks.flatMap(c=>c.requirementIds||[]);
 requireThat(JSON.stringify([...new Set(completeness)].sort())===JSON.stringify([...requirements].sort()),'Runtime workload requirements disconnected from completeness profile');
 for(const r of contract.repairs){
  const entry=packets.get(r.id),parent=packets.get(r.parentDeliveryId);
  requireThat(entry&&parent&&entry.packet.repairs===r.parentDeliveryId&&entry.manifest.baseCandidate===r.parentDeliveryId,'Repair detached from original delivery: '+r.id);
  const chain=contract.deliveryChains?.find(c=>c.deliveryId===r.parentDeliveryId);
  requireThat(chain&&chain.packetOrder.every(id=>packets.has(id))&&new Set(chain.packetOrder).size===chain.packetOrder.length&&chain.packetOrder[0]===r.parentDeliveryId&&chain.packetOrder.indexOf(r.id)>0,'Maintained delivery omits its forward repair: '+r.id);
  requireThat(r.affectedWorkloads.length&&r.affectedWorkloads.every(id=>contract.workloads.some(w=>w.id===id&&w.packetId===r.parentDeliveryId)),'Repair lacks original affected workloads: '+r.id);
  requireThat(r.requirementIds.every(id=>requirements.has(id))&&r.objectiveIds.every(id=>objectives.has(id)),'Repair has unresolved requirement/objective: '+r.id);
  const observation=r.observedFailure||r.observedGap||r.observedDefect;
  requireThat(observation,'Repair lacks retained finding: '+r.id);
  const failure=read(observation.report),input=read(r.continuationInput),qualification=read(r.localQualification);
  requireThat(failure.runId===observation.runId,'Observation provenance mismatch: '+r.id);
  if(r.observedFailure){
   requireThat(failure.runState.state==='failed'&&observation.eventId.startsWith('urn:sfx-api:run-event:'+failure.runId+':'),'Failure provenance mismatch: '+r.id);
   requireThat(failure.claims.some(c=>c.evidence.includes(observation.eventId)),'Failure event not present in retained claims: '+r.id);
  }else if(r.observedDefect){
   requireThat(failure.runState?.state===observation.runState&&failure.outcome===observation.outcome&&failure.runState.runId===failure.runId,'Defect run/outcome provenance mismatch: '+r.id);
   requireThat(observation.defectIds.length&&observation.defectIds.every(id=>failure.defects.some(d=>d.id===id&&d.evidence.length)),'Defect evidence missing: '+r.id);
   for(const e of failure.evidence)requireThat(hash(fs.readFileSync(path.join(repo,e.file)))===e.sha256,'Defect evidence bytes changed: '+r.id);
  }else{
   requireThat(observation.terminalOutcomeClaimed===false&&failure.claims?.[observation.claimKey]===observation.claimValue,'Gap observation changed or invented terminal outcome: '+r.id);
  }
  requireThat(input.resumeFromRunId===failure.runId&&input.conversationId===observation.conversationId&&input.conversationId===(failure.conversationId||failure.selection.context.conversationId),'Continuation lost original identity: '+r.id);
  requireThat('sha256:'+hash(fs.readFileSync(path.join(repo,r.continuationInput)))===entry.manifest.pendingContinuation.resumeInputDigest,'Continuation bytes changed: '+r.id);
  requireThat(qualification.candidateDigest===entry.manifest.candidateDigest&&qualification.repairId===r.id,'Qualification revision mismatch: '+r.id);
  const transcript=fs.readFileSync(path.join(repo,entry.packet.directory,qualification.evidence.file));
  requireThat(hash(transcript)===qualification.evidence.sha256,'Qualification transcript changed: '+r.id);
  requireThat(r.closure.localTestsSufficient===false&&r.closure.requiredProof.length&&r.measurement.originalFailureRetained===true&&r.measurement.repairsCreateNewDenominatorUnits===false,'Repair weakens completeness or resets SLO history: '+r.id);
  if(r.status!=='OPEN')requireThat(r.status==='CLOSED'&&r.closure.installationEvidence&&r.closure.resumedExecutionEvidence&&r.closure.estateAssessment,'Repair closure lacks estate acceptance and operational evidence: '+r.id);
 }
 return {status:'LOCAL_MAINTENANCE_CONSISTENT',packets:packets.size,workloads:ids.size,runtimeRequirements:requirements.size,openRepairs:contract.repairs.filter(r=>r.status==='OPEN').map(r=>r.id),scope:'Local contract/artifact validation; no estate admission, operational acceptance or SLO attainment.'};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{console.log(JSON.stringify(checkMaintenance(),null,2));}
 catch(error){console.error(error.message);process.exitCode=1;}
}
