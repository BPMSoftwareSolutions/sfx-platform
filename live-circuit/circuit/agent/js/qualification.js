// The browser and desktop use the profile compiled into the same document
// as the SEJ expression grammar. The reader never supplies its own policy.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { contractOf } from '../../kernel/js/contract.js';

const hash = value => sha256(canonical(value));
let pending;
export function activeContract() {
  const url = new URL(globalThis.document ? '/circuit/.sej.schema.json' : '../../../../.sej.schema.json', import.meta.url);
  pending ??= import(url.href,{with:{type:'json'}}).then(m=>contractOf(m.default))
    .catch(error=>{pending=undefined; throw error;});
  return pending;
}

export function checkDecision(contract,decision,revision,authority) {
  const profile=contract.conversion;
  if (!profile || revision!==profile.revision || authority?.id!==profile.authority ||
      authority.revision!==revision || !/^sha256:[a-f0-9]{64}$/.test(authority.canonical) ||
      contract(decision,'decision').length || decision.digest!==hash(profile)) throw Error('CONVERSION_PROFILE');
  const finding=decision.finding;
  const rule=finding && profile.rules.find(r=>r.id===finding.rule);
  if (finding && (!rule || rule.node && rule.node!==finding.node)) throw Error('CONVERSION_RULE');
  return rule;
}

export function checkRepair(contract,m) {
  const {rule,source,children,finding}=m;
  if (contract({rule,source,children,operation:finding.operation},'repair').length ||
      finding.guard!==rule.guard || finding.phase!==rule.phase || finding.receiver!==rule.receiver)
    throw Error('MOUNT_CONTRACT');
}

export function checkLearning(contract,d,circuits,fixtures) {
  const {classification,minimumFixturesPerCircuit}=contract.conversion.learning;
  const record={revision:d.revision,digest:d.decision.digest,run:d.run,circuits,fixtures,classification};
  if (contract(record,'learning').length || fixtures<circuits*minimumFixturesPerCircuit) throw Error('CONVERSION_LEARNING');
  return record;
}

export const evidenceOf = d => hash([d.file,d.path,d.digest,d.run,d.authority,d.decision,d.order,d.sources,d.trace,d.holes,d.unresolved]);
