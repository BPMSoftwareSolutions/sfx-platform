// @ts-check
/**
 * The coding agent's conversation, as the coding agent design draws it, the platform's own: the
 * thread at the Workbench's width with the person's message and SideFX's turn beside its emblem, the lines of what the agent did, each
 * opening only when the person opens it onto what it names, the live line, what is queued and the composer; and a project's page, which
 * holds the source a conversation in it read, the circuit group read from it and its conversations, its composer starting a conversation
 * in it. The shell draws the rail and the person's conversations, with their projects; this hands the shell what that list holds
 * (`listOf`) and draws the rest, in the shell's page.
 *
 * Nothing here is scripted. A conversation is what read-agent-conversation answered (contracts/conversation.schema.json), kept current
 * by follow-agent-conversations' occurrences (contracts/stream.schema.json, `apply`); the list, with the projects, is what
 * list-agent-conversations answered. The person's commands change only the screen, and name the catalogue command the page admits on
 * their word (`step`'s `send`); what that command did arrives on the stream. Pure: the page and the tests draw with it.
 *
 *   initial(at, screen, now, project)   the page before any read: the conversation at the address (null: a new one), the screen as this
 *                                   device kept it (which lines are open, the anchor, the draft), and the project whose page is open
 *   read(S, doc) / failed(S, what, failure)    a read's answer, or why it could not be read ({ state: absent | refused, code })
 *   listed(S, doc)                  the person's conversations and projects
 *   linked(S) / lost(S)             the stream followed, or dropped (the next link counts what it recovers until `live`)
 *   apply(S, event)                 one occurrence of the stream
 *   step(S, cmd, W) → { S, send }   one command, as a click, a keystroke or the clock sends it; `send` lists the commands to admit, in
 *                                   order, each { command, request }
 *   viewOf(S, W)                    what the screen draws, as data (contracts/view.schema.json)
 *   render(S, W) → { html, agent, wanted }   the screen, as markup, the repair agent's dock drawn into the shell's panel while it is open
 *                                   (js/repairs.js agentHtml), and the outputs it needs and the page has not asked for: { as, run }, each a
 *                                   run whose output is a program, a repository reading, a code run or a proposal a line opened or shown
 *                                   names (as: program | repository | code-run | proposal), or the digest of a declaration a line pins,
 *                                   opened (as: declaration, read with read-declaration)
 *   view(S, W)                      the screen, as markup
 *   listOf(S, W)                    what the shell's list holds: the conversations, the projects with theirs, a conversation's menu and
 *                                   the form that names a new project, each action with the command it sends
 *   clockOf(S)                      whether the clock moves: a turn works, a message asked is sent or worked, or the stream is down
 *   whenOf(S) / keyCmd(S, W, key, where)   the states a key binding asks for, and the binding a key sends
 *   observe(html)                   the facts a rendered screen shows, measured on the markup
 *   transcriptOf(S, W)              the open conversation as words, every detail closed: what Export downloads
 *   outputReading / outputRead / outputFailed   each output as its read goes; programReading / programRead / programFailed: a program's
 *
 * Code is drawn in colour (js/syntax.js): a fenced block in a line's words, and everything a line about an attached code file or repository
 * opens onto (js/program.js, js/repo.js, js/group.js, js/reuse.js), which W.cm, Maintenance's engine, draws once the page has loaded it.
 * A circuit drawn in a node is a button on every part: a part opened reveals, under the node, what it holds beside its spec (program.js
 * revealOf). The repair agent's commands (`repair`) are js/repairs.js's: a repair approved on a program not yet declared is sent to the
 * conversation as the person's message, so its turn writes it at the next revision; the words typed into a repair (rp-<id>) are the dock's.
 */
import { proseOf, codeOf, textOf, valuesOf, languageOf } from './syntax.js';
import { icon, fill, guide, said as saidHtml } from './parts.js';
import { PROGRAM_KINDS, KEY, blockingOf, programNode, withProgram } from './program.js';
import { agentHtml, repairStep, wantedOf as dockWanted } from './repairs.js';
import { REPO_KINDS, repoNode, programsAt, programsWait } from './repo.js';
import { REUSE_KINDS, reuseNode } from './reuse.js';
import { groupSvg, revisionAt } from './group.js';
import { inspectionNode } from './inspection.js';
import { addressOf as frontendAddress } from './frontend.js';
import { MAKER, placesOf } from './project-list.js';
import { esc } from '../../sej/js/draw.js';

export { esc, icon, fill };

/** SideFX's emblem beside its turn: it turns faster while the turn works (the Workbench's miniEmblem, its two dots the theme's). @param {boolean} busy */
const emblem = (busy) => `<svg class="wb-mini-e${busy ? ' wb-busy-e' : ''}" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><circle class="wb-m-ring" cx="16" cy="16" r="11"/><g class="wb-m-core"><circle cx="16" cy="16" r="5.6" fill="url(#g-core)"/></g><g class="wb-m-spin"><circle class="wb-m-a" cx="27" cy="16" r="2.3"/><circle class="wb-m-b" cx="5" cy="16" r="1.9"/></g></svg>`;

// ------------------------------------------------------------------ the state

/** A screen with nothing open and nothing typed. */
const freshScreen = () => ({ open: /** @type {string[]} */ ([]), anchor: /** @type {string | null} */ (null), follow: true, draft: '', attach: null });

/** @param {string | null} at @param {any} [screen] @param {number} [now] @param {string | null} [project] */
export function initial(at = null, screen = null, now = 0, project = null) {
  return {
    at,
    /** The project whose page is open: a new conversation in it is started from its page. */
    project: at ? null : project,
    conv: null,
    read: { state: at ? 'reading' : 'fresh', code: null },
    list: { state: 'reading', code: null, items: /** @type {any[]} */ ([]), projects: /** @type {any[]} */ ([]) },
    link: { state: 'none', code: null, lost: /** @type {number | null} */ (null) },
    cursor: /** @type {string | null} */ (null),
    recovering: /** @type {Record<string, number> | null} */ (null),
    recovered: /** @type {Record<string, number>} */ ({}),
    seen: /** @type {Record<string, number>} */ ({}),
    screen: { ...freshScreen(), ...(screen ?? {}) },
    selecting: false,
    /** The menu open: the composer's (plus), a conversation's in the list (conv:<id>), or the form that names a new project (project-new). */
    menu: /** @type {string | null} */ (null),
    /** Each conversation the person archived or restored whose command isn't in the list yet: what they asked (to), whether the API host
     * has it (asked), and whether it is kept (done). */
    arranging: /** @type {Record<string, { to: boolean, done: boolean, asked?: boolean }>} */ ({}),
    /** The conversations ticked while the person selects; null: not selecting. */
    picking: /** @type {string[] | null} */ (null),
    /** The ones just archived together, offered back (Undo), and what could not be archived or restored. */
    tidied: /** @type {string[] | null} */ (null),
    untidied: /** @type {{ n: number, code: string } | null} */ (null),
    /** The name typed for a block of code being added to a project; null: the one its block suggests. */
    codeName: /** @type {string | null} */ (null),
    /** Whether the archived conversations are shown at the foot of the list. */
    showArchived: false,
    /** The name typed for a new project while its form is open. */
    naming: /** @type {string | null} */ (null),
    /** A project the person made and the catalogue has not answered for yet: its page opens once it does. */
    creating: /** @type {{ runId: string | null } | null} */ (null),
    pending: /** @type {any} */ (null),
    /** The person's messages sent as turns of their own that the conversation's read does not hold yet, each drawn at once. */
    asked: /** @type {{ messageId: string, text: string, attach: string | null, at: number, runId: string | null, answered: number | null }[]} */ ([]),
    refused: /** @type {any} */ (null),
    /** Each run's circuits as the page read them, by run, once the person opened a turn's: { state: reading | drawn | refused, svg, reading, code }. */
    circuits: /** @type {Record<string, any>} */ ({}),
    /**
     * The outputs of the runs the lines name, by run, each read once a line about it is opened or shown: a program, a repository reading,
     * a code run or a proposal ({ as, state: reading | read | refused, doc, code }).
     */
    outputs: /** @type {Record<string, any>} */ ({}),
    now,
  };
}

/** An output asked for. @param {any} S @param {string} run @param {string} as */
export const outputReading = (S, run, as) => ({ ...S, outputs: { ...S.outputs, [run]: { as, state: 'reading', doc: null, code: null } } });
/** An output its run answered, held to its contract. @param {any} S @param {string} run @param {string} as @param {any} doc */
export const outputRead = (S, run, as, doc) => ({ ...S, outputs: { ...S.outputs, [run]: { as, state: 'read', doc, code: null } } });
/** An output that could not be read, with why. @param {any} S @param {string} run @param {string} as @param {string} code */
export const outputFailed = (S, run, as, code) => ({ ...S, outputs: { ...S.outputs, [run]: { as, state: 'refused', doc: null, code } } });
/** A program asked for. @param {any} S @param {string} run */
export const programReading = (S, run) => outputReading(S, run, 'program');
/** A program its run's output answered, held to contracts/program.schema.json. @param {any} S @param {string} run @param {any} doc */
export const programRead = (S, run, doc) => outputRead(S, run, 'program', doc);
/** A program that could not be read, with why. @param {any} S @param {string} run @param {string} code */
export const programFailed = (S, run, code) => outputFailed(S, run, 'program', code);

/**
 * The output a run answers, as its line reads it: a code reading's run answers its turn's occurrence (agent-occurrence.v1), the program
 * or reading in it; any other run answers it whole. A refused reading holds none. @param {any} body
 */
export function programOf(body) {
  const out = body && typeof body === 'object' && 'output' in body ? body.output : body;
  if (out && typeof out === 'object' && out.contractId === 'agent-occurrence.v1') return out.program ?? out.repository ?? out.proposal ?? out.inspection ?? null;
  return out ?? null;
}

/** The outputs the screen needs and has not asked for, each once: what `render` collects as it draws. @param {any} S @param {any} W */
export const wantedOf = (S, W) => render(S, W).wanted;
/** The programs among them, by run. @param {any} S @param {any} W */
export const programsWanted = (S, W) => wantedOf(S, W).filter((x) => x.as === 'program').map((x) => x.run);

/** The run a read turn was worked in, as its lines name it. @param {any} t */
const runOfTurn = (t) => t.lines.find((/** @type {any} */ l) => typeof l.run === 'string' && l.run)?.run ?? null;

/** The runs whose circuit the person has open under a turn and the page has not read, or is to draw again: each is asked for once. @param {any} S */
export function circuitsWanted(S, all = false) {
  const turns = S.conv?.turns ?? [];
  const runs = [...turns.map((/** @type {any} */ t) => [t.turnId, runOfTurn(t)]), ...unheld(S.asked, turns).map((a) => [a.messageId, a.runId])];
  return [...new Set(runs.filter(([id, run]) => run && S.screen.open.includes(`${id}/circuit`) && (all || !S.circuits[run] || S.circuits[run].again)).map(([, run]) => run))];
}
/** A run's circuits asked for: one drawn already stays drawn until its new drawing comes. @param {any} S @param {string} run */
export const circuitReading = (S, run) => {
  const was = S.circuits[run];
  return { ...S, circuits: { ...S.circuits, [run]: was?.svg ? { ...was, again: false } : { state: 'reading', svg: null, reading: 0, code: null } } };
};
/** A run drawn on its circuits (workbench/js/run-circuits.js), with how many of them are still being read. @param {any} S @param {string} run @param {{ svg: string, reading: number }} d */
export const circuitDrawn = (S, run, d) => ({ ...S, circuits: { ...S.circuits, [run]: { state: 'drawn', svg: d.svg, pending: d.pending, refused: d.refused, reading: d.reading, code: null } } });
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
export const read = (S, doc) => ({ ...S, at: doc.conversationId, project: null, conv: doc, read: { state: 'read', code: null }, asked: unheld(S.asked, doc.turns),
  seen: Object.fromEntries(doc.turns.map((/** @type {any} */ t) => [t.turnId, S.now])) });

/** Whether the clock moves: while some turn works, a message asked is sent or worked, or the stream is down. @param {any} S */
export const clockOf = (S) => busyOf(lastOf(S)) || S.link.state === 'lost' || S.asked.some((/** @type {any} */ a) => a.answered == null);

/** A conversation as the list keeps it. @param {any} c */
const rowOf = (c) => ({ id: c.conversationId, title: c.title, working: c.working, project: c.project ?? null, archived: !!c.archived });
/** Whether a conversation is archived: as the person just asked, while the command is sent and until the list says the same; else as the list says. @param {any} S @param {any} i */
const archivedOf = (S, i) => S.arranging[i.id]?.to ?? !!i.archived;
/** What the person asked that the list just read doesn't say yet. @param {any} arranging @param {any[]} items */
const unsettled = (arranging, items) => Object.fromEntries(Object.entries(arranging).filter(([id, a]) => !(/** @type {any} */ (a).done && items.some((i) => i.id === id && i.archived === /** @type {any} */ (a).to))));
/**
 * The person's conversations and projects, as list-agent-conversations answered them. A project the person made, read here before the stream
 * said so, opens its page. @param {any} S @param {any} doc
 */
export function listed(S, doc) {
  const projects = doc.projects ?? [], items = doc.conversations.map(rowOf), next = { ...S, arranging: unsettled(S.arranging, items), list: { state: 'read', code: null, items, projects } };
  const made = projects.find((/** @type {any} */ p) => p.projectId === S.creating?.runId);
  return made ? toProject(next, made.projectId) : next;
}

/** A read that could not be: the list, the conversation or the stream. @param {any} S @param {'list' | 'read' | 'link'} what @param {{ state: string, code?: string | null }} failure */
export const failed = (S, what, failure) => ({ ...S, [what]: { ...S[what], state: failure.state, code: failure.code ?? null } });

/** The stream followed: after a drop, everything it sends until `live` is counted as recovered. @param {any} S */
export const linked = (S) => ({ ...S, link: { state: 'live', code: null, lost: null }, recovering: S.link.state === 'lost' ? {} : null });

/**
 * What an admission came to, as `step` takes it (`sent`): a run that answered its occurrence is sent; a run whose occurrence the
 * catalogue refused (status REFUSED, its code and the rule it broke), a command the catalogue does not publish, and a run that did not
 * finish are not, each with its code. A conversation the run started, and a project it made, are named.
 * @param {string} command @param {any} r what workbench/js/runs.js started answered @param {string[]} absent the codes that say "not published"
 */
export function sentOf(command, r, absent) {
  const refused = !!r.output && typeof r.output === 'object' && r.output.status === 'REFUSED';
  if ('output' in r && !refused) {
    const o = r.output;
    if (!o || typeof o !== 'object' || (o.status === 'READ' && o.output == null))
      return { command, ok: false, state: 'refused', code: 'RUN_UNFINISHED' };
    if (o.contractId === 'agent-occurrence.v1' && (o.status !== 'KEPT' || (o.command && o.command !== command)))
      return { command, ok: false, state: 'refused', code: 'AGENT_OCCURRENCE_INVALID' };
    return { command, ok: true, conversationId: o.conversationId ?? null, projectId: o.projectId ?? null };
  }
  const code = refused ? r.output.detail ?? r.output.code ?? 'REFUSED' : r.code ?? null;
  return { command, ok: false, state: !refused && absent.includes(code) ? 'absent' : 'refused', code };
}

/**
 * Refresh membership after arrangements even if the conversation stream is live. Otherwise the stream supplies changes, or the list,
 * and the open conversation, for every command that changes a conversation; a file kept changes none.
 * @param {any} S @param {string} command
 */
export const rereadOf = (S, command) => S.link.state === 'live' || command === 'keep-agent-attachment'
  ? { list: command === ARRANGE, conversation: null }
  : { list: true, conversation: S.conv?.conversationId ?? S.at ?? null };

/** The stream dropped: the cursor holds, and the live line says when it last heard. @param {any} S */
export const lost = (S) => (S.link.state === 'live' ? { ...S, link: { state: 'lost', code: null, lost: S.now } } : S);

/** @param {any} S @param {(t: any) => any} f @param {string} turnId */
const withTurn = (S, turnId, f) => ({ ...S, conv: { ...S.conv, turns: S.conv.turns.map((/** @type {any} */ t) => (t.turnId === turnId ? f(t) : t)) } });

/**
 * A project's page, opened: nothing of a conversation is open, and what the person sends there starts a conversation in it. The list, the
 * stream and what was read stay. @param {any} S @param {string} id
 */
export const toProject = (S, id) => ({ ...S, at: null, project: id, conv: null, read: { state: 'fresh', code: null }, asked: [], pending: null, refused: null,
  creating: null, menu: null, naming: null, screen: freshScreen() });

/**
 * One occurrence of the stream. A line lands in its turn in order of its second, once (a repeated line changes nothing); a turn starts or
 * changes, keeping the lines it has; the queue stands as sent; a conversation's title, working state and project go to the list, and a
 * project made or changed too, its page opening when it is the one the person just made; `live` ends a resumed stream's catching up, and
 * what it recovered is said.
 * @param {any} S @param {{ event: string, id: string, data: any }} ev
 */
export function apply(S, ev) {
  const d = ev.data ?? {}, next = { ...S, cursor: ev.id };
  if (ev.event === 'live') return { ...next, recovered: next.recovering ?? next.recovered, recovering: null };
  if (ev.event === 'project') {
    const has = S.list.projects.some((/** @type {any} */ p) => p.projectId === d.projectId);
    const projects = has ? S.list.projects.map((/** @type {any} */ p) => (p.projectId === d.projectId ? { ...p, ...d } : p)) : [d, ...S.list.projects];
    const made = { ...next, list: { ...S.list, projects } };
    return S.creating?.runId === d.projectId ? toProject(made, d.projectId) : made;
  }
  if (ev.event === 'conversation') {
    const has = S.list.items.some((/** @type {any} */ i) => i.id === d.conversationId);
    const row = (/** @type {any} */ i) => ({ ...i, title: d.title, working: d.working, project: 'project' in d ? d.project : i.project ?? null });
    const items = has ? S.list.items.map((/** @type {any} */ i) => (i.id === d.conversationId ? row(i) : i)) : [row({ id: d.conversationId }), ...S.list.items];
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
    // A status the resumed stream brought is an update the person missed, as a line is: both are counted until the stream is live.
    const said = !!next.recovering && d.turn.status != null && d.turn.status !== has?.status;
    const recovering = said ? { ...next.recovering, [turn.turnId]: (next.recovering[turn.turnId] ?? 0) + 1 } : next.recovering;
    return { ...next, pending, recovering, asked: unheld(S.asked, [turn]), conv: { ...S.conv, turns }, seen: { ...S.seen, [turn.turnId]: S.now } };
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

/** The commands whose run is a turn of the conversation: a message, and a file read into circuits (commands.json `reads`). @param {any} W */
const turnsOf = (W) => new Set(['send-agent-message', ...W.commands.commands.filter((/** @type {any} */ c) => c.reads).map((/** @type {any} */ c) => c.id)]);
/** The command that arranges conversations and projects. */
const ARRANGE = 'arrange-agent-conversation';

/**
 * The command a file starts a turn with, by the extensions each command reads (commands.json `reads`), or null: a message.
 * @param {any} W @param {string} name
 */
const readerOf = (W, name) => {
  const ext = /\.[^.]+$/.exec(String(name).toLowerCase())?.[0] ?? '';
  return W.commands.commands.find((/** @type {any} */ c) => c.reads?.includes(ext))?.id ?? null;
};

/**
 * The commands a message sends: its file kept first, then the message; a message that starts a turn with a code file or a repository is
 * read into circuits instead (read-code-into-circuit, read-repository-into-circuits), naming the file kept by its digest. One sent from a
 * project's page starts its conversation in that project.
 * @param {any} S @param {any} W @param {string} messageId @param {string} text @param {string} as
 */
function messageOf(S, W, messageId, text, as) {
  const attach = S.screen.attach;
  const send = [];
  if (attach) send.push({ command: 'keep-agent-attachment', request: { name: attach.name, digest: attach.digest, size: attach.size, mediaType: attach.type ?? null } });
  const conversationId = S.conv?.conversationId ?? S.at ?? null;
  const project = !conversationId && S.project ? { project: S.project } : {};
  const reader = attach && as === 'turn' ? readerOf(W, attach.name) : null;
  if (reader) send.push({ command: reader, request: { conversationId, messageId, text, file: { name: attach.name, digest: attach.digest }, ...project } });
  else send.push({ command: 'send-agent-message', request: { conversationId, messageId, text, attach: attach ? { name: attach.name, digest: attach.digest } : null, as, about: aboutOf(S), ...project } });
  return send;
}

/**
 * One command. The person's: typing, sending (a new turn, a steer of the running one, or a follow-up queued behind it), an approval,
 * opening a line, the latest, stop and resume, taking back a queued message, a file and the menus; a project made, and a conversation
 * moved into one or out. The page's: an admission's outcome (`admitted`, `sent`) and the clock (`tick`), each stamped with the time it came
 * at (`now`). A command the catalogue must carry out is named in `send`; the screen changes once the stream or a read says it did, except
 * that a message that starts a turn is drawn at once as the person's turn, SideFX working on it, until the conversation's read holds it,
 * and a steer or a follow-up waits under the composer while it is sent. A message not sent comes back to the composer.
 * An archiving or a restoring is sent beside the rest (`aside`), and its outcome comes back as `arranged`.
 * @param {any} S @param {any} c @param {any} W @returns {{ S: any, send?: { command: string, request: any }[], aside?: { command: string, request: any }[], place?: { project: string | null, file: string, text: string } }}
 */
export function step(S, c, W) {
  if (c.tick != null) return { S: { ...S, now: Number(c.tick) } };
  // The page stamps the person's word and an admission's news with the time it came at.
  if (c.now != null) S = { ...S, now: Number(c.now) };
  const TURNS = turnsOf(W);
  // A word the person writes for a repair (the dock's draft fields) is the dock's, never the composer's.
  if (c.form && Object.keys(c.form).some((k) => k.startsWith('rp-'))) return { S: { ...S, repair: { ...(S.repair ?? {}), form: { ...(S.repair?.form ?? {}), ...c.form } } } };
  if (c.repair) {
    // A repair approved on a program not yet declared is the person's message to its conversation: the turn writes it at the next revision.
    // It is drawn once the stream or the conversation's read holds it, as the dock's word, never the composer's.
    const r = repairStep(S, W, c.repair), id = r.S.conv?.conversationId;
    if (!r.mend || !id) return { S: r.S };
    const text = `${fill(W.surface.repair.mend, { caps: r.mend.caps })}\n\`\`\`${valuesOf(W.languages.languages)}\n${JSON.stringify(r.mend.edits, null, 2)}\n\`\`\``;
    return { S: r.S, send: [{ command: 'send-agent-message', request: { conversationId: id, messageId: String(c.messageId), text, attach: null, as: busyOf(lastOf(r.S)) ? 'steer' : 'turn', about: null } }] };
  }
  if (c.form && 'code' in c.form) return { S: { ...S, codeName: String(c.form.code) } };
  if (c.form && 'project' in c.form) return { S: { ...S, naming: String(c.form.project) } };
  if (c.form) return { S: withScreen(S, (s) => ({ ...s, draft: String(c.form.prompt ?? s.draft) })) };
  if (c.newProject) return { S: { ...S, menu: 'project-new', naming: '' } };
  if (c.pick) return { S: { ...S, menu: null, tidied: null, untidied: null, picking: c.pick === 'stop' ? null : c.pick === 'start' ? [] : c.pick === 'all' ? S.list.items.filter((/** @type {any} */ i) => !archivedOf(S, i) && !i.working && !(i.project && S.list.projects.some((/** @type {any} */ p) => p.projectId === i.project))).map((/** @type {any} */ i) => i.id)
    : (S.picking ?? []).includes(c.pick.id) ? S.picking.filter((/** @type {string} */ x) => x !== c.pick.id) : [...(S.picking ?? []), String(c.pick.id)] } };
  if ('showArchived' in c) return { S: { ...S, menu: null, showArchived: !!c.showArchived } };
  // Archived or restored, one or many: gone from where it stood at once, each sent beside whatever else is being sent, and put back if it isn't kept.
  if (c.archive) {
    const to = !!c.archive.to, ids = c.archive.ids.map(String);
    if (!ids.length) return { S };
    return { S: { ...S, menu: null, picking: null, untidied: null, tidied: to ? ids : null, arranging: { ...S.arranging, ...Object.fromEntries(ids.map((/** @type {string} */ id) => [id, { to, done: false }])) } },
      aside: ids.map((/** @type {string} */ id) => ({ command: ARRANGE, request: { conversationId: id, archived: to } })) };
  }
  if (c.arranged) {
    const { id, to, ok, code } = c.arranged;
    // Asked again the other way meanwhile: the later ask stands.
    if (S.arranging[id]?.to !== to) return { S };
    if (c.arranged.asked) return { S: { ...S, arranging: { ...S.arranging, [id]: { ...S.arranging[id], asked: true } } } };
    if (ok) return { S: { ...S, arranging: { ...S.arranging, [id]: { to, done: true, asked: true } }, list: { ...S.list, items: S.list.items.map((/** @type {any} */ i) => (i.id === id ? { ...i, archived: to } : i)) } } };
    const { [id]: _, ...arranging } = S.arranging, tidied = S.tidied?.filter((/** @type {string} */ x) => x !== id) ?? null;
    return { S: { ...S, arranging, tidied: tidied?.length ? tidied : null, untidied: { n: (S.untidied?.n ?? 0) + 1, code: code ?? '' } } };
  }
  if (c.create === 'project') {
    const name = String(S.naming ?? '').trim();
    if (!name || S.pending) return { S };
    const colors = W.look.projects.colors, color = colors[S.list.projects.length % colors.length];
    return { S: { ...S, menu: null, naming: null, refused: null, creating: { runId: null }, pending: { command: ARRANGE } }, send: [{ command: ARRANGE, request: { project: { name, color, start: 'empty', purpose: MAKER === 'agent' ? 'test' : 'work', maker: MAKER } } }] };
  }
  if (c.move) {
    if (S.pending) return { S: { ...S, menu: null } };
    const request = { conversationId: String(c.move.conversation), project: c.move.project ?? null };
    return { S: { ...S, menu: null, refused: null, pending: { command: ARRANGE } }, send: [{ command: ARRANGE, request }] };
  }
  if (c.send) {
    const s = S.screen, text = s.draft.trim();
    if ((!text && !s.attach) || S.pending || S.selecting) return { S };
    const t = lastOf(S), as = !busyOf(t) ? 'turn' : c.send === 'queue' ? 'queue' : 'steer';
    const messageId = String(c.messageId), words = text || s.attach?.name || '';
    const send = messageOf(S, W, messageId, words, as);
    // A message that starts a turn is drawn at once as the person's turn, SideFX working on it; a steer or a follow-up waits in the dock.
    // A new turn starts the count of updates a resumed stream recovered again; a steer or a follow-up keeps it on the turn it is about.
    const asked = as === 'turn' ? [...S.asked, { messageId, text: words, attach: s.attach?.name ?? null, at: S.now, runId: null, answered: null }] : S.asked;
    return { S: { ...S, refused: null, recovered: as === 'turn' ? {} : S.recovered, menu: null, asked, pending: { command: send[send.length - 1].command, messageId, text: s.draft, attach: s.attach }, screen: { ...s, draft: '', attach: null, follow: true, anchor: as === 'turn' ? null : s.anchor } }, send };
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
    // A creation run identifies its project. The stream may arrive before the admission response.
    if (a.command === ARRANGE && S.creating) {
      const runId = String(a.runId);
      return { S: S.list.projects.some((/** @type {any} */ p) => p.projectId === runId)
        ? toProject(S, runId) : { ...S, creating: { runId } } };
    }
    if (!TURNS.has(a.command) || was?.command !== a.command) return { S };
    return { S: { ...S, asked: S.asked.map((/** @type {any} */ x) => (x.messageId === was.messageId ? { ...x, runId: String(a.runId) } : x)) } };
  }
  if (c.sent) {
    const r = c.sent, was = S.pending;
    // A stop waits for the stream to say the turn stopped; a file kept before its message waits for the message.
    let next = { ...S, pending: r.ok && (r.command === 'stop-agent-turn' || r.command !== was?.command) ? was : null };
    // The conversation a first message started opens; one an arrangement moved stays where it was in the list.
    if (r.ok && r.conversationId && !S.at && r.command !== ARRANGE) next = { ...next, at: r.conversationId, project: null, read: { state: 'reading', code: null } };
    // A project made opens its page once the catalogue names it, if the stream has not opened it already.
    if (r.command === ARRANGE && next.creating) next = r.ok && r.projectId ? toProject(next, r.projectId) : r.ok ? next : { ...next, creating: null };
    // Answered, an asked turn waits for the conversation's read, its clock stopped, and its run's circuits are read again for what the run
    // did by its answer; not sent, it is no turn.
    if (TURNS.has(was?.command) && (r.command === was.command || !r.ok)) {
      const run = next.asked.find((/** @type {any} */ x) => x.messageId === was.messageId)?.runId;
      const circuits = run && next.circuits[run] ? { ...next.circuits, [run]: { ...next.circuits[run], again: true } } : next.circuits;
      next = { ...next, circuits, asked: r.ok ? next.asked.map((/** @type {any} */ x) => (x.messageId === was.messageId ? { ...x, answered: S.now } : x)) : next.asked.filter((/** @type {any} */ x) => x.messageId !== was.messageId) };
    }
    if (!r.ok) {
      next = { ...next, refused: { command: r.command, state: r.state, code: r.code ?? null, ...(r.runId ? { runId: r.runId } : {}) } };
      // Preserve the draft without resubmitting. An admitted run may still complete after the stream closes.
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
  // A run's circuits, or an output that could not be read, read again on the person's word.
  if (c.redraw) return { S: { ...S, circuits: Object.fromEntries(Object.entries(S.circuits).filter(([k]) => k !== String(c.redraw))) } };
  if (c.reread) return { S: { ...S, outputs: Object.fromEntries(Object.entries(S.outputs).filter(([k]) => k !== String(c.reread))) } };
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
  if (c.selecting !== undefined) return { S: { ...S, selecting: c.selecting, menu: null } };
  if (c.attachmentFailed) return { S: { ...withScreen(S, (s) => ({ ...s, attach: null })), selecting: false, refused: { state: 'local', code: 'ATTACHMENT_UNREADABLE' } } };
  if (c.attach) return { S: { ...withScreen(S, (s) => ({ ...s, attach: c.attach })), selecting: false, menu: null, refused: S.refused?.state === 'local' ? null : S.refused } };
  if (c.example != null) {
    // An example the page is handed puts its words in the composer, with the file it attaches.
    const x = (W.examples ?? []).find((/** @type {any} */ e) => e.id === String(c.example));
    return x ? { S: { ...withScreen(S, (s) => ({ ...s, draft: x.text, attach: x.attach ?? s.attach })), menu: null } } : { S };
  }
  if (c.detach) return { S: { ...withScreen(S, (s) => ({ ...s, attach: null })), selecting: false, refused: S.refused?.state === 'local' ? null : S.refused } };
  // A block of code the conversation holds, put in a project (or a new one, project null): the page carries it there, where it is added and kept.
  if (c.addCode) {
    const b = codeIn(S, W, c.addCode.turn, c.addCode.line, Number(c.addCode.n)), file = (S.codeName ?? b?.file ?? '').trim().replace(/^\/+/, '');
    return b && PLACED.test(file) ? { S: { ...S, menu: null, codeName: null }, place: { project: c.addCode.project ?? null, file, text: `${b.text}\n` } } : { S };
  }
  if (c.menu !== undefined) {
    const menu = S.menu === c.menu ? null : c.menu;
    return { S: { ...S, menu, codeName: null, naming: menu === 'project-new' ? S.naming ?? '' : null } };
  }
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

/** Words that hold a fenced block of code (```name … ```), drawn in colour (js/syntax.js proseOf). */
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
  if (r.state === 'local') return r.code === 'ATTACHMENT_UNREADABLE' ? W.surface.page.unreadable : fill(W.surface.page.breaks, { code: r.code });
  const P = W.surface.page, why = W.commands.commands.find((/** @type {any} */ c) => c.id === r.command)?.why ?? '';
  if (r.runId && r.code === 'RUN_UNFINISHED') return fill(P.unconfirmed, { command: r.command });
  // Admitted, and answered with what its contract doesn't allow: it may have been kept, so it is never said that nothing was sent.
  if (r.runId && (r.code === 'ANSWER_DEPARTS_FROM_CONTRACT' || r.code === 'AGENT_OCCURRENCE_INVALID')) return fill(P.unheld, { command: r.command, code: r.code });
  return r.state === 'absent' ? fill(P.absent, { command: r.command, why }) : fill(P.refused, { command: r.command, code: r.code ?? '', why });
}

/** What the page says of the conversation's read: while it reads, or why it cannot draw it; nothing once it is read or new. @param {any} S @param {any} W */
function saidOf(S, W) {
  if (S.read.state === 'reading') return W.surface.page.reading;
  if (S.read.state === 'absent' || S.read.state === 'refused') return refusalOf(W, { command: 'read-agent-conversation', state: S.read.state, code: S.read.code });
  return null;
}

/** A project of the list, by its ID. @param {any} S @param {string | null} id */
const projectOf = (S, id) => (id ? S.list.projects.find((/** @type {any} */ p) => p.projectId === id) ?? null : null);
/** The project a conversation of the list is kept in. @param {any} S @param {string | null} id */
const keptIn = (S, id) => projectOf(S, S.list.items.find((/** @type {any} */ i) => i.id === id)?.project ?? null);
/** The project whose page is open: one at the address, before anything is sent from it. @param {any} S */
const pageProjectOf = (S) => (S.project && !S.at && !S.conv && !S.asked.length ? projectOf(S, S.project) : null);
/** A conversation as the list and a project's page draw it. @param {any} W @param {any} i */
const rowView = (W, i) => ({ id: i.id, title: i.title ?? W.surface.fresh, working: !!i.working });

/**
 * Whether a conversation is the one that keeps its project's files (Project's edits, page.js keepEdit): it begins with what an edit says. It
 * is the project's code, not something said, so it is listed as Code and counted as no conversation. @param {any} W @param {any} i
 */
const keepsCode = (W, i) => !!i.project && [W.frontendIde.tree.kept.wrote, W.frontendIde.tree.kept.dropped].some((said) => {
  const [before, after] = said.split('{file}'), t = String(i.title ?? '');
  return t.startsWith(before) && /^([A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+…?$/.test(t.slice(before.length).replace(after || /$^/, ''));
});
/** A project's code, in Project; with none named, the list of them. @param {string | null} id */
const codeHref = (id) => frontendAddress({ screen: 'ide', ide: id ? { project: id } : null, conversation: null });
/**
 * What the shell's list holds: the person's conversations in no project, their projects each with its code and its conversations, and what
 * the page says of its read. @param {any} S @param {any} W @param {{ code: string | null } | null} [inCode] in Frontend kernel, the project
 * whose code is open: there a project chosen opens its code, as elsewhere it opens its page
 */
export function listOf(S, W, inCode = null) {
  const P = W.surface.page, Sd = W.surface.side, page = pageProjectOf(S), current = S.conv?.conversationId ?? S.at ?? null;
  // @capability:find-project.v1 @scenario:list-beside-conversations
  // The engineer's work is listed, their tests stand together, and what is archived or a draft is found in Project code.
  const placeOf = placesOf(S.list.projects), projects = S.list.projects.filter((/** @type {any} */ p) => placeOf(p) === 'work'), tests = S.list.projects.filter((/** @type {any} */ p) => placeOf(p) === 'tests');
  const has = new Set(S.list.projects.map((/** @type {any} */ p) => p.projectId));
  /** A conversation's row, with its menu: moving it into each project, out of its own, or making a new project. @param {any} i */
  const row = (i) => {
    const r = rowView(W, i), project = has.has(i.project) ? i.project : null, key = `conv:${i.id}`;
    const moves = [...projects, ...tests].map((/** @type {any} */ p) => (p.projectId === project ? { label: p.name, color: p.color, here: Sd.current }
      : { label: p.name, color: p.color, t: `move:${i.id}:${p.projectId}`, do: { move: { conversation: i.id, project: p.projectId } } }));
    const archive = { label: fill(Sd.archiveOne, { title: r.title }), t: `archive:${i.id}`, do: { archive: { ids: [i.id], to: true } } };
    // While the person selects, a row is ticked where it would open.
    if (S.picking) return { id: r.id, label: r.title, working: r.working, pick: { label: fill(Sd.pick, { title: r.title }), t: `pick:${i.id}`, do: { pick: { id: i.id } }, on: S.picking.includes(i.id) } };
    const remove = project ? { label: fill(Sd.remove, { project: projectOf(S, project)?.name ?? '' }), t: `move:${i.id}:none`, do: { move: { conversation: i.id, project: null } } } : null;
    return { id: r.id, label: r.title, working: r.working, archive,
      menu: { label: fill(Sd.options, { title: r.title }), t: `menu:${key}`, do: { menu: key }, open: S.menu === key, title: Sd.move, moves, remove,
        fresh: { label: Sd.newProject, t: 'act:new-project-menu', do: { newProject: true } } } };
  };
  const here = S.list.items.filter((/** @type {any} */ i) => !archivedOf(S, i)), away = S.list.items.filter((/** @type {any} */ i) => archivedOf(S, i));
  const items = here.filter((/** @type {any} */ i) => !has.has(i.project)).map(row);
  const groups = projects.map((/** @type {any} */ p) => {
    const rows = here.filter((/** @type {any} */ i) => i.project === p.projectId && !keepsCode(W, i)).map(row);
    const isPage = inCode ? inCode.code === p.projectId : page?.projectId === p.projectId;
    return { id: p.projectId, label: p.name, color: p.color, count: rows.length, counted: fill(Sd.count, { n: rows.length }), show: fill(Sd.showProject, { project: p.name }),
      current: isPage, open: isPage || keptIn(S, current)?.projectId === p.projectId, t: `project:${p.projectId}`, items: rows, empty: Sd.emptyProject,
      ...(inCode ? { href: codeHref(p.projectId) } : {}), code: { id: `code-${p.projectId}`, label: Sd.code, glyph: W.frontendIde.view.glyph, href: codeHref(p.projectId), current: inCode?.code === p.projectId } };
  });
  if (tests.length) groups.push({ id: 'tests', label: Sd.tests, color: 'indigo', count: tests.length, counted: fill(Sd.testsCount, { n: tests.length }), show: Sd.showTests, current: false,
    open: tests.some((/** @type {any} */ p) => p.projectId === inCode?.code), t: 'project:tests', href: codeHref(null),
    items: tests.map((/** @type {any} */ p) => ({ id: `code-${p.projectId}`, label: p.name, glyph: W.frontendIde.view.glyph, href: codeHref(p.projectId), current: inCode?.code === p.projectId })) });
  const name = S.naming ?? '';
  const naming = S.menu === 'project-new' ? { value: name, label: Sd.newProject, placeholder: Sd.namePlaceholder, t: 'input:project', form: 'project',
    cancel: { label: Sd.cancel, t: 'act:cancel-project', do: { menu: 'project-new' } }, create: { label: Sd.create, t: 'act:create-project', do: { create: 'project' }, ready: !!name.trim() } } : null;
  const going = (S.tidied ?? []).filter((/** @type {string} */ id) => S.arranging[id] && !S.arranging[id].asked).length;
  const told = going ? fill(Sd.archiving, { n: going }) : S.untidied ? fill(Sd.archiveFailed, S.untidied) : S.tidied ? fill(Sd.archivedSaid, { n: S.tidied.length }) : '';
  const said = told ? told : S.list.state === 'reading' ? P.listReading : S.list.state === 'read' ? (items.length || groups.length || away.length ? '' : P.listNone)
    : refusalOf(W, { command: 'list-agent-conversations', state: S.list.state, code: S.list.code });
  // "No projects yet" only once the read has answered: while it reads, or when it couldn't, the list's own line says so.
  return { items, groups: { label: Sd.projects, fresh: { label: Sd.newProject, t: 'act:new-project', do: { newProject: true } }, none: S.list.state === 'read' ? Sd.noProjects : '', items: groups, naming },
    // Clearing the list: select many and archive them together, take the last back, and the archived ones at its foot, each restorable.
    tidy: !here.length ? null : S.picking ? { bar: { label: Sd.select, all: { label: Sd.selectAll, t: 'pick:all', do: { pick: 'all' } }, stop: { label: Sd.cancel, t: 'pick:stop', do: { pick: 'stop' } },
      go: { label: fill(Sd.archiveMany, { n: S.picking.length }), t: 'archive:picked', do: { archive: { ids: S.picking, to: true } }, ready: S.picking.length > 0 } } } : { start: { label: Sd.select, t: 'pick:start', do: { pick: 'start' } } },
    undo: S.tidied && !S.untidied ? { label: Sd.undo, t: 'archive:undo', do: { archive: { ids: S.tidied, to: false } } } : null,
    away: away.length && !S.picking ? { label: Sd.archived, count: away.length, open: S.showArchived, t: 'act:archived', do: { showArchived: !S.showArchived },
      items: S.showArchived ? away.map((/** @type {any} */ i) => { const title = rowView(W, i).title; return { id: i.id, label: title, restore: { label: fill(Sd.restoreOne, { title }), t: `restore:${i.id}`, do: { archive: { ids: [i.id], to: false } } } }; }) : [] } : null,
    current: page ? null : current, said };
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
  const messages = [said];
  if (c.pending?.length) messages.push(fill(C.pending, { names: c.pending.join(', ') }));
  for (const [name, why] of Object.entries(c.refused ?? {})) messages.push(fill(C.missing, { name, why }));
  return { open, state: c.state, said: messages.filter(Boolean).join(' ') || null, full };
}

/** What the screen draws, as data. @param {any} S @param {any} W */
export function viewOf(S, W) {
  const turns = S.conv?.turns ?? [], t = turns.at(-1) ?? null, busy = busyOf(t), s = S.screen;
  const asked = unheld(S.asked, turns), n = turns.length + asked.length;
  const P = pageProjectOf(S), K = P ? null : keptIn(S, S.conv?.conversationId ?? S.at ?? null);
  const page = P ? { id: P.projectId, name: P.name, color: P.color, conversations: S.list.items.filter((/** @type {any} */ i) => i.project === P.projectId && !archivedOf(S, i) && !keepsCode(W, i)).map((/** @type {any} */ i) => rowView(W, i)),
    repo: P.repository?.repo ?? null, revision: P.repository?.revision ?? null } : null;
  return {
    title: page ? page.name : S.conv?.title ?? W.surface.fresh,
    empty: !n && !page,
    // A new conversation's read is said by the turn the person asked in it.
    said: asked.length && S.read.state === 'reading' ? null : saidOf(S, W),
    page,
    crumb: K ? { id: K.projectId, name: K.name, color: K.color } : null,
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
    composer: { draft: s.draft, attach: s.attach?.name ?? null, busy, canSend: !!(s.draft.trim() || s.attach) && !S.pending && !S.selecting, stoppable: t?.state === 'running' && !S.pending, sending: turnsOf(W).has(S.pending?.command) },
    link: S.link.state === 'live' ? 'live' : S.link.state === 'lost' ? 'interrupted' : S.link.state === 'none' ? 'connecting' : 'unavailable',
    linkSaid: S.link.state === 'absent' || S.link.state === 'refused' ? refusalOf(W, { command: 'follow-agent-conversations', state: S.link.state, code: S.link.code }) : null,
    refused: S.refused ? refusalOf(W, S.refused) : null,
    refusedRun: S.refused?.runId ?? null,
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
  // A circuit drawn in the node: each part opens, under the node, what it holds (js/program.js revealOf); its commands name the node's key.
  const part = `${key}/part:`;
  const reveals = node.reveal ? [...open].filter((k) => k.startsWith(part) && !k.slice(part.length).includes('/')).map((k) => { const r = node.reveal(k.slice(part.length)); return disclose(k, `${icon('chev-right', 'wb-i-xs ca-chev')}<span>${esc(r.word)}</span>`, r.body, true, 'ca-rel'); }).join('') : '';
  return `${node.body.split(KEY).join(key)}${reveals}${node.more.map((/** @type {any} */ r) => { const k = `${key}/${r.id}`, on = open.has(k); return disclose(k, `${icon('chev-right', 'wb-i-xs ca-chev')}<span>${esc(r.word)}</span>`, on ? drawNode(r.node(), k, open) : '', on, 'ca-rel'); }).join('')}`;
}

/** @typedef {{ as: string, run: string }} Wanted */

/**
 * What a drawing reads and says while it reads: each output a run answered, from the state, or null while it is read (asked for once, in
 * `wanted`); and what a part says meanwhile, or why the output could not be read, with the way to read it again.
 * @param {any} S @param {any} W @param {any} turn @param {string | null} key @param {Wanted[]} wanted
 */
function ctxOf(S, W, turn, key, wanted) {
  const I = W.surface.inspect, Pw = W.surface.program;
  /** @param {string} as @param {string | null | undefined} run */
  const read = (as, run) => {
    if (!run) return null;
    const o = S.outputs[run];
    if (!o) { if (!wanted.some((x) => x.run === run)) wanted.push({ as, run }); return null; }
    return o.state === 'read' ? o.doc : null;
  };
  /** @param {string} run */
  const wait = (run) => {
    const o = S.outputs[run], program = (o?.as ?? wanted.find((x) => x.run === run)?.as) === 'program';
    if (o?.state === 'refused') return { body: `${saidHtml(fill(program ? Pw.refused : I.refused, { code: o.code ?? '' }))}<p class="ca-circuit-to">${btn(`reread:${key ?? run}`, { reread: run }, `${icon('refresh', 'wb-i-xs')}<span>${esc(W.surface.circuit.again)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm')}</p>`, more: [] };
    return { body: saidHtml(program ? Pw.reading : I.reading), more: [] };
  };
  /** Every program the page has read: the world a fixture runs in and the capability operator reaches. */
  const programs = () => Object.values(S.outputs).filter((/** @type {any} */ o) => o.as === 'program' && o.state === 'read').map((/** @type {any} */ o) => o.doc);
  return { W, L: W.languages.languages, cm: W.cm ?? null, turn, key, read, wait, programs };
}

/**
 * What a line about an attached code file or a repository opens onto, read from the outputs of the runs its object names: a part of a
 * program (js/program.js), a repository's part (js/repo.js) or a codebase's reuse (js/reuse.js). Null for any other object.
 * @param {any} ctx @param {any} o
 */
function objectNode(ctx, o) {
  if (PROGRAM_KINDS.has(o.kind) && o.program) {
    const P = ctx.read('program', o.program);
    if (!P) return ctx.wait(o.program);
    if (o.revision != null && !P.revisions.some((/** @type {any} */ r) => r.n === o.revision)) {
      return { body: saidHtml(fill(ctx.W.surface.inspect.missingRevision, { n: o.revision })), more: [] };
    }
    if (!ctx.cm) return { body: saidHtml(ctx.W.surface.program.reading), more: [] };
    return programNode(o, withProgram(ctx, P)) ?? { body: `<p class="ca-p ca-quiet">${esc(ctx.W.surface.inspect.nothing)}</p>`, more: [] };
  }
  if (REPO_KINDS.has(o.kind) && o.repo) return repoNode(o, ctx) ?? { body: `<p class="ca-p ca-quiet">${esc(ctx.W.surface.inspect.nothing)}</p>`, more: [] };
  if (REUSE_KINDS.has(o.kind) && o.repo) return reuseNode(o, ctx) ?? { body: `<p class="ca-p ca-quiet">${esc(ctx.W.surface.inspect.nothing)}</p>`, more: [] };
  return null;
}

/**
 * The declaration at the revision a line pins, read by its digest with read-declaration once it is opened, and asked for once (in `wanted`):
 * its revision among its object's, whether the estate's current model selects it, the revision before it, its size, and its document in
 * colour. Until it is read it says so; the estate holding no generation with that digest says that; a read the catalogue does not publish is
 * not available yet; any other refusal is said with its code and the way to read it again.
 * @param {any} S @param {any} W @param {any} pin @param {string} key @param {Wanted[]} wanted
 */
function declarationHtml(S, W, pin, key, wanted) {
  const digest = pin.digest;
  const I = W.surface.inspect, o = S.outputs[digest];
  if (!o) { if (!wanted.some((x) => x.run === digest)) wanted.push({ as: 'declaration', run: digest }); return saidHtml(I.reading); }
  if (o.state === 'reading') return saidHtml(I.reading);
  if (o.state === 'refused') {
    if (o.code === 'DECLARATION_NOT_FOUND') return `<p class="ca-p ca-quiet">${esc(I.declarationMissing)}</p>`;
    if (W.commands.absent.includes(o.code)) return `<p class="ca-p ca-quiet">${esc(refusalOf(W, { command: 'read-declaration', state: 'absent', code: o.code }))}</p>`;
    return `${saidHtml(fill(I.refused, { code: o.code ?? '' }))}<p class="ca-circuit-to">${btn(`reread:${key}`, { reread: digest }, `${icon('refresh', 'wb-i-xs')}<span>${esc(W.surface.circuit.again)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm')}</p>`;
  }
  const d = o.doc, L = W.languages.languages;
  // A line may describe a part of a declaration. When it names the declaration itself,
  // its identity must agree too. Never show a different generation under the pinned label.
  if (d.digest !== digest || (pin.revision != null && pin.revision !== d.revision)
      || (pin.kind === d.kind.toLowerCase() && pin.id !== d.id)) return saidHtml(I.mismatch);
  const rows = [[I.kind, d.kind], [I.revision, fill(I.revisionOf, { n: d.revision, of: d.revisions })], [I.selected, d.current ? I.selectedYes : I.selectedNo],
    [I.before, d.follows ?? I.first], [I.size, fill(I.bytes, { n: d.bytes.toLocaleString('en-US') })]];
  return `${kv(rows.map(([k, v]) => [String(k), String(v)]))}${d.declaration != null ? codeOf(L, d.declaration) : textOf(L, valuesOf(L), String(d.text ?? ''))}`;
}

/**
 * What a line opens onto, one level at a time: the object it names by identity, revision and digest, and the run whose evidence it rests
 * on, which opens in Explorer. The declaration at that revision is read by its digest with read-declaration, only once it is opened. A part
 * of an attached code file or a repository opens onto what its runs answered instead.
 * @param {any} S @param {any} W @param {any} t @param {any} e @param {string} key @param {Set<string>} open @param {Wanted[]} wanted
 */
function insideOf(S, W, t, e, key, open, wanted) {
  const node = e.object ? objectNode(ctxOf(S, W, t, key, wanted), e.object) : null;
  if (node) return drawNode(node, key, open);
  const I = W.surface.inspect, T = W.surface.thread, o = e.object, parts = [];
  if (o) {
    if (o.inspection) {
      const detail = inspectionNode(ctxOf(S, W, t, key, wanted), e, conversationHref(S.conv.conversationId));
      parts.push(drawNode(detail, key, open));
    } else parts.push(saidHtml(I.unlinked));
    parts.push(kv([[I.kind, o.kind], [I.id, o.id], ...(o.revision != null ? [[I.revision, fill(T.revision, { n: o.revision })]] : []), ...(o.digest ? [[I.digest, o.digest]] : [])].map(([k, v]) => [String(k), String(v)])));
    if (o.digest) {
      const k = `${key}/declaration`, word = o.revision != null ? fill(I.declaration, { n: o.revision }) : I.object, on = open.has(k);
      parts.push(disclose(k, `${icon('chev-right', 'wb-i-xs ca-chev')}<span>${esc(word)}</span>`, on ? declarationHtml(S, W, o, k, wanted) : '', on, 'ca-rel'));
    }
  }
  if (e.run) parts.push(runLink(W, e.run));
  return parts.length ? parts.join('') : `<p class="ca-p ca-quiet">${esc(I.nothing)}</p>`;
}

/** A script's path in a project. */
const PLACED = /^([A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.m?js$/;
/** The name a block of code suggests for its file: the path its fence or its first comment names, else the one a project starts from. @param {any} W @param {{ info: string, text: string }} b */
const fileOf = (W, b) => [b.info.trim().split(/\s+/)[1], /^\s*(?:\/\/|\/\*)\s*([\w./-]+\.m?js)\b/.exec(b.text)?.[1]].find((x) => x && PLACED.test(x)) ?? W.frontendIde.start.file;
/** One block of code of a line, by its number. @param {any} S @param {any} W @param {string} turn @param {string} line @param {number} n */
function codeIn(S, W, turn, line, n) {
  const l = S.conv?.turns.find((/** @type {any} */ t) => t.turnId === turn)?.lines.find((/** @type {any} */ x) => x.lineId === line);
  /** @type {any} */ let found = null;
  proseOf(W.languages.languages, l?.words ?? '', (i, b) => { if (i === n) found = { ...b, file: fileOf(W, b) }; return ''; });
  return found;
}
/**
 * Under a script the conversation holds: Add to project. Open, it asks the file's name and which project, this conversation's own first, or
 * a new one. @param {any} S @param {any} W @param {any} t @param {any} e
 */
const addCode = (S, W, t, e) => (/** @type {number} */ n, /** @type {{ language: string, info: string, text: string }} */ b) => {
  const A = W.surface.thread.addCode, key = `code:${t.turnId}/${e.key}/${n}`, open = S.menu === key;
  // A project takes what it starts from: a script.
  if (b.language !== languageOf(W.languages.languages, W.frontendIde.start.file)) return '';
  const own = S.list.items.find((/** @type {any} */ i) => i.id === S.conv?.conversationId)?.project ?? null, name = S.codeName ?? fileOf(W, b), bad = !PLACED.test(name.trim());
  const at = (/** @type {string | null} */ project) => ({ addCode: { turn: t.turnId, line: e.key, n, project } });
  const projects = [...S.list.projects].sort((/** @type {any} */ x, /** @type {any} */ y) => Number(y.projectId === own) - Number(x.projectId === own));
  const pop = !open ? '' : `<div class="ca-place" role="group" aria-label="${esc(A.label)}"><label><span>${esc(A.file)}</span><input data-t="input:code" data-form="code" value="${esc(name)}" aria-invalid="${bad}" spellcheck="false"></label>${bad ? `<small>${esc(A.bad)}</small>` : ''}<p>${esc(A.where)}</p><div class="ca-places">${projects.map((/** @type {any} */ p) => btn(`place:${p.projectId}`, at(p.projectId), `${icon('folder', 'wb-i-sm')}<span>${esc(p.name)}</span>`, `wb-btn wb-btn-quiet wb-btn-sm wb-pc-${esc(p.color)}`, '', bad)).join('')}${btn('place:new', at(null), `${icon('folder-plus', 'wb-i-sm')}<span>${esc(A.fresh)}</span>`, 'wb-btn wb-btn-quiet wb-btn-sm', '', bad)}</div></div>`;
  return `<div class="ca-code-do">${btn(key, { menu: key }, `${icon('folder-plus', 'wb-i-xs')}<span>${esc(A.label)}</span>`, 'wb-btn wb-btn-quiet wb-btn-sm')}</div>${pop}`;
};

/** One shown occurrence of a turn. @param {any} S @param {any} W @param {any} t @param {any} v the occurrence's view @param {boolean} answered @param {Wanted[]} wanted */
function entryHtml(S, W, t, v, answered, wanted) {
  const T = W.surface.thread, e = occurrencesOf(t).find((x) => x.key === v.id);
  const open = new Set(S.screen.open);
  const rev = v.revision != null ? `<span class="ca-rev" data-rev="${v.revision}">${esc(fill(T.revision, { n: v.revision }))}</span>` : '';
  const before = v.before ? ' data-before="1"' : '';
  const tag = `data-entry="${esc(v.key)}"`;
  const inner = () => insideOf(S, W, t, e, v.key, open, wanted);
  switch (v.kind) {
    case 'say':
      // Words with a fenced block draw it in colour, in the profile its fence names.
      if (!v.inspectable) return FENCE.test(v.words) ? `<div class="ca-words" ${tag}${before}>${proseOf(W.languages.languages, v.words, addCode(S, W, t, e))}</div>` : `<p class="ca-say" ${tag}${before}>${esc(v.words)}</p>`;
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `<span class="ca-prose">${esc(v.words)}</span>${icon('chev-right', 'wb-i-xs ca-chev')}`, v.open ? inner() : '', v.open, 'ca-say-d')}</div>`;
    case 'did':
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(v.words)}</span>${rev}`, v.open ? inner() : '', v.open, 'ca-did')}</div>`;
    case 'group': {
      const members = v.open ? e.members.map((/** @type {any} */ m, /** @type {number} */ i) => {
        const k = `${v.key}/m${i}`;
        return disclose(k, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(m.words)}</span>`, open.has(k) ? insideOf(S, W, t, m, k, open, wanted) : '', open.has(k), 'ca-did');
      }).join('') : '';
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(v.words)}</span><span class="ca-count">${e.members.length}</span>`, members, v.open, 'ca-did ca-group')}</div>`;
    }
    case 'difficulty':
      return `<div class="ca-difficulty" ${tag}${before}><p class="ca-say">${icon('finding', 'wb-i-xs')}<span>${esc(v.words)}</span></p>${v.inspectable ? disclose(v.key, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(T.attempts)}</span>`, v.open ? inner() : '', v.open, 'ca-did') : ''}</div>`;
    case 'pending':
      return `<div class="ca-pending" ${tag}><span class="wb-pulse wb-busy" aria-hidden="true"></span><span>${esc(v.words)}</span>${e.last ? `<small>${esc(fill(T.pendingLast, { last: e.last }))}</small>` : ''}</div>`;
    case 'decision': {
      // An approval that would declare a capability with a block-level finding is drawn with the finding, and not offered (the programs the
      // turn's lines name, as the page has read them).
      const ctx = ctxOf(S, W, t, v.key, []), runs = [...new Set(t.lines.map((/** @type {any} */ l) => l.object?.program).filter(Boolean))];
      const blocks = runs.map((run) => S.outputs[run]?.state === 'read' ? S.outputs[run].doc : null).filter(Boolean).flatMap((/** @type {any} */ P) => blockingOf(ctx, P));
      const cmd = { reply: { text: e.approve.reply } };
      return `<div class="ca-decision" ${tag}><p class="ca-say">${esc(v.words)}</p><p class="ca-consequence">${icon('info', 'wb-i-xs')}<span>${esc(e.consequence)}</span></p><div class="ca-decide">${btn(`approve:${v.key}`, cmd, `${icon('check', 'wb-i-xs')}<span>${esc(e.approve.word)}</span><span class="ca-rev">${esc(e.approve.revision)}</span>`, 'wb-btn wb-btn-accent wb-btn-sm', '', answered || !!S.pending || blocks.length > 0)}<span class="ca-quiet">${esc(answered ? T.answered : T.approveOr)}</span></div>${blocks.map((x) => `<p class="ca-refused" data-finding="${esc(x.rule)}">${icon('alert', 'wb-i-xs')}<span>${esc(x.words)}</span></p>`).join('')}</div>`;
    }
    case 'done':
      return `<div class="ca-done" ${tag}>${v.words ? (FENCE.test(v.words) ? proseOf(W.languages.languages, v.words, addCode(S, W, t, e)) : `<p class="ca-say">${esc(v.words)}</p>`) : ''}${(v.rows ?? []).map((/** @type {any} */ r) => `<p class="ca-done-row">${icon(/** @type {string} */ (DONE.find(([k]) => k === r.k)?.[1]), 'wb-i-xs')}<b>${esc(T.done[r.k])}</b><span>${esc(r.text)}</span></p>`).join('')}</div>`;
    case 'show':
      return `<div class="ca-show" ${tag}>${v.words ? `<p class="ca-say">${esc(v.words)}</p>` : ''}${inner()}</div>`;
    // A file read by rule, and one SEJ edit with who wrote its forms: compact lines of what was done, opened as a did line is.
    case 'reading':
    case 'forms':
      return `<div class="ca-entry" ${tag}${before}>${disclose(v.key, `${icon('chev-right', 'wb-i-xs ca-chev')}<span class="ca-line">${esc(v.words)}</span>${rev}`, v.open ? inner() : '', v.open, 'ca-did')}</div>`;
    // What Project kept in the project's conversation: a file written or dropped, a revision run, a finding, a live run's receipt. One quiet line each.
    case 'edit':
    case 'revision':
    case 'finding':
    case 'receipt':
      return `<p class="ca-say ca-quiet" ${tag}>${icon(v.kind === 'edit' ? 'file' : v.kind === 'revision' ? 'revision' : v.kind === 'finding' ? 'finding' : 'bolt', 'wb-i-xs')}<span>${esc(v.words)}</span></p>`;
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
function circuitHtml(S, W, tv, separate = false) {
  if (!tv.run) return '';
  const C = W.surface.circuit, K = tv.circuit, c = S.circuits[tv.run], key = `${tv.id}/circuit`;
  const maintain = `<a class="ca-run" href="/circuit/maintenance?run=${esc(encodeURIComponent(tv.run))}" data-t="maintain:${esc(tv.run)}">${icon('wand')}<span>${esc(C.maintain)}</span></a>`;
  const inside = `${K.said ? `<p class="ca-p ca-quiet" role="status">${esc(K.said)}</p>` : ''}${c?.svg ? `<div class="ca-circuit wb-surface${K.full ? ' is-full' : ''}" data-t="circuit:${esc(tv.run)}"${separate ? ' data-preserve-children' : ''}>${separate ? '' : String(c.svg).replace(/ data-cmd="[^"]*"/g, '')}</div>` : ''}<p class="ca-circuit-to">${(K.state === 'refused' || Object.keys(c?.refused ?? {}).length) ? btn(`again:${key}`, { redraw: tv.run }, `${icon('refresh', 'wb-i-xs')}<span>${esc(C.again)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm') : ''}${c?.svg ? btn(`size:${key}`, { open: `${key}/full` }, `${icon(K.full ? 'collapse' : 'expand', 'wb-i-xs')}<span>${esc(K.full ? C.fit : C.full)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm') : ''}${maintain}</p>`;
  const summary = `${icon('chev-right', 'wb-i-xs ca-chev')}${icon('network', 'wb-i-xs')}<span class="ca-line">${esc(C.open)}</span><span class="ca-rev">${esc(tv.run.slice(0, 8))}</span>`;
  return `<div class="ca-turn-run">${disclose(key, summary, inside, K.open, 'ca-did ca-circuit-d')}${runLink(W, tv.run)}</div>`;
}

/** An example's button: what it puts in the composer, sent as the page's own `example` command. @param {any} x @param {string} inner @param {string} cls */
const exampleBtn = (x, inner, cls) => btn(`example:${x.id}`, { example: x.id }, inner, cls);

/**
 * The composer's menu: the files it is handed to attach (W.files), a file from this computer of the kinds the composer takes (surface.json
 * composer.accept), and the examples it is handed (W.examples). The live page is handed no files or examples; a replay hands it the design's.
 * @param {any} W
 */
function plusMenu(W) {
  const C = W.surface.composer, files = W.files ?? [], examples = W.examples ?? [];
  const kept = files.map((/** @type {any} */ f) => btn(`attach:${f.id}`, { attach: { name: f.name, digest: f.digest, size: f.size, type: f.type ?? null } }, `${icon('clip', 'wb-i-sm')}<span class="wb-mi-text">${esc(f.name)}${f.about ? `<small>${esc(f.about)}</small>` : ''}</span>`, 'wb-mi')).join('');
  const tried = examples.length ? `<div class="wb-msep" role="separator"></div><p class="wb-mlabel">${esc(C.examples)}</p>${examples.map((/** @type {any} */ x) => exampleBtn(x, `${icon(x.glyph ?? 'sparkle', 'wb-i-sm')}<span class="wb-mi-text">${x.word ? `${esc(x.word)}<small>${esc(x.text)}</small>` : esc(x.text)}</span>`, 'wb-mi')).join('')}` : '';
  return `<div class="wb-pop wb-pop-wide ca-pop" role="menu"><p class="wb-mlabel">${esc(C.attach)}</p>${kept}<label class="wb-mi ca-local">${icon('file', 'wb-i-sm')}<span class="wb-mi-text">${esc(C.local)}<small>${esc(C.localSub)}</small></span><input type="file" data-t="input:file" accept="${esc(C.accept.join(','))}" hidden></label>${tried}</div>`;
}

/** The dock: the way back to the latest, what's queued, and the composer. @param {any} W @param {any} V */
function dock(W, V) {
  const C = W.surface.composer, T = W.surface.thread, K = V.composer;
  const latest = V.latest ? btn('act:latest', { latest: true }, `${icon('chev-down', 'wb-i-xs')}<span>${esc(T.latest)}</span>`, 'wb-btn wb-btn-ghost wb-btn-sm ca-latest') : '';
  const queue = V.queue.length ? `<div class="ca-queue" aria-label="${esc(T.queued)}">${V.queue.map((/** @type {any} */ q, /** @type {number} */ i) => `<div class="ca-queued">${icon('clock', 'wb-i-xs')}<span><b>${esc(q.unfolded ? T.unfolded : T.queued)}</b> ${esc(q.text)}</span>${btn(`unqueue:${i}`, { unqueue: i }, icon('x', 'wb-i-xs'), 'wb-icon-btn wb-sm', T.unqueue)}</div>`).join('')}</div>` : '';
  const attach = K.attach ? `<div class="ca-attached"><span class="wb-mchip">${icon('clip', 'wb-i-xs')}${esc(K.attach)}</span>${btn('act:detach', { detach: true }, icon('x', 'wb-i-xs'), 'wb-icon-btn wb-sm', C.detach)}</div>` : '';
  const menu = `<div class="wb-menu ca-menu${V.menu === 'plus' ? ' is-open' : ''}">${btn('act:plus', { menu: 'plus' }, icon('plus', 'wb-i-sm'), 'wb-round', C.add)}${V.menu === 'plus' ? plusMenu(W) : ''}</div>`;
  const { state, word } = linkOf(W, V.link);
  const chip = `<span class="wb-chip-btn wb-net-chip wb-state-${state}" title="${esc(V.linkSaid ?? C.chipTitle)}"><span class="wb-dot" aria-hidden="true"></span><b>${esc(W.surface.agent)}</b><span class="wb-chip-lbl">${esc(word)}</span></span>`;
  const stop = K.stoppable ? btn('act:stop', { stop: true }, `${icon('stop', 'wb-i-xs')}<span>${esc(C.stop)}</span>`, 'wb-btn wb-btn-quiet wb-btn-sm') : '';
  const queueBtn = K.busy && K.canSend ? btn('act:queue', { send: 'queue' }, `${icon('clock', 'wb-i-xs')}<span>${esc(C.queue)}</span>`, 'wb-btn wb-btn-quiet wb-btn-sm', C.queueTitle) : '';
  const hello = V.empty && !V.said ? `<div class="ca-hello"><h2>${esc(T.hello)}</h2></div>` : '';
  // An empty conversation offers the first example it is handed under the composer.
  const hint = V.empty && W.examples?.length ? `<div class="ca-hint">${exampleBtn(W.examples[0], esc(T.example), 'wb-btn wb-btn-quiet wb-btn-sm')}</div>` : '';
  // A message being sent as a turn says so on its turn; a steer or a follow-up says so here.
  const sending = K.sending && !V.turns.some((/** @type {any} */ t) => t.asked) ? `<p class="wb-dock-note" role="status">${esc(W.surface.page.sending)}</p>` : '';
  const refused = V.refused ? `<p class="ca-refused" role="alert">${icon('info', 'wb-i-xs')}<span>${esc(V.refused)}${K.draft ? ` ${esc(W.surface.page.kept)}` : ''}${V.refusedRun ? runLink(W, V.refusedRun) : ''}</span></p>` : '';
  const placeholder = K.busy ? C.placeholderBusy : V.page ? fill(C.placeholderProject, { project: V.page.name }) : C.placeholder;
  return `<div class="wb-dock">${hello}${latest}${queue}<form class="wb-composer ca-composer" data-t="form:prompt" onsubmit="return false">${attach}<label class="visually-hidden" for="ca-prompt">${esc(C.label)}</label><textarea class="wb-cmp-input" id="ca-prompt" data-t="input:prompt" data-form="prompt" rows="1" placeholder="${esc(placeholder)}">${esc(K.draft)}</textarea><div class="wb-cmp-bar">${menu}${chip}<span class="wb-grow"></span>${stop}${queueBtn}${btn('act:send', { send: 'steer' }, icon('arrow-up', 'wb-i-sm'), 'wb-send', K.busy ? C.steer : C.send, !K.canSend)}</div></form>${hint}${sending}${refused}<p class="wb-dock-note">${icon('shield', 'wb-i-xs')}<span>${esc(C.note)}</span></p></div>`;
}

/** A conversation's address. @param {string} id */
const conversationHref = (id) => `/circuit/agent?${new URLSearchParams({ conversation: id })}`;
/** A project's page's address. @param {string} id */
const projectHref = (id) => `/circuit/agent?${new URLSearchParams({ project: id })}`;
/** The mark of a conversation whose work goes on. @param {any} W */
const workingMark = (W) => `<span class="ca-conv-state is-working" role="img" aria-label="${esc(W.surface.side.working)}"></span>`;

/**
 * A project's page: what it is, the repository a conversation in it read, the circuit group read from it at its last revision with how much
 * of it was read by rule and the authorities that read it, and its conversations; its composer starts a conversation in it. The reading and
 * the group's programs are read once each, from the runs the project names, when the page is open.
 * @param {any} S @param {any} W @param {any} V @param {Wanted[]} wanted
 */
function projectPage(S, W, V, wanted) {
  const Pw = W.surface.projects, P = V.page, ctx = ctxOf(S, W, null, null, wanted);
  const R = P.repo ? ctx.read('repository', P.repo) : null;
  const stack = R ? R.stack.map((/** @type {any} */ x) => `<span class="wb-mchip">${esc(x.word)}</span>`).join('') : '';
  const source = R
    ? `<div class="ca-proj-src">${icon('archive', 'wb-i-sm')}<div><b>${esc(R.attachment.name)}</b><small>${esc(fill(Pw.sourceSub, { files: R.files.length, kb: Math.round(R.attachment.bytes / 102.4) / 10, programs: R.programs.length }))}</small></div><span class="wb-grow"></span><span class="ca-proj-stack">${stack}</span></div>`
    : P.repo ? ctx.wait(P.repo).body
      : `<div class="wb-empty ca-proj-none">${icon(W.frontendIde.view.glyph, 'wb-i-sm')}<p><b>${esc(Pw.noSource)}</b><span>${esc(Pw.noSourceText)}</span></p><a class="wb-btn wb-btn-sm ca-open-code" href="${esc(codeHref(P.id))}" data-t="open:code">${esc(Pw.openCode)}</a></div>`;
  let group = '';
  const r = R && P.revision != null ? revisionAt(R, P.revision) : null;
  if (r) {
    const Ps = programsAt(ctx, R, P.revision);
    const profiles = r.authorities.map((/** @type {any} */ a) => guide(a.glyph, fill(Pw.profile, { word: a.word, revision: a.version }), fill(Pw.profileSub, { rules: a.rules }).trim())).join('');
    const drawn = Ps && ctx.cm ? `<div class="ca-bp ca-group-wrap ca-proj-group wb-surface">${groupSvg(ctx, R, P.revision, Ps)}</div>` : programsWait(ctx, R, P.revision).body;
    group = `<div class="wb-section-h"><h2>${esc(Pw.group)}</h2><span class="ca-guides">${profiles}</span><span class="wb-muted">${esc(fill(Pw.groupSub, { n: P.revision, rule: r.byRule, total: r.total, percent: r.percent }))}</span></div>${drawn}`;
  } else if (P.repo && S.outputs[P.repo]?.state !== 'refused') {
    const message = R && P.revision != null ? fill(W.surface.inspect.missingRevision, { n: P.revision }) : Pw.reading;
    group = `<div class="wb-section-h"><h2>${esc(Pw.group)}</h2></div>${saidHtml(message)}`;
  }
  const convs = P.conversations.length
    ? `<div class="wb-conv-list">${P.conversations.map((/** @type {any} */ x) => `<a class="wb-conv-item ca-conv-item" href="${esc(conversationHref(x.id))}" data-t="page-thread:${esc(x.id)}">${icon('chat', 'wb-i-sm')}<span class="ca-conv-item-t">${esc(x.title)}</span>${x.working ? workingMark(W) : ''}${icon('arrow-right', 'wb-i-xs')}</a>`).join('')}</div>`
    : `<div class="wb-empty ca-proj-none">${icon('folder-move', 'wb-i-sm')}<p><b>${esc(Pw.empty)}</b><span>${esc(Pw.emptyText)}</span></p></div>`;
  const sub = `${fill(P.conversations.length === 1 ? Pw.one : Pw.many, { n: P.conversations.length })}${R ? ` · ${R.title}` : ''}`;
  return `<div class="wb-page ca-proj-page" data-t="page:${esc(P.id)}"><div class="wb-page-head"><div class="wb-proj-hero wb-pc-${esc(P.color)}"><span class="wb-pc-ico">${icon('folder', '')}</span><div><h1>${esc(P.name)}</h1><p class="wb-sub">${esc(sub)}</p></div></div></div><div class="wb-section-h"><h2>${esc(P.repo ? Pw.source : W.surface.side.code)}</h2></div>${source}${group}<div class="wb-section-h"><h2>${esc(Pw.conversations)}</h2></div>${convs}</div>`;
}

/** The screen, as markup, and the outputs it needs and the page has not asked for. @param {any} S @param {any} W @returns {{ html: string, wanted: Wanted[] }} */
export function render(S, W, separate = false) {
  const V = viewOf(S, W), turns = S.conv?.turns ?? [], wanted = /** @type {Wanted[]} */ ([]);
  const thread = V.turns.map((/** @type {any} */ tv, /** @type {number} */ i) => {
    const t = turns[i], busy = tv.live.state === 'working' || tv.live.state === 'stopping' || tv.live.state === 'lost';
    const entries = tv.entries.map((/** @type {any} */ v) => entryHtml(S, W, t, v, tv.answered, wanted)).join('');
    return `<article class="wb-turn" id="turn-${esc(tv.id)}" data-t="turn:${esc(tv.id)}" data-wb-turn="${esc(tv.id)}"><div class="wb-msg-user"><div class="wb-bubble">${esc(tv.text)}</div>${tv.attach ? `<div class="wb-meta-chips"><span class="wb-mchip">${icon('clip', 'wb-i-xs')}${esc(tv.attach)}</span></div>` : ''}</div><div class="wb-msg-net"><div class="wb-net-ava" aria-hidden="true">${emblem(busy)}</div><div class="wb-net-body"><div class="wb-msg-head"><b>${esc(W.surface.agent)}</b></div><div class="ca-entries">${entries}</div>${liveHtml(W, tv)}${circuitHtml(S, W, tv, separate)}</div></div></article>`;
  }).join('');
  // The project the open conversation is kept in, as a crumb before its title (none on the project's own page).
  const crumb = V.crumb ? `<a class="wb-crumb ca-crumb wb-pc-${esc(V.crumb.color)}" href="${esc(projectHref(V.crumb.id))}" data-t="crumb:${esc(V.crumb.id)}">${icon('folder', 'wb-i-sm')}<span>${esc(V.crumb.name)}</span></a><span class="wb-crumb-sep" aria-hidden="true">/</span>` : '';
  const H = W.frontend.shell.here;
  // In a project (its page, or a conversation kept in it) the way into Frontend kernel opens that project in Project, to build on it.
  const inProject = V.page?.id ?? V.crumb?.id ?? null, X = W.frontendIde.view;
  const files = inProject ? frontendAddress({ screen: 'ide', ide: { project: inProject }, conversation: null }) : frontendAddress({ screen: 'files', conversation: S.at });
  const kernel = inProject ? `<a class="wb-btn wb-btn-sm wb-btn-ghost" href="${esc(files)}" title="${esc(X.about)}">${icon(X.glyph, 'wb-i-sm')}${esc(W.surface.side.code)}</a>` : `<a class="wb-btn wb-btn-sm wb-btn-ghost" href="${esc(files)}" title="${esc(H.about)}">${icon(H.glyph, 'wb-i-sm')}${esc(H.label)}</a>`;
  const top = `<header class="wb-top"><div class="wb-tb-left">${crumb}<h1 class="wb-tb-title"><span class="wb-t">${esc(V.title)}</span></h1>${V.empty || V.page ? '' : btn('act:export', { export: true }, icon('download', 'wb-i-xs'), 'wb-icon-btn wb-sm', W.surface.top.export)}</div>${kernel}</header>`;
  const said = V.said ? `<p class="ca-said" role="status">${esc(V.said)}</p>` : '';
  const body = V.page ? projectPage(S, W, V, wanted) : `<div class="wb-thread" data-t="thread">${thread}</div>`;
  const html = `<div class="ca-app"><div class="wb-main${V.empty ? ' ca-empty' : ''}${V.page ? ' ca-on-page' : ''}" data-wb-route="${V.page ? 'project' : 'conversation'}" data-link="${V.link}"><div class="wb-ambient" aria-hidden="true"><div class="wb-orb"></div></div>${top}<div class="wb-view" id="wb-view" tabindex="-1">${said}${body}</div>${dock(W, V)}</div></div>`;
  for (const w of dockWanted(S)) if (!wanted.some((x) => x.run === w.run)) wanted.push(w);
  // The dock is worked out only when it is drawn: its proofs run every fixture.
  return { html, get agent() { return agentHtml(S, W); }, wanted };
}

/** The screen. @param {any} S @param {any} W */
export const view = (S, W) => render(S, W).html;

/**
 * The stream the conversation is followed over, in the chip's words: live, a dropped stream being followed again, the first follow, or a
 * stream not available yet. Only a drop is a failure; a command not published yet is quiet, never red. @param {any} W @param {string} link
 */
function linkOf(W, link) {
  const C = W.surface.composer;
  return /** @type {Record<string, { state: string, word: string, tone: string }>} */ ({ live: { state: 'ok', word: C.chipState, tone: 'good' },
    interrupted: { state: 'unavailable', word: C.chipLost, tone: 'danger' }, connecting: { state: 'connecting', word: C.chipConnecting, tone: 'quiet' },
    unavailable: { state: 'absent', word: C.chipAbsent, tone: 'quiet' } })[link];
}
/** The shell's live channel on this page: the conversation's stream, as its chip says it. @param {any} S @param {any} W */
export function channelOf(S, W) {
  const { word, tone } = linkOf(W, viewOf(S, W).link);
  return { value: word, tone };
}

// ------------------------------------------------------------------ what a rendered screen shows

/**
 * The facts a rendered screen shows, measured on its markup, as the design's observation tests measure them: the turns and occurrences
 * drawn, how many disclosures are open, the live line, whether the way back to the latest is offered, what's queued, the draft, the
 * connection, the conversations a project's page marks as working, and the revisions the open lines show.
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
    working: (html.match(/class="ca-conv-state is-working"/g) ?? []).length,
    revisions: [...html.matchAll(/<details class="ca-d[^"]*"[^>]*\sopen><summary[^>]*>(?:(?!<\/summary>)[\s\S])*?<span class="ca-rev" data-rev="(\d+)"/g)].map((m) => Number(m[1])),
  };
}
