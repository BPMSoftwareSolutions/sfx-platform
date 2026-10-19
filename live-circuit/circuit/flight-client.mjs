import { validateReceipt } from './flight-model.mjs';
export function createFlightClient({ principalId, storage = sessionStorage, request = fetch, expired = () => {} }) {
  const pendingKey = 'sidefx.flight.pending:' + principalId;
  let pending;
  try { pending = JSON.parse(storage.getItem(pendingKey) ?? 'null'); } catch { pending = null; }
  let sending = false;
  async function read(operation, query = {}, signal) {
    const response = await request('/api/circuit/v1/flights/' + operation + '?' + new URLSearchParams(Object.entries(query).filter(([,v]) => v != null && v !== '')),
      { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal });
    return decode(response, operation);
  }
  async function decode(response, operation) {
    const body = await response.json().catch(() => ({}));
    if ([401, 403].includes(response.status)) expired();
    if (!response.ok) { const error = new Error(body.detail ?? body.error ?? `Flight service unavailable (${response.status})`); error.status = response.status; throw error; }
    if (body.contractId !== 'flight-service.v1' || body.principalId !== principalId || body.operation !== operation) throw new Error('Flight service returned an invalid authorization or contract.');
    return body.data;
  }
  const clear = () => { pending = null; storage.removeItem(pendingKey); };
  function committed(receipt) {
    validateReceipt(receipt, pending.operation, pending.key, pending.reviewed);
    clear(); return receipt;
  }
  return { read, pending: () => pending,
    async write(operation, body, reviewed) {
      if (pending || sending) throw new Error('Resolve the pending write before submitting another change.');
      pending = { operation, key: crypto.randomUUID(), reviewed, body };
      // Persist before dispatch. If storage is unavailable, do not dispatch a write
      // that cannot be reconciled after navigation or a dropped response.
      try { storage.setItem(pendingKey, JSON.stringify(pending)); } catch (error) { pending = null; throw error; }
      sending = true;
      try {
        const response = await request('/api/circuit/v1/flights/' + operation, { method: 'POST', credentials: 'same-origin', redirect: 'error',
          headers: { 'content-type': 'application/json', 'idempotency-key': pending.key }, body: JSON.stringify(body) });
        if ([400, 401, 403, 409, 422].includes(response.status)) { clear(); return await decode(response, operation); }
        return committed(await decode(response, operation));
      } finally { sending = false; }
    },
    async reconcile() {
      if (!pending || sending) throw new Error('No completed request is awaiting reconciliation.');
      const result = await read('write.status', { operationId: pending.operation, idempotencyKey: pending.key });
      if (result.status === 'committed') return committed(result.receipt);
      if (result.status === 'refused') { clear(); throw new Error('The owner confirms that the write was refused. Review the current revision.'); }
      throw new Error('Write outcome remains unknown. The request has not been resubmitted.');
    }
  };
}
