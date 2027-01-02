// Repository transformation's Test 4: nothing the data holds is written in Project code's resolution modules, or in the consumers of its
// experience contract that draw it. A module that names, as a literal, an obligation or member, an action, a disposition, a verdict, a kind,
// an act, a verb, a case, an outcome, a trigger, a provider, a level, a facet, a scenario or a clause of its caption, a source review word,
// an identity of the example project, or a glyph where a glyph goes (each glyph is a role in glyphs.json) fails. Every glyph the data names
// is one of the console's sprite. And no scenario's SEJ reads an operation by its position: each reads what its binding declares.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { iconNames, V as consoleViews } from '../../console-data.js';
import { ctx, scenarioSej } from '../js/resolution-view.js';
import { bundle } from './resolution-design.mjs';

const D = bundle(), R = ctx(D);
const AGENT = new URL('../', import.meta.url);
/** The modules the guard reads: Project code's resolution, its editor and workspace, the engine's experience reader, and the consumers that
 * draw its experience: the console's layout (each scenario's chip and the assembly), the IDE, the project's scenarios, Build, Edit, Prove and
 * the workspace in the engineer's own language. */
const MODULES = ['js/resolution.js', 'js/resolution-view.js', 'js/resolution-camera.js', 'js/resolution-trials.js', 'js/project-files.js', 'js/editor.js', '../sej/js/experience.js', '../sej/js/visual.js', '../console-layout.js', 'js/ide.js', 'js/scenarios.js', 'js/build.js', 'js/language.js', 'js/prove.js', 'js/native.js', 'js/native-walk.js', 'js/native-draw.js'];
/** The IDE still names its glyphs by the sprite, not by a role in glyphs.json: the glyph rule holds every other module, and the IDE once its
 * glyphs are roles. */
const GLYPHED = MODULES.filter((f) => f !== 'js/ide.js');

/** Every value the data holds that code must read, never write. */
function held() {
  const ids = new Set();
  const add = (/** @type {any} */ v) => { if (typeof v === 'string' && v.length >= 2) ids.add(v); };
  for (const o of D.obligations.obligations) { add(o.id); add(o.intent.scenario); for (const v of o.contracts.variants) add(v.outcome); }
  for (const m of D.assembly.members) add(m);
  for (const c of D.obligations.cases) add(c.id);
  for (const x of D.obligations.supplied) add(x.id);
  for (const x of D.dispositions.dispositions) add(x.id);
  for (const a of D.acts) add(a.id);
  for (const f of D.fixtures.fixtures) add(f.id);
  for (const r of D.project.revisions) add(r.id);
  for (const t of R.reading(D.project.revisions[0].id).triggers) add(t.action);
  for (const k of Object.keys(D.surface.changes)) add(k);
  for (const u of D.project.reading.unassigned) add(u.kind);
  // A verb is held as its words, under a name the surface contract fixes (required, and nothing beside it): the module reads a verb by that
  // name, as it reads a disposition by the ruleset's role, and never writes its words.
  for (const v of Object.values(D.surface.verbs)) for (const w of typeof v === 'string' ? [v] : Object.values(v)) add(w);
  for (const l of D.surface.levels ?? []) add(typeof l === 'string' ? l : l.code ?? l.id);
  for (const f of D.surface.facets ?? []) add(f.id);
  for (const { feature } of D.experience.features) {
    add(feature.id);
    for (const p of feature.providers) add(p.id);
    for (const sc of feature.scenarios) { add(sc.id); for (const k of ['given', 'when', 'then']) for (const clause of sc[k]) add(clause); }
  }
  for (const c of D.experience.consumers) add(c.id);
  for (const w of Object.values(D.review.words)) add(w);
  add(D.project.name);
  for (const f of D.project.from.files) add(f.path);
  // The names the surface contract fixes for its verbs and ties are the contract's, not the data's: a scenario may share one (the scenario
  // Transform is pressed by the verb transform), and the module reads by the contract's name.
  for (const k of fixedNames()) ids.delete(k);
  return ids;
}

/** The verbs and ties the surface contract fixes: each required, with nothing allowed beside the verbs. */
function fixedNames() {
  const c = JSON.parse(fs.readFileSync(new URL('frontend/contracts/resolution-surface.schema.json', AGENT), 'utf8')).properties;
  assert.equal(c.verbs.additionalProperties, false, 'the surface contract fixes its verbs');
  return [...c.verbs.required, ...c.ties.required];
}

/**
 * The names a consumer draws its own things by, where its own contract or data fixes them: the data may share one (the console lights a
 * part busy, and the example project has a case named busy), and the module reads its own thing by its own name, as every module reads a
 * verb by the name the surface contract fixes. Each is read from where it is fixed, and holds only for the module that draws by it.
 * @returns {Record<string, Set<string>>}
 */
function ownNames() {
  const circuit = JSON.parse(fs.readFileSync(new URL('../console/contracts/circuit.schema.json', AGENT), 'utf8'));
  const lights = /cm-lt-\(([a-z|]+)\)/.exec(circuit.$defs.drawing.properties.lights.items.properties.values.pattern);
  assert.ok(lights, 'the console\'s circuit contract fixes the phases a part is lit in');
  const pressed = Object.values(D.scenes).flatMap((/** @type {any} */ sc) => sc.chapters.flatMap((/** @type {any} */ ch) => ch.beats.flatMap((/** @type {any} */ b) => b.do ?? [])))
    .map((/** @type {any} */ d) => d.click).filter((/** @type {any} */ c) => typeof c === 'string');
  const clicks = pressed.filter((/** @type {string} */ c) => c.startsWith('build:'))
    // A part a scene clicks is pressed as the page presses it (resolution-view.js press): the circuit's fixtures part runs every fixture.
    .map((/** @type {string} */ c) => (c === 'build:part:fixtures' ? 'run-fixtures' : c.slice(6).split(':')[0]));
  return {
    // Build's own: each press by the name its scenes press (a press may share a scenario's name, as run-fixtures does), and the need each
    // press that runs a provider waits on, by the id the needs data fixes for it (a need may share a scenario's name, as generate-fixtures
    // does). Its toolbar holds no tiles since the design's 1e3cfd13, so no kind of a tile's is its own.
    'js/build.js': new Set([...clicks, ...D.needs.map((/** @type {any} */ n) => n.id)]),
    // The native workspace's own: each press by the name its scenes press (a press may share a scenario's name, as keep-native does), and the
    // need each press waits on, as Build's.
    'js/native.js': new Set([...pressed.filter((/** @type {string} */ c) => c.startsWith('nat:')).map((/** @type {string} */ c) => c.slice(4).split(':')[0]), ...D.needs.map((/** @type {any} */ n) => n.id)]),
    // The console's parts: each drawn by its kind, as each view tones the kinds it draws (console/data/views.json), and lit in a phase its
    // circuit contract fixes.
    '../console-layout.js': new Set([...Object.values(consoleViews.tones).flatMap((t) => Object.keys(t)), ...lights[1].split('|')]),
  };
}

test('no module names, as a literal, anything the data holds', () => {
  const ids = held(), own = ownNames();
  /** @type {string[]} */ const found = [];
  for (const f of MODULES) {
    const mine = own[f] ?? new Set();
    fs.readFileSync(new URL(f, AGENT), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
      for (const m of l.matchAll(/'([^'\\]{2,200})'|"([^"\\]{2,200})"|`([^`\\$]{2,200})`/g)) { const v = m[1] ?? m[2] ?? m[3]; if (ids.has(v) && !mine.has(v)) found.push(`${f}:${i + 1} names ${v}, which the data holds`); }
    });
  }
  assert.deepEqual(found, []);
});

test('every glyph goes by its role, and every glyph the data names is in the console\'s sprite', () => {
  const sprite = new Set(iconNames), roles = new Set(Object.entries(D.glyphs).filter(([k]) => !k.startsWith('$')).map(([, v]) => v));
  /** @type {string[]} */ const found = [];
  for (const f of GLYPHED) {
    fs.readFileSync(new URL(f, AGENT), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
      for (const m of l.matchAll(/\bicon\(\s*['"`]([a-z0-9-]+)['"`]|href="#i-([a-z0-9-]+)"/g)) found.push(`${f}:${i + 1} writes the glyph ${m[1] ?? m[2]} where its role goes`);
    });
  }
  assert.deepEqual(found, []);
  const glyphs = new Set([...roles, ...D.look.camera.controls]);
  (function walk(/** @type {any} */ x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(walk); for (const [k, v] of Object.entries(x)) { if (k === 'glyph' && typeof v === 'string') glyphs.add(v); else walk(v); } })({ s: D.surface, o: D.obligations, d: D.dispositions, a: D.acts, p: D.project, sc: D.scenes });
  assert.deepEqual([...glyphs].filter((g) => !sprite.has(g)), [], 'glyphs the console\'s sprite does not have');
});

test('no scenario\'s SEJ reads an operation by its position', () => {
  /** @type {string[]} */ const found = [];
  for (const r of D.project.revisions) {
    const s = { rev: r.id, observed: [r.id], resolved: [r.id], inScope: D.obligations.obligations.map((/** @type {any} */ o) => o.id).filter((/** @type {string} */ id) => !D.assembly.members.includes(id)), members: D.assembly.members, supplied: D.obligations.supplied.map((/** @type {any} */ x) => x.id), accepted: {} };
    for (const sc of R.document(s).scenarios) {
      (function walk(/** @type {any} */ x, /** @type {string} */ at) {
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x)) return x.forEach((y, i) => walk(y, `${at}[${i}]`));
        if (x.op === 'path' && typeof x.path === 'string' && /(^|\.)(operations|steps|ops)(\.|\[)\d/.test(x.path)) found.push(`${r.id} ${sc.id} ${at}: reads ${x.path}`);
        for (const [k, v] of Object.entries(x)) walk(v, `${at}.${k}`);
      })(scenarioSej(D, sc), sc.id);
    }
  }
  assert.deepEqual(found, []);
});
