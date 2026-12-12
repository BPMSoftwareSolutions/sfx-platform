// The repair agent's dock on the console (Explorer's Live circuit view), over the kept evidence of each run: the capability maintenance
// design's dock on every view (sfx-website designs/capability-maintenance README, "The repair agent, on every view"): the Agent in the
// console's toolbar with how many findings the capability has, which opens the dock beside the circuit on its findings, each with its proved
// repair; and on the catalogue and the estate home, the dock on Repair across the estate. The console keeps only its adapter
// (console-dock.js): its world is the circuits the console read (the capability documents the run's published reads make, as its export
// keeps them), laid out by the capability experience's adapter (experience-dock.js), whose findings, repairs and proofs are the shared
// engine's. Read back from what console-blocks.js draws, it holds:
//   - over the kept evidence as it is (no published read serves a capability's feature spec), every circuit out of the dock's world, said once
//     in the dock's head in the shared surface's words; nothing drawn as clean, no repair drawn, and the Agent counting nothing and saying why;
//   - over specs drafted from the kept circuits themselves (test data, never a client's), on each capability's page each finding drawn with
//     repairOf's edits and proveRepair's counts and the Agent counting them; on the catalogue each rule's counts repairPlanOf's and a card for
//     each pattern that proves, and the Agent counting every finding across the estate;
//   - each state the experience's own view data, never a copy, and every link moving the dock in place, but an approval, which leads to the
//     experience's own address for it, where only the person's press admits anything;
//   - the Agent in the console's toolbar on every page, its words and count the dock's.
// It reads its capabilities and words from the data and the kept evidence, and types none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { consoleDockOf, drawConsoleDock, baseOf, moveOf } from './console-dock.js';
import { worldOf, dockFor } from './experience-dock.js';
import { walk, W } from './experience-data.js';
import { W as M } from './workbench/js/data.js';
import { scopeFor, workspaceBlock } from './console-blocks.js';
import { pages } from './console-data.js';
import { featureOfSource, featureOfGherkin, featureFindingsOf } from './sej/js/feature.js';
import { worldOfCircuits, patternOf, rid } from './sej/js/dock.js';
import { repairOf, proveRepair, repairPlanOf } from './sej/js/repair.js';
import { J } from './sej/js/data.js';
import { circuitOf } from './workbench/js/circuit-of.js';

const evidence = new URL('../../docs/capability-experience/evidence/', import.meta.url);
const kept = await Promise.all((await readdir(evidence, { withFileTypes: true })).filter(e => e.isDirectory())
  .map(async e => ({ run: e.name, doc: JSON.parse(await readFile(new URL(`${e.name}/export.json`, evidence), 'utf8')) })));
const R = M.surface.agent.repair, [CLOSED, OPEN, WRITTEN, APPROVED, ESTATE, DONE] = walk.states.map(s => s.id);

// What console-blocks.js draws: elements with their attributes, children and text.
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
const codeText = e => e.every(x => x.classes.includes('cx-ln')).map(l => l.textContent).join('\n');
/** The dock as the console draws it in the shell's dock body. */
function drawn(c, state, run) { const host = new Element('div'); drawConsoleDock(host, c, state, baseOf(c.cap, run)); return host; }
/** The console's toolbar over a capability's circuit carrying the dock's Agent. */
function toolbar(cap, agent) {
  const host = new Element('div'), s = scopeFor({ cap, look: 'wide', circuit: { views: {}, components: {}, dock: { agent } }, capabilities: {}, choices: [] });
  workspaceBlock(host, pages.capability.blocks[0], s);
  return host;
}

for (const { run, doc } of kept) {
  const documents = doc.layers.circuits.map(c => c.document), id = doc.run.id;
  // Each page the console draws: each capability the run executed, and the catalogue or the estate home (no capability).
  const subjects = [...documents.map(d => d.id), null];

  test(`run ${run}: over the kept evidence, every circuit the console read is out of the dock's world, said once, and nothing is said clean`, () => {
    const { world, unread } = worldOf(documents, {});
    assert.equal(Object.keys(world).length, 0);
    assert(unread, 'the dock says why its world lacks the circuits the console read');
    const found = [];
    for (const cap of subjects) {
      const c = consoleDockOf(documents, { cap }), at = cap ?? 'the catalogue';
      assert.equal(c.cap, cap);
      assert.equal(c.unread, unread, `${at}: the experience's own sentence`);
      // The Agent counts nothing it did not check, and says why.
      assert.deepEqual(c.agent, { label: R.open, found: null, about: unread }, at);
      const host = toolbar(cap ?? '', c.agent), tool = host.find(hook('href', '#agent'));
      if (!tool) { found.push(`${at}: the toolbar has no Agent`); continue; }
      if (tool.getAttribute('aria-label') !== R.open) found.push(`${at}: the toolbar's Agent is not named ${R.open}`);
      if (tool.find(e => e.classes.includes('cm-tool-count'))) found.push(`${at}: the toolbar's Agent counts findings nothing was checked for`);
      if (tool.find(e => e.getAttribute('role') === 'tooltip')?.textContent !== unread) found.push(`${at}: the toolbar's Agent does not say why`);
      for (const state of cap ? [OPEN, WRITTEN, ESTATE] : [ESTATE]) {
        const dock = drawn(c, state, id), here = `${at} ${state}`, head = dock.find(hook('data-t', 'dock'));
        if (!head || head.hasAttribute('hidden')) { found.push(`${here}: the dock is not drawn open`); continue; }
        if (head.find(hook('data-t', 'rp-unread'))?.textContent !== unread) found.push(`${here}: the dock's head does not say why its world lacks the circuits`);
        if (dock.find(e => e.classes.includes('ag-clean'))) found.push(`${here}: a capability checked against nothing is said to need no repair`);
        if (dock.find(hooked('data-t', 'rp:'))) found.push(`${here}: a repair is drawn over a world that holds no capability`);
        if (Boolean(dock.find(hook('data-t', 'repairs'))) !== (state === ESTATE)) found.push(`${here}: Repair across the estate is ${state === ESTATE ? 'not ' : ''}drawn`);
      }
    }
    assert.deepEqual(found, []);
  });

  test(`run ${run}: each state the console draws is the experience's own view data, and opens where the page stands`, () => {
    const { world, unread } = worldOf(documents, {});
    for (const cap of subjects) {
      const c = consoleDockOf(documents, { cap, entries: 7 }), d = dockFor(world, cap ?? '', { unread, entries: 7 });
      assert.equal(c.opens, cap ? OPEN : ESTATE, `${cap ?? 'the catalogue'} opens on its own repairs, the catalogue on the estate's`);
      for (const state of [OPEN, WRITTEN, ESTATE]) {
        const want = d.state(state);
        // On the catalogue the dock names no capability: its title is the panel's, the rest the experience's.
        assert.deepEqual(c.state(state), cap ? want : { ...want, title: R.panel }, `${cap ?? 'the catalogue'} ${state}`);
      }
      assert.deepEqual(c.dock.codes, d.codes);
    }
  });

  test(`run ${run}: over specs drafted from its circuits, each finding is drawn with its proved repair, and the Agent counts them`, () => {
    // Each capability's spec drafted from its circuit: one that says only what the circuit does (test data, never a client's), so the dock
    // finds what the circuit leaves unsaid.
    const sources = worldOfCircuits(Object.fromEntries(documents.map(d => [d.id, circuitOf(d)])), { D: {} });
    const specs = Object.fromEntries(Object.entries(sources).map(([k, s]) => [k, featureOfSource(featureOfGherkin(`@capability:${k}\nFeature: ${k}`).spec, s)]));
    const found = [], n = { repairs: 0, cards: 0, rows: 0 };
    for (const cap of subjects) {
      const c = consoleDockOf(documents, { cap, specs }), at = cap ?? 'the catalogue';
      assert.equal(c.unread, null);
      const world = c.world, held = Object.fromEntries(Object.entries(world).map(([k, s]) => [k, s.feature]));
      const findingsOf = key => featureFindingsOf(world[key].feature, world[key], { specs: held });
      const plan = repairPlanOf(world, { recipes: J.repairs.recipes, specs: held });
      // The Agent counts the capability's findings, or on the catalogue every finding across the estate.
      assert.equal(c.agent.found, String(cap ? findingsOf(cap).length : plan.items.length), at);
      assert.equal(c.agent.about, R.ask);
      const tool = toolbar(cap ?? '', c.agent).find(hook('href', '#agent'));
      if (tool?.find(e => e.classes.includes('cm-tool-count'))?.textContent !== c.agent.found) found.push(`${at}: the toolbar's Agent does not count what the dock lists`);
      const dock = drawn(c, c.opens, id);
      // Each repair drawn: the edits repairOf writes for its finding, and proveRepair's counts.
      const rows = dock.every(hooked('data-t', 'rp:'));
      if (cap && rows.length !== findingsOf(cap).length) found.push(`${at}: ${rows.length} findings are drawn and the capability has ${findingsOf(cap).length}`);
      for (const row of cap ? rows : []) {
        const rowId = row.getAttribute('data-t').slice(3), f = findingsOf(cap).find(x => rid(cap, x) === rowId);
        if (!f) { found.push(`${at}: ${rowId} is drawn and no finding is`); continue; }
        const want = repairOf(f, world[cap], { recipes: J.repairs.recipes, world }), code = row.find(e => e.hasAttribute('data-repair'));
        if (!want.edits.length) { if (code) found.push(`${at}: ${rowId} draws edits repairOf does not write`); continue; }
        n.repairs += 1;
        if (!code || codeText(code) !== JSON.stringify(want.edits, null, 2)) found.push(`${at}: the repair drawn for ${rowId} is not repairOf's`);
        const p = proveRepair(world, cap, want.edits, { specs: held });
        if (row.find(e => e.hasAttribute('data-proof'))?.getAttribute('data-proof') !== `${p.cleared.length}:${p.raised.length}:${p.fixtures.changed.length}`) found.push(`${at}: the proof drawn for ${rowId} is not proveRepair's`);
      }
      if (cap) continue;
      // On the catalogue: each rule's counts repairPlanOf's, and a card for each pattern, its proved count proveRepair's.
      for (const r of dock.every(hooked('data-t', 'rp-rule:'))) {
        n.rows += 1;
        const b = plan.byRule[r.getAttribute('data-t').slice('rp-rule:'.length)];
        if (!b || r.getAttribute('data-counts') !== [b.found, b.proved, b.auto, b.held].join(':')) found.push(`${at}: the counts of ${r.getAttribute('data-t')} are not repairPlanOf's`);
      }
      if (n.rows !== Object.keys(plan.byRule).length) found.push(`${at}: ${n.rows} rules are counted and the plan has ${Object.keys(plan.byRule).length}`);
      for (const card of dock.every(hooked('data-t', 'rp-card:'))) {
        n.cards += 1;
        const rule = card.getAttribute('data-t').slice('rp-card:'.length);
        const its = patternOf(world, plan, rule, { learned: J.repairs.learned ?? [], drafts: R.drafts, noStep: R.noStep, specs: held });
        if (card.getAttribute('data-card') !== `${its.length}:${its.filter(x => x.holds).length}`) found.push(`${at}: the card of ${rule} is not patternOf's`);
      }
      if (n.cards !== Object.keys(plan.byRule).filter(r => patternOf(world, plan, r, { learned: J.repairs.learned ?? [], drafts: R.drafts, noStep: R.noStep, specs: held }).length).length) found.push(`${at}: a pattern has no card`);
    }
    assert.deepEqual(found, []);
    assert(n.repairs > 0 && n.cards > 0, 'the drafted specs leave something for the dock to repair');
  });

  test(`run ${run}: the dock's links move it in place; an approval leads to the experience's address, where only a press admits it`, () => {
    const sources = worldOfCircuits(Object.fromEntries(documents.map(d => [d.id, circuitOf(d)])), { D: {} });
    const specs = Object.fromEntries(Object.entries(sources).map(([k, s]) => [k, featureOfSource(featureOfGherkin(`@capability:${k}\nFeature: ${k}`).spec, s)]));
    const found = [], seen = new Set();
    for (const cap of subjects) {
      const c = consoleDockOf(documents, { cap, specs }), base = baseOf(cap, id);
      // The experience's own address: the capability's alignment page or the run's page, each with its run.
      assert.equal(base, cap ? `${W.switch.home}?cap=${cap}&run=${id}&${W.dock.param}=` : `${W.switch.home}?run=${id}&${W.dock.param}=`);
      for (const state of cap ? [OPEN, WRITTEN, ESTATE] : [ESTATE]) {
        for (const a of drawn(c, state, id).every(e => e.tag === 'a' && e.hasAttribute('href'))) {
          const href = a.getAttribute('href'), to = new URLSearchParams(href.slice(href.indexOf('?'))).get(W.dock.param);
          seen.add(to);
          if (!href.startsWith(base)) found.push(`${cap} ${state}: ${href} is not the dock's own link`);
          const move = moveOf(href);
          if ([APPROVED, DONE].includes(to) ? move !== null : move !== to) found.push(`${cap} ${state}: ${href} moves the dock to ${move}`);
        }
      }
    }
    assert.deepEqual(found, []);
    for (const state of [CLOSED, ESTATE]) assert(seen.has(state), `the dock links to ${state}`);
    assert.equal(moveOf('/circuit/explorer?capability=x'), null, 'a link that names no state of the walk is not the dock\'s');
  });
}
