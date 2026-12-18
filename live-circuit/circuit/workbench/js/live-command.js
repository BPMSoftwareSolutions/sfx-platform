// Follow only the command the person requested. The same stream that settles the
// request supplies the shared circuit drawing. No second admission or stream.
import { eventRunId } from '../../observe-panel.js';

// Chips in a live drawing have an adjacent Explorer link naming the exact
// execution. Follow that link without replacing the page collecting the result.
export function linkCommands(host) {
  function follow(e) {
    if (e.type === 'keydown' && !['Enter', ' '].includes(e.key)) return;
    const source = e.target.closest('svg.estate .chip, svg.estate .chip-explore');
    if (!source || !host.contains(source)) return;
    const link = source.matches('.chip-explore') ? source : source.nextElementSibling;
    if (!link?.matches('a.chip-explore')) return;
    e.preventDefault();
    e.stopPropagation();
    window.open(link.getAttribute('href'), '_blank', 'noopener');
  }
  host.addEventListener('click', follow);
  host.addEventListener('keydown', follow);
}

let engine;
export function commandEngine(call) {
  engine ??= Promise.all([import('./run-circuits.js'), import('./reads.js'), import('./data.js'),
    import('../../api-catalogue/js/run-circuit-of.js')]).then(([drawing, reads, { W }, { runCircuitOf }]) => {
    const read = reads.paced(async path => {
      const { status, body, code } = await call(path);
      if (status !== 200) throw Object.assign(Error('CIRCUIT_READ_FAILED'), { status, code });
      return body;
    }, 2);
    return { ...drawing, read, W, runCircuitOf, shared: reads.declarationReads() };
  }).catch(() => { engine = null; return null; });
  return engine;
}

// Draw the newest prefix without holding up the stream for a graph or declaration
// read. A later page (or retry) owns a new observer, even for the same owner.
export function commandObserver(runId, subject, ready, current, update) {
  const events = [];
  const root = 'execution:graph:' + subject;
  const linked = new Set([root]);
  let cursor = 0, timer, ended = false, revision = 0, operation;
  const draw = async () => {
    timer = null;
    const mine = ++revision;
    const latest = () => current() && revision === mine;
    if (!latest()) return;
    update({ cursor, operation });
    const engine = await ready;
    if (!latest()) return;
    if (!engine) return update({ unread: true });
    const { read, W, runCircuits, shared } = engine;
    const drawn = d => {
      if (latest()) update({ svg: d.svg, unread: false, partial: !!d.unread.length });
    };
    try {
      cache ??= engine.circuitCache();
      const command = engine.runCircuitOf(subject, events, { runId, rootExecutionId: root, checks: W['review-checks'] });
      const result = await runCircuits(read, runId, W, { events: events.slice(), working: !ended,
        captured: new Map([[subject, command]]), cache, shared, drawn, wait: false, explore: 'Explorer' });
      if (latest() && ended && !result) update({ unread: true });
    } catch { if (latest()) update({ unread: true }); }
  };
  let cache;
  return {
    receive(kind, event) {
      if (!current() || ended || !Number.isSafeInteger(event?.cursor) || event.cursor <= cursor ||
          (event.runId && event.runId !== runId) || (event.eventId && eventRunId(event) !== runId)) return;
      cursor = event.cursor;
      const k = event.kind ?? kind, p = event.payload;
      if (cursor === 1 && (k !== 'run.admitted' || p?.capability?.subject !== subject)) return;
      if (!events.length && cursor !== 1) return;
      // The publisher can run independent fixture graphs. A nested invocation
      // alone connects a child to this command. Ignore inner expression values.
      if (k === 'nested-capability-invocation.v1' && linked.has(p?.parentRootExecutionId)) linked.add(p.rootExecutionId);
      if (p?.rootExecutionId && !linked.has(p.rootExecutionId)) return;
      // Only an operation identity, never the input, testimony values or response.
      const cell = /^cell:[a-z]+:([a-z0-9-]+\.[a-z0-9-]+)(?::|$)/i.exec(event.payload?.cellId);
      if (cell) operation = cell[1];
      if (['run.admitted', 'run.started', 'run.exited', 'execution-graph-captured.v1', 'graph.captured',
        'nested-capability-invocation.v1', 'execution-outcome-returned.v1'].includes(k) ||
        (p?.testimonyType === 'cell-execution-testimony.v1' && /^cell:mechanic:[^:]+$/.test(p.cellId)))
        events.push(event.kind ? event : { ...event, kind });
      timer ??= setTimeout(draw, 100);
    },
    finish(terminal) {
      if (!current()) return;
      clearTimeout(timer);
      ended = terminal;
      if (events.length) void draw();
      else update({ unread: true });
    }
  };
}
