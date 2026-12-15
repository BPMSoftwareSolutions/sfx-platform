// @ts-check
// A circuit opened from Explorer is a declaration, independent of the
// estate's current run. Only the shared fixture engine reads saved evidence.
import { capabilityDocument } from '../../console-documents.js';
import { V } from '../../console-data.js';
import { fixtureDisplay } from '../../sej/js/fixture-estate.js';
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

/** Both views share the mounted fixtures, drawing cache and replay cursor.
 * @param {HTMLElement} app @param {any} D @param {(reset:boolean)=>void} frame @param {(id:string|null)=>void} select */
export function fixturePanel(app, D, frame, select) {
  const words = D.surface.panels.fixtures;
  /** @type {{host:HTMLElement, deck:any, controller:AbortController, display:ReturnType<typeof fixtureDisplay>}|null} */
  let current = null;
  /** @param {any} deck @param {string|null} fixtureId @param {ReturnType<typeof directCircuit>} selection @param {boolean} estate */
  return (deck, fixtureId, selection, estate) => {
    const host = /** @type {HTMLElement|null} */ (app.querySelector('.wb-fixture-tools'));
    if (current && host === current.host && current.deck === deck) return current.display.setEstate(estate);
    current?.controller.abort();
    current = null;
    const canvas = app.querySelector('.canvas');
    if (!host || !canvas) return;
    const controller = new AbortController();
    canvas.replaceChildren();
    host.replaceChildren();
    try {
      const root = publishedBoard(deck, selection);
      const drawings = new Map();
      /** @param {any} context */
      function drawing(context) {
        if (!drawings.has(context)) {
          canvas?.insertAdjacentHTML('beforeend', fixtureDrawing(context, D));
          drawings.set(context, { svg: canvas?.lastElementChild, cap: context.pin.identity.capabilityId, scenario: context.pin.version.id });
        }
        return drawings.get(context);
      }
      const display = fixtureDisplay(canvas, drawing(root), { ...V.views.estate, body: D.look.estate.chip.body }, words, frame, estate);
      current = { host, deck, controller, display };
      const tools = document.createElement('div'), controls = document.createElement('div');
      tools.className = 'cm-fixtures';
      const scenarios = deck.scenarios.filter((/** @type {any} */ s) => s.owned);
      if (scenarios.length > 1) {
        const picker = document.createElement('select');
        picker.setAttribute('aria-label', words.scenario);
        for (const s of scenarios) picker.add(new Option(s.id, s.id));
        picker.value = deck.scenarioId;
        picker.onchange = () => {
          const to = new URL(maintenanceLink({ id: deck.capabilityId, namespace: deck.namespaceId, scenario: { id: picker.value } }), location.href);
          if (new URLSearchParams(location.search).get('look') === 'estate') to.searchParams.set('look', 'estate');
          location.assign(to);
        };
        tools.append(picker);
      }
      const note = document.createElement('div');
      note.setAttribute('role', 'status');
      tools.append(controls);
      host.append(tools, note);
      const fixtureTrace = {
        host, reset: display.reset, finish: display.finish,
        /** @param {string} cap @param {string} scenario @param {any} fixture @param {any} [position] */
        show(cap, scenario, fixture, position) {
          const target = cap ? traceBoard(root, fixtureBoardsOf(fixture.circuit), cap, scenario) : root;
          return target && !controller.signal.aborted ? display.show(drawing(target), position) : null;
        },
      };
      const context = { ...root, fixtureId, fixtureTrace,
        /** @param {any} draft */
        onFixture(draft) {
          const missing = context.fixtureId && !draft && !controls.querySelector('option:checked');
          note.textContent = missing ? words.unavailable : '';
          if (!missing) select(context.fixtureId = draft?.recordId ?? null);
        },
      };
      void mountFixtures(controls, { id: deck.scenarioId, resolve: () => context }, drawing(root).svg, controller.signal);
    } catch {
      host.textContent = words.missing;
    }
  };
}
