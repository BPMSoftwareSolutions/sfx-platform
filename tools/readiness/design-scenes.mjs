// The design's Foundry scenes as run-objective-scenarios takes them, from the retained design (docs/maintenance/design, kept for the tests), and
// what the page's own engine makes of each. Nothing here is served: the capability reads the design's files where the design keeps them.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as M from '../../live-circuit/circuit/api-catalogue/js/readiness.js';
import { canonical } from '../../live-circuit/circuit/sej/js/declaration.js';
import { sha256 } from '../../live-circuit/circuit/api-catalogue/js/sha256.js';
import { evaluate } from '../../live-circuit/circuit/sej/js/sej.js';
import { WRITE, READ } from './scene-rules.mjs';

/** @returns {any} */
export const designOf = () => JSON.parse(gunzipSync(readFileSync(new URL('../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
export const digestOf = (/** @type {any} */ v) => 'sha256:' + sha256(canonical(v));

/** Where the design keeps a scene. @param {string} scene */
export const sceneFile = (scene) => `designs/api-catalogue-maintenance/data/readiness/${scene}.json`;

/** The design's files these scenes read: each scene's own, and each record's holding what its pointers reach. @param {any[]} objectives */
export function filesOf(objectives) {
  /** @type {Record<string, any>} */ const files = {};
  for (const o of objectives) {
    for (const [name, r] of Object.entries(o.records)) {
      const at = r.pointer.split('/').slice(1);
      if (!at.length) { files[r.file] = { ...o.values[name], ...files[r.file] }; continue; }
      let v = (files[r.file] ??= {});
      at.forEach((k, i) => { const last = i === at.length - 1, next = /^\d+$/.test(at[i + 1] ?? '') ? [] : {}; v[k] = last ? (v[k] && typeof v[k] === 'object' && !Array.isArray(v[k]) ? { ...o.values[name], ...v[k] } : o.values[name]) : v[k] ?? next; v = v[k]; });
    }
    const { values: _v, taken: _t, title: _n, chapters: _c, ...own } = o;
    files[sceneFile(o.scene)] = { $schema: '../../contracts/readiness-objective.draft.schema.json', ...own };
  }
  return Object.entries(files).map(([path, v]) => ({ path, text: JSON.stringify(v) }));
}

/** @param {any} D @param {{ scenes?: string[], sources?: Record<string, any> }} [o] */
export function requestOf(D, o = {}) {
  const objectives = D.readiness.objectives.filter((/** @type {any} */ x) => !o.scenes || o.scenes.includes(x.scene)), accept = new Set(D.readiness.objectives.map((/** @type {any} */ x) => x.acceptance));
  const held = { ...D.readySej, ...(o.sources ?? {}) };
  const declarations = [...accept, ...D.readiness.changeSet.proposed, 'lock-dependencies'].filter((id, i, all) => held[id] && all.indexOf(id) === i).map((id) => { const { examples: _e, ...source } = held[id]; return { id, digest: digestOf(source), source }; });
  const request = { acceptance: objectives.map((/** @type {any} */ x) => x.acceptance), basis: { generation: 93, catalog: 'sha256:' + '5'.repeat(64) }, kernels: D.readiness.kernels,
    changes: declarations.filter((d) => !accept.has(d.id)).map((d) => [d.id, d.digest]).sort(), declarations, files: filesOf(objectives),
    // What the basis serves, the person's own drafts and the language steps the change set proposes: called, never held as SEJ here.
    served: [...new Set([...M.basisIds(D), ...D.readiness.changeSet.drafts, ...Object.keys(D.readiness.kernels)])] };
  return { composition: compositionOf(request), ...request };
}
// One step as the kernel's provider evaluates it: a refusal answers its input (semantic_execution_graph_mechanic_provider).
const provider = (/** @type {any} */ input, /** @type {any} */ run) => { try { const v = evaluate(run, { input, root: input }); return { outcomeValue: v ?? null }; } catch { return { outcomeValue: input }; } };
/** The rules on one request, folded as the declared program folds them, on the page's own SEJ engine. @param {any} request */
export function ranOf(request) {
  const written = provider(request, WRITE);
  if (!written.outcomeValue?.rows) throw Error('The rules wrote nothing');
  return provider(written.outcomeValue.rows.reduce((/** @type {any} */ at, /** @type {any} */ row) => provider(at, row[2]), { outcomeValue: { ...written.outcomeValue, rows: null } }), READ).outcomeValue;
}
/** The composition's digest, as the page works it out (readiness.js compositionOf). @param {any} q */
export const compositionOf = (q) => digestOf({ basis: q.basis.catalog, changes: q.changes, kernels: q.kernels });
/** What the page's engine makes of one scene on the whole change set. @param {any} D @param {string} scene @param {Record<string, any>} [sources] */
export function engineOf(D, scene, sources = {}) {
  const Y = { ...M.readinessOf(D), world: { ...D.readySej, ...sources }, filled: D.readiness.gaps.map((/** @type {any} */ g) => g.id), ran: true };
  const o = M.objectiveOf(D, scene), run = M.acceptanceRunOf(D, Y, o);
  return { run, ties: M.tiesOn(D, Y, o, run) };
}
