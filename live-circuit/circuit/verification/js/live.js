// @ts-check
// Read the same subject as Explorer. Never swap a pinned revision, child or file for a current namesake.
import { capabilityDocument, commandScene } from '../../console-documents.js';
import { fileCircuit, readRecordedCircuit } from '../../console-sources.js';
import { fixtureContext } from '../../console-view.js';
import { ACTIVE, verifiedActiveRead } from '../../api-catalogue/js/publication.js';
import { inspectionOf, readExamples } from '../../sej/js/inspection.js';
import { inspectionDigest, verificationOf } from '../../sej/js/verify-circuit.js';
import { initial } from './view.js';

/** @param {URLSearchParams} query @param {any} io */
export async function readInspection(query, io) {
  const capabilityId = query.get('capability'), namespaceId = query.get('namespace'), scenarioId = query.get('scenario');
  const selection = { capabilityId, namespaceId, scenarioId, runId: query.get('run'), child: query.get('child') };
  const doc = query.get('doc'), signal = io.signal;
  if (doc) return (await fileCircuit(doc, selection, io.text)).inspect();
  if (!capabilityId || (selection.child && !selection.runId)) throw Error('CIRCUIT_SELECTION_MISMATCH');
  if (selection.runId) {
    const recorded = (await readRecordedCircuit(io.read, selection)).inspect();
    // A recorded topology alone cannot identify the executable revision.
    if (!query.has('digest')) throw Error('CIRCUIT_REVISION_UNVERIFIED');
    return recorded.declare ? await recorded.declare(io.read, signal) : recorded;
  }
  const command = async () => {
    const active = await verifiedActiveRead(await io.read(ACTIVE), new Date().toISOString());
    return commandScene(active, selection).inspect();
  };
  if (query.get('source') === 'catalogue') return command();
  const params = new URLSearchParams();
  if (namespaceId) params.set('namespaceId', namespaceId);
  if (scenarioId) params.set('scenarioId', scenarioId);
  const path = '/workspace/circuits/' + encodeURIComponent(capabilityId);
  let deck;
  try { deck = await io.read(path + '/scenario' + (params.size ? '?' + params : '')); }
  catch (error) {
    // As in Explorer, only two confirmed misses allow a catalogue lookup.
    const e = /** @type {any} */ (error);
    if (e.status !== 404 || !['CELL_EXECUTION_FAILED', 'CAPABILITY_NOT_FOUND'].includes(e.message)) throw e;
    params.delete('scenarioId');
    try { await io.read(path + '/details' + (params.size ? '?' + params : '')); }
    catch (failure) {
      if (/** @type {any} */ (failure).status === 404 && /** @type {Error} */ (failure).message === 'CAPABILITY_NOT_FOUND') return command();
      throw failure;
    }
    throw e;
  }
  if (deck?.capabilityId !== capabilityId || (scenarioId && scenarioId !== deck.scenarioId) ||
      (namespaceId && namespaceId !== deck.namespaceId)) throw Error('CIRCUIT_SELECTION_MISMATCH');
  const context = fixtureContext(capabilityDocument([deck]).document);
  if (!context.pin) throw Error('CIRCUIT_REVISION_UNVERIFIED');
  return readExamples(context, context.pin, signal);
}

/** Adapt the engine's own reading to the two views. No scene, agent turn, retained result or method run is supplied.
 * @param {any} data @param {any} context @param {string} view @param {string | null} expected */
export function inspectedPage(data, context, view, expected) {
  if (!context) throw Error('CIRCUIT_REVISION_UNVERIFIED');
  const reading = inspectionOf({ ...context, D: data.cm });
  const v = verificationOf(reading);
  if (!v) throw Error(context.notice || 'CIRCUIT_SOURCE_UNREAD');
  const digest = inspectionDigest(reading);
  if (expected !== null && expected !== digest) throw Error('CIRCUIT_REVISION_MISMATCH');
  const cap = { ...v.cap, title: v.cap.id, glyph: data.glyphs.capability,
    states: v.cap.states.map(st => ({ ...st, label: digest.slice(0, 19) })) };
  const D = { ...data, ...v.V.D, inspected: { context, digest }, capabilities: [cap],
    cm: { ...data.cm, kernels: reading.kernels } };
  const state = initial(D, null, { view, cap: cap.id, derived: view === data.surface.views[1].id ? [cap.id] : [] });
  return { D, state };
}
