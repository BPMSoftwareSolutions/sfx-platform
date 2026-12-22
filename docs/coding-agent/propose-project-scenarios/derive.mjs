// Keep the command's original request and graph derivation. The model never sees the whole request.
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { problems } from '../../../live-circuit/circuit/contract-check.js';
import request from '../../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-request.schema.json' with { type: 'json' };
import Q from './question.json' with { type: 'json' };

const L = (/** @type {any} */ value) => ({ op: 'literal', value });
const P = (/** @type {string} */ path, /** @type {string} [from] */ from) => (from ? { op: 'path', path, from } : { op: 'path', path });
const R = (/** @type {string} */ path) => P(path, 'root');
const O = (/** @type {Record<string, any>} */ fields) => ({ op: 'object', fields });
const A = (/** @type {any[]} */ items) => ({ op: 'array', items });
const IF = (/** @type {any} */ when, /** @type {any} */ then, /** @type {any} */ otherwise) => ({ op: 'if', when, then, else: otherwise });
const SAME = (/** @type {any} */ left, /** @type {any} */ right) => ({ op: 'structural-equals', left, right });
const TYPE = (/** @type {any} */ value) => ({ op: 'type', value });
const LET = (/** @type {Record<string, any>} */ bindings, /** @type {any} */ value) => ({ op: 'let', bindings, value });
const ALL = (/** @type {any[]} */ xs) => xs.reduceRight((acc, x) => IF(x, acc, L(false)));
const MAP = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ value) => ({ op: 'map', from, as, value });
const FLAT = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ value) => ({ op: 'flat-map', from, as, value });
const FILTER = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'filter', from, as, where });
const FIND = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'find', from, as, where });
const EVERY = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'every', from, as, where });
const IN = (/** @type {any} */ list, /** @type {any} */ value) => ({ op: 'includes', in: list, value });
const LEN = (/** @type {any} */ value) => ({ op: 'length', value });
const GT = (/** @type {any} */ left, /** @type {any} */ right) => ({ op: 'greater-than', left, right });
const FORMAT = (/** @type {string} */ template, /** @type {Record<string, any>} */ values) => ({ op: 'format', template, values });
const IS = (/** @type {any} */ value, /** @type {string} */ type) => SAME(TYPE(value), L(type));
/** A text that matches a pattern whole; anything else is false. @param {any} value @param {string} pattern */
const FITS = (value, pattern) => IF(IS(value, 'string'), { op: 'matches', value, pattern }, L(false));
/** The array, or none. @param {any} value */
const LIST = (value) => IF(IS(value, 'array'), value, L([]));
const B = (/** @type {string} */ name) => P('', name);

// ------------------------------------------------------------------ the rules, on the request's SEJ index (root)
/** The derivations, as let bindings, in order: each reads the ones before it. */
const DERIVED = {
  PORTS: LIST(R('sej.ports')),
  SOURCES: LIST(R('sej.sources')),
  IDS: MAP(B('SOURCES'), 's', P('id', 's')),
  // A port some step binds is a callback the page is handed: a candidate event.
  BOUND: { op: 'unique', value: FLAT(B('SOURCES'), 's', MAP(FILTER(LIST(P('steps', 's')), 'y', SAME(P('action', 'y'), L('bind'))), 'y', P('port', 'y'))) },
  // A raise calls the circuit its port names: one edge each, from the circuit that raises to the circuit raised.
  EDGES: FLAT(B('SOURCES'), 's', FLAT(FILTER(LIST(P('steps', 's')), 'y', SAME(P('action', 'y'), L('raise'))), 'y',
    LET({ PORT: FIND(B('PORTS'), 'p', SAME(P('port', 'p'), P('port', 'y'))) },
      IF(IN(B('IDS'), P('source', 'PORT')), A([O({ edgeId: FORMAT('{s}/{y}', { s: P('id', 's'), y: P('name', 'y') }), from: P('id', 's'), to: P('source', 'PORT') })]), L([]))))),
  G: { op: 'directed-graph-closure', value: O({ nodeIds: B('IDS'), edges: B('EDGES'), rootNodeIds: L([]), terminalNodeIds: L([]) }) },
  // Each event: its port, its circuit, everything that circuit reaches, and the guards that end a circuit it reaches early.
  EVENTS: FLAT(FILTER(B('PORTS'), 'p', ALL([IN(B('BOUND'), P('port', 'p')), IN(B('IDS'), P('source', 'p'))])), 'p',
    LET({ REACH: MAP(FILTER(LIST(P('reachablePairs', 'G')), 'r', SAME(P('from', 'r'), P('source', 'p'))), 'r', P('to', 'r')) },
      A([O({
        port: P('port', 'p'), source: P('source', 'p'), says: P('says', 'p'), reaches: B('REACH'),
        guards: FLAT(FILTER(B('SOURCES'), 's', IN(B('REACH'), P('id', 's'))), 's',
          MAP(FILTER(LIST(P('steps', 's')), 'y', SAME(P('guard', 'y'), L(true))), 'y', O({ circuit: P('id', 's'), step: P('name', 'y') }))),
      })]))),
};

const UUID = '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
const SHOWN = request.properties.shown;
/** What the page showed when it opened: none, or the elements the contract takes, no more than it takes. */
const SHOWN_VALID = IF(SAME(R('shown'), L(null)), L(true), ALL([
  IS(R('shown'), 'array'), GT(L(SHOWN.maxItems + 1), LEN(R('shown'))),
  EVERY(R('shown'), 'e', ALL([FITS(P('tag', 'e'), SHOWN.items.properties.tag.pattern), IS(P('attributes', 'e'), 'object')])),
]));
/** The request as the contract takes it (propose-project-scenarios-request.schema.json), and no larger than a question may be. */
const VALID = ALL([
  SHOWN_VALID,
  FITS(R('requestId'), UUID), FITS(R('project'), '^[A-Za-z0-9][A-Za-z0-9-]{0,63}$'), FITS(R('revision'), '^sha256:[a-f0-9]{64}$'),
  FITS(R('entry'), '^\\S{1,200}$'), IS(R('files'), 'array'), GT(LEN(R('files')), L(0)), GT(L(41), LEN(R('files'))),
  EVERY(R('files'), 'f', ALL([FITS(P('path', 'f'), '^\\S{1,200}$'), IS(P('text', 'f'), 'string')])),
  IS(R('sej'), 'object'), IS(R('sej.ports'), 'array'), IS(R('sej.sources'), 'array'), GT(LEN(R('sej.sources')), L(0)),
  EVERY(R('sej.sources'), 's', ALL([FITS(P('id', 's'), '^[a-z][a-z0-9-]*$'), IS(P('steps', 's'), 'array')])),
  GT(L(Q.maxRequestCharacters + 1), LEN({ op: 'json-stringify', value: R('') })),
]);

export const derivePort = { name: 'derive', platform: 'sda-authority-transformation-port.v1',
  configuration: { expression: IF(VALID, LET(DERIVED, B('EVENTS')), { op: 'refuse', code: 'PROPOSAL_REQUEST_INVALID' }) } };

export function derive(input) {
  const errors = problems(request, input);
  if (errors.length) throw Object.assign(Error(errors.join(', ')), { code: 'PROPOSAL_REQUEST_INVALID' });
  return evaluate(derivePort.configuration.expression, { root: input, input });
}
