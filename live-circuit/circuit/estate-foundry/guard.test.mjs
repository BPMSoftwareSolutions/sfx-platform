import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './design.mjs';
import { iconNames } from '../console-data.js';
import { glyphFindings } from '../sej/js/glyph-guard.js';
import forms from '../sej/data/glyph-forms.json' with {type:'json'};
import roles from './data/glyphs.json' with {type:'json'};
const sprite = new Set(iconNames);
import assert from 'node:assert/strict';
import test from 'node:test';
import { bundle } from './design.mjs';
const D = bundle();
const ok = assert.ok;

test("Every drawn glyph and role exists. The inspected subject comes only from data", async () => {
  const glyphs = new Set();
  (function walk(/** @type {any} */ x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk); for (const [k, v] of Object.entries(x)) { if (k === 'glyph' && typeof v === 'string') glyphs.add(v); else walk(v); } })({ s: D.surface, b: D.boundary, a: D.repository.areas, r: D.rules.profiles, sc: D.scenes, sh: D.shell.places });
  for (const g of glyphs) ok(sprite.has(g), `no glyph ${g} in the app's sprite`);

  // The design's code is what sfx-platform takes as its pattern: it names no subject, writing, provider, module, proposal, case, outcome or
  // repository, and no glyph (each glyph is a role in data/glyphs.json), as a literal. Each is read from the data.
  {
    const ids = new Set([D.subject.repo, D.subject.method, D.subject.kernel, D.subject.language, D.subject.depends.repository, D.subject.entry.outcome,
      ...D.subject.writings.map((/** @type {any} */ w) => w.id), ...D.subject.measures.effects, ...D.subject.measures.identity, D.subject.measures.duplicated, D.subject.measures.shared,
      ...Object.values(D.writings).flatMap((/** @type {any} */ w) => Object.values(w.sources).flatMap((/** @type {any} */ x) => [x.id, ...x.steps.filter((/** @type {any} */ y) => y.provider).map((/** @type {any} */ y) => y.provider), ...x.outcomes.map((/** @type {any} */ o) => o.id)])),
      ...D.boundary.proposals.map((/** @type {any} */ p) => p.id), D.boundary.handsBack, ...D.cases.cases.map((/** @type {any} */ k) => k.id), ...D.repository.operations.map((/** @type {any} */ o) => o.op)]);
    const found = [];
    for (const f of [...fs.readdirSync(path.join(DESIGN,'js')).map(name => 'js/' + name), 'design.mjs']) {
      const lines = fs.readFileSync(path.join(DESIGN, f), 'utf8').split('\n');
      lines.forEach((l, i) => {
        if (/^\s*(\/\/|\*)/.test(l)) return;
        for (const m of l.matchAll(/'([^'\\]{2,80})'|"([^"\\]{2,80})"/g)) {
          const v = m[1] ?? m[2];
          if (ids.has(v)) found.push(`${f}:${i + 1} names ${v}, which the data holds`);
        }
      });
    }
    // Nor a glyph: the code names roles of data/glyphs.json (circuit maintenance's glyph guard, its forms with the design's own).
    const files = fs.readdirSync(path.join(DESIGN,'js')).map(name => ({name, text:fs.readFileSync(path.join(DESIGN,'js',name),'utf8')}));
    found.push(...glyphFindings({files,sprite,roles,forms}));
    ok(found.length === 0, `nothing the data holds is written in the design's code:\n  ${found.join('\n  ')}`);
  }
});
