import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './design.mjs';
import { beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, shellHtml } from './js/view.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { bundle } from './design.mjs';
const D = bundle();
const ok = assert.ok;

test("Hold the workspace to its document and exercise the keys", async () => {
  // Its document (data/workspace.json) is its UX and UI, and its project (data/projects) the record it works on, every file kept by digest and
  // every run as it was recorded: the engine's findings hold the project to the document, the working copy's explorer holds the explorer
  // contract, every key the document names presses something that changes the state, a failed build never stands as what runs, a build that
  // holds does until the revision moves, and every word the page and the status line draw is the surface's.
  {
    const WK = await import('../sej/js/workspace.js');
    const EX = await import('../sej/js/explorer.js');
    const WX = D.workspace.doc, P = WK.workspaceProjectOf(D, WX), roles = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/glyphs.json'), 'utf8')), panels = D.look.panels.map((/** @type {any} */ p) => p.id);
    const found = [...WK.workspaceFindings(D, WX, { panels, roles }), ...EX.explorerFindings(D, D.workspace.explorer, { panels, roles })];
    const start = Object.keys(D.scenes).map((/** @type {string} */ id) => initial(D, id)).find((/** @type {any} */ x) => x[WX.state]?.file);
    if (!start) found.push('no scene starts with a file open in the workspace');
    else {
      const file = start[WX.state].file, typed = { ...start, form: { ...start.form, [WK.fieldOf(WX, file)]: `${WK.workspaceTextOf(D, WX, start, file)}\n` } };
      for (const k of WX.keys) {
        const t = WK.keyOf(D, WX, { key: k.chord.key, ctrlKey: !!k.chord.ctrl, shiftKey: !!k.chord.shift });
        if (!t || !targets(D, typed).has(t)) { found.push(`the key ${JSON.stringify(k.chord)} presses no target the workspace draws`); continue; }
        if (JSON.stringify(apply(D, typed, t)) === JSON.stringify(typed)) found.push(`the key ${JSON.stringify(k.chord)} presses ${t}, which changes nothing`);
      }
      // Every build run: one that failed never stands as what runs; one that holds does, until a save or an attach moves the revision.
      for (const task of P.tasks.filter((/** @type {any} */ x) => x.kind === WX.tasks.artifact.task)) for (const run of P.runs.filter((/** @type {any} */ r) => r.task === task.id)) {
        const at = { ...start, [WX.state]: { ...start[WX.state], attached: run.with, made: true, installed: true, ran: [{ run: run.id, rev: 0 }], rev: 0 } };
        const A = WK.artifactOf(D, WX, at), held = run.exit === WX.tasks.artifact.exit;
        if ((A.why === 'held') !== held) found.push(`run ${run.id} (exit ${run.exit}) ${held ? 'doesn\'t stand' : 'stands'} as what runs`);
        if (held && WK.artifactOf(D, WX, { ...at, [WX.state]: { ...at[WX.state], rev: 1 } }).why !== 'stale') found.push(`run ${run.id} still stands as what runs after the revision moved`);
      }
    }
    // Every word the work page names is the surface's: each status item, view, tab, task and target, and each record a press shows.
    const S = D.surface.work, has = (/** @type {string} */ k) => k.split('.').reduce((/** @type {any} */ x, p) => x?.[p], S) != null;
    for (const k of [...WX.editor.modes.flatMap((/** @type {any} */ m) => [`modes.${m.id}.label`, `modes.${m.id}.about`]), ...WX.panel.tabs.map((/** @type {any} */ x) => `panel.${x.id}`), ...WX.panel.tabs.map((/** @type {any} */ x) => `panel.empty.${x.id}`),
      ...WX.tasks.kinds.flatMap((/** @type {any} */ x) => [`tasks.${x.id}`, `tasks.${x.id}About`]), ...WX.run.targets.flatMap((/** @type {any} */ x) => [`targets.${x.id}`, `targets.${x.id}About`]), ...WX.status.map((/** @type {any} */ x) => `status.about.${x.id}`),
      ...['remote', 'worktree'].map((c) => `copies.${c}`), ...['none', 'failed', 'stale', 'held'].map((a) => `status.artifact.${a}`), ...['none', 'failed', 'stale', 'held', 'transformed'].map((a) => `needs.${a}.title`), ...['ran', 'problem', 'attach', 'status'].map((r) => `records.${r}.label`)])
      if (!has(k)) found.push(`the surface has no work.${k}`);
    ok(found.length === 0, `the workspace holds its contract:\n  ${found.join('\n  ')}`);
  }
});
