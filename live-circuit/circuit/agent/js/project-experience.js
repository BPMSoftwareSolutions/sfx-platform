// @ts-check
/**
 * Project code's own address, for every project: the data resolution-view.js draws (the views the replay plays), put together from what the
 * page serves and what it read of the project, and nothing else.
 *
 *   - Served: the experience's documents (agent/registry.json, frontend/data/resolution/), the language profiles, the shared engine's
 *     kernels and drawing, and the one navigation.
 *   - Read: the project's record, and the repository's files at the commit it was imported from, each in the language the reading gave it.
 *     A project with no repository holds its own files as they're kept.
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

/**
 * @param {{ id: string, name: string, glyph: string, repo: string | null, commit: string | null, entry: string | null,
 *   files: { path: string, text: string, language?: string | null }[], served?: string[] }} p the project as the page read it, and the
 *   needs it is served: none, until a need's capability is wired to this page
 */
export function projectExperience(p) {
  const surface = A.resolutionSurface, paths = surface.workspace.paths, words = surface.workspace.words, L = A.languages.languages;
  const { $schema: _, ...reading } = A.resolutionReading;
  const files = [...p.files].sort((a, b) => a.path.localeCompare(b.path));
  const code = Object.fromEntries(files.map((f) => [f.path, f.text]));
  // The revision as imported: its commit names it. No reading has answered it, so it holds no circuits yet.
  const rev = { id: p.commit ?? 'draft', n: 1, label: p.commit ? p.commit.slice(0, 8) : words.draft, taken: { file: 'imported', bytes: null, reported: null } };
  const entry = p.entry && p.entry in code ? p.entry : null;
  const scene = A.resolutionUses.uses[0].scene;
  const origins = Object.fromEntries(files.map((f) => [f.path, { path: f.path, from: 1, to: f.text.split('\n').length }]));
  const served = new Set(p.served ?? []), needs = A.resolutionNeeds.needs;
  // What each verb and view waits on, while the page isn't served it: Transform on the agent's turn (the experience contract's consumer of
  // kind agent), the Rules view on the resolver the ruleset names.
  const waiting = (/** @type {string | undefined} */ by) => needs.find((/** @type {any} */ n) => by && n.by.includes(by) && !served.has(n.id)) ?? null;
  const turn = A.resolutionExperience.consumers.find((/** @type {any} */ c) => c.kind === 'agent')?.id;
  return {
    project: {
      id: p.id, name: p.name, glyph: p.glyph, reading, environment: null, repairs: [],
      from: { repo: p.repo, commit: p.commit, entry, files: files.map((f) => ({ path: f.path, language: f.language || languageOf(L, f.path) || valuesOf(L) })) },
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
    waits: { transform: waiting(turn), [surface.views[1].id]: waiting(A.resolutionRuleset.capability) },
    // It opens on its entry file, from the repository, with nothing done: no file at all where the project names none it holds.
    scenes: { [scene]: { id: scene, start: { view: surface.views[0].id, rev: rev.id, file: entry ? `${paths.repository}/${entry}` : '' }, chapters: [] } },
    start: scene,
    shell: { places: N.places, bar: N.bar, status: N.status, session: N.session, trail: N.trail, dock: N.dock, rail: N.rail },
  };
}
