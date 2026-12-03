export function circuitParts(deck) {
  const parts = new Map(), links = new Map();
  const add = item => {
    if (item?.id && !parts.has(item.id)) parts.set(item.id, item);
  };
  for (const node of deck?.nodes ?? []) add(node);
  const connect = (a, b) => {
    if (!a || !b || a === b) return;
    for (const [from, to] of [[a,b],[b,a]]) {
      if (!links.has(from)) links.set(from, new Set());
      links.get(from).add(to);
    }
  };
  for (const edge of deck?.edges ?? []) connect(edge.from, edge.to);
  const details = new Map((deck?.navigation?.items ?? []).map(item => [item.id,item]));
  for (const link of deck?.navigation?.links ?? []) {
    if (link.targetKind !== 'detail') continue;
    connect(link.sourceId,link.targetId);
  }
  const pages = [];
  for (const slide of deck?.slides ?? []) {
    const bp = slide.blueprint;
    if (!['scenario-blueprint','scenario-linear'].includes(bp?.role)) continue;
    const ids = new Set();
    for (const glyph of [...(bp.glyphs ?? []), ...(bp.boundaryGlyphs ?? [])]) {
      add({ id: glyph.nodeId, kind: glyph.kind, label: glyph.label });
      if (parts.get(glyph.nodeId)?.kind === 'operation') ids.add(glyph.nodeId);
    }
    if (bp.role === 'scenario-blueprint') pages.push({ slide, ids: [...ids] });
    for (const port of bp.providerPorts ?? []) {
      connect(port.operationId, port.providerId);
      connect(port.operationId, port.portNodeId);
      connect(port.portNodeId, port.providerId);
    }
  }
  const groups = new Map();
  for (const part of parts.values()) {
    const kind = part.kind || 'component';
    if (!groups.has(kind)) groups.set(kind, []);
    groups.get(kind).push(part);
  }
  return { parts, groups, pages, details,
    related: id => [...(links.get(id) ?? [])].map(key => parts.get(key) ?? details.get(key)).filter(Boolean) };
}

// The catalogue filter: every word must appear, in any order, in the text the
// catalogue read returned for a capability (its identity, namespace and any
// title or description it carries). Hyphenated identities also match as words.
export function catalogueMatches(items, filter) {
  const terms = String(filter ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return items;
  return items.filter(item => {
    const text = Object.values(item ?? {}).filter(v => typeof v === 'string').join(' ').toLowerCase();
    const words = text + ' ' + text.replace(/[-_:./]+/g, ' ');
    return terms.every(term => words.includes(term));
  });
}

export function readTrail(params) {
  try {
    const trail = JSON.parse(params.get('trail'));
    if (Array.isArray(trail) && trail.every(step => Array.isArray(step) && step.length && step.every(s => typeof s === 'string'))) return trail;
  } catch {}
  return [];
}

// Keep proposals in the open document only. No projection field is a write instruction.
export function stage(changes, target, before, after, trail, label) {
  const key = JSON.stringify(target);
  if (JSON.stringify(before) === JSON.stringify(after)) changes.delete(key);
  else changes.set(key, { target, before, after, trail, label });
}

export function draftScope(state, deck, scenario) {
  const doc = state.document;
  return JSON.stringify([state.namespace,state.capability,doc?.capabilityVersionPk,doc?.estateModelPk,
    doc?.readingDefinitionSha256,deck?.snapshotDigest,scenario?.id ?? deck?.scenarioId,
    doc?.capabilityVersionPk == null ? state.serial : null]);
}

// Proposed structural edits are review notes. No command or binding is inferred.
export const operationActions = {
  rebind: ['Change provider','Proposed provider identity'],
  insert: ['Insert after','Proposed operation'],
  parallel: ['Run alongside','Proposed parallel operation'],
  remove: ['Remove operation','Reason for removal']
};

export function sectionsFor(ws, coordinate) {
  return [...ws.nodes.values()].filter(n => (n.coordinate ?? n.node.split('.')[0]) === coordinate);
}

// The design's light for one published scene part, from the platform's
// traversal state: what is under the run now, what waits on a call, then what
// each part did. Evidence decides every light; a declaration lights nothing.
const PHASE_LIGHTS = {
  completed: 'done', failed: 'failed', 'outcome-failure': 'failed', traversed: 'visited', observed: 'visited',
  'input-observed': 'input', 'input-context': 'context', 'variant-unmapped': 'defect', 'outcome-defect': 'defect',
  active: 'busy', admitted: 'busy'
};
export function lightOf(view, id) {
  if (!id || !view) return null;
  if (view.current?.has(id)) return 'current';
  if (view.busy?.has(id)) return 'busy';
  return PHASE_LIGHTS[view.phases?.get(id)?.phase] ?? (view.visited?.has(id) ? 'visited' : null);
}
