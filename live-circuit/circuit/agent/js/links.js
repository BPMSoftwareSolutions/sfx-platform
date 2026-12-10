// @ts-check
// Only the conversation address can be handed back. Never follow a URL supplied by an output.
/** @param {string | null} back @param {any} nav */
export function conversationSteps(back, nav) {
  const place = nav.places.find((/** @type {any} */ p) => p.id === 'agent');
  if (!place || !back || !/^\/circuit\/agent\?conversation=[A-Za-z0-9-]{1,80}$/.test(back)) return [];
  return [{ href: back, label: place.label, glyph: place.glyph }];
}

/** @param {any} fact @param {string} run @param {string} back */
export function destination(fact, run, back) {
  const q = new URLSearchParams({ run, back });
  if (fact.claim) {
    if (fact.run) q.set('run', fact.run);
    q.set('claim', fact.claim);
    return `/circuit/run-analysis?${q}`;
  }
  q.set('open', fact.capability);
  if (fact.part) q.set('sel', fact.part);
  return `/circuit/maintenance?${q}`;
}
