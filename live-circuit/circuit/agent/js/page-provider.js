// Project code's consumer port for an estate lookup. A project can bind this
// port, never choose a route, credentials, an admission or a response projection.
import { canonical } from '../../sej/js/declaration.js';
import { validate } from '../../sej/js/schema.js';
import { admissionOf } from '../../workbench/js/runs.js';

const resolved = 'EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED';
const missing = 'NATIVE_MARKET_PRICE_TESTIMONY_REJECTED';
const unavailable = 'EQUITY_MARKET_PRICE_PROVIDER_UNAVAILABLE';
const text = { type: 'string', minLength: 1 };
const payload = {
  type: 'object', additionalProperties: false,
  required: ['symbol', 'region', 'observedPrice', 'currency', 'observedMarketTime', 'sourceAttribution'],
  properties: {
    symbol: text, region: { const: 'US' }, observedPrice: { type: 'number', minimum: 0 },
    currency: { type: 'string', pattern: '^[A-Z]{3}$' },
    observedMarketTime: { type: 'integer', minimum: 1, maximum: 8640000000000 },
    sourceAttribution: text, exchange: text, marketState: text,
  },
};
export const pricePort = {
  id: 'resolve-equity-market-price-evidence',
  request: {
    type: 'object', required: ['symbol', 'region'], additionalProperties: false,
    properties: {
      symbol: { type: 'string', minLength: 1, maxLength: 24, pattern: '^[A-Z0-9.^=-]{1,24}$' },
      region: { type: 'string', const: 'US' },
    },
  },
  answer: {
    type: 'object', additionalProperties: false, required: ['contractId', 'disposition'],
    properties: {
      contractId: { const: 'equity-market-price-evidence.v1' },
      disposition: { type: 'string', enum: [resolved, missing, unavailable] }, payload,
    },
  },
};

/** @param {any[]} bindings */
export function priceBinding(bindings) {
  const [b] = bindings;
  return bindings.length === 1 && b.provider === pricePort.id && b.kernel === 'node-page'
    && b.through === 'generic-capability-invocation' && !!b.port && canonical(b.port) === canonical(pricePort);
}

/** @param {string} value */
export function priceInput(value) {
  const given = { symbol: value.trim().toUpperCase(), region: 'US' };
  return validate(pricePort.request, given).length ? null : given;
}

// The one-use grant belongs to the submitted page object. Recreating a frame,
// switching tabs or receiving a duplicate message cannot submit it again.
const used = new WeakSet();
/** @param {any} page @param {any} call */
export function pageAdmission(page, call) {
  if (!page.lookup || !page.given || used.has(page) || !priceBinding(page.bindings)
    || call?.provider !== pricePort.id || validate(pricePort.request, call.request).length
    || canonical(call.request) !== canonical(page.given)) throw Error('Unexpected page request');
  used.add(page);
  return admissionOf(pricePort.id, 'sidefx:capabilities', 'live-equity-price-request.v1', page.given);
}

/** Only public fields of a matching observation can enter the sandbox.
 * @param {any} given @param {any} output */
export function priceAnswer(given, output) {
  const { contractId, disposition, payload: p } = output ?? {};
  const answer = { contractId, disposition };
  if (disposition === resolved) {
    if (p?.symbol !== given.symbol || p?.region !== given.region || !Number.isFinite(p?.observedPrice))
      throw Error('Unmatched price');
    Object.assign(answer, { payload: Object.fromEntries(Object.keys(payload.properties).filter(k => Object.hasOwn(p, k)).map(k => [k, p[k]])) });
  }
  if (validate(pricePort.answer, answer).length) throw Error('Unexpected price evidence');
  return answer;
}

/** @param {any} answer */
export const priceFailure = answer => answer.disposition === missing ? 'quoteMissing' : answer.disposition === unavailable ? 'quoteUnavailable' : null;
