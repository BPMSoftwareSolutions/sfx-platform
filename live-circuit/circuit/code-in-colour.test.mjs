// Code in colour, in every page that shows JSON or takes it: Maintenance, the API catalogue and Run analysis. Each draws it with the coding
// agent's module (agent/js/syntax.js): a block (codeOf), a value on its line (inlineOf), a field that takes it as it's typed (editOf) and
// a frame the page draws itself (paintOf). The stylesheets each page links, read from the page as it is served, give every part the module
// draws its rule, a code font wherever the module names one (the pages' look defines none), and the palette its colours read, in the dark
// theme and the light.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { W } from './agent/js/data.js';
import { codeOf, editOf, inlineOf, paintOf, valuesOf } from './agent/js/syntax.js';

const L = W.languages.languages, json = valuesOf(L);
const PAGES = ['workbench.html', 'api-catalogue.html', 'run-analysis.html'];
const read = (/** @type {string} */ file) => readFileSync(new URL(file, import.meta.url), 'utf8');

/** The rules of the stylesheets a page links, each its selector and its declarations, comments dropped. @param {string} page */
function rulesOf(page) {
  const css = [...read(page).matchAll(/<link rel="stylesheet" href="\/circuit\/([^"]+)">/g)].map((m) => read(m[1])).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));
}
/** The rules whose selector names a class. @param {{ sel: string }[]} rules @param {string} cls */
const naming = (rules, cls) => rules.filter((r) => new RegExp(`\\.${cls}(?![\\w-])`).test(r.sel));

const value = { status: 'PAGE_ON_CALL', urgency: 3, sure: true, queue: null, steps: [{ op: 'read', at: '2026-12-10' }] };
const text = JSON.stringify(value, null, 2);
const drawn = [codeOf(L, value), inlineOf(L, value), editOf(L, json, text, 'data-t="input:x" data-form="x"'), `<pre>${paintOf(L, json, text)}</pre>`].join('');
const classes = new Set([...drawn.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)));

for (const page of PAGES) {
  test(`${page}: every part the module draws has its rule, in a code font`, () => {
    const rules = rulesOf(page);
    for (const cls of classes) assert(naming(rules, cls).length, `.${cls} has no rule`);
    for (const cls of ['ca-code', 'ca-json', 'ca-edit']) {
      assert(naming(rules, cls).some((r) => /--mono:[^;]*monospace/.test(r.body)), `.${cls} names no code font (var(--mono) is defined nowhere on the page)`);
    }
  });

  test(`${page}: the colours read the palette in both themes, wherever the module draws them`, () => {
    const rules = rulesOf(page);
    const used = new Set(rules.filter((r) => /\.wb-ls-(syn-[\w-]+|indent)\b/.test(r.sel)).flatMap((r) => [...r.body.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1])).filter((v) => !v.startsWith('--wb-ls')));
    assert(used.size, 'the roles read no palette');
    for (const carrier of ['ca-code', 'ca-json', 'ca-edit-paint', 'ca-paint']) {
      const dark = naming(rules, carrier).filter((r) => !r.sel.includes('data-theme')), light = naming(rules, carrier).filter((r) => r.sel.includes('data-theme="light"'));
      for (const v of used) {
        assert(dark.some((r) => r.body.includes(`${v}:`)), `${v} is not given under .${carrier} in the dark theme`);
        assert(light.some((r) => r.body.includes(`${v}:`)), `${v} is not given under .${carrier} in the light theme`);
      }
    }
  });
}
