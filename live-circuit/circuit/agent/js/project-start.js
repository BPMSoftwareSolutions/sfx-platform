// @ts-check
// What answers the Start a project circuit on the page (agent/js/start-project.sej.json, written from
// frontend/data/interface/start-project.v1.feature): the reads and the commands made for the signed-in engineer, and where the project opens. The
// circuit decides what is read and converted, whether a project is made, when it opens and why there is none. Nothing is decided here. A step is
// answered only while New project is still on the screen it was pressed on.
import { fill } from '../../sej/js/model.js';
import { hostAdmissionOf, started } from '../../workbench/js/runs.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { runLeft } from './contract-holding.js';
import { W } from './data.js';
import { convertEstate, convertedSnapshot, estateChoices } from './estate-project.js';
import { addressOf } from './frontend.js';
import { foldEdits, readProjectCode } from './ide.js';
import { newBuildFiles, runProjectSnapshot, withoutManifest } from './project-experience.js';
import { newNativeFiles } from './native-project.js';
import { finds, found as placed } from './project-list.js';
import { readApplicationSource } from './run-experience.js';

const words = W.frontendIde.projects, labels = W.frontendIde.github, codeOf = (/** @type {any} */ err) => String(err?.message ?? err);

/** @param {any} on the page: what is on its screen (`now`), its list, and what it reads, draws, opens and keeps with */
export function projectStarts(on) {
  const { call, stream, holder, draw, unkept } = on;
  /** The projects made on this page: each one's record, what the form said, the projects beside it, whether it is made, why not, how a new SEJ
   * project's user reaches it, and the answer it waits for. @type {Map<string, any>} */
  const born = new Map();
  const run = (/** @type {any} */ request, /** @type {any} */ admitted = undefined) => started(call, stream, request, admitted).then((r) => holder.command(request.subject, r));
  const project = (/** @type {string} */ id) => on.estateRead('/workspace/agent-projects/' + encodeURIComponent(id)).then((/** @type {any} */ body) => readProjectCode(id, body, {}));
  const choices = async () => estateChoices(await holder.answer('circuit-catalog.v1', await on.estateRead('/workspace/circuits')));

  // @capability:start-project.v1 @scenario:start-estate
  /** The estate's capabilities, listed once for the form to choose from. */
  async function chooseEstate() {
    const page = on.now(), { D } = page;
    if (D.estateChoices || D.readingEstate) return;
    Object.assign(D, { estateError: '', readingEstate: true });
    try { D.estateChoices = await choices(); }
    catch (err) { D.estateError = `Could not read the estate (${codeOf(err)}). Choose Estate capabilities to retry.`; }
    finally { D.readingEstate = false; }
    if (on.now() === page) draw();
  }

  // @capability:start-project.v1 @scenario:start-software @scenario:start-empty @scenario:start-refused
  /** A project with nothing to keep opens on admission. What is written to it meanwhile stays on this device and is sent once it is made.
   * @param {any} page @param {any} asked @param {string | null} again @param {any} record */
  function opensAtOnce(page, asked, again, record) {
    const id = record.projectId, beside = on.list().projects.filter((/** @type {any} */ p) => p.projectId !== again);
    /** @type {any} */ const one = { record, asked, beside, made: false, code: null, reach: asked.interface };
    one.answered = new Promise((ok) => { one.told = ok; });
    born.set(id, one);
    on.lists([record, ...beside]);
    if (again) for (const k of ['draft', 'unkept', 'typed']) {
      const v = localStorage.getItem(`sfx.project.${again}.${k}`);
      if (v !== null) localStorage.setItem(`sfx.project.${id}.${k}`, v);
      localStorage.removeItem(`sfx.project.${again}.${k}`);
    }
    // Build's manifest names the project by the id identity just issued, so one made again names its new one.
    if (asked.interface) unkept.set(id, { ...unkept.of(id), ...newBuildFiles(id, asked.interface) });
    // @capability:start-project.v1 @scenario:start-language
    // One made again keeps what was written in it, under the id identity just issued.
    if (asked.language) unkept.set(id, { ...newNativeFiles(id, asked.language, asked.name), ...withoutManifest(unkept.of(id)) });
    if (on.now() === page) one.opening = on.open(addressOf({ screen: 'ide', ide: { project: id }, conversation: page.S.conversation }), !!again);
  }

  // @capability:start-project.v1 @scenario:start-software @scenario:start-repository @scenario:start-estate @scenario:start-run
  //   @scenario:start-run-ui @scenario:start-empty @scenario:start-refused @scenario:start-departs @scenario:nothing-converted @scenario:run-reads-nothing
  /** Open the project, or say in New project why there is none. @param {any} page @param {any} asked @param {string | null} id @param {string | null} stopped */
  async function opened(page, asked, id, stopped) {
    const one = id ? born.get(id) : null, { D } = page;
    if (one) {
      if (stopped) one.code = stopped; else one.made = true;
      one.told();
      await one.opening;
      if (one.made) void on.readList();
      if (on.now()?.S.ide?.project !== id) return;
      if (one.made && Object.keys(unkept.of(id)).length) return void on.keepWritten(id);
      on.now().D.keeping = on.keepingOf(id);
      return draw();
    }
    if (on.now() !== page) return;
    if (!stopped) return on.open(addressOf({ screen: 'ide', ide: { project: id } }));
    if (asked.start === 'repository') D.github = { open: true, error: stopped, run: D.github?.run };
    else Object.assign(D, { making: stopped, makingSays: '' });
    draw();
  }

  // @capability:start-project.v1 @scenario:reuse-saved-page
  /** The page kept in the project of this name, where there is one and nothing of it is still to keep. @param {any} D @param {string} name */
  async function savedPage(D, name) {
    const matches = D.places.projects.filter((/** @type {any} */ p) => p.name.toLowerCase() === name.toLowerCase()), id = matches[0]?.projectId;
    if (matches.length !== 1 || Object.keys(unkept.of(id)).length) return null;
    const saved = await project(id);
    if (!saved || saved.issues.size) throw Error('SAVED_PAGE_UNAVAILABLE');
    // A reused caller never imports the person's drawings, which a project keeps as data under drawings/.
    return { id, files: Object.fromEntries(Object.entries(saved.files).filter(([file]) => !/^drawings\/.*\.drawing\.json$/.test(file))) };
  }

  // @capability:start-project.v1 @scenario:start-software @scenario:start-repository @scenario:start-estate @scenario:start-run
  //   @scenario:start-run-ui @scenario:start-empty @scenario:start-departs @scenario:name-run-gaps @scenario:name-estate-gaps
  //   @scenario:record-purpose @scenario:reopen-test
  /** Create, once at a time. @param {any} asked what the form says @param {string | null} [again] the project that couldn't be made, made again */
  async function createProject(asked, again = null) {
    const page = on.now(), D = page?.D, form = page?.S.form ?? {}, github = asked.start === 'repository';
    if (!page || D.making === true || D.github?.busy) return;
    /** @type {any} */ let listing = null, snapshot = null, sent = {};
    const say = (/** @type {string} */ message, /** @type {string | undefined} */ id = undefined) => {
      if (github) D.github = { open: true, busy: true, message, run: id ?? D.github?.run };
      else Object.assign(D, { making: true, makingSays: message });
      draw();
    };
    const here = () => { if (on.now() !== page) throw Error('PROJECT_CHANGED'); };
    /** What a step found, or the code that says why it couldn't. @param {(step: any) => Promise<any>} answer */
    const found = (answer) => async (/** @type {any} */ step) => {
      try { here(); return { code: null, ...await answer(step) }; } catch (err) { return { code: codeOf(err) }; }
    };
    // What an earlier press came to is no longer said.
    Object.assign(D, { making: false, makingSays: '', github: null });
    say(github ? labels.start : '');
    const { startProject } = await openSej('agent/js/start-project.sej.json');
    void holder.outcome(await startProject(asked.name, asked.start, asked.capabilities, asked.interface, asked.repository, asked.run, asked.language, asked.source, asked.purpose, asked.maker, {
      'ide-js': async (/** @type {any} */ step) => {
        if (!step.asked) { await opened(page, asked, step.project, step.stopped); return null; }
        const held = await holder.request(step.asked);
        return { says: held.ok ? null : held.says };
      },
      // Through the published reads the console already makes. Reading admits nothing.
      'run-reads': found(async (step) => {
        say(fill(words.readingRun, { run: step.run.slice(0, 8) }));
        const [{ runRead }, { runExecutions }] = await Promise.all([import('../../workbench/js/reads.js'), import('../../nested-execution.js')]);
        const read = await runRead(on.fetched, step.run), own = read.run?.capability;
        if (!read.built || read.built.refused) throw Error('RUN_NOT_READ');
        await holder.answer('run-evidence.v1', runLeft(read.run, read.events));
        // The root execution is nothing's invocation, so its namespace comes from the run's own document.
        const all = runExecutions(read.built.run, read.built.entry).map((/** @type {any} */ c) => ({ capability: c.capability, namespace: (c.parent ? c.invocation?.namespaceId : own?.namespace) ?? null }));
        return { read: 'YES', origin: { runId: step.run, capabilityId: own?.subject ?? all[0]?.capability ?? null, namespaceId: own?.namespace ?? null },
          capabilities: [...new Map(all.map((/** @type {any} */ c) => [c.namespace + ' ' + c.capability, c])).values()] };
      }),
      'estate-circuits': found(async (step) => {
        const names = new Set(step.reached.map((/** @type {any} */ c) => c.capability));
        return { capabilities: (await choices()).map((/** @type {any} */ c) => c.pin).filter((/** @type {any} */ p) => names.has(p.capabilityId)) };
      }),
      'convert-estate-capabilities': found(async (step) => {
        const made = await convertEstate(step.capabilities, { current: here, run, said: (done, all) => say(fill(words.converting, { done, all })) });
        made.gaps.push(...step.gaps);
        snapshot = await runProjectSnapshot(convertedSnapshot(asked.name, made, step.origin), asked.interface, { read: on.fetched, asset: readApplicationSource });
        return { files: snapshot.count };
      }),
      'host-catalog-index': found(async (step) => {
        const listed = new Set((await on.catalogueListed()).map((/** @type {any} */ c) => c.id));
        return { unpublished: step.needs.filter((/** @type {string} */ id) => !listed.has(id)) };
      }),
      'read-public-source-repository': found(async (step) => {
        const { listRepository } = await import('./github-project.js');
        listing = await listRepository(step.repository, (/** @type {any} */ request) => run(request, (/** @type {string} */ id) => { if (on.now() === page) say(labels.start, id); }));
        return { commit: listing.repo.commit, sources: listing.paths.length, unsafe: listing.unsafe, scripts: listing.paths, beside: listing.beside };
      }),
      'read-public-source-file': found(async (step) => {
        const { githubSnapshot } = await import('./github-project.js');
        snapshot = await githubSnapshot(listing, { entry: String(form.repoEntry ?? '').trim(), markup: step.markup, call, current: here,
          savedPage: form.repoReuse === false ? null : (/** @type {string} */ name) => savedPage(D, name),
          progress: (/** @type {any} */ file) => say(fill(labels.file, { ...file, commit: step.commit.slice(0, 8) })) });
        return { name: snapshot.name, files: Object.keys(snapshot.files).length, entry: snapshot.entry, pageFrom: snapshot.github.pageFrom ?? null };
      }),
      // Its id is its run's. It takes the next of the list's colours, and one made again keeps its own.
      'arrange-agent-conversation': found(async (step) => {
        const { colors } = W.look.projects, color = (again && born.get(again)?.record.color) ?? colors[(D.places?.projects.length ?? 0) % colors.length];
        if (github) say(fill(labels.create, { name: step.name }));
        /** @type {string | null} */ let id = null;
        /** @type {any} */ const answer = await run(hostAdmissionOf('arrange-agent-conversation', W.commands.namespace, { project: { name: step.name, color } }), (/** @type {string} */ issued) => {
          id = issued;
          if (step.opens === 'at once') opensAtOnce(page, asked, again, { projectId: id, name: step.name, color, archived: false, start: asked.start, at: Date.now() });
        }).catch((err) => ({ code: codeOf(err) }));
        const out = answer.output;
        return { project: id ?? answer.runId ?? null, status: out?.status ?? null, command: out?.command ?? null, named: out?.project?.name ?? null, is: out?.projectId ?? null, code: out?.code ?? answer.code ?? null };
      }),
      // The project is open by now, so what it starts from is kept behind it, wherever the engineer has gone since.
      'arrange-my-projects': async (/** @type {any} */ step) => { const kept = await on.keeps(step.projects, step.change).catch((/** @type {any} */ err) => ({ code: codeOf(err) })); void on.readList(); return kept; },
      'send-agent-message': found(async (step) => {
        const { keepSnapshot } = await import('./github-project.js');
        say(github ? labels.save : fill(words.keeping, { n: snapshot.count }));
        sent = foldEdits({}, await keepSnapshot(snapshot, step.project, { run, current: here }));
        return { kept: 'YES' };
      }),
      'read-agent-project': found(async (step) => {
        if (github) say(labels.open);
        const read = await project(step.project);
        return { same: read && !read.issues.size && Object.keys(sent).every((path) => read.files[path] === sent[path]) ? 'YES' : 'NO' };
      }),
      'list-agent-conversations': found(async (step) => {
        await on.readList();
        // An agent's tests, each with what it starts from. One nobody has changed for a while is still there to open; an archived one isn't.
        if (step.start) {
          await finds();
          const { state, projects, code } = on.list(), byId = new Map(projects.map((/** @type {any} */ p) => [p.projectId, p]));
          if (state !== 'read') throw Error(code ?? 'PROJECTS_NOT_READ');
          return { projects: (placed(projects)?.places ?? []).filter((/** @type {any} */ p) => byId.get(p.projectId).purpose === 'test' && !byId.get(p.projectId).archived).map((/** @type {any} */ p) => ({ projectId: p.projectId, start: p.start, source: p.source })) };
        }
        return { listed: on.list().state === 'read' && on.list().projects.some((/** @type {any} */ p) => p.projectId === step.project) ? 'YES' : 'NO' };
      }),
    }));
  }
  return { born, chooseEstate, createProject };
}
