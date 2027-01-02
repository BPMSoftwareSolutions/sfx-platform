// @ts-check
// The engineer's projects as Project code and the Coding agent list them. Each decision is a circuit written from its feature in
// frontend/data/interface: agent/js/find-project.sej.json says which group a project stands in, what a search finds and which are like the one
// being named; agent/js/arrange-projects.sej.json says whether a change is sent, what takes it back and why it wasn't kept;
// agent/js/hold-project-list.sej.json puts what the engineer said of each project over the list, and keeps what they say next. Here is only what
// they ask for, and how their answers are drawn. Every word is data/ide.json's.
import { fill } from '../../sej/js/model.js';
import { hostAdmissionOf, started } from '../../workbench/js/runs.js';
import { icon } from '../../workbench/js/lens.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { W } from './data.js';
import { nativeLanguages } from './native-project.js';
import { buildActs, buildTargets } from './project-builds.js';

const words = W.frontendIde.projects, L = words.list, codeOf = (/** @type {any} */ err) => String(err?.message ?? err);
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Who makes a project here. An agent that opens Project code says so once in the address (by=agent), and its tab keeps it. */
export const MAKER = (() => {
  const by = new URLSearchParams(globalThis.location?.search ?? '').get('by');
  try { if (by) sessionStorage.setItem('sfx.project.by', by); return sessionStorage.getItem('sfx.project.by') === 'agent' ? 'agent' : 'person'; } catch { return by === 'agent' ? 'agent' : 'person'; }
})();
/** What a project would start from, as it is kept and compared. @param {any} asked */
export function sourceOf({ start, repository, run, capabilities, interface: reach, language }) {
  if (start === 'repository') return /github\.com\/([^/\s]+\/[^/\s#?]+)/i.exec(repository ?? '')?.[1].replace(/\.git$/i, '').toLowerCase() ?? null;
  if (start === 'run') return run?.slice(0, 8) ?? null;
  if (start === 'estate') return capabilities?.map((/** @type {any} */ c) => c.capabilityId).sort().join(', ').slice(0, 400) || null;
  return (start === 'software' ? reach : start === 'empty' ? language : null) ?? null;
}

// ---- as the engineer left them

/** @param {any} on what it reads and runs with, and what holds each answer to its contract */
export function projectsHeld({ call, stream, fetched, holder }) {
  /** The changes on their way, in the order they were made. @type {{ projects: string[], change: any }[]} */
  const going = [];
  /** What each finished run answered. It never changes. @type {Map<string, any>} */
  const read = new Map();
  /** @type {Promise<any>} */ let turn = Promise.resolve();

  // @capability:hold-project-list.v1 @scenario:list-as-left @scenario:keep-change @scenario:what-i-said-unread
  /** What the newest runs answered, back to one that kept what the engineer said. Each says when MongoDB read the list. Reading admits no run. */
  async function answers() {
    const { runs, before } = await fetched('/workspace/retained-runs?capabilityId=arrange-my-projects&limit=100'), said = [];
    for (let at = 0; at < runs.length; at += 4) {
      const some = await Promise.all(runs.slice(at, at + 4).map(async (/** @type {any} */ r) => {
        if (r.state === 'completed' && !read.has(r.runId)) read.set(r.runId, await holder.answer('arrange-my-projects-result.v1', (await fetched('/workspace/retained-runs/' + r.runId)).output));
        const { status = null, readAt = null, projects = [] } = read.get(r.runId) ?? {};
        return { run: r.runId, status, readAt: Date.parse(readAt ?? '') || 0, projects: projects.map((/** @type {any} */ p) => ({ ...p, ...(p.at ? { at: Date.parse(p.at) } : {}) })) };
      }));
      said.push(...some);
      if (some.some((a) => a.status === 'KEPT')) return said;
    }
    if (before) throw Error('PROJECT_LIST_NOT_FOUND');
    return said;
  }

  // @capability:hold-project-list.v1 @scenario:list-as-left @scenario:keep-change @scenario:change-on-its-way @scenario:what-i-said-unread
  //   @scenario:list-unread @scenario:change-not-kept
  /** The list read, or one change to it kept. @param {'read' | 'keep'} asks @param {string[]} projects @param {any} change @param {Promise<any>} [listed] what the list's read answers */
  async function hold(asks, projects, change, listed) {
    const came = (/** @type {Promise<any>} */ work) => work.catch((err) => ({ code: err instanceof TypeError ? 'API_UNREACHABLE' : codeOf(err) }));
    const [said, list] = await Promise.all([came(answers().then((a) => ({ code: null, answers: a }))), listed && came(listed), openSej('agent/js/hold-project-list.sej.json')]);
    /** @type {Map<string, any>} */ const moving = new Map();
    if (asks === 'read') for (const g of going) for (const id of g.projects) moving.set(id, { ...moving.get(id), projectId: id, ...g.change });
    const { holdProjectList } = await openSej('agent/js/hold-project-list.sej.json'), ended = await holdProjectList(asks, projects, change, [...moving.values()], Date.now(), {
      'ide-js': async (/** @type {any} */ step) => { const { ok, says } = await holder.request(step.asked); return { says: ok ? null : says }; },
      'list-agent-conversations': async () => list,
      'run-reads': async () => said,
      'arrange-my-projects': (/** @type {any} */ step) => came(started(call, stream, hostAdmissionOf('arrange-my-projects', W.commands.namespace, step.request))
        .then(async (r) => ({ status: null, code: r.code ?? null, ...(r.output ? await holder.answer('arrange-my-projects-result.v1', r.output) : {}) })).then(({ status, code }) => ({ status, code }))),
    });
    void holder.outcome(ended);
    return ended;
  }

  return {
    /** The projects as the engineer left them. @param {Promise<any>} listed */
    list: (listed) => hold('read', [], null, listed),
    // @capability:hold-project-list.v1 @scenario:keep-change @scenario:change-on-its-way @scenario:change-not-kept
    /** One change kept, after those already on their way. @param {string[]} projects @param {any} change @returns {Promise<{ status: string, code: string | null }>} */
    keep(projects, change) {
      const mine = { projects, change }, kept = turn.then(() => hold('keep', projects, change)).then(({ status, code }) => ({ status, code })).finally(() => { going.splice(going.indexOf(mine), 1); });
      going.push(mine);
      turn = kept.catch(() => null);
      return kept;
    },
  };
}
/** When a project last changed: saved to, or said something of. @param {any} p */
const changedAt = (p) => Math.max(p.updatedAt ? Date.parse(p.updatedAt) : 0, p.at ?? 0) || null;

// ---- which group each stands in

/** @type {any} */
let circuit = null;
/** @type {{ key: string, projects: any, answer: any }} */
let last = { key: '', projects: null, answer: null };
/** The finder, opened once. It calls no provider, so it answers at once from then on. A page that can't open it lists the projects as they were read. */
export const finds = async () => { try { circuit ??= await openSej('agent/js/find-project.sej.json'); } catch { /* listed as read */ } };
// @capability:find-project.v1 @scenario:group-by-kind @scenario:group-by-language @scenario:place-older @scenario:search-projects @scenario:keep-tests-apart @scenario:show-alike
//   @scenario:drafts-inside
/** The projects in their groups, or null until the finder is open. @param {any[]} projects @param {any} [form] @param {string | null} [source] */
export function found(projects, form = {}, source = null) {
  if (!circuit) return null;
  const now = Date.now(), key = JSON.stringify([form.projectFind, form.projectName, source, Math.floor(now / 60000)]);
  if (last.projects !== projects || last.key !== key) {
    const read = projects.map((p) => ({ projectId: p.projectId, name: p.name, start: p.start ?? null, source: p.source ?? null, purpose: p.purpose ?? null, draftOf: p.draftOf ?? null,
      archived: !!p.archived, opening: p.opening ?? null, updated: changedAt(p) }));
    last = { key, projects, answer: circuit.findProject(read, form.projectFind ?? '', form.projectName ?? '', source, now) };
  }
  return last.answer;
}
// @capability:find-project.v1 @scenario:list-beside-conversations
/** Where each project stands, by its ID: work, tests, archived or a draft. Every one is work until the finder is open. @param {any[]} projects */
export function placesOf(projects) {
  const at = new Map(found(projects)?.places.map((/** @type {any} */ p) => [p.projectId, p.place]));
  return (/** @type {any} */ p) => at.get(p.projectId) ?? 'work';
}

// ---- drawn

const btn = (/** @type {string} */ t, /** @type {string} */ glyph, /** @type {string} */ label, says = '', cls = '', off = false) =>
  `<button type="button" class="fk-pb ${cls}" data-t="${esc(t)}" aria-label="${esc(label)}" title="${esc(label)}"${off ? ' disabled' : ''}>${icon(glyph)}${says ? `<span>${esc(says)}</span>` : ''}</button>`;
/** @param {any} p a project */
function ago(p) {
  const at = changedAt(p);
  if (!at) return '';
  const m = Math.floor((Date.now() - at) / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24), Q = L.when;
  return m < 1 ? Q.now : m < 60 ? fill(Q.minutes, { n: m }) : h < 24 ? fill(Q.hours, { n: h }) : d === 1 ? Q.day : d < 30 ? fill(Q.days, { n: d }) : new Date(at).toLocaleDateString();
}
/** Whether a change to a project can be kept: what was said before is read. @param {any[]} projects */
export const offers = (projects) => projects.some((p) => typeof p.archived === 'boolean');
const head = (/** @type {string} */ id) => ({ word: L[id] ?? words.start[id].word, glyph: words.start[id]?.glyph ?? (id === 'tests' ? 'flask' : id === 'archived' ? 'archive' : 'folder') });
/** What the language a project started in is called, as New project called it. @param {string} id */
const inLanguage = (id) => nativeLanguages().find((x) => x.id === id)?.word ?? id;
/** Tests and archived projects stand folded until they are opened or searched. @param {any} f @param {string} id */
const openAt = (f, id) => f.folds?.[id] ?? (!!f.projectFind?.trim() || !['tests', 'archived'].includes(id));
const flat = (/** @type {any[]} */ projects) => ({ status: 'LISTED', places: [], groups: [{ id: 'other', projects: projects.map((p) => ({ projectId: p.projectId, drafts: [] })) }], shown: projects.length, alike: { projects: [], more: 0 } });
const openRow = (/** @type {any} */ p, /** @type {string} */ glyph) => `<button type="button" class="fk-tfb" data-t="project:${esc(p.projectId)}" title="${esc(fill(words.open, { name: p.name }))}">${icon(glyph)}<span>${esc(p.name)}</span></button>`;

// @capability:find-project.v1 @scenario:group-by-kind @scenario:group-by-language @scenario:search-projects @scenario:keep-tests-apart @scenario:drafts-inside
// @capability:arrange-projects.v1 @scenario:archive-projects @scenario:restore-projects @scenario:rename-project @scenario:sort-tests @scenario:changes-unread
/** The list: what finds a project, what is said of the last change, and the groups. @param {any[]} projects @param {any} f the form @param {any} note */
export function projectListHtml(projects, f = {}, note = null) {
  const F = found(projects, f) ?? flat(projects), byId = new Map(projects.map((p) => [p.projectId, p])), can = offers(projects), { picked } = f, search = f.projectFind ?? '';
  const place = new Map(F.places.map((/** @type {any} */ p) => [p.projectId, p]));
  /** @param {any} at @param {string} group @returns {string} */
  const row = ({ projectId: id, drafts = [] }, group) => {
    const p = byId.get(id), on = picked?.includes(id), from = group === 'language' ? inLanguage(place.get(id).source) : place.get(id)?.source;
    if (f.renaming === id) return `<li class="fk-tf fk-pr"><input class="fk-prename" type="text" maxlength="60" data-form="projectRename" data-t="input:project-rename" value="${esc(f.projectRename)}" aria-label="${esc(fill(L.renameField, { name: p.name }))}">
      <span class="fk-pacts is-on">${btn('projects:name', 'check', L.save)}${btn('projects:keep', 'x', L.keep)}</span></li>`;
    const tick = picked ? `<button type="button" class="fk-ptick" role="checkbox" aria-checked="${!!on}" data-t="projects:pick:${esc(id)}" aria-label="${esc(fill(L.selectOne, { name: p.name }))}">${on ? icon('check') : ''}</button>` : '';
    const acts = !can || picked ? '' : `<span class="fk-pacts">${btn('projects:rename:' + id, 'pencil', fill(L.renameOne, p))}${group === 'archived' ? btn('projects:restore:' + id, 'undo', fill(L.restoreOne, p)) : btn('projects:archive:' + id, 'archive', fill(L.archiveOne, p))}</span>`;
    const says = [from && !['software', 'draft'].includes(group) ? from : '', p.maker === 'agent' ? L.byAgent : '', ago(p)].filter(Boolean).join(' · ');
    return `<li class="fk-tf fk-pr${on ? ' on' : ''}">${tick}${openRow(p, group === 'draft' ? 'derive' : 'cube')}<small>${esc(says)}</small>${acts}</li>${drafts.map((/** @type {string} */ d) => row({ projectId: d }, 'draft')).join('').replaceAll('class="fk-tf fk-pr', 'class="fk-tf fk-pr is-draft')}`;
  };
  const groups = F.groups.map((/** @type {any} */ g) => {
    const { word, glyph } = head(g.id), open = openAt(f, g.id);
    return `<section class="fk-pg"><button type="button" class="fk-pgh" data-t="projects:fold:${g.id}" aria-expanded="${open}" title="${esc(fill(open ? L.hide : L.show, { group: word }))}">${icon(open ? 'chev-down' : 'chev-right')}${icon(glyph)}<b>${esc(word)}</b><small>${g.projects.length}</small></button>
      ${open ? `<ul class="fk-tree">${g.projects.map((/** @type {any} */ p) => row(p, g.id)).join('')}</ul>` : ''}</section>`;
  }).join('');
  const none = F.status === 'NO_MATCH' ? `<p class="ed-note" role="status">${icon('search')}<span>${esc(fill(L.noMatch, { search: search.trim() }))}</span></p><div class="fk-ns-go">${btn('projects:clear', 'x', L.clear, L.clear)}</div>` : '';
  const at = (/** @type {string} */ id) => place.get(id)?.place, off = !picked?.length;
  const bar = !picked ? `<div class="fk-pbar"><label>${icon('search')}<input type="search" data-form="projectFind" data-t="input:project-find" placeholder="${esc(L.find)}" aria-label="${esc(L.find)}" value="${esc(search)}"></label>
      <small role="status">${esc(search.trim() ? fill(L.count, { shown: F.shown, all: projects.length }) : fill(L.all, { all: projects.length }))}</small>${can ? btn('projects:select', 'checklist', L.select, L.select) : ''}${buildActs(null)}</div>`
    : `<div class="fk-pbar is-pick" role="group" aria-label="${esc(L.select)}"><b role="status">${esc(fill(L.chosen, { n: picked.length }))}</b>${btn('projects:all', 'checklist', L.selectAll, L.selectAll)}
      ${picked.length && picked.every((/** @type {string} */ id) => at(id) === 'archived') ? btn('projects:restore', 'undo', L.restore, L.restore) : btn('projects:archive', 'archive', L.archive, L.archive, 'is-main', off)}
      ${picked.length && picked.every((/** @type {string} */ id) => at(id) === 'tests') ? btn('projects:work', 'folder', L.asWork, L.asWork) : btn('projects:test', 'flask', L.asTests, L.asTests, '', off)}${buildActs(picked)}${btn('projects:stop', 'x', L.stop, L.stop)}</div>`;
  const said = note ? `<p class="fk-psaid${note.failed ? ' is-error' : ''}" role="${note.failed ? 'alert' : 'status'}"><span>${esc(note.says)}</span>${note.undo ? btn('projects:undo', 'undo', L.undo, L.undo) : ''}</p>` : '';
  return `<div class="fk-plist">${bar}${said}${can ? '' : `<p class="fk-psaid"><span>${esc(L.waits)}</span>${btn('projects:again', 'refresh', L.again, L.again)}</p>`}${none}${groups}</div>`;
}
// @capability:find-project.v1 @scenario:show-alike
/** The projects like the one being named, under New project's name. @param {any[]} projects @param {any} f @param {string | null} source */
export function alikeHtml(projects, f, source) {
  const F = found(projects, f, source);
  if (!F?.alike.projects.length) return '';
  const byId = new Map(projects.map((p) => [p.projectId, p]));
  return `<div class="fk-alike" role="status"><span>${esc(L.alike)}</span><ul class="fk-tree">${F.alike.projects.map((/** @type {string} */ id) => { const p = byId.get(id); return `<li class="fk-tf fk-pr">${openRow(p, 'cube')}<small>${esc(ago(p))}</small></li>`; }).join('')}</ul>
    ${F.alike.more && f.projectName?.trim() ? btn('projects:more', 'search', fill(L.more, { n: F.alike.more }), fill(L.more, { n: F.alike.more })) : ''}</div>`;
}
/** What the list draws that can be pressed. @param {any} D @param {any} S @param {Set<string>} out */
export function listTargets(D, S, out) {
  for (const [, t] of projectListHtml(D.places.projects, S.form, D.places.note).matchAll(/data-t="((?:projects|input):[^"]+)"(?![^>]* disabled)/g)) out.add(t);
  if (found(D.places.projects, S.form)?.alike.more) out.add('projects:more');
  buildTargets(S.form?.picked ?? null, out);
}

// ---- pressed

/** @param {any} on the page: what is on its screen (`now`), its list, and what it reads, runs, holds and draws with */
export function projectLists(on) {
  const { holder } = on;
  // @capability:arrange-projects.v1 @scenario:archive-projects @scenario:undo-change @scenario:restore-projects @scenario:rename-project @scenario:sort-tests
  //   @scenario:nothing-to-change @scenario:changes-unread @scenario:change-refused
  /** One change to one or more projects, from its press to what it came to. @param {string} change @param {string[]} projects @param {string | null} name */
  async function arrange(change, projects, name) {
    const page = on.now(), P = page.D.places, before = P.projects, one = before.find((/** @type {any} */ p) => p.projectId === projects[0]);
    const lists = (/** @type {any[]} */ all, /** @type {any} */ note) => { on.lists(all); Object.assign(P, { projects: all, note }); on.draw(); };
    const gives = (/** @type {(step: any) => any} */ answer) => async (/** @type {any} */ step) => { try { return { code: null, ...await answer(step) }; } catch (err) { return { code: codeOf(err) }; } };
    const as = (/** @type {any} */ p, /** @type {string | null} */ to) => ({ ...p, ...(change === 'rename' ? { name: to } : change === 'archive' || change === 'restore' ? { archived: change === 'archive' } : { purpose: change }), at: Date.now() });
    const { arrangeProjects } = await openSej('agent/js/arrange-projects.sej.json');
    const ended = await arrangeProjects(change, projects, name, {
      'ide-js': gives(async (step) => {
        if (step.asked) { const { ok, says } = await holder.request(step.asked); return { says: ok ? null : says, offered: offers(before) ? 'YES' : 'NO', was: one?.name ?? null }; }
        if (step.back) return void lists(before, { failed: true, says: fill(L.failed, { n: projects.length, code: step.code }) });
        lists(P.projects.map((/** @type {any} */ p) => (projects.includes(p.projectId) ? as(p, step.name) : p)), { says: fill(L.said[change], { n: projects.length, name: step.name }), undo: step.undo });
      }),
      'arrange-my-projects': gives((step) => on.keeps(step.projects, step.change)),
      'list-agent-conversations': gives(async () => {
        await on.readList();
        if (on.now() === page && on.list().state === 'read') { P.projects = on.list().projects; on.draw(); }
      }),
    });
    void holder.outcome(ended);
  }

  /** A press on the list. @param {string} t */
  function press(t) {
    const page = on.now(), { D } = page, f = page.S.form ?? {}, [, what, id] = t.split(':'), P = D.places;
    const put = (/** @type {any} */ form) => { page.S = { ...page.S, form: { ...page.S.form, ...form } }; on.draw(); };
    const F = found(P.projects, f);
    if (what === 'fold') return put({ folds: { ...f.folds, [id]: !openAt(f, id) } });
    if (what === 'again') return void on.readList().then(() => { if (on.now() === page && on.list().state === 'read') P.projects = on.list().projects; on.draw(); });
    if (what === 'clear') return put({ projectFind: '' });
    if (what === 'more') return put({ projectFind: f.projectName });
    if (what === 'select') return put({ picked: [], renaming: null });
    if (what === 'stop') return put({ picked: null });
    if (what === 'all') return put({ picked: F.groups.filter((/** @type {any} */ g) => openAt(f, g.id)).flatMap((/** @type {any} */ g) => g.projects.map((/** @type {any} */ p) => p.projectId)) });
    if (what === 'pick') return put({ picked: f.picked.includes(id) ? f.picked.filter((/** @type {string} */ x) => x !== id) : [...f.picked, id] });
    if (what === 'keep') return put({ renaming: null });
    if (what === 'rename') {
      put({ renaming: id, projectRename: P.projects.find((/** @type {any} */ p) => p.projectId === id)?.name });
      return void /** @type {any} */ (on.root().querySelector('.fk-prename'))?.select();
    }
    const undo = P.note?.undo, asked = what === 'undo' ? [undo.change, undo.projects, undo.name] : what === 'name' ? ['rename', [f.renaming], f.projectRename] : [what, id ? [id] : f.picked, null];
    put({ picked: null, renaming: null });
    return void arrange(.../** @type {[string, string[], string | null]} */ (asked));
  }
  return { press };
}
