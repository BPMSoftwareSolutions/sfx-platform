// The contract names the scenarios independently of the candidate. Each side
// imports its own graph, including dependencies that import the module back.
import { difference, screen } from './comparison.mjs';
import { interact } from './interactions.mjs';

export function casesFor(contract) {
  const cases = [];
  for (const id of contract.scenarios) cases.push({id:'scene/'+id, run:side=>scene(side,id)});
  for (const kind of contract.tabKinds) cases.push({id:'tab/'+kind, run:side=>interact(side,'tab',kind)});
  for (const id of contract.interactions) cases.push({id:'interaction/'+id, run:side=>interact(side,id)});
  for (const bounds of contract.bounds) cases.push({id:'time/'+bounds.id, run:side=>timeFilter(side,bounds)});
  for (const [id,name,value] of contract.selections)
    cases.push({id:'select/'+id, run:side=>side.app.selectCmd(name,value)});
  for (const test of contract.sequences)
    cases.push({id:'commands/'+test.id, run:side=>sequence(side,test)});
  return cases;
}

function scene({replay},id) {
  const journal = [];
  const result = replay.replay(id, event=>journal.push(structuredClone(event)));
  if (!result.beats.length || result.found.length) throw Error('Scene departed from its retained evidence');
  return {
    beats:result.beats.map(({b,S,before,after})=>({id:b.id,state:S,before:screen(before),after:screen(after)})),
    journal
  };
}

function timeFilter({app,replay,data},bounds) {
  const initial = app.initial(data,{zone:'local'},0);
  const state = app.step(initial,{form:{'from:t1':bounds.from,'to:t1':bounds.to}},data);
  const control = replay.targetIn(replay.screenOf(state),'apply-time');
  if (!control?.cmd) throw Error('Missing Apply command');
  if (control.disabled) {
    if (bounds.from || bounds.to) throw Error('Disabled Apply command');
    return {disabled:true,state};
  }
  const result = app.step(state,control.cmd,data);
  return {disabled:false,state:result,reads:app.readsOf(result,data),markup:screen(replay.screenOf(result))};
}

function sequence({app,data},test) {
  const {start,commands} = structuredClone(test);
  let state = app.initial(data,start,0);
  return commands.map(command=>{
    state = app.step(state,command,data);
    return structuredClone({state,command,reads:app.readsOf(state,data)});
  });
}

export async function loadSide(prefix) {
  const dir = '/'+prefix+'/circuit/run-analysis/';
  const replay = await import(dir+'replay.mjs');
  const app = await import(dir+'js/app.js');
  const {R:data} = await import(dir+'js/data.js');
  const {ticksOf} = await import(dir+'js/time.js');
  return {replay,app,data,now:ticksOf('2026-12-16T12:00:00Z')};
}

export function compareCase({id,run},original,candidate) {
  let left,right;
  try { left = run(original); }
  catch { return {id,unavailable:true,stage:'original'}; }
  try { right = run(candidate); }
  catch { return {id,difference:{path:'$',original:'returned',candidate:'threw'}}; }
  const result = {id,difference:difference(left,right)};
  if (id.startsWith('scene/')) {
    result.checkpoints = left.beats.length;
    result.observations = left.journal.length;
  }
  if (id.startsWith('time/') && !left.disabled && !right.disabled) {
    result.sameMarkup = left.markup === right.markup;
    result.sameReads = !difference(left.reads,right.reads);
  }
  return result;
}
