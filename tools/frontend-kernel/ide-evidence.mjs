// @ts-check
/**
 * The project IDE's kept evidence (decision 15), in docs/frontend-kernel/design/scenes.json.gz: the design's two projects and their scenes,
 * taken once as text, and what the reading answered for every draft those scenes reach. Each draft is read by the same program the API
 * catalogue's parse-frontend-syntax runs (writing/linked.mjs), with the project's operations and declared outcomes, and kept by the digest
 * of its files (agent/js/project.js draftKey). The scenes are played through the view's own step and every screen drawn, so a draft only a
 * screen asks for (what the last edit changed, the line a press drew from) is read too. Nothing here parses a file itself.
 *
 *   node tools/frontend-kernel/ide-evidence.mjs <projects.json>   { projects, scenes } as the design composes them
 *   node tools/frontend-kernel/ide-evidence.mjs                   read again every draft of the projects already kept
 */
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { draftKey } from '../../live-circuit/circuit/agent/js/project.js';
import * as F from '../../live-circuit/circuit/agent/js/frontend.js';
import { ROOT } from './compose.mjs';
import { attachmentOf, linkedReader } from './writing/linked.mjs';

const KEPT = path.join(ROOT, 'docs/frontend-kernel/design/scenes.json.gz');
const json = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const kept = JSON.parse(gunzipSync(fs.readFileSync(KEPT)).toString('utf8'));
const [from] = process.argv.slice(2);
const given = from ? JSON.parse(fs.readFileSync(from, 'utf8')) : { projects: kept.ide.projects, scenes: Object.fromEntries(Object.entries(kept.scenes).filter(([, s]) => /** @type {any} */ (s).project)) };

// Each held to the platform's contracts, as the page holds them.
const contracts = new Map(['scene', 'project'].map((c) => [c, json(`live-circuit/circuit/agent/frontend/contracts/${c}.schema.json`)]));
// A kept scene names the design's contract, as the map digests it; it is held to the view's, the same grammar under the platform's name.
const scenes = given.scenes;
// An operation the design read from a sibling design (from) is kept as it was read: its effect, authority and contracts are the project's own.
const projects = Object.fromEntries(Object.entries(given.projects).map(([id, p]) => [id, { ...p, $schema: 'frontend/contracts/project.schema.json',
  operations: /** @type {any} */ (p).operations.map((/** @type {any} */ { from: _from, ...o }) => o) }]));
const said = [...Object.entries(scenes).flatMap(([id, s]) => problems(contracts.get('scene'), { ...s, $schema: 'frontend/contracts/scene.schema.json' }).map((x) => `scene ${id}: ${x}`)),
  ...Object.entries(projects).flatMap(([id, p]) => { const { names, texts, contracts: _c, kernels, ...own } = p; return problems(contracts.get('project'), own).map((x) => `project ${id}: ${x}`); })];
if (said.length) throw new Error(said.slice(0, 12).join('\n'));

const program = await linkedReader(), drafts = /** @type {Record<string, any>} */ ({});
/** One draft read as the page asks the reading for it: the entry, the files beside it, the project's operations and what it declared. @param {any} P @param {Record<string, string>} files */
function readDraft(P, files) {
  const key = draftKey(P, files);
  if (drafts[key]) return drafts[key];
  const at = (/** @type {string} */ f) => attachmentOf({ name: f, path: f, source: files[f] });
  const answer = program.read({ file: at(P.entry), links: Object.keys(files).filter((f) => f !== P.entry).sort().map(at),
    frontend: { includeSource: false, model: { names: P.names ?? {}, types: {}, failures: [] } },
    project: { id: P.id, operations: P.operations.map(({ module, call, step, provider, effect }) => ({ module, call, step, provider, effect: effect ?? 'read' })), outcomes: P.intent.outcomes.map(({ source, id, when, classification }) => ({ source, id, when, ...(classification ? { classification } : {}) })) } });
  drafts[key] = answer.written ? { written: answer.written, linked: answer.linked, links: answer.links } : { code: answer.code ?? null };
  return drafts[key];
}

const { dataOfKept } = await import('../../live-circuit/circuit/agent/frontend/replay.mjs');
const D = dataOfKept({ scenes: { ...kept.scenes, ...scenes }, projects, drafts: {}, readDraft });
for (const id of Object.keys(scenes)) {
  const n = F.beatsOf(scenes[id]).length;
  for (let k = 1; k <= n; k++) {
    const S = F.seek(D, id, k);
    F.viewHtml(D, S);
    F.projectDock(D, S);
    F.targets(D, S);
  }
  console.log(`${id}: ${n} beats played`);
}
kept.scenes = { ...kept.scenes, ...scenes };
kept.ide = { projects, drafts };
fs.writeFileSync(KEPT, gzipSync(JSON.stringify(kept), { level: 9 }));
console.log(`${Object.keys(drafts).length} drafts read, ${Object.values(drafts).filter((d) => !d.written).length} refused; ${(fs.statSync(KEPT).size / 1024).toFixed(0)} KB kept`);
