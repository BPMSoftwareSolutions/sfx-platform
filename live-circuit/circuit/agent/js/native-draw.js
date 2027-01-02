// @ts-check
/**
 * How Project code's native workspace is drawn (js/native.js): an editor for each file, the circuit in focus beside it, and the tool windows
 * a step opens (the finder, the binding, the SEJ changes, the cases, the walkthrough, the recording), each a flat toolbar of actions over
 * rows of code and values. Every word is data/resolution/native.json's, every glyph a role of it, and every source is painted by the app's
 * one renderer.
 *
 *   natWindows(D, s, ui) · natEvidence(D, s, ui) · natExplorer(D, s)
 */
import { icon } from '../../workbench/js/lens.js';
import { fill } from '../../sej/js/model.js';
import { linesOf, cutsOf } from './syntax.js';
import { stripOfSources, stripHtmlOf, revealOfDoc, linkedRevealHtmlOf } from '../../sej/js/sej-strip.js';
import { circuitDocOfSej } from '../../sej/js/from-sej.js';
import { specOfPart } from '../../sej/js/feature.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { short, tail, entryRef, versionOf, sidesOf, refOf, splitKey, projectsOf, fileOf, filesOf, entriesOf, entryOf, sourceOf, sourceRevision, searchOf, changeOf, boundOf, builtNow, runIn, nativeCalls, readRule, ruleKey, ruleSource, ruleBefore, verifiedNow, reuseOf, circuitOf, kernels, kernelData, natData, natDocs, put } from './native.js';
import { nextOf, atOf, clock, captionAt } from './native-walk.js';

const esc = (/** @type {any} */ v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A row of values under its columns. @param {string[]} head @param {string[]} rows each row's cells, drawn @param {string} [cls] */
const table = (head, rows, cls = '') => `<table class="sr-ltable sr-nt ${cls}"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
const row = (/** @type {string[]} */ cells, cls = '') => `<tr${cls ? ` class="${cls}"` : ''}>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
const shown = (/** @type {any} */ given) => Object.entries(given).map(([k, v]) => `${k} ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ');

/** @param {any} D @param {any} s @param {any} ui @returns {Record<string, any>} each window by its id */
export function natWindows(D, s, ui) {
  const n = s.nat, N = D.native, W = N.words, G = N.glyphs, d = /** @type {any} */ (natData(D, s)), P = projectsOf(D, n), here = n.project ? P[n.project] : null, out = /** @type {Record<string, any>} */ ({});
  const C = ui.cmd, word = (/** @type {string} */ id) => D.language.profiles[id]?.language ?? id, sep = '<span class="sr-sep" aria-hidden="true"></span>';
  const row1 = (/** @type {string} */ t, /** @type {string} */ g, /** @type {string} */ inner, on = false, label = '') => ui.btn(t, `${icon(g)}${inner}`, `sr-nrow${on ? ' on' : ''}`, label);
  const alert = (/** @type {string} */ g, /** @type {string} */ title, /** @type {string} */ line, acts = '') => `<div class="sr-nalert" role="alert">${icon(g)}<b>${esc(title)}</b><span>${esc(line)}</span>${acts}</div>`;
  const note = (/** @type {string} */ g, /** @type {string} */ text, cls = '') => `<p class="ed-note sr-nnote ${cls}">${icon(g)}<span>${esc(text)}</span></p>`;
  const pane = (/** @type {string} */ label, /** @type {string} */ bar, /** @type {string} */ body) => `<section class="sr-output sr-project sr-npane" aria-label="${esc(label)}">${bar}<div class="sr-nbody">${body}</div></section>`;
  const win = N.window;

  // ---- the projects to open, and a new one
  if (n.making || !n.tabs.length) {
    const list = Object.values(P).map((/** @type {any} */ p) => row1(`nat:open:${p.id}`, G.project, `<b>${esc(p.name)}</b><span>${esc(word(p.language))}</span><code>${esc(p.entry)}</code>`, false, fill(W.openAbout, p))).join('');
    const form = n.making ? `<div class="sr-bnew"><label class="sr-bfield"><span>${esc(W.name)}</span><input type="text" data-t="input:nat-name" data-form="nat-name" value="${esc(n.making.name)}" spellcheck="false" autocomplete="off"></label>`
      + `<div class="sr-bfield"><span>${esc(W.language)}</span><div class="seg" role="radiogroup" aria-label="${esc(W.language)}">${Object.values(N.templates).map((/** @type {any} */ t) => ui.btn(`nat:lang:${t.language}`, `${icon(G.language)}<span>${esc(t.word)}</span>`, `seg-b${n.making.language === t.language ? ' on' : ''}`, t.word)).join('')}</div></div></div>` : '';
    const ready = n.making && /[a-z0-9]/i.test(n.making.name) && n.making.language;
    out[`${win}:${N.picker}`] = { title: n.making ? W.newTitle : W.openTitle, html: pane(W.openTitle, ui.cbar(W.openTitle, `${C('nat:new', G.create, n.making ? W.openTitle : W.newProject, W.newAbout, !!n.making)}${ready ? C('nat:create', G.ok, W.create, W.createAbout) : ''}`), form || `<div class="sr-nlist">${list}</div>`) };
  }

  // ---- an editor for each file open
  const rule = n.rule?.read != null ? readRule(D, n.rule.read) : null, run = runIn(n), bound = boundOf(n), be = entryOf(D, n, bound?.key ?? null);
  for (const key of n.tabs) {
    const f = fileOf(D, n, key);
    if (!f) continue;
    const mine = f.reference ? null : P[f.project], front = key === n.front, L = mine?.language, lines = f.text.split('\n'), isRule = key === ruleKey(D), isEntry = !!mine && f.path === mine.entry;
    const painted = linesOf(D.languages, f.language, f.text), cuts = cutsOf(D.languages, f.language, f.text), now = isRule && n.rule ? readRule(D, f.text) : null;
    const bad = isRule && rule && n.rule.read === f.text ? rule.branches.filter((/** @type {any} */ b) => b.refused) : [], picked = isRule && rule ? rule.branches.find((/** @type {any} */ b) => n.part === `variant:${b.id}`) : null;
    const fault = run && !run.handled && isEntry && run.project === f.project && !n.into ? run.line : 0, off = isRule && n.compared && !n.compared.holds && verifiedNow(D, n) ? n.compared.rows.find((/** @type {any} */ r) => r.line)?.line : 0;
    const cls = (/** @type {number} */ i) => (i + 1 === fault || i + 1 === off ? 'ed-pc' : bad.some((/** @type {any} */ b) => b.line === i + 1) ? 'ed-open' : i === n.line && front || picked?.line === i + 1 ? 'ed-here' : '');
    const body = lines.map((/** @type {string} */ x, /** @type {number} */ i) => { const b = bad.find((/** @type {any} */ y) => y.line === i + 1); return `<div class="ed-line ${cls(i)}">${b ? `${cuts[i](0, b.refused.from - 1)}<mark>${cuts[i](b.refused.from - 1, b.refused.to)}</mark>${cuts[i](b.refused.to)}` : painted[i] || ' '}</div>`; }).join('');
    const gutter = lines.map((/** @type {string} */ _, /** @type {number} */ i) => `<span class="${cls(i)}">${i + 1}</span>`).join('');
    const field = f.reference ? '' : `<textarea spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" aria-label="${esc(f.path)}"${front ? ' data-t="input:nat-file" data-form="nat-file"' : ''}>${esc(f.text)}</textarea>`;
    const open = Object.values(P).map((/** @type {any} */ p) => (mine && p.id === mine.id ? ui.here(G.language, word(p.language)) : C(`nat:open:${p.id}`, G.language, word(p.language), fill(W.openAbout, p)))).join('');
    const live = isRule ? [
      !n.rule ? C('nat:rule', G.rule, W.startRule, W.startRuleAbout) : '',
      n.rule && now.branches.length && !n.rule.reuse && n.rule.read == null ? C('nat:reuse', G.compare, W.reuse, W.reuseAbout) : '',
      n.rule && now.branches.length && n.rule.read !== f.text ? C('nat:extract', G.extract, n.rule.read == null ? W.extract : W.readAgain, W.extractAbout) : '',
      rule && n.rule.read === f.text && !bad.length && rule.native.length && !n.rule.native ? C('nat:keep-native', G.accept, W.keepNative, W.keepNativeAbout) : '',
      rule && n.rule.read === f.text && !bad.length && n.rule.native ? C('nat:verify', G.verify, W.verify, W.verifyAbout) : '',
      n.compared && !n.receipt ? C('nat:publish', G.publish, W.publish, W.publishAbout, n.approving) : '',
      n.receipt ? C('nat:receipt', G.receipt, W.receipt, W.receiptAbout, n.focus === 'receipt') : '',
    ].join('') : [
      // In a project that calls nothing yet, the finder and the build are asked for here; each says what it waits for until it is served.
      isEntry && D.takes && !be ? C('nat:find', G.find, W.finder, W.findHint) : '',
      isEntry && (be || D.takes) && !n.change ? C('nat:build', G.build, W.build, W.buildAbout, builtNow(D, n), N.keys.build.replaceAll('+', ' ')) : '',
      isEntry && be ? C('nat:follow:definition', G.definition, W.definition, W.definitionAbout, false, N.keys.definition) : '',
      isEntry && R0(D) && mine.id === R0(D).project && !n.rule && n.runs.length ? C('nat:rule', G.rule, W.startRule, W.startRuleAbout) : '',
    ].join('');
    // The walkthrough waits to be asked for, and the recording for a walkthrough that's finished.
    // While the agent works, what stops it stands on the editor's own bar, whichever window the agent is in.
    const w = n.walk, guide = w && w.status === N.walk.status.running ? `${C('nat:walk-pause', G.pause, W.walkPause, W.walkPauseAbout)}${C('nat:walk-take', G.take, W.take, W.takeAbout)}${C('nat:walk-cancel', G.stop, W.cancel, W.cancelAbout)}` : !n.receipt ? '' : !w ? C('nat:watch', G.agent, W.watch, W.watchAbout) : w.status === N.walk.status.completed && !n.rec ? C('nat:rec', G.record, W.record, W.recordAbout) : C(`nat:tool:${n.rec ? N.tools.recording : N.tools.walk}`, n.rec ? G.record : G.agent, n.rec ? W.recording : W.walk, n.rec ? W.recordAbout : W.watchAbout, n.tool === (n.rec ? N.tools.recording : N.tools.walk) && n.tools.includes(n.tool));
    const save = f.dirty ? C('nat:save', G.save, W.save, W.saveAbout, false, N.keys.save.replaceAll('+', ' ')) : '';
    const bar = f.reference ? ui.cbar(f.path, `${ui.here(G.lock, W.readOnly)}${here ? C(`nat:open:${here.id}`, G.back, here.name, fill(W.openAbout, here)) : ''}`)
      : ui.cbar(f.path, `${save}${live}${save || live ? sep : ''}${open}${C('nat:new', G.create, W.newProject, W.newAbout)}`, `${isEntry && N.opens ? C('nat:projection', G.projection, fill(W.projection, { language: word(mine.language) }), W.projectionAbout) : ''}${guide}${C('nat:context', G.service, W.service, W.serviceAbout, n.focus === 'context')}`);
    const under = fault ? alert(G.fault, run.shows, fill(W.faultAt, { file: f.name, line: fault }), C('nat:into', G.into, W.into, W.intoAbout, false, N.keys.into))
      : bad.length ? bad.map((/** @type {any} */ b) => alert(G.refused, fill(N.codes[b.refused.code], { name: b.refused.name }), fill(W.unreadAt, { line: b.line, from: b.refused.from, to: b.refused.to, left: bad.length, of: rule.branches.length }), C(`nat:range:${b.line}`, G.go, W.goRange, W.goRangeAbout))).join('')
      : isRule && n.blocked ? alert(G.stale, W.blocked, fill(W.blockedAbout, d.blocked), '') : '';
    out[`${win}:${key}`] = { title: `${f.name}${f.dirty ? ' ●' : ''}`, sub: f.reference ? W.readOnly : short(sha256(f.text)), press: front ? undefined : `nat:file:${key}`, close: n.tabs.length > 1 ? `nat:close:${key}` : undefined,
      html: `<section class="sr-output sr-project sr-nfile" aria-label="${esc(f.path)}">${bar}<div class="ed-code sr-ncode${f.reference ? ' sr-nread' : ''}" data-path="${esc(key)}" data-line="${picked ? picked.line - 1 : n.line != null && front ? n.line : fault ? fault - 1 : isRule && rule ? rule.from - 1 : ''}" data-position="${esc(`${n.part ?? ''}|${n.run ?? ''}|${front ? n.line ?? '' : ''}`)}"><div class="ed-gutter">${gutter}</div><div class="ed-text"><pre class="ed-paint">${body}</pre>${field}</div></div>${under}</section>` };
  }

  // ---- the circuit in focus: the run's, the capability selected, or the engineer's rule
  const c = circuitOf(D, s);
  if (c) {
    const K = kernels(D, c.entry), r = run && c.entry && run.key === entryRef(c.entry) ? nativeCalls(D, n, run) : null, chosen = here && n.chosen[here.id] === (c.entry ? entryRef(c.entry) : ''), isBound = bound && c.entry && bound.key === entryRef(c.entry);
    // The fixtures stand in the circuit's Given once they can run from there, each lit by what it reached.
    const driven = c.entry ? !!isBound && builtNow(D, n) : n.rule.native && !readRule(D, n.rule.read).branches.some((/** @type {any} */ b) => b.refused), lights = ui.lights(c.src, K, r);
    if (driven) for (const f of c.src.examples ?? []) { const y = c.entry ? n.runs.findLast((/** @type {any} */ x) => !x.live && x.label === f.label && x.key === bound.key && x.project === here?.id) : n.compared?.rows.find((/** @type {any} */ x) => x.label === f.label); if (y) lights.set(`fixture:${f.label}`, `${(c.entry ? y.handled : y.agree) ? 'lt-ok' : 'lt-fail'}${run?.label === f.label ? ' sr-drive' : ''}`); }
    const drawn = ui.circuit(c.src, K, { sel: n.part, lights, prefix: 'nat:part:', driven });
    const acts = c.entry ? [
      !chosen && !isBound && here && (!c.entry.found || c.entry.contract) ? C('nat:choose', G.accept, W.choose, W.chooseAbout) : '',
      chosen && !isBound && !n.change && here ? C('nat:bind', G.binding, W.preview, W.previewAbout) : '',
      r && !n.into ? C('nat:into', G.into, W.into, W.intoAbout, false, N.keys.into) : '', r && n.into ? C('nat:back', G.back, W.back, W.backAbout, false, N.keys.out.replaceAll('+', ' ')) : '',
      !c.entry.found || refOf(D, n, c.entry, 'contract') ? C('nat:contract', G.contract, W.contract, W.contractAbout) : '', c.entry.found ? '' : C('nat:authority', G.authority, W.authority, W.authorityAbout, n.focus === 'authority'),
    ].join('') : n.compared || !n.rule.native ? '' : C('nat:verify', G.verify, W.verify, W.verifyAbout);
    const title = c.entry ? `${c.entry.identity}@${versionOf(c.entry)}` : R0(D).identity;
    out.circuit = { sub: title, html: `<div class="sr-page sr-win sr-ide"><section class="lens sr-run sr-bcircuit">${ui.cbar(title, acts, `${ui.gain}${ui.camBar}`)}${ui.canvas(`nat-${short(sourceRevision(c.src))}-${run?.id ?? ''}`, drawn.w, drawn.h, drawn.svg, title, n.part ?? '')}</section></div>` };
  }

  // ---- the finder
  if (n.tools.includes(N.tools.finder)) {
    const f = searchOf(D, n), S = N.index.sources, src = (/** @type {string} */ id) => S.find((/** @type {any} */ x) => x.id === id);
    const field = `<label class="sr-nfind">${icon(G.find)}<input type="text" data-t="input:nat-query" data-form="nat-query" value="${esc(n.query)}" placeholder="${esc(W.findHint)}" aria-label="${esc(W.findHint)}" spellcheck="false" autocomplete="off"></label>`;
    const bar = ui.cbar(W.finder, `${field}${sep}${S.map((/** @type {any} */ x) => C(`nat:scope:${x.id}`, x.glyph, `${x.word} ${f?.counts[x.id] ?? 0}`, x.about, !n.off.includes(x.id))).join('')}`);
    // @capability:find-capability.v1 @scenario:find-estate @scenario:find-catalogue @scenario:find-here @scenario:find-in-projects @scenario:tell-apart @scenario:open-match @scenario:contract-unread
    /** A match, opened: what its contract says, and nothing that no read says. @param {any} e */
    const opened = (e) => {
      const q = sidesOf(D, n, e), taken = here && (n.chosen[here.id] === e.key || bound?.key === e.key), facts = [[W.inputs, q.inputs.join(', ') || W.takesNothing], [W.outcomes, q.outcomes.join(' · ')], [W.calls, e.calls?.join(' · ') || W.callsNothing], [W.revision, short(e.revision)]];
      if (!e.contract) return `<div class="sr-nsel">${e.code ? alert(G.refused, fill(W.contractUnread, e), W.contractUnreadAbout) : note(G.find, W.readingContract)}</div>`;
      return `<div class="sr-nsel"><dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd><code>${esc(v)}</code></dd>`).join('')}<dt>${esc(W.scope)}</dt><dd>${esc(e.published ? W.decides : W.notInEstate)}</dd></dl><span class="opts">${here && !taken ? C('nat:choose', G.accept, W.choose, W.previewAbout) : ''}${refOf(D, n, e, 'contract') ? C('nat:contract', G.contract, W.contract, W.contractAbout) : ''}</span></div>`;
    };
    const rows = (f?.shown ?? []).map((e) => {
      if (e.found) return row1(`nat:pick:${e.key}`, src(e.source).glyph, `<b>${esc(e.identity)}</b><code>${esc(e.revision ? versionOf(e) : '')}</code><span>${esc((e.title === tail(e.identity) ? null : e.title) ?? e.purpose ?? '')}</span><em>${esc(e.from?.name ?? src(e.source).word)}</em>`, n.sel === e.key, fill(W.openMatch, e)) + (n.sel === e.key ? opened(e) : '');
      const on = n.sel === entryRef(e), q = sourceOf(D, n, e), may = here && e.authority.granted.includes(here.id);
      const more = on ? `<div class="sr-nsel"><dl><dt>${esc(W.inputs)}</dt><dd><code>${esc(q.given.map((/** @type {any} */ g) => g.name).join(', '))}</code></dd><dt>${esc(W.outcomes)}</dt><dd><code>${esc(q.outcomes.map((/** @type {any} */ o) => o.id).join(' · '))}</code></dd><dt>${esc(W.scope)}</dt><dd><code>${esc(e.authority.scope)}</code> ${esc(may ? W.granted : fill(W.notGranted, e.authority))}</dd><dt>${esc(W.effects)}</dt><dd>${esc(e.effects.join(' · '))}</dd><dt>${esc(W.revision)}</dt><dd><code>${esc(short(sourceRevision(q)))}</code></dd></dl>`
        + `<p class="sr-q">${esc(W.usages)}</p>${e.usages.map((/** @type {any} */ u, /** @type {number} */ i) => row1(`nat:usage:${i}`, G.usage, `<b>${esc(u.project)}</b><code>${esc(`${u.file}:${u.line}`)}</code><code>${esc(u.text)}</code>`, n.focus === `usage:${i}`, fill(W.usageAbout, u))).join('')}</div>` : '';
      return row1(`nat:pick:${entryRef(e)}`, src(e.source).glyph, `<b>${esc(e.identity)}</b><code>${esc(e.version)}</code><span>${esc(e.purpose)}</span><em>${esc(src(e.source).word)}</em>`, on, fill(W.pickAbout, e)) + more; }).join('');
    // @capability:find-capability.v1 @scenario:source-unread @scenario:nothing-read @scenario:none-found @scenario:not-asked
    const asked = N.finds && n.query.trim(), read = asked && n.found?.words === asked ? n.found : null;
    const said = !asked ? '' : !read ? note(G.find, W.looking) : (read.unread.map((/** @type {any} */ u) => alert(G.refused, fill(W.sourceUnread, { source: u.name ?? src(u.source).word, code: u.code }), W.sourceUnreadAbout)).join('') + (read.more ? note(G.find, W.moreMatches) : ''));
    const none = !N.finds ? (n.query ? fill(W.nothing, { query: n.query }) : W.findHint) : !read ? W.findHint : read.status === 'NOT_ASKED' ? W.tooShort : read.keys.length ? W.allOff : read.status === 'NONE' ? fill(W.noMatch, { words: read.words }) : W.notWhole;
    out[N.tools.finder] = { html: pane(W.finder, bar, `<div class="sr-nlist">${rows || (asked && !read ? '' : note(G.find, none))}</div>${said}`) };
  }

  // ---- the binding: what it would change, and what it changed
  if (n.tools.includes(N.tools.change)) {
    const ch = n.change ? changeOf(D, n, n.change.project, n.change.key) : null, chosen = here && !bound ? entryOf(D, n, n.chosen[here.id] ?? null) : null;
    // What can be put right here offers its fix; a line that has no place is shown as it would be written.
    const findings = (ch?.findings ?? []).map((/** @type {any} */ x) => alert(G[x.kind] ?? G.refused, fill(W[`${x.kind}Missing`], x), fill(W[`${x.kind}About`], { ...x, project: P[ch?.project ?? '']?.name, owner: entryOf(D, n, ch?.key ?? null)?.authority.owner }), W[`${x.kind}Fix`] ? C(`nat:fix:${x.kind}`, G.fix, W[`${x.kind}Fix`], W[`${x.kind}FixAbout`]) : '')
      + (x.kind === 'place' ? `<div class="sr-ncodes">${x.lines.map((/** @type {string} */ l) => `<div class="sr-dl"><i> </i><code>${esc(l)}</code><small></small></div>`).join('')}</div>` : '')).join('');
    const hunk = (/** @type {any} */ f) => `<section class="sr-ndiff"><h3 class="sr-strip-h">${icon(G.file)}<code>${esc(f.path)}</code><small>${esc(f.before == null ? W.newFile : fill(W.linesAdded, { n: f.hunks.reduce((/** @type {number} */ k, /** @type {any} */ h) => k + h.added.length, 0) }))}</small></h3><div class="sr-ncodes">${f.hunks.map((/** @type {any} */ h) => {
      const paint = (/** @type {string[]} */ xs) => (xs.length ? linesOf(D.languages, f.language, xs.join('\n')) : []);
      return paint(h.removed).map((x) => `<div class="sr-dl sr-del"><i>−</i><code>${x || ' '}</code><small></small></div>`).join('') + paint(h.added).map((x, i) => `<div class="sr-dl sr-add"><i>+</i><code>${x || ' '}</code><small>${esc(h.rules?.[i] ?? h.rule)}</small></div>`).join(''); }).join('')}</div></section>`;
    const after = n.inserted && bound && !ch, opens = (/** @type {string} */ kind) => !be?.found || refOf(D, n, be, kind);
    const bar = ui.cbar(W.binding, [
      chosen && !ch ? `${n.version ? C('nat:pin', G.lock, W.pin, W.pinAbout) : ''}${C('nat:bind', G.binding, W.preview, W.previewAbout)}` : '',
      n.change?.assumed ? `${N.same.map((/** @type {string} */ id) => (id === n.project ? ui.here(G.language, word(P[id].language)) : C(`nat:same:${id}`, G.language, word(P[id].language), W.sameAbout))).join('')}${sep}${C(`nat:open:${n.change.from}`, G.back, P[n.change.from].name, fill(W.openAbout, P[n.change.from]))}` : '',
      ch && !ch.findings.length && !n.change.assumed && (ch.files.length || !N.finds) ? C('nat:insert', G.accept, W.insert, W.insertAbout) : '', ch && !n.change.assumed ? C('nat:drop', G.close, W.drop, W.dropAbout) : '',
      n.past.length ? C('nat:undo', G.undo, W.undo, W.undoAbout, false, N.keys.undo.replaceAll('+', ' ')) : '', n.future.length ? C('nat:redo', G.redo, W.redo, W.redoAbout, false, N.keys.redo.replaceAll('+', ' ')) : '',
      bound && !ch ? C('nat:regenerate', G.again, W.regenerate, W.regenerateAbout) : '',
      bound && !ch ? `${sep}${C('nat:follow:definition', G.definition, W.definition, W.definitionAbout)}${opens('source') ? C('nat:follow:source', G.source, W.source, W.sourceAbout) : ''}${opens('contract') ? C('nat:follow:contract', G.contract, W.contract, W.contractAbout) : ''}${!be?.found || sourceOf(D, n, be) ? C('nat:follow:circuit', G.circuit, W.circuit, W.circuitAbout) : ''}` : '',
      bound && !ch && be?.newer && !n.kept ? `${sep}${C('nat:newer', G.newer, fill(W.newer, be.newer), W.newerAbout, !!n.newer)}` : '',
    ].join(''));
    const pin = chosen && !ch && chosen.version != null ? `<div class="sr-npin"><label class="sr-bfield"><span>${esc(fill(W.pinVersion, { name: chosen.identity }))}</span><input type="text" data-t="input:nat-version" data-form="nat-version" value="${esc(n.version)}" placeholder="${esc(chosen.version)}" spellcheck="false" autocomplete="off"></label></div>` : '';
    const moved = n.newer && be ? `<section class="sr-ndiff">${alert(G.newer, fill(W.moved, be.newer), be.newer.says, C('nat:fix:contract', G.fix, fill(W.keep, be), W.keepAbout))}<div class="sr-ncodes">${sourceOf(D, n, be).given.map((/** @type {any} */ g) => `<div class="sr-dl"><i> </i><code>${esc(`${g.name}: ${g.schema?.type ?? g.type}`)}</code><small>${esc(W.both)}</small></div>`).join('')}<div class="sr-dl sr-add"><i>+</i><code>${esc(`${be.newer.adds.name}: ${be.newer.adds.type}`)}</code><small>${esc(be.newer.version)}</small></div></div></section>` : '';
    const again = n.again && !ch ? note(n.again.lines ? G.refused : G.ok, fill(W.again, n.again)) : '', same = after ? n.inserted.files.map((/** @type {string} */ k) => row1(`nat:file:${k}`, G.file, `<code>${esc(splitKey(k)[1])}</code>`, n.front === k, W.openFile)).join('') : '';
    out[N.tools.change] = { html: pane(W.binding, bar, `${pin}${findings}${moved}${ch ? ch.files.map(hunk).join('') || (ch.findings.length ? '' : note(G.ok, W.already)) : ''}${again}${after ? `${note(G.ok, fill(W.inserted, d.inserted))}<div class="sr-nlist">${same}</div>` : ''}${!ch && !after && !pin && !moved ? note(G.binding, W.noBinding) : ''}`) };
  }

  // ---- what the last reading changed in the rule's SEJ
  if (n.tools.includes(N.tools.changes)) {
    const before = ruleBefore(D, n), now = ruleSource(D, n), strip = before && now ? stripHtmlOf(stripOfSources(bare(before), bare(now), { D: D.cm }), { D: D.cm, W: D.cm.strip, paint: ui.paint }).replace(/ data-t="strip-[a-z-]+"/g, '') : '';
    out[N.tools.changes] = { html: strip ? `<section class="sej-strip sr-strip" aria-label="${esc(fill(W.strip, { identity: R0(D).identity }))}"><h3 class="sr-strip-h">${icon(G.extract)}<span>${esc(fill(W.strip, { identity: R0(D).identity }))}</span></h3>${strip}</section>` : note(G.extract, W.noChanges) };
  }

  // ---- the cases: the client's runs, the rule's comparison, the other capability tried
  if (n.tools.includes(N.tools.cases)) out[N.tools.cases] = { html: casesHtml(D, s, ui, { C, sep, pane, note, alert, row1, d, here, be, bound }) };
  if (n.tools.includes(N.tools.walk)) out[N.tools.walk] = { html: walkHtml(D, s, ui, { C, sep, pane, note, alert, row1, d }) };
  if (n.tools.includes(N.tools.recording)) out[N.tools.recording] = { html: recordingHtml(D, s, ui, { C, sep, pane, note, alert, row1, d }) };
  return out;
}
/** The engineer's rule, as data/native/rule.json gives it. @param {any} D */
const R0 = (D) => D.native.rule;
/** A circuit's SEJ alone, as the strip compares it. @param {any} x */
const bare = (x) => { const { feature, ...rest } = x; return { ...rest, examples: x.examples ?? [] }; };

/** @param {any} D @param {any} s @param {any} ui @param {any} h */
function casesHtml(D, s, ui, h) {
  const n = s.nat, N = D.native, W = N.words, G = N.glyphs, { C, sep, pane, note, alert, d, here, be, bound } = h, E = N.index;
  const ofRule = n.rule && here?.id === R0(D).project && n.front === ruleKey(D);
  if (ofRule && n.rule.reuse) {
    const x = reuseOf(D, n);
    return pane(W.cases, ui.cbar(W.cases, `${C('nat:extract', G.extract, W.extract, W.extractAbout)}${C('nat:reuse', G.close, W.closeReuse, W.closeReuseAbout, true)}`), note(G.compare, fill(W.reuseLine, { key: entryRef(x.e), fits: x.fits, total: x.total }))
      + table([W.case, W.given, fill(W.asksFor, { name: tail(x.e.identity) }), W.answers, W.expected], x.rows.map((/** @type {any} */ r, /** @type {number} */ i) => row([esc(r.label), `<code>${esc(shown(R0(D).cases[i].given))}</code>`, `<code class="sr-nbad">${esc(r.missing.join(', '))}</code>`, `<code>${esc(r.answers.join(' · '))}</code>`, `<code>${esc(r.expect)}</code>`], 'off'))));
  }
  if (ofRule && n.rule.read != null) {
    const c = n.compared, now = verifiedNow(D, n), off = c?.rows.find((/** @type {any} */ r) => !r.agree), kept = off && n.rule.kept.some((/** @type {any} */ k) => canonical(k.given) === canonical(off.given)), x = readRule(D, n.rule.read);
    const bar = ui.cbar(W.cases, [x.branches.some((/** @type {any} */ b) => b.refused) ? '' : C('nat:verify', G.verify, c ? W.verifyAgain : W.verify, W.verifyAbout), off && !kept && now ? C('nat:retain', G.retain, W.retain, W.retainAbout) : '', c && !n.receipt ? C('nat:publish', G.publish, W.publish, W.publishAbout, n.approving) : '', n.receipt ? C('nat:receipt', G.receipt, W.receipt, W.receiptAbout, n.focus === 'receipt') : ''].join(''));
    const src = ruleSource(D, n), L = D.language.profiles[R0(D).language].language;
    const list = table([W.case, W.given, L, W.sej, W.expected, W.at], [...src.examples, ...(now ? c.rows.filter((/** @type {any} */ r) => r.probe) : [])].map((/** @type {any} */ f) => { const r = now || c ? c?.rows.find((/** @type {any} */ y) => y.label === f.label) : null;
      return row([`${icon(r ? (r.agree ? G.ok : G.refused) : G.fixture)}${esc(f.label)}`, `<code>${esc(shown(f.given))}</code>`, `<code>${esc(r ? r.native ?? W.nothingAnswered : '·')}</code>`, `<code>${esc(r?.sej ?? '·')}</code>`, `<code>${esc(f.expect?.outcome ?? W.probed)}</code>`, r?.pointer ? `<code>${esc(r.pointer)}</code>` : ''], r && !r.agree ? 'off' : ''); }));
    const gate = n.blocked ? alert(G.stale, W.blocked, fill(W.blockedAbout, d.blocked)) : n.approving ? `<section class="sr-nask" role="dialog" aria-label="${esc(W.approve)}"><b>${esc(fill(W.approveTitle, { identity: R0(D).identity, version: R0(D).version }))}</b><dl><dt>${esc(W.revision)}</dt><dd><code>${esc(sourceRevision(src))}</code></dd><dt>${esc(W.scope)}</dt><dd><code>${esc(R0(D).authority.publishes)}</code> ${esc(W.yours)}</dd><dt>${esc(W.effects)}</dt><dd>${esc(W.publishEffect)}</dd></dl><span class="opts">${ui.btn('nat:approve', `${icon(G.publish)}<span>${esc(W.approve)}</span>`, 'act primary', W.approveAbout)}${ui.btn('nat:decline', `<span>${esc(W.notNow)}</span>`, 'act', W.notNowAbout)}</span></section>` : '';
    const line = c ? note(now ? (c.holds ? G.ok : G.refused) : G.stale, now ? fill(c.holds ? W.agree : W.differ, { agree: c.rows.filter((/** @type {any} */ r) => r.agree).length, total: c.rows.length, at: off?.pointer ?? '' }) : W.changed) : '';
    return pane(W.cases, bar, `${gate}${list}${line}${n.receipt ? note(G.receipt, fill(W.published, { ...n.receipt, identity: R0(D).identity, revision: short(n.receipt.revision) })) : ''}`);
  }
  if (!be) return pane(W.cases, ui.cbar(W.cases, ui.here(G.fixture, W.cases)), note(G.fixture, W.noCases));
  const src = sourceOf(D, n, be), built = builtNow(D, n), runs = n.runs.filter((/** @type {any} */ r) => r.project === here?.id), live = be.effects?.length && be.project;
  const bar = ui.cbar(W.cases, [C('nat:build', G.build, built ? W.rebuild : W.build, W.buildAbout, built, N.keys.build.replaceAll('+', ' ')), built && live ? C(`nat:ask:${N.live.case}`, G.live, fill(W.live, { label: N.live.case }), W.liveAbout, !!n.asked) : '', runs.length ? C('nat:evidence', G.evidence, W.evidence, W.evidenceAbout, n.focus === 'evidence') : '', runs.length && n.receipt && be.rule ? C('nat:trace', G.trace, W.trace, W.traceAbout, n.focus === 'trace') : '',
    runs.length && be.rule ? `${sep}${N.same.filter((/** @type {string} */ id) => id !== here.id && !n.pins[id]).map((/** @type {string} */ id) => C(`nat:same:${id}`, G.language, fill(W.same, { language: D.language.profiles[N.projects[id].language].language }), W.sameAbout)).join('')}` : ''].join(''));
  const ask = n.asked && built ? `<section class="sr-nask" role="dialog" aria-label="${esc(W.askTitle)}"><b>${esc(fill(W.askTitle, { identity: be.identity }))}</b><dl><dt>${esc(W.given)}</dt><dd><code>${esc(shown(src.examples.find((/** @type {any} */ f) => f.label === n.asked).given))}</code></dd><dt>${esc(W.revision)}</dt><dd><code>${esc(short(bound.revision))}</code></dd><dt>${esc(W.scope)}</dt><dd><code>${esc(be.authority.scope)}</code></dd><dt>${esc(W.effects)}</dt><dd>${esc(be.effects.join(' · '))}</dd></dl><span class="opts">${ui.btn('nat:admit', `${icon(G.live)}<span>${esc(W.admit)}</span>`, 'act primary', W.admitAbout)}${ui.btn('nat:decline', `<span>${esc(W.notNow)}</span>`, 'act', W.notNowAbout)}</span><small>${esc(W.simulated)}</small></section>` : '';
  const list = built ? src.examples.map((/** @type {any} */ f) => { const r = n.runs.findLast((/** @type {any} */ x) => !x.live && x.label === f.label && x.key === bound.key && x.project === here.id && x.build === n.built[here.id].digest);
    return h.row1(`nat:case:${f.label}`, r ? (r.handled ? G.ok : G.refused) : G.fixture, `<b>${esc(f.label)}</b><code>${esc(shown(f.given))}</code><code>${esc(r ? r.outcome : fill(W.expectsIt, f.expect))}</code><span>${esc(r ? fill(r.handled ? W.returned : W.threw, r) : W.notRun)}</span>`, n.run && n.run === r?.id, fill(r ? W.openRun : W.runCase, { label: f.label })); }).join('') : '';
  const past = runs.length ? `<p class="sr-q">${esc(W.runsTitle)}</p>${table([W.run, W.mode, W.case, W.outcome, W.revision, W.effect], runs.map((/** @type {any} */ r) => row([ui.btn(`nat:run:${r.id}`, `<code>${esc(r.id)}</code>`, `sr-nlink${n.run === r.id ? ' on' : ''}`, fill(W.openRun, r)), esc(r.live ? W.live1 : W.retained), esc(r.label), `<code>${esc(r.outcome)}</code>`, `<code>${esc(short(r.revision))}</code>`, r.live && r.before != null ? `<code>${esc(fill(W.stock, r))}</code>` : esc(W.noEffect)], r.live ? 'live' : '')))}` : '';
  return pane(W.cases, bar, `${ask}${built ? `<div class="sr-nlist">${list}</div>` : note(G.build, W.buildFirst)}${past}`);
}

/** The walkthrough: how much the agent does, what it may press, and each step with what it expected and saw. @param {any} D @param {any} s @param {any} ui @param {any} h */
function walkHtml(D, s, ui, h) {
  const n = s.nat, N = D.native, W = N.words, G = N.glyphs, X = N.walk, w = n.walk, S = X.status, { C, sep, pane, note, alert, d } = h;
  if (!w) return pane(W.walk, ui.cbar(W.walk, C('nat:watch', G.agent, W.watch, W.watchAbout)), note(G.agent, W.noWalk));
  const mode = X.modes.find((/** @type {any} */ m) => m.id === w.mode), next = nextOf(D, w), over = [S.completed, S.cancelled].includes(w.status), ours = [S.taken].includes(w.status), can = w.approved && !over && !ours && w.status !== S.blocked && next;
  const bar = ui.cbar(W.walk, [
    X.modes.map((/** @type {any} */ m) => (m.id === w.mode ? ui.here(m.glyph, m.word) : C(`nat:walk-mode:${m.id}`, m.glyph, m.word, m.about))).join(''), sep,
    w.mode && !w.approved ? C('nat:walk-approve', G.accept, W.approveScope, W.approveScopeAbout) : '',
    can && mode.plays ? C('nat:walk-play', G.play, W.walkPlay, W.walkPlayAbout) : '', can ? C('nat:walk-step', G.step, mode.teaches ? W.walkShow : W.walkStep, W.walkStepAbout) : '',
    can && w.status === S.running ? C('nat:walk-pause', G.pause, W.walkPause, W.walkPauseAbout) : '',
    w.approved && !over && !ours ? C('nat:walk-take', G.take, W.take, W.takeAbout) : '', ours ? C('nat:walk-back', G.agent, W.handBack, W.handBackAbout) : '',
    w.approved && !over ? C('nat:walk-cancel', G.stop, W.cancel, W.cancelAbout) : '', w.status === S.cancelled ? C('nat:walk-resume', G.play, W.resume, W.resumeAbout) : '',
    w.status === S.completed ? C('nat:rec', G.record, W.record, W.recordAbout) : '',
  ].join(''), C('nat:walk-scope', G.authority, fill(W.scopeLine, { n: X.scope.allows.length }), W.scopeAbout, n.focus === 'scope'));
  const held = w.held ? alert(G.refused, fill(W.held, w.held), W.heldAbout) : '';
  const rows = X.steps.map((/** @type {any} */ x, /** @type {number} */ i) => { const y = w.done.find((/** @type {any} */ z) => z.id === x.id), at = next?.id === x.id, no = w.held?.step === x.id;
    return row([`${icon(y ? G.ok : no ? G.refused : at ? G.go : G.wait)}${ui.btn(`nat:walk-at:${x.id}`, `${i + 1}. ${esc(x.word)}`, `sr-nlink${n.focus === `step:${x.id}` ? ' on' : ''}`, x.says)}`, esc(y ? (y.by === X.by.agent ? W.agent : W.you) : at ? (w.now ? W.acting : W.nextUp) : ''), `<code>${esc(x.expects.value)}</code>`, `<code${no ? ' class="sr-nbad"' : ''}>${esc(y?.observed ?? (no ? w.held.observed : ''))}</code>`], `${at ? 'here' : ''}${no ? ' off' : ''}`); });
  return pane(W.walk, bar, `${held}${note(w.status === S.completed ? G.ok : w.status === S.cancelled ? G.stop : G.agent, `${X.says[w.status]} ${fill(W.doneOf, { done: w.done.length, total: X.steps.length })}`)}${table([W.step, W.by, W.expects, W.sees], rows)}`);
}

/** The recording: what is captured, what is masked, each chapter at its time, and the file it exports. @param {any} D @param {any} s @param {any} ui @param {any} h */
function recordingHtml(D, s, ui, h) {
  const n = s.nat, N = D.native, W = N.words, G = N.glyphs, X = N.recording, T = X.status, r = n.rec, { C, sep, pane, note, alert, d } = h;
  if (!r) return pane(W.recording, ui.cbar(W.recording, C('nat:rec', G.record, W.record, W.recordAbout)), note(G.record, W.noRecording));
  const done = r.status === T.recorded, bar = ui.cbar(W.recording, [
    !r.chapters.length ? X.sources.map((/** @type {any} */ x) => (x.id === r.source ? ui.here(x.glyph, x.word) : C(`nat:rec-source:${x.id}`, x.glyph, x.word, x.about))).join('') + sep : '',
    r.source && [T.idle, T.denied].includes(r.status) ? C('nat:rec-ask', G.ask, r.status === T.denied ? W.askAgain : W.askCapture, W.askCaptureAbout) : '', r.status === T.ready ? C('nat:rec-start', G.record, W.start, W.startAbout) : '', r.status === T.interrupted ? C('nat:rec-continue', G.record, W.carryOn, W.carryOnAbout) : '',
    done ? `${C('nat:rec-replay', G.play, W.replay, W.replayAbout)}${C('nat:rec-captions', G.captions, W.captions, W.captionsAbout, r.captions)}${C('nat:rec-narration', G.narration, W.narration, W.narrationAbout, r.narration)}${C('nat:rec-export', G.export, W.export, W.exportAbout)}` : '',
  ].join(''));
  const masks = `<p class="sr-q">${esc(W.masks)}</p>${X.fields.map((/** @type {any} */ f) => h.row1(`nat:rec-mask:${f.id}`, f.locked ? G.lock : r.masks.includes(f.id) ? G.masked : G.seen, `<b>${esc(f.word)}</b><span class="sr-nmask${r.masks.includes(f.id) ? ' on' : ''}">${esc(r.masks.includes(f.id) ? W.masked : f.sample)}</span><em>${esc(f.locked ? fill(W.lockedAs, f) : '')}</em>`, n.focus === `mask:${f.id}`, f.locked ? W.lockedAbout : W.maskAbout)).join('')}`;
  const state = r.status === T.denied ? alert(G.refused, X.says[r.status], W.deniedAbout) : r.status === T.interrupted ? alert(G.stale, fill(X.says[r.status], { at: d.rec.breakAt }), fill(W.interruptedAbout, { n: r.chapters.length })) : note(done ? G.ok : G.record, X.says[r.status]);
  const rows = r.chapters.map((/** @type {string} */ id, /** @type {number} */ i) => { const x = N.walk.steps.find((/** @type {any} */ y) => y.id === id), say = captionAt(D, s, id);
    return row([ui.btn(`nat:rec-at:${id}`, clock(atOf(D, i)), `sr-nlink${r.at === id ? ' on' : ''}`, fill(W.jump, { at: clock(atOf(D, i)) })), esc(x.word), r.caption === id ? `<input type="text" class="sr-ncap" data-t="input:nat-caption" data-form="nat-caption" value="${esc(say)}" aria-label="${esc(W.caption)}">` : ui.btn(`nat:rec-caption:${id}`, esc(say), 'sr-nlink', W.captionAbout)], r.at === id ? 'here' : ''); });
  const frame = r.source ? frameHtml(D, s, ui) : '';
  const made = r.exported ? note(G.ok, fill(W.exported, { files: r.exported.files.map((/** @type {any} */ f) => f.name).join(', '), width: X.export.width, height: X.export.height })) + note(G.lock, W.notSent) : '';
  return pane(W.recording, bar, `${state}${made}<div class="sr-nrec">${frame}<div>${r.chapters.length ? table([W.time, W.chapter, W.caption], rows) : masks}</div></div>`);
}
/** One frame of the recording, as it would be captured: the code at its chapter in colour, each masked value covered, its caption under it. @param {any} D @param {any} s @param {any} ui */
function frameHtml(D, s, ui) {
  const n = s.nat, N = D.native, W = N.words, X = N.recording, r = n.rec, P = projectsOf(D, n)[N.walk.project], f = /** @type {any} */ (fileOf(D, n, `${P.id}/${P.entry}`)), lines = linesOf(D.languages, f.language, f.text).slice(0, X.frame.lines), id = r.at ?? r.chapters.at(-1) ?? N.walk.steps[0].id;
  const bar = X.fields.map((/** @type {any} */ x) => `<span class="sr-nmask${r.masks.includes(x.id) ? ' on' : ''}" title="${esc(x.word)}">${esc(r.masks.includes(x.id) ? W.masked : x.sample)}</span>`).join('');
  return `<figure class="sr-nframe" aria-label="${esc(W.frame)}"><div class="sr-nframe-top"><b>${esc(P.name)}</b>${bar}</div><pre class="ed-paint sr-nframe-code">${lines.map((x) => `<div class="ed-line">${x || ' '}</div>`).join('')}</pre>${r.captions ? `<figcaption>${esc(captionAt(D, s, id))}</figcaption>` : ''}</figure>`;
}

// ------------------------------------------------------------------ the record behind what is pressed

/** @param {any} D @param {any} s @param {any} ui */
export function natEvidence(D, s, ui) {
  const n = s.nat, N = D.native, W = N.words, E = N.evidence, G = N.glyphs, f = n.focus, docs = /** @type {any} */ (natDocs(D, s)), d = /** @type {any} */ (natData(D, s));
  const card = (/** @type {string} */ k, /** @type {any} */ v, /** @type {string} */ sub, more = '') => ui.wrap(`${ui.head(E[k].glyph, E[k].title, sub)}${v == null ? '' : ui.block(E[k].word, v, v.contractId ?? '')}${more}${ui.proc(E[k].process)}`);
  if (n.part && !f) {
    const c = circuitOf(D, s);
    if (!c) return '';
    const doc = circuitDocOfSej(c.src), part = n.part, r = revealOfDoc(doc, part), st = c.src.steps?.find((/** @type {any} */ x) => `operation:${x.name}` === part), o = c.src.outcomes.find((/** @type {any} */ x) => `variant:${x.id}` === part);
    const sej = ui.block(E.part.word, st ?? o ?? r?.expression ?? { then: c.src.outcomes, given: c.src.given }[part] ?? c.src.given.find((/** @type {any} */ g) => `field:${g.name}` === part) ?? null, `${c.src.id}${st ? ` /steps/${st.name}` : o ? ` /outcomes/${o.id}` : ''}`), spec = c.src.feature;
    const html = spec ? linkedRevealHtmlOf(specOfPart(spec, part, { requestSuffix: D.cm.sej.derives.requestSuffix }), sej, { D: D.cm, W: D.cm.panels.feature, paint: ui.paint, icon }).replace(/ data-t="[^"]*"/g, '') : sej;
    return ui.wrap(`${ui.head(E.part.glyph, part.split(':').slice(1).join(':') || part, `${c.src.id} · ${part}`)}${html}${ui.proc(E.part.process)}`);
  }
  if (!f) return '';
  const [k, i] = f.split(':'), e = entryOf(D, n, n.sel), r = runIn(n);
  if (!E[k]) return '';
  const values = /** @type {Record<string, () => any>} */ ({
    [N.focus.authority]: () => e && { identity: entryRef(e), ...e.authority, effects: e.effects }, [N.focus.usage]: () => e?.usages[Number(i)], [N.focus.chosen]: () => (e ? docs.candidates?.candidates.find((/** @type {any} */ x) => x.identity === e.identity && x.version === e.version) ?? entryRef(e) : null),
    [N.focus.pinned]: () => n.held[n.project] ?? boundOf(n), [N.focus.unpinned]: () => ({ expected: entryOf(D, n, n.chosen[n.project])?.version, observed: n.version }), [N.focus.newer]: () => entryOf(D, n, n.newer)?.newer,
    [N.focus.trace]: () => n.runs.filter((/** @type {any} */ x) => x.project === n.project).map((/** @type {any} */ x) => ({ run: x.id, outcome: x.outcome, revision: x.revision, live: x.live })), [N.focus.evidence]: () => ({ retained: n.runs.filter((/** @type {any} */ x) => !x.live).map((/** @type {any} */ x) => x.id), executed: n.runs.filter((/** @type {any} */ x) => x.live).map((/** @type {any} */ x) => ({ run: x.id, admitted: x.scope, stock: [x.before, x.after] })) }),
    [N.focus.run]: () => r && { ...(docs.admission ? { admission: docs.admission } : {}), request: docs.runRequest, calls: nativeCalls(D, n, r)?.steps.filter((/** @type {any} */ x) => x.calls?.length).map((/** @type {any} */ x) => ({ step: x.name, provider: x.provider, request: x.calls[0].request, answer: x.calls[0].answer })), outcome: r.outcome, result: r.result },
    [N.focus.kept]: () => readRule(D, n.rule.read).native, [N.focus.retained]: () => n.rule.kept.at(-1), [N.focus.blocked]: () => n.blocked, [N.focus.scope]: () => ({ allows: N.walk.scope.allows, never: N.walk.scope.never }),
    [N.focus.step]: () => ({ ...N.walk.steps.find((/** @type {any} */ x) => x.id === i), made: n.walk?.done.find((/** @type {any} */ x) => x.id === i) ?? null }), [N.focus.mask]: () => { const { sample, ...x } = N.recording.fields.find((/** @type {any} */ y) => y.id === i); return x; }, [N.focus.exported]: () => docs.recResult ?? docs.video,
  });
  const v = E[k].doc ? docs[E[k].doc] : values[k]?.();
  return v == null ? '' : card(k, v, d.project || W.openTitle);
}

/** The Explorer over every native project open: its files as they stand, the one in front lit. @param {any} D @param {any} s */
export function natExplorer(D, s) {
  const n = s.nat, N = D.native, W = N.words, G = N.glyphs, P = projectsOf(D, n), W0 = D.surface.workspace.words, open = new Set([...n.tabs.filter((/** @type {string} */ t) => !t.startsWith('~')).map((/** @type {string} */ t) => splitKey(t)[0]), ...(n.project ? [n.project] : [])]);
  const button = (/** @type {string} */ t, /** @type {string} */ inner, cls = '', title = '') => `<button type="button" class="ed-button ${cls}"${title ? ` title="${esc(title)}"` : ''} data-t="${esc(t)}">${inner}</button>`;
  const f0 = n.front && n.front.startsWith('~') ? `<button type="button" class="ed-button ed-file seg-b on" title="${esc(n.front)}" data-t="nat:file:${esc(n.front)}">${icon(G.lock)}<span>${esc(n.front.split('/').slice(1).join('/'))}</span></button>` : '';
  const tree = Object.values(P).map((/** @type {any} */ p) => { const on = open.has(p.id);
    return `${button(`nat:${on ? 'file' : 'open'}:${on ? `${p.id}/${p.entry}` : p.id}`, `${icon(G.project)}${esc(p.name)}<small>${esc(D.language.profiles[p.language].language)}</small>`, `ed-folder${on ? ' expanded' : ''}`, p.name)}${on ? filesOf(D, n, p.id).map((path) => { const k = `${p.id}/${path}`, x = /** @type {any} */ (fileOf(D, n, k)), at = k === n.front; return button(`nat:file:${k}`, `${icon(G.file)}<span>${esc(path.split('/').at(-1))}</span>${x.dirty ? ' ●' : ''}`, `ed-file${at ? ' seg-b on' : ''}`, k); }).join('') : ''}`; }).join('');
  return `<aside id="project-explorer" class="ed-layout ed-explorer" aria-label="${esc(W0.explorer)}"><div class="ed-tree"><h3>${esc(W.projects)}</h3>${tree}${f0 ? `<h3>${esc(W.references)}</h3>${f0}` : ''}</div></aside>`;
}
