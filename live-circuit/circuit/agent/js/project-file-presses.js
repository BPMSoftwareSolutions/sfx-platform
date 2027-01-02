// @ts-check
// What answers the Read and change a project file circuit on the page (agent/js/view-project-file.sej.json, written from
// frontend/data/interface/view-project-file.v1.feature): the project's files as this device has them, the reads and the commands made for the
// signed-in engineer, and what is drawn. The circuit decides whether a press goes on, whether its change is kept, and what is said when it isn't.
// A change is on this device until the project gives it back.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { fill } from '../../sej/js/model.js';
import { hostAdmissionOf, started } from '../../workbench/js/runs.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { buildFeaturePath, buildPress, buildPreview, estateCompiled, workingRevision } from './build.js';
import { W } from './data.js';
import { estateChoices, recordedDebugInput, repairEdit, repairWorkspace, rerunRepair } from './estate-project.js';
import { foldEdits, projectChangeProblem, projectSaveProblem, readProjectCode } from './ide.js';
import { bindPorts, compileSavedFeature, estateProviders } from './page-provider.js';
import { nativeChanges, typedOf } from './native-project.js';
import { DECLARED } from './project.js';
import { buildChanges, portsWith, savedProjectInput, transformRequestOf } from './project-experience.js';
import { bufferOf, openWorkspace } from './project-files.js';
import { PROVIDERS, assembleBinding, bindingOf, transformBinding, transformInput } from './project-verbs.js';
import * as resolution from './resolution-view.js';
import { fixturesRan, saysOf, withAttempt } from './scenario-evidence.js';
import { providerHistory, recordedProposal, recordedRun } from './transform-debug.js';

const words = W.frontendIde, codeOf = (/** @type {any} */ err) => String(err?.message ?? err), CHANGED = 'PROJECT_CHANGED_RELOAD';
const lines = (/** @type {string} */ text) => text.replace(/\n$/, '').split('\n');
const linesOf = (/** @type {Record<string, string | null>} */ changed) => Object.entries(changed).map(([file, text]) => (text == null ? { file, drop: true } : { file, write: lines(text) }));
const at = (/** @type {string} */ id) => '/workspace/agent-projects/' + encodeURIComponent(id), yes = (/** @type {any} */ is) => (is ? 'YES' : 'NO');
/** Where a project's changes are kept: a draft's in the draft, apart from the project it is of. @param {any} D @returns {string} */
const savesTo = (D) => D.savesTo ?? D.project.id;
/** What this device keeps of a project. @param {string} id @param {string} what */
const kept = (id, what) => { try { return JSON.parse(localStorage.getItem(`sfx.project.${id}.${what}`) ?? 'null'); } catch { return null; } };
/** How many files this device has written and the project doesn't keep yet. @param {string} id */
export const unkeptAt = (id) => Object.keys(kept(id, 'unkept') ?? {}).length;
// @capability:open-native-project.v1 @scenario:edit-source @scenario:return-unsaved
/** What this device had no room for stands on the page alone. @type {Map<string, Record<string, string>>} */
const typing = new Map();
/** What is typed in a project of the engineer's own and not saved, by file: this device keeps it until they save it. @param {string} id @returns {Record<string, string>} */
export const typedAt = (id) => typing.get(id) ?? kept(id, 'typed') ?? {};
/** @param {string} id @param {Record<string, string>} files */
function setTyped(id, files) {
  const text = JSON.stringify(files), key = `sfx.project.${id}.typed`;
  if (text === JSON.stringify(typedAt(id))) return;
  try { if (text === '{}') localStorage.removeItem(key); else localStorage.setItem(key, text); typing.delete(id); } catch { typing.set(id, files); }
}
const OPEN = { wrong: null, view: null, saved: null, left: null, reads: null, chosen: null, pinned: null, calls: [] };

/** @param {any} on the page: what is on its screen (`now`), and what it reads, runs, holds and draws with */
export function projectFilePresses(on) {
  const { call, stream, holder, draw, show, fetched, estateRead } = on;
  const shown = (/** @type {any} */ D) => on.now()?.D.resolution === D, state = () => on.now().S.resolution;
  const field = (/** @type {string} */ name) => /** @type {any} */ (on.root().querySelector(name))?.value.trim() ?? '';
  const notice = (/** @type {any} */ D, /** @type {string} */ says) => { D.bindingNotice = says; draw(); };

  // ---- what this device has written and the project doesn't keep yet

  /** The projects whose files are on their way to being kept, and why the last that wasn't kept wasn't. @type {Set<string>} */
  const onWay = new Set();
  let notKept = '';
  // A quota error must never turn a change into an empty queue and a false Saved.
  /** @type {Map<string, Record<string, string | null>>} */
  const pending = new Map();
  /** Each file’s text, or null where it was dropped. @param {string} id @returns {Record<string, string | null>} */
  const unkeptOf = (id) => (pending.has(id) ? { ...pending.get(id) } : kept(id, 'unkept') ?? {});
  const left = (/** @type {string} */ id) => Object.keys(unkeptOf(id)).length;
  /** @param {string} id @param {Record<string, string | null>} files */
  function setUnkept(id, files) {
    try { localStorage.setItem(`sfx.project.${id}.unkept`, JSON.stringify(files)); pending.delete(id); } catch { pending.set(id, files); }
  }
  /** The draft this device keeps for a project, or null. @param {string} id */
  function keptDraft(id) {
    const v = kept(id, 'draft');
    return v && typeof v === 'object' && Object.values(v).every((x) => typeof x === 'string') ? v : null;
  }
  globalThis.addEventListener?.('beforeunload', (event) => {
    const page = on.now(), id = page?.S.ide?.project;
    if (onWay.size || [...pending.values()].some((files) => Object.keys(files).length) || (id && page.D.resolution?.keeping?.state === 'failed' && left(id))) event.preventDefault();
  });
  /** What is said of a project's changes: on their way, not kept (a press keeps them), or kept; with how many files hold one, and whether only
   * this page keeps them. @param {string} id */
  function keepingOf(id) {
    const K = words.tree.kept, n = left(id), one = on.born().get(id), Q = words.projects;
    const now = one?.code ? { state: 'failed', words: Q.again, why: fill(Q.refused, { code: one.code }) } : one && !one.made ? { state: 'saving', words: Q.creating }
      : !n ? { state: 'saved', words: K.saved } : onWay.has(id) ? { state: 'saving', words: fill(K.saving, { n }) } : { state: 'failed', words: fill(K.again, { n }), why: notKept ? fill(K.failed, { code: notKept }) : '' };
    return { ...now, left: n, onPage: pending.has(id) };
  }

  // ---- one press

  /** @type {Promise<any> | undefined} */
  let circuit;
  /** One press on a project's files, from what is asked to what it came to. `as` is what this press alone answers: how it stands, each provider it
   * calls, the lines it writes and what it draws. @param {any} D the project, or null where the page has left it @param {string} asks
   * @param {string[]} files @param {any} [as] @returns {Promise<any>} */
  async function press(D, asks, files, as = {}) {
    const id = as.id ?? savesTo(D), { held = () => D, current = () => true, moved = CHANGED } = as;
    /** @type {any[]} */ let edits = [];
    /** The conversation the edits are kept in: the project's as it stands when it is asked, then the one the receipt names. @type {string | null} */
    let into = null;
    const from = () => (into = as.into ?? held()?.editsIn ?? null);
    const gives = (/** @type {(step: any) => any} */ answer) => async (/** @type {any} */ step) => { try { return { code: null, ...await answer(step) }; } catch (err) { return { code: codeOf(err) }; } };
    /** Only what the page still asks for is answered. */
    const found = (/** @type {(step: any) => any} */ answer) => gives((step) => { if (!current()) throw Error(moved); return answer(step); });
    const { viewProjectFile } = await (circuit ??= openSej('agent/js/view-project-file.sej.json').catch((err) => { circuit = undefined; throw err; }));
    const ended = await viewProjectFile(id, asks, [...new Set(files)], {
      'sej-editor': found(async (step) => {
        if (step.left) return as.again();
        if (!step.asked) { edits = await as.write(step); return { files: edits.length, wrong: edits.map(projectChangeProblem).find(Boolean) || null }; }
        const { ok, says } = await holder.request(step.asked);
        return { ...OPEN, ...await as.open?.(), ...(ok ? {} : { wrong: says }) };
      }),
      'estate-circuits': found((step) => as.ports(step)), 'host-catalog-active': found((step) => as.active(step)), 'run-reads': found((step) => as.runs(step)),
      'run-scenario-circuit': found((step) => as.run(step)), 'project-store': found((step) => as.documents(step)), 'compile-gherkin': found((step) => as.compile(step)),
      'send-agent-message': gives(async () => {
        const K = words.tree.kept, [first] = edits, many = edits.length > 1, before = from();
        const text = many ? fill(K.many, { n: edits.length }) : fill('drop' in first ? K.dropped : K.wrote, { file: first.file });
        const request = { conversationId: before, messageId: crypto.randomUUID(), text, attach: null, as: 'edit', about: null, ...(before ? {} : { project: id }), edit: many ? edits : first };
        const r = await started(call, stream, hostAdmissionOf('send-agent-message', W.commands.namespace, request)).catch(() => ({ code: 'RUN_UNFINISHED' })).then((x) => holder.command('send-agent-message', x)), out = r.output;
        into = out?.conversationId ?? null;
        return { status: out?.status ?? null, command: out?.command ?? null, conversation: into, project: out?.projectId ?? null, into: before, code: out?.code ?? r.code ?? null };
      }),
      // The project as it was opened, or as it was sent: every file, the ones only the project keeps for itself among them.
      'read-agent-project': gives(async (step) => {
        const sent = step.against === 'what was sent';
        if (as.reads) return as.reads(await estateRead(at(id)));
        if (!sent && !current()) throw Error(moved);
        // The receipt named this project: what is written next goes to the same conversation, whatever the read says.
        if (sent && held()) held().editsIn ??= into;
        const body = await (sent ? estateRead : fetched)(at(id)), base = held()?.snapshot, kept = sent ? into : from();
        const read = readProjectCode(id, body, base?.base ?? {}), want = base && (sent ? foldEdits(base.files, edits) : base.files);
        return { same: yes(want && read && !read.issues.size && (body.conversationId ?? null) === kept && canonical(read.files) === canonical(want)), says: asks === 'keep my changes' ? projectSaveProblem(id, into, body, edits) || null : null };
      }),
      'ide-js': (/** @type {any} */ step) => {
        const D = held();
        if (!step.stopped && edits.length && D) {
          if (D.snapshot) D.snapshot.files = foldEdits(D.snapshot.files, edits);
          D.editsIn = into;
        }
        as.draw?.(step);
        return null;
      },
    });
    void holder.outcome(ended);
    return { ...ended, into };
  }

  // ---- keep what was written

  // @capability:view-project-file.v1 @scenario:keep-project-evidence
  /** What was written to a project and isn't kept yet, kept as lines of its conversation: one run for all of it, then one for what was written
   * meanwhile, until nothing is left. Until it is kept it is on this device, so closing the page or a failure loses nothing. @param {string} id @param {string | null} [conversation] where
   * the project keeps its changes, for one that isn't open here */
  async function keepWritten(id, conversation = null) {
    if (onWay.has(id)) return;
    onWay.add(id);
    notKept = '';
    const page = () => (on.now()?.S.ide?.project === id ? on.now() : null), held = () => page()?.D.resolution ?? page()?.D ?? null;
    const said = () => { const D = held(); if (D) { D.keeping = keepingOf(id); draw(); } };
    let into = held()?.editsIn ?? conversation;
    try {
      await on.born().get(id)?.answered;
      // A project that couldn't be made keeps nothing: it stays on this device until it is made again.
      while (!on.born().get(id)?.code) {
        /** @type {[string, string | null][]} */ const some = [];
        let size = 0;
        for (const [file, text] of Object.entries(unkeptOf(id))) { size += text?.length ?? 0; if (some.length === 100 || (some.length && size > 1000000)) break; some.push([file, text]); }
        if (!some.length) break;
        said();
        const kept = await press(null, 'keep my changes', some.map(([file]) => file), { id, held, into, write: () => linesOf(Object.fromEntries(some)) });
        into ??= kept.into;
        if (kept.error) { notKept = kept.error; break; }
        for (const [file] of some) held()?.fileIssues?.delete(file);
        // Written again since, the later text is still to keep.
        const still = unkeptOf(id);
        for (const [file, was] of some) if (still[file] === was) delete still[file];
        setUnkept(id, still);
      }
    } catch (err) { notKept = codeOf(err); }
    onWay.delete(id);
    said();
    // Every save is confirmed: a version of the project follows once the engineer pauses.
    if (!notKept && into && !Object.keys(unkeptOf(id)).length) on.saved?.(id);
  }
  /** Every file this device hasn't kept in the project, kept now, on the person's press. */
  function keepAgain() {
    const id = on.now()?.S.ide?.project, one = on.born().get(id);
    if (id && !onWay.has(id)) void (one?.code ? on.makeAgain(one.asked, id) : keepWritten(id));
  }
  /** Every file Build keeps for a live project that a press changed, kept as any written file is, so a reload reopens it where it was. A project
   * in the engineer's own language keeps only what they saved. Opening it keeps nothing, and neither does the design's replay.
   * @param {any} D @param {any} s */
  function keepBuild(D, s) {
    if (!(s.build || s.nat) || !D.takes) return;
    const { kept, changed } = (s.nat ? nativeChanges : buildChanges)(D, s, D.keptBuild ?? null), id = savesTo(D);
    if (s.nat) setTyped(id, typedOf(D, s));
    D.keptBuild = kept;
    if (!Object.keys(changed).length) return;
    setUnkept(id, { ...unkeptOf(id), ...changed });
    void keepWritten(id);
    D.keeping = keepingOf(id);
  }
  /** Never go on from a revision the project no longer keeps. @param {any} D */
  async function checkSnapshot(D) {
    const { error } = await press(D, 'check the saved project', [DECLARED]);
    if (error) throw Error(error);
  }
  /** An edit is acknowledged only after the project returns the complete expected revision. @param {any} D @param {any[]} edits @param {() => boolean} current */
  async function keepVerified(D, edits, current) {
    const { error } = await press(D, 'keep the evidence', edits.map((e) => e.file), { current, open: () => ({ saved: yes(!onWay.has(savesTo(D)) && !left(savesTo(D))), left: yes(!onWay.has(savesTo(D)) && left(savesTo(D))) }),
      again: () => leftKept(savesTo(D)), write: () => edits });
    if (error) throw Error(error);
    return { command: 'send-agent-message', status: 'KEPT', conversationId: D.editsIn, projectId: D.project.id };
  }
  /** A save already on its way finishes first, so the next one starts from what the project then keeps. @param {string} id */
  async function savesDone(id) { while (onWay.has(id)) await new Promise((next) => setTimeout(next, 100)); }
  /** What an earlier save left on this device, kept now, or why it still isn't. @param {string} id */
  async function leftKept(id) { await keepWritten(id); await savesDone(id); if (left(id)) throw Error(notKept || 'NOT_KEPT'); return { saved: 'YES' }; }

  // ---- what was tried, kept with the project

  // @capability:view-project-file.v1 @scenario:retain-attempt
  /** An attempt its contract refuses is not saved in part: the reason is shown. @param {any} D @param {any} s @param {any} attempt */
  function attempted(D, s, attempt) { try { return withAttempt(D, s, attempt); } catch (err) { D.bindingNotice = codeOf(err); return s; } }
  // @capability:view-project-file.v1 @scenario:write-scenario-fixture
  /** The fixtures a press of Build's just ran, kept for the revision they ran on. @param {any} D @param {any} was the state before it @param {any} s */
  function fixturesKept(D, was, s) { try { return D.takes ? fixturesRan(D, was, s, new Date().toISOString()) : s; } catch (err) { D.bindingNotice = codeOf(err); return s; } }

  // ---- compile and bind

  /** One estate read of a compile or a bind. A read nothing answers ends with its reason and never holds the press open. @param {string} path */
  const bindRead = (path) => call(path, { signal: AbortSignal.timeout(60000) }).catch((/** @type {any} */ err) => {
    throw Error(err?.name === 'TimeoutError' ? 'The estate did not answer in 60 seconds.' : 'The estate could not be reached.');
  }).then(holder.read);

  // @capability:view-project-file.v1 @scenario:estate-compiler @scenario:compiler-stopped @scenario:compile-with-cases
  /** Only the saved feature is sent, and only the project that asked can receive its answer. @param {any} D @param {any} s */
  async function compileProjectFeature(D, s) {
    if (D.bindingBusy || !s.build?.feature) return;
    const id = savesTo(D), path = buildFeaturePath(D, s.build), revision = workingRevision(D, s.build);
    const current = () => shown(D) && !!state()?.build && state().build.feature === s.build.feature && workingRevision(D, state().build) === revision;
    const log = /** @type {any} */ ({ at: new Date().toISOString(), stage: 'preflight' });
    /** @type {any} */ let answer, build;
    let text = '';
    const next = () => withAttempt(D, estateCompiled(D, state(), answer), { ...log, stage: 'outcome', status: 'passed', outcome: 'COMPILED', findings: [] });
    const stands = () => yes(text && text === s.build.feature.replace(/\n?$/, '\n') && !s.build.conflict && !left(id));
    Object.assign(D, { bindingBusy: true, compiling: log });
    notice(D, 'Checking saved feature…');
    try {
      await press(D, 'compile the feature', [path], { current,
        open: async () => {
          await savesDone(id);
          text = D.snapshot?.files?.[path] ?? '';
          return { saved: stands(), left: yes(left(id)), reads: yes(!s.build.attemptsUnread && !D.fileIssues?.size) };
        },
        again: async () => { await leftKept(id); text = D.snapshot?.files?.[path] ?? ''; return { saved: stands() }; },
        compile: async () => {
          notice(D, 'Resolving compile-gherkin in the estate…');
          answer = await compileSavedFeature(text, { read: bindRead, invoke: (/** @type {any} */ admission, /** @type {(run: string) => void} */ admitted) => {
            if (!current()) throw Error(CHANGED);
            notice(D, 'Compiling saved feature…');
            return started(call, stream, admission, (/** @type {string} */ run) => { admitted(run); if (current()) draw(); });
          } }, log);
        },
        write: () => {
          const { kept, changed } = buildChanges(D, next(), D.keptBuild);
          build = kept;
          notice(D, 'Saving compilation evidence…');
          return linesOf(changed);
        },
        draw: ({ stopped, stage, retains }) => {
          if (!current()) return;
          if (!stopped) { Object.assign(D, { keptBuild: build, bindingNotice: '' }); return show(D, next()); }
          D.bindingNotice = 'Compile stopped · ' + (stage === 'save' ? stage : log.stage) + ' · ' + saysOf(stopped);
          if (retains === 'YES') show(D, attempted(D, state(), { ...log, status: 'failed', findings: [{ provider: 'compile-gherkin', code: stopped }] }));
        } });
    } finally {
      Object.assign(D, { bindingBusy: false, compiling: null });
      if (shown(D)) { if (!current()) D.bindingNotice = 'Project changed. Compile the saved feature again.'; draw(); }
    }
  }

  // @capability:view-project-file.v1 @scenario:keep-provider-binding @scenario:bind-estate-ports @scenario:rebind-providers
  /** Resolve the feature's estate calls together, its ports included. What was tried is kept with the project either way. @param {any} D @param {any} s */
  async function bindBuildPorts(D, s) {
    if (D.bindingBusy) return;
    const rows = s.build.spec.providers, calls = estateProviders(rows).map((p) => p.id), folder = D.surface.workspace.paths.bindings;
    // Only a change to the project itself retires a bind. Opening a panel, a file or a scenario meanwhile leaves it standing.
    const work = ['project', 'feature', 'spec', 'done', 'typed', 'extra'], current = () => shown(D) && !!state()?.build && work.every((k) => state().build[k] === s.build[k]);
    const attempt = { at: new Date().toISOString(), kind: 'bind', stage: 'bind', admitted: false, runs: [], fixtures: [] }, data = { ...D, bindingBusy: false };
    /** @type {any} */ let next, build;
    const bound = () => ({ bound: data.ports.map((/** @type {any} */ p) => p.id) });
    D.bindingBusy = true;
    notice(D, 'Checking estate declarations · ' + calls.join(', '));
    try {
      await press(data, 'bind the providers', [buildFeaturePath(D, s.build)], { current, open: () => ({ calls }),
        ports: async () => {
          const { ports, ...rest } = await bindPorts(rows, bindRead, (D.ports ?? []).filter((/** @type {any} */ p) => p.definitionDigest).map((/** @type {any} */ p) => p.id));
          await savesDone(savesTo(D));
          Object.assign(data, { snapshot: D.snapshot, editsIn: D.editsIn, ports: portsWith(ports, D.ports ?? []), found: ports });
          return { ...rest, ...bound() };
        },
        // The catalogue's documents are one large read, made only where its index lists a provider the estate did not bind.
        active: async ({ providers }) => { if ((await on.catalogueListed()).some((/** @type {any} */ c) => providers.includes(c.id))) await on.readPorts(data); return bound(); },
        write: ({ lacks }) => {
          next = () => attempted(data, buildPress(data, state(), 'stage:bind'), { ...attempt, status: 'passed', outcome: 'Bound', findings: lacks });
          const { kept, changed } = buildChanges(data, next(), D.keptBuild), files = Object.entries(kept.files);
          for (const p of data.found) if (!files.some(([path, text]) => path.startsWith(folder + '/') && typeof text === 'string' && text.includes(p.definitionDigest) && JSON.parse(text).id === p.id)) throw Error('Binding missing for ' + p.id);
          build = kept;
          notice(D, 'Saving provider bindings…');
          return linesOf(changed);
        },
        draw: ({ stopped, says, findings, stage, retains }) => {
          if (!current()) return;
          D.bindingBusy = false;
          if (stopped) {
            const why = findings.length ? findings : [{ code: stopped }];
            D.bindingNotice = 'Binding not saved · ' + why.map((/** @type {any} */ f) => [f.provider, saysOf(f.code)].filter(Boolean).join(' · ')).join(' · ');
            return show(D, retains === 'YES' ? attempted(D, state(), { ...attempt, stage: stage === 'save' ? stage : 'bind', status: 'failed', findings: why }) : state());
          }
          const { found, ...opened } = data, to = next();
          show({ ...opened, keptBuild: build, bindingNotice: says }, { ...to, ide: { ...to.ide, hidden: false, expanded: [...new Set([...(to.ide.expanded ?? []), folder])] } });
        } });
    } finally {
      D.bindingBusy = false;
      // The project itself changed while its providers were read or its binding was saved: say which, and never leave the wait standing.
      if (shown(D) && /^(Checking|Saving) /.test(D.bindingNotice ?? '')) notice(D, D.bindingNotice.startsWith('Saving') ? 'The project changed while its binding was saved. Reload it to see what was kept.'
        : 'Binding not saved · The project changed while its providers were checked. Press Bind providers again.');
    }
  }

  // @capability:view-project-file.v1 @scenario:bind-transform-provider
  /** Choose, review and bind the estate capability behind Transform or Build. @param {any} D @param {string} action */
  async function editBinding(D, action) {
    if (D.verbRun?.pending || D.bindingEditor?.saving) return;
    const base = D.imported ?? D, choose = action.startsWith('open');
    if (action === 'close') { delete D.bindingEditor; return draw(); }
    if (choose) {
      const verb = /build$/.test(action) ? 'build' : 'transform';
      D.bindingEditor = { name: '', verb };
      try { D.bindingEditor.name = bindingOf(base, verb).provider; } catch { /* unbound */ }
      if (D.verbRun?.trace) D.verbRun.trace.visible = false;
    }
    const editor = D.bindingEditor, review = action === 'review';
    if (!editor || editor.busy) return;
    editor.error = '';
    if (action === 'change') { delete editor.review; return draw(); }
    if (review) editor.name = field('input[data-provider-name]');
    const choice = editor.choices?.find((/** @type {any} */ c) => c.pin.capabilityId === editor.name), current = () => shown(D) && D.bindingEditor === editor;
    editor.busy = choose ? 'Reading estate declarations…' : review ? 'Checking contracts and project documents…' : 'Checking revision and saving binding…';
    draw();
    /** @type {any} */ let made;
    await press(base, choose ? 'choose a provider' : review ? 'review the provider' : 'bind the provider', [PROVIDERS], { current,
      open: () => ({ chosen: yes(choice), saved: yes(!Object.keys(state().ide?.edits ?? {}).length) }),
      ports: async () => {
        if (choose) {
          editor.choices = estateChoices(await holder.answer('circuit-catalog.v1', await estateRead('/workspace/circuits'))).filter((/** @type {any} */ c) => c.pin.rootScenarioId && c.pin.namespaceId === 'sidefx:capabilities');
          return {};
        }
        const ops = await holder.answer('capability-operations.v1', await estateRead('/workspace/circuits/' + encodeURIComponent(editor.name) + '/operations'));
        made = (editor.verb === 'build' ? assembleBinding : transformBinding)(base, choice.pin, ops);
        if (review && editor.verb !== 'build') transformRequestOf(base);
        return { verb: editor.verb, same: yes(made.providerText === editor.review?.providerText), documents: yes(review && editor.verb !== 'build' && (made.binding.candidate || made.binding.documents)) };
      },
      documents: async () => {
        const input = await transformInput(base, made.binding, transformRequestOf(base), { call });
        return { sources: made.binding.candidate ? JSON.parse(input.reading).request.sej.sources.length : null };
      },
      write: () => { editor.saving = true; return [{ file: PROVIDERS, write: made.providerText.trimEnd().split('\n') }]; },
      draw: ({ stopped, says }) => {
        if (stopped) editor.error = stopped;
        else if (review) editor.review = { ...made, summary: says };
        else if (!choose) {
          for (const target of [base, D]) Object.assign(target, { providerText: made.providerText, editsIn: base.editsIn });
          if (!current()) return;
          delete D.bindingEditor;
          D.verbRun = { provider: made.binding.provider, verb: editor.verb, phase: 'Bound · ' + made.binding.definitionDigest.slice(0, 12) };
        }
      } }).catch((err) => { editor.error = codeOf(err); });
    Object.assign(editor, { busy: '', saving: false });
    if (shown(D)) draw();
  }

  // ---- a recorded run, and the repair of what it stopped at

  // @capability:view-project-file.v1 @scenario:recover-transform
  /** The run link of a saved Assembly, from its actual admission. This read never holds the project from opening. @param {any} D @param {{ id: string, outcome: string }} receipt */
  async function restoreProvider(D, receipt) {
    /** @type {any} */ let run;
    const current = () => shown(D) && !D.verbRun;
    await press(D, 'find the last run', [PROVIDERS], { current,
      runs: async () => {
        run = await fetched('/workspace/runs/' + encodeURIComponent(receipt.id));
        return { stands: yes(run?.state === 'completed' && run.runId === receipt.id && run.capability?.subject) };
      },
      draw: ({ stopped }) => {
        if (stopped || !current()) return;
        D.verbRun = { verb: 'transform', id: receipt.id, provider: run.capability.subject, phase: receipt.outcome, pending: false };
        draw();
      } }).catch(() => null);
  }

  // @capability:view-project-file.v1 @scenario:debug-prior-run
  /** @param {any} D @param {any} s @param {string} action */
  async function openHistory(D, s, action) {
    if (D.verbRun?.pending || D.repair) return;
    if (action === 'close') { delete D.bindingEditor; return draw(); }
    const base = D.imported ?? D, scopes = D.estateProject?.pins ?? [], lists = action === 'list' || action.startsWith('scope:');
    if (action === 'list') D.bindingEditor = { history: true, scopes, index: Math.max(scopes.indexOf(D.estateProject?.files[s.ide.file]?.estate), 0) };
    const panel = D.bindingEditor;
    if (!panel?.history || panel.busy) return;
    const current = () => shown(D) && D.bindingEditor === panel;
    if (action.startsWith('scope:')) panel.index = Number(action.slice(6));
    const id = lists ? '' : action.startsWith('run:') ? action.slice(4) : field('input[data-run-id]');
    /** @type {any} */ let read;
    if (lists) delete panel.runs;
    Object.assign(panel, { id, error: '', busy: lists ? 'Reading run history…' : 'Checking recorded calls…' });
    draw();
    await press(base, lists ? 'list the runs' : 'debug the run', [s.ide?.file ?? PROVIDERS], { current,
      open: () => {
        if (!D.estateProject) {
          panel.binding = bindingOf(base, 'transform');
          panel.scopes = [{ capabilityId: panel.binding.provider, namespaceId: 'sidefx:capabilities' }];
        }
        return { chosen: yes(panel.scopes[panel.index]) };
      },
      runs: async () => {
        const scope = panel.scopes[panel.index];
        read = lists ? await providerHistory(scope, estateRead) : await recordedRun(scope, id, estateRead);
        return { stands: 'YES' };
      },
      draw: ({ stopped }) => {
        if (stopped) panel.error = stopped;
        else if (lists) panel.runs = read;
        else if (current()) {
          const { live, events, input } = read;
          Object.assign(live, { input, verb: D.estateProject ? 'debug' : 'transform' });
          if (panel.binding?.candidate || panel.binding?.documents) live.recover = async (/** @type {any} */ row) => recordedProposal(events, row, panel.binding, await transformInput(base, panel.binding, transformRequestOf(base), { call }));
          delete D.bindingEditor;
          D.verbRun = live;
          on.now().S.resolution = resolution.openProviderTrace(D, state());
          on.follow(live, () => shown(D) && D.verbRun === live, events);
          draw();
          void live.render();
        }
      } }).catch((err) => { panel.error = codeOf(err); });
    panel.busy = '';
    if (current()) draw();
  }

  // @capability:view-project-file.v1 @scenario:repair-provider @scenario:debug-prior-run
  /** Open the current declaration at the call that is selected, its recorded input beside it where it is verified. @param {any} D @param {any} s */
  async function openRepair(D, s) {
    const live = D.verbRun, trace = live.trace, index = trace.index, row = trace.rows[index];
    if (live.pending || row?.type !== 'Step' || trace.opening) return;
    if (live.draft?.index === index) return show(live.draft.data, live.draft.state);
    const current = () => shown(D) && D.verbRun === live && trace.index === index && trace.visible, told = (/** @type {string} */ says) => { trace.notice = says; draw(); };
    /** @type {any} */ let opened, proposal = live.proposal ? { request: live.proposal } : null, input = null;
    const verified = (/** @type {any} */ given) => { input = recordedDebugInput(opened.file, given); return yes(input); }, own = () => (!row.parent && row.name === live.provider ? live.input : null);
    trace.opening = true;
    told('Reading the current provider revision…');
    await press(D, 'repair the provider', [s.ide?.file ?? PROVIDERS], { current,
      ports: async () => {
        opened = await repairWorkspace(D, row, estateRead, current);
        const { source, inputSchema } = opened.file.program;
        return { recorded: yes(live.recorded), run: live.id ?? '', verified: verified(live.recorded && proposal ? proposal : own()), documents: yes(live.recorded && live.recover && inputSchema?.properties?.request && source.steps[0]?.name === opened.step) };
      },
      documents: async () => {
        told('Checking the project documents against the recorded input…');
        proposal = await live.recover(row);
        if (proposal) verified(proposal);
        return { verified: yes(proposal) };
      },
      draw: ({ stopped, says }) => {
        if (!current()) return;
        if (stopped) return told(stopped);
        const { workspace, file, step } = opened, P = D.surface.workspace.paths;
        const data = { ...D, estateProject: workspace, verbRun: null, repair: { data: D, state: s, step, proposal, evidence: says ?? '', index, input, path: file.path, original: row.reason || row.status } };
        const ide = restoreRepair(data, { ...openWorkspace(data, file.path), expanded: [P.features, P.circuits] }, file);
        trace.notice = '';
        show(data, resolution.apply(data, { ...s, ide }, 'ide:locate:' + encodeURIComponent(file.path) + ':operation:' + step));
        on.reveal();
      } }).catch((err) => { if (current()) told(codeOf(err)); });
    trace.opening = false;
  }
  // @capability:view-project-file.v1 @scenario:save-repair
  /** @param {any} D @param {any} ide @param {any} file */
  function restoreRepair(D, ide, file) {
    const text = D.snapshot?.files?.[file.repair], at = { ...ide, repairPath: file.path, diagram: null };
    return text ? { ...at, edits: { ...ide.edits, [file.path]: ide.edits[file.path] ?? text }, saved: { ...ide.saved, [file.path]: sha256(text) } } : at;
  }
  /** @param {any} D @param {any} s */
  async function saveRepair(D, s) {
    const file = bufferOf(D, D.estateProject.files, s.ide, s.ide.file);
    if (D.savingRepair || !file.estate || file.path !== s.ide.repairPath) return;
    /** @type {any} */ let edit;
    const checked = async () => { edit ??= await repairEdit(file, estateRead); };
    Object.assign(D, { savingRepair: true, repairError: '' });
    draw();
    await press(D.imported ?? D, 'save my repair', [file.repair ?? file.path], { current: () => shown(D) && state() === s, moved: 'Draft changed. Review it before saving.',
      open: () => ({ pinned: yes(file.program.kept) }), ports: checked, write: async () => { await checked(); return [edit]; },
      draw: ({ stopped }) => {
        if (stopped) { D.repairError = stopped; return; }
        if (!shown(D)) return;
        const next = state();
        show(D, { ...next, ide: { ...next.ide, saved: { ...next.ide.saved, [file.path]: file.digest } } });
      } }).catch((err) => { D.repairError = codeOf(err); });
    D.savingRepair = false;
    if (shown(D)) draw();
  }
  // @capability:view-project-file.v1 @scenario:rerun-repair
  /** The whole repaired scenario on the input that failed, on this page. @param {any} D @param {any} s */
  async function runRepair(D, s) {
    const base = D.imported ?? D, file = bufferOf(D, D.estateProject.files, s.ide, s.ide.file);
    /** @type {any} */ let repairResult = null;
    await press(base, 'rerun my repair', [file.repair ?? file.path], { current: () => shown(D) && state() === s,
      run: () => {
        repairResult = rerunRepair(file, base.snapshot?.files?.[file.repair], D.repair.input, s.ide.repairExpected ?? '');
        return { passed: yes(repairResult.passed), expected: repairResult.expected, actual: repairResult.actual };
      },
      draw: ({ stopped }) => {
        if (!shown(D)) return;
        D.repairError = stopped ?? '';
        const next = state();
        show(D, { ...next, ide: { ...next.ide, repairResult } });
      } });
  }

  // ---- what a request and the editor show

  // @capability:view-project-file.v1 @scenario:saved-project-input
  /** Read only on the engineer's press. A closed or edited request cannot take a late read. @param {any} D @param {any} s */
  async function loadProjectInput(D, s) {
    const p = buildPreview(D, s), id = field('[data-saved-project]'), project = D.inputProjects?.find((/** @type {any} */ x) => x.id === id);
    if (!p?.page.request || p.problem || p.pending || p.loading || !project) return;
    const loading = {}, current = () => shown(D) && state()?.build?.preview?.loading === loading, given = p.page.source.given;
    Object.assign(p, { loading, selected: id, loaded: null, result: null, trace: null, failure: '', calls: [] });
    draw();
    /** @type {any} */ let made;
    await press(null, 'load the saved project', [DECLARED], { id: project.id, current,
      reads: (/** @type {any} */ body) => {
        const read = readProjectCode(project.id, body, {});
        if (!read || read.issues.size) return { reads: 'NO' };
        made = savedProjectInput({ ...project, files: read.files, given });
        return { reads: 'YES' };
      },
      draw: ({ stopped, says }) => {
        if (!current()) return;
        // Start fresh. A previous action, declaration or qualification belongs to another request.
        const empty = Object.fromEntries(given.map((/** @type {any} */ f) => [f.name, f.schema?.const ?? null]));
        Object.assign(state().build.preview, { loading: null }, stopped ? { failure: 'Input unchanged. ' + says } : { text: JSON.stringify({ ...empty, ...made.input }, null, 2), loaded: { name: project.name, digest: made.digest } });
        draw();
      } });
  }
  // @capability:view-project-file.v1 @scenario:open-project @scenario:view-circuit @scenario:return-json @scenario:invalid-file
  /** The file open in the editor, held as it is shown once it is drawn. @param {any} D @param {any[]} key what the look depends on @param {() => any} fileOf @param {boolean} circuit */
  function looked(D, key, fileOf, circuit) {
    void holder.look('file', key, () => {
      const file = fileOf();
      void press(D, 'open the file', [file.path], { open: () => ({ wrong: file.error ? String(file.error) : null, view: circuit ? 'circuit' : file.kind === 'feature' ? file.language : 'json' }) }).catch(() => null);
      return [];
    });
  }
  return { onWay, unkeptOf, setUnkept, keptDraft, keepingOf, keepWritten, keepAgain, keepBuild, checkSnapshot, keepVerified, attempted, fixturesKept, savesDone, compileProjectFeature, bindBuildPorts, editBinding,
    restoreProvider, openHistory, openRepair, restoreRepair, saveRepair, runRepair, loadProjectInput, looked };
}
