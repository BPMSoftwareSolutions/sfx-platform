// Run a saved page through the same Build presses, frame entry and host as the live workspace.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { projectExperience, projectFilesOf, buildOpened, buildChanges } from '../js/project-experience.js';
import { pricePort, priceAnswer, pageAdmission } from '../js/page-provider.js';
import { initial, namedBuild, apply, shellHtml, previewFrames } from '../js/resolution-view.js';
import { buildType, buildPress, buildFiles, buildKeptFiles, buildData, workOf, worldOf, generationOf } from '../js/build.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { openBuildPage } from '../../kernel/js/build-page.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import K from '../../kernel/data/kernel.json' with { type: 'json' };

const file = 'frontend/data/interface/run-page.v1.feature';
const spec = featureOfGherkin(readFileSync(new URL('../' + file, import.meta.url), 'utf8')).spec;
const id = 'p-page';
const project = code => projectExperience({ id, name: 'Greeting', glyph: 'cube', entry: null, code, from: null, build: projectFilesOf(code).build });
const feature = `@capability:morning
Feature: Show Good morning!
  As a visitor
  I want to see a greeting when the page opens
  So that I know the page is ready.

  Show one heading with the text "Good morning!".

  Background:
    Given the input morning-request.v1
      | field  | type   | what it is           | schema                                                       |
      | region | string | The greeting area.   | {"type":"string","const":"greeting"}                         |
      | view   | array  | The page heading.    | {"type":"array","const":[{"tag":"h1","text":"Good morning!"}]} |
    When the visitor opens the page
    Then it ends at one of its outcomes in morning-result.v1
      | outcome   | classification | what it means                 | decided by      |
      | GREETED   | success        | Good morning!                 | show.drawn is 1 |
      | NO_REGION | failure        | The greeting area is missing. | show.drawn is 0 |
    And it calls its providers
      | step | provider | kind     | takes        | spec   | what it is asked for                        |
      | show | embody   | platform | region, view | embody | Draw the heading in the greeting area.     |

  @scenario:show-greeting @providers:embody
  Scenario: Read the greeting
    Given the page has a greeting area
    When I open the page
    Then I see "Good morning!" once as a heading

  @scenario:missing-region @providers:embody
  Scenario: Detect a missing greeting area
    Given the page has no greeting area
    When I open the page
    Then the project reports NO_REGION
`;

// Generate the entry from a feature and qualify it once. Retain the files alone.
function assembled(text, lookup = null) {
  const D = project({ 'project.json': JSON.stringify({ project: id, interface: 'ui', files: [] }) });
  let s = namedBuild(D, initial(D, D.start), id, 'ui');
  const press = cmd => { s = buildPress(D, s, cmd); };
  const type = (field, value) => { s = buildType(D, s, 'input:build-' + field, value); };
  press('create');
  press('feature');
  type('feature', text);
  press('format');
  if (lookup) {
    D.ports = [lookup.port];
    D.build.run = { given: lookup.given, answers: lookup.answers };
  } else {
    const host = K.hosts.find(h => h.id === 'embody');
    const request = structuredClone(host.request.oneOf.find(r => r.required.includes('view')));
    const answer = structuredClone(host.answer.oneOf.find(r => r.required.includes('drawn')));
    const fields = s.build.spec.input.fields;
    const given = Object.fromEntries(fields.map(f => [f.name, f.schema.const]));
    for (const f of fields) Object.assign(request.properties[f.name], f.schema);
    answer.properties.drawn.maximum = 1;
    D.ports = [{ id: host.id, request, answer }];
    D.build.run = { given, answers: { show: { drawn: 1, digest: sha256(canonical(given.view)) } } };
  }
  press('stage:bind');
  const src = Object.values(worldOf(D, workOf(s.build)))[0];
  press('generate');
  generationOf(D, src).fixtures.forEach((f, i) => type('fixture:' + i, f.expect.outcome));
  press('keep');
  press('run-fixtures');
  assert.equal(buildData(D, s).held, lookup ? 3 : 2);
  press('assemble');
  return Object.fromEntries(Object.values(buildFiles(D, s)).map(f => [f.path, f.text]));
}
const files = assembled(feature);
function reopen(code = files) {
  const D = project(code);
  const s = buildOpened(D, initial(D, D.start), code, () => assert.fail('Missing build'));
  return { D, s };
}
// Only the DOM operations used by this case. The real host creates the heading and answers the circuit.
const element = localName => ({
  localName, attributes: [], childNodes: [], addEventListener() {},
  append(n) { this.childNodes.push(n); }, appendChild(n) { this.append(n); },
});
const documentOf = () => ({ body: element('body'), createElement: element });

test('reopen-page: the saved build offers Run without making a new observation or writing to the project', () => {
  assert.deepEqual(CIRCUIT_FILES.get('/circuit/agent/' + file), ['agent/' + file, 'text/plain; charset=utf-8']);
  assert.deepEqual(spec.scenarios.map(sc => sc.id), ['reopen-page', 'preview-page', 'watch-page', 'ask-price', 'show-price', 'missing-price', 'changed-page', 'unsupported-page']);
  const { D, s } = reopen();
  const data = buildData(D, s);
  assert.equal(data.built, true);
  assert.deepEqual([data.ran, data.held, data.results, data.run], [false, 0, [], null]);
  const html = shellHtml(D, s);
  assert.equal(html.match(/data-t="build:run"/g)?.length, 1);
  assert.doesNotMatch(html, /class="sr-preview"/);
  const started = apply(D, s, 'build:run');
  assert.deepEqual(buildChanges(D, started, buildChanges(D, s, null).kept).changed, {});
  assert.deepEqual(buildKeptFiles(D, started), buildKeptFiles(D, s));
});

test('preview-page: Run draws the assembled heading without the selected fixture’s recorded failure', async () => {
  const { D, s } = reopen();
  const selected = { ...s, build: { ...s.build, fixture: 'NO_REGION' } };
  const x = apply(D, selected, 'build:run'), page = x.build.preview.page;
  assert.match(shellHtml(D, x), /class="sr-preview"/);
  assert.equal(page.source, files['circuits/morning.sej.json']);
  assert.doesNotMatch(JSON.stringify(page), /"answers"\s*:\s*\{/);
  const doc = documentOf(), result = await openBuildPage(page, doc);
  assert.equal(result.outcome, 'GREETED');
  const [root] = doc.body.childNodes;
  assert.deepEqual(root.childNodes.map(n => [n.localName, n.textContent]), [['h1', 'Good morning!']]);
  const done = { ...x, build: { ...x.build, preview: { ...x.build.preview, result } } };
  assert.equal(buildData(D, done).ran, false);
  assert.match(shellHtml(D, done), /node-page · show · GREETED/);
  const back = apply(D, done, 'ide:open:features/morning.feature');
  assert.doesNotMatch(shellHtml(D, back), /class="sr-preview"/);
  assert.equal(apply(D, back, 'build:preview').build.preview.page, page);
  assert.notEqual(apply(D, done, 'build:run').build.preview.page, page);
  assert.equal(apply(D, done, 'build:close-preview').build.preview, null);
});

test('watch-page: the active call precedes the draw and its return precedes the outcome on that same run', async () => {
  const { D, s } = reopen();
  let x = apply(D, s, 'build:run');
  const page = x.build.preview.page, doc = documentOf(), observed = [], route = [];
  const result = await openBuildPage(page, doc, async progress => {
    observed.push([progress.phase, doc.body.childNodes.length]);
    for (const trace of previewFrames(D, x, progress)) {
      x = { ...x, build: { ...x.build, preview: { ...x.build.preview, trace } } };
      const html = shellHtml(D, x);
      assert.match(html, /aria-current="step"/);
      assert.ok(html.includes(trace.text));
      assert.ok(!html.includes(D.surface.workspace.words.noStep));
      assert.doesNotMatch(html, /<g class="[^"]*is-lit[^"]*"[^>]*data-t="build:part:variant:/);
      // The same wire runs from provider to slot, traversed backwards on the way out.
      if ([trace.from, trace.t].includes('provider:embody') && [trace.from, trace.t].includes('slot:morning-show')) {
        assert.match(html, /is-flowing[^>]+data-from="provider-1-1" data-to="call-1"/);
        assert.equal(html.includes('is-reversed'), progress.phase === 'call');
      }
      assert.equal(buildData(D, x).run, null);
      route.push(trace.t);
    }
  });
  assert.deepEqual(observed, [['input', 0], ['call', 0], ['answer', 1]]);
  assert.deepEqual(route.filter((t, i) => t !== route[i - 1]), [
    'given', 'event', 'operation:show', 'slot:morning-show', 'provider:embody', 'kernel:node-page',
    'provider:embody', 'slot:morning-show', 'operation:show',
  ]);
  const done = { ...x, build: { ...x.build, preview: { page, front: true, result } } };
  const html = shellHtml(D, done);
  assert.match(html, /<g class="[^"]*is-lit[^"]*"[^>]*data-t="build:part:variant:GREETED"/);
  assert.doesNotMatch(html, /aria-current="step"|is-flowing/);
  assert.equal(buildData(D, done).held, 0);
  assert.deepEqual(previewFrames(D, done, { phase: 'input' }), []);
});

test('changed-page: changed or missing bytes and a refused edit cannot run the previous revision', async () => {
  for (const name of Object.keys(files).filter(p => p !== 'project.json')) {
    const { D, s } = reopen({ ...files, [name]: files[name] + ' ' });
    assert.equal(buildData(D, s).built, false, name);
    assert.doesNotMatch(shellHtml(D, s), /data-t="build:run"/);
    assert.ok(!apply(D, s, 'build:run').build.preview);
  }
  const missing = { ...files };
  delete missing['circuits/morning.sej.json'];
  const m = reopen(missing);
  assert.equal(buildData(m.D, m.s).built, false);
  const { D, s } = reopen();
  const running = apply(D, s, 'build:run');
  const edit = buildType(D, running, 'input:build-feature', 'Not a feature');
  assert.ok(!apply(D, edit, 'build:run').build.preview);
  const page = running.build.preview.page;
  await assert.rejects(openBuildPage({ ...page, source: page.source + ' ' }, documentOf()), /digest/);
});

test('unsupported-page: other hosts and executable markup cannot stand in for the application', async () => {
  const { D, s } = reopen();
  const page = apply(D, s, 'build:run').build.preview.page;
  const doc = documentOf();
  assert.deepEqual(await openBuildPage({ ...page, bindings: [] }, doc), { unsupported: true });
  for (const tag of ['script', 'iframe']) {
    const unsafe = reopen(assembled(feature.replace('"tag":"h1"', '"tag":"' + tag + '"')));
    await assert.rejects(openBuildPage(apply(unsafe.D, unsafe.s, 'build:run').build.preview.page, doc), /Invalid view/);
  }
  assert.deepEqual(doc.body.childNodes, []);
});

// Consumer regression from the Stock Price project's feature. Only this test
// has a retained answer (provider run cc12ef4a-40bc-8ca2-7205-d3edceb1615d).
const priceFeature = `@capability:stock-price
Feature: Look up a stock price
  As a visitor
  I want to enter a US stock symbol
  So that I can see the price the market data provider observed.

  Background:
    Given the input stock-price-request.v1
      | field | type | what it is | schema |
      | symbol | string | The stock symbol. | {"type":"string","minLength":1,"maxLength":24,"pattern":"^[A-Z0-9.^=-]{1,24}$"} |
      | region | string | The US market. | {"type":"string","const":"US"} |
    When the visitor presses Get price
    Then it ends at one of its outcomes in stock-price-result.v1
      | outcome | classification | what it means | decided by |
      | PRICE_SHOWN | success | Show the symbol, price, currency, observation time and source. | quote.disposition is "EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED" |
      | NO_QUOTE | failure | No complete quote is available for this symbol. | quote.disposition is "NATIVE_MARKET_PRICE_TESTIMONY_REJECTED" |
      | UNAVAILABLE | failure | The price provider is unavailable. | quote.disposition is "EQUITY_MARKET_PRICE_PROVIDER_UNAVAILABLE" |
    And it calls its providers
      | step | provider | kind | takes | spec | what it is asked for |
      | quote | resolve-equity-market-price-evidence | capability | symbol, region | resolve-equity-market-price-evidence | Resolve a price observation for this symbol and region. |

  @scenario:read-price @providers:resolve-equity-market-price-evidence
  Scenario: Read a stock price
    Given I entered a US stock symbol
    When I press Get price
    Then I see the symbol, price, currency, observation time and source

  @scenario:missing-price @providers:resolve-equity-market-price-evidence
  Scenario: Check a symbol with no complete quote
    Given the market data is incomplete for my symbol
    When I press Get price
    Then I see that no complete quote is available

  @scenario:provider-unavailable @providers:resolve-equity-market-price-evidence
  Scenario: Retry when the provider is unavailable
    Given the provider cannot return a price
    When I press Get price
    Then I see that the provider is unavailable and can try again
`;
const given = { symbol: 'MSFT', region: 'US' };
const evidence = {
  contractId: 'equity-market-price-evidence.v1', disposition: 'EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED',
  payload: { ...given, observedPrice: 463.86, currency: 'USD', observedMarketTime: 1798132395,
    exchange: 'NMS', marketState: 'REGULAR', sourceAttribution: 'Nasdaq Real Time Price' },
};
const stock = assembled(priceFeature, { port: pricePort, given, answers: { quote: priceAnswer(given, evidence) } });
function lookup() {
  const { D, s } = reopen(stock);
  const ready = apply(D, s, 'build:run');
  const type = (x, value) => buildType(D, x, 'input:build-symbol', value);
  const submit = x => apply(D, x, 'build:submit-page');
  return { D, ready, type, submit };
}

test('ask-price: Run opens an empty form. Only a valid submission supplies the frame input', async () => {
  const { D, ready, type, submit } = lookup();
  const html = shellHtml(D, ready);
  assert.match(html, /Stock symbol/);
  assert.match(html, /Get price/);
  assert.doesNotMatch(html, /class="sr-preview"|Nasdaq Real Time Price/);
  assert.equal(ready.build.preview.page.given, null);
  assert.equal(buildData(D, ready).ran, false);
  assert.throws(() => pageAdmission(ready.build.preview.page, { provider: pricePort.id, request: given }));
  for (const invalid of ['', '   ', 'A B', 'a'.repeat(25), '<script>']) {
    const bad = submit(type(ready, invalid));
    assert.ok(bad.build.preview.invalid);
    assert.equal(bad.build.preview.page.given, null);
  }
  const x = submit(type(ready, '  msft '));
  assert.deepEqual(x.build.preview.page.given, given);
  assert.equal(submit(x).build.preview.page, x.build.preview.page);
  assert.deepEqual(buildKeptFiles(D, x), buildKeptFiles(D, ready));
});

test('show-price: the actual SEJ request admits one matching observation and the call stays active until its answer', async () => {
  const { D, ready, type, submit } = lookup();
  let x = submit(type(ready, 'msft'));
  const { page } = x.build.preview;
  const phases = [];
  const observe = async event => {
    phases.push(event.phase);
    for (const trace of previewFrames(D, x, event)) {
      x = { ...x, build: { ...x.build, preview: { ...x.build.preview, trace } } };
    }
  };
  let answer;
  const result = await openBuildPage(page, documentOf(), observe, async call => {
    assert.equal(x.build.preview.trace.phase, 'call');
    assert.equal(x.build.preview.trace.t, 'kernel:node-page');
    const active = shellHtml(D, x);
    assert.match(active, /aria-current="step"/);
    assert.match(active, /Calling resolve-equity-market-price-evidence/);
    assert.doesNotMatch(active, /<g class="[^"]*is-lit[^"]*"[^>]*data-t="build:part:variant:/);
    assert.deepEqual(call.request, given);
    for (const changed of [{ ...call, provider: 'other' }, { ...call, request: { ...given, symbol: 'QQQ' } },
      { ...call, request: { ...given, other: true } }]) assert.throws(() => pageAdmission(page, changed));
    const wrong = structuredClone(page);
    wrong.bindings[0].port.request.additionalProperties = true;
    assert.throws(() => pageAdmission(wrong, call));
    assert.deepEqual(pageAdmission(page, call), { object: 'capability', operation: 'observe', subject: pricePort.id,
      namespace: 'sidefx:capabilities', input: { contractId: 'live-equity-price-request.v1', payload: given } });
    assert.throws(() => pageAdmission(page, call));
    answer = priceAnswer(given, { ...evidence, payload: { ...evidence.payload, extra: 'omitted' } });
    assert.deepEqual(answer, evidence);
    return answer;
  });
  assert.deepEqual(phases, ['input', 'call', 'answer']);
  assert.equal(result.outcome, 'PRICE_SHOWN');
  const done = { ...x, build: { ...x.build, preview: { page, result: { ...result, answer }, front: true, runId: 'cc12ef4a' } } };
  const html = shellHtml(D, done);
  assert.match(html, /MSFT · NMS · REGULAR/);
  assert.match(html, /463[.,]86 .*USD/);
  assert.match(html, /Nasdaq Real Time Price/);
  assert.match(html, /explorer\?run=cc12ef4a/);
  const edited = type(done, 'qqq');
  assert.doesNotMatch(shellHtml(D, edited), /Nasdaq Real Time Price|cc12ef4a/);
  const next = submit(edited);
  assert.equal(next.build.preview.page.given.symbol, 'QQQ');
  assert.notEqual(next.build.preview.page, page);
});

test('missing-price: wrong, missing and refused answers never become a price', async () => {
  const { D, ready, type, submit } = lookup();
  for (const changed of [{ observedPrice: null }, { currency: '' }, { symbol: 'QQQ' }, { observedMarketTime: 0 }, { region: 'CA' }])
    assert.throws(() => priceAnswer(given, { ...evidence, payload: { ...evidence.payload, ...changed } }));
  for (const wrong of [null, {}, { ...evidence, contractId: 'other' }, { ...evidence, disposition: 'UNKNOWN' }])
    assert.throws(() => priceAnswer(given, wrong));
  for (const [disposition, expected] of [['NATIVE_MARKET_PRICE_TESTIMONY_REJECTED', 'NO_QUOTE'], ['EQUITY_MARKET_PRICE_PROVIDER_UNAVAILABLE', 'UNAVAILABLE']]) {
    const x = submit(type(ready, 'msft')), page = x.build.preview.page;
    const answer = priceAnswer(given, { ...evidence, disposition });
    assert.equal(answer.payload, undefined);
    const result = await openBuildPage(page, documentOf(), undefined, async () => answer);
    assert.equal(result.outcome, expected);
    const done = { ...x, build: { ...x.build, preview: { page, result: { ...result, answer }, front: true } } };
    const html = shellHtml(D, done);
    assert.match(html, /role="alert"/);
    assert.doesNotMatch(html, /Nasdaq Real Time Price/);
    assert.ok(submit(type(done, 'msft')).build.preview.pending);
  }
});
