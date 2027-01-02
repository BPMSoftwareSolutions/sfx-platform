// The rule that takes Walk A Page's canonical feature to the estate's declaration of it.
//
// The feature is the first upstream contract, and the circuit it compiles to
// (tools/page-circuits/walk-a-page.sej.json) holds its rules. The estate declares the same capability as a
// pipeline, and a pipeline sees two names where the page circuit sees every step by name: `input`, the
// predecessor's value, and `root`, the request. This moves every path onto those two, and states the two
// places where the estate's shape is not the page's:
//
//   1. The page circuit runs `walked` only `when asked.opens is "YES"`. The estate has no per-operation
//      when, so `asked.opens` is the list the for-each runs over — one item for an admitted request, none
//      for a refused one (`operation walk-a-page.walked kind for-each port walk-a-page-walked over opens
//      max 1`). The walk's answer then arrives as `input.0`.
//   2. `answer` re-derives what `asked` decided from `root`, because a pipeline cannot reach past its
//      predecessor and a port carries no value of its own through.
//
// Nothing else differs, and `declaration.test.mjs` fails if it does.
import { readFile } from 'node:fs/promises';

const inRepo = (/** @type {string} */ path) => new URL('../../../' + path, import.meta.url);

export const CAPABILITY = 'tools/estate-changes/walk-a-page/walk-a-page.capability';
export const FEATURE = 'tools/page-circuits/features/walk-a-page.feature';
export const CIRCUIT = 'tools/page-circuits/walk-a-page.sej.json';

/** The request's own fields, as the Background names them. */
const REQUEST = ['address', 'ready', 'presses', 'settle', 'browser'];

/** Where each name the page circuit reads off `asked` lives once the step is a pipeline's. */
const ASKED = /** @type {Record<string, [string, string]>} */ ({
  address: ['root', 'address'], ready: ['root', 'ready'], presses: ['root', 'presses'],
  settle: ['root', 'settle'], browser: ['wants', ''], why: ['why', ''], opens: ['opens', ''],
});

const literal = (/** @type {any} */ value) => ({ op: 'literal', value });
const at = (/** @type {string} */ from, /** @type {string} */ path = '') => ({ op: 'path', from, path });

/**
 * Moves every path of a page-circuit expression onto the two names an estate transformation sees.
 * @param {any} node
 * @param {boolean} first whether this step is handed the request, so the request's fields are root's
 * @returns {any}
 */
export function moved(node, first) {
  if (Array.isArray(node)) return node.map((v) => moved(v, first));
  if (node === null || typeof node !== 'object') return node;
  if (node.op === 'path' && node.from === undefined) {
    const path = String(node.path ?? '');
    const cut = path.indexOf('.');
    const head = cut === -1 ? path : path.slice(0, cut);
    const rest = cut === -1 ? '' : path.slice(cut + 1);
    if (head === 'asked') {
      const moveTo = ASKED[rest];
      if (!moveTo) throw new Error('asked has no name ' + rest);
      return at(moveTo[0], moveTo[1]);
    }
    if (head === 'walked') return at('walked', rest);
    if (first && REQUEST.includes(head)) return at('root', path);
    throw new Error('a path this does not know how to move: ' + path);
  }
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, moved(v, first)]));
}

/** The walk is asked for once when the request is admitted, and not at all when it is refused. */
const admitted = (/** @type {any} */ then, /** @type {any} */ otherwise) => ({
  op: 'if',
  when: { op: 'equals', left: { op: 'type', value: at('why') }, right: literal('null') },
  then, else: otherwise,
});

/** What the for-each hands the walk port, one item of it. @param {any} browser */
const forWalk = (browser) => ({
  op: 'object',
  fields: { address: at('root', 'address'), ready: at('root', 'ready'), presses: at('root', 'presses'), settle: at('root', 'settle'), browser },
});

/**
 * The two transformations the estate declares, from the feature's own circuit.
 * @param {{ steps: { name: string, expression: any }[] }} circuit
 */
export function transformations(circuit) {
  const step = (/** @type {string} */ name) => {
    const found = circuit.steps.find((s) => s.name === name);
    if (!found) throw new Error('the circuit has no step ' + name);
    return JSON.parse(JSON.stringify(found.expression));
  };

  const asked = moved(step('asked'), true);
  // Deviation 1: the when becomes the list the for-each runs over.
  asked.value.fields.opens = admitted({ op: 'array', items: [forWalk(at('wants'))] }, { op: 'array', items: [] });

  const answer = moved(step('answer'), false);
  // Deviation 2: what asked decided is re-derived from root, and the walk arrives as input.0.
  const derived = moved(step('asked'), true).bindings;
  derived.opens = admitted(literal('YES'), literal('NO'));
  answer.bindings = { walked: at('input', '0'), ...derived, ...answer.bindings };

  return { asked, answer };
}

/**
 * The request contract, from the Background's own table: each field's schema and the words it is given there.
 * A field whose type says it is optional is not required.
 * @param {string} feature @param {{ given: { name: string, schema: any }[] }} circuit
 */
export function request(feature, circuit) {
  const said = new Map([...feature.matchAll(/^ *\| (\w+) +\| ([a-z ()]+?) +\| (.+?) +\| \{/gm)]
    .map((m) => [m[1], { type: m[2], description: m[3] }]));
  const properties = /** @type {Record<string, any>} */ ({ contractId: { const: 'walk-a-page-request.v1' } });
  const required = ['contractId'];
  for (const given of circuit.given) {
    const says = said.get(given.name);
    if (!says) throw new Error('the Background says nothing about ' + given.name);
    properties[given.name] = { ...given.schema, description: says.description };
    if (!says.type.includes('optional')) required.push(given.name);
  }
  return { type: 'object', additionalProperties: false, required, properties };
}

/** The result contract: the one the feature answers with. @param {string} feature */
export function result(feature) {
  const answer = feature.match(/^\s*#@answer (\{.*)$/m);
  if (!answer) throw new Error('the feature declares no answer');
  return JSON.parse(answer[1]);
}

/** Reads the declaration on disk: its two transformations, its contracts and its walked operation. */
export async function declared() {
  const text = await readFile(inRepo(CAPABILITY), 'utf8');
  const lines = text.split('\n');
  const configs = /** @type {Record<string, any>} */ ({});
  let step = '';
  for (const line of lines) {
    if (line.startsWith('operation walk-a-page.')) step = line.split(' ')[1].split('.')[1];
    if (line.startsWith('config: {"expression"')) configs[step] = JSON.parse(line.slice('config: '.length)).expression;
  }
  const contractOf = (/** @type {string} */ head) => {
    const line = lines.find((l) => l.startsWith(head));
    if (!line) throw new Error('the declaration has no ' + head);
    return JSON.parse(line.slice(head.length));
  };
  return {
    text,
    asked: configs.asked,
    answer: configs.answer,
    request: contractOf('input contract walk-a-page-request.v1 '),
    result: contractOf('output contract walk-a-page-result.v1 '),
    walked: (lines.find((l) => l.startsWith('operation walk-a-page.walked ')) ?? '').trim(),
  };
}

/** The feature, its compiled circuit, and what the estate should therefore declare. */
export async function expected() {
  const feature = await readFile(inRepo(FEATURE), 'utf8');
  const circuit = JSON.parse(await readFile(inRepo(CIRCUIT), 'utf8')).module.sources['walk-a-page'];
  return {
    feature, circuit,
    ...transformations(circuit),
    request: request(feature, circuit),
    result: result(feature),
    cases: [...feature.matchAll(/^\s*#@case (\{.*)$/gm)].map((m) => JSON.parse(m[1])),
  };
}

/** Writes the generated lines of the declaration from the feature, so the document is the rule's and never a hand's:
 *  node tools/estate-changes/walk-a-page/declaration.mjs --write
 *  The prose lines — intent, outcome, inquiry, given/when/then — are the capability's own words and are left alone. */
if (process.argv.includes('--write')) {
  const { writeFile } = await import('node:fs/promises');
  const want = await expected();
  const lines = (await readFile(inRepo(CAPABILITY), 'utf8')).split('\n');
  const put = (/** @type {string} */ head, /** @type {string} */ body) => {
    const at = lines.findIndex((l) => l.startsWith(head));
    if (at < 0) throw new Error('the declaration has no ' + head);
    lines[at] = head + body;
  };
  put('input contract walk-a-page-request.v1 ', JSON.stringify(want.request));
  put('output contract walk-a-page-result.v1 ', JSON.stringify(want.result));
  let step = '';
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].startsWith('operation walk-a-page.')) step = lines[i].split(' ')[1].split('.')[1];
    if (lines[i].startsWith('config: {"expression"') && want[/** @type {'asked' | 'answer'} */ (step)])
      lines[i] = 'config: ' + JSON.stringify({ expression: want[/** @type {'asked' | 'answer'} */ (step)] });
  }
  await writeFile(inRepo(CAPABILITY), lines.join('\n'));
  console.log('written', CAPABILITY);
}
