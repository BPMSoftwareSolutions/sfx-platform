// @ts-check
/**
 * Test source, never served: the Frontend kernel view's data with the kept evidence, as the scenes test (scenes.test.mjs) and the capture tool
 * (tools/coverage/capture.mjs) replay the frontend kernel design's scenes against it. The data is read as the page reads it (js/page.js
 * frontendRead: the engine, then every document kernel/registry.json lists, by what it is, and the code digests of kernel.js and hosts.js),
 * with the kept evidence (docs/frontend-kernel/design/scenes.json.gz: the reading, the rules, the scenes, each edit's form trace and the needs)
 * and each module's file as the client keeps it.
 *
 *   kept                      the kept evidence
 *   dataOfKept()              the view's data, fresh each call
 *   beatOf(D, scene, beat)    the state after a beat of a scene ('<chapter>/<beat>'), each beat before it begun and its acts applied through
 *                             the view's own step (frontend.js seek), as the scenes test plays it
 */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { W } from '../js/data.js';
import { engineOf } from '../js/program.js';
import * as F from '../js/frontend.js';
import { W as MW } from '../../workbench/js/data.js';
import { layoutCircuit } from '../../workbench/js/layout.js';
import { drawCircuit, glyph, cut } from '../../workbench/js/draw.js';
import { routeOf, lightsOf } from '../../workbench/js/lights.js';
import { J } from '../../sej/js/data.js';

const at = (/** @type {string} */ p) => new URL(p, import.meta.url);
const json = async (/** @type {string} */ p) => JSON.parse(await readFile(at(p), 'utf8'));
const text = async (/** @type {string} */ p) => (await readFile(at(p), 'utf8')).replace(/\r\n/g, '\n');
const sha = (/** @type {string} */ s) => `sha256:${createHash('sha256').update(s).digest('hex')}`;

const consoleRegistry = await json('../../console/registry.json');
export const cm = engineOf(MW, { layoutCircuit, drawCircuit, glyph, cut, routeOf, lightsOf, emblems: consoleRegistry.emblems ?? {}, J });
const reg = await json('../../kernel/registry.json');
const files = (/** @type {string} */ as) => reg.documents.filter((/** @type {any} */ d) => d.as === as).map((/** @type {any} */ d) => `../../kernel/${d.file}`);
const byId = async (/** @type {string} */ as) => Object.fromEntries((await Promise.all(files(as).map(json))).map((d) => [d.id ?? d.module, d]));
export const modules = await byId('module');
const base = {
  W, cm, kernel: await json(files('kernel')[0]), inventory: await json(files('inventory')[0]), uses: await json(files('uses')[0]), modules,
  manifest: await json(files('manifest')[0]), written: await byId('written'), sources: await byId('source'), parity: await byId('parity'), fixtures: await byId('fixtures'),
  digests: { kernel: sha(await text('../../kernel/js/kernel.js')), hosts: sha(await text('../../kernel/js/hosts.js')) },
};
export const kept = JSON.parse(gunzipSync(await readFile(at('../../../../docs/frontend-kernel/design/scenes.json.gz'))).toString('utf8'));
const code = Object.fromEntries(await Promise.all(Object.values(modules).map(async (/** @type {any} */ m) => [m.file, await text(`../../${m.copy}`)])));

/** The view's data with the kept evidence, fresh each call. */
export const dataOfKept = () => F.dataOf({ ...base, mechanics: kept.mechanics, readings: kept.reading, code, scenes: kept.scenes, authored: kept.authored, needs: kept.needs });

/** The state after a beat of a scene. @param {any} D @param {string} scene @param {string} beat '<chapter>/<beat>' */
export function beatOf(D, scene, beat) {
  const k = F.beatsOf(D.scenes[scene]).findIndex((/** @type {any} */ b) => `${b.chapter}/${b.id}` === beat);
  if (k < 0) throw new Error(`the scene ${scene} has no beat ${beat}`);
  return F.seek(D, scene, k + 1);
}
