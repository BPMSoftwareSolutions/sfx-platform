// @ts-check
/**
 * Project code's own address, for every project: the data resolution-view.js draws (the views the replay plays), put together from what the
 * page serves and what it read of the project, and nothing else.
 *
 *   - Served: the experience's documents (agent/registry.json, frontend/data/resolution/), the language profiles, the shared engine's
 *     kernels and drawing, and the one navigation.
 *   - Read: the project's record and its code, as the conversation keeps it. The commit it was imported from names it only while every file
 *     the import pinned is still there with the same bytes; otherwise the revision is named by the digest of its code.
 *
 * Nothing is typed and nothing is simulated. A revision nobody has read has no circuits until the agent's Transform reads it. Nothing is
 * declared until the catalogue declares it. Each need the page isn't served (data/resolution/needs.json) is named as that need, never drawn
 * as a refusal.
 *
 *   projectExperience(project) → D   initial(D, D.start) · shellHtml(D, s) · apply(D, s, t), as resolution-view.js takes them
 */
import { W as A } from './data.js';
import { W as MW } from '../../workbench/js/data.js';
import { J } from '../../sej/js/data.js';
import { navigation as N } from '../../shell-data.js';
import { languageOf, valuesOf } from './syntax.js';
import { sha256, canonical } from '../../sej/js/declaration.js';

/**
 * @param {{ id: string, name: string, glyph: string, entry: string | null, code: Record<string, string>,
 *   from: { repo: string | null, commit: string, sources: { path: string, digest: string }[] } | null, served?: string[] }} p the project as
 *   the page read it: its code, and the import that pinned its files, if any; and the needs the page is served: none, until a need's
 *   capability is wired to this page
 */
export function projectExperience(p) {
  const surface = A.resolutionSurface, paths = surface.workspace.paths, L = A.languages.languages;
  const { $schema: _, ...reading } = A.resolutionReading;
  const names = Object.keys(p.code).sort();
  const code = Object.fromEntries(names.map((f) => [f, p.code[f]]));
  // Only an import whose every pinned file still stands, byte for byte, names the commit.
  // A kept edit line ends with LF, so a file that differs only by that added final LF stands as imported (project.js projectFrom).
  const stands = (/** @type {string | undefined} */ t, /** @type {string} */ d) => typeof t === 'string' && (sha256(t) === d || (t.endsWith('\n') && sha256(t.slice(0, -1)) === d));
  const pinned = !!p.from?.sources.length && p.from.sources.every((f) => stands(code[f.path], f.digest));
  const commit = pinned && p.from ? p.from.commit : null, digest = sha256(canonical(code));
  // The revision as it stands: no reading has answered it, so it holds no circuits yet.
  const rev = { id: digest, n: 1, label: commit ? commit.slice(0, 8) : digest.slice(7, 15), taken: { file: digest, bytes: null, reported: null } };
  const entry = p.entry && p.entry in code ? p.entry : null;
  const scene = A.resolutionUses.uses[0].scene;
  const origins = Object.fromEntries(names.map((f) => [f, { path: f, from: 1, to: code[f].split('\n').length }]));
  const served = new Set(p.served ?? []), needs = A.resolutionNeeds.needs;
  // What each verb and view waits on, while the page isn't served it: Transform on the agent's turn (the experience contract's consumer of
  // kind agent), the Rules view on the resolver the ruleset names.
  const waiting = (/** @type {string | undefined} */ by) => needs.find((/** @type {any} */ n) => by && n.by.includes(by) && !served.has(n.id)) ?? null;
  const turn = A.resolutionExperience.consumers.find((/** @type {any} */ c) => c.kind === 'agent')?.id;
  // The catalogue's commands Transform takes: every capability or agent of the experience contract that a need of its scene names.
  const catalogued = new Set(A.resolutionExperience.consumers.filter((/** @type {any} */ c) => ['capability', 'agent'].includes(c.kind)).map((/** @type {any} */ c) => c.id));
  const takes = [...new Set(needs.filter((/** @type {any} */ n) => n.beats.some((/** @type {string} */ b) => b.startsWith(`${scene}#`))).flatMap((/** @type {any} */ n) => n.by).filter((/** @type {string} */ id) => catalogued.has(id)))];
  return {
    project: {
      id: p.id, name: p.name, glyph: p.glyph, reading, environment: null, repairs: [],
      from: { repo: commit ? p.from?.repo ?? null : null, commit, entry, files: names.map((f) => ({ path: f, language: languageOf(L, f) ?? valuesOf(L) })) },
      revisions: [rev],
    },
    taken: { [rev.taken.file]: { modules: [] } }, edits: {}, evidence: { sets: [] },
    obligations: { obligations: [], cases: [], supplied: [] }, inference: { inferences: [], accounts: [] }, wording: { scenarios: {} },
    assembly: { members: [], runs: { traces: [] } }, output: { records: [] },
    resolver: null, ruleset: { ...A.resolutionRuleset, digest: null }, fixtures: { fixtures: [] },
    dispositions: A.resolutionDispositions, acts: A.resolutionActs.acts,
    cm: { ...MW, kernels: { kernels: J.kernels.kernels, profiles: J.kernels.profiles }, models: { providers: [] }, sej: J.sej, strip: MW.surface.panels.strip, panels: MW.surface.panels },
    languages: L, code, review: { revision: rev.id, parts: {}, origins, words: A.resolutionSourceReview.words },
    surface, look: A.resolutionLook, glyphs: A.resolutionGlyphs, uses: A.resolutionUses.uses, needs,
    waits: { transform: waiting(turn), [surface.views[1].id]: waiting(A.resolutionRuleset.capability) }, turn: needs.find((/** @type {any} */ n) => n.by.includes(turn)),
    takes: { transform: takes },
    // It opens on its entry file, from the repository, with nothing done: no file at all where the project names none it holds.
    scenes: { [scene]: { id: scene, start: { view: surface.views[0].id, rev: rev.id, file: entry ? `${paths.repository}/${entry}` : '' }, chapters: [] } },
    start: scene,
    shell: { places: N.places, bar: N.bar, status: N.status, session: N.session, trail: N.trail, dock: N.dock, rail: N.rail },
  };
}
