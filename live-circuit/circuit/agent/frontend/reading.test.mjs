// Test 3 of the frontend kernel plan (docs/frontend-kernel/README.md), over the kept reading and the kept rules
// (docs/frontend-kernel/design/scenes.json.gz: `reading`, `mechanics` and each edit's form trace, `authored`):
// - every form a rule writes and every operator a plain kind is read as is an operator sej.js evaluates, with the frontend kernel's
//   operators and the coding agent's declared ones registered;
// - in each converted file, every mechanic the rules found is written into its SEJ, by a form one of the rules that found it writes;
// - every form of every edit is traced: to a rule found in the file that writes it, else to a kind read plainly that is read as it, else
//   to the model, whose forms are only a failure the code met by crashing and the operators of what it reads (never a host provider, a
//   step's when, a view's field, a commit or an out port, which only a rule or a plain kind writes);
// - and the reading is whole: each file's counts are its detections, and the kept totals are the files'.
// read-code-into-circuit's answer for each file equal to the kept reading, once the authority's revision is active, is step 4's
// (read-by-rule, published and activated from the API catalogue page): it stays a todo until that answer is served.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { W as MW } from '../../workbench/js/data.js';
import { OPERATORS as CODING } from '../js/operators.js';
import { OPERATORS as MINE } from '../../kernel/js/operators.js';

const at = (/** @type {string} */ p) => new URL(p, import.meta.url);
const kept = JSON.parse(gunzipSync(await readFile(at('../../../../docs/frontend-kernel/design/scenes.json.gz'))).toString('utf8'));
const reg = JSON.parse(await readFile(at('../../kernel/registry.json'), 'utf8'));
const modules = await Promise.all(reg.documents.filter((/** @type {any} */ d) => d.as === 'module').map(async (/** @type {any} */ d) => JSON.parse(await readFile(at(`../../kernel/${d.file}`), 'utf8'))));
const M = kept.mechanics, R = kept.reading;
/** Every mechanic and effect, by id. */
const groups = new Map([...M.mechanics, ...M.effects].map((/** @type {any} */ g) => [g.id, g]));
/** The forms a rule writes, as a trace names them. @param {any} r */
const writes = (r) => [...(r.sej?.op ?? []).map((/** @type {string} */ x) => `op:${x}`), ...(r.sej?.provider ?? []).map((/** @type {string} */ x) => `provider:${x}`), ...(r.sej?.field ?? []).map((/** @type {string} */ x) => `field:${x}`), ...(r.sej?.when ? ['when'] : []), ...(r.sej?.failure ? ['failure'] : [])];
/** Every edit's form trace, with the module and the beat it is of. */
const traced = Object.entries(kept.authored).flatMap(([scene, beats]) => Object.entries(/** @type {any} */ (beats)).flatMap(([beat, edits]) => /** @type {any[]} */ (edits).flatMap((e) => e.forms.map((/** @type {any} */ f) => ({ scene, beat, source: e.source, ...f })))));
const moduleOf = (/** @type {string} */ scene) => modules.find((m) => m.scene === scene);

test('every form a rule writes and every operator a plain kind is read as is one sej.js evaluates', () => {
  // The kernel's own operators (Maintenance's kernel, as the view's engine reads them), and the declared ones the kernel registers.
  const known = new Set([...MW.kernel.sej.operators.map((/** @type {any} */ o) => o.op), ...Object.keys(CODING), ...Object.keys(MINE)]);
  const out = [];
  for (const g of groups.values()) for (const r of g.rules) for (const op of r.sej?.op ?? []) if (!known.has(op)) out.push(`${g.id}/${r.id} writes ${op}`);
  for (const r of M.reads) for (const op of r.op) if (!known.has(op)) out.push(`${r.node[0]} is read as ${op}`);
  assert(M.reads.length && groups.size, 'the kept rules are read');
  assert.deepEqual(out, []);
});

test('in each converted file, every mechanic the rules found is written into its SEJ by a form one of those rules writes', () => {
  assert(modules.length, 'the kernel converts files');
  const out = [];
  for (const m of modules) {
    const reading = R[m.file];
    assert(reading, `${m.file} has no kept reading`);
    const written = new Set(traced.filter((f) => f.scene === m.scene).map((f) => f.form));
    for (const g of M.mechanics) {
      const rules = g.rules.filter((/** @type {any} */ r) => reading.found.some((/** @type {any} */ d) => d.of === g.id && d.rule === r.id));
      if (rules.length && !rules.some((/** @type {any} */ r) => writes(r).some((x) => written.has(x)))) out.push(`${m.file}: ${g.id} was found, and nothing its rules write is in its SEJ`);
    }
  }
  assert.deepEqual(out, []);
});

test('every form of every edit is traced to a rule found in its file that writes it, a kind read plainly as it, or the model\'s share', () => {
  assert(traced.length, 'the kept edits are traced');
  const plain = new Map(M.reads.flatMap((/** @type {any} */ r) => r.node.map((/** @type {string} */ n) => [n, r])));
  const out = [];
  for (const f of traced) {
    const where = `${f.scene} ${f.beat} ${f.source} ${f.form}`, m = moduleOf(f.scene), reading = R[m?.file];
    if (f.by === 'rule') {
      const r = groups.get(f.of)?.rules.find((/** @type {any} */ x) => x.id === f.rule);
      if (!r) out.push(`${where}: by ${f.of}/${f.rule}, which the rules don't hold`);
      else if (!writes(r).includes(f.form)) out.push(`${where}: by ${f.of}/${f.rule}, which writes ${writes(r).join(', ')}`);
      if (!reading?.found.some((/** @type {any} */ d) => d.of === f.of && d.rule === f.rule && d.line === f.line)) out.push(`${where}: by ${f.of}/${f.rule} at line ${f.line}, where the reading found none`);
    } else if (f.by === 'read') {
      const r = plain.get(f.node);
      if (!r) out.push(`${where}: read plainly from ${f.node}, a kind no plain read holds`);
      else if (f.form.startsWith('op:') && !r.op.includes(f.form.slice(3))) out.push(`${where}: read plainly from ${f.node}, which is read as ${r.op.join(', ')}`);
    } else if (f.by === 'model') {
      if (!(f.form === 'failure' || f.form.startsWith('op:'))) out.push(`${where}: by the model, which writes only a failure and the operators of what it reads`);
    } else out.push(`${where}: by ${f.by}, no one the trace knows`);
  }
  assert.deepEqual(out, []);
});

test('the kept reading is whole: each file\'s counts are its detections, and the totals are the files\'', () => {
  const files = Object.values(R);
  assert.equal(files.length, kept.totals.files);
  assert.equal(files.reduce((n, /** @type {any} */ r) => n + r.nodes, 0), kept.totals.nodes);
  assert.equal(files.reduce((n, /** @type {any} */ r) => n + r.found.length, 0), kept.totals.found);
  assert.equal(files.reduce((n, /** @type {any} */ r) => n + r.plain, 0), kept.totals.plain);
  assert.equal(files.reduce((n, /** @type {any} */ r) => n + r.model.length, 0), kept.totals.model);
  for (const [file, r] of Object.entries(R)) for (const d of /** @type {any} */ (r).found) assert(groups.get(d.of)?.rules.some((/** @type {any} */ x) => x.id === d.rule), `${file}: ${d.of}/${d.rule} is no rule the kept rules hold`);
});

test('read-code-into-circuit answers the kept reading for every file, from the authority\'s active revision', { todo: 'step 4: read-by-rule, published and activated from the API catalogue page' }, () => {
  assert.fail('read-code-into-circuit\'s answer by rule is not served yet');
});
