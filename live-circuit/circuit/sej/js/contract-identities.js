// @ts-check
/**
 * Each contract the experience contract names (docs/scenario-driven-architecture.md), resolved to the schema that holds it, by rule and only
 * by rule. The same in Node and the browser: the caller hands in the experience contract and the registered schemas, and nothing here reads a
 * file. An identity no rule resolves stays unresolved: nothing here maps an identity to a schema by hand or by a likeness of shape or name.
 *
 *   requestSchemaOf(feature) → the request schema a scene's input contract stands for
 *   contractIdentities(experience, schemas) → Map<id, identity>   schemas: the registered schemas, each { path, doc }
 *
 * The rules, in order; the first that matches decides, and one that matches more than one schema leaves the identity unresolved:
 *   input       a scene's input contract stands for the request its feature's input fields make (requestSchemaOf);
 *   contractId  a registered schema, or one of its $defs, whose properties.contractId.const is the identity;
 *   $id         an identity without a .vN suffix is the last segment of a registered schema's $id, less .json.
 */

/**
 * @typedef {{ id: string, rule: 'input', scenes: string[], schema: any }
 *   | { id: string, rule: 'contractId' | '$id', path: string, pointer: string, schema: any }
 *   | { id: string, rule: null, candidates: string[] }} Identity
 * A resolved identity's schema is the request schema (input) or the registered schema whole, and pointer is where in it the contract stands
 * ('#' or '#/$defs/<name>'). An unresolved identity's candidates are what matched it more than once: scenes, or path#pointer.
 */

/** The request a scene's input contract stands for: an object of exactly its feature's input fields, each held to its own schema. @param {any} feature */
export function requestSchemaOf(feature) {
  const fields = /** @type {any[]} */ (feature.input.fields);
  return { type: 'object', additionalProperties: false, required: fields.map((f) => f.name), properties: Object.fromEntries(fields.map((f) => [f.name, f.schema])) };
}

const pointerOf = (/** @type {string} */ name) => `#/$defs/${name.replace(/~/g, '~0').replace(/\//g, '~1')}`;
const same = (/** @type {any} */ a, /** @type {any} */ b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Every contract identity the experience names (each feature's input and outcome contract, each consumer's consumes and produces), in the
 * order it is first named, with the rule that resolves it.
 * @param {any} experience the experience contract @param {{ path: string, doc: any }[]} schemas the registered schemas
 * @returns {Map<string, Identity>}
 */
export function contractIdentities(experience, schemas) {
  /** @type {string[]} */ const ids = [];
  const name = (/** @type {string} */ id) => { if (!ids.includes(id)) ids.push(id); };
  for (const { feature } of experience.features) { name(feature.input.contract); name(feature.outcomeContract); }
  for (const c of experience.consumers) { c.consumes.forEach(name); c.produces.forEach(name); }
  /** @type {Map<string, Identity>} */ const out = new Map();
  for (const id of ids) {
    const inputs = experience.features.filter((/** @type {any} */ f) => f.feature.input.contract === id);
    if (inputs.length) {
      const scenes = inputs.map((/** @type {any} */ f) => f.scene), schema = requestSchemaOf(inputs[0].feature);
      out.set(id, inputs.every((/** @type {any} */ f) => same(requestSchemaOf(f.feature), schema)) ? { id, rule: 'input', scenes, schema } : { id, rule: null, candidates: scenes });
      continue;
    }
    /** @type {{ path: string, pointer: string, schema: any }[]} */ const byContract = [];
    for (const { path, doc } of schemas) {
      if (doc?.properties?.contractId?.const === id) byContract.push({ path, pointer: '#', schema: doc });
      for (const [n, d] of Object.entries(doc?.$defs ?? {})) if (/** @type {any} */ (d)?.properties?.contractId?.const === id) byContract.push({ path, pointer: pointerOf(n), schema: doc });
    }
    const byId = byContract.length || /\.v\d+$/.test(id) ? [] : schemas
      .filter(({ doc }) => typeof doc?.$id === 'string' && doc.$id.endsWith('.json') && doc.$id.slice(doc.$id.lastIndexOf('/') + 1, -'.json'.length) === id)
      .map(({ path, doc }) => ({ path, pointer: '#', schema: doc }));
    const [rule, found] = byContract.length ? /** @type {const} */ (['contractId', byContract]) : /** @type {const} */ (['$id', byId]);
    out.set(id, found.length === 1 ? { id, rule, ...found[0] } : { id, rule: null, candidates: found.map((x) => x.path + x.pointer) });
  }
  return out;
}
