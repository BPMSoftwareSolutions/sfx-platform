// @ts-check
// Every project I changed, built in one press (frontend/data/interface/build-projects.v1.feature). agent/js/build-projects.sej.json says which projects
// changed, which is next, what is pressed in it and what it came to. Here is only what it asks for, and how the list of projects draws it: each project
// read as it is saved, and the app opened in a frame beside the list, where each press is really made. Every word is data/ide.json's.
import { fill } from '../../sej/js/model.js';
import { sha256 } from '../../sej/js/declaration.js';
import { coverageOf } from '../../sej/js/coverage.js';
import { icon } from '../../workbench/js/lens.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { appFrame } from './app-frame.js';
import { ATTEMPTS, compileOf } from './build.js';
import { W } from './data.js';
import { casesIn } from './feature-cases.js';
import { readProjectCode } from './ide.js';
import { estateProviders } from './page-provider.js';
import { unkeptAt } from './project-file-presses.js';
import { found, placesOf } from './project-list.js';

const words = W.frontendIde.projects.builds, codeOf = (/** @type {any} */ err) => String(err?.message ?? err);
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The circuit each press of Build's runs through. */
const PRESSED = 'agent/js/view-project-file.sej.json', MANIFEST = 'project.json';
/** The states a person has to look at, and those that say nothing until they are asked for. */
const WRONG = ['NOT_COMPILED', 'FAILS', 'UNCOVERED', 'STOPPED', 'UNREAD', 'HELD_TWICE'], QUIET = ['STANDS', 'NEVER', 'NO_CASES'];

/** What the list shows of the last press. @type {{ view: any, busy: string, running: string | null, stopping: boolean }} */
let shown = { view: null, busy: '', running: null, stopping: false };

const press = (/** @type {string} */ t, /** @type {string} */ glyph, /** @type {string} */ says, about = '', cls = '', off = false) => `<button type="button" class="fk-pb ${cls}" data-t="builds:${t}"${about ? ` title="${esc(about)}"` : ''}${off ? ' disabled' : ''}>${icon(glyph)}<span>${esc(says)}</span></button>`;
// @capability:build-projects.v1 @scenario:build-changed @scenario:bring-features
/** What builds projects, in the bar over the list: every changed one, or those selected. @param {string[] | null} picked */
export const buildActs = (picked) => (shown.busy ? '' : picked ? press('picked', 'play', words.picked, words.pickedAbout, '', !picked.length) : press('changed', 'play', words.changed, words.changedAbout) + press('choose', 'file', words.choose, words.chooseAbout));

// @capability:build-projects.v1 @scenario:build-changed @scenario:not-compiled @scenario:run-unfinished @scenario:case-fails @scenario:not-again @scenario:held-twice @scenario:not-read
/** What each project came to, over the list, with the app beside it while one is built. */
export function buildsHtml() {
  const { view: e, busy } = shown, rows = e?.rows ?? [];
  if (!e && !busy) return '';
  const loud = rows.filter((/** @type {any} */ r) => !QUIET.includes(r.state)), rest = QUIET.map((state) => [state, rows.filter((/** @type {any} */ r) => r.state === state)]).filter(([, all]) => all.length);
  const wrong = ['NOT_BUILT', 'NOT_READ'].includes(e?.status), says = e && !busy ? fill(words.ended[e.status], { code: words.codes[e.code] ?? e.code ?? '' }) : '';
  const state = (/** @type {any} */ r) => {
    if (shown.running === r.key) return `<span role="status">${esc(words.running)}</span>`;
    // A provider's own stop names it: <provider> · <code>.
    const [, of, code] = /^(.+) · ([A-Z_]+)$/.exec(r.says ?? '') ?? [];
    const why = r.says ? fill(words.codes[code ?? r.says] ?? (r.state === 'FAILS' ? words.first : '{says}'), { press: r.press ?? '', says: words.codes[code ?? ''] ? of : r.says }) : '';
    return `<b${WRONG.includes(r.state) ? ' class="is-wrong"' : ''}>${esc(fill(words.states[r.state], { held: r.held ?? 0, of: r.of ?? 0, gaps: r.gaps ?? 0 }))}</b>${r.seconds != null ? ` <small>${esc(fill(words.took, { n: r.seconds }))}</small>` : ''}${why ? `<br><small>${esc(why)}</small>` : ''}`;
  };
  const line = (/** @type {any} */ r) => `<tr><th>${r.project ? `<button type="button" class="fk-tfb" data-t="project:${esc(r.project)}">${esc(r.name)}</button>` : esc(r.name)}</th><td>${state(r)}</td><td>${r.run ? `<a href="/circuit/run-analysis?run=${esc(r.run)}" title="${esc(words.runAbout)}">${esc(words.run)}</a>` : ''}</td></tr>`;
  const quiet = rest.map(([id, all]) => `<li>${esc(fill(words.quiet[/** @type {string} */ (id)][all.length === 1 ? 'one' : 'many'], { n: all.length }))}</li>`).join('');
  return `<section class="fk-builds" aria-label="${esc(words.title)}"><header><b>${esc(words.title)}</b>${busy ? `<span role="status">${esc(busy)}</span>${press('stop', 'x', words.stop, words.stopAbout)}` : press('close', 'x', words.close)}</header>
    ${says ? `<p${wrong ? ' class="is-wrong" role="alert"' : ' role="status"'}>${esc(says)}</p>` : ''}${busy ? '<div class="lc-live"></div>' : ''}
    ${loud.length ? `<table><thead><tr><th>${esc(words.project)}</th><th>${esc(words.state)}</th><th></th></tr></thead><tbody>${loud.map(line).join('')}</tbody></table>` : ''}${quiet ? `<ul>${quiet}</ul>` : ''}</section>`;
}
/** What it draws that can be pressed. @param {string[] | null} picked @param {Set<string>} out */
export function buildTargets(picked, out) {
  for (const [, t] of (buildActs(picked) + buildsHtml()).matchAll(/data-t="((?:builds|project):[^"]+)"(?![^>]* disabled)/g)) out.add(t);
}

const digestOf = (/** @type {string} */ text) => 'sha256:' + String(sha256(text)).replace(/^sha256:/, '');
/** A feature's text as a project compiles it. @param {string} text */
const written = (text) => text.replaceAll('\r\n', '\n').replace(/\n*$/, '\n');
/** What a feature's own text says of it. @param {string} text */
function told(text) {
  const { spec, refused, line } = /** @type {any} */ (compileOf({ build: { words: words.compiler } }, text));
  // The estate's compiler ends without a word on a scenario that names no provider.
  const bare = spec?.scenarios.find((/** @type {any} */ s) => !s.providers?.length)?.id, stops = refused ?? (bare ? words.noProvider : null), at = line ?? text.split('\n').findIndex((l) => l.trim() === '@scenario:' + bare) + 1;
  return { text: digestOf(text), cases: spec ? spec.scenarios.reduce((/** @type {number} */ n, /** @type {any} */ s) => n + (s.fixtures?.length ?? 0), 0) : casesIn(text).length,
    // What a provider row gives an address for is read there, and the estate has nothing to bind.
    asks: spec ? estateProviders(spec.providers.filter((/** @type {any} */ p) => !p.spec?.startsWith('/'))).map((p) => p.id) : [], refused: stops ? fill(words.line, { line: at, says: stops }) : null };
}
// @capability:build-projects.v1 @scenario:build-changed @scenario:cases-not-run @scenario:not-again @scenario:not-read
/** What a project kept of its last build, or nothing where it holds no feature of its own to build. @param {string} project @param {any} files its saved files */
export function savedBuild(project, files) {
  const kept = files?.[MANIFEST] ? JSON.parse(files[MANIFEST]).files ?? [] : [], of = (/** @type {string} */ kind) => kept.filter((/** @type {any} */ f) => f.kind === kind).map((/** @type {any} */ f) => f.path), [feature, more] = of('feature'), [circuit] = of('circuit');
  if (!feature || more || !(feature in files)) return null;
  const attempts = files[ATTEMPTS] ? JSON.parse(files[ATTEMPTS]).attempts : [], newest = (/** @type {string} */ kind) => attempts.filter((/** @type {any} */ a) => a.kind === kind).sort((/** @type {any} */ a, /** @type {any} */ b) => (a.at < b.at ? 1 : -1))[0];
  const compiled = newest('compile'), ran = newest('fixtures'), bound = of('binding').map((/** @type {string} */ f) => JSON.parse(files[f])), fails = ran?.fixtures.filter((/** @type {any} */ f) => !f.holds) ?? [];
  return { feature: feature.replace(/^.*\/|\.feature$/g, ''), ...told(written(files[feature])), files: kept.map((/** @type {any} */ f) => ({ path: f.path, digest: f.digest })), bound: bound.map((/** @type {any} */ b) => b.id), left: unkeptAt(project),
    compiled: compiled ? { status: compiled.status, input: 'sha256:' + String(compiled.input).replace(/^sha256:/, ''), run: compiled.runs?.find((/** @type {any} */ r) => r.run)?.run ?? null, why: compiled.findings?.[0]?.code ?? null } : null,
    ran: ran ? { revision: ran.revision, held: ran.fixtures.length - fails.length, of: ran.fixtures.length, first: fails[0]?.label ?? null } : null,
    gaps: circuit in files ? coverageOf({ ...JSON.parse(files[circuit]), providers: bound }).gaps.length : 0 };
}

/** What each project said of its last build when this device last read it, with when the project was saved. A project saved since is read again. */
const READ = 'sfx.projects.builds';
/** How long one project's read may take, in ms, before the press goes on without it. */
const LIMIT = 30_000, LATE = 'NOT_ANSWERED';
/** @returns {Record<string, { at: string, kept: any, unread?: string }>} */
const readBefore = () => { try { return JSON.parse(localStorage.getItem(READ) ?? '{}'); } catch { return {}; } };

/** @param {any} on the page: what is on its screen (`now`), its list of projects and how its last read ended (`list`, `readList`), and what it reads, holds and draws with */
export function projectBuilds(on) {
  const show = (/** @type {any} */ now) => { shown = { ...shown, ...now }; on.draw(); };
  /** What came of one step, or the code that says why nothing did. @param {(step: any) => any} answer */
  const gives = (answer) => async (/** @type {any} */ step) => { try { return { code: null, ...await answer(step) }; } catch (err) { return { code: codeOf(err) }; } };
  const projectsOf = () => on.list()?.projects ?? [];
  /** Whether a run of a press stopped: the editor says what is wrong, or the compiler does. @param {any} run */
  const stopped = (run) => run.result?.status !== 'SHOWN' || run.answers.some((/** @type {any} */ a) => a.step === 'compile' && a.answer?.code);
  const app = appFrame(() => document.querySelector('.fk-builds .lc-live'), (project) => !unkeptAt(project));

  // @capability:build-projects.v1 @scenario:build-changed @scenario:cases-not-run @scenario:bring-features @scenario:new-project @scenario:bind-first
  //   @scenario:not-compiled @scenario:run-unfinished @scenario:case-fails @scenario:not-again @scenario:held-twice @scenario:not-read
  /** One press: a turn for each project, until none is left. @param {string[] | null} only the projects chosen @param {{ feature: string, title: string, text: string }[]} [features] the features chosen */
  async function go(only, features = []) {
    show({ view: null, busy: words.reading, running: null, stopping: false });
    const texts = new Map(features.map((f) => [f.feature, f.text])), brought = features.map(({ text, ...f }) => ({ ...f, ...told(text) }));
    /** What each project keeps, read once in this press and again after it is built. @type {Map<string, any>} */
    const read = new Map(), before = readBefore(), listed = on.readList(), { buildProjects } = await openSej('agent/js/build-projects.sej.json');
    /** Whether what a project said before still stands: it hasn't been saved since. One that didn't compile is read again: the rules may have changed. @param {string} id */
    const stands = (id) => { const saved = projectsOf().find((/** @type {any} */ p) => p.projectId === id)?.updatedAt; return !!saved && before[id]?.at === saved && !shown.running && !(before[id].unread && only?.includes(id)); };
    /** @param {string} project */
    async function facts(project) {
      const p = projectsOf().find((/** @type {any} */ x) => x.projectId === project), at = { project, name: p?.name ?? project, place: p ? placesOf(projectsOf())(p) : 'work', unread: null };
      const keeps = (/** @type {{ kept: any, unread?: string }} */ said) => {
        if (!p?.updatedAt) return;
        before[project] = { at: p.updatedAt, ...said };
        try { localStorage.setItem(READ, JSON.stringify(before)); } catch { /* read again next time */ }
      };
      const none = { feature: null, text: null, cases: 0, asks: [], refused: null, files: [], bound: [], left: 0, compiled: null, ran: null, gaps: 0 };
      try {
        if (stands(project) && before[project].unread) throw Error(before[project].unread);
        let kept = stands(project) ? before[project].kept && { ...before[project].kept, left: unkeptAt(project) } : undefined;
        if (kept === undefined) {
          const saved = readProjectCode(project, await Promise.race([on.estateRead('/workspace/agent-projects/' + encodeURIComponent(project)), new Promise((_, no) => setTimeout(() => no(Error(LATE)), LIMIT))]), {});
          if (!saved || saved.issues.size) throw Error('NOT_READABLE');
          kept = savedBuild(project, saved.files);
          if (!kept?.refused) keeps({ kept });
        }
        read.set(project, kept ? { ...at, ...kept } : only?.includes(project) ? { ...at, ...none, unread: 'NO_FEATURE' } : null);
      } catch (err) {
        const unread = codeOf(err);
        if ([LATE, 'NOT_READABLE'].includes(unread)) keeps({ kept: null, unread });
        read.set(project, { ...at, ...none, unread });
      }
    }
    const answers = {
      'ide-js': gives(async (step) => { const { ok, says } = await on.holder.request(step.asked); return { says: ok ? null : says }; }),
      'read-agent-project': gives(async (step) => {
        await listed;
        if (on.list()?.state !== 'read') throw Error('LIST_NOT_READ');
        const place = placesOf(projectsOf()), made = new Set(found(projectsOf())?.groups.find((/** @type {any} */ g) => g.id === 'software')?.projects.map((/** @type {any} */ p) => p.projectId));
        const chosen = step.only ?? projectsOf().filter((/** @type {any} */ p) => made.has(p.projectId) || (step.features.length && place(p) === 'tests')).map((/** @type {any} */ p) => p.projectId);
        const again = !!shown.running, waits = chosen.filter((/** @type {string} */ id) => again || !read.has(id));
        let n = 0;
        const all = waits.filter((/** @type {string} */ id) => !stands(id)).length;
        await Promise.all(Array.from({ length: 3 }, async () => { for (let id = waits.shift(); id && !shown.stopping; id = waits.shift()) { const reads = !stands(id); await facts(id); if (!again && reads) show({ busy: fill(words.readingThem, { n: ++n, all }) }); } }));
        if (shown.stopping && !again) throw Error('STOPPED');
        const projects = chosen.map((/** @type {string} */ id) => read.get(id)).filter(Boolean);
        return { projects: step.features.length ? projects.filter((/** @type {any} */ p) => step.features.includes(p.feature)) : projects };
      }),
      'host-catalog-index': gives(async ({ operations }) => {
        const listed = new Set((await on.catalogueListed()).map((/** @type {any} */ c) => c.id));
        return { listed: operations.filter((/** @type {string} */ id) => listed.has(id)) };
      }),
      'app-frame': gives(async ({ build }) => {
        show({ running: build.key, busy: fill(words.opening, { name: build.name }) });
        const parts = build.parts.map((/** @type {any} */ part) => ({ ...part, presses: part.presses.map((/** @type {any} */ p) => (p.does === 'write' ? { ...p, does: 'type', text: texts.get(p.text) } : p)) }));
        const { ran: _, from, runs = [], ...ended } = await app.runs({ project: build.project, circuit: PRESSED, parts, keeps: build.keeps }, (at) => show({ busy: fill(words.pressing, { name: build.name, press: at }) }), (all) => !all.some(stopped));
        if (ended.project && !build.project) await on.readList();
        const stop = runs.find(stopped);
        return { ...ended, says: stop ? stop.result?.error ?? stop.answers.find((/** @type {any} */ a) => a.step === 'compile')?.answer.code ?? stop.outcome : null };
      }),
    };
    /** @type {any} */ let ended, done = [];
    do {
      ended = await buildProjects(only, brought, done, answers);
      done = ended.rows.slice(0, ended.built);
      show({ view: ended, running: null });
    } while (ended.status === 'AGAIN' && !shown.stopping);
    void on.holder.outcome(ended);
    app.close();
    show({ busy: '', running: null, view: ended });
    void on.readList();
  }
  const start = (/** @type {string[] | null} */ only, /** @type {any[]} */ features = []) => { if (!shown.busy) void go(only, features).catch((err) => { app.close(); show({ busy: '', running: null, view: { status: 'NOT_READ', code: codeOf(err), rows: shown.view?.rows ?? [] } }); }); };

  /** One press on the list. @param {string} t */
  return (t) => {
    const picked = on.now()?.S.form?.picked;
    if (t === 'changed') start(null);
    else if (t === 'picked') { if (picked?.length) { const S = on.now().S; on.now().S = { ...S, form: { ...S.form, picked: null } }; start(picked); } }
    else if (t === 'stop') { show({ stopping: true }); app.close(); }
    else if (t === 'close') show({ view: null });
    else if (t === 'choose') {
      const files = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: words.kinds });
      files.addEventListener('change', async () => {
        const texts = await Promise.all([...files.files ?? []].map(async (f) => ({ name: f.name.replace(/\.feature$/, ''), text: written(await f.text()) })));
        // A new project takes its feature's title for its name, as much of it as a name holds.
        start(null, texts.map(({ name, text }) => ({ feature: /^\s*@capability:([a-z0-9-]+(?:\.v\d+)?)/m.exec(text)?.[1] ?? (name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'feature'), title: (/^\s*Feature:\s*(.+?)\s*$/m.exec(text)?.[1] ?? name).slice(0, 80).trim(), text })));
      });
      files.click();
    }
  };
}
