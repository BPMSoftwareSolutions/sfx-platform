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
