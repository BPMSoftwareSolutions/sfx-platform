// @ts-check
/**
 * The lens beneath the circuit: the open part's head, its few big tiles (each a link one level deeper, its full value in a popup on hover or
 * focus), its actions, and the editor an action opens. And the three panels a circuit offers: clean up, the change set and the run. Which
 * tiles and actions a kind shows, and every word and glyph, are data (kinds.json, surface.json); a tile's value is read from the staged
 * estate. Returns markup strings.
 */
import { engineOf } from './engine.js';
import { estateFindingsOf, findingsOf, impactOf, itemOf, itemsOf, kernelsHeld, modelsOf, outside, pointersIn, roleAt, roleOf, targetOf, toAuthorOf } from './model.js';
import { J } from '../../sej/js/data.js';
import { kernelOfProvider, kernelPicHtml, KERNELS } from '../../sej/js/kernels.js';
import { composed, named, previewOf, xpEditorOf, xpLensPreviewOf, xpTilesOf } from './experience.js';
import { fixtureButton } from '../../sej/js/inspect.js';
import { cut, drawCircuit } from './draw.js';
import { fill, graphOf, live, scenarioOf } from '../../sej/js/model.js';
import { layoutCircuit, shortPort } from './layout.js';
import { esc } from '../../sej/js/draw.js';
import { whole } from '../../experience-document.js';
import { rawEditorOf } from './raw.js';
import { sejEditorOf } from './sejed.js';
import { capabilityNeedsOf, providerNeedsOf } from './needs.js';
import { bindingText, expectedOf, profileOf, providerRequestOf, requestOf, retainedOf, schemaOf } from './declaration.js';
import { returnOf, selectsOf } from '../../sej/js/declaration.js';
import { clearedOf, reviewFinding } from './ontology.js';
import { fieldOf } from './submission.js';
import { codeOf, editOf, inlineOf, paintOf, valuesOf } from '../../agent/js/syntax.js';
import { fixtureHtmlOf, linkedRevealHtmlOf } from '../../sej/js/sej-strip.js';
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { documentOf, featureOfGherkin, formatGherkin, gherkinOf, structureOfGherkin, telemetryOf } from '../../sej/js/feature.js';
import { sourceOfWritten } from './app.js';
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

/** A popup's text: JSON (an expression, a configuration) in colour as the app's one editor renderer draws it, anything else as its words. @param {any} D @param {string} text */
function popOf(D, text) {
  const t = String(text ?? '');
  if (/^\s*[{[]/.test(t)) { try { return paintOf(D.languages, 'json', JSON.stringify(JSON.parse(t), null, 2)); } catch { /* words */ } }
  return esc(t);
}

/** One tile. @param {any} D @param {string} id @param {{ value: string, sub?: string, tone?: string, go?: any, pop?: string, glyph?: string }} v */
function tile(D, id, v) {
  const w = D.surface.lens.tiles[id];
  const inner = `${icon(v.glyph ?? w.glyph, `tone-${v.tone ?? 'plain'}`)}<span class="tile-l">${esc(w.word)}</span><b class="tile-v">${esc(cut(v.value, 220, 13))}</b>${v.sub ? `<small class="tile-s">${esc(cut(v.sub, 220, 10))}</small>` : ''}<span class="pop" role="tooltip"><b>${esc(w.word)}</b><span>${popOf(D, v.pop ?? v.value)}</span>${w.about ? `<em>${esc(w.about)}</em>` : ''}</span>`;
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
      { const r = retainedOf(D, cap), A = D.authoring.retained; const d = c._state === 'added' ? null : expectedOf(r); t.push(['cap-declaration', { value: c._state === 'added' ? W.composedHere : A[r?.form ?? 'rows'].word, sub: d ? `${d.slice(0, 19)}…` : c._state === 'added' ? W.wholeHere : A.rows.word, glyph: c._state === 'added' ? 'layers' : A[r?.form ?? 'rows'].glyph, tone: c._state === 'added' || r?.form !== 'rows' ? 'plain' : 'info', pop: c._state === 'added' ? W.composedAbout : A[r?.form ?? 'rows'].about, go: { act: 'declaration' } }]); }
      if (c._state === 'added' || (c.inquiries ?? []).length) t.push(['cap-inquiries', { value: fill(W.inquiries, { n: (c.inquiries ?? []).length }), sub: c.mcp == null ? W.mcpUndecided : c.mcp ? W.mcpYes : W.mcpNo, tone: (c.inquiries ?? []).length === 3 && c.mcp != null ? 'ok' : 'danger', pop: (c.inquiries ?? []).join('\n') || W.noInquiries, go: { act: 'words' } }]);
      t.push(['cap-experience', { value: c.experience && live(c.experience) ? c.experience.id : W.none, sub: c.experience ? W.source[c.experience.source] : undefined, go: { sel: 'experience' } }]);
      if (c.identity?.product) { const dm = domainOf(D, c.identity.domain), pr = domainOf(D, c.identity.proposed); t.push(['cap-domain', { value: dm?.label ?? (pr ? pr.label : D.review ? W.unplaced : W.reviewUnread), sub: dm ? W.placed : pr ? W.proposed : D.review ? W.noProposal : undefined, tone: dm ? 'ok' : found.some((f) => f.rule.level === 'identity' && f.rule.repair.editor === 'domain') ? 'info' : 'plain', go: { act: 'domain' } }]); }
      const sibs = c.identity?.siblings ?? [];
      t.push(['cap-versions', { value: String(sibs.length + 1), sub: c.identity?.disposition ? W.dispositions[c.identity.disposition] : c.identity?.family ?? cap, tone: found.some((f) => f.rule.id === 'version-suffix') ? 'info' : 'plain', pop: [c.identity?.family, ...sibs].join('\n'), go: { go: 'versions' } }]);
      t.push(['cap-callers', { value: String((c.identity?.callers ?? []).length), sub: (c.identity?.callers ?? []).slice(0, 3).join(', ') || W.noCallers, pop: (c.identity?.callers ?? []).join('\n') || W.noCallers, go: { go: 'around' } }]);
      break;
    }
    case 'scenario': {
      const R = E.circuits[c.scenarioOf], B = R?.bundle ?? {}, sc = (B.scenarios ?? []).find((/** @type {any} */ x) => x.scenarioId === cap), on = (B.transitions ?? []).filter((/** @type {any} */ x) => x.to?.scenarioId === cap && x.selectsVariant);
      t.push(['sc-of', { value: c.scenarioOf, sub: R?.words?.intent, go: { open: c.scenarioOf } }]);
      t.push(['cap-ops', { value: String(ops.length), sub: fill(W.shape, { p: (c.providers ?? []).filter(live).length, s: (c.slots ?? []).filter(live).length, i: (c.given?.fields ?? []).filter(live).length, o: (c.then?.variants ?? []).filter(live).length }) }]);
      t.push(['sc-contracts', { value: sc?.input?.contract?.contractId ?? W.none, sub: sc?.outcome?.contract?.contractId, pop: [sc?.input?.contract?.contractId, sc?.outcome?.contract?.contractId].filter(Boolean).join('\n') }]);
      t.push(['sc-continues', { value: on.map((/** @type {any} */ x) => x.selectsVariant).join(', ') || W.noContinues, sub: on[0]?.edgeGroupId, tone: on.length ? 'plain' : 'warn', go: on[0] ? { open: c.scenarioOf, sel: `variant:${on[0].selectsVariant}` } : undefined }]);
      t.push(['sc-declared', { value: fill(W.scenarioDeclared, { root: c.scenarioOf }), sub: W.scenarioMember, go: { open: c.scenarioOf } }]);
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
      { const sc = schemaOf(item, D); const facts = Object.entries(sc).filter(([k]) => k !== 'type' && k !== 'description'); t.push(['field-schema', { value: item.schema ? (facts.length ? facts.map(([k, v]) => `${k} ${Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? Object.keys(v).join(', ') : v}`).join(' · ') : W.typeOnly) : W.asDeclared, sub: item.schema?.description, tone: findingsOf(E, cap, D).some((f) => f.kind === 'field' && f.key === key && f.rule.profile) ? 'danger' : 'plain', pop: item.schema ? JSON.stringify(sc, null, 1) : W.asDeclaredAbout, go: { act: 'edit-field' } }]); }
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
      if (role) { const m = modelsOf(S.E, D).find((/** @type {any} */ q) => q.id === role.selection); t.push(['op-model', { value: m ? m.model ?? m.name : role.selection, sub: `${m && m.model ? `${m.name} · ` : ''}${role.id}`, glyph: m?.glyph, tone: findingsOf(E, cap, D).some((f) => f.kind === 'model' && f.key === role.id) ? 'danger' : 'violet', go: { sel: `model:${role.id}` } }]); }
      t.push(['op-binding', { value: fill(W.binding, { language: item.language ?? 'plain' }), sub: item.digest ? `${item.digest.slice(0, 19)}…` : W.drafted, pop: bindingText(E, D, cap, item) ?? '' }]);
      if (item.compose) t.push(['op-composes', { value: item.compose.target, sub: Object.keys(item.compose.fields ?? {}).join(', ') || W.none, pop: Object.entries(item.compose.fields ?? {}).map(([k, v]) => `${k} ← ${'input' in /** @type {any} */ (v) ? (/** @type {any} */ (v).input || W.wholeInput) : 'value' in /** @type {any} */ (v) ? JSON.stringify(/** @type {any} */ (v).value) : /** @type {any} */ (v).role}`).join('\n'), tone: findingsOf(E, cap, D).some((f) => f.kind === 'operation' && f.key === key && f.rule.profile === 'requests-composed') ? 'danger' : 'plain', go: { act: 'compose-request' }, glyph: 'connect' }]);
      else if (item.request || (item.kind === 'invocation' && item._state === 'added')) { const by = itemOf(E, cap, 'operation', item.request ?? '', D); t.push(['op-request', { value: by && live(by) ? by.name : W.noRequest, sub: by && live(by) ? by.compose?.target : undefined, tone: by && live(by) ? 'plain' : 'danger', go: by && live(by) ? { sel: `operation:${by.name}` } : { act: 'compose-request' } }]); }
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
      // The kernel that runs it (sej/js/kernels.js): the one its profile names (a port of its declaring an entry in that kernel's language), else
      // the run's own, which invokes it through the generic capability invocation.
      { const KS = kernelsHeld(E, D), pf = KS.profiles?.[key], kn = pf && KS.kernels.find((/** @type {any} */ k) => k.id === pf.kernel);
        if (kn) {
          t.push(['prov-profile', { value: kn.word, sub: Object.entries(pf.entry ?? {}).map(([a, b]) => `${a} ${b}`).join(' · '), glyph: kn.glyph, tone: kn.tone, pop: JSON.stringify({ kernel: pf.kernel, entry: pf.entry, host: pf.host }, null, 1), go: { sel: `kernel:${kn.id}` } }]);
          if (pf.digest) t.push(['prov-code', { value: `${pf.digest.slice(0, 19)}…`, sub: pf.runtime, pop: JSON.stringify({ file: pf.file, digest: pf.digest, example: pf.example, given: pf.given, answer: pf.answer }, null, 1) }]);
        } else {
          // No profile of its own: the run's kernel runs it, through the generic capability invocation.
          const run = live(item) ? kernelOfProvider(KS, key) : null, rk = run && KS.kernels.find((/** @type {any} */ k) => k.id === run.kernel);
          if (rk) t.push(['prov-kernel', { value: rk.word, sub: rk.runtime, glyph: rk.glyph, tone: rk.tone, pop: JSON.stringify({ kernel: run.kernel, through: run.through }, null, 1), go: { sel: `kernel:${rk.id}` } }]);
        } }
      if (E.circuits[key]) t.push(['prov-circuit', { value: E.circuits[key].name, sub: W.openCircuit, go: { open: key }, tone: 'violet' }]);
      break;
    }
    case 'kernel': {
      // A kernel of this circuit: its runtime, the providers it runs (those its profile names and, for the run's own kernel, every provider with
      // no profile, which it invokes through the generic capability invocation) and what it ran on the last run.
      const users = (c.providers ?? []).filter(live).filter((/** @type {any} */ p) => kernelOfProvider(kernelsHeld(E, D), p.id)?.kernel === key);
      t.push(['kernel-runtime', { value: item.runtime, sub: item.word, glyph: item.glyph, tone: item.tone }]);
      { const lang = D.kernel?.languages?.[item.language]; if (lang) t.push(['kernel-schema', { value: lang.entry.join(', '), sub: item.language, pop: JSON.stringify(lang, null, 1) }]); }
      t.push(['kernel-providers', { value: String(users.length), sub: users.map((/** @type {any} */ p) => p.id).join(', ') || W.none, go: users[0] ? { sel: `provider:${users[0].id}` } : undefined }]);
      const ran = (S.last?.[cap]?.steps ?? []).filter((/** @type {any} */ x) => x.result !== 'skip').map((/** @type {any} */ x) => ({ x, op: ops.find((o) => o.name === x.op) })).filter((/** @type {any} */ r) => r.op && users.some((/** @type {any} */ p) => p.id === r.op.provider || p.id === r.op.calls));
      if (ran.length) t.push(['kernel-resolved', { value: String(ran.length), sub: ran.map((/** @type {any} */ r) => `${r.op.name} → ${r.op.calls ?? r.op.provider}`).join(' · '), tone: ran.every((/** @type {any} */ r) => r.x.result === 'ok') ? 'ok' : 'warn', pop: JSON.stringify(ran.map((/** @type {any} */ r) => ({ step: r.op.name, provider: r.op.calls ?? r.op.provider, through: kernelOfProvider(KERNELS, r.op.calls ?? r.op.provider)?.through, result: r.x.result })), null, 1), go: { sel: `operation:${ran[0].op.name}` } }]);
      break;
    }
    case 'model': {
      const m = modelsOf(S.E, D).find((/** @type {any} */ q) => q.id === item.selection);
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
      if (c._state === 'added' || (item?.members ?? []).length) t.push(['then-members', { value: String((item?.members ?? []).filter(live).length), sub: (item?.members ?? []).filter(live).map((/** @type {any} */ m) => m.name).join(', ') || W.carriesNothing, tone: findingsOf(E, cap, D).some((f) => f.kind === 'then' && f.rule.profile === 'page-carried') ? 'danger' : 'plain', pop: (item?.members ?? []).filter(live).map((/** @type {any} */ m) => `${m.name} ← ${m.from === 'input' ? W.fromInput : m.from}${m.path ? `.${m.path}` : ''}`).join('\n') || W.carriesNothing, go: { act: 'result' } }]);
      if (named.length) t.push(['then-named', { value: String(named.length), sub: named.join(', '), tone: 'warn', go: { act: 'declare-named' } }]);
      if (S.last?.[cap]) { const o = S.last[cap].outcome; t.push(['then-run', { value: o.id, tone: o.classification === 'success' ? 'ok' : o.classification === 'failure' ? 'danger' : 'warn', sub: W.cls[o.classification] }]); }
      break;
    }
    case 'variant': {
      t.push(['variant-class', { value: W.cls[item.classification], tone: item.classification == null ? 'warn' : item.classification === 'failure' ? 'danger' : 'ok', go: { act: 'classify' } }]);
      const said = item.when ? (item.when.expression ? W.selectedByExpression : fill(W.selectedByOp, { step: item.when.step, path: item.when.path, op: D.surface.editor.selected.ops[item.when.op ?? 'equals'], is: JSON.stringify(item.when.is) })) : '';
      t.push(['variant-when', { value: item.when ? said : item._state === 'added' ? W.unselected : W.asDeclared, tone: item.when ? 'ok' : item._state === 'added' ? 'danger' : 'plain', pop: item.when ? (item.when.expression ? JSON.stringify(item.when.expression, null, 1) : said) : item._state === 'added' ? W.unselectedAbout : W.asDeclaredAbout, go: { act: 'selected-when' } }]);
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
    'compose-request': () => kind === 'operation' && !!item && (!!item.compose || !!item.request || (item.kind === 'invocation' && item._state === 'added')),
    configure: () => kind === 'operation' && !!item?.configuration,
    sej: () => (kind === 'operation' && !!item && (!!item.compose || !!item.configuration?.expression)) || kind === 'variant',
    crossing: () => kind === 'operation' && !!item?.calls && item.kind === 'invocation',
    'move-up': () => kind === 'operation' && !!item && !item.for && (c.operations ?? []).filter((/** @type {any} */ o) => live(o) && !o.for).indexOf(item) > 0,
    'move-down': () => kind === 'operation' && !!item && !item.for && (() => { const heads = (c.operations ?? []).filter((/** @type {any} */ o) => live(o) && !o.for); return heads.indexOf(item) < heads.length - 1; })(),
    graph: () => !!c?.graph && !!graphOf(D, cap),
    reread: () => kind === 'operation' && findingsOf(E, cap, D).some((f) => f.kind === 'operation' && f.key === key && f.rule.repair.editor === 'reread'),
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
  const sx = kind === 'capability' || kind === 'scenario' ? scenarioOf(D, E, cap) : null;
  if (kind === 'capability' && sx?.scenario !== cap) { title = sx?.scenario ?? cap; sub = fill(W.values.scenarioSub, { root: sx?.cap }); }
  else if (kind === 'capability') { title = c.name; sub = c.id; }
  else if (kind === 'scenario') { title = c.id; sub = fill(W.values.scenarioSub, { root: c.scenarioOf }); }
  else if (kind === 'operation') { title = fill(W.opTitle, { n: (c.operations ?? []).indexOf(item) + 1, name: key }); sub = item.slot ?? ''; }
  else if (key) { title = `${k.label} · ${key}`; sub = kind === 'model' ? fill(W.values.via, { id: item.via }) : kind === 'field' ? c.given.contract : kind === 'variant' ? c.then.contract : kind === 'slot' ? item.platform : kind === 'provider' ? item.name : ''; }
  else { sub = item?.contract ?? item?.id ?? ''; }
  const found = findingsOf(E, cap, D).filter((f) => f.kind === kind && f.key === key);
  const chips = [];
  if (sx) chips.push(scenarioChipOf(D, E, cap));
  if (item?._state) chips.push(`<span class="chip st-${item._state}">${icon(D.surface.states[item._state].glyph)}${esc(D.surface.states[item._state].word)}</span>`);
  for (const f of found) chips.push(btn(`finding:${f.rule.id}`, { fix: { rule: f.rule.id, key } }, `${icon(D.checks.severity[f.rule.severity].glyph)}<span>${esc(fill(f.rule.short, { n: (c.then?.named ?? []).length }))}</span><span class="pop" role="tooltip"><b>${esc(f.rule.title)}</b><span>${esc(f.rule.about)}</span><em>${esc(fill(W.repairWith, { word: f.rule.repair.word }))}</em></span>`, `chip sev-${f.rule.severity}`));
  const art = kind === 'capability' ? c.emblem : kind === 'provider' ? item?.emblem : null;
  const medal = kind === 'kernel' && item && kernelPicHtml(item, 'medal-img') ? kernelPicHtml(item, 'medal-img') : art ? `<img class="medal-img" alt="" src="${esc(fill(D.look.art, art))}">` : icon(kind === 'model' ? modelsOf(S.E, D).find((/** @type {any} */ q) => q.id === item?.selection)?.glyph ?? k.glyph : k.glyph);
  return `<header class="lens-head tone-${k.tone}"><span class="medal">${medal}</span><div class="lens-title"><h2>${esc(title)}</h2><p>${esc(sub)}</p></div><div class="chips">${chips.join('')}</div></header>`;
}

/**
 * The SEJ a Then step holds, in colour: what selects each outcome, one line each, and what the result carries from the steps' answers.
 * @param {any} S @param {any} D
 */
function thenSejOf(S, D) {
  const W = D.surface.lens.sejLists, c = S.E.circuits[S.cap];
  const variants = (c.then?.variants ?? []).filter(live).filter((/** @type {any} */ v) => v.when);
  if (!variants.length) return '';
  const carried = returnOf(c).fields;
  const { status: _status, contractId: _contract, ...members } = carried;
  return `<div class="sej-lists"><div class="fld"><span>${esc(W.selects)}</span><ul class="sej-sel" data-t="then-selects">${variants.map((/** @type {any} */ v) => `<li><b>${esc(v.id)}</b>${inlineOf(D.languages, selectsOf(v.when))}</li>`).join('')}</ul></div>${Object.keys(members).length ? `<div class="fld"><span>${esc(W.carries)}</span><div data-t="then-carries">${codeOf(D.languages, { op: 'object', fields: members })}</div></div>` : ''}</div>`;
}

/** A model role as the declaration holds it, in colour: the selection ask-model reads to pick the provider is one member of it. @param {any} S @param {any} D @param {string | null} key */
function roleSejOf(S, D, key) {
  const r = itemOf(S.E, S.cap, 'model', key, D);
  if (!r) return '';
  const { id, via, ops, selection, format, schema, instructions } = r;
  return `<div class="sej-lists"><div class="fld"><span>${esc(D.surface.lens.sejLists.role)}</span><div data-t="role-declared">${codeOf(D.languages, { id, via, ops, selection, format, schema, instructions })}</div></div></div>`;
}

/**
 * The lens of the open part (or the circuit's own when nothing is open). o.reveal: the part's SEJ beside its spec (js/repairs.js revealOf), drawn
 * under its actions while no editor is open.
 * @param {any} S @param {any} D @param {{ reveal?: string }} [o]
 */
export function lensOf(S, D, o = {}) {
  if (String(S.panel ?? '').startsWith('graph') && S.E.circuits[S.cap]?.graph && graphOf(D, S.cap)) return graphPanelOf(S, D);
  const { kind, key } = partOf(S.sel ?? 'capability');
  // A circuit a capability's source declares as a later scenario stands as that scenario, never as a capability of its own.
  const k = ['named', 'unmatched'].includes(kind ?? '') ? 'then' : kind === 'capability' && S.E.circuits[S.cap]?.scenarioOf ? 'scenario' : /** @type {string} */ (kind);
  if (!D.kinds.kinds[k] || (D.kinds.kinds[k].many && !itemOf(S.E, S.cap, k, key, D))) return lensOf({ ...S, sel: null }, D);
  const tiles = tilesOf(S, D, k, D.kinds.kinds[k].many ? key : null).map(([id, v]) => tile(D, id, v));
  const acts = actionsOf(S, D, k, D.kinds.kinds[k].many ? key : null);
  // The UI/UX contract's lens leads with the page it composes; a part's lens shows the page below its tiles, its own view lit.
  const page = S.editor ? '' : xpLensPreviewOf(S, D, k, D.kinds.kinds[k].many ? key : null);
  const first = k === 'experience' ? page : '';
  return `<section class="lens" aria-label="${esc(D.surface.lens.aria)}">${headOf(S, D, k, D.kinds.kinds[k].many ? key : null)}${first}<div class="tiles">${tiles.join('')}</div>${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${S.editor ? '' : graphRevealOf(S, D, k, key) + (o.reveal ?? '')}${k === 'then' && !S.editor ? thenSejOf(S, D) : ''}${k === 'model' && !S.editor ? roleSejOf(S, D, key) : ''}${S.editor ? editorOf(S, D) : first ? '' : page}</section>`;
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
  if (S.editor?.id === 'sej') return sejEditorOf(S, D);
  const raw = rawEditorOf(S, D);
  if (raw != null) return raw;
  const head = (/** @type {string} */ word, /** @type {string} */ g) => `<h3>${icon(g)}${esc(word)}</h3>`;
  const body = [];
  switch (ed.id) {
    case 'field': {
      body.push(head(ed.key ? fill(W.field.edit, { name: ed.key }) : W.field.add, K.kinds.field.glyph));
      if (!ed.key) body.push(input(S, 'name', W.field.name, { mono: true, hint: W.field.hint }));
      body.push(`<div class="fld"><span>${esc(W.field.type)}</span>${choices(S, 'type', Object.entries(K.types).map(([v, x]) => ({ value: v, word: v, glyph: /** @type {any} */ (x).glyph })))}</div>`);
      body.push(`<div class="fld"><span>${esc(W.field.required)}</span>${choices(S, 'required', [{ value: 'yes', word: W.yes }, { value: 'no', word: W.no }])}</div>`);
      const facets = K.types[S.form.type]?.facets ?? [];
      for (const fc of facets) body.push(fc.kind === 'type' ? `<div class="fld"><span>${esc(W.field.facets[fc.id].word)}</span>${choices(S, `f-${fc.id}`, Object.entries(K.types).filter(([, x]) => /** @type {any} */ (x).json).map(([v, x]) => ({ value: v, word: v, glyph: /** @type {any} */ (x).glyph })))}</div>` : input(S, `f-${fc.id}`, W.field.facets[fc.id].word, { mono: true, hint: W.field.facets[fc.id].hint }));
      body.push(input(S, 'description', W.field.description, { hint: W.field.descriptionHint }));
      const short = facets.some((/** @type {any} */ fc) => fc.needed && !String(S.form[`f-${fc.id}`] ?? '').trim());
      body.push(foot(D, ed.key ? W.save : W.field.ok, (!ed.key && !/^[a-z][A-Za-z0-9]*$/.test(S.form.name ?? '')) || short));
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
        // The whole catalogue: the circuits held here first, then every capability the estate declares, matched by its id or its intent.
        const drawn = Object.values(E.circuits).filter((/** @type {any} */ x) => x.id !== cap && live(x) && (!q || x.id.includes(q)));
        const index = (D['catalogue-index']?.capabilities ?? []).filter((/** @type {any} */ [id, , intent]) => id !== cap && !E.circuits[id] && (!q || id.includes(q) || String(intent).toLowerCase().includes(q)));
        const n = D.look.pickers.capabilities, more = Math.max(0, drawn.length + index.length - n);
        const picks = [...drawn.slice(0, n).map((/** @type {any} */ x) => btn(`pick:${x.id}`, { opt: { name: 'target', value: x.id } }, `${x.emblem ? `<img alt="" src="${esc(fill(D.look.art, x.emblem))}">` : icon(K.kinds.capability.glyph)}<b>${esc(x.id)}</b><small>${esc(fill(W.step.shape, { i: (x.given?.fields ?? []).length, o: (x.operations ?? []).length, t: (x.then?.variants ?? []).length }))}</small>`, `pick${S.form.target === x.id ? ' on' : ''}`)),
          ...index.slice(0, Math.max(0, n - drawn.length)).map((/** @type {any} */ [id, ns, intent]) => btn(`pick:${id}`, { opt: { name: 'target', value: id } }, `${icon(K.kinds.capability.glyph)}<b>${esc(id)}</b><small>${esc(cut(intent || ns, 90, 8))}</small>`, `pick${S.form.target === id ? ' on' : ''}`))];
        body.push(`<div class="picks">${picks.join('')}</div>${more ? `<p class="ed-note">${esc(fill(W.step.more, { n: more, of: (D['catalogue-index']?.capabilities ?? []).length }))}</p>` : ''}`);
      }
      if (st?.needs.includes('name') || st?.needs.includes('capability')) body.push(input(S, 'name', W.step.name, { mono: true, hint: st.needs.includes('name') ? undefined : fill(W.step.nameHint, { name: S.form.target ? String(S.form.target).split('-')[0] : W.step.nameNone }) }));
      if (st?.needs.includes('source')) body.push(`<div class="fld"><span>${esc(W.step.source)}</span>${choices(S, 'source', (st.sources ?? []).map((/** @type {string} */ s) => ({ value: s, word: s, glyph: 'database' })))}</div>`);
      if (st?.needs.includes('statement')) body.push(input(S, 'statement', W.step.statement, { area: true, mono: true, hint: W.step.statementHint }));
      if (st?.needs.includes('role')) {
        body.push(input(S, 'role', W.step.role, { mono: true, hint: W.step.roleHint }));
        body.push(`<div class="fld"><span>${esc(W.model.pick)}</span>${modelPicks(S, D, st.via)}</div>`);
      }
      const ready = !!st && (!st.needs.includes('capability') || !!S.form.target) && (!st.needs.includes('name') || /^[a-z][a-z0-9-]*$/.test(S.form.name ?? '')) && (!String(S.form.name ?? '').trim() || /^[a-z][a-z0-9-]*$/.test(S.form.name)) && (!st.needs.includes('role') || (/^[a-z][a-z0-9-]*$/.test(S.form.role ?? '') && !!S.form.model)) && (!st.needs.includes('source') || !!S.form.source) && (!st.needs.includes('statement') || !!String(S.form.statement ?? '').trim());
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
      body.push(...whenFields(S, D));
      body.push(foot(D, W.variant.ok, !/^[A-Z][A-Z0-9_]*$/.test(S.form.id ?? '') || !S.form.classification));
      break;
    }
    case 'selected-when': {
      body.push(head(fill(W.selected.title, { id: ed.key }), K.kinds.variant.glyph));
      body.push(`<p class="ed-note">${esc(W.selected.note)}</p>`);
      body.push(...whenFields(S, D));
      body.push(foot(D, W.save, !S.form.wstep || !String(S.form.wis ?? '').trim()));
      break;
    }
    case 'result': {
      body.push(head(fill(W.result.title, { contract: c.then.contract }), K.kinds.then.glyph));
      body.push(`<p class="ed-note">${esc(W.result.note)}</p><div class="rows">`);
      for (const m of carriedOf(S, D)) body.push(`<div class="row">${btn(`carry:${m.name}`, { opt: { name: `carry-${m.name}`, value: S.form[`carry-${m.name}`] === 'no' ? 'yes' : 'no' } }, `${icon(S.form[`carry-${m.name}`] === 'no' ? 'dots' : 'check-circle')}<b>${esc(m.name)}</b><small>${esc(m.from === 'input' ? W.result.fromInput : m.from ? fill(W.result.fromStep, { step: m.from, path: m.path || W.result.whole }) : W.result.fromNone)}</small>`, `opt${S.form[`carry-${m.name}`] === 'no' ? '' : ' on'}`)}</div>`);
      body.push('</div>');
      body.push(foot(D, W.result.ok, carriedOf(S, D).some((m) => !m.from && S.form[`carry-${m.name}`] !== 'no')));
      break;
    }
    case 'namespace': {
      body.push(head(fill(W.namespace.title, { id: cap }), 'catalog'), `<p class="ed-note">${esc(W.namespace.note)}</p>`, ...namespaceFields(S, D));
      body.push(foot(D, W.save, S.form.namespace === c.namespace || !/^[a-z][a-z0-9-]*(:[a-z0-9][a-z0-9.-]*)+$/.test(S.form.namespace || D.kinds.blank.namespace)));
      break;
    }
    case 'terminal': {
      body.push(head(W.terminal.title, K.kinds.then.glyph), `<p class="ed-note">${esc(W.terminal.note)}</p>`);
      body.push(`<div class="fld">${choices(S, 'terminal', [{ value: 'yes', word: W.terminal.yes, glyph: 'check-circle' }, { value: 'no', word: W.terminal.no, glyph: 'connect' }])}</div>`);
      body.push(foot(D, W.save, (S.form.terminal === 'yes') === (c.terminal !== false)));
      break;
    }
    case 'contract-id': {
      const was = ed.kind === 'given' ? c.given?.contract : ed.kind === 'then' ? c.then?.contract : c.event?.contract ?? '';
      body.push(head(fill(W.contractId.title, { was: was || W.contractId.none }), 'braces'), `<p class="ed-note">${esc(W.contractId.note)}</p>`);
      body.push(input(S, 'contract', W.contractId.id, { mono: true, hint: W.contractId.hint }));
      body.push(foot(D, W.save, S.form.contract === was || !/^[a-z0-9][a-z0-9._:-]*$/.test(S.form.contract ?? '')));
      break;
    }
    case 'crossing': {
      const op = itemOf(E, cap, 'operation', ed.key, D);
      body.push(head(fill(W.crossing.title, { target: op?.calls ?? '' }), 'connect'), `<p class="ed-note">${esc(W.crossing.note)}</p>`);
      body.push(`<div class="fld">${choices(S, 'language', [...Object.keys(D.kernel.languages).map((l) => ({ value: l, word: D.surface.providers.languages[l] ?? l, glyph: 'braces' })), { value: '', word: W.crossing.same, glyph: 'dots' }])}</div>`);
      body.push(foot(D, W.save));
      break;
    }
    case 'rebind': {
      const users = (c.operations ?? []).filter(live).filter((/** @type {any} */ o) => o.slot === ed.key);
      const ids = [...new Set([...(c.providers ?? []).filter(live).map((/** @type {any} */ p) => p.id), ...(E.providers?.list ?? []).filter(live).map((/** @type {any} */ p) => p.id)])];
      body.push(head(fill(W.rebind.title, { id: ed.key }), 'connect'), `<p class="ed-note">${esc(W.rebind.note)}</p>`);
      body.push(`<div class="fld">${choices(S, 'provider', ids.map((id) => ({ value: id, word: id, glyph: K.kinds.provider.glyph })))}</div>`);
      body.push(foot(D, W.rebind.ok, !S.form.provider || users.every((/** @type {any} */ o) => o.provider === S.form.provider)));
      break;
    }
    case 'configure': {
      body.push(head(fill(W.configure.title, { op: ed.key }), 'braces'), `<p class="ed-note">${esc(W.configure.note)}</p>`);
      body.push(input(S, 'config', W.configure.text, { area: true, lang: 'json', L: D.languages }));
      const ok = (() => { try { const v = JSON.parse(S.form.config ?? ''); return !!v && typeof v === 'object' && !Array.isArray(v); } catch { return false; } })();
      if (!ok) body.push(`<p class="ed-note warn">${icon('alert')}${esc(W.configure.bad)}</p>`);
      body.push(foot(D, W.configure.ok, !ok));
      break;
    }
    case 'reread': {
      const st = K.steps.find((/** @type {any} */ x) => x.needs.includes('source'));
      body.push(head(fill(W.reread.title, { op: ed.key }), 'database'), `<p class="ed-note">${esc(W.reread.note)}</p>`);
      body.push(`<div class="fld"><span>${esc(W.reread.source)}</span>${choices(S, 'source', (st?.sources ?? []).map((/** @type {string} */ x) => ({ value: x, word: x, glyph: 'database' })))}</div>`);
      body.push(foot(D, W.reread.ok, !S.form.source));
      break;
    }
    case 'compose-request': {
      const op = itemOf(E, cap, 'operation', ed.key, D);
      const composer = op?.compose ? op : itemOf(E, cap, 'operation', op?.request ?? '', D);
      const target = composer?.compose?.target ?? op?.calls;
      const tf = (E.circuits[target ?? '']?.given?.fields ?? []).filter(live);
      body.push(head(fill(W.compose.title, { target: target ?? '' }), 'connect'));
      body.push(`<p class="ed-note">${esc(W.compose.note)}</p><div class="rows">`);
      const ins = (c.given?.fields ?? []).filter(live);
      for (const x of tf) body.push(`<div class="row"><code>${esc(x.name)}${x.required ? ' *' : ''}</code>${choices(S, `rq-${x.name}`, [...ins.map((/** @type {any} */ i) => ({ value: i.name, word: fill(W.compose.fromInput, { name: i.name }), glyph: K.kinds.field.glyph })), { value: '', word: W.compose.none, glyph: 'dots' }])}</div>`);
      body.push('</div>');
      body.push(foot(D, W.compose.ok, tf.some((/** @type {any} */ x) => x.required && !S.form[`rq-${x.name}`])));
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
      for (const i of [1, 2, 3]) body.push(input(S, `inquiry-${i}`, fill(W.words.inquiry, { i }), { hint: W.words.inquiryHint }));
      body.push(`<div class="fld"><span>${esc(W.words.mcp)}</span>${choices(S, 'mcp', [{ value: 'yes', word: W.words.mcpYes, glyph: 'protocol' }, { value: 'no', word: W.words.mcpNo, glyph: 'dots' }])}</div>`);
      const same = ['intent', 'outcome', 'promise'].every((k) => (S.form[k] ?? '') === (c.words?.[k] ?? '')) && [1, 2, 3].every((i) => (S.form[`inquiry-${i}`] ?? '') === ((c.inquiries ?? [])[i - 1] ?? '')) && (S.form.mcp ?? '') === (c.mcp == null ? '' : c.mcp ? 'yes' : 'no');
      body.push(foot(D, W.save, same || /database-defined message|configured message|â€/.test(`${S.form.promise}${S.form.intent}${S.form.outcome}`)));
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
    case 'fixture': {
      const V = W.fixture, json = (/** @type {string} */ k) => { try { JSON.parse(String(S.form[k] ?? '').trim() || '{}'); return true; } catch { return false; } };
      body.push(head(V.title, J.sej.fixture.glyphs.fixture), `<p class="ed-note">${esc(V.note)}</p>`, input(S, 'label', V.label, { hint: V.labelHint }));
      for (const k of ['fx-given', 'fx-answers']) body.push(input(S, k, V[k], { area: true, lang: 'json', L: D.languages, hint: V[`${k}-hint`] }));
      // The outcome it must reach: a fixture holds only there, so a run a contract catches is a failure, never an expectation.
      body.push(input(S, 'fx-outcome', V.outcome, { mono: true, hint: V.outcomeHint }));
      // The scenario of its feature spec it proves, named in that scenario's Examples.
      const scs = c.feature?.scenarios ?? [];
      if (scs.length) body.push(`<div class="fld"><span>${esc(V.proves)}</span>${choices(S, 'fx-proves', scs.map((/** @type {any} */ x) => ({ value: x.id, word: x.title, glyph: J.sej.fixture.glyphs.fixture })))}</div>`);
      body.push(foot(D, V.ok, !String(S.form.label ?? '').trim() || !json('fx-given') || !json('fx-answers') || !/^[A-Za-z][A-Za-z0-9_]*$/.test(String(S.form['fx-outcome'] ?? '').trim())));
      break;
    }
    case 'new': {
      body.push(head(W.create.title, K.kinds.capability.glyph));
      body.push(`<p class="ed-note">${esc(W.create.note)}</p>`);
      // Its feature spec, pasted or typed as its Gherkin, in colour, its outline beside it: resolving it scaffolds the circuit's first SEJ.
      const text = String(S.form.feature ?? '').trim() ? formatGherkin(S.form.feature) : '', read = text ? featureOfGherkin(text) : null;
      body.push(`<div class="lk-file">${text ? outlineOf(text) : ''}${input(S, 'feature', W.create.feature, { area: true, lang: 'gherkin', L: D.languages, rows: 16, hint: W.create.featureHint })}</div>`);
      if (read?.refused) body.push(`<p class="ed-note sev-need">${esc(fill(W.create.refused, read))}</p>`);
      if (read) { body.push(foot(D, W.create.resolve, !!read.refused || !!E.circuits[read.spec?.id])); break; }
      body.push(input(S, 'id', W.create.id, { mono: true, hint: W.create.hint }));
      body.push(input(S, 'inputs', W.create.inputs, { mono: true, hint: W.create.inputsHint }));
      body.push(input(S, 'stepName', W.create.step, { mono: true, hint: W.create.stepHint }));
      body.push(input(S, 'stepCall', W.create.call, { mono: true, hint: W.create.callHint }));
      body.push(...namespaceFields(S, D));
      const named = String(S.form.inputs ?? '').split(',').map((x) => x.trim()).filter(Boolean), call = String(S.form.stepCall ?? '').trim(), step = String(S.form.stepName ?? '').trim();
      const short = named.some((n) => !/^[a-z][A-Za-z0-9]*$/.test(n)) || (!!step !== !!call) || (!!step && !/^[a-z][a-z0-9-]*$/.test(step)) || (!!call && !E.circuits[call] && !D.circuits[call]);
      body.push(foot(D, W.create.ok, short || !/^[a-z][a-z0-9-]*$/.test(S.form.id ?? '') || !!E.circuits[S.form.id] || !/^[a-z][a-z0-9-]*(:[a-z0-9][a-z0-9.-]*)+$/.test(S.form.namespace || D.kinds.blank.namespace)));
      break;
    }
    default:
      body.push(`<p>${esc(ed.id)}</p>`);
  }
  return `<div class="editor" data-editor="${esc(ed.id)}">${body.join('')}</div>`;
}

/** The fields that say what selects an outcome: the step whose answer decides it, the member of that answer, and the value. @param {any} S @param {any} D */
function whenFields(S, D) {
  const W = D.surface.editor.selected, c = S.E.circuits[S.cap];
  const steps = (c.operations ?? []).filter(live).filter((/** @type {any} */ o) => !o.for);
  return [
    `<div class="fld"><span>${esc(W.step)}</span>${choices(S, 'wstep', steps.map((/** @type {any} */ o) => ({ value: o.name, word: o.name, glyph: D.kinds.opKinds[o.kind]?.glyph ?? 'stages' })))}</div>`,
    input(S, 'wpath', W.path, { mono: true, hint: S.form.wstep ? answerPathOf(S, D, S.form.wstep) : W.pathHint }),
    `<div class="fld"><span>${esc(W.op)}</span>${choices(S, 'wop', Object.entries(W.ops).map(([value, word]) => ({ value, word: /** @type {string} */ (word), glyph: 'target' })))}</div>`,
    S.form.wop === 'expression' ? input(S, 'wexpr', W.expression, { area: true, lang: 'json', L: D.languages, hint: W.expressionHint }) : input(S, 'wis', W.is, { mono: true, hint: W.isHint }),
  ];
}

/** The namespaces a capability may live in: the ones the estate's circuits use, and one typed. @param {any} S @param {any} D */
function namespaceFields(S, D) {
  const W = D.surface.editor.namespace;
  const known = [...new Set(Object.values(S.E.circuits).map((/** @type {any} */ c) => c.namespace).filter(Boolean))].sort().slice(0, D.look.pickers.capabilities);
  return [`<div class="fld"><span>${esc(W.pick)}</span>${choices(S, 'namespace', known.map((n) => ({ value: n, word: n, glyph: 'catalog' })))}</div>`, input(S, 'namespace', W.typed, { mono: true, hint: W.hint })];
}

/** Where a step's answer decides an outcome when the editor names no member: as data/authoring.json `answers` says for what the step calls. @param {any} S @param {any} D @param {string} step */
export function answerPathOf(S, D, step) {
  const op = itemOf(S.E, S.cap, 'operation', step, D);
  const A = D.authoring.answers;
  return fill(A.byTarget[op?.calls ?? ''] ?? A.default, { step });
}

/**
 * What the result carries, and what it could: each member it has, then one for each name its page reads that no member carries, from the input
 * field of that name, else from the step whose view reads it (its whole answer where the page reads inside it, else that member of its answer).
 * @param {any} S @param {any} D @returns {{name: string, from: string, path: string, had: boolean}[]}
 */
export function carriedOf(S, D) {
  const c = S.E.circuits[S.cap];
  /** @type {{name: string, from: string, path: string, had: boolean}[]} */
  const has = (c.then?.members ?? []).filter(live).map((/** @type {any} */ m) => ({ name: m.name, from: m.from, path: m.path ?? '', had: true }));
  const names = new Set([...has.map((m) => m.name), 'status', 'contractId']);
  const page = composed(c.experience) ? c.experience : null;
  if (!page) return has;
  const inputs = (c.given?.fields ?? []).filter(live).map((/** @type {any} */ f) => f.name);
  /** @type {{on: string, ptrs: string[]}[]} */
  const views = (page.events ?? []).filter(live).map((/** @type {any} */ ev) => ({ on: ev.on, ptrs: pointersIn(ev) }));
  // Where the page reads its result is where the finding this editor repairs looks (data/checks.json).
  const reads = pointersIn((D.checks.rules.find((/** @type {any} */ r) => r.repair.editor === 'result')?.test.carries.pointers ?? []).map((/** @type {string} */ p) => getAt(c, p)));
  const out = [...has];
  for (const p of reads) {
    const h = p.split('/')[1];
    if (names.has(h)) continue;
    names.add(h);
    const deep = reads.some((q) => q.startsWith(`/${h}/`));
    const v = views.find((x) => x.ptrs.some((q) => q.split('/')[1] === h) && itemOf(S.E, S.cap, 'operation', x.on, D));
    out.push(inputs.includes(h) ? { name: h, from: 'input', path: h, had: false } : v ? { name: h, from: v.on, path: deep ? '' : h, had: false } : { name: h, from: '', path: '', had: false });
  }
  return out;
}

/** A value at a dotted path. @param {any} o @param {string} p */
const getAt = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);

/** The role the open part is, or takes part in. @param {any} S @param {any} D */
export function roleOfSel(S, D) {
  const { kind, key } = partOf(S.sel);
  if (kind === 'model') return itemOf(S.E, S.cap, 'model', key, D);
  return roleAt(S.E, S.cap, key ?? '') ?? roleOf(S.E, S.cap, key ?? '');
}

/** The model providers as tiles, each one a role can be answered by, the rest with the reason they cannot. @param {any} S @param {any} D @param {string} via */
function modelPicks(S, D, via) {
  const W = D.surface.editor.model;
  return `<div class="picks models">${modelsOf(S.E, D).map((/** @type {any} */ m) => {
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

/** A digest as a tile shows it. @param {string | null} d */
const shortDigest = (d) => (d ? `${d.slice(0, 19)}…` : '');

/**
 * What author-capability is admitted with for one capability, as the change set shows it: new and whole with its digest, or its changes against
 * the declaration it was read from (a DSL source, a document, or rows it is first re-expressed from), and its completeness profile.
 * @param {any} S @param {any} D @param {string} cap
 */
function authorLineOf(S, D, cap) {
  const W = D.surface.panels.changes, A = D.authoring, c = S.E.circuits[cap];
  const rq = requestOf(S.E, D, cap, S.changes);
  const r = retainedOf(D, cap);
  const what = rq.declaration ? fill(W.whole, { digest: shortDigest(rq.digest) }) : !c ? fill(W.against.unknown, { n: rq.changes.length }) : fill(W.against[r?.form ?? 'rows'], { digest: shortDigest(expectedOf(r)), n: rq.changes.length });
  const prof = !c ? '' : profileOf(S.E, D, cap).map((p) => `<span class="cs-prof ${p.ok ? 'ok' : 'no'}" tabindex="0">${icon(p.ok ? p.glyph : 'alert')}<span class="pop" role="tooltip"><b>${esc(p.word)}</b><span>${esc(p.by === 'composed' ? W.composedBy : p.ok ? W.holds : p.against.map((/** @type {any} */ x) => `${x.rule.title}${x.key ? ` · ${x.key}` : ''}`).join('\n'))}</span></span></span>`).join('');
  return `<p class="cs-author">${icon(A.catalogue['author-capability'].glyph)}<b>${esc(A.catalogue['author-capability'].word)}</b><span>${esc(what)}</span>${btn(`cs-declaration:${cap}`, { declaration: cap }, `${icon('file')}<span>${esc(W.show)}</span>`, 'act ghost')}</p><p class="cs-profile">${prof}</p>`;
}

/**
 * What author-provider is admitted with for one provider, as the change set shows it: its pin chain, every level in order, the ones that move lit,
 * each with the digest it is stored against and as. A registry connection is authored as the provider it is.
 * @param {any} S @param {any} D @param {string} id
 */
function providerLineOf(S, D, id) {
  const W = D.surface.panels.changes.provider, A = D.authoring;
  const d = (S.E.providers?.list ?? []).find((/** @type {any} */ x) => x.id === id);
  if (!d) return `<p class="cs-author">${icon(A.catalogue['author-provider'].glyph)}<b>${esc(A.catalogue['author-provider'].word)}</b><span>${esc(W.connection)}</span></p>`;
  const rq = providerRequestOf(S.E, D, id, S.changes);
  const moved = rq.levels.filter((/** @type {any} */ l) => l.moved);
  const what = rq.isNew ? fill(W.new, { n: rq.levels.length }) : fill(W.repin, { m: moved.length, n: rq.levels.length });
  const chips = rq.levels.map((/** @type {any} */ l) => `<span class="cs-prof ${l.missing.length ? 'no' : l.moved ? 'ok moved' : 'kept'}" tabindex="0" data-t="cs-level:${esc(id)}:${esc(l.id)}">${icon(l.missing.length ? 'alert' : l.glyph)}<span class="pop" role="tooltip"><b>${esc(`${l.n} · ${l.word}`)}</b><span>${esc(l.missing.length ? fill(W.missing, { what: l.missing.join(', ') }) : l.moved ? (l.expected ? fill(W.repinned, { expected: shortDigest(l.expected), digest: shortDigest(l.digest) }) : fill(W.pinned, { digest: shortDigest(l.digest) })) : fill(W.kept, { digest: shortDigest(l.digest) }))}</span><em>${esc(l.about)}</em></span></span>`).join('');
  return `<p class="cs-author">${icon(A.catalogue['author-provider'].glyph)}<b>${esc(A.catalogue['author-provider'].word)}</b><span>${esc(what)}</span></p><p class="cs-profile">${chips}</p>`;
}

/** What the backend must add for one group's changes: each need a chip, its words and where it is relied on in its popup. @param {any} S @param {any} D @param {{need: any, details: string[]}[]} list */
export function needsLineOf(S, D, list) {
  const W = D.surface.needs, N = D.needs;
  if (!list.length) return '';
  return `<p class="cs-needs"><span class="cs-needs-l">${icon('catalog')}${esc(W.line)}</span>${list.map(({ need, details }) => `<span class="need k-${esc(need.kind)}" tabindex="0" data-t="need:${esc(need.id)}">${icon(N.kinds[need.kind].glyph)}<span>${esc(need.word)}</span><span class="pop" role="tooltip"><b>${esc(`${N.kinds[need.kind].word} · ${need.word}`)}</b><span>${esc(need.what)}</span>${details.length ? `<em>${esc(details.join(', '))}</em>` : ''}</span></span>`).join('')}</p>`;
}

/** The change set: every staged change, by capability, what author-capability is admitted with for each, and what must hold before it is submitted. @param {any} S @param {any} D */
export function changesOf(S, D) {
  const W = D.surface.panels.changes, K = D.kinds.kinds;
  if (!S.changes.length && S.receipt) return receiptOf(S, D);
  const caps = [...new Set(S.changes.map((/** @type {any} */ ch) => ch.cap))];
  const outsideTs = new Set(S.changes.filter((/** @type {any} */ ch) => outside(K[ch.kind]) && !K[ch.kind].scope && ch.key != null).map((/** @type {any} */ ch) => targetOf(ch.kind, ch.key)));
  const blocking = [...caps.flatMap((cap) => findingsOf(S.E, cap, D).filter((f) => f.rule.severity === 'danger')), ...(outsideTs.size ? estateFindingsOf(S.E, D).filter((f) => f.rule.severity === 'danger' && outsideTs.has(f.t)) : [])];
  const ran = S.run?.result;
  const runOk = !!ran && ran.outcome.classification === 'success' && caps.includes(ran.cap);
  /** @param {any} v @returns {string} */
  const short = (v) => v == null ? '—' : Array.isArray(v) ? (v.length ? v.map((x) => (x && typeof x === 'object' ? x.title ?? short(x) : String(x))).join(', ') : '—') : typeof v === 'object' ? (v.id ?? v.name ?? v.contract ?? Object.entries(v).filter(([k, x]) => !k.startsWith('_') && (x === null || typeof x !== 'object' || Array.isArray(x))).slice(0, 4).map(([k, x]) => `${k} ${Array.isArray(x) ? x.length : x}`).join(', ')) : String(v);
  // A change to a part the estate keeps outside any capability (the MCP catalogue's) opens it in its own view.
  const go = (/** @type {any} */ ch, /** @type {string} */ cap) => (ch.kind === 'capability' ? { open: cap } : outside(K[ch.kind]) && !K[ch.kind].scope ? { [K[ch.kind].view]: targetOf(ch.kind, ch.key) } : { open: cap, sel: targetOf(ch.kind, ch.key) });
  // A capability's changes go to the surface each part lives on: its declaration through the catalogue's author-capability, its UI/UX contract to the catalogue.
  const surfaceOf = (/** @type {any} */ ch) => K[ch.kind]?.surface ?? 'estate';
  // Before it is sent, a change the estate's change set has no field for says it stays here; after, each says what the estate answered it.
  const A = S.submitted, answered = (/** @type {any} */ ch) => A?.changes.find((/** @type {any} */ x) => x.id === ch.id);
  const said = (/** @type {any} */ ch) => { const a = answered(ch); if (a) return `<small class="cs-said ${a.disposition === 'COMMITTED' ? 'ok' : 'no'}">${icon(a.disposition === 'COMMITTED' ? 'check-circle' : 'alert')}${esc(a.disposition === 'COMMITTED' ? W.committed : W.codes[a.code] ?? a.code ?? a.disposition ?? '')}</small>`; return surfaceOf(ch) === 'estate' && !fieldOf(ch) ? `<small class="cs-said kept">${icon('info')}${esc(W.noField)}</small>` : ''; };
  const row = (/** @type {any} */ ch, /** @type {string} */ cap) => `<li class="cs-row v-${ch.verb}">${btn(`change:${ch.id}`, go(ch, cap), `${icon(D.surface.verbs[ch.verb].glyph)}<b>${esc(D.surface.verbs[ch.verb].word)} ${esc(K[ch.kind]?.label.toLowerCase() ?? ch.kind)}${ch.key ? ` · ${esc(ch.key)}` : ''}${ch.field ? ` · ${esc(ch.field)}` : ''}</b>`, 'cs-at')}<span class="cs-diff"><s>${esc(named(cut(short(ch.before), 160, 11)))}</s>${icon('arrow-right')}<ins>${esc(named(cut(short(ch.after), 160, 11)))}</ins></span>${said(ch)}</li>`;
  const groups = caps.map((cap) => {
    const mine = S.changes.filter((/** @type {any} */ ch) => ch.cap === cap);
    const on = [...new Set(mine.map(surfaceOf))];
    const by = K[mine[0].kind]?.author ?? 'author-capability';
    const author = (by === 'author-provider' ? providerLineOf(S, D, cap) : on.includes('estate') && (S.E.circuits[cap] || mine[0].kind === 'entry' || mine[0].kind === 'model') ? authorLineOf(S, D, cap) : '') + needsLineOf(S, D, by === 'author-provider' ? providerNeedsOf(S, D, cap) : capabilityNeedsOf(S, D, cap));
    const rows = (/** @type {string} */ sf) => mine.filter((/** @type {any} */ ch) => surfaceOf(ch) === sf).map((/** @type {any} */ ch) => row(ch, cap)).join('');
    const body = on.length === 1 && on[0] === 'estate' ? `${author}<ul>${rows('estate')}</ul>` : ['estate', 'api'].filter((sf) => on.includes(sf)).map((sf) => `<div class="cs-surface cs-on-${sf}"><h5 data-t="cs-surface:${sf}">${icon(D.experience.surfaces[sf].glyph)}<span>${esc(D.surface.xp.surfaces[sf].word)}</span><small>${esc(fill(W.count, { n: mine.filter((/** @type {any} */ ch) => surfaceOf(ch) === sf).length }))}</small></h5><p class="cs-how">${esc(D.surface.xp.surfaces[sf].how)}</p>${sf === 'estate' ? author : ''}<ul>${rows(sf)}</ul></div>`).join('');
    const pv = by === 'author-provider' ? (S.E.providers?.list ?? []).find((/** @type {any} */ x) => x.id === cap) ?? (S.E.mcp?.servers ?? []).find((/** @type {any} */ x) => x.id === cap) : null;
    return `<li class="cs-cap"><h4>${icon(by === 'author-provider' ? K[mine[0].kind].glyph : K.capability.glyph)}${esc(pv ? pv.name ?? pv.server?.title ?? cap : cap)}</h4>${body}</li>`;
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
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-blue"><span class="medal">${icon('proposal')}</span><div class="lens-title"><h2>${esc(fill(W.title2, { id: String(S.serial).padStart(4, '0') }))}</h2><p>${esc(S.changes.length ? fill(W.sub, { n: S.changes.length, caps: caps.length }) : toAuthorOf(S).length ? fill(W.approved, { n: toAuthorOf(S).length }) : W.empty)}</p></div><div class="chips">${btn('changes:submit', { submit: true }, `${icon('publish')}<span>${esc(W.submit)}</span>`, 'act primary', !(S.changes.length || toAuthorOf(S).length) || blocking.length > 0)}</div></header><div class="cs"><ul class="cs-list">${answer}${groups.join('')}${keep}</ul><ul class="cs-checks">${checks.map((k) => `<li class="${k.ok ? 'ok' : 'no'}">${icon(k.ok ? 'check-circle' : 'alert')}<span>${esc(k.word)}</span></li>`).join('')}${S.changes.some((/** @type {any} */ ch) => surfaceOf(ch) === 'api') ? '' : `<li class="note">${icon('info')}<span>${esc(W.how)}</span></li>`}</ul></div></section>`;
}

/** What Submit did: each authoring run admitted, its stages in order, and its digests. @param {any} S @param {any} D */
function receiptOf(S, D) {
  const W = D.surface.panels.changes, A = D.authoring, R = S.receipt;
  const items = R.items.map((/** @type {any} */ x) => {
    const cat = A.catalogue[x.by];
    const stage = (/** @type {string} */ id, /** @type {string} */ g, /** @type {string} */ word, /** @type {string} */ sub, /** @type {string} */ about) => `<li class="rc-stage ok" tabindex="0" data-t="rc-stage:${esc(id)}">${icon(g)}<b>${esc(word)}</b><small>${esc(sub)}</small><span class="pop" role="tooltip"><b>${esc(word)}</b><span>${esc(about)}</span></span></li>`;
    const stages = x.by === 'author-provider'
      ? [...(x.levels ?? []).map((/** @type {any} */ l) => stage(`level-${l.id}`, l.glyph, `${l.n} · ${l.word}`, l.expected ? fill(W.provider.repinned, { expected: shortDigest(l.expected), digest: shortDigest(l.digest) }) : fill(W.provider.pinned, { digest: shortDigest(l.digest) }), l.about)), ...A.providerStages.map((/** @type {any} */ st) => stage(st.id, st.glyph, st.word, fill(W.provider.stage[st.id], x), st.about))].join('')
      : A.stages.map((/** @type {any} */ st) => stage(st.id, st.glyph, st.word, fill(W.stage[st.id][x.whole ? 'whole' : 'changes'], x), st.about)).join('');
    return `<li class="cs-cap rc"><h4>${icon(cat.glyph)}<b>${esc(cat.word)}</b><span>${esc(x.subject)}</span><small>${esc(fill(W.run, { admit: A.admit }))}</small></h4><ol class="rc-stages">${stages}</ol></li>`;
  });
  const api = R.api ? `<li class="cs-cap rc"><h4>${icon(D.experience.surfaces.api.glyph)}<b>${esc(D.surface.xp.surfaces.api.word)}</b><small>${esc(fill(W.count, { n: R.api }))}</small></h4><p class="cs-how">${esc(D.surface.xp.surfaces.api.how)}</p></li>` : '';
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-green"><span class="medal">${icon('verified')}</span><div class="lens-title"><h2>${esc(fill(W.submittedTitle, { id: String(R.serial).padStart(4, '0') }))}</h2><p>${esc(fill(W.submittedSub, { n: R.items.length, store: A.store.contract }))}</p></div></header><div class="cs"><ul class="cs-list">${items.join('')}${api}</ul><ul class="cs-checks"><li class="note">${icon('info')}<span>${esc(A.store.about)}</span></li></ul></div></section>`;
}

/** A capability's declaration: composed whole here, with its digest and its completeness; or how the estate keeps it, and the changes staged against it. @param {any} S @param {any} D */
export function declarationPanelOf(S, D) {
  const W = D.surface.panels.declaration, A = D.authoring, cap = S.cap, c = S.E.circuits[cap];
  const prof = profileOf(S.E, D, cap).map((p) => `<li class="${p.ok ? 'ok' : 'no'}">${icon(p.ok ? 'check-circle' : 'alert')}<span>${esc(p.word)}</span><small>${esc(p.by === 'composed' ? D.surface.panels.changes.composedBy : p.ok ? '' : p.against.map((/** @type {any} */ x) => x.rule.short).join(', '))}</small></li>`).join('');
  if (c._state === 'added') {
    const rq = requestOf(S.E, D, cap, S.changes);
    const text = JSON.stringify(rq.declaration, null, 2);
    return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-blue"><span class="medal">${icon('file')}</span><div class="lens-title"><h2>${esc(fill(W.title2, { id: cap }))}</h2><p>${esc(fill(W.whole, { document: A.document, digest: rq.digest, bytes: new TextEncoder().encode(text).length }))}</p></div></header><div class="cs"><pre class="decl" tabindex="0" data-t="declaration:${esc(cap)}">${paintOf(D.languages, 'json', text)}</pre><ul class="cs-checks">${prof}<li class="note">${icon('info')}<span>${esc(W.note)}</span></li></ul></div></section>`;
  }
  const r = retainedOf(D, cap), form = A.retained[r?.form ?? 'rows'];
  const mine = S.changes.filter((/** @type {any} */ ch) => ch.cap === cap);
  const facts = [
    r?.source ? fill(W.source, { digest: r.source.digest, bytes: r.source.bytes, kind: r.source.kind, at: r.source.at }) : null,
    r?.document ? fill(W.document, { digest: r.document.digest }) : null,
  ].filter(Boolean);
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-blue"><span class="medal">${icon(form.glyph)}</span><div class="lens-title"><h2>${esc(fill(W.title2, { id: cap }))}</h2><p>${esc(form.word)}</p></div></header><div class="cs"><ul class="cs-list"><li class="cs-cap"><p class="cs-how">${esc(form.about)}</p><ul>${facts.map((x) => `<li class="cs-row"><code>${esc(x)}</code></li>`).join('')}</ul><p class="cs-how">${esc(mine.length ? fill(W.staged, { n: mine.length }) : W.none)}</p></li></ul><ul class="cs-checks">${prof}<li class="note">${icon('info')}<span>${esc(fill(W.read, { model: D.declarations.read.model }))}</span></li></ul></div></section>`;
}

/**
 * What each kernel resolved on a run, one block for each step whose provider's profile names a kernel: the profile it read, the entry it
 * resolved, the code it loaded by its digest, the runtime it ran it in and the answer the code returned, in colour.
 * @param {any} D @param {any} c the circuit @param {any} r a result of runOf
 */
function resolutionsOf(D, c, r) {
  const KS = kernelsHeld(null, D), byOp = (/** @type {any} */ op) => [op?.provider, op?.calls].map((p) => KS.profiles?.[p]).find(Boolean);
  const W = D.surface.panels.run.resolution;
  const rows = r.steps.filter((/** @type {any} */ s) => s.result === 'ok').map((/** @type {any} */ s) => {
    const op = (c.operations ?? []).find((/** @type {any} */ o) => o.name === s.op), pf = byOp(op), kn = pf && KS.kernels.find((/** @type {any} */ k) => k.id === pf.kernel);
    return kn ? { s, pf, kn } : null;
  }).filter(Boolean);
  if (!rows.length) return '';
  const li = rows.map((/** @type {any} */ { s, pf, kn }) => {
    const A = D.art?.[kn.art], mark = A ? `<img class="art-pic a-mark p-${A.plate}" alt="" src="${esc(A.url)}">` : icon(kn.glyph);
    return `<li class="res tone-${kn.tone}">${btn(`res:${s.op}`, { sel: `kernel:${kn.id}` }, `${mark}<b>${esc(kn.word)}</b><small>${esc(s.op)}</small>`, 'res-head')}<dl><dt>${esc(W.reads)}</dt><dd>${esc(pf.host.providerProfileId)}</dd><dt>${esc(W.resolves)}</dt><dd>${esc(Object.entries(pf.entry).map(([a, b]) => `${a} ${b}`).join(' · '))}</dd><dt>${esc(W.loads)}</dt><dd>${esc(pf.digest.slice(0, 19))}…</dd><dt>${esc(W.runs)}</dt><dd>${esc(kn.runtime)}</dd><dt>${esc(W.returns)}</dt><dd><pre class="sej-out" data-t="res-answer:${esc(s.op)}">${paintOf(D.languages, 'json', JSON.stringify(pf.answer, null, 2))}</pre></dd></dl></li>`;
  }).join('');
  return `<div class="fld"><span>${esc(W.title)}</span><ol class="res-list" data-t="resolved">${li}</ol></div>`;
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
  // A fixture's run names its kernel and each call's resolution in its own panel (fixtureHtmlOf), so the live run's resolutions stand here.
  const res = r && !S.run?.fixtures ? resolutionsOf(D, c, r) : '';
  const own = r && S.run?.own ? `<div class="fld"><span>${esc(W.worked)}</span><pre class="sej-out" data-t="run-worked">${paintOf(D.languages, 'json', JSON.stringify(S.run.worked ?? {}, null, 2))}</pre></div><div class="fld"><span>${esc(W.returned)}</span><pre class="sej-out" data-t="run-result">${paintOf(D.languages, 'json', JSON.stringify(S.run.own, null, 2))}</pre></div>` : '';
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-green"><span class="medal">${icon('play')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(S.changes.length ? fill(W.trial, { n: S.changes.length }) : W.asIs)}</p></div><div class="chips">${btn('run:go', { run: true }, `${icon('play')}<span>${esc(r ? W.again : W.go)}</span>`, 'act primary', missing.length > 0)}</div></header><div class="run-body"><div class="ins">${ins}<p class="ed-note">${icon('info')}${esc(W.simulated)}</p></div>${strip}${res}${own}${o.fixtures ?? ''}</div></section>`;
}

/** A feature file's outline, as the editor draws it beside the Gherkin: each block by its depth and its line. @param {string} text */
const outlineOf = (text) => `<ol class="lk-outline" data-t="feature-outline">${structureOfGherkin(text).map((o) => `<li class="d-${o.depth} k-${o.kind}" data-line="${o.line}">${esc(o.title)}</li>`).join('')}</ol>`;

/** A feature file as every view draws it: its outline beside the Gherkin in colour. @param {any} D @param {string} text */
export const gherkinFileOf = (D, text) => `<div class="lk-file">${outlineOf(text)}<pre class="lk-gherkin" data-t="feature-gherkin">${paintOf(D.languages, 'gherkin', text)}</pre></div>`;

/**
 * A document as the app sets one: its blocks as the capability experience's document engine reads them (experience-document.js whole: its
 * headings, paragraphs, list items and tables), each line's runs bold, italic or code as the markdown marks them. @param {string} md
 */
export function markdownHtmlOf(md) {
  const run = (/** @type {any[]} */ rs) => rs.map((r) => { const t = esc(r.t); return r.m === 'c' ? `<code>${t}</code>` : r.m === 'bi' ? `<b><i>${t}</i></b>` : r.m === 'b' ? `<b>${t}</b>` : r.m === 'i' ? `<i>${t}</i>` : t; }).join('');
  const out = [];
  /** @type {string[]} */
  let items = [];
  const close = () => { if (items.length) out.push(`<ul>${items.join('')}</ul>`); items = []; };
  for (const b of /** @type {any[]} */ (whole(md).blocks)) {
    if ('li' in b) { items.push(`<li>${run(b.li)}</li>`); continue; }
    close();
    if ('h' in b) out.push(`<h${Math.min(6, b.level + 2)}>${run(b.h)}</h${Math.min(6, b.level + 2)}>`);
    else if ('p' in b) out.push(`<p>${run(b.p)}</p>`);
    else if ('table' in b) out.push(`<table class="lk-table"><thead><tr>${b.table.head.map((/** @type {any} */ c) => `<th>${run(c.runs)}</th>`).join('')}</tr></thead><tbody>${b.table.rows.map((/** @type {any} */ r) => `<tr>${r.cells.map((/** @type {any} */ c) => `<td>${run(c.runs)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  }
  close();
  return out.join('');
}

/**
 * Its feature spec, the capability's own view of it: the Gherkin in colour beside its outline, the document as the app renders a document,
 * and the telemetry it emits with each service level bound to the signal it reads. @param {any} S @param {any} D
 */
export function featurePanelOf(S, D) {
  const W = D.surface.panels.feature, src = sourceOfWritten(S.E, D, S.cap), spec = src.feature;
  const head = `<header class="lens-head tone-blue"><span class="medal">${icon('file')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(spec?.title ?? fill(W.rules['no-spec'], { cap: S.cap }))}</p></div></header>`;
  if (!spec) return `<section class="lens panel" data-t="feature">${head}</section>`;
  const text = gherkinOf(spec), T = telemetryOf(spec, src), row = (/** @type {any[]} */ c) => `<tr>${c.map((x) => `<td>${esc(x ?? '')}</td>`).join('')}</tr>`;
  const tel = `<table class="lk-table"><thead>${row(W.signalHead)}</thead><tbody>${T.signals.map((x) => row([x.name, x.kind, x.of ?? '', x.provider ?? ''])).join('')}</tbody></table><table class="lk-table"><thead>${row(W.levelHead)}</thead><tbody>${T.levels.map((l) => row([l.id, l.sli, l.slo, l.reads ?? W.broken])).join('')}</tbody></table>`;
  return `<section class="lens panel" data-t="feature">${head}<p class="ed-note">${esc(W.about)}</p><div class="lk-spec-view"><h3>${esc(W.gherkin)}</h3>${gherkinFileOf(D, text)}<h3>${esc(W.document)}</h3><div class="md-doc" data-t="feature-document">${markdownHtmlOf(documentOf(spec, src, W))}</div><h3>${esc(W.telemetry)}</h3>${tel}</div></section>`;
}

/** The catalogue: every circuit the design holds, to open one. @param {any} S @param {any} D */
export function catalogueOf(S, D) {
  const W = D.surface.panels.catalogue;
  const all = Object.values(S.E.circuits).filter(live);
  return `<section class="lens panel" aria-label="${esc(W.title)}"><header class="lens-head tone-blue"><span class="medal">${icon('catalog')}</span><div class="lens-title"><h2>${esc(W.title)}</h2><p>${esc(fill(W.sub, { n: all.length }))}</p></div><div class="chips">${btn('top:new', { act: 'new' }, `${icon('plus')}<span>${esc(D.surface.top.new)}</span>`, 'act')}</div></header><div class="picks cat">${all.map((/** @type {any} */ x) => btn(`cat:${x.id}`, { open: x.id }, `${x.emblem ? `<img alt="" src="${esc(fill(D.look.art, x.emblem))}">` : icon(D.kinds.kinds.capability.glyph)}<b>${esc(x.id)}</b><small>${esc(fill(D.surface.editor.step.shape, { i: (x.given?.fields ?? []).length, o: (x.operations ?? []).length, t: (x.then?.variants ?? []).length }))}</small>`, 'pick')).join('')}</div></section>`;
}

export { itemsOf };

// -------------------------------------------------------------------- a capability's whole scenario graph

/** Each scenario's fixtures, run through the kernel with only its providers mocked; a step that runs a scenario executes it nested. @param {any} g @param {string} id @param {any} D */
const graphRunsOf = (g, id, D) => (g.sej[id]?.examples ?? []).map((/** @type {any} */ fx) => fixtureRunOf(g.sej[id], fx, { world: g.sej, kernels: KERNELS }));
/** The scenarios a run passed through: its own, and each it ran nested, with the outcome each ended at. @param {any} r @param {string} id @param {Map<string, any>} [m] */
const passedOf = (r, id, m = new Map()) => { m.set(id, r); for (const st of r.steps) if (st.run) passedOf(st.run, st.scenario, m); return m; };

/** A fixture run drawn, each step that runs a scenario followed by that scenario's own run, nested. @param {any} D @param {any} r */
function graphFixtureHtmlOf(D, r) {
  const W = D.surface.panels.graph, o = { D: engineOf(D), W: D.surface.panels.fixture, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), icon, kernels: KERNELS.kernels };
  const flat = { ...r, steps: r.steps.map((/** @type {any} */ st) => (st.kind === 'scenario' ? { name: st.name, kind: 'value', value: st.run?.result ?? null } : st)) };
  const nested = r.steps.filter((/** @type {any} */ st) => st.run).map((/** @type {any} */ st) => `<div class="fx-nested" data-t="nested:${esc(st.scenario)}"><p class="fx-kernel">${icon('stages')}${esc(fill(W.nested, { step: st.name, scenario: st.scenario, kernel: st.run.kernel ?? '' }))}</p>${graphFixtureHtmlOf(D, st.run)}</div>`).join('');
  return fixtureHtmlOf(flat, o) + nested;
}

/**
 * The capability's circuit as its whole scenario graph: every scenario a chip holding its own blueprint (the engine's own drawing), in columns by
 * how far it is from where nothing leads in; an arrow for each step that runs another scenario and each transition; the open one lit. Its UI/UX
 * contract lined up against the whole graph with no run. With a fixture run (panel graph-run: the open scenario's; graph-all: every scenario's),
 * the scenarios each run passed through light at the outcome it reached. @param {any} S @param {any} D
 */
export function graphPanelOf(S, D) {
  const W = D.surface.panels.graph, { g } = /** @type {any} */ (graphOf(D, S.cap)), L = D.look.layout.graph;
  const edges = [...g.scenarios.flatMap((/** @type {any} */ sc) => sc.operations.filter((/** @type {any} */ o) => o.targetScenarioId).map((/** @type {any} */ o) => ({ from: sc.id, to: o.targetScenarioId, word: o.id, kind: 'runs' }))), ...g.transitions.map((/** @type {any} */ t) => ({ from: t.from, to: t.to, word: t.variant, kind: t.kind }))];
  /** @type {Record<string, number>} */ const col = {};
  const depth = (/** @type {string} */ id, /** @type {string[]} */ seen = []) => (col[id] ??= Math.max(0, ...edges.filter((e) => e.to === id && e.from !== id && !seen.includes(e.from)).map((e) => depth(e.from, [...seen, id]) + 1)));
  const order = [g.root, ...g.scenarios.map((/** @type {any} */ x) => x.id).filter((/** @type {string} */ x) => x !== g.root)];
  order.forEach((id) => depth(id));
  /** @type {Record<string, { x: number, y: number }>} */ const at = {};
  const rows = /** @type {number[]} */ ([]);
  for (const id of order) { const c = col[id]; rows[c] = (rows[c] ?? 0) + 1; at[id] = { x: c * (L.w + L.gapX), y: (rows[c] - 1) * (L.h + L.gapY) }; }
  const w = Math.max(...Object.values(at).map((p) => p.x)) + L.w, h = Math.max(...Object.values(at).map((p) => p.y)) + L.h;
  const runs = S.panel === 'graph-run' ? graphRunsOf(g, S.cap, D) : S.panel === 'graph-all' ? g.scenarios.flatMap((/** @type {any} */ sc) => graphRunsOf(g, sc.id, D).map((/** @type {any} */ r) => ({ ...r, of: sc.id }))) : [];
  /** @type {Map<string, any>} */ const passed = new Map();
  for (const r of runs) passedOf(r, r.of ?? S.cap, passed);
  // In the kept run: every scenario the run passed through lit, and the steps between them.
  const kept = S.panel === 'graph-kept' ? D['capability-scenarios']?.capabilities?.[g.capability.id]?.passed ?? [] : [];
  for (const id of kept) passed.set(id, { holds: true, outcome: fill(W.keptEnd, { run: D.run.short }), steps: [] });
  const roles = (/** @type {string} */ id) => (S.E.roles ?? []).filter((/** @type {any} */ r) => r.capability === id);
  const chips = order.map((id) => {
    const sc = g.scenarios.find((/** @type {any} */ x) => x.id === id), c = S.E.circuits[id], p = at[id], r = passed.get(id), tone = r ? (r.holds || r.outcome ? 'green' : 'red') : id === S.cap ? 'blue' : 'plain';
    const lay = c ? layoutCircuit(c, roles(id), D.look.layout, { kernels: kernelsHeld(S.E, D) }) : null;
    const mini = lay ? `<svg class="sg-bp" style="width:100%;flex:1;min-height:0" viewBox="0 0 ${lay.w} ${lay.h}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${drawCircuit(lay, { D, c, cap: id, mini: true, inspect: false, lights: new Map() }).replace(/^<svg[^>]*>/, '<g>').replace(/<\/svg>$/, '</g>')}</svg>` : '';
    const inbound = edges.some((e) => e.to === id && e.from !== id);
    const pop = `<span class="pop" role="tooltip"><b>${esc(id)}</b><span>${esc(sc.says.join('\n'))}</span><em>${esc(fill(W.chipPop, { ops: sc.operations.length, outcomes: sc.outcomes.map((/** @type {any} */ x) => x.id).join(', ') || sc.ends, by: sc.declaredBy, listed: sc.listed ? W.listed : W.invoked, in: inbound || id === g.root ? '' : W.noInbound }))}</em></span>`;
    const head = `<span class="sg-h" style="display:flex;gap:6px;align-items:center;font-size:12.5px">${icon(id === g.root ? 'cube' : 'stages')}<b>${esc(id === g.root ? id : id.replace(`${g.root}-`, ''))}</b>${r ? `<small class="sg-end">${esc(r.outcome ?? '')}</small>` : ''}</span>`;
    const inspect = c || g.sej?.[id] ? fixtureButton({ id, board: el => el.parentElement?.previousElementSibling?.querySelector('svg.sg-bp') ?? null, resolve: () => ({ D, doc: c, source: g.sej?.[id], world: g.sej }) }) : '';
    const action = `<span style="position:absolute;left:${p.x + L.w - 83}px;top:${p.y + L.h - 36}px">${inspect}</span>`;
    return btn(`graph:${id}`, { open: id, panel: S.panel ?? 'graph' }, `${head}${mini}${pop}`, `chip sg-chip tone-${tone}${id === S.cap ? ' on' : ''}`).replace('<button ', `<button style="position:absolute;left:${p.x}px;top:${p.y}px;width:${L.w}px;height:${L.h}px;display:flex;flex-direction:column;gap:4px;padding:8px;text-align:left;border-radius:12px;background:var(--panel);border:${id === S.cap || r ? 2 : 1}px solid ${r ? 'var(--green)' : id === S.cap ? 'var(--blue)' : 'var(--line2)'}" `) + action;
  }).join('');
  const lit = (/** @type {any} */ e) => passed.has(e.from) && passed.has(e.to);
  const arrows = edges.map((e) => {
    const a = at[e.from], b = at[e.to];
    if (!a || !b) return '';
    const d = e.from === e.to ? `M${a.x + L.w * 0.35} ${a.y} C${a.x + L.w * 0.35} ${a.y - 34} ${a.x + L.w * 0.65} ${a.y - 34} ${a.x + L.w * 0.65} ${a.y}` : `M${a.x + L.w} ${a.y + L.h / 2} C${a.x + L.w + L.gapX / 2} ${a.y + L.h / 2} ${b.x - L.gapX / 2} ${b.y + L.h / 2} ${b.x} ${b.y + L.h / 2}`;
    const tx = e.from === e.to ? a.x + L.w / 2 : (a.x + L.w + b.x) / 2, ty = e.from === e.to ? a.y - 30 : (a.y + b.y + L.h) / 2 - 6;
    return `<g class="sg-edge k-${esc(e.kind)}${lit(e) ? ' lit' : ''}"><path d="${d}" fill="none" stroke="var(--${e.kind === 'runs' ? 'violet' : lit(e) ? 'green' : 'line2'})" stroke-width="${lit(e) ? 2.6 : 1.8}" stroke-dasharray="${e.kind === 'runs' ? '5 4' : e.kind === 'recurrence' ? '2 3' : ''}" marker-end="url(#sg-arrow)"/><text x="${tx}" y="${ty}" text-anchor="middle" font-size="11" fill="var(--ink2)">${esc(e.word)}</text></g>`;
  }).join('');
  const svg = `<svg class="sg-edges" width="${w}" height="${h + 40}" viewBox="0 -40 ${w} ${h + 40}" style="position:absolute;left:0;top:-40px;pointer-events:none" aria-hidden="true"><defs><marker id="sg-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="var(--ink3)"/></marker></defs>${arrows}</svg>`;
  // The UI/UX contract, each step found in the scenario that declares its operation: lined up with no run, none marked as run.
  const found = (g.aligns ?? []).map((/** @type {any} */ a, /** @type {number} */ i) => { const sc = g.scenarios.find((/** @type {any} */ x) => x.operations.some((/** @type {any} */ o) => o.id === a.operation)); return `<li class="${sc ? 'sg-found' : 'sg-lost'}" data-t="aligns:${esc(a.operation)}"><i>${i + 1}</i>${icon(sc ? 'check-circle' : 'alert')}<b>${esc(a.operation)}</b><small>${esc(sc ? fill(W.foundIn, { scenario: sc.id }) : W.notFound)}</small></li>`; }).join('');
  const aligns = found ? `<div class="fld" data-t="graph-aligns"><span>${icon('page')}${esc(fill(W.aligns, { n: g.aligns.length, found: g.aligns.filter((/** @type {any} */ a) => g.scenarios.some((/** @type {any} */ x) => x.operations.some((/** @type {any} */ o) => o.id === a.operation))).length }))}</span><ol class="sg-aligns" style="columns:2">${found}</ol></div>` : '';
  const heldAll = runs.length && runs.every((/** @type {any} */ r) => r.holds);
  const verdict = kept.length ? `<p class="ed-note" data-t="graph-kept">${icon('route')}${esc(fill(W.keptNote, { run: D.run.short, n: kept.length, list: kept.join(', ') }))}</p>` : runs.length ? `<p class="ed-note" data-t="graph-held">${icon(heldAll ? 'check-circle' : 'alert')}${esc(fill(heldAll ? W.allHold : W.someBreak, { n: runs.length }))}</p>` : '';
  const table = S.panel === 'graph-all' ? `<ol class="sg-held">${runs.map((/** @type {any} */ r) => `<li data-t="held:${esc(r.of)}">${icon(r.holds ? 'check-circle' : 'alert')}<b>${esc(r.of)}</b> ${esc(r.label)} <small>${esc(fill(W.endsAt, { outcome: r.outcome ?? '', kernel: r.kernel ?? '' }))}</small></li>`).join('')}</ol>` : runs.map((/** @type {any} */ r) => graphFixtureHtmlOf(D, r)).join('');
  const acts = [btn('graph:run', { panel: 'graph-run' }, `${icon('play')}<span>${esc(W.run)}</span>`, 'act primary', !(g.sej[S.cap]?.examples ?? []).length), btn('graph:all', { panel: 'graph-all' }, `${icon('fixture')}<span>${esc(W.all)}</span>`, 'act')].join('');
  const sub = fill(W.sub, { n: g.scenarios.length, listed: g.scenarios.filter((/** @type {any} */ x) => x.listed).length, runs: edges.filter((e) => e.kind === 'runs').length, transitions: g.transitions.length });
  return `<section class="lens panel" data-t="graph" aria-label="${esc(fill(W.title, { cap: g.capability.id }))}"><header class="lens-head tone-blue"><span class="medal">${icon('nest')}</span><div class="lens-title"><h2>${esc(fill(W.title, { cap: g.capability.id }))}</h2><p>${esc(sub)}</p></div></header><div class="sg-graph chips" style="position:relative;width:${w}px;height:${h}px;margin:48px 0 12px">${svg}${chips}</div>${aligns}<div class="acts">${acts}</div>${verdict}${table}</section>`;
}

/**
 * A part of a scenario read from its capability's graph, revealed: its piece of the spec (the scenario's own Given, When and Then) beside its
 * SEJ as the scenario's source holds it, linked; a step that runs a scenario with the target the reader keeps; a for-each drawn whole from its
 * declared authority, with the read it comes from. Empty for any other circuit. @param {any} S @param {any} D @param {string} kind @param {string | null} key
 */
function graphRevealOf(S, D, kind, key) {
  const at = S.E.circuits[S.cap]?.graph ? graphOf(D, S.cap) : null;
  if (!at || !S.sel) return '';
  const W = D.surface.panels.graph, src = at.g.sej[S.cap], op = kind === 'operation' ? at.sc.operations.find((/** @type {any} */ o) => o.id === key) : null;
  const sej = kind === 'operation' ? src.steps.find((/** @type {any} */ x) => x.name === key) : kind === 'variant' ? src.outcomes.find((/** @type {any} */ x) => x.id === key) : kind === 'capability' || kind === 'scenario' ? src : null;
  if (!sej) return '';
  /** @type {[string, string, string][]} */ const rows = [];
  if (op?.targetScenarioId) rows.push(['stages', W.runsWord, fill(W.runs, { scenario: op.targetScenarioId })]);
  if (op?.forEach) { const F = op.forEach; rows.push(['parallel', W.collection, F.collection], ['braces', W.element, Object.entries(F.element).filter(([, v]) => v).map(([k, v]) => `${k} ← ${v}`).join(' · ')], ['binding', W.body, fill(W.bodyIs, { body: F.body, provider: F.provider })], ['gauge', W.bound, String(F.bound)]); }
  if (op) rows.push(['catalog', W.readWord, W.read[op.read]]);
  const facts = rows.length ? `<dl class="sg-facts" data-t="graph-facts">${rows.map(([gl, a, b]) => `<dt>${icon(gl)}${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : '';
  const follow = op?.targetScenarioId ? btn(`follow:${op.targetScenarioId}`, { open: op.targetScenarioId, panel: 'graph' }, `${icon('stages')}<span>${esc(fill(W.follow, { scenario: op.targetScenarioId }))}</span>`, 'act') : '';
  const need = op?.read === 'declared-first' ? needsLineOf(S, D, D.needs.needs.filter((/** @type {any} */ n) => n.detect === 'graph').map((/** @type {any} */ n) => ({ need: n, details: [] }))) : '';
  const html = `${facts}${follow}${need}<div class="fld" data-t="graph-sej"><span>${esc(W.sejOf)}</span><pre class="sej-out">${paintOf(D.languages, 'json', JSON.stringify(sej, null, 2))}</pre></div>`;
  const spec = { part: S.sel, at: `${at.g.capability.id} › ${S.cap}`, says: null, lines: at.sc.says, levels: [], scenarios: (src.examples ?? []).map((/** @type {any} */ x) => x.label), spec: null };
  return linkedRevealHtmlOf(spec, html, { D: engineOf(D), W: D.surface.panels.feature, paint: (/** @type {string} */ l, /** @type {string} */ t) => paintOf(D.languages, l, t), icon });
}
