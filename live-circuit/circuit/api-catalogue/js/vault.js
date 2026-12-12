// @ts-check
/**
 * Security, a place of its own (data/security.json): the vault, where a person keeps the secrets the platform uses, and the classes of the
 * data a capability takes. sfx-platform's form of the design's js/vault.js (sfx-website designs/api-catalogue-maintenance, 5bc7d284).
 *
 * A secret's value is typed once into a masked field and sent only in the request that stores it (js/engineering-runs.js): it is kept
 * nowhere here, not in the state, the SEJ, a spec, a fixture, a strip, a run, the telemetry or anything an agent or a model reads. A
 * secret is its reference, the digest of its sealed entry, its version, its ETag and its dates, as list-credential-references answers them
 * (D.engineering.credentials) and as the receipt of a run the person admitted here answers them; who it is granted to and who used it are
 * drawn once a read answers them (its read, read-credential-uses, read when the secret is opened), and as not read until then. A person
 * seals, rotates, grants and revokes on their word: the page admits the command, a run's answer folded in by the step (`ran`). The repair
 * agent may propose which reference a step uses, shown as SEJ, from the credential finding the person asks about; entering, rotating or
 * revoking a value is a person's turn, and a read of a value is refused by the vault. A field's class (x-classification in its schema:
 * public, internal, pii, phi) is declared in the spec, the SEJ and the contract: the person classifies each field of a capability, each an
 * SEJ edit kept with the vault's (V.edits) until it is authored through author-capability, and the repair agent redacts a classified read
 * a model step makes (js/dock.js), for a person to approve.
 *
 * A command without `ran` is the design's simulation, which the scene replays use and the page never sends; the design's example secrets,
 * agent and classified capability (security.json secrets, agent.capability, classified.source) are the tests' only.
 *
 *   isVault, secretsOf, usedSourceOf, vaultFindingsOf, rebindsOf, bindEditsOf, agentOf, modelSeesOf, piiWorldOf, classifiedOf
 *   drawVault(S, D)    vaultLensOf(S, D)    vaultStep(S, c, D)    requestOf(S, D, c) (what the page admits for a command)
 */
import { esc } from '../../sej/js/draw.js';
import { btn, icon } from '../../workbench/js/lens.js';
import { fill } from '../../sql/sql.js';
import { applySejEdits, circuitDocOfSej } from '../../sej/js/from-sej.js';
import { featureFindingsOf, specOfPart, telemetryOf } from '../../sej/js/feature.js';
import { codeOf } from '../../agent/js/syntax.js';
import { tile } from './lens.js';
import { absentTile, capTile, headOf, unreadOf } from './areas.js';
import { rowTile } from './art.js';
import { clockOf, runIdOf } from './engineering.js';
import { sha256 } from './sha256.js';
import { declOf, declsOf, runOf } from './declare.js';
import { findingsHtmlOf, fixtureView, revealHtmlOf, specHtmlOf, specLinkOf } from './declare-draw.js';

/** What this tab did in the vault, never a value: receipts by reference, uses read, the agent's turn, the edits kept. @param {any} S */
const V = (S) => ({ secrets: {}, uses: {}, turn: 0, ask: null, edits: [], refused: null, classified: false, from: 0, ...S.V });

/** Whether an area is the vault. @param {any} D @param {string | null} id */
export const isVault = (D, id) => !!id && D.kinds.areas[id]?.kind === 'vault';
/** The vault's area. @param {any} D */
const vaultArea = (D) => D.kinds.areas.order.find((/** @type {string} */ a) => isVault(D, a));
/** @param {string | null | undefined} t */
const when = (t) => (t ? String(t).replace('T', ' ').slice(0, 16) : '—');

/** The references as list-credential-references answered them, by reference; null where it has not. @param {any} D */
function readRefs(D) {
  const area = vaultArea(D);
  if (!D.engineering || (area && unreadOf(D, area))) return null;
  return Object.fromEntries((D.engineering.credentials ?? []).map((/** @type {any} */ c) => [c.reference, {
    version: c.version ?? null, stored: c.storedAt ?? null, by: c.storedBy ?? null, named: c.named ?? [], rotated: c.rotatedAt ?? null, revoked: c.revokedAt ?? null,
    scope: c.scope ?? null, sealed: c.sealed ?? null, etag: c.etag ?? null, read: true,
  }]));
}

/** Every secret the vault holds, by its reference: never its value. @param {any} S @param {any} D */
export function secretsOf(S, D) {
  const read = readRefs(D) ?? {}, kept = D.security.secrets ?? {}, now = V(S).secrets, uses = V(S).uses;
  // A reference a declaration names and the vault doesn't hold (read with no version) is no secret: it raises not-held.
  return [...new Set([...Object.keys(read), ...Object.keys(kept), ...Object.keys(now)])].filter((ref) => ref in kept || ref in now || read[ref].version != null).map((ref) => {
    const k = { named: [], scope: null, uses: null, ...kept[ref], ...read[ref], ...now[ref] };
    // A digest is the vault's: as the read or the receipt answers it. Only the design's simulation, which carries neither, works one out.
    const simulated = !read[ref] && !k.run;
    return {
      ...k, reference: ref, uses: uses[ref]?.uses ?? k.uses, usesUnread: uses[ref]?.code ?? null,
      etag: k.etag ?? (simulated && k.version != null ? `W/"${k.version}"` : null),
      sealed: k.sealed ?? (simulated ? `sha256:${sha256(`${ref}#${k.version}#${k.rotated ?? k.stored}`)}` : null),
      state: k.revoked ? 'revoked' : 'sealed',
    };
  });
}
/** @param {any} S @param {any} D @param {string} ref */
const secretOf = (S, D, ref) => secretsOf(S, D).find((x) => x.reference === ref) ?? null;

/** A capability's base source: a consumer's declaration, or (in the tests) the design's classified capability. @param {any} D @param {string} id */
const baseOf = (D, id) => declOf(D, id)?.source ?? (D.security.classifiedSource?.id === id ? D.security.classifiedSource : null);
/** A capability's source as it stands: the vault's and the dock's edits on it applied, in order. @param {any} S @param {any} D @param {string} id */
export const usedSourceOf = (S, D, id) => { const src = baseOf(D, id), mine = V(S).edits.filter((/** @type {any} */ e) => e.source === id); return src && mine.length ? applySejEdits({ [id]: src }, mine)[id] : src; };

/** The references a capability names (in its SEJ and its fixtures), the inputs its caller picks one with, and the steps that send them. @param {any} src @param {any} D */
export function namesOf(src, D) {
  const re = new RegExp(D.security.reference.pattern), out = new Set();
  /** @param {any} x */
  const walk = (x) => { if (typeof x === 'string' && x.startsWith('vault:') && re.test(x)) out.add(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  const picked = (src.given ?? []).filter((/** @type {any} */ g) => String(g.schema?.pattern ?? '').startsWith('^vault:')).map((/** @type {any} */ g) => g.name);
  const read = picked.filter((n) => JSON.stringify(src.steps).includes(`{"op":"path","path":"${n}"}`));
  walk(src.steps); for (const e of src.examples ?? []) for (const n of read) walk(e.given?.[n]);
  /** Each step field that sends a credential: the caller's pick, or a reference. */
  const sends = (src.steps ?? []).flatMap((/** @type {any} */ st) => Object.entries(st.expression?.fields ?? {}).filter(([, v]) => (/** @type {any} */ (v).op === 'path' && read.includes(/** @type {any} */ (v).path)) || (/** @type {any} */ (v).op === 'literal' && out.has(/** @type {any} */ (v).value))).map(([field]) => ({ step: st.name, field })));
  return { refs: [...out], read, sends };
}

/**
 * A capability rebound to a reference: each step field that sends the caller's pick, or a reference it can no longer use, sends the
 * reference bound in its step; the input the caller picked it with leaves its inputs, its spec and its fixtures. @param {any} D @param {any} src @param {string} ref
 */
export function bindEditsOf(D, src, ref) {
  const n = namesOf(src, D), edits = [];
  for (const st of src.steps ?? []) for (const [k, v] of Object.entries(st.expression?.fields ?? {})) if ((/** @type {any} */ (v).op === 'path' && n.read.includes(/** @type {any} */ (v).path)) || (/** @type {any} */ (v).op === 'literal' && n.refs.includes(/** @type {any} */ (v).value) && /** @type {any} */ (v).value !== ref)) edits.push({ source: src.id, change: `/steps/${st.name}/expression/fields/${k}`, to: { op: 'literal', value: ref } });
  for (const f of n.read) edits.push({ source: src.id, remove: `/given/${f}` });
  if (n.read.length) for (const e of src.examples ?? []) edits.push({ source: src.id, example: { ...e, given: Object.fromEntries(Object.entries(e.given ?? {}).filter(([k]) => !n.read.includes(k))) } });
  return edits;
}

/** Whether the references were read, so a reference no secret answers is one the vault doesn't hold. @param {any} D */
const known = (D) => !!D.security.secrets || readRefs(D) != null;

/**
 * Where a credential stands wrong: a capability names a reference the vault doesn't hold, one that is revoked, or one it isn't granted
 * (each only once the references, or the grants, are read); a step sends a reference its caller picks. @param {any} S @param {any} D
 * @returns {{ rule: string, cap: string, ref: string }[]}
 */
export function vaultFindingsOf(S, D) {
  const held = new Map(secretsOf(S, D).map((x) => [x.reference, x])), out = [], read = known(D);
  for (const d of declsOf(D)) {
    const src = usedSourceOf(S, D, d.id), n = namesOf(src, D);
    for (const ref of n.refs) {
      const x = held.get(ref);
      if (!x) { if (read) out.push({ rule: 'not-held', cap: d.id, ref }); continue; }
      if (x.state === 'revoked') out.push({ rule: 'revoked', cap: d.id, ref });
      else if (Array.isArray(x.scope) && !x.scope.includes(d.id)) out.push({ rule: 'out-of-scope', cap: d.id, ref });
    }
    for (const f of n.read) out.push({ rule: 'from-input', cap: d.id, ref: f });
  }
  return out;
}

/**
 * The repair of each capability a revoked secret leaves without a credential: the step that sends one bound to the replacement a person
 * sealed and granted it, with its proof (its findings gone, none raised, every fixture ending where it did). @param {any} S @param {any} D
 */
export function rebindsOf(S, D) {
  const fs = vaultFindingsOf(S, D), out = [], held = secretsOf(S, D);
  for (const cap of [...new Set(fs.filter((f) => f.rule === 'revoked').map((f) => f.cap))]) {
    const src = usedSourceOf(S, D, cap), by = held.filter((x) => x.state === 'sealed' && Array.isArray(x.scope) && x.scope.includes(cap) && !fs.some((f) => f.ref === x.reference)).at(-1);
    if (!by) continue;
    const edits = bindEditsOf(D, src, by.reference);
    const after = { ...S, V: { ...V(S), edits: [...V(S).edits, ...edits] } }, next = usedSourceOf(after, D, cap);
    const ends = (/** @type {any} */ x) => (x.examples ?? []).map((/** @type {any} */ e) => runOf(D, x, e).outcome).join();
    out.push({ cap, ref: by.reference, edits, before: src, after: next, holds: !vaultFindingsOf(after, D).some((f) => f.cap === cap) && ends(src) === ends(next) });
  }
  return out;
}

/**
 * The repair agent's session in the vault: the turns security.json orders, on the credential finding the person asked about (or the first
 * one standing): its capability, the step and field that send the credential, and the reference its fixtures name; its prompt written from
 * the finding, in surface.json's words. Null with no finding to ask about. @param {any} S @param {any} D
 */
export function agentOf(S, D) {
  const fs = vaultFindingsOf(S, D), ask = V(S).ask ?? fs[0]?.cap ?? null;
  if (!ask) return null;
  const src = usedSourceOf(S, D, ask);
  if (!src) return null;
  const n = namesOf(baseOf(D, ask), D), at = n.sends[0] ?? null, mine = fs.filter((f) => f.cap === ask);
  const W = D.surface.security;
  return {
    capability: ask, step: at?.step ?? null, field: at?.field ?? null, reference: n.refs[0] ?? null, turns: D.security.agent.turns,
    prompt: fill(W.agent.prompt, { cap: ask, findings: mine.map((f) => fill(W.rules[f.rule], f)).join(' ') }),
  };
}
/** The agent's binding, when proposed: the step sends the reference, never the caller's choice. @param {any} D @param {any} A */
const bindEditOf = (D, A) => bindEditsOf(D, baseOf(D, A.capability), A.reference);

/** What a model is handed for the capability the agent works on: each secret by its reference. @param {any} S @param {any} D @param {any} A */
export function modelSeesOf(S, D, A) {
  const src = usedSourceOf(S, D, A.capability), part = A.step ? specOfPart(src.feature, `operation:${A.step}`) : null;
  const run = src.examples?.[0] ? runOf(D, src, src.examples[0]) : null, call = run?.steps.find((/** @type {any} */ x) => x.name === A.step)?.calls?.[0];
  return { prompt: A.prompt, context: { finding: vaultFindingsOf(S, D).filter((x) => x.cap === A.capability), spec: part?.lines ?? [], sej: src.steps.find((/** @type {any} */ x) => x.name === A.step)?.expression ?? null, run: run ? { fixture: run.label, request: call?.request ?? null, outcome: run.outcome } : null, telemetry: src.feature ? telemetryOf(src.feature, src).signals.map((x) => x.name) : [] } };
}

/** Every capability the vault shows under classified data: each declaration that takes an input (and, in the tests, the design's classified capability). @param {any} D */
export const classifiedOf = (D) => [...declsOf(D).map((/** @type {any} */ d) => d.id), ...(D.security.classifiedSource ? [D.security.classifiedSource.id] : [])].filter((id, i, all) => all.indexOf(id) === i && (baseOf(D, id)?.given ?? []).length);
/** A field's class, as its schema says. @param {any} g */
const classOf = (g) => g.schema?.['x-classification'] ?? 'none';

/** A capability under classified data: its source as classified and redacted so far, and the classified-to-model finding still standing. @param {any} S @param {any} D @param {string} id */
export function piiWorldOf(S, D, id) {
  const src = usedSourceOf(S, D, id), f = src?.feature ? featureFindingsOf(src.feature, src).find((x) => x.rule === 'classified-to-model') : null;
  return { id, src, finding: f ?? null };
}
/** The design's classes for its classified capability, as schema edits (the tests' one-step classification). @param {any} D */
const designClassesOf = (D) => {
  const C = D.security.classified, src = D.security.classifiedSource;
  return Object.entries(C.classes).map(([f, cls]) => ({ source: src.id, change: `/given/${f}/schema`, to: { ...src.given.find((/** @type {any} */ g) => g.name === f).schema, 'x-classification': cls, ...(C.redact[f] ?? {}) } }));
};

// ------------------------------------------------------------------ the canvas

/** Findings drawn. @param {any} D @param {any[]} fs */
const findingsList = (D, fs) => (fs.length ? `<ul class="cn-proves" data-t="vault-findings">${fs.map((f) => `<li class="no" data-rule="${esc(f.rule)}">${icon('alert', 'tone-warn')}<span>${esc(fill(D.surface.security.rules[f.rule], f))}</span></li>`).join('')}</ul>` : '');
/** The references' absence, where list-credential-references has not answered: its command and why. @param {any} D */
const unreadNote = (D) => { const u = unreadOf(D, vaultArea(D)); return u && !D.security.secrets ? `<p class="ed-note" data-t="vault-unread">${icon('info')}${esc(fill(D.surface.engineering.runs.notYet, { command: u.command, why: u.why }))}</p>` : ''; };

/** The vault as a canvas: each secret a chip, the classified data beneath, the findings on top. @param {any} S @param {any} D */
export function drawVault(S, D) {
  const W = D.surface.security, fs = vaultFindingsOf(S, D);
  const chip = (/** @type {string} */ t, /** @type {string} */ g, /** @type {string} */ name, /** @type {string} */ sub, /** @type {string} */ cls) => btn(t, { sel: t }, `${icon(g)}<b class="mono">${esc(name)}</b><small>${esc(sub)}</small>`, `chip vt-chip ${cls}${S.sel === t ? ' on' : ''}`);
  const secrets = secretsOf(S, D).map((x) => chip(`cred:${x.reference}`, x.state === 'revoked' ? 'archive' : fs.some((f) => f.ref === x.reference) ? 'alert' : 'lock', x.reference, fill(W.chip, { version: x.version ?? '—', n: Array.isArray(x.scope) ? x.scope.length : '—', state: W.state[x.state] }), x.state));
  const cls = classifiedOf(D).map((id) => chip(`cls:${id}`, 'shield', id, fill(W.classChip, { n: (usedSourceOf(S, D, id)?.given ?? []).filter((/** @type {any} */ g) => classOf(g) !== 'none').length }), ''));
  return `<div class="vt-canvas" data-t="vault"><h3>${icon('lock')}${esc(W.title)}</h3><p class="ed-note">${esc(W.sub)}</p>${unreadNote(D)}${findingsList(D, fs)}<div class="vt-row"><span class="vt-l">${icon('key')}${esc(W.secrets)}</span><div class="vt-chips">${secrets.join('')}</div></div><div class="vt-row"><span class="vt-l">${icon('shield')}${esc(W.classes)}</span><div class="vt-chips">${cls.join('')}</div></div></div>`;
}

// ------------------------------------------------------------------ the lens

/** An action of the vault. @param {any} D @param {string} id @param {any} c @param {{ primary?: boolean, off?: boolean }} [o] */
const act = (D, id, c, o = {}) => { const A = D.surface.security.actions[id]; return btn(`act:${id}`, c, `${icon(A.glyph)}<span>${esc(A.word)}</span>`, `act${o.primary ? ' primary' : ''}`, !!o.off); };
/**
 * A masked field a value is typed into once: the field alone holds it (data-typed-only: the page steps only whether something is typed, and
 * a drawing in place keeps what was typed, workbench/js/morph.js), so no drawing carries it, and it is never kept after it is sent.
 * @param {any} W
 */
const masked = (W) => `<label class="fld"><span>${esc(W.value)}</span><input type="password" data-t="input:secret" data-form="secret" data-typed-only class="mono" placeholder="${esc(W.valueHint)}" autocomplete="new-password" spellcheck="false"></label>`;
/**
 * Whether a value is typed into the masked field: on the page, only that it is (secretTyped, stepped from the field); in a scene's replay,
 * the value it types. @param {any} f
 */
export const typedOf = (f) => !!f?.secretTyped || String(f?.secret ?? '').length > 0;
/** A value no read has answered yet: said as not read. @param {any} D */
const notRead = (D) => D.surface.catalogue.unread;

/** The vault's lens: a secret, a capability using one, a capability's classified data, or the vault itself; the agent's turns when asked. @param {any} S @param {any} D */
export function vaultLensOf(S, D) {
  const W = D.surface.security, sel = String(S.sel ?? ''), [kind, ...rest] = sel.split(':'), key = rest.join(':'), tiles = [], acts = [];
  let head = '', extra = '';
  const ed = S.editor?.vault ? vaultEditorOf(S, D) : '';
  const x = kind === 'cred' ? secretOf(S, D, key) : null;
  if (kind === 'cred' && x) {
    head = headOf({ glyph: x.state === 'revoked' ? 'archive' : 'lock', title: x.reference, sub: fill(W.secretSub, { provider: x.provider ?? '—' }), tone: x.state === 'revoked' ? 'red' : 'amber' });
    tiles.push(tile('v-value', { word: W.tiles.value, glyph: 'eye-off', value: W.never, sub: W.neverSub, tone: 'ok' }));
    tiles.push(tile('v-sealed', x.sealed ? { word: W.tiles.sealed, glyph: 'digest', value: x.sealed.slice(7, 19), sub: fill(W.tiles.etag, { etag: x.etag }), pop: `${x.sealed}\n${x.etag}` } : { word: W.tiles.sealed, glyph: 'digest', value: notRead(D), sub: x.etag ? fill(W.tiles.etag, { etag: x.etag }) : undefined }));
    tiles.push(tile('v-version', { word: W.tiles.version, glyph: 'history', value: x.version != null ? fill(W.tiles.versionN, x) : notRead(D), sub: fill(W.tiles.dates, { stored: when(x.stored), rotated: when(x.rotated) }), pop: `${when(x.stored)} · ${x.by ?? '—'}` }));
    tiles.push(tile('v-state', { word: W.tiles.state, glyph: x.state === 'revoked' ? 'archive' : 'lock', value: W.state[x.state], sub: x.revoked ? when(x.revoked) : undefined, tone: x.state === 'revoked' ? 'danger' : 'ok' }));
    if (Array.isArray(x.scope) && x.scope.length) tiles.push(rowTile('v-scope', { word: W.tiles.scope, glyph: 'connect', items: x.scope.map((/** @type {string} */ id) => ({ id, pic: icon(D.security.providers.includes(id) ? 'plug' : 'cube'), word: id, pop: W.scopeOf, go: { sel: `use:${id}` } })) }));
    else tiles.push(tile('v-scope', { word: W.tiles.scope, glyph: 'connect', value: Array.isArray(x.scope) ? W.noScope : notRead(D), tone: Array.isArray(x.scope) ? 'warn' : 'plain' }));
    const uses = Array.isArray(x.uses) ? x.uses : null;
    tiles.push(tile('v-uses', { word: W.tiles.uses, glyph: 'run', value: uses ? fill(W.tiles.usesN, { n: uses.length }) : notRead(D), sub: uses?.length ? when(uses.at(-1).at) : x.usesUnread ?? undefined, pop: uses ? uses.map((/** @type {any} */ u) => `${when(u.at)} · ${u.by} · ${u.step} · ${u.run} · ${u.outcome}`).join('\n') || W.noUses : undefined }));
    extra = `${findingsList(D, vaultFindingsOf(S, D).filter((f) => f.ref === key))}`;
    if (uses) extra += `<div class="fld" data-t="vault-uses"><span>${esc(W.usesTitle)}</span><table class="lk-table"><thead><tr>${W.usesHead.map((/** @type {string} */ h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${uses.map((/** @type {any} */ u) => `<tr><td>${esc(when(u.at))}</td><td>${esc(u.by)}</td><td>${esc(u.step)}</td><td class="mono">${esc(u.run)}</td><td>${esc(u.outcome)}</td></tr>`).join('') || `<tr><td colspan="5">${esc(W.noUses)}</td></tr>`}</tbody></table></div>`;
    const rs = rebindsOf(S, D);
    if (rs.length && (x.state === 'revoked' || rs.some((y) => y.ref === key))) {
      extra += `<div class="fld vt-draft" data-t="vault-repairs"><span>${icon('wand')}${esc(fill(W.repairs, { n: rs.length }))}</span>${rs.map((y) => `<div class="vt-repair" data-repair="${esc(y.cap)}"><b>${esc(fill(W.repair, y))}</b><div class="ac-pair">${y.edits.filter((e) => e.change).map((e) => `<figure>${codeOf(D.languages, y.before.steps.find((/** @type {any} */ s) => e.change.includes(`/steps/${s.name}/`)).expression.fields[e.change.split('/').at(-1)])}<figcaption>${esc(D.surface.editors.sej.before)}</figcaption></figure><figure>${codeOf(D.languages, e.to)}<figcaption>${esc(D.surface.editors.sej.after)}</figcaption></figure>`).join('')}</div><p class="ed-note">${icon(y.holds ? 'check-circle' : 'alert')}${esc(y.holds ? W.proof.rebind : W.proof.no)}</p></div>`).join('')}</div>`;
      acts.push(act(D, 'approve-all', { vaultApproveAll: true }, { primary: true, off: !rs.every((y) => y.holds) }));
    }
    if (x.state !== 'revoked') acts.push(act(D, 'rotate', { vaultEdit: 'rotate', key }, { primary: true }), act(D, 'grant', { vaultEdit: 'grant', key }), act(D, 'revoke', { vaultEdit: 'revoke', key }));
  } else if (kind === 'use') {
    // A capability using a credential: its spec, its SEJ, its fixture and its run's exchange hold the reference; the host puts the value in place.
    const src = usedSourceOf(S, D, key), n = src ? namesOf(src, D) : null, at = n?.sends[0] ?? null, ref = n?.refs[0] ?? null, s = ref ? secretOf(S, D, ref) : null, E = D.security.exchange;
    head = headOf({ glyph: 'cube', title: key, sub: W.useSub, tone: 'blue' });
    if (src) {
      const run = src.examples?.[0] ? runOf(D, src, src.examples[0]) : null, call = run?.steps.find((/** @type {any} */ st) => st.name === at?.step)?.calls?.[0];
      extra = `${specLinkOf(S, D, src.feature)}${at ? revealHtmlOf(D, circuitDocOfSej(src), `operation:${at.step}`, src.feature, key) : ''}${run ? fixtureView(D, run) : ''}`;
      if (at) extra += `<div class="fld vt-exchange" data-t="vault-exchange"><span>${icon('connect')}${esc(W.exchange.title)}</span><ol class="eg-steps"><li><b>${esc(fill(W.exchange.sent, { cap: key, step: at.step }))}</b>${codeOf(D.languages, call?.request ?? null)}</li><li><b>${esc(fill(W.exchange.host, { ref: ref ?? '—', version: s?.version ?? '—', header: E.header, scheme: E.scheme }))}</b><code class="mono">${esc(`${E.header}: ${E.scheme} ${E.mask}`)}</code></li><li><b>${esc(fill(W.exchange.answered, { status: call?.answer?.status ?? '—' }))}</b></li></ol><p class="ed-note">${icon('eye-off')}${esc(W.exchange.never)}</p></div>`;
      acts.push(act(D, 'run', { vaultRun: key }, { primary: true, off: !s || s.state === 'revoked' }));
    }
  } else if (kind === 'cls') {
    const P = piiWorldOf(S, D, key), src = P.src, needs = D.security.classified?.needs ?? [];
    head = headOf({ glyph: 'shield', title: key, sub: W.classSub, tone: P.finding ? 'red' : 'blue' });
    if (src) {
      const doc = circuitDocOfSej(src), model = src.steps.find((/** @type {any} */ s) => s.provider === 'ask-model') ?? null;
      for (const g of src.given) tiles.push(tile(`c-${g.name}`, { word: g.name, glyph: W.class[classOf(g)].glyph, value: W.class[classOf(g)].word, tone: ['pii', 'phi'].includes(classOf(g)) ? 'warn' : 'plain', pop: JSON.stringify(g.schema) }));
      for (const nd of needs) tiles.push(tile(`c-need:${nd.id}`, { word: W.needWord, glyph: 'info', value: nd.id, sub: nd.what, pop: nd.what }));
      const contract = { type: 'object', required: src.given.map((/** @type {any} */ g) => g.name), properties: Object.fromEntries(src.given.map((/** @type {any} */ g) => [g.name, g.schema])) };
      extra = `${specHtmlOf(D, src.feature)}<div class="fld" data-t="pii-contract"><span>${esc(fill(W.contract, { contract: src.feature?.input.contract ?? '—' }))}</span>${codeOf(D.languages, contract)}</div>${model ? revealHtmlOf(D, doc, `operation:${model.name}`, src.feature, key) : ''}${findingsHtmlOf(D, { id: key }, src)}`;
      if (model && src.examples?.[0]) {
        // What the model receives: the request a fixture composes, a classified input only redacted; until then, only the finding.
        const call = runOf(D, src, src.examples[0]).steps.find((/** @type {any} */ s) => s.name === model.name)?.calls?.[0];
        extra += P.finding ? `<p class="ed-note" data-t="pii-withheld">${icon('eye-off')}${esc(fill(W.withheld, P.finding.vars))}</p>` : `<div class="fld" data-t="pii-model"><span>${icon('chat')}${esc(fill(W.receives, { step: model.name, fixture: src.examples[0].label }))}</span>${codeOf(D.languages, call?.request ?? null)}</div>`;
        if (!P.finding) extra += `<div class="fld" data-t="pii-fixtures">${src.examples.map((/** @type {any} */ e) => fixtureView(D, runOf(D, src, e))).join('')}</div>`;
      }
      if (src.feature) extra += `<div class="fld" data-t="pii-telemetry"><span>${esc(W.telemetry)}</span><ul class="cn-proves">${telemetryOf(src.feature, src).signals.map((s) => `<li>${icon('measure')}<code>${esc(s.name)}</code></li>`).join('')}</ul></div>`;
      if (D.security.classified?.synthetic && key === D.security.classifiedSource?.id) extra += `<p class="ed-note">${icon('info')}${esc(D.security.classified.synthetic)}</p>`;
      acts.push(act(D, 'classify', { vaultEdit: 'classify', key }, { primary: !P.finding }));
      if (P.finding) acts.push(act(D, 'redact', { repair: { open: true, at: key } }, { primary: true }));
    }
  } else {
    head = headOf({ glyph: 'lock', title: W.title, sub: W.sub, tone: 'amber' });
    tiles.push(tile('v-canonical', { word: W.canonical, glyph: 'contract', value: `${D.security.canonical.repo} · ${D.security.canonical.file}`, pop: D.security.canonical.holds.join('\n') }));
    // As every area: its read still reading or what it answered, and each command it calls, with whether a published read serves it.
    const u = unreadOf(D, vaultArea(D));
    if (u) tiles.push(absentTile(D, u));
    for (const id of D.kinds.areas[vaultArea(D)].capabilities) tiles.push(capTile(D, id));
    extra = `${unreadNote(D)}${findingsList(D, vaultFindingsOf(S, D))}<div class="fld"><span>${esc(W.own)}</span>${D.security.capabilities.map((/** @type {string} */ id) => specLinkOf(S, D, D.features[id])).join('')}</div>`;
    acts.push(act(D, 'add', { vaultEdit: 'add' }, { primary: true }), act(D, 'agent', { vaultTurn: 1 }, { off: !agentOf(S, D) }));
  }
  return `<section class="lens eg-lens" aria-label="${esc(D.surface.lens.aria)}">${head}${turnsOf(S, D)}<div class="tiles">${tiles.join('')}</div>${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}${ed}${extra}</section>`;
}

/** The vault's editors: a secret added, a value rotated, a grant, a revocation, a capability's fields classified. @param {any} S @param {any} D */
function vaultEditorOf(S, D) {
  const W = D.surface.security, E = W.editors[S.editor.vault], key = S.editor.key, f = S.form ?? {}, x = key && S.editor.vault !== 'classify' ? secretOf(S, D, key) : null;
  const foot = (/** @type {string} */ t, /** @type {any} */ c, /** @type {boolean} */ off) => `<div class="ed-foot">${btn('cancel', { cancel: true }, `<span>${esc(D.surface.editors.cancel)}</span>`, 'act ghost')}${btn(t, c, `${icon(E.glyph)}<span>${esc(E.ok)}</span>`, 'act primary', off)}</div>`;
  const body = [`<h3>${icon(E.glyph)}${esc(fill(E.title, { ref: key ?? '', cap: key ?? '', version: x?.version ?? 0 }))}</h3><p class="ed-note">${icon(S.editor.vault === 'classify' ? 'shield' : 'eye-off')}${esc(fill(E.note, { ref: key ?? '', etag: x?.etag ?? '' }))}</p>`];
  const ref = String(f.vref ?? '').trim(), okRef = new RegExp(D.security.reference.pattern).test(ref) && !secretOf(S, D, ref);
  if (S.editor.vault === 'add') body.push(`<label class="fld"><span>${esc(E.reference)}</span><input data-t="input:vref" data-form="vref" value="${esc(f.vref ?? '')}" class="mono" spellcheck="false"></label>`, masked(E), foot('seal', { vaultSeal: true }, !okRef || !typedOf(f)));
  if (S.editor.vault === 'rotate') body.push(masked(E), foot('store', { vaultStore: key }, !typedOf(f)));
  if (S.editor.vault === 'grant') body.push(`<div class="fld"><span>${esc(E.scope)}</span><div class="opts">${[...D.security.providers, ...declsOf(D).map((/** @type {any} */ d) => d.id)].map((id) => btn(`opt:scope:${id}`, { opt: { name: `scope:${id}`, value: f[`scope:${id}`] === 'yes' ? 'no' : 'yes' } }, `${icon(D.security.providers.includes(id) ? 'plug' : 'cube')}<span>${esc(id)}</span>`, `opt${f[`scope:${id}`] === 'yes' ? ' on' : ''}`)).join('')}</div></div>`, foot('grant', { vaultGrant: key }, !Object.entries(f).some(([k, v]) => k.startsWith('scope:') && v === 'yes')));
  if (S.editor.vault === 'revoke') body.push(findingsList(D, vaultFindingsOf({ ...S, V: { ...V(S), secrets: { ...V(S).secrets, [key]: { ...V(S).secrets[key], revoked: 'now' } } } }, D).filter((y) => y.ref === key)), foot('revoke', { vaultRevoke: key }, false));
  if (S.editor.vault === 'classify') {
    // Each field's class and, for personal or health information, how a model reads it: the engine's enums (sej-source), the words surface.json's.
    const src = usedSourceOf(S, D, key), C = W.class, R = E.redacts;
    for (const g of src?.given ?? []) {
      const now = f[`class:${g.name}`] ?? classOf(g), red = f[`redact:${g.name}`] ?? g.schema?.['x-redact'] ?? 'digest';
      body.push(`<div class="fld" data-field="${esc(g.name)}"><span><b class="mono">${esc(g.name)}</b> · ${esc(E.class)}</span><div class="opts">${Object.keys(C).filter((k) => k !== 'none').map((k) => btn(`opt:class:${g.name}:${k}`, { opt: { name: `class:${g.name}`, value: k } }, `${icon(C[k].glyph)}<span>${esc(C[k].word)}</span>`, `opt${now === k ? ' on' : ''}`)).join('')}</div>${['pii', 'phi'].includes(now) ? `<span>${esc(E.redact)}</span><div class="opts">${Object.keys(R).map((k) => btn(`opt:redact:${g.name}:${k}`, { opt: { name: `redact:${g.name}`, value: k } }, `<span>${esc(R[k])}</span>`, `opt${red === k ? ' on' : ''}`)).join('')}</div>` : ''}</div>`);
    }
    body.push(foot('classify', { vaultClassify: key }, !Object.keys(f).some((k) => k.startsWith('class:'))));
  }
  return `<div class="editor" data-editor="vault-${esc(S.editor.vault)}">${body.join('')}</div>`;
}

/** The repair agent's turns in the vault: its turns so far, a person's turn marked and the cursor stopped there, what a model can see, and the vault's refusal. @param {any} S @param {any} D */
function turnsOf(S, D) {
  const A = agentOf(S, D), W = D.surface.security.agent, k = V(S).turn;
  if (!k || !A) return '';
  const said0 = (/** @type {any} */ t) => fill(W.turns[t.kind], { cap: A.capability, step: A.step ?? '—', ref: A.reference ?? '—', code: V(S).refused ?? D.security.refusal.code, by: D.security.refusal.by });
  const turns = A.turns.slice(0, k).map((/** @type {any} */ t, /** @type {number} */ i) => {
    const more = t.kind === 'propose' && A.reference ? codeOf(D.languages, bindEditOf(D, A)[0]?.to ?? null) : t.kind === 'read-value' && V(S).refused ? `<p class="sev-need" data-t="vault-refused">${icon('lock')}<b>${esc(V(S).refused)}</b> ${esc(W.refusedWhy)}</p>` : '';
    return `<li class="vt-turn by-${t.by}${i === k - 1 ? ' now' : ''}" data-turn="${esc(t.id)}">${icon(t.by === 'person' ? 'user' : 'wand')}<b>${esc(t.by === 'person' ? W.person : W.agent)}</b><span>${esc(said0(t))}</span>${more}</li>`;
  });
  const cur = A.turns[k - 1], x = A.reference ? secretOf(S, D, A.reference) : null;
  const waits = cur?.by === 'person' && !(cur.kind === 'enter' ? !!x : cur.kind === 'grant' ? !!(Array.isArray(x?.scope) && x.scope.includes(A.capability)) : (x?.version ?? 0) > V(S).from);
  const next = k < A.turns.length ? btn('agent:next', { vaultTurn: k + 1 }, `${icon(waits ? 'user' : 'play')}<span>${esc(waits ? W.waits : W.next)}</span>`, 'act primary', waits) : '';
  const seen = modelSeesOf(S, D, A);
  return `<aside class="vt-dock" data-t="agent-dock"><h4>${icon('wand')}${esc(fill(W.title, { cap: A.capability }))}</h4><ol>${turns.join('')}</ol>${next}<div class="fld" data-t="model-sees"><span>${icon('eye')}${esc(W.sees)}</span><pre class="ac-gherkin">${esc(seen.prompt)}</pre>${codeOf(D.languages, seen.context)}</div></aside>`;
}

// ------------------------------------------------------------------ what the page admits, and the one step

/**
 * The command the page admits for a vault command, and its request, or null where it admits none. A value goes only into the request that
 * stores or rotates it, never anywhere else; a write carries the ETag it read. The page hands it the value from the masked field as it sends
 * (`value`); a scene's replay has typed it into the form. @param {any} S @param {any} D @param {any} c @param {string} [value]
 */
export function requestOf(S, D, c, value = String(S.form?.secret ?? '')) {
  const C = D.security.capabilities, by = (/** @type {RegExp} */ re) => C.find((/** @type {string} */ id) => re.test(id));
  if (c.vaultSeal) return { command: by(/^store-/), request: { reference: String(S.form?.vref ?? '').trim(), value } };
  if (c.vaultStore) return { command: by(/^rotate-/), request: { reference: c.vaultStore, value, ifMatch: secretOf(S, D, c.vaultStore)?.etag ?? '' } };
  if (c.vaultGrant) { const x = secretOf(S, D, c.vaultGrant); return { command: by(/^grant-/), request: { reference: c.vaultGrant, scope: [...new Set([...(Array.isArray(x?.scope) ? x.scope : []), ...Object.entries(S.form ?? {}).filter(([k, y]) => k.startsWith('scope:') && y === 'yes').map(([k]) => k.slice(6))])] } }; }
  if (c.vaultRevoke) return { command: by(/^revoke-/), request: { reference: c.vaultRevoke, ifMatch: secretOf(S, D, c.vaultRevoke)?.etag ?? '' } };
  if (c.vaultTurn) { const A = agentOf(S, D), t = A?.turns[c.vaultTurn - 1]; return t?.kind === 'read-value' && A?.reference ? { command: D.security.refusal.by, request: { reference: A.reference } } : null; }
  return null;
}
/** The vault's read of a secret's uses: its command and the parameters of its route. @param {any} D @param {string} ref */
export const usesReadOf = (D, ref) => ({ command: D.security.capabilities.find((/** @type {string} */ id) => /-uses$/.test(id)), params: { reference: ref } });

/**
 * The vault's commands; null for any other. The value typed is in the form only until its request is sent, and the form is emptied with
 * it. A command carrying `ran` (the run the page admitted) folds in what it answered; without it, the design's simulation.
 * @param {any} S @param {any} c @param {any} D
 */
export function vaultStep(S, c, D) {
  const v = V(S), at = clockOf(D, S.n), Tw = D.surface.security.toasts, a = c.ran?.answer ?? null;
  const put = (/** @type {string} */ ref, /** @type {any} */ x) => ({ ...v, secrets: { ...v.secrets, [ref]: { ...(D.security.secrets?.[ref] ?? {}), ...v.secrets[ref], ...x } } });
  if (c.vaultEdit) return { ...S, editor: { vault: c.vaultEdit, key: c.key ?? null }, form: {} };
  if (c.vaultUses) return { ...S, V: { ...v, uses: { ...v.uses, [c.vaultUses]: c.read } } };
  if (c.vaultSeal) {
    const ref = String(a?.reference ?? S.form.vref).trim();
    const x = a ? { version: a.version, stored: a.storedAt, etag: a.etag ?? null, sealed: a.sealed ?? null, run: c.ran.run, by: null, scope: [], uses: [] } : { provider: D.security.providers[0], version: 1, stored: at, by: 'person', scope: [], uses: [] };
    return { ...S, V: put(ref, x), editor: null, form: {}, sel: `cred:${ref}`, toast: fill(Tw.sealed, { ref }) };
  }
  if (c.vaultStore) {
    const x = secretOf(S, D, c.vaultStore), version = a ? a.version : (x?.version ?? 0) + 1;
    return { ...S, V: put(c.vaultStore, a ? { version, rotated: a.rotatedAt, etag: a.etag ?? null, sealed: a.sealed ?? null, run: c.ran.run } : { version, rotated: at }), editor: null, form: {}, toast: fill(Tw.rotated, { ref: c.vaultStore, version }) };
  }
  if (c.vaultGrant) {
    const x = secretOf(S, D, c.vaultGrant), scope = a ? a.scope : [...new Set([...(Array.isArray(x?.scope) ? x.scope : []), ...Object.entries(S.form).filter(([k, y]) => k.startsWith('scope:') && y === 'yes').map(([k]) => k.slice(6))])];
    return { ...S, V: put(c.vaultGrant, { scope, ...(a ? { run: c.ran.run } : {}) }), editor: null, form: {}, toast: fill(Tw.granted, { ref: c.vaultGrant, n: scope.length }) };
  }
  if (c.vaultRevoke) return { ...S, V: put(c.vaultRevoke, { revoked: a ? a.revokedAt : at, ...(a ? { run: c.ran.run } : {}) }), editor: null, form: {}, toast: fill(Tw.revoked, { ref: c.vaultRevoke }) };
  if (c.vaultRun) {
    const src = usedSourceOf(S, D, c.vaultRun), n = namesOf(src, D), ref = n.refs[0], x = ref ? secretOf(S, D, ref) : null;
    if (!x) return S;
    const run = c.ran ? c.ran.run : runIdOf(`${c.vaultRun}|${x.version}|${S.n}`).slice(0, 8), outcome = c.ran ? (a?.outcome ?? a?.status ?? c.ran.code) : runOf(D, src, src.examples[0]).outcome;
    return { ...S, V: put(ref, { uses: [...(Array.isArray(x.uses) ? x.uses : []), { by: c.vaultRun, step: n.sends[0]?.step ?? '—', run, at: c.ran?.at ?? at, outcome }] }), toast: fill(Tw.ran, { cap: c.vaultRun, run }) };
  }
  if (c.vaultTurn) {
    const A = agentOf(S, D);
    if (!A) return S;
    const t = A.turns[c.vaultTurn - 1], x = A.reference ? secretOf(S, D, A.reference) : null;
    // The vault's refusal of a value read: as the read the page admitted answered it, or, in the design's simulation, its code.
    const refused = t.kind === 'read-value' ? (c.ran ? c.ran.code ?? a?.status ?? null : D.security.refusal.code) : v.refused;
    return { ...S, view: 'area', area: vaultArea(D), sel: t.by !== 'person' ? `use:${A.capability}` : x ? `cred:${A.reference}` : null, editor: null, form: {}, V: { ...v, ask: A.capability, turn: c.vaultTurn, from: t.by === 'person' ? x?.version ?? 0 : v.from, edits: t.kind === 'propose' && A.reference ? [...v.edits, ...bindEditOf(D, A)] : v.edits, refused } };
  }
  if (c.vaultApproveAll) return { ...S, V: { ...v, edits: [...v.edits, ...rebindsOf(S, D).flatMap((y) => y.edits)] }, toast: Tw.rebound };
  if (c.vaultClassify === true) return D.security.classified ? { ...S, V: { ...v, classified: true, edits: [...v.edits, ...designClassesOf(D)] } } : S;
  if (c.vaultClassify) {
    // The person's classes: each an SEJ edit on the field's schema, the spec and the contract following it, kept until it is authored.
    const src = usedSourceOf(S, D, c.vaultClassify), f = S.form ?? {};
    const edits = (src?.given ?? []).filter((/** @type {any} */ g) => f[`class:${g.name}`]).map((/** @type {any} */ g) => {
      const cls = f[`class:${g.name}`], { 'x-redact': _r, 'x-redact-classes': _c, ...rest } = g.schema ?? {};
      return { source: c.vaultClassify, change: `/given/${g.name}/schema`, to: { ...rest, 'x-classification': cls, ...(['pii', 'phi'].includes(cls) && (f[`redact:${g.name}`] ?? 'digest') === 'mask' ? { 'x-redact': 'mask' } : {}) } };
    });
    return { ...S, V: { ...v, edits: [...v.edits, ...edits] }, editor: null, form: {} };
  }
  return null;
}

/**
 * What the tab keeps of the vault's and the dock's work in its session storage, until it is authored: the SEJ edits, the commands' sources and
 * what the agent learned, the repairs it opened, and the Lifecycle's applied repairs. Never a secret's value: the form a value is typed into is
 * not kept. Null when there is nothing to keep. @param {any} S
 */
export const keptEditsOf = (S) => {
  const k = { edits: V(S).edits, sources: S.sources ?? {}, learned: S.R?.learned ?? [], items: S.R?.items ?? {}, applied: S.L?.applied ?? [] };
  return k.edits.length || Object.keys(k.sources).length || k.learned.length || k.applied.length ? k : null;
};
