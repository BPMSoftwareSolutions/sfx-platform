// The two commands that keep what Convert to SEJ wrote: keep-frontend-conversion, run on the person's press once a conversion finishes,
// and read-frontend-conversions, the read a file's screen asks when it opens. Each is the API catalogue's command form: its steps, and
// for the read its route. Objects are kept under the caller's own principal, which the host gives each run and each read; the page never
// sends one, so no one reads or keeps another person's conversions.
//
//   conversions/<principalId>/<path>/<sha256 of the bytes>.json.gz   a conversion as the page drew it, gzip-compressed
import { stepOf } from './objects.mjs';

const lit = (value) => ({ op: 'literal', value }), at = (path, from) => ({ op: 'path', path, ...(from ? { from } : {}) });
const join = (...items) => ({ op: 'join', value: { op: 'array', items } });
const is = (left, value) => ({ op: 'structural-equals', left, right: lit(value) });

/** The folder a person's conversions are kept in, and one file's within it. */
const mine = [lit('conversions/'), at('principalId', 'root'), lit('/')];

export const KEEP = {
  id: 'keep-frontend-conversion',
  meaning: 'Keep a file\'s conversion to SEJ for the person who converted it: the document the page drew, gzip-compressed, kept once in the platform\'s Cloud Storage bucket under the caller\'s principal, the file\'s path and the SHA-256 of its bytes.',
  input: 'keep-frontend-conversion-request.v1',
  output: 'frontend-conversion-kept.v1',
  telemetry: 'keep-frontend-conversion',
  ports: [
    { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: { op: 'object', fields: {
      name: join(...mine, at('path', 'root'), lit('/'), at('digest', 'root'), lit('.json.gz')),
      content: at('content', 'root'),
      contentType: lit('application/gzip'),
    } } } },
    stepOf('sej-object-writer-v1', 'keep'),
    { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: {
      op: 'if', when: is(at('status'), 'KEPT'),
      then: { op: 'object', fields: { contractId: lit('frontend-conversion-kept.v1'), path: at('path', 'root'), name: at('name'), digest: at('digest'), bytes: at('bytes') } },
      else: { op: 'object', fields: { code: lit('FRONTEND_CONVERSION_NOT_KEPT'), message: lit('FRONTEND_CONVERSION_NOT_KEPT'), status: at('status'), reason: at('code') } },
    } } },
  ],
};

export const READ = {
  id: 'read-frontend-conversions',
  meaning: 'Read the person\'s kept conversions to SEJ: with a path, the newest kept for that file, its document gzip-compressed and checked against its digest; without one, the newest kept for each file.',
  input: 'read-frontend-conversions-request.v1',
  output: 'frontend-conversions.v1',
  telemetry: 'read-frontend-conversions',
  route: { method: 'GET', path: '/frontend-conversions', callers: ['user'] },
  routeInput: { principalId: '$caller.principalId', path: '$query.path' },
  ports: [
    { name: 'prepare', platform: 'sda-authority-transformation-port.v1', configuration: { expression: {
      op: 'if', when: is({ op: 'type', value: at('path', 'root') }, 'string'),
      then: { op: 'object', fields: { prefix: join(...mine, at('path', 'root'), lit('/')), read: lit(true) } },
      else: { op: 'object', fields: { prefix: join(...mine), read: lit(false) } },
    } } },
    stepOf('sej-object-reader-v1', 'read'),
    { name: 'answer', platform: 'sda-authority-transformation-port.v1', configuration: { expression: {
      op: 'if', when: is(at('status'), 'READ'),
      then: { op: 'object', fields: {
        contractId: lit('frontend-conversions.v1'), path: at('path', 'root'),
        // With a path, the file's own; without one, each file's, its folder being its path.
        files: { op: 'map', as: 'o',
          from: { op: 'if', when: is({ op: 'type', value: at('path', 'root') }, 'string'),
            then: { op: 'filter', from: at('objects'), as: 'o', where: is(at('folder', 'o'), '') }, else: at('objects') },
          value: { op: 'object', fields: {
            path: { op: 'if', when: is(at('folder', 'o'), ''), then: at('path', 'root'), else: at('folder', 'o') },
            name: at('name', 'o'), bytes: at('bytes', 'o') } } },
        // When it was kept is the conversion's own (keptAt), so the same object answers the same every time it is read.
        kept: { op: 'if', when: is({ op: 'type', value: at('object') }, 'object'),
          then: { op: 'object', fields: { name: at('object.name'), bytes: at('object.bytes'), digest: at('object.digest'), content: at('object.content') } },
          else: lit(null) },
      } },
      else: { op: 'object', fields: { code: lit('FRONTEND_CONVERSIONS_UNAVAILABLE'), message: lit('FRONTEND_CONVERSIONS_UNAVAILABLE'), status: at('status'), reason: at('code') } },
    } } },
  ],
};
