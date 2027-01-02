// @ts-check
/**
 * Project code's own screens and the reading of a project's files, pure as js/frontend.js is: a state and the data in, HTML out. A project's
 * code opens in its workspace (js/resolution-view.js). What is drawn here is what stands where no workspace does: the projects to choose
 * from with New project (start-project.v1.feature), and a project that was read whose workspace couldn't be drawn (work-in-project.v1.feature
 * workspace-unopened), which says why, what is safe, what isn't saved yet, and opens it again on a press. Every word is data/ide.json's.
 *
 *   projectView(view) · projectAddress(project, view) · ideInitial(D, at) · ideAdd(S, added) · ideTargets(D, S, out)
 *   ideScreen(D, S) · ideChoose(D, S) · startWaits(D, S) · startRequest(D, S) · selectShown(D, form)
 *   readProjectCode(id, body, base) · foldEdits(files, edits) · projectChangeProblem(change, index) · projectSaveProblem(id, conversation, body, changes)
 */
import { fill } from '../../sej/js/model.js';
import { icon } from '../../workbench/js/lens.js';
import { problems } from '../../contract-check.js';
import { contracts as held, W as A } from './data.js';
import { buildsHtml } from './project-builds.js';
import { nativeLanguages } from './native-project.js';
import { MAKER, alikeHtml, listTargets, projectListHtml, sourceOf } from './project-list.js';
import { resolutionPage } from './resolution-view.js';

/** The two project addresses are the surface's. Unknown views start at Assembly. @param {any} view */
export const projectView = view => A.resolutionSurface.views.find(v => v.id === view) ?? A.resolutionSurface.views[0];
/** @param {string} project @param {string} view */
export const projectAddress = (project, view) => A.resolutionSurface.address.replace('{project}', encodeURIComponent(project)).replace('{view}', projectView(view).id);

/** @param {any} v */
const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {string} t @param {string} inner @param {string} [cls] @param {string} [label] @param {boolean} [off] */
const btn = (t, inner, cls = '', label = '', off = false) => `<button type="button" class="${cls}" data-t="${esc(t)}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}${off ? ' disabled' : ''}>${inner}</button>`;
/** A glyph that guides: the shared chip with its popup, on hover or keyboard focus, themed, with no script. @param {string} g @param {string} title @param {string} [about] @param {string} [cls] @param {string} [t] */
const guide = (g, title, about = '', cls = '', t = '') => `<span class="chips fk-g"><span class="chip ${cls}" tabindex="0" aria-label="${esc(title)}"${t ? ` data-t="${esc(t)}"` : ''}>${icon(g)}<span class="chip-w">${esc(title)}</span><span class="pop" role="tooltip"><b>${esc(title)}</b>${about ? `<span>${esc(about)}</span>` : ''}</span></span></span>`;

// ------------------------------------------------------------------ state

/** A project opened at its address: its files as they're kept, with what this device hasn't kept yet. @param {any} D @param {{ project: string, view?: string | null }} at */
export function ideInitial(D, at) {
  const P = D.projects[at.project];
  return { project: P.id, view: projectView(at.view).id, files: P.texts };
}
/** One edit made to the files: a file written whole, or one place in it found and replaced. @param {Record<string, string>} files @param {any} e */
function edit(files, e) {
  if (e.write) return { ...files, [e.file]: `${e.write.join('\n')}\n` };
  if (e.drop) { const { [e.file]: _, ...rest } = files; return rest; }
  const text = Object.hasOwn(files, e.file) ? files[e.file] : '', find = e.find.join('\n');
  const start = text.indexOf(find);
  if (!find || start < 0 || text.indexOf(find, start + find.length) >= 0)
    throw new Error(matchProblem(e.file));
  return { ...files, [e.file]: text.replace(find, () => e.put.join('\n')) };
}
/** Files added to a project's own, each in place of the one that stands at its path. @param {any} S @param {Record<string, string>} added */
export const ideAdd = (S, added) => ({ ...S, ide: { ...S.ide, files: { ...S.ide.files, ...added } } });
/** The files with each edit folded over them in order: the draft, from what a project holds and its edit lines. @param {Record<string, string>} files @param {any[]} edits */
export const foldEdits = (files, edits) => edits.reduce(edit, files);

// A read identifies one project. Only its individual files can be recovered
// independently. Never interpolate validator messages containing rejected data.
const projectSchema = held.get('contracts/project-code.schema.json');
const changeSchema = projectSchema.properties.changes.items;
/** @param {string} path */
const matchProblem = path => `${path} requires one matching passage. Correct the search text or save the whole file again.`;
/** @param {any} change @param {number} index */
export function projectChangeProblem(change, index) {
  const [failure] = problems(changeSchema, change);
  if (!failure) return '';
  const file = change?.file;
  if (typeof file !== 'string' || problems(changeSchema.properties.file, file).length) {
    const name = typeof file === 'string' && file ? ' (' + file.slice(0, 200) + ')' : '';
    return `Edit ${index + 1}${name} needs a valid file path. Use up to 200 letters, digits, dots, dashes, underscores or folder separators.`;
  }
  const field = /^\$\.(write|find|put)\b/.exec(failure)?.[1];
  if (field) return `${file} needs a nonempty list of text lines for ${field}. Correct the lines and save the file again.`;
  if (failure.startsWith('$.fixtures')) return `${file} needs fixtures with valid IDs. Give each fixture a lowercase ID and save again.`;
  return `${file} has an invalid edit. Save a whole file, one find and replace pair, or a deletion without extra fields.`;
}

/** Validate the envelope before using even one edit. Quarantine a failed
 * path including any base file or earlier edits. Never bind a partial file.
 * @param {string} id @param {any} body @param {Record<string,string>} base */
export function readProjectCode(id, body, base) {
  if (body?.projectId !== id || !Array.isArray(body.changes) ||
      problems(projectSchema, { ...body, changes: [] }).length) return null;
  /** @type {Map<string, string>} */
  const issues = new Map();
  /** @type {any[]} */
  const changes = [];
  let files = base;
  for (const [i, change] of body.changes.entries()) {
    const path = change?.file;
    if (issues.has(path)) continue;
    const problem = projectChangeProblem(change, i);
    if (problem) issues.set(typeof path === 'string' ? path : '#' + i, problem);
    else {
      try {
        files = edit(files, change);
        changes.push(change);
      } catch {
        issues.set(path, matchProblem(path));
      }
    }
  }
  if (issues.size) {
    files = { ...files };
    for (const path of issues.keys()) delete files[path];
  }
  return { files, edits: changes.filter(e => !issues.has(e.file)), issues };
}

/** A receipt alone cannot confirm the next open. Compare the exact stored
 * lines, including whitespace and empty lines, through the normal reader.
 * @param {string} id @param {string} conversation @param {any} body @param {any[]} changes */
export function projectSaveProblem(id, conversation, body, changes) {
  const read = readProjectCode(id, body, {});
  if (!read || !conversation || body.conversationId !== conversation)
    return 'The saved project could not be confirmed. Reload the project and check your changes before retrying.';
  for (const change of changes) {
    const path = change.file, issue = read.issues.get(path);
    if (issue) return issue;
    if (change.drop ? !read.edits.some(e => e.file === path && e.drop) || Object.hasOwn(read.files, path)
        : read.files[path] !== change.write.join('\n') + '\n')
      return `${path} differs from the submitted edit. Reload the project and compare your changes before retrying.`;
  }
  return '';
}

// ------------------------------------------------------------------ the screens

/** Every part these screens draw a press on. @param {any} D @param {any} S @param {Set<string>} out */
export function ideTargets(D, S, out) {
  if (S.screen !== 'ide') return;
  // A project whose workspace couldn't be drawn: the list of projects, and the project again until that press is taken.
  if (S.ide) {
    out.add('view:ide');
    if (!D.unopened.again) out.add('open:again');
    return;
  }
  if (!D.places) return;
  // With no project chosen, New project (start-project.v1.feature): its name, each start offered, how new software's user reaches it, and
  // Create once it says what to make.
  out.add('input:project-name');
  listTargets(D, S, out);
  for (const id of startsOf(D)) out.add(`start:${id}`);
  for (const id of PURPOSES) out.add(`purpose:${id}`);
  if (startOf(D, S) === 'software') for (const i of A.resolutionBuild.interfaces) out.add(`sej:reach:${i.id}`);
  if (startOf(D, S) === 'estate' && D.making !== true && matchingEstateChoices(D, S.form).length) out.add('estate:shown');
  if (startRequest(D, S) && D.making !== true && !D.github?.busy) out.add('project:create');
}

/** A project's code: its workspace, or, where that couldn't be drawn, why. @param {any} D @param {any} S */
export const ideScreen = (D, S) => (D.resolution ? resolutionPage(D.resolution, S.resolution) : unopenedHtml(D, S));
/**
 * A project that was read and whose workspace couldn't be drawn (workspace-unopened): what failed, that what was saved is safe, the files
 * whose changes aren't saved yet and where they are kept, and the press that opens it again. @param {any} D @param {any} S
 */
function unopenedHtml(D, S) {
  const W = D.ide.projects.unopened, P = D.projects[S.ide.project], U = D.unopened, { left = 0, onPage = false } = D.keeping ?? {};
  const line = (/** @type {string} */ g, /** @type {string} */ words) => `<p class="ed-note">${icon(g)}<span>${esc(words)}</span></p>`;
  const again = U.again ? `<p class="ed-note" role="status">${icon('stopwatch')}<span>${esc(W.opening)}</span></p>`
    : `<div class="fk-ns-go">${btn('open:again', `${icon('replay')}<span>${esc(W.again)}</span>`, 'act primary')}</div>`;
  return `<div class="fk-page fk-idpage"><section class="fk-idp fk-idchoose" aria-label="${esc(P.name)}"><header class="fk-idh">${icon(P.glyph)}<b>${esc(P.name)}</b></header>
    <p class="ed-note is-red" role="alert">${icon('alert')}<span>${esc(fill(W.why, { code: U.code }))}</span></p>
    ${line('check', W.safe)}${D.added ? line('file', D.added) : ''}${line(left ? 'pencil' : 'check', left ? fill(onPage ? W.onPage : W.onDevice, { n: left }) : W.none)}${again}</section></div>`;
}

/**
 * Project with no project chosen: the coding agent's own projects (D.places, as list-agent-conversations answered them), each opened here
 * when pressed, or why they couldn't be read. @param {any} D @param {any} S
 */
export function ideChoose(D, S) {
  const W = D.ide.projects, L = D.places ?? { code: null, projects: [] };
  const body = L.code ? `<p class="ed-note">${icon('alert')}<span>${esc(fill(W.failed, { code: L.code }))}</span></p>`
    : !L.projects.length ? `<p class="ed-note">${icon('info')}<span>${esc(W.none)}</span></p>`
    : projectListHtml(L.projects, S.form, L.note);
  const waits = L.openError ? `<p class="ed-note" role="alert">${esc(L.openError)}</p>`
    : D.added ? `<p class="fk-added" role="status">${esc(D.added)}</p>` : '';
  return `<div class="fk-page fk-idpage"><section class="fk-idp fk-idchoose" aria-label="${esc(W.head)}"><header class="fk-idh">${icon('folder')}<b>${esc(W.head)}</b>${guide('info', W.head, W.about, 'icon-only')}</header>${waits}${newProjectHtml(D, S)}${buildsHtml()}${body}</section></div>`;
}

/** What a project is kept with: the engineer's work, or the tests. An agent's is a test unless it says otherwise. */
const PURPOSES = ['work', 'test'];
const purposeOf = (/** @type {any} */ f) => (PURPOSES.includes(f?.purpose) ? f.purpose : MAKER === 'agent' ? 'test' : 'work');
// @capability:start-project.v1 @scenario:start-language
/** The languages a project can start in, each by its id. @type {Map<string, { id: string, word: string }>} */
const LANGUAGES = new Map(nativeLanguages().map((l) => [l.id, l]));
/** The starts New project offers, in order (start-project.v1.feature): new software only where Build draws a project of the engineer's
 * own, then each language a project can start in, a public GitHub repository, estate capabilities, a run, then empty. @param {any} D */
const startsOf = (D) => ['software', ...LANGUAGES.keys(), 'repository', 'estate', 'run', 'empty'].filter((id) => id !== 'software' || D.sejOffered);
/** A start as New project says it: a language by its own name, over the words every language shares. @param {any} W @param {string} id */
const startWords = (W, id) => { const l = LANGUAGES.get(id); return l ? { ...W.start.language, word: fill(W.start.language.word, { language: l.word }), about: fill(W.start.language.about, { language: l.word }) } : W.start[id]; };
/** A pasted Explorer link supplies only the ID. The active workspace supplies the run, including its capability and namespace.
 * @param {any} f */
function runEntered(f) {
  const text = String(f?.runId ?? '').trim(), valid = /^[A-Za-z0-9-]{8,80}$/;
  if (valid.test(text)) return text;
  if (!/^(?:https?:\/\/|\/circuit\/)/i.test(text)) return null;
  try {
    const link = new URL(text, 'https://sidefx.invalid'), ids = link.searchParams.getAll('run');
    if (A.projectBehavior.interface.experience.creation.routes.includes(link.pathname) && ids.length === 1 && valid.test(ids[0])) return ids[0];
  } catch { /* Incomplete while typing. */ }
  return null;
}
/** @param {any} D @param {any} f */
const runUi = (D, f) => D.sejOffered && f.start === 'run' && f.runUi === true;
/** @param {any} D @param {any} form */
const picked = (D, form) => (D.estateChoices ?? []).filter((/** @type {any} */ c) => form.estateKeys?.includes(c.key));
/** The start chosen, where it is one New project offers. @param {any} D @param {any} S @returns {string | null} */
const startOf = (D, S) => (startsOf(D).includes(S.form?.start) ? S.form.start : null);
/**
 * What Create waits for, in New project's words (create-waits): what it starts from, a repository's address, a name, or how new
 * software's user reaches it; null once New project says what to make. @param {any} D @param {any} S @returns {string | null}
 */
export function startWaits(D, S) {
  const W = D.ide.projects.waits, f = S.form ?? {}, start = startOf(D, S);
  if (!start) return W.start;
  if (start === 'repository') return String(f.repoUrl ?? '').trim() ? null : W.repository;
  if (!String(f.projectName ?? '').trim()) return W.name;
  if (start === 'estate' && !picked(D, f).length) return W.estate;
  if (start === 'run' && !runEntered(f)) return W.run;
  if (start === 'software' && !A.resolutionBuild.interfaces.some((/** @type {any} */ i) => i.id === f.sejReach)) return W.reach;
  return null;
}
/**
 * What Create asks, the feature's input (project-start-request.v1): the name typed (a repository's project, unnamed, is named after it),
 * the start, how new software's user reaches it and the repository's address; null while Create waits. @param {any} D @param {any} S
 */
export function startRequest(D, S) {
  if (startWaits(D, S) !== null) return null;
  const f = S.form ?? {}, start = startOf(D, S);
  const capabilities = start === 'estate' ? picked(D, f).map((/** @type {any} */ c) => c.pin) : [];
  // A language writes the first files of a project that starts with none.
  const language = LANGUAGES.has(/** @type {string} */ (start)) ? start : null;
  const asked = { name: String(f.projectName ?? '').trim() || null, start: language ? 'empty' : start, language, capabilities, interface: start === 'software' ? f.sejReach : runUi(D, f) ? 'ui' : null,
    repository: start === 'repository' ? String(f.repoUrl).trim() : null, run: start === 'run' ? runEntered(f) : null };
  return { ...asked, source: sourceOf(asked), purpose: purposeOf(f), maker: MAKER };
}
/** The capabilities the search shows, all of them while nothing is searched. @param {any} D @param {any} f @returns {any[]} */
function matchingEstateChoices(D, f) {
  const words = String(f?.estateSearch ?? '').toLowerCase().trim().split(/\s+/);
  return (D.estateChoices ?? []).filter((/** @type {any} */ c) => words.every(word => c.search.includes(word)));
}
/**
 * The form once Select the shown is pressed (select-shown): every capability shown is selected beside those selected before, or, where
 * each one shown already is, only those shown are cleared. @param {any} D @param {any} form
 */
export function selectShown(D, form) {
  const shown = matchingEstateChoices(D, form).map((c) => c.key), keys = new Set(form?.estateKeys);
  const all = shown.every((key) => keys.has(key));
  for (const key of shown) if (all) keys.delete(key); else keys.add(key);
  return { ...form, estateKeys: [...keys] };
}
/** @param {any} D @param {any} f @param {string} off */
function estateChooser(D, f, off) {
  const all = D.estateChoices ?? [], selected = picked(D, f), results = matchingEstateChoices(D, f);
  const rows = results.map((/** @type {any} */ c) => {
    const { capabilityId, definitionDigest, namespaceId } = c.pin;
    return `<label><input type="checkbox" data-estate-key="${esc(c.key)}"${selected.includes(c) ? ' checked' : ''}${off}>
      <span><b>${esc(capabilityId)}</b> ${c.name === capabilityId ? '' : esc(c.name)}<small>${esc(namespaceId)} · ${esc(definitionDigest.slice(7, 19))}${c.pin.rootScenarioId ? '' : ' · Debug through a caller'}</small></span></label>`;
  }).join('');
  return `<div class="fk-estate"><div class="fk-ns-more"><input type="search" data-form="estateSearch" placeholder="Search estate capabilities" aria-label="Search estate capabilities" value="${esc(f.estateSearch ?? '')}"${off}>
    <small role="status">${results.length} of ${all.length} · ${selected.length} selected</small>${results.length
      ? btn('estate:shown', esc(fill(results.every((c) => selected.includes(c)) ? D.ide.projects.clearShown : D.ide.projects.selectShown, { n: results.length })), 'act', '', !!off) : ''}</div>
    <div class="fk-estate-list">${rows || esc(D.estateError || (D.estateChoices ? 'No matching capabilities' : 'Reading estate…'))}</div>
    ${selected.length ? `<small>${esc(selected.map((/** @type {any} */ c) => c.pin.capabilityId).join(', '))}</small>` : ''}</div>`;
}
/**
 * New project (start-project.v1.feature): its name, what it starts from, each start saying where it opens, what the start chosen needs
 * (how new software's user reaches it, by Build's interfaces; a repository's address, its entry and the saved page it may reuse), and
 * one Create, unlit while it says beside it what it waits for. What identity or the import says is said here, what was typed kept, and
 * Create offered again after a refusal. @param {any} D @param {any} S
 */
function newProjectHtml(D, S) {
  const W = D.ide.projects, G = D.ide.github, B = A.resolutionBuild, f = S.form ?? {}, start = startOf(D, S), gh = D.github ?? {};
  const busy = D.making === true || !!gh.busy, off = busy ? ' disabled' : '', again = typeof D.making === 'string', waits = startWaits(D, S);
  const name = `<label class="fk-ns-name"><span>${esc(W.new)}</span><input data-t="input:project-name" data-form="projectName" value="${esc(f.projectName ?? '')}" placeholder="${esc(start === 'repository' ? W.named : W.name)}" aria-label="${esc(W.name)}"${off}></label>`;
  // What it would start from, while that is typed or chosen: a project of the engineer's that started from it is shown under the name.
  const source = sourceOf({ start: LANGUAGES.has(start ?? '') ? 'empty' : start, language: LANGUAGES.has(start ?? '') ? start : null, repository: f.repoUrl, run: runEntered(f), capabilities: picked(D, f).map((/** @type {any} */ c) => c.pin) });
  const alike = busy ? '' : alikeHtml(D.places?.projects ?? [], f, source);
  const kept = `<div class="fk-ns-more"><span>${esc(W.purpose.label)}</span><span class="seg" role="radiogroup" aria-label="${esc(W.purpose.label)}">${PURPOSES.map((id) => `<button type="button" class="seg-b${purposeOf(f) === id ? ' on' : ''}" data-t="purpose:${id}" role="radio" aria-checked="${purposeOf(f) === id}"${id === 'test' ? ` title="${esc(W.purpose.testAbout)}"` : ''}${off}>${icon(id === 'test' ? 'flask' : 'folder')}<span>${esc(W.purpose[id])}</span></button>`).join('')}</span></div>`;
  const opts = startsOf(D).map((id) => {
    const o = id === 'run' && runUi(D, f) ? { ...W.start.run, opens: W.start.software.opens } : startWords(W, id), on = start === id;
    return `<button type="button" class="fk-ns-o${on ? ' on' : ''}" data-t="start:${id}" role="radio" aria-checked="${on}" title="${esc(o.about)}"${off}>${icon(o.glyph)}<span class="fk-ns-w">${esc(o.word)}</span><small>${esc(o.opens)}</small></button>`;
  }).join('');
  const starts = `<div class="fk-ns-s" role="radiogroup" aria-label="${esc(W.starts)}"><span class="fk-ns-l">${esc(W.starts)}</span>${opts}</div>`;
  const field = (/** @type {string} */ key, /** @type {string} */ label) =>
    `<input type="${key === 'repoUrl' ? 'url' : 'text'}" autocomplete="off" spellcheck="false" data-form="${key}" value="${esc(f[key] ?? '')}" placeholder="${esc(label)}" aria-label="${esc(label)}"${off}>`;
  const more = start === 'estate' ? estateChooser(D, f, off) : start === 'software'
    ? `<div class="fk-ns-more"><span>${esc(W.reach)}</span><span class="seg" role="radiogroup" aria-label="${esc(W.reach)}">${B.interfaces.map((/** @type {any} */ i) => `<button type="button" class="seg-b${f.sejReach === i.id ? ' on' : ''}" data-t="sej:reach:${esc(i.id)}" role="radio" aria-checked="${f.sejReach === i.id}" title="${esc(`${W.reach} · ${i.word}`)}"${off}>${icon(i.glyph)}<span>${esc(i.word)}</span></button>`).join('')}</span></div>`
    : start === 'repository'
      ? `<div class="fk-ns-more fk-ns-repo">${field('repoUrl', G.label)}${field('repoEntry', G.entry)}<label class="fk-ns-reuse"><input type="checkbox" data-form="repoReuse"${f.repoReuse === false ? '' : ' checked'}${off}>${esc(G.reuse)}</label></div>`
      : start === 'run'
        ? `<div class="fk-ns-more fk-ns-repo">${field('runId', W.runId)}${D.sejOffered
          ? `<label class="fk-ns-reuse"><input type="checkbox" data-form="runUi"${f.runUi === true ? ' checked' : ''}${off}>${esc(W.runUi)}</label>` : ''}</div>`
        : '';
  const note = start ? `<p class="fk-ns-note">${esc(runUi(D, f) ? W.runUiAbout : startWords(W, start).about)}</p>` : '';
  const go = `<div class="fk-ns-go">${btn('project:create', `${icon('plus')}<span>${esc(again ? W.again : W.create)}</span>`, 'act primary', '', busy || waits !== null)}${waits ? `<small class="fk-waits">${esc(fill(W.waits.said, { what: waits }))}</small>` : ''}</div>`;
  const making = D.making === true ? `<p class="ed-note" role="status">${icon('stopwatch')}<span>${esc(D.makingSays || W.creating)}</span></p>`
    : again ? `<p class="ed-note is-red" role="alert">${icon('alert')}<span>${esc(fill(W.refused, { code: D.making }))}</span></p>` : '';
  const said = gh.error ? G[gh.error] ?? fill(G.failed, { code: gh.error }) : gh.message;
  const read = said ? `<p class="fk-ns-said${gh.error ? ' is-error' : ''}" role="${gh.error ? 'alert' : 'status'}">${esc(said)}${gh.run ? ` <a href="/circuit/run-analysis?run=${encodeURIComponent(gh.run)}">${esc(G.run)}</a>` : ''}</p>` : '';
  return `<section class="fk-newproj fk-ns" aria-label="${esc(W.new)}">${name}${alike}${starts}${more}${note}${start ? kept : ''}${go}${making}${read}</section>`;
}
