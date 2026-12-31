// @ts-check
// A project's versions (frontend/data/interface/hold-project-versions.v1.feature). agent/js/hold-project-versions.sej.json decides whether a
// version is kept, which files are sent, what is tried again and what opens. Here is only what it asks for, what this device remembers of the
// last version, and how a version is said in the workspace. Every word is data/ide.json's.
import { fill } from '../../sej/js/model.js';
import { sha256 } from '../../sej/js/declaration.js';
import { hostAdmissionOf, started } from '../../workbench/js/runs.js';
import { icon } from '../../workbench/js/lens.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { W } from './data.js';
import { addressOf } from './frontend.js';
import { usesOf } from './contract-uses.js';

const words = W.frontendIde.projects.versions, codeOf = (/** @type {any} */ err) => String(err?.message ?? err);
const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** How long the engineer pauses before a version is kept, in milliseconds. */
const PAUSE = 15000;
/** A million characters is what one save sends at a time. */
const PART = 1000000;

/** What is on the screen of each project's versions. @type {Map<string, { busy: string, why: string, list: any[] | null, says: string, undo: string | null, lost: boolean }>} */
const screens = new Map();
const screen = (/** @type {string} */ id) => screens.get(id) ?? { busy: '', why: '', list: null, says: '', undo: null, lost: false };
const idOf = (/** @type {any} */ D) => D.savesTo ?? D.project.id;
/** The last version this device knows of a project. @param {string} id @returns {{ version: string | null, number: number | null, files: { path: string, digest: string }[] }} */
function lastOf(id) {
  try { return JSON.parse(localStorage.getItem(`sfx.project.${id}.version`) ?? 'null') ?? { version: null, number: null, files: [] }; } catch { return { version: null, number: null, files: [] }; }
}

const btn = (/** @type {string} */ t, /** @type {string} */ glyph, /** @type {string} */ label, about = '', off = false) =>
  `<button type="button" class="tb" data-t="versions:${esc(t)}" title="${esc(about || label)}"${off ? ' disabled' : ''}>${icon(glyph)}<span>${esc(label)}</span></button>`;
const time = (/** @type {string} */ at) => new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
// @capability:hold-project-versions.v1 @scenario:keep-version @scenario:nothing-changed @scenario:version-not-kept @scenario:list-versions
/** The version the open project stands at, in the workspace's bar. Pressed, it shows the project's versions. @param {any} D */
export function versionTools(D) {
  if (!D.takes || !D.snapshot) return '';
  const v = screen(idOf(D)), { number } = lastOf(idOf(D));
  if (v.busy) return `<span class="se-saving" role="status">${esc(v.busy)}</span>`;
  return btn(v.list ? 'hide' : 'show', 'history', v.lost ? words.notKept : number ? fill(words.at, { n: number }) : words.all, words.about);
}
// @capability:hold-project-versions.v1 @scenario:list-versions @scenario:versions-unread @scenario:open-version @scenario:keep-first
//   @scenario:version-not-kept @scenario:version-not-opened
/** The versions, or what the last press on one came to, under the bar. @param {any} D */
export function versionNote(D) {
  if (!D.takes || !D.snapshot) return '';
  const v = screen(idOf(D));
  const said = v.says || v.why ? `<p class="fk-psaid${v.why ? ' is-error' : ''}" role="${v.why ? 'alert' : 'status'}"><span>${esc(v.why || v.says)}</span>${v.undo && !v.busy ? btn('open:' + v.undo, 'undo', words.undo) : ''}${v.lost && !v.busy ? btn('keep', 'refresh', words.keepNow) : ''}</p>` : '';
  if (!v.list) return said;
  const rows = v.list.map((r) => `<li class="fk-psaid"><span>${esc(r.number ? fill(words.at, { n: r.number }) : words.beside)} · ${esc(time(r.at))}${r.stands ? ` · ${esc(words.stands)}` : ''}</span>${r.stands ? '' : btn('open:' + r.version, 'folder', words.open, words.openAbout, !!v.busy)}</li>`).join('');
  return `${said}<section aria-label="${esc(words.all)}" style="max-height:30vh;overflow:auto">${rows ? `<ul style="list-style:none;margin:0;padding:0">${rows}</ul>` : `<p class="fk-psaid" role="status">${esc(words.none)}</p>`}</section>`;
}

/** @param {any} on the page: what is on its screen (`now`), and what it reads, runs, saves, opens and draws with */
export function projectVersions(on) {
  /** What each finished run answered. It never changes. @type {Map<string, any>} */
  const read = new Map();
  /** Each file's digest, worked out again only when its text changes. @type {Map<string, { text: string, digest: string }>} */
  const digests = new Map();
  /** @type {Map<string, any>} */ const waits = new Map();
  /** The versions on their way, each with whether something was saved meanwhile. @type {Map<string, { again: boolean }>} */
  const going = new Map();
  const opened = (/** @type {string} */ id) => { const page = on.now(), D = page?.D.resolution; return D?.takes && D.snapshot && idOf(D) === id ? D : null; };
  const show = (/** @type {string} */ id, /** @type {any} */ now) => { screens.set(id, { ...screen(id), ...now }); on.draw(); };
  /** The project's files as they are saved, in the order of their paths. @param {string} id @param {Record<string, string>} texts */
  function filesOf(id, texts) {
    let size = 0;
    return Object.keys(texts).sort().map((path) => {
      const key = id + '/' + path, text = texts[path], was = digests.get(key), digest = was?.text === text ? was.digest : 'sha256:' + String(sha256(text)).replace(/^sha256:/, '');
      digests.set(key, { text, digest });
      size += text.length;
      return { path, digest, part: Math.floor((size - text.length) / PART) };
    });
  }

  // @capability:hold-project-versions.v1 @scenario:keep-version @scenario:list-versions @scenario:versions-unread
  /** What the newest keeps of one project answered, newest first. Reading admits no run. @param {string} project @param {number} most */
  async function answers(project, most) {
    const { runs } = await on.fetched('/workspace/retained-runs?capabilityId=keep-project-version&limit=100'), said = [];
    for (let at = 0; at < runs.length && said.length < most; at += 6) {
      said.push(...(await Promise.all(runs.slice(at, at + 6).filter((/** @type {any} */ r) => r.state === 'completed').map(async (/** @type {any} */ r) => {
        if (!read.has(r.runId)) read.set(r.runId, await on.holder.answer('keep-project-version-result.v1', (await on.fetched('/workspace/retained-runs/' + r.runId)).output));
        const { project: of, status, version, stands } = read.get(r.runId) ?? {};
        return of === project ? [{ run: r.runId, at: r.admittedAt, status, version, stands: stands && { version: stands.version, generation: stands.generation } }] : [];
      }))).flat());
    }
    return said.slice(0, most);
  }

  // @capability:hold-project-versions.v1 @scenario:keep-version @scenario:nothing-changed @scenario:try-again @scenario:version-not-kept
  //   @scenario:list-versions @scenario:open-version @scenario:keep-first @scenario:version-not-opened
  /** One press on a project's versions, or one try at keeping one. @param {'keep' | 'list' | 'open'} asks @param {string} id @param {any} with_ */
  async function ask(asks, id, { texts, version = null, expected = null, lacks = [], moved = false }) {
    const files = filesOf(id, texts), last = lastOf(id), ns = W.commands.namespace;
    const gives = (/** @type {(step: any) => any} */ answer) => async (/** @type {any} */ step) => { try { return { code: null, ...await answer(step) }; } catch (err) { return { code: err instanceof TypeError ? 'API_UNREACHABLE' : codeOf(err) }; } };
    const ran = async (/** @type {string} */ contract, /** @type {any} */ admission) => {
      const { output = null, code = null } = await started(on.call, on.stream, admission);
      if (!output) throw Error(code ?? 'NOT_CONFIRMED');
      return on.holder.answer(contract, output);
    };
    /** The texts of the version being opened. @type {Record<string, string>} */ let theirs = {};
    const { holdProjectVersions } = await openSej('agent/js/hold-project-versions.sej.json');
    const ended = await holdProjectVersions(asks, id, files, last.files, expected, version, lacks, moved, {
      'ide-js': gives(async (step) => { const { ok, says } = await on.holder.request(step.asked); return { says: ok ? null : says }; }),
      'run-reads': gives(async (step) => ({ answers: await answers(step.project, asks === 'list' ? 12 : 1) })),
      'keep-project-version': gives(async (step) => {
        const send = new Set(step.sends), uses = await usesOf(id, texts).catch(() => null), request = { ...step.request, ...(uses ? { uses } : {}), files: step.request.files.map((/** @type {any} */ f) => ({ ...f, text: send.has(f.path) ? texts[f.path] : null })) };
        const o = await ran('keep-project-version-result.v1', hostAdmissionOf('keep-project-version', ns, request));
        return { code: o.code, status: o.status, version: o.version, missing: o.missing, stands: o.stands && { version: o.stands.version, generation: o.stands.generation } };
      }),
      'open-project-version': gives(async (step) => {
        const o = await ran('open-project-version-result.v1', hostAdmissionOf('open-project-version', ns, step.request));
        theirs = Object.fromEntries(o.files.map((/** @type {any} */ f) => [f.path, f.text]));
        return { code: o.status === 'OPENED' ? null : o.code ?? o.status, status: o.status, files: o.files.map((/** @type {any} */ f) => ({ path: f.path, digest: f.digest })) };
      }),
      // The project's own save machine writes them: read back, and on this device until they are.
      'send-agent-message': gives(async (step) => {
        if (!opened(id)) throw Error('PROJECT_CHANGED');
        const before = on.unkept.of(id);
        on.unkept.set(id, { ...before, ...Object.fromEntries([...step.files.map((/** @type {string} */ f) => [f, theirs[f]]), ...step.drops.map((/** @type {string} */ f) => [f, null])]) });
        await on.keepWritten(id);
        const why = /\((\w+)\)/.exec(on.keepingOf(id).why)?.[1];
        if (Object.keys(on.unkept.of(id)).length) { on.unkept.set(id, before); throw Error(why ?? 'NOT_KEPT'); }
        return { kept: 'YES' };
      }),
    });
    void on.holder.outcome(ended);
    if (ended.status === 'KEPT') try { localStorage.setItem(`sfx.project.${id}.version`, JSON.stringify({ version: ended.expected, number: ended.number, files: files.map(({ path, digest }) => ({ path, digest })) })); } catch { /* the next keep reads where the project stands */ }
    return ended;
  }

  // @capability:hold-project-versions.v1 @scenario:keep-version @scenario:try-again @scenario:version-not-kept
  /** The open project kept as a version, tried again with what was missing. One at a time: what is saved meanwhile is in the next. @param {string} id @returns {Promise<any>} */
  async function keep(id) {
    clearTimeout(waits.get(id));
    const D = opened(id);
    if (!D) return null;
    if (going.has(id)) { /** @type {any} */ (going.get(id)).again = true; return null; }
    const mine = { again: false }, texts = { ...D.snapshot.files };
    going.set(id, mine);
    show(id, { busy: words.keeping, why: '', lost: false });
    /** @type {any} */ let ended, next = { expected: lastOf(id).version };
    try {
      do { ended = await ask('keep', id, { texts, ...next }); next = { expected: ended.expected, lacks: ended.lacks, moved: ended.moved }; } while (ended.status === 'AGAIN');
    } catch (err) { ended = { status: 'NOT_KEPT', code: codeOf(err) }; }
    going.delete(id);
    // The versions on the screen are read again with this one among them.
    show(id, { busy: '', lost: ended.status === 'NOT_KEPT', why: ended.status === 'NOT_KEPT' ? fill(words.failed, { code: ended.code }) : '' });
    if (ended.status === 'KEPT' && screen(id).list) void list(id);
    if (mine.again) saved(id);
    return ended;
  }
  // @capability:hold-project-versions.v1 @scenario:keep-version
  /** Every save of a project is confirmed. Its version is kept once the engineer pauses: what they write meanwhile is saved first, and says so here
   * again. @param {string} id */
  function saved(id) {
    clearTimeout(waits.get(id));
    waits.set(id, setTimeout(() => { if (!Object.keys(on.unkept.of(id)).length) void keep(id); }, PAUSE));
  }
  // @capability:hold-project-versions.v1 @scenario:list-versions @scenario:versions-unread
  /** @param {string} id */
  async function list(id) {
    const D = opened(id);
    if (!D) return;
    const ended = await ask('list', id, { texts: D.snapshot.files }).catch((err) => ({ status: 'UNREAD', code: codeOf(err), versions: [] }));
    show(id, ended.status === 'LISTED' ? { list: ended.versions, busy: '' } : { list: null, busy: '', why: fill(words.unread, { code: ended.code }) });
  }
  // @capability:hold-project-versions.v1 @scenario:open-version @scenario:keep-first @scenario:version-not-opened
  /** @param {string} id @param {string} version */
  async function open(id, version) {
    const from = screen(id).list?.find((r) => r.version === version), name = from?.number ? fill(words.at, { n: from.number }) : words.one;
    const go = () => ask('open', id, { texts: opened(id)?.snapshot.files ?? {}, version });
    show(id, { busy: fill(words.opening, { name }), why: '', says: '', undo: null });
    /** @type {any} */ let ended;
    try {
      ended = await go();
      if (ended.status === 'KEEP_FIRST') {
        const kept = await keep(id);
        show(id, { busy: fill(words.opening, { name }) });
        ended = kept && ['KEPT', 'SAME'].includes(kept.status) ? await go() : { status: 'NOT_OPENED', code: kept?.code ?? 'NOT_KEPT' };
      }
    } catch (err) { ended = { status: 'NOT_OPENED', code: codeOf(err) }; }
    const back = ended.status === 'OPENED';
    show(id, { busy: '', list: null, says: back ? fill(ended.changed ? words.opened : words.asItIs, { name, n: ended.changed }) : '', why: back ? '' : fill(words.notOpened, { name, code: ended.code }), undo: back && ended.changed ? lastOf(id).version : null });
    // The workspace is set out again from the files it now holds.
    if (back && ended.changed && opened(id)) void on.open(addressOf({ screen: 'ide', ide: { project: id }, conversation: on.now().S.conversation }));
  }

  /** One press on the versions of the open project. @param {string} t */
  function press(t) {
    const D = on.now()?.D.resolution, id = D?.snapshot ? idOf(D) : null;
    if (!id || screen(id).busy) return;
    if (t === 'keep') void keep(id);
    else if (t === 'hide') show(id, { list: null, says: '', undo: null });
    else if (t === 'show') { show(id, { busy: words.reading, why: '', says: '', undo: null }); void list(id); }
    else if (t.startsWith('open:')) void open(id, t.slice(5));
  }
  return { press, saved };
}
