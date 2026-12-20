// The same installed failure and same replacement, from the first test to a full recheck.
// Both arms stop discovery at the FIRST finding. No pass is shortened. This measures local diagnostic and
// regression work on a known problem, excluding rule development, deployment and human time.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { KEPT, RULES, measureDocument, newestRules } from './gain.mjs';
import { beginLocal } from './attempt-log.mjs';

const read = file => JSON.parse(readFileSync(file,'utf8'));
const before = read(KEPT['installed-conversions']), after = read(KEPT['newest-rules']);
const findings = d => d['points-not-agreeing'].filter(p=>RULES.classes[p.class].finding);
const key = p => JSON.stringify([p.export,p.fixture,p.step]);
// This cohort was separately identified in the retrospective. Do not extrapolate it to unresolved cases.
const cohort = before.documents.filter(d=>findings(d).length && after.documents.some(n=>
  n.file === d.file && d.inputs === n.inputs && n.points === d.points && !findings(n).length));
assert.ok(cohort.length);
const start = new Date().toISOString();
const writer = await newestRules(cohort.map(d=>d.file));
const rows = [];
for (const [i,old] of cohort.entries()) {
  const file = old.file, expected = after.documents.find(d=>d.file===file);
  const selected = new Set(findings(old).map(key));
  const results = [];
  for (const order of (i%2 ? ['prior','ordinary'] : ['ordinary','prior'])) {
    const phase = async (first, revision) => {
      const finish = beginLocal('comparison',file,{original:old.original, revision});
      const t = performance.now();
      let row;
      try {
        // The original and the real node-page writing receive the same arguments on every point.
        const candidate = first ? undefined : writer.writingOf(file);
        row = await measureDocument(file,candidate,first && order==='prior' ? selected : undefined,first);
        assert.equal(row.original,old.original);
        assert.equal(row.digest,old.digest);
        if (first) {
          assert.deepEqual(findings(row),[findings(old)[0]]);
        } else {
          assert.equal(row.candidate,expected.candidate);
          assert.equal(row.inputs,old.inputs);
          assert.equal(row.points,old.points);
          assert.deepEqual(row['points-not-agreeing'],expected['points-not-agreeing']);
        }
      } catch (e) { finish('failed'); throw e; }
      const ms = Math.round((performance.now()-t)*1000)/1000;
      return { ...finish(first ? 'different' : 'checked',row), ms, revisionNumber:row.revision,
        findings:findings(row).length, otherDifferences:row['points-not-agreeing'].length-findings(row).length };
    };
    const diagnose = await phase(true,old.digest);
    const recheck = await phase(false,expected.candidate);
    results.push({order,diagnose,recheck});
    console.log(file,order,diagnose.points,diagnose.ms,recheck.points,recheck.ms);
  }
  rows.push({file, witness:key(findings(old)[0]), results});
}
const sum = (order,part) => rows.reduce((n,r)=>n+r.results.find(x=>x.order===order)[part].ms,0);
const totals = Object.fromEntries(['ordinary','prior'].map(order=>[order,{diagnose:sum(order,'diagnose'),recheck:sum(order,'recheck')}]));
console.log(totals);
const report = { scope:'Known conversion defects, first finding plus complete identical-input recheck. No parity or total engineering time claim.',
  start, end:new Date().toISOString(), base:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  implementation:'working tree', rules:before.rules, rows, totals };
if(process.argv.includes('--keep')) writeFileSync(new URL('../../docs/verification/gain/paired.json',import.meta.url),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
