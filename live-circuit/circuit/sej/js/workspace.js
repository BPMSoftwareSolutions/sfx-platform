// @ts-check
/**
 * Working in a repository, from its contract (contracts/workspace.draft.schema.json): the one engine every design and sfx-platform play
 * an engineering workspace with. It names no repository, file, task, tool or glyph: what the workspace draws and does is the workspace
 * document's (X), and the project it works on is the page's data (D, at X.project, held to the contract's project). Pure: a page draws
 * the models it gives with its own parts, and applies the state it gives. Its own state is one member of the page's (X.state); a file's
 * draft is the page's form, at X.form, as typed.
 *
 *   workspaceProjectOf(D, X) · workspaceStateOf(X, s) · openedWorkspace(X, P)          the project, the workspace's state, the state it opens with
 *   workspaceTextOf(D, X, s, path)                                    a file as the editor holds it: its draft, else as saved, else as the commit has it
 *   copyOf(D, X, s)                                          the working copy: remote or the working tree, its branch, commit and revision, and
 *                                                            the files unsaved, changed against the commit and untracked
 *   runFor(P, task, attached, saved) · doneOf(D, X, s)       the recorded run a task plays with what is attached on the source as saved (none
 *                                                            when the project records none: the run is then the unrecorded one); every run done
 *   artifactOf(D, X, s)                                      what Run would run: the last build, if it held on the working revision as it stands
 *   problemsOf(D, X, s) · testsOf(D, X, s)                   the last build's diagnostics on this revision, each with the fix the project
 *                                                            holds for it; the last test run's cases
 *   terminalOf(D, X, s) · outputOf(D, X, s)                  each task's command, folder, environment and output; the working copy's own log
 *   workspaceStatusOf(D, X, s) · modesOf(D, X, s)                     the status line; the editor's views of the selection, each with whether its need is met
 *   transformable(D, X, s, path)                             whether a file has a selection the page can transform (X.transforms)
 *   diffOf(a, b)                                             two texts, line by line: { kind: same | add | del, a?, b?, text }
 *   argsOf(D, X, s) · launchesOf(D, X, s) · pageOf(D, X, s) Run: the operation and its arguments as they stand, every launch done (each the
 *                                                            recorded launch its arguments play, or none recorded), the consumer's page as it
 *                                                            renders now (its element as the last launch since the host started left it)
 *   pressOf(D, X, s, t)                                      a press → { state, select? } (select: the target whose record shows), else null
 *   targetsOf(D, X, s) · keyOf(D, X, ev)                     every target the workspace draws; the target a key event presses
 *   recordOf(D, X, s, t)                                     what a press shows: its title, pointer and members
 *   workspaceFindings(D, X, o)                               the document held to its contract over the project: o { panels, roles }
 */

/** @param {any} o @param {string} p */
const at = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
/** @param {string} s @param {Record<string, any>} v */
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v[k] == null ? m : String(v[k])));
/** @param {string} t */
const split = (t) => { const i = t.indexOf(':'); return i < 0 ? { kind: t, key: '' } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };

/** The project the workspace works on. @param {any} D @param {any} X */
export const workspaceProjectOf = (D, X) => at(D, X.project);
/** The workspace's own state, absent until the repository is opened for work. @param {any} X @param {any} s */
export const workspaceStateOf = (X, s) => s?.[X.state] ?? null;
/** A file's editor field. @param {any} X @param {string} path */
export const fieldOf = (X, path) => fill(X.form, { path });
/** The state the workspace opens with: the provider's snapshot, nothing made, nothing run. @param {any} X @param {any} P */
export const openedWorkspace = (X, P) => ({ repo: P.repository.id, tabs: /** @type {string[]} */ ([]), file: /** @type {string | null} */ (null), line: /** @type {number | null} */ (null), mode: X.editor.first, panel: X.panel.first, shown: true, made: false, installed: false, saved: /** @type {Record<string, string>} */ ({}), attached: /** @type {string[]} */ ([]), rev: 0, ran: /** @type {{ run: string, rev: number }[]} */ ([]), target: X.run.first, diff: /** @type {string | null} */ (null) });

/** A file as the commit has it (the page's data keeps each kept file's text). @param {any} P @param {string} path */
const committed = (P, path) => P.repository.kept.find((/** @type {any} */ k) => k.path === path)?.text ?? null;
/** A file as saved in the working tree, else as the commit has it. @param {any} P @param {any} W @param {string} path */
const savedText = (P, W, path) => W?.saved?.[path] ?? committed(P, path);
/** @param {any} D @param {any} X @param {any} s @param {string} path */
export function workspaceTextOf(D, X, s, path) {
  const P = workspaceProjectOf(D, X), W = workspaceStateOf(X, s), f = s.form?.[fieldOf(X, path)];
  return f ?? savedText(P, W, path);
}

/**
 * The recorded run a task plays: one recorded on the source as saved (every changed file among the files it was recorded on, each as saved,
 * and nothing else changed), with what is attached, else the most of it that holds; null when the project records none.
 * @param {any} P @param {string} task @param {string[]} attached @param {Record<string, string>} [saved] the working copy's saved files
 */
export function runFor(P, task, attached, saved = {}) {
  const has = new Set(attached), changed = Object.entries(saved).filter(([p, t]) => t !== committed(P, p));
  const onSource = (/** @type {any} */ r) => { const on = r.on ?? []; return changed.every(([p, t]) => on.some((/** @type {any} */ o) => o.path === p && o.text === t)) && on.every((/** @type {any} */ o) => (saved[o.path] ?? committed(P, o.path)) === o.text); };
  const of = P.runs.filter((/** @type {any} */ r) => r.task === task && r.with.every((/** @type {string} */ e) => has.has(e)) && onSource(r));
  return of.sort((/** @type {any} */ a, /** @type {any} */ b) => b.with.length - a.with.length)[0] ?? null;
}
/** Every run done, in order, each with its task and the revision it ran on. @param {any} D @param {any} X @param {any} s */
export function doneOf(D, X, s) {
  const P = workspaceProjectOf(D, X), W = workspaceStateOf(X, s);
  return (W?.ran ?? []).map((/** @type {any} */ r, /** @type {number} */ i) => { const run = P.runs.find((/** @type {any} */ x) => x.id === r.run) ?? null; return { i, run, rev: r.rev, task: P.tasks.find((/** @type {any} */ t) => t.id === (run?.task ?? r.task)) }; });
}
/** The last run done of a task kind. @param {any} D @param {any} X @param {any} s @param {string} kind */
const lastOf = (D, X, s, kind) => doneOf(D, X, s).filter((d) => d.task.kind === kind).at(-1) ?? null;

/** The working copy as it stands. @param {any} D @param {any} X @param {any} s */
export function copyOf(D, X, s) {
  const P = workspaceProjectOf(D, X), W = workspaceStateOf(X, s);
  const files = P.repository.files;
  const unsaved = files.filter((/** @type {string} */ p) => { const f = s.form?.[fieldOf(X, p)]; return f != null && f !== savedText(P, W, p); });
  const changed = files.filter((/** @type {string} */ p) => W?.saved?.[p] != null && W.saved[p] !== committed(P, p));
  const made = !!W && (W.made || unsaved.length > 0);
  const emitted = [...new Set(doneOf(D, X, s).flatMap((d) => (d.run?.emitted ?? []).map((/** @type {any} */ e) => e.path)))];
  const untracked = made && W.installed ? [...P.dependencies.untracked, ...emitted] : [];
  return { kind: made ? 'worktree' : 'remote', made, installed: !!W?.installed, branch: P.repository.ref, commit: P.repository.commit, short: P.repository.commit.slice(0, X.look.commit), unsaved, changed, untracked, rev: W?.rev ?? 0, attached: W?.attached ?? [] };
}

/** What Run would run: the last build, when it held, on the working revision as it stands. @param {any} D @param {any} X @param {any} s */
export function artifactOf(D, X, s) {
  const A = X.tasks.artifact, last = lastOf(D, X, s, A.task), W = workspaceStateOf(X, s);
  if (!last) return { done: null, why: 'none' };
  if (!last.run) return { done: last, why: 'unrecorded' };
  if (last.run.exit !== A.exit) return { done: last, why: 'failed' };
  if (last.rev !== W.rev) return { done: last, why: 'stale' };
  return { done: last, why: 'held' };
}

/** The diagnostics of the last build on this revision, each with what the project holds that would fix it. @param {any} D @param {any} X @param {any} s */
export function problemsOf(D, X, s) {
  const P = workspaceProjectOf(D, X), last = lastOf(D, X, s, X.tasks.artifact.task), W = workspaceStateOf(X, s);
  if (!last?.run || last.rev !== W.rev) return [];
  return last.run.diagnostics.map((/** @type {any} */ d, /** @type {number} */ i) => ({ ...d, i, ran: last.i, fix: P.environment.find((/** @type {any} */ e) => e.named.file === d.file && e.named.line === d.line && !W.attached.includes(e.id)) ?? null }));
}
/** The last test run's cases. @param {any} D @param {any} X @param {any} s */
export function testsOf(D, X, s) {
  const last = lastOf(D, X, s, 'test');
  return last ? { done: last, cases: last.run?.tests ?? [] } : null;
}

/** The terminal: before the first task, the dependencies resolved; then each task as run, its command in its folder, and what it printed. @param {any} D @param {any} X @param {any} s */
export function terminalOf(D, X, s) {
  const P = workspaceProjectOf(D, X), W = workspaceStateOf(X, s), out = [];
  if (!W?.installed) return [];
  out.push({ kind: 'command', folder: P.worktree.folder, text: P.dependencies.command }, ...P.dependencies.output.map((/** @type {string} */ t) => ({ kind: 'out', text: t })));
  // Each run stays in the terminal with the revision it ran on, so earlier evidence reads as history once the revision moves.
  for (const d of doneOf(D, X, s)) {
    if (!d.run) { out.push({ kind: 'command', folder: P.worktree.folder, text: d.task.command, ran: d.i, rev: d.rev }, { kind: 'unrecorded', ran: d.i }); continue; }
    out.push({ kind: 'command', folder: P.worktree.folder, text: d.task.command, ran: d.i, exit: d.run.exit, rev: d.rev }, ...d.run.output.map((/** @type {string} */ t) => ({ kind: 'out', text: t, ran: d.i })), { kind: 'exit', exit: d.run.exit, ran: d.i });
  }
  return out;
}
/** The working copy's own log: the working tree made, and each environment file attached. @param {any} D @param {any} X @param {any} s */
export function outputOf(D, X, s) {
  const P = workspaceProjectOf(D, X), W = workspaceStateOf(X, s), C = copyOf(D, X, s), out = [];
  if (!C.made) return [];
  out.push(...P.worktree.commands.map((/** @type {string} */ t) => ({ kind: 'command', text: t })), ...P.worktree.output.map((/** @type {string} */ t) => ({ kind: 'out', text: t })));
  for (const id of W.attached) { const e = P.environment.find((/** @type {any} */ x) => x.id === id); out.push({ kind: 'attach', text: e.path, digest: e.digest }); }
  return out;
}

/** The status line, in the document's order. @param {any} D @param {any} X @param {any} s */
export function workspaceStatusOf(D, X, s) {
  const P = workspaceProjectOf(D, X), W = workspaceStateOf(X, s), C = copyOf(D, X, s), A = artifactOf(D, X, s);
  /** @type {Record<string, any>} */ const v = {
    copy: { value: C.kind, glyph: X.copies[C.kind].glyph },
    branch: { value: C.branch },
    commit: { value: C.short },
    changes: { value: { unsaved: C.unsaved.length, changed: C.changed.length, untracked: C.untracked.length }, tone: C.unsaved.length ? 'gold' : C.changed.length ? 'blue' : '' },
    location: { value: C.made ? P.worktree.location : null },
    artifact: { value: A.why, tone: A.why === 'held' ? 'green' : A.why === 'failed' ? 'red' : A.why === 'stale' ? 'gold' : '' },
    target: { value: W?.target ?? X.run.first },
  };
  return X.status.map((/** @type {any} */ x) => ({ id: x.id, glyph: v[x.id].glyph ?? x.glyph, value: v[x.id].value, tone: v[x.id].tone ?? '', target: `${X.targets.status}:${x.id}` }));
}
/** Whether a file holds a selection the page can transform: the files X.transforms names in the page's data. @param {any} D @param {any} X @param {string} path */
export const transformable = (D, X, path) => [at(D, X.transforms)].flat().includes(path);
/** The editor's views of the selection, each with whether its need is met. @param {any} D @param {any} X @param {any} s */
export function modesOf(D, X, s) {
  const W = workspaceStateOf(X, s), held = artifactOf(D, X, s).why === 'held';
  return X.editor.modes.map((/** @type {any} */ m) => ({ ...m, on: W?.mode === m.id, ready: m.needs === 'nothing' || (m.needs === 'artifact' ? held : !!W?.transformed?.[W.file ?? '']), target: `${X.targets.mode}:${m.id}` }));
}

/**
 * Two texts, line by line, as a diff draws them: the lines both keep, and what was taken out and put in.
 * @param {string} a @param {string} b @returns {{ kind: 'same' | 'add' | 'del', a?: number, b?: number, text: string }[]}
 */
export function diffOf(a, b) {
  const x = a.split('\n'), y = b.split('\n'), n = x.length, m = y.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  /** @type {{ kind: 'same' | 'add' | 'del', a?: number, b?: number, text: string }[]} */ const out = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && x[i] === y[j]) { out.push({ kind: 'same', a: i + 1, b: j + 1, text: x[i] }); i++; j++; }
    else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { out.push({ kind: 'add', b: j + 1, text: y[j] }); j++; }
    else { out.push({ kind: 'del', a: i + 1, text: x[i] }); i++; }
  }
  return out;
}

/**
 * Run's operation and its arguments as they stand: a typed argument from its field (X.run.form), empty until typed; a chosen one from the
 * state, else the first recorded launch's. Null for a project with no consumer. @param {any} D @param {any} X @param {any} s
 */
export function argsOf(D, X, s) {
  const P = workspaceProjectOf(D, X), C = P.consumer, W = workspaceStateOf(X, s);
  if (!C) return null;
  const op = C.operations.find((/** @type {any} */ o) => o.id === (W?.op ?? C.operations[0].id)), first = (P.launches ?? []).find((/** @type {any} */ l) => l.op === op.id);
  /** @type {Record<string, any>} */ const args = {};
  for (const i of op.inputs) {
    const typed = s.form?.[fill(X.run.form, { input: i.name })];
    if (i.kind === 'number') { const v = typed; args[i.name] = v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v); }
    else args[i.name] = W?.args?.[i.name] ?? first?.args[i.name] ?? (i.kind === 'target' ? C.targets[0].id : {});
  }
  return { op, args };
}
/** Whether the consumer's page has something to restart: it isn't running, or a launch changed it since it started. @param {any} W */
const restartable = (W) => W?.host !== 'running' || (W?.launched ?? []).length > (W?.fresh ?? 0);
/** The recorded launch an operation's arguments play on a build's artifact, or null. @param {any} P @param {string} op @param {any} args @param {string} build */
const launchFor = (P, op, args, build) => (P.launches ?? []).find((/** @type {any} */ l) => l.op === op && l.build === build && JSON.stringify(Object.entries(l.args).sort()) === JSON.stringify(Object.entries(args).sort())) ?? null;
/** Every launch done, in order: what it called, the build that ran, and the recorded launch it played (null when the design keeps none for those arguments). @param {any} D @param {any} X @param {any} s */
export function launchesOf(D, X, s) {
  const P = workspaceProjectOf(D, X), W = workspaceStateOf(X, s);
  return (W?.launched ?? []).map((/** @type {any} */ x, /** @type {number} */ i) => ({ ...x, i, launch: (P.launches ?? []).find((/** @type {any} */ l) => l.id === x.launch) ?? null }));
}
/** The consumer's page as it renders now: its marks, and its element as the last launch since the host started left it, else as the page stands it. @param {any} D @param {any} X @param {any} s */
export function pageOf(D, X, s) {
  const P = workspaceProjectOf(D, X), C = P.consumer, W = workspaceStateOf(X, s);
  if (!C) return null;
  const last = W?.host === 'running' ? launchesOf(D, X, s).slice(W.fresh ?? 0).at(-1) ?? null : null;
  const finds = C.targets.find((/** @type {any} */ t) => t.id === last?.args.target)?.finds;
  return { viewBox: C.page.viewBox, marks: C.page.marks, element: { tag: C.page.element.tag, attributes: last?.launch && finds !== false ? last.launch.observed.attributes : C.page.element.attributes }, last, host: W?.host ?? 'stopped', restartable: restartable(W) };
}

/** The state with a file open in the editor. @param {any} W @param {string} path @param {number | null} [line] */
const opening = (W, path, line = null) => ({ ...W, tabs: W.tabs.includes(path) ? W.tabs : [...W.tabs, path], file: path, line, diff: W.diff === path ? path : null });
/** The working tree made, once, and the dependencies resolved before a task first runs. @param {any} W @param {boolean} task */
const making = (W, task) => ({ ...W, made: true, installed: W.installed || task });

/**
 * A press of the workspace's target → { state: the page state's members that change, select?: the target whose record the sidebar shows
 * (null lets go) }, else null when it isn't the workspace's.
 * @param {any} D @param {any} X @param {any} s @param {string} t
 * @returns {{ state: Record<string, any>, select?: string | null } | null}
 */
export function pressOf(D, X, s, t) {
  const T = X.targets, P = workspaceProjectOf(D, X), { kind, key } = split(t), W = workspaceStateOf(X, s);
  const set = (/** @type {any} */ w, /** @type {any} */ more = {}) => ({ state: { [X.state]: w, ...more } });
  if (kind === T.open) return key === P.repository.id ? set(W ?? openedWorkspace(X, P)) : null;
  if (!W) return null;
  if (kind === T.tab) return P.repository.files.includes(key) ? set(opening(W, key)) : null;
  if (kind === T.close) { const tabs = W.tabs.filter((/** @type {string} */ p) => p !== key); return set({ ...W, tabs, file: W.file === key ? tabs.at(-1) ?? null : W.file, diff: W.diff === key ? null : W.diff, line: null }); }
  if (kind === T.mode) return X.editor.modes.some((/** @type {any} */ m) => m.id === key) ? set({ ...W, mode: key }) : null;
  if (kind === T.panel) return X.panel.tabs.some((/** @type {any} */ p) => p.id === key) ? set({ ...W, panel: key, shown: true }) : key === '' ? set({ ...W, shown: !W.shown }) : null;
  if (kind === T.task) {
    // The run the project recorded for this source and what is attached; a source it records none for runs as the unrecorded run, which
    // the app runs for real.
    const task = P.tasks.find((/** @type {any} */ x) => x.id === key);
    if (!task) return null;
    const run = runFor(P, task.id, W.attached, W.saved), w = making(W, true), held = !run || run.exit === X.tasks.artifact.exit;
    return set({ ...w, ran: [...w.ran, { run: run?.id ?? null, task: task.id, rev: w.rev }], panel: X.panel.shows?.[held ? 'held' : 'failed'] ?? w.panel, shown: true });
  }
  if (kind === T.problem) { const d = problemsOf(D, X, s)[Number(key)]; return d ? { ...set({ ...opening(W, d.file, d.line), mode: X.editor.first }), select: s.focus === t ? null : t } : null; }
  if (kind === T.save) {
    const path = W.file, draft = path ? s.form?.[fieldOf(X, path)] : null;
    if (!path) return null;
    const form = { ...s.form }; delete form[fieldOf(X, path)];
    if (draft == null) return set(making(W, false), { form });
    const moved = draft !== savedText(P, W, path);
    return set({ ...making(W, false), saved: { ...W.saved, [path]: draft }, rev: W.rev + (moved ? 1 : 0) }, { form });
  }
  if (kind === T.attach) { const e = P.environment.find((/** @type {any} */ x) => x.id === key); return e && !W.attached.includes(key) ? { ...set({ ...making(W, false), attached: [...W.attached, key], rev: W.rev + 1 }), select: t } : e ? { state: {}, select: s.focus === t ? null : t } : null; }
  if (kind === T.target) return X.run.targets.some((/** @type {any} */ x) => x.id === key) ? set({ ...W, target: key }) : null;
  if (kind === T.change) return P.repository.files.includes(key) ? set({ ...opening(W, key), diff: W.diff === key && W.file === key ? null : key, mode: X.editor.first }) : null;
  // Transform to SEJ: the file's selection written by rule, its circuit and its SEJ standing beside its source from then on.
  if (kind === T.transform) return transformable(D, X, key) && !W.transformed?.[key] ? set({ ...opening(W, key), transformed: { ...(W.transformed ?? {}), [key]: true }, mode: X.editor.modes.find((/** @type {any} */ m) => m.needs === 'transformed')?.id ?? W.mode }) : null;
  // Where the circuit's work runs (X.bindings names the page's choices), and a fixture run as Compare, kept in the order run.
  if (kind === T.bind) return [at(D, X.bindings)].flat().map((/** @type {any} */ b) => b.id ?? b).includes(key) && (W.binding ?? [at(D, X.bindings)].flat()[0]?.id) !== key ? set({ ...W, binding: key, fixture: null }) : null;
  if (kind === T.fixture) return [at(D, X.fixtures)].flat().includes(key) ? set({ ...W, fixture: key, target: 'compare', mode: 'preview', checked: [...(W.checked ?? []), key] }) : null;
  // A part of the circuit pressed: its SEJ, its lines and its values on the run in the sidebar; pressed again, it lets go.
  if (kind === T.part) return { ...set({ ...W, part: W.part === key ? null : key }), select: W.part === key ? null : t };
  if (kind === T.launch) {
    // Run runs what the build that holds supplies; on a working revision with none, it builds first, as an IDE's Run does.
    if (artifactOf(D, X, s).why !== 'held') {
      const build = P.tasks.find((/** @type {any} */ k) => k.kind === X.tasks.artifact.task), b = build ? pressOf(D, X, s, `${T.task}:${build.id}`) : null;
      if (!b) return null;
      const x = { ...s, ...b.state }, again = artifactOf(D, X, x).why === 'held' ? pressOf(D, X, x, t) : null;
      return again ? { state: { ...b.state, ...again.state } } : { state: { ...b.state, [X.state]: { ...b.state[X.state], mode: 'preview' } } };
    }
    const a = argsOf(D, X, s), A = /** @type {any} */ (artifactOf(D, X, s).done);
    if (!a) return null;
    const L = launchFor(P, a.op.id, a.args, A.run.id);
    // A launch's record open in the sidebar follows the newest launch.
    const next = { ...set({ ...W, fixture: null, mode: 'preview', host: 'running', launched: [...(W.launched ?? []), { launch: L?.id ?? null, op: a.op.id, args: a.args, build: A.run.id, rev: W.rev, target: W.target ?? X.run.first }] }) };
    return String(s.focus ?? '').startsWith(`${T.launched}:`) ? { ...next, select: `${T.launched}:${(W.launched ?? []).length}` } : next;
  }
  if (kind === T.host) {
    if (key === 'stop') return W.host === 'running' ? set({ ...W, host: 'stopped' }) : null;
    if (key === 'restart') return restartable(W) ? set({ ...W, host: 'running', fresh: (W.launched ?? []).length }) : null;
    return null;
  }
  if (kind === T.arg) { const i = key.indexOf(':'), name = key.slice(0, i), value = key.slice(i + 1); return P.consumer && W.args?.[name] !== value ? set({ ...W, args: { ...(W.args ?? {}), [name]: value } }) : null; }
  if (kind === T.status || kind === T.ran || kind === T.launched) return { state: {}, select: s.focus === t ? null : t };
  return null;
}

/** Every target the workspace draws. @param {any} D @param {any} X @param {any} s */
export function targetsOf(D, X, s) {
  const T = X.targets, P = workspaceProjectOf(D, X), W = workspaceStateOf(X, s), out = new Set();
  if (!W) return out;
  const C = copyOf(D, X, s);
  for (const p of P.repository.files) out.add(`${T.tab}:${p}`);
  for (const p of W.tabs) out.add(`${T.close}:${p}`);
  for (const m of X.editor.modes) out.add(`${T.mode}:${m.id}`);
  for (const p of X.panel.tabs) out.add(`${T.panel}:${p.id}`);
  out.add(`${T.panel}:`);
  for (const k of P.tasks) out.add(`${T.task}:${k.id}`);
  problemsOf(D, X, s).forEach((d, i) => { out.add(`${T.problem}:${i}`); if (d.fix) out.add(`${T.attach}:${d.fix.id}`); });
  if (W.file) out.add(T.save);
  for (const x of X.status) out.add(`${T.status}:${x.id}`);
  for (const x of X.run.targets) out.add(`${T.target}:${x.id}`);
  for (const d of doneOf(D, X, s)) out.add(`${T.ran}:${d.i}`);
  for (const p of C.changed) out.add(`${T.change}:${p}`);
  if (W.file && transformable(D, X, W.file) && !W.transformed?.[W.file]) out.add(`${T.transform}:${W.file}`);
  if (W.file && W.transformed?.[W.file]) {
    const bs = [at(D, X.bindings)].flat().map((/** @type {any} */ b) => b.id ?? b), on = W.binding ?? bs[0];
    for (const b of bs) if (b !== on) out.add(`${T.bind}:${b}`);
    for (const f of [at(D, X.fixtures)].flat()) out.add(`${T.fixture}:${f}`);
  }
  const P2 = workspaceProjectOf(D, X), a = argsOf(D, X, s);
  if (P2.consumer && a) {
    out.add(T.launch);
    if (restartable(W)) out.add(`${T.host}:restart`);
    if (W.host === 'running') out.add(`${T.host}:stop`);
    for (const i of a.op.inputs) { if (i.kind === 'number') out.add(`input:${fill(X.run.form, { input: i.name })}`); if (i.kind === 'target') for (const x of P2.consumer.targets) if (a.args[i.name] !== x.id) out.add(`${T.arg}:${i.name}:${x.id}`); }
    for (const l of launchesOf(D, X, s)) out.add(`${T.launched}:${l.i}`);
  }
  return out;
}

/** The target a key event presses, by the document's keys. @param {any} D @param {any} X @param {{ key: string, ctrlKey: boolean, metaKey?: boolean, shiftKey: boolean }} ev */
export function keyOf(D, X, ev) {
  const k = X.keys.find((/** @type {any} */ x) => x.chord.key.toLowerCase() === ev.key.toLowerCase() && !!x.chord.ctrl === (ev.ctrlKey || !!ev.metaKey) && !!x.chord.shift === ev.shiftKey);
  if (!k) return null;
  if (k.press === 'save') return X.targets.save;
  if (k.press === 'panel') return `${X.targets.panel}:`;
  const task = workspaceProjectOf(D, X).tasks.find((/** @type {any} */ t) => t.kind === k.press);
  return task ? `${X.targets.task}:${task.id}` : null;
}

/** What a press shows in the sidebar: its title, the pointer it is read at and its members. @param {any} D @param {any} X @param {any} s @param {string} t */
export function recordOf(D, X, s, t) {
  const T = X.targets, P = workspaceProjectOf(D, X), { kind, key } = split(t), doc = fill(X.record.project, { id: P.id }), C = copyOf(D, X, s);
  if (kind === T.ran) {
    const d = doneOf(D, X, s)[Number(key)];
    if (!d) return null;
    const env = { command: d.task.command, runs: d.task.runs, folder: P.worktree.folder, environment: Object.fromEntries(P.toolchain.map((/** @type {any} */ x) => [x.id, x.version])), lock: P.dependencies.lock.digest, revision: d.rev };
    if (!d.run) return { kind: 'ran', title: d.task.command, pointer: `${doc} /tasks/${P.tasks.indexOf(d.task)}`, members: { ...env, recorded: false } };
    return { kind: 'ran', title: d.task.command, pointer: `${doc} /runs/${P.runs.indexOf(d.run)}`, members: { ...env, attached: d.run.with, on: (d.run.on ?? []).map((/** @type {any} */ o) => ({ path: o.path, digest: o.digest })), exit: d.run.exit, diagnostics: d.run.diagnostics, emitted: d.run.emitted, from: d.run.from } };
  }
  if (kind === T.problem) {
    const d = problemsOf(D, X, s)[Number(key)];
    if (!d) return null;
    const run = doneOf(D, X, s)[d.ran].run;
    return { kind: 'problem', title: `${d.code} ${d.file}:${d.line}`, pointer: `${doc} /runs/${P.runs.indexOf(run)}/diagnostics/${d.i}`, members: { code: d.code, severity: d.severity, says: d.says, file: d.file, line: d.line, reported: d.reported, ...(d.fix ? { fix: { path: d.fix.path, named: d.fix.named, digest: d.fix.digest, text: JSON.parse(d.fix.text) } } : {}) } };
  }
  if (kind === T.attach) {
    const e = P.environment.find((/** @type {any} */ x) => x.id === key);
    return e ? { kind: 'attach', title: e.path, pointer: `${doc} /environment/${P.environment.indexOf(e)}`, members: { path: e.path, named: e.named, digest: e.digest, text: JSON.parse(e.text), from: e.from } } : null;
  }
  if (kind === T.launched) {
    const l = launchesOf(D, X, s)[Number(key)], Cn = P.consumer;
    if (!l) return null;
    const build = P.runs.find((/** @type {any} */ r) => r.id === l.build), entry = build?.emitted.find((/** @type {any} */ e) => e.path === Cn.entry);
    return { kind: 'launched', title: `${l.op}(${Object.values(l.args).map((v) => JSON.stringify(v)).join(', ')})`, pointer: l.launch ? `${doc} /launches/${P.launches.indexOf(l.launch)}` : `${doc} /consumer`, members: { op: l.op, args: l.args, artifact: { path: Cn.entry, digest: entry?.digest, build: l.build }, page: Cn.id, host: Cn.host, ...(l.launch ? { observed: l.launch.observed, from: l.launch.from } : { observed: null }) } };
  }
  if (kind === T.status) {
    const by = /** @type {Record<string, () => any>} */ ({
      copy: () => ({ pointer: `${doc} /worktree`, members: { kind: C.kind, ...(C.made ? { folder: P.worktree.folder, commands: P.worktree.commands, from: P.worktree.from } : { provider: P.repository.provider, capability: P.repository.capability, taken: P.repository.taken, by: P.repository.by }) } }),
      branch: () => ({ pointer: `${doc} /repository/ref`, members: { ref: P.repository.ref, commit: P.repository.commit, pinned: C.made } }),
      commit: () => ({ pointer: `${doc} /repository/commit`, members: { commit: P.repository.commit, message: P.repository.message, author: P.repository.author, committed: P.repository.committed } }),
      changes: () => ({ pointer: `${doc} /repository/files`, members: { unsaved: C.unsaved, changed: C.changed, untracked: C.untracked, revision: C.rev } }),
      location: () => ({ pointer: `${doc} /toolchain`, members: { location: C.made ? P.worktree.location : null, toolchain: P.toolchain } }),
      artifact: () => { const A = artifactOf(D, X, s); return { pointer: A.done ? `${doc} /runs/${P.runs.indexOf(A.done.run)}/emitted` : `${doc} /runs`, members: { held: A.why, ...(A.done ? { run: A.done.run.id, exit: A.done.run.exit, revision: A.done.rev, emitted: A.done.run.emitted } : {}) } }; },
      target: () => ({ pointer: `${doc}`, members: { target: workspaceStateOf(X, s)?.target ?? X.run.first } }),
    });
    const r = by[key]?.();
    return r ? { kind: 'status', title: key, ...r } : null;
  }
  return null;
}

/**
 * The workspace held to its contract over the project, with no browser: every kept file is a tracked file, read whole; every task's runs
 * name tasks and environment files the project holds; a task can run with nothing attached; every diagnostic and every environment file
 * names a tracked file and a line it has; every run of the artifact's task says what it emitted; the panel is one the look declares; and
 * every role is the design's.
 * @param {any} D @param {any} X @param {{ panels: string[], roles: Record<string, string> }} o
 * @returns {string[]}
 */
export function workspaceFindings(D, X, o) {
  const P = workspaceProjectOf(D, X), found = [], files = new Set(P.repository.files);
  for (const k of P.repository.kept) { if (!files.has(k.path)) found.push(`kept ${k.path} is no tracked file`); if (typeof k.text !== 'string') found.push(`kept ${k.path} has no text`); }
  const lines = (/** @type {string} */ p) => (committed(P, p) ?? '').split('\n').length;
  const envs = new Set(P.environment.map((/** @type {any} */ e) => e.id));
  for (const r of P.runs) {
    if (!P.tasks.some((/** @type {any} */ t) => t.id === r.task)) found.push(`run ${r.id}: no task ${r.task}`);
    for (const e of r.with) if (!envs.has(e)) found.push(`run ${r.id}: no environment file ${e}`);
    for (const d of r.diagnostics) if (!files.has(d.file) || d.line > lines(d.file)) found.push(`run ${r.id}: ${d.code} names ${d.file}:${d.line}, which the repository doesn't have`);
    if (P.tasks.find((/** @type {any} */ t) => t.id === r.task)?.kind === X.tasks.artifact.task && r.exit === X.tasks.artifact.exit && !r.emitted.length) found.push(`run ${r.id}: holds and emits nothing`);
  }
  for (const r of P.runs) for (const o of r.on ?? []) if (!files.has(o.path) || typeof o.text !== 'string') found.push(`run ${r.id}: recorded on ${o.path}, which isn't a tracked file read whole`);
  for (const t of P.tasks) { if (!runFor(P, t.id, [])) found.push(`task ${t.id}: no run with nothing attached`); if (!X.tasks.kinds.some((/** @type {any} */ k) => k.id === t.kind)) found.push(`task ${t.id}: its kind ${t.kind} is none the document draws`); }
  for (const e of P.environment) if (!files.has(e.named.file) || e.named.line > lines(e.named.file) || !String(committed(P, e.named.file)).split('\n')[e.named.line - 1].includes(e.named.as)) found.push(`environment ${e.id}: ${e.named.file}:${e.named.line} doesn't name ${e.named.as}`);
  // A library's launches: each calls an operation its consumer has, with every input it takes, on a build that holds and emitted the
  // consumer's entry; each target it names is the consumer's.
  if (P.consumer) for (const l of P.launches ?? []) {
    const op = P.consumer.operations.find((/** @type {any} */ x) => x.id === l.op), b = P.runs.find((/** @type {any} */ r) => r.id === l.build);
    if (!op) { found.push(`launch ${l.id}: no operation ${l.op}`); continue; }
    for (const i of op.inputs) if (!(i.name in l.args)) found.push(`launch ${l.id}: no ${i.name}`);
    if (!b || b.exit !== X.tasks.artifact.exit || !b.emitted.some((/** @type {any} */ e) => e.path === P.consumer.entry && e.kept)) found.push(`launch ${l.id}: ${l.build} isn't a build that held and kept ${P.consumer.entry}`);
    if (l.args.target && !P.consumer.targets.some((/** @type {any} */ x) => x.id === l.args.target)) found.push(`launch ${l.id}: ${l.args.target} is no target of the page`);
  }
  if (!o.panels.includes(X.panel.id)) found.push(`the panel ${X.panel.id} is none the look declares`);
  if (!X.panel.tabs.some((/** @type {any} */ p) => p.id === X.panel.first)) found.push(`the panel opens on ${X.panel.first}, none of its tabs`);
  if (!X.editor.modes.some((/** @type {any} */ m) => m.id === X.editor.first)) found.push(`the editor opens on ${X.editor.first}, none of its modes`);
  if (!X.run.targets.some((/** @type {any} */ m) => m.id === X.run.first)) found.push(`Run starts on ${X.run.first}, none of its targets`);
  const roles = [X.copies.remote.glyph, X.copies.worktree.glyph, X.editor.diff.glyph, ...X.status.map((/** @type {any} */ x) => x.glyph), ...X.editor.modes.map((/** @type {any} */ x) => x.glyph), ...X.panel.tabs.map((/** @type {any} */ x) => x.glyph), ...X.tasks.kinds.map((/** @type {any} */ x) => x.glyph), ...X.run.targets.map((/** @type {any} */ x) => x.glyph)];
  for (const r of roles) if (!(r in o.roles)) found.push(`the role ${r} is none of data/glyphs.json`);
  const names = Object.values(X.targets);
  if (new Set(names).size !== names.length) found.push('two of the workspace\'s press targets share a name');
  for (const id of ['status', 'modes', 'tabs']) { const ids = (id === 'status' ? X.status : id === 'modes' ? X.editor.modes : X.panel.tabs).map((/** @type {any} */ x) => x.id); if (new Set(ids).size !== ids.length) found.push(`two ${id} share an id`); }
  return found;
}
