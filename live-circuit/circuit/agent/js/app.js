// @ts-check
/**
 * The coding agent's conversation, as the sfx-website design coding-agent draws it (js/app.js, js/stream.js), the platform's own: the
 * thread at the Workbench's width with the person's message and SideFX's turn beside its emblem, the lines of what the agent did, each
 * opening only when the person opens it onto what it names, the live line, what is queued and the composer. The shell draws the rail
 * and the person's conversations; this draws the rest, in the shell's page.
 *
 * Nothing here is scripted. A conversation is what read-agent-conversation answered (contracts/conversation.schema.json), kept current
 * by follow-agent-conversations' occurrences (contracts/stream.schema.json, `apply`); the list is what list-agent-conversations
 * answered. The person's commands change only the screen, and name the catalogue command the page admits on their word (`step`'s
 * `send`); what that command did arrives on the stream. Pure: the page and the tests draw with it.
 *
 *   initial(at, screen, now)        the page before any read: the conversation at the address (null: a new one), the screen as this
 *                                   device kept it (which lines are open, the anchor, the draft)
 *   read(S, doc) / failed(S, what, failure)    a read's answer, or why it could not be read ({ state: absent | refused, code })
 *   listed(S, doc)                  the person's conversations
 *   linked(S) / lost(S)             the stream followed, or dropped (the next link counts what it recovers until `live`)
 *   apply(S, event)                 one occurrence of the stream
 *   step(S, cmd, W) → { S, send }   one command, as a click, a keystroke or the clock sends it; `send` lists the commands to admit, in
 *                                   order, each { command, request }
 *   viewOf(S, W)                    what the screen draws, as data (contracts/view.schema.json)
 *   view(S, W)                      the screen, as markup
 *   clockOf(S)                      whether the clock moves: a turn works, a message asked is sent or worked, or the stream is down
 *   whenOf(S) / keyCmd(S, W, key, where)   the states a key binding asks for, and the binding a key sends
 *   observe(html)                   the facts a rendered screen shows, measured on the markup
 *   transcriptOf(S, W)              the open conversation as words, every detail closed: what Export downloads
 *   programsWanted(S)               the runs whose output is a program a line about an attached code file names, opened or shown and not
 *                                   read yet; programReading / programRead / programFailed: each as its read goes
 *
 * Code is drawn in colour (js/syntax.js): a fenced block in a line's words, and everything a line about an attached code file opens onto
 * (js/program.js), which W.cm, Maintenance's engine, draws once the page has loaded it.
 */
import { wordsOf } from './syntax.js';
import { PROGRAM_KINDS, programNode } from './program.js';

/** @param {any} s */
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A glyph of the app's sprite, as the console's renderer draws it. @param {string} n @param {string} [cls] */
export const icon = (n, cls = 'wb-i-xs') => `<svg class="wb-i${cls ? ` ${cls}` : ''}" aria-hidden="true" focusable="false"><use href="#i-${esc(n)}"/></svg>`;
/** Fill {name} from values; a slot without a value stays as it is. @param {string} s @param {Record<string, any>} v */
export const fill = (s, v) => String(s ?? '').replace(/\{([\w.]+)\}/g, (m, k) => (v[k] == null ? m : String(v[k])));

/** SideFX's emblem beside its turn: it turns faster while the turn works (the Workbench's miniEmblem, its two dots the theme's). @param {boolean} busy */
const emblem = (busy) => `<svg class="wb-mini-e${busy ? ' wb-busy-e' : ''}" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><circle class="wb-m-ring" cx="16" cy="16" r="11"/><g class="wb-m-core"><circle cx="16" cy="16" r="5.6" fill="url(#g-core)"/></g><g class="wb-m-spin"><circle class="wb-m-a" cx="27" cy="16" r="2.3"/><circle class="wb-m-b" cx="5" cy="16" r="1.9"/></g></svg>`;

// ------------------------------------------------------------------ the state

/** @param {string | null} at @param {any} [screen] @param {number} [now] */
export function initial(at = null, screen = null, now = 0) {
  return {
    at,
    conv: null,
    read: { state: at ? 'reading' : 'fresh', code: null },
    list: { state: 'reading', code: null, items: /** @type {any[]} */ ([]) },
    link: { state: 'none', code: null, lost: /** @type {number | null} */ (null) },
    cursor: /** @type {string | null} */ (null),
    recovering: /** @type {Record<string, number> | null} */ (null),
    recovered: /** @type {Record<string, number>} */ ({}),
    seen: /** @type {Record<string, number>} */ ({}),
    screen: { open: /** @type {string[]} */ ([]), anchor: /** @type {string | null} */ (null), follow: true, draft: '', attach: null, ...(screen ?? {}) },
    menu: /** @type {string | null} */ (null),
    pending: /** @type {any} */ (null),
    /** The person's messages sent as turns of their own that the conversation's read does not hold yet, each drawn at once. */
    asked: /** @type {{ messageId: string, text: string, attach: string | null, at: number, runId: string | null, answered: number | null }[]} */ ([]),
    refused: /** @type {any} */ (null),
    /** Each run's circuits as the page read them, by run, once the person opened a turn's: { state: reading | drawn | refused, svg, reading, code }. */
    circuits: /** @type {Record<string, any>} */ ({}),
    /** Each program a line about an attached code file names, by the run whose output it is: { state: reading | read | refused, doc, code }. */
    programs: /** @type {Record<string, any>} */ ({}),
    now,
  };
}

/**
 * The programs the screen needs and has not asked for: each named by a line about an attached code file that is open, or that shows its
 * object without being opened, or by an open member of a group. Asked for once each.
 * @param {any} S
 */
export function programsWanted(S) {
  const open = new Set(S.screen.open), runs = [];
  for (const t of S.conv?.turns ?? []) {
    for (const l of t.lines) {
      const key = `${t.turnId}/${l.lineId}`;
      const named = [[l.object, l.kind === 'show' || open.has(key)], ...(l.members ?? []).map((/** @type {any} */ m, /** @type {number} */ i) => [m.object, open.has(key) && open.has(`${key}/m${i}`)])];
      for (const [o, on] of named) if (on && o && PROGRAM_KINDS.has(o.kind) && o.program && !S.programs[o.program]) runs.push(o.program);
    }
  }
  return [...new Set(runs)];
}
/**
 * The program a run's output answers: a code reading's run answers its turn's occurrence (agent-occurrence.v1), the program in it; a
 * program's own run answers it whole. A refused reading holds none. @param {any} body
 */
export function programOf(body) {
  const out = body && typeof body === 'object' && 'output' in body ? body.output : body;
  if (out && typeof out === 'object' && out.contractId === 'agent-occurrence.v1') return out.program ?? null;
  return out ?? null;
}
/** A program asked for. @param {any} S @param {string} run */
export const programReading = (S, run) => ({ ...S, programs: { ...S.programs, [run]: { state: 'reading', doc: null, code: null } } });
/** A program its run's output answered, held to contracts/program.schema.json. @param {any} S @param {string} run @param {any} doc */
export const programRead = (S, run, doc) => ({ ...S, programs: { ...S.programs, [run]: { state: 'read', doc, code: null } } });
/** A program that could not be read, with why. @param {any} S @param {string} run @param {string} code */
export const programFailed = (S, run, code) => ({ ...S, programs: { ...S.programs, [run]: { state: 'refused', doc: null, code } } });

/** The run a read turn was worked in, as its lines name it. @param {any} t */
const runOfTurn = (t) => t.lines.find((/** @type {any} */ l) => typeof l.run === 'string' && l.run)?.run ?? null;

/** The runs whose circuit the person has open under a turn and the page has not read, or is to draw again: each is asked for once. @param {any} S */
export function circuitsWanted(S) {
  const turns = S.conv?.turns ?? [];
  const runs = [...turns.map((/** @type {any} */ t) => [t.turnId, runOfTurn(t)]), ...unheld(S.asked, turns).map((a) => [a.messageId, a.runId])];
  return [...new Set(runs.filter(([id, run]) => run && S.screen.open.includes(`${id}/circuit`) && (!S.circuits[run] || S.circuits[run].again)).map(([, run]) => run))];
}
/** A run's circuits asked for: one drawn already stays drawn until its new drawing comes. @param {any} S @param {string} run */
export const circuitReading = (S, run) => {
  const was = S.circuits[run];
  return { ...S, circuits: { ...S.circuits, [run]: was?.svg ? { ...was, again: false } : { state: 'reading', svg: null, reading: 0, code: null } } };
};
/** A run drawn on its circuits (workbench/js/run-circuits.js), with how many of them are still being read. @param {any} S @param {string} run @param {{ svg: string, reading: number }} d */
export const circuitDrawn = (S, run, d) => ({ ...S, circuits: { ...S.circuits, [run]: { state: 'drawn', svg: d.svg, reading: d.reading, code: null } } });
/** A run that could not be drawn, with why. @param {any} S @param {string} run @param {string} code */
export const circuitFailed = (S, run, code) => ({ ...S, circuits: { ...S.circuits, [run]: { state: 'refused', svg: null, reading: 0, code } } });

/** The messages a conversation's turns answer for: an asked turn is drawn until one of these holds it. @param {any[]} asked @param {any[]} turns */
const unheld = (asked, turns) => asked.filter((a) => !turns.some((/** @type {any} */ t) => t.messageId === a.messageId || t.turnId === a.messageId));

/** The open conversation's last turn. @param {any} S */
const lastOf = (S) => S.conv?.turns.at(-1) ?? null;
/** Whether a turn's work goes on. @param {any} t */
export const busyOf = (t) => !!t && (t.state === 'running' || t.state === 'stopping');
/** How long a turn has worked, counted on from what the stream last said while it works. @param {any} S @param {any} t */
const elapsedOf = (S, t) => (busyOf(t) ? t.elapsed + Math.max(0, S.now - (S.seen[t.turnId] ?? S.now)) / 1000 : t.elapsed);

/** The conversation as read-agent-conversation answered it: a message it holds is drawn as its turn, and no longer as asked. @param {any} S @param {any} doc */
export const read = (S, doc) => ({ ...S, at: doc.conversationId, conv: doc, read: { state: 'read', code: null }, asked: unheld(S.asked, doc.turns),
  seen: Object.fromEntries(doc.turns.map((/** @type {any} */ t) => [t.turnId, S.now])) });

/** Whether the clock moves: while some turn works, a message asked is sent or worked, or the stream is down. @param {any} S */
export const clockOf = (S) => busyOf(lastOf(S)) || S.link.state === 'lost' || S.asked.some((/** @type {any} */ a) => a.answered == null);

/** The person's conversations, as list-agent-conversations answered them. @param {any} S @param {any} doc */
export const listed = (S, doc) => ({ ...S, list: { state: 'read', code: null, items: doc.conversations.map((/** @type {any} */ c) => ({ id: c.conversationId, title: c.title, working: c.working })) } });

/** A read that could not be: the list, the conversation or the stream. @param {any} S @param {'list' | 'read' | 'link'} what @param {{ state: string, code?: string | null }} failure */
export const failed = (S, what, failure) => ({ ...S, [what]: { ...S[what], state: failure.state, code: failure.code ?? null } });

/** The stream followed: after a drop, everything it sends until `live` is counted as recovered. @param {any} S */
export const linked = (S) => ({ ...S, link: { state: 'live', code: null, lost: null }, recovering: S.link.state === 'lost' ? {} : null });

/**
 * What an admission came to, as `step` takes it (`sent`): a run that answered its occurrence is sent; a run whose occurrence the
 * catalogue refused (status REFUSED, its code and the rule it broke), a command the catalogue does not publish, and a run that did not
 * finish are not, each with its code.
 * @param {string} command @param {any} r what workbench/js/runs.js started answered @param {string[]} absent the codes that say "not published"
 */
export function sentOf(command, r, absent) {
  const refused = !!r.output && typeof r.output === 'object' && r.output.status === 'REFUSED';
  if ('output' in r && !refused) return { command, ok: true, conversationId: r.output?.conversationId ?? null };
  const code = refused ? r.output.detail ?? r.output.code ?? 'REFUSED' : r.code ?? null;
  return { command, ok: false, state: !refused && absent.includes(code) ? 'absent' : 'refused', code };
}

/**
 * What the screen reads again once a command it sent is done. Followed live, nothing: the stream says what changed. Otherwise the list,
 * and the open conversation, for every command that changes a conversation; a file kept changes none.
 * @param {any} S @param {string} command
 */
export const rereadOf = (S, command) => S.link.state === 'live' || command === 'keep-agent-attachment'
  ? { list: false, conversation: null }
  : { list: true, conversation: S.conv?.conversationId ?? S.at ?? null };

/** The stream dropped: the cursor holds, and the live line says when it last heard. @param {any} S */
export const lost = (S) => (S.link.state === 'live' ? { ...S, link: { state: 'lost', code: null, lost: S.now } } : S);

/** @param {any} S @param {(t: any) => any} f @param {string} turnId */
const withTurn = (S, turnId, f) => ({ ...S, conv: { ...S.conv, turns: S.conv.turns.map((/** @type {any} */ t) => (t.turnId === turnId ? f(t) : t)) } });

/**
 * One occurrence of the stream. A line lands in its turn in order of its second, once (a repeated line changes nothing); a turn starts or
 * changes, keeping the lines it has; the queue stands as sent; a conversation's title and working state go to the list; `live` ends a
 * resumed stream's catching up, and what it recovered is said.
 * @param {any} S @param {{ event: string, id: string, data: any }} ev
 */
export function apply(S, ev) {
  const d = ev.data ?? {}, next = { ...S, cursor: ev.id };
  if (ev.event === 'live') return { ...next, recovered: next.recovering ?? next.recovered, recovering: null };
  if (ev.event === 'conversation') {
    const has = S.list.items.some((/** @type {any} */ i) => i.id === d.conversationId);
    const items = has ? S.list.items.map((/** @type {any} */ i) => (i.id === d.conversationId ? { ...i, title: d.title, working: d.working } : i)) : [{ id: d.conversationId, title: d.title, working: d.working }, ...S.list.items];
    const conv = S.conv?.conversationId === d.conversationId ? { ...S.conv, title: d.title, working: d.working } : S.conv;
    return { ...next, conv, list: { ...S.list, items } };
  }
  if (!S.conv || d.conversationId !== S.conv.conversationId) return next;
  if (ev.event === 'queue') return { ...next, conv: { ...S.conv, queue: d.queue } };
  if (ev.event === 'turn') {
    const has = S.conv.turns.find((/** @type {any} */ t) => t.turnId === d.turn.turnId);
    const turn = { ...(has ?? {}), ...d.turn, lines: has?.lines ?? d.turn.lines ?? [] };
    const turns = has ? S.conv.turns.map((/** @type {any} */ t) => (t.turnId === turn.turnId ? turn : t)) : [...S.conv.turns, turn];
    const pending = S.pending?.command === 'stop-agent-turn' && turn.turnId === S.pending.turnId && turn.state !== 'running' ? null : S.pending;
    return { ...next, pending, asked: unheld(S.asked, [turn]), conv: { ...S.conv, turns }, seen: { ...S.seen, [turn.turnId]: S.now } };
  }
  if (ev.event === 'line') {
    const t = S.conv.turns.find((/** @type {any} */ x) => x.turnId === d.turnId);
    if (!t || t.lines.some((/** @type {any} */ l) => l.lineId === d.line.lineId)) return next;
    const lines = [...t.lines, d.line].map((l, i) => ({ l, i })).sort((a, b) => a.l.at - b.l.at || a.i - b.i).map(({ l }) => l);
    const recovering = next.recovering ? { ...next.recovering, [t.turnId]: (next.recovering[t.turnId] ?? 0) + 1 } : null;
    return withTurn({ ...next, recovering }, t.turnId, (x) => ({ ...x, lines }));
  }
  return next;
}

// ------------------------------------------------------------------ the person's commands

/** @param {any} S @param {(s: any) => any} f */
const withScreen = (S, f) => ({ ...S, screen: f(S.screen) });

/** What the person has open, for a message about it: the turn and the line the anchor names. @param {any} S */
function aboutOf(S) {
  const a = S.screen.anchor;
  if (!a) return null;
  const [turnId, lineId] = String(a).split('/');
  return lineId ? { turnId, lineId } : null;
}

/** The commands whose run is a turn of the conversation: a message, and a code file read into a circuit. */
const TURNS = new Set(['send-agent-message', 'read-code-into-circuit']);

/**
 * The command a file starts a turn with, by the extensions each command reads (commands.json `reads`), or null: a message.
 * @param {any} W @param {string} name
 */
const readerOf = (W, name) => {
  const ext = /\.[^.]+$/.exec(String(name).toLowerCase())?.[0] ?? '';
  return W.commands.commands.find((/** @type {any} */ c) => c.reads?.includes(ext))?.id ?? null;
};

/**
 * The commands a message sends: its file kept first, then the message; a message that starts a turn with a code file is read into a circuit
 * instead (read-code-into-circuit), the page adding the file's bytes as it admits it.
 * @param {any} S @param {any} W @param {string} messageId @param {string} text @param {string} as
 */
function messageOf(S, W, messageId, text, as) {
  const attach = S.screen.attach;
  const send = [];
  if (attach) send.push({ command: 'keep-agent-attachment', request: { name: attach.name, digest: attach.digest, size: attach.size, mediaType: attach.type ?? null } });
  const conversationId = S.conv?.conversationId ?? S.at ?? null;
  const reader = attach && as === 'turn' ? readerOf(W, attach.name) : null;
  if (reader) send.push({ command: reader, request: { conversationId, messageId, text, file: { name: attach.name, digest: attach.digest } } });
  else send.push({ command: 'send-agent-message', request: { conversationId, messageId, text, attach: attach ? { name: attach.name, digest: attach.digest } : null, as, about: aboutOf(S) } });
  return send;
}

/**
 * One command. The person's: typing, sending (a new turn, a steer of the running one, or a follow-up queued behind it), an approval,
 * opening a line, the latest, stop and resume, taking back a queued message, a file and the menu. The page's: an admission's outcome
 * (`admitted`, `sent`) and the clock (`tick`), each stamped with the time it came at (`now`). A command the catalogue must carry out is
 * named in `send`; the screen changes once the stream or a read says it did, except that a message that starts a turn is drawn at once as
 * the person's turn, SideFX working on it, until the conversation's read holds it, and a steer or a follow-up waits under the composer
 * while it is sent. A message not sent comes back to the composer.
 * @param {any} S @param {any} c @param {any} W @returns {{ S: any, send?: { command: string, request: any }[] }}
 */
export function step(S, c, W) {
  if (c.tick != null) return { S: { ...S, now: Number(c.tick) } };
  // The page stamps the person's word and an admission's news with the time it came at.
  if (c.now != null) S = { ...S, now: Number(c.now) };
  if (c.form) return { S: withScreen(S, (s) => ({ ...s, draft: String(c.form.prompt ?? s.draft) })) };
  if (c.send) {
    const s = S.screen, text = s.draft.trim();
    if ((!text && !s.attach) || S.pending) return { S };
    const t = lastOf(S), as = !busyOf(t) ? 'turn' : c.send === 'queue' ? 'queue' : 'steer';
    const messageId = String(c.messageId), words = text || s.attach?.name || '';
    const send = messageOf(S, W, messageId, words, as);
    // A message that starts a turn is drawn at once as the person's turn, SideFX working on it; a steer or a follow-up waits in the dock.
    const asked = as === 'turn' ? [...S.asked, { messageId, text: words, attach: s.attach?.name ?? null, at: S.now, runId: null, answered: null }] : S.asked;
    return { S: { ...S, refused: null, recovered: {}, menu: null, asked, pending: { command: send[send.length - 1].command, messageId, text: s.draft, attach: s.attach }, screen: { ...s, draft: '', attach: null, follow: true, anchor: as === 'turn' ? null : s.anchor } }, send };
  }
  if (c.reply) {
    if (busyOf(lastOf(S)) || S.pending) return { S };
    const messageId = String(c.messageId), words = String(c.reply.text);
    return { S: { ...S, refused: null, recovered: {}, asked: [...S.asked, { messageId, text: words, attach: null, at: S.now, runId: null, answered: null }],
      pending: { command: 'send-agent-message', messageId, text: '', attach: null }, screen: { ...S.screen, follow: true, anchor: null } },
      send: [{ command: 'send-agent-message', request: { conversationId: S.conv?.conversationId ?? null, messageId, text: words, attach: null, as: 'turn', about: null } }] };
  }
  if (c.admitted) {
    // The run a message asked is worked in, once the catalogue admits it.
    const was = S.pending, a = c.admitted;
    if (!TURNS.has(a.command) || was?.command !== a.command) return { S };
    return { S: { ...S, asked: S.asked.map((/** @type {any} */ x) => (x.messageId === was.messageId ? { ...x, runId: String(a.runId) } : x)) } };
  }
  if (c.sent) {
    const r = c.sent, was = S.pending;
    // A stop waits for the stream to say the turn stopped; a file kept before its message waits for the message.
    let next = { ...S, pending: r.ok && (r.command === 'stop-agent-turn' || r.command !== was?.command) ? was : null };
    if (r.ok && r.conversationId && !S.at) next = { ...next, at: r.conversationId, read: { state: 'reading', code: null } };
    // Answered, an asked turn waits for the conversation's read, its clock stopped, and its run's circuits are read again for what the run
    // did by its answer; not sent, it is no turn.
    if (TURNS.has(was?.command) && (r.command === was.command || !r.ok)) {
      const run = next.asked.find((/** @type {any} */ x) => x.messageId === was.messageId)?.runId;
      const circuits = run && next.circuits[run] ? { ...next.circuits, [run]: { ...next.circuits[run], again: true } } : next.circuits;
      next = { ...next, circuits, asked: r.ok ? next.asked.map((/** @type {any} */ x) => (x.messageId === was.messageId ? { ...x, answered: S.now } : x)) : next.asked.filter((/** @type {any} */ x) => x.messageId !== was.messageId) };
    }
    if (!r.ok) {
      next = { ...next, refused: { command: r.command, state: r.state, code: r.code ?? null } };
      // Nothing was sent: the message comes back to the composer, unless the person has typed another since.
      if (TURNS.has(was?.command) && !next.screen.draft.trim() && !next.screen.attach) next = withScreen(next, (s) => ({ ...s, draft: was.text, attach: was.attach }));
    }
    return { S: next };
  }
  if (c.open) {
    return { S: withScreen(S, (s) => {
      const on = s.open.includes(c.open);
      const open = on ? s.open.filter((/** @type {string} */ k) => k !== c.open && !k.startsWith(`${c.open}/`)) : [...s.open, c.open];
      return { ...s, open, anchor: c.open, follow: on ? s.follow : false };
    }) };
  }
  if (c.latest) return { S: withScreen(S, (s) => ({ ...s, follow: true, anchor: null })) };
  // A run's circuits, or a program that could not be read, read again on the person's word.
  if (c.redraw) return { S: { ...S, circuits: Object.fromEntries(Object.entries(S.circuits).filter(([k]) => k !== String(c.redraw))) } };
  if (c.reread) return { S: { ...S, programs: Object.fromEntries(Object.entries(S.programs).filter(([k]) => k !== String(c.reread))) } };
  if (c.follow != null) return { S: withScreen(S, (s) => (s.follow === !!c.follow ? s : { ...s, follow: !!c.follow, anchor: c.follow ? null : s.anchor })) };
  if (c.stop) {
    const t = lastOf(S);
    if (t?.state !== 'running' || S.pending) return { S };
    return { S: { ...S, refused: null, pending: { command: 'stop-agent-turn', turnId: t.turnId } }, send: [{ command: 'stop-agent-turn', request: { conversationId: S.conv.conversationId, turnId: t.turnId } }] };
  }
  if (c.resume) {
    const t = lastOf(S);
    if (t?.state !== 'stopped' || S.pending) return { S };
    return { S: { ...S, refused: null, pending: { command: 'resume-agent-turn', turnId: t.turnId }, screen: { ...S.screen, follow: true } }, send: [{ command: 'resume-agent-turn', request: { conversationId: S.conv.conversationId, turnId: t.turnId } }] };
  }
  if (c.unqueue != null) {
    const q = S.conv?.queue[Number(c.unqueue)];
    if (!q || S.pending) return { S };
    return { S: { ...S, refused: null, pending: { command: 'withdraw-agent-message', messageId: q.messageId } }, send: [{ command: 'withdraw-agent-message', request: { conversationId: S.conv.conversationId, messageId: q.messageId } }] };
  }
  if (c.attach) return { S: { ...withScreen(S, (s) => ({ ...s, attach: c.attach })), menu: null } };
  if (c.detach) return { S: withScreen(S, (s) => ({ ...s, attach: null })) };
  if (c.menu !== undefined) return { S: { ...S, menu: S.menu === c.menu ? null : c.menu } };
  return { S };
}

// ------------------------------------------------------------------ what the screen draws, as data

/** The turn's occurrences in order of their second: its lines (a pending one gone once answered) and the person's corrections. @param {any} t */
function occurrencesOf(t) {
  const resolved = new Set(t.lines.map((/** @type {any} */ l) => l.resolves).filter(Boolean));
  const lines = t.lines.filter((/** @type {any} */ l) => !(l.kind === 'pending' && resolved.has(l.lineId))).map((/** @type {any} */ l) => ({ ...l, key: l.lineId }));
  const steers = t.steers.map((/** @type {any} */ s) => ({ kind: 'steer', key: s.messageId, at: s.sent, words: s.text, taken: s.taken, object: null, run: null }));
  return [...lines, ...steers].map((e, i) => ({ e, i })).sort((a, b) => a.e.at - b.e.at || (a.e.kind === 'steer' ? 1 : 0) - (b.e.kind === 'steer' ? 1 : 0) || a.i - b.i).map(({ e }) => e);
}

/** Words that hold a fenced block of code (```name … ```), drawn in colour (js/syntax.js wordsOf). */
const FENCE = /^```[^\n`]*\n[\s\S]*?^```[ \t]*$/m;

/** What a finish says, in order, each with its glyph. @type {[string, string][]} */
const DONE = [['changed', 'check-circle'], ['checked', 'checklist'], ['open', 'question']];

/** @param {any} S @param {any} t */
function entriesView(S, t) {
  return occurrencesOf(t).map((e) => {
    const key = `${t.turnId}/${e.key}`;
    const rows = e.kind === 'done' ? DONE.filter(([k]) => (e.finish?.[k] ?? []).length).map(([k]) => ({ k, text: e.finish[k].join(' · ') })) : [];
    return { key, id: e.key, kind: e.kind, at: e.at, words: e.words, open: S.screen.open.includes(key), revision: e.object?.revision ?? null, before: !!e.before,
      inspectable: !!(e.object || e.run || e.members?.length), ...(rows.length ? { rows } : {}) };
  });
}

/** A turn's live line, as data. @param {any} S @param {any} t @param {boolean} last */
function liveOf(S, t, last) {
  const busy = busyOf(t), seconds = Math.floor(elapsedOf(S, t));
  if (S.link.state === 'lost' && busy) return { state: 'lost', text: null, seconds: Math.max(0, Math.floor((S.now - (S.link.lost ?? S.now)) / 1000)) };
  if (t.state === 'stopping' || (t.state === 'running' && S.pending?.command === 'stop-agent-turn' && S.pending.turnId === t.turnId)) return { state: 'stopping', text: t.status, seconds };
  if (t.state === 'stopped') return { state: last ? 'stopped' : 'ended', text: null, seconds: Math.floor(t.stop?.at ?? t.elapsed) };
  if (busy) return { state: 'working', text: t.status, seconds };
  return { state: 'done', text: null, seconds: Math.round(t.elapsed) };
}

/** What a command the catalogue does not publish, or refused, says. @param {any} W @param {any} r */
function refusalOf(W, r) {
  const P = W.surface.page, why = W.commands.commands.find((/** @type {any} */ c) => c.id === r.command)?.why ?? '';
  return r.state === 'absent' ? fill(P.absent, { command: r.command, why }) : fill(P.refused, { command: r.command, code: r.code ?? '', why });
}

/** What the page says of the conversation's read: while it reads, or why it cannot draw it; nothing once it is read or new. @param {any} S @param {any} W */
function saidOf(S, W) {
  if (S.read.state === 'reading') return W.surface.page.reading;
  if (S.read.state === 'absent' || S.read.state === 'refused') return refusalOf(W, { command: 'read-agent-conversation', state: S.read.state, code: S.read.code });
  return null;
}

/** What the shell's list holds: the person's conversations, and what the page says of its read. @param {any} S @param {any} W */
export function listOf(S, W) {
  const P = W.surface.page;
  const items = S.list.items.map((/** @type {any} */ i) => ({ id: i.id, label: i.title ?? W.surface.fresh, working: !!i.working }));
  const said = S.list.state === 'reading' ? P.listReading : S.list.state === 'read' ? (items.length ? '' : P.listNone)
    : refusalOf(W, { command: 'list-agent-conversations', state: S.list.state, code: S.list.code });
  return { items, current: S.conv?.conversationId ?? S.at ?? null, said };
}

/**
 * A message the person sent as a turn of its own, before the conversation's read holds it: their words, and SideFX working on it while it
 * is sent and while its run works, counted from the send; once the run answered, the conversation is read, the clock stopped at the answer.
 * @param {any} S @param {any} W @param {any} a
 */
function askedOf(S, W, a) {
  const P = W.surface.page, seconds = Math.max(0, Math.floor(((a.answered ?? S.now) - a.at) / 1000));
  return { id: a.messageId, text: a.text, attach: a.attach, entries: [], live: { state: 'working', text: a.answered != null ? P.reading : a.runId ? null : P.sending, seconds },
    recovered: 0, answered: false, asked: true, run: a.runId, circuit: circuitOf(S, W, a.messageId, a.runId) };
}

/**
 * A turn's run on its circuits, as data: whether the person has it open, how far it is read, and what it says while it is read or why it
 * could not be drawn, and whether it is drawn at its own size, scrolling in place, or fitted to the conversation. Null with no run.
 * @param {any} S @param {any} W @param {string} id the turn @param {string | null} run
 */
function circuitOf(S, W, id, run) {
  if (!run) return null;
  const C = W.surface.circuit, c = S.circuits[run], open = S.screen.open.includes(`${id}/circuit`), full = S.screen.open.includes(`${id}/circuit/full`), short = run.slice(0, 8);
  if (!c) return { open, state: 'unread', said: null, full };
  const said = c.state === 'reading' ? fill(C.reading, { run: short }) : c.state === 'refused' ? fill(C.refused, { run: short, code: c.code ?? '' }) : c.reading ? fill(C.filling, { n: c.reading }) : null;
  return { open, state: c.state, said, full };
}

/** What the screen draws, as data. @param {any} S @param {any} W */
export function viewOf(S, W) {
  const turns = S.conv?.turns ?? [], t = turns.at(-1) ?? null, busy = busyOf(t), s = S.screen;
  const asked = unheld(S.asked, turns), n = turns.length + asked.length;
  return {
    title: S.conv?.title ?? W.surface.fresh,
    empty: !n,
    // A new conversation's read is said by the turn the person asked in it.
    said: asked.length && S.read.state === 'reading' ? null : saidOf(S, W),
    turns: [
      ...turns.map((/** @type {any} */ x, /** @type {number} */ i) => ({
        id: x.turnId, text: x.text, attach: x.attach?.name ?? null, entries: entriesView(S, x), live: liveOf(S, x, i === n - 1),
        recovered: S.recovered[x.turnId] ?? 0, answered: i < n - 1, asked: false, run: runOfTurn(x), circuit: circuitOf(S, W, x.turnId, runOfTurn(x)),
      })),
      ...asked.map((a, j) => ({ ...askedOf(S, W, a), answered: turns.length + j < n - 1 })),
    ],
    latest: !s.follow && n > 0,
    anchor: s.anchor,
    queue: (S.conv?.queue ?? []).map((/** @type {any} */ q) => ({ text: q.text, unfolded: !!q.unfolded })),
    composer: { draft: s.draft, attach: s.attach?.name ?? null, busy, canSend: !!(s.draft.trim() || s.attach) && !S.pending, stoppable: t?.state === 'running' && !S.pending, sending: TURNS.has(S.pending?.command) },
    link: S.link.state === 'live' ? 'live' : S.link.state === 'lost' ? 'interrupted' : S.link.state === 'none' ? 'connecting' : 'unavailable',
    linkSaid: S.link.state === 'absent' || S.link.state === 'refused' ? refusalOf(W, { command: 'follow-agent-conversations', state: S.link.state, code: S.link.code }) : null,
    refused: S.refused ? refusalOf(W, S.refused) : null,
    menu: S.menu,
  };
}

/** The states a key binding can ask for (data/keys.json `when`). @param {any} S @returns {Set<string>} */
export function whenOf(S) {
  const t = lastOf(S), w = new Set();
  if (S.menu) w.add('menu');
  if (t?.state === 'running') w.add('running');
  if (busyOf(t)) w.add('busy');
  if (!S.screen.follow && S.conv?.turns.length) w.add('behind');
  if (S.screen.draft.trim() || S.screen.attach) w.add('draft');
  return w;
}

/** The binding a key sends, as data/keys.json binds it. @param {any} S @param {any} W @param {string} k @param {string} [where] */
export function keyCmd(S, W, k, where) {
  const w = whenOf(S);
  return W.keys.keys.find((/** @type {any} */ x) => x.keys.includes(k) && (!where || !x.in || x.in.includes(where)) && (x.when ?? []).every((/** @type {string} */ y) => w.has(y))) ?? null;
}

/** The live line's words, as the screen says them. @param {any} W @param {any} tv */
function liveWords(W, tv) {
  const T = W.surface.thread, L = tv.live;
  if (L.state === 'lost') return T.lost;
  if (L.state === 'working') return `${L.text ?? T.working} · ${fill(T.elapsed, { s: L.seconds })}`;
  if (L.state === 'stopping') return T.stopping;
  if (L.state === 'stopped' || L.state === 'ended') return fill(T.stopped, { s: L.seconds });
  return fill(T.worked, { s: L.seconds });
}

/** The open conversation as words, with every detail closed, as an engineer reads it without opening anything. @param {any} S @param {any} W */
export function transcriptOf(S, W) {
  const V = viewOf(S, W), T = W.surface;
  const lines = [`# ${V.title}`, ''];
  for (const t of V.turns) {
    lines.push(`**${T.transcript.person}:** ${t.text}${t.attach ? ` · ${t.attach}` : ''}`, '', `**${T.agent}:**`);
    for (const e of t.entries) {
      if (e.kind === 'steer') lines.push(`> ${e.words}`);
      else if (e.kind === 'did' || e.kind === 'group') lines.push(`› ${e.words}`);
      else if (e.words) lines.push(e.words);
      for (const r of e.rows ?? []) lines.push(`${T.thread.done[r.k]}: ${r.text}`);
    }
    lines.push(`_${liveWords(W, t)}_`, '');
  }
  return lines.join('\n');
}

// ------------------------------------------------------------------ the screen

/** A button that sends a command. @param {string} t @param {any} cmd @param {string} inner @param {string} cls @param {string} [label] @param {boolean} [disabled] */
const btn = (t, cmd, inner, cls, label = '', disabled = false) => `<button type="button" class="${cls}" data-t="${esc(t)}" data-cmd="${esc(JSON.stringify(cmd))}"${label ? ` aria-label="${esc(label)}" title="${esc(label)}"` : ''}${disabled ? ' disabled' : ''}>${inner}</button>`;
/** A disclosure the person opens, its inside drawn only when open. @param {string} key @param {string} summary @param {string} inner @param {boolean} on @param {string} [cls] */
const disclose = (key, summary, inner, on, cls = '') => `<details class="ca-d${cls ? ` ${cls}` : ''}" data-t="d:${esc(key)}"${on ? ' open' : ''}><summary class="ca-sum" data-t="open:${esc(key)}" data-cmd="${esc(JSON.stringify({ open: key }))}">${summary}</summary>${on ? `<div class="ca-inside">${inner}</div>` : ''}</details>`;
/** @param {[string, string][]} rows */
const kv = (rows) => `<dl class="ca-kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;

/** A run, opening in Explorer. @param {any} W @param {string} run */
const runLink = (W, run) => `<a class="ca-run" href="/circuit/explorer?run=${esc(encodeURIComponent(run))}" data-t="run:${esc(run)}">${icon('replay')}<span>${esc(fill(W.surface.inspect.openRun, { run: run.slice(0, 8) }))}</span></a>`;

/**
 * A node drawn with the relations the person has opened, and only those: each closed relation is its summary alone (the design's
 * js/inspect.js drawNode). @param {any} node @param {string} key @param {Set<string>} open @returns {string}
 */
function drawNode(node, key, open) {
  return `${node.body}${node.more.map((/** @type {any} */ r) => { const k = `${key}/${r.id}`, on = open.has(k); return disclose(k, `${icon('chev-right', 'wb-i-xs ca-chev')}<span>${esc(r.word)}</span>`, on ? drawNode(r.node(), k, open) : '', on, 'ca-rel'); }).join('')}`;
}

/**
 * What a line about an attached code file opens onto: the part of its program the line names, read from the output of the run the object
 * names, drawn once that is read and Maintenance's engine is loaded (W.cm). @param {any} S @param {any} W @param {any} t the line's turn
 * @param {any} o @param {string} key @param {Set<string>} open
 */
function programInside(S, W, t, o, key, open) {
  const Pw = W.surface.program, pr = S.programs[o.program];
  if (pr?.state === 'refused') return `<p class="ca-p ca-quiet" role="status">${esc(fill(Pw.refused, { code: pr.code ?? '' }))}</p><p class="ca-circuit-to">${btn(`reread:${key}`, { reread: o.program }, `${icon('refresh', 'wb-i-xs')}<span>${esc(W.surface.circuit.again)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm')}</p>`;
  if (pr?.state !== 'read' || !W.cm) return `<p class="ca-p ca-quiet" role="status">${esc(Pw.reading)}</p>`;
  const node = programNode(o, { P: pr.doc, L: W.languages.languages, W, cm: W.cm, turn: t });
  return node ? drawNode(node, key, open) : `<p class="ca-p ca-quiet">${esc(W.surface.inspect.nothing)}</p>`;
}

/**
 * What a line opens onto, one level at a time: the object it names by identity, revision and digest, and the run whose evidence it rests
 * on, which opens in Explorer. The declaration at that revision is read by its digest with read-declaration, which the catalogue does not
 * publish yet, and says so when it is opened. A part of an attached code file opens onto its program instead.
 * @param {any} S @param {any} W @param {any} t @param {any} e @param {string} key @param {Set<string>} open
 */
function insideOf(S, W, t, e, key, open) {
  if (e.object && PROGRAM_KINDS.has(e.object.kind) && e.object.program) return programInside(S, W, t, e.object, key, open);
  const I = W.surface.inspect, T = W.surface.thread, o = e.object, parts = [];
  if (o) {
    parts.push(kv([[I.kind, o.kind], [I.id, o.id], ...(o.revision != null ? [[I.revision, fill(T.revision, { n: o.revision })]] : []), ...(o.digest ? [[I.digest, o.digest]] : [])].map(([k, v]) => [String(k), String(v)])));
    if (o.digest) {
      const k = `${key}/declaration`, word = o.revision != null ? fill(I.declaration, { n: o.revision }) : I.object;
      parts.push(disclose(k, `${icon('chev-right', 'wb-i-xs ca-chev')}<span>${esc(word)}</span>`, `<p class="ca-p ca-quiet">${esc(fill(W.surface.page.absent, { command: 'read-declaration', why: '' }).trim())}</p>`, open.has(k), 'ca-rel'));
    }
  }
  if (e.run) parts.push(runLink(W, e.run));
  return parts.length ? parts.join('') : `<p class="ca-p ca-quiet">${esc(I.nothing)}</p>`;
}

/** One shown occurrence of a turn. @param {any} S @param {any} W @param {any} t @param {any} v the occurrence's view @param {boolean} answered */
function entryHtml(S, W, t, v, answered) {
  const T = W.surface.thread, e = occurrencesOf(t).find((x) => x.key === v.id);
  const open = new Set(S.screen.open);
  const rev = v.revision != null ? `<span class="ca-rev" data-rev="${v.revision}">${esc(fill(T.revision, { n: v.revision }))}</span>` : '';
  const before = v.before ? ' data-before="1"' : '';
  const tag = `data-entry="${esc(v.key)}"`;
  const inner = () => insideOf(S, W, t, e, v.key, open);
  switch (v.kind) {
    case 'say':
      // Words with a fenced block draw it in colour, in the profile its fence names.
      if (!v.inspectable) return FENCE.test(v.words) ? `<div class="ca-words" ${tag}${before}>${wordsOf(W.languages.languages, v.words)}</div>` : `<p class="ca-say" ${tag}${before}>${esc(v.words)}</p>`;
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `<span class="ca-prose">${esc(v.words)}</span>${icon('chev-right', 'wb-i-xs ca-chev')}`, v.open ? inner() : '', v.open, 'ca-say-d')}</div>`;
    case 'did':
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(v.words)}</span>${rev}`, v.open ? inner() : '', v.open, 'ca-did')}</div>`;
    case 'group': {
      const members = v.open ? e.members.map((/** @type {any} */ m, /** @type {number} */ i) => {
        const k = `${v.key}/m${i}`;
        return disclose(k, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(m.words)}</span>`, open.has(k) ? insideOf(S, W, t, m, k, open) : '', open.has(k), 'ca-did');
      }).join('') : '';
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(v.words)}</span><span class="ca-count">${e.members.length}</span>`, members, v.open, 'ca-did ca-group')}</div>`;
    }
    case 'difficulty':
      return `<div class="ca-difficulty" ${tag}${before}><p class="ca-say">${icon('finding', 'wb-i-xs')}<span>${esc(v.words)}</span></p>${v.inspectable ? disclose(v.key, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(T.attempts)}</span>`, v.open ? inner() : '', v.open, 'ca-did') : ''}</div>`;
    case 'pending':
      return `<div class="ca-pending" ${tag}><span class="wb-pulse wb-busy" aria-hidden="true"></span><span>${esc(v.words)}</span>${e.last ? `<small>${esc(fill(T.pendingLast, { last: e.last }))}</small>` : ''}</div>`;
    case 'decision': {
      const cmd = { reply: { text: e.approve.reply } };
      return `<div class="ca-decision" ${tag}><p class="ca-say">${esc(v.words)}</p><p class="ca-consequence">${icon('info', 'wb-i-xs')}<span>${esc(e.consequence)}</span></p><div class="ca-decide">${btn(`approve:${v.key}`, cmd, `${icon('check', 'wb-i-xs')}<span>${esc(e.approve.word)}</span><span class="ca-rev">${esc(e.approve.revision)}</span>`, 'wb-btn wb-btn-accent wb-btn-sm', '', answered || !!S.pending)}<span class="ca-quiet">${esc(answered ? T.answered : T.approveOr)}</span></div></div>`;
    }
    case 'done':
      return `<div class="ca-done" ${tag}>${v.words ? (FENCE.test(v.words) ? wordsOf(W.languages.languages, v.words) : `<p class="ca-say">${esc(v.words)}</p>`) : ''}${(v.rows ?? []).map((/** @type {any} */ r) => `<p class="ca-done-row">${icon(/** @type {string} */ (DONE.find(([k]) => k === r.k)?.[1]), 'wb-i-xs')}<b>${esc(T.done[r.k])}</b><span>${esc(r.text)}</span></p>`).join('')}</div>`;
    case 'show':
      return `<div class="ca-show" ${tag}><p class="ca-say">${esc(v.words)}</p>${inner()}</div>`;
    case 'ack':
      return `<div class="ca-ack" ${tag}><p class="ca-say">${esc(v.words)}</p></div>`;
    case 'steer':
      return `<div class="ca-steer" ${tag}><span class="wb-bubble">${esc(v.words)}</span><small>${e.taken != null ? icon('check', 'wb-i-xs') : icon('clock', 'wb-i-xs')}${esc(e.taken != null ? fill(T.steerTaken, { s: Math.floor(e.taken) }) : T.steerWaiting)}</small></div>`;
    default:
      return '';
  }
}

/** The live line under a turn. @param {any} W @param {any} tv */
function liveHtml(W, tv) {
  const T = W.surface.thread, L = tv.live;
  const rec = tv.recovered ? `<span class="ca-recovered">${icon('refresh', 'wb-i-xs')}${esc(fill(T.recovered, { n: tv.recovered }))}</span>` : '';
  if (L.state === 'lost') return `<div class="ca-live is-lost"><span class="ca-status" role="status">${icon('signal-off', 'wb-i-xs')}${esc(T.lost)}</span><span class="ca-secs" aria-hidden="true">${esc(fill(T.lostFor, { s: L.seconds }))}</span></div>`;
  if (L.state === 'working') return `<div class="ca-live"><span class="wb-pulse wb-busy" aria-hidden="true"></span><span class="ca-status" role="status">${esc(L.text ?? T.working)}</span><span class="ca-secs" aria-hidden="true">${esc(fill(T.elapsed, { s: L.seconds }))}</span>${rec}</div>`;
  if (L.state === 'stopping') return `<div class="ca-live"><span class="wb-pulse" aria-hidden="true"></span><span class="ca-status" role="status">${esc(T.stopping)}</span><span class="ca-secs" aria-hidden="true">${esc(fill(T.elapsed, { s: L.seconds }))}</span></div>`;
  if (L.state === 'stopped') return `<div class="ca-live is-stopped"><span class="ca-status" role="status">${icon('stop', 'wb-i-xs')}${esc(fill(T.stopped, { s: L.seconds }))}</span>${btn('act:resume', { resume: true }, `${icon('resume', 'wb-i-xs')}<span>${esc(T.resume)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm')}</div>`;
  if (L.state === 'ended') return `<div class="ca-live is-stopped"><span class="ca-status">${icon('stop', 'wb-i-xs')}${esc(fill(T.stopped, { s: L.seconds }))}</span></div>`;
  return `<div class="ca-live is-done"><span class="ca-status">${esc(fill(T.worked, { s: L.seconds }))}</span>${rec}</div>`;
}

/**
 * A turn's run, under its live line: the run's circuits, opening in place in the conversation as Maintenance's In the estate draws them, and
 * the run in Explorer and in Maintenance, on the person's word. A chip names its circuit and sends the conversation no command.
 * @param {any} S @param {any} W @param {any} tv
 */
function circuitHtml(S, W, tv) {
  if (!tv.run) return '';
  const C = W.surface.circuit, K = tv.circuit, c = S.circuits[tv.run], key = `${tv.id}/circuit`;
  const maintain = `<a class="ca-run" href="/circuit/maintenance?run=${esc(encodeURIComponent(tv.run))}" data-t="maintain:${esc(tv.run)}">${icon('wand')}<span>${esc(C.maintain)}</span></a>`;
  const inside = `${K.said ? `<p class="ca-p ca-quiet" role="status">${esc(K.said)}</p>` : ''}${c?.svg ? `<div class="ca-circuit wb-surface${K.full ? ' is-full' : ''}" data-t="circuit:${esc(tv.run)}">${String(c.svg).replace(/ data-cmd="[^"]*"/g, '')}</div>` : ''}<p class="ca-circuit-to">${K.state === 'refused' ? btn(`again:${key}`, { redraw: tv.run }, `${icon('refresh', 'wb-i-xs')}<span>${esc(C.again)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm') : ''}${c?.svg ? btn(`size:${key}`, { open: `${key}/full` }, `${icon(K.full ? 'collapse' : 'expand', 'wb-i-xs')}<span>${esc(K.full ? C.fit : C.full)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm') : ''}${maintain}</p>`;
  const summary = `${icon('chev-right', 'wb-i-xs ca-chev')}${icon('network', 'wb-i-xs')}<span class="ca-line">${esc(C.open)}</span><span class="ca-rev">${esc(tv.run.slice(0, 8))}</span>`;
  return `<div class="ca-turn-run">${disclose(key, summary, inside, K.open, 'ca-did ca-circuit-d')}${runLink(W, tv.run)}</div>`;
}

/** The composer's menu: a file from this computer, of the kinds the composer takes (surface.json composer.accept). @param {any} W */
function plusMenu(W) {
  const C = W.surface.composer;
  return `<div class="wb-pop wb-pop-wide ca-pop" role="menu"><p class="wb-mlabel">${esc(C.attach)}</p><label class="wb-mi ca-local">${icon('file', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.local)}<small>${esc(C.localSub)}</small></span><input type="file" data-t="input:file" accept="${esc(C.accept.join(','))}" hidden></label></div>`;
}

/** The dock: the way back to the latest, what's queued, and the composer. @param {any} W @param {any} V */
function dock(W, V) {
  const C = W.surface.composer, T = W.surface.thread, K = V.composer;
  const latest = V.latest ? btn('act:latest', { latest: true }, `${icon('chev-down', 'wb-i-xs')}<span>${esc(T.latest)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm ca-latest') : '';
  const queue = V.queue.length ? `<div class="ca-queue" aria-label="${esc(T.queued)}">${V.queue.map((/** @type {any} */ q, /** @type {number} */ i) => `<div class="ca-queued">${icon('clock', 'wb-i-xs')}<span><b>${esc(q.unfolded ? T.unfolded : T.queued)}</b> ${esc(q.text)}</span>${btn(`unqueue:${i}`, { unqueue: i }, icon('x', 'wb-i-xs'), 'wb-icon-btn wb-sm', T.unqueue)}</div>`).join('')}</div>` : '';
  const attach = K.attach ? `<div class="ca-attached"><span class="wb-mchip">${icon('clip', 'wb-i-xs')}${esc(K.attach)}</span>${btn('act:detach', { detach: true }, icon('x', 'wb-i-xs'), 'wb-icon-btn wb-sm', C.detach)}</div>` : '';
  const menu = `<div class="wb-menu ca-menu${V.menu === 'plus' ? ' is-open' : ''}">${btn('act:plus', { menu: 'plus' }, icon('plus', 'wb-i-sm'), 'wb-round', C.add)}${V.menu === 'plus' ? plusMenu(W) : ''}</div>`;
  // Live, a dropped stream being followed again, the first follow, or a stream not available yet: only a drop is drawn as a failure.
  const [state, word] = /** @type {Record<string, [string, string]>} */ ({ live: ['ok', C.chipState], interrupted: ['unavailable', C.chipLost],
    connecting: ['connecting', C.chipConnecting], unavailable: ['absent', C.chipAbsent] })[V.link];
  const chip = `<span class="wb-chip-btn wb-net-chip wb-state-${state}" title="${esc(V.linkSaid ?? C.chipTitle)}"><span class="wb-dot" aria-hidden="true"></span><b>${esc(W.surface.agent)}</b><span class="wb-chip-lbl">${esc(word)}</span></span>`;
  const stop = K.stoppable ? btn('act:stop', { stop: true }, `${icon('stop', 'wb-i-xs')}<span>${esc(C.stop)}</span>`, 'wb-btn wb-btn-quiet wb-btn-sm') : '';
  const queueBtn = K.busy && K.canSend ? btn('act:queue', { send: 'queue' }, `${icon('clock', 'wb-i-xs')}<span>${esc(C.queue)}</span>`, 'wb-btn wb-btn-quiet wb-btn-sm', C.queueTitle) : '';
  const hello = V.empty && !V.said ? `<div class="ca-hello"><h2>${esc(T.hello)}</h2></div>` : '';
  // A message being sent as a turn says so on its turn; a steer or a follow-up says so here.
  const sending = K.sending && !V.turns.some((/** @type {any} */ t) => t.asked) ? `<p class="wb-dock-note" role="status">${esc(W.surface.page.sending)}</p>` : '';
  const refused = V.refused ? `<p class="ca-refused" role="alert">${icon('info', 'wb-i-xs')}<span>${esc(V.refused)}${K.draft ? ` ${esc(W.surface.page.kept)}` : ''}</span></p>` : '';
  return `<div class="wb-dock">${hello}${latest}${queue}<form class="wb-composer ca-composer" data-t="form:prompt" onsubmit="return false">${attach}<label class="visually-hidden" for="ca-prompt">${esc(C.label)}</label><textarea class="wb-cmp-input" id="ca-prompt" data-t="input:prompt" data-form="prompt" rows="1" placeholder="${esc(K.busy ? C.placeholderBusy : C.placeholder)}">${esc(K.draft)}</textarea><div class="wb-cmp-bar">${menu}${chip}<span class="wb-grow"></span>${stop}${queueBtn}${btn('act:send', { send: 'steer' }, icon('arrow-up', 'wb-i-sm'), 'wb-send', K.busy ? C.steer : C.send, !K.canSend)}</div></form>${sending}${refused}<p class="wb-dock-note">${icon('shield', 'wb-i-xs')}<span>${esc(C.note)}</span></p></div>`;
}

/** The screen. @param {any} S @param {any} W */
export function view(S, W) {
  const V = viewOf(S, W), turns = S.conv?.turns ?? [];
  const thread = V.turns.map((/** @type {any} */ tv, /** @type {number} */ i) => {
    const t = turns[i], busy = tv.live.state === 'working' || tv.live.state === 'stopping' || tv.live.state === 'lost';
    const entries = tv.entries.map((/** @type {any} */ v) => entryHtml(S, W, t, v, tv.answered)).join('');
    return `<article class="wb-turn" id="turn-${esc(tv.id)}" data-t="turn:${esc(tv.id)}" data-wb-turn="${esc(tv.id)}"><div class="wb-msg-user"><div class="wb-bubble">${esc(tv.text)}</div>${tv.attach ? `<div class="wb-meta-chips"><span class="wb-mchip">${icon('clip', 'wb-i-xs')}${esc(tv.attach)}</span></div>` : ''}</div><div class="wb-msg-net"><div class="wb-net-ava" aria-hidden="true">${emblem(busy)}</div><div class="wb-net-body"><div class="wb-msg-head"><b>${esc(W.surface.agent)}</b></div><div class="ca-entries">${entries}</div>${liveHtml(W, tv)}${circuitHtml(S, W, tv)}</div></div></article>`;
  }).join('');
  const top = `<header class="wb-top"><div class="wb-tb-left"><h1 class="wb-tb-title"><span class="wb-t">${esc(V.title)}</span></h1>${V.empty ? '' : btn('act:export', { export: true }, icon('download', 'wb-i-xs'), 'wb-icon-btn wb-sm', W.surface.top.export)}</div></header>`;
  const said = V.said ? `<p class="ca-said" role="status">${esc(V.said)}</p>` : '';
  return `<div class="ca-app"><div class="wb-main${V.empty ? ' ca-empty' : ''}" data-wb-route="conversation" data-link="${V.link}"><div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>${top}<div class="wb-view" id="wb-view" tabindex="-1">${said}<div class="wb-thread" data-t="thread">${thread}</div></div>${dock(W, V)}</div></div>`;
}

// ------------------------------------------------------------------ what a rendered screen shows

/**
 * The facts a rendered screen shows, measured on its markup, as the design's observation tests measure them: the turns and occurrences
 * drawn, how many disclosures are open, the live line, whether the way back to the latest is offered, what's queued, the draft, the
 * connection and the revisions the open lines show.
 * @param {string} html
 */
export function observe(html) {
  const text = (/** @type {string} */ s) => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  const lives = [...html.matchAll(/<div class="ca-live[^"]*">([\s\S]*?)<\/div>/g)];
  const draft = /<textarea[^>]*data-form="prompt"[^>]*>([\s\S]*?)<\/textarea>/.exec(html);
  return {
    turns: (html.match(/<article class="wb-turn"/g) ?? []).length,
    entries: (html.match(/ data-entry="/g) ?? []).length,
    open: (html.match(/<details [^>]*\sopen[\s>]/g) ?? []).length,
    live: lives.length ? text(lives[lives.length - 1][1]) : '',
    latest: html.includes('data-t="act:latest"'),
    queued: (html.match(/data-t="unqueue:/g) ?? []).length,
    draft: draft ? text(draft[1]) : '',
    link: /data-link="([a-z]+)"/.exec(html)?.[1] ?? '',
    revisions: [...html.matchAll(/<details class="ca-d[^"]*"[^>]*\sopen><summary[^>]*>(?:(?!<\/summary>)[\s\S])*?<span class="ca-rev" data-rev="(\d+)"/g)].map((m) => Number(m[1])),
  };
}
