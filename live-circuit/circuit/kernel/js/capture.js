// @ts-check
/**
 * A browser's own screen-capture primitives: ask the person for a source and read their answer, start, read whether sharing still stands, and
 * stop. Each says what is so or does what it is asked. None of them says what a recording holds, whether a classified value was masked before
 * the first frame, what a break means, or whether the recording came to anything: those are the rules of hold-recording.v1, and the circuit
 * compiled from it is handed these answers.
 *
 * It imports nothing, so a client can give the same text to a window of its own. `drive` is the request's own order, whoever offers the
 * capture: the page's host (hosts.js) and the desktop client each hand it their `doors`.
 *
 * What was captured never leaves the doors. The answer carries its digest, how long it ran and how many bytes it came to, never a frame and
 * never the stream: a model or an agent reading the answer reads facts about the capture and nothing of the person's screen.
 */

/** Each capture this module holds, known by the id `ask` gave it. @type {Map<string, any>} */
const captures = new Map();

/** Nothing done, and why. Every field of the answer is here, so each operation answers the same shape. @param {string | null} code */
const told = (code) => ({ answered: false, code, capture: null, allowed: false, started: false, stands: false, stopped: false,
  at: 0, seconds: 0, bytes: 0, type: null, frames: null });

/** The hex of a SHA-256 over what was captured. The browser's own digest: nothing is written here. @param {any} crypto @param {Uint8Array} bytes */
async function digestOf(crypto, bytes) {
  const out = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...out].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Whether any track of the capture is still sharing. A track the person stopped from the browser's own bar ends on its own. @param {any} c */
const sharing = (c) => !c.ended && (c.stream.getTracks?.() ?? []).some((/** @type {any} */ t) => t.readyState === 'live');

/** How long the capture has run, in milliseconds, or how long it ran. @param {any} doors @param {any} c */
const ran = (doors, c) => Math.max(0, Math.round((c.until ?? doors.now()) - c.from));

/** One operation of the capture, in the order asked. @param {any} doors @param {{ do: string, of?: string | null, capture?: string | null }} q */
export async function drive(doors, q) {
  const held = doors.held ?? captures;
  if (q.do === 'ask') {
    if (!q.of) return told('CAPTURE_NOT_CHOSEN');
    if (!doors.display) return told('CAPTURE_NOT_OFFERED');
    try {
      // The browser asks the person. `workspace` asks for this application's own window, `screen` for the whole screen; the person may answer
      // with another, and the answer is theirs: what was granted is read back below, never assumed.
      const stream = await doors.display({ video: { displaySurface: q.of === 'workspace' ? 'browser' : 'monitor' }, audio: false });
      const id = 'c' + (held.size + 1), track = (stream.getTracks?.() ?? [])[0] ?? null;
      const c = { stream, recorder: null, parts: [], from: doors.now(), until: null, ended: false, kept: null,
        of: track?.getSettings?.().displaySurface ?? null };
      // The person may stop sharing from the browser's own bar at any moment. That it ended is read here; what it means is the recorder's.
      for (const t of stream.getTracks?.() ?? []) t.addEventListener?.('ended', () => { c.ended = true; c.until ??= doors.now(); });
      held.set(id, c);
      return { ...told(null), answered: true, capture: id, allowed: true, stands: sharing(c) };
    } catch (error) {
      // The person said no, or the browser would not ask at all. Either way nothing is captured, and it can be asked again.
      const name = /** @type {any} */ (error)?.name;
      return { ...told(name === 'NotAllowedError' ? 'CAPTURE_REFUSED' : name === 'NotFoundError' ? 'CAPTURE_NOT_THERE' : 'CAPTURE_NOT_GIVEN'), answered: true };
    }
  }
  const c = q.capture ? held.get(q.capture) : null;
  if (!c) return told('CAPTURE_NOT_HERE');
  const standing = { ...told(null), answered: true, capture: q.capture ?? null, allowed: true, started: !!c.recorder || !!c.kept, stands: sharing(c), at: ran(doors, c) };
  if (q.do === 'stands') return standing;
  if (q.do === 'start') {
    if (!doors.record) return { ...told('CAPTURE_NOT_OFFERED'), capture: q.capture ?? null };
    if (c.recorder) return { ...standing, code: 'CAPTURE_ALREADY_STARTED' };
    if (!sharing(c)) return { ...standing, code: 'CAPTURE_NOT_SHARING' };
    try {
      const r = doors.record(c.stream, doors.type ? { mimeType: doors.type } : undefined);
      r.addEventListener?.('dataavailable', (/** @type {any} */ e) => { if (e.data?.size) c.parts.push(e.data); });
      // A second's worth at a time, so a capture the person stops part way keeps what it had.
      r.start(1000);
      Object.assign(c, { recorder: r, from: doors.now(), until: null });
      return { ...told(null), answered: true, capture: q.capture ?? null, allowed: true, started: true, stands: true };
    } catch (error) {
      return { ...standing, code: 'CAPTURE_NOT_STARTED', started: false };
    }
  }
  if (q.do === 'stop') {
    const at = ran(doors, c);
    if (c.recorder) {
      await new Promise((done) => { c.recorder.addEventListener?.('stop', done); try { c.recorder.stop(); } catch { done(null); } });
      c.recorder = null;
    }
    for (const t of c.stream.getTracks?.() ?? []) { try { t.stop?.(); } catch { /* already ended */ } }
    c.until ??= doors.now();
    const blob = new doors.Blob(c.parts, { type: doors.type ?? c.parts[0]?.type ?? '' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    // What was captured stays here, under the id the capture was asked for by. The answer says what it is, never what is in it.
    Object.assign(c, { kept: blob, parts: [], ended: true });
    return { ...told(null), answered: true, capture: q.capture ?? null, allowed: true, started: true, stands: false, stopped: true,
      at, seconds: Math.round(at / 1000), bytes: bytes.length, type: blob.type || null, frames: bytes.length ? await digestOf(doors.crypto, bytes) : null };
  }
  return { ...told('CAPTURE_NOT_ASKED'), capture: q.capture ?? null };
}

/** The doors this page's own window offers: the capture the browser asks the person for, and the recorder it writes with. @param {any} win */
export const screenOf = (win) => ({
  held: captures,
  display: win.navigator?.mediaDevices?.getDisplayMedia ? (/** @type {any} */ wants) => win.navigator.mediaDevices.getDisplayMedia(wants) : null,
  record: typeof win.MediaRecorder === 'function' ? (/** @type {any} */ s, /** @type {any} */ o) => new win.MediaRecorder(s, o) : null,
  type: typeof win.MediaRecorder === 'function' && ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((t) => win.MediaRecorder.isTypeSupported?.(t)) || null,
  Blob: win.Blob, crypto: win.crypto, now: () => win.performance.now(),
});
