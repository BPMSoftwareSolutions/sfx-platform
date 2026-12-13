import assert from 'node:assert/strict';

export function visibleOutcomeIds(scene, variants) {
  assert(Array.isArray(variants) && variants.length && variants.every(value => typeof value === 'string' && value.length), 'Expected visible outcomes required');
  return variants.map(variant => {
    const id = `variant:${scene.scenarioId}:${variant}`;
    assert(scene.nodes.some(node => node.kind === 'variant' && node.id === id), `Visible outcome is undeclared: ${id}`);
    return id;
  });
}
