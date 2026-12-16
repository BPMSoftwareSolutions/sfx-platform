// Resolve a reviewed console file only. No arbitrary script, path or authority
// supplied by the caller or by a saved conversion is loaded as JavaScript.
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual as equal } from 'node:util';
import { CIRCUIT, mine } from '../compose.mjs';
import { hash } from '../mapping.mjs';
import { inputOf } from '../parser/revision.mjs';
import { inventory, moduleProposal, latest } from '../writing/modules.mjs';
import { linkedReader, AUTHORITY } from '../writing/linked.mjs';
import { validateSEJ, sejProblems } from '../validate-sej.mjs';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { readConversion, statusOf } from '../../../live-circuit/circuit/agent/js/remaining.js';
import { sessionStore } from '../../../clients/api/session-store.mjs';
import { declaredWorkspaceResponse } from '../../../clients/api/workspace.mjs';

function requireMatch(condition, subject) {
  if (!condition) throw Error('Cannot compare ' + subject);
}

function stagingReader() {
  const store = sessionStore(), {endpoint} = store.selected();
  requireMatch(endpoint === 'https://api-staging.sidefx.io', 'outside staging');
  const token = store.read(endpoint)?.token;
  requireMatch(token, 'without a staging session');
  return async url => {
    const response = await declaredWorkspaceResponse(new URL(url,'http://client'), 'GET',
      route => fetch(endpoint + route, { redirect:'error', headers:{authorization:'Bearer ' + token},
        signal:AbortSignal.timeout(90000) }));
    requireMatch(response.status === 200, 'staging read HTTP ' + response.status);
    return {status:response.status,body:await response.json()};
  };
}

export function savedWriting(doc, answer, run) {
  const w = answer.written;
  requireMatch(doc.run === run && doc.kept?.state === 'opened' && statusOf(doc) === 'converted', 'saved run');
  requireMatch(answer.status === 'WRITTEN' && answer.file === doc.file &&
    answer.reading.digest === doc.digest && equal(answer.authority,doc.authority) &&
    w.n === doc.revision && equal(w.decision,doc.decision), 'reader identity');
  requireMatch(equal(w.controller.entries,doc.entries) && equal(w.controller.bindings,doc.bindings) &&
    equal(w.app.ports,doc.ports) && equal(w.original,doc.original) &&
    equal(Object.keys(w.sources).sort(),Object.keys(doc.sources).sort()), 'module boundary');
  // A second type pass can annotate given fields. Only those annotations may differ.
  for (const [id, source] of Object.entries(doc.sources)) {
    const expected = structuredClone(w.sources[id]);
    for (const field of expected.given) {
      const actual = source.given.find(g=>g.name === field.name);
      if (actual?.type && !Object.hasOwn(field,'type') && !Object.hasOwn(field,'schema')) field.type = actual.type;
    }
    requireMatch(equal(source,expected), 'retained circuit ' + id);
  }
  return {...w, sources:doc.sources};
}

export async function candidateFor(file, run) {
  const original = inventory().get(file);
  requireMatch(original, 'an unknown or installed module');
  const root = path.relative(CIRCUIT,original).replaceAll('\\','/');
  const input = await inputOf(root);
  input.file.name = file;
  const files = new Map([input.file,...input.links].map(f=>[f.path,f]));
  let written, authority;
  if (run) {
    requireMatch(/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(run), 'an invalid run ID');
    const get = stagingReader();
    const doc = await readConversion(root,get,async name => {
      const content = files.get(name)?.content;
      return content ? Buffer.from(content,'base64').toString('utf8') : null;
    });
    requireMatch(doc.run === run && doc.file === file && doc.digest === input.file.digest, 'stale source or run');
    const {body} = await get('/workspace/runs/'+run+'/output');
    written = savedWriting(doc,body.output ?? body,run);
    authority = doc.authority;
  } else {
    const reader = await linkedReader();
    const result = reader.read(input);
    requireMatch(!result.links?.length && result.reading?.digest === input.file.digest, 'local reading');
    ({written,authority} = result);
  }
  requireMatch(written.n === latest && written.controller?.module && !written.holes.length &&
    !written.decision.finding && written.decision.digest === hash(sejProblems.conversion), 'conversion profile');
  const mapping = moduleProposal(written.n).definition.semantics.frontend;
  requireMatch(authority.id === AUTHORITY && authority.revision === written.n &&
    authority.canonical === hash(mapping), 'mapping authority');
  const registry = mapping.writes.rules.find(r=>r.id==='module-bindings').revisions.at(-1).sej.$module.controller;
  const imports = new Set();
  for (const binding of written.controller.bindings) {
    requireMatch(files.has(binding.path) && files.get(binding.path).digest === binding.digest, 'changed import');
    imports.add(binding.path);
  }
  const providers = new Set();
  for (const source of Object.values(written.sources)) {
    validateSEJ(source,'source');
    for (const step of source.steps) if (step.provider) providers.add(step.provider);
  }
  const kernel = mine('data/kernel.json'), profiles = {}, contracts = {};
  const adapter = sha256(readFileSync(path.join(CIRCUIT,'kernel/js/controller.js'),'utf8').replaceAll('\r\n','\n'));
  for (const id of providers) {
    const host = kernel.hosts.find(h=>h.id===id);
    requireMatch(host && id === 'embody', 'an effect without an isolated binding');
    profiles[id] = {kernel:kernel.kernel.id,profile:kernel.kernel.id+'/'+id,entry:'kernel/js/controller.js#'+id,digest:adapter};
    contracts[id] = {request:registry.pageRequest,answer:host.answer};
  }
  const identity = {file,root,run:run ?? null,source:input.file.digest,reader:written.n,
    mapping:authority.canonical,profile:written.decision.digest,adapter,writing:hash(written),
    inputs:hash([...files.values()].map(f=>[f.path,f.digest]).sort())};
  return {identity, imports:[...imports], written, registry, contracts, profiles};
}
