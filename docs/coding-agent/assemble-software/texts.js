// assemble-software's leaf, run by sej-expression-language-v1 (its globals the step's input, its last value its answer): each file's text as
// the project keeps it, two-space JSON and a newline, a circuit's without its ports, fixtures and feature; each feature digest's hex; each
// fixture's id from its label; and the numbers summed. Indenting a value of any depth, taking text apart and summing a list of any length
// are no kernel operator's. What project-store answered, where the step before carries it, passes through.
function alone({ providers, examples, feature, ...rest }) { return rest; }
({
  files: files.map((f) => ({ path: f.path, kind: f.kind, text: JSON.stringify(f.circuit ? alone(f.value) : f.value, null, 2) + '\n' })),
  features: digests.map((d) => ({ digest: d, hex: typeof d === 'string' && /^sha256:[0-9a-f]{64}$/.test(d) ? d.slice(7) : null })),
  fixtures: fixtures.map((f) => ({ ...f, id: String(f.label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') })),
  sum: numbers.reduce((n, x) => n + (Number.isInteger(x) ? x : 0), 0),
  kept: typeof kept === 'undefined' ? null : kept,
});
