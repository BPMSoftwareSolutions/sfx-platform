// The capability experience's repair dock and panels (test 6 of the integration): the design's dock check and panels check, over the kept
// evidence of both runs (docs/capability-experience/evidence/<run>/export.json: the capability documents each run read, and its run page's
// stage). For every capability of each run, on its page and in every state of the walk (experience/data/repair/walk.json), the page's view
// data (experience-dock.js) holds the dock's contract and is drawn with console-blocks.js as the page draws it; read back, it holds:
//   - the dock drawn on every page and state, hidden only while closed; its panel a declared panel of the shell, opened by the bar's command of
//     the same name; Repair across the estate drawn only where the state has across;
//   - over the kept evidence as it is (no published read serves a capability's feature spec), every capability out of the world, said once in
//     the shared surface's words in the dock's head, and no repair drawn;
//   - over specs drafted from the kept circuits themselves (each says only what its circuit does: test data, never a client's), each repair
//     drawn as repairOf's edits for its finding and each proof's counts as proveRepair's; every repair approved holding; each rule's counts
//     repairPlanOf's, each pattern card's patternOf's and proveRepair's; in done, every repair whose proof holds applied and every other still
//     found; each approval's requests one per capability, author-capability's or why not;
//   - across the estate, the sweep across both designations (walk.json sweep) drawn: every designation with its count, every finding's class
//     the vocabulary's (kinds.json derive.findings) with its route and where it lands, its count the sweep's; none drawn without a route;
//   - every fixture a proof runs, in every world the walk stands on, naming its declared outcome and holding only by reaching it, resolved
//     through a kernel (sej/js/from-sej.js fixtureRunOf): a caught run never holds. The published reads serve no capability's fixtures, so
//     the worlds made from them hold none today; the diagnostic says how many were held;
//   - every glyph drawn in the console's sprite, every class drawn styled by experience.css, and every token that draws a value in colour;
//   - every panel each page declares (experience/data/panels.json) drawn on its page and sized by its variable in experience.css, none frozen.
// It reads its rule, states, capabilities and panels from the data and the kept evidence, and types none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { walk, panels, pages, blocks, sizes, W, K, model, authored, contracts, fill } from './experience-data.js';
import { worldOf, dockFor, docksOf, requestsOf } from './experience-dock.js';
import { withBlocks, workspaceBlock } from './console-blocks.js';
import { iconNames } from './console-data.js';
import { problems } from './contract-check.js';
import { contractFor, graphsOf } from './experience-derive.js';
import { align } from './experience-align.js';
import { alignStage, vocabularyStage } from './experience-stage.js';
import { circuitOf as operationsOf } from './experience-data.js';
import { KERNELS, kernelOfProvider } from './sej/js/kernels.js';
import { featureOfSource, featureOfGherkin, featureFindingsOf } from './sej/js/feature.js';
import { worldOfCircuits, patternOf, rid } from './sej/js/dock.js';
import { repairOf, proveRepair, repairPlanOf } from './sej/js/repair.js';
import { fixtureRunOf } from './sej/js/from-sej.js';
import { J } from './sej/js/data.js';
import { circuitOf } from './workbench/js/circuit-of.js';
import { W as M } from './workbench/js/data.js';
import { RUNS as COMMANDS } from './workbench/js/runs.js';

const here = new URL('./', import.meta.url), evidence = new URL('../../docs/capability-experience/evidence/', import.meta.url);
const json = async url => JSON.parse(await readFile(url, 'utf8'));
const kept = await Promise.all((await readdir(evidence, { withFileTypes: true })).filter(e => e.isDirectory())
  .map(async e => ({ run: e.name, doc: await json(new URL(`${e.name}/export.json`, evidence)) })));
const shellPanels = await json(new URL('shell/data/panels.json', here)), navigation = await json(new URL('shell/data/navigation.json', here));
const sheet = (await readFile(new URL('experience.css', here), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
const styled = new Set([...sheet.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map(m => m[1]));
const schema = contracts.get('contracts/dock.schema.json');
const R = M.surface.agent.repair, [CLOSED, , , APPROVED, , DONE] = walk.states.map(s => s.id);
// The shared dock's own options, as experience-dock.js hands them to the engine.
const optionsOf = specs => ({ recipes: J.repairs.recipes, specs, learned: J.repairs.learned ?? [], stable: J.repairs.stable, drafts: R.drafts, noStep: R.noStep, state: {} });

// The page's document, as far as console-blocks.js draws one: elements with their attributes, children and text.
class Element {
  constructor(tag) { this.tag = tag; this.attrs = new Map(); this.kids = []; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  hasAttribute(k) { return this.attrs.has(k); }
  set className(v) { this.attrs.set('class', String(v)); }
  get className() { return this.attrs.get('class') ?? ''; }
  append(...xs) { this.kids.push(...xs); }
  set textContent(v) { this.kids = [String(v)]; }
  get textContent() { return this.kids.map(k => typeof k === 'string' ? k : k.textContent).join(''); }
  get classes() { return this.className.split(/\s+/).filter(Boolean); }
  *all() { yield this; for (const k of this.kids) if (typeof k !== 'string') yield* k.all(); }
  find(test) { for (const e of this.all()) if (test(e)) return e; return null; }
  every(test) { return [...this.all()].filter(test); }
}
globalThis.document = { createElement: tag => new Element(tag), createElementNS: (ns, tag) => new Element(tag) };
const hook = (name, value) => e => e.getAttribute(name) === value;
const hooked = (name, prefix) => e => e.getAttribute(name)?.startsWith(prefix);

// The page as it draws: every block of the page over its scope, the dock's among them.
function drawPage(page, s) {
  const host = new Element('div');
  withBlocks({ blocks, sizes }, () => { for (const b of pages[page].blocks) workspaceBlock(host, b, { words: W, kinds: K, notes: {}, ...s }); });
  return host;
}
// The code a drawn block shows, as text: its lines, each its tokens.
const codeText = e => e.every(x => x.classes.includes('cx-ln')).map(l => l.textContent).join('\n');
// What the dock and Repair across the estate draw, which the stylesheet and the sprite must hold.
function looks(host, where, found) {
  for (const e of host.all()) {
    if (e.tag === 'use') { const g = e.getAttribute('href')?.replace(/^#i-/, ''); if (!iconNames.includes(g)) found.push(`${where}: glyph ${g} is not in the console's sprite`); continue; }
    // A token is in colour where it draws a value: its role's colour is the editor palette's; only the space between values goes without.
    for (const c of e.classes) if (!styled.has(c) && !(/^wb-ls-syn-/.test(c) && !e.textContent.trim())) found.push(`${where}: class ${c} is drawn and experience.css does not style it`);
  }
}

for (const { run, doc } of kept) {
  const documents = doc.layers.circuits.map(c => c.document), root = doc.run.capability;
  // Each page and the capability it repairs: the run's page its root; the alignment page every capability the run read.
  const subjects = Object.keys(pages).flatMap(page => (page === 'run' ? [root] : documents.map(d => d.id)).map(cap => ({ page, cap })));
  // The dock's part of the page's scope, as experience.js gives it: the state's view, its codes, the walk's words and the page's address.
  const scopeOf = (page, cap, d, state) => ({ agent: { view: d.state(state), codes: d.codes, walk: walk.words,
    base: fill(page === 'run' ? W.dock.run : W.dock.cap, { run, capability: cap }) } });

  test(`run ${run}: the dock's panel is the shell's, opened by its bar`, () => {
    assert(shellPanels.panels.some(p => p.id === navigation.dock.panel), 'the dock is a declared panel of the shell');
    assert(navigation.commands.some(c => c.id === navigation.dock.panel && c.home === 'bar'), 'the bar holds the command that opens it');
  });

  test(`run ${run}: over the kept evidence, every capability is out of the dock's world, said once, and no repair is drawn`, () => {
    const { world, unread } = worldOf(documents, {});
    assert.equal(Object.keys(world).length, 0);
    assert.equal(unread, fill(documents.length === 1 ? R.specUnread : R.specsUnread, { cap: documents[0].id, n: documents.length, why: R.unserved }));
    const found = [];
    for (const { page, cap } of subjects) {
      const all = docksOf(world, cap, { unread });
      for (const p of problems(schema, { caps: { [cap]: all } })) found.push(`${page} ${cap}: ${p}`);
      const d = dockFor(world, cap, { unread });
      for (const { id: state } of walk.states) {
        const s = scopeOf(page, cap, d, state), host = drawPage(page, s), at = `${page} ${cap} ${state}`;
        const dock = host.find(hook('data-t', 'dock'));
        if (!dock) { found.push(`${at}: no dock is drawn`); continue; }
        if (dock.hasAttribute('hidden') !== (state === CLOSED)) found.push(`${at}: the dock is ${state === CLOSED ? 'open while closed' : 'hidden while open'}`);
        if (dock.find(hook('data-t', 'rp-unread'))?.textContent !== unread) found.push(`${at}: the dock's head does not say why its world lacks the capabilities`);
        if (host.find(hooked('data-t', 'rp:'))) found.push(`${at}: a repair is drawn over a world that holds no capability`);
        if (Boolean(host.find(hook('data-t', 'repairs'))) !== Boolean(s.agent.view.across)) found.push(`${at}: Repair across the estate is ${s.agent.view.across ? 'not ' : ''}drawn`);
        for (const e of [dock, host.find(hook('data-t', 'repairs'))]) if (e) looks(e, at, found);
      }
    }
    assert.deepEqual(found, []);
  });

  test(`run ${run}: across the estate, the sweep across both designations is drawn, every finding's class the vocabulary's with its route`, () => {
    // The sweep is the walk's (walk.json sweep), each class's route and landing the vocabulary's (kinds.json derive.findings): no class a
    // refusal, since derive refuses nothing, and none drawn that the vocabulary gives no route.
    const { world, unread } = worldOf(documents, {}), found = [], SW = walk.sweep, F = K.derive.findings;
    for (const { page, cap } of subjects) {
      const d = dockFor(world, cap, { unread });
      for (const { id: state } of walk.states) {
        const s = scopeOf(page, cap, d, state), host = drawPage(page, s), at = `${page} ${cap} ${state}`, sweep = host.find(hook('data-t', 'rp-sweep'));
        if (Boolean(sweep) !== Boolean(s.agent.view.across)) { found.push(`${at}: the sweep is ${sweep ? '' : 'not '}drawn`); continue; }
        if (!sweep) continue;
        for (const x of SW.designations) {
          const e = sweep.find(hook('data-t', `rp-designation:${x.id}`));
          if (!e) found.push(`${at}: designation ${x.id} is not drawn`);
          else if (!e.textContent.includes(x.label) || !e.textContent.includes(String(x.count))) found.push(`${at}: designation ${x.id} does not say its label and its count`);
        }
        const drawn = sweep.every(hooked('data-t', 'rp-class:'));
        for (const e of drawn) {
          const k = e.getAttribute('data-t').slice('rp-class:'.length), want = SW.findings.find(x => x.class === k);
          if (!F[k]?.route) found.push(`${at}: finding class ${k} is drawn and the vocabulary gives it no route`);
          else if (!e.textContent.includes(F[k].route) || !e.textContent.includes(F[k].lands)) found.push(`${at}: finding class ${k} does not say its route and where it lands`);
          if (!want || e.getAttribute('data-n') !== String(want.count)) found.push(`${at}: finding class ${k} counts ${e.getAttribute('data-n')}, and the sweep says ${want?.count}`);
        }
        for (const x of SW.findings) if (!drawn.some(e => e.getAttribute('data-t') === `rp-class:${x.class}`)) found.push(`${at}: finding class ${x.class} is not drawn`);
        looks(sweep, at, found);
      }
    }
    assert.deepEqual(found, []);
  });

  test(`run ${run}: over specs drafted from its circuits, each repair is repairOf's, each proof proveRepair's, and every approval holds`, t => {
    // Each capability's spec drafted from its circuit: one that says only what the circuit does, so the dock finds what the circuit leaves unsaid.
    const sources = worldOfCircuits(Object.fromEntries(documents.map(d => [d.id, circuitOf(d)])), { D: {} });
    const specs = Object.fromEntries(Object.entries(sources).map(([k, s]) => [k, featureOfSource(featureOfGherkin(`@capability:${k}\nFeature: ${k}`).spec, s)]));
    const { world, unread, circuits } = worldOf(documents, specs);
    assert.equal(unread, null);
    assert.equal(Object.keys(world).length, documents.length);
    const held = Object.fromEntries(Object.entries(world).map(([k, s]) => [k, s.feature]));
    const found = [], n = { repairs: 0, proofs: 0, approved: 0, cards: 0, rows: 0, applied: 0, requests: 0, fixtures: 0 };
    const findingsOf = (w, key) => w[key]?.feature ? featureFindingsOf(w[key].feature, w[key], { specs: held }) : [];
    for (const { page, cap } of subjects) {
      for (const p of problems(schema, { caps: { [cap]: docksOf(world, cap) } })) found.push(`${page} ${cap}: ${p}`);
      const d = dockFor(world, cap);
      for (const { id: state } of walk.states) {
        const s = scopeOf(page, cap, d, state), host = drawPage(page, s), w = d.world(state), at = `${page} ${cap} ${state}`;
        const dock = host.find(hook('data-t', 'dock'));
        if (!dock) { found.push(`${at}: no dock is drawn`); continue; }
        if (dock.hasAttribute('hidden') !== (state === CLOSED)) found.push(`${at}: the dock is ${state === CLOSED ? 'open while closed' : 'hidden while open'}`);
        if (Boolean(host.find(hook('data-t', 'repairs'))) !== Boolean(s.agent.view.across)) found.push(`${at}: Repair across the estate is ${s.agent.view.across ? 'not ' : ''}drawn`);
        for (const e of [dock, host.find(hook('data-t', 'repairs'))]) if (e) looks(e, at, found);
        // Each repair drawn: the edits repairOf writes for its finding, and proveRepair's counts.
        for (const row of host.every(hooked('data-t', 'rp:'))) {
          const id = row.getAttribute('data-t').slice(3), key = id.slice(0, id.indexOf(':'));
          const wf = [w, world].find(x => findingsOf(x, key).some(f => rid(key, f) === id));
          if (!wf) { found.push(`${at}: ${id} is drawn and no finding is`); continue; }
          const want = repairOf(findingsOf(wf, key).find(f => rid(key, f) === id), wf[key], { recipes: J.repairs.recipes, world: wf });
          const code = row.find(e => e.hasAttribute('data-repair'));
          if (!want.edits.length) { if (code) found.push(`${at}: ${id} draws edits repairOf does not write`); continue; }
          n.repairs += 1;
          if (!code || codeText(code) !== JSON.stringify(want.edits, null, 2)) found.push(`${at}: the repair drawn for ${id} is not repairOf's`);
          const p = proveRepair(wf, key, want.edits, { specs: held });
          n.proofs += 1;
          if (row.find(e => e.hasAttribute('data-proof'))?.getAttribute('data-proof') !== `${p.cleared.length}:${p.raised.length}:${p.fixtures.changed.length}`) found.push(`${at}: the proof drawn for ${id} is not proveRepair's`);
          if (row.classes.includes('is-done')) { n.approved += 1; if (!p.holds) found.push(`${at}: ${id} was approved and its proof does not hold`); }
        }
        // Each rule's counts, repairPlanOf's; each pattern card, patternOf's, its proved count proveRepair's.
        const plan = repairPlanOf(w, { recipes: J.repairs.recipes, specs: held });
        for (const r of host.every(hooked('data-t', 'rp-rule:'))) {
          n.rows += 1;
          const b = plan.byRule[r.getAttribute('data-t').slice('rp-rule:'.length)];
          if (!b || r.getAttribute('data-counts') !== [b.found, b.proved, b.auto, b.held].join(':')) found.push(`${at}: the counts of ${r.getAttribute('data-t')} are not repairPlanOf's`);
        }
        for (const c of host.every(hooked('data-t', 'rp-card:'))) {
          n.cards += 1;
          const rule = c.getAttribute('data-t').slice('rp-card:'.length), [all, proved] = c.getAttribute('data-card').split(':').map(Number);
          const its = patternOf(w, plan, rule, optionsOf(held)), holds = its.filter(x => proveRepair(w, x.key, x.edits, { specs: held }).holds).length;
          if (!all) found.push(`${at}: the ${rule} card is drawn empty`);
          if (all !== its.length || proved !== holds) found.push(`${at}: the ${rule} card counts ${all}:${proved}, and proveRepair proves ${holds} of ${its.length}`);
        }
      }
      // Across the estate, the pattern approved: every repair whose proof holds applied, and every other still found.
      const before = d.world(APPROVED), after = d.world(DONE);
      for (const it of patternOf(before, repairPlanOf(before, { recipes: J.repairs.recipes, specs: held }), walk.rule, optionsOf(held))) {
        const p = proveRepair(before, it.key, it.edits, { specs: held }), still = findingsOf(after, it.key).some(f => rid(it.key, f) === it.id);
        n.applied += 1;
        if (p.holds === still) found.push(`${cap} done: ${it.id} ${p.holds ? 'holds and was not applied' : 'does not hold and was applied'}`);
      }
      // Each approval: one author-capability per capability it repairs, or why not.
      for (const id of [APPROVED, DONE]) for (const q of requestsOf(d, id, circuits, {})) {
        n.requests += 1;
        if (!world[q.key] || !q.ids.length) found.push(`${cap} ${id}: a request for ${q.key} names no repair of the world`);
        if ('why' in q ? !q.why : q.command !== COMMANDS.author.capability || q.request.declaration.id !== q.key) found.push(`${cap} ${id}: the request for ${q.key} is neither author-capability's nor says why not`);
      }
      // Every fixture a proof runs, in every world the walk stands on: it names its declared outcome, and holds only by reaching it,
      // resolved through a kernel with only its providers' answers mocked (sej/js/from-sej.js fixtureRunOf). A caught run never holds.
      for (const { id: state } of walk.states) for (const [key, src] of Object.entries(d.world(state))) for (const ex of src.examples ?? []) {
        n.fixtures += 1;
        if (!ex.expect?.outcome) { found.push(`${cap} ${state}: ${key} ${ex.label} names no declared outcome`); continue; }
        const r = fixtureRunOf(src, ex, { world: d.world(state), kernels: J.kernels });
        if (!r.holds || r.caught || r.outcome !== ex.expect.outcome) found.push(`${cap} ${state}: ${key} ${ex.label} ends at ${r.outcome ?? (r.caught ? 'a caught run' : 'no outcome')}, and declares ${ex.expect.outcome}`);
      }
    }
    assert.deepEqual(found, []);
    // The drafted specs leave the circuits' outcomes, fields and providers unsaid: the walk finds and repairs them.
    assert(n.repairs && n.proofs && n.approved && n.cards && n.rows && n.applied && n.requests, JSON.stringify(n));
    t.diagnostic(`${subjects.length} pages × ${walk.states.length} states: ${JSON.stringify(n)}`);
  });

  test(`run ${run}: every panel each page declares is drawn on its page and sized by its variable, none frozen`, () => {
    // Each page drawn with its stages, as the page lays them out from the run's reads: the run's stage as the run kept it, each capability's
    // alignment and the vocabulary from its documents and the contracts the experience holds.
    const capabilities = new Map(documents.map(d => [d.id, d])), graphs = graphsOf(doc.sources.circuits);
    const M0 = model({ capabilities, graphs }), experiences = new Map(documents.map(d => [d.id, contractFor(d.id, M0, authored).contract]));
    const MX = model({ capabilities, graphs, experiences }), A = align(MX);
    const drawn = new Set();
    for (const { page, cap } of subjects) {
      const s = page === 'run' ? { stage: doc.layers.playback } : { stage: alignStage(MX, A, cap), vocabulary: vocabularyStage(MX) };
      for (const e of drawPage(page, s).all()) for (const c of e.classes) drawn.add(`${page} ${c}`);
    }
    const found = [];
    for (const [page, list] of Object.entries(panels.pages)) for (const p of list) {
      const cls = [...p.selector.replace(/:not\([^)]*\)/g, '').matchAll(/\.([\w-]+)/g)].map(m => m[1]);
      if (!cls.every(c => drawn.has(`${page} ${c}`))) found.push(`${page} panel ${p.id}: ${p.selector} is not on the page that declares it`);
      if (!sheet.includes(`var(${p.variable}`)) found.push(`${page} panel ${p.id}: experience.css does not size it by its variable ${p.variable}`);
      const prop = p.edge === 'left' || p.edge === 'right' ? 'width' : 'height', last = cls.at(-1);
      for (const [, sel, body] of sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!sel.split(',').some(x => new RegExp(`\\.${last}(?![\\w-])[^\\s>+~]*$`).test(x.trim()))) continue;
        for (const [, v] of body.matchAll(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'g'))) if (!v.includes(`var(${p.variable}`) && v.trim() !== 'auto') found.push(`${page} panel ${p.id}: "${sel.trim()}" sets ${prop}: ${v.trim()}, not its variable ${p.variable}`);
      }
    }
    // A panel's handle is seen and grabbed: the splitter's handle is styled on the page.
    if (!/\[role="separator"\]\[data-panel\]\{[^}]*position:absolute/.test(sheet)) found.push('experience.css draws no handle for a panel');
    assert.deepEqual(found, []);
  });
}

// Decision 16: on the alignment page of each capability a run executed, every operation that calls a provider names the runtime kernel
// kernelOfProvider gives that provider, and no other; one that calls none names none.
for (const { run, doc } of kept) test(`run ${run}: every operation that calls a provider names its runtime kernel on its alignment page`, () => {
  const documents = doc.layers.circuits.map(c => c.document), capabilities = new Map(documents.map(d => [d.id, d])), graphs = graphsOf(doc.sources.circuits);
  const M0 = model({ capabilities, graphs }), experiences = new Map(documents.map(d => [d.id, contractFor(d.id, M0, authored).contract]));
  const MX = model({ capabilities, graphs, experiences }), A = align(MX);
  let named = 0;
  for (const d of documents) {
    const st = alignStage(MX, A, d.id), E = MX.experiences.get(d.id), spans = E?.aligns?.scenarios?.map(g => g.id);
    const said = st.words.filter(w => w.class === 'cx-kernel').map(w => w.text);
    const want = operationsOf(MX, d, spans).map(o => o.provider ?? (o.does === 'invoke-port' ? o.port ?? null : null)).filter(Boolean)
      .map(p => fill(K.words.runsOn, { kernel: KERNELS.kernels.find(k => k.id === kernelOfProvider(KERNELS, p, null).kernel).word }));
    assert.deepEqual(said, want, `${d.id}: each operation that calls a provider names its kernel, in order`);
    assert.equal(st.glyphs.filter(g => g.class === 'cx-kernel-glyph').length, want.length, `${d.id}: each with the kernel's glyph`);
    named += said.length;
  }
  assert(named > 0, 'The run\'s capabilities call providers, and each names its kernel');
});
