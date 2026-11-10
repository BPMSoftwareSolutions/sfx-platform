// A stand-in for the estate's DSL compiler, for the composition DSL only. It emits a sidefx-capability-authority.v1
// document with the members decompose and clone read, building the text the way the estate compiler does: strings
// escaped by replacing \ and ", schemas with whitespace outside strings removed, configurations verbatim. Its canonical
// form is its own, so digests derived from documents are not the estate's; everything else is.
import {sha256} from '../sql-json.mjs';

const str = s => '"' + s.replaceAll('\\', '\\\\').replaceAll('"', '\\"') + '"';

/** The estate compiler's schema normalization: whitespace outside strings is removed. */
export function stripSchema(schema) {
  let out = '', inString = false;
  for (let i = 0; i < schema.length; i += 1) {
    const c = schema[i];
    if (inString) {
      out += c;
      if (c === '\\') { i += 1; out += schema[i] ?? ''; } else if (c === '"') inString = false;
    } else if (c === '"') { inString = true; out += c; } else if (!' \t\n\r'.includes(c)) out += c;
  }
  return out;
}

const displayName = id => id.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export function compileDocument(source) {
  if (source === null || source === undefined || source.length === 0) throw new Error('COMPILE_DSL_SOURCE_REQUIRED');
  const lines = source.split('\n').map(l => l.replaceAll('\r', '').replaceAll('\t', ' ').replace(/^ +| +$/g, ''));
  const doc = {inquiries: [], contracts: [], bindings: []};
  let scenario = null, binding = null;
  for (const line of lines) {
    let m;
    if ((m = /^capability (\S+)$/.exec(line))) doc.capabilityId = m[1];
    else if ((m = /^(intent|outcome): (.*)$/.exec(line))) doc[m[1]] = m[2];
    else if ((m = /^inquiry: (.*)$/.exec(line))) doc.inquiries.push(m[1]);
    else if ((m = /^(input|output) contract (\S+) (.*)$/.exec(line))) doc.contracts.push({kind: m[1], id: m[2], schema: stripSchema(m[3])});
    else if ((m = /^cli display (\S+) as (\S+)$/.exec(line))) doc.display = {select: m[1], as: m[2]};
    else if ((m = /^scenario (\S+)((?: root| terminal)*)$/.exec(line))) scenario = {id: m[1], root: / root/.test(m[2]), terminal: / terminal/.test(m[2]), operations: []};
    else if ((m = /^(given|when|then): (.*)$/.exec(line))) scenario[m[1]] = m[2];
    else if ((m = /^variants: (.*)$/.exec(line))) scenario.variants = m[1].split(', ').map(v => v.split(':'));
    else if ((m = /^operation (\S+) kind (\S+) port (\S+)$/.exec(line))) scenario.operations.push({id: m[1], kind: m[2], port: m[3]});
    else if ((m = /^platform bind (\S+)$/.exec(line))) doc.bindings.push(binding = {port: m[1]});
    else if ((m = /^platform: (\S+)$/.exec(line))) binding.platform = m[1];
    else if ((m = /^config: (.*)$/.exec(line))) binding.config = m[1];
    else if (line !== '') throw new Error('DSL_LINE_UNSUPPORTED: ' + line);
  }
  const input = doc.contracts.find(c => c.kind === 'input'), output = doc.contracts.find(c => c.kind === 'output');
  const text = '{"document":"sidefx-capability-authority.v1","capabilityId":' + str(doc.capabilityId)
    + ',"meaning":{"intent":' + str(doc.intent) + ',"outcome":' + str(doc.outcome) + '}'
    + ',"cli":{"input":{"type":"json","contract":' + str(input.id) + '}'
    + (doc.display ? ',"display":{"select":' + str(doc.display.select) + ',"as":' + str(doc.display.as) + '}' : '') + '}'
    + ',"inquiries":[' + doc.inquiries.map(str).join(',') + ']'
    + ',"contracts":[' + doc.contracts.map(c => '{"id":' + str(c.id) + ',"schema":' + c.schema + '}').join(',') + ']'
    + ',"scenarios":[{"scenarioId":' + str(scenario.id) + ',"name":' + str(displayName(scenario.id))
    + ',"root":' + scenario.root + ',"terminal":' + scenario.terminal
    + ',"inputContract":' + str(input.id) + ',"outcomeContract":' + str(output.id)
    + ',"given":' + str(scenario.given) + ',"when":' + str(scenario.when) + ',"then":' + str(scenario.then)
    + (scenario.variants ? ',"variants":[' + scenario.variants.map(([v, c]) => '{"variantId":' + str(v) + ',"classification":' + str(c) + '}').join(',') + ']' : '')
    + ',"operations":[' + scenario.operations.map(o => '{"operationId":' + str(o.id) + ',"kind":' + str(o.kind) + ',"portId":' + str(o.port) + '}').join(',') + ']'
    + ',"portBindings":[' + doc.bindings.map(b => '{"portId":' + str(b.port) + ',"platformCapabilityId":' + str(b.platform) + ',"configuration":' + b.config + '}').join(',') + ']'
    + '}]}';
  return '{"status":"COMPILED","documentDigest":' + str(sha256(text)) + ',"document":' + text + ',"diagnostics":[]}';
}

export const documentCompiler = {compile: async source => compileDocument(source)};
