// @ts-check
/**
 * What a line about a codebase whose functions become capabilities opens onto, as the coding agent design draws it, the
 * platform's own: the graph of files the code the person starts from imports, and every function of them weighed by what it does (the
 * vocabulary's effects and verdicts, agent/data/transform.json); the functions a capability stands in for, replaced by calls of their
 * capabilities; and the codebase's own tests, run on its code as it was and as replaced; and the pull request that proposes the change
 * where the code lives. Icons are the guides: each verdict, effect and module is drawn by its glyph, and says what it stands for in a popup
 * on hover or keyboard focus.
 *
 * Everything is read from the outputs of the runs the line names: the repository reading (object.repo, contracts/repository.schema.json),
 * the proposal (object.proposal, contracts/proposal.schema.json) and the tests' run (object.ran, or the proposal's, contracts/code-run.schema.json),
 * each asked for through ctx.read once the line is opened or shown. The page reads no code and replaces none: the replacement is the
 * proposal's. Nothing here names a language, a file, an effect, a verdict or a capability. Pure.
 *
 *   REUSE_KINDS            the kinds of object this module answers for
 *   reuseNode(o, ctx)      the first answer and its relations; ctx: { W, L, key, read(as, run), wait(run) }
 */
import { icon, fill, rel, p, kv, ul, guide } from './parts.js';
import { codeOf, textOf, languageOf, valuesOf } from './syntax.js';
import { revisionOf, fileOf, fileView } from './repo.js';
import { revisionAt, short } from './group.js';
import { esc } from '../../sej/js/draw.js';

export const REUSE_KINDS = new Set(['graph', 'members', 'replace', 'tests', 'proposal']);

/** The unit a file is, as the reading names it: its path without its extension. @param {string} f */
const unitOf = (f) => f.replace(/\.[^./]+$/, '');
/** @param {string} key */
const moduleOf = (key) => key.slice(0, key.lastIndexOf('.'));
/** @param {string} key */
const nameOf = (key) => key.slice(key.lastIndexOf('.') + 1);
/** A file's name. @param {string} f */
const base = (f) => String(f).split('/').pop() ?? f;

/** The graph of files the start imports: each module at its distance from the start, in the reading's order. @param {any} R @param {any} r */
function graphOf(R, r) {
  const start = unitOf(R.start), imports = r.imports ?? {};
  /** @type {Map<string, number>} */
  const depth = new Map([[start, 0]]);
  for (const queue = [start]; queue.length;) {
    const u = /** @type {string} */ (queue.shift());
    for (const v of imports[u] ?? []) if (!depth.has(v)) { depth.set(v, /** @type {number} */ (depth.get(u)) + 1); queue.push(v); }
  }
  const fileOfUnit = new Map(R.files.map((/** @type {any} */ f) => [unitOf(f.path), f.path]));
  const importedBy = (/** @type {string} */ u) => Object.keys(imports).filter((x) => depth.has(x) && imports[x].includes(u));
  const columns = [...new Set(depth.values())].sort((a, b) => a - b).map((d) => [...depth].filter(([, x]) => x === d).map(([u]) => ({ unit: u, file: fileOfUnit.get(u) ?? '', imports: imports[u] ?? [], importedBy: importedBy(u), members: (r.members ?? []).filter((/** @type {any} */ m) => moduleOf(m.member) === u) })));
  return { start, depth, columns, modules: depth.size };
}

/** The verdicts, in the vocabulary's order, each with the functions it holds. @param {any} T @param {any} r */
const verdictsOf = (T, r) => Object.entries(T.verdicts).map(([id, v]) => ({ id, ...(/** @type {any} */ (v)), members: (r.members ?? []).filter((/** @type {any} */ m) => m.verdict === id) }));

/**
 * The program the reading made of each function, by the function: the narrowest function every construct of the program is inside.
 * @param {any} R @param {any} r @returns {Map<string, string>}
 */
function madeOf(R, r) {
  const made = new Map();
  for (const id of R.programs) {
    const cs = r.constructs.filter((/** @type {any} */ c) => c.program === id);
    const holds = (/** @type {any} */ m) => cs.length > 0 && cs.every((/** @type {any} */ c) => c.file === m.file && m.line <= c.lines[0] && c.lines[1] <= (m.end ?? m.line));
    const m = (r.members ?? []).filter(holds).sort((/** @type {any} */ x, /** @type {any} */ y) => ((x.end ?? x.line) - x.line) - ((y.end ?? y.line) - y.line))[0];
    if (m) made.set(m.member, id);
  }
  return made;
}

/** A list of functions by name, each where it is. @param {any[]} ms */
const namesOf = (ms) => `<p class="ca-names">${ms.map((m) => `<code title="${esc(`${m.file}:${m.line}`)}">${esc(short(m.member))}</code>`).join(' ')}</p>`;

/** A function's effects, each its guide: what it is, the rule that found it, and the function it was carried from. @param {any} ctx @param {any} m */
function effectGuides(ctx, m) {
  const W = ctx.W.surface.reuse.members, T = ctx.W.transform;
  return m.effects.map((/** @type {any} */ e) => { const E = T.effects[e.effect]; return E ? guide(E.glyph, E.word, `${E.says} ${fill(e.via ? W.via : W.byRule, { rule: e.rule, via: e.via ? short(e.via) : '' })}`) : ''; }).join('');
}

/** What an effect is said with in SEJ, or that it keeps a function code. @param {any} W @param {any} E */
const keeps = (W, E) => (E.operators?.length ? fill(W.sejSays, { operators: E.operators.join(', ') }) : W.staysCode);

/**
 * A line about a codebase whose functions become capabilities: the first answer, and its relations.
 * @param {any} o @param {any} ctx @returns {{ body: string, more: { id: string, word: string, node: () => any }[] } | null}
 */
export function reuseNode(o, ctx) {
  const R = ctx.read('repository', o.repo);
  if (!R) return ctx.wait(o.repo);
  const T = ctx.W.transform, W = ctx.W.surface.reuse, n = revisionOf(R, o), r = revisionAt(R, n);
  if (!r) return { body: p(fill(ctx.W.surface.inspect.missingRevision, { n })), more: [] };
  const file = (/** @type {string} */ path, /** @type {number[]} */ span) => fileView(ctx, R, path, span);
  const tests = r.tests ?? R.tests;
  switch (o.kind) {
    case 'graph': {
      const g = graphOf(R, r), V = verdictsOf(T, r);
      const tick = (/** @type {any} */ m) => `<i class="ca-tick v-${esc(m.verdict)}"></i>`;
      const legend = V.map((v) => `<span class="ca-legend-i"><i class="ca-tick v-${esc(v.id)}"></i>${esc(v.word)}</span>`).join('');
      const tile = (/** @type {any} */ x) => {
        const best = V.find((v) => x.members.some((/** @type {any} */ m) => m.verdict === v.id)) ?? V.at(-1);
        const counts = V.filter((v) => x.members.some((/** @type {any} */ m) => m.verdict === v.id)).map((v) => fill(W.graph.count, { n: x.members.filter((/** @type {any} */ m) => m.verdict === v.id).length, word: v.word.toLowerCase() })).join(' · ');
        const says = [counts || W.graph.noMembers, x.imports.length ? fill(W.graph.imports, { list: x.imports.map(base).join(', ') }) : W.graph.importsNone, x.importedBy.length ? fill(W.graph.importedBy, { list: x.importedBy.map(base).join(', ') }) : ''].filter(Boolean).join(' ');
        // The tile is a link to what its module does: the relation below, opened where the line is.
        const k = `${ctx.key}/m-${base(x.unit)}`;
        const go = ctx.key && x.file ? ` data-t="mod:${esc(k)}" data-cmd="${esc(JSON.stringify({ open: k }))}" role="button"` : '';
        return `<div class="ca-mod v-${esc(best?.id ?? '')}" tabindex="0"${go}>${icon(best?.glyph ?? 'file', 'wb-i-sm')}<b>${esc(base(x.file || x.unit))}</b><span class="ca-ticks" aria-hidden="true">${x.members.map(tick).join('')}</span><span class="ca-guide-pop" role="tooltip"><b>${esc(fill(W.graph.tile, { file: x.file || x.unit, n: x.members.length }))}</b>${esc(says)}</span></div>`;
      };
      const head = (/** @type {number} */ d) => (d === 0 ? W.graph.start : d === 1 ? W.graph.direct : fill(W.graph.deeper, { n: d }));
      const others = R.files.filter((/** @type {any} */ f) => !g.depth.has(unitOf(f.path)) && !tests.includes(f.path));
      const f = { start: base(R.start), modules: g.modules, members: (r.members ?? []).length };
      return {
        body: `${p(fill(W.graph.lede, f))}<p class="ca-legend">${legend}</p><div class="ca-graph" role="group" aria-label="${esc(fill(W.graph.aria, f))}">${g.columns.map((col, d) => `<section class="ca-graph-col"><h4>${esc(head(d))}</h4>${col.map(tile).join('')}</section>`).join('')}</div>`,
        more: [
          ...g.columns.flat().filter((x) => x.file).map((x) => rel(`m-${base(x.unit)}`, fill(W.graph.open, { file: base(x.file) }), () => ({
            body: x.members.length ? `<table class="ca-table"><thead><tr><th>${esc(W.members.member)}</th><th>${esc(W.members.verdict)}</th><th>${esc(W.members.does)}</th></tr></thead><tbody>${x.members.map((/** @type {any} */ m) => { const v = T.verdicts[m.verdict]; return `<tr><td><code>${esc(nameOf(m.member))}</code> <span class="ca-quiet">${m.line}</span></td><td>${v ? guide(v.glyph, v.word, v.says) : esc(m.verdict)}</td><td><span class="ca-guides ca-guides-row">${effectGuides(ctx, m) || `<span class="ca-quiet">${esc(W.members.none)}</span>`}</span></td></tr>`; }).join('')}</tbody></table>` : p(W.graph.noMembers),
            more: [rel('source', fill(W.graph.source, { file: base(x.file) }), () => ({ body: file(x.file), more: [] }))],
          }))),
          ...(others.length ? [rel('rest', fill(W.graph.rest, { n: others.length }), () => ({ body: `${p(W.graph.restSays)}${ul(others.map((/** @type {any} */ x) => `<code>${esc(x.path)}</code>`))}`, more: [] }))] : []),
          ...(tests.length ? [rel('tests', fill(W.graph.tests, { n: tests.length }), () => ({ body: `${p(W.graph.testsSay)}${tests.map((/** @type {string} */ x) => file(x)).join('')}`, more: [] }))] : []),
        ],
      };
    }
    case 'members': {
      const V = verdictsOf(T, r), made = madeOf(R, r), all = r.members ?? [];
      const tiles = V.map((v) => `<div class="ca-verdict v-${esc(v.id)}" tabindex="0">${icon(v.glyph, 'wb-i')}<b>${v.members.length}</b><span>${esc(v.word)}</span><span class="ca-guide-pop" role="tooltip"><b>${esc(v.word)}</b>${esc(v.says)}</span></div>`).join('');
      const counted = Object.entries(T.effects).map(([id, E]) => ({ id, E: /** @type {any} */ (E), n: all.filter((/** @type {any} */ m) => m.effects.some((/** @type {any} */ e) => e.effect === id)).length })).filter((x) => x.n);
      const effects = counted.map((x) => guide(x.E.glyph, fill(W.members.effect, { word: x.E.word, n: x.n }), `${x.E.says} ${keeps(W.members, x.E)}${x.E.carries === true ? ` ${W.members.carries}` : ''}`, `<small>${x.n}</small>`)).join('');
      // The verdict whose functions the reading made capabilities of, and the others in the vocabulary's order.
      const becomes = V.find((v) => v.members.some((/** @type {any} */ m) => made.has(m.member))) ?? null;
      const caps = becomes?.members ?? [];
      const rows = caps.map((/** @type {any} */ m) => `<tr><td>${icon(becomes?.glyph ?? 'cube', 'wb-i-xs')} <code>${esc(short(m.member))}</code></td><td><span class="ca-quiet">${esc(`${m.file}:${m.line}`)}</span></td><td>${m.calledBy.map((/** @type {string} */ u) => `<code>${esc(base(u))}</code>`).join(', ')}</td><td>${m.params.map((/** @type {string} */ x) => `<code>${esc(x)}</code>`).join(', ')}</td><td>${made.has(m.member) ? `<b>${esc(made.get(m.member))}</b>` : ''}</td></tr>`).join('');
      /** Functions grouped by the first effect of theirs that says or keeps them as these do. @param {any[]} ms @param {boolean} sej */
      const byEffect = (ms, sej) => Object.entries(T.effects).filter(([, E]) => !!(/** @type {any} */ (E).operators?.length) === sej)
        .map(([id, E]) => ({ id, E: /** @type {any} */ (E), ms: ms.filter((m) => m.effects.find((/** @type {any} */ e) => !!T.effects[e.effect]?.operators?.length === sej)?.effect === id) })).filter((x) => x.ms.length);
      const grouped = (/** @type {any[]} */ groups) => groups.map((x) => `<div class="ca-eff-group"><p class="ca-eff-h">${guide(x.E.glyph, x.E.word, x.E.says)}<b>${esc(fill(W.members.effect, { word: x.E.word, n: x.ms.length }))}</b>${x.E.operators?.length ? ` <span class="ca-quiet">${esc(fill(W.members.sejSays, { operators: x.E.operators.join(', ') }))}</span>` : ''}</p>${namesOf(x.ms)}</div>`).join('');
      const never = Object.entries(T.effects).filter(([, E]) => /** @type {any} */ (E).never).map(([id, E]) => ({ id, E: /** @type {any} */ (E) }));
      const own = all.filter((/** @type {any} */ m) => m.effects.some((/** @type {any} */ e) => never.some((x) => x.id === e.effect) && !e.via));
      // What SEJ says with the declared operators: every function that works out text, times, orderings, folds or fractions, whatever it becomes.
      const sej = all.filter((/** @type {any} */ m) => m.effects.some((/** @type {any} */ e) => T.effects[e.effect]?.operators?.length));
      const others = V.filter((v) => v !== becomes);
      return {
        body: `<div class="ca-verdicts">${tiles}</div>${p(W.members.effects)}<span class="ca-guides ca-guides-row">${effects}</span>${p(fill(W.members.capabilities, { n: caps.length }))}<table class="ca-table"><thead><tr><th>${esc(W.members.member)}</th><th>${esc(W.members.where)}</th><th>${esc(W.members.calledByH)}</th><th>${esc(W.members.takes)}</th><th>${esc(W.members.becomes)}</th></tr></thead><tbody>${rows}</tbody></table>`,
        more: [
          ...caps.map((/** @type {any} */ m) => rel(`cap-${nameOf(m.member).toLowerCase()}`, fill(W.members.open, { member: short(m.member) }), () => ({
            body: `${file(m.file, [m.line, m.end ?? m.line])}${p(fill(W.members.called, { by: m.calledBy.map(base).join(', ') }))}${p(W.members.pure)}`,
            more: [],
          }))),
          ...(never.length ? [rel(never[0].id, W.members.clock, () => ({ body: `${never.map((x) => p(x.E.says)).join('')}${namesOf(own)}`, more: [] }))] : []),
          rel('sej', fill(W.members.sej, { n: sej.length }), () => ({ body: `${p(fill(W.members.sejBody, { need: (T.operators.needs ?? []).join(', ') }))}${grouped(byEffect(sej, true))}`, more: [] })),
          ...others.map((v) => rel(v.id, fill(W.members[v.id] ?? v.word, { n: v.members.length }), () => {
            // Functions kept code are grouped by what keeps them; the others are named.
            const kept = byEffect(v.members, false);
            return { body: `${p(v.says)}${kept.length ? grouped(kept) : namesOf(v.members)}`, more: [] };
          })),
          rel('extract', W.members.extract, () => ({ body: `<ol class="ca-ul">${T.extract.map((/** @type {string} */ x) => `<li>${esc(x)}</li>`).join('')}</ol>`, more: [] })),
        ],
      };
    }
    case 'replace':
    case 'proposal': {
      const X = ctx.read('proposal', o.proposal);
      if (!X) return ctx.wait(o.proposal);
      const capGlyph = T.verdicts[(r.members ?? []).find((/** @type {any} */ m) => madeOf(R, r).has(m.member))?.verdict]?.glyph ?? 'cube';
      const changedFiles = [...new Set(X.changes.map((/** @type {any} */ c) => c.file))];
      const runnerOf = X.added.find((/** @type {any} */ a) => a.role === 'runner'), pinsAdded = X.added.find((/** @type {any} */ a) => a.role !== 'runner');
      const replacedText = (/** @type {string} */ path) => X.files.find((/** @type {any} */ f) => f.path === path)?.text ?? '';
      const lang = (/** @type {string} */ path) => languageOf(ctx.L, path) ?? valuesOf(ctx.L);
      if (o.kind === 'replace') {
        const P = W.replace;
        const changes = X.changes.map((/** @type {any} */ c) => `<div class="ca-change"><p class="ca-change-h">${icon('file', 'wb-i-xs')} <code>${esc(c.file)}</code> <span class="ca-quiet">${esc(fill(P.at, { line: c.line }))}</span> · <code>${esc(nameOf(c.member))}</code> ${icon('arrow-right', 'wb-i-xs')} ${icon(capGlyph, 'wb-i-xs')} <b>${esc(c.capability)}</b> <span class="ca-quiet">r${c.revision}</span></p><div class="ca-ba"><div><b>${esc(P.was)}</b>${textOf(ctx.L, lang(c.file), c.before)}</div><div><b>${esc(P.now)}</b>${textOf(ctx.L, lang(c.file), c.after)}</div></div></div>`).join('');
        return {
          body: `${kv([[P.changed, fill(P.changedValue, { n: X.changes.length, files: changedFiles.length, dropped: (X.dropped ?? []).length })], [P.pinned, { html: Object.values(X.pins).map((/** @type {any} */ v) => `${icon(capGlyph, 'wb-i-xs')} <b>${esc(v.capability)}</b> r${v.revision}`).join(' · ') }], [P.runs, fill(P.runsValue, { runner: base(runnerOf?.path ?? ''), pins: base(pinsAdded?.path ?? '') })]])}${changes}`,
          more: [
            ...changedFiles.map((y) => rel(`f-${base(unitOf(y))}`, fill(P.file, { file: base(y) }), () => ({ body: `${p(P.fileSays)}${textOf(ctx.L, lang(y), replacedText(y))}`, more: [] }))),
            ...(pinsAdded ? [rel('pins', fill(P.file, { file: base(pinsAdded.path) }), () => ({ body: `${p(P.pinsSay)}${textOf(ctx.L, lang(pinsAdded.path), pinsAdded.text)}`, more: [] }))] : []),
            ...(runnerOf ? [rel('runner', fill(P.file, { file: base(runnerOf.path) }), () => ({ body: `${p(P.runnerSays)}${textOf(ctx.L, lang(runnerOf.path), runnerOf.text)}`, more: [] }))] : []),
            ...((X.dropped ?? []).length ? [rel('dropped', fill(P.dropped, { n: X.dropped.length }), () => ({ body: `${p(P.droppedSays)}${X.dropped.map((/** @type {any} */ d) => { const at = (fileOf(R, d.file)?.text ?? '').split('\n').indexOf(d.text) + 1; return at > 0 ? file(d.file, [at, at]) : textOf(ctx.L, lang(d.file), d.text); }).join('')}`, more: [] }))] : []),
            ...(X.how ? [rel('how', P.how, () => ({ body: `${p(X.how.says)}${textOf(ctx.L, lang(R.start ?? changedFiles[0] ?? ''), X.how.call)}`, more: [] }))] : []),
          ],
        };
      }
      // The pull request on the repository the files came from: the change, the pins, the module that runs them and the tests.
      const P = W.proposal, ran = typeof X.tests === 'string' ? ctx.read('code-run', X.tests) : null;
      const ok = (/** @type {any[]} */ xs) => xs.filter((y) => y.ok).length;
      const replaced = ran?.tests ? fill(W.tests.of, { ok: ok(ran.tests.replaced), n: ran.tests.replaced.length }) : '';
      const members = X.changes.map((/** @type {any} */ c) => `${icon(capGlyph, 'wb-i-xs')} ${esc(fill(P.member, { member: nameOf(c.member), file: base(c.file), cap: c.capability, revision: c.revision }))}`);
      return {
        body: `<p class="ca-p"><b>${esc(X.pullRequest.title)}</b></p>${kv([[P.repository, fill(P.repositoryValue, X.repository)], [P.against, X.repository.commit], [P.branch, X.pullRequest.branch],
          [P.files, fill(P.filesValue, { changed: changedFiles.map(base).join(', '), added: X.added.map((/** @type {any} */ a) => base(a.path)).join(', ') })], ...(replaced ? /** @type {[string, string][]} */ ([[P.tests, fill(P.testsValue, { replaced })]]) : [])])}${p(P.body)}${ul(members)}`,
        more: [
          rel('change', P.change, () => reuseNode({ ...o, kind: 'replace' }, ctx) ?? { body: '', more: [] }),
          ...(typeof X.tests === 'string' ? [rel('tests', P.tests_, () => reuseNode({ ...o, kind: 'tests', ran: X.tests }, ctx) ?? { body: '', more: [] })] : []),
        ],
      };
    }
    case 'tests': {
      const ran = o.ran ? ctx.read('code-run', o.ran) : null;
      if (!ran) return o.ran ? ctx.wait(o.ran) : null;
      const t = ran.tests;
      if (!t) return null;
      const P = W.tests, ok = (/** @type {any[]} */ xs) => xs.filter((x) => x.ok).length;
      // What ran is current while every file it ran is the repository's as read.
      const current = Object.entries(ran.files ?? {}).every(([path, digest]) => !fileOf(R, path) || fileOf(R, path).digest === digest);
      const mark = (/** @type {any} */ x) => (x ? `${x.ok ? icon('check', 'wb-i-xs') : icon('x', 'wb-i-xs')} ${esc(x.ok ? P.passed : P.failed)}` : '—');
      const rows = t.code.map((/** @type {any} */ c) => { const y = t.replaced.find((/** @type {any} */ z) => z.name === c.name); return `<tr class="${c.ok && y?.ok ? '' : 'is-bad'}"><td>${esc(c.name)}</td><td>${mark(c)}</td><td>${mark(y)}</td></tr>`; }).join('');
      return {
        body: `${p(fill(P.lede, { file: t.files.map(base).join(', '), runtime: ran.runtime, code: fill(P.of, { ok: ok(t.code), n: t.code.length }), replaced: fill(P.of, { ok: ok(t.replaced), n: t.replaced.length }) }))}${current ? '' : p(P.stale, 'ca-warn')}<table class="ca-table"><thead><tr><th>${esc(P.test)}</th><th>${esc(P.onCode)}</th><th>${esc(P.onReplaced)}</th></tr></thead><tbody>${rows}</tbody></table>`,
        more: [
          ...t.files.map((/** @type {string} */ y) => rel(`t-${base(y).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, fill(P.open, { file: base(y) }), () => ({ body: file(y), more: [] }))),
          rel('pins', P.pins, () => ({ body: `${p(P.pinsSay)}<table class="ca-table"><thead><tr><th>${esc(P.capability)}</th><th>${esc(P.revision)}</th><th>${esc(P.digest)}</th></tr></thead><tbody>${Object.entries(t.pins).map(([id, v]) => `<tr><td><b>${esc(id)}</b></td><td>r${/** @type {any} */ (v).revision}</td><td><code>${esc(/** @type {any} */ (v).digest.slice(0, 19))}</code></td></tr>`).join('')}</tbody></table>`, more: [] })),
        ],
      };
    }
    default:
      return null;
  }
}
