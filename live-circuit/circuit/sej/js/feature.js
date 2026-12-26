// @ts-check
/**
 * A capability's canonical feature spec (sej/contracts/feature-spec.schema.json), and everything projected from it. Authoring begins with
 * the spec: the circuit's topology and the first SEJ are scaffolded from it, the Gherkin feature file and the professional document are drawn
 * from it, and so is the telemetry the capability emits. A change to the SEJ brings the spec back in step (featureOfSource, which
 * js/from-sej.js applySejEdits applies after every edit to a source that carries its spec), and the telemetry follows the spec and the SEJ,
 * so the three never drift. Pure; the same in the browser and in Node. The owner, 2026-12-11: “If you make a change to the SEJ, it will also
 * drive change in the upstream feature spec, which also changes downstream obsverability/telemetry. This makes every feature/capability whole
 * and truthful.”
 *
 *   scaffoldOfFeature(spec, o)   the scaffold js/from-sej.js scaffoldSej takes: the spec's inputs, a call for each provider it names with
 *                                the fields that provider takes, and its outcomes, each decided as the spec says or left for the author.
 *                                o: { world } (a provider's own source gives the fields it takes when the spec doesn't)
 *   featureOfSource(spec, src)   the spec in step with its SEJ: its inputs, providers and outcomes as the SEJ has them (what each says
 *                                kept); its scenarios as they are, a fixture the SEJ doesn't keep left for featureFindingsOf to name
 *   telemetryOf(spec, src)       the signals it emits: a span for the run and for each step, a count of each outcome, and each service
 *                                level's SLI bound to the signal it reads (or broken, when that signal is gone)
 *   gherkinOf(spec)              the canonical feature file, as Gherkin text
 *   documentOf(spec, src, W)     the professional document, as markdown; W: its headings (data/surface.json panels.feature)
 */

/** @param {any} x */
const clone = (x) => JSON.parse(JSON.stringify(x));
/** How the Gherkin's type cell marks an input the capability may be given without. */
const OPTIONAL = ' (optional)';
/** The port every worked-out value stands on (js/from-sej.js DERIVES). A provider row that names it asks for no provider: the step is the
 * project's own rule, so it is written in the SEJ and there is nothing to bind. */
export const WORKED_OUT = 'sda-authority-transformation-port.v1';

/** @param {any} spec @param {{ world?: Record<string, any> }} [o] */
export function scaffoldOfFeature(spec, o = {}) {
  const given = (spec.input?.fields ?? []).map((/** @type {any} */ f) => ({ name: f.name, ...(f.type ? { type: f.type } : {}), ...(f.schema ? { schema: f.schema } : {}), ...(f.required === false ? { required: false } : {}) }));
  const calls = (spec.providers ?? []).filter((/** @type {any} */ p) => p.kind !== 'statement').map((/** @type {any} */ p) => ({
    name: p.step,
    provider: p.id,
    ...(p.says ? { says: p.says } : {}),
    takes: p.takes ?? (o.world?.[p.id]?.given ?? []).map((/** @type {any} */ f) => f.name),
  }));
  const outcomes = (spec.outcomes ?? []).filter((/** @type {any} */ x) => x.decidedBy).map((/** @type {any} */ x) => ({ id: x.id, classification: x.classification ?? null, ...x.decidedBy }));
  return { id: spec.id, ...(spec.purpose ? { intent: spec.purpose.slice(0, 300) } : {}), given, calls, outcomes };
}

/**
 * The outcomes the spec names but leaves undecided go into the scaffolded source with no selection yet: each is written by the author.
 * @param {any} spec @param {any} source the scaffolded source @returns {{ source: any, open: string[] }}
 */
export function undecidedOf(spec, source) {
  const next = clone(source), open = /** @type {string[]} */ ([]);
  for (const x of spec.outcomes ?? []) {
    if (x.decidedBy || (next.outcomes ?? []).some((/** @type {any} */ y) => y.id === x.id)) continue;
    (next.outcomes ??= []).push({ id: x.id, classification: x.classification ?? null, when: { op: 'literal', value: null } });
    open.push('/outcomes/' + x.id + '/when');
  }
  return { source: next, open };
}

/** @param {any} spec @param {any} src */
export function featureOfSource(spec, src) {
  const next = clone(spec);
  const keep = (/** @type {any[]} */ was, /** @type {string} */ by) => new Map((was ?? []).map((x) => [x[by], x]));
  const fields = keep(spec.input?.fields, 'name');
  next.input = { ...(next.input ?? { contract: spec.id + '-request.v1' }), fields: (src.given ?? []).map((/** @type {any} */ f) => { const { required, ...kept } = fields.get(f.name) ?? {}; return { ...kept, name: f.name, ...(f.type ? { type: f.type } : {}), ...(f.schema ? { schema: f.schema } : {}), ...(f.required === false ? { required: false } : {}) }; }) };
  const providers = keep(spec.providers, 'step');
  const own = (/** @type {any} */ s) => !s.provider && !s.statement && providers.get(s.name)?.id === WORKED_OUT;
  next.providers = (src.steps ?? []).filter((/** @type {any} */ s) => s.provider || s.statement || own(s)).map((/** @type {any} */ s) => {
    const was = providers.get(s.name);
    if (own(s)) return was;
    const kind = s.statement ? 'statement' : s.role ? 'model' : (was?.kind ?? 'capability');
    const id = s.provider ?? (s.statement ? s.statement.language : s.name);
    return { ...(was && was.id === id ? was : { spec: kind === 'capability' ? id : null }), id, step: s.name, kind };
  });
  const outcomes = keep(spec.outcomes, 'id');
  next.outcomes = (src.outcomes ?? []).map((/** @type {any} */ x) => ({ ...(outcomes.get(x.id) ?? {}), id: x.id, classification: x.classification ?? outcomes.get(x.id)?.classification ?? null }));
  // A scenario's fixtures are the spec's own: a label the SEJ doesn't keep (yet) stays, and featureFindingsOf names it.
  next.scenarios = clone(spec.scenarios ?? []);
  return next;
}

/** @param {any} spec @param {any} src */
export function telemetryOf(spec, src) {
  const cap = spec.id;
  /** @type {{ id: string, kind: string, name: string, of?: string, provider?: string|null, labels?: Record<string, string> }[]} */
  const signals = [{ id: 'run', kind: 'span', name: cap + '.run' }];
  for (const s of src.steps ?? [])
    signals.push({ id: 'step:' + s.name, kind: 'span', name: cap + '.' + s.name, of: s.each ? 'each' : s.statement ? 'statement' : s.provider ? 'call' : 'value', provider: s.provider ?? null });
  for (const x of src.outcomes ?? []) signals.push({ id: 'outcome:' + x.id, kind: 'count', name: cap + '.outcome', labels: { outcome: x.id } });
  const ids = new Set(signals.map((s) => s.id));
  const levels = (spec.levels ?? []).map((/** @type {any} */ l) => ({ id: l.id, sli: l.sli, slo: l.slo, measures: l.measures, reads: ids.has(l.measures) ? signals.find((s) => s.id === l.measures)?.name ?? null : null, broken: !ids.has(l.measures) }));
  return { signals, levels };
}

/** A data table's row, each cell trimmed and its pipes escaped. @param {any[]} cells */
const rowOf = (cells) => '| ' + cells.map((c) => String(c ?? '').replace(/\|/g, '\\|')).join(' | ') + ' |';
/** A decision as a table cell: the step's answer at a path, equal to a value written as JSON. @param {any} d */
const decisionOf = (d) => (d ? d.step + '.' + d.path + ' is ' + JSON.stringify(d.is) : '');
/** A decision read back from its text: the step, the path of its answer, and the value it is. Null where the text isn't one. @param {string | undefined} text */
function decisionIn(text) {
  const m = /^([\w.-]+?)\.(.+) is (.+)$/.exec(text ?? '');
  return m ? { step: m[1], path: m[2], is: JSON.parse(m[3]) } : null;
}
/** What a provider row that begins with “Only when” sends its request on: an earlier answer and its value, written as an outcome's decision is.
 * Null for a row that begins otherwise. @param {string | undefined} says @returns {{ step: string, path: string, is: any } | null} */
export function conditionOf(says) {
  const m = /^Only when ([\w-]+\.[\w.-]+ is (?:"(?:[^"\\]|\\.)*"|true|false|-?\d+(?:\.\d+)?))(?=[\s,.;]|$)/.exec(says ?? '');
  return m ? decisionIn(m[1]) : null;
}

/**
 * The canonical feature file, as Gherkin: its tags, the Feature line and the user story, its purpose, then a Background whose data tables
 * hold the input's fields, the outcomes and the providers, its scenarios (each with the fixtures that prove it as Examples), and a scenario
 * for each service level. featureOfGherkin reads the same text back, so the spec can be pasted or typed as the feature file it is.
 * @param {any} spec
 */
export function gherkinOf(spec) {
  const L = /** @type {string[]} */ ([]);
  L.push(['@capability:' + spec.id, ...(spec.status ? ['@status:' + spec.status] : [])].join(' '));
  L.push('Feature: ' + spec.title);
  L.push('  As ' + spec.story.as, '  I want ' + spec.story.want, '  So that ' + spec.story.soThat);
  if (spec.purpose) L.push('', '  ' + spec.purpose);
  L.push('', '  Background:');
  L.push('    Given the input ' + spec.input.contract);
  L.push('      ' + rowOf(['field', 'type', 'what it is', 'schema']));
  for (const f of spec.input.fields ?? []) L.push('      ' + rowOf([f.name, (f.type ?? '') + (f.required === false ? OPTIONAL : ''), f.says ?? '', f.schema ? JSON.stringify(f.schema) : '']));
  L.push('    When ' + spec.event.responsibility);
  L.push('    Then it ends at one of its outcomes' + (spec.outcomeContract ? ' in ' + spec.outcomeContract : ''));
  L.push('      ' + rowOf(['outcome', 'classification', 'what it means', 'decided by']));
  for (const x of spec.outcomes ?? []) L.push('      ' + rowOf([x.id, x.classification ?? '', x.says ?? '', decisionOf(x.decidedBy)]));
  if ((spec.providers ?? []).length) {
    L.push('    And it calls its providers');
    L.push('      ' + rowOf(['step', 'provider', 'kind', 'takes', 'spec', 'what it is asked for']));
    for (const p of spec.providers) L.push('      ' + rowOf([p.step, p.id, p.kind ?? '', (p.takes ?? []).join(', '), p.spec ?? '', p.says ?? '']));
  }
  if (spec.ruleRows?.length) L.push('', ...spec.ruleRows.map((/** @type {string} */ row) => '  ' + row));
  for (const sc of spec.scenarios ?? []) {
    L.push('');
    L.push('  ' + ['@scenario:' + sc.id, ...(sc.status ? ['@status:' + sc.status] : []), ...(sc.providers?.length ? ['@providers:' + sc.providers.join(',')] : [])].join(' '));
    L.push('  Scenario: ' + sc.title);
    for (const line of scenarioLines(sc)) L.push('    ' + line);
    if (sc.fixtures?.length) {
      L.push('', '    Examples: the fixtures that prove it', '      ' + rowOf(['fixture']));
      for (const f of sc.fixtures) L.push('      ' + rowOf([f]));
    }
  }
  for (const l of spec.levels ?? []) {
    L.push('', '  @slo:' + l.id, '  Scenario: its ' + l.id + ' service level is met', '    Given the service level:', '      ' + rowOf(['SLI', 'SLO target', 'baseline', 'measures']), '      ' + rowOf([l.sli, l.slo, l.baseline ?? '', l.measures]));
  }
  return formatGherkin(L.join('\n'));
}

/**
 * The feature file and the visible caption use the same Gherkin clauses in the same order.
 * The owner, 2026-12-22: “Each step in the scene is a scenario (give x, when y happens, then z is the outcome).” And: “.feature files
 * essentially drive the captions.”
 * @param {{ given: string[], when: string[], then: string[] }} sc
 */
function scenarioLines(sc) {
  /** @param {string} keyword @param {string[]} clauses */
  const lines = (keyword, clauses) => clauses.map((clause, i) => (i ? 'And' : keyword) + ' ' + clause);
  return [...lines('Given', sc.given), ...lines('When', sc.when), ...lines('Then', sc.then)];
}

/** A scenario's caption: its Given, When and Then, one clause a line, exactly as its feature file writes them. @param {{ given: string[], when: string[], then: string[] }} sc */
export function captionOf(sc) {
  return scenarioLines(sc).join('\n');
}

/**
 * Locate provider names only in the event and its effects. Keep their exact spelling
 * from the feature and the contract identity behind each highlighted name.
 * @param {string} caption @param {{id:string,name:string}[]} providers
 */
export function providerSpans(caption, providers) {
  const start = caption.indexOf('\nWhen ');
  const spans = providers.map(({ id, name }) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp('(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])', 'iu').exec(caption.slice(start));
    if (!match) throw new Error(`Provider ${id} must be named as ${name} in When or Then`);
    const from = start + match.index;
    return { id, from, to: from + match[0].length };
  });
  for (let i = 1; i < spans.length; i++) if (spans[i].from < spans[i - 1].to) throw new Error('List distinct @providers in caption order');
  return spans;
}

/**
 * A feature file read back into its spec: the inverse of gherkinOf, for a spec pasted or typed as Gherkin. Answers the spec, or the line it
 * could not read.
 * @param {string} text @returns {{ spec: any } | { refused: string, line: number }}
 */
export function featureOfGherkin(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const cells = (/** @type {string} */ l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  /** @type {any} */
  const spec = { id: '', title: '', story: { as: '', want: '', soThat: '' }, input: { contract: '', fields: [] }, event: { id: '', responsibility: '' }, outcomes: [], providers: [], scenarios: [], levels: [] };
  /** @type {string|null} */ let table = null;
  /** @type {any} */ let sc = null, tags = /** @type {Record<string, string>} */ ({}), part = 'head', last = '', rows = false;
  const purpose = /** @type {string[]} */ ([]);
  for (let n = 0; n < lines.length; n++) {
    const l = lines[n], t = l.trim();
    if (!t || t.startsWith('#')) { table = t ? table : table; continue; }
    if (t.startsWith('|')) {
      const c = cells(t);
      if (!table) return { refused: 'a table with no step before it', line: n + 1 };
      // A table's first row is its head, whatever a later row's first cell says (a step may be named outcome).
      if (!rows) { rows = true; continue; }
      if (table === 'fields') { const opt = c[1].endsWith(OPTIONAL), ty = opt ? c[1].slice(0, -OPTIONAL.length) : c[1]; spec.input.fields.push({ name: c[0], ...(ty ? { type: ty } : {}), ...(c[2] ? { says: c[2] } : {}), ...(c[3] ? { schema: JSON.parse(c[3]) } : {}), ...(opt ? { required: false } : {}) }); }
      else if (table === 'outcomes') {
        const decidedBy = decisionIn(c[3]);
        spec.outcomes.push({ id: c[0], classification: c[1] || null, ...(c[2] ? { says: c[2] } : {}), ...(decidedBy ? { decidedBy } : {}) });
      } else if (table === 'providers') spec.providers.push({ step: c[0], id: c[1], ...(c[2] ? { kind: c[2] } : {}), ...(c[3] ? { takes: c[3].split(',').map((x) => x.trim()) } : {}), spec: c[4] || null, ...(c[5] ? { says: c[5] } : {}) });
      else if (table === 'fixtures') (sc.fixtures ??= []).push(c[0]);
      else if (table === 'level') spec.levels.push({ id: tags.slo, sli: c[0], slo: c[1], ...(c[2] ? { baseline: c[2] } : {}), measures: c[3] });
      continue;
    }
    table = null;
    rows = false;
    if (t.startsWith('@')) { tags = Object.fromEntries(t.split(/\s+/).map((x) => { const [k, ...v] = x.slice(1).split(':'); return [k, v.join(':')]; })); if (part === 'head') { spec.id = tags.capability ?? ''; if (tags.status) spec.status = tags.status; } continue; }
    if (t.startsWith('Feature: ')) { spec.title = t.slice(9); part = 'story'; continue; }
    if (part === 'story' && t.startsWith('As ')) { spec.story.as = t.slice(3); continue; }
    if (part === 'story' && t.startsWith('I want ')) { spec.story.want = t.slice(7); continue; }
    if (part === 'story' && t.startsWith('So that ')) { spec.story.soThat = t.slice(8); part = 'purpose'; continue; }
    if (t === 'Background:') { part = 'background'; continue; }
    if (part === 'purpose') { purpose.push(t); continue; }
    if (t.startsWith('Scenario: ')) {
      if (tags.slo) { part = 'level'; sc = null; continue; }
      sc = { id: tags.scenario ?? 'scenario-' + (spec.scenarios.length + 1), title: t.slice(10), ...(tags.status ? { status: tags.status } : {}), given: [], when: [], then: [] };
      if (tags.providers) sc.providers = tags.providers.split(',');
      spec.scenarios.push(sc); part = 'scenario'; tags = {}; continue;
    }
    const kw = /^(Given|When|Then|And|But) (.*)$/.exec(t);
    if (t.startsWith('Examples:')) { table = 'fixtures'; continue; }
    if (!kw) return { refused: 'a line the feature file does not read', line: n + 1 };
    const word = kw[1] === 'And' || kw[1] === 'But' ? last : kw[1];
    last = word;
    if (part === 'background') {
      if (word === 'Given') { spec.input.contract = kw[2].replace(/^the input /, ''); table = 'fields'; }
      else if (word === 'When') spec.event.responsibility = kw[2];
      else if (word === 'Then') { const m = / in (\S+)$/.exec(kw[2]); if (m) spec.outcomeContract = m[1]; table = 'outcomes'; }
      if (kw[1] === 'And' && /calls its providers/.test(kw[2])) table = 'providers';
    } else if (part === 'scenario' && sc) sc[word.toLowerCase()].push(kw[2]);
    else if (part === 'level') { table = 'level'; tags = { ...tags }; }
  }
  if (!spec.id) return { refused: 'no @capability tag', line: 1 };
  if (purpose.length) spec.purpose = purpose.join(' ');
  spec.event.id = spec.id + '-requested';
  return { spec };
}

/** @param {any} spec @param {any} src @param {any} W */
export function documentOf(spec, src, W) {
  const t = telemetryOf(spec, src);
  const row = (/** @type {any[]} */ cells) => '| ' + cells.map((c) => String(c ?? '').replace(/\|/g, '\\|')).join(' | ') + ' |';
  const table = (/** @type {string[]} */ head, /** @type {any[][]} */ rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
  const parts = [
    '# ' + spec.title,
    '',
    '**' + W.story + '** ' + [spec.story.as, spec.story.want, spec.story.soThat].join(' · '),
    ...(spec.purpose ? ['', spec.purpose] : []),
    '',
    '## ' + W.input + ' (`' + spec.input.contract + '`)',
    '',
    table(W.fieldHead, (spec.input.fields ?? []).map((/** @type {any} */ f) => [f.name, (f.type ?? '') + (f.required === false ? OPTIONAL : ''), f.says ?? ''])),
    '',
    '## ' + W.event,
    '',
    '`' + spec.event.id + '`: ' + spec.event.responsibility,
    '',
    '## ' + W.outcomes,
    '',
    table(W.outcomeHead, (spec.outcomes ?? []).map((/** @type {any} */ x) => [x.id, x.classification ?? '', x.says ?? ''])),
    '',
    '## ' + W.providers,
    '',
    table(W.providerHead, (spec.providers ?? []).map((/** @type {any} */ p) => [p.step, p.id, p.kind ?? '', p.says ?? ''])),
    '',
    '## ' + W.scenarios,
    '',
    ...(spec.scenarios ?? []).flatMap((/** @type {any} */ s) => ['### ' + s.title, '', ...s.given.map((/** @type {string} */ g) => '- Given ' + g), ...s.when.map((/** @type {string} */ g) => '- When ' + g), ...s.then.map((/** @type {string} */ g) => '- Then ' + g), ...(s.fixtures?.length ? ['', W.provedBy + ' ' + s.fixtures.join('; ')] : []), '']),
    '## ' + W.levels,
    '',
    table(W.levelHead, t.levels.map((l) => [l.id, l.sli, l.slo, l.reads ?? W.broken])),
    '',
    '## ' + W.telemetry,
    '',
    table(W.signalHead, t.signals.map((s) => [s.name, s.kind, s.labels ? Object.values(s.labels).join(', ') : s.of ?? '', s.provider ?? ''])),
  ];
  return parts.join('\n') + '\n';
}

/**
 * The piece of the spec a part of the circuit comes from, for the click that reveals it beside its SEJ: an input its field, a step the
 * provider entry it calls (and that provider's own spec) or the event it serves when it calls none, an outcome what the spec says of it and
 * the scenarios that end there, and for each the service levels that read its signal. With the Gherkin lines that say it, so the reveal shows
 * the spec and the SEJ it became side by side, linked by the part.
 *
 *   specOfPart(spec, part, o)   part: "field:<name>" | "operation:<name>" | "variant:<id>" | "event" | "provider:<id>" | "then";
 *                               o: { requestSuffix } (a call's request step is the call's own part) → { part, at, says, entry, lines,
 *                               levels, scenarios, spec } or null when the source carries no spec
 */
/** @param {any} spec @param {string} part @param {{ requestSuffix?: string }} [o] */
export function specOfPart(spec, part, o = {}) {
  if (!spec) return null;
  const [kind, ...rest] = part.split(':'), key = rest.join(':');
  const lines = gherkinOf(spec).split('\n');
  const said = (/** @type {(l: string) => boolean} */ f) => lines.filter((l) => l.trim() && f(l)).map((l) => l.trim());
  // A table row by its cells: the row of the table whose first cell is the name, and every other cell given matching.
  const cellsOf = (/** @type {string} */ l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim());
  const row = (/** @type {string[]} */ want) => said((l) => l.trim().startsWith('|') && want.every((w, i) => (w === '*' ? true : cellsOf(l)[i] === w)));
  const head = (/** @type {string} */ first) => said((l) => l.trim().startsWith('|') && cellsOf(l)[0] === first);
  const levels = (/** @type {string} */ signal) => (spec.levels ?? []).filter((/** @type {any} */ l) => l.measures === signal).map((/** @type {any} */ l) => ({ id: l.id, sli: l.sli, slo: l.slo }));
  const base = { part, at: null, says: null, entry: null, lines: /** @type {string[]} */ ([]), levels: /** @type {any[]} */ ([]), scenarios: /** @type {string[]} */ ([]), spec: null };
  if (kind === 'field') {
    const i = (spec.input?.fields ?? []).findIndex((/** @type {any} */ f) => f.name === key);
    const f = spec.input?.fields?.[i];
    return { ...base, at: i < 0 ? null : '/input/fields/' + i, says: f?.says ?? null, entry: f ?? null, lines: [...said((l) => l.includes('Given the input ')), ...head('field'), ...row([key])] };
  }
  if (kind === 'operation' || kind === 'provider') {
    const suffix = o.requestSuffix ?? '-request';
    const step = kind === 'operation' && key.endsWith(suffix) && (spec.providers ?? []).some((/** @type {any} */ p) => p.step === key.slice(0, -suffix.length)) ? key.slice(0, -suffix.length) : key;
    const i = (spec.providers ?? []).findIndex((/** @type {any} */ p) => (kind === 'provider' ? p.id === key : p.step === step));
    const p = spec.providers?.[i];
    if (!p) return { ...base, at: '/event', says: spec.event.responsibility, entry: spec.event, lines: said((l) => l.trim().startsWith('When ')).slice(0, 1), levels: levels('step:' + step) };
    return { ...base, at: '/providers/' + i, says: p.says ?? null, entry: p, lines: [...said((l) => l.trim() === 'And it calls its providers'), ...head('step'), ...row([p.step, p.id])], levels: levels('step:' + p.step), spec: p.spec ?? null };
  }
  if (kind === 'variant') {
    const i = (spec.outcomes ?? []).findIndex((/** @type {any} */ x) => x.id === key);
    const x = spec.outcomes?.[i];
    const scenarios = (spec.scenarios ?? []).filter((/** @type {any} */ s) => s.then.some((/** @type {string} */ t) => t.includes(key))).map((/** @type {any} */ s) => s.title);
    return { ...base, at: i < 0 ? null : '/outcomes/' + i, says: x?.says ?? null, entry: x ?? null, lines: [...said((l) => l.trim().startsWith('Then it ends at one of its outcomes')), ...head('outcome'), ...row([key])], levels: levels('outcome:' + key), scenarios };
  }
  if (kind === 'event') return { ...base, at: '/event', says: spec.event.responsibility, entry: spec.event, lines: said((l) => l.trim().startsWith('When ')).slice(0, 1), levels: levels('run') };
  return { ...base, at: '/outcomes', says: spec.outcomeContract ?? null, entry: { outcomeContract: spec.outcomeContract ?? null, outcomes: spec.outcomes }, lines: said((l) => l.includes('Then it ends')), levels: levels('run') };
}

/**
 * Gherkin in its structure, as the editor keeps it while it is typed: tags and the Feature line flush, the story and each Background,
 * Rule and Scenario two in, steps four in, Examples four in, and each table six in with its columns aligned. structureOfGherkin answers the
 * outline the editor draws beside it: each block with its line, depth and title.
 *
 *   formatGherkin(text)       → the same feature, laid out
 *   structureOfGherkin(text)  → [{ line, depth, kind: 'feature'|'background'|'scenario'|'level'|'rule'|'examples'|'table', title }]
 */
/** @param {string} text */
export function formatGherkin(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const out = /** @type {string[]} */ ([]);
  let inFeature = false, block = /** @type {string[][]} */ ([]);
  const flush = () => {
    if (!block.length) return;
    const widths = block[0].map((_, i) => Math.max(...block.map((r) => (r[i] ?? '').length)));
    for (const r of block) out.push('      | ' + widths.map((w, i) => (r[i] ?? '').padEnd(w)).join(' | ') + ' |');
    block = [];
  };
  for (const raw of lines) {
    const t = raw.trim();
    if (t.startsWith('|')) { block.push(t.replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim())); continue; }
    flush();
    if (!t) { out.push(''); continue; }
    if (t.startsWith('Feature:')) { inFeature = true; out.push(t); continue; }
    if (t.startsWith('@')) { out.push((inFeature ? '  ' : '') + t); continue; }
    if (/^(Background|Scenario|Scenario Outline|Rule):/.test(t)) { out.push('  ' + t); continue; }
    if (/^(Given|When|Then|And|But|Examples:|\*)/.test(t)) { out.push('    ' + t); continue; }
    if (t.startsWith('#')) { out.push((inFeature ? '    ' : '') + t); continue; }
    out.push((inFeature ? '  ' : '') + t);
  }
  flush();
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n');
}

/** @param {string} text */
export function structureOfGherkin(text) {
  const out = /** @type {{ line: number, depth: number, kind: string, title: string }[]} */ ([]);
  let tags = '', inTable = false;
  String(text).replace(/\r\n/g, '\n').split('\n').forEach((raw, n) => {
    const t = raw.trim();
    if (t.startsWith('|')) { if (!inTable) out.push({ line: n + 1, depth: 3, kind: 'table', title: t.split('|').filter((c) => c.trim()).map((c) => c.trim()).join(' · ') }); inTable = true; return; }
    inTable = false;
    if (t.startsWith('@')) { tags = t; return; }
    const m = /^(Feature|Background|Scenario Outline|Scenario|Rule|Examples):\s*(.*)$/.exec(t);
    if (!m) return;
    const kind = m[1] === 'Feature' ? 'feature' : m[1] === 'Background' ? 'background' : m[1] === 'Rule' ? 'rule' : m[1] === 'Examples' ? 'examples' : /@slo:/.test(tags) ? 'level' : 'scenario';
    out.push({ line: n + 1, depth: kind === 'feature' ? 0 : kind === 'examples' ? 2 : 1, kind, title: m[2] || m[1] });
    tags = '';
  });
  return out;
}

/**
 * Where the feature write-up and the SEJ disagree, as findings a design raises wherever a capability or its circuit is inspected (its
 * circuit, the ontology review, the change set, every lens): each names its rule (data/sej.json `feature.rules`: its level), the part of
 * the circuit it sits on, the pointer into the spec and what fills its words (data/surface.json panels.feature.rules). What the SEJ settles
 * on its own (a field, a provider or an outcome added or taken away) the spec follows already (featureOfSource); these are what it can't:
 * what only a person can say or decide.
 *
 *   featureFindingsOf(spec, src, o)   o: { runs?: { [fixture label]: a js/from-sej.js fixtureRunOf answer }, specs?: { [id]: spec } }
 *                                     → [{ rule, part, at, vars }]
 */
/** @param {any} spec @param {any} src @param {{ runs?: Record<string, any>, specs?: Record<string, any> }} [o] */
export function featureFindingsOf(spec, src, o = {}) {
  if (!spec) return [{ rule: 'no-spec', part: 'capability', at: null, vars: { cap: src?.id ?? '' } }];
  const F = /** @type {{ rule: string, part: string, at: string|null, vars: Record<string, any> }[]} */ ([]);
  const steps = new Map((src.steps ?? []).map((/** @type {any} */ s) => [s.name, s]));
  const whens = new Map((src.outcomes ?? []).map((/** @type {any} */ x) => [x.id, x.when]));
  (spec.outcomes ?? []).forEach((/** @type {any} */ x, /** @type {number} */ i) => {
    const w = whens.get(x.id);
    if (w === undefined) F.push({ rule: 'outcome-unwritten', part: 'then', at: '/outcomes/' + i, vars: { outcome: x.id } });
    // A source read from the estate may keep no selection at all (the estate picks the outcome from the status its last step answers): that
    // is not the scaffold's open selection, which the author still has to write.
    else if (w === null) F.push({ rule: 'outcome-by-status', part: 'variant:' + x.id, at: '/outcomes/' + i, vars: { outcome: x.id } });
    else if (!w || (w.op === 'literal' && w.value === null)) F.push({ rule: 'outcome-undecided', part: 'variant:' + x.id, at: '/outcomes/' + i, vars: { outcome: x.id } });
    if (!x.says) F.push({ rule: 'outcome-unsaid', part: 'variant:' + x.id, at: '/outcomes/' + i, vars: { outcome: x.id } });
    if (x.decidedBy && w && !JSON.stringify(w).includes('"' + x.decidedBy.step)) F.push({ rule: 'outcome-decided-elsewhere', part: 'variant:' + x.id, at: '/outcomes/' + i + '/decidedBy', vars: { outcome: x.id, step: x.decidedBy.step } });
  });
  (spec.input?.fields ?? []).forEach((/** @type {any} */ f, /** @type {number} */ i) => {
    if (!(src.given ?? []).some((/** @type {any} */ g) => g.name === f.name)) F.push({ rule: 'field-unread', part: 'field:' + f.name, at: '/input/fields/' + i, vars: { field: f.name } });
    if (!f.says) F.push({ rule: 'field-unsaid', part: 'field:' + f.name, at: '/input/fields/' + i, vars: { field: f.name } });
  });
  (spec.providers ?? []).forEach((/** @type {any} */ p, /** @type {number} */ i) => {
    const st = steps.get(p.step);
    if (!st) { F.push({ rule: 'provider-uncalled', part: 'provider:' + p.id, at: '/providers/' + i, vars: { provider: p.id, step: p.step } }); return; }
    if (!p.says) F.push({ rule: 'provider-unsaid', part: 'operation:' + p.step, at: '/providers/' + i, vars: { provider: p.id, step: p.step } });
    if (p.kind === 'capability' && !p.spec) F.push({ rule: 'provider-unspecced', part: 'provider:' + p.id, at: '/providers/' + i + '/spec', vars: { provider: p.id } });
    const composed = st.expression?.op === 'object' ? Object.keys(st.expression.fields ?? {}) : null;
    const missing = composed && p.takes ? p.takes.filter((/** @type {string} */ f) => !composed.includes(f)) : [];
    if (missing.length) F.push({ rule: 'provider-takes-unsent', part: 'operation:' + p.step, at: '/providers/' + i + '/takes', vars: { provider: p.id, step: p.step, fields: missing.join(', ') } });
    const own = p.spec ? o.specs?.[p.spec] : null;
    if (p.spec && o.specs && !own) F.push({ rule: 'provider-spec-missing', part: 'provider:' + p.id, at: '/providers/' + i + '/spec', vars: { provider: p.id, spec: p.spec } });
    const unknown = own && p.takes ? p.takes.filter((/** @type {string} */ f) => !(own.input?.fields ?? []).some((/** @type {any} */ g) => g.name === f)) : [];
    if (unknown.length) F.push({ rule: 'provider-takes-unknown', part: 'operation:' + p.step, at: '/providers/' + i + '/takes', vars: { provider: p.id, fields: unknown.join(', ') } });
  });
  // A personal or health value (a field whose schema says x-classification pii or phi) sent to a model unredacted: read by a model step's
  // request outside a digest. The person reads and approves the redaction (js/repair.js redact).
  const classified = new Map((src.given ?? []).filter((/** @type {any} */ g) => ['pii', 'phi'].includes(g.schema?.['x-classification'])).map((/** @type {any} */ g) => [g.name, g.schema['x-classification']]));
  /** The inputs an expression reads outside a digest. @param {any} x @param {boolean} under @returns {string[]} */
  const raw = (x, under) => {
    if (x === null || typeof x !== 'object') return [];
    if (Array.isArray(x)) return x.flatMap((y) => raw(y, under));
    if (x.op === 'path' && !under && (!x.from || x.from === 'input')) return [String(x.path ?? '').split('.')[0]];
    return Object.entries(x).flatMap(([k, v]) => (k === 'op' ? [] : raw(v, under || x.op === 'sha256' || x.op === 'redact')));
  };
  for (const st of src.steps ?? []) {
    const p = (spec.providers ?? []).find((/** @type {any} */ x) => x.step === st.name);
    if (!(st.role || p?.kind === 'model')) continue;
    for (const f of [...new Set(raw(st.expression ?? null, false))].filter((n) => classified.has(n))) F.push({ rule: 'classified-to-model', part: 'operation:' + st.name, at: '/input/fields/' + (spec.input?.fields ?? []).findIndex((/** @type {any} */ x) => x.name === f), vars: { field: f, class: classified.get(f), step: st.name } });
  }
  const signals = new Set(telemetryOf(spec, src).signals.map((s) => s.id));
  (spec.levels ?? []).forEach((/** @type {any} */ l, /** @type {number} */ i) => {
    if (!signals.has(l.measures)) F.push({ rule: 'level-signal-gone', part: l.measures.startsWith('step:') ? 'operation:' + l.measures.slice(5) : l.measures.startsWith('outcome:') ? 'variant:' + l.measures.slice(8) : 'event', at: '/levels/' + i + '/measures', vars: { level: l.id, signal: l.measures } });
  });
  const labels = new Set((src.examples ?? []).map((/** @type {any} */ e) => e.label));
  (spec.scenarios ?? []).forEach((/** @type {any} */ sc, /** @type {number} */ i) => {
    if (!sc.fixtures?.length) { F.push({ rule: 'scenario-unproved', part: 'event', at: '/scenarios/' + i, vars: { scenario: sc.title } }); return; }
    for (const f of sc.fixtures) if (!labels.has(f)) F.push({ rule: 'scenario-fixture-gone', part: 'event', at: '/scenarios/' + i + '/fixtures', vars: { scenario: sc.title, fixture: f } });
    const ends = (spec.outcomes ?? []).map((/** @type {any} */ x) => x.id).filter((/** @type {string} */ id) => sc.then.some((/** @type {string} */ t) => t.includes(id)));
    for (const f of sc.fixtures) {
      const run = o.runs?.[f];
      if (run && ends.length && !ends.includes(run.outcome)) F.push({ rule: 'scenario-ends-elsewhere', part: run.outcome ? 'variant:' + run.outcome : 'then', at: '/scenarios/' + i, vars: { scenario: sc.title, fixture: f, outcome: run.outcome ?? '-', expected: ends.join(', ') } });
    }
  });
  return F;
}

/**
 * The MCP tool a capability is offered to models as, projected from its spec like everything else: its name the capability, its description
 * the spec's title and purpose, its input schema the spec's input fields (each with its schema and what it is), and what it can end at. So
 * a change to the spec changes the tool, and a tool can't say what its spec doesn't.
 *
 *   toolOfFeature(spec) → { name, description, inputSchema, outcomes }
 */
/** @param {any} spec */
export function toolOfFeature(spec) {
  const fields = spec.input?.fields ?? [];
  return {
    name: spec.id,
    description: [spec.title, spec.purpose].filter(Boolean).map((t) => (/[.!?]$/.test(t) ? t : t + '.')).join(' '),
    inputSchema: {
      type: 'object',
      required: fields.filter((/** @type {any} */ f) => f.required !== false).map((/** @type {any} */ f) => f.name),
      properties: Object.fromEntries(fields.map((/** @type {any} */ f) => [f.name, { ...(f.schema ?? (f.type ? { type: f.type } : {})), ...(f.says ? { description: f.says } : {}) }])),
    },
    outcomes: (spec.outcomes ?? []).map((/** @type {any} */ x) => ({ id: x.id, ...(x.says ? { says: x.says } : {}) })),
  };
}
