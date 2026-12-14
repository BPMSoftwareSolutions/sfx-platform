// Kept objects: what Convert to SEJ writes, kept in the platform's own Cloud Storage bucket, apart from the catalogue.
//
// Two providers run on the runtime kernel's Node language, each a program held by the command's step and admitted by its SHA-256 (as the
// reader's is: ../parser/held.mjs). `sej-object-writer-v1` keeps an object whose name ends in its own digest, once: a name already kept
// holds the same bytes, so keeping it again answers KEPT. `sej-object-reader-v1` lists the objects under a prefix, newest per folder, and
// reads the newest directly under it when asked, checking its bytes against the digest its name carries.
//
// Each asks the kernel's own workload identity for an access token, from the metadata server, inside the call. The token is never in
// what either answers, so no run's evidence holds it. The bucket grants that identity create and read, never delete or overwrite.
import { createHash } from 'node:crypto';
import { guardOf } from '../parser/held.mjs';

/** The bucket that keeps converted SEJ on staging: uniform access, versioned, written only by the kernels' identity. */
export const BUCKET = 'sidefx-514513-sfx-staging-sej';

/** Keep one object, named by its digest. Runs in the kernel's context: only the language's globals. @param {any} request @param {any} step */
async function keep(request, step) {
  const answer = (status, more) => ({ contractId: 'kept-object.v1', status, ...more });
  const segment = /^[A-Za-z0-9._@-]+$/;
  const { name, content, contentType } = request !== null && typeof request === 'object' ? request : {};
  const bucket = step !== null && typeof step === 'object' ? step.bucket : undefined;
  if (typeof bucket !== 'string' || !/^[a-z0-9][a-z0-9._-]{1,61}[a-z0-9]$/.test(bucket)) return answer('REFUSED', { code: 'BUCKET_INVALID' });
  if (typeof name !== 'string' || name.length > 1024 || !name.split('/').every((s) => segment.test(s) && s !== '.' && s !== '..')) return answer('REFUSED', { code: 'NAME_INVALID' });
  if (contentType !== 'application/gzip' && contentType !== 'application/json') return answer('REFUSED', { code: 'TYPE_INVALID' });
  if (typeof content !== 'string' || content.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(content)) return answer('REFUSED', { code: 'CONTENT_INVALID' });
  const bytes = Buffer.from(content, 'base64');
  if (bytes.length > 8388608) return answer('REFUSED', { code: 'CONTENT_TOO_LARGE' });
  const hex = Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex');
  const last = name.slice(name.lastIndexOf('/') + 1);
  if (last.split('.')[0] !== hex) return answer('REFUSED', { code: 'NAME_NOT_DIGEST' });
  let token;
  try {
    const t = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(5000) });
    if (!t.ok) return answer('UNAVAILABLE', { code: 'IDENTITY_' + t.status });
    token = (await t.json()).access_token;
  } catch { return answer('UNAVAILABLE', { code: 'IDENTITY_UNREACHABLE' }); }
  if (typeof token !== 'string' || !token) return answer('UNAVAILABLE', { code: 'IDENTITY_ABSENT' });
  let status;
  try {
    const at = 'https://storage.googleapis.com/upload/storage/v1/b/' + bucket + '/o?' + new URLSearchParams({ uploadType: 'media', ifGenerationMatch: '0', name });
    const r = await fetch(at, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': contentType }, body: bytes, signal: AbortSignal.timeout(30000) });
    status = r.status;
    await r.arrayBuffer();
  } catch { return answer('UNAVAILABLE', { code: 'STORE_UNREACHABLE' }); }
  // 412: an object of this name is kept already, and its name is its digest, so it holds these bytes.
  if (status !== 200 && status !== 412) return answer('UNAVAILABLE', { code: 'STORE_' + status });
  return answer('KEPT', { name, digest: 'sha256:' + hex, bytes: bytes.length });
}

/** The newest object of each folder under a prefix, and the one directly under it read when asked. @param {any} request @param {any} step */
async function read(request, step) {
  const answer = (status, more) => ({ contractId: 'kept-objects.v1', status, ...more });
  const segment = /^[A-Za-z0-9._@-]+$/;
  const { prefix, read: wanted } = request !== null && typeof request === 'object' ? request : {};
  const bucket = step !== null && typeof step === 'object' ? step.bucket : undefined;
  if (typeof bucket !== 'string' || !/^[a-z0-9][a-z0-9._-]{1,61}[a-z0-9]$/.test(bucket)) return answer('REFUSED', { code: 'BUCKET_INVALID' });
  if (typeof prefix !== 'string' || prefix.length > 1024 || !prefix.endsWith('/') || !prefix.slice(0, -1).split('/').every((s) => segment.test(s) && s !== '.' && s !== '..')) return answer('REFUSED', { code: 'PREFIX_INVALID' });
  let token;
  try {
    const t = await fetch('http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: AbortSignal.timeout(5000) });
    if (!t.ok) return answer('UNAVAILABLE', { code: 'IDENTITY_' + t.status });
    token = (await t.json()).access_token;
  } catch { return answer('UNAVAILABLE', { code: 'IDENTITY_UNREACHABLE' }); }
  if (typeof token !== 'string' || !token) return answer('UNAVAILABLE', { code: 'IDENTITY_ABSENT' });
  const base = 'https://storage.googleapis.com/storage/v1/b/' + bucket + '/o', headers = { authorization: 'Bearer ' + token }, items = [];
  let next = '';
  do {
    const q = new URLSearchParams({ prefix, fields: 'items(name,size,timeCreated),nextPageToken', maxResults: '1000' });
    if (next) q.set('pageToken', next);
    let page;
    try {
      const r = await fetch(base + '?' + q, { headers, signal: AbortSignal.timeout(15000) });
      if (!r.ok) { await r.arrayBuffer(); return answer('UNAVAILABLE', { code: 'STORE_' + r.status }); }
      page = await r.json();
    } catch { return answer('UNAVAILABLE', { code: 'STORE_UNREACHABLE' }); }
    for (const item of Array.isArray(page.items) ? page.items : []) items.push(item);
    next = typeof page.nextPageToken === 'string' ? page.nextPageToken : '';
  } while (next && items.length < 20000);
  const newest = new Map();
  for (const item of items) {
    const folder = item.name.slice(prefix.length, Math.max(prefix.length, item.name.lastIndexOf('/'))), was = newest.get(folder);
    if (!was || item.timeCreated > was.timeCreated || (item.timeCreated === was.timeCreated && item.name > was.name)) newest.set(folder, item);
  }
  const objects = [...newest.keys()].sort().map((folder) => ({ folder, name: newest.get(folder).name, bytes: Number(newest.get(folder).size), kept: newest.get(folder).timeCreated }));
  const own = wanted === true ? objects.find((o) => o.folder === '') : undefined;
  if (!own) return answer('READ', { objects });
  let bytes;
  try {
    const r = await fetch(base + '/' + encodeURIComponent(own.name) + '?alt=media', { headers, signal: AbortSignal.timeout(30000) });
    if (!r.ok) { await r.arrayBuffer(); return answer('UNAVAILABLE', { code: 'STORE_' + r.status }); }
    bytes = Buffer.from(await r.arrayBuffer());
  } catch { return answer('UNAVAILABLE', { code: 'STORE_UNREACHABLE' }); }
  const hex = Buffer.from(await crypto.subtle.digest('SHA-256', bytes)).toString('hex');
  if (own.name.slice(own.name.lastIndexOf('/') + 1).split('.')[0] !== hex) return answer('UNAVAILABLE', { code: 'DIGEST_MISMATCH' });
  return answer('READ', { objects, object: { ...own, digest: 'sha256:' + hex, content: bytes.toString('base64') } });
}

/** Each program as the step holds it: an expression whose value is the function the provider calls. */
export const PROGRAMS = { keep: `(${String(keep)})`, read: `(${String(read)})` };

const literal = (value) => ({ op: 'literal', value }), scope = (path) => ({ op: 'path', from: 'scope', path });
const digestOf = (text) => `sha256:${createHash('sha256').update(text).digest('hex')}`;

/** The two providers: each one's id, operation, effect and meaning, and the program it runs. */
export const PROVIDERS = {
  'sej-object-writer-v1': {
    operationId: 'keep', effectClassification: 'effect', program: PROGRAMS.keep, answers: 'kept-object.v1',
    meaning: 'Keep one object in the platform\'s Cloud Storage bucket, once, under a name that ends in the SHA-256 of its bytes. The kernel\'s own workload identity is asked for an access token inside the call; the answer never holds it.',
  },
  'sej-object-reader-v1': {
    operationId: 'read', effectClassification: 'observation', program: PROGRAMS.read, answers: 'kept-objects.v1',
    meaning: 'List the objects kept under a prefix of the platform\'s Cloud Storage bucket, the newest of each folder, and read the newest directly under it when asked, checked against the SHA-256 its name carries. The kernel\'s own workload identity is asked for an access token inside the call; the answer never holds it.',
  },
};

/**
 * A provider's entry and dependency: the guard admits the program by its digest, and any other text runs a refusal in its place. The
 * admitted text compiles in the kernel's context, since it calls the language's fetch, and its function is called with the step's input
 * and the step's configuration. @param {string} id @param {string[]} [admit] digests of other programs a release moves between
 */
export function providerOf(id, admit = []) {
  const p = PROVIDERS[id];
  if (!p) throw Error(`no provider ${id}`);
  const digest = digestOf(p.program);
  const refused = `(async () => (${JSON.stringify({ contractId: p.answers, status: 'REFUSED', code: 'PROGRAM_NOT_ADMITTED' })}))`;
  const parameters = [{ name: 'request', source: 'input', path: '' }, { name: 'step', source: 'configuration', path: '' }];
  const steps = [
    { bind: 'guard', invocation: 'new Script', arguments: [literal(guardOf([...new Set([digest, ...admit])], refused))] },
    { bind: 'admitted', invocation: 'guard.runInNewContext', arguments: [scope('step'), literal({ timeout: 10000, contextCodeGeneration: { strings: false, wasm: false } })] },
    { bind: 'script', invocation: 'new Script', arguments: [scope('admitted')] },
    { bind: 'run', invocation: 'script.runInThisContext', arguments: [literal({ timeout: 10000 })] },
    { bind: 'answer', invocation: 'run.call', arguments: [literal(null), scope('request'), scope('step')], await: true },
  ];
  const operation = { operationId: p.operationId, meaning: p.meaning, parameters, result: { from: 'answer' } };
  return {
    digest,
    entry: { providerProfileId: id, language: 'node', module: 'node:vm', export: 'Script', effectClassification: p.effectClassification,
      operations: [{ ...operation, program: steps }] },
    dependency: { dependencyId: id, meaning: p.meaning, objectGraphClosure: 'object-graph.v1',
      artifacts: [{ id: `${id}-program`, bytes: Buffer.byteLength(p.program), digest }],
      runtimes: { node: { package: 'node:vm', export: 'Script' } },
      operations: [{ ...operation, programs: { node: steps } }], bundleDigest: digest },
  };
}

/** The step that runs a provider in a command: its port, and the configuration that holds its program and the bucket. @param {string} id */
export function stepOf(id, name = id === 'sej-object-writer-v1' ? 'keep' : 'read', bucket = BUCKET) {
  return { name, platform: `${id}-port.v1`, configuration: {
    providerId: id, dependency: { objectKind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id }, program: PROVIDERS[id].program, bucket } };
}
