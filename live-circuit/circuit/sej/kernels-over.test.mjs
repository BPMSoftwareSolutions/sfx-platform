// @ts-check
// The kernels a provider stands under (sej/js/kernels.js, the shared plan's decision 11 and Prove's bind-database): the one its profile or the
// run names, or, where its profile names several kernels (a provider bound under each, build.js buildKernels), every one of them, the first
// resolving it. The chip draws each as a part of its own, wired up from the provider, and the one-kernel check holds that drawing.
import test from 'node:test';
import assert from 'node:assert/strict';
import source from '../api-catalogue/data/sej/compare-kernel-evidence.json' with { type: 'json' };
import { circuitDocOfSej } from './js/from-sej.js';
import { KERNELS, kernelOfProvider, kernelsOfProvider } from './js/kernels.js';
import { projectChip, kernelsHeld } from '../console-layout.js';

const provider = /** @type {string} */ (source.steps.find((s) => s.provider)?.provider);
const every = ['node', 'java', 'csharp', 'python'];
const several = { kernels: KERNELS.kernels, profiles: { ...KERNELS.profiles, [provider]: { kernel: every[0], kernels: every } } };

test('rule: a provider whose profile names several kernels stands under each, the first resolving it; any other under exactly one', () => {
  assert.deepEqual(kernelsOfProvider(several, provider, null).map((r) => r.kernel), every);
  assert.equal(kernelOfProvider(several, provider, null)?.kernel, 'node', 'the first resolves it');
  assert.deepEqual(kernelsOfProvider(KERNELS, provider, 'python').map((r) => [r.kernel, r.through]), [['python', 'generic-capability-invocation']]);
  assert.deepEqual(kernelsOfProvider({ kernels: KERNELS.kernels, profiles: { [provider]: { kernel: 'java', kernels: ['java', 'cobol'] } } }, provider, null).map((r) => r.kernel), ['java'], 'a kernel the host keeps no record of stands nowhere');
});

test('page: the chip draws a kernel part for every kernel over the provider, each wired up from it, and the one-kernel check holds it', () => {
  const doc = circuitDocOfSej(source, { estate: true });
  const lay = projectChip(doc, { kernels: several, kernel: 'node' });
  const parts = lay.parts.filter((p) => p.kind === 'kernel').map((p) => p.t).sort();
  assert.deepEqual(parts, every.map((k) => `kernel:${k}`).sort());
  const from = lay.parts.find((p) => p.kind === 'provider')?.t;
  assert.deepEqual(lay.wires.filter((w) => w.from === from && w.to?.startsWith('kernel:')).map((w) => w.to).sort(), parts);
  assert.doesNotThrow(() => kernelsHeld(source.id, 'wide', lay.drawing, several));
  const one = projectChip(doc, { kernels: KERNELS, kernel: 'node' });
  assert.deepEqual(one.parts.filter((p) => p.kind === 'kernel').map((p) => p.t), ['kernel:node'], 'a provider with one kernel stands under exactly one');
  assert.doesNotThrow(() => kernelsHeld(source.id, 'wide', one.drawing));
});
