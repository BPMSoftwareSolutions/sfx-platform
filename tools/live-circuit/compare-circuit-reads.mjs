// Compare two authorized answers without retaining their contents or printing credentials.
import { sessionStore } from '../../clients/api/session-store.mjs';
import { isDeepStrictEqual } from 'node:util';

const [namespaceId, capability, scenarioId] = process.argv.slice(2);
if (!namespaceId || !capability) throw Error('Supply namespace, capability and optionally scenario');
const store = sessionStore(), { endpoint } = store.selected(), token = store.read(endpoint)?.token;
if (!token) throw Error('No saved sfx login session');
function differences(a, b, path, out) {
  if (isDeepStrictEqual(a, b)) return;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) {
    out.add(path);
    return;
  }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
    differences(a[k], b[k], Array.isArray(a) ? path + '[]' : path + '.' + k, out);
}
const report = { capability, namespaceId, at: new Date().toISOString() };
for (const [kind, keys] of Object.entries({
  scenario: ['snapshotDigest', 'presentationDigest'],
  details: ['capabilityVersionPk', 'estateModelPk', 'readingDefinitionSha256'],
})) {
  const q = new URLSearchParams({ namespaceId, refresh: '1' });
  if (kind === 'scenario' && scenarioId) q.set('scenarioId', scenarioId);
  const read = async () => {
    const r = await fetch(endpoint + '/sfx/v1/circuits/' + encodeURIComponent(capability) + '/' + kind + '?' + q,
      { redirect: 'error', headers: { authorization: 'Bearer ' + token } });
    if (!r.ok) throw Error(kind + ' HTTP ' + r.status);
    return r.json();
  };
  const a = await read(), b = await read(), changed = new Set();
  differences(a, b, kind, changed);
  const sameIdentity = keys.every(k => a[k] != null && a[k] === b[k]);
  report[kind] = { sameIdentity, missing: keys.filter(k => a[k] == null || b[k] == null), changed: [...changed].sort() };
  if (!sameIdentity) process.exitCode = 1;
}
console.log(JSON.stringify(report, null, 2));
