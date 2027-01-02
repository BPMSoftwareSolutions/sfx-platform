// @ts-check
/**
 * An engineer's own project in the language they already use, at Project code's own address: what makes it, what it opens as and what of it is
 * kept (docs/frontend-kernel/project-scenarios.md). It is drawn by the workspace the nine scenes play in (js/native.js, js/native-draw.js),
 * from the words, templates and binding rules the page serves and the project's own files, and nothing else.
 *
 *   - Made: the files its language's template writes, beside a manifest that names the project, its language and the name its files were
 *     written with. Nothing of a language is named here.
 *   - Open: on its first file, with what this device typed and hadn't saved standing in its file, marked unsaved.
 *   - Kept: a file only once the engineer saves it, or once a binding writes it. What is typed meanwhile stays on this device.
 *
 * What is typed in the finder is searched for in the sources the page reads (js/native-search.js). The rule reader, the walkthrough and the
 * recording are no part of it until the provider each need names is served (data/resolution/needs.json): a press that waits on one says which.
 *
 *   nativeLanguages() · nativeProjectIn(files) · newNativeFiles(id, language, name) · nativeScene() · nativeData(asked)
 *   nativeOpened(D, s, typed) · nativeChanges(D, s, kept) · typedOf(D, s)
 */
import { W as A } from './data.js';
import { filesOf, fileOf, natStart, projectOf, splitKey, unsavedOf } from './native.js';
import { languageOf, valuesOf } from './syntax.js';

const MANIFEST = A.resolutionSurface.workspace.paths.manifest;
/** The documents each language is served as, by the language each says it is: its template and its binding's rules (agent/registry.json). @param {string} as */
const byLanguage = (as) => Object.fromEntries(Object.entries(A).filter(([k]) => k.startsWith(as) && k !== as).map(([, d]) => [d.language, d]));
const WORDS = { ...A.resolutionNative, templates: byLanguage('resolutionNativeTemplate'), bindings: byLanguage('resolutionNativeBinding') };

/** The languages a new project starts in, in the order the workspace's words list them, each with what its template is called. @returns {{ id: string, word: string }[]} */
export const nativeLanguages = () => A.resolutionNative.templates.map((/** @type {string} */ id) => ({ id, word: WORDS.templates[id].word }));
/** The scene a project of the engineer's own opens in: the one whose feature takes the workspace's request. @returns {string} */
export const nativeScene = () => A.resolutionExperience.features.find((/** @type {any} */ f) => f.feature.input.contract === A.resolutionNative.contracts.projectRequest).scene;

/** What the page reads names, painting and templates from before a project stands. */
const served = { native: WORDS, languages: A.languages.languages };
/** A project's files as the workspace holds them: each text with the language it is painted in, its manifest left out. @param {Record<string, string>} files */
const held = (files) => Object.fromEntries(Object.entries(files).filter(([path]) => path !== MANIFEST).map(([path, text]) => [path, { language: languageOf(served.languages, path) ?? valuesOf(served.languages), text }]));

/**
 * Whether a project is one of the engineer's own in a language served here: its manifest names the language and the project, and at least one
 * file is there to open. It is never Build's manifest, which names an interface, nor the Frontend kernel's declaration.
 * @param {Record<string, any>} files @returns {{ language: string, named: string } | null}
 */
export function nativeProjectIn(files) {
  let m;
  try { m = typeof files[MANIFEST] === 'string' ? JSON.parse(files[MANIFEST]) : null; } catch { return null; }
  if (!m || typeof m !== 'object' || typeof m.project !== 'string' || typeof m.name !== 'string' || !Object.hasOwn(WORDS.templates, m.language ?? '')) return null;
  const found = held(files), P = projectOf(served, { language: m.language, name: m.name, files: found });
  return found[P.entry] ? { language: m.language, named: m.name } : null;
}

// @capability:start-project.v1 @scenario:start-language
/** The files a new project starts with: its language's template, written with its name, and the manifest that names it by the id identity
 * just issued. @param {string} id @param {string} language @param {string} name @returns {Record<string, string>} */
export function newNativeFiles(id, language, name) {
  const P = projectOf(served, { language, name });
  return { [MANIFEST]: `${JSON.stringify({ project: id, language, name }, null, 2)}\n`, ...Object.fromEntries(Object.entries(P.files).map(([path, f]) => [path, f.text])) };
}

/**
 * What the workspace reads in place of the design's demonstration: the page's own words and rules, this project, the finder's sources with no
 * match read yet, and no rule, walkthrough or recording until what answers each is served. @param {{ id: string, name: string, language: string, named: string, files: Record<string, string> }} p
 */
export const nativeData = ({ id, name, language, named, files }) => ({ ...WORDS, projects: { [id]: projectOf(served, { id, language, name, named, files: held(files) }) },
  circuits: {}, finds: true, index: { sources: WORDS.sources, entries: [] }, same: [], opens: null, rule: null, walk: null, recording: null });

// @capability:open-saved-project.v1 @scenario:open-own-language
// @capability:open-native-project.v1 @scenario:open-existing @scenario:return-unsaved
/** The project open on its first file. What this device typed and hadn't saved stands in its file, unless the file is saved as that, or is no
 * longer there. @param {any} D @param {any} s @param {Record<string, string>} typed each text by its path */
export function nativeOpened(D, s, typed) {
  const P = /** @type {any} */ (Object.values(D.native.projects)[0]), key = `${P.id}/${P.entry}`;
  const docs = Object.fromEntries(Object.entries(typed).filter(([path, text]) => P.files[path] && P.files[path].text !== text).map(([path, text]) => [`${P.id}/${path}`, text]));
  return { ...s, nat: { ...natStart(), project: P.id, tabs: [key], front: key, docs } };
}

// @capability:open-native-project.v1 @scenario:edit-source
/**
 * What a press changed of the files the project keeps: each file as it was last saved, and each one a binding wrote, beside what is kept
 * now. What is only typed is no change yet. Pure. @param {any} D @param {any} s @param {{ files: Record<string, string>, paths: string[] } | null} kept null as it opens
 * @returns {{ kept: { files: Record<string, string>, paths: string[] }, changed: Record<string, string | null> }}
 */
export function nativeChanges(D, s, kept) {
  const n = s.nat, id = Object.keys(D.native.projects)[0], P = D.native.projects[id];
  const now = Object.fromEntries(filesOf(D, n, id).map((path) => [path, n.saved[`${id}/${path}`] ?? n.written?.[`${id}/${path}`]?.text ?? P.files[path].text]));
  const was = kept?.files ?? Object.fromEntries(Object.entries(P.files).map(([path, f]) => [path, /** @type {any} */ (f).text]));
  /** @type {Record<string, string | null>} */ const changed = {};
  for (const [path, text] of Object.entries(now)) if (was[path] !== text) changed[path] = text;
  for (const path of Object.keys(was)) if (!(path in now)) changed[path] = null;
  return { kept: { files: now, paths: Object.keys(now) }, changed };
}
/** What is typed in the project and not saved, each text by its path. @param {any} D @param {any} s @returns {Record<string, string>} */
export const typedOf = (D, s) => Object.fromEntries(unsavedOf(D, s.nat).filter((key) => splitKey(key)[0] in D.native.projects).map((key) => [splitKey(key)[1], /** @type {any} */ (fileOf(D, s.nat, key)).text]));
