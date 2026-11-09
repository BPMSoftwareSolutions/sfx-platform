import test from 'node:test';
import assert from 'node:assert/strict';
import {readContract,checkMaintenance} from './check-maintenance.mjs';

test('all maintained packets and delivery units are covered',()=>{
 const result=checkMaintenance();
 assert.equal(result.packets,8);assert.equal(result.workloads,52);assert.equal(result.runtimeRequirements,13);
 assert.deepEqual(result.openRepairs,['ov3-session-state-20261108.1','ov3-structured-objective-20261108.1','ov3-entry-recovery-20261108.1','ov3-two-turn-route-20261108.1','ov3-outcome-contract-20261109.1','ov3-remove-state-revalidation-20261109.1','ov3-single-selection-20261109.1']);
});
test('an omitted repair workload fails maintenance validation',()=>{
 const c=readContract();c.workloads=c.workloads.filter(w=>w.id!=='AUT-WORK-STATE-02b');
 assert.throws(()=>checkMaintenance(c),/Workload coverage\/order mismatch/);
});
test('a detached repair cannot lose the original delivery obligation',()=>{
 const c=readContract();c.repairs[0].parentDeliveryId='another-delivery';
 assert.throws(()=>checkMaintenance(c),/Repair detached/);
});
test('the maintained delivery cannot silently revert to its unrepaired base packet',()=>{
 const c=readContract();c.deliveryChains[0].packetOrder.pop();
 assert.throws(()=>checkMaintenance(c),/Maintained delivery omits its forward repair/);
});
test('changing conversation identity cannot masquerade as the same continuation',()=>{
 const c=readContract();c.repairs[0].observedFailure.conversationId='another-conversation';
 assert.throws(()=>checkMaintenance(c),/Continuation lost original identity/);
});
test('local tests cannot close the original operational obligation',()=>{
 const c=readContract();c.repairs[0].status='CLOSED';
 assert.throws(()=>checkMaintenance(c),/closure lacks estate acceptance and operational evidence/);
});
test('repair cannot erase the failed SLO observation or create a good denominator unit',()=>{
 const c=readContract();c.repairs[0].measurement.repairsCreateNewDenominatorUnits=true;
 assert.throws(()=>checkMaintenance(c),/resets SLO history/);
});
test('a partial structured-objective observation cannot be relabelled a terminal failure',()=>{
 const c=readContract();c.repairs[1].observedGap.terminalOutcomeClaimed=true;
 assert.throws(()=>checkMaintenance(c),/invented terminal outcome/);
});

test('an unsuccessful objective cannot be relabelled as a failed host run',()=>{
 const c=readContract();c.repairs[2].observedDefect.runState='failed';
 assert.throws(()=>checkMaintenance(c),/Defect run\/outcome provenance mismatch/);
});

test('engineering workload definitions cannot lose their invariant and variation foundation',()=>{
 const c=readContract();delete c.foundation;
 assert.throws(()=>checkMaintenance(c),/lack the governing invariant\/variation foundation/);
});
