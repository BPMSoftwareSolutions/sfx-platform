// The first-call obligations the build plan proves live (delivery/10-firstcall-*), met by the components.
import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleCandidate, composeContracts, composeDraft, composeFeature, composeMechanic, composeProof, composeScaffold} from '../index.mjs';
import {valueOf} from '../sql-json.mjs';
import {acceptingCompiler, estateCopy, read} from './fixtures.mjs';

const ports = {estate: estateCopy(), compiler: acceptingCompiler};
const components = {
  'compose-capability-feature': input => composeFeature(input),
  'compose-capability-contracts': input => composeContracts(input),
  'compose-capability-mechanic': input => composeMechanic(input),
  'compose-capability-proof': input => composeProof(input),
  'compose-capability-candidate': input => assembleCandidate(input, ports),
  'compose-capability-scaffold': input => composeScaffold(input, ports),
  'compose-capability-draft': input => composeDraft(input, ports),
};

for (const expectation of read('delivery/10-firstcall-expectations.json')) {
  const component = components[expectation.capabilityId];
  test(`${expectation.capabilityId}: first call ${expectation.expectPath} = ${expectation.expectEquals}`, {todo: component ? false : 'needs the component'}, async () => {
    if (!component) return;
    const outcome = await component(read('delivery/' + expectation.input));
    assert.equal(valueOf(outcome, expectation.expectPath), String(expectation.expectEquals));
  });
}
