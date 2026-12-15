// A rule is selected only from the catalogue's projection of the SEJ schema.
// Never copy an identifier, property value or piece of source into a rule id.
let rejected;
function decision(binding, gaps) {
  const profile = binding?.conversion;
  if (!profile) return {};
  let finding = null;
  if (gaps.length) {
    const x = request.cyclic ? {type:'ImportCycle'} : rejected;
    const node = x?.type ?? gaps[0].node;
    const operation = x?.generator ? 'generator' : x?.name ?? x?.property?.name ?? x?.left?.property?.name;
    const rule = profile.rules.find(r => (!r.node || r.node === node) && (!r.operation || r.operation === operation));
    const line = x?.loc?.start.line ?? (request.cyclic ? null : gaps[0].line);
    finding = {rule:rule.id,node,...(line ? {line} : {})};
  }
  return {decision:{revision:n,digest:profile.digest,finding}};
}
