import { verdict, difference } from './comparison.mjs';
import { identity, coverage, contract } from './subject.mjs';
import { loadSide, casesFor, compareCase } from './suite.mjs';

const log = document.querySelector('pre');
const line = text => { log.textContent += text+'\n'; };
const show = row => row.unavailable ? 'INCOMPLETE' : row.difference ? 'DIFFERENT' : 'matched';
async function verify() {
  line(identity.file+'  /  reader '+identity.reader+'  /  '+(identity.run ?? 'local proposal'));
  line('Source '+identity.source+'\nSEJ '+identity.writing+'\n');
  const original = await loadSide('original');
  const candidate = await loadSide('candidate');
  if (original.app === candidate.app || original.replay === candidate.replay || !coverage.report().called)
    throw Error('No independent comparison');
  const exportsOf = side => Object.entries(side.app).map(([key,value])=>
    [key,typeof value === 'function' ? 'function' : [typeof value,value]]);
  const observations = [{id:'exports',difference:difference(exportsOf(original),exportsOf(candidate))}];
  const cases = casesFor(contract);
  const required = ['exports',...cases.map(c=>c.id)];
  for (const test of cases) {
    await new Promise(resolve=>setTimeout(resolve,0));
    let row;
    try { row = compareCase(test,original,candidate); }
    catch { row = {id:test.id,unavailable:true}; }
    observations.push(row);
    const diff = row.difference;
    const note = diff ? '  '+diff.path+'  '+diff.original+' → '+diff.candidate :
      row.checkpoints ? '  '+row.checkpoints+' checkpoints, '+row.observations+' ordered observations' : '';
    line(show(row).padEnd(12)+row.id+note);
  }
  const report = coverage.report();
  if (cases.length === 0) throw Error('No cases');
  const status = verdict(required,observations,report);
  const changed = observations.filter(o=>o.difference).length;
  const unavailable = observations.filter(o=>o.unavailable).length;
  line('\n'+status+'  /  '+changed+' differences  /  '+unavailable+' unavailable');
  line(report.called+'/'+report.ports+' circuits, '+report.visited+'/'+report.steps+' steps, '+
    report.both+'/'+report.guards+' guards both ways, '+report.outcomes.length+' uncovered outcomes');
  line('This comparison grants no installation approval.');
  const details = document.querySelector('details pre');
  details.textContent = JSON.stringify({identity,observations,coverage:report},null,2);
  return status;
}
const status = await verify().catch(()=>{line('INCOMPLETE — comparison could not be completed.');return 'INCOMPLETE';});
document.title = status+' · SEJ comparison';
await fetch('/finish/'+status,{method:'POST'});
