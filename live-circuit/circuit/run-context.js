// The run the console holds: its evidence model (run-evidence.mjs evidenceModel), built again when its records,
// its run read or its output read change, and the Captured evidence panel of the component selected. The Runs
// level, the run strip and the run lists are the console's pages (run-surfaces.js).
import { el } from './dom.js';
import { evidenceModel, componentEvidence, milliseconds, traceCsv } from './run-evidence.mjs';
import { download } from './run-surfaces.js';

const $ = id => document.getElementById(id);
const p = (text, cls = 'note') => el('p', { text, class: cls });
const heading = text => el('h3', { text });
const button = (text, run) => { const b = el('button', { type: 'button', class: 'button secondary small', text }); b.addEventListener('click', run); return b; };
const missing = text => el('div', { class: 'not-captured' }, [el('strong', { text: 'Not captured' }), p(text)]);
const detail = (label, content) => el('details', {}, [el('summary', { text: label }), content]);
const json = value => el('pre', { text: JSON.stringify(value, null, 2) });

export function createRunContext(hooks) {
  let current = null, model = null, key = '', selectedKey = '';
  function evidence(nodeId) {
    const root = $('component-evidence'); root.replaceChildren();
    const data = componentEvidence(current?.deck, current?.run, model, nodeId);
    if (!data) { root.append(p('Select a circuit component to inspect its captured evidence.')); return; }
    root.append(el('h2', { text: data.node.label }), p(data.node.id), p(data.basis, 'warning'));
    if (data.ambiguous) root.append(missing('Overlapping operations contain some of these receipts. Their owner is not verified.'));
    root.append(heading(data.node.kind === 'provider' ? 'Request and response' : 'In and out'), missing('Values and provider bodies are not captured in this evidence lane.'),
      heading('Time'), ...data.intervals.map(i => p(`${i.label}: ${milliseconds(i.to - i.from)} · ${i.fact.outcomeVariant ?? i.fact.disposition ?? 'observed'}`)), heading('Called'));
    for (const call of data.calls) root.append(button(`${call.label} · ${milliseconds(call.exchangeDuration)} exchange`, () => hooks.select(call.nodeId)));
    if (!data.calls.length) root.append(p('No provider call matched this selection.'));
    root.append(heading('Trace'), p(`${data.receipts.length} receipts in the selected operation intervals. ${data.own.length} receipts directly address this component.`));
    const table = el('table', {}, [el('thead', {}, [el('tr', {}, ['Receipt', 'Cell / edge', 'Duration', 'Outcome', 'Owners'].map(t => el('th', { text: t })))]),
      el('tbody', {}, data.receipts.map(r => el('tr', { 'data-receipt-id': r.record.observationKey }, [r.record.observationKey, r.record.payload.semanticAddress ?? r.record.payload.cellId ?? r.record.payload.edgeId,
        milliseconds(r.to - r.from), r.record.payload.outcomeVariant ?? r.record.payload.disposition, r.candidates.length].map(v => el('td', { text: v ?? 'Not captured' })))))]);
    root.append(detail('Open trace', el('div', { class: 'trace-table' }, [table])), button('Download trace CSV', () => download('trace.csv', traceCsv(data.receipts), 'text/csv;charset=utf-8')),
      detail('Own testimony', json(data.own)));
  }
  return {
    model: () => model,
    snapshot: () => current,
    update(snapshot) {
      current = snapshot;
      const next = `${snapshot.childRoot ?? ''}:${snapshot.deck?.snapshotDigest}:${snapshot.deck?.scenarioId}:${snapshot.run?.id}:${snapshot.run?.events.length}:${snapshot.run?.ambiguous}:${snapshot.api?.state}:${snapshot.api?.admittedAt}:${snapshot.api?.completedAt}:${snapshot.api?.persistence ?? snapshot.api?.evidencePersistence}:${snapshot.output !== undefined}:${snapshot.outputError ?? ''}`;
      if (next !== key) { key = next; model = evidenceModel(snapshot.deck, snapshot.run, snapshot.api); selectedKey = ''; }
      if (selectedKey !== `${key}:${snapshot.selected}`) { selectedKey = `${key}:${snapshot.selected}`; evidence(snapshot.selected); }
    }
  };
}
