// Last expression of the declared Node program. The catalogue composes the
// request from measured bytes, the selected mapping and the caller's questions.
(function answer({ file, source, digest, bytes, mapping, authority, frontend, status }) {
  const common = { contractId: 'agent-occurrence.v1', command: 'read-code-into-circuit' };
  const refuse = code => ({ ...common, status: 'REFUSED', code });
  if (status !== 'READY') return refuse(status || 'READING_UNAVAILABLE');
  const fields = (x, allowed) => x && typeof x === 'object' && !Array.isArray(x)
    && Object.keys(x).every(k => allowed.includes(k));
  const { model, revision, includeSource } = frontend;
  if (!fields(frontend, ['model', 'revision', 'includeSource']) ||
      (includeSource !== undefined && typeof includeSource !== 'boolean') ||
      (revision !== undefined && (!model || !mapping.writes.revisions.some(r => r.n === revision))))
    return refuse('INVALID_FRONTEND_REQUEST');
  const entries = Object.entries;
  const name = x => typeof x === 'string' && /^[A-Z][A-Z0-9_]*$/.test(x);
  const sourceId = x => /^[a-z][a-z0-9.-]*$/.test(x);
  const dictionary = x => x && typeof x === 'object' && !Array.isArray(x);
  // Only predicates for the crash outcomes can reference expressions. Neither
  // steps nor calls to a provider may enter through the question contract.
  function predicate(x) {
    if (!x || typeof x !== 'object') return true;
    if (['provider', 'steps', 'views', 'bindings', 'target'].some(k => Object.hasOwn(x, k))) return false;
    if (Object.hasOwn(x, 'op') && !['if', 'type', 'equals', 'path', 'literal', 'greater-than', 'length', 'includes'].includes(x.op)) return false;
    return Object.values(x).every(predicate);
  }
  if (model !== undefined) {
    if (!fields(model, ['names', 'failures', 'types']) || !dictionary(model.names)
        || !entries(model.names).every(([key, value]) => /^[a-z][a-z0-9.-]*#.+$/.test(key) && name(value))
        || !dictionary(model.types) || !entries(model.types).every(([id, inputs]) => sourceId(id) && dictionary(inputs)
          && Object.values(inputs).every(v => ['string', 'number', 'integer', 'boolean', 'array', 'object'].includes(v)))
        || !Array.isArray(model.failures) || !model.failures.every(f => fields(f, ['source', 'id', 'when', 'why'])
          && typeof f.source === 'string' && sourceId(f.source) && name(f.id) && typeof f.why === 'string'
          && f.why.length > 0 && f.why.length <= 400 && dictionary(f.when) && predicate(f.when)))
      return refuse('INVALID_MODEL_SHARE');
  }
  const { word, version, options } = mapping.parser;
  if (version !== globalThis.acorn.version) return refuse('PARSER_REVISION_MISMATCH');
  let syntax;
  try { syntax = globalThis.acorn.parse(source, options); }
  catch (error) {
    if (error instanceof SyntaxError) return refuse('INVALID_SYNTAX');
    throw error;
  }
  const reading = globalThis.detect({ syntax, source, mapping, digest, bytes });
  const result = { ...common, status: revision === undefined ? 'READ' : 'WRITTEN', code: null,
    authority, parser: { word, version }, file, reading };
  if (includeSource !== false) result.source = source;
  if (model !== undefined) {
    try { result.written = globalThis.lower({ syntax, source, mapping, model, revision, file }); }
    catch (error) {
      if (error.message === 'No matching module boundary') return refuse('NO_MODULE_BOUNDARY');
      throw error;
    }
    const { sources } = result.written;
    if (Object.keys(model.types).some(k => !sources[k]) || model.failures.some(f => !sources[f.source])
        || Object.keys(model.names).some(k => !sources[k.split('#')[0]])) return refuse('INVALID_MODEL_SHARE');
  }
  return result;
})(request);
