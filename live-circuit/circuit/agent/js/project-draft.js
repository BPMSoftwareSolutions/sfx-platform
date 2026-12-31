// @ts-check
// A change tried as a draft (frontend/data/interface/try-draft.v1.feature). agent/js/try-draft.sej.json decides whether a draft is made, kept,
// dropped or brought back, whether newer work stands in the way, and what opens after. Here is only what it asks for, and how a draft is said
// in the workspace. A draft is its project with changes of its own: project-place.js opens it so. Every word is data/ide.json's.
import { fill } from '../../sej/js/model.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { hostAdmissionOf, started } from '../../workbench/js/runs.js';
import { icon } from '../../workbench/js/lens.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { W } from './data.js';
import { addressOf } from './frontend.js';
import { readProjectCode } from './ide.js';
import { MAKER, offers } from './project-list.js';

const words = W.frontendIde.projects.draft, codeOf = (/** @type {any} */ err) => String(err?.message ?? err), yes = (/** @type {any} */ is) => (is ? 'YES' : 'NO');
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** What a project's files are, as a draft of it remembers them. @param {Record<string, string>} files */
const digestOf = (files) => 'sha256:' + String(sha256(canonical(files))).replace(/^sha256:/, '');
/** What the last press came to, said in the project it left open. @type {{ at: string, says: string, failed?: boolean, undo?: any, replaces?: boolean } | null} */
let said = null;

// @capability:open-saved-project.v1 @scenario:open-draft
// @capability:try-draft.v1 @scenario:try-draft @scenario:drafts-unread
/** How a project stands to its drafts: the project it is a draft of, or none, and what the next draft of it is named.
 * @param {any} record @param {any} of @param {any[]} projects @param {Record<string, string>} imported the files the project was imported with */
export function draftStands(record, of, projects, imported) {
  const names = new Set(projects.filter((p) => p.draftOf === record.projectId).map((p) => p.name));
  let n = 1;
  while (names.has(fill(words.name, { n }))) n++;
  return { id: record.projectId, name: record.name, of: of && { id: of.projectId, name: of.name }, source: record.source ?? null, next: fill(words.name, { n }), record, imported, offered: offers(projects), busy: '' };
}

const btn = (/** @type {string} */ t, /** @type {string} */ glyph, /** @type {string} */ label, about = '', off = false) =>
  `<button type="button" class="tb" data-t="draft:${t}" title="${esc(about || label)}"${off ? ' disabled' : ''}>${icon(glyph)}<span>${esc(label)}</span></button>`;
// @capability:try-draft.v1 @scenario:try-draft @scenario:keep-draft @scenario:drop-draft @scenario:drafts-unread
// @capability:open-saved-project.v1 @scenario:open-draft
/** The workspace's draft controls: Try in a draft on a project; on a draft, whose it is, Keep and Drop. @param {any} D */
export function draftTools(D) {
  const d = D.draft;
  if (!d || !D.takes) return '';
  if (d.busy) return `<span class="se-saving" role="status">${esc(d.busy)}</span>`;
  if (!d.of) return btn('try', 'derive', words.try, d.offered ? words.tryAbout : words.waits, !d.offered);
  return `<span class="fk-draft" role="group" aria-label="${esc(fill(words.is, { name: d.name, project: d.of.name }))}">${icon('derive')}<b title="${esc(fill(words.is, { name: d.name, project: d.of.name }))}">${esc(d.name)}</b>
    ${btn('keep', 'check', words.keep, fill(words.keepAbout, { project: d.of.name }))}${btn('drop', 'x', words.drop, fill(words.dropAbout, { project: d.of.name }))}</span>`;
}
// @capability:try-draft.v1 @scenario:keep-draft @scenario:drop-draft @scenario:take-back-drop @scenario:project-moved-on @scenario:draft-refused
/** What the last press on a draft came to, under the bar of the project it left open. @param {any} D */
export function draftNote(D) {
  if (!said || said.at !== D.draft?.id || D.draft.busy) return '';
  return `<p class="fk-psaid${said.failed ? ' is-error' : ''}" role="${said.failed ? 'alert' : 'status'}"><span>${esc(said.says)}</span>${said.undo ? btn('undo', 'undo', words.undo) : ''}${said.replaces ? btn('replace', 'check', words.replace) : ''}</p>`;
}

/** @param {any} on the page: what is on its screen (`now`), its list, and what it reads, runs, saves, opens and draws with */
export function projectDrafts(on) {
  // @capability:try-draft.v1 @scenario:try-draft @scenario:keep-draft @scenario:drop-draft @scenario:take-back-drop @scenario:project-moved-on
  //   @scenario:drafts-unread @scenario:draft-refused
  /** One press on a project's draft, once at a time. @param {string} t */
  return async function press(t) {
    const page = on.now(), D = page?.D.resolution, d = D?.draft, undo = t === 'undo' ? said?.undo : null, what = undo?.press ?? t, id = undo?.project ?? d?.id;
    if (!d || d.busy) return;
    const busy = (/** @type {string} */ says) => { d.busy = says; on.draw(); }, back = what === 'restore' ? on.list().projects.find((/** @type {any} */ p) => p.projectId === id) : null, name = back?.name ?? d.name;
    const gives = (/** @type {(step: any) => any} */ answer) => async (/** @type {any} */ step) => { try { if (on.now()?.D.resolution !== D) throw Error('PROJECT_CHANGED'); return { code: null, ...await answer(step) }; } catch (err) { return { code: codeOf(err) }; } };
    /** The project as it stands now, and where it keeps its changes. @type {any} */ let under = null;
    let wrote = false;
    /** The draft just made, and what making it comes to: null, or the code that says why not. @type {any} */ let made = null;
    /** @type {Promise<string | null> | null} */ let making = null;
    said = null;
    busy(fill(words.busy[what], { name }));
    const { tryDraft } = await openSej('agent/js/try-draft.sej.json');
    const ended = await tryDraft(what, id, {
      'ide-js': async (/** @type {any} */ step) => {
        if ('asked' in step) return gives(async () => {
          const held = await on.holder.request(step.asked);
          await on.savesDone(d.id);
          // What an earlier page left on this device unsaved is saved first: the press is the engineer's word for it.
          if (Object.keys(on.unkept.of(d.id)).length) await on.keepWritten(d.id);
          const { base, files } = D.snapshot, r = d.record;
          return { says: held.ok ? null : held.says, offered: yes(d.offered), saved: yes(!Object.keys(on.unkept.of(d.id)).length), of: back ? back.draftOf : d.of?.id ?? null,
            changed: d.of ? [...new Set([...Object.keys(base), ...Object.keys(files)])].filter((f) => base[f] !== files[f]).sort() : [],
            draft: { name: d.next, color: r.color, says: { ...(r.start ? { start: r.start } : {}), source: digestOf(files), purpose: r.purpose ?? 'work', maker: MAKER, draftOf: d.id } } };
        })(step);
        d.busy = '';
        if (on.now()?.D.resolution !== D) return null;
        const n = step.files.length, W1 = words.said, project = d.of?.name ?? D.project.name;
        const says = step.status === 'TRYING' ? '' : fill(W1[step.status !== 'REFUSED' || !d.of ? step.status : wrote ? 'TAKEN' : 'HELD'], { name, project, n, files: step.files.join(', '), code: step.code });
        if (says) said = { at: step.opens ?? d.id, says: step.status === 'KEPT' && !n ? fill(W1.EMPTY, { name, project }) : says, failed: ['REFUSED', 'MOVED'].includes(step.status), undo: step.undo, replaces: step.status === 'MOVED' };
        if (step.opens) void on.open(addressOf({ screen: 'ide', ide: { project: step.opens }, conversation: page.S.conversation }));
        else on.draw();
        return null;
      },
      'read-agent-project': gives(async (step) => {
        const body = await on.estateRead('/workspace/agent-projects/' + encodeURIComponent(step.of)), read = readProjectCode(step.of, body, d.imported);
        if (!read) throw Error('ANSWER_DEPARTS_FROM_CONTRACT');
        under = { conversation: body.conversationId ?? null };
        return { moved: yes(d.source && digestOf(read.files) !== d.source) };
      }),
      // The project's own save machine writes them: one run for all, read back, and on this device until it is.
      'send-agent-message': gives(async (step) => {
        busy(fill(words.writing, { n: step.files.length, project: d.of.name }));
        const before = on.unkept.of(step.into);
        on.unkept.set(step.into, { ...before, ...Object.fromEntries(step.files.map((/** @type {string} */ f) => [f, D.snapshot.files[f] ?? null])) });
        await on.keepWritten(step.into, under.conversation);
        // What wasn't saved stays in the draft alone: it never stands over the project on this device.
        const why = /\((\w+)\)/.exec(on.keepingOf(step.into).why)?.[1], left = Object.keys(on.unkept.of(step.into)).length;
        if (left) { on.unkept.set(step.into, before); throw Error(why ?? 'NOT_KEPT'); }
        wrote = true;
        return { kept: 'YES' };
      }),
      // Its ID is its run's, so what the list keeps of it goes while it is being made.
      'arrange-agent-conversation': gives((step) => new Promise((ok) => {
        const command = 'arrange-agent-conversation';
        making = started(on.call, on.stream, hostAdmissionOf('arrange-agent-conversation', W.commands.namespace, { project: step.project }), (/** @type {string} */ id) => { made = { projectId: id, ...step.project }; ok({ project: id }); })
          .then((/** @type {any} */ x) => on.holder.command(command, x)).then(({ output, code }) => (output?.status === 'KEPT' ? null : output?.detail ?? output?.code ?? code ?? 'NOT_KEPT'), codeOf);
        void making.then((code) => ok({ project: null, code }));
      })),
      'arrange-my-projects': gives(async (step) => {
        const [kept, code] = await Promise.all([on.keeps(step.projects, step.change), making]), all = on.list().projects, says = { archived: false, ...step.change, at: Date.now() };
        if (code) return { code };
        // The list stands as it was changed here until it is read again.
        if (kept.status === 'KEPT') on.lists(made ? [{ ...made, ...says }, ...all.filter((/** @type {any} */ p) => p.projectId !== made.projectId)] : all.map((/** @type {any} */ p) => (step.projects.includes(p.projectId) ? { ...p, ...says } : p)));
        return kept;
      }),
    });
    void on.holder.outcome(ended);
  };
}
