// @ts-check
/**
 * What a line about a repository read into circuits opens onto, as the coding agent design draws it, the platform's own: the
 * repository and its files, where the code is entered and what two ways in share, how much of it the authorities read by rule and what was
 * left to the model, the group its circuits make (js/group.js), a rule the reading learned, and every circuit run beside the code on every
 * example. Each answers its first question and offers its relations; a relation about one circuit of the group opens onto its program
 * through js/program.js.
 *
 * Everything is read from the outputs of the runs the line names: the repository reading (object.repo, contracts/repository.schema.json),
 * each program its revision pins (contracts/program.schema.json) and the code run (object.ran, contracts/code-run.schema.json), each asked
 * for through ctx.read once the line is opened or shown, and said while it is read. Its words are agent/data/surface.json's and its
 * vocabulary agent/data/transform.json's; nothing here names a language, a file, a rule or a capability. Pure.
 *
 *   REPO_KINDS                 the kinds of object this module answers for
 *   repoNode(o, ctx)           the first answer and its relations; ctx: { W, L, cm, turn, key, read(as, run), wait(run) }
 *   programsAt(ctx, R, n)      every program a revision of the reading pins, by ID, or null while any is read
 */
import { icon, fill, rel, p, kv, ul } from './parts.js';
import { codeOf, sourceOf } from './syntax.js';
import { programNode, liveAt, withProgram, sejSheet } from './program.js';
import { groupSvg, revisionAt, pinsOf, runsOf, bindingsOf, triggerWords, short } from './group.js';
import { esc } from '../../sej/js/draw.js';

export const REPO_KINDS = new Set(['repo', 'entries', 'coverage', 'group', 'rule', 'checks']);

/** The revision a line names, else the reading's last. @param {any} R @param {any} o */
export const repoRevisionOf = (R, o) => (typeof o.revision === 'number' ? o.revision : R.revisions.at(-1).n);
/** A file of the repository, by its path. @param {any} R @param {string} path */
export const fileOf = (R, path) => R.files.find((/** @type {any} */ f) => f.path === path) ?? null;
/** A file of the repository in its language's colours, or a span of its lines. @param {any} ctx @param {any} R @param {string} path @param {number[]} [span] */
export const fileView = (ctx, R, path, span) => sourceOf(ctx.L, path, fileOf(R, path)?.text ?? '', span ? { span } : {});
/** How many lines a file has. @param {string} text */
const linesIn = (text) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

/**
 * Every program a revision of the reading pins, by its ID, each read from the run the reading names for it; null while any is still read.
 * @param {any} ctx @param {any} R @param {number} n
 */
export function programsAt(ctx, R, n) {
  const pins = revisionAt(R, n)?.programs ?? {}, Ps = /** @type {Record<string, any>} */ ({});
  let all = true;
  for (const id of R.programs) {
    const pin = pins[id], P = pin?.run ? ctx.read('program', pin.run) : null;
    if (P && matchesPin(P, id, pin.revision)) Ps[id] = P;
    else all = false;
  }
  return all ? Ps : null;
}
/** @param {any} P @param {string} id @param {number} n */
const matchesPin = (P, id, n) => P.programId === id && P.built.revisions[n] && P.revisions.some((/** @type {any} */ r) => r.n === n);
/** What a part says while the programs of a revision are read: the first not read yet. @param {any} ctx @param {any} R @param {number} n */
export const programsWait = (ctx, R, n) => {
  const pins = revisionAt(R, n)?.programs ?? {};
  for (const id of R.programs) {
    const pin = pins[id], P = pin?.run ? ctx.read('program', pin.run) : null;
    if (pin?.run && !P) return ctx.wait(pin.run);
    if (!P || !matchesPin(P, id, pin.revision)) return { body: p(ctx.W.surface.inspect.missingPin), more: [] };
  }
  return ctx.wait('');
};

/** Every example of every circuit of the group at a revision, beside the code. @param {any} R @param {number} n @param {Record<string, any>} Ps */
function checksOf(R, n, Ps) {
  const pins = pinsOf(R, n);
  return R.programs.map((/** @type {string} */ id) => {
    const P = Ps[id], runs = P.built.revisions[String(pins[id])].runs;
    const rows = P.examples.filter((/** @type {any} */ x) => runs[x.id]).map((/** @type {any} */ x) => ({ x, same: runs[x.id].parity.same }));
    return { id, P, n: pins[id], rows, same: rows.filter((/** @type {any} */ r) => r.same).length, tests: rows.filter((/** @type {any} */ r) => r.x.test) };
  });
}

/** The examples' table across the group: each circuit, how many of its examples are the same as the code, its own tests marked. @param {any} ctx @param {any} c */
function checksTable(ctx, c) {
  const W = ctx.W.surface.repo.checks;
  return `<table class="ca-table"><thead><tr><th>${esc(W.circuit)}</th><th>${esc(W.revision)}</th><th>${esc(W.examples)}</th><th>${esc(W.tests)}</th><th></th></tr></thead><tbody>${c.map((/** @type {any} */ x) => {
    const ok = x.same === x.rows.length;
    const tests = x.tests.map((/** @type {any} */ t) => `${t.same ? icon('check') : icon('x')} <code>${esc(String(t.x.test).split('#')[1] ?? t.x.test)}</code>`).join('<br>');
    return `<tr class="${ok ? '' : 'is-bad'}"><td><b>${esc(x.P.built.cap)}</b></td><td>r${x.n}</td><td>${esc(fill(W.same, { same: x.same, of: x.rows.length }))}</td><td>${tests || '—'}</td><td>${ok ? icon('check') : icon('x')}</td></tr>`;
  }).join('')}</tbody></table>`;
}

/** A program of the group, opened onto a part of it through js/program.js. @param {any} ctx @param {any} P @param {string} run @param {any} o */
const programPart = (ctx, P, run, o) => programNode({ ...o, program: run }, withProgram(ctx, P)) ?? { body: '', more: [] };

/**
 * A line about a repository: the first answer, and its relations.
 * @param {any} o @param {any} ctx @returns {{ body: string, more: { id: string, word: string, node: () => any }[] } | null}
 */
export function repoNode(o, ctx) {
  const R = ctx.read('repository', o.repo);
  if (!R) return ctx.wait(o.repo);
  const W = ctx.W.surface.repo, T = ctx.W.transform, n = repoRevisionOf(R, o), r = revisionAt(R, n);
  if (!r) return { body: p(fill(ctx.W.surface.inspect.missingRevision, { n })), more: [] };
  const file = (/** @type {string} */ path, /** @type {number[]} */ span) => fileView(ctx, R, path, span);
  switch (o.kind) {
    case 'repo': {
      const tree = R.files.map((/** @type {any} */ f) => `<code>${esc(f.path)}</code> <span class="ca-quiet">${esc(fill(W.repo.lines, { n: linesIn(f.text) }))}</span>`);
      // The files the code reads or is built with: every file of a language no construct of the reading is on, but its build and its tests.
      const read = new Set(r.constructs.map((/** @type {any} */ c) => fileOf(R, c.file)?.language).filter(Boolean));
      const others = R.files.filter((/** @type {any} */ f) => f.path !== R.build && !R.tests.includes(f.path) && !read.has(f.language));
      return {
        body: `${kv([[W.repo.zip, fill(W.repo.zipValue, { name: R.attachment.name, kb: Math.round(R.attachment.bytes / 102.4) / 10 })], [W.repo.build, R.build], [W.repo.stack, R.stack.map((/** @type {any} */ x) => x.word).join(', ')],
          [W.repo.profiles, r.authorities.map((/** @type {any} */ a) => fill(W.repo.profile, { ...a, revision: a.version })).join(' · ')]])}${ul(tree, 'ca-tree')}`,
        more: [
          rel('build', fill(W.repo.open, { file: R.build }), () => ({ body: file(R.build), more: [] })),
          ...others.map((/** @type {any} */ f) => rel(`f-${f.path.split('/').pop().replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`, fill(W.repo.open, { file: f.path }), () => ({ body: file(f.path), more: [] }))),
          rel('stack', W.repo.stackWhy, () => ({ body: ul(R.stack.map((/** @type {any} */ x) => `<b>${esc(x.word)}</b> <span class="ca-quiet">${esc(fill(W.repo.holds, { build: R.build }))}</span> <code>${esc(x.holds)}</code>`)), more: [] })),
        ],
      };
    }
    case 'entries': {
      const where = (/** @type {any} */ e) => (e.verb ? `${e.verb} ${e.path}` : e.cron ?? '');
      const way = (/** @type {any} */ e) => (e.verb ? `${e.verb} ${e.path}` : W.entries[e.trigger] ?? T.triggers[e.trigger]?.word ?? e.trigger);
      const sharedWay = T.triggers.shared;
      const rows = [
        ...r.entries.map((/** @type {any} */ e) => ({ glyph: T.triggers[e.trigger]?.glyph ?? 'cube', word: T.triggers[e.trigger]?.word ?? e.trigger, where: where(e), member: short(e.member), file: e.file, line: e.line, by: e.rule })),
        ...r.shared.map((/** @type {any} */ s) => ({ glyph: sharedWay.glyph, word: sharedWay.word, where: fill(W.entries.reached, { n: s.reachedBy.length }), member: short(s.member), file: s.file, line: s.line, by: W.entries.graph })),
      ];
      return {
        body: `${p(fill(W.entries.lede, { routes: r.entries.map(way).join(', '), member: r.shared.map((/** @type {any} */ s) => short(s.member)).join(', ') }))}<table class="ca-table"><thead><tr><th>${esc(W.entries.how)}</th><th>${esc(W.entries.where)}</th><th>${esc(W.entries.member)}</th><th>${esc(W.entries.by)}</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${icon(x.glyph)} ${esc(x.word)}</td><td><code>${esc(x.where)}</code></td><td><code>${esc(x.member)}</code> <span class="ca-quiet">${esc(`${x.file.split('/').pop()}:${x.line}`)}</span></td><td><code>${esc(x.by)}</code></td></tr>`).join('')}</tbody></table>`,
        more: [
          ...rows.map((x, i) => rel(`e${i + 1}`, fill(W.entries.at, { member: x.member }), () => ({ body: file(x.file, [Math.max(1, x.line - 1), Math.min(linesIn(fileOf(R, x.file)?.text ?? ''), x.line + 4)]), more: [] }))),
          rel('calls', W.entries.calls, () => ({ body: ul(Object.entries(r.calls).map(([k, v]) => `<code>${esc(short(k))}</code> → ${/** @type {string[]} */ (v).map((y) => `<code>${esc(short(y))}</code>`).join(', ')}`)), more: [] })),
          rel('shared', W.entries.sharedWhy, () => ({ body: `${p(T.kinds.shared.says)}${ul(r.shared.map((/** @type {any} */ s) => `<code>${esc(short(s.member))}</code> ${esc(fill(W.entries.callers, { by: s.callers.map(short).join(', ') }))}`))}`, more: [] })),
        ],
      };
    }
    case 'coverage': {
      // A construct no rule read was read by the model, and the reading says so.
      const byProgram = R.programs.map((/** @type {string} */ id) => { const cs = r.constructs.filter((/** @type {any} */ c) => c.program === id); return { id, n: cs.length, model: cs.filter((/** @type {any} */ c) => !c.rule).length }; });
      const left = r.constructs.filter((/** @type {any} */ c) => !c.rule);
      const used = Object.entries(r.constructs.filter((/** @type {any} */ c) => c.rule).reduce((/** @type {Record<string, number>} */ a, /** @type {any} */ c) => ({ ...a, [c.rule]: (a[c.rule] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
      const profiles = r.authorities.map((/** @type {any} */ a) => fill(W.repo.profile, { ...a, revision: a.version })).join(' · ');
      const f = { percent: r.percent, byRule: r.byRule, byModel: r.byModel, total: r.total };
      return {
        body: `<div class="ca-meter" role="img" aria-label="${esc(fill(W.coverage.aria, f))}"><span style="width:${Number(r.percent)}%"></span></div>${kv([[W.coverage.profiles, profiles], [W.coverage.read, fill(W.coverage.readValue, f)]])}<table class="ca-table"><thead><tr><th>${esc(W.coverage.circuit)}</th><th>${esc(W.coverage.constructs)}</th><th>${esc(W.coverage.byRule)}</th><th>${esc(W.coverage.byModel)}</th></tr></thead><tbody>${byProgram.map((/** @type {any} */ x) => `<tr class="${x.model ? 'is-bad' : ''}"><td><b>${esc(x.id)}</b></td><td>${x.n}</td><td>${x.n - x.model}</td><td>${x.model}</td></tr>`).join('')}</tbody></table>`,
        more: [
          ...left.map((/** @type {any} */ c) => rel(`m-${c.program}-${c.id}`, fill(W.coverage.left, { id: c.id, program: c.program }), () => {
            const run = runsOf(R, n)[c.program], P = run ? ctx.read('program', run) : null;
            const con = P?.constructs.find((/** @type {any} */ x) => x.id === c.id), pin = pinsOf(R, n)[c.program];
            const sej = con?.becomes.step ? P.revisions.filter((/** @type {any} */ x) => x.n <= pin && x.sej[con.becomes.step]).at(-1)?.sej[con.becomes.step] : null;
            const node = sej && con.becomes.ptr ? con.becomes.ptr.split('/').slice(1).reduce((/** @type {any} */ a, /** @type {string} */ k) => a?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], sej) : sej;
            return { body: `${file(c.file, c.lines)}${p(fill(W.coverage.noRule, { kind: c.kind }))}${p(W.coverage.modelRead)}${P ? codeOf(ctx.L, node ?? null) : ctx.wait(run ?? '').body}`, more: [] };
          })),
          rel('rules', fill(W.coverage.rules, { n: used.length }), () => ({ body: ul(used.map(([k, v]) => `<code>${esc(k)}</code> <span class="ca-quiet">${esc(fill(W.coverage.times, { n: v }))}</span>`)), more: [] })),
          rel('ratchet', W.coverage.ratchet, () => ({ body: ul(T.ratchet.map(esc)), more: [] })),
        ],
      };
    }
    case 'group': {
      const Ps = programsAt(ctx, R, n);
      if (!Ps || !ctx.cm) return programsWait(ctx, R, n);
      const pins = pinsOf(R, n), runs = runsOf(R, n), binds = bindingsOf(Ps, R);
      // Played live: the program the line runs, lit as far as the turn has told it.
      const id = o.live && o.program ? R.programs.find((/** @type {string} */ x) => runs[x] === o.program) ?? null : null;
      const live = id ? (() => { const P = Ps[id], ex = o.example ?? P.run, at = liveAt({ ...ctx, P }, pins[id], ex); return { program: id, example: ex, lights: at.lights, current: at.current, ended: at.ended }; })() : null;
      return {
        body: `<div class="ca-bp ca-group-wrap wb-surface">${groupSvg(ctx, R, n, Ps, { live, key: ctx.key ?? null })}</div>`,
        more: [
          ...R.programs.map((/** @type {string} */ x) => rel(`c-${x}`, fill(W.group.circuit, { id: x, trigger: triggerWords(W.group, Ps[x], [...new Set(binds.filter((b) => b.to === x).map((b) => b.from))]), n: pins[x] }),
            () => programPart(ctx, Ps[x], runs[x], { kind: 'built', revision: pins[x], id: x, digest: null }))),
          // Every circuit's SEJ at the revision the group pins, each step run on its program's own example.
          rel('sej', fill(W.group.sej, { n: R.programs.length }), () => ({ body: R.programs.map((/** @type {string} */ x) => sejSheet(withProgram(ctx, Ps[x]), Ps[x], pins[x])).join(''), more: [] })),
          rel('bindings', W.group.bindings, () => ({ body: `${p(T.kinds.shared.says)}<table class="ca-table"><thead><tr><th>${esc(W.group.from)}</th><th>${esc(W.group.step)}</th><th>${esc(W.group.to)}</th></tr></thead><tbody>${binds.map((b) => `<tr><td><b>${esc(b.from)}</b> r${pins[b.from]}</td><td><code>${esc(b.by)}</code></td><td><b>${esc(b.to)}</b> r${pins[b.to]}</td></tr>`).join('')}</tbody></table>`, more: [] })),
        ],
      };
    }
    case 'rule': {
      const ref = o.rule ? `${o.rule.authority}/${o.rule.rule}` : '';
      const x = r.rules?.find((/** @type {any} */ y) => y.rule === ref) ?? R.revisions.flatMap((/** @type {any} */ y) => y.rules ?? []).find((/** @type {any} */ y) => y.rule === ref);
      if (!x) return null;
      const authority = r.authorities.find((/** @type {any} */ a) => a.id === o.rule.authority);
      const shape = x.mode ? T.rounding[x.mode] ?? null : null;
      const reads = r.constructs.filter((/** @type {any} */ c) => c.rule === x.rule);
      const taughtRun = x.learned ? runsOf(R, n)[x.learned.program] : null;
      return {
        body: `${p(x.says)}${kv([[W.rule.profile, fill(W.rule.profileValue, { word: authority?.word ?? o.rule.authority, n: x.since ?? o.rule.version })], [W.rule.kind, x.kind],
          ...(shape ? /** @type {[string, string][]} */ ([[W.rule.mode, `${shape.word} · ${shape.says}`]]) : []), ...(x.learned ? /** @type {[string, string][]} */ ([[W.rule.learned, fill(W.rule.learnedValue, x.learned)]]) : [])])}${codeOf(ctx.L, x)}`,
        more: [
          ...(shape ? [rel('shape', fill(W.rule.shape, { word: shape.word }), () => ({ body: `${p(W.rule.holes)}${codeOf(ctx.L, shape.sej)}`, more: [] }))] : []),
          rel('reads', fill(W.rule.reads, { n: reads.length }), () => ({ body: reads.map((/** @type {any} */ c) => file(c.file, c.lines)).join('') || p(W.rule.none), more: [] })),
          ...(taughtRun ? [rel('taught', fill(W.rule.taught, { program: x.learned.program, example: x.learned.example }), () => {
            const P = ctx.read('program', taughtRun);
            if (!P) return ctx.wait(taughtRun);
            return programPart(ctx, P, taughtRun, { kind: 'parity', id: x.learned.program, revision: Math.max(1, x.learned.revision - 1), digest: null, example: x.learned.example });
          })] : []),
        ],
      };
    }
    case 'checks': {
      const Ps = programsAt(ctx, R, n);
      if (!Ps) return programsWait(ctx, R, n);
      const ran = o.ran ? ctx.read('code-run', o.ran) : null;
      if (o.ran && !ran) return ctx.wait(o.ran);
      const c = checksOf(R, n, Ps), pins = pinsOf(R, n), runs = runsOf(R, n);
      const all = c.reduce((a, x) => a + x.rows.length, 0);
      return {
        body: `${p(fill(W.checks.against, { runtime: ran?.runtime ?? '', n: all, tests: c.reduce((a, x) => a + x.tests.length, 0) }))}${checksTable(ctx, c)}`,
        more: R.programs.map((/** @type {string} */ id) => rel(`p-${id}`, fill(W.checks.open, { id, n: pins[id] }), () => programPart(ctx, Ps[id], runs[id], { kind: 'parity', id, revision: pins[id], digest: null }))),
      };
    }
    default:
      return null;
  }
}

