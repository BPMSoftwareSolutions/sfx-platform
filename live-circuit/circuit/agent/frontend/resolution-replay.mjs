// @ts-check
/**
 * Offline qualification only: never served. One scene of Project code replayed beat by beat from the kept evidence, as resolution.test.mjs
 * holds it: every check of a beat and of the scene's end, the same for each scene. It runs on its own thread, so the scenes play side by
 * side and the whole set takes as long as its longest scene.
 *
 *   replayed(id, review?)    → { failed, beats }: what did not hold, and each beat's coverage evidence in order (tools/coverage/evidence.mjs);
 *                              with a share named, that share of the circuits' parts opened on their original lines
 */
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { hooksOf } from '../../../../tools/coverage/evidence.mjs';
import { ctx, beatsOf, begin, apply, initial, targets, typeIn, typedOf, viaOf, visualData, spansOf, servesHtml, factsOf, gainOf, fixtureRun, proofOf, pressesOf, presentOf, arrangedOf, framesOf, stoppedAt, nativeEnd, featureOf } from '../js/resolution-view.js';
import { underOf } from '../../sej/js/windows.js';
import { ideScreen } from '../js/ide.js';
import { visualFindings } from '../../sej/js/visual.js';
import { captionHtml } from '../../sej/js/experience.js';
import { captionOf } from '../../sej/js/feature.js';
import { canonical } from '../../sej/js/declaration.js';
import { inlined, problems } from '../../contract-check.js';
import { contracts } from '../js/data.js';
import { langDocs } from '../js/language.js';
import { natDocs } from '../js/native.js';
import { bundle, hold } from './resolution-design.mjs';

/** A scene replayed on a thread of its own, or one share of its source review. @param {string} id @param {{ part: number, of: number }} [review]
 * @returns {Promise<{ failed: string[], beats: [string, any][] }>} */
export const replayed = (id, review) => new Promise((done, refuse) => {
  const w = new Worker(new URL(import.meta.url), { workerData: { scene: id, review } });
  w.once('message', done).once('error', refuse).once('exit', (code) => { if (code) refuse(new Error(`${id} stopped with ${code}`)); });
});

/** Each flow contract by its id, as Project code serves it (frontend/contracts/flow/<id>.schema.json), its registered contracts drawn in. @type {Map<string, any>} */
const flows = new Map();
/** What a document breaks of the flow contract it names. @param {string} id @param {any} doc */
export function flowProblems(id, doc) {
  if (!flows.has(id)) {
    let schema = null;
    try { schema = JSON.parse(readFileSync(new URL(`./contracts/flow/${id}.schema.json`, import.meta.url), 'utf8')); } catch { /* named, and no contract */ }
    flows.set(id, schema && inlined(schema, contracts.values()));
  }
  const whole = flows.get(id);
  return whole ? problems(whole, doc) : [`no flow contract ${id}`];
}
/** The screen Project code draws of a state. @param {any} data @param {any} state */
export function shellHtml(data, state) {
  return ideScreen({ resolution: data }, { resolution: state });
}
const sha = (/** @type {string} */ t) => `sha256:${crypto.createHash('sha256').update(t).digest('hex')}`;
const unesc = (/** @type {string} */ s) => s.replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

/**
 * What the screen shows of the scenario a step serves, each read independently: the reference the step's guide names (feature#scenario), the
 * caption's visible text, the providers marked in it, and each clause's fields in reading order.
 * @param {any} D @param {any} b @param {string} html the screen the step leaves
 */
function shownOf(D, b, html) {
  const guide = unesc(servesHtml(D, b)), reference = /#([a-z0-9-]+)/.exec(guide)?.[1] ?? null;
  const caption = captionHtml(b);
  const visual = html.split(`<section class="step-show" data-scenario="${b.id}">`)[1]?.split('</section>')[0] ?? '';
  /** @type {Record<string, string[]>} */ const visuals = {};
  for (const part of visual.split('data-visual="').slice(1)) {
    const phase = part.slice(0, part.indexOf('"'));
    visuals[phase] = [...new Set([...part.matchAll(/data-fact="([^"]+)"/g)].map((m) => m[1]))];
  }
  return { reference, caption: unesc(caption), providers: [...caption.matchAll(/data-provider="([^"]+)"/g)].map((m) => m[1]), visuals, visual };
}

if (!isMainThread && workerData?.scene) parentPort?.postMessage(workerData.review ? reviewed(bundle(), workerData.scene, workerData.review.part, workerData.review.of) : replay(bundle(), workerData.scene));

/** @param {any} D @param {string} id */
function replay(D, id) {
  const R = ctx(D), scene = D.scenes[id], failed = /** @type {string[]} */ ([]), played = /** @type {[string, any][]} */ ([]);
  const ok = (/** @type {any} */ c, /** @type {string} */ msg) => { if (!c) failed.push(msg); return !!c; };
  const design = JSON.parse(readFileSync(new URL('../../../../docs/coverage/scenario-resolution.json', import.meta.url), 'utf8')).designs[0].id;
  const kinds = new Set(D.project.reading.unassigned.map((/** @type {any} */ u) => u.kind));
  const beats = beatsOf(scene);
  let s = initial(D, id);
  const start = s;
  for (const [k, b] of beats.entries()) {
    /** @type {Record<string, string>} */ const hooks = {};
    const before = failed.length;
    s = begin(D, s, k);
    if (b.agent) {
      const t = s.said.at(-1), facts = factsOf(D, s);
      for (const m of b.agent.says.matchAll(/\{([a-zA-Z_]+)\}/g)) ok(facts[m[1]] != null, `${id} ${b.id}: the agent names ${m[1]}, a fact the state doesn't have`);
      ok(!/\{[a-zA-Z_]+\}/.test(t.says), `${id} ${b.id}: the agent's words keep a hole: ${t.says}`);
      ok(b.do.some((/** @type {any} */ a) => a.turn), `${id} ${b.id}: an agent's beat takes its turn`);
      for (const e of t.evidence) ok(e.value != null, `${id} ${b.id}: the agent rests on ${e.label}, which holds nothing`);
    }
    for (const a of b.do) {
      // A drag picks up a part the screen draws (a window's tab, a sash) and lets go on parts it draws when it lets go (a dock guide); a key
      // presses what the workspace answers it with, where its part is.
      if (a.drag || a.key) {
        if (a.drag) { const [kind, ...rest] = a.drag.split(':'), w = rest.join(':'); ok(shellHtml(D, s).includes(kind === 'window' ? `data-window="${w}"` : kind === 'float' ? `data-place="${w}"` : `data-sash="${w}"`), `${id} beat ${k + 1} (${b.id}): ${a.drag} is not on the screen to pick up`); }
        if (a.on) ok(targets(D, s).has(a.on), `${id} beat ${k + 1} (${b.id}): the key's part ${a.on} is not on the screen`);
        const ps = pressesOf(D, s, a);
        ok(ps.length > 0, `${id} beat ${k + 1} (${b.id}): ${a.key ?? a.drag} presses nothing here`);
        for (const [i, p] of ps.entries()) {
          if (a.drag?.startsWith('window:') && i > 0) ok(targets(D, s).has(p), `${id} beat ${k + 1} (${b.id}): ${p} is not on the screen to let go on`);
          try { s = apply(D, s, p); } catch (e) { ok(false, `${id} beat ${k + 1} (${b.id}): ${p} fails: ${/** @type {any} */ (e).message}`); break; }
        }
        continue;
      }
      const t = a.click ?? a.hover ?? a.type;
      if (!t) continue;
      // A press that plays something, stopped while it plays: what stops it is on the screen once the step it names is made.
      if (a.stop) {
        ok(targets(D, s).has(t), `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
        for (const hook of hooksOf(a)) hooks[hook] = targets(D, s).has(hook) ? 'found' : 'missing';
        const at = stoppedAt(D, s, a);
        ok(!!at && targets(D, at).has(a.stop.press), `${id} beat ${k + 1} (${b.id}): ${a.stop.press} is not on the screen once ${a.stop.at} is made`);
        if (at) s = apply(D, at, a.stop.press);
        continue;
      }
      if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
      const on = targets(D, s).has(t) && shellHtml(D, s).includes(`data-t="${t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`);
      ok(on, `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
      for (const hook of hooksOf(a)) hooks[hook] = targets(D, s).has(hook) ? 'found' : 'missing';
      if (!targets(D, s).has(t)) break;
      if (a.click) {
        const shownAs = framesOf(D, s, a.click);
        s = apply(D, s, a.click);
        if (shownAs) ok(canonical(shownAs.at(-1)?.s.nat) === canonical(s.nat), `${id} beat ${k + 1} (${b.id}): playing ${a.click} ends elsewhere than pressing it`);
      } else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a), D);
    }
    // Every window stands at its least size or more at the frame the windows document gives, laid out by an arrangement its contract holds.
    {
      const L = D.windows, a = arrangedOf(D, s), under = underOf(L, a, new Set(presentOf(D, s)), L.frame.w, L.frame.h);
      ok(under.length === 0, `${id} beat ${k + 1} (${b.id}): ${under.join(', ')} stand under their least size at ${L.frame.w} by ${L.frame.h}`);
      try { hold('windows#/$defs/arrangement', a, `${id} beat ${k + 1} (${b.id}) arrangement`); } catch (e) { ok(false, /** @type {any} */ (e).message); }
    }
    const html = shellHtml(D, s), data = visualData(D, s);
    ok(visualFindings(b, data).length === 0, `${id} ${b.id}: ${visualFindings(b, data).join(', ')}`);
    // A draft the proof ran for real holds the projection verifier to it: every fixture its native run parted on is one the verifier named.
    { const nv = /** @type {any} */ (data).lang?.native; if (nv) ok(nv.holds, `${id} beat ${k + 1} (${b.id}): the draft run natively parts on ${nv.parted}${nv.others ? ` and its projection parts in ${nv.others}` : ''}, which the projection verifier doesn't name`); }
    ok(data.explorer.visible === html.includes('id="project-explorer"') && (!data.explorer.visible || html.includes('ed-file' + (s.ide.enabled ? ' seg-b' : '') + ' on" title="' + data.explorer.path + '"')),
      `${id} ${b.id}: Explorer must reveal the selected project path, including during execution`);
    if (s.trial?.invalid) {
      ok(!data.output && !data.visits && !html.includes('data-output=') && html.includes('aria-invalid="true"') && html.includes('role="alert"'), `${id} ${b.id}: invalid data must clear the run and identify the field`);
    } else if (s.executed.includes(s.rev) && s.run) {
      const tr = s.trial?.trace ?? R.trace(s, s.run), result = data.output, invocation = s.trial?.record.run ?? s.run;
      ok(result && result.run === invocation && result.record.revision === tr?.revision && result.visit === tr?.visits[0]?.id &&
        html.includes(`data-run="${invocation}" data-visit="${result.visit}" data-view="${result.view}"`) && (s.ide.enabled ? html.includes('class="ed-flow"') && html.includes('class="ed-code"') : html.includes('class="sr-canvas"')),
        `${id} ${b.id}: expected this run's output beside its circuit`);
      if (result?.kind === 'ui') {
        ok(html.includes(result.frame.image), `${id} ${b.id}: the application must display the recorded state`);
        ok(html.includes('data-t="output:reopened"') === !!result.record.reopened && html.includes('data-t="output:file"') === !!result.record.file, `${id} ${b.id}: the available artifacts must belong to this run`);
      }
    }
    if (s.issue) {
      const x = data.issue;
      ok(x && x.reproduced && html.includes('data-diagnosis=') && html.includes(x.expected) && html.includes(x.failure), `${id} ${b.id}: retain the failing comparison while debugging`);
      ok(targets(D, s).has('publish') === x.ready && !s.published.includes(s.rev), `${id} ${b.id}: publication must be separate and gated on successful regression checks`);
      if (x.proposed) ok(html.includes('class="sr-diff"') && x.affected.every((/** @type {string} */ c) => html.includes(c)), `${id} ${b.id}: show the proposed change and affected consumers`);
      if (x.applied) ok(x.failedDigest !== x.workingDigest && s.published.includes(s.issue.spec.baseline), `${id} ${b.id}: isolate the working revision and retain the original`);
    }
    if (s.review) {
      const review = data.review;
      ok(s.sel === `part:${review.component}` && s.chip === s.review.scenario.obligation && html.includes(`data-original="${review.component}"`) && review.linked, `${id} ${b.id}: source must appear alongside the selected circuit component`);
      for (const x of review.spans) {
        if (!x.held) ok(html.includes('data-baseline="true"') && html.includes(D.review.words.baseline), `${id} ${b.id}: label the original commit when a working edit has changed its content`);
        const [from, to] = x.lines, excerpt = html.split(`href="${x.link}"`)[1]?.split('</details>')[0] ?? '';
        const lines = [...excerpt.matchAll(/sr-source-line selected" data-line="(\d+)"/g)].map((m) => Number(m[1]));
        ok(excerpt.includes('data-copy-source') && lines.length === to - from + 1 && lines.every((n, i) => n === from + i), `${id} ${b.id}: highlighted lines and copy action must match ${x.link}`);
        // The marked lines are the imported bytes at those lines.
        const f = D.project.from.files.find((/** @type {any} */ file) => file.path === x.path), first = (f.origin ?? {}).first ?? 1;
        ok(D.code[x.path].split('\n').slice(from - first, to - first + 1).length === to - from + 1, `${id} ${b.id}: ${x.link} names lines the imported file doesn't have`);
      }
    }
    // The step shows its own scenario: the reference, its exact clauses with the providers that drive them, and each clause's fields.
    const sc = D.experience.features.find((/** @type {any} */ f) => f.scene === id)?.feature.scenarios.find((/** @type {any} */ x) => x.id === b.serves.scenario);
    const shown = shownOf(D, b, html);
    ok(sc && shown.reference === sc.id && shown.caption === captionOf(sc) && JSON.stringify(shown.providers) === JSON.stringify(sc.providers), `${id} ${b.id} must show its own canonical Given, When and Then with its providers`);
    ok(Object.keys(shown.visuals).join(',') === 'given,when,then', `${id} ${b.id}: missing visual evidence for a clause`);
    for (const part of shown.visual.split('data-visual="').slice(1)) ok(part.includes('data-fact="') && !/\b(?:undefined|null)\b|\{[\w.-]+\}/.test(part), `${id} ${b.id}: empty visual value`);
    ok(JSON.stringify([...shown.visual.matchAll(/data-effect="([^"]+)"/g)].map((m) => m[1])) === JSON.stringify(b.providers.map((/** @type {any} */ x) => x.id)), `${id} ${b.id}: the visual omits a provider`);
    // Every document the language edit writes holds its flow contract: request, projection, draft, change, verification, decision and result.
    for (const [name, x] of Object.entries(langDocs(D, s) ?? {})) if (x?.contractId) {
      const p = flowProblems(x.contractId, x);
      ok(!p.length, `${id} beat ${k + 1} (${b.id}) ${name} breaks flow/${x.contractId}: ${p.slice(0, 3).join('; ')}`);
    }
    // Every document the engineer's own language answers holds its flow contract, at every beat.
    if (s.nat) for (const [name, x] of Object.entries(natDocs(D, s))) if (x?.contractId) {
      const p = flowProblems(x.contractId, x);
      ok(!p.length, `${id} beat ${k + 1} (${b.id}) ${name} breaks flow/${x.contractId}: ${p.slice(0, 3).join('; ')}`);
    }
    // Every element the screen draws for pressing does something when pressed. (The tab already open is the one press allowed to change
    // nothing; the camera and the theme act on the page, not the state.)
    for (const m of html.matchAll(/<(button|g|div|span|li)\b[^>]*?data-t="([^"]+)"[^>]*>/g)) {
      const t = m[2].replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      if (t === 'theme' || t.startsWith('cam:') || t.startsWith('input:') || /class="[^"]*\bseg-b[^"]*\bon\b/.test(m[0])) continue;
      let after;
      try { after = apply(D, s, t); } catch (e) { ok(false, `${id} beat ${k + 1} (${b.id}): ${t} fails when pressed: ${/** @type {any} */ (e).message}`); continue; }
      ok(JSON.stringify({ ...after, at: 0 }) !== JSON.stringify({ ...s, at: 0 }), `${id} beat ${k + 1} (${b.id}): ${t} changes nothing when pressed`);
    }
    // A tie pressed opens on its drawing, over its ends, each end its callout.
    if (s.tie && s.trigger && s.chip && s.view === D.surface.views[0].id) {
      const at = html.indexOf('class="lens sr-run sr-asml'), lensHtml = at < 0 ? '' : html.slice(at), o = lensHtml.slice(lensHtml.indexOf('<g class="sr-tieon'));
      ok(lensHtml.includes('<g class="sr-tieon') && o.split('<rect class="sr-call-end"').length - 1 === o.split('<foreignObject').length - 1 && o.includes('<foreignObject'), `${id} beat ${k + 1} (${b.id}): the tie pressed (${s.tie}) doesn't open on its drawing over its ends`);
    }
    // No press reaches a function's own circuit: the levels beneath a chip are only those the data names.
    ok(!/data-t="src:/.test(html), `${id} beat ${k + 1} (${b.id}): a list of the revision's circuits stands beside the assembly`);
    played.push([[design, id, b.chapter, b.id].join('/'), {
      held: failed.length === before && Object.values(hooks).every((h) => h === 'found'), hooks, view: sha(JSON.stringify(s)),
      reference: shown.reference, caption: shown.caption, providers: shown.providers, visuals: shown.visuals,
    }]);
  }
  // It ends where it says, complete: every action it resolved standing for a feature, every step accounted for.
  const E = scene.ends ?? {};
  ok(Object.keys(E).length > 0, `${id} declares where it ends`);
  if (E.rev) ok(s.rev === E.rev, `${id} ends at ${s.rev}, not ${E.rev}`);
  const res = s.resolved.includes(s.rev) ? R.resolution(s) : [];
  for (const [a, want] of Object.entries(E.dispositions ?? {})) { const r = res.find((/** @type {any} */ x) => x.trigger.action === a); ok(r?.disposition === want, `${id} ends with ${a} at ${r?.disposition ?? 'never resolved'}, not ${want}`); }
  for (const r of res) ok(D.ruleset.resolved.includes(r.disposition), `${id} ends with ${r.trigger.action} open at ${r.disposition}`);
  if (E.verified) { const p = proofOf(D, s); ok(s.verified.includes(s.rev) && p && p.held === p.cases, `${id} ends unverified: ${p ? `${p.held} of ${p.cases}` : 'never run'}`); }
  if (E.published) ok(s.published.includes(s.rev), `${id} ends unpublished at ${s.rev}`);
  if (E.executed) ok(s.executed.includes(s.rev) && !!s.run, `${id} ends unexecuted at ${s.rev}`);
  // A scene in the engineer's own language ends in its feature's first outcome, in its outcome contract.
  if (E.native) { const r = nativeEnd(D, s), first = featureOf(D, scene).outcomes[0].id, p = flowProblems(r.contractId, r); ok(r.status === first, `${id} ends ${r.status}, not ${first}`); ok(!p.length, `${id}'s outcome breaks flow/${r.contractId}: ${p.slice(0, 3).join('; ')}`); }
  if (E.edited) { const r = s.lang?.result; ok(r?.status === D.language.outcomes.applied && r.revision !== r.was, `${id} ends unedited: ${r ? `${r.status} on ${r.revision.slice(0, 10)}` : 'nothing decided'}`); }
  // The proof ends proven: every kernel agreeing on every backend fixture, every projection agreeing with its kernel, every end-to-end case the same on every kernel.
  if (E.proven) { const d = /** @type {any} */ (visualData(D, s)).prove; ok(!!d?.proven && d.agree === d.fixtures && d.projections?.agree === d.fixtures && d.every?.agree === d.every?.cases, `${id} ends unproven: ${d ? `${d.agree} of ${d.fixtures} agree, ${d.projections?.agree ?? 0} projections, ${d.every?.agree ?? 0} of ${d.every?.cases ?? 0} end to end` : 'no proof'}`); }
  const doc = s.resolved.includes(s.rev) ? R.document(s) : null;
  if (doc) {
    try { hold('document', doc, `${id}'s scenarios document`); hold('resolution', R.record(s), `${id}'s resolution record`); } catch (e) { ok(false, /** @type {Error} */ (e).message); }
    ok(doc.coverage.claimed + doc.unassigned.reduce((n, /** @type {any} */ u) => n + u.steps, 0) === doc.coverage.steps && doc.unassigned.every((/** @type {any} */ u) => kinds.has(u.kind)), `${id} ends with a step neither claimed nor given its reason by rule`);
    if (E.unassigned != null) ok(doc.unassigned.reduce((n, /** @type {any} */ u) => n + u.steps, 0) === E.unassigned, `${id} ends with ${doc.coverage.unassigned} steps no feature accounts for, not ${E.unassigned}`);
    if (E.scenarios) ok(JSON.stringify(doc.scenarios.map((/** @type {any} */ x) => x.id).sort()) === JSON.stringify([...E.scenarios].sort()), `${id} ends with scenarios ${doc.scenarios.map((/** @type {any} */ x) => x.id).join(', ')}, not ${E.scenarios.join(', ')}`);
    const d0 = start.resolved.includes(start.rev) ? R.document(start) : null;
    if (E.semantic && d0) ok((doc.digests.semantic === d0.digests.semantic) === (E.semantic === 'same'), `${id} ends with its meaning ${E.semantic === 'same' ? 'moved' : 'unmoved'}`);
    if (E.binding && d0) ok((doc.digests.binding === d0.digests.binding) === (E.binding === 'same'), `${id} ends with its binding ${E.binding === 'same' ? 'moved' : 'unmoved'}`);
  }
  if (E.fixtures) ok(s.ranFixtures && D.fixtures.fixtures.every((/** @type {any} */ f) => fixtureRun(D, f).holds), `${id} ends without every fixture holding`);
  const g = gainOf(D, s);
  ok(g && g.saved > 0 && g.before > g.here, `${id} saves nothing: ${JSON.stringify(g && { before: g.before, here: g.here })}`);
  ok(s.focus === 'gain' && shellHtml(D, s).includes('class="sr-gain"'), `${id} doesn't end on what it saves, its records beside it`);
  return { failed, beats: played };
}

/**
 * Source review works on the whole transformed repository, beyond the narrated example: every part of every circuit links its lines. One
 * share of the circuits, so the shares run side by side. @param {any} D @param {string} id @param {number} part @param {number} of
 */
function reviewed(D, id, part, of) {
  const R = ctx(D), failed = /** @type {string[]} */ ([]), start = initial(D, id);
  const ok = (/** @type {any} */ c, /** @type {string} */ msg) => { if (!c) failed.push(msg); return !!c; };
  const circuits = R.document(start).scenarios;
  ok(circuits.length > 0, `${id}: no transformed circuits to inspect`);
  for (const sc of circuits.filter((/** @type {any} */ _, /** @type {number} */ i) => i % of === part)) {
    const chip = apply(D, start, `chip:${sc.obligation}`);
    // A fixture standing in the chip's Given is the scenario runner's, not a component of the source: pressed, it runs its case there.
    const all = [...targets(D, chip)], fixtures = all.filter((t) => /^part:fixture:/.test(t)), parts = all.filter((t) => t.startsWith('part:') && !/^part:fixtures?(:|$)/.test(t));
    for (const t of fixtures) { const ran = apply(D, chip, t); ok(ran.chip === chip.chip && !!ran.run && ran.run !== chip.run, `${sc.id} / ${t.slice(5)}: the fixture pressed on its chip doesn't run its case`); }
    ok(parts.includes('part:observe') && parts.some(t => t.startsWith('part:operation:')), `${sc.id}: the observation or operations cannot be inspected`);
    for (const t of parts) {
      const selected = apply(D, chip, t), part = t.slice(5), spans = spansOf(D, chip, sc, part);
      ok(selected.sel === t && selected.chip === chip.chip && selected.run === chip.run && selected.review?.component === part && spans.length > 0, `${sc.id} / ${part}: source review lost its circuit or source`);
      for (const x of spans) {
        const project = D.project.from, f = project.files.find((/** @type {any} */ file) => file.path === x.path);
        const origin = f.origin ?? { ...project, path: f.path }, first = origin.first ?? 1;
        const [from, to] = x.lines, url = new URL(x.link), lines = D.code[x.path].split('\n').slice(from - first, to - first + 1);
        ok(url.pathname === `/${origin.repo}/blob/${origin.commit}/${origin.path}` && url.hash === `#L${from}-L${to}` && from >= first && lines.length === to - from + 1 && lines.join('').trim(),
          `${sc.id} / ${part}: wrong repository, revision, path or line range in ${x.link}`);
      }
    }
  }
  return { failed, beats: [] };
}
