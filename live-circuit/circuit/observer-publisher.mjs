// Ordered, bounded transport to the shared observer. Coalesce queued receipts
// without a timer; one HTTP acknowledgement covers a burst, never one round
// trip per testimony. Uncertain/partial writes fail closed and are not retried.
export function createObserverPublisher({
  endpoint = process.env.SFX_OBSERVER_ENDPOINT || 'http://127.0.0.1:8787/events',
  request = fetch, onError = () => {}, maximumBatchEvents = 128,
  maximumBatchBytes = 1024 * 1024, maximumRecordBytes = 16 * 1024 * 1024 - 2,
  maximumQueuedBytes = 64 * 1024 * 1024, maximumQueuedEvents = 20000
} = {}) {
  const queue = []; let queuedBytes = 0, pending, failure;
  const fail = error => {
    if (failure) return;
    failure = error; queue.length = 0; queuedBytes = 0; onError(error);
  };
  async function drain() {
    while (queue.length && !failure) {
      const batch = []; let bytes = 2;
      while (queue.length && batch.length < maximumBatchEvents) {
        const next = queue[0], added = next.bytes + (batch.length ? 1 : 0);
        if (batch.length && bytes + added > maximumBatchBytes) break;
        batch.push(queue.shift()); bytes += added; queuedBytes -= next.bytes;
      }
      const response = await request(endpoint, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: '[' + batch.map(item => item.text).join(',') + ']',
        signal: AbortSignal.timeout(10000)
      });
      // Consume the acknowledgement before reusing the connection and verify
      // every receipt was admitted. Do not re-post an uncertain batch.
      const receipt = await response.json();
      if (!response.ok || receipt.accepted !== batch.length)
        throw new Error('OBSERVATION_BATCH_NOT_ACKNOWLEDGED: HTTP_' + response.status);
    }
  }
  function schedule() {
    if (pending || failure) return;
    pending = Promise.resolve().then(drain).catch(fail).finally(() => {
      pending = null;
      if (queue.length && !failure) schedule();
    });
  }
  return {
    publish(event) {
      if (failure) return false;
      try {
        const text = JSON.stringify(event), bytes = Buffer.byteLength(text);
        if (bytes > maximumRecordBytes) throw new Error('OBSERVATION_RECORD_TOO_LARGE');
        if (queuedBytes + bytes > maximumQueuedBytes || queue.length >= maximumQueuedEvents)
          throw new Error('OBSERVATION_QUEUE_FULL');
        queue.push({ text, bytes }); queuedBytes += bytes; schedule(); return true;
      } catch (error) { fail(error); return false; }
    },
    async flush() { while (pending) await pending; if (failure) throw failure; }
  };
}
