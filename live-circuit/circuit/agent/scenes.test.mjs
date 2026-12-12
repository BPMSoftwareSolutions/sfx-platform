// Every scene of the coding agent design (at the revision docs/coding-agent/design/scenes.json.gz names),
// replayed against the page's own step and apply, as api-catalogue/scenes.test.mjs replays the catalogue's: the person's clicks, keys and
// typing go through js/app.js step, each held to the screen the state before it draws (the page's, or the shell's list as listOf hands it):
// a target not drawn, or disabled, fails. The turns and lines the design's simulation answers arrive through apply, as the stream's events,
// when the scene's clock reaches them; where a scene sends, the page admits the commands step names and the replay takes the design's
// answer (agent.test.mjs holds the admissions). Every output a drawn line names is read once, from the kept evidence, held to its contract.
// After every beat the screen is held to the facts the design pins there: the turns, the lines, the open lines, the live line, the way
// back to the latest, what is queued, the draft, the connection, where the person is away to, the conversations working (the shell's list
// and a project's page) and the revisions the open lines show; and each scene is played again with every detail closed, to its end's facts.
// The scenes, their conversations, the design's answers and the facts are the kept evidence, mapped to the page's contracts: test-only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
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

const evidence = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
test('the replay covers every Consumers use case and its design steps in order', async () => {
  const catalogue = JSON.parse(await readFile(new URL('../api-catalogue/data/consumers/coding-agent.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(evidence.scenes).sort(), catalogue.cases.map((/** @type {any} */ c) => c.id).sort());
  for (const c of catalogue.cases) {
    assert.deepEqual(evidence.scenes[c.id].beats.map((/** @type {any} */ b) => b.id), c.beats, c.id);
  }
});
const WX = { ...W, cm: engineOf(MW, { layoutCircuit, drawCircuit, routeOf, lightsOf, glyph, cut, J }) };
/** Each output a run answers in the evidence, with the contract it is held to. */
const OUTPUTS = /** @type {Record<string, { docs: Record<string, any>, contract: string }>} */ ({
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

/**
 * A scene played through the page: the state, the screens it drew, and what went wrong, beat by beat.
 * @param {any} sc the scene @param {boolean} closed played with every detail closed
 */
function play(sc, closed) {
  const found = /** @type {string[]} */ ([]), facts = /** @type {Record<string, any>} */ ({}), reads = /** @type {Map<string, number>} */ (new Map());
  /** This device's screen of each conversation, kept as the page keeps it (localStorage sfx.agent.screen.<id>). */
  const kept = new Map();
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
      const { wanted } = render(S, WX);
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
  const beats = closed ? sc.closed.beats : sc.beats;
  for (const b of beats) {
    for (const x of b.do) {
      answer();
      const html = render(S, WX).html, L = listOf(S, W);
      const m = bad.exec(wordsIn(html));
      if (m) found.push(`${b.id}: the screen says ${m[0]}`);
      try {
        if (x.clock != null) { now += Math.round(x.clock * 1000); S = step(S, { tick: now }, W).S; hear(x.events); continue; }
        if (x.wait != null) continue;
        if (x.net === 'down') { down = true; S = lost({ ...S, now }); hear(x.events); continue; }
        if (x.net === 'up') { down = false; S = linked({ ...S, now }); const held = withheld; withheld = []; hear([...held, ...(x.events ?? [])]); continue; }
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
        if (x.example) {
          // An example is the words the person types, with the file it attaches.
          if (x.example.attach) S = step(S, { attach: { name: x.example.attach.name, digest: x.example.attach.digest, size: x.example.attach.bytes, type: null } }, W).S;
          S = step(S, { form: { prompt: x.example.text } }, W).S;
          continue;
        }
        if (x.attach) { S = step(S, { attach: { name: x.attach.name, digest: x.attach.digest, size: x.attach.bytes, type: null } }, W).S; continue; }
        if (x.type) {
          const t = targetIn(html, L, `input:${x.type}`);
          if (!t?.field) throw new Error(`nothing to type into at input:${x.type}`);
          S = step(S, { form: { [t.field]: x.append ? `${x.type === 'prompt' ? S.screen.draft : S.naming ?? ''}${x.text}` : x.text } }, W).S;
          continue;
        }
        let cmd;
        if (x.key) {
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
            away = { title: unesc(t.away), at: S.at, list: { contractId: 'agent-conversation-list.v1', conversations: S.list.items.map((/** @type {any} */ i) => ({ conversationId: i.id, title: i.title, working: i.working, project: i.project })), projects: S.list.projects }, conv: S.conv };
            continue;
          }
          if (!t.cmd) throw new Error(`${x.click} does nothing when clicked`);
          cmd = t.cmd;
        }
        const r = step(S, { now, ...cmd, ...(cmd.send || cmd.reply ? { messageId: x.message?.messageId ?? `m-${b.id}` } : {}) }, W);
        S = r.S;
        admit(r.send ?? [], x);
        if (x.read) S = read({ ...S, now }, x.read);
        hear(x.events);
      } catch (e) {
        found.push(`${b.id}: ${/** @type {Error} */ (e).message}`);
        break;
      }
    }
    answer();
    if (found.length) break;
    if (!closed) {
      // The design counts the suspended thread while away, but the composer and Latest
      // belong only to the conversation page. Its next beat checks the restored draft.
      const html = render(S, WX).html, o = observe(away ? html.split('<div class="wb-dock">')[0] : html), L = listOf(S, W);
      facts[b.id] = { ...o, away: away?.title ?? null, working: o.working + workingIn(L) };
    }
  }
  answer();
  const end = (() => { const html = render(S, WX).html, o = observe(html); return { ...o, away: away?.title ?? null, working: o.working + workingIn(listOf(S, W)) }; })();
  return { S, found, facts, end, reads };
}

/** The facts the design pins, in the order the observation names them. @param {any} f */
const factsOf = (f) => ({ turns: f.turns, entries: f.entries, open: f.open, live: f.live, latest: f.latest, queued: f.queued, draft: f.draft, link: f.link, away: f.away, working: f.working, revisions: f.revisions });

for (const [id, sc] of Object.entries(evidence.scenes)) {
  test(`${id}: every beat plays on the page, and holds the facts the design pins after it`, () => {
    const r = play(sc, false);
    assert.deepEqual(r.found, [], `${id} plays`);
    for (const b of sc.beats) assert.deepEqual(factsOf(r.facts[b.id]), factsOf(b.facts), `${id} after ${b.id}`);
  });
  test(`${id}: played with every detail closed, it ends where the design says`, () => {
    const r = play(sc, true);
    assert.deepEqual(r.found, [], `${id} plays closed`);
    assert.deepEqual(factsOf(r.end), factsOf(sc.closed.facts), `${id} ends closed`);
  });
}
