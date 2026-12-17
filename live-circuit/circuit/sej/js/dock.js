// @ts-check
import GL from '../data/glyphs.json' with { type: 'json' };
/**
 * The repair agent's dock, shared by every design that shows an estate's capabilities: pure, holding no design's state. A design passes the
 * SEJ world it draws (worldOfCircuits makes one from circuit documents and their kept specs), the recipes and words it keeps as data
 * (data/repairs.json, surface words `agent.repair`), what the person has done so far (`state`), and its own button and icon helpers; the dock
 * answers the views and the markup. The repairs are js/repair.js's: repairOf, proveRepair, repairPlanOf.
 *
 *   sourceOfCircuit(E, D, cap)           a circuit as its SEJ source (each step's expression, each outcome's selection, its spec in step)
 *   worldOfCircuits(circuits, o)         every circuit as its source with its spec: o { features: { id: spec | Gherkin }, D }
 *   dockViewOf(world, key, o)            one capability's repairs: findings, repairs, proofs, drafts, what is grouped, what is approved
 *   dockHtmlOf(view, h)                  the panel
 *   estateViewOf(world, o)               the estate's plan: rows by rule, pattern cards (each with one sample before and after), the digest,
 *                                        the held queue, what was learned, what a block holds back
 *   estateHtmlOf(view, h)                the "Repair across the estate" panel
 *   patternOf, stableOf, draftOf, varsOf, wordsOf, rid   the pieces a design's own steps use
 *
 *   o: { recipes, specs, learned, stable, state: { items, pilot, done, digest, at, auto }, drafts, noStep, blocked?(key), circuit?: [{ rule, title, key }],
 *        unread?(key): why a capability's spec isn't read, or null; the dock says so in place of what it can't check (W.specUnread, W.specsUnread) }
 *   h: { D, W (surface agent.repair), paint(language, text), icon(glyph), btn(t, cmd, inner, cls), form? }
 */
import { configurationOf, selectsOf } from './declaration.js';
import { fill, live, scenarioOf } from './model.js';
import { esc } from './draw.js';
import { featureFindingsOf, featureOfGherkin, featureOfSource } from './feature.js';
import { repairOf, proveRepair, repairPlanOf } from './repair.js';
import { stripOfSources, stripHtmlOf } from './sej-strip.js';
import { applySejEdits, fixtureRunOf, scaffoldSej, stepOfPath } from './from-sej.js';


// ------------------------------------------------------------------ a circuit as its SEJ source

/** @param {any} E @param {any} D @param {string} cap */
export function sourceOfCircuit(E, D, cap) {
  const c = E.circuits[cap];
  const ops = (c.operations ?? []).filter(live);
  const steps = ops.filter((/** @type {any} */ o) => !o.for).map((/** @type {any} */ o) => {
    const writer = o.dispatch ? ops.find((/** @type {any} */ x) => x.name === o.request) : o, conf = writer ? configurationOf(E, D, cap, writer) : null, expression = conf?.expression ?? null;
    // A call whose binding passes the run's carrier (a requestPath, and resultMode replace-carrier or a resultPath) is sent the carrier, as the estate sends it.
    const carrier = !expression && typeof conf?.requestPath === 'string' && (conf.resultMode === 'replace-carrier' || typeof conf.resultPath === 'string') ? { request: conf.requestPath, ...(typeof conf.resultPath === 'string' ? { result: conf.resultPath } : {}) } : null;
    // A statement the estate keeps as written is read as one (a fixture answers in its place, carried on where its binding says), and a call to a
    // platform as a call to it: an operation with no expression of its own that names a provider (a dispatch through ScenarioKernel.NodePlatform, say) calls it.
    if (o.kind === 'statement' && !expression) return { name: o.name, statement: { language: o.language, text: o.configuration?.statement ?? o.binding }, ...(carrier ? { carrier } : {}) };
    return { name: o.name, provider: o.dispatch && o.calls ? o.calls : o.kind === 'invocation' || (!expression && o.kind !== 'transformation') ? o.provider ?? null : null, expression, ...(carrier ? { carrier } : {}), ...(o.each ? { each: o.each.items, as: o.each.as, limit: o.each.limit } : {}) };
  });
  const src = {
    id: cap,
    given: (c.given?.fields ?? []).filter(live).map((/** @type {any} */ f) => ({ name: f.name, type: f.type, ...(f.schema ? { schema: f.schema } : {}), ...(f.required === false ? { required: false } : {}) })),
    steps,
    outcomes: (c.then?.variants ?? []).filter(live).map((/** @type {any} */ v) => ({ id: v.id, classification: v.classification, when: v.when ? selectsOf(v.when) : null })),
    // Its providers' contracts and its fixtures, as the source keeps them.
    ...Object.fromEntries(['providers', 'examples'].filter((k) => c.fixtures?.[k]?.length).map((k) => [k, c.fixtures[k]])),
  };
  // Its feature spec, kept in step with its SEJ (js/feature.js featureOfSource).
  return c.feature ? { ...src, feature: featureOfSource(c.feature, src) } : src;
}

/** @param {Record<string, any>} circuits circuit documents by id @param {{ features?: Record<string, any>, D: any }} o */
export function worldOfCircuits(circuits, o) {
  const spec = (/** @type {any} */ f) => (typeof f === 'string' ? /** @type {any} */ (featureOfGherkin(f)).spec ?? null : f ?? null);
  const E = { circuits: Object.fromEntries(Object.entries(circuits).map(([k, c]) => [k, spec(o.features?.[k]) ? { ...c, feature: spec(o.features?.[k]) } : c])), roles: [] };
  return Object.fromEntries(Object.keys(circuits).map((k) => [k, sourceOfCircuit(E, o.D, k)]));
}

// ------------------------------------------------------------------ the pieces

/** A finding's identity on the screen. @param {string} key @param {any} f */
export const rid = (key, f) => `${key}:${f.rule}:${String(f.at ?? f.part).replace(/\//g, '.')}`;
/** A value as words: NO_EVIDENCE as no evidence. @param {any} v */
const said = (v) => String(v ?? '').toLowerCase().replace(/_/g, ' ');
/** The edit that writes a person's words where the finding sits in the spec. @param {any} it @param {string} words */
export const wordsOf = (it, words) => [{ source: it.key, change: `/feature${it.finding.at}/says`, to: words }];
/** A finding's values, with the step whose answer selects its outcome, read from the SEJ. @param {any} world @param {any} it @param {string} noStep */
export const varsOf = (world, it, noStep) => { const w = world[it.key]?.outcomes?.find((/** @type {any} */ o) => o.id === it.finding.vars.outcome)?.when; return { ...it.finding.vars, ...(it.finding.vars.outcome ? { step: w?.left?.path ? stepOfPath(w.left.path, new Set((world[it.key]?.steps ?? []).map((/** @type {any} */ s) => s.name))) : noStep } : {}) }; };

/**
 * Words only a person can give, drafted: from the settled examples of the same rule (each cited, its values swapped for this finding's), else
 * from the data's template. @param {any} world @param {any} it @param {{ learned: any[], drafts: Record<string, string>, noStep: string }} o
 */
export function draftOf(world, it, o) {
  const ex = o.learned.filter((x) => x.rule === it.finding.rule && x.words), raw = varsOf(world, it, o.noStep);
  const vars = { ...raw, outcome: said(raw.outcome), field: said(raw.field) };
  if (!ex.length) return { words: fill(o.drafts[it.finding.rule] ?? '', vars), cites: [] };
  const last = ex[ex.length - 1];
  const words = Object.entries(last.vars).reduce((w, [k, v]) => (v && vars[k] ? w.split(said(v)).join(vars[k]).split(String(v)).join(String(raw[k])) : w), last.words);
  return { words, cites: ex.map((x) => x.id) };
}

/**
 * The repairs one approval covers: a rule's SEJ repairs, or, for words only a person can give, the drafts its settled examples write; never a
 * capability a block stands on. Each with its edits and whether its proof holds. @param {any} world @param {any} plan @param {string} rule @param {any} o
 */
export function patternOf(world, plan, rule, o) {
  const say = o.learned.some((/** @type {any} */ x) => x.rule === rule && x.words);
  return plan.items.filter((/** @type {any} */ x) => x.finding.rule === rule && !o.blocked?.(x.key) && (x.repair.edits.length || (say && x.repair.recipe?.kind === 'say'))).map((/** @type {any} */ x) => {
    const edits = x.repair.edits.length ? x.repair.edits : wordsOf(x, draftOf(world, x, o).words);
    return { ...x, id: rid(x.key, x.finding), edits, holds: x.repair.edits.length ? !!x.proof?.holds : proveRepair(world, x.key, edits, { specs: o.specs }).holds };
  });
}

/** A stable pattern: its repairs proved every time, or the person's settlements of it agreeing (data/repairs.json stable). @param {any} plan @param {string} rule @param {any} o */
export const stableOf = (plan, rule, o) => { const its = plan.items.filter((/** @type {any} */ x) => x.finding.rule === rule); return (its.filter((/** @type {any} */ x) => x.proof?.holds).length >= o.stable.proved && !its.some((/** @type {any} */ x) => x.proof && !x.proof.holds)) || o.learned.filter((/** @type {any} */ x) => x.rule === rule && x.words).length >= o.stable.agreeing; };

// ------------------------------------------------------------------ one capability: the panel

/** @param {any} world @param {string} key @param {any} o */
export function dockViewOf(world, key, o) {
  const R = o.state ?? {}, src = world[key];
  const found = (src?.feature ? featureFindingsOf(src.feature, src, { specs: o.specs }) : []).map((f) => {
    const repair = repairOf(f, src, { recipes: o.recipes, world }), p = repair.edits.length ? proveRepair(world, key, repair.edits, { specs: o.specs }) : null;
    return { id: rid(key, f), key, finding: f, repair, proof: p ? { cleared: p.cleared.length, raised: p.raised.length, changed: p.fixtures.changed, holds: p.holds } : null };
  });
  // A repair the agent opened stays listed once its finding clears, until the person approves it.
  const items = [...Object.values(R.items ?? {}).filter((/** @type {any} */ x) => x.key === key && !found.some((y) => y.id === x.id)), ...found].map((it) => {
    const proved = Object.values(R.items ?? {}).filter((/** @type {any} */ x) => x.key === key && x.finding.rule === it.finding.rule && x.state === 'proved').length;
    const say = [].concat(it.repair.recipe?.kind).includes('say');
    return { ...it, state: R.items?.[it.id]?.state ?? null, grouped: R.items?.[it.id]?.state === 'proved' && proved > 1, draft: say ? draftOf(world, it, o) : null };
  });
  // Repairs of one rule the agent has made here are approved as one.
  const groups = [...new Set(items.filter((x) => x.state === 'proved').map((x) => x.finding.rule))].map((rule) => ({ rule, n: items.filter((x) => x.state === 'proved' && x.finding.rule === rule).length })).filter((g) => g.n > 1);
  return { key, items, groups, circuit: o.circuit ?? [], unread: o.unread?.(key) ?? null, designation: o.designation?.(key) ?? null };
}

/** One repair as the panel draws it. @param {any} it @param {any} h */
function rowHtmlOf(it, h) {
  const { W, D, icon, btn, paint } = h, held = it.repair.held && D.repairs.held[it.repair.held], d = it.draft, done = it.state === 'approved';
  const proof = it.proof ? `<p class="rp-proof" data-proof="${it.proof.cleared}:${it.proof.raised}:${it.proof.changed.length}">${icon(it.proof.holds ? GL.proved : GL.bad)}${esc(fill(W.proof, { cleared: it.proof.cleared, raised: it.proof.raised, fixtures: it.proof.changed.length ? W.fixturesChanged : W.fixturesSame }))}</p>` : '';
  const words = d ? `<p class="ed-note" data-cites="${esc(d.cites.join(' '))}">${icon(GL.agent)}${esc(fill(W.draft, { from: d.cites.length ? fill(W.fromExamples, { n: d.cites.length }) : W.fromData }))}</p><input data-t="input:rp-${esc(it.id)}" data-form="rp-${esc(it.id)}" value="${esc(h.form?.[`rp-${it.id}`] ?? d.words)}">` : '';
  const acts = done ? `<span class="rp-done">${icon(GL.approved)}${esc(W.approved)}</span>` : `${it.repair.edits.length ? btn(`rp-open:${it.id}`, { repair: { start: it.id } }, `${icon(GL.circuit)}<span>${esc(W.start)}</span>`, 'act') : ''}${(it.repair.edits.length || d) && !it.grouped ? btn(`rp-approve:${it.id}`, { repair: { approve: it.id } }, `${icon(GL.approve)}<span>${esc(d ? W.settle : W.approve)}</span>`, 'act primary') : ''}`;
  return `<li class="rp-item${done ? ' is-done' : ''}" data-t="rp:${esc(it.id)}"><b>${esc(it.finding.rule)}</b> <small>${esc(fill(it.repair.recipe?.does ?? '', it.finding.vars))}</small>${it.repair.edits.length ? `<pre class="sej-out" data-repair="${esc(it.id)}">${paint('json', JSON.stringify(it.repair.edits, null, 2))}</pre>` : ''}${proof}${held && !d ? `<p class="ed-note">${esc(fill(W.held, { why: held }))}</p>` : ''}${words}<span class="opts">${acts}</span></li>`;
}

/** @param {any} v dockViewOf's answer, or null with no capability open @param {any} h */
export function dockHtmlOf(v, h) {
  const { W, D, icon, btn } = h;
  const fixes = (v?.circuit ?? []).map((/** @type {any} */ f) => `<li class="rp-item" data-t="rp:${esc(v.key)}:${esc(f.rule)}"><b>${esc(f.title)}</b><span class="opts">${btn(`rp-fix:${f.rule}`, { fix: { rule: f.rule, key: f.key ?? null } }, `${icon(GL.fix)}<span>${esc(W.fix)}</span>`, 'act primary')}</span></li>`).join('');
  const groups = (v?.groups ?? []).map((/** @type {any} */ g) => btn(`rp-approve-rule:${g.rule}`, { repair: { approveRule: g.rule } }, `${icon(GL.approveRule)}<span>${esc(fill(W.approveRule, { n: g.n }))}</span>`, 'act primary')).join('');
  // A spec no read carried is said to be unread, never clean: nothing was checked against it.
  const unread = v?.unread ? `<p class="ed-note rp-unread" data-t="rp-unread">${icon(GL.unreadable)}${esc(fill(W.specUnread, { cap: v.key, why: v.unread }))}</p>` : '';
  const list = v && (v.items.length || fixes) ? `<ol class="rp-list">${v.items.map((/** @type {any} */ it) => rowHtmlOf(it, h)).join('')}${fixes ? `<li class="rp-head">${esc(W.structural)}</li>${fixes}` : ''}</ol>` : v && !v.unread ? `<p class="ag-clean">${icon(GL.clean)}<span>${esc(W.none)}</span></p>` : '';
  return `<aside class="ag-dock rp-dock" aria-label="${esc(W.panel)}"><header>${icon(GL.agent)}<div><b>${esc(v ? fill(W.title, { cap: v.key }) : W.panel)}</b><small>${esc(W.ask)}</small></div>${v?.designation && D.repairs?.sweep ? '<span class="chips">' + guideOf(icon, `rp-des:${v.designation}`, D.repairs.sweep.designations.estate.glyph, v.designation, `${D.repairs.sweep.designations.estate.word}. ${D.repairs.sweep.designations.estate.says}`, null) + '</span>' : ''}${btn('rp-close', { repair: { open: false } }, icon(GL.close), 'tb icon-only')}</header>${groups ? `<span class="opts">${groups}</span>` : ''}${unread}${list}${btn('rp-estate', { repair: { estate: true } }, `${icon(GL.estate)}<span>${esc(W.estate)}</span>`, 'act')}</aside>`;
}

// ------------------------------------------------------------------ the estate: pattern cards, the digest, the held queue

/** @param {any} world @param {any} o o.plan: repairPlanOf's answer, when the design keeps one */
export function estateViewOf(world, o) {
  const R = o.state ?? {}, plan = o.plan ?? repairPlanOf(world, { recipes: o.recipes, specs: o.specs });
  const cards = Object.keys(plan.byRule).map((rule) => {
    const its = patternOf(world, plan, rule, o), b = plan.byRule[rule];
    if (!its.length) return R.pilot?.[rule] ? { rule, pilot: true, its: [] } : null;
    const one = its.find((x) => x.holds) ?? its[0], after = proveRepair(world, one.key, one.edits, { specs: o.specs }).world[one.key];
    return { rule, b, its, proved: its.filter((x) => x.holds).length, auto: its.filter((x) => x.auto && x.holds).length, caps: [...new Set(its.map((x) => x.key))], sample: { key: one.key, before: world[one.key], after }, words: one.edits.find((/** @type {any} */ e) => String(e.change ?? '').endsWith('/says'))?.to, stable: stableOf(plan, rule, o), pilot: !!R.pilot?.[rule] };
  }).filter(Boolean);
  const queue = plan.items.filter((/** @type {any} */ it) => !it.auto && !R.items?.[rid(it.key, it.finding)]).filter((/** @type {any} */ it, /** @type {number} */ i, /** @type {any[]} */ l) => l.findIndex((x) => x.finding.rule === it.finding.rule) === i).map((/** @type {any} */ it) => ({ ...it, id: rid(it.key, it.finding), state: null, draft: [].concat(it.repair.recipe?.kind).includes('say') ? draftOf(world, it, o) : null }));
  return { plan, cards, queue, digest: R.digest ?? [], done: R.done ?? {}, at: R.at ?? null, learned: o.learned, blocked: Object.keys(world).filter((k) => o.blocked?.(k)), unread: Object.keys(world).map((k) => ({ key: k, why: o.unread?.(k) ?? null })).filter((u) => u.why), auto: Object.keys(R.auto ?? {}), keys: Object.keys(world), sweep: o.sweep ? sweepViewOf(o.sweep, { classes: o.classes ?? [], state: R.sweep ?? {}, kernels: o.kernels }) : null };
}

// ------------------------------------------------------------------ the sweep: declaration findings across both designations

/** The value a pointer by names reaches in a source (/steps/<name>/provider, /outcomes). @param {any} s @param {string} p */
const at = (s, p) => p.split('/').filter(Boolean).reduce((v, k) => (Array.isArray(v) ? v.find((x) => x?.name === k || x?.id === k) : v?.[k]), s);
const empty = (/** @type {any} */ v) => v == null || (Array.isArray(v) && !v.length);

/**
 * A worked repair of a declaration class (data/sweep.json worked): its SEJ edits scaffolded from the piece of the feature spec it carries
 * (js/from-sej.js scaffoldSej), only what the source lacks (an input, a call or its binding, an outcome, a provider's contract, a fixture);
 * applied; the finding's pointers no longer empty; and every fixture run through a kernel, holding only where it reaches its declared outcome.
 * @param {any} w @param {any} kernels
 */
export function sweepRepairOf(w, kernels) {
  const b = w.before, s = scaffoldSej(w.scaffold), id = b.id, has = (/** @type {string} */ l, /** @type {string} */ k, /** @type {any} */ x) => (b[l] ?? []).some((/** @type {any} */ y) => y[k] === x[k]);
  const edits = [
    ...s.given.filter((/** @type {any} */ g) => !has('given', 'name', g)).map((/** @type {any} */ given) => ({ source: id, given })),
    ...s.steps.flatMap((/** @type {any} */ st) => { const was = (b.steps ?? []).find((/** @type {any} */ y) => y.name === st.name); return !was ? [{ source: id, step: st }] : was.provider ? [] : [{ source: id, bind: { step: st.name, provider: st.provider } }]; }),
    ...s.outcomes.filter((/** @type {any} */ x) => !has('outcomes', 'id', x)).map((/** @type {any} */ outcome) => ({ source: id, outcome })),
    ...(w.providers ?? []).filter((/** @type {any} */ x) => !has('providers', 'id', x)).map((/** @type {any} */ provider) => ({ source: id, provider })),
    ...(w.fixtures ?? []).filter((/** @type {any} */ x) => !has('examples', 'label', x)).map((/** @type {any} */ example) => ({ source: id, example })),
  ];
  const world = applySejEdits({ [id]: b }, edits), after = world[id], found = (/** @type {any} */ src) => w.at.filter((/** @type {string} */ p) => empty(at(src, p)));
  const runs = (after.examples ?? []).map((/** @type {any} */ ex) => fixtureRunOf(after, ex, { world, kernels }));
  return { edits, before: b, after, found: found(b), left: found(after), runs, holds: !found(after).length && runs.length > 0 && runs.every((/** @type {any} */ r) => r.holds) };
}

/**
 * Each class with its findings in every designation, its route, what it lands as, its worked repair and where the person has taken it:
 * opened, read, approved for the class, on autopilot. A class is stable once approved with its proof holding.
 * @param {any} sweep data/sweep.json @param {{ classes: any[], state: any, kernels: any }} o
 */
export function sweepViewOf(sweep, o) {
  const R = o.state, on = (/** @type {string} */ k, /** @type {string} */ c) => !!R[k]?.[c];
  const classes = o.classes.map((c) => {
    const found = sweep.findings.filter((/** @type {any} */ f) => f.class === c.class), w = sweep.worked?.[c.class] ?? null, r = w?.scaffold ? sweepRepairOf(w, o.kernels) : null;
    const also = c.also ? sweep[c.also] ?? [] : [];
    return { ...c, found, n: found.reduce((/** @type {number} */ a, /** @type {any} */ f) => a + f.count, 0), also: also.length ? { n: also.length, authorities: new Set(also.map((/** @type {any} */ x) => x.authority)).size } : null, w, r, open: on('open', c.class), read: on('read', c.class), approved: on('approve', c.class), pilot: on('pilot', c.class), stable: on('approve', c.class) && !!r?.holds };
  });
  return { designations: sweep.designations, classes, done: classes.every((c) => (c.route === 'read' ? c.read : c.approved && (!c.then || c.read))) };
}

/** An icon drawn as a guide: its glyph, its name on hover, a popup that says what it indicates. @param {any} icon @param {string} t @param {string} g @param {string} word @param {string} says @param {any} n */
/** A capability as a chip names it: the scenario its circuit draws, and how many its capability has, where it has more than one. @param {any} h @param {string} k */
const capOf = (h, k) => { const x = scenarioOf(h.D, null, k), w = h.D?.surface?.estate?.scenarioName; return x.scenarios.length > 1 && w ? fill(w, { scenario: x.scenario, n: x.scenarios.length }) : k; };
const guideOf = (icon, t, g, word, says, n) => `<span class="chip" tabindex="0" data-t="${esc(t)}" title="${esc(word)}">${icon(g)}<span>${esc(word)}</span>${n != null ? `<i class="count">${esc(n)}</i>` : ''}<span class="pop" role="tooltip"><b>${esc(word)}</b><span>${esc(says)}</span></span></span>`;

/** @param {any} v sweepViewOf's answer @param {any} h the dock's helpers */
function sweepHtmlOf(v, h) {
  const { D, icon, btn, paint } = h, W = D.repairs.sweep, des = (/** @type {string} */ id) => v.designations.find((/** @type {any} */ d) => d.id === id) ?? { store: 'estate' };
  // An icon drawn as a guide: its glyph, its name on hover, a popup that says what it indicates.
  const guide = (/** @type {string} */ t, /** @type {string} */ g, /** @type {string} */ word, /** @type {string} */ says, /** @type {any} */ n) => guideOf(icon, t, g, word, says, n);
  const desChip = (/** @type {string} */ id, /** @type {any} */ n) => { const d = des(id), G = W.designations[d.store]; return guide(`sweep-des:${id}`, G.glyph, id, `${G.word}. ${G.says}`, n); };
  const ops = (/** @type {any} */ d) => Object.values(d.operations ?? {}).reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x, 0);
  // A designation whose operations by kind no read counted says so, and the kinds are placed with no count: an absence, never a zero.
  const counted = v.designations.some((/** @type {any} */ d) => d.operations);
  const heads = v.designations.map((/** @type {any} */ d) => desChip(d.id, d.store === 'catalogue' ? fill(W.catalogueCounts, d) : fill(d.operations ? W.estateCounts : W.estateUncounted, { ...d, operations: ops(d) }))).join('');
  const placed = Object.entries(W.kinds).map(([k, g]) => guide(`sweep-kind:${k}`, /** @type {any} */ (g).glyph, k, /** @type {any} */ (g).says, counted ? v.designations.reduce((/** @type {number} */ a, /** @type {any} */ d) => a + (d.operations?.[k] ?? 0), 0) : null)).join('');
  const bare = (/** @type {any} */ x) => ({ id: x.id, given: x.given, steps: x.steps, outcomes: x.outcomes });
  const json = (/** @type {string} */ t, /** @type {any} */ x) => `<pre class="sej-out" data-t="${esc(t)}">${paint('json', JSON.stringify(x, null, 2))}</pre>`;
  const cards = v.classes.map((/** @type {any} */ c) => {
    const route = D.repairs.routes[c.route], need = c.need ? D.needs.needs.find((/** @type {any} */ n) => n.id === c.need) : null, land = c.lands ? D.repairs.landings[c.lands] : D.repairs.landings.reader, d = c.w ? des(c.w.designation) : null;
    const lands = fill(land.word, { designation: c.w?.designation ?? '', generation: (d?.generation ?? 0) + 1, reader: c.reader ?? '' });
    const rows = c.found.map((/** @type {any} */ f) => desChip(f.designation, fill(W.count, { n: f.count, designation: f.designation }))).join('') || `<span class="chip">${icon(GL.holds)}<span>${esc(W.none)}</span></span>`;
    const examples = c.found.flatMap((/** @type {any} */ f) => f.examples.map((/** @type {any} */ e) => guide(`sweep-ex:${c.class}:${e.id}`, des(f.designation).store === 'catalogue' ? 'catalog' : 'database', e.id, fill(W.example, { ...e, designation: f.designation }), null))).join('');
    let open = '';
    if (c.open && c.r) open = `<p class="ed-note">${icon(GL.spec)}${esc(W.spec)}</p><pre class="sej-out" data-t="sweep-spec:${esc(c.class)}">${paint('gherkin', c.w.spec)}</pre><p class="ed-note">${icon(GL.edits)}${esc(W.edits)}</p>${json(`sweep-edits:${c.class}`, c.r.edits)}${json(`sweep-before:${c.class}`, bare(c.r.before))}${json(`sweep-after:${c.class}`, bare(c.r.after))}<div class="rp-sample" data-t="sweep-sej:${esc(c.class)}">${stripHtmlOf(stripOfSources(c.r.before, c.r.after, { D }), { D, W: D.surface.panels.strip, paint })}</div>${c.r.runs.map((/** @type {any} */ r, /** @type {number} */ i) => `<p class="rp-proof" data-t="sweep-fixture:${esc(c.class)}:${i + 1}" data-holds="${r.holds}">${icon(r.holds ? GL.holds : GL.alert)}${esc(fill(W.fixture, { label: r.label, outcome: r.outcome ?? '', kernel: r.kernel ?? '' }))}</p>`).join('')}<p class="rp-proof" data-t="sweep-proof:${esc(c.class)}" data-holds="${c.r.holds}">${icon(c.r.holds ? GL.holds : GL.alert)}${esc(fill(W.proof, { n: c.r.runs.filter((/** @type {any} */ r) => r.holds).length, all: c.r.runs.length }))}</p>`;
    const read = c.w?.read && (c.route === 'read' ? c.open || c.read : c.read) ? `<p class="ed-note">${icon(GL.read)}${esc(W.readBefore)}</p>${json(`sweep-read-before:${c.class}`, c.w.read.before)}<p class="ed-note">${icon(GL.read)}${esc(fill(W.readAfter, c))}</p>${json(`sweep-read-after:${c.class}`, c.w.read.after)}<p class="ed-note">${esc(c.rule)}</p>${c.w.drawn ? `<p class="ed-note">${icon(GL.edits)}${esc(W.drawn)}</p>${json(`sweep-drawn:${c.class}`, c.w.drawn)}` : ''}` : '';
    const acts = c.route === 'read' ? (c.read ? `<span class="rp-done" data-t="sweep-settled:${esc(c.class)}">${icon(GL.settled)}${esc(fill(W.settled, c))}</span>` : `${c.open ? '' : btn(`sweep-open:${c.class}`, { repair: { sweep: { act: 'open', cls: c.class } } }, `${icon(GL.circuit)}<span>${esc(W.open)}</span>`, 'act')}${btn(`sweep-read:${c.class}`, { repair: { sweep: { act: 'read', cls: c.class } } }, `${icon(GL.read)}<span>${esc(W.read)}</span>`, 'act primary')}`)
      : `${c.r && !c.open ? btn(`sweep-open:${c.class}`, { repair: { sweep: { act: 'open', cls: c.class } } }, `${icon(GL.circuit)}<span>${esc(W.open)}</span>`, 'act') : ''}${c.approved ? `<span class="rp-done" data-t="sweep-approved:${esc(c.class)}">${icon(GL.approved)}${esc(W.approved)}</span>` : c.r?.holds ? btn(`sweep-approve:${c.class}`, { repair: { sweep: { act: 'approve', cls: c.class } } }, `${icon(GL.approve)}<span>${esc(fill(W.approve, { n: c.n || c.also?.n || 1 }))}</span>`, 'act primary') : ''}${c.stable && !c.pilot ? btn(`sweep-pilot:${c.class}`, { repair: { sweep: { act: 'pilot', cls: c.class } } }, `${icon(GL.pilot)}<span>${esc(W.pilot)}</span>`, 'act') : ''}${c.pilot ? `<span class="rp-done" data-t="sweep-on-pilot:${esc(c.class)}">${icon(GL.agent)}${esc(W.onPilot)}</span>` : ''}${c.then && c.approved && !c.read ? btn(`sweep-read:${c.class}`, { repair: { sweep: { act: 'read', cls: c.class } } }, `${icon(GL.read)}<span>${esc(W.read)}</span>`, 'act primary') : ''}${c.then && c.read ? `<span class="rp-done" data-t="sweep-settled:${esc(c.class)}">${icon(GL.approve)}${esc(fill(W.settled, c))}</span>` : ''}`;
    return `<li class="rp-item rp-card${c.approved || c.read ? ' is-done' : ''}" data-t="sweep-class:${esc(c.class)}"><header class="rp-card-h">${icon(c.glyph)}<b>${esc(c.short)}</b><small>${esc(c.class)}</small></header><p class="ed-note">${esc(c.what)}</p><div class="chips">${guide(`sweep-route:${c.class}`, route.glyph, route.word, `${route.says} ${c.does}`, null)}${guide(`sweep-lands:${c.class}`, land.glyph, lands, land.says, null)}${need ? guide(`sweep-need:${c.class}`, D.needs.kinds[need.kind].glyph, need.word, need.what, null) : ''}</div><div class="chips">${rows}${c.also ? `<span class="chip">${icon(GL.also)}<span>${esc(fill(W.also, c.also))}</span></span>` : ''}</div><div class="chips">${examples}</div>${open}${read}<span class="opts">${acts}</span></li>`;
  }).join('');
  return `<section class="rp-sweep" data-t="sweep"><h3>${icon(GL.estate)}${esc(W.title)}</h3><p class="ed-note">${esc(W.intro)}</p><div class="chips">${heads}</div><p class="ed-note">${esc(fill(W.shared, { ids: v.designations.flatMap((/** @type {any} */ d) => d.shared ?? []).join(', ') }))}</p><h3>${esc(W.placed)}</h3><div class="chips">${placed}</div><ol class="rp-list rp-cards">${cards}</ol>${v.done ? `<p class="ag-clean" data-t="sweep-done">${icon(GL.holds)}<span>${esc(W.nothing)}</span></p>` : ''}</section>`;
}

/** @param {any} v estateViewOf's answer @param {any} h h.rules: { [rule]: { short, glyph } }, h.entries: how many entries the catalogue's review read, h.chips: chips a card shows */
export function estateHtmlOf(v, h) {
  const { W, D, icon, btn, paint } = h, rule = (/** @type {string} */ r) => h.rules[r] ?? { short: r, glyph: GL.fix };
  const tile = (/** @type {string} */ g, /** @type {string} */ word, /** @type {number} */ n) => `<span class="rp-n" title="${esc(word)}">${icon(g)}<b>${n}</b><small>${esc(word)}</small></span>`;
  const rows = Object.entries(v.plan.byRule).map(([r, b]) => `<tr data-t="rp-rule:${esc(r)}" data-counts="${b.found}:${b.proved}:${b.auto}:${b.held}"><td>${esc(r)}</td><td>${b.found}</td><td>${b.proved}</td><td>${b.auto}</td><td>${b.held}</td><td>${v.done[r] ?? 0}</td></tr>`).join('');
  // A rule whose findings are all repaired keeps its row, with what was done, so the table still says where the work went.
  const kept = Object.keys(v.done).filter((r) => !v.plan.byRule[r]).map((r) => `<tr class="is-done" data-t="rp-done:${esc(r)}"><td>${esc(r)}</td><td>0</td><td>0</td><td>0</td><td>0</td><td>${v.done[r]}</td></tr>`).join('');
  const cards = v.cards.map((/** @type {any} */ c) => {
    if (c.pilot && !c.its.length) return `<li class="rp-item rp-card" data-t="rp-card:${esc(c.rule)}" data-pilot="on"><header class="rp-card-h">${icon(GL.pilot)}<b>${esc(rule(c.rule).short)}</b><small>${esc(W.onPilot)}</small></header><span class="opts">${btn(`rp-pause:${c.rule}`, { repair: { pause: c.rule } }, `${icon(GL.close)}<span>${esc(W.pause)}</span>`, 'act')}</span></li>`;
    const sample = stripHtmlOf(stripOfSources(c.sample.before, c.sample.after, { D }), { D, W: D.surface.panels.strip, paint });
    const acts = `${c.proved && !c.pilot ? btn(`rp-auto:${c.rule}`, { repair: { auto: c.rule } }, `${icon(GL.autoAll)}<span>${esc(fill(W.autoAll, { n: c.proved }))}</span>`, 'act primary') : ''}${c.stable && !c.pilot ? btn(`rp-pilot:${c.rule}`, { repair: { pilot: c.rule } }, `${icon(GL.pilot)}<span>${esc(W.pilot)}</span>`, 'act') : ''}${c.pilot ? btn(`rp-pause:${c.rule}`, { repair: { pause: c.rule } }, `${icon(GL.close)}<span>${esc(W.pause)}</span>`, 'act') : ''}`;
    return `<li class="rp-item rp-card" data-t="rp-card:${esc(c.rule)}" data-card="${c.its.length}:${c.proved}"${c.words !== undefined ? ` data-words="${esc(c.words)}"` : ''}><header class="rp-card-h">${icon(rule(c.rule).glyph)}<b>${esc(rule(c.rule).short)}</b><small>${esc(fill(W.card, { n: c.its.length, caps: c.caps.length }))}</small></header><div class="rp-tiles">${tile('finding', W.tiles.found, c.b.found)}${tile('check-circle', W.tiles.proved, c.proved)}${tile('sparkle', W.tiles.auto, c.auto)}${tile('alert', W.tiles.held, c.b.held)}</div><p class="rp-proof">${icon(c.proved === c.its.length ? GL.proved : GL.alert)}${esc(fill(W.totals, { holds: c.proved, fails: c.its.length - c.proved }))}</p><div class="chips">${c.caps.slice(0, h.chips).map((/** @type {string} */ k) => btn(`rp-inspect:${c.rule}:${k}`, { repair: { inspect: k } }, `${icon(GL.circuit)}<span>${esc(capOf(h, k))}</span>`, 'chip')).join('')}${c.caps.length > h.chips ? `<span class="chip">${esc(fill(W.more, { n: c.caps.length - h.chips }))}</span>` : ''}</div><p class="ed-note">${esc(fill(W.sample, { cap: c.sample.key }))}</p><div class="rp-sample">${sample}</div><span class="opts">${acts}</span></li>`;
  }).join('');
  const digest = v.digest.map((/** @type {any} */ g) => { const caps = Object.entries(g.capabilities), T = W.digestTiles; return `<li class="rp-item rp-card" data-t="rp-digest:${esc(g.rule)}"><header class="rp-card-h">${icon(rule(g.rule).glyph)}<b>${esc(rule(g.rule).short)}</b><small>${esc(W.digestOn)}</small></header><div class="rp-tiles">${tile(T.repaired.glyph, T.repaired.word, g.repaired)}${tile(T.capabilities.glyph, T.capabilities.word, caps.length)}${tile(T.exceptions.glyph, T.exceptions.word, g.exceptions)}</div><div class="chips">${caps.map(([k, n]) => btn(`rp-digest-cap:${g.rule}:${k}`, { repair: { inspect: k } }, `${icon(GL.capability)}<span>${esc(capOf(h, k))}</span><i class="count">${n}</i>`, 'chip')).join('')}</div></li>`; }).join('');
  const chips = v.keys.map((/** @type {string} */ k) => btn(`rp-cap:${k}`, { repair: { visit: k } }, `${icon(GL.capability)}<span>${esc(capOf(h, k))}</span><i class="count">${v.plan.items.filter((/** @type {any} */ x) => x.key === k).length}</i>`, `chip${v.at === k ? ' on' : ''}`)).join('');
  const total = Object.values(v.done).reduce((/** @type {number} */ a, b) => a + Number(b), 0);
  const promoted = v.auto.map((/** @type {string} */ r) => `<pre class="sej-out" data-t="rp-promoted:${esc(r)}">${paint('json', JSON.stringify({ rule: r, auto: true }, null, 2))}</pre>`).join('');
  return `<section class="lens panel rp-estate" data-t="repairs"><header class="lens-head tone-violet"><span class="medal">${icon(GL.agent)}</span><div class="lens-title"><h2>${esc(W.estate)}</h2><p>${esc(fill(W.counts, { caps: v.keys.length, entries: h.entries, done: total, held: v.plan.items.length }))}</p></div></header><p class="ed-note">${esc(W.submitNote)}</p>${v.sweep ? sweepHtmlOf(v.sweep, h) : ''}<table class="lk-table"><thead><tr>${W.rows.map((/** @type {string} */ x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows}${kept}</tbody></table><ol class="rp-list rp-cards">${cards}</ol>${digest ? `<h3>${esc(W.digest)}</h3><ol class="rp-list" data-t="rp-digest">${digest}</ol>` : ''}<div class="chips rp-caps">${chips}</div>${v.blocked.length ? `<p class="ed-note" data-t="rp-blocked">${icon(GL.alert)}${esc(fill(W.blocked, { n: v.blocked.length, caps: v.blocked.join(', ') }))}</p>` : ''}${v.unread.length ? `<p class="ed-note rp-unread" data-t="rp-unread">${icon(GL.alert)}${esc(fill(W.specsUnread, { n: v.unread.length, why: [...new Set(v.unread.map((/** @type {any} */ u) => u.why))].join(' ') }))}</p>` : ''}<h3>${esc(W.queue)}</h3><ol class="rp-list">${v.queue.map((/** @type {any} */ it) => rowHtmlOf(it, h)).join('')}</ol>${v.learned.length ? `<h3>${esc(W.learned)}</h3><pre class="sej-out" data-t="rp-learned">${paint('json', JSON.stringify(v.learned, null, 2))}</pre>` : ''}${promoted}</section>`;
}
