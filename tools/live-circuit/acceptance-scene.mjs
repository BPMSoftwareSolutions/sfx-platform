import assert from 'node:assert/strict';

// Linear is preferred only when the reader supplies that projection. The
// runtime hides the view switch and uses Paged for a paged-only declaration.
export async function verifyDefaultSceneView(page, scene) {
  const linear = scene.slides.some(slide => slide.blueprint?.role === 'scenario-linear');
  assert.equal(await page.locator('#view-linear').getAttribute('aria-pressed'), String(linear), 'Default view must match the declared projections');
  assert.equal(await page.locator('#view-paged').getAttribute('aria-pressed'), String(!linear));
  assert.equal(await page.locator('#view-controls').isVisible(), linear, 'View switch requires a declared Linear projection');
  return linear ? 'linear' : 'paged';
}

export function visibleOutcomeIds(scene, variants) {
  assert(Array.isArray(variants) && variants.length && variants.every(value => typeof value === 'string' && value.length), 'Expected visible outcomes required');
  return variants.map(variant => {
    const id = `variant:${scene.scenarioId}:${variant}`;
    assert(scene.nodes.some(node => node.kind === 'variant' && node.id === id), `Visible outcome is undeclared: ${id}`);
    return id;
  });
}
