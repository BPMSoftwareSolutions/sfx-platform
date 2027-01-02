// @ts-check
// What answers two circuits on the page. agent/js/work-in-project.sej.json decides whether a press goes on and what is said when it doesn't.
// agent/js/open-saved-project.sej.json decides what is read of a project and what it opens as. Each is written from its feature in
// frontend/data/interface. Here is only what they ask for: what is read for the signed-in engineer, kept on this device, set out and drawn.
import { openSej } from '../../kernel/js/open-sej.js';
import { runWorkEnded } from './contract-holding.js';
import { programOf } from './app.js';
import { fill } from '../../sej/js/model.js';
import { W, contracts } from './data.js';
import { ESTATE_FILE, estateWorkspace, loadEstate } from './estate-project.js';
import { dataOf, initial } from './frontend.js';
import { projectView, readProjectCode } from './ide.js';
import { draftStands } from './project-draft.js';
import { PAGE_LINKS } from './page-project.js';
import { DECLARED, projectFrom } from './project.js';
import { buildOpened, docsAt, projectCommands, projectExperience, projectFilesOf, projectInputShape, savedTransformation, servedTo } from './project-experience.js';
import { nativeOpened } from './native-project.js';
import { typedAt } from './project-file-presses.js';
import { openWorkspace } from './project-files.js';
import { PROVIDERS, bindingOf } from './project-verbs.js';
import * as resolution from './resolution-view.js';
import { experience } from './run-experience.js';
import { loadRunFixtures } from './run-project.js';
import { answerHeld, catalogued, foldAnswer, mismatchOf, producedOf, requestOf } from './served.js';
import { CHECKPOINT, checkpointOf } from './transform-checkpoint.js';
import { featureIndex, readTransformFeatures } from './transform-feature.js';

/** The arrangement of the workspace's windows kept on this device: each mode's and the layouts kept, nothing else. */
const LAYOUT = 'sfx.project.layout';
/** Where Transform keeps each feature it saved. */
const INDEXES = 'scenarios/transform-features/';
const codeOf = (/** @type {any} */ err) => String(err?.message ?? err), yes = (/** @type {any} */ is) => (is ? 'YES' : 'NO');

/** @param {any} on the page: what is on its screen (`now`, `stand`), its address, and what it reads, draws and keeps with */
export function projectPlace(on) {
  const { now, stand, draw, show, holder, fetched, files } = on;

  // ---- a saved project: what it opens as is decided by agent/js/open-saved-project.sej.json

  /** @type {Promise<any> | undefined} */
  let saved;
  // @capability:open-saved-project.v1 @scenario:list-projects @scenario:stand-as-kept @scenario:stand-on-import @scenario:open-just-made @scenario:open-draft
  //   @scenario:project-not-found @scenario:changes-unread @scenario:not-laid-out
  // @capability:view-project-file.v1 @scenario:open-project @scenario:reopen-saved-files
  // @capability:work-in-project.v1 @scenario:open-address @scenario:name-unread
  /** The project an address names, or the list of projects, read and set out, and not drawn. Reads only: they admit nothing. A project whose
   * files couldn't be read is never shown as one with none. @param {string | null} id @param {string | null} view @param {() => boolean} current */
  async function reading(id, view, current) {
    const one = id ? on.born().get(id) : null, isNew = !!one && !one.made;
    // Its changes are asked for at once, beside the page's own files.
    const changes = id && !isNew ? on.readFrom(`/workspace/agent-projects/${encodeURIComponent(id)}`) : null;
    const own = await on.own(), data = /** @type {any} */ ({ W, ...own, modules: {}, written: {}, sources: {}, parity: {}, fixtures: {}, whole: false, offersProjects: true, ...on.shared() });
    /** What each answer leaves for the next: the project's record, its imported files, its kept changes, and the project as it is set out. @type {any} */
    const at = { record: null, base: {}, read: null, kept: null, draft: {}, page: null, X: null, state: null, estate: null, saved: null };
    const listed = () => isNew || on.list().state === 'read';
    // One just made here stands from its admission, beside the projects this page has read.
    const mine = () => { const all = isNew ? one.beside : on.list().projects; return one && !all.some((/** @type {any} */ p) => p.projectId === id) ? [...all, one.record] : all; };
    const heldPage = () => {
      const D = dataOf(data), S = { ...initial(Object.assign(D, { whole: false, sejOffered: sejOpens() }), on.address()), dock: on.docked() };
      // Nothing of a project is drawn until its workspace is, or why it couldn't be.
      if (S.ide) Object.assign(D, { opening: true, ...(isNew || at.waiting ? { keeping: files.keepingOf(id) } : {}) });
      return { D, S };
    };
    const gives = (/** @type {(step: any) => any} */ answer) => async (/** @type {any} */ step) => {
      try { const a = await answer(step); return { code: current() ? null : 'LEFT', ...a }; } catch (err) { return { code: codeOf(err) }; }
    };
    const { openSavedProject } = await (saved ??= openSej('agent/js/open-saved-project.sej.json').catch((err) => { saved = undefined; throw err; }));
    const ended = await openSavedProject(id, {
      'ide-js': gives((step) => {
        if ('asked' in step) return { made: !one ? 'NO' : one.made ? 'KEPT' : 'NEW', listed: yes(listed()) };
        if ('project' in step) {
          data.places = { code: null, projects: mine() };
          at.record = data.places.projects.find((/** @type {any} */ p) => p.projectId === id) ?? null;
          // A draft stands on its project: what that keeps is asked for at once.
          at.of = data.places.projects.find((/** @type {any} */ p) => at.record?.draftOf && p.projectId === at.record.draftOf) ?? null;
          if (at.of) at.under = on.readFrom(`/workspace/agent-projects/${encodeURIComponent(at.of.projectId)}`);
          return { known: yes(at.record && !!at.record.draftOf === !!at.of), repository: (at.of ?? at.record)?.repository?.repo ?? null, draftOf: at.of?.projectId ?? null };
        }
        if ('over' in step) {
          // What the conversation keeps is the draft on every device, with what this device has written since over it.
          if (step.over === 'EVERY FILE THIS DEVICE KEPT') files.setUnkept(id, files.keptDraft(/** @type {string} */ (id)) ?? {});
          const waits = Object.entries(files.unkeptOf(id));
          at.waiting = waits.length;
          for (const [f, text] of waits) { at.draft = { ...at.draft }; if (text === null) delete at.draft[f]; else at.draft[f] = text; }
          return { manifest: manifestOf(at.draft) };
        }
        return laidOut(at, data, step.holds, view, heldPage);
      }),
      'list-agent-conversations': gives(async () => { await on.listing(); return listed() ? {} : { code: on.list().code ?? 'API_UNREACHABLE' }; }),
      'run-reads': gives(async (step) => {
        if ('repository' in step) {
          const a = await on.readFrom(on.output('repository', step.repository), 'agent-repository.v1', programOf);
          for (const f of a.doc?.files ?? []) at.base[f.path] = f.text.replace(/\r\n/g, '\n');
          return a.doc ? {} : { code: a.code ?? 'ANSWER_DEPARTS_FROM_CONTRACT' };
        }
        // @capability:open-saved-project.v1 @scenario:open-last-transformation
        at.saved = await savedTransformation(at.X, at.state, under(at.kept.files, 'scenarios/'), (run) => fetched(on.output('transformation', run), undefined, programOf));
        return { found: yes(at.saved) };
      }),
      'read-agent-project': gives(async (step) => {
        if ('of' in step) { at.under = await at.under; return at.under.doc ? {} : { code: at.under.code ?? 'ANSWER_DEPARTS_FROM_CONTRACT' }; }
        at.read = await changes; return at.read.doc ? {} : { code: at.read.code ?? 'ANSWER_DEPARTS_FROM_CONTRACT' };
      }),
      // @capability:open-saved-project.v1 @scenario:stand-as-kept @scenario:stand-on-import
      // @capability:view-project-file.v1 @scenario:reopen-saved-files @scenario:isolate-file @scenario:explain-file-error @scenario:resume-transform
      'sej-editor': gives((step) => {
        // @capability:open-saved-project.v1 @scenario:open-draft
        const under = step.of === 'YES' ? readProjectCode(at.of.projectId, at.under.doc, at.base) : null;
        if (step.of === 'YES' && !under) return { code: 'ANSWER_DEPARTS_FROM_CONTRACT' };
        at.imported = at.base;
        if (under) at.base = under.files;
        at.kept = step.changes === 'YES' ? readProjectCode(/** @type {string} */ (id), at.read.doc, at.base) : { files: at.base, edits: [], issues: new Map() };
        if (!at.kept) return { code: 'ANSWER_DEPARTS_FROM_CONTRACT' };
        // What its project keeps, a draft keeps: only its own changes are the draft's to save.
        if (under) at.kept = { ...at.kept, edits: [...under.edits, ...at.kept.edits], issues: new Map([...under.issues, ...at.kept.issues]) };
        at.draft = at.kept.files;
        const has = (/** @type {(file: string) => boolean} */ is) => yes(at.kept.edits.some((/** @type {any} */ e) => is(e.file)));
        return { changed: at.kept.edits.length, unread: [...at.kept.issues.keys()], waiting: Object.keys(files.unkeptOf(id)).length, manifest: manifestOf(at.draft), estate: has((f) => f === ESTATE_FILE),
          binding: has((f) => f === PROVIDERS), checkpoint: has((f) => f === CHECKPOINT), page: has((f) => f === PAGE_LINKS), feature: has((f) => f.startsWith(INDEXES)) };
      }),
    });
    data.places ??= listed() ? { code: null, projects: mine() } : { code: ended.code, projects: [] };
    if (ended.status === 'NOT_FOUND' || (ended.status === 'UNREAD' && at.record))
      data.places.openError = fill(W.frontendIde.projects[at.record ? 'unread' : 'notMine'], { name: at.record?.name, code: ended.code });
    if (!at.page) on.bring(at.page = heldPage());
    if (current()) void holder.outcome(ended);
    return { ...at, ended };
  }
  /** Whether a project's own manifest is Build's, names the language it is written in, is the frontend kernel's declaration, or is none of
   * them. @param {Record<string, string>} draft */
  const manifestOf = (draft) => { const { build, native } = projectFilesOf(draft); return build ? 'BUILD' : native ? 'LANGUAGE' : draft[DECLARED] ? 'DECLARED' : 'NONE'; };
  const under = (/** @type {Record<string, string>} */ all, /** @type {string} */ folder) => Object.fromEntries(Object.entries(all).filter(([f]) => f.startsWith(folder)));

  // @capability:open-saved-project.v1 @scenario:open-in-build @scenario:open-converted @scenario:open-run-application @scenario:open-saved-feature
  //   @scenario:not-laid-out
  // @capability:view-project-file.v1 @scenario:open-project @scenario:explain-file-error
  /** The project set out with what it keeps, as the circuit says, and what it holds. Project code's own address is the experience, for every
   * project (docs/frontend-kernel/project-scenarios.md): drawn by the views the replay plays, from what was read and nothing else.
   * @param {any} at @param {any} data @param {any} holds @param {string | null} view @param {() => any} heldPage */
  function laidOut(at, data, holds, view, heldPage) {
    const { record, kept } = at, self = at.of ?? record, { build, native, declared } = projectFilesOf(at.draft), holding = (/** @type {string} */ what) => holds[what] === 'YES';
    // A project made in Build keeps Build's manifest where the frontend kernel keeps its declaration: never read as one, never stripped.
    const { P, refused } = projectFrom(self, declared, contracts.get('frontend/contracts/project.schema.json'), data.cm.x.kernels);
    if (refused.length) kept.issues.set(DECLARED, `${DECLARED} requires a valid project declaration. Correct ${refused.join(', ')} and save again.`);
    data.projects = { [P.id]: P, [record.projectId]: P };
    data.editsIn = at.read?.doc.conversationId ?? null;
    at.page = heldPage();
    stand(at.page);
    on.bring(at.page);
    // Its scenarios and its drawings are data, kept beside its code and apart from it.
    const mine = Object.fromEntries(Object.entries(at.draft).filter(([f]) => (build || f !== DECLARED) && !f.startsWith('scenarios/') && !f.startsWith('drawings/'))), ide = at.page.S.ide;
    const { code } = projectFilesOf({ ...mine, ...ide.files });
    // The import pins its files by digest: its commit names the revision only while every one of them stands.
    const G = P.github, pin = G ? { repo: `${G.organization}/${G.repository}`, commit: G.commit, sources: G.sources } : null;
    const X = at.X = projectExperience({ id: P.id, name: P.name, glyph: P.glyph, entry: P.entry ?? null, code, from: pin, build, native, estate: holding('estate') });
    const inputs = data.places.projects.filter((/** @type {any} */ p) => p.projectId !== P.id && !p.draftOf && !p.archived && !p.repository?.repo).map((/** @type {any} */ p) => ({ id: p.projectId, name: p.name }));
    // An imported repository cannot grant itself a provider binding: only a change the project keeps can.
    Object.assign(X, { fileIssues: kept.issues, inputProjects: inputs, projectInputShape, keeping: at.waiting ? at.page.D.keeping : undefined, snapshot: { base: at.base, files: kept.files }, repository: self.repository?.repo ?? P.id,
      // A draft is its project, saved apart from it: what names the project still names it, and what is written goes to the draft.
      savesTo: record.projectId, draft: draftStands(record, at.of, data.places.projects, at.imported),
      editsIn: data.editsIn, original: P, files: ide.files, providerText: holding('binding') ? kept.files[PROVIDERS] : undefined, ...(holding('page') ? { pageText: kept.files[PAGE_LINKS], pageKernel: data.kernel } : {}) });
    // @capability:view-project-file.v1 @scenario:resume-transform
    if (holding('checkpoint')) X.checkpoint = checkpointOf(X, kept.files[CHECKPOINT] ?? '');
    // @capability:view-project-file.v1 @scenario:transform-feature-first
    if (pin && holding('feature')) {
      try {
        const binding = bindingOf(X, 'transform');
        if (kept.edits.some((/** @type {any} */ e) => e.file === featureIndex(X, binding))) X.transformFeatures = readTransformFeatures(X, binding);
      } catch (err) { X.featureError = codeOf(err); }
    }
    const s0 = resolution.initial(X, X.start), to = projectView(view).id, wp = X.surface.workspace.paths;
    at.state = to === s0.view ? s0 : resolution.apply(X, s0, 'view:' + to);
    const estate = at.estate = holding('estate') ? (X.estateProject = estateWorkspace(X, kept.files[ESTATE_FILE], kept.files)) : null;
    // Reopened from the files it keeps, its feature and SEJ included; one that keeps only its manifest opens named and reached as the engineer
    // chose when it was made. The estate workspace's own files, named by its pins, are never read as Build's.
    // @capability:open-saved-project.v1 @scenario:open-own-language
    if (native) at.state = nativeOpened(X, at.state, typedAt(record.projectId));
    if (build) at.state = buildOpened(X, at.state, estate ? Object.fromEntries(Object.entries(code).filter(([f]) => f === wp.manifest || !(f in estate.files))) : code, (y) => resolution.namedBuild(X, y, P.name, build.interface));
    if (estate) {
      const face = { ...openWorkspace(X, wp.manifest), expanded: [wp.features, wp.circuits] };
      at.state = build ? { ...at.state, aside: { build: null, ide: face } } : { ...at.state, ide: face };
    }
    return { interface: build?.interface ?? null, wrote: yes(at.state.build?.feature), assembled: at.state.build?.assembled?.entry?.kind ?? null, featureRead: yes(X.transformFeatures), featureCode: X.featureError ?? null,
      run: yes(estate?.origin), converted: yes(estate?.converted), experience: yes(estate?.files[experience.file]), component: yes(estate?.files['experience/source/' + experience.application.path.slice('/circuit/'.length)]) };
  }

  // @capability:open-saved-project.v1 @scenario:open-converted @scenario:open-run-application @scenario:open-last-transformation @scenario:open-saved-feature
  // @capability:run-page.v1 @scenario:reopen-page @scenario:reopen-beside-estate @scenario:build-beside-estate @scenario:watch-interactions
  // @capability:start-project.v1 @scenario:start-estate @scenario:reopen-estate
  // @capability:run-project.v1 @scenario:run-experience @scenario:automatic-fixtures
  // @capability:work-in-project.v1 @scenario:keep-arrangement @scenario:workspace-unopened
  /** The project drawn as the circuit says it opens, then what is read once it stands. @param {any} read @param {any} lay how the windows were left */
  async function opened({ ended, X, state, estate, saved: last }, lay) {
    if (ended.status === 'NOT_LAID_OUT') throw Error(ended.code);
    const D = last?.data ?? X;
    let s = { ...(last?.state ?? state), dock: on.docked() };
    // The engineer's arrangement of every window, kept on this device, stands again on the next visit.
    if (lay) s = { ...s, lay: { ...s.lay, modes: lay.modes, saved: lay.saved } };
    if (ended.lacks?.what === 'THE LAST TRANSFORMATION') s = resolution.waitedOn(X, s, X.turn, '', [ended.lacks.code]);
    if (ended.lacks?.what === 'THE SAVED FEATURE') X.verbRun = { verb: 'transform', phase: 'Reading saved Gherkin', error: ended.lacks.code };
    if (ended.as === 'THE SAVED FEATURE') s = resolution.openTransformFeature(X, s, X.transformFeatures);
    if (ended.application) s = resolution.apply(X, s, ended.application === 'THE RUN' ? 'build:run' : 'experience:preview');
    show(D, s);
    const stands = () => now()?.D.resolution === D;
    if (ended.then === 'THE PUBLISHED COMMANDS') { if (last) void files.restoreProvider(D, last.receipt); return void lists(D); }
    if (ended.then === 'THE ESTATE') await loadEstate(X, estate, on.estateRead, stands).catch(() => null);
    if (ended.then === 'THE RUN’S FIXTURES') {
      await loadRunFixtures(estate, on.estateRead, stands).catch(() => null);
      if (stands()) void holder.outcome(runWorkEnded(estate.origin, 'open', estate.suite?.issue));
    }
    if (stands()) draw();
  }

  /** @type {boolean | null} */
  let sejOpened = null;
  // @capability:start-project.v1 @scenario:one-way-in
  /** Whether Build draws a new project of the engineer's own, worked out once, so the chooser never offers a way in to a screen it can't draw. */
  function sejOpens() {
    if (sejOpened !== null) return sejOpened;
    try {
      const reach = W.resolutionBuild.interfaces[0]?.id, X = projectExperience({ id: 'project', name: 'project', glyph: W.resolutionGlyphs.code, entry: null, code: {}, from: null, build: { interface: reach } });
      resolution.shellHtml(X, resolution.namedBuild(X, resolution.initial(X, X.start), 'project', reach));
      return (sejOpened = true);
    } catch { return (sejOpened = false); }
  }
  // @capability:work-in-project.v1 @scenario:wait-for-command
  /** What a project's page is served, from the active catalogue's index: a published read, never polled. An index that can't be read lists nothing,
   * and each need names why beside what it misses. @param {any} D */
  async function servedNow(D) {
    /** @type {any[] | null} */ let listed = null, code = '';
    try { listed = await on.listed(); } catch (err) { code = codeOf(err); }
    // The route each listed command declares: the workspace's own presses send by it.
    if (listed) D.routes = new Map(listed.map((c) => [c.id, c.route]));
    servedTo(D, listed && new Set(listed.map((c) => c.id)));
    if (code) for (const k of Object.keys(D.missing)) D.missing[k] = [...D.missing[k], code];
  }
  /** Read once the panes stand, and drawn again only where what is served changed. @param {any} D */
  async function lists(D) {
    const was = JSON.stringify([D.served, D.missing]);
    await servedNow(D);
    if (now()?.D.resolution === D && JSON.stringify([D.served, D.missing]) !== was) show(D, now().S.resolution);
  }

  // ---- one press

  /** @type {Promise<any> | undefined} */
  let circuit;
  // @capability:work-in-project.v1 @scenario:open-address @scenario:name-unread @scenario:workspace-unopened @scenario:walk-back @scenario:change-theme
  //   @scenario:keep-arrangement @scenario:agent-window @scenario:wait-for-command @scenario:answer-differs
  /** What the address names, or a press in the project that stands, from what is asked to what is drawn. An answer that comes after the engineer
   * moved on is dropped. @param {string | null} [press] */
  async function place(press = null) {
    const at = on.address(), D = press ? now().D.resolution : null, project = D ? D.savesTo ?? D.project.id : at.screen === 'ide' ? at.project ?? null : null, view = D ? now().S.resolution.view : at.view ?? null;
    /** @type {any} */ let read = null, need = null, s = null, x = null, turn = on.turn(), left = false;
    const current = () => (D ? now()?.D.resolution === D && (!s || now().S.resolution === s) : on.turn() === turn);
    const gives = (/** @type {(step: any) => any} */ answer) => async (/** @type {any} */ step) => {
      try { const a = await answer(step); left ||= !current(); return { code: left ? 'LEFT' : null, ...a }; } catch (err) { left ||= !current(); return { code: codeOf(err) }; }
    };
    const N = () => D.needs.find((/** @type {any} */ n) => n.id === need) ?? D.turn;
    const { workInProject } = await (circuit ??= openSej('agent/js/work-in-project.sej.json').catch((err) => { circuit = undefined; throw err; }));
    /** Each thing the page is asked for, by what the step hands it. @type {Record<string, (step: any) => any>} */
    const asks = {
      async asked({ asked }) {
        const page = now();
        if (!D) return { wrong: null, project: page && page.S.conversation === at.conversation ? page.S.ide?.project ?? null : null, workspace: yes(page?.D.resolution), need, served: null };
        need = D.takes ? resolution.needOfPress(D, now().S.resolution, press) : null;
        const held = need ? await holder.request(asked) : { ok: true };
        return { wrong: held.ok ? null : held.says, project, workspace: 'YES', need, served: need ? yes(D.served.includes(need)) : null };
      },
      served({ served }) {
        s = now().S.resolution;
        x = press === 'agent' ? { ...s, dock: on.docked() } : resolution.apply(D, s, press);
        const commands = need && served === 'YES' ? catalogued(D.experience, N(), new Set(D.active ?? [])) : [];
        return { commands, sends: yes(commands.length) };
      },
      async view({ stopped, says, lay }) {
        if (left) return {};
        if (D) {
          s ??= now().S.resolution;
          const to = stopped ? resolution.waitedOn(D, s, N(), need ? N().title : '', says) : x;
          return void show(D, files.fixturesKept(D, s, to), to.view !== s.view);
        }
        if (!read && !stopped) {
          const X = now().D.resolution, was = now().S.resolution, to = projectView(view).id;
          return void (to === was.view ? draw() : show(X, resolution.apply(X, was, 'view:' + to)));
        }
        stand(read?.page ?? null, stopped ?? '');
        if (read && !stopped && read.ended.status !== 'LISTED') await opened(read, lay);
        else draw();
      },
      unopened({ unopened }) {
        if (read) Object.assign(read.page.D, { opening: false, unopened: { code: unopened }, keeping: files.keepingOf(project) });
        stand(read?.page ?? null, unopened);
        draw();
      },
    };
    const page = async (/** @type {any} */ step) => (await asks[Object.keys(asks).find((k) => k in step) ?? ''](step)) ?? {};
    const ended = await workInProject(project, view, press, {
      'ide-js': async (/** @type {any} */ step) => ('view' in step || 'unopened' in step ? page(step).then((a) => ({ code: null, ...a }), (err) => ({ code: codeOf(err) })) : gives(page)(step)),
      'read-agent-project': gives(async () => {
        turn = on.turn(true);
        stand(null);
        read = await reading(project, view, () => on.turn() === turn);
        return { code: read.ended.status === 'NOT_LAID_OUT' ? null : read.ended.code };
      }),
      'host-catalog-index': gives(async () => { await servedNow(D); const served = D.served.includes(need); return { served: yes(served), lacks: served ? [] : D.missing[need] ?? [need] }; }),
      // @capability:build-software.v1 @scenario:bind-providers
      'host-catalog-active': gives(async () => { s = now().S.resolution; await on.readPorts(D); return {}; }),
      // @capability:build-software.v1 @scenario:bind-providers @scenario:write-feature @scenario:scaffold-circuit @scenario:refuse-feature
      //   @scenario:update-feature @scenario:keep-in-sync @scenario:settle-outcome @scenario:cover-outcomes @scenario:close-coverage
      //   @scenario:generate-fixtures @scenario:assemble-software
      // @capability:arrange-workspace.v1 @scenario:save-layout @scenario:apply-layout
      // @capability:transform-repository.v1 @scenario:decompose @scenario:exception @scenario:distinguish-alternatives @scenario:infer
      //   @scenario:compare-alternatives @scenario:check-default @scenario:account-for-steps @scenario:retain-decision @scenario:read-behavior
      //   @scenario:transform
      // @capability:verify-repository.v1 @scenario:rules
      // @capability:publish-repository.v1 @scenario:inspect-spec @scenario:persist-features @scenario:moved @scenario:publish
      //   @scenario:publish-binding @scenario:inspect-publication @scenario:publish-savings
      // @capability:debug-scenario-circuit.v1 @scenario:propose-fix @scenario:apply-fix
      // @capability:prove-capability-end-to-end.v1 @scenario:write-backend @scenario:write-frontend @scenario:bind-database @scenario:bind-backend
      //   @scenario:admit-backend @scenario:refuse-operator @scenario:find-divergence @scenario:prove-backend @scenario:prove-end-to-end
      //   @scenario:prove-projection @scenario:generate-backend-fixtures @scenario:generate-adapters @scenario:repair-implementation
      // @capability:edit-circuit-in-language.v1 @scenario:read-projection @scenario:accept-change @scenario:preserve-identity @scenario:review-change
      //   @scenario:reject-unsupported @scenario:protect-feature @scenario:compare-values @scenario:discard-change @scenario:hold-failed-draft
      //   @scenario:refuse-stale
      // @capability:work-in-project.v1 @scenario:answer-differs
      // Each press's own command: frontend/data/resolution/needs.json says which press needs which.
      'run-scenario-circuit': gives(async ({ commands }) => {
        let end = null;
        for (const id of commands) {
          const r = requestOf(D.experience, s.scene, id, docsAt(D, s, x, press));
          if (!('request' in r)) return { code: r.code, lacks: [id, ...r.lacks], differs: null };
          // The workspace's own presses send by the route the index names for the command, the request as it stands; the rest are admitted as runs.
          const route = press?.startsWith('lay:') ? D.routes?.get(id) : null;
          const run = route ? await on.routed(route, r.request) : await projectCommands(D, on.call, on.stream).start(id, r.request);
          if (!current()) break;
          x = foldAnswer(s, x, { need, by: id, answer: answerHeld(D.experience, id, run), predicted: producedOf(D.experience, id, docsAt(D, s, x, press, true)) },
            (/** @type {any} */ m) => mismatchOf(D.surface.assembly, D.glyphs, m));
          end = x.answers.at(-1);
          if (!end.agrees) break;
        }
        return { lacks: [], differs: end && !end.agrees ? { command: end.by, expected: end.predicted ?? 'NOT_PREDICTED', answered: end.answer } : null };
      }),
      // @capability:work-in-project.v1 @scenario:keep-arrangement
      'workspace-layout-js': gives(({ keeps }) => {
        try {
          if (keeps === 'YES') localStorage.setItem(LAYOUT, JSON.stringify({ modes: x.lay.modes, saved: x.lay.saved }));
          else { const { modes = null, saved = null } = JSON.parse(localStorage.getItem(LAYOUT) ?? 'null') ?? {}; return { modes, saved }; }
        } catch { /* the device keeps nothing more, or nothing it can read */ }
        return { modes: null, saved: null };
      }),
    });
    if (!left) void holder.outcome(ended);
  }
  return place;
}
