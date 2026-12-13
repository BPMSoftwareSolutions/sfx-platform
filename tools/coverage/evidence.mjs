// @ts-check
/**
 * Each tool's piece of a plan's coverage ledger (docs/coverage/evidence.schema.json), written when the tool runs with SFX_COVERAGE=<plan>
 * (docs/coverage/README.md). A tool asks for a recorder; with no plan named it gets null and records nothing, so a run without coverage costs
 * nothing. A recorder keeps every line it is told as the run's log, and on the process's exit writes .coverage/<plan>/<run>.log and
 * .coverage/<plan>/pieces/<run>.json: the run (its tool, client, times, log by SHA-256 and whether the process passed) and every item it
 * evidenced. tools/coverage/coverage.mjs collects the pieces into the ledger and verifies it.
 *
 *   recorder({ id, tool, client })    null unless SFX_COVERAGE names a plan whose map docs/coverage/<plan>.json is there
 *   r.say(line)                        a line of the run's log
 *   r.file(rel, bytes)                 a file of the run's, written under .coverage/<plan>/, named by its path from the root and its SHA-256
 *   r.beat(id, { held, hooks, view })  a beat replayed: held, each hook the map names found or missing, the view data's digest
 *   r.capture(id, entry)               a capture shot: { screenshot, console: { errors, warnings, log }, admitted, kernels? }
 *   r.panel(key, entry)                a panel's handle and variable: { capture, handle, variable, fixed }
 *   r.contract(key, entry)             a design contract held: { file, held, documents }
 *   r.style(key, entry)                a design stylesheet carried: { file, carried }
 *
 * And for a replay: hooksOf(act), the hooks an act names as the map names them, and playScene(o), a scene played through the page's own step
 * with each beat's evidence, ready for r.beat.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sha = (/** @type {string | Buffer} */ b) => crypto.createHash('sha256').update(b).digest('hex');
/** The digest of a screen as drawn. @param {string} html */
export const viewDigest = (html) => `sha256:${sha(html)}`;

/** The fields of a scene's act that name a target on the screen, as the design's map generator reads them. */
export const TARGETS = ['click', 'hover', 'type', 'select', 'choose', 'menu'];
/** The hooks an act names, as the map names them: each target, and what it pastes. @param {any} a */
export function hooksOf(a) {
  const out = TARGETS.filter((k) => typeof a[k] === 'string').map((k) => a[k]);
  if (typeof a.paste === 'string') out.push(a.paste);
  return out;
}

/** Each beat of a scene, in order, with the id the map names it by. @param {string} design @param {any} scene */
export const beatIdsOf = (design, scene) => scene.chapters.flatMap((/** @type {any} */ ch) => ch.beats.map((/** @type {any} */ b) => ({ b, id: `${design}/${scene.id}/${ch.id}/${b.id}` })));

/**
 * A scene played through a page's own step, beat by beat, with each beat's evidence as the map names it (<design>/<scene>/<chapter>/<beat>):
 * held when every act played on a clean screen and the screen it leaves is clean, and each hook found or missing on the screen the state
 * before its act draws. A scene stops
 * at the first act it cannot do; the beats after it are not played and have no evidence.
 * An act whose target is drawn elsewhere goes its way there first where the page gives one (way), as the design's player does.
 * @param {{ design: string, scene: any, start: () => any, screen: (S: any) => string, way?: (S: any, a: any) => any, act: (S: any, a: any, html: string) => any,
 *   found: (html: string, hook: string) => boolean, clean?: (html: string) => string | null }} o
 * @returns {{ beats: { id: string, held: boolean, hooks: Record<string, 'found' | 'missing'>, view?: string }[], stopped: string | null, S: any,
 *   after: Record<string, any> }} after: the state after each beat that held, by the scene's own beat id
 */
export function playScene(o) {
  const out = [];
  /** @type {Record<string, any>} */
  const after = {};
  let S, stopped = null;
  try { S = o.start(); } catch (e) { return { beats: [], stopped: `its start: ${/** @type {Error} */ (e).message}`, S: null, after }; }
  for (const ch of o.scene.chapters) for (const b of ch.beats) {
    const id = `${o.design}/${o.scene.id}/${ch.id}/${b.id}`;
    /** @type {Record<string, 'found' | 'missing'>} */
    const hooks = {};
    let held = true;
    for (const a of b.do ?? []) {
      let html;
      try { if (o.way) S = o.way(S, a); } catch (e) { stopped = `${id}: ${/** @type {Error} */ (e).message}`; held = false; break; }
      try { html = o.screen(S); } catch (e) { stopped = `${id}: the screen before it throws ${/** @type {Error} */ (e).message}`; held = false; break; }
      for (const h of hooksOf(a)) if (hooks[h] !== 'found') hooks[h] = o.found(html, h) ? 'found' : 'missing';
      const dirty = o.clean?.(html) ?? null;
      if (dirty) { stopped = `${id}: the screen before it draws ${dirty}`; held = false; break; }
      try { S = o.act(S, a, html); } catch (e) { stopped = `${id}: ${/** @type {Error} */ (e).message}`; held = false; break; }
    }
    // A hook of an act the beat never reached was not found.
    for (const a of b.do ?? []) for (const h of hooksOf(a)) hooks[h] ??= 'missing';
    // The screen the beat leaves is held too, so the last beat of a scene is held as every other is.
    let view;
    if (held) {
      try {
        const html = o.screen(S), dirty = o.clean?.(html) ?? null;
        if (dirty) { stopped = `${id}: the screen it leaves draws ${dirty}`; held = false; } else view = viewDigest(html);
      } catch (e) { stopped = `${id}: the screen after it throws ${/** @type {Error} */ (e).message}`; held = false; }
    }
    out.push({ id, held, hooks, ...(view ? { view } : {}) });
    if (!held) return { beats: out, stopped, S, after };
    after[b.id] = S;
  }
  return { beats: out, stopped, S, after };
}
/** A path from sfx-platform's root, with forward slashes. @param {string} p */
export const fromRoot = (p) => path.relative(ROOT, p).split(path.sep).join('/');

/**
 * @param {{ id: string, tool: string, client?: 'node' | 'web' | 'desktop', plan?: string }} o
 */
export function recorder(o) {
  const plan = o.plan ?? process.env.SFX_COVERAGE;
  if (!plan) return null;
  if (!/^[a-z0-9][a-z0-9-]*$/.test(plan) || !fs.existsSync(path.join(ROOT, 'docs/coverage', `${plan}.json`))) throw new Error(`SFX_COVERAGE names ${plan}, which has no map in docs/coverage`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(o.id)) throw new Error(`A run's id is a slug: ${o.id}`);
  const dir = path.join(ROOT, '.coverage', plan), started = new Date().toISOString();
  /** @type {string[]} */
  const lines = [];
  /** @type {Record<string, Record<string, any>>} */
  const items = { beats: {}, captures: {}, panels: {}, contracts: {}, styles: {} };
  let written = false;
  const put = (/** @type {string} */ kind, /** @type {string} */ key, /** @type {any} */ e) => {
    if (items[kind][key]) lines.push(`again: ${kind} ${key}, the later kept`);
    items[kind][key] = { run: o.id, ...e };
  };
  const r = {
    plan,
    dir,
    say: (/** @type {string} */ line) => { lines.push(line); },
    /** @param {string} rel the file's path under .coverage/<plan>/ @param {string | Buffer} bytes */
    file(rel, bytes) {
      const p = path.join(dir, rel);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, bytes);
      return { path: fromRoot(p), sha256: sha(bytes) };
    },
    /** @param {string} id @param {{ held: boolean, hooks: Record<string, 'found' | 'missing'>, view?: string }} e */
    beat(id, e) { put('beats', id, e); lines.push(`beat ${id}: ${e.held ? 'held' : 'did not hold'}${Object.entries(e.hooks).filter(([, v]) => v !== 'found').map(([h]) => `, hook ${h} missing`).join('')}`); },
    /** @param {string} id @param {any} e */
    capture(id, e) { put('captures', id, e); lines.push(`capture ${id}: ${e.console.errors} errors, ${e.console.warnings} warnings, ${e.admitted.length} admitted`); },
    /** @param {string} key @param {any} e */
    panel(key, e) { items.panels[key] = e; lines.push(`panel ${key}: handle ${e.handle}, ${e.variable}${e.fixed ? ', fixed' : ''}`); },
    /** @param {string} key @param {any} e */
    contract(key, e) { items.contracts[key] = e; lines.push(`contract ${key}: ${e.held ? 'held' : 'not held'} by ${e.documents} documents (${e.file})`); },
    /** @param {string} key @param {any} e */
    style(key, e) { items.styles[key] = e; lines.push(`style ${key}: ${e.carried ? 'carried' : 'not carried'} (${e.file})`); },
    /** Write the piece now, as the run ends. @param {boolean} passed */
    finish(passed) {
      if (written) return;
      written = true;
      const log = r.file(`${o.id}.log`, `${lines.join('\n')}\n${passed ? 'passed' : 'failed'}\n`);
      const run = { id: o.id, tool: o.tool, client: o.client ?? 'node', started, ended: new Date().toISOString(), log, passed };
      fs.mkdirSync(path.join(dir, 'pieces'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'pieces', `${o.id}.json`), `${JSON.stringify({ run, ...items }, null, 1)}\n`);
    },
  };
  // A test file's process exits non-zero when any of its tests fails: the run passed only when it exits 0.
  process.on('exit', (code) => r.finish(code === 0 && !process.exitCode));
  return r;
}
