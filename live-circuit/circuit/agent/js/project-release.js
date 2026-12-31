// @ts-check
// A release of the open project (frontend/data/interface/release-project.v1.feature). agent/js/release-project.sej.json puts the changes in order,
// fills each from the receipts before it and says when to stop. Here is only what it asks for, one run for each change, and how the Release window
// is drawn. Every word is data/ide.json's.
import { fill } from '../../sej/js/model.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { hostAdmissionOf, started } from '../../workbench/js/runs.js';
import { icon } from '../../workbench/js/lens.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { releaseOf } from './build.js';
import { W } from './data.js';
import { bringForward } from './resolution-view.js';

const words = W.frontendIde.projects.release, codeOf = (/** @type {any} */ err) => String(err?.message ?? err);
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const count = (/** @type {{ one: string, many: string }} */ w, /** @type {number} */ n) => fill(n === 1 ? w.one : w.many, { n });
const digestOf = (/** @type {any} */ value) => 'sha256:' + String(sha256(canonical(value))).replace(/^sha256:/, '');
/** Each kind of change: the field a circuit answers it in, and the kind of change the estate applies it as. A review declares nothing. */
const KINDS = Object.entries({ review: ['proposal', null], library: ['dependency', 'model-declare-semantic-object'], port: ['mechanic', 'model-declare-platform-capability'],
  identity: ['identity', 'model-declare-provider-identity'], binding: ['binding', 'model-declare-port-provider-binding'], declaration: ['publish', 'content-artifact-change'],
  selection: ['activate', 'capability-authoring'], feature: ['specify', 'model-declare-capability-feature'] });
/** What a receipt says that a later change, or the engineer, needs. */
const SAID = ['declared_id', 'capability_id', 'provider_id', 'provider_profile_id', 'definition_digest', 'before_digest', 'after_digest', 'content_digest', 'document_digest'];
const KEPT = 'sfx.release.receipts', MOST = 400;

/** The changes a circuit answered, each with the digest its run will be kept by. @param {any} answer @param {Map<string, any>} [held] each request, by that digest */
export const changesOf = (answer, held = new Map()) => KINDS.flatMap(([kind, [field, change]]) => {
  const said = answer?.[/** @type {string} */ (field)];
  if (said == null) return [];
  const request = change ? { contractId: 'declared-change.v1', changeKind: change, payload: JSON.parse(said) } : said, input = digestOf(request);
  held.set(input, request);
  return [{ kind, input }];
});
/** What a kept run says it applied. @param {{ run: string, at: string | null, input: string | null, state: string }} run @param {any} output */
export const receiptOf = ({ run, at, input, state }, output) => ({ run, at, input, change: output?.changeKind ?? null, said: output?.disposition ?? output?.status ?? null, state, of: output?.providerId ?? null,
  rows: (output?.result ?? []).flat().map((/** @type {any} */ r) => (typeof r?.value === 'string' ? JSON.parse(r.value) : r)).map((/** @type {any} */ r) => Object.fromEntries(SAID.filter((k) => typeof r?.[k] === 'string').map((k) => [k, r[k]]))).filter((/** @type {any} */ r) => Object.keys(r).length) });

/** What each project's Release window shows. @type {Map<string, any>} */
const screens = new Map();
const idOf = (/** @type {any} */ D) => D.savesTo ?? D.project.id;
const screen = (/** @type {string} */ id) => screens.get(id) ?? { open: false, view: null, busy: '', sending: null, copied: false };
/** The receipts of finished runs never change, so this device keeps them. @returns {Record<string, any>} */
const receiptsKept = () => { try { return JSON.parse(localStorage.getItem(KEPT) ?? '{}'); } catch { return {}; } };
const keepReceipts = (/** @type {Record<string, any>} */ all) => { try { localStorage.setItem(KEPT, JSON.stringify(Object.fromEntries(Object.entries(all).sort(([, a], [, b]) => (a.at < b.at ? 1 : -1)).slice(0, MOST)))); } catch { /* they are read again */ } };

const press = (/** @type {string} */ t, /** @type {string} */ inner, about = '', cls = 'cu-back') => `<button type="button" class="${cls}" data-t="release:${esc(t)}"${about ? ` title="${esc(about)}"` : ''}>${inner}</button>`;
const short = (/** @type {string} */ digest) => digest.replace(/^sha256:/, '').slice(0, 12);
const left = (/** @type {any} */ e, /** @type {string} */ by) => (e?.changes ?? []).filter((/** @type {any} */ c) => c.press === by && c.state !== 'STANDS').length;

// @capability:release-project.v1 @scenario:see-changes
/** Release, in the workspace's bar: it opens the window, or puts it away. @param {any} D @param {any} s */
export function releaseTools(D, s) {
  if (!D.takes || !D.snapshot || !s.build?.spec) return '';
  const on = screen(idOf(D)).open;
  return `<button type="button" class="tb" data-t="release:${on ? 'close' : 'show'}" aria-pressed="${on}" title="${esc(words.about)}">${icon('release')}<span>${esc(words.title)}</span></button>`;
}
/** The window, by the name the workspace's data gives it, while it is open for this project; empty while it isn't. @param {any} D @returns {string} */
export const releaseWindow = (D) => (D.takes && D.snapshot && screen(idOf(D)).open ? words.window : '');
// @capability:release-project.v1 @scenario:see-changes @scenario:already-stands @scenario:publish @scenario:release-providers @scenario:activate
//   @scenario:stop-first @scenario:cases-first @scenario:someone-elses @scenario:save-first @scenario:something-first @scenario:not-prepared @scenario:not-as-published
/** The Release window: every change in the order it is sent, where each stands, and the one press that comes next. @param {any} D */
export function releaseHtml(D) {
  const id = idOf(D), v = screen(id), e = v.view, code = e?.code ?? '';
  const says = !e ? words.intro : fill(e.status === 'DIFFERS' && !e.reads?.holds ? words.notReadBack : words.ended[e.status] ?? words.ended.STOPPED, { code: words.codes[code] ?? code, digest: e.stands ? short(e.stands) : words.nothing, holds: e.reads?.holds ? short(e.reads.holds) : words.nothing, published: e.reads?.published ? short(e.reads.published) : words.nothing });
  const wrong = e && !['LOOKED', 'STANDS', 'AGAIN', 'PUBLISHED', 'ACTIVATED'].includes(e.status), toPublish = left(e, 'publish'), toActivate = left(e, 'activate');
  const next = v.busy ? '' : !e ? press('look', esc(words.look), words.lookAbout, 'cu-back cu-go') : `${e.status === 'TAKEN' ? press('over', esc(words.over), words.overAbout) : wrong && e.status !== 'STOPPED' && e.status !== 'NOT_YET' ? '' : toPublish ? press('publish', esc(count(words.publish, toPublish)), words.publishAbout, 'cu-back cu-go')
    : toActivate ? press('activate', esc(count(words.activate, toActivate)), words.activateAbout, 'cu-back cu-go') : ''}${press('look', esc(words.again), words.lookAbout)}`;
  const state = (/** @type {any} */ c) => (v.sending === c.of + ' ' + c.kind ? `<span role="status">${esc(words.sending)}</span>`
    : c.run ? `<a class="cu-at" href="/circuit/explorer?run=${encodeURIComponent(c.run)}" title="${esc(words.opens)}">${esc(words.states[c.state])}</a>${c.before ? ` <small>${esc(fill(words.before, { digest: short(c.before) }))}</small>` : ''}` : esc(words.states[c.state]));
  const line = (/** @type {any} */ c) => `<tr><th>${esc(words.kinds[c.kind])}</th><td>${esc(words.presses[c.press])}</td><td>${state(c)}</td></tr>`;
  const table = (/** @type {any[]} */ changes) => `<table><thead><tr><th>${esc(words.change)}</th><th>${esc(words.press)}</th><th>${esc(words.state)}</th></tr></thead><tbody>${changes.map(line).join('')}</tbody></table>`;
  const groups = [...new Set((e?.changes ?? []).map((/** @type {any} */ c) => c.of))].map((g) => e.changes.filter((/** @type {any} */ c) => c.of === g)), waits = (/** @type {any[]} */ g) => g.filter((c) => c.state !== 'STANDS').length;
  const name = (/** @type {any[]} */ g) => `<b>${esc(g[0].title)}</b> <small>${esc(g[0].of)}</small>`;
  const rows = groups.length < 2 ? groups.map(table).join('') : [...groups.filter(waits).map((g) => `<h4>${name(g)}</h4>${table(g)}`), ...groups.filter((g) => !waits(g)).map((g) => `<details><summary>${name(g)} ${esc(count(words.applied, g.length))}</summary>${table(g)}</details>`)].join('');
  const fails = [...(e?.status === 'NOT_PROVED' && code ? [words.codes[code] ?? code] : []), ...(e?.failed ?? []).map((/** @type {string} */ f) => fill(words.fails, { label: f })), ...(e?.open ? [count(words.undecided, e.open)] : [])];
  return `<div class="cu"><header><h3>${esc(words.title)}</h3>${v.busy ? `<span role="status">${esc(v.busy)}</span>` : next}</header>
    ${says ? `<p${wrong ? ' class="cu-why" role="alert"' : ''}>${esc(says)}</p>` : ''}${fails.length ? `<ul>${fails.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
    ${rows}
    ${e?.changes?.some((/** @type {any} */ c) => c.run) && !v.busy ? `<p>${press('copy', esc(v.copied ? words.copied : words.copy), words.copyAbout)}</p>` : ''}</div>`;
}
/** Every receipt as a table a record takes. @param {any[]} changes */
const tableOf = (changes) => [[words.change, words.of, words.run, words.after], ['---', '---', '---', '---'], ...changes.filter((c) => c.run).map((c) => [words.kinds[c.kind], c.of, '`' + c.run + '`', c.after ? '`' + c.after + '`' : ''])].map((r) => `| ${r.join(' | ')} |`).join('\n') + '\n';

/** @param {any} on the page: what is on its screen (`now`), and what it runs, reads and draws with */
export function projectReleases(on) {
  const opened = (/** @type {string} */ id) => { const D = on.now()?.D.resolution; return D?.takes && D.snapshot && idOf(D) === id ? D : null; };
  const show = (/** @type {string} */ id, /** @type {any} */ now) => { screens.set(id, { ...screen(id), ...now }); on.draw(); };
  /** What came of one step, or the code that says why nothing did. @param {(step: any) => any} answer */
  const gives = (answer) => async (/** @type {any} */ step) => { try { return { code: null, ...await answer(step) }; } catch (err) { return { code: err instanceof TypeError ? 'API_UNREACHABLE' : codeOf(err) }; } };
  /** What the estate runs under each ID, read once in a look, and again before anything is activated. @type {Map<string, Promise<any>>} */
  const documents = new Map();

  // @capability:release-project.v1 @scenario:already-stands @scenario:go-on
  /** What this engineer's runs applied, newest first, and any still going. Reading admits no run. @param {string} id @param {string[]} capabilities */
  async function runsKept(id, capabilities) {
    const lists = await Promise.all(capabilities.map((c) => on.fetched('/workspace/retained-runs?capabilityId=' + encodeURIComponent(c) + '&limit=100'))), kept = receiptsKept(), now = Date.now();
    // A run says what it was asked only once it ends. Until then, all that is known is that a change is on its way.
    const ended = (/** @type {any} */ r) => ['completed', 'failed'].includes(r.state), going = (/** @type {any} */ r) => !ended(r) && r.capabilityId === 'apply-declared-change' && now - Date.parse(r.admittedAt) < 600_000;
    const rows = lists.flatMap((l) => l.runs).filter((/** @type {any} */ r) => kept[r.runId] || ended(r) || going(r)).sort((/** @type {any} */ a, /** @type {any} */ b) => (a.admittedAt < b.admittedAt ? 1 : -1));
    const asks = rows.filter((/** @type {any} */ r) => !kept[r.runId] && ended(r));
    let at = 0, done = 0;
    await Promise.all(Array.from({ length: 12 }, async () => {
      while (at < asks.length) {
        const r = asks[at++], d = await on.fetched('/workspace/retained-runs/' + encodeURIComponent(r.runId)), input = d.run?.capability?.inputDigest;
        if (input) kept[r.runId] = receiptOf({ run: r.runId, at: r.admittedAt, input, state: r.state }, d.output);
        show(id, { busy: fill(words.readingRuns, { n: ++done, all: asks.length }) });
      }
    }));
    keepReceipts(kept);
    return rows.map((/** @type {any} */ r) => kept[r.runId] ?? (ended(r) ? null : receiptOf({ run: r.runId, at: r.admittedAt, input: null, state: 'running' }, null))).filter(Boolean);
  }
  /** @param {string} capabilityId */
  function declaredDocument(capabilityId) {
    const was = documents.get(capabilityId);
    if (was) return was;
    const read = started(on.call, on.stream, hostAdmissionOf('read-declared-capability-document', W.commands.namespace, { namespaceId: W.commands.namespace, capabilityId, scenarioId: capabilityId })).then(({ output = null, code = null }) => {
      if (!output) throw Error(code ?? 'NOT_CONFIRMED');
      return output;
    });
    documents.set(capabilityId, read);
    void read.catch(() => documents.delete(capabilityId));
    return read;
  }

  // @capability:release-project.v1 @scenario:see-changes @scenario:already-stands @scenario:publish @scenario:release-providers @scenario:activate @scenario:go-on
  //   @scenario:stop-first @scenario:cases-first @scenario:someone-elses @scenario:save-first @scenario:something-first @scenario:not-prepared @scenario:not-as-published
  /** One press: a turn for each change, until nothing is left of it or one isn't applied. @param {'look' | 'publish' | 'activate'} asks @param {string} id @param {string | null} over */
  async function release(asks, id, over) {
    const D = opened(id), from = D && releaseOf(D, on.now().S.resolution);
    if (!from) return show(id, { view: { status: 'NOT_PREPARED', code: 'NOT_COMPILED', failed: [], open: 0, changes: [] } });
    const unsaved = () => Object.keys(on.unkept(id)).length > 0;
    /** What an earlier save left on this device, saved now: YES once it is, NO while it isn't, null where nothing was left. */
    const saves = async () => { if (!unsaved()) return null; try { await on.keepWritten(id); await on.savesDone(id); } catch { return 'NO'; } return unsaved() ? 'NO' : 'YES'; };
    const text = (/** @type {any} */ v) => (typeof v === 'string' ? v : null), byName = new Map(from.cases.map((/** @type {any} */ f) => [f.label, f]));
    const circuit = { id: from.circuit.id, title: from.title, digest: digestOf(from.circuit), cases: from.cases.map((/** @type {any} */ f) => ({ label: f.label, dependencyDigest: text(f.given?.dependencyDigest), providerDigest: text(f.given?.providerDigest), replaces: text(f.given?.replaces) })) };
    /** Each request, by the digest its run is kept by. @type {Map<string, any>} */ const held = new Map();
    const all = left(screen(id).view, asks);
    let sent = 0;
    show(id, { busy: words.checking, copied: false });
    if (asks !== 'publish') documents.delete(circuit.id);
    if (asks === 'look') documents.clear();
    const changed = (/** @type {any} */ step) => ({ answers: step.asked.map((/** @type {any} */ { case: label, as, ...digests }) => {
      const f = byName.get(label), { result = null, caught = null } = from.run({ ...f, given: { ...f.given, ...digests } });
      return { case: label, as, of: result?.providerId ?? null, port: result?.port ?? null, status: result?.status ?? null, code: caught?.code ?? null, changes: changesOf(result, held) };
    }) });
    const applied = (/** @type {(request: any) => any} */ admission) => gives(async (step) => {
      const { kind, input } = step.change, view = screen(id).view, at = new Date().toISOString();
      const row = view?.changes?.find((/** @type {any} */ c) => c.kind === kind && c.press === asks && c.state !== 'STANDS');
      show(id, { sending: row ? row.of + ' ' + kind : null, busy: fill(words.sendingOne, { n: ++sent, all: Math.max(all, sent), kind: words.kinds[kind] }) });
      const { runId = null, output = null, code = null } = await started(on.call, on.stream, admission(held.get(input)));
      show(id, { sending: null });
      if (!runId) return { code: code ?? 'NOT_CONFIRMED', run: null };
      // An answer that isn't a receipt says nothing was applied, and its run can still be opened.
      const wrong = output ? await on.holder.answer(output.contractId, output).then(() => null, codeOf) : code ?? 'NOT_CONFIRMED', run = receiptOf({ run: runId, at, input, state: output ? 'completed' : 'failed' }, wrong ? null : output);
      if (!wrong) keepReceipts({ ...receiptsKept(), [runId]: run });
      return { code: wrong, run };
    });
    const { releaseProject } = await openSej('agent/js/release-project.sej.json'), { prepareCapabilityDeclaration } = await openSej('agent/js/prepare-capability-declaration.sej.json');
    const answers = {
      'ide-js': gives(async (step) => { const saved = await saves(); if (saved === 'NO') return { says: 'NOT_SAVED', saved }; const { ok, says } = await on.holder.request(step.asked); return { says: ok ? null : says, ...(saved && { saved }) }; }),
      'run-scenario-circuit': gives((step) => (step.asked ? changed(step) : from.proved())),
      'run-reads': gives(async (step) => ({ runs: await runsKept(id, step.capabilities) })),
      'prepare-capability-declaration': gives(async (step) => {
        show(id, { busy: sent ? screen(id).busy : words.writing });
        const { capabilityId, title, replaces } = step.request, namespace = W.commands.namespace;
        const said = await prepareCapabilityDeclaration(from.circuit, from.feature, title, namespace, capabilityId, capabilityId, replaces, { 'read-declared-capability-document': (/** @type {any} */ s) => declaredDocument(s.capabilityId) });
        return { code: said.code, stands: said.replaces, changes: changesOf(said, held) };
      }),
      'apply-declared-change': applied((request) => hostAdmissionOf('apply-declared-change', W.commands.namespace, request)),
      'author-provider': applied((request) => hostAdmissionOf('author-provider', W.commands.namespace, request)),
      'read-declared-capability-document': gives(async (step) => {
        show(id, { busy: words.readingBack });
        documents.delete(step.capabilityId);
        const { document } = await declaredDocument(step.capabilityId), sentText = [...held.values()].find((r) => r.changeKind === 'content-artifact-change')?.payload.text;
        return { holds: document ? digestOf(document) : null, published: sentText ? digestOf(JSON.parse(sentText)) : null };
      }),
    };
    /** @type {any} */ let ended, receipts = null, written = null;
    do {
      ended = await releaseProject(asks, id, circuit, over, receipts, written, answers);
      ({ receipts, written } = ended);
      show(id, { view: ended });
    } while (ended.status === 'AGAIN');
    void on.holder.outcome(ended);
    show(id, { busy: '', sending: null, view: ended });
  }

  /** One press in the Release window. @param {string} t */
  return (t) => {
    const page = on.now(), D = page?.D.resolution, id = D?.snapshot ? idOf(D) : null;
    if (!id) return;
    const v = screen(id), go = (/** @type {'look' | 'publish' | 'activate'} */ asks, /** @type {string | null} */ over = null) => { if (!v.busy) { screens.set(id, { ...v, over }); void release(asks, id, over).catch((err) => show(id, { busy: '', sending: null, view: { ...screen(id).view, status: 'STOPPED', code: codeOf(err) } })); } };
    if (t === 'close') show(id, { open: false });
    else if (t === 'show') { screens.set(id, { ...v, open: true, ...(v.busy ? {} : { view: null }) }); on.moves((/** @type {any} */ R, /** @type {any} */ s) => bringForward(R, s, words.window)); on.draw(); }
    else if (t === 'look') go('look');
    else if (t === 'over') go('look', v.view?.stands ?? 'NOTHING');
    else if (t === 'publish' || t === 'activate') go(t, v.over ?? null);
    else if (t === 'copy') void navigator.clipboard.writeText(tableOf(v.view?.changes ?? [])).then(() => show(id, { copied: true }));
  };
}
