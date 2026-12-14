// Kept objects: what Convert to SEJ writes, kept in the platform's own Cloud Storage bucket, apart from the catalogue.
//
// Two providers run on the runtime kernel's C# language, the language every route runs in: `sej-object-put-v1` keeps an object under a
// name, replacing what that name held, and `sej-object-get-v1` reads the object a name holds. Each is a program of the language's own
// types (System.Net.Http), declared in the estate and run by the kernel's declared-provider runner; nothing is added to the kernel.
//
// Each asks the kernel's own workload identity for an access token, from the metadata server, inside the call, and sends it only to
// storage.googleapis.com: the host of every address either program reaches is a literal of the program, and only a name follows it.
// What either answers holds the status Cloud Storage gave and, for a read, the bytes; never the token, so no run's evidence holds it.
// The bucket grants that identity create, read and replace (roles/storage.objectUser); it is versioned, so a replaced object is kept.
import { createHash } from 'node:crypto';

/** The bucket that keeps converted SEJ on staging: uniform access, versioned, written only by the kernels' identity. */
export const BUCKET = 'sidefx-514513-sfx-staging-sej';
/** Where the kernel's workload identity is asked for a token, and where the objects are: literals of the programs. */
export const METADATA = 'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token';
export const STORAGE = 'https://storage.googleapis.com/';

const HTTP = 'System.Net.Http';
const lit = (value) => ({ op: 'literal', value }), ref = (path) => ({ op: 'path', from: 'scope', path });
const join = (...items) => ({ op: 'join', value: { op: 'array', items }, separator: '' });
const read = (bind, from, selector) => ({ bind, invocation: `${from}.$computed.$read`, selector: lit(selector) });

/** The token, asked of the metadata server, set on a client of Cloud Storage. Nothing after it reads the token but that client. */
const SIGNED_IN = [
  { bind: 'metadata', invocation: `new ${HTTP}.HttpClient, ${HTTP}`, release: { invocation: 'metadata.Dispose' } },
  { invocation: 'metadata.DefaultRequestHeaders.Add', arguments: [lit('Metadata-Flavor'), lit('Google')] },
  { bind: 'issued', invocation: 'metadata.GetStringAsync', arguments: [lit(METADATA)], await: true },
  { bind: 'tokenPattern', invocation: 'new System.Text.RegularExpressions.Regex, System.Text.RegularExpressions', arguments: [lit('"access_token"\\s*:\\s*"([^"]+)"')] },
  { bind: 'tokenMatch', invocation: 'tokenPattern.Match', arguments: [ref('issued')] },
  read('tokenGroups', 'tokenMatch', 'Groups'),
  read('tokenGroup', 'tokenGroups', 1),
  read('token', 'tokenGroup', 'Value'),
  { bind: 'authorization', invocation: `new ${HTTP}.Headers.AuthenticationHeaderValue, ${HTTP}`, arguments: [lit('Bearer'), ref('token')] },
  { bind: 'storage', invocation: `new ${HTTP}.HttpClient, ${HTTP}`, release: { invocation: 'storage.Dispose' } },
  { invocation: 'storage.DefaultRequestHeaders.Authorization.$write', arguments: [ref('authorization')] },
];
/** The object's address: the bucket the step names, then the name. */
const AT = join(lit(STORAGE), ref('bucket'), lit('/'), ref('name'));
/** What is answered: Cloud Storage's status, and what more each program adds. */
const ANSWER = [
  read('status', 'response', 'StatusCode'),
  { bind: 'value', invocation: 'new System.Text.Json.Nodes.JsonObject, System.Text.Json', arguments: [lit(null)] },
  { invocation: 'value.Add', arguments: [lit('status'), ref('status')] },
];

export const PROVIDERS = {
  'sej-object-put-v1': {
    operationId: 'put', effectClassification: 'effect',
    meaning: 'Keep one object in the platform\'s Cloud Storage bucket under a name, replacing what the name held, and answer the status Cloud Storage gave. The content is base64; the kernel\'s own workload identity is asked for an access token inside the call, and the answer never holds it.',
    parameters: [
      { name: 'name', source: 'input', path: 'name' },
      { name: 'content', source: 'input', path: 'content' },
      { name: 'contentType', source: 'input', path: 'contentType' },
      { name: 'bucket', source: 'configuration', path: 'bucket' },
    ],
    program: [
      ...SIGNED_IN,
      // The base64 is read into bytes as the constructor's argument; content that is not base64 binds no constructor, and nothing is sent.
      { bind: 'body', invocation: `new ${HTTP}.ByteArrayContent, ${HTTP}`, arguments: [ref('content')], release: { invocation: 'body.Dispose' } },
      { bind: 'mediaType', invocation: `new ${HTTP}.Headers.MediaTypeHeaderValue, ${HTTP}`, arguments: [ref('contentType')] },
      { invocation: 'body.Headers.ContentType.$write', arguments: [ref('mediaType')] },
      { bind: 'response', invocation: 'storage.PutAsync', arguments: [AT, ref('body')], await: true, release: { invocation: 'response.Dispose' } },
      ...ANSWER,
    ],
  },
  'sej-object-get-v1': {
    operationId: 'get', effectClassification: 'observation',
    meaning: 'Read the object a name holds in the platform\'s Cloud Storage bucket, and answer the status Cloud Storage gave and its bytes in base64. The kernel\'s own workload identity is asked for an access token inside the call, and the answer never holds it.',
    parameters: [
      { name: 'name', source: 'input', path: 'name' },
      { name: 'bucket', source: 'configuration', path: 'bucket' },
    ],
    program: [
      ...SIGNED_IN,
      { bind: 'response', invocation: 'storage.GetAsync', arguments: [AT], await: true, release: { invocation: 'response.Dispose' } },
      { bind: 'content', invocation: 'response.Content.ReadAsByteArrayAsync', await: true },
      ...ANSWER,
      { invocation: 'value.Add', arguments: [lit('content'), ref('content')] },
    ],
  },
};

/** A provider's runner entry, its DEPENDENCY and the digest of its program, as the estate's chain declares them. @param {string} id */
export function providerOf(id) {
  const p = PROVIDERS[id];
  if (!p) throw Error('PROVIDER_UNKNOWN');
  const type = `${HTTP}.HttpClient`, operation = { operationId: p.operationId, meaning: p.meaning, parameters: p.parameters, result: { from: 'value' } };
  const entry = { providerProfileId: id, language: 'csharp', type, assembly: HTTP, method: '.ctor',
    effectClassification: p.effectClassification, operations: [{ ...operation, program: p.program }] };
  const dependency = { dependencyId: id, meaning: p.meaning, objectGraphClosure: 'object-graph.v1',
    runtimes: { csharp: { package: HTTP, type, assembly: HTTP } }, operations: [{ ...operation, programs: { csharp: p.program } }] };
  const digest = 'sha256:' + createHash('sha256').update(JSON.stringify(p.program)).digest('hex');
  return { entry, dependency, digest };
}

/** A command's step that runs a provider on the bucket. @param {string} id @param {string} name @param {string} [bucket] */
export const stepOf = (id, name, bucket = BUCKET) => ({ name, platform: `${id}-port.v1`, configuration: { providerId: id, bucket } });
