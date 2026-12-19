// The rules run-objective-scenarios runs a consumer's scenes by, as SEJ. They are held by the capability's own step (its configuration) and
// evaluated by the Python kernel's own value-graph provider, the function every real run's steps go through (scene-runner.mjs declares it).
//
// WRITE reads the request (the scenes, each with its recorded answers, and the declarations of the composition) and writes the steps of every
// scene in order, each an expression over one carrier. The kernel then evaluates those. READ turns the last carrier into the answer.
//
// What runs is each declaration's own SEJ. A call to a declaration the composition holds enters that declaration and executes it. Any other
// call is answered by the scene's recorded answer, after its request is held to the provider's contract, and the answer is held to it too.
// A step that gives no value is caught by its name: the kernel's provider passes its input on when an expression refuses, so after each
// written step a second one settles whether it did. A scene that stops, ends at no outcome, or reaches a tie whose ends differ never passes.

const L = (/** @type {any} */ value) => ({ op: 'literal', value });
const P = (/** @type {string} */ path, /** @type {string} [from] */ from) => (from ? { op: 'path', path, from } : { op: 'path', path });
const V = (/** @type {string} */ name) => P('', name);
const O = (/** @type {Record<string, any>} */ fields) => ({ op: 'object', fields });
const A = (/** @type {any[]} */ items) => ({ op: 'array', items });
const IF = (/** @type {any} */ when, /** @type {any} */ then, /** @type {any} */ otherwise) => ({ op: 'if', when, then, else: otherwise });
const LET = (/** @type {Record<string, any>} */ bindings, /** @type {any} */ value) => ({ op: 'let', bindings, value });
const SAME = (/** @type {any} */ left, /** @type {any} */ right) => ({ op: 'structural-equals', left, right });
const TYPE = (/** @type {any} */ value) => ({ op: 'type', value });
const IS = (/** @type {any} */ value, /** @type {string} */ type) => SAME(TYPE(value), L(type));
const NOT = (/** @type {any} */ x) => IF(x, L(false), L(true));
const ALL = (/** @type {any[]} */ xs) => xs.reduceRight((acc, x) => IF(x, acc, L(false)), L(true));
const ANY = (/** @type {any[]} */ xs) => xs.reduceRight((acc, x) => IF(x, L(true), acc), L(false));
const MERGE = (/** @type {any[]} */ ...values) => ({ op: 'merge', values });
const MAP = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ value) => ({ op: 'map', from, as, value });
const FLAT = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ value) => ({ op: 'flat-map', from, as, value });
const FILTER = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'filter', from, as, where });
const FIND = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'find', from, as, where });
const SOME = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'some', from, as, where });
const EVERY = (/** @type {any} */ from, /** @type {string} */ as, /** @type {any} */ where) => ({ op: 'every', from, as, where });
const LEN = (/** @type {any} */ value) => ({ op: 'length', value });
const MORE = (/** @type {any} */ left, /** @type {any} */ right) => ({ op: 'greater-than', left, right });
const AT = (/** @type {any} */ value, /** @type {any} */ path) => ({ op: 'lookup', value, path });
const CANON = (/** @type {any} */ value) => ({ op: 'json-canonical', value });
const FORMAT = (/** @type {string} */ template, /** @type {Record<string, any>} */ values) => ({ op: 'format', template, values });
const ENTRIES = (/** @type {any} */ value) => ({ op: 'object-entries', value });
const FROM = (/** @type {any} */ value) => ({ op: 'object-from-entries', value });
const IN = (/** @type {any} */ value, /** @type {any} */ container) => ({ op: 'includes', in: container, value });
const FITS = (/** @type {any} */ value, /** @type {string} */ pattern) => ({ op: 'matches', value, pattern });
/** The lists given, one after another. @param {any[]} lists */
const CAT = (...lists) => FLAT(A(lists), 'part', V('part'));
const NONE = L([]);
const LIST = (/** @type {any} */ value) => IF(IS(value, 'array'), value, NONE);
const FIELDS = (/** @type {any} */ value) => IF(IS(value, 'object'), ENTRIES(value), NONE);

// ------------------------------------------------------------------ an expression that writes an expression
/** A hole in a written expression: what the rule works out there. */
class Hole { constructor(/** @type {any} */ x) { this.x = x; } }
/** @param {any} x */
const $ = (x) => new Hole(x);
/** An object of a written expression whose one member is named by the rule. @param {any} name @param {any} value */
const NAMED = (name, value) => $(FROM(A([O({ key: name, value: Q(value) })])));
/** The expression that writes a template, its holes worked out. @param {any} t @returns {any} */
function Q(t) {
  if (t instanceof Hole) return t.x;
  const holds = (/** @type {any} */ v) => v instanceof Hole || (v !== null && typeof v === 'object' && Object.values(v).some(holds));
  if (!holds(t)) return L(t);
  return Array.isArray(t) ? A(t.map(Q)) : O(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Q(v)])));
}

// ------------------------------------------------------------------ a contract, as the check of a value
// Each rule is a written expression answering the errors it finds in the value bound as x<n>. A rule of JSON Schema not checked here is
// itself an error, so no contract passes for what was never looked at.
const RULES = ['type', 'const', 'enum', 'minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'minItems', 'maxItems', 'items', 'required', 'properties', 'additionalProperties',
  'title', 'description', '$comment', '$id', '$schema', 'examples', 'default'];
const ERROR = (/** @type {any} */ message) => A([O({ message })]);
/** @param {any} when written: the value breaks the rule @param {any} message worked out by the rule */
const broken = (when, message) => A([Q(IF(when, L([{ message: $(message) }]), L([])))]);
/** @param {string} schema the rule's name for the schema @param {number} n @param {number} depth @returns {any} */
function checkOf(schema, n, depth) {
  const S = (/** @type {string} */ k) => P(k, schema), x = V(`x${n}`), has = (/** @type {string} */ k) => NOT(IS(S(k), 'null')), text = IS(x, 'string'), list = IS(x, 'array'), object = IS(x, 'object');
  const rule = (/** @type {string} */ k, /** @type {any} */ then) => IF(has(k), then, NONE), say = (/** @type {string} */ words, /** @type {string} */ k) => FORMAT(words, { v: S(k) });
  const types = IF(IS(S('type'), 'array'), S('type'), A([S('type')])), child = `s${n + 1}`;
  const keys = MAP(ENTRIES(x), 'k', P('key', 'k'));
  // A member and an item are checked by the same rules one level down, so the rule stands once.
  const below = CAT(
    rule('items', A([O({ over: Q(IF(list, x, L([]))), at: L('an item'), schema: S('items') })])),
    MAP(FIELDS(S('properties')), 'p', O({ over: Q(IF(object, MAP(FILTER(ENTRIES(x), 'k', SAME(P('key', 'k'), L($(P('key', 'p'))))), 'k', P('value', 'k')), L([]))), at: P('key', 'p'), schema: P('value', 'p') })),
  );
  const rest = CAT(
    rule('const', broken(NOT(SAME(x, L($(S('const'))))), FORMAT('is not {v}', { v: CANON(S('const')) }))),
    rule('enum', broken(NOT(SOME(L($(S('enum'))), 'e', SAME(V('e'), x))), FORMAT('is none of {v}', { v: CANON(S('enum')) }))),
    rule('minLength', broken(IF(text, MORE(L($(S('minLength'))), LEN(x)), L(false)), say('is shorter than {v}', 'minLength'))),
    rule('maxLength', broken(IF(text, MORE(LEN(x), L($(S('maxLength')))), L(false)), say('is longer than {v}', 'maxLength'))),
    // A contract's pattern is found anywhere in the text, as JSON Schema reads it; the operation matches a text whole.
    rule('pattern', broken(IF(text, NOT({ op: 'matches', value: x, pattern: $(FORMAT('[\\s\\S]*(?:{v})[\\s\\S]*', { v: S('pattern') })) }), L(false)), say("doesn't match {v}", 'pattern'))),
    rule('minimum', broken(IF(IS(x, 'number'), MORE(L($(S('minimum'))), x), L(false)), say('is below {v}', 'minimum'))),
    rule('maximum', broken(IF(IS(x, 'number'), MORE(x, L($(S('maximum')))), L(false)), say('is above {v}', 'maximum'))),
    rule('minItems', broken(IF(list, MORE(L($(S('minItems'))), LEN(x)), L(false)), say('has fewer than {v} items', 'minItems'))),
    rule('maxItems', broken(IF(list, MORE(LEN(x), L($(S('maxItems')))), L(false)), say('has more than {v} items', 'maxItems'))),
    FLAT(LIST(S('required')), 'r', broken(IF(object, NOT(IN(L($(V('r'))), keys)), L(false)), FORMAT('lacks {v}', { v: V('r') }))),
    IF(SAME(S('additionalProperties'), L(false)), broken(IF(object, NOT(EVERY(keys, 'k', IN(V('k'), L($(MAP(FIELDS(S('properties')), 'p', P('key', 'p'))))))), L(false)), L('holds a member it does not admit')), NONE),
    IF(IS(S('additionalProperties'), 'object'), A([Q(L([{ message: 'names a rule for its other members, which is not checked' }]))]), NONE),
    MAP(FILTER(FIELDS(V(schema)), 'k', NOT(IN(P('key', 'k'), L(RULES)))), 'k', Q(L([{ message: $(FORMAT('holds the rule {v}, which is not checked', { v: P('key', 'k') })) }]))),
    FLAT(below, 'b', LET({ [child]: P('schema', 'b') }, A([Q(FLAT($(P('over', 'b')), `x${n + 1}`, $(depth > 1 ? checkOf(child, n + 1, depth - 1)
      : IF(SAME(V(child), L({})), Q(L([])), Q(L([{ message: 'nests deeper than is checked' }])))))) ]))),
  );
  const typed = (/** @type {any} */ t) => IF(SAME(t, L('integer')), Q(IF(IS(x, 'number'), FITS(CANON(x), '-?[0-9]+'), L(false))), Q(IS(x, /** @type {any} */ ($(t)))));
  // Each rule is written once: the rules nest, so a branch written twice would double at every level.
  const fits = IF(has('type'), Q(SOME({ op: 'array', items: $(MAP(types, 't', typed(V('t')))) }, 't', V('t'))), L(L(true)));
  return Q(IF($(fits), FLAT({ op: 'array', items: $(rest) }, 'e', V('e')), L([{ message: $(FORMAT('is not {v}', { v: CANON(S('type')) })) }])));
}
/** How deep a contract is checked. The deepest the Foundry's scenes name is five levels. */
export const CONTRACT_DEPTH = 7;
/** How many declarations deep a scene may call: its acceptance, what it calls, and what that calls in turn. */
export const CALL_DEPTH = 4;

// ------------------------------------------------------------------ a scene, as the steps that run it
// The carrier stands under outcomeValue, where the kernel's provider leaves what a step answers. A frame f<d> is one declaration's run:
// v what its expressions read, calls each request sent, steps what ran, last the last value, outcome, caught. A frame that is off is caught
// before it starts, by nobody, so nothing in it runs.
const OFF = { v: {}, calls: {}, steps: [], last: null, outcome: null, caught: { step: null, side: 'off', errors: [] } };
const carrier = P('outcomeValue'), refused = IS(P('outcomeValue.outcomeValue'), 'object');
const keyOf = (/** @type {number} */ d) => `f${d}`;
/** A step of the written run over frame d: run where the frame still stands, else passed over. @param {number} d @param {any} body @param {any} [otherwise] */
const step = (d, body, otherwise = V('c')) => LET({ c: carrier, f: P(keyOf(d), 'c'), input: P('v', 'f') }, IF(IS(P('caught', 'f'), 'null'), body, otherwise));
/** The carrier with frame d changed. @param {number} d @param {Record<string, any>} change @param {Record<string, any>} [more] */
const changed = (d, change, more = {}) => MERGE(V('c'), O({ [keyOf(d)]: MERGE(V('f'), O(change)), ...more }));
const ran = (/** @type {any} */ record) => ({ op: 'flat-map', from: A([P('steps', 'f'), A([record])]), as: 'part', value: V('part') });
const caught = (/** @type {any} */ name, /** @type {string} */ side, /** @type {any} */ errors) => O({ step: name, side: L(side), errors });
/** The scope with a step's value under its name. @param {any} name @param {any} value */
const put = (name, value) => MERGE(P('v', 'f'), { op: 'object', fields: NAMED(name, value) });
/** A written step, as the provider's context holds it: its id, its authority, its expression, and no input of its own. @param {any} id @param {any} run */
const written = (id, run) => A([id, L('operation:written-step'), run, L(null), L(null)]);
/** A step's own two rows: what it does, then whether it refused. @param {any} id @param {any} body @param {any} settle written over c, the carrier before it */
const rows = (id, body, settle) => [
  written(id, Q(body)),
  written(FORMAT('{id}:settled', { id }), Q(IF(refused, LET({ c: P('outcomeValue.outcomeValue') }, settle), carrier))),
];
/** A refusal of a step of frame d, caught by its name. @param {number} d @param {any} name @param {any} what @param {Record<string, any>} [more] */
const refusal = (d, name, what, more) => LET({ f: P(keyOf(d), 'c') }, changed(d, { steps: ran(MERGE(what, O({ refused: L(true) }))), caught: caught(name, 'refused', L([{ message: 'gave no value' }])) }, more));

/** The rows of one declaration's run in frame d. @param {string} src @param {string} answers @param {number} d @returns {any} */
function runOf(src, answers, d) {
  const st = `st${d}`, name = P('name', st), N = L($(name)), next = keyOf(d + 1), inner = `src${d + 1}`, mock = `mock${d}`, own = `own${d}`, provider = L($(P('provider', st)));
  const id = FORMAT('{scene}.{d}.{step}', { scene: P('scene', 'sc'), d: L(d), step: name });
  const said = (/** @type {string} */ kind) => O({ name: N, kind: L(kind), ...(kind === 'value' ? {} : { provider }) });
  const expression = $(IF(IS(P('expression', st), 'null'), Q(V('input')), P('expression', st)));
  // A step that is not due is passed over, and what it would have given reads as nothing.
  const due = (/** @type {any} */ body, /** @type {Record<string, any>} */ more = {}) => IF($(IF(IS(P('when', st), 'null'), L(L(true)), Q(SAME($(P('when', st)), L(true))))), body,
    changed(d, { v: put(name, L(null)), steps: ran(MERGE(said('call'), O({ skipped: L(true) }))) }, more));
  const value = rows(id, step(d, LET({ out: expression }, changed(d, { v: put(name, V('out')), last: V('out'), steps: ran(said('value')) }))), refusal(d, name, said('value')));

  const sent = { calls: MERGE(P('calls', 'f'), { op: 'object', fields: NAMED(name, O({ provider, request: V('request') })) }) };
  const check = (/** @type {string} */ side) => LET({ x0: V(side) }, $(LET({ held: FIND(V('contracts'), 'k', ALL([SAME(P('source', 'k'), P('id', src)), SAME(P('provider', 'k'), P('provider', st)), SAME(P('side', 'k'), L(side))])) }, IF(IS(V('held'), 'null'), L(L([])), P('check', 'held')))));
  const stop = (/** @type {string} */ side, /** @type {any} */ errors) => changed(d, { ...sent, steps: ran(MERGE(said('call'), O({ stopped: L(side) }))), caught: caught(N, side, errors) });
  const answered = IF(IN(name, MAP(FIELDS(V(answers)), 'k', P('key', 'k'))),
    Q(LET({ answer: L($(AT(V(answers), name))), broke: check('answer') }, IF(MORE(LEN(V('broke')), L(0)), stop('answer', V('broke')),
      changed(d, { ...sent, v: put(name, V('answer')), last: V('answer'), steps: ran(MERGE(said('call'), O({ recorded: L(true), contract: L($(NOT(IS(V(own), 'null')))) }))) })))),
    Q(stop('unmocked', L([{ message: 'has no recorded answer' }]))));
  // A call to what neither the composition nor the caller declares reaches nothing, whatever was recorded for it.
  const known = ANY([NOT(IS(V(own), 'null')), IN(P('provider', st), LIST(P('served')))]);
  const unknown = rows(id, step(d, changed(d, { steps: ran(MERGE(said('call'), O({ stopped: L('undeclared') }))), caught: caught(N, 'undeclared', L([{ message: 'is declared by nothing in the composition' }])) })), V('c'));
  const call = rows(id, step(d, due(LET({ request: expression, broke: check('request') }, IF(MORE(LEN(V('broke')), L(0)), stop('request', V('broke')), $(answered))))), refusal(d, name, said('call')));

  // A declaration of the composition: entered with the request its caller wrote, run step by step, and left with its outcome and last value.
  const entered = (/** @type {any} */ body) => [...rows(id,
    step(d, due(LET({ request: expression }, changed(d, sent, { [next]: MERGE(L(OFF), O({ caught: L(null), v: IF(IS(V('request'), 'object'), V('request'), O({})) })) })), { [next]: L(OFF) }),
      MERGE(V('c'), O({ [next]: L(OFF) }))),
    refusal(d, name, said('declaration'), { [next]: L(OFF) })), body];
  const g = (/** @type {string} */ p) => P(p, 'g'), expected = L($(P('expect.outcome', mock)));
  const record = MERGE(said('declaration'), O({ outcome: g('outcome'), steps: g('steps'), caught: g('caught') }));
  const bad = ANY([NOT(IS(g('caught'), 'null')), IS(g('outcome'), 'null'), ALL([NOT(IS(expected, 'null')), NOT(SAME(g('outcome'), expected))])]);
  const left = rows(FORMAT('{id}:left', { id }), step(d, LET({ g: P(next, 'c') }, IF(SAME(g('caught.side'), L('off')), V('c'),
    // Where it failed, what it had worked out stands under its name still, so a tie shows what was observed.
    IF(bad, changed(d, { v: put(name, IF(IS(g('caught'), 'null'), g('last'), L(null))), steps: ran(record), caught: caught(N, 'declaration', IF(IS(g('caught'), 'null'), A([O({ message: { op: 'format', template: 'ended at {o}', values: { o: g('outcome') } } })]), A([g('caught')]))) }),
      changed(d, { v: put(name, g('last')), last: g('last'), steps: ran(record) }))))), V('c'));
  const declared = d + 1 < CALL_DEPTH
    ? CAT(...entered(LET({ [`ans${d + 1}`]: IF(IS(P('answers', mock), 'object'), P('answers', mock), L({})) }, runOf(inner, `ans${d + 1}`, d + 1))).map((x, i) => (i < 2 ? A([x]) : x)), A(left))
    : A(rows(id, step(d, changed(d, { steps: ran(said('declaration')), caught: caught(N, 'depth', L([{ message: 'calls deeper than is run' }])) })), V('c')));

  const steps = FLAT(LIST(P('steps', src)), st, LET({
    [inner]: FIND(V('sources'), 's', SAME(P('id', 's'), P('provider', st))),
    [own]: FIND(LIST(P('providers', src)), 'p', SAME(P('id', 'p'), P('provider', st))),
    [mock]: AT(V(answers), name),
  }, IF(IS(P('provider', st), 'null'), A(value), IF(IS(V(inner), 'null'), IF(known, A(call), A(unknown)), declared))));
  // An outcome is the first whose selection holds. One that gives no value did not hold.
  const outcomes = FLAT(FILTER(LIST(P('outcomes', src)), 'o', NOT(IS(P('when', 'o'), 'null'))), 'o', A(rows(
    FORMAT('{scene}.{d}.outcome.{o}', { scene: P('scene', 'sc'), d: L(d), o: P('id', 'o') }),
    step(d, IF(IS(P('outcome', 'f'), 'null'), IF(SAME($(P('when', 'o')), L(true)), changed(d, { outcome: L($(P('id', 'o'))) }), V('c')), V('c'))), V('c'))));
  return CAT(steps, outcomes);
}

// ------------------------------------------------------------------ what a scene is judged by
/** The rows of one tie: both its ends read off the run, once every step it stands on has run and every record it reads is there. */
function tieOf() {
  const text = V('text'), reads = (/** @type {any} */ name, /** @type {string} */ under = '') => ANY([IN(FORMAT(`"path":"${under}{n}"`, { n: name }), text), IN(FORMAT(`"path":"${under}{n}.`, { n: name }), text)]);
  const records = MAP(FIELDS(P('values', 'sc')), 'r', P('key', 'r'));
  const needs = FILTER(MAP(LIST(P('steps', 'src0')), 's', P('name', 's')), 'n', ANY([
    IN(FORMAT('operation:{n}', { n: V('n') }), LIST(P('at', 't'))), reads(V('n'), 'calls.'), ALL([NOT(IN(V('n'), V('records'))), reads(V('n'))]),
  ]));
  const N = { id: L($(P('id', 't'))), level: L($(P('level', 't'))) };
  const off = (/** @type {any} */ more) => MERGE(V('c'), O({ ties: CAT(P('ties', 'c'), A([O({ ...N, reached: L(false), ...more })])) }));
  // A tie on which kernel answers a call is the activation's to read: here the recorded answer stood in for it.
  const still = IF(IN(L('"path":"hosts.'), text), L(true), SOME(FIELDS(P('values', 'sc')), 'r', ALL([IS(P('value', 'r'), 'null'), reads(P('key', 'r'))])));
  return LET({ text: CANON(A([P('expected', 't'), P('observed', 't')])), records }, A(rows(FORMAT('{scene}.tie.{t}', { scene: P('scene', 'sc'), t: P('id', 't') }),
    LET({ c: carrier, input: P('scope', 'c') }, IF(ALL([L($(NOT(still))), EVERY(L($(needs)), 'n', IN(V('n'), P('ran', 'c')))]),
      LET({ expected: $(P('expected', 't')), observed: $(P('observed', 't')) }, MERGE(V('c'), O({ ties: CAT(P('ties', 'c'), A([O({ ...N, reached: L(true), expected: V('expected'), observed: V('observed'), same: SAME(V('expected'), V('observed')) })])) }))),
      off({}))),
    off({ refused: L(true) }))));
}

/** The rows of every scene, one after another. */
function scenesOf() {
  const start = written(FORMAT('{scene}.start', { scene: P('scene', 'sc') }), Q(LET({ c: carrier }, MERGE(V('c'), L({ f0: { ...OFF, caught: null, v: $(P('fixture.given', 'sc')) }, ties: [], ran: [], scope: null })))));
  const ended = written(FORMAT('{scene}.ended', { scene: P('scene', 'sc') }),
    Q(LET({ c: carrier, f: P('f0', 'c') }, MERGE(V('c'), O({
      ran: MAP(FILTER(P('steps', 'f'), 's', NOT(ANY([P('skipped', 's'), P('refused', 's'), P('stopped', 's')]))), 's', P('name', 's')),
      scope: MERGE(P('v', 'f'), L($(P('values', 'sc'))), O({ calls: P('calls', 'f'), outcome: P('outcome', 'f'), expect: L($(P('fixture.expect.outcome', 'sc'))) })),
    })))));
  const expect = L($(P('fixture.expect.outcome', 'sc'))), behavior = FILTER(P('ties', 'c'), 't', SAME(P('level', 't'), L('behavior')));
  const holds = ALL([IS(P('caught', 'f'), 'null'), NOT(IS(P('outcome', 'f'), 'null')), SAME(P('outcome', 'f'), expect)]);
  const judged = written(FORMAT('{scene}.judged', { scene: P('scene', 'sc') }),
    Q(LET({ c: carrier, f: P('f0', 'c'), holds }, MERGE(V('c'), O({
      f0: L(null), scope: L(null), ran: L([]), ties: L([]),
      results: CAT(P('results', 'c'), A([O({
        scene: L($(P('scene', 'sc'))), acceptance: L($(P('acceptance', 'sc'))),
        // A scene with no tie on its behavior has shown nothing, so it never passes by having nothing to fail.
        state: IF(ALL([V('holds'), MORE(LEN(behavior), L(0)), EVERY(behavior, 't', ALL([P('reached', 't'), P('same', 't')]))]), L('passes'), L('fails')),
        outcome: P('outcome', 'f'), expect, caught: P('caught', 'f'), steps: P('steps', 'f'), ties: P('ties', 'c'),
      })])),
    })))));
  const unread = (/** @type {any} */ why) => A([written(FORMAT('{scene}.unread', { scene: P('scene', 'sc') }), Q(LET({ c: carrier }, MERGE(V('c'), O({ results: CAT(P('results', 'c'), L([{ scene: $(P('scene', 'sc')), acceptance: $(P('acceptance', 'sc')), state: 'unverified', why: $(why), ties: [] }])) })))))]);
  return FLAT(V('scenes'), 'sc', LET({ src0: FIND(V('sources'), 's', SAME(P('id', 's'), P('acceptance', 'sc'))) },
    IF(NOT(IS(P('why', 'sc'), 'null')), unread(P('why', 'sc')), IF(IS(V('src0'), 'null'), unread(L('Its acceptance is not among the declarations sent.')),
      IF(ANY([IS(P('fixture', 'sc'), 'null'), IS(P('fixture.expect.outcome', 'sc'), 'null')]), unread(L('It has no recorded answers to run on.')),
        CAT(A([start]), LET({ ans0: IF(IS(P('fixture.answers', 'sc'), 'object'), P('fixture.answers', 'sc'), L({})) }, runOf('src0', 'ans0', 0)), A([ended]), FLAT(LIST(P('ties', 'sc')), 't', tieOf()), A([judged])))))));
}

/** Every contract a declaration holds its providers to, as the check of a value: written once, whatever calls it. */
const contracts = FLAT(V('sources'), 'src', FLAT(LIST(P('providers', 'src')), 'p', FLAT(L(['request', 'answer']), 'side', LET({ s0: AT(V('p'), V('side')) },
  IF(IS(V('s0'), 'null'), NONE, A([O({ source: P('id', 'src'), provider: P('id', 'p'), side: V('side'), check: checkOf('s0', 0, CONTRACT_DEPTH) })]))))));

// ------------------------------------------------------------------ the request: the design's files as read, and the composition's declarations
/** How many members deep a record's pointer may reach, and a recorded answer may hold a record. */
const POINTER_DEPTH = 7, RECORD_DEPTH = 9;
/** The value a JSON pointer names, or nothing: each member taken is the one whose whole name comes next in it. @param {any} doc @param {any} pointer */
const pointed = (doc, pointer) => {
  const whole = FORMAT('\u0001{p}/', { p: pointer });
  const down = (/** @type {number} */ n) => (n === 0 ? L(null) : IF(SAME(FORMAT('\u0001{a}/', { a: V('at') }), V('whole')), V('v'), LET({
    e: FIND(IF(IS(V('v'), 'array'), MAP(V('v'), 'y', O({ key: FORMAT('{i}', { i: V('yIndex') }), value: V('y') })), FIELDS(V('v'))), 'e', IN(FORMAT('\u0001{a}/{k}/', { a: V('at'), k: P('key', 'e') }), V('whole'))),
  }, IF(IS(V('e'), 'null'), L(null), LET({ at: FORMAT('{a}/{k}', { a: V('at'), k: P('key', 'e') }), v: P('value', 'e') }, down(n - 1))))));
  return LET({ whole, at: L(''), v: doc }, down(POINTER_DEPTH));
};
/** A recorded answer with each record in its place. @param {any} v @param {number} n @returns {any} */
const placed = (v, n) => (n === 0 ? v : LET({ v }, IF(IS(AT(V('v'), L('$record')), 'string'), AT(V('values'), AT(V('v'), L('$record'))), IF(ANY([IS(V('v'), 'object'), IS(V('v'), 'array')]),
  LET({ list: IS(V('v'), 'array'), m: MAP(IF(IS(V('v'), 'array'), MAP(V('v'), 'y', O({ key: L(''), value: V('y') })), ENTRIES(V('v'))), 'e', O({ key: P('key', 'e'), value: placed(P('value', 'e'), n - 1) })) },
    IF(V('list'), MAP(V('m'), 'y', P('value', 'y')), FROM(V('m')))), V('v')))));

const parsed = { op: 'lookup', value: { op: 'try-parse-json', value: P('text', 'f'), stripBom: true }, path: L('value') };
const docs = MAP(FILTER(LIST(P('files')), 'f', IS(P('text', 'f'), 'string')), 'f', O({ path: P('path', 'f'), doc: parsed }));
const digestOf = (/** @type {any} */ value) => FORMAT('sha256:{d}', { d: { op: 'sha256', value: CANON(value) } });
/** The declarations sent, each held to the digest the composition names it by; and the composition held to all of them. */
const sources = MAP(LIST(P('declarations')), 'd', P('source', 'd'));
const wrong = FILTER(LIST(P('declarations')), 'd', ANY([NOT(SAME(digestOf(P('source', 'd')), P('digest', 'd'))), NOT(SAME(P('source.id', 'd'), P('id', 'd'))),
  SOME(LIST(P('changes')), 'c', ALL([SAME(P('0', 'c'), P('id', 'd')), NOT(SAME(P('1', 'c'), P('digest', 'd')))]))]));
const composed = SAME(digestOf(O({ basis: P('basis.catalog'), changes: P('changes'), kernels: P('kernels') })), P('composition'));
const trouble = IF(MORE(LEN(wrong), L(0)), FORMAT('{id} is not the declaration its digest names.', { id: P('0.id', 'wrong') }), IF(composed, L(null), L('The composition is not the one its digest names.')));
const scenes = MAP(LIST(P('acceptance')), 'a', LET({ h: FIND(V('docs'), 'd', SAME(P('doc.acceptance', 'd'), V('a'))) }, IF(IS(V('h'), 'null'),
  O({ scene: V('a'), acceptance: V('a'), why: L('Its scene was not among the design’s files read.') }),
  LET({ o: P('doc', 'h') }, LET({ values: FROM(MAP(FIELDS(P('records', 'o')), 'r', O({ key: P('key', 'r'), value: LET({ in: FIND(V('docs'), 'd', SAME(P('path', 'd'), P('value.file', 'r'))) },
    IF(IS(V('in'), 'null'), L(null), pointed(P('doc', 'in'), P('value.pointer', 'r')))) }))) },
  O({ scene: P('scene', 'o'), acceptance: V('a'), why: V('trouble'), values: V('values'), ties: P('ties', 'o'),
    fixture: IF(IS(P('fixture', 'o'), 'object'), MERGE(P('fixture', 'o'), O({ given: placed(P('fixture.given', 'o'), RECORD_DEPTH), answers: placed(P('fixture.answers', 'o'), RECORD_DEPTH) })), L(null)) }))))));

/** The request, as the steps that run its scenes: { files, rows: [[id, authority, run, null, null]], results: [] }. */
export const WRITE = LET({ wrong }, LET({ trouble }, LET({ docs, sources }, LET({ scenes, contracts }, O({ files: MAP(LIST(P('files')), 'f', O({ path: P('path', 'f'), digest: P('digest', 'f') })), rows: scenesOf(), results: L([]) })))));
/** The design's files the run read, each by its digest, and the results, once every step has run. */
export const READ = O({ files: P('outcomeValue.files'), results: P('outcomeValue.results') });
