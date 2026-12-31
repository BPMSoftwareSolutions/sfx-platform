// What answers the page tools' circuits in this checkout: it reads the page, its line map, its SEJ and its features, and writes them back. Nothing
// is decided here. Each circuit (./*.sej.json, compiled from ./features) decides what fits, where it stands and why it stops.
//   answers() → { files, 'read-code-into-circuit', 'compile-gherkin', 'run-scenario-circuit' }, one press's providers by name
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEADER, featuresOf, headerOf } from '../../live-circuit/circuit/agent/frontend/interface-binding.mjs';
import { compileOf } from '../../live-circuit/circuit/agent/js/build.js';
import { closureOf } from '../../live-circuit/circuit/agent/js/converted.js';
import { fixtureRun } from '../../live-circuit/circuit/kernel/js/kernel.js';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { WORKED_OUT, featureOfGherkin, formatGherkin } from '../../live-circuit/circuit/sej/js/feature.js';
import { applySejEdits } from '../../live-circuit/circuit/sej/js/from-sej.js';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { attachmentOf, linkedReader } from '../frontend-kernel/writing/linked.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), CLIENT = 'live-circuit/circuit/', TOOLS = 'tools/page-circuits/';
const SOURCE = CLIENT + 'retirement/agent/js/page.js', MAP = CLIENT + 'agent/frontend/data/interface/page.binding.json', PAGE = 'agent/js/page.sej.json';
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replaceAll('\r\n', '\n');
const linesOf = (text) => text.replace(/\n$/, '').split('\n');
const by = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** Every feature a tool can name: those Project code registers, and the tools' own. */
function featureFiles() {
  const own = fs.readdirSync(path.join(ROOT, TOOLS, 'features')).map((f) => [f.replace(/\.feature$/, ''), TOOLS + 'features/' + f]);
  return new Map([...[...featuresOf()].map(([id, F]) => [id, CLIENT + 'agent/' + F.file]), ...own]);
}
/** A path as an SEJ document names it: from the client's root, or a tool's from the repository's. */
const named = (file) => (file.startsWith(CLIENT) ? file.slice(CLIENT.length) : file);
const placed = (file) => (file.startsWith('tools/') ? file : CLIENT + file);

/** A feature's own circuit, written by the compiler Project code uses. @returns {{ refused?: string, spec?: any, source?: any }} */
function compiled(text) {
  const { spec, refused } = compileOf({ build: { words: {} } }, text);
  if (refused) return { refused };
  if (!spec.ruleRows?.length) return { refused: 'it holds no rules yet' };
  const { feature, ...source } = applySejEdits({}, [{ source: spec.id, feature: spec }])[spec.id];
  return { spec, source };
}
/** The document a feature's circuit stands in, under the name the page already opens it by. */
export function circuitOf(id) {
  const file = featureFiles().get(id), { refused, spec, source } = file ? compiled(read(file)) : { refused: 'no feature has that name' };
  if (refused) return { refused };
  const dir = file.startsWith(TOOLS) ? TOOLS : CLIENT + 'agent/js/', feature = named(file);
  const has = fs.readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.sej.json')).map((f) => ({ f, doc: JSON.parse(read(dir + f)) })).find(({ doc }) => doc.feature === feature && !doc.of);
  const port = has?.doc.module.original.out[has.doc.module.original.call] ?? id.replace(/\.v\d+$/, ''), call = has?.doc.module.original.call ?? port.replace(/-(.)/g, (_, c) => c.toUpperCase());
  const target = dir + (has?.f ?? port + '.sej.json'), 
    // A new circuit that calls providers waits for them. One already opened answers as its callers expect it to.
    waits = has ? !!has.doc.module.original.async : source.steps.some((s) => s.provider);
  const doc = { $schema: '../'.repeat(target.split('/').length - 1) + '.sej.schema.json', file: named(target), feature, module: { sources: { [port]: { ...source, id: port } },
    app: { state: {}, views: [], ports: { [port]: { says: call, source: port, given: { op: 'path', from: 'event', path: '' }, answer: 'state', commit: '' } } },
    original: { kind: 'library', call, ...(waits ? { async: true } : {}), out: { [call]: port }, construct: [{ port, type: 'function', params: source.given.map((g) => ({ name: g.name, mode: 'value' })) }] } } };
  return { spec, file: target, text: (dir === TOOLS ? lay(doc) : JSON.stringify(doc, null, 2)) + '\n' };
}

/** JSON laid out so a reviewer reads it: a value on one line while it fits. */
function lay(v, width = 160, pad = '') {
  const one = JSON.stringify(v), inner = pad + ' ';
  if (v === null || typeof v !== 'object' || one.length + pad.length <= width) return one;
  return Array.isArray(v) ? '[\n' + v.map((x) => inner + lay(x, width, inner)).join(',\n') + '\n' + pad + ']'
    : '{\n' + Object.entries(v).map(([k, x]) => inner + JSON.stringify(k) + ': ' + lay(x, width, inner)).join(',\n') + '\n' + pad + '}';
}
/** The page as it is kept: its document, and each part with the feature it is for. */
function keptPage() {
  const page = JSON.parse(read(CLIENT + PAGE)), parts = page.parts.map((file) => ({ file, doc: JSON.parse(read(CLIENT + file)) }));
  return { page, parts, circuits: new Map([page, ...parts.map((p) => p.doc)].flatMap((d) => Object.entries(d.module.sources).map(([id, s]) => [id, { source: s, trace: d.module.trace[id], feature: d.feature ?? null }]))) };
}
const serving = (unit, feature) => unit.scenarios.some((s) => s.startsWith(feature + '#'));
/** What the circuits need to know of features: what each takes and ends in, its scenarios in order, and what each provider answers it. */
function told(ids, features = featuresOf()) {
  return [...new Set(ids)].sort(by).flatMap((id) => { const F = features.get(id); if (!F) return [];
    return [{ id, file: 'agent/' + F.file, takes: F.spec.input.contract, ends: F.spec.outcomeContract, scenarios: F.spec.scenarios.map((s) => s.id).sort(by),
      answers: F.consumers.filter((c) => F.spec.providers.some((p) => p.id === c.id)).map((c) => ({ provider: c.id, contracts: c.produces })) }]; });
}
const featuresIn = (scenarios) => scenarios.map((s) => s.split('#')[0]);

export function answers() {
  /** What this press has drafted and read, by the draft's digest. Nothing of it is a file until the circuit says so. */
  const drafts = new Map();
  const files = {
    page({ feature, changes, edits }) {
      const text = linesOf(read(SOURCE)), { units } = JSON.parse(read(MAP));
      const ranges = units.filter((u) => serving(u, feature) || changes.some((c) => c.from <= u.lines[1] && u.lines[0] <= c.to)).map((u) => ({ from: u.lines[0], to: u.lines[1], scenarios: u.scenarios, calls: u.calls }));
      const features = told([feature, ...featuresIn([...ranges, ...changes.flatMap((c) => c.rows)].flatMap((r) => r.scenarios))]);
      return { ranges, lines: edits.map((e) => ({ line: e.line, text: text[e.line - 1] ?? null })), features,
        contracts: [...new Set(features.flatMap((f) => [f.takes, f.ends, ...f.answers.flatMap((a) => a.contracts)]))].sort(by) };
    },
    draft({ changes, edits, kept, added }) {
      const map = JSON.parse(read(MAP)), features = featuresOf(), out = [], units = [], moved = new Set();
      const was = linesOf(read(SOURCE)), text = was.map((l) => [l]);
      for (const e of edits) text[e.line - 1] = e.now === null ? [] : e.now.split('\n');
      const rows = changes.flatMap((c) => c.rows.map((r) => ({ ...r, change: c }))).map((r, i) => ({ ...r, contracts: added[i] }));
      const put = (unit, code) => {
        // The page's own description stands above the links of its first range.
        const own = code.filter((l) => !HEADER.test(l.trim())), at = code.findIndex((l) => HEADER.test(l.trim())), pad = /^ */.exec(own.find((l) => l.trim()) ?? '')[0];
        const head = headerOf(unit, features).map((l) => pad + l), top = at >= 0 ? at : units.length ? 0 : code.findIndex((l) => l.trim() && !/^\s*(\/\/|\/\*|\*)/.test(l)), body = [...code.slice(0, top).filter((l) => !HEADER.test(l.trim())), ...head, ...code.slice(top).filter((l) => !HEADER.test(l.trim()))];
        add({ ...unit, starts: startsOf(unit.starts, own) }, body);
      };
      const add = (unit, code) => { const from = out.length + 1; out.push(...code); units.push({ ...unit, lines: [from, out.length] }); };
      // A range is found again by the line it starts with. It is named by the line as it reads now, and by the next one too where the first is only a bracket.
      const startsOf = (starts, own) => (starts?.every((s, i) => own.slice(own.findIndex((l) => l.trim() === starts[0]))[i]?.trim() === s) ? starts : own.slice(0, /\w/.test(own[0]) ? 1 : 2).map((l) => l.trim()));
      for (const u of map.units) {
        const change = changes.find((c) => c.from <= u.lines[0] && u.lines[1] <= c.to);
        if (change) {
          // A range that still holds what the old one declared keeps its links to the backend's own features.
          const linked = (within) => map.units.find((w) => w.backend && change.from <= w.lines[0] && w.lines[1] <= change.to && w.in.some((n) => within.includes(n)))?.backend;
          if (change.from === u.lines[0]) for (const { change: of, code, in: within, contracts, ...r } of rows.filter((r) => r.change === change)) { const backend = linked(within); moved.add(units.length); put({ in: within, ...r, contracts, ...(backend ? { backend } : {}) }, code); }
          continue;
        }
        const code = text.slice(u.lines[0] - 1, u.lines[1]).flat(), k = kept.find((x) => x.from === u.lines[0]);
        if (k) put({ ...u, contracts: k.contracts }, code); else add({ ...u, starts: startsOf(u.starts, code.filter((l) => !HEADER.test(l.trim()))) }, code);
      }
      const page = out.join('\n') + '\n', digest = 'sha256:' + sha256(page).replace(/^sha256:/, '');
      drafts.set(digest, { page, units, map, moved });
      // Where the new lines stand, so what the reading rule can't write is told by the line that brought it.
      const fresh = edits.filter((e) => e.now !== null).map((e) => { const now = e.now.split('\n'), i = out.findIndex((_, k) => now.every((l, j) => out[k + j] === l)); return { from: i + 1, to: i + now.length }; });
      return { digest, lines: out.length, fresh: [...[...moved].map((i) => ({ from: units[i].lines[0], to: units[i].lines[1] })), ...fresh] };
    },
    links({ draft, circuits }) {
      const { units } = drafts.get(draft), ranges = units.filter((u) => circuits.some((c) => c.lines.some((l) => u.lines[0] <= l && l <= u.lines[1]))).map((u) => ({ from: u.lines[0], to: u.lines[1], scenarios: u.scenarios }));
      const used = new Set(ranges.flatMap((r) => r.scenarios));
      return { ranges, features: told(featuresIn([...used])).map(({ answers: _, ...f }) => ({ ...f, scenarios: f.scenarios.filter((s) => used.has(f.id + '#' + s)) })) };
    },
    'write-page'({ feature, draft, circuits }) {
      const { page, units, map, written, reader } = drafts.get(draft), was = keptPage(), features = featuresOf(), out = new Map();
      // Each circuit under the feature it serves most. One the change didn't touch stands where it stood.
      const said = new Map(circuits.map((c) => [c.id, { home: c.home === 'the page' ? null : c.home, serves: Object.fromEntries(c.serves.map(({ feature: f, ...s }) => [f, s])) }]));
      const homeOf = new Map([...features].map(([id, F]) => ['agent/' + F.file, id])), stood = (id) => { const k = was.circuits.get(id); return { home: k.feature && homeOf.get(k.feature), serves: k.source.serves }; };
      const home = new Map(); for (const [id, { id: _, ...circuit }] of Object.entries(written.sources)) { const at = said.get(id) ?? stood(id); written.sources[id] = { id, serves: at.serves, ...circuit }; home.set(at.home, [...(home.get(at.home) ?? []), id]); }
      const pick = (ids) => ({ sources: Object.fromEntries(ids.map((k) => [k, written.sources[k]])), trace: Object.fromEntries(ids.map((k) => [k, written.trace[k]])) }), base = PAGE.replace(/\.sej\.json$/, '/');
      const parts = [...home.keys()].filter(Boolean).sort(by).map((id) => { const file = base + id.replace(/\.v\d+$/, '') + '.sej.json';
        out.set(CLIENT + file, lay({ $schema: '../../../../../.sej.schema.json', file, of: PAGE, feature: 'agent/' + features.get(id).file, module: pick(home.get(id)) }) + '\n'); return file; });
      const { sources, trace, ...module } = written;
      out.set(CLIENT + PAGE, lay({ $schema: '../../../../.sej.schema.json', file: PAGE, parts, ...reachOf(page, written, reader), module: { ...module, ...pick(home.get(null)) } }) + '\n');
      out.set(SOURCE, page);
      const ORDER = ['lines', 'starts', 'in', 'does', 'side', 'scenarios', 'calls', 'contracts'], row = (u) => '  ' + JSON.stringify(Object.fromEntries([...ORDER, ...Object.keys(u).filter((k) => !ORDER.includes(k))].filter((k) => k in u).map((k) => [k, u[k]])));
      const text = read(MAP), at = text.indexOf('  {"lines":');
      out.set(MAP, text.slice(0, at).replace(map.digest, 'sha256:' + sha256(page).replace(/^sha256:/, '')).replace(/^ "lines": \d+,/m, ` "lines": ${linesOf(page).length},`) + units.map(row).join(',\n') + text.slice(text.lastIndexOf('}\n ]') + 1));
      const own = circuitOf(feature); out.set(own.file, own.text);
      const count = (texts, n) => ({ circuits: n, lines: linesOf(texts[SOURCE]).length, sej: Object.entries(texts).filter(([f]) => f !== SOURCE && f !== MAP && f !== own.file).reduce((k, [, t]) => k + linesOf(t).length, 0) });
      const before = Object.fromEntries([SOURCE, ...[PAGE, ...was.page.parts].map((f) => CLIENT + f)].map((f) => [f, read(f)]));
      const changed = [...out].filter(([f, t]) => !fs.existsSync(path.join(ROOT, f)) || read(f) !== t), gone = was.page.parts.map((f) => CLIENT + f).filter((f) => !out.has(f));
      for (const [f, t] of changed) { fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true }); fs.writeFileSync(path.join(ROOT, f), t); }
      for (const f of gone) fs.rmSync(path.join(ROOT, f));
      return { before: count(before, was.circuits.size), after: count(Object.fromEntries(out), Object.keys(written.sources).length), files: [...changed.map(([f]) => f), ...gone].sort(by) };
    },
    cases({ feature }) {
      const file = featureFiles().get(feature);
      if (!file) return { known: false, scenarios: [], outcomes: [], asks: [], cases: [] };
      const text = read(file), { spec } = featureOfGherkin(text);
      return { known: true, scenarios: spec.scenarios.map((s) => s.id), outcomes: spec.outcomes.map((o) => o.id), asks: spec.providers.filter((p) => p.id !== WORKED_OUT).map((p) => p.step),
        cases: casesIn(text).map((c) => ({ label: c.label, digest: sha256(canonical({ given: c.given, answers: c.answers ?? {} })) })) };
    },
    'write-case'({ feature, scenario, case: row }) {
      const file = featureFiles().get(feature), lines = read(file).split('\n'), cell = '      | ' + row.label.replaceAll('|', '\\|') + ' |';
      const from = lines.findIndex((l) => l.trim().split(' ')[0] === '@scenario:' + scenario); let to = lines.findIndex((l, i) => i > from && /^\s*(@|#@)/.test(l)); if (to < 0) to = lines.length;
      while (!lines[to - 1].trim()) to--;
      // A fixture the scenario already names is named once.
      const told = (l) => l.replace(/’/g, "'").replace(/\s+/g, ' ').trim(), named = lines.findIndex((l, i) => i > from && i < to && told(l) === told(cell));
      const has = lines.slice(from, to).some((l) => l.trim().startsWith('Examples:'));
      if (named > 0) lines[named] = cell; else lines.splice(to, 0, ...(has ? [cell] : ['', '    Examples: the fixtures that prove it', '      | fixture |', cell]));
      const last = lines.findLastIndex((l) => /^\s*#@/.test(l)); lines.splice(last + 1, 0, '  #@case ' + JSON.stringify(row));
      const text = formatGherkin(lines.join('\n')), { spec, refused } = compiled(text);
      if (refused) throw Error(refused);
      fs.writeFileSync(path.join(ROOT, file), text); const own = circuitOf(feature); fs.writeFileSync(path.join(ROOT, own.file), own.text);
      return { cases: casesIn(text).length, unproven: spec.scenarios.filter((s) => !s.fixtures?.length).length };
    },
    code({ feature }) {
      const { page, circuits } = keptPage(), { app, original, controller } = page.module, { units } = JSON.parse(read(MAP)), features = featuresOf(), F = features.get(feature);
      const opener = app.ports[original.call].source, spoken = Object.values(app.ports).map((p) => p.says), twice = new Set(spoken.filter((n, i) => spoken.indexOf(n) !== i)),
        name = (port) => { const said = app.ports[port]?.says ?? port; return twice.has(said) ? `${said} (line ${controller.entries[port].line})` : said; }, shared = new Set(controller.shared), portOf = new Map(Object.entries(app.ports).map(([port, p]) => [p.source, port]));
      // A function written in place belongs to the one that makes it, so what it uses is its maker's.
      const inline = /^on-line-\d+(-\d+)?$/, asks = (id) => circuits.get(id).source.steps.map((s) => s.expression?.fields).filter((f) => f?.action);
      const usesOf = (f, seen = new Set()) => { if (!['raise', 'bind'].includes(f.action)) return ['take', 'keep'].includes(f.action) && shared.has(f.name) ? [{ holds: f.name }] : [];
        if (!inline.test(f.port)) return [{ uses: name(f.port) }]; if (seen.has(f.port)) return []; seen.add(f.port); return asks(app.ports[f.port].source).flatMap((g) => usesOf(g, seen)); };
      const told = (said, from, to, used) => ({ name: said, from, to, uses: [...new Set(used.flatMap((u) => u.uses ?? []))].sort(by), holds: [...new Set(used.flatMap((u) => u.holds ?? []))].sort(by) });
      // What the page does as it opens stands in no function: each line of it is listed as itself.
      const opens = circuits.get(opener), at = new Map(opens.trace.map((x) => [x.at, x.line])), lines = Map.groupBy(opens.source.steps.filter((s) => s.expression?.fields?.action && at.get(s.name)), (s) => at.get(s.name));
      const all = [...[...circuits.keys()].filter((id) => id !== opener && !inline.test(portOf.get(id))).map((id) => { const e = controller.entries[portOf.get(id)]; return told(name(portOf.get(id)), e.line, e.end, asks(id).flatMap((f) => usesOf(f))); }),
        ...[...lines].map(([line, steps]) => told('line ' + line, line, line, steps.flatMap((s) => usesOf(s.expression.fields))))];
      const meets = (f, u) => u.lines[0] <= f.to && f.from <= u.lines[1], mine = all.filter((f) => units.some((u) => serving(u, feature) && meets(f, u))), names = new Set(mine.map((f) => f.name)), values = [...new Set(mine.flatMap((f) => f.holds))].sort(by);
      const near = all.filter((f) => mine.includes(f) || f.uses.some((n) => names.has(n))).map((f) => ({ ...f, uses: f.uses.filter((n) => names.has(n)), holds: mine.includes(f) ? f.holds : [] }));
      const ranges = units.filter((u) => serving(u, feature) || near.some((f) => meets(f, u))).map((u) => ({ from: u.lines[0], to: u.lines[1], scenarios: u.scenarios, calls: serving(u, feature) ? u.calls : [] }));
      const others = [...new Set(featuresIn(ranges.flatMap((r) => r.scenarios)))].filter((id) => id !== feature).sort(by);
      return { scenarios: (F?.spec.scenarios ?? []).map((s) => ({ id: s.id, cases: s.fixtures?.length ?? 0 })), functions: near, values: values.map((v) => ({ name: v, users: all.filter((f) => f.holds.includes(v)).length })), ranges, others: others.map((id) => ({ id, scenarios: [...new Set(ranges.flatMap((r) => r.scenarios))].filter((s) => s.startsWith(id + '#')).sort(by) })) };
    },
  };
  return {
    files: ({ asks, ...request }) => files[asks](request),
    async 'read-code-into-circuit'({ feature, draft }) {
      const held = drafts.get(draft), root = 'agent/js/page.js', of = await closureOf(root, async (name) => { if (name === root) return held.page;
        const a = CIRCUIT_FILES.get('/circuit/retirement/' + name) ?? CIRCUIT_FILES.get('/circuit/' + name); if (!a) throw Error('Missing ' + name);
        return a[2] && a[0].endsWith('.sej.json') ? a[2].toString() : read(CLIENT + a[0]); });
      const [file, ...links] = [...of].map(([p, source]) => attachmentOf({ name: p === root ? 'agent/page.js' : 'client/' + p, path: p, source })), reader = await linkedReader();
      const written = reader.read({ file, links, frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } }).written, was = keptPage();
      Object.assign(held, { written, reader });
      if (written.holes.length) return { holes: [...new Map(written.holes.map((h) => [h.line, { line: h.line, reason: h.reason ?? h.why ?? h.node }])).values()].sort((a, b) => a.line - b.line), circuits: [] };
      const lines = (id) => [...new Set((written.trace[id] ?? []).map((t) => t.line).filter(Boolean))].sort((a, b) => a - b), opener = written.app.ports[written.original.call].source;
      // A circuit may keep its name and its body and stand for other lines: a third function that reads the same takes the name of the second.
      const bound = (at) => [...new Set(held.units.flatMap((u) => (at.some((l) => u.lines[0] <= l && l <= u.lines[1]) ? u.scenarios : [])))].sort().join();
      const stood = (serves) => Object.entries(serves ?? {}).flatMap(([f, s]) => s.scenarios.map((x) => f + '#' + x)).sort().join();
      const touched = (id, at) => { const k = was.circuits.get(id); if (!k) return true; const { serves, ...bare } = k.source; return canonical(bare) !== canonical(written.sources[id]) || bound(at) !== stood(serves)
        || held.units.some((u, i) => (held.moved.has(i) || serving(u, feature)) && at.some((l) => u.lines[0] <= l && l <= u.lines[1])); };
      return { holes: [], circuits: Object.keys(written.sources).map((id) => ({ id, opens: id === opener, lines: lines(id) })).filter((c) => touched(c.id, c.lines)) };
    },
    'compile-gherkin': ({ feature }) => { const { refused, spec } = circuitOf(feature); return refused ? { refused } : { refused: null, steps: spec.providers.length, cases: spec.ruleRows.filter((r) => r.startsWith('#@case ')).length }; },
    async 'run-scenario-circuit'({ feature, case: row }) { const { source } = compiled(read(featureFiles().get(feature))), { outcome, result } = await fixtureRun(source, row, { world: { [source.id]: source } }); return { outcome, result }; },
  };
}
const casesIn = (text) => text.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('#@case ')).map((l) => JSON.parse(l.slice(7)));
/** What the page may reach: the files it opens later, the paths it asks under, and the contract and profile each call is held to. */
function reachOf(page, written, reader) {
  const spec = JSON.parse(read(CLIENT + 'kernel/data/kernel.json')), digest = sha256(read(CLIENT + 'kernel/js/controller.js')), used = new Set(Object.values(written.sources).flatMap((s) => s.steps.map((x) => x.provider))), hosts = spec.hosts.filter((h) => used.has(h.id));
  const registry = reader.declared.mapping.writes.rules.find((r) => r.id === 'module-bindings').revisions.at(-1).sej.$module.controller;
  return { registry, loads: [...new Set([...page.matchAll(/\bimport\('([^']+)'\)/g)].map((m) => path.posix.join('agent/js', m[1])))].sort(),
    exchangeBindings: { operations: { '/workspace/': { kind: 'session', methods: ['GET', 'POST'] }, '/circuit/': { kind: 'session', methods: ['GET'] } } },
    contracts: Object.fromEntries(hosts.map((h) => [h.id, { request: h.id === 'embody' ? registry.pageRequest : h.request, answer: h.answer }])),
    profiles: Object.fromEntries(hosts.map((h) => [h.id, { kernel: spec.kernel.id, profile: spec.kernel.id + '/' + h.id, entry: 'kernel/js/controller.js#' + h.id, digest }])) };
}
