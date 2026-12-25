// Repository transformation's Test 2: every scene replayed beat by beat from the kept evidence against Project code's own step
// (agent/js/resolution-view.js over agent/js/resolution.js), as the coverage map counts them, each step the scenario of its own scene's
// feature it demonstrates. The resolver is the research's rule on the first revision and every fixture reaches the disposition it declares,
// a twin answering as its twin does. Each target a beat names is drawn on the screen the state before it; every element the screen draws for
// pressing changes the state when pressed; a drag picks up a part the screen draws and lets go on one it draws, a key presses what the
// workspace answers it with, and every window stands at its least size or more in an arrangement its contract holds; the agent's words name only facts the state gives and rest on evidence that holds something; a
// tie pressed opens on its drawing over its ends. Each step's caption is exactly its scenario's clauses with the providers that drive them
// marked, and each clause's fields read off the screen are the ones its `shows` names. Any part of every transformed circuit opens its
// original lines at the imported commit with the case still in view. Each recorded run holds visit by visit and is shown with the output it
// left; the assembly's chips and calls stand where they stood without it. The file workspace, fixture trials, the integrated set and the
// debugger keep the published baseline. Every document the language edit writes holds its flow contract at every beat, and a draft run
// natively parts only on the fixtures its projection verifier names. Each scene ends at its `ends` (an edit APPLIED on a new revision, and
// the proof PROVEN, among them), every action it resolved standing for a feature and every step accounted for, on what it saves the person,
// greater than nothing. Prove's every count is read off the recorded proof (data/prove/proof.json), the proof is refused once an input it
// names has changed or it records a failure, and it is PROVEN exactly when the outcome contract (end-to-end-proof-result.v1) says.
// With SFX_COVERAGE=scenario-resolution it writes each beat into the coverage evidence: held, each hook the map names found, the view's
// digest, and the scenario reference, caption, providers and clause fields the screen shows.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { hooksOf, recorder } from '../../../../tools/coverage/evidence.mjs';
import { workspaceApi, beatsOf, advanceIntegrated, startIntegrated, begin, apply, initial, targets, typeIn, typedOf, viaOf, terminalHtml, visualData, spansOf, servesHtml, factsOf, gainOf, ctx, fixtureRun, proofOf, pressesOf, presentOf, arrangedOf } from '../js/resolution-view.js';
import { underOf } from '../../sej/js/windows.js';
import { ideScreen, ideDock, projectAddress } from '../js/ide.js';
import { checkedDefault } from '../js/resolution.js';
import { visualFindings } from '../../sej/js/visual.js';
import { bufferOf, projectFiles } from '../js/project-files.js';
import { captionHtml } from '../../sej/js/experience.js';
import { captionOf } from '../../sej/js/feature.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { inlined, problems } from '../../contract-check.js';
import { contracts } from '../js/data.js';
import { langDocs } from '../js/language.js';
import { proveCounts } from '../js/prove.js';
import { projectData } from '../js/build.js';
import { bundle, hold, inputs, proofOf as recordedProof, ENGINE_INPUT } from './resolution-design.mjs';

const D = bundle(), R = ctx(D);
/** Each flow contract by its id, as Project code serves it (frontend/contracts/flow/<id>.schema.json), its registered contracts drawn in. @type {Map<string, any>} */
const flows = new Map();
/** What a document breaks of the flow contract it names. @param {string} id @param {any} doc */
function flowProblems(id, doc) {
  if (!flows.has(id)) {
    let schema = null;
    try { schema = JSON.parse(readFileSync(new URL(`./contracts/flow/${id}.schema.json`, import.meta.url), 'utf8')); } catch { /* named, and no contract */ }
    flows.set(id, schema && inlined(schema, contracts.values()));
  }
  const whole = flows.get(id);
  return whole ? problems(whole, doc) : [`no flow contract ${id}`];
}
function shellHtml(data, state) {
  const inputs = { resolution: data }, view = { resolution: state };
  return ideScreen(inputs, view) + (state.dock ? ideDock(inputs, view) : '');
}
test('Project code keeps both contract addresses and encodes the project as one value', () => {
  for (const { id } of D.surface.views) {
    assert.equal(projectAddress('org/a & b', id), D.surface.address.replace('{project}', 'org%2Fa%20%26%20b').replace('{view}', id));
  }
});

const map = (await import('../../../../docs/coverage/scenario-resolution.json', { with: { type: 'json' } })).default;
const design = map.designs[0].id;
const sha = (/** @type {string} */ t) => `sha256:${crypto.createHash('sha256').update(t).digest('hex')}`;
const kinds = new Set(D.project.reading.unassigned.map((/** @type {any} */ u) => u.kind));
const unesc = (/** @type {string} */ s) => s.replace(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

/**
 * What the screen shows of the scenario a step serves, each read independently: the reference the step's guide names (feature#scenario), the
 * caption's visible text, the providers marked in it, and each clause's fields in reading order.
 * @param {any} b @param {string} html the screen the step leaves
 */
function shownOf(b, html) {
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

test('the map\'s scenes are the kept scenes, beat for beat, hook for hook, each serving its scenario', () => {
  const ids = (/** @type {any} */ sc) => sc.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => b.id));
  assert.deepEqual(map.scenes.map((/** @type {any} */ s) => s.id.slice(design.length + 1)).sort(), Object.keys(D.scenes).sort());
  for (const s of map.scenes) {
    const sc = D.scenes[s.id.slice(design.length + 1)];
    assert.deepEqual(ids(s), sc.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => `${s.id}/${c.id}/${b.id}`)), s.id);
    for (const c of s.chapters) for (const b of c.beats) {
      const mine = beatsOf(sc).find((x) => `${s.id}/${x.chapter}/${x.id}` === b.id);
      assert.deepEqual([...new Set(mine.do.flatMap(hooksOf))].sort(), [...b.hooks].sort(), `${b.id}: the map's hooks are the beat's`);
      assert.equal(mine.serves.scenario, b.serves.scenario, `${b.id}: the map serves the beat's scenario`);
      assert.equal(mine.caption, b.serves.caption, `${b.id}: the map's caption is its scenario's`);
      assert.deepEqual(mine.providers.map((/** @type {any} */ p) => p.id), b.serves.providers, `${b.id}: the map's providers are its scenario's`);
    }
  }
});

test('the resolver is the research\'s rule on the first revision, and every fixture reaches the disposition it declares', () => {
  const rev = D.project.revisions[0].id, first = D.obligations.obligations[0].id;
  const s = { ...initial(D, Object.keys(D.scenes)[0]), rev, observed: [rev], resolved: [rev], inScope: [first], members: [], supplied: [], accepted: {} };
  const proposed = R.resolution(s).filter((/** @type {any} */ r) => r.disposition === D.ruleset.proposes).map((/** @type {any} */ r) => r.trigger.action).sort();
  const measured = [...JSON.parse(inputs[D.evidence.real.file]).matchedControls].sort();
  assert.ok(measured.length > 0);
  assert.deepEqual(proposed, measured, 'the resolver proposes the add controls where the qualification fitted them');
  const doc = R.document(s);
  assert.deepEqual([doc.coverage.claimed, doc.coverage.steps], [D.qualification.coverage.claimed, D.qualification.coverage.steps], 'its scenario claims the steps the qualification\'s projection claimed');
  for (const f of D.fixtures.fixtures) {
    const r = fixtureRun(D, f);
    assert.ok(r.holds && !r.caught, `fixture ${f.id} reaches ${r.outcome ?? (r.caught ? `a refusal at ${r.caught.step}` : 'no outcome')}, not ${f.expect}`);
    if (f.twin) { const u = fixtureRun(D, D.fixtures.fixtures.find((/** @type {any} */ x) => x.id === f.twin)); assert.deepEqual([u.outcome, u.result?.ids], [r.outcome, r.result?.ids], `fixture ${f.id} and its reversed twin answer differently`); }
  }
});

test('the model\'s default agrees with the resolver in either order of the declarations', () => {
  for (const rec of D.inference.inferences) {
    const rev = D.project.revisions.find((/** @type {any} */ r) => R.world(r.id).digest === rec.revision)?.id;
    assert.ok(rev, `${rec.action} has no revision for its recommendation`);
    const state = { rev, observed: [rev], inScope: rec.candidates, supplied: [], accepted: {} };
    const trigger = R.reading(rev).triggers.find((/** @type {any} */ t) => t.action === rec.action);
    const facts = R.factsOf(state, trigger), declarations = R.declarations(state);
    for (const order of [declarations, [...declarations].reverse()]) {
      const result = R.run(facts, order);
      assert.equal(checkedDefault(rec, { ...result, tried: result.disposition, trigger, facts }, D.ruleset), rec.default, `${rec.action}: the default must agree with the resolver`);
    }
  }
});

test('every scene plays beat by beat to its declared end, each step showing its scenario, on what it saves', () => {
  const rec = process.env.SFX_COVERAGE === 'scenario-resolution' && recorder({ id: 'scenes', tool: 'live-circuit/circuit/agent/frontend/resolution.test.mjs', client: 'node' });
  /** @type {string[]} */ const failed = [];
  const ok = (/** @type {any} */ c, /** @type {string} */ msg) => { if (!c) failed.push(msg); return !!c; };
  const beatIds = new Set();
  for (const [id, scene] of Object.entries(D.scenes)) {
    const beats = beatsOf(scene);
    for (const b of beats) beatIds.add(`${id}#${b.chapter}/${b.id}`);
    let s = initial(D, id);
    const start = s;
    // Source review works on the whole transformed repository, beyond the narrated example: every part of every circuit links its lines.
    if (beats.some((b) => b.shows.require['review.linked'])) {
      const circuits = R.document(start).scenarios;
      ok(circuits.length > 0, `${id}: no transformed circuits to inspect`);
      for (const sc of circuits) {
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
    }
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
        if (!targets(D, s).has(t)) { const v = viaOf(D, s, t); if (v) s = apply(D, s, v); }
        const on = targets(D, s).has(t) && shellHtml(D, s).includes(`data-t="${t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}"`);
        ok(on, `${id} beat ${k + 1} (${b.id}): ${t} is not on the screen`);
        for (const hook of hooksOf(a)) hooks[hook] = targets(D, s).has(hook) ? 'found' : 'missing';
        if (!targets(D, s).has(t)) break;
        if (a.click) s = apply(D, s, a.click); else if (a.type) s = typeIn(s, a.type, typedOf(D, s, a), D);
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
      const shown = shownOf(b, html);
      ok(sc && shown.reference === sc.id && shown.caption === captionOf(sc) && JSON.stringify(shown.providers) === JSON.stringify(sc.providers), `${id} ${b.id} must show its own canonical Given, When and Then with its providers`);
      ok(Object.keys(shown.visuals).join(',') === 'given,when,then', `${id} ${b.id}: missing visual evidence for a clause`);
      for (const part of shown.visual.split('data-visual="').slice(1)) ok(part.includes('data-fact="') && !/\b(?:undefined|null)\b|\{[\w.-]+\}/.test(part), `${id} ${b.id}: empty visual value`);
      ok(JSON.stringify([...shown.visual.matchAll(/data-effect="([^"]+)"/g)].map((m) => m[1])) === JSON.stringify(b.providers.map((/** @type {any} */ x) => x.id)), `${id} ${b.id}: the visual omits a provider`);
      // Every document the language edit writes holds its flow contract: request, projection, draft, change, verification, decision and result.
      for (const [name, x] of Object.entries(langDocs(D, s) ?? {})) if (x?.contractId) {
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
      if (rec) rec.beat([design, id, b.chapter, b.id].join('/'), {
        held: failed.length === before && Object.values(hooks).every((h) => h === 'found'), hooks, view: sha(JSON.stringify(s)),
        reference: shown.reference, caption: shown.caption, providers: shown.providers, visuals: shown.visuals,
      });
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
  }
  for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id}: no beat ${b}`);
  /** @type {Map<string, string>} */ const met = new Map();
  for (const x of D.needs) for (const c of x.by) { ok(!met.has(c), `${c} meets ${met.get(c)} and ${x.id}`); met.set(c, x.id); }
  for (const a of D.acts) ok(D.needs.some((/** @type {any} */ x) => x.by.includes(a.by)), `act ${a.id} is met by ${a.by}, which no need names`);
  for (const u of D.uses) ok(!!D.scenes[u.scene], `use ${u.id}: no scene ${u.scene}`);
  ok(Object.keys(D.scenes).every((id) => D.uses.some((/** @type {any} */ u) => u.scene === id)), 'every scene plays a use case');
  assert.deepEqual(failed, []);
});

/** A scene played to the beat before `upto`, each target pressed or typed as its beat names it, a target the screen does not draw passed over
 * (the scene test above names it). @param {any} Dx @param {string} id @param {number} [upto] */
function played(Dx, id, upto = Infinity) {
  let s = initial(Dx, id);
  for (const [k, b] of beatsOf(Dx.scenes[id]).entries()) {
    if (k >= upto) break;
    s = begin(Dx, s, k);
    for (const a of b.do) {
      if (a.drag || a.key) { for (const p of pressesOf(Dx, s, a)) s = apply(Dx, s, p); continue; }
      const t = a.click ?? a.type;
      if (!t) continue;
      if (!targets(Dx, s).has(t)) { const v = viaOf(Dx, s, t); if (v) s = apply(Dx, s, v); }
      if (targets(Dx, s).has(t)) s = a.click ? apply(Dx, s, a.click) : typeIn(s, a.type, typedOf(Dx, s, a), Dx);
    }
  }
  return s;
}
/**
 * PROVEN as the outcome contract says (end-to-end-proof-result.v1, and the Prove feature's outcome table): nothing failed, every backend
 * fixture reaches its outcome on every kernel, the kernels agree on every outcome and row and each projection on its own kernel, every
 * admission the plan runs answered as it plans, and every end-to-end case the same on every kernel. @param {any} P @param {any} plan
 */
const provenOf = (P, plan) => {
  const [k0] = P.kernels;
  return !P.failures.length
    && P.backend.every((/** @type {any} */ r) => P.kernels.every((/** @type {string} */ k) => r.kernels[k].outcome === r.expect.outcome && r.kernels[k].outcome === r.kernels[k0].outcome && r.kernels[k].rows === r.kernels[k0].rows && canonical(r.projections[k]) === canonical(r.kernels[k])))
    && plan.admission.every((/** @type {any} */ a) => { const x = P.admission.find((/** @type {any} */ y) => y.label === a.label); return !!x && P.kernels.every((/** @type {string} */ k) => (a.expect.admitted ? x.kernels[k].admitted === true : x.kernels[k].refused === a.expect.refused)); })
    && P.endToEnd.every((/** @type {any} */ c) => c.agree && P.kernels.every((/** @type {string} */ k) => c.kernels[k].outcome === c.kernels[k0].outcome && c.kernels[k].shown === c.kernels[k0].shown));
};
/** The proof's scene: the one whose end is a proof. */
const PROVE = /** @type {string} */ (Object.keys(D.scenes).find((id) => D.scenes[id].ends?.proven));

test('Prove reads every count off the recorded proof, before the repair and after it', () => {
  assert.ok(PROVE, 'no scene ends on a proof');
  const P = D.prove.proof, plan = D.prove.plan, K = P.kernels, n = P.backend.length, T = P.program.transformations;
  const beats = beatsOf(D.scenes[PROVE]), at = (/** @type {string} */ step) => beats.findIndex((b) => b.do.some((/** @type {any} */ a) => a.click === `prove:${step}`));
  // Compared, before the repair: the first divergence the proof recorded, at its kernel, fixture and pointer, and the fixtures it parts.
  const before = /** @type {any} */ (visualData(D, played(D, PROVE, at('repair')))).prove, dv = P.divergence;
  assert.deepEqual([before.divergence?.fixture, before.divergence?.pointer, before.divergence?.outcome], [dv.fixture, dv.pointer, dv.outcomes[dv.kernel]]);
  const parted = P.backend.filter((/** @type {any} */ r, /** @type {number} */ i) => dv.runs[i].outcome !== r.kernels[K[0]].outcome || dv.runs[i].rows !== r.kernels[K[0]].rows).length;
  assert.deepEqual([before.runs, before.parted, before.agree], [n * K.length, parted, n - parted]);
  assert.ok(parted > 0, 'the recorded divergence parts no fixture');
  // Proven, at the end: each count is the record's.
  const s = played(D, PROVE), d = /** @type {any} */ (visualData(D, s)).prove;
  const admitted = plan.admission.find((/** @type {any} */ a) => a.expect.admitted), refusedPlan = plan.admission.find((/** @type {any} */ a) => a.expect.refused);
  const admission = (/** @type {any} */ a) => P.admission.find((/** @type {any} */ x) => x.label === a.label);
  const sum = (/** @type {(k: string) => number} */ f) => K.reduce((a, /** @type {string} */ k) => a + f(k), 0);
  assert.deepEqual(
    [d.kernels, d.fixtures, d.runs, d.agree, d.parted, d.transformations, d.profile, d.admitted, d.refused?.code, d.refused?.kernels],
    [K.length, n, n * K.length, n, 0, T, P.sda.profile.id, K.filter((/** @type {string} */ k) => admission(admitted).kernels[k].admitted).length, refusedPlan.expect.refused, K.filter((/** @type {string} */ k) => admission(refusedPlan).kernels[k].refused).length]);
  assert.deepEqual([d.proven?.verdict, d.proven?.on, d.proven?.rows], [P.verdict, P.proven, n]);
  assert.deepEqual([d.projections?.languages, d.projections?.expressions, d.projections?.held, d.projections?.agree],
    [K.length, sum((k) => P.projections[k].readBack.expressions), sum((k) => P.projections[k].readBack.held), n]);
  assert.deepEqual([d.every?.kernels, d.every?.cases, d.every?.agree], [K.length, P.endToEnd.length, P.endToEnd.filter((/** @type {any} */ c) => c.agree).length]);
  assert.equal(d.repaired?.edits, D.projects[plan.backend].repair.edits.length);
  // What the proof handled, as the Saves tile reads it: each run, comparison, check, projection and record the proof made, by the record.
  // (What typing the frontend's feature placed is its compiler's count, the steps and outcomes it wrote, not the proof's.)
  const handled = s.runs.filter((/** @type {string} */ r) => r.startsWith('prove|') && !r.startsWith('prove|compile|')).map(proveCounts).reduce((a, /** @type {any} */ c) => Object.fromEntries(Object.keys(c).map((k) => [k, (a[k] ?? 0) + c[k]])), /** @type {any} */ ({}));
  const ports = projectData(D, plan.frontend).build.stages.filter((/** @type {any} */ st) => st.how === 'press').reduce((a, /** @type {any} */ st) => a + st.edits.length, 0), E = P.endToEnd.length;
  // The adapter generator's ports as it wrote them, before the repair revised the rules, each file checked and every line placed; the fixture
  // generator's runs, each proved, and every fixture it kept placed.
  const adapters = D.projects[plan.backend].implementations.filter((/** @type {any} */ x) => x.recipe).map((/** @type {any} */ x) => x.before ?? x), G = P.generation;
  const lines = adapters.reduce((a, /** @type {any} */ x) => a + x.text.split('\n').length - 1, 0);
  assert.deepEqual(handled, {
    checked: 2 * K.length * T + ports + adapters.length, placed: sum((k) => P.projections[k].readBack.held) + lines + G.fixtures.length, stored: 1, traced: 0,
    proved: n * K.length + K.length + n * K.length + P.frontend.length + 1 + (E * K.length - 1) + G.tried, compared: n * (K.length - 1) + n * K.length + E * (K.length - 1),
  });
  // A proof of fewer fixtures and fewer cases is counted as fewer: nothing is counted but what the record holds.
  const fewer = { ...D, prove: { ...D.prove, proof: { ...P, backend: P.backend.slice(0, -1), endToEnd: P.endToEnd.slice(0, -1) } } };
  const f = /** @type {any} */ (visualData(fewer, played(fewer, PROVE))).prove;
  assert.deepEqual([f.fixtures, f.runs, f.agree, f.every?.cases], [n - 1, (n - 1) * K.length, n - 1, E - 1]);
});

test('the proof is refused once an input it names has changed or it records a failure, and is PROVEN exactly when the outcome contract says', () => {
  const P = D.prove.proof, plan = D.prove.plan, kept = (/** @type {string} */ name) => (ENGINE_INPUT.test(name) ? null : P.inputs[name]);
  assert.equal(recordedProof(P), P, 'the recorded proof is not the bundle\'s');
  // The design's engine is proved at the design's revision, and is no input the platform keeps: the proof stands without it.
  assert.equal(recordedProof(P, kept), P);
  const named = Object.keys(P.inputs).filter((p) => !ENGINE_INPUT.test(p));
  assert.ok(named.length > 0 && named.length < Object.keys(P.inputs).length, 'the proof names no kept input, or none of the engine');
  for (const changed of [named[0], named.at(-1)]) assert.throws(() => recordedProof(P, (name) => (name === changed ? `sha256:${'0'.repeat(64)}` : kept(name))), new RegExp(`proves what has since changed \\(${changed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`));
  assert.throws(() => recordedProof(P, (name) => (name === named[0] ? null : kept(name))), /proves what has since changed/, 'an input no longer kept is no proof');
  assert.throws(() => recordedProof({ ...P, verdict: 'UNPROVEN', failures: ['java parts on a fixture'] }, kept), /is UNPROVEN: java parts on a fixture/);
  assert.throws(() => recordedProof({ ...P, verdict: 'PROVEN?' }, kept), /prove#\/\$defs\/proof|verdict/);
  // The recorded verdict is the one the outcome contract gives the record, and the rule parts on each way a proof fails.
  assert.equal(provenOf(P, plan), P.verdict === 'PROVEN', `the proof is ${P.verdict} where the outcome contract says ${provenOf(P, plan) ? 'PROVEN' : 'UNPROVEN'}`);
  const [k0, k1] = P.kernels, row = P.backend[0], c0 = P.endToEnd[0];
  for (const [why, X] of /** @type {[string, any][]} */ ([
    ['a kernel misses a fixture\'s outcome', { ...P, backend: [{ ...row, kernels: { ...row.kernels, [k1]: { ...row.kernels[k1], outcome: `${row.expect.outcome}?` } } }, ...P.backend.slice(1)] }],
    ['two kernels leave different rows', { ...P, backend: [{ ...row, kernels: { ...row.kernels, [k1]: { ...row.kernels[k1], rows: `sha256:${'0'.repeat(64)}` } } }, ...P.backend.slice(1)] }],
    ['an end-to-end case parts', { ...P, endToEnd: [{ ...c0, agree: false }, ...P.endToEnd.slice(1)] }],
    ['a refused program is admitted', { ...P, admission: P.admission.map((/** @type {any} */ a) => ({ ...a, kernels: { ...a.kernels, [k0]: { admitted: true } } })) }],
  ])) assert.equal(provenOf(X, plan), false, why);
  // Each example the outcome contract keeps holds it, and is PROVEN exactly when every case agrees on every kernel and every projection read back whole.
  const examples = JSON.parse(readFileSync(new URL('../../../../docs/coverage/design/contract-examples.json', import.meta.url), 'utf8')).contracts['live-circuit/circuit/agent/frontend/contracts/flow/end-to-end-proof-result.v1.schema.json'][''];
  assert.ok(examples.length > 0, 'the outcome contract keeps no example');
  for (const x of examples) {
    assert.deepEqual(flowProblems('end-to-end-proof-result.v1', x), []);
    const ks = x.kernels, whole = ks.every((/** @type {string} */ k) => x.projections[k].readBack.held === x.projections[k].readBack.expressions);
    const agree = x.cases.every((/** @type {any} */ c) => c.agree && ks.every((/** @type {string} */ k) => c.outcome[k] === c.outcome[ks[0]] && c.shown[k] === c.shown[ks[0]]));
    assert.equal(x.status === 'PROVEN', whole && agree, `an example is ${x.status} where its cases and projections say otherwise`);
  }
});

test('fixture trials and the integrated set keep the original cases, the verification and the publication', () => {
  const suite = D.assembly.runs.suite, scene = D.uses.find((/** @type {any} */ u) => D.scenes[u.scene].ends.executed).scene;
  const baseline = JSON.stringify([D.assembly.runs, D.output.records, D.obligations.cases]);
  const first = suite.cases.find((/** @type {any} */ c) => c.id === c.onMatch);
  // The verb the executing scene opens with, as its first step presses it.
  const verb = beatsOf(D.scenes[scene]).flatMap((/** @type {any} */ b) => b.do).find((/** @type {any} */ a) => a.click && Object.hasOwn(D.surface.verbs, a.click)).click;
  const state = apply(D, initial(D, scene), verb);
  const copy = apply(D, state, 'trial:' + first.id);
  const earlier = typeIn(copy, 'input:trial-answer', 'a', D), latest = typeIn(earlier, 'input:trial-answer', 'ab', D);
  assert.ok(!latest.trial.matches && latest.trial.record.file.text === 'ab' && latest.trial.record.inputDigest !== earlier.trial.record.inputDigest && latest.trial.record.root !== earlier.trial.record.root, 'each edit executes its own input and replaces the returned bytes');
  const invalid = typeIn(latest, 'input:trial-request', '', D);
  assert.ok(invalid.trial.invalid && !invalid.trial.trace && !invalid.trial.record && startIntegrated(D, invalid, true) === invalid, 'invalid input clears the output and cannot launch a suite');
  const restored = apply(D, invalid, 'restore');
  assert.ok(!restored.trial.dirty && restored.trial.matches && restored.trial.record.inputDigest === copy.trial.record.inputDigest && restored.trial.record.run !== copy.trial.record.run, 'reset reruns the original case');
  let live = startIntegrated(D, latest, true);
  const paused = apply(D, live, 'freeze');
  assert.equal(advanceIntegrated(D, paused), paused, 'pausing an integrated run holds the event');
  live = apply(D, paused, 'freeze');
  /** @type {string[]} */ const events = [];
  while (live.playback) {
    const { event } = live.playback;
    if (event.count && !event.complete) events.push(live.trial.trace.visits[event.count - 1].id);
    else if (!event.count) assert.ok(event.frame.image && event.frame.facts, 'a gesture has its application frame');
    live = advanceIntegrated(D, live);
  }
  const visits = live.batch.flatMap((/** @type {any} */ r) => r.trace.visits);
  assert.ok(JSON.stringify(events) === JSON.stringify(visits.map((/** @type {any} */ v) => v.id)) && visits.every((/** @type {any} */ v) => v.kernel && v.returned === v.variant.outcome), 'the animated calls are the executed kernel visits, in order');
  assert.ok(live.batch.length === suite.cases.length && live.batch.every((/** @type {any} */ c) => c.matches === (c.id !== first.id)) && new Set(live.batch.map((/** @type {any} */ c) => c.record.run)).size === suite.cases.length, 'a difference survives the remaining isolated cases');
  assert.ok(baseline === JSON.stringify([D.assembly.runs, D.output.records, D.obligations.cases]) && proofOf(D, state) === proofOf(D, live), 'fixture edits and integrated runs leave the baseline and the proof intact');
});

test('the SEJ project in the editor: every scenario its own file, followed in Explorer, edited, run and published by digest', () => {
  const pub = Object.keys(D.scenes).find((id) => D.scenes[id].ends.published) ?? Object.keys(D.scenes)[0];
  const state = initial(D, pub), api = workspaceApi(D, state);
  const files = projectFiles(D, api), paths = D.surface.workspace.paths;
  const scenarios = Object.values(files).filter((/** @type {any} */ f) => f.sc), items = files[paths.manifest].value.files;
  assert.ok(scenarios.length === api.doc.scenarios.length && items.length === Object.values(files).filter((/** @type {any} */ f) => !['manifest', 'import'].includes(f.kind)).length, 'every scenario has its own file and every transformed file is in the manifest');
  for (const item of items) {
    const file = files[item.path];
    assert.ok(file && file.kind !== 'import' && sha256(file.text) === item.digest, 'wrong working project path or digest ' + item.path);
    if (!file.sc) continue;
    const selected = apply(D, state, 'ide:open:' + file.path);
    for (const c of file.cases) {
      const visit = apply(D, apply(D, selected, 'ide:fixture:' + c.id), 'ide:run').ide.result;
      assert.ok(visit?.holds && visit.digest === item.digest.slice(7, 19) && visit.id === c.id, 'wrong case or source in the file run ' + file.path + ' ' + c.id);
    }
    assert.ok(files[item.feature]?.kind === 'feature' && files[item.fixtures]?.kind === 'cases' && item.calls.every((/** @type {any} */ c) => files[c.target]?.sc.obligation === file.sc.operations.find((/** @type {any} */ op) => op.id === c.operation)?.invokes), 'feature, fixture or call missing from ' + file.path);
  }
  const published = visualData(D, apply(D, state, 'publish')).published;
  assert.ok(published.manifest.digest === files[paths.manifest].digest && published.features.every((/** @type {any} */ entry) => files[paths.circuits + '/' + entry.scenario + paths.sej].digest === entry.circuit), 'the published project is the reviewed manifest and SEJ files, by digest');
  const file = files[D.surface.workspace.entry], opened = apply(D, state, 'ide:open:' + file.path), assembly = apply(D, opened, 'view:' + D.surface.views[0].id);
  const tree = shellHtml(D, assembly);
  assert.ok(tree.includes('id="project-explorer"') && !tree.includes('data-t="ide:files"') && visualData(D, assembly).explorer.path === paths.manifest, 'the assembly keeps Explorer and reveals the project manifest');
  const collapsed = apply(D, assembly, 'ide:folder:' + paths.circuits);
  for (const f of /** @type {any[]} */ (scenarios)) {
    const selected = apply(D, collapsed, 'chip:' + f.sc.obligation), shown = shellHtml(D, selected);
    assert.ok(!selected.ide.enabled && selected.chip === f.sc.obligation && selected.ide.expanded.includes(paths.circuits) && shown.includes('ed-file on" title="' + f.path + '"') && shown.includes('class="sr-canvas"'), 'Explorer follows the selection to ' + f.path);
  }
  const root = apply(D, assembly, 'chip:' + file.sc.obligation), hidden = apply(D, root, 'explorer');
  const edge = file.calls.find((/** @type {any} */ c) => c.target), nested = apply(D, hidden, 'call:' + edge.operation), restoredSidebar = apply(D, nested, 'explorer');
  assert.ok(!shellHtml(D, nested).includes('id="project-explorer"') && nested.chip === files[edge.target].sc.obligation && visualData(D, restoredSidebar).explorer.path === edge.target && !restoredSidebar.ide.enabled && restoredSidebar.trail.length === 1, 'restoring Explorer reveals the current callee without navigating away');
  // The Explorer folds to its edge as the view changes; slid out, as a person presses its tab, it still holds the tracked file.
  assert.ok(shellHtml(D, apply(D, apply(D, restoredSidebar, 'view:' + D.surface.views[1].id), 'lay:peek:explorer')).includes('ed-file on" title="' + edge.target + '"'), 'Rules keeps the tracked file');
  const paused = apply(D, opened, 'ide:debug'), enter = apply(D, apply(D, paused, 'explorer'), 'ide:into'), back = apply(D, enter, 'explorer');
  const at = apply(D, paused, 'ide:locate:' + encodeURIComponent(file.path) + ':legend-provider');
  const nextUse = apply(D, at, 'ide:use:next');
  assert.ok(paused.ide.frames.length && nextUse.ide.source.index === 1);
  assert.equal(nextUse.ide.frames, paused.ide.frames);
  assert.equal(nextUse.ide.focus, paused.ide.focus);
  assert.equal(nextUse.ide.fixture, paused.ide.fixture);
  assert.equal(nextUse.ide.source.site.property, 'steps[1].provider');
  assert.ok(enter.ide.frames.length === 2 && back.ide.frames === enter.ide.frames && back.ide.file === edge.target && !back.ide.hidden && back.ide.tabs.includes(file.path), 'Explorer keeps the tabs and the paused frame across a call');
  const callStep = paused.ide.focus, armed = apply(D, opened, 'ide:point:' + callStep);
  const stopped = apply(D, armed, 'ide:debug');
  assert.equal(stopped.ide.focus, callStep);
  assert.equal(stopped.ide.hit?.step, callStep);
  assert.equal(stopped.ide.hit.stops, true);
  const inside = apply(D, stopped, 'ide:into'), over = apply(D, stopped, 'ide:over');
  assert.equal(inside.ide.file, edge.target);
  assert.equal(inside.ide.frames.length, 2);
  const out = apply(D, inside, 'ide:out');
  assert.equal(out.ide.file, file.path);
  assert.equal(out.ide.frames.length, 1);
  assert.equal(out.ide.focus, over.ide.focus);
  assert.notEqual(out.ide.focus, callStep);
  const resumed = apply(D, out, 'ide:resume');
  assert.equal(resumed.ide.frames.length, 0);
  assert.equal(resumed.ide.result.holds, true);
  const disarmed = apply(D, resumed, 'ide:point:' + callStep);
  assert.deepEqual(disarmed.ide.points, opened.ide.points);
  assert.equal(bufferOf(D, files, disarmed.ide, file.path).digest, file.digest);
  const baseline = apply(D, opened, 'ide:run'), changed = JSON.parse(file.text), original = baseline.ide.result;
  const other = changed.outcomes.find((/** @type {any} */ o) => o.id !== original.outcome);
  changed.steps.at(-1).expression.fields[D.ruleset.scenario.change] = { op: 'literal', value: other.id };
  const draft = typeIn(baseline, 'input:sej', JSON.stringify(changed), D), redisplayed = apply(D, apply(D, draft, 'explorer'), 'explorer');
  assert.ok(redisplayed.ide.edits === draft.ide.edits && redisplayed.ide.file === draft.ide.file, 'collapsing Explorer keeps unsaved edits');
  assert.ok(original.holds && !draft.ide.result && !targets(D, draft).has('publish'), 'an edit clears the old result and blocks publication');
  const next = apply(D, draft, 'ide:run'), working = bufferOf(D, files, next.ide, paths.manifest), digest = working.value.files.find((/** @type {any} */ x) => x.path === file.path).digest;
  assert.ok(next.ide.result?.outcome === other.id && !next.ide.result.holds && next.ide.result.digest === digest.slice(7, 19) && file.digest !== digest && sha256(file.text) === file.digest, 'a changed SEJ expression reaches the new outcome under its own digest');
  const invalid = typeIn(next, 'input:sej', '{', D);
  assert.ok(!invalid.ide.result && !targets(D, invalid).has('ide:run') && !targets(D, invalid).has('publish'), 'an incomplete edit clears the run and blocks execution');
  const restored = apply(D, invalid, 'ide:revert');
  assert.ok(apply(D, restored, 'ide:run').ide.result.digest === original.digest && targets(D, restored).has('publish'), 'reverting restores the verified contents');
});

test('a command-line project\'s run keeps its command, its two streams and its exit status', () => {
  const { root, run, revision, circuit, trace, outcome, input, inputDigest } = D.output.records[0];
  for (const exitCode of [0, 2]) {
    const terminal = { root, run, revision, circuit, trace, outcome, input, inputDigest, kind: 'cli', command: 'tool --check', stdout: exitCode ? '' : 'one\\ntwo\\n', stderr: exitCode ? '<error> & details' : '', exitCode };
    hold('run-output#/$defs/output', terminal, 'a command-line run');
    const rendered = terminalHtml(terminal, D.output.words);
    assert.ok(rendered.includes(terminal.command) && rendered.includes(`data-exit="${exitCode}"`) && rendered.includes('data-stream="stdout"') && rendered.includes('data-stream="stderr"') && rendered.includes(exitCode ? '&lt;error&gt; &amp; details' : terminal.stdout), 'the terminal keeps the command, separate literal streams and the exit status');
  }
});

test('each recorded run holds visit by visit, and the assembly\'s chips and calls stand where they stood without it', () => {
  // Where the assembly puts its chips and its calls, every class aside: what a run may light, never move.
  const lens = (/** @type {string} */ html) => { const at = html.indexOf('sr-asml'); return at < 0 ? '' : html.slice(html.lastIndexOf('<section', at), html.indexOf('</section>', at)); };
  const placed = (/** @type {string} */ html) => [...lens(html).matchAll(/<(rect|svg|path) class="(chip-box|cm-f|inv|estate)\b[^"]*"((?:\s(?:x|y|width|height|d|viewBox)="[^"]*")+)/g)].map((m) => m[1] + m[2] + m[3]).sort();
  let held = 0;
  for (const t of D.assembly.runs.traces) {
    const r = D.project.revisions.find((/** @type {any} */ x) => x.taken?.reported === t.revision) ?? D.project.revisions.find((/** @type {any} */ x) => x.id === t.revision);
    assert.ok(r, `${t.test} names no revision the project has`);
    // The assembly as the engineer opens it: its view pressed, the editor set aside, in the first scene that opens on a repository (Build
    // opens on a new project of its own, with no assembly).
    const opens = /** @type {string} */ (Object.keys(D.scenes).find((id) => !initial(D, id).build));
    const s = apply(D, { ...initial(D, opens), rev: r.id, observed: [r.id], resolved: [r.id], inScope: [D.obligations.obligations[0].id], members: D.assembly.members }, 'view:' + D.surface.views[0].id);
    const tr = R.trace(s, t.test);
    assert.ok(tr, `${t.test}: no run at ${r.id}`);
    if (tr.holds) held += 1;
    else assert.ok(tr.problems.length > 0, `${t.test} holds nothing and says why nothing`);
    const html = lens(shellHtml(D, s)), assembly = R.assembly(s);
    const pins = [...html.matchAll(/<path class="inv [^"]+" d="([^"]+)"/g)].map(m => m[1]);
    const calls = assembly.edges.filter(e => e.held);
    assert.equal(pins.length, calls.length, t.test + ' must draw just the declared calls');
    assert.equal(new Set(pins).size, pins.length, t.test + ' shares a pin or lane');
    assert.equal([...html.matchAll(/class="chip-box"/g)].length, assembly.doc.scenarios.length);
    assert.equal([...html.matchAll(/class="cm-f cm-f-boundary /g)].length, assembly.doc.scenarios.length);
    assert.doesNotMatch(html, /data-t="(?:alt:|unas:|src:|sca:)|fk-sc-cell/);
    assert.deepEqual(placed(shellHtml(D, { ...s, run: t.test })), placed(shellHtml(D, s)), `${t.test}: the run moved a chip or a call`);
  }
  assert.ok(held > 0, 'no recorded run holds');
});
