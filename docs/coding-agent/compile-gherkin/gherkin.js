// compile-gherkin's leaf: the engine's featureOfGherkin (sej/js/feature.js), then rule.js. Composed by parse.mjs; never edited by hand.
const OPTIONAL = ' (optional)';
function decisionIn(text) {
  const m = /^([\w.-]+?)\.(.+) is (.+)$/.exec(text ?? '');
  return m ? { step: m[1], path: m[2], is: JSON.parse(m[3]) } : null;
}
function featureOfGherkin(text) {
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
// compile-gherkin's leaf, after the engine's own featureOfGherkin (sej/js/feature.js, prepended by parse.mjs): Gherkin's table rule and
// what a feature must name to compile, as Build's compileOf works them out (agent/js/build.js). Its globals are the step's input: the
// feature's text and Build's words for each refusal. It answers { spec } or { refused, line }, the first line it can't read.
function compiled(text, words) {
  const fill = (s, v) => String(s).replace(/\{([a-zA-Z][a-zA-Z0-9.]*)\}/g, (_, k) => String(v[k] ?? ''));
  const lines = String(text).split('\n');
  let p;
  try { p = featureOfGherkin(text); } catch (e) { p = { refused: e.message, line: lines.length }; }
  let width = 0, row = null;
  for (const [i, l] of lines.entries()) {
    const x = l.trim();
    if (!x.startsWith('|')) { width = 0; continue; }
    const cells = x.length > 1 && /(?<!\\)\|$/.test(x) ? x.slice(1, -1).split(/(?<!\\)\|/).length : 0;
    if (!cells) { row = { refused: words.rowOpen, line: i + 1 }; break; }
    if (width && cells !== width) { row = { refused: fill(words.rowCells, { cells, width }), line: i + 1 }; break; }
    width = width || cells;
  }
  const rows = new Set((p.spec?.providers ?? []).map((r) => r.id));
  const named = (p.spec?.scenarios ?? []).flatMap((sc) => (sc.providers ?? []).filter((id) => !rows.has(id))
    .map((provider) => ({ refused: fill(words.undeclared, { provider }), line: lines.findIndex((l) => l.includes(`@scenario:${sc.id} `)) + 1 })));
  const first = [p.refused ? p : null, row, ...named].filter(Boolean).sort((a, z) => a.line - z.line)[0];
  const spec = p.spec, missing = !spec ? null : !spec.input?.fields?.length ? words.noInput : !spec.outcomes?.length ? words.noOutcomes : !spec.providers?.length ? words.noProviders : null;
  return first ? { refused: first.refused, line: first.line } : missing ? { refused: missing, line: lines.length } : { spec };
}
compiled(text, words);
