// @ts-check
// Convert the console's own files to SEJ (frontend/data/interface/convert-console-files.v1.feature), held as Project code's own
// interface decision: the feature is registered, served as text, and read by the one engine. Each scenario names the providers it
// drives, and the page's conversion gate follows the revision the reader answered rather than a hard-coded one.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/convert-console-files.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import registry from '../registry.json' with { type: 'json' };

const FILE = 'frontend/data/interface/convert-console-files.v1.feature';
const text = readFileSync(new URL('../' + FILE, import.meta.url), 'utf8');
const { spec } = featureOfGherkin(text);

test('the feature is Project code\'s own interface decision: registered, served as text and read by the one engine', () => {
  assert.ok(registry.interface.includes(FILE), 'the feature is registered among Project code\'s interface decisions');
  assert.deepEqual(CIRCUIT_FILES.get(`/circuit/agent/${FILE}`), [`agent/${FILE}`, 'text/plain; charset=utf-8']);
  assert.equal(spec.id, 'convert-console-files.v1');
});

test('every step of the scene is one scenario, in the order the screen offers them', () => {
  assert.deepEqual(spec.scenarios.map((/** @type {any} */ s) => s.id), [
    'restore-saved', 'open-conversation-reading', 'open-file', 'see-release', 'convert-file', 'keep-conversion', 'name-steps',
    'generate-by-rounds', 'convert-remaining', 'convert-changed', 'stop-after-current', 'pause-unread', 'retry-pattern', 'learn-repair', 'retry-learned',
    'learn-from-run', 'light-lines', 'play-fixture', 'try-live', 'open-document', 'walk-history']);
});

test('what a conversion is asked for, and the outcomes it ends at', () => {
  assert.deepEqual(spec.input.fields.map((/** @type {any} */ f) => f.name), ['path', 'digest', 'pattern']);
  assert.deepEqual(spec.outcomes.map((/** @type {any} */ o) => o.id), ['CONVERTED', 'PARTIAL', 'FAILED', 'NOT_KEPT']);
  // Only CONVERTED is a success: a refusal is never progress.
  assert.deepEqual(spec.outcomes.filter((/** @type {any} */ o) => o.classification === 'success').map((/** @type {any} */ o) => o.id),
    ['CONVERTED']);
});

test('each scenario names the providers that drive it, and every one is declared in the Background', () => {
  const declared = new Set(spec.providers.map((/** @type {any} */ p) => p.id));
  for (const s of spec.scenarios) {
    assert.ok(s.providers?.length, `${s.id} names the providers that drive it`);
    for (const p of s.providers) assert.ok(declared.has(p), `${s.id}: ${p} is declared in the Background`);
  }
});

test('the conversion gate follows the revision the reader answered, never a hard-coded one', () => {
  // convert-file and keep-conversion rest on this: a client release may precede reader activation, so the page steps its
  // profile back to whatever revision the reader returned. page-project.js already reads this way; convert-module.js must too.
  const convert = readFileSync(new URL('../js/convert-module.js', import.meta.url), 'utf8');
  assert.match(convert, /contract\.forRevision\(result\.written\.n\)/,
    'convert-module.js steps the contract back to the answered revision');
  assert.doesNotMatch(convert, /result\.written\.n === \d+/,
    'no hard-coded reader revision decides whether a conversion is admitted');
});
