// @ts-check
// What uses a contract (frontend/data/interface/review-contract.v1.feature). agent/js/relate-project-files.sej.json finds each use in the project's
// own files, and agent/js/review-contract.sej.json follows one contract to its circuits, their callers and their fixtures. Here is only what
// they ask for, and how the answer is drawn in the Contracts window. Every word is data/ide.json's.
import { fill } from '../../sej/js/model.js';
import { sha256 } from '../../sej/js/declaration.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { hostAdmissionOf, started } from '../../workbench/js/runs.js';
import { icon } from '../../workbench/js/lens.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { W } from './data.js';
import { addressOf } from './frontend.js';
import { readProjectCode } from './ide.js';
import { bringForward, openAt } from './resolution-view.js';

const words = W.frontendIde.projects.contracts, codeOf = (/** @type {any} */ err) => String(err?.message ?? err);
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const count = (/** @type {{ one: string, many: string }} */ w, /** @type {number} */ n) => fill(n === 1 ? w.one : w.many, { n });
const digestOf = (/** @type {string} */ text) => 'sha256:' + String(sha256(text)).replace(/^sha256:/, '');
/** The files that can say a contract is used. */
const SAYS = /^(features\/.+\.feature|(circuits|fixtures|bindings|scenarios)\/.+\.json)$/;

/** What each project's Contracts window shows. @type {Map<string, any>} */
const screens = new Map();
const idOf = (/** @type {any} */ D) => D.savesTo ?? D.project.id;
const screen = (/** @type {string} */ id) => screens.get(id) ?? { open: false, contract: null, view: null, projects: null, busy: '', why: '', of: null };
/** Reads the window's project again when its files were saved. @type {((id: string) => void) | null} */
let again = null;
/** What each other project said when it was read, held while the page is open, so the next contract reads none of them again. @type {Map<string, { at: number, texts: Record<string, string> }>} */
const readBefore = new Map();

// @capability:relate-project-files.v1 @scenario:own-circuit @scenario:estate-circuit @scenario:not-settled
/** One feature read into its parts, each with its line. An estate feature names its contracts in tags, and its circuit holds them. @param {string} path @param {string} text */
export function featureParts(path, text) {
  const head = { path, digest: digestOf(text), id: null, title: null, input: null, result: null, lines: { input: null, result: null }, providers: [], scenarios: [], line: null, why: null };
  const tags = [...text.matchAll(/^ *@(capability|scenario|input-contract):(\S+)/gm)].map(([, kind, of]) => ({ kind, of })), titles = [...text.matchAll(/^ *Scenario: (.+)$/gm)];
  if (tags.some((t) => t.kind === 'input-contract'))
    return { ...head, id: tags.find((t) => t.kind === 'capability')?.of ?? null, title: /^Feature: (.+)$/m.exec(text)?.[1] ?? null, scenarios: tags.filter((t) => t.kind === 'scenario').map((t, i) => ({ id: t.of, title: titles[i]?.[1] ?? t.of })) };
  /** @type {any} */ let read;
  try { read = featureOfGherkin(text); } catch (err) { read = { refused: codeOf(err), line: null }; }
  if (read.refused) return { ...head, line: read.line ?? null, why: read.refused };
  const { spec } = read, rows = text.split('\n').map((r) => r.trim()), line = (/** @type {(row: string) => boolean} */ f) => { const n = rows.findIndex(f); return n < 0 ? null : n + 1; };
  return { ...head, id: spec.id, title: spec.title, input: spec.input.contract || null, result: spec.outcomeContract ?? null,
    lines: { input: line((r) => r === 'Given the input ' + spec.input.contract), result: line((r) => r.startsWith('Then ') && r.endsWith(' in ' + spec.outcomeContract)) },
    providers: spec.providers.map((/** @type {any} */ p) => ({ step: p.step, id: p.id, kind: p.kind ?? null })), scenarios: spec.scenarios.map((/** @type {any} */ s) => ({ id: s.id, title: s.title })) };
}
// @capability:relate-project-files.v1 @scenario:own-circuit @scenario:estate-circuit @scenario:not-settled @scenario:two-definitions @scenario:no-contract
/** Every use of a contract in a project's files, each with the place that says it. @param {string} project @param {Record<string, string>} texts */
export async function relationshipsOf(project, texts) {
  const files = Object.keys(texts).filter((p) => SAYS.test(p)).sort().map((path) => ({ path, digest: digestOf(texts[path]), text: texts[path] }));
  const { relateProjectFiles } = await openSej('agent/js/relate-project-files.sej.json');
  return relateProjectFiles(project, files, { 'feature-reader': (/** @type {any} */ step) => ({ features: step.files.map((/** @type {string} */ f) => featureParts(f, texts[f])) }) });
}

// @capability:hold-project-versions.v1 @scenario:keep-version
/** What is kept with a version: every use, and how much the files leave open. Nothing when there are more than one record holds. @param {string} project @param {Record<string, string>} texts */
export async function usesOf(project, texts) {
  const { relationships, gaps } = await relationshipsOf(project, texts);
  return relationships.length > 5000 ? null : { rule: 'relate-project-files.v1', open: Math.min(gaps.length, 5000),
    facts: relationships.map((/** @type {any} */ { relation, from, to, file, digest, at, form = null, defined = null }) => ({ relation, from, to, file, digest, at, form, defined })) };
}

const press = (/** @type {string} */ t, /** @type {string} */ inner, about = '', cls = 'cu-at') => `<button type="button" class="${cls}" data-t="contracts:${esc(t)}"${about ? ` title="${esc(about)}"` : ''}>${inner}</button>`;
/** A use, pressed to open the place that says it. @param {string} label @param {{ file: string, at: string | null }} at */
const place = (label, at) => press(`at:${encodeURIComponent(at.file)}:${encodeURIComponent(at.at ?? '')}`, esc(label), fill(words.opens, { file: at.file }));
const row = (/** @type {string} */ title, /** @type {string} */ small, /** @type {string} */ uses, more = '') => `<li><p><b>${esc(title)}</b>${small && small !== title ? ` <small>${esc(small)}</small>` : ''}</p><p>${uses}</p>${more}</li>`;
const block = (/** @type {string} */ title, /** @type {string[]} */ rows, says = '') => (rows.length ? `<h4>${esc(title)}</h4>${says ? `<p>${esc(says)}</p>` : ''}<ul>${rows.join('')}</ul>` : '');
const both = (/** @type {any} */ c) => [...c.takes.map((/** @type {any} */ a) => place(words.takes, a)), ...c.returns.map((/** @type {any} */ a) => place(words.returns, a))].join('');
/** The fixtures of a circuit, each opening its place. @param {any} c */
const fixtures = (c) => (c.fixtures.length ? `<details><summary>${esc(count(words.fixtures, c.fixtures.length))}</summary>${c.fixtures.map((/** @type {any} */ f) => place(f.id, f)).join('')}</details>`
  : `<p class="cu-none">${esc(c.inside?.length ? fill(words.inside, { by: c.inside.join(', ') }) : words.noFixture)}</p>`);
/** What isn't known, in the words of what found it. @param {any} g */
const gapHtml = (g) => { const said = g.says ?? '', s = fill(words.gaps[g.gap] ?? words.gaps.other, { of: g.of, says: said }); return `<li><p>${esc(s)}</p>${g.at && g.file ? `<p>${place(words.see, g)}</p>` : ''}</li>`; };

// @capability:review-contract.v1 @scenario:list-contracts
/** Contracts, in the workspace's bar: it opens the window, or puts it away. @param {any} D */
export function contractTools(D) {
  if (!D.takes || !D.snapshot) return '';
  const on = screen(idOf(D)).open;
  return `<button type="button" class="tb" data-t="contracts:${on ? 'close' : 'show'}" aria-pressed="${on}" title="${esc(words.about)}">${icon('contract')}<span>${esc(words.title)}</span></button>`;
}
/** The window, by the name the workspace's data gives it, while it is open for this project; empty while it isn't. @param {any} D @returns {string} */
export const contractsWindow = (D) => (D.takes && D.snapshot && screen(idOf(D)).open ? words.window : '');
// @capability:review-contract.v1 @scenario:list-contracts @scenario:choose-contract @scenario:through-calls @scenario:not-known @scenario:two-definitions
//   @scenario:other-projects @scenario:not-kept-yet @scenario:others-unread @scenario:nothing-yet @scenario:contract-gone @scenario:files-unread
/** The Contracts window: the contracts the project uses, or what uses the one pressed. @param {any} D */
export function contractsHtml(D) {
  const id = idOf(D), v = screen(id), e = v.view;
  if (v.of !== D.snapshot.files) queueMicrotask(() => again?.(id));
  const why = v.why ? `<p class="cu-why" role="alert">${esc(v.why)}</p>` : '';
  if (!e) return `<div class="cu">${why || `<p role="status">${esc(words.reading)}</p>`}</div>`;
  const gaps = block(words.unknown, e.gaps.map(gapHtml), words.unknownSays);
  if (!e.contract || e.status === 'GONE') {
    const list = e.contracts.map((/** @type {any} */ c) => `<tr><th>${press('choose:' + c.id, esc(c.id), fill(words.choose, { contract: c.id }), 'cu-name')}${c.differs ? ` <small class="cu-why">${esc(words.differs)}</small>` : ''}</th><td>${c.takes}</td><td>${c.returns}</td></tr>`).join('');
    return `<div class="cu">${why}${e.status === 'GONE' ? `<p role="status">${esc(fill(words.gone, { contract: e.contract }))}</p>` : ''}${list ? `<table><thead><tr><th>${esc(words.contract)}</th><th>${esc(words.takenBy)}</th><th>${esc(words.returnedBy)}</th></tr></thead><tbody>${list}</tbody></table>` : `<p role="status">${esc(words.none)}</p>`}${gaps}</div>`;
  }
  const uses = e.circuits.length + e.providers.length, at = v.projects;
  const elsewhere = at && block(words.elsewhere, at.found.map((/** @type {any} */ p) => row(p.name, p.says, `<a class="cu-at" href="${esc(p.href)}">${esc(words.openProject)}</a>`,
    `<ul>${p.uses.map((/** @type {any} */ u) => `<li>${esc(u)}</li>`).join('')}</ul>${p.notes.map((/** @type {string} */ n) => `<p class="cu-none">${esc(n)}</p>`).join('')}`)));
  return `<div class="cu"><header>${press('all', esc(words.all), '', 'cu-back')}<h3>${esc(e.contract)}</h3>${v.busy ? `<span role="status">${esc(v.busy)}</span>` : press('elsewhere', esc(words.look), words.lookAbout, 'cu-back')}</header>
    <p>${esc(count(words.uses, uses))} ${esc(e.fixtures ? count(words.again, e.fixtures) : words.noneAgain)}</p>${why}
    ${at ? elsewhere || (v.busy ? '' : `<h4>${esc(words.elsewhere)}</h4><p role="status">${esc(at.unread ? words.nowhereRead : words.nowhere)}</p>`) : ''}${at?.unread ? `<p>${esc(count(words.notRead, at.unread))}</p>` : ''}
    ${e.differs ? `<p class="cu-why">${esc(words.differsSays)}</p>` : ''}
    ${block(words.circuits, e.circuits.map((/** @type {any} */ c) => row(c.title, c.id, both(c), fixtures(c))))}
    ${block(words.providers, e.providers.map((/** @type {any} */ p) => row(p.id, '', both(p))))}
    ${block(words.callers, e.callers.map((/** @type {any} */ c) => row(c.title, c.here ? c.id : words.outside, c.calls.map((/** @type {any} */ x) => place(fill(words.calls, { to: x.to }), x)).join(''), c.here ? fixtures(c) : '')), e.more ? words.more : '')}
    ${block(words.defined, e.definitions.map((/** @type {any} */ d) => `<li><p>${place(d.file, d)}</p></li>`))}${gaps}</div>`;
}

/** @param {any} on the page: what is on its screen (`now`), and what it runs, reads its projects from and draws with */
export function projectContracts(on) {
  const opened = (/** @type {string} */ id) => { const D = on.now()?.D.resolution; return D?.takes && D.snapshot && idOf(D) === id ? D : null; };
  const show = (/** @type {string} */ id, /** @type {any} */ now) => { screens.set(id, { ...screen(id), ...now }); on.draw(); };
  /** What came of one step, or the code that says why nothing did. @param {(step: any) => any} answer */
  const gives = (answer) => async (/** @type {any} */ step) => { try { return { code: null, ...await answer(step) }; } catch (err) { return { code: err instanceof TypeError ? 'API_UNREACHABLE' : codeOf(err) }; } };

  // @capability:review-contract.v1 @scenario:list-contracts @scenario:choose-contract @scenario:through-calls @scenario:not-known @scenario:two-definitions
  //   @scenario:other-projects @scenario:not-kept-yet @scenario:others-unread @scenario:nothing-yet @scenario:contract-gone @scenario:files-unread
  /** One contract followed through a project's files. @param {string} id @param {Record<string, string>} texts @param {string | null} contract @param {string[] | null} [projects] the other projects to look in
   * @param {any} [held] what a provider answered already */
  async function circuitOf(id, texts, contract, projects = null, held = {}) {
    /** @type {any} */ let found = null, own = null;
    const { reviewContract } = await openSej('agent/js/review-contract.sej.json'), files = Object.keys(texts).filter((p) => SAYS.test(p)).sort().map((path) => ({ path, digest: digestOf(texts[path]) }));
    return reviewContract(id, files, contract, !!projects, projects ?? [], {
      'ide-js': gives(async (step) => { const { ok, says } = await on.holder.request(step.asked); return { says: ok ? null : says }; }),
      'relate-project-files': gives(async () => own = await relationshipsOf(id, texts)),
      'find-contract-uses': gives(async (step) => {
        const { output = null, code = null } = await started(on.call, on.stream, hostAdmissionOf('find-contract-uses', W.commands.namespace, step.request));
        if (!output) throw Error(code ?? 'NOT_CONFIRMED');
        const o = await on.holder.answer('find-contract-uses-result.v1', output);
        return found = { code: o.code, projects: o.projects };
      }),
      'read-agent-project': gives((step) => readSaved(id, step.asked.projects, step.asked.contract, (projects) =>
        circuitOf(id, texts, contract, projects.map((p) => p.project), { 'relate-project-files': gives(() => own), 'find-contract-uses': gives(() => found), 'read-agent-project': gives(() => ({ projects })) }))),
      ...held,
    });
  }
  /** One review of the project as it is saved. Only In my other projects starts a run. @param {string} id @param {string | null} contract @param {boolean} [elsewhere] */
  async function review(id, contract, elsewhere = false) {
    const D = opened(id);
    if (!D) return;
    const texts = D.snapshot.files;
    show(id, { of: texts, contract, ...(elsewhere ? { busy: words.looking, why: '' } : {}) });
    /** @type {any} */ let ended;
    try {
      if (elsewhere && screen(id).projects) readBefore.clear();
      ended = await circuitOf(id, texts, contract, elsewhere ? on.list().filter((/** @type {any} */ p) => !p.archived && p.projectId !== id).map((/** @type {any} */ p) => p.projectId) : null);
      void on.holder.outcome(ended);
    } catch (err) { ended = { status: 'NOT_READ', code: codeOf(err) }; }
    if (screen(id).contract !== contract) return;
    if (ended.status === 'NOT_READ') return show(id, { busy: '', why: fill(words.unread, { code: ended.code }) });
    show(id, { view: ended, ...(elsewhere ? { busy: '', projects: ended.projects && elsewhereOf(ended.projects), why: ended.status === 'UNANSWERED' ? fill(words.unanswered, { code: ended.code }) : '' } : {}) });
  }
  /** What the other projects say, by the names the engineer knows them by. @param {any[]} projects */
  function elsewhereOf(projects) {
    const names = new Map(on.list().map((/** @type {any} */ p) => [p.projectId, p.name]));
    return { unread: projects.filter((p) => !p.known).length, found: projects.filter((p) => p.uses.length || p.differs).map((p) => ({ name: names.get(p.project) ?? p.project, says: p.version ? fill(words.version, { n: p.version }) : fill(words.asSaved, { at: new Date(readBefore.get(p.project)?.at ?? Date.now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }),
      href: addressOf({ screen: 'ide', ide: { project: p.project }, conversation: null }), uses: p.uses.map((/** @type {any} */ u) => fill(u.relation === 'takes' ? words.takesThere : words.returnsThere, { id: u.id })),
      notes: [...(p.differs ? [words.differsThere] : []), ...(p.uses.length ? [p.fixtures ? count(words.fixturesThere, p.fixtures) : words.noFixtureThere] : []), ...(p.open ? [count(words.openThere, p.open)] : [])] })) };
  }
  // @capability:review-contract.v1 @scenario:not-kept-yet
  /** Each project read as it is saved, and the contract reviewed in it: four at a time, each counted and shown as it comes. One that can't be read says nothing.
   * @param {string} id @param {string[]} projects @param {string} contract @param {(read: any[]) => Promise<any>} soFar the review of what is read so far */
  async function readSaved(id, projects, contract, soFar) {
    let at = 0, done = 0, showing = false;
    /** @type {any[]} */ const read = [];
    const said = async () => {
      show(id, { busy: fill(words.readingThem, { n: done, all: projects.length }) });
      if (showing) return;
      showing = true;
      const rows = await soFar(read.filter(Boolean)).then((r) => r.projects, () => null);
      showing = false;
      if (rows && screen(id).contract === contract && screen(id).busy) show(id, { projects: elsewhereOf(rows) });
    };
    void said();
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (at < projects.length && screen(id).contract === contract) {
        const n = at++, project = projects[n];
        try {
          if (!readBefore.has(project)) {
            const files = readProjectCode(project, await on.fetched('/workspace/agent-projects/' + encodeURIComponent(project)), {})?.files;
            if (files) readBefore.set(project, { at: Date.now(), texts: Object.fromEntries(Object.entries(files).filter(([path]) => SAYS.test(path))) });
          }
          const before = readBefore.get(project);
          read[n] = { project, review: before ? await circuitOf(project, before.texts, contract) : null };
        } catch { read[n] = { project, review: null }; }
        done++;
        void said();
      }
    }));
    return { projects: read.filter(Boolean) };
  }
  again = (id) => { const D = opened(id), v = screen(id); if (D && v.open && v.of !== D.snapshot.files) void review(id, v.contract); };

  /** The place just opened, brought into view: the editor's own line, or the line chosen in the feature's field. @param {string} at */
  function choose(at) {
    on.reveal();
    const here = document.querySelector('.ed-buffer:not([inert]) .sr-bcode .ed-line.ed-here');
    let pane = here?.parentElement ?? null;
    while (pane && !(pane.scrollHeight > pane.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(pane).overflowY))) pane = pane.parentElement;
    if (here && pane) pane.scrollTop += here.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.clientHeight / 3;
    const field = /** @type {HTMLTextAreaElement | null} */ (document.querySelector('.sr-bfeature textarea')), line = Number(/^line:(\d+)$/.exec(at)?.[1] ?? 0) - 1;
    if (!field || line < 0) return;
    const rows = field.value.split('\n'), from = rows.slice(0, line).join('\n').length + (line ? 1 : 0), shown = field.closest('.sr-bfeature');
    field.focus({ preventScroll: true });
    field.setSelectionRange(from, from + (rows[line]?.length ?? 0));
    if (shown) shown.scrollTop = field.offsetHeight * line / rows.length - shown.clientHeight / 3;
  }

  /** One press in the Contracts window. @param {string} t */
  return (t) => {
    const page = on.now(), D = page?.D.resolution, id = D?.snapshot ? idOf(D) : null;
    if (!id) return;
    if (t === 'close') show(id, { open: false });
    else if (t === 'show') { screens.set(id, { ...screen(id), open: true, contract: null, projects: null, why: '', busy: '' }); on.moves((/** @type {any} */ R, /** @type {any} */ s) => bringForward(R, s, words.window)); void review(id, null); }
    else if (t === 'all' || t.startsWith('choose:')) { screens.set(id, { ...screen(id), projects: null, why: '', busy: '' }); void review(id, t === 'all' ? null : t.slice(7)); }
    else if (t === 'elsewhere' && !screen(id).busy) void review(id, screen(id).contract, true);
    else if (t.startsWith('at:')) { const [file, at] = t.slice(3).split(':').map(decodeURIComponent); on.moves((/** @type {any} */ R, /** @type {any} */ s) => openAt(R, s, file, at)); on.draw(); choose(at); }
  };
}
