// @ts-check
// Run analysis's design scenes replayed through the page's own step, as a person goes through them: each act held to the screen the state
// before it draws (the page and the shell's dock beside it), every read the page names answered as the design's run answered it, and every
// run it starts on the person's word answered as the design's was (docs/run-analysis/design/scenes.json.gz, the design's kept evidence:
// design reference for the replays only, never read by either client). Its scenes test holds every beat to the design (scenes.test.mjs), and
// the capture tool draws each beat's screen from it (tools/coverage/capture.mjs, run-analysis/capture.js). Test source: never served.
import { kept, hooksOf, viewDigest } from './replay-inputs.mjs';
import { R as D } from './js/data.js';
import { initial, step as advance, view, readsOf, activeOf, selectCmd } from './js/app.js';
import { dockHtmlOf } from './js/dock.js';
import { ticksOf } from './js/time.js';

export { kept };
/** The runs the design ran, so a scene that names one the kept evidence never answered departs: New run's submissions, SQL Studio's executions, its agent's rounds and describes. */
const RAN = ['run', 'execute', 'describe', 'ask'];

/** @param {string} s */
export const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** @param {string} s */
export const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** @param {string} t */
const attr = (t) => reEsc(t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'));
/**
 * What a target is on a screen: its command, whether it is disabled, the field it writes, the list it chooses from.
 * @param {string} html @param {string} t
 */
export function targetIn(html, t) {
  const a = new RegExp(`data-t="${attr(t)}"[^>]*?data-cmd="([^"]*)"([^>]*)>`).exec(html);
  if (a) return { cmd: JSON.parse(unesc(a[1])), disabled: /\sdisabled/.test(a[2]), field: null, list: null, options: /** @type {string[]} */ ([]) };
  const f = new RegExp(`data-t="${attr(t)}"[^>]*?data-form="([^"]*)"|data-form="([^"]*)"[^>]*?data-t="${attr(t)}"`).exec(html);
  if (f) return { cmd: null, disabled: false, field: unesc(f[1] ?? f[2]), list: null, options: [] };
  const s = new RegExp(`<select data-t="${attr(t)}" data-cmd-select="([^"]*)"[^>]*>([\\s\\S]*?)</select>`).exec(html);
  if (s) return { cmd: null, disabled: false, field: null, list: s[1], options: [...s[2].matchAll(/<option value="([^"]*)"/g)].map((m) => unesc(m[1])) };
  return new RegExp(`data-t="${attr(t)}"`).test(html) ? { cmd: null, disabled: false, field: null, list: null, options: [] } : null;
}
/** The command a key sends in the open document. @param {any} S @param {string} k */
const keyCmd = (S, k) => D.commands.commands.find((/** @type {any} */ x) => (x.keys ?? [x.key]).includes(k) && (x.in.includes('*') || x.in.includes(activeOf(S)?.kind ?? ''))) ?? null;

/** The screen a hand acts on: the page, and beside it the dock the shell holds while it is open (js/dock.js). @param {any} S */
export const screenOf = (S) => `${view(S, D)}${dockHtmlOf(S, D)}`;
/** The shell's own targets a scene acts on: its bar's Agent toggles the dock the page draws into. @param {any} S @param {string} t */
const shellCmd = (S, t) => (t === 'top:agent' ? { repair: { open: !S.repair?.open } } : null);

/**
 * One scene replayed: each beat's state, screen and what departed from the design.
 * @param {string} id
 * @param {(entry:any)=>void} [observe] Ordered boundary observations for a differential replay.
 */
export function replay(id, observe) {
  const sc = kept.scenes[id];
  const found = /** @type {string[]} */ ([]);
  // The scene's start as the design gives it (its tabs, zone and the tab in front), at its clock.
  let S = initial(D, sc.start.tabs, ticksOf(sc.start.now));
  let seq = 0;
  let where = 'start';
  const step = (/** @type {any} */ state, /** @type {any} */ command, /** @type {any} */ data) => {
    const next = advance(state,command,data);
    observe?.({where,command,send:next.send,fx:next.fx});
    return next;
  };
  // Every run the page names in S.send is answered as the design's was, kept by its key: a New run submission by what admission answered,
  // any other (an execution, a describe, an agent's round, a package kept) by what its run answered, followed by whatever that answer
  // makes the page name next. A submission, an execution, a describe or a round nothing kept departs; a keep the design never ran stays
  // being kept.
  const pump = () => {
    const q = [...S.send];
    for (let i = 0; i < q.length; i += 1) {
      const x = q[i];
      const k = sc.answers[x.key];
      if (!k) { if (RAN.includes(x.as)) found.push(`${id} ${where}: the page admits ${x.key} (${x.id ?? x.as}), which the design never ran`); continue; }
      const { id: _, ...a } = k;
      S = x.as === 'run' ? step(S, { admitted: { key: x.key, ...a } }, D) : step(S, { ran: { key: x.key, ran: a.ran } }, D);
      q.push(...S.send);
    }
  };
  const fold = () => {
    const waiting = new Set();
    for (let round = 0; round < 12; round += 1) {
      const reads = readsOf(S, D);
      observe?.({where,reads});
      const fresh = reads.filter((r) => !S.answers[r.key] && !waiting.has(r.key));
      if (!fresh.length) return;
      for (const r of fresh) {
        const a = sc.answers[r.key];
        // A run's stream answers once the design's run went past the cursor: no sooner than the act its answer was kept at. A stream still
        // waiting when the scene ends departs from nothing.
        if (r.via === 'follow' && (!a || a.at > seq)) { waiting.add(r.key); continue; }
        if (!a) found.push(`${id}: the page reads ${r.key.slice(0, 120)}, which the design never answered`);
        S = step(S, { answered: { key: r.key, ...(a ?? { state: 'refused', code: 'NOT_KEPT' }) } }, D);
        pump();
      }
    }
  };
  fold();
  const beats = /** @type {any[]} */ ([]);
  for (const b of sc.beats) {
    const before = screenOf(S), was = found.length;
    /** @type {Record<string, 'found' | 'missing'>} */
    const hooks = {};
    for (const a of b.do) {
      seq += 1;
      where = b.id;
      const html = screenOf(S);
      // A hook is found where the screen draws it, or the shell does (its bar's Agent).
      for (const h of hooksOf(a)) if (hooks[h] !== 'found') hooks[h] = targetIn(html, h) || shellCmd(S, h) ? 'found' : 'missing';
      /** @type {any} */
      let c = null;
      if (a.clock != null) c = { wait: a.clock };
      else if (a.wait != null || a.hover) { if (a.hover && !targetIn(html, a.hover)) found.push(`${id} ${b.id}: nothing to hover at ${a.hover}`); }
      else if (a.key) { c = keyCmd(S, a.key)?.cmd ?? null; if (!c) found.push(`${id} ${b.id}: ${a.key} does nothing in a ${activeOf(S)?.kind} document`); }
      else if (a.click) {
        const t = targetIn(html, a.click);
        if (!t) { c = shellCmd(S, a.click); if (!c) found.push(`${id} ${b.id}: nothing to click at ${a.click}`); }
        else if (t.disabled) found.push(`${id} ${b.id}: ${a.click} is disabled`);
        else if (!t.cmd) found.push(`${id} ${b.id}: ${a.click} does nothing when clicked`);
        else c = t.cmd.theme || t.cmd.cam ? null : t.cmd;
      } else if (a.choose) {
        const t = targetIn(html, a.choose);
        if (!t?.list) found.push(`${id} ${b.id}: nothing to choose from at ${a.choose}`);
        else if (!t.options.includes(String(a.value))) found.push(`${id} ${b.id}: ${a.choose} offers no ${a.value}`);
        else c = selectCmd(t.list, String(a.value));
      } else if (a.select) {
        const t = targetIn(html, a.select);
        if (!t?.field) found.push(`${id} ${b.id}: nothing to select in at ${a.select}`); else c = { selectText: a.text };
      } else if (a.type) {
        const t = targetIn(html, a.type);
        if (!t?.field) found.push(`${id} ${b.id}: nothing to type into at ${a.type}`);
        else c = { form: { [t.field]: a.append ? `${String(S.form[t.field] ?? '')}${a.text}` : a.text } };
      }
      if (c) {
        S = step(S, c, D);
        pump();
      }
      fold();
    }
    const after = screenOf(S);
    beats.push({ b, S, before, after, hooks, was });
    const t = activeOf(S), f = b.facts;
    if (JSON.stringify(S.tabs.map((/** @type {any} */ x) => x.kind)) !== JSON.stringify(f.tabs)) found.push(`${id} ${b.id}: the documents open are ${S.tabs.map((/** @type {any} */ x) => x.kind).join(', ')}, the design's ${f.tabs.join(', ')}`);
    if ((t?.kind ?? null) !== f.active) found.push(`${id} ${b.id}: ${t?.kind} is in front, the design's ${f.active}`);
    if (f.run && t?.kind === 'run') for (const k of Object.keys(f.run)) if (JSON.stringify(t[k] ?? null) !== JSON.stringify(f.run[k])) found.push(`${id} ${b.id}: the Run document's ${k} is ${JSON.stringify(t[k] ?? null)}, the design's ${JSON.stringify(f.run[k])}`);
    const missing = [...new Set([...after.matchAll(/‹([^›]+)›/g)].map((m) => m[1]))];
    if (missing.length) found.push(`${id} ${b.id}: draws words the data doesn't hold: ${missing.join(', ')}`);
  }
  // Each beat's evidence up to the first that departs: the beats after it are played on a state the design never reached.
  const evidence = [];
  for (const x of beats) {
    const held = !found.slice(x.was).some((m) => m.startsWith(`${id} ${x.b.id}:`));
    evidence.push({ b: x.b, held, hooks: x.hooks, ...(held ? { view: viewDigest(x.after) } : {}) });
    if (!held) break;
  }
  return { sc, S, beats, found, evidence };
}

