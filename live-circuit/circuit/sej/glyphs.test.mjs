import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { iconNames } from '../console-data.js';
import { glyphFindings } from './js/glyph-guard.js';
import forms from './data/glyph-forms.json' with { type: 'json' };
import roles from './data/glyphs.json' with { type: 'json' };

test('Shared SEJ glyphs come from declared roles and each role is used and present in the sprite', () => {
  const dir = new URL('./js/', import.meta.url);
  const files = readdirSync(dir).filter(f => f.endsWith('.js')).map(name => ({
    name, text: readFileSync(new URL(name, dir), 'utf8'),
  }));
  assert.deepEqual(glyphFindings({files, sprite:new Set(iconNames), roles, forms}), []);
});
