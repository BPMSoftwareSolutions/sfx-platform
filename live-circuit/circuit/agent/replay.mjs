// @ts-check
// For the tests only, never served (web-assets.mjs lists what the coding agent serves): how a scene of the coding agent design (at the revision
// docs/coding-agent/design/scenes.json.gz names) is replayed against the page's own step and apply, as api-catalogue/replay.mjs replays the
// catalogue's: the person's clicks, keys and typing go through js/app.js step, each held to the screen the state before it draws (the page's,
// the shell's list as listOf hands it, and while it is open the shell's dock as js/repairs.js agentHtml draws it); a target not drawn, or
// disabled, fails. The turns and lines the design's simulation answers arrive through apply, as the stream's events, when the scene's clock
// reaches them; where a scene sends, the page admits the commands step names and the replay takes the design's answer. Every output a drawn
// line names is read once, from the kept evidence, held to its contract. The Agent of the shell's bar (top:agent) opens and closes the
// shell's dock, which the state follows, as js/page.js does; a beat the repair agent plays (by) is played through the same step.
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { problems } from '../contract-check.js';
import { W, contracts } from './js/data.js';
import { navigation } from '../shell-data.js';
import { conversationSteps } from './js/links.js';
import { W as MW } from '../workbench/js/data.js';
import { layoutCircuit } from '../workbench/js/layout.js';
import { drawCircuit, glyph, cut } from '../workbench/js/draw.js';
import { routeOf, lightsOf } from '../workbench/js/lights.js';
import { engineOf } from './js/program.js';
import { J } from '../sej/js/data.js';
import { initial, read, listed, linked, lost, apply, step, render, observe, keyCmd, listOf, outputRead } from './js/app.js';
import assert from 'node:assert/strict';

export const evidence = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
/** Every act of every kept scene, open and closed. */
const acts = Object.values(evidence.scenes).flatMap((/** @type {any} */ sc) => [...sc.beats, ...sc.closed.beats].flatMap((/** @type {any} */ b) => b.do));
/** Each once, by its key, in the order the scenes first offer it. @param {any[]} xs @param {(x: any) => string} key */
const once = (xs, key) => [...new Map(xs.map((x) => [key(x), x])).values()];
/** A kept file as the composer attaches it. @param {any} f */
const fileOf = (f) => ({ name: f.name, digest: f.digest, size: f.bytes, type: null });
/** The design's own files the composer's menu offers, each by its name. */
const files = once(acts.flatMap((x) => [x.attach, x.example?.attach]).filter(Boolean), (f) => f.digest).map((f) => ({ id: f.name, ...fileOf(f) }));
/** The design's own examples, the first the one its empty composer offers. */
const examples = once(acts.map((x) => x.example).filter(Boolean), (e) => `${e.text}\n${e.attach?.digest ?? ''}`).map((e, i) => ({ id: String(i + 1), text: e.text, attach: e.attach ? fileOf(e.attach) : null }));
/** The example a kept act types, and the file a kept act attaches. @param {any} e */
const exampleOf = (e) => examples.find((x) => x.text === e.text && (x.attach?.digest ?? null) === (e.attach?.digest ?? null));
/** @param {any} f */
const keptFileOf = (f) => files.find((x) => x.digest === f.digest);
// The design's estate, files and examples stand in for the person's in a replay only: the repair dock reads its programs across the estate
// (js/repairs.js W.estate), and the composer's menu and its empty hint offer its files and examples (js/app.js W.files, W.examples). The live
// page is handed none of them.
export const WX = { ...W, cm: engineOf(MW, { layoutCircuit, drawCircuit, routeOf, lightsOf, glyph, cut, J }), estate: evidence.programs, files, examples };
/** The agent's place in the shell, whose list opens a new conversation (navigation.json list.fresh). */
const PLACE = navigation.places.find((/** @type {any} */ p) => p.list);
/** Each output a run answers in the evidence, with the contract it is held to. */
export const OUTPUTS = /** @type {Record<string, { docs: Record<string, any>, contract: string }>} */ ({
  program: { docs: evidence.programs, contract: 'contracts/program.schema.json' },
  repository: { docs: evidence.repositories, contract: 'contracts/repository.schema.json' },
  'code-run': { docs: evidence.codeRuns, contract: 'contracts/code-run.schema.json' },
  proposal: { docs: evidence.proposals, contract: 'contracts/proposal.schema.json' },
  inspection: { docs: evidence.inspections, contract: 'contracts/inspection.schema.json' },
});
const bad = /undefined|NaN|\[object /;
/** The screen's own words, its code blocks left out: a block says what its source says (a program's own `return NaN`). @param {string} html */
const wordsIn = (html) => html.replace(/<pre\b[\s\S]*?<\/pre>/g, ' ').replace(/<[^>]*>/g, ' ');

/** @param {string} s */
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** @param {string} s */
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A target as the markup writes it. @param {string} t */
const attr = (t) => reEsc(t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));

/** Every action the shell's list draws, with its target and its command: its rows, their menus, the projects and the naming form. @param {any} L */
function listActions(L) {
  const out = /** @type {{ t: string, do?: any, field?: string, disabled?: boolean }[]} */ ([]);
  const rows = [...L.items, ...L.groups.items.flatMap((/** @type {any} */ g) => g.items)];
  for (const r of rows) {
    out.push({ t: r.menu.t, do: r.menu.do });
    if (r.menu.open) {
      for (const m of r.menu.moves) if (m.t) out.push({ t: m.t, do: m.do });
      if (r.menu.remove) out.push({ t: r.menu.remove.t, do: r.menu.remove.do });
      out.push({ t: r.menu.fresh.t, do: r.menu.fresh.do });
    }
  }
  out.push({ t: L.groups.fresh.t, do: L.groups.fresh.do });
  const N = L.groups.naming;
  if (N) out.push({ t: N.t, field: N.form }, { t: N.cancel.t, do: N.cancel.do }, { t: N.create.t, do: N.create.do, disabled: !N.create.ready });
  return out;
}
/**
 * Every link the shell's list draws (shell.js listSlots), with its target and the address it opens: each conversation (thread:<id>) and each
 * project's page (its group's target), at the place's address with the list's key. @param {any} L
 */
const listLinks = (L) => [
  ...[...L.items, ...L.groups.items.flatMap((/** @type {any} */ g) => g.items)].map((/** @type {any} */ r) => ({ t: `thread:${r.id}`, href: `${PLACE.address}?${new URLSearchParams({ [PLACE.list.key]: r.id })}` })),
  ...L.groups.items.map((/** @type {any} */ g) => ({ t: g.t, href: `${PLACE.address}?${new URLSearchParams({ [PLACE.list.groups.key]: g.id })}` })),
];
/** How many of the list's conversations it marks as working. @param {any} L */
const workingIn = (L) => [...L.items, ...L.groups.items.flatMap((/** @type {any} */ g) => g.items)].filter((/** @type {any} */ r) => r.working).length;

/** What a target is on the page's screen or in the shell's list: its command, whether it is disabled, the field it writes, the place it opens. @param {string} html @param {any} L @param {string} t */
function targetIn(html, L, t) {
  const a = new RegExp(`data-t="${attr(t)}" data-cmd="([^"]*)"([^>]*)>`).exec(html);
  if (a) return { cmd: JSON.parse(unesc(a[1])), disabled: /\sdisabled/.test(a[2]), field: null, away: null };
  const f = new RegExp(`data-t="${attr(t)}"[^>]*?data-form="([^"]*)"`).exec(html);
  if (f) return { cmd: null, disabled: false, field: unesc(f[1]), away: null };
  const link = new RegExp(`<a [^>]*data-t="${attr(t)}"[^>]*>`).exec(html);
  if (link) return { cmd: null, disabled: false, field: null, away: /data-away="([^"]*)"/.exec(link[0])?.[1] ?? null, href: unesc(/href="([^"]*)"/.exec(link[0])?.[1] ?? '') };
  const x = listActions(L).find((y) => y.t === t);
  if (x) return { cmd: x.do ?? null, disabled: !!x.disabled, field: x.field ?? null, away: null };
  return null;
}

/** What the screen draws: the page, and the shell's dock beside it while it is open (js/repairs.js agentHtml). @param {any} S */
export const screenOf = (S) => { const r = render(S, WX); return { html: S.repair?.open ? r.html + r.agent : r.html, wanted: r.wanted, page: r.html, agent: S.repair?.open ? r.agent : '' }; };

/**
 * A scene played through the page: the state, the screens it drew, and what went wrong, beat by beat; the screen after every beat (screens),
 * those drawn while the dock is open (docked), every command the page asked to admit (sent), and the beats the repair agent played (by).
 * @param {any} sc the scene @param {boolean} closed played with every detail closed
 */
export function play(sc, closed) {
  const found = /** @type {string[]} */ ([]), facts = /** @type {Record<string, any>} */ ({}), reads = /** @type {Map<string, number>} */ (new Map());
  const screens = /** @type {{ beat: string, S: any, html: string }[]} */ ([]), docked = /** @type {{ beat: string, S: any, html: string, agent: string }[]} */ ([]), sent = /** @type {{ beat: string, command: string, request: any }[]} */ ([]), by = /** @type {string[]} */ ([]);
  /** This device's screen of each conversation, kept as the page keeps it (localStorage sfx.agent.screen.<id>). */
  const kept = new Map();
  /**
   * Each beat's acts in order, each with the target it acts through and whether the screen offered it before the act. An act the scene keeps
   * as its effect (an example, a file attached, a way back or to another address) acts through the control or the link that makes it.
   * @type {Record<string, { t: string | null, found: boolean }[]>}
   */
  const targets = {};
  let now = 1_000_000, away = /** @type {any} */ (null), down = false, withheld = /** @type {any[]} */ ([]);
  /** The page loaded at an address: the list read, the conversation read, the stream followed. @param {any} at @param {any} project @param {any} list @param {any} conv */
  const load = (at, project, list, conv) => {
    reads.clear();
    let S = initial(at, kept.get(at ?? 'new') ?? null, now, project);
    S = listed(S, list);
    if (conv) S = read(S, conv);
    return linked(S);
  };
  let S = load(sc.start.at, sc.start.project, sc.start.list, sc.start.at ? sc.start.conversations[sc.start.at] : null);
  /** The outputs the screen asks for, each read once from the kept evidence and held to its contract. */
  const answer = () => {
    for (let i = 0; i < 8; i += 1) {
      const { wanted } = screenOf(S);
      if (!wanted.length) return;
      for (const w of wanted) {
        const O = OUTPUTS[w.as], doc = O?.docs[w.run];
        if (!doc) { found.push(`${w.as} ${w.run} is not in the evidence`); S = { ...S, outputs: { ...S.outputs, [w.run]: { as: w.as, state: 'refused', doc: null, code: 'ABSENT' } } }; continue; }
        const p = problems(contracts.get(O.contract), doc);
        if (p.length) found.push(`${w.as} ${w.run} departs from ${O.contract}: ${p[0]}`);
        if (reads.has(w.run)) found.push(`${w.as} ${w.run} is read twice on one page`);
        reads.set(w.run, (reads.get(w.run) ?? 0) + 1);
        S = outputRead(S, w.run, w.as, doc);
      }
    }
  };
  /** The events a moment of the scene's world sends: held while the connection is down, and sent after it comes back. @param {any[]} events */
  const hear = (events = []) => {
    if (down) { withheld.push(...events); return; }
    for (const ev of events) {
      if (problems(contracts.get('contracts/stream.schema.json'), ev).length) found.push(`event ${ev.id} departs from the stream's contract`);
      S = apply({ ...S, now }, ev);
    }
  };
  /** What step asked to be admitted, admitted: each answered as the design's simulation answers it. @param {any[]} send @param {any} x */
  const admit = (send, x) => {
    for (const s of send ?? []) {
      const first = x.message?.first && s === send[send.length - 1] ? x.message.conversationId : null;
      S = step(S, { now, sent: { command: s.command, ok: true, conversationId: first, projectId: null } }, W).S;
    }
  };
  /**
   * The control or the link an act the scene keeps as its effect goes through, and whether the screen before it offers it: an example or a file
   * from the composer's menu or its empty hint (its command), a conversation or a project's page from the page (the conversation's crumb, a
   * project's page's conversations) or else the shell's list (the address it opens), a new conversation from the list, and the way back the
   * shell draws on the place the person went to. @param {any} x @param {string} html @param {any} L
   * @returns {{ t: string, found: boolean, cmd?: any }}
   */
  const wayOf = (x, html, L) => {
    if (x.example || x.attach) {
      const it = x.example ? exampleOf(x.example) : keptFileOf(x.attach), t = `${x.example ? 'example' : 'attach'}:${it?.id}`, at = it ? targetIn(html, L, t) : null;
      return { t, found: !!at?.cmd && !at.disabled, cmd: at?.cmd };
    }
    if (x.back) return { t: 'back', found: !!away?.back };
    if (x.go.fresh) return { t: 'fresh', found: !!PLACE.list.fresh };
    const [key, id] = x.go.conversation ? [PLACE.list.key, x.go.conversation] : [PLACE.list.groups.key, x.go.project];
    const href = `${PLACE.address}?${new URLSearchParams({ [key]: id })}`;
    const on = [...html.matchAll(/<a [^>]*data-t="([^"]*)"[^>]*>/g)].map((m) => ({ t: unesc(m[1]), href: unesc(/href="([^"]*)"/.exec(m[0])?.[1] ?? '') }));
    const link = [...on, ...listLinks(L)].find((l) => l.href === href);
    return { t: link?.t ?? href, found: !!link };
  };
  const beats = closed ? sc.closed.beats : sc.beats;
  for (const b of beats) {
    // A beat the repair agent plays is played as the person's are, through the page's step: its clicks are the dock's own commands.
    if (/** @type {any} */ (sc.beats.find((/** @type {any} */ y) => y.id === b.id))?.by) by.push(b.id);
    for (const x of b.do) {
      answer();
      const { html } = screenOf(S), L = listOf(S, W), via = x.example || x.attach || x.back || x.go ? wayOf(x, html, L) : null;
      if (via) (targets[b.id] ??= []).push({ t: via.t, found: via.found });
      else {
        const t = x.click ?? (x.type != null ? `input:${x.type}` : null) ?? x.hover ?? null;
        if (t) (targets[b.id] ??= []).push({ t, found: t === 'top:agent' ? !!navigation.dock?.panel : !!targetIn(html, L, t) });
      }
      const m = bad.exec(wordsIn(html));
      if (m) found.push(`${b.id}: the screen says ${m[0]}`);
      try {
        if (x.clock != null) { now += Math.round(x.clock * 1000); S = step(S, { tick: now }, W).S; hear(x.events); continue; }
        if (x.wait != null) continue;
        if (x.net === 'down') { down = true; S = lost({ ...S, now }); hear(x.events); continue; }
        if (x.net === 'up') { down = false; S = linked({ ...S, now }); const held = withheld; withheld = []; hear([...held, ...(x.events ?? [])]); continue; }
        if (via && !via.found) throw new Error(`nothing to ${x.example || x.attach ? 'click' : 'follow'} at ${via.t}`);
        if (x.go) {
          kept.set(S.at ?? 'new', S.screen);
          S = load(x.go.conversation ?? null, x.go.project ?? null, x.list, x.read ?? null);
          hear(x.events);
          continue;
        }
        if (x.back) {
          if (!away) throw new Error('back from nowhere');
          S = load(away.at, null, away.list, away.conv);
          away = null;
          hear(x.events);
          continue;
        }
        if (x.hover) { if (!targetIn(html, L, x.hover)) throw new Error(`nothing to hover at ${x.hover}`); continue; }
        // An example puts its words in the composer, with the file it attaches; a file is attached: each through the command its control sends.
        if (x.example || x.attach) { S = step(S, { now, ...via?.cmd }, WX).S; continue; }
        if (x.type) {
          const t = targetIn(html, L, `input:${x.type}`);
          if (!t?.field) throw new Error(`nothing to type into at input:${x.type}`);
          S = step(S, { form: { [t.field]: x.append ? `${x.type === 'prompt' ? S.screen.draft : S.naming ?? ''}${x.text}` : x.text } }, W).S;
          continue;
        }
        let cmd;
        if (x.click === 'top:agent') {
          // The Agent of the shell's bar, on every page (navigation.json dock): it opens and closes the shell's panel `agent`, and the state's
          // dock follows it (js/page.js docked).
          if (!navigation.dock?.panel) throw new Error('the shell draws no Agent');
          cmd = { repair: { open: !S.repair?.open } };
        } else if (x.key) {
          const k = keyCmd(S, W, x.key);
          if (!k) throw new Error(`${x.key} does nothing here`);
          cmd = { ...k.cmd };
        } else {
          const t = targetIn(html, L, x.click);
          if (!t) throw new Error(`nothing to click at ${x.click}`);
          if (t.disabled) throw new Error(`${x.click} is disabled`);
          if (t.away != null || x.away) {
            // A destination: another place of the app, at what the line names; the page keeps its screen and the place hands back.
            if (!t.away) throw new Error(`${x.click} opens nowhere`);
            const url = new URL('href' in t ? String(t.href) : '', 'https://local.invalid');
            const claim = x.away.dest === 'run-analysis';
            assert.equal(url.pathname, claim ? '/circuit/run-analysis' : '/circuit/maintenance');
            assert(url.searchParams.get('run'));
            assert(url.searchParams.get(claim ? 'claim' : 'open'));
            const [back] = conversationSteps(url.searchParams.get('back'), navigation);
            assert.equal(back?.href, `/circuit/agent?conversation=${S.at}`);
            kept.set(S.at ?? 'new', S.screen);
            away = { title: unesc(t.away), at: S.at, back, list: { contractId: 'agent-conversation-list.v1', conversations: S.list.items.map((/** @type {any} */ i) => ({ conversationId: i.id, title: i.title, working: i.working, project: i.project })), projects: S.list.projects }, conv: S.conv };
            continue;
          }
          if (!t.cmd) throw new Error(`${x.click} does nothing when clicked`);
          cmd = t.cmd;
        }
        const r = step(S, { now, ...cmd, ...(cmd.send || cmd.reply || cmd.repair ? { messageId: x.message?.messageId ?? `m-${b.id}` } : {}) }, WX);
        S = r.S;
        for (const s of r.send ?? []) sent.push({ beat: b.id, ...s });
        admit(r.send ?? [], x);
        if (x.read) S = read({ ...S, now }, x.read);
        hear(x.events);
      } catch (e) {
        found.push(`${b.id}: ${/** @type {Error} */ (e).message}`);
        break;
      }
    }
    answer();
    { const sc0 = screenOf(S); screens.push({ beat: b.id, S, html: sc0.html }); if (S.repair?.open) docked.push({ beat: b.id, S, html: sc0.html, agent: sc0.agent }); }
    if (found.length) break;
    if (!closed) {
      // The design counts the suspended thread while away, but the composer and Latest
      // belong only to the conversation page. Its next beat checks the restored draft.
      const { html } = screenOf(S), o = observe(away ? html.split('<div class="wb-dock">')[0] : html), L = listOf(S, W);
      facts[b.id] = { ...o, away: away?.title ?? null, working: o.working + workingIn(L) };
    }
  }
  answer();
  const end = (() => { const { html } = screenOf(S), o = observe(html); return { ...o, away: away?.title ?? null, working: o.working + workingIn(listOf(S, W)) }; })();
  return { S, found, facts, end, reads, screens, docked, sent, by, targets };
}

/** The facts the design pins, in the order the observation names them. @param {any} f */
export const factsOf = (f) => ({ turns: f.turns, entries: f.entries, open: f.open, live: f.live, latest: f.latest, queued: f.queued, draft: f.draft, link: f.link, away: f.away, working: f.working, revisions: f.revisions });

