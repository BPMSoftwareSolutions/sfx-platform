// @ts-check
import { scenarioReads } from './inspect.js';
// A circuit's declaration, for a board that holds its steps but not what each does: one opened from a run, or a published circuit read
// without its scenario. Nothing reads it to draw the board: it is read when a fixture is asked for, and used only where it declares the same
// steps in the same order. Each read is said to note as it answers, for the board to show:
//   { read: 'catalogue' | 'estate', said: 'same' | 'other' | 'none' | 'unowned' | 'failed', id, n, code?, ms }
// @returns the board's context, or null where none matches
/** @type {Promise<any> | undefined} */
let declaredNow;
/** @param {(path: string) => Promise<any>} read @param {AbortSignal} signal @param {any} c the circuit the board draws @param {{ capabilityId: string, namespaceId?: string | null, scenarioId?: string | null }} at @param {(said: any) => void} [note] @returns {Promise<any>} */
export async function declarationOf(read, signal, c, {capabilityId, namespaceId, scenarioId}, note = () => {}) {
  const same = (/** @type {any} */ doc) => doc?.operations.length === c.operations.length && doc.operations.every((/** @type {any} */ op, /** @type {number} */ i) => op.name === c.operations[i].name);
  const said = (/** @type {string} */ where, /** @type {number} */ began, /** @type {string} */ what, more = {}) => note({read:where, said:what, id:capabilityId, n:c.operations.length, ms:Date.now()-began, ...more});
  const failure = (/** @type {any} */ error) => ({code:error?.code ?? (error?.status ? 'HTTP_'+error.status : String(error?.message ?? 'UNREADABLE'))});
  // The API catalogue's commands, read once for the page.
  let began = Date.now();
  const { ACTIVE, activeRead } = await import('../../api-catalogue/js/publication.js');
  declaredNow ??= read(ACTIVE).then(answer=>activeRead(answer,new Date().toISOString())).catch((/** @type {any} */ error) => { declaredNow = undefined; throw error; });
  const active = await declaredNow.catch((/** @type {any} */ error) => { said('catalogue', began, 'failed', failure(error)); return null; });
  if (active?.originals.has(capabilityId)) {
    const { commandScene } = await import('../../console-documents.js');
    const declared = commandScene(active,{capabilityId,namespaceId,scenarioId}).inspect();
    said('catalogue', began, same(declared.doc) ? 'same' : 'other');
    return same(declared.doc) ? declared : null;
  }
  if (active) said('catalogue', began, 'none');
  // The estate's: its scenario read, made into the board Explorer draws of it, with that board's published fixtures and operations.
  began = Date.now();
  const q = new URLSearchParams({ ...(namespaceId ? { namespaceId } : {}), ...(scenarioId ? { scenarioId } : {}) });
  const deck = await read(`/workspace/circuits/${encodeURIComponent(capabilityId)}/scenario?${q}`).catch((/** @type {any} */ error) => {
    said('estate', began, error?.status === 404 ? 'none' : 'failed', failure(error));
    return null;
  });
  if (!deck) return null;
  let document;
  const { capabilityDocument } = await import('../../console-documents.js');
  try { ({ document } = capabilityDocument([deck])); } catch (error) { said('estate', began, 'failed', failure(error)); return null; }
  const pin = scenarioReads.get(document);
  if (!pin || deck.identity?.capabilityId !== capabilityId || (scenarioId && pin.version.id !== scenarioId)) { said('estate', began, 'unowned'); return null; }
  const { circuitOf } = await import('../../workbench/js/circuit-of.js');
  const { readExamples } = await import('./inspection.js');
  const declared = await readExamples({doc:{...circuitOf(document),id:document.scenario.id,given:document.given}},pin,signal);
  const holds = !!declared.source && same(declared.doc);
  said('estate', began, !declared.source ? 'failed' : holds ? 'same' : 'other', declared.source ? {} : {code:declared.notice ?? 'UNREAD'});
  return holds ? declared : null;
}

