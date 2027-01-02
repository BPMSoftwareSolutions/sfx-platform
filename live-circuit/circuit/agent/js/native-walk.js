// @ts-check
/**
 * The agent's walkthrough of Project code, and its recording. A walkthrough is data
 * (frontend/contracts/resolution-native-walk.schema.json): each step names the hooks a
 * person presses and what they type, and the fact the screen must show once it lands. The agent presses those same hooks, never another
 * path: its step is natPress and natType, so what it does is what an engineer does. A step that shows something else than it expected stops
 * the walkthrough before anything is saved. The engineer chooses how much the agent does, approves what it may press, pauses, steps,
 * takes over, cancels and resumes; every step completed is kept with who made it.
 *
 * A recording (frontend/contracts/resolution-native-recording.schema.json) is asked for apart: nothing is captured until the engineer starts
 * it, what is classified is masked before the first frame, and each step of the walkthrough is a chapter at its time. Playing it back runs
 * nothing. This module keeps both as state and captures, presses and uploads nothing itself: the agent, the page walker, the recorder and the
 * video writer are the providers their needs name (data/resolution/needs.json), and a project holds neither until they are served.
 *
 *   walkStart() · walkPress(D, s, id, api) · walkType(D, s, f, text) · walkField(D, s, f) · walkData(D, s) · walkDocs(D, s, api) · walkFrames(D, s, id, press, type)
 *
 * Nothing here compares what a step expected with what the screen showed: every such decision is walk-page.v1's, run as SEJ on the
 * frontend kernel and handed in as api.walkPage (js/native.js HOOKS). The page presses, types and reads the screen back; the circuit says
 * what the step did.
 */
import { sha256, canonical } from '../../sej/js/declaration.js';
import { fill } from '../../sej/js/model.js';

export const walkStart = () => ({ walk: /** @type {any} */ (null), rec: /** @type {any} */ (null) });
const tally = (/** @type {string} */ what, /** @type {any} */ id, /** @type {number[]} */ ...c) => `nat|${what}|${id}|${c.join(':')}`;
/** @param {any} D @returns {any[]} */
const walkSteps = (D) => D.native.walk.steps;
const factAt = (/** @type {any} */ o, /** @type {string} */ path) => path.split('.').reduce((v, k) => v?.[k], o);
/** The step a walkthrough is at, or null once every one is made. @param {any} D @param {any} w */
export const nextOf = (D, w) => walkSteps(D).find((/** @type {any} */ x) => !w.done.some((/** @type {any} */ y) => y.id === x.id)) ?? null;
/** What the screen shows for a step's fact. @param {any} D @param {any} s @param {any} step @param {any} data */
const observed = (D, s, step, data) => String(factAt(data(D, s), step.expects.fact) ?? '');
/** What a step's reading says stops it where it stands: the control that reads back something else, and a hook the screen isn't showing. */
const STOPS = ['HELD', 'NOT_SHOWN'];
/** One of a step's actions as walk-page-request.v1 takes it: a hook pressed, a field typed into, or a control read back before the press that saves. @param {any} a */
const actionOf = (a) => (a.keeps ? { at: 'KEEP', hook: `nat:${a.press}`, fact: a.keeps.fact, value: a.keeps.value, field: a.keeps.field, window: a.keeps.window }
  : a.type ? { at: 'TYPE', hook: a.type, text: a.lands ?? a.text } : { at: 'PRESS', hook: `nat:${a.press}` });
/** The hooks the walkthrough shows: every one its own steps name, which is the list the engineer approved the agent against. @param {any} D */
const offersOf = (D) => [...new Set(walkSteps(D).flatMap((/** @type {any} */ x) => x.does.map((/** @type {any} */ a) => (a.type ? a.type : `nat:${a.press}`))))];
/** What the page walker reads of one step: the step as it was handed over, beside what the screen showed for each fact read.
 * @param {any} D @param {any} step @param {any[]} shows @param {any} api @param {boolean} stopped */
const reading = (D, step, shows, api, stopped = false) =>
  api.walkPage(D.native.walk.id, step.id, step.does.map(actionOf), step.expects, offersOf(D), shows, stopped);
/** The time a chapter starts at: the steps before it, each as long as it plays. @param {any} D @param {number} i */
export const atOf = (D, i) => walkSteps(D).slice(0, i).reduce((/** @type {number} */ n, /** @type {any} */ x) => n + x.seconds, 0);
export const clock = (/** @type {number} */ n) => `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}`;

// @capability:direct-walkthrough.v1 @scenario:watch-step @scenario:block-save @capability:walk-page.v1 @scenario:watch-step @scenario:read-before-saving @scenario:block-save
/**
 * One step made by the agent: its presses and its typing through the workspace's own hooks, the screen read back for each control the step
 * keeps and for its own fact, and the page walker's reading of what that did (walk-page.v1). Before a press that saves, the walker is asked
 * whether it may be made; where it says the control read back something else, the press is never made and the step stops there.
 * @param {any} D @param {any} s @param {any} step @param {any} api
 */
function made(D, s, step, api) {
  const shows = /** @type {any[]} */ ([]);
  let y = s;
  for (const a of step.does) {
    if (a.type) { const was = api.natField(D, y, a.type); y = api.natType(D, y, a.type, a.after == null ? (a.lands ?? a.text) : was.replace(a.after, a.after + a.text)); continue; }
    if (a.keeps) {
      shows.push({ fact: a.keeps.fact, value: observed(D, y, { expects: a.keeps }, api.natData) });
      const before = reading(D, step, shows, api);
      if (STOPS.includes(before.status)) return { s: y, read: before };
    }
    y = api.natPress(D, y, a.press);
  }
  shows.push({ fact: step.expects.fact, value: observed(D, y, step, api.natData) });
  return { s: y, read: reading(D, step, shows, api) };
}
/** The states a step passes through as it is made, one for each press and each letter typed, the last the state it ends in. @param {any} D @param {any} s @param {any} step @param {any} api */
function shown(D, s, step, api) {
  const out = /** @type {any[]} */ ([]), shows = /** @type {any[]} */ ([]);
  let y = s;
  for (const a of step.does) {
    if (a.type) {
      const was = api.natField(D, y, a.type), text = a.lands ?? a.text;
      for (let i = 1; i <= text.length; i++) { const now = a.after == null ? text.slice(0, i) : was.replace(a.after, a.after + text.slice(0, i)); out.push({ ms: D.native.walk.type, s: api.natType(D, y, a.type, now), at: a.type }); }
      y = out.at(-1).s;
      continue;
    }
    if (a.keeps) {
      shows.push({ fact: a.keeps.fact, value: observed(D, y, { expects: a.keeps }, api.natData) });
      if (STOPS.includes(reading(D, step, shows, api).status)) break;
    }
    y = api.natPress(D, y, a.press);
    out.push({ ms: D.native.walk.press, s: y, at: `nat:${a.press}` });
  }
  return out;
}

/** The state after the agent makes its next step, kept with what it expected and saw. @param {any} D @param {any} s @param {any} api @param {string} status */
function advance(D, s, api, status) {
  const w = s.nat.walk, step = nextOf(D, w);
  if (!step) return s;
  const x = made(D, s, step, api), S = D.native.walk.status, r = x.read;
  if (STOPS.includes(r.status)) return { ...x.s, nat: { ...x.s.nat, walk: { ...w, status: S.blocked, held: { step: r.step, field: r.field, window: r.window, expected: r.expected, observed: r.observed } }, tool: D.native.walk.window }, runs: [...x.s.runs, tally('held', step.id, 1, 0, 0, 0, 0, 0)] };
  const done = [...w.done, { id: step.id, by: D.native.walk.by.agent, expected: r.expected, observed: r.observed, holds: r.holds }];
  return { ...x.s, nat: { ...x.s.nat, walk: { ...w, done, held: null, status: done.length === walkSteps(D).length ? S.completed : status }, tool: D.native.walk.window }, runs: [...x.s.runs, tally('step', `${w.no}|${step.id}`, 1, 0, 0, 1, 0, 1)] };
}
// @capability:direct-walkthrough.v1 @scenario:teach-step @scenario:take-over
/** A press of the engineer's while the walkthrough is theirs (taught, or taken over): the step it finishes is kept as theirs. @param {any} D @param {any} s the state after the press @param {any} api */
export function noticed(D, s, api) {
  const w = s.nat.walk, W = D.native.walk, step = w ? nextOf(D, w) : null;
  if (!step || ![W.status.taken, W.status.teaching].includes(w.status)) return s;
  const kept = step.does.findLast((/** @type {any} */ a) => a.press);
  const shows = [...step.does.filter((/** @type {any} */ a) => a.keeps).map((/** @type {any} */ a) => ({ fact: a.keeps.fact, value: observed(D, s, { expects: a.keeps }, api.natData) })),
    { fact: step.expects.fact, value: observed(D, s, step, api.natData) }];
  const r = reading(D, step, shows, api);
  if (!r.holds || (kept && !s.nat.lastPress?.startsWith(kept.press))) return s;
  const done = [...w.done, { id: step.id, by: W.by.engineer, expected: r.expected, observed: r.observed, holds: true }];
  return { ...s, nat: { ...s.nat, walk: { ...w, done, held: null, status: done.length === walkSteps(D).length ? W.status.completed : w.status }, tool: W.window }, runs: [...s.runs, tally('step', `${w.no}|${step.id}`, 1, 0, 0, 1, 0, 1)] };
}

/** @param {any} D @param {any} s @param {string} id @param {any} api what js/native.js hands over */
export function walkPress(D, s, id, api) {
  // A project has no walkthrough until the agent that guides one answers it.
  if (!D.native.walk || !/^(walk-|watch$|rec$|rec-)/.test(id.split(':')[0])) return null;
  const n = s.nat, W = D.native.walk, R = D.native.recording, S = W.status, w = n.walk, r = n.rec, [cmd, ...rest] = id.split(':'), arg = rest.join(':');
  // Stopped in the middle of a step, the step is taken back whole: no half-typed line or field is left behind.
  if (w?.now && ['walk-pause', 'walk-take', 'walk-cancel'].includes(cmd)) { const { now, back, ...at } = w; return { ...walkPress(D, { ...s, nat: { ...back, walk: at } }, id, { ...api, set: (/** @type {any} */ x, /** @type {string[]} */ ...keys) => ({ ...s, quiet: false, focus: null, nat: { ...back, walk: at, ...x }, runs: [...s.runs, ...keys] }) }) }; }
  const walk = (/** @type {any} */ x, /** @type {any} */ more = {}, /** @type {string[]} */ ...keys) => api.set({ walk: { ...w, ...x }, tool: W.window, ...more }, ...keys);
  const rec = (/** @type {any} */ x, /** @type {any} */ more = {}, /** @type {string[]} */ ...keys) => api.set({ rec: { ...r, ...x }, tool: R.window, ...more }, ...keys);
  const all = (/** @type {any} */ y) => { let x = y; while (x.nat.walk.status === S.running) x = advance(D, x, api, S.running); return x; };
  switch (cmd) {
    // @capability:direct-walkthrough.v1 @scenario:choose-guidance
    case 'watch': return w ? api.set({ tool: W.window }) : api.set({ walk: { no: 1, mode: null, status: S.choosing, approved: false, done: [], held: null, log: [] }, tool: W.window });
    // @capability:direct-walkthrough.v1 @scenario:choose-guidance
    case 'walk-mode': { const m = W.modes.find((/** @type {any} */ x) => x.id === arg); return walk({ mode: arg, status: w.approved && w.status !== S.cancelled ? (m.teaches ? S.teaching : S.paused) : w.status }); }
    // @capability:direct-walkthrough.v1 @scenario:approve-scope
    case 'walk-scope': return api.set({ focus: n.focus === 'scope' ? null : 'scope' });
    // @capability:direct-walkthrough.v1 @scenario:approve-scope @scenario:teach-step
    case 'walk-approve': { const m = W.modes.find((/** @type {any} */ x) => x.id === w.mode); return walk({ approved: true, status: m.teaches ? S.teaching : S.paused }, {}, tally('scope', w.no, 0, 0, W.scope.allows.length + W.scope.never.length, 0, 0, 0)); }
    // @capability:direct-walkthrough.v1 @scenario:watch-step
    case 'walk-step': return advance(D, s, api, S.paused);
    // @capability:direct-walkthrough.v1 @scenario:pause-walkthrough @scenario:block-save
    case 'walk-play': return all({ ...s, nat: { ...n, walk: { ...w, status: S.running } } });
    // @capability:direct-walkthrough.v1 @scenario:pause-walkthrough
    case 'walk-pause': return walk({ status: S.paused });
    // What differed is put right in the window that holds its field, which comes to the front as the engineer takes over.
    // @capability:direct-walkthrough.v1 @scenario:take-over
    case 'walk-take': return walk({ status: S.taken }, w.held ? { tool: w.held.window } : {});
    // @capability:direct-walkthrough.v1 @scenario:hand-back
    case 'walk-back': return walk({ status: S.paused, held: null });
    // @capability:direct-walkthrough.v1 @scenario:cancel-walkthrough
    case 'walk-cancel': return walk({ status: S.cancelled, held: null, log: [...w.log, { at: w.done.length, says: S.cancelled }] });
    // @capability:direct-walkthrough.v1 @scenario:resume-walkthrough
    case 'walk-resume': return walk({ status: W.modes.find((/** @type {any} */ x) => x.id === w.mode)?.teaches ? S.teaching : S.paused, log: [...w.log, { at: w.done.length, says: S.running }] }, {}, tally('resume', w.log.length, 0, 0, 0, 0, 0, w.done.length));
    case 'walk-at': return api.set({ focus: n.focus === `step:${arg}` ? null : `step:${arg}` });
    // ---- the recording
    // @capability:record-walkthrough.v1 @scenario:choose-capture
    case 'rec': return r ? api.set({ tool: R.window }) : api.set({ rec: { source: null, asked: 0, allowed: false, status: R.status.idle, masks: R.fields.filter((/** @type {any} */ x) => x.masked).map((/** @type {any} */ x) => x.id), chapters: [], breaks: [], captions: true, narration: false, caption: null, at: null, replays: 0, exported: null }, tool: R.window });
    // @capability:record-walkthrough.v1 @scenario:choose-capture
    case 'rec-source': return rec({ source: arg });
    // @capability:record-walkthrough.v1 @scenario:recover-denied
    // The browser's own answer, which this design gives by denying the first request. What it means for the recording is the recorder's to say.
    case 'rec-ask': { const no = r.asked + 1, allowed = no > R.denies; return rec({ asked: no, allowed, status: allowed ? R.status.ready : R.status.denied }); }
    // @capability:record-walkthrough.v1 @scenario:preview-masking
    case 'rec-mask': { const f = R.fields.find((/** @type {any} */ x) => x.id === arg); return f.locked ? rec({}, { focus: `mask:${arg}` }) : rec({ masks: r.masks.includes(arg) ? r.masks.filter((/** @type {string} */ x) => x !== arg) : [...r.masks, arg] }); }
    // @capability:record-walkthrough.v1 @scenario:preview-masking @scenario:keep-interrupted
    case 'rec-start': { const upTo = R.interrupts, c = walkSteps(D).slice(0, upTo); return rec({ status: R.status.interrupted, chapters: c.map((/** @type {any} */ x) => x.id), breaks: [upTo] }, {}, tally('record', upTo, 0, c.length, R.fields.length, 0, 0, c.length)); }
    // @capability:record-walkthrough.v1 @scenario:carry-on
    case 'rec-continue': { const c = walkSteps(D).slice(r.chapters.length); return rec({ status: R.status.recorded, chapters: [...r.chapters, ...c.map((/** @type {any} */ x) => x.id)] }, {}, tally('record', walkSteps(D).length, 0, c.length, R.fields.length, 0, 0, c.length)); }
    case 'rec-captions': return rec({ captions: !r.captions });
    // @capability:record-walkthrough.v1 @scenario:review-captions
    case 'rec-narration': return rec({ narration: !r.narration });
    // @capability:record-walkthrough.v1 @scenario:review-captions
    case 'rec-caption': return rec({ caption: r.caption === arg ? null : arg }, {}, tally('caption', arg, 1, 0, 0, 0, 0, 0));
    // @capability:record-walkthrough.v1 @scenario:jump-to-evidence
    case 'rec-at': { const x = walkSteps(D).find((/** @type {any} */ y) => y.id === arg), run = x.evidence ? n.runs.findLast((/** @type {any} */ y) => y.label === x.evidence && y.project === W.project) : null; return rec({ at: arg }, run ? { run: run.id, sel: run.key, focus: 'run' } : { run: null, focus: `step:${arg}` }, tally('evidence-at', arg, 0, 0, 0, 1, 0, 0)); }
    // @capability:record-walkthrough.v1 @scenario:replay-recording
    case 'rec-replay': return rec({ replays: r.replays + 1, at: r.chapters.at(-1) }, { focus: null }, tally('replay', r.replays, 0, 0, 0, r.chapters.length, 0, 0));
    // @capability:record-walkthrough.v1 @scenario:export-video
    case 'rec-export': { const m = exportOf(D, s); return rec({ exported: m }, { focus: 'exported' }, tally('export', m.digest, 0, 0, 0, 0, 0, m.files.length)); }
    default: return null;
  }
}
// @capability:record-walkthrough.v1 @scenario:export-video
/** What exporting a recording writes: its video, its captions and its chapters, each by digest, and nothing sent anywhere. @param {any} D @param {any} s */
function exportOf(D, s) {
  const R = D.native.recording, r = s.nat.rec, body = { chapters: r.chapters, captions: r.captions, narration: r.narration, masks: r.masks };
  const files = R.export.files.filter((/** @type {any} */ f) => !f.when || r[f.when]).map((/** @type {any} */ f) => ({ name: f.name, digest: sha256(canonical([f.name, body])) }));
  return { files, digest: sha256(canonical(files)), seconds: atOf(D, walkSteps(D).length) };
}

/** What a field of the walkthrough or the recording holds. @param {any} D @param {any} s @param {string} f */
export const walkField = (D, s, f) => (f === 'caption' && s.nat.rec?.caption ? captionAt(D, s, s.nat.rec.caption) : null);
// @capability:record-walkthrough.v1 @scenario:review-captions
/** @param {any} D @param {any} s @param {string} f @param {string} text */
export function walkType(D, s, f, text) {
  const r = s.nat.rec;
  return f === 'caption' && r?.caption ? { ...s, nat: { ...s.nat, rec: { ...r, edits: { ...(r.edits ?? {}), [r.caption]: text } } } } : s;
}
/** A chapter's caption: what its step does, as the walkthrough says it, or as the engineer wrote it over. @param {any} D @param {any} s @param {string} id */
export const captionAt = (D, s, id) => s.nat.rec?.edits?.[id] ?? walkSteps(D).find((/** @type {any} */ x) => x.id === id)?.says ?? '';
// @capability:hold-recording.v1 @scenario:choose-capture @scenario:recover-denied @scenario:preview-masking @scenario:keep-interrupted @scenario:carry-on
/**
 * What the screen recorder keeps of this walkthrough as it stands: the chapters made, what was masked before the first frame, where the
 * capture broke off and how long it is. Every rule is hold-recording.v1's, run as SEJ on the frontend kernel; the page chooses the source,
 * relays what the browser answered and says when sharing stopped, and decides none of it. @param {any} D @param {any} s @param {any} api
 */
const recordingOf = (D, s, api) => {
  const R = D.native.recording, W = D.native.walk, r = s.nat.rec;
  const steps = walkSteps(D).map((/** @type {any} */ x, /** @type {number} */ i) => ({ id: x.id, caption: captionAt(D, s, x.id), seconds: x.seconds, at: atOf(D, i) }));
  const fields = R.fields.map((/** @type {any} */ f) => ({ id: f.id, class: f.class, locked: f.locked }));
  return api.holdRecording(W.id, r.source, r.asked, r.allowed, steps, r.chapters.length, r.breaks, fields, [...r.masks].sort(), true);
};

/** What the walkthrough and the recording add to what the screens read. @param {any} D @param {any} s */
export function walkData(D, s) {
  if (!s.nat.walk && !s.nat.rec) return { walk: null, rec: null };
  const n = s.nat, W = D.native.walk, R = D.native.recording, w = n.walk, r = n.rec, next = w && nextOf(D, w), last = w?.done.at(-1), all = walkSteps(D), words = (/** @type {string[]} */ ids) => ids.map((id) => all.find((/** @type {any} */ x) => x.id === id).word);
  const at = r?.at ? all.findIndex((/** @type {any} */ x) => x.id === r.at) : -1;
  return {
    walk: w ? { mode: W.modes.find((/** @type {any} */ x) => x.id === w.mode)?.word ?? '', modes: W.modes.length, status: w.status, state: W.says[w.status], approved: w.approved, steps: all.length, done: w.done.length, next: next?.word ?? '', hook: next ? `nat:${next.does.find((/** @type {any} */ a) => a.press)?.press ?? ''}` : '', last: last ? all.find((/** @type {any} */ x) => x.id === last.id).word : '', expected: last?.expected ?? '', observed: last?.observed ?? '', holds: w.done.every((/** @type {any} */ x) => x.holds),
      byAgent: w.done.filter((/** @type {any} */ x) => x.by === W.by.agent).length, byEngineer: w.done.filter((/** @type {any} */ x) => x.by === W.by.engineer).length, kept: words(w.done.map((/** @type {any} */ x) => x.id)).join(' · '), allows: W.scope.allows.length, never: W.scope.never.length, scope: W.scope.allows.join(', '), nevers: W.scope.never.join(', '), held: w.held, cancelledAt: w.log.find((/** @type {any} */ x) => x.says === W.status.cancelled)?.at ?? null, resumed: w.log.some((/** @type {any} */ x) => x.says === W.status.running) } : null,
    rec: r ? { source: R.sources.find((/** @type {any} */ x) => x.id === r.source)?.word ?? '', asked: r.asked, status: r.status, state: fill(R.says[r.status], { at: r.breaks.length ? clock(atOf(D, r.breaks[0])) : '' }), chapters: r.chapters.length, total: all.length, masked: r.masks.length, fields: R.fields.length, maskedList: R.fields.filter((/** @type {any} */ f) => r.masks.includes(f.id)).map((/** @type {any} */ f) => f.word).join(', '), list: words(r.chapters).join(' · '), length: clock(atOf(D, r.chapters.length)), breakAt: r.breaks.length ? clock(atOf(D, r.breaks[0])) : '', captions: r.captions, narration: r.narration, caption: r.caption ? captionAt(D, s, r.caption) : '', captioned: r.caption ? all.find((/** @type {any} */ x) => x.id === r.caption).word : '',
      at: at >= 0 ? clock(atOf(D, at)) : '', chapter: at >= 0 ? all[at].word : '', replays: r.replays, files: r.exported?.files.length ?? 0, names: r.exported?.files.map((/** @type {any} */ f) => f.name).join(', ') ?? '', digest: r.exported ? r.exported.digest.slice(7, 17) : '', uploaded: 0 } : null,
  };
}
// @capability:guide-walkthrough.v1 @scenario:choose-guidance @scenario:approve-scope @scenario:block-save @scenario:cancel-walkthrough @scenario:resume-walkthrough @scenario:press-only-approved @scenario:run-nothing-live
/** What the walkthrough does next, by the circuit's own rule: the page hands it the steps, the hooks the walkthrough shows, what the
 * engineer asked for and approved, what has been made and what stopped it. @param {any} D @param {any} s @param {any} api */
export function guidanceOf(D, s, api) {
  const W = D.native.walk, w = s.nat.walk;
  return api.guideWalkthrough(W.id, w.mode, w.approved, w.status === W.status.cancelled,
    walkSteps(D).map((/** @type {any} */ x) => ({ id: x.id, hooks: x.does.map((/** @type {any} */ a) => (a.type ? a.type : `nat:${a.press}`)), fact: x.expects.fact, value: x.expects.value })),
    w.done.map((/** @type {any} */ x) => ({ id: x.id, by: x.by, expected: x.expected, observed: x.observed, holds: x.holds })),
    w.held ? { step: w.held.step, field: w.held.field, window: w.held.window ?? '', expected: w.held.expected, observed: w.held.observed } : null,
    offersOf(D), W.by.agent, s.nat.runs.filter((/** @type {any} */ x) => x.project === W.project && x.live).length);
}
/** What `recording-result.v1` calls a recording whose video was not written. Its own enum's word, never the page's. */
const UNRECORDED = 'UNRECORDED', WRITTEN = 'WRITTEN';
/** A digest without its algorithm, as the circuits take it. @param {string} d */
const bare = (d) => String(d).replace(/^sha256:/, '');
/** The documents the walkthrough and the recording answer, and what each ends on so far (results, by contract). @param {any} D @param {any} s */
export function walkDocs(D, s, api) {
  const n = s.nat, C = D.native.contracts, W = D.native.walk, R = D.native.recording, w = n.walk, r = n.rec, results = /** @type {Record<string, any>} */ ({}), out = /** @type {Record<string, any>} */ ({ results }), ref = (/** @type {any} */ x) => ({ contract: x.contractId, digest: sha256(canonical(x)) });
  let written = null;
  if (w?.mode) {
    out.walkRequest = { contractId: C.walkRequest, project: W.project, walkthrough: W.id, mode: w.mode, approved: w.approved, allows: W.scope.allows, never: W.scope.never };
    // What the walkthrough hands over next, and whether it hands anything over at all, is the walkthrough agent's answer: nothing is
    // named before the engineer has asked and approved, nothing once a control has stopped it, and nothing it was not approved against.
    const g = guidanceOf(D, s, api), last = w.done.at(-1);
    if (g.acts) out.walkStep = { contractId: C.walkStep, walkthrough: g.walkthrough, step: g.step, hooks: g.hooks, expects: { fact: g.fact, value: g.value } };
    if (last || w.held) out.walkSeen = { contractId: C.walkSeen, walkthrough: W.id, step: w.held?.step ?? last.id, expected: w.held?.expected ?? last.expected, observed: w.held?.observed ?? last.observed, holds: w.held ? false : last.holds };
    const ends = { COMPLETE: D.native.outcomes.completed, CANCELLED: D.native.outcomes.cancelled };
    if (out.walkSeen) results[C.walkResult] = { status: ends[/** @type {keyof typeof ends} */ (g.status)] ?? D.native.outcomes.stopped, project: W.project, walkthrough: W.id, mode: w.mode, steps: w.done.map((/** @type {any} */ x) => ({ id: x.id, by: x.by, expected: x.expected, observed: x.observed })), seen: ref(out.walkSeen), runs: n.runs.filter((/** @type {any} */ x) => x.project === W.project).map((/** @type {any} */ x) => x.id) };
  }
  if (r?.source) {
    out.recRequest = { contractId: C.recRequest, project: W.project, walkthrough: W.id, source: r.source, masks: [...r.masks].sort(), captions: r.captions, narration: r.narration };
    if (r.chapters.length) {
      const { contractId: _c, status: _s, says: _y, ...held } = recordingOf(D, s, api);
      out.recording = { contractId: C.recording, ...held };
      // What the video is written as — which files these settings write, each by its own digest, how much is spoken and that nothing was
      // sent — is the video producer's answer, never the page's own.
      if (r.exported) {
        const v = api.exportWalkthroughVideo(W.id, bare(sha256(canonical(out.recording))), out.recording.chapters.map((/** @type {any} */ c) => ({ id: c.id, at: c.at, caption: c.caption })),
          r.captions, r.narration, R.export.files.map((/** @type {any} */ f) => ({ name: f.name, when: f.when ?? null })),
          r.exported.files.map((/** @type {any} */ f) => ({ name: f.name, digest: bare(f.digest) })), R.export.width, R.export.height,
          { width: R.export.width, height: R.export.height }, r.exported.seconds, false);
        out.video = { contractId: C.video, recording: `sha256:${v.recording}`, files: v.files.map((/** @type {any} */ f) => ({ name: f.name, digest: `sha256:${f.digest}` })), width: v.width, height: v.height, seconds: v.seconds, uploaded: v.uploaded };
        written = v.status;
      }
      if (out.video) results[C.recResult] = { status: written === WRITTEN ? D.native.outcomes.recorded : UNRECORDED, project: W.project, recording: ref(out.recording), video: ref(out.video), chapters: r.chapters.length, replays: r.replays, invoked: 0, uploaded: false };
    }
  }
  return out;
}

/**
 * The states a walkthrough's press passes through, for the page to play as they happen: every letter typed and every press, its last the
 * state the press itself answers. Null for a press that plays nothing. @param {any} D @param {any} s @param {string} id @param {any} api
 * @returns {{ ms: number, s: any, at?: string }[] | null}
 */
export function walkFrames(D, s, id, api) {
  const W = D.native.walk, w = s.nat?.walk;
  if (!w || !['walk-step', 'walk-play'].includes(id)) return null;
  const out = /** @type {any[]} */ ([]), on = id === 'walk-play' ? W.status.running : W.status.paused;
  let y = { ...s, nat: { ...s.nat, walk: { ...w, status: W.status.running } } };
  for (let step = nextOf(D, y.nat.walk); step; step = nextOf(D, y.nat.walk)) {
    // Each in the window it's made in, so the engineer watches the control itself; the walkthrough comes back to the front with what it saw.
    for (const f of shown(D, y, step, api)) out.push({ ...f, s: { ...f.s, nat: { ...f.s.nat, walk: { ...y.nat.walk, now: f.at, back: y.nat } } } });
    const x = { ...y, nat: { ...y.nat, walk: { ...y.nat.walk, now: undefined, back: undefined } } };
    y = advance(D, x, api, on);
    out.push({ ms: W.hold, s: y });
    if (y.nat.walk.status !== W.status.running || id === 'walk-step') break;
  }
  return out;
}
export const says = (/** @type {string} */ t, /** @type {any} */ v) => fill(t, v);
