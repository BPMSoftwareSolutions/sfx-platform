// @ts-check
// A circuit opened from Explorer is a declaration, independent of the
// estate's current run. Only the shared fixture engine reads saved evidence.
import { capabilityDocument } from '../../console-documents.js';
import { fixtureContext, maintenanceLink } from '../../console-view.js';
import { mountFixtures } from '../../sej/js/inspect.js';
import { fixtureBoardsOf, revisionOf } from '../../sej/js/fixture-records.js';
import { layoutCircuit } from './layout.js';
import { drawCircuit } from './draw.js';

/** @param {string} path @param {URLSearchParams} q */
export function directCircuit(path, q) {
  const capability = q.get('open');
  if (path !== '/circuit/maintenance' || !capability || q.has('run')) return null;
  return { capability, namespace: q.get('namespace'), scenario: q.get('scenario') };
}

/** @param {any} deck @param {ReturnType<typeof directCircuit>} [selection] */
export function publishedBoard(deck, selection = null) {
  if (selection && (selection.capability !== deck.capabilityId ||
      (selection.namespace && selection.namespace !== deck.namespaceId) ||
      (selection.scenario && selection.scenario !== deck.scenarioId))) throw Error();
  const board = fixtureContext(capabilityDocument([deck]).document);
  if (!board.pin || board.pin.version.id !== deck.scenarioId) throw Error();
  return board;
}

/** A trace can only visit a scenario whose revision was checked on restore.
 * @param {any} root @param {any[]} siblings @param {string} capability @param {string} scenario */
export function traceBoard(root, siblings, capability, scenario) {
  const matches = (/** @type {any} */ b) => b.pin.identity.capabilityId === capability && b.pin.version.id === scenario;
  const found = siblings.filter(matches);
  if (found.length > 1) return null;
  if (!matches(root)) return found[0] ?? null;
  return !found.length || revisionOf(found[0]) === revisionOf(root) ? root : null;
}

/** Draw exactly the operations of one scenario, without any observed lights.
 * @param {any} board @param {any} D */
export function fixtureDrawing(board, D) {
  const c = board.doc;
  const layout = layoutCircuit(c, [], D.look.layout, { edit: false, kernels: D.kernels });
  return drawCircuit(layout, { c, D, cap: c.id, mini: true, inspect: false, observed: D.surface.panels.fixtures.ready });
}

/** The canvas and the lens stay mounted across workbench redraws. Only one
 * published board is visible at a time, including while nested calls run.
 * @param {HTMLElement} app @param {any} D @param {()=>void} frame @param {(id:string|null)=>void} select */
export function fixturePanel(app, D, frame, select) {
  const words = D.surface.panels.fixtures;
  /** @type {{host:HTMLElement, deck:any, controller:AbortController}|null} */
  let current = null;
  /** @param {any} deck @param {string|null} fixtureId @param {ReturnType<typeof directCircuit>} selection */
  return (deck, fixtureId, selection) => {
    const host = /** @type {HTMLElement|null} */ (app.querySelector('.wb-fixture-tools'));
    if (current && host === current.host && current.deck === deck) return;
    current?.controller.abort();
    current = null;
    const canvas = app.querySelector('.canvas');
    if (!host || !canvas) return;
    const controller = new AbortController();
    current = { host, deck, controller };
    canvas.replaceChildren();
    host.replaceChildren();
    try {
      const root = publishedBoard(deck, selection);
      const drawings = new Map();
      /** @type {SVGElement|null} */
      let visible = null;
      /** @param {any} context */
      function show(context) {
        if (!context || controller.signal.aborted) return null;
        if (!drawings.has(context)) {
          canvas?.insertAdjacentHTML('beforeend', fixtureDrawing(context, D));
          drawings.set(context, canvas?.lastElementChild);
        }
        const svg = drawings.get(context);
        if (visible !== svg) {
          visible?.setAttribute('hidden', '');
          svg.removeAttribute('hidden');
          visible = svg;
          frame();
        }
        return svg;
      }
      const tools = document.createElement('div'), controls = document.createElement('div');
      tools.className = 'cm-fixtures';
      const scenarios = deck.scenarios.filter((/** @type {any} */ s) => s.owned);
      if (scenarios.length > 1) {
        const picker = document.createElement('select');
        picker.setAttribute('aria-label', words.scenario);
        for (const s of scenarios) picker.add(new Option(s.id, s.id));
        picker.value = deck.scenarioId;
        picker.onchange = () => location.assign(maintenanceLink({ id: deck.capabilityId, namespace: deck.namespaceId, scenario: { id: picker.value } }));
        tools.append(picker);
      }
      const note = document.createElement('div');
      note.setAttribute('role', 'status');
      tools.append(controls);
      host.append(tools, note);
      const fixtureTrace = {
        host, reset: () => show(root),
        /** @param {string} cap @param {string} scenario @param {any} fixture */
        show: (cap, scenario, fixture) => show(traceBoard(root, fixtureBoardsOf(fixture.circuit), cap, scenario)),
      };
      const context = { ...root, fixtureId, fixtureTrace,
        /** @param {any} draft */
        onFixture(draft) {
          const missing = context.fixtureId && !draft && !controls.querySelector('option:checked');
          note.textContent = missing ? words.unavailable : '';
          if (!missing) select(context.fixtureId = draft?.recordId ?? null);
        },
      };
      void mountFixtures(controls, { id: deck.scenarioId, resolve: () => context }, show(root), controller.signal);
    } catch {
      host.textContent = words.missing;
    }
  };
}
