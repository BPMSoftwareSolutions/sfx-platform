// The two commands that keep what Convert to SEJ wrote, each a route of the API catalogue, so each runs as the person who asks and in the
// kernel's C# language, the language of every route. keep-sej-conversion (POST /sej-conversions) is sent on the person's press once a
// conversion finishes; read-sej-conversion (GET /sej-conversions?path=) is the read a file's screen asks when it opens. Each is the
// catalogue's command form: its steps, its route and what the route binds.
//
// A conversion is kept under the caller's principal, which the host binds to each request ($caller.principalId); the page never sends
// one, so no one keeps or reads another person's. Each file has one object, replaced each time it is kept; the bucket keeps the replaced.
//
//   conversions/<principalId>/<path>.json.gz   a file's conversion as the page drew it, gzip-compressed
import { stepOf } from './objects.mjs';

const lit = (value) => ({ op: 'literal', value }), at = (path, from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const join = (...items) => ({ op: 'join', value: { op: 'array', items } });
const is = (left, value) => ({ op: 'structural-equals', left, right: lit(value) });
const text = (value) => is({ op: 'type', value }, 'string');
const when = (cond, then, otherwise) => ({ op: 'if', when: cond, then, else: otherwise });
const matches = (value, pattern) => ({ op: 'matches', value, pattern });

/** A principal as the host gives it, and a file's path in the platform's tree: segments of [A-Za-z0-9._@-], none of them . or .. */
export const PRINCIPAL = '[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}';
export const PATH = '(?=[\\s\\S]{1,400}$)(?!(?:[\\s\\S]*/)?\\.{1,2}(?:/|$))[A-Za-z0-9._@-]+(?:/[A-Za-z0-9._@-]+)*';
/** A kept conversion is at most 8 MiB, which is this much base64. */
export const MOST = 11184812;

/** Each condition in turn, refused by its code when it does not hold; then the value. @param {[any, string][]} checks @param {any} value */
const holding = (checks, value) => checks.reduceRight((rest, [cond, code]) => when(cond, rest, { op: 'refuse', code }), value);
/** The caller's principal and the file's path, each as it must be. Each is a text before it is matched. @param {any} path */
const named = (path) => [
  [text(at('principalId', 'root')), 'SEJ_CONVERSION_CALLER_REQUIRED'], [matches(at('principalId', 'root'), PRINCIPAL), 'SEJ_CONVERSION_CALLER_REQUIRED'],
  [text(path), 'SEJ_CONVERSION_PATH_INVALID'], [matches(path, PATH), 'SEJ_CONVERSION_PATH_INVALID'],
];
/** The object a file's conversion is kept as. @param {any} path */
const nameOf = (path) => join(lit('conversions/'), at('principalId', 'root'), lit('/'), path, lit('.json.gz'));

export const KEEP = {
  id: 'keep-sej-conversion',
  meaning: 'Keep a file\'s conversion to SEJ for the person who converted it: the document the page drew, gzip-compressed, in the platform\'s Cloud Storage bucket under the caller\'s principal and the file\'s path, replacing the one kept before.',
  input: 'keep-sej-conversion-request.v1',
  output: 'sej-conversion-kept.v1',
  telemetry: 'keep-sej-conversion',
  route: { method: 'POST', path: '/sej-conversions', callers: ['user'] },
  routeInput: { principalId: '$caller.principalId', request: '$body' },
  ports: [
    { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: holding([
      ...named(at('request.path', 'root')),
      [text(at('request.content', 'root')), 'SEJ_CONVERSION_CONTENT_INVALID'],
      [when({ op: 'greater-than', left: { op: 'length', value: at('request.content', 'root') }, right: lit(MOST) }, lit(false), lit(true)), 'SEJ_CONVERSION_TOO_LARGE'],
    ], { op: 'object', fields: { name: nameOf(at('request.path', 'root')), content: at('request.content', 'root'), contentType: lit('application/gzip') } }) } },
    stepOf('sej-object-put-v1', 'keep'),
    { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: when(is(at('status'), 200),
      { op: 'object', fields: { contractId: lit('sej-conversion-kept.v1'), path: at('request.path', 'root'), name: nameOf(at('request.path', 'root')) } },
      { op: 'object', fields: { code: lit('SEJ_CONVERSION_NOT_KEPT'), message: lit('SEJ_CONVERSION_NOT_KEPT'), status: at('status') } }) } },
  ],
};

export const READ = {
  id: 'read-sej-conversion',
  meaning: 'Read the conversion to SEJ the person kept of a file: its document gzip-compressed, in base64, or none when none is kept.',
  input: 'read-sej-conversion-request.v1',
  output: 'sej-conversion.v1',
  telemetry: 'read-sej-conversion',
  route: { method: 'GET', path: '/sej-conversions', callers: ['user'] },
  routeInput: { principalId: '$caller.principalId', path: '$query.path' },
  ports: [
    { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: holding(named(at('path', 'root')),
      { op: 'object', fields: { name: nameOf(at('path', 'root')) } }) } },
    stepOf('sej-object-get-v1', 'read'),
    { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: when(is(at('status'), 200),
      { op: 'object', fields: { contractId: lit('sej-conversion.v1'), path: at('path', 'root'), kept: { op: 'object', fields: { content: at('content') } } } },
      when(is(at('status'), 404),
        { op: 'object', fields: { contractId: lit('sej-conversion.v1'), path: at('path', 'root'), kept: lit(null) } },
        { op: 'object', fields: { code: lit('SEJ_CONVERSION_UNAVAILABLE'), message: lit('SEJ_CONVERSION_UNAVAILABLE'), status: at('status') } })) } },
  ],
};
