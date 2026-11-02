import { workspaceUrl } from './workspace-url.mjs';

export async function readCircuitScene({ capabilityId, namespaceId, scenarioId }, signal) {
  const query = new URLSearchParams({ capabilityId });
  if (namespaceId) query.set('namespaceId', namespaceId);
  if (scenarioId) query.set('scenarioId', scenarioId);
  const response = await fetch(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', query), {
    signal, credentials: 'same-origin', cache: 'no-store', redirect: 'error'
  });
  const deck = await response.json();
  if (!response.ok) throw new Error(typeof deck?.error === 'string' ? deck.error : `Circuit read failed (${response.status})`);
  if (deck.capabilityId !== capabilityId || namespaceId && deck.namespaceId !== namespaceId ||
      scenarioId && deck.scenarioId !== scenarioId || !deck.slides?.length) throw new Error('Requested circuit scene is unavailable or has a different identity.');
  return deck;
}

// A single authorized Estate view owns these reads. Closing a card cancels
// that consumer; clearing the view cancels the underlying shared requests.
export function createEstateSceneCache(request = readCircuitScene, limit = 32) {
  const ready = new Map(), pending = new Map();
  let scope = new AbortController();
  return {
    async read(selection, signal, revision) {
      signal.throwIfAborted();
      const key = JSON.stringify([selection.namespaceId, selection.capabilityId, selection.scenarioId]);
      const cached = ready.get(key);
      ready.delete(key);
      if (cached && cached.revision === revision) {
        ready.set(key, cached);
        return cached.deck;
      }
      let entry = pending.get(key);
      if (!entry || entry.revision !== revision) {
        const owner = scope.signal;
        entry = { revision };
        pending.set(key, entry);
        entry.promise = request(selection, owner).then(deck => {
          owner.throwIfAborted();
          if (pending.get(key) === entry && deck.snapshotDigest) {
            ready.set(key, { revision, deck });
            if (ready.size > limit) ready.delete(ready.keys().next().value);
          }
          return deck;
        }).finally(() => { if (pending.get(key) === entry) pending.delete(key); });
      }
      const deck = await entry.promise;
      signal.throwIfAborted();
      return deck;
    },
    clear() {
      scope.abort();
      ready.clear(); pending.clear();
      scope = new AbortController();
    }
  };
}
