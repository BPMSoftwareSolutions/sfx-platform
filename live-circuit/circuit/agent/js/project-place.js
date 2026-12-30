// @ts-check
// What answers the Keep my place circuit on the page (agent/js/work-in-project.sej.json, written from
// frontend/data/interface/work-in-project.v1.feature): the project's files and the published commands read for the signed-in engineer, how this
// device keeps its windows, and what is drawn. The circuit decides what is read, whether a press goes on, and what is said when it doesn't.
import { openSej } from '../../kernel/js/open-sej.js';
import { runWorkEnded } from './contract-holding.js';
import { programOf } from './app.js';
import { W, contracts } from './data.js';
import { ESTATE_FILE, estateWorkspace, loadEstate } from './estate-project.js';
import { dataOf, initial } from './frontend.js';
import { projectView, readProjectCode } from './ide.js';
import { PAGE_LINKS } from './page-project.js';
import { DECLARED, projectFrom } from './project.js';
import { buildOpened, docsAt, projectCommands, projectExperience, projectFilesOf, projectInputShape, savedTransformation, servedTo } from './project-experience.js';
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
const codeOf = (/** @type {any} */ err) => String(err?.message ?? err), yes = (/** @type {any} */ is) => (is ? 'YES' : 'NO');

/** @param {any} on the page: what is on its screen (`now`, `stand`), its address, and what it reads, draws and keeps with */
export function projectPlace(on) {
  const { now, stand, draw, show, holder, fetched, files } = on;

  // ---- what is read before a project is drawn

  // @capability:view-project-file.v1 @scenario:open-project @scenario:reopen-saved-files
  // @capability:work-in-project.v1 @scenario:name-unread
  /** The person's projects, as the page's one list has them, and, for the project named, its draft: the repository it holds with the changes its
   * files stand at folded over it, never an earlier version. Reads only: they admit nothing. @param {any} data the view's data, filled in
   * @param {string | null} id @param {any} kernels the kernels every provider can stand under @param {Promise<any> | null} code its code, being read */
  async function projectRead(data, id, kernels, code) {
    // One just made here stands from its admission, beside the projects this page has read: nothing is read of it until it is made.
    const isNew = id ? on.born().get(id) : null, standing = !!isNew && !isNew.made;
    if (!standing && on.list().state !== 'read') await on.listing();
    const listed = standing || on.list().state === 'read';
    data.places = listed ? { code: null, projects: standing ? isNew.beside : on.list().projects } : { code: on.list().code ?? 'API_UNREACHABLE', projects: [] };
    if (listed && isNew && !data.places.projects.some((/** @type {any} */ p) => p.projectId === id)) data.places.projects = [...data.places.projects, isNew.record];
    const record = listed && id ? data.places.projects.find((/** @type {any} */ p) => p.projectId === id) : null;
    if (!record) return;
    // What it keeps is known before any of it is drawn: a project whose code couldn't be read is never shown as one with none.
    const c = code ? await code : null;
    /** @type {Record<string, string>} */
    const texts = {};
    const holding = record.repository?.repo ? (await on.readFrom(on.output('repository', record.repository.repo), 'agent-repository.v1', programOf)).doc : null;
    if (holding) for (const f of holding.files) texts[f.path] = f.text.replace(/\r\n/g, '\n');
    const openedCode = !code ? { files: texts, edits: [], issues: new Map() }
      : c.doc && readProjectCode(id, c.doc, texts);
    if (!openedCode) {
      data.places.openCode = c.code ?? 'ANSWER_DEPARTS_FROM_CONTRACT';
      data.places.openError = `${record.name} could not be opened. ${c.http === 200
        ? `${data.places.openCode}. The response does not identify this project and its saved changes.` : data.places.openCode} Refresh and try opening the project again.`;
      return;
    }
    // @capability:view-project-file.v1 @scenario:reopen-saved-files @scenario:isolate-file
    //   @scenario:explain-file-error @scenario:resume-transform
    const { edits, issues } = openedCode;
    let draft = openedCode.files;
    data.fileIssues = issues;
    // What the conversation keeps is the draft on every device, with what this device has written since and not kept over it (all it has,
    // where nothing is kept yet).
    data.repository = record.repository?.repo ?? null;
    data.snapshot = { base: texts, files: draft };
    // An imported repository cannot grant itself a provider binding.
    data.providerText = edits.some((/** @type {any} */ e) => e.file === PROVIDERS) ? draft[PROVIDERS] : undefined;
    data.transformIndexes = edits.map((/** @type {any} */ e) => e.file).filter((/** @type {string} */ f) => f.startsWith('scenarios/transform-features/'));
    if (edits.some((/** @type {any} */ e) => e.file === CHECKPOINT)) data.checkpointText = draft[CHECKPOINT] ?? '';
    // @capability:start-project.v1 @scenario:reopen-estate
    // @capability:run-page.v1 @scenario:reopen-beside-estate
    // Only an identity-kept project edit can select estate reads. A repository file cannot. Build's manifest is never read as the frontend
    // kernel's declaration, so a converted project that keeps Build content keeps its estate workspace too.
    if (!record.repository?.repo && (!draft[DECLARED] || !!projectFilesOf(draft).build) && edits.some((/** @type {any} */ e) => e.file === ESTATE_FILE)) data.estateText = draft[ESTATE_FILE];
    // @capability:run-page.v1 @scenario:watch-interactions
    // @capability:view-project-file.v1 @scenario:open-project
    data.pageText = edits.some((/** @type {any} */ e) => e.file === PAGE_LINKS) ? draft[PAGE_LINKS] : undefined;
    data.scenarioFiles = Object.fromEntries(Object.entries(draft).filter(([path]) => path.startsWith('scenarios/')));
    // @capability:view-project-file.v1 @scenario:keep-project-evidence
    if (!edits.length && !issues.size && !Object.keys(files.unkeptOf(id)).length) files.setUnkept(id, files.keptDraft(id) ?? {});
    for (const [f, text] of Object.entries(files.unkeptOf(id))) { draft = { ...draft }; if (text === null) delete draft[f]; else draft[f] = text; }
    if (Object.keys(files.unkeptOf(id)).length) data.keeping = files.keepingOf(id);
    data.editsIn = c?.doc.conversationId ?? null;
    // @capability:view-project-file.v1 @scenario:explain-file-error @scenario:open-project
    // A project made in Build keeps Build's manifest where the Frontend kernel keeps its declaration: never read as one, never stripped.
    const opened = projectFilesOf(draft), built = !!opened.build, declared = opened.declared;
    const { P, refused } = projectFrom(record, declared, contracts.get('frontend/contracts/project.schema.json'), kernels);
    if (refused.length) issues.set(DECLARED, `${DECLARED} requires a valid project declaration. Correct ${refused.join(', ')} and save again.`);
    // Its scenarios and its drawings are data, kept beside its code and apart from it.
    data.projectCode = Object.fromEntries(Object.entries(draft).filter(([path]) =>
      (built || path !== DECLARED) && !path.startsWith('scenarios/') && !path.startsWith('drawings/')));
    data.projects = { [id]: P };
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
  // @capability:work-in-project.v1 @scenario:open-address
  /** The project an address names, or the list of projects, read and not drawn. Its code is asked for at once, beside the page's own files: one
   * just made here has none until it is made. @param {string | null} id */
  async function reading(id) {
    const one = id ? on.born().get(id) : null;
    const code = id && !(one && !one.made) ? on.readFrom(`/workspace/agent-projects/${encodeURIComponent(id)}`) : null;
    const own = await on.own(), data = /** @type {any} */ ({ W, ...own, modules: {}, written: {}, sources: {}, parity: {}, fixtures: {}, whole: false, offersProjects: true, ...on.shared() });
    await projectRead(data, id, own.cm.x.kernels, code);
    const D = dataOf(data);
    Object.assign(D, { whole: false, sejOffered: sejOpens() });
    const S = { ...initial(D, on.address()), dock: on.docked() };
    // Nothing of a project is drawn until its workspace is, or why it couldn't be.
    if (S.ide) D.opening = true;
    if (one && S.ide && !one.made) D.keeping = files.keepingOf(id);
    return { data, page: { D, S } };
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

  // ---- the workspace of a project that was read

  // @capability:work-in-project.v1 @scenario:open-address @scenario:keep-arrangement @scenario:workspace-unopened
  // @capability:view-project-file.v1 @scenario:open-project
  /** Project code's own address is the experience, for every project (docs/frontend-kernel/project-scenarios.md): drawn by the views the replay
   * plays, from what was read and nothing else. Opening it admits nothing. @param {{ data: any, page: any }} read @param {string | null} view
   * @param {any} lay how the windows were left @param {() => boolean} current */
  async function workspace({ data, page }, view, lay, current) {
    const { D } = page, { ide } = page.S, P = D.projects[ide.project];
    // A project made in Build keeps Build's manifest, which is never the Frontend kernel's declaration: it opens in Build, the manifest kept.
    const { build, code } = projectFilesOf({ ...data.projectCode, ...ide.files });
    // The import pins its files by digest: its commit names the revision only while every one of them stands.
    const G = P.github, pin = G ? { repo: `${G.organization}/${G.repository}`, commit: G.commit, sources: G.sources } : null;
    const X = projectExperience({ id: P.id, name: P.name, glyph: P.glyph, entry: P.entry ?? null, code, from: pin, build, estate: data.estateText !== undefined });
    // @capability:view-project-file.v1 @scenario:isolate-file @scenario:explain-file-error
    X.fileIssues = data.fileIssues;
    // @capability:view-project-file.v1 @scenario:saved-project-input
    X.inputProjects = (data.places?.projects ?? []).filter((/** @type {any} */ p) => p.projectId !== P.id && !p.repository?.repo)
      .map((/** @type {any} */ p) => ({ id:p.projectId, name:p.name }));
    X.projectInputShape = projectInputShape;
    // @capability:view-project-file.v1 @scenario:keep-project-evidence
    X.keeping = data.keeping;
    // @capability:view-project-file.v1 @scenario:open-project @scenario:reopen-saved-files
    Object.assign(X, { snapshot: data.snapshot, providerText: data.providerText, repository: data.repository ?? P.id, editsIn: data.editsIn, original: P, files: ide.files });
    // @capability:view-project-file.v1 @scenario:resume-transform
    if (data.checkpointText !== undefined) X.checkpoint = checkpointOf(X,data.checkpointText);
    // @capability:view-project-file.v1 @scenario:transform-feature-first
    if (pin && X.providerText && data.transformIndexes?.length) {
      try {
        const binding = bindingOf(X,'transform');
        if (data.transformIndexes.includes(featureIndex(X,binding)))
          X.transformFeatures = readTransformFeatures(X,binding);
      } catch (error) { X.featureError = codeOf(error); }
    }
    // @capability:run-page.v1 @scenario:watch-interactions
    if (data.pageText) Object.assign(X, { pageText: data.pageText, pageKernel: data.kernel });
    const s0 = resolution.initial(X, X.start), at = projectView(view).id;
    let state = { ...(at === s0.view ? s0 : resolution.apply(X, s0, 'view:' + at)), dock: on.docked() };
    // @capability:run-page.v1 @scenario:reopen-beside-estate @scenario:reopen-page
    // @capability:start-project.v1 @scenario:reopen-estate
    // A project of converted estate capabilities keeps its estate workspace whatever else it holds.
    const estate = data.estateText !== undefined ? (X.estateProject = estateWorkspace(X, data.estateText, data.snapshot.files)) : null;
    // Reopened where it was from the files it keeps, its feature and SEJ included; one that keeps nothing of Build's but its manifest opens
    // named and reached as the engineer chose when it was made: the presses Build's first beat makes, with their own name and interface.
    // Build reopens only from its own files: the estate workspace's, named by its pins, are never read as Build's.
    if (build) {
      const wp = X.surface.workspace.paths;
      const mine = estate ? Object.fromEntries(Object.entries(code).filter(([p]) => p === wp.manifest || !(p in estate.files))) : code;
      state = buildOpened(X, state, mine, (y) => resolution.namedBuild(X, y, P.name, build.interface));
    }
    // The engineer's arrangement of every window, kept on this device, stands again on the next visit.
    if (lay) state = { ...state, lay: { ...state.lay, modes: lay.modes, saved: lay.saved } };
    // @capability:run-page.v1 @scenario:build-beside-estate @scenario:reopen-beside-estate
    if (estate) {
      const wp = X.surface.workspace.paths;
      const estateIde = { ...openWorkspace(X, wp.manifest), expanded: [wp.features, wp.circuits] };
      // A converted project that keeps Build content opens in Build; the estate workspace stands one press away, its other face
      // (run-page.v1 build-beside-estate).
      if (build) state = { ...state, aside: { build: null, ide: estateIde } };
      else state.ide = estateIde;
      // @capability:run-project.v1 @scenario:run-experience
      if (build?.interface === 'ui' && estate.origin && estate.files[experience.file] &&
          (!state.build?.feature || state.build.assembled?.entry?.kind === 'page'))
        state = resolution.apply(X,state,'build:run');
      else if (build?.interface === 'ui' && estate.origin && estate.files['experience/source/'+experience.application.path.slice('/circuit/'.length)])
        state = resolution.apply(X,state,'experience:preview');
      // @capability:start-project.v1 @scenario:start-estate
      // @capability:run-project.v1 @scenario:automatic-fixtures
      show(X, state);
      const stands = () => now()?.D.resolution === X;
      // A converted project is already open, from its own files.
      if (!estate.converted) await loadEstate(X, estate, on.estateRead, stands).catch(() => null);
      else if (estate.origin) await loadRunFixtures(estate, on.estateRead, stands).catch(() => null);
      if (stands() && estate.converted && estate.origin) void holder.outcome(runWorkEnded(estate.origin, 'open', estate.suite?.issue));
      if (stands()) draw();
      return;
    }
    // @capability:view-project-file.v1 @scenario:open-project @scenario:reopen-saved-files
    /** @type {any} */
    let saved = null;
    try {
      saved = await savedTransformation(X, state, data.scenarioFiles, run => fetched(on.output('transformation', run), undefined, programOf));
    } catch (error) {
      if (!current()) return;
      state = resolution.waitedOn(X, state, X.turn, '', [String(error instanceof Error ? error.message : error)]);
    }
    if (!current()) return;
    // What the page is served is read once its panes stand, and again just before a press would wait.
    if (saved) {
      show(saved.data, saved.state);
      void files.restoreProvider(saved.data, saved.receipt);
      return void lists(saved.data);
    }
    // @capability:view-project-file.v1 @scenario:transform-feature-first
    if (X.transformFeatures) state = resolution.openTransformFeature(X,state,X.transformFeatures);
    if (X.featureError) X.verbRun = {verb:'transform',phase:'Reading saved Gherkin',error:X.featureError};
    // @capability:view-project-file.v1 @scenario:open-project
    show(X, state);
    void lists(X);
  }

  // ---- one press

  /** @type {Promise<any> | undefined} */
  let circuit;
  // @capability:work-in-project.v1 @scenario:open-address @scenario:name-unread @scenario:workspace-unopened @scenario:walk-back @scenario:change-theme
  //   @scenario:keep-arrangement @scenario:agent-window @scenario:wait-for-command @scenario:answer-differs
  /** What the address names, or a press in the project that stands, from what is asked to what is drawn. An answer that comes after the engineer
   * moved on is dropped. @param {string | null} [press] */
  async function place(press = null) {
    const at = on.address(), D = press ? now().D.resolution : null, project = D ? D.project.id : at.screen === 'ide' ? at.project ?? null : null, view = D ? now().S.resolution.view : at.view ?? null;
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
        if (read) on.bring(read.page);
        if (read?.page.S.ide && !stopped) await workspace(read, view, lay, current);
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
        read = await reading(project);
        return { code: read.data.places.openCode ?? read.data.places.code };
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
