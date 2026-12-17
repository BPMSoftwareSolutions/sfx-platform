import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './design.mjs';
import { beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, shellHtml } from './js/view.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { bundle } from './design.mjs';
const D = bundle();
const ok = assert.ok;

test("Hold the explorer to its document and exercise the keys", async () => {
  // Its document (data/explorer.json) is its UX and UI: the engine's own findings hold the tree, the marks, the open file, the records, the
  // panel and the roles to it over the repository read; and the page draws what the document says, rows in its parts' order and states in
  // its classes, every light it names drawn lit, and every key it names doing something on a row drawn.
  {
    const EX = await import('../sej/js/explorer.js');
    const X = D.explorer, roles = JSON.parse(fs.readFileSync(path.join(DESIGN, 'data/glyphs.json'), 'utf8')), C = X.row.states;
    const found = EX.explorerFindings(D, X, { panels: D.look.panels.map((/** @type {any} */ p) => p.id), roles });
    const read = Object.keys(D.scenes).map((/** @type {string} */ id) => initial(D, id)).find((/** @type {any} */ s) => s[X.panel.when]) ?? initial(D, Object.keys(D.scenes)[0]);
    const opened = { ...read, [X.panel.when]: true, [X.panel.shown]: true };
    // Every light: a key it has (the first its list gives, or a path), its files drawn lit when its folders open by themselves.
    for (const L of X.lights) {
      const on = L.on.focus ?? L.on.state, items = L.files.list ? EX.select(D, { list: L.files.list }) : [];
      const key = L.files.key ? EX.select(D, X.source.paths)[0] : L.files.match ? items.map((/** @type {any} */ x) => x[L.files.match]).find((/** @type {any} */ k) => { const n = EX.select(D, L.files, k).length; return n > 0 && n <= X.reveal.most; }) : 'any';
      if (key == null) { found.push(`light ${on}: no key lights at most ${X.reveal.most} files`); continue; }
      const s = L.on.focus ? { ...opened, focus: `${L.on.focus}:${key}` } : { ...opened, [on]: key };
      const html = shellHtml(D, s), want = EX.select(D, L.files, key);
      for (const f of want) if (!new RegExp(`<li class="[^"]*\\b${C.lit}\\b[^"]*"[^>]*><button[^>]*data-t="${X.targets.file}:${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(html)) found.push(`light ${on} ${key}: ${f} is not drawn lit`);
    }
    // Rows draw their parts in the document's order.
    const V = EX.explorerViewOf(D, X, { ...opened, view: X.editor.at(-1).views[0] }, roles), editor = V.rows.find((/** @type {any} */ r) => r.states.editor);
    if (!editor) found.push('the open file is drawn nowhere');
    else {
      const li = shellHtml(D, { ...opened, view: X.editor.at(-1).views[0] }).match(new RegExp(`<li class="[^"]*\\b${C.editor}\\b[^"]*"[^>]*>[\\s\\S]*?</li>`))?.[0] ?? '';
      const marks = { twistie: '', glyph: '<svg', name: 'fy-tn', marks: 'fy-tmk', dot: '' }, at = X.row.parts.filter((/** @type {string} */ k) => /** @type {any} */ (marks)[k]).map((/** @type {string} */ k) => li.indexOf(/** @type {any} */ (marks)[k]));
      if (at.some((/** @type {number} */ i) => i < 0) || at.some((/** @type {number} */ i, /** @type {number} */ j) => j && i < at[j - 1])) found.push(`the open file's row does not draw its parts in the order ${X.row.parts.join(', ')}`);
    }
    // Every key the document names does something on a row drawn: a move lands on a row, a press changes the state.
    const folderAt = V.rows.findIndex((/** @type {any} */ r) => r.kind === 'folder' && r.states.open), fileAt = V.rows.findIndex((/** @type {any} */ r) => r.kind === 'file');
    for (const key of Object.keys(X.keys)) {
      const k = [folderAt, fileAt, 1].map((i) => EX.keyOf(X, V.rows, i, key)).find(Boolean);
      if (!k) found.push(`the key ${JSON.stringify(key)} does nothing on any row`);
      else if ('move' in k && !V.rows[k.move]) found.push(`the key ${JSON.stringify(key)} moves to no row`);
      else if ('press' in k && JSON.stringify(apply(D, opened, k.press)) === JSON.stringify(opened)) found.push(`the key ${JSON.stringify(key)} presses ${k.press}, which changes nothing`);
    }
    ok(found.length === 0, `the explorer holds its contract:\n  ${found.join('\n  ')}`);
  }
});
