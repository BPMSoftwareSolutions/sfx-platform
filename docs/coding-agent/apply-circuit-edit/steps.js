// apply-circuit-edit's own step, as code the linked reader reads into SEJ by rule (tools/frontend-kernel/page/lowered-steps.mjs).
//
// decide: the engineer's decision on a change, as the edit applier answers it from the four documents its row hands it. The decision is
// held to the request, the change and its verification, each by digest. A discarded draft is UNCHANGED on the revision it started from; an
// accepted one is REFUSED where the reader refused it (its code and words), UNCHANGED where it reads back unchanged, REFUSED where its
// verification names another revision (both digests, cut by the short-digests leaf: a change read again on the new revision is another
// change, so the verification's change is held to the decision's only on the same revision) and where it failed (the fixture and the pointer where
// the two first differ). What it can't answer from those documents it refuses by value, naming what's missing: a verification the decision
// names but no row hands, and the new working revision an applied change makes, which is worked out from the files the project keeps and
// which none of the four documents names a project to read from.
//
// The result names no documents and counts nothing it handled: where cloud storage keeps each document names the project, and the counts are
// read from the edit's own record, neither of which these four documents carry.
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';

export function decide(short, request, change, verification, decision) {
  const verified = verification ?? null;
  const held = decision.revision === request.revision && decision.circuit === request.circuit && decision.pointer === request.pointer
    && change.revision === request.revision && change.pointer === request.pointer && change.profile === request.profile && decision.change === sha256(canonical(change))
    && (verified === null || (decision.verification ?? null) === sha256(canonical(verified)));
  if (!held) {
    return { code: 'DECISION_STALE', message: 'The decision doesn’t hold to the request, the change and its verification it names, each by digest.' };
  }
  const base = { contractId: 'circuit-language-edit-result.v1', was: request.revision, circuit: request.circuit, pointer: change.pointer, profile: request.profile,
    change: decision.change };
  const named = (decision.verification ?? null) === null ? base : { ...base, verification: decision.verification };
  if (decision.decision === 'discard') {
    return { ...named, status: 'UNCHANGED', revision: request.revision };
  }
  if (change.status === 'refused') {
    return { ...named, status: 'REFUSED', revision: request.revision, refused: { check: change.refused.code, says: change.refused.says, pointer: change.pointer } };
  }
  if (change.status === 'unchanged') {
    return { ...named, status: 'UNCHANGED', revision: request.revision };
  }
  if (verified === null) {
    return { code: 'VERIFICATION_UNREAD', message: 'The decision names a verification no document handed here holds, and no project is named to read it from by its digest.' };
  }
  if (verified.revision !== request.revision) {
    return { ...named, status: 'REFUSED', revision: request.revision, refused: { check: 'stale', says: ['Verified on ', short.verified, ', and the revision is now ', short.current, '.'].join(''),
      revisions: { verified: verified.revision, current: request.revision } } };
  }
  if (verified.change !== decision.change) {
    return { code: 'DECISION_STALE', message: 'The verification the decision names verified another change than the one it decides.' };
  }
  if (verified.holds !== true) {
    const fx = verified.fixtures.find((x) => x.holds !== true) ?? null;
    const off = verified.compared.find((x) => x.agree !== true) ?? null;
    const says = fx !== null && off !== null ? [fx.label, ' failed, and the two disagree at ', off.first.pointer, '.'].join('')
      : fx !== null ? [fx.label, ' failed.'].join('') : ['The two disagree at ', off.first.pointer, ' on ', off.fixture, '.'].join('');
    return { ...named, status: 'REFUSED', revision: request.revision, refused: { check: fx !== null ? 'fixture' : 'disagree', says,
      fixture: fx !== null ? fx.label : off.fixture, pointer: off !== null ? off.first.pointer : change.pointer } };
  }
  return { code: 'REVISION_UNREAD', message: 'An applied change makes its revision from the files the project keeps, and no project is named to read them from.' };
}
