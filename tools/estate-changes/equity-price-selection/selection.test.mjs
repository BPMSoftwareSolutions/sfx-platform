// resolve-equity-market-price-evidence answers with a price whenever one of its bindings resolved one: Project code's
// Stock Price page shows PRICE_SHOWN, never NO_QUOTE, while a binding holds a complete quote
// (tools/live-circuit/test-data/project-pages/stock-price/stock-price.feature).
//
// Each case runs a select step's configuration through the shared SEJ engine, the evaluator the kernels answer as, with
// the step's input as the kernel hands it over: the exchange's envelope, its result carrying the evidence before it in
// effectLineage. The evidence and answers are the ones staging's runs kept on 2026-12-24 (46ebb529, ff0e76bd, c5141825).
// 46ebb529 kept finance15's answer only by digest, with one required field absent; its case takes ff0e76bd's finance15
// record and drops one field.
//
// Both equity price capabilities served the same two select steps, so every case runs on each.
//
// The cases run on the revised configurations. SELECTION=served runs them on what staging served before the revision,
// where the cases a rejection used to decide fail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { RESOLVED, REJECTED, changeOf, priorOf, revisedOf, servedOf } from './selection.mjs';

const served = JSON.parse(await readFile(new URL('./served.json', import.meta.url), 'utf8'));
const allPorts = served.capabilities.flatMap((/** @type {any} */ c) => c.ports.map((/** @type {any} */ p) => ({ ...p, capabilityId: c.capabilityId })));
const configurations = (/** @type {string} */ id) => allPorts.filter((/** @type {any} */ p) => p.id === id).map((/** @type {any} */ p) => process.env.SELECTION === 'served' ? p.configuration : revisedOf(p.configuration));

const root = (/** @type {string} */ symbol) => ({ contractId: 'live-equity-price-request.v1', payload: { symbol, region: 'US' } });
const b64 = (/** @type {any} */ v) => Buffer.from(JSON.stringify(v), 'utf8').toString('base64');
/** The exchange's envelope as the step after it receives it. @param {any} body @param {any} prior */
const exchanged = (body, prior) => ({ executionTarget: 'http-exchange', disposition: 'terminated', result: { disposition: 'completed', responseBodyBytes: b64(body), effectLineage: [prior] } });
/** An exchange that did not complete. @param {any} prior */
const notExchanged = (prior) => ({ executionTarget: 'http-exchange', disposition: 'terminated', result: { disposition: 'rejected-endpoint', effectLineage: [prior] } });
/** The step's answer, the same from each capability's configuration. @param {string} id @param {any} input @param {string} symbol */
const decide = (id, input, symbol) => {
  const answers = configurations(id).map((c) => evaluate(c.expression, { input, root: root(symbol) }));
  assert.equal(answers.length, 2, id);
  assert.deepEqual(answers[1], answers[0], id);
  return answers[0];
};

const evidence = (/** @type {any} */ payload, /** @type {string} */ bindingId, /** @type {string} */ providerId, /** @type {string} */ nativeShape) =>
  ({ contractId: 'equity-market-price-evidence.v1', disposition: RESOLVED, payload, providerTestimony: { bindingId, providerId, nativeShape } });
const quote = (/** @type {string} */ symbol, /** @type {number} */ price, /** @type {number} */ time, /** @type {string} */ state) =>
  ({ symbol, region: 'US', currency: 'USD', observedPrice: price, observedMarketTime: time, marketState: state, exchange: 'NMS', sourceAttribution: 'Nasdaq Real Time Price' });
const finance166 = (/** @type {any} */ q) => evidence(q, 'rapidapi-davethebeast-yahoo-finance166-stock-price.v1-EDITED', 'rapidapi/davethebeast/yahoo-finance166', 'quoteSummary.result.0.price');
const realTime1 = (/** @type {any} */ q) => evidence(q, 'rapidapi-yahoo-finance-real-time1-market-quotes.v1', 'rapidapi/yahoo-finance-real-time1', 'quoteResponse.result.0');
const finance15 = (/** @type {any} */ q) => evidence(q, 'rapidapi-yahoo-finance15-stock-quotes.v1', 'rapidapi/yahoo-finance15', 'body.0');
/** A provider's native record for a quote, as the select step reads it. @param {any} q */
const record = (q) => ({ symbol: q.symbol, currency: q.currency, regularMarketPrice: q.observedPrice, regularMarketTime: q.observedMarketTime, marketState: q.marketState, exchange: q.exchange, quoteSourceName: q.sourceAttribution });
const lacking = (/** @type {any} */ r, /** @type {string} */ field) => ({ ...r, [field]: null });

// What the runs kept.
const aapl46e = quote('AAPL', 345.02, 1798133285, 'REGULAR'); // 46ebb529: finance166 and real-time1 both resolved this
const aaplFf0 = quote('AAPL', 345.67, 1798135201, 'POST'); // ff0e76bd: all three resolved this
const msftC51 = quote('MSFT', 466.63, 1798135201, 'POST'); // c5141825: all three resolved this
const unavailable = { contractId: 'equity-market-price-evidence.v1', disposition: 'EQUITY_MARKET_PRICE_PROVIDER_UNAVAILABLE', reasonCode: 'PROVIDER_EXCHANGE_NOT_COMPLETED', providerTestimony: { bindingId: null, providerId: null } };
const rejection = (/** @type {any} */ testimony, /** @type {number} */ n) => ({ contractId: 'equity-market-price-evidence.v1', disposition: REJECTED, reasonCode: 'REQUIRED_NATIVE_FIELDS_ABSENT', absentFieldCount: n, providerTestimony: testimony.providerTestimony });

const finance15Body = (/** @type {any} */ r) => ({ body: [r] });
const realTime1Body = (/** @type {any} */ r) => ({ quoteResponse: { result: [r] } });

test('46ebb529: finance15 answers AAPL without a required field after real-time1 resolved it at $345.02, so real-time1 decides', () => {
  assert.deepEqual(decide('select-finance15-price-route', exchanged(finance15Body(lacking(record(aaplFf0), 'quoteSourceName')), realTime1(aapl46e)), 'AAPL'), realTime1(aapl46e));
});

test('ff0e76bd and c5141825: finance15 resolves, so finance15 decides as it did', () => {
  assert.deepEqual(decide('select-finance15-price-route', exchanged(finance15Body(record(aaplFf0)), realTime1(aaplFf0)), 'AAPL'), finance15(aaplFf0));
  assert.deepEqual(decide('select-finance15-price-route', exchanged(finance15Body(record(msftC51)), realTime1(msftC51)), 'MSFT'), finance15(msftC51));
});

test('finance15 answers without a required field and nothing before it resolved: its rejection stands', () => {
  assert.deepEqual(decide('select-finance15-price-route', exchanged(finance15Body(lacking(record(aaplFf0), 'marketState')), unavailable), 'AAPL'), rejection(finance15(aaplFf0), 1));
});

test("finance15's exchange does not complete: the evidence before it stands, resolved or not", () => {
  assert.deepEqual(decide('select-finance15-price-route', notExchanged(realTime1(aapl46e)), 'AAPL'), realTime1(aapl46e));
  assert.deepEqual(decide('select-finance15-price-route', notExchanged(unavailable), 'AAPL'), unavailable);
});

test('real-time1 answers AAPL without a required field after finance166 resolved it, so finance166 decides', () => {
  assert.deepEqual(decide('select-equity-price-route', exchanged(realTime1Body(lacking(record(aapl46e), 'regularMarketTime')), finance166(aapl46e)), 'AAPL'), finance166(aapl46e));
});

test('ff0e76bd: real-time1 resolves, so real-time1 decides as it did', () => {
  assert.deepEqual(decide('select-equity-price-route', exchanged(realTime1Body(record(aaplFf0)), finance166(aaplFf0)), 'AAPL'), realTime1(aaplFf0));
});

test('real-time1 answers without a required field and finance166 had no price: its rejection stands', () => {
  assert.deepEqual(decide('select-equity-price-route', exchanged(realTime1Body(lacking(record(aapl46e), 'exchange')), unavailable), 'AAPL'), rejection(realTime1(aapl46e), 1));
});

test('across both steps: finance166 resolves, real-time1 and finance15 answer without a field, and finance166 decides', () => {
  const afterRealTime1 = decide('select-equity-price-route', exchanged(realTime1Body(lacking(record(aapl46e), 'currency')), finance166(aapl46e)), 'AAPL');
  const answer = decide('select-finance15-price-route', exchanged(finance15Body(lacking(record(aapl46e), 'quoteSourceName')), afterRealTime1), 'AAPL');
  assert.equal(answer.disposition, RESOLVED);
  assert.deepEqual(answer, finance166(aapl46e));
});

test('the revision changes only where a step answers its own rejection, and applies once', () => {
  for (const p of allPorts) {
    const revised = revisedOf(p.configuration);
    assert.notDeepEqual(revised, p.configuration, p.id);
    assert.deepEqual(servedOf(revised), p.configuration, p.id);
    assert.deepEqual(revisedOf(revised), revised, p.id);
    assert.deepEqual(priorOf(revised), priorOf(p.configuration), p.id);
  }
});

test('each change is the estate declared change that replaces one port configuration, in its capability namespace', () => {
  for (const p of allPorts) {
    const c = changeOf(p, revisedOf(p.configuration));
    assert.equal(c.changeKind, 'model-replace-port-configuration');
    assert.equal(c.payload.namespace, `sidefx:capability:${p.capabilityId}`);
    assert.equal(c.payload.port, p.id);
    assert.deepEqual(Object.keys(c.payload).sort(), ['configuration_json', 'contractId', 'namespace', 'port', 'preflight', 'route', 'verificationCapabilityId']);
  }
});
