// @ts-check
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
import { fill, live } from './model.js';
import { esc } from './draw.js';
import { featureFindingsOf, featureOfGherkin, featureOfSource } from './feature.js';
import { repairOf, proveRepair, repairPlanOf } from './repair.js';
import { stripOfSources, stripHtmlOf } from './sej-strip.js';


// ------------------------------------------------------------------ a circuit as its SEJ source

/** @param {any} E @param {any} D @param {string} cap */
export function sourceOfCircuit(E, D, cap) {
  const c = E.circuits[cap];
  const ops = (c.operations ?? []).filter(live);
  const steps = ops.filter((/** @type {any} */ o) => !o.for).map((/** @type {any} */ o) => {
    const writer = o.dispatch ? ops.find((/** @type {any} */ x) => x.name === o.request) : o, conf = writer ? configurationOf(E, D, cap, writer) : null, expression = conf?.expression ?? null;
    // A call whose binding passes the run's carrier (requestPath, resultMode replace-carrier, resultPath) is sent the carrier, as the estate sends it.
    const carrier = !expression && conf?.resultMode === 'replace-carrier' && typeof conf.requestPath === 'string' ? { request: conf.requestPath, ...(typeof conf.resultPath === 'string' ? { result: conf.resultPath } : {}) } : null;
    // A statement the estate keeps as written is read as one (a fixture answers in its place), and a call to a platform as a call to it.
    if (o.kind === 'statement' && !expression) return { name: o.name, statement: { language: o.language, text: o.configuration?.statement ?? o.binding } };
    return { name: o.name, provider: o.dispatch && o.calls ? o.calls : o.kind === 'invocation' ? o.provider ?? null : null, expression, ...(carrier ? { carrier } : {}), ...(o.each ? { each: o.each.items, as: o.each.as, limit: o.each.limit } : {}) };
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
export const varsOf = (world, it, noStep) => { const w = world[it.key]?.outcomes?.find((/** @type {any} */ o) => o.id === it.finding.vars.outcome)?.when; return { ...it.finding.vars, ...(it.finding.vars.outcome ? { step: w?.left?.path?.split('.')[0] ?? noStep } : {}) }; };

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
  return { key, items, groups, circuit: o.circuit ?? [], unread: o.unread?.(key) ?? null };
}

/** One repair as the panel draws it. @param {any} it @param {any} h */
function rowHtmlOf(it, h) {
  const { W, D, icon, btn, paint } = h, held = it.repair.held && D.repairs.held[it.repair.held], d = it.draft, done = it.state === 'approved';
  const proof = it.proof ? `<p class="rp-proof" data-proof="${it.proof.cleared}:${it.proof.raised}:${it.proof.changed.length}">${icon(it.proof.holds ? 'check-circle' : 'alert')}${esc(fill(W.proof, { cleared: it.proof.cleared, raised: it.proof.raised, fixtures: it.proof.changed.length ? W.fixturesChanged : W.fixturesSame }))}</p>` : '';
  const words = d ? `<p class="ed-note" data-cites="${esc(d.cites.join(' '))}">${icon('sparkle')}${esc(fill(W.draft, { from: d.cites.length ? fill(W.fromExamples, { n: d.cites.length }) : W.fromData }))}</p><input data-t="input:rp-${esc(it.id)}" data-form="rp-${esc(it.id)}" value="${esc(h.form?.[`rp-${it.id}`] ?? d.words)}">` : '';
  const acts = done ? `<span class="rp-done">${icon('check')}${esc(W.approved)}</span>` : `${it.repair.edits.length ? btn(`rp-open:${it.id}`, { repair: { start: it.id } }, `${icon('route')}<span>${esc(W.start)}</span>`, 'act') : ''}${(it.repair.edits.length || d) && !it.grouped ? btn(`rp-approve:${it.id}`, { repair: { approve: it.id } }, `${icon('check')}<span>${esc(d ? W.settle : W.approve)}</span>`, 'act primary') : ''}`;
  return `<li class="rp-item${done ? ' is-done' : ''}" data-t="rp:${esc(it.id)}"><b>${esc(it.finding.rule)}</b> <small>${esc(fill(it.repair.recipe?.does ?? '', it.finding.vars))}</small>${it.repair.edits.length ? `<pre class="sej-out" data-repair="${esc(it.id)}">${paint('json', JSON.stringify(it.repair.edits, null, 2))}</pre>` : ''}${proof}${held && !d ? `<p class="ed-note">${esc(fill(W.held, { why: held }))}</p>` : ''}${words}<span class="opts">${acts}</span></li>`;
}

/** @param {any} v dockViewOf's answer, or null with no capability open @param {any} h */
export function dockHtmlOf(v, h) {
  const { W, icon, btn } = h;
  const fixes = (v?.circuit ?? []).map((/** @type {any} */ f) => `<li class="rp-item" data-t="rp:${esc(v.key)}:${esc(f.rule)}"><b>${esc(f.title)}</b><span class="opts">${btn(`rp-fix:${f.rule}`, { fix: { rule: f.rule, key: f.key ?? null } }, `${icon('wand')}<span>${esc(W.fix)}</span>`, 'act primary')}</span></li>`).join('');
  const groups = (v?.groups ?? []).map((/** @type {any} */ g) => btn(`rp-approve-rule:${g.rule}`, { repair: { approveRule: g.rule } }, `${icon('check')}<span>${esc(fill(W.approveRule, { n: g.n }))}</span>`, 'act primary')).join('');
  // A spec no read carried is said to be unread, never clean: nothing was checked against it.
  const unread = v?.unread ? `<p class="ed-note rp-unread" data-t="rp-unread">${icon('alert')}${esc(fill(W.specUnread, { cap: v.key, why: v.unread }))}</p>` : '';
  const list = v && (v.items.length || fixes) ? `<ol class="rp-list">${v.items.map((/** @type {any} */ it) => rowHtmlOf(it, h)).join('')}${fixes ? `<li class="rp-head">${esc(W.structural)}</li>${fixes}` : ''}</ol>` : v && !v.unread ? `<p class="ag-clean">${icon('check-circle')}<span>${esc(W.none)}</span></p>` : '';
  return `<aside class="ag-dock rp-dock" aria-label="${esc(W.panel)}"><header>${icon('sparkle')}<div><b>${esc(v ? fill(W.title, { cap: v.key }) : W.panel)}</b><small>${esc(W.ask)}</small></div>${btn('rp-close', { repair: { open: false } }, icon('x'), 'tb icon-only')}</header>${groups ? `<span class="opts">${groups}</span>` : ''}${unread}${list}${btn('rp-estate', { repair: { estate: true } }, `${icon('network')}<span>${esc(W.estate)}</span>`, 'act')}</aside>`;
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
  return { plan, cards, queue, digest: R.digest ?? [], done: R.done ?? {}, at: R.at ?? null, learned: o.learned, blocked: Object.keys(world).filter((k) => o.blocked?.(k)), unread: Object.keys(world).map((k) => ({ key: k, why: o.unread?.(k) ?? null })).filter((u) => u.why), auto: Object.keys(R.auto ?? {}), keys: Object.keys(world) };
}

/** @param {any} v estateViewOf's answer @param {any} h h.rules: { [rule]: { short, glyph } }, h.entries: how many entries the catalogue's review read, h.chips: chips a card shows */
export function estateHtmlOf(v, h) {
  const { W, D, icon, btn, paint } = h, rule = (/** @type {string} */ r) => h.rules[r] ?? { short: r, glyph: 'wand' };
  const tile = (/** @type {string} */ g, /** @type {string} */ word, /** @type {number} */ n) => `<span class="rp-n" title="${esc(word)}">${icon(g)}<b>${n}</b><small>${esc(word)}</small></span>`;
  const rows = Object.entries(v.plan.byRule).map(([r, b]) => `<tr data-t="rp-rule:${esc(r)}" data-counts="${b.found}:${b.proved}:${b.auto}:${b.held}"><td>${esc(r)}</td><td>${b.found}</td><td>${b.proved}</td><td>${b.auto}</td><td>${b.held}</td><td>${v.done[r] ?? 0}</td></tr>`).join('');
  // A rule whose findings are all repaired keeps its row, with what was done, so the table still says where the work went.
  const kept = Object.keys(v.done).filter((r) => !v.plan.byRule[r]).map((r) => `<tr class="is-done" data-t="rp-done:${esc(r)}"><td>${esc(r)}</td><td>0</td><td>0</td><td>0</td><td>0</td><td>${v.done[r]}</td></tr>`).join('');
  const cards = v.cards.map((/** @type {any} */ c) => {
    if (c.pilot && !c.its.length) return `<li class="rp-item rp-card" data-t="rp-card:${esc(c.rule)}" data-pilot="on"><header class="rp-card-h">${icon('sparkle')}<b>${esc(rule(c.rule).short)}</b><small>${esc(W.onPilot)}</small></header><span class="opts">${btn(`rp-pause:${c.rule}`, { repair: { pause: c.rule } }, `${icon('x')}<span>${esc(W.pause)}</span>`, 'act')}</span></li>`;
    const sample = stripHtmlOf(stripOfSources(c.sample.before, c.sample.after, { D }), { D, W: D.surface.panels.strip, paint });
    const acts = `${c.proved && !c.pilot ? btn(`rp-auto:${c.rule}`, { repair: { auto: c.rule } }, `${icon('check')}<span>${esc(fill(W.autoAll, { n: c.proved }))}</span>`, 'act primary') : ''}${c.stable && !c.pilot ? btn(`rp-pilot:${c.rule}`, { repair: { pilot: c.rule } }, `${icon('sparkle')}<span>${esc(W.pilot)}</span>`, 'act') : ''}${c.pilot ? btn(`rp-pause:${c.rule}`, { repair: { pause: c.rule } }, `${icon('x')}<span>${esc(W.pause)}</span>`, 'act') : ''}`;
    return `<li class="rp-item rp-card" data-t="rp-card:${esc(c.rule)}" data-card="${c.its.length}:${c.proved}"${c.words !== undefined ? ` data-words="${esc(c.words)}"` : ''}><header class="rp-card-h">${icon(rule(c.rule).glyph)}<b>${esc(rule(c.rule).short)}</b><small>${esc(fill(W.card, { n: c.its.length, caps: c.caps.length }))}</small></header><div class="rp-tiles">${tile('finding', W.tiles.found, c.b.found)}${tile('check-circle', W.tiles.proved, c.proved)}${tile('sparkle', W.tiles.auto, c.auto)}${tile('alert', W.tiles.held, c.b.held)}</div><p class="rp-proof">${icon(c.proved === c.its.length ? 'check-circle' : 'alert')}${esc(fill(W.totals, { holds: c.proved, fails: c.its.length - c.proved }))}</p><div class="chips">${c.caps.slice(0, h.chips).map((/** @type {string} */ k) => btn(`rp-inspect:${c.rule}:${k}`, { repair: { inspect: k } }, `${icon('route')}<span>${esc(k)}</span>`, 'chip')).join('')}${c.caps.length > h.chips ? `<span class="chip">${esc(fill(W.more, { n: c.caps.length - h.chips }))}</span>` : ''}</div><p class="ed-note">${esc(fill(W.sample, { cap: c.sample.key }))}</p><div class="rp-sample">${sample}</div><span class="opts">${acts}</span></li>`;
  }).join('');
  const digest = v.digest.map((/** @type {any} */ g) => { const caps = Object.entries(g.capabilities), T = W.digestTiles; return `<li class="rp-item rp-card" data-t="rp-digest:${esc(g.rule)}"><header class="rp-card-h">${icon(rule(g.rule).glyph)}<b>${esc(rule(g.rule).short)}</b><small>${esc(W.digestOn)}</small></header><div class="rp-tiles">${tile(T.repaired.glyph, T.repaired.word, g.repaired)}${tile(T.capabilities.glyph, T.capabilities.word, caps.length)}${tile(T.exceptions.glyph, T.exceptions.word, g.exceptions)}</div><div class="chips">${caps.map(([k, n]) => btn(`rp-digest-cap:${g.rule}:${k}`, { repair: { inspect: k } }, `${icon('route')}<span>${esc(k)}</span><i class="count">${n}</i>`, 'chip')).join('')}</div></li>`; }).join('');
  const chips = v.keys.map((/** @type {string} */ k) => btn(`rp-cap:${k}`, { repair: { visit: k } }, `${icon('route')}<span>${esc(k)}</span><i class="count">${v.plan.items.filter((/** @type {any} */ x) => x.key === k).length}</i>`, `chip${v.at === k ? ' on' : ''}`)).join('');
  const total = Object.values(v.done).reduce((/** @type {number} */ a, b) => a + Number(b), 0);
  const promoted = v.auto.map((/** @type {string} */ r) => `<pre class="sej-out" data-t="rp-promoted:${esc(r)}">${paint('json', JSON.stringify({ rule: r, auto: true }, null, 2))}</pre>`).join('');
  return `<section class="lens panel rp-estate" data-t="repairs"><header class="lens-head tone-violet"><span class="medal">${icon('sparkle')}</span><div class="lens-title"><h2>${esc(W.estate)}</h2><p>${esc(fill(W.counts, { caps: v.keys.length, entries: h.entries, done: total, held: v.plan.items.length }))}</p></div></header><p class="ed-note">${esc(W.submitNote)}</p><table class="lk-table"><thead><tr>${W.rows.map((/** @type {string} */ x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows}${kept}</tbody></table><ol class="rp-list rp-cards">${cards}</ol>${digest ? `<h3>${esc(W.digest)}</h3><ol class="rp-list" data-t="rp-digest">${digest}</ol>` : ''}<div class="chips rp-caps">${chips}</div>${v.blocked.length ? `<p class="ed-note" data-t="rp-blocked">${icon('alert')}${esc(fill(W.blocked, { n: v.blocked.length, caps: v.blocked.join(', ') }))}</p>` : ''}${v.unread.length ? `<p class="ed-note rp-unread" data-t="rp-unread">${icon('alert')}${esc(fill(W.specsUnread, { n: v.unread.length, why: [...new Set(v.unread.map((/** @type {any} */ u) => u.why))].join(' ') }))}</p>` : ''}<h3>${esc(W.queue)}</h3><ol class="rp-list">${v.queue.map((/** @type {any} */ it) => rowHtmlOf(it, h)).join('')}</ol>${v.learned.length ? `<h3>${esc(W.learned)}</h3><pre class="sej-out" data-t="rp-learned">${paint('json', JSON.stringify(v.learned, null, 2))}</pre>` : ''}${promoted}</section>`;
}
