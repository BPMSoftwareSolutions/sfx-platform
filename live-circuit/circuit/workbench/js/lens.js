// @ts-check
/**
 * The lens beneath the circuit: the open part's head, its few big tiles (each a link one level deeper, its full value in a popup on hover or
 * focus), its actions, and the editor an action opens. And the three panels a circuit offers: clean up, the change set and the run. Which
 * tiles and actions a kind shows, and every word and glyph, are data (kinds.json, surface.json); a tile's value is read from the staged
 * estate. Returns markup strings.
 */
import { cut } from './draw.js';
import { findingsOf, impactOf, itemOf, itemsOf, outside, roleAt, roleOf, targetOf } from './model.js';
import { shortPort } from './layout.js';
import { clearedOf, reviewFinding } from './ontology.js';
import { composed, named, previewOf, xpEditorOf, xpLensPreviewOf, xpTilesOf } from './experience.js';
import { fieldOf } from './submission.js';
import { editOf, valuesOf } from '../../agent/js/syntax.js';
import { esc } from '../../sej/js/draw.js';
import { fill, live, scenarioOf } from '../../sej/js/model.js';
import { KERNELS, kernelOfProvider } from '../../sej/js/kernels.js';

/** A status word as the review's vocabulary holds it: its set and how often the catalogue uses it. @param {any} D @param {string} id */
const termOf = (D, id) => { for (const s of D.review?.vocabulary.sets ?? []) { const t = s.terms.find((/** @type {any} */ x) => x.term === id); if (t) return { set: s, term: t }; } return null; };
/** A domain's words. @param {any} D @param {string | null} id */
const domainOf = (D, id) => D.review?.checks.domains.find((/** @type {any} */ d) => d.id === id) ?? null;

/** @param {any} v */
const cmd = (v) => esc(JSON.stringify(v));
/** An icon from the app's sprite. @param {string} name @param {string} [cls] */
export const icon = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true" focusable="false"><use href="#i-${name}"/></svg>`;
/** A link or button that the page and the scenes both press. @param {string} t @param {any} c @param {string} inner @param {string} [cls] @param {boolean} [off] */
export const btn = (t, c, inner, cls = '', off = false) => `<button type="button" class="${cls}" data-t="${esc(t)}" data-cmd="${cmd(c)}"${off ? ' disabled aria-disabled="true"' : ''}>${inner}</button>`;

/** Parse a target into its kind and key. @param {string | null} t */
export const partOf = (t) => { if (!t) return { kind: null, key: null }; const i = t.indexOf(':'); return i < 0 ? { kind: t, key: null } : { kind: t.slice(0, i), key: t.slice(i + 1) }; };

/** One tile. @param {any} D @param {string} id @param {{ value: string, sub?: string, tone?: string, go?: any, pop?: string, glyph?: string }} v */
function tile(D, id, v) {
  const w = D.surface.lens.tiles[id];
  const inner = `${icon(v.glyph ?? w.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(w.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(w.word)}</b><span>${esc(v.pop ?? v.value)}</span>${w.about ? `<em>${esc(w.about)}</em>` : ''}</span>`;
  return v.go ? btn(`tile:${id}`, v.go, inner, `tile tone-${v.tone ?? 'plain'}`) : `<div class="tile tone-${v.tone ?? 'plain'}" tabindex="0" data-t="tile:${esc(id)}">${inner}</div>`;
}

/** What the last run shown did at a step. @param {any} S @param {string} op */
const ranAt = (S, op) => S.last?.[S.cap]?.steps.find((/** @type {any} */ s) => s.op === op) ?? null;

/** The values of a part's tiles. @param {any} S @param {any} D @param {string} kind @param {string | null} key */
function tilesOf(S, D, kind, key) {
  const E = S.E, cap = S.cap, c = E.circuits[cap], W = D.surface.lens.values, K = D.kinds;
  const item = itemOf(E, cap, kind, key, D);
  const ops = (c.operations ?? []).filter(live);
  /** @type {[string, any][]} */
  const t = [];
  switch (kind) {
    case 'capability': {
      const found = findingsOf(E, cap, D).filter((f) => f.kind === 'capability');
      const said = found.filter((f) => f.rule.level === 'affordance' && (f.rule.repair.editor === 'words' || f.rule.repair.edit?.field === 'words.columns'));
      t.push(['cap-promise', { value: c.words?.promise ?? W.noPromise, sub: said.length ? said.map((f) => f.rule.short).join(' · ') : W.columns[c.words?.columns ?? 'filled'], tone: said.some((f) => f.rule.severity === 'warn') ? 'warn' : said.length ? 'info' : c.words?.promise ? 'ok' : 'plain', pop: [c.words?.promise, c.words?.intent, c.words?.outcome].filter(Boolean).join('\n\n') || W.noPromise, go: { act: 'words' } }]);
      t.push(['cap-ops', { value: String(ops.length), sub: fill(W.shape, { p: (c.providers ?? []).filter(live).length, s: (c.slots ?? []).filter(live).length, i: (c.given?.fields ?? []).filter(live).length, o: (c.then?.variants ?? []).filter(live).length }), tone: (c.then?.named ?? []).length ? 'warn' : 'plain', pop: (c.then?.named ?? []).length ? fill(W.named, { n: c.then.named.length }) : undefined }]);
      t.push(['cap-label', { value: W.label[c.label], tone: c.label === 'stale' ? 'warn' : 'ok', pop: c.label === 'stale' ? W.labelStale : W.labelCurrent }]);
      t.push(['cap-experience', { value: c.experience && live(c.experience) ? c.experience.id : W.none, sub: c.experience ? W.source[c.experience.source] : undefined, go: { sel: 'experience' } }]);
      if (c.identity?.product) { const dm = domainOf(D, c.identity.domain), pr = domainOf(D, c.identity.proposed); t.push(['cap-domain', { value: dm?.label ?? (pr ? pr.label : D.review ? W.unplaced : W.reviewUnread), sub: dm ? W.placed : pr ? W.proposed : D.review ? W.noProposal : undefined, tone: dm ? 'ok' : found.some((f) => f.rule.level === 'identity' && f.rule.repair.editor === 'domain') ? 'info' : 'plain', go: { act: 'domain' } }]); }
      const sibs = c.identity?.siblings ?? [];
      t.push(['cap-versions', { value: String(sibs.length + 1), sub: c.identity?.disposition ? W.dispositions[c.identity.disposition] : c.identity?.family ?? cap, tone: found.some((f) => f.rule.id === 'version-suffix') ? 'info' : 'plain', pop: [c.identity?.family, ...sibs].join('\n'), go: { go: 'versions' } }]);
      t.push(['cap-callers', { value: String((c.identity?.callers ?? []).length), sub: (c.identity?.callers ?? []).slice(0, 3).join(', ') || W.noCallers, pop: (c.identity?.callers ?? []).join('\n') || W.noCallers, go: { go: 'around' } }]);
      break;
    }
    case 'given':
      t.push(['given-contract', { value: item?.contract ?? W.none }]);
      t.push(['given-fields', { value: String((item?.fields ?? []).filter(live).length) }]);
      t.push(['given-required', { value: String((item?.fields ?? []).filter((/** @type {any} */ f) => live(f) && f.required).length) }]);
      break;
    case 'field':
      t.push(['field-type', { value: item.type, glyph: K.types[item.type]?.glyph }]);
      t.push(['field-required', { value: item.required ? W.required : W.optional, tone: item.required ? 'gold' : 'plain' }]);
      if (!composed(c.experience)) t.push(['field-control', { value: c.experience && live(c.experience) ? (K.types[item.type]?.control ?? K.types.string.control) : W.noControl, sub: c.experience?.id, go: c.experience ? { sel: 'experience' } : undefined }]);
      t.push(['field-contract', { value: c.given.contract, go: { sel: 'given' } }]);
      break;
    case 'event':
      t.push(['event-id', { value: item?.id ?? W.none }]);
      t.push(['event-state', { value: item?.state ?? W.none }]);
      t.push(['event-starts', { value: ops[0] ? `1 · ${ops[0].name}` : W.none, go: ops[0] ? { sel: `operation:${ops[0].name}` } : undefined }]);
      break;
    case 'operation': {
      const n = (c.operations ?? []).indexOf(item) + 1, ok = K.opKinds[item.kind] ?? K.opKinds.other;
      t.push(['op-step', { value: fill(W.stepOf, { n, of: (c.operations ?? []).length }), sub: ok.word, glyph: ok.glyph }]);
      if (item.slot) t.push(['op-slot', { value: shortPort(item.slot, cap), sub: (c.slots ?? []).find((/** @type {any} */ s) => s.id === item.slot)?.platform, go: { sel: `slot:${item.slot}` } }]);
      if (item.provider) t.push(['op-provider', { value: (c.providers ?? []).find((/** @type {any} */ p) => p.id === item.provider)?.name ?? item.provider, sub: item.provider, go: { sel: `provider:${item.provider}` } }]);
      else if (!item.calls) t.push(['op-provider', { value: W.unbound, tone: item.kind === 'transformation' ? 'plain' : 'danger', sub: item.kind === 'transformation' ? W.inProcess : undefined }]);
      if (item.calls) t.push(['op-calls', { value: item.calls, go: (c.providers ?? []).some((/** @type {any} */ p) => p.id === item.calls) ? { sel: `provider:${item.calls}` } : E.circuits[item.calls] ? { open: item.calls } : undefined }]);
      const role = roleAt(E, cap, item.name) ?? roleOf(E, cap, item.name);
      if (role) { const m = D.models.providers.find((/** @type {any} */ q) => q.id === role.selection); t.push(['op-model', { value: m ? m.model ?? m.name : role.selection, sub: `${m && m.model ? `${m.name} · ` : ''}${role.id}`, glyph: m?.glyph, tone: findingsOf(E, cap, D).some((f) => f.kind === 'model' && f.key === role.id) ? 'danger' : 'violet', go: { sel: `model:${role.id}` } }]); }
      t.push(['op-binding', { value: fill(W.binding, { language: item.language ?? 'plain' }), sub: item.digest ? `${item.digest.slice(0, 19)}…` : W.drafted, pop: item.binding ?? '' }]);
      const ran = ranAt(S, item.name);
      if (ran) t.push(['op-run', { value: ran.result === 'ok' ? W.ran.ok : ran.result === 'fail' ? (ran.code ?? W.ran.fail) : W.ran.skip, sub: ran.ms != null ? fill(W.ms, { s: (ran.ms / 1000).toFixed(1) }) : W.simulated, tone: ran.result === 'ok' ? 'ok' : ran.result === 'fail' ? 'danger' : 'plain' }]);
      break;
    }
    case 'slot': {
      const users = ops.filter((o) => o.slot === key);
      t.push(['slot-platform', { value: item.platform }]);
      t.push(['slot-ops', { value: String(users.length), sub: users.map((o) => o.name).join(', ') || W.none, tone: users.length ? 'plain' : 'warn', go: users[0] ? { sel: `operation:${users[0].name}` } : undefined }]);
      const provs = [...new Set(users.flatMap((o) => [o.provider, o.calls]).filter(Boolean))];
      t.push(['slot-provider', { value: provs[0] ?? W.none, sub: provs.slice(1).join(', ') || undefined, go: provs[0] ? { sel: `provider:${provs[0]}` } : undefined }]);
      const mech = reviewFinding(D, 'mechanic-undeclared');
      if (mech?.members.includes(item.platform)) t.push(['slot-mechanic', { value: W.mechanicUndeclared, sub: fill(W.missing, { list: mech.missing.join(', ') }), tone: 'danger', pop: mech.alert ?? '', go: { go: 'review', check: 'mechanic-undeclared' } }]);
      const listed = (c.providers ?? []).filter((/** @type {any} */ p) => live(p) && p.via === item.platform);
      if (listed.length) t.push(['slot-listed', { value: listed.map((/** @type {any} */ p) => p.id).join(', '), sub: W.listedHere, tone: listed.some((/** @type {any} */ p) => !p.role) ? 'warn' : 'plain', go: { sel: `provider:${listed[0].id}` } }]);
      break;
    }
    case 'provider': {
      const bound = ops.filter((o) => o.provider === key || o.calls === key);
      t.push(['prov-role', { value: item.role ? W.roles[item.role] ?? item.role : W.noRole, tone: item.role ? 'plain' : 'warn', go: { act: 'provider-role' } }]);
      if (item.declared === false || item.as) t.push(['prov-declared', { value: item.declared === false ? W.undeclared : fill(W.resolvedAs, { id: item.as }), sub: item.declared === false ? (D.review?.providers[key]?.refusals ?? []).map((/** @type {any} */ r) => r.code)[0] ?? W.refused : undefined, tone: item.declared === false ? 'danger' : 'ok', go: { act: 'provider-identity' } }]);
      if (item.via) { const s = (c.slots ?? []).find((/** @type {any} */ x) => x.platform === item.via); t.push(['prov-listed', { value: item.via, sub: D.review ? fill(W.listedCallers, { n: D.review.providers[key]?.listed ?? 1 }) : W.reviewUnread, go: s ? { sel: `slot:${s.id}` } : undefined }]); }
      if (item.fixture) t.push(['prov-fixture', { value: W.fixture, tone: 'warn', pop: W.fixtureAbout }]);
      t.push(['prov-ops', { value: String(bound.length), sub: bound.map((o) => o.name).join(', ') || W.none, tone: bound.length ? 'plain' : 'warn', go: bound[0] ? { sel: `operation:${bound[0].name}` } : undefined }]);
      t.push(['prov-id', { value: item.id, sub: item.name }]);
      // The kernel that runs it (sej/js/kernels.js): its profile's, else the run's own, which invokes it through the generic capability invocation.
      { const run = live(item) ? kernelOfProvider(KERNELS, key) : null, rk = run && KERNELS.kernels.find((/** @type {any} */ k) => k.id === run.kernel);
        if (rk) t.push([run.through === 'profile' ? 'prov-profile' : 'prov-kernel', { value: rk.word, sub: rk.runtime, glyph: rk.glyph, tone: rk.tone, pop: JSON.stringify({ kernel: run.kernel, through: run.through }, null, 1), go: { sel: `kernel:${rk.id}` } }]); }
      if (E.circuits[key]) t.push(['prov-circuit', { value: E.circuits[key].name, sub: W.openCircuit, go: { open: key }, tone: 'violet' }]);
      break;
    }
    case 'kernel': {
      // A kernel of this circuit: its runtime, the providers it runs (those its profile names and, for the run's own kernel, every provider with
      // no profile, which it invokes through the generic capability invocation) and what it ran on the last run.
      const users = (c.providers ?? []).filter(live).filter((/** @type {any} */ p) => kernelOfProvider(KERNELS, p.id)?.kernel === key);
      t.push(['kernel-runtime', { value: item.runtime, sub: item.word, glyph: item.glyph, tone: item.tone }]);
      t.push(['kernel-providers', { value: String(users.length), sub: users.map((/** @type {any} */ p) => p.id).join(', ') || W.none, go: users[0] ? { sel: `provider:${users[0].id}` } : undefined }]);
      const ran = (S.last?.[cap]?.steps ?? []).filter((/** @type {any} */ x) => x.result !== 'skip').map((/** @type {any} */ x) => ({ x, op: ops.find((o) => o.name === x.op) })).filter((/** @type {any} */ r) => r.op && users.some((/** @type {any} */ p) => p.id === r.op.provider || p.id === r.op.calls));
      if (ran.length) t.push(['kernel-resolved', { value: String(ran.length), sub: ran.map((/** @type {any} */ r) => `${r.op.name} → ${r.op.calls ?? r.op.provider}`).join(' · '), tone: ran.every((/** @type {any} */ r) => r.x.result === 'ok') ? 'ok' : 'warn', pop: JSON.stringify(ran.map((/** @type {any} */ r) => ({ step: r.op.name, provider: r.op.calls ?? r.op.provider, through: kernelOfProvider(KERNELS, r.op.calls ?? r.op.provider)?.through, result: r.x.result })), null, 1), go: { sel: `operation:${ran[0].op.name}` } }]);
      break;
    }
    case 'model': {
      const m = D.models.providers.find((/** @type {any} */ q) => q.id === item.selection);
      const bad = findingsOf(E, cap, D).filter((f) => f.kind === 'model' && f.key === key);
      t.push(['model-provider', { value: m ? m.name : item.selection, sub: m?.model ?? W.declaredModel, glyph: m?.glyph, tone: m?.tone ?? 'violet', go: { act: 'swap-model' } }]);
      t.push(['model-dialect', { value: m?.dialect ?? W.none, sub: fill(W.via, { id: item.via }) }]);
      t.push(['model-schema', { value: item.schema ?? W.noSchema, sub: fill(W.format, { format: item.format }), tone: bad.length ? 'danger' : 'ok', go: { act: 'instructions' } }]);
      t.push(['model-instructions', { value: item.instructions ? fill(W.words, { n: item.instructions.split(/\s+/).filter(Boolean).length }) : W.none, sub: cut(item.instructions ?? '', 220, 10), pop: item.instructions ?? '', go: { act: 'instructions' } }]);
      t.push(['model-dispatch', { value: item.ops[item.ops.length - 1], sub: item.ops.length > 1 ? fill(W.composedBy, { op: item.ops[0] }) : undefined, go: { sel: `operation:${item.ops[item.ops.length - 1]}` } }]);
      const ran = S.last?.[cap]?.steps.find((/** @type {any} */ s) => s.op === item.ops[item.ops.length - 1]) ?? null;
      if (ran) { const ch = ran.children?.[0]; t.push(['model-answer', { value: ch ? ch.outcome.id : W.ran.skip, tone: ch?.outcome.classification === 'success' ? 'ok' : ch ? 'danger' : 'plain', sub: ch && ch.outcome.classification === 'unmatched' ? W.notDeclared : undefined }]); }
      break;
    }
    case 'then': {
      const named = item?.named ?? [];
      t.push(['then-contract', { value: item?.contract ?? W.none }]);
      t.push(['then-declared', { value: String((item?.variants ?? []).filter(live).length), sub: (item?.variants ?? []).filter(live).map((/** @type {any} */ v) => v.id).join(', ') }]);
      if (named.length) t.push(['then-named', { value: String(named.length), sub: named.join(', '), tone: 'warn', go: { act: 'declare-named' } }]);
      if (S.last?.[cap]) { const o = S.last[cap].outcome; t.push(['then-run', { value: o.id, tone: o.classification === 'success' ? 'ok' : o.classification === 'failure' ? 'danger' : 'warn', sub: W.cls[o.classification] }]); }
      break;
    }
    case 'variant': {
      t.push(['variant-class', { value: W.cls[item.classification], tone: item.classification == null ? 'warn' : item.classification === 'failure' ? 'danger' : 'ok', go: { act: 'classify' } }]);
      const tm = termOf(D, item.id);
      t.push(['variant-word', { value: tm ? fill(W.uses, { n: tm.term.uses }) : D.review ? W.uncontrolled : W.reviewUnread, sub: tm ? tm.set.label : D.review ? fill(W.ofDistinct, D.review.vocabulary) : undefined, tone: !tm || tm.term.uses === 1 || findingsOf(E, cap, D).some((f) => f.kind === 'variant' && f.key === key && f.rule.id === 'outcome-slip') ? 'warn' : 'ok', pop: tm ? tm.set.terms.map((/** @type {any} */ x) => `${x.term} · ${x.uses}`).join('\n') : D.review ? W.uncontrolledAbout : W.reviewUnread, go: { act: 'outcome-word' } }]);
      const o = S.last?.[cap]?.outcome ?? null;
      t.push(['variant-reached', { value: o ? (o.id === key ? W.reached : W.notReached) : W.noRun, tone: o?.id === key ? (item.classification === 'failure' ? 'danger' : 'ok') : 'plain' }]);
      t.push(['variant-contract', { value: c.then.contract, go: { sel: 'then' } }]);
      break;
    }
    case 'experience': {
      const fields = (c.given?.fields ?? []).filter(live), vars = (c.then?.variants ?? []).filter(live);
      t.push(['exp-id', { value: item && live(item) ? item.id : W.none, sub: item ? W.source[item.source] : W.deriveHint }]);
      if (!composed(item)) {
        t.push(['exp-controls', { value: String(item ? fields.length : 0), sub: item ? fields.map((/** @type {any} */ f) => `${f.name} · ${K.types[f.type]?.control ?? K.types.string.control}`).join(', ') : undefined, go: { sel: 'given' } }]);
        t.push(['exp-views', { value: String(item ? vars.length : 0), sub: item ? vars.map((/** @type {any} */ v) => v.id).join(', ') : undefined, go: { sel: 'then' } }]);
      }
      break;
    }
    case 'observe': {
      const o = S.last?.[cap] ?? null;
      t.push(['obs-run', { value: o ? o.outcome.id : W.noRun, tone: o ? (o.outcome.classification === 'success' ? 'ok' : 'danger') : 'plain', go: { panel: 'run' } }]);
      const ms = o ? o.steps.reduce((/** @type {number} */ a, /** @type {any} */ s) => a + (s.ms ?? 0), 0) : 0;
      t.push(['obs-time', { value: o && ms ? fill(W.ms, { s: (ms / 1000).toFixed(1) }) : W.simulated }]);
      break;
    }
    default:
  }
  // Each part's counterpart in the UI/UX contract, where one is composed: a field's input on the form, the event's and a step's view, an outcome's view.
  t.push(...xpTilesOf(S, D, kind, key));
  return t;
}

/** The actions a part offers, as its kind lists them, each when it applies. @param {any} S @param {any} D @param {string} kind @param {string | null} key */
function actionsOf(S, D, kind, key) {
  const E = S.E, cap = S.cap, c = E.circuits[cap];
  const item = itemOf(E, cap, kind, key, D);
  const when = /** @type {Record<string, () => boolean>} */ ({
    remove: () => !!item && live(item) && kind !== 'capability',
    'swap-model': () => kind === 'model' || (kind === 'operation' && !!(roleAt(E, cap, key ?? '') ?? roleOf(E, cap, key ?? ''))),
    instructions: () => kind === 'model' || (kind === 'operation' && !!(roleAt(E, cap, key ?? '') ?? roleOf(E, cap, key ?? ''))),
    'open-circuit': () => !!E.circuits[key ?? ''] && key !== cap,
    'declare-named': () => (c.then?.named ?? []).length > 0,
    derive: () => !composed(c.experience),
    'exp-ask': () => composed(c.experience),
    'exp-event': () => composed(c.experience),
    'exp-end': () => composed(c.experience) && (kind === 'variant' || S.sel === 'unmatched'),
    'exp-component': () => composed(c.experience),
    'exp-panel': () => composed(c.experience) && (kind !== 'experience' || (c.experience.component.regions ?? []).length > 0),
    'exp-region': () => composed(c.experience),
    domain: () => !!c.identity?.product,
    reconcile: () => /-v\d+$/.test(cap) || (c.identity?.siblings ?? []).length > 0,
    'provider-identity': () => item?.declared === false,
    'mcp-tools': () => kind === 'model' && !!item?.tools,
  });
  const A = D.surface.lens.actions;
  return (D.kinds.kinds[kind]?.actions ?? []).filter((/** @type {string} */ id) => !when[id] || when[id]()).map((/** @type {string} */ id) => btn(`act:${id}`, { act: id }, `${icon(A[id].glyph)}<span>${esc(A[id].word)}</span>`, `act${A[id].danger ? ' danger' : ''}`));
}

/**
 * Which scenario a circuit is and how many its capability has, as an icon guide: its popup names every scenario, and where the whole graph is
 * read the chip opens it, this scenario lit (or, in the kept run, every scenario the run passed through). @param {any} D @param {any} E @param {string} id
 */
export function scenarioChipOf(D, E, id) {
  const x = scenarioOf(D, E, id), W = D.surface.lens.scenarios, n = x.scenarios.length, run = D.run?.short ?? '', kept = !x.laid && x.passed.length > 0;
  const names = x.scenarios.map((/** @type {any} */ s) => `<li>${esc(s.id)}${esc(s.id === x.scenario ? W.here : '')}${esc(s.listed ? '' : W.run)}${esc(kept && x.passed.includes(s.id) ? fill(W.passed, { run }) : '')}</li>`).join('');
  const pop = `<span class="pop" role="tooltip"><b>${esc(fill(W.title, { cap: x.cap, n }))}</b>${n > 1 ? `<ol class="sg-names">${names}</ol><em>${esc(x.whole ? fill(kept ? W.kept : W.open, { run }) : W.unread)}</em>` : `<span>${esc(fill(W.only1, { cap: x.cap }))}</span>`}</span>`;
  const inner = `${icon('stages')}<span>${esc(n > 1 ? fill(W.of, { n, scenario: x.scenario }) : W.only)}</span>${pop}`;
  return n > 1 && x.whole ? btn(`scenarios:${x.cap}`, { whole: x.cap, ...(kept ? { kept: true } : {}) }, inner, 'chip') : `<span class="chip" tabindex="0" data-t="scenario:${esc(x.scenario)}">${inner}</span>`;
}

/** The head of the lens. @param {any} S @param {any} D @param {string} kind @param {string | null} key */
function headOf(S, D, kind, key) {
  const E = S.E, cap = S.cap, c = E.circuits[cap], K = D.kinds.kinds, W = D.surface.lens;
  const item = itemOf(E, cap, kind, key, D);
  const k = K[kind];
  let title = k.label, sub = '';
  const sx = kind === 'capability' ? scenarioOf(D, E, cap) : null;
  if (kind === 'capability' && sx?.scenario !== cap) { title = sx?.scenario ?? cap; sub = fill(W.values.scenarioSub, { root: sx?.cap }); }
  else if (kind === 'capability') { title = c.name; sub = c.id; }
  else if (kind === 'operation') { title = fill(W.opTitle, { n: (c.operations ?? []).indexOf(item) + 1, name: key }); sub = item.slot ?? ''; }
  else if (key) { title = `${k.label} · ${key}`; sub = kind === 'model' ? fill(W.values.via, { id: item.via }) : kind === 'field' ? c.given.contract : kind === 'variant' ? c.then.contract : kind === 'slot' ? item.platform : kind === 'provider' ? item.name : ''; }
  else { sub = item?.contract ?? item?.id ?? ''; }
  const found = findingsOf(E, cap, D).filter((f) => f.kind === kind && f.key === key);
  const chips = [];
  if (sx) chips.push(scenarioChipOf(D, E, cap));
  if (item?._state) chips.push(`<span class="chip st-${item._state}">${icon(D.surface.states[item._state].glyph)}${esc(D.surface.states[item._state].word)}</span>`);
  for (const f of found) chips.push(btn(`finding:${f.rule.id}`, { fix: { rule: f.rule.id, key } }, `${icon(D.checks.severity[f.rule.severity].glyph)}<span>${esc(fill(f.rule.short, { n: (c.then?.named ?? []).length }))}</span><span class="pop" role="tooltip"><b>${esc(f.rule.title)}</b><span>${esc(f.rule.about)}</span><em>${esc(fill(W.repairWith, { word: f.rule.repair.word }))}</em></span>`, `chip sev-${f.rule.severity}`));
  const art = kind === 'capability' ? c.emblem : kind === 'provider' ? item?.emblem : null;
  const medal = art ? `<img class="medal-img" alt="" src="${esc(fill(D.look.art, art))}">` : icon(kind === 'model' ? D.models.providers.find((/** @type {any} */ q) => q.id === item?.selection)?.glyph ?? k.glyph : k.glyph);
  return `<header class="lens-head tone-${k.tone}"><span class="medal">${medal}</span><div class="lens-title"><h2>${esc(title)}</h2><p>${esc(sub)}</p></div><div class="chips">${chips.join('')}</div></header>`;
}

/**
 * The lens of the open part (or the circuit's own when nothing is open). o.reveal: the part's SEJ beside its spec (js/repairs.js revealOf), drawn
 * under its actions while no editor is open.
 * @param {any} S @param {any} D @param {{ reveal?: string }} [o]
 */
export function lensOf(S, D, o = {}) {
  const { kind, key } = partOf(S.sel ?? 'capability');
  const k = ['named', 'unmatched'].includes(kind ?? '') ? 'then' : /** @type {string} */ (kind);
  if (!D.kinds.kinds[k] || (D.kinds.kinds[k].many && !itemOf(S.E, S.cap, k, key, D))) return lensOf({ ...S, sel: null }, D);
  const tiles = tilesOf(S, D, k, D.kinds.kinds[k].many ? key : null).map(([id, v]) => tile(D, id, v));
  const acts = actionsOf(S, D, k, D.kinds.kinds[k].many ? key : null);
  // The UI/UX contract's lens leads with the page it composes; a part's lens shows the page below its tiles, its own view lit.
  const page = S.editor ? '' : xpLensPreviewOf(S, D, k, D.kinds.kinds[k].many ? key : null);
  const first = k === 'experience' ? page : '';
  return `<section class="lens" aria-label="${esc(D.surface.lens.aria)}">${headOf(S, D, k, D.kinds.kinds[k].many ? key : null)}${first}<div class="tiles">${tiles.join('')}</div>${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${S.editor ? '' : o.reveal ?? ''}${S.editor ? editorOf(S, D) : first ? '' : page}</section>`;
}

// -------------------------------------------------------------------- editors

/**
 * What a field that takes JSON is drawn with: the profile every JSON value is drawn in (kinds.json languages), so it is in colour as it's
 * typed (input's o.lang). SEJ is written in JSON. @param {any} D
 */
export const jsonIn = (D) => ({ lang: valuesOf(D.languages), L: D.languages });

/**
 * A text input the page and the scenes type into. One that takes code (o.lang: JSON, as a rule, drawn in the profiles o.L) shows it in
 * colour as it's typed, as the coding agent's one editor renderer draws it (agent/js/syntax.js editOf): o.rows lines, 5 for an area and 1
 * for a value, growing with its text.
 * @param {any} S @param {string} name @param {string} word @param {{ area?: boolean, mono?: boolean, hint?: string, lang?: string, L?: any, rows?: number }} [o]
 */
export const input = (S, name, word, o = {}) => `<label class="fld"><span>${esc(word)}</span>${o.lang ? editOf(o.L, o.lang, S.form[name] ?? '', `data-t="input:${esc(name)}" data-form="${esc(name)}" rows="${o.rows ?? (o.area ? 5 : 1)}" placeholder="${esc(o.hint ?? '')}"`) : o.area ? `<textarea data-t="input:${esc(name)}" data-form="${esc(name)}" rows="5" class="${o.mono ? 'mono' : ''}" placeholder="${esc(o.hint ?? '')}">${esc(S.form[name] ?? '')}</textarea>` : `<input data-t="input:${esc(name)}" data-form="${esc(name)}" value="${esc(S.form[name] ?? '')}" class="${o.mono ? 'mono' : ''}" placeholder="${esc(o.hint ?? '')}" autocomplete="off" spellcheck="false">`}</label>`;
/** A row of choices. @param {any} S @param {string} name @param {{ value: string, word: string, glyph?: string, off?: string }[]} opts */
export const choices = (S, name, opts) => `<div class="opts" role="radiogroup">${opts.map((o) => btn(`opt:${name}:${o.value}`, { opt: { name, value: o.value } }, `${o.glyph ? icon(o.glyph) : ''}<span>${esc(o.word)}</span>${o.off ? `<small>${esc(o.off)}</small>` : ''}`, `opt${S.form[name] === o.value ? ' on' : ''}`, !!o.off)).join('')}</div>`;
/** The editor's foot. @param {any} D @param {string} word @param {boolean} [off] @param {boolean} [danger] */
export const foot = (D, word, off = false, danger = false) => `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editor.cancel)}</span>`, 'act ghost')}${btn('ok', { commit: true }, `${icon(danger ? 'trash' : 'check')}<span>${esc(word)}</span>`, `act primary${danger ? ' danger' : ''}`, off)}</div>`;

/** The editor an action opened. @param {any} S @param {any} D */
export function editorOf(S, D) {
  const W = D.surface.editor, E = S.E, cap = S.cap, c = E.circuits[cap], K = D.kinds;
  const ed = S.editor;
  const xp = xpEditorOf(S, D);
  if (xp != null) return xp;
  const head = (/** @type {string} */ word, /** @type {string} */ g) => `<h3>${icon(g)}${esc(word)}</h3>`;
  const body = [];
  switch (ed.id) {
    case 'field': {
      body.push(head(ed.key ? fill(W.field.edit, { name: ed.key }) : W.field.add, K.kinds.field.glyph));
      if (!ed.key) body.push(input(S, 'name', W.field.name, { mono: true, hint: W.field.hint }));
      body.push(`<div class="fld"><span>${esc(W.field.type)}</span>${choices(S, 'type', Object.entries(K.types).map(([v, x]) => ({ value: v, word: v, glyph: /** @type {any} */ (x).glyph })))}</div>`);
      body.push(`<div class="fld"><span>${esc(W.field.required)}</span>${choices(S, 'required', [{ value: 'yes', word: W.yes }, { value: 'no', word: W.no }])}</div>`);
      body.push(foot(D, ed.key ? W.save : W.field.ok, !ed.key && !/^[a-z][A-Za-z0-9]*$/.test(S.form.name ?? '')));
      break;
    }
    case 'rename': {
      body.push(head(W.rename.title, K.kinds.event.glyph));
      body.push(input(S, 'id', W.rename.id, { mono: true }));
      body.push(foot(D, W.save, !/^[a-z][a-z0-9-]*$/.test(S.form.id ?? '')));
      break;
    }
    case 'step': {
      body.push(head(ed.after ? fill(W.step.after, { op: ed.after }) : W.step.add, K.kinds.operation.glyph));
      body.push(`<div class="fld"><span>${esc(W.step.kind)}</span>${choices(S, 'step', K.steps.map((/** @type {any} */ s) => ({ value: s.id, word: s.word, glyph: s.glyph })))}</div>`);
      const st = K.steps.find((/** @type {any} */ s) => s.id === S.form.step);
      if (st?.needs.includes('capability')) {
        body.push(input(S, 'find', W.step.find, { hint: W.step.findHint }));
        const q = String(S.form.find ?? '').toLowerCase();
        const found = Object.values(E.circuits).filter((/** @type {any} */ x) => x.id !== cap && live(x) && (!q || x.id.includes(q))).slice(0, D.look.pickers.capabilities);
        body.push(`<div class="picks">${found.map((/** @type {any} */ x) => btn(`pick:${x.id}`, { opt: { name: 'target', value: x.id } }, `${x.emblem ? `<img alt="" src="${esc(fill(D.look.art, x.emblem))}">` : icon(K.kinds.capability.glyph)}<b>${esc(x.id)}</b><small>${esc(fill(W.step.shape, { i: (x.given?.fields ?? []).length, o: (x.operations ?? []).length, t: (x.then?.variants ?? []).length }))}</small>`, `pick${S.form.target === x.id ? ' on' : ''}`)).join('')}</div>`);
      }
      if (st?.needs.includes('name')) body.push(input(S, 'name', W.step.name, { mono: true }));
      if (st?.needs.includes('role')) {
        body.push(input(S, 'role', W.step.role, { mono: true, hint: W.step.roleHint }));
        body.push(`<div class="fld"><span>${esc(W.model.pick)}</span>${modelPicks(S, D, st.via)}</div>`);
      }
      const ready = !!st && (!st.needs.includes('capability') || !!S.form.target) && (!st.needs.includes('name') || /^[a-z][a-z0-9-]*$/.test(S.form.name ?? '')) && (!st.needs.includes('role') || (/^[a-z][a-z0-9-]*$/.test(S.form.role ?? '') && !!S.form.model));
      body.push(foot(D, W.step.ok, !ready));
      break;
    }
    case 'swap-model': {
      const role = roleOfSel(S, D);
      body.push(head(fill(W.model.swap, { role: role.id }), K.kinds.model.glyph));
      body.push(`<div class="fld"><span>${esc(W.model.pick)}</span>${modelPicks(S, D, role.via)}</div>`);
      body.push(foot(D, W.model.ok, !S.form.model || S.form.model === role.selection));
      break;
    }
    case 'instructions': {
      const role = roleOfSel(S, D);
      body.push(head(fill(W.instructions.title, { role: role.id }), 'file'));
      body.push(input(S, 'instructions', W.instructions.text, { area: true }));
      body.push(input(S, 'schema', W.instructions.schema, { mono: true, hint: W.instructions.schemaHint }));
      body.push(foot(D, W.save, (S.form.instructions ?? '') === (role.instructions ?? '') && (S.form.schema || null) === (role.schema ?? null)));
      break;
    }
    case 'variant': {
      body.push(head(W.variant.add, K.kinds.variant.glyph));
      body.push(input(S, 'id', W.variant.id, { mono: true, hint: W.variant.hint }));
      body.push(`<div class="fld"><span>${esc(W.variant.cls)}</span>${choices(S, 'classification', [{ value: 'success', word: D.surface.lens.values.cls.success, glyph: K.outcomes.success }, { value: 'failure', word: D.surface.lens.values.cls.failure, glyph: K.outcomes.failure }])}</div>`);
      body.push(foot(D, W.variant.ok, !/^[A-Z][A-Z0-9_]*$/.test(S.form.id ?? '') || !S.form.classification));
      break;
    }
    case 'declare-named': {
      body.push(head(fill(W.declare.title, { n: (c.then.named ?? []).length }), K.kinds.variant.glyph));
      body.push(`<p class="ed-note">${esc(W.declare.note)}</p><div class="rows">`);
      for (const n of c.then.named ?? []) body.push(`<div class="row"><code>${esc(n)}</code>${choices(S, `cls-${n}`, [{ value: 'success', word: D.surface.lens.values.cls.success, glyph: K.outcomes.success }, { value: 'failure', word: D.surface.lens.values.cls.failure, glyph: K.outcomes.failure }])}</div>`);
      body.push('</div>');
      body.push(foot(D, fill(W.declare.ok, { n: (c.then.named ?? []).length })));
      break;
    }
    case 'classify': {
      body.push(head(fill(W.classify.title, { id: ed.key }), K.kinds.variant.glyph));
      body.push(`<div class="fld">${choices(S, 'classification', [{ value: 'success', word: D.surface.lens.values.cls.success, glyph: K.outcomes.success }, { value: 'failure', word: D.surface.lens.values.cls.failure, glyph: K.outcomes.failure }])}</div>`);
      body.push(foot(D, W.save));
      break;
    }
    case 'remove': {
      const k = K.kinds[ed.kind];
      const hits = impactOf(E, cap, ed.kind, ed.key, D);
      body.push(head(fill(W.remove.title, { kind: k.label.toLowerCase(), key: ed.key ?? '' }), 'trash'));
      body.push(`<p class="ed-note">${esc(hits.length ? W.remove.note : W.remove.clear)}</p>`);
      if (hits.length) body.push(`<ul class="impact">${hits.map((h) => `<li class="imp-${h.how === 'left' ? 'left' : h.how === 'goes' ? 'goes' : 'ref'}">${icon(K.kinds[h.kind]?.glyph ?? 'dots')}<b>${esc(K.kinds[h.kind]?.label ?? h.kind)}${h.key ? ` · ${esc(h.key)}` : ''}</b><span>${esc(W.remove.how[h.how] ?? h.how)}</span></li>`).join('')}</ul>`);
      body.push(foot(D, W.remove.ok, false, true));
      break;
    }
    case 'words': {
      body.push(head(W.words.title, 'pencil'));
      body.push(`<p class="ed-note">${esc(W.words.note)}</p>`);
      for (const k of ['promise', 'intent', 'outcome']) body.push(input(S, k, W.words[k], { area: true, hint: W.words.hints[k] }));
      body.push(foot(D, W.save, ['intent', 'outcome', 'promise'].every((k) => (S.form[k] ?? '') === (c.words?.[k] ?? '')) || /database-defined message|configured message|â€/.test(`${S.form.promise}${S.form.intent}${S.form.outcome}`)));
      break;
    }
    case 'domain': {
      body.push(head(W.domain.title, 'catalog'));
      if (!D.review) { body.push(`<p class="ed-note" role="status">${esc(W.reviewUnread)}</p>`, foot(D, W.domain.ok, true)); break; }
      body.push(`<p class="ed-note">${esc(fill(W.domain.note, { n: D.review.classification.unplaced, of: D.review.classification.product }))}</p>`);
      const size = (/** @type {string} */ id) => D.review.classification.domains.find((/** @type {any} */ d) => d.id === id)?.size;
      body.push(`<div class="opts domains" role="radiogroup">${D.review.checks.domains.map((/** @type {any} */ d) => btn(`opt:domain:${d.id}`, { opt: { name: 'domain', value: d.id } }, `<span>${esc(d.label)}</span><small>${esc([d.id === c.identity?.proposed ? W.domain.proposed : '', size(d.id) != null ? fill(W.domain.size, { n: size(d.id) }) : ''].filter(Boolean).join(' · '))}</small>`, `opt${S.form.domain === d.id ? ' on' : ''}`)).join('')}</div>`);
      body.push(foot(D, W.domain.ok, !S.form.domain || S.form.domain === c.identity?.domain));
      break;
    }
    case 'reconcile': {
      body.push(head(fill(W.reconcile.title, { id: cap }), 'layers'));
      body.push(`<p class="ed-note">${esc(fill(W.reconcile.note, { family: c.identity?.family ?? cap, n: (c.identity?.siblings ?? []).length + 1, callers: (c.identity?.callers ?? []).length }))}</p>`);
      body.push(`<div class="fld">${choices(S, 'disposition', Object.entries(D.surface.versions.dispositions).map(([v, x]) => ({ value: v, word: fill(/** @type {any} */ (x).word, { family: c.identity?.family ?? cap }), glyph: /** @type {any} */ (x).glyph })))}</div>`);
      if (S.form.disposition) body.push(`<p class="ed-note">${icon('info')}${esc(fill(D.surface.versions.dispositions[S.form.disposition].about, { family: c.identity?.family ?? cap, n: (c.identity?.callers ?? []).length }))}</p>`);
      body.push(foot(D, W.reconcile.ok, !S.form.disposition || S.form.disposition === c.identity?.disposition));
      break;
    }
    case 'provider-role': {
      body.push(head(fill(W.providerRole.title, { id: ed.key }), K.kinds.provider.glyph));
      body.push(`<p class="ed-note">${esc(W.providerRole.note)}</p>`);
      body.push(`<div class="fld">${choices(S, 'role', Object.entries(D.surface.lens.values.roles).map(([v, w]) => ({ value: v, word: /** @type {string} */ (w), glyph: v === 'capability' ? K.kinds.capability.glyph : v === 'fixture' ? 'flask' : 'layers' })))}</div>`);
      body.push(foot(D, W.save, !S.form.role || S.form.role === itemOf(E, cap, 'provider', ed.key, D)?.role));
      break;
    }
    case 'provider-identity': {
      const sub = D.review?.providers[ed.key];
      body.push(head(fill(W.providerIdentity.title, { id: ed.key }), K.kinds.provider.glyph));
      body.push(`<p class="ed-note">${esc(sub ? fill(W.providerIdentity.note, { n: sub.refusals.length, code: sub.refusals[0]?.code ?? '' }) : W.providerIdentity.plain)}</p>`);
      body.push(`<div class="fld">${choices(S, 'resolve', [...(sub?.similar ?? []).map((/** @type {string} */ id) => ({ value: id, word: fill(W.providerIdentity.bind, { id }), glyph: 'connect' })), { value: 'declare', word: W.providerIdentity.declare, glyph: 'plus' }])}</div>`);
      body.push(foot(D, W.providerIdentity.ok, !S.form.resolve));
      break;
    }
    case 'outcome-word': {
      body.push(head(fill(W.outcomeWord.title, { id: ed.key }), K.kinds.variant.glyph));
      body.push(`<p class="ed-note"${D.review ? '' : ' role="status"'}>${esc(D.review ? fill(W.outcomeWord.note, D.review.vocabulary) : W.reviewUnread)}</p>`);
      body.push(input(S, 'id', W.variant.id, { mono: true, hint: W.variant.hint }));
      const terms = (D.review?.vocabulary.sets ?? []).flatMap((/** @type {any} */ s) => s.terms).filter((/** @type {any} */ x) => x.uses > 1).sort((/** @type {any} */ a, /** @type {any} */ b) => b.uses - a.uses).slice(0, D.look.pickers.terms);
      body.push(`<div class="picks terms">${terms.map((/** @type {any} */ x) => btn(`term:${x.term}`, { opt: { name: 'id', value: x.term } }, `<b>${esc(x.term)}</b><small>${esc(fill(D.surface.lens.values.uses, { n: x.uses }))}</small>`, `pick term${S.form.id === x.term ? ' on' : ''}`)).join('')}</div>`);
      body.push(`<div class="fld"><span>${esc(W.variant.cls)}</span>${choices(S, 'classification', [{ value: 'success', word: D.surface.lens.values.cls.success, glyph: K.outcomes.success }, { value: 'failure', word: D.surface.lens.values.cls.failure, glyph: K.outcomes.failure }])}</div>`);
      const v = itemOf(E, cap, 'variant', ed.key, D);
      body.push(foot(D, W.save, !/^[A-Z][A-Z0-9_]*$/.test(S.form.id ?? '') || (S.form.id === v?.id && S.form.classification === v?.classification) || (S.form.classification === 'success' && /^(NO|NOT)_/.test(S.form.id ?? ''))));
      break;
    }
    case 'new': {
      body.push(head(W.create.title, K.kinds.capability.glyph));
      body.push(`<p class="ed-note">${esc(W.create.note)}</p>`);
      body.push(input(S, 'id', W.create.id, { mono: true, hint: W.create.hint }));
      body.push(foot(D, W.create.ok, !/^[a-z][a-z0-9-]*$/.test(S.form.id ?? '') || !!E.circuits[S.form.id]));
      break;
    }
    default:
      body.push(`<p>${esc(ed.id)}</p>`);
  }
  return `<div class="editor" data-editor="${esc(ed.id)}">${body.join('')}</div>`;
}

/** The role the open part is, or takes part in. @param {any} S @param {any} D */
export function roleOfSel(S, D) {
  const { kind, key } = partOf(S.sel);
  if (kind === 'model') return itemOf(S.E, S.cap, 'model', key, D);
  return roleAt(S.E, S.cap, key ?? '') ?? roleOf(S.E, S.cap, key ?? '');
}

/** The model providers as tiles, each one a role can be answered by, the rest with the reason they cannot. @param {any} S @param {any} D @param {string} via */
function modelPicks(S, D, via) {
  const W = D.surface.editor.model;
  return `<div class="picks models">${D.models.providers.map((/** @type {any} */ m) => {
    const off = m.via !== via ? fill(W.off, { via: m.via }) : '';
    return btn(`use:${m.id}`, { opt: { name: 'model', value: m.id } }, `<span class="mtile tone-${m.tone}">${icon(m.glyph)}</span><b>${esc(m.name)}</b><small>${esc(m.model ?? W.declared)} · ${esc(m.dialect)}</small>${off ? `<em>${esc(off)}</em>` : ''}`, `pick model-pick${S.form.model === m.id ? ' on' : ''}`, !!off);
  }).join('')}</div>`;
}

// --------------------------------------------------------------------- panels

/** Clean up: every finding on the circuit, worst first, each with its repair. @param {any} S @param {any} D */
export function cleanupOf(S, D) {
  const W = D.surface.panels.cleanup, c = S.E.circuits[S.cap], K = D.kinds.kinds;
  const order = Object.keys(D.checks.severity);
  const found = findingsOf(S.E, S.cap, D).sort((a, b) => order.indexOf(a.rule.severity) - order.indexOf(b.rule.severity));
  const direct = found.filter((f) => f.rule.repair.edit);
  const rows = found.map((f) => `<li class="find sev-${f.rule.severity}">${btn(`find:${f.t}`, { sel: f.t }, `${icon(D.checks.severity[f.rule.severity].glyph)}<span><b>${esc(f.rule.title)}</b><small>${esc(K[f.kind].label)}${f.key ? ` · ${esc(f.key)}` : ''}</small></span>`, 'find-at')}<p>${esc(f.rule.about)}</p>${btn(`fix:${f.rule.id}:${f.key ?? ''}`, { fix: { rule: f.rule.id, key: f.key } }, `${icon('wand')}<span>${esc(f.rule.repair.word)}</span>`, 'act')}</li>`);
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-amber"><span class="medal">${icon('wand')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(fill(found.length ? W.sub : W.none, { n: found.length, id: c.id }))}</p></div><div class="chips">${direct.length ? btn('fix:all', { fix: 'all' }, `${icon('wand')}<span>${esc(fill(W.all, { n: direct.length }))}</span>`, 'act primary') : ''}</div></header>${found.length ? `<ul class="finds">${rows.join('')}</ul>` : `<p class="empty">${icon('check-circle')}${esc(W.clean)}</p>`}</section>`;
}

/** The change set: every staged change, by capability, and what must hold before it is submitted. @param {any} S @param {any} D */
export function changesOf(S, D) {
  const W = D.surface.panels.changes, K = D.kinds.kinds;
  const caps = [...new Set(S.changes.map((/** @type {any} */ ch) => ch.cap))];
  const blocking = caps.flatMap((cap) => findingsOf(S.E, cap, D).filter((f) => f.rule.severity === 'danger'));
  const ran = S.run?.result;
  const runOk = !!ran && ran.outcome.classification === 'success' && caps.includes(ran.cap);
  /** @param {any} v @returns {string} */
  const short = (v) => v == null ? '—' : Array.isArray(v) ? (v.length ? v.map((x) => (x && typeof x === 'object' ? x.title ?? short(x) : String(x))).join(', ') : '—') : typeof v === 'object' ? (v.id ?? v.name ?? v.contract ?? Object.entries(v).filter(([k, x]) => !k.startsWith('_') && (x === null || typeof x !== 'object' || Array.isArray(x))).slice(0, 4).map(([k, x]) => `${k} ${Array.isArray(x) ? x.length : x}`).join(', ')) : String(v);
  // A change to a part the estate keeps outside any capability (the MCP catalogue's) opens it in its own view.
  const go = (/** @type {any} */ ch, /** @type {string} */ cap) => (ch.kind === 'capability' ? { open: cap } : outside(K[ch.kind]) && !K[ch.kind].scope ? { mcp: targetOf(ch.kind, ch.key) } : { open: cap, sel: targetOf(ch.kind, ch.key) });
  // A capability's changes go to the surface each part lives on: its declaration to the estate, its UI/UX contract to the API's catalogue.
  const surfaceOf = (/** @type {any} */ ch) => K[ch.kind]?.surface ?? 'estate';
  // Before it is sent, a change the estate's change set has no field for says it stays here; after, each says what the estate answered it.
  const A = S.submitted, answered = (/** @type {any} */ ch) => A?.changes.find((/** @type {any} */ x) => x.id === ch.id);
  const said = (/** @type {any} */ ch) => { const a = answered(ch); if (a) return `<small class="cs-said ${a.disposition === 'COMMITTED' ? 'ok' : 'no'}">${icon(a.disposition === 'COMMITTED' ? 'check-circle' : 'alert')}${esc(a.disposition === 'COMMITTED' ? W.committed : W.codes[a.code] ?? a.code ?? a.disposition ?? '')}</small>`; return surfaceOf(ch) === 'estate' && !fieldOf(ch) ? `<small class="cs-said kept">${icon('info')}${esc(W.noField)}</small>` : ''; };
  const row = (/** @type {any} */ ch, /** @type {string} */ cap) => `<li class="cs-row v-${ch.verb}">${btn(`change:${ch.id}`, go(ch, cap), `${icon(D.surface.verbs[ch.verb].glyph)}<b>${esc(D.surface.verbs[ch.verb].word)} ${esc(K[ch.kind]?.label.toLowerCase() ?? ch.kind)}${ch.key ? ` · ${esc(ch.key)}` : ''}${ch.field ? ` · ${esc(ch.field)}` : ''}</b>`, 'cs-at')}<span class="cs-diff"><s>${esc(named(cut(short(ch.before), 160, 11)))}</s>${icon('arrow-right')}<ins>${esc(named(cut(short(ch.after), 160, 11)))}</ins></span>${said(ch)}</li>`;
  const groups = caps.map((cap) => {
    const mine = S.changes.filter((/** @type {any} */ ch) => ch.cap === cap);
    const on = [...new Set(mine.map(surfaceOf))];
    const rows = (/** @type {string} */ sf) => mine.filter((/** @type {any} */ ch) => surfaceOf(ch) === sf).map((/** @type {any} */ ch) => row(ch, cap)).join('');
    const body = on.length === 1 && on[0] === 'estate' ? `<ul>${rows('estate')}</ul>` : ['estate', 'api'].filter((sf) => on.includes(sf)).map((sf) => `<div class="cs-surface cs-on-${sf}"><h5 data-t="cs-surface:${sf}">${icon(D.experience.surfaces[sf].glyph)}<span>${esc(D.surface.xp.surfaces[sf].word)}</span><small>${esc(fill(W.count, { n: mine.filter((/** @type {any} */ ch) => surfaceOf(ch) === sf).length }))}</small></h5><p class="cs-how">${esc(D.surface.xp.surfaces[sf].how)}</p><ul>${rows(sf)}</ul></div>`).join('');
    return `<li class="cs-cap"><h4>${icon(K.capability.glyph)}${esc(cap)}</h4>${body}</li>`;
  });
  const checks = [
    { ok: blocking.length === 0, word: blocking.length ? fill(W.blocking, { n: blocking.length }) : W.noBlocking },
    { ok: runOk, word: runOk ? fill(W.ran, { id: ran.outcome.id }) : W.notRan },
  ];
  const cleared = clearedOf(S, D);
  const keep = cleared.length ? `<li class="cs-cap cs-keep"><h4>${icon('verified')}${esc(fill(W.cleared, { n: cleared.length, day: D.review?.review.read.day ?? '' }))}</h4><ul>${cleared.map((x) => `<li class="cs-row keep">${btn(`cleared:${x.rule.id}:${x.cap}`, { open: x.cap, sel: x.t === 'capability' ? null : x.t }, `${icon('check-circle')}<b>${esc(x.rule.title)}</b><small>${esc(x.cap)}</small>`, 'cs-at')}<span class="keep-on"><em>${esc(W.keep)}</em>${['warn', 'block'].map((on) => btn(`keep:${x.rule.id}:${on}`, { keep: { rule: x.rule.id, on } }, `${icon(on === 'block' ? 'alert' : 'finding')}<span>${esc(W.keepOn[on])}</span>`, `opt${S.keep[x.rule.id] === on ? ' on' : ''}`)).join('')}</span></li>`).join('')}</ul></li>` : '';
  for (const x of cleared) checks.push({ ok: true, word: fill(W.clears, { title: x.rule.short, id: x.cap }) });
  const unsent = S.changes.filter((/** @type {any} */ ch) => surfaceOf(ch) === 'estate' && !fieldOf(ch)).length;
  if (unsent) checks.push({ ok: false, word: fill(W.sending, { n: S.changes.filter((/** @type {any} */ ch) => fieldOf(ch)).length, k: unsent }) });
  // What the estate answered the last submission: its status, every code that held it, and the rule kept from coming back.
  const answer = A ? `<li class="cs-cap cs-answer st-${esc(String(A.status ?? 'none').toLowerCase())}"><h4>${icon(A.status === 'SUBMITTED' ? 'verified' : 'alert')}${esc(A.status ? fill(W.answer[A.status], { id: A.id, c: A.committed.length, n: A.n, run: String(A.run ?? '').slice(0, 8), code: A.code ?? '' }) : fill(W.answer.none, { code: A.code ?? '' }))}</h4><ul>${[...A.holds, ...(A.status ? [] : A.code ? [A.code] : [])].map((/** @type {string} */ code) => `<li class="cs-row hold">${icon('alert')}<b>${esc(W.codes[code] ?? code)}</b><small>${esc(code)}${code === 'ONTOLOGY_CHANGE_SET_CHECKS_OPEN' && A.openChecks.length ? ` · ${esc(A.openChecks.join(', '))}` : ''}</small></li>`).join('')}${A.recurrence && !A.recurrence.registered && A.recurrence.rule ? `<li class="cs-row hold">${icon('info')}<b>${esc(fill(W.recurrence, { code: A.recurrence.code ?? '' }))}</b><small>${esc(W.codes[A.recurrence.code] ?? '')}</small></li>` : ''}</ul></li>` : '';
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-blue"><span class="medal">${icon('proposal')}</span><div class="lens-title"><h2>${esc(fill(W.title2, { id: String(S.serial).padStart(4, '0') }))}</h2><p>${esc(S.changes.length ? fill(W.sub, { n: S.changes.length, caps: caps.length }) : W.empty)}</p></div><div class="chips">${btn('changes:submit', { submit: true }, `${icon('publish')}<span>${esc(W.submit)}</span>`, 'act primary', !S.changes.length || blocking.length > 0)}</div></header><div class="cs"><ul class="cs-list">${answer}${groups.join('')}${keep}</ul><ul class="cs-checks">${checks.map((k) => `<li class="${k.ok ? 'ok' : 'no'}">${icon(k.ok ? 'check-circle' : 'alert')}<span>${esc(k.word)}</span></li>`).join('')}${S.changes.some((/** @type {any} */ ch) => surfaceOf(ch) === 'api') ? '' : `<li class="note">${icon('info')}<span>${esc(W.how)}</span></li>`}</ul></div></section>`;
}

/**
 * Run it: the input, then each step as the run went, then its fixtures (o.fixtures: js/repairs.js fixturesHtmlOf).
 * @param {any} S @param {any} D @param {{ fixtures?: string }} [o]
 */
export function runPanelOf(S, D, o = {}) {
  const W = D.surface.panels.run, c = S.E.circuits[S.cap], K = D.kinds;
  const fields = (c.given?.fields ?? []).filter(live);
  const missing = fields.filter((/** @type {any} */ f) => f.required && !String(S.form[`in-${f.name}`] ?? '').trim());
  const r = S.run?.result?.cap === S.cap ? S.run.result : null;
  // An input's type no read carried (null: the live details read publishes none) is said as not read yet.
  const ins = fields.map((/** @type {any} */ f) => input(S, `in-${f.name}`, `${f.name}${f.required ? ' *' : ''} · ${f.type ?? W.typeUnread}`, K.types[f.type]?.control === 'json' ? { ...jsonIn(D), rows: 3 } : { mono: true })).join('') || `<p class="ed-note">${esc(W.noInput)}</p>`;
  // A capability with a composed UI/UX contract is run through its own microfrontend: its form takes the input, its card and outcome views show the run.
  if (composed(c.experience)) return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-green"><span class="medal">${icon('play')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(S.changes.length ? fill(W.trial, { n: S.changes.length }) : W.asIs)} · ${esc(W.through)}</p></div></header>${previewOf(S, D, S.cap, { mode: 'run' })}<p class="ed-note">${icon('info')}${esc(W.simulated)}</p>${o.fixtures ?? ''}</section>`;
  const strip = r ? `<ol class="strip">${r.steps.map((/** @type {any} */ s, /** @type {number} */ i) => `<li class="rs-${s.result}">${btn(`ran:${s.op}`, { sel: `operation:${s.op}` }, `<i>${i + 1}</i><b>${esc(s.op)}</b><small>${esc(s.result === 'fail' ? s.code ?? '' : s.ms != null ? fill(D.surface.lens.values.ms, { s: (s.ms / 1000).toFixed(1) }) : s.result === 'skip' ? D.surface.lens.values.ran.skip : '')}</small>`, 'rs')}</li>`).join('')}<li class="rs-end ${r.outcome.classification}">${icon(r.outcome.classification === 'success' ? K.outcomes.success : r.outcome.classification === 'failure' ? K.outcomes.failure : K.outcomes.unmatched)}<b>${esc(r.outcome.id)}</b></li></ol>` : '';
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-green"><span class="medal">${icon('play')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(S.changes.length ? fill(W.trial, { n: S.changes.length }) : W.asIs)}</p></div><div class="chips">${btn('run:go', { run: true }, `${icon('play')}<span>${esc(r ? W.again : W.go)}</span>`, 'act primary', missing.length > 0)}</div></header><div class="run-body"><div class="ins">${ins}<p class="ed-note">${icon('info')}${esc(W.simulated)}</p></div>${strip}${o.fixtures ?? ''}</div></section>`;
}

/** The catalogue: every circuit the design holds, to open one. @param {any} S @param {any} D */
export function catalogueOf(S, D) {
  const W = D.surface.panels.catalogue;
  const all = Object.values(S.E.circuits).filter(live);
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-blue"><span class="medal">${icon('catalog')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(fill(W.sub, { n: all.length }))}</p></div><div class="chips">${btn('top:new', { act: 'new' }, `${icon('plus')}<span>${esc(D.surface.top.new)}</span>`, 'act')}</div></header><div class="picks cat">${all.map((/** @type {any} */ x) => btn(`cat:${x.id}`, { open: x.id }, `${x.emblem ? `<img alt="" src="${esc(fill(D.look.art, x.emblem))}">` : icon(D.kinds.kinds.capability.glyph)}<b>${esc(x.id)}</b><small>${esc(fill(D.surface.editor.step.shape, { i: (x.given?.fields ?? []).length, o: (x.operations ?? []).length, t: (x.then?.variants ?? []).length }))}</small>`, 'pick')).join('')}</div></section>`;
}

export { itemsOf };
