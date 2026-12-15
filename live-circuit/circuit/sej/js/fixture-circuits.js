// @ts-check
// Each bundle belongs to one published selection. Its identities are the
// same objects carried by scenarioReads into readExamples. No cross-model
// lookup by name, and no retained input, answer or verdict in this read.
const declarations = new WeakMap();
/** @param {any} identity */
export const declarationsOf = identity => declarations.get(identity);

/** Explorer has already drawn the circuit. Associate a batch only with
 * the exact revision on screen. estateExamples checks each operation next.
 * @param {any} pin @param {any} deck */
export function matchDrawing(pin, deck) {
  const { identity, version } = pin, current = deck?.identity;
  if (!current || current.namespaceId !== identity.namespaceId || current.capabilityId !== identity.capabilityId ||
      current.estateModelId !== String(identity.estateModelId) || current.definitionDigest !== identity.definitionDigest ||
      current.capabilityVersionPk !== String(identity.capabilityVersionPk) || deck.scenarioId !== version.id ||
      !deck.scenarios.some((/** @type {any} */ s) => s.owned && s.id === version.id &&
        String(s.versionPk) === String(version.versionPk) && s.definitionDigest === version.definitionDigest)) return;
  declarations.set(identity, declarations.get(current));
}

const namespace = 'sidefx:capabilities';
/** @param {any[]} addresses */
export function selectionPath(addresses) {
  if (!addresses.length || addresses.length > 24 || !addresses.every(a =>
    a.namespace === namespace && typeof a.capability === 'string' && /^[a-z0-9][a-z0-9.:_-]{0,199}$/.test(a.capability) &&
    typeof a.scenario === 'string' && /^[a-zA-Z0-9.:_-]{1,400}$/.test(a.scenario))) return null;
  const query = new URLSearchParams({ selections: JSON.stringify(addresses.map(a => [a.capability, a.scenario])) });
  return query.toString().length <= 3600 ? '/workspace/fixture-circuits?' + query : null;
}

/** @param {any[]} addresses @param {any} data */
export function projectedDecks(addresses, data) {
  if (data?.contractId !== 'fixture-circuits.v1' || !/^[a-f0-9]{64}$/.test(data.stamp) || data.model == null ||
      !Array.isArray(data.boards) || data.boards.length !== addresses.length || !Array.isArray(data.capabilities)) throw Error();
  const caps = new Map();
  for (const { operations, fixtures } of data.capabilities) {
    const id = operations?.capabilityId;
    if (!id || caps.has(id) || operations.contractId !== 'capability-operations.v1' || fixtures?.contractId !== 'capability-fixtures.v1' ||
        fixtures.capabilityId !== id || operations.model !== data.model || fixtures.model !== data.model ||
        !Array.isArray(fixtures.fixtures) || !Array.isArray(operations.scenarios)) throw Error();
    caps.set(id, [fixtures, operations]);
  }
  return addresses.map(({ capability, namespace: ns, scenario }, i) => {
    const deck = data.boards[i], pair = caps.get(capability);
    if (!pair || ns !== namespace || deck?.capabilityId !== capability || deck.namespaceId !== ns || deck.scenarioId !== scenario ||
        !deck.snapshotDigest || deck.observationMap?.snapshotDigest !== deck.snapshotDigest) throw Error();
    const version = deck.scenarios.find((/** @type {any} */ s) => s.owned && s.id === scenario);
    const ops = pair[1], selected = ops.scenarios.find((/** @type {any} */ s) => s.id === scenario);
    if (!version?.definitionDigest || version.definitionDigest !== selected?.digest ||
        String(version.versionPk) !== String(selected.versionPk) || !ops.digest || ops.versionPk == null) throw Error();
    const rootScenarioId = deck.scenarios.find((/** @type {any} */ s) => s.owned && s.isRoot)?.id;
    const identity = { namespaceId: ns, capabilityId: capability, estateModelId: String(data.model),
      definitionDigest: ops.digest, capabilityVersionPk: String(ops.versionPk), rootScenarioId };
    declarations.set(identity, pair);
    return { ...deck, identity, rootScenarioId };
  });
}

/** Share in-flight reads for the same selection. An older catalogue,
 * oversized selection or unavailable bundle still has the individual reads.
 * @param {(path:string)=>Promise<any>} read */
export function fixtureCircuits(read) {
  /** @type {Map<string,Promise<any[] | null>>} */ const requests = new Map();
  return (/** @type {any[]} */ addresses) => {
    const path = selectionPath(addresses);
    if (!path) return null;
    if (!requests.has(path)) requests.set(path, read(path).then(data => projectedDecks(addresses, data))
      .catch(() => { requests.delete(path); return null; }));
    return requests.get(path);
  };
}
