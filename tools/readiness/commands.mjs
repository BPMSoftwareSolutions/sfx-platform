// run-objective-scenarios and what it is made of, as the API catalogue's New capability form takes them (Declare the steps).
//
//   run-objective-scenarios             reads the design's files at a commit of a public repository, each through http-exchange-public, and
//                                       answers each scene's result. Its steps are the kernel's own, so its run starts on C#.
//   run-objective-scenarios-in-memory   the scenes run: every declaration of the composition executed, every other call answered by what the
//                                       scene records. Its one step is the Python provider's (provider.mjs), so its run crosses to Python.
//   run-objective-scenarios-fixture     the first with its reads answered by the design's files as recorded, so its fixture runs on the
//                                       kernel with only its data mocked, and through the real in-memory run.
//
// node tools/readiness/commands.mjs <out dir>   writes the three forms, the provider's entry and its dependency
import { gzipSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WRITE, READ } from './scene-rules.mjs';
import { PROVIDER, PORT, entry, dependency } from './provider.mjs';
import { evaluate } from '../../live-circuit/circuit/sej/js/sej.js';
import { requestOf, designOf, ranOf } from './design-scenes.mjs';
import { sha256 } from '../../live-circuit/circuit/api-catalogue/js/sha256.js';

export const RUN = 'run-objective-scenarios', IN_MEMORY = `${RUN}-in-memory`, TWIN = `${RUN}-fixture`, CONTRACT = 'objective-scenarios.v1';
/** The most design files one run reads: the eleven Foundry scenes read nineteen. */
export const FILES = 48;
const SHA = '^[0-9a-f]{40}$', OWNER = '^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$', NAME = '^(?!\\.\\.?$)[A-Za-z0-9_.-]+$';
// A design's own data, and nothing above it.
const PATH = '^designs/(?!(?:.*/)?\\.\\.?(?:/|$))[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_.-]+)*\\.json$';

const L = (/** @type {any} */ value) => ({ op: 'literal', value });
const P = (/** @type {string} */ path, /** @type {string} [from] */ from) => (from ? { op: 'path', path, from } : { op: 'path', path });
const R = (/** @type {string} */ path) => P(path, 'root');
const O = (/** @type {Record<string, any>} */ fields) => ({ op: 'object', fields });
const IF = (/** @type {any} */ when, /** @type {any} */ then, /** @type {any} */ otherwise) => ({ op: 'if', when, then, else: otherwise });
const SAME = (/** @type {any} */ left, /** @type {any} */ right) => ({ op: 'structural-equals', left, right });
const IS = (/** @type {any} */ value, /** @type {string} */ type) => SAME({ op: 'type', value }, L(type));
const ALL = (/** @type {any[]} */ xs) => xs.reduceRight((acc, x) => IF(x, acc, L(false)));
const FITS = (/** @type {any} */ value, /** @type {string} */ pattern) => IF(IS(value, 'string'), { op: 'matches', value, pattern }, L(false));
const FORMAT = (/** @type {string} */ template, /** @type {Record<string, any>} */ values) => ({ op: 'format', template, values });
const step = (/** @type {string} */ name, /** @type {any} */ expression) => ({ name, platform: 'sda-authority-transformation-port.v1', configuration: { expression } });
const INVOKE = { providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace', scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' };
const target = (/** @type {string} */ id) => ({ executionTarget: L(id), executionNamespace: L('sidefx:capabilities'), executionScenario: L(id), inputType: L('json') });

// A run reads only a design's own files, at one full commit. Anything else asks for nothing, and the answer says so.
const asked = ALL([FITS(R('design.organization'), OWNER), FITS(R('design.repository'), NAME), FITS(R('design.commit'), SHA), IS(R('design.files'), 'array'),
  { op: 'every', from: IF(IS(R('design.files'), 'array'), R('design.files'), L([])), as: 'f', where: FITS(P('', 'f'), PATH) },
  IF({ op: 'greater-than', left: { op: 'length', value: IF(IS(R('design.files'), 'array'), R('design.files'), L([])) }, right: L(FILES) }, L(false), L(true)), IS(R('acceptance'), 'array')]);
const ask = step('ask', O({ reads: IF(asked, { op: 'map', from: R('design.files'), as: 'f', value: O({ ...target('http-exchange-public'), dispatchRequest: O({ method: L('GET'), accept: L('text/plain'),
  url: FORMAT('https://raw.githubusercontent.com/{o}/{r}/{c}/{f}', { o: R('design.organization'), r: R('design.repository'), c: R('design.commit'), f: P('', 'f') }), context: O({ carry: O({ path: P('', 'f') }) }) }) }) }, L([])) }));
const read = { name: 'read', kind: 'for-each', configuration: { ...INVOKE, collectionContractId: 'design-file-reads.v1', collectionValuePath: '/reads', elementContractId: 'design-file-read.v1', bodyCapabilityId: 'generic-capability-invocation.v1', maximumIterations: FILES } };
const gather = step('gather', O({ ...target(IN_MEMORY), dispatchRequest: O({
  ...Object.fromEntries(['composition', 'acceptance', 'basis', 'kernels', 'changes', 'declarations', 'served'].map((k) => [k, R(k)])),
  // A file that did not come back whole is sent without its text, so a scene that reads it is never run on part of it.
  files: { op: 'map', from: IF(IS(P(''), 'array'), P(''), L([])), as: 'x', value: O({ path: P('result.carry.path', 'x'), digest: P('result.responseBodyHash', 'x'),
    text: IF(ALL([SAME(P('result.disposition', 'x'), L('completed')), SAME(P('result.httpStatus', 'x'), L(200))]), P('result.responseBodyText', 'x'), L(null)) }) },
}) }));
const run = { name: 'run', platform: 'generic-capability-invocation.v1', configuration: INVOKE };
const answer = step('answer', O({
  contractId: L(CONTRACT), composition: R('composition'), basis: R('basis'),
  design: O({ organization: R('design.organization'), repository: R('design.repository'), commit: R('design.commit'), files: IF(IS(P('result.files'), 'array'), P('result.files'), L([])) }),
  refused: IF(asked, L(null), L('DESIGN_REQUEST_INVALID')),
  results: IF(IS(P('result.results'), 'array'), P('result.results'), L([])),
}));
/** The rules as the step holds them. Node's gzip writes the operating system it ran on into the header, so that byte is set. */
export const packed = () => { const z = gzipSync(JSON.stringify({ write: WRITE, read: READ }), { level: 9 }); z[9] = 255; return z.toString('base64'); };
const inMemory = { name: 'run', platform: PORT, configuration: { rules: packed() } };

/** What http-exchange-public hands the step after it for one recorded file. @param {{ path: string, text: string, digest: string }} f */
export const envelopeOf = (f) => ({ executionTarget: 'http-exchange-public', result: { status: 'EXCHANGED', disposition: 'completed', httpStatus: 200, contentType: 'text/plain; charset=utf-8', responseBodyText: f.text, responseBodyHash: f.digest, carry: { path: f.path } } });
const mock = JSON.parse(readFileSync(new URL('../foundry/declared-read-provider.json', import.meta.url), 'utf8'));
/** A declared read answering one literal: the value a data step's call gave. @param {string} name @param {any} value */
const mocked = (name, value) => ({ name, platform: 'sda-embodiment-plan-port.v1', configuration: { statement: `SELECT N'${JSON.stringify(value).replaceAll("'", "''")}' AS value;`, resultColumn: 'value', providerId: mock.providerId, estateProvider: mock } });
const sha = (/** @type {string} */ text) => 'sha256:' + sha256(text);
const evaluated = (/** @type {any} */ s, /** @type {any} */ input, /** @type {any} */ root) => evaluate(s.configuration.expression, { input, root });

/** The scene the fixtures run: the design's own, on the declarations its change set holds. */
export const FIXTURE_SCENE = 'open';
/** Where the design keeps its scenes and their records: the address the Readiness view runs them from. */
const { scenes: _folder, ...PIN } = JSON.parse(readFileSync(new URL('../../live-circuit/circuit/api-catalogue/data/readiness/readiness.json', import.meta.url), 'utf8')).design;

/** The three capabilities, each as New capability takes it: its own facts, its steps, what it invokes and its fixtures. */
export function commandsOf() {
  const whole = requestOf(designOf(), { scenes: [FIXTURE_SCENE] }), said = JSON.stringify(ranOf(whole));
  // The fixture sends the declarations its scene reaches: each one whose absence changes what the scene comes to.
  const declarations = whole.declarations.filter((/** @type {any} */ d) => JSON.stringify(ranOf({ ...whole, declarations: whole.declarations.filter((/** @type {any} */ x) => x !== d) })) !== said);
  const { files, ...asking } = { ...whole, declarations };
  const held = files.map((/** @type {any} */ f) => ({ path: f.path, digest: sha(f.text), text: f.text }));
  const input = { design: { ...PIN, files: held.map((f) => f.path) }, ...asking };
  const gathered = evaluated(gather, held.map(envelopeOf), input), ran = ranOf(gathered.dispatchRequest);
  const answered = evaluated(answer, { executionTarget: IN_MEMORY, disposition: 'terminated', result: ran }, input);
  const telemetry = 'catalogue.readiness.scenarios';
  return [
    { id: IN_MEMORY, output: 'objective-scenario-results.v1', telemetry: telemetry + '.memory', invokes: [], ports: [inMemory], fixtures: [{ input: gathered.dispatchRequest, expected: ran }],
      meaning: 'Run the scenes of a consumer objective on a set of declarations that nothing has published: hold every declaration to its digest and the set to its composition, take each scene from the design file that holds it and its recorded values from the files they point into, then execute each acceptance and every declaration it reaches, step by step, with the recorded answer of each capability the set does not hold. Answer each scene with its outcome, the step that stopped it and both ends of every tie. Nothing outside the request is read and nothing is written.' },
    { id: TWIN, output: CONTRACT, telemetry: telemetry + '.fixture', invokes: [IN_MEMORY], ports: [ask, mocked('read', held.map(envelopeOf)), gather, run, answer], fixtures: [{ input, expected: answered }],
      meaning: `The fixture twin of ${RUN}: its steps as the capability declares them, with the design files of one scene answered by a declared read, so its fixture runs on the kernel with only its data mocked and through the real in-memory run, and ends in that scene passing.` },
    { id: RUN, output: CONTRACT, telemetry, invokes: ['http-exchange-public', IN_MEMORY], ports: [ask, read, gather, run, answer], fixtures: [],
      meaning: 'Run a consumer objective\'s scenes before its declarations are published: read the design\'s own scene files and recorded values from a public repository at one full commit, execute each scene\'s acceptance over the declarations sent, and answer which scenes pass, where each other one stopped, and both ends of every tie. Each declaration is held to its digest and the set to its composition. Nothing is written and nothing is published.' },
  ];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = process.argv[2] ?? '.';
  mkdirSync(out, { recursive: true });
  const put = (/** @type {string} */ name, /** @type {any} */ v) => writeFileSync(`${out}/${name}.json`, JSON.stringify(v, null, 1) + '\n');
  put(PROVIDER + '.entry', entry); put(PROVIDER + '.dependency', dependency);
  for (const c of commandsOf()) put(c.id, c);
  console.log('wrote', out);
}
