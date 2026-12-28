// @ts-check
// run-project.v1. The execution ID identifies a call, even in recursion and
// loops. Only cursors and labels are copied into the observation controls.
import { classifiedIn, holdsCredential } from '../../sej/js/ask-model.js';
import { validRun } from '../../sej/js/fixture-drafts.js';
import { circuitDocOfSej } from '../../sej/js/from-sej.js';
import { W } from './data.js';
import { behaviorPanel, projectHandler } from './run-project.js';

/** @param {any} build @param {any} port */
export function previousRequests(build,port) {
  const seen = new Set(), runs = [];
  for (const a of build.attempts ?? []) {
    if (a.kind !== 'request') continue;
    for (const r of a.runs) {
      if (r.provider !== port?.id || !validRun(r.run) || seen.has(r.run)) continue;
      seen.add(r.run);
      runs.push({ id:r.run, at:a.at, outcome:a.outcome ?? a.status });
    }
  }
  return runs;
}

/** @param {any[]} events @param {string} entry @param {string} [start] @param {number} [end] */
function calls(events,entry,start,end = Infinity) {
  const roots = new Map();
  for (const e of events) {
    if (e.cursor > end) break;
    const p = e.payload, root = p?.rootExecutionId;
    if (!root) continue;
    if (e.kind === 'execution-graph-captured.v1') {
      if (!roots.size && (!start || root === start))
        roots.set(root,{ root, cursor:e.cursor, name:entry, parent:null, steps:[], visits:[] });
      const call = roots.get(root);
      if (call) call.graph = p.canonicalGraphDigest;
    } else if (e.kind === 'nested-capability-invocation.v1' && p.kind === 'admission' && roots.has(p.parentRootExecutionId)) {
      roots.set(root,{ root, cursor:e.cursor, name:p.capabilityId, namespace:p.namespaceId, parent:p.parentRootExecutionId,
        via:p.invokingCellId, caller:p.invokingCellExecutionId, scenario:p.scenarioId, steps:[], visits:[] });
    } else if (e.kind === 'observation' && p.testimonyType === 'cell-execution-testimony.v1') {
      const call = roots.get(root);
      if (p.cellAltitude === 'mechanic') call?.steps.push(e);
      if (p.cellAltitude === 'scenario') call?.visits.push(e);
    } else if (e.kind === 'execution-outcome-returned.v1' && roots.has(root)) roots.get(root).end = e;
  }
  return [...roots.values()];
}

/** @param {any} live */
export function callsOfTrace(live) {
  const t = live.trace;
  const through = t?.frames?.length && t.inspect?.following ? t.inspect.through :
    live.fixture && live.pending ? t.after : Infinity;
  return calls(live.evidence ?? [],live.provider,live.entryRoot,through);
}

/** @param {any} live @param {any} [contract] */
export function invocationDrawing(live,contract = W.projectBehavior) {
  const binding = contract.interface.circuit, at = live.trace.inspect;
  if (!at || projectHandler(binding,contract) !== 'request-debug.js#invocationDrawing') return null;
  return { ...binding, root:at.root, cursor:at.following && !live.trace.frames?.length ? live.trace.after : at.through };
}

/** Draw from the pinned project while the published projection loads. The same
 * graph may recur in any order. No observation or answer comes from a sibling.
 * @param {any} project @param {any} live */
export function invocationCircuit(project,live) {
  const suite = project?.suite, root = live.trace.inspect?.root;
  if (!root || !suite?.events || suite.runId !== project.origin.runId) return null;
  const call = callsOfTrace(live).find(c => c.root === root);
  if (!call?.graph) return null;
  const matches = calls(suite.events,project.origin.capabilityId).filter(c =>
    c.graph === call.graph && c.name === call.name && (!call.namespace || c.namespace === call.namespace));
  const paths = new Set(suite.visits.filter((/** @type {any} */ v) => v.entry && !v.issue &&
    v.example?.evidence?.id === suite.runId && matches.some(c => c.root === v.example.evidence.rootExecutionId))
    .map((/** @type {any} */ v) => v.path));
  if (paths.size !== 1) return null;
  const file = project.files[paths.values().next().value], pin = file?.estate;
  if (!file?.program?.source || !pin?.sejDigest || file.program.kept !== pin.sejDigest ||
      pin.capabilityId !== call.name || (call.namespace && pin.namespaceId !== call.namespace) ||
      file.scenario !== (call.scenario ?? pin.rootScenarioId)) return null;
  return { id:call.name, circuit:circuitDocOfSej(file.program.source,{ estate:true, namespace:pin.namespaceId }) };
}

/** A chip is bound by its displayed execution, never by the first match.
 * @param {any} live @param {string} name @param {string|null} root @param {any} [contract] */
export function invocationAtChip(live,name,root,contract = W.projectBehavior) {
  if (!root || !projectHandler(contract.interface.circuit,contract)) return null;
  const call = callsOfTrace(live).find(c => c.name === name && c.root === root);
  return call ? 'watch-' + call.cursor : null;
}

/** Follow the same stream in detail. A return stays visible until another
 * invocation or a caller observation takes over. Never change a held selection.
 * @param {any} live @param {any} event */
export function followInvocation(live,event) {
  const t = live.trace, p = event.payload, root = p?.rootExecutionId;
  if (!live.request || !root || (live.entryRoot && root !== live.entryRoot && !t.roots.has(root))) return;
  const operation = event.kind === 'observation' && p.testimonyType === 'cell-execution-testimony.v1' && p.cellAltitude === 'mechanic';
  if (!(operation || event.kind === 'execution-graph-captured.v1' ||
      (event.kind === 'nested-capability-invocation.v1' && p.kind === 'admission') ||
      event.kind === 'execution-outcome-returned.v1' || p.cellAltitude === 'scenario')) return;
  const last = t.latestStep ??= new Map();
  if (operation) last.set(root,event.cursor);
  t.active = {root,cursor:last.get(root),through:event.cursor};
  if (!t.inspect?.following) return;
  if (!t.frames) { Object.assign(t.inspect,t.active); return; }
  // Coalesce only consecutive observations of one execution. A burst can
  // contain a complete nested request and the return to its caller.
  if (t.frames.at(-1)?.root === root) t.frames.pop();
  t.frames.push(t.active);
}

/** Advance one displayed circuit, independently of the receiving cursor.
 * @param {any} trace */
export function nextInvocation(trace) {
  if (!trace.frames?.length || !trace.inspect?.following) return false;
  Object.assign(trace.inspect,trace.frames.shift());
  return true;
}

/** @param {any} project @param {any} call @param {any} event */
export function locateStep(project,call,event) {
  const p = event?.payload, operation = p?.cellId?.split(':')[2];
  const absent = { operation, issue:'Matching project SEJ unavailable for this operation.' };
  if (!operation || !call || p.rootExecutionId !== call.root) return absent;
  const files = Object.values(project?.files ?? {}).filter((/** @type {any} */ f) =>
    f.program && f.estate?.capabilityId === call.name && (!call.namespace || f.estate.namespaceId === call.namespace) &&
    f.program.kept === f.estate.sejDigest && f.program.operationIds?.includes(operation));
  if (files.length !== 1) return absent;
  const file = /** @type {any} */ (files[0]), ids = file.program.operationIds;
  if (ids.indexOf(operation) !== ids.lastIndexOf(operation)) return absent;
  const step = file.program.source.steps[ids.indexOf(operation)];
  const scenario = call.visits.find((/** @type {any} */ e) => e.payload.cellExecutionId === p.parentCellExecutionId);
  if (!step || (scenario && scenario.payload.cellId !== 'cell:scenario:' + file.scenario)) return absent;
  const pointer = p.cellId.includes(':expression') ? p.semanticAddress?.split('#/')[1] : '';
  let source = step;
  if (pointer == null) return absent;
  for (const part of pointer ? pointer.split('/') : []) {
    const key = part.replace(/~1/g,'/').replace(/~0/g,'~');
    // A selection records the decision of a conditional, not an extra SEJ node.
    if (key === 'selection' && p.cellId.endsWith(':selection') && source?.when) break;
    if (!source || !Object.hasOwn(source,key)) return absent;
    source = source[key];
  }
  return { operation, file, step, pointer, source };
}

// Compare a different run only through a unique source root, identical
// captured graphs and the same ordinal under each parent operation.
/** @param {any} project @param {any[]} list @param {any} call */
export function sourceVisit(project,list,call) {
  const suite = project?.suite;
  if (!suite?.events || suite.runId !== project.origin.runId || !call?.graph) return null;
  const source = calls(suite.events,project.origin.capabilityId);
  const same = (/** @type {any} */ c, /** @type {any} */ other) =>
    c.name === other.name && c.graph === other.graph && (!c.namespace || c.namespace === other.namespace);
  const path = [];
  let top = call;
  while (top.parent) {
    path.unshift(top);
    top = list.find(c => c.root === top.parent);
    if (!top || path.length > list.length) return null;
  }
  const matches = source.filter(c => same(top,c));
  if (matches.length !== 1) return null;
  let found = matches[0];
  for (const child of path) {
    const siblings = list.filter(c => c.parent === child.parent && c.via === child.via);
    const targets = source.filter(c => c.parent === found.root && c.via === child.via);
    if (targets.length !== siblings.length) return null;
    found = targets[siblings.indexOf(child)];
    if (!found || !same(child,found)) return null;
  }
  return suite.visits.find((/** @type {any} */ v) => v.entry && !v.issue && v.example?.evidence?.rootExecutionId === found.root &&
    v.example.evidence.id === suite.runId && v.capability === call.name) ?? null;
}

/** @param {any} project @param {any} live */
export function projectAtStep(project,live) {
  const list = callsOfTrace(live), at = live.trace.inspect, call = list.find(c => c.root === at?.root);
  const event = call?.steps.find((/** @type {any} */ e) => e.cursor === at.cursor) ??
    (at?.following ? call?.steps.at(-1) : call?.steps[0]);
  const position = locateStep(project,call,event);
  const visit = sourceVisit(project,list,call);
  return { ...position, call, event, list, visit:visit && visit.path === position.file?.path ? visit : null };
}

/** @param {any} event */
const expression = event => event.payload.cellId.includes(':expression');
/** @param {any} e */
const label = e => e.payload.cellId.slice('cell:mechanic:'.length);
/** @param {any} live @param {string} action */
export function inspectAction(live,action) {
  const t = live.trace, list = callsOfTrace(live), old = t.inspect, row = t.rows[t.index];
  if (t.frames) t.frames.length = 0;
  if (action === 'overview') { t.inspect = null; return; }
  if (action === 'hold-call' || action === 'follow-call') {
    if (!old) return;
    const resume = action === 'follow-call';
    t.follow = old.following = resume;
    if (resume) {
      Object.assign(old,t.active,{filter:'',query:''});
      t.index = t.rows.length - 1;
    } else if (!t.frames) old.through = t.after;
    return;
  }
  const back = t.back ??= [], forward = t.forward ??= [];
  let call = list.find(c => c.root === (old?.root ?? row?.root)) ?? list[0];
  if (!call) { t.notice = 'No captured circuit for this invocation.'; return; }
  let cursor = old?.cursor, filter = old?.filter || '', query = old?.query || '';
  const history = action === 'back' || action === 'forward', watch = action.startsWith('watch-');
  let through = t.after;
  if (history) {
    const next = (action === 'back' ? back : forward).pop();
    if (!next) return;
    (action === 'back' ? forward : back).push(old);
    call = list.find(c => c.root === next.root);
    if (!call) return;
    ({ cursor,filter,query,through } = next);
  } else if (watch || action.startsWith('call-') || action === 'parent') {
    const child = call;
    call = list.find(c => action === 'parent' ? c.root === child.parent : c.cursor === Number(action.slice(watch ? 6 : 5)));
    if (!call) return;
    cursor = action === 'parent' ? call.steps.find((/** @type {any} */ e) => e.payload.cellExecutionId === child.caller)?.cursor : null;
    if (watch) cursor = call.steps.at(-1)?.cursor;
    filter = query = '';
  } else if (action === 'fault') {
    const failed = list.flatMap(c => c.steps).filter(e => e.payload.disposition === 'failed').sort((a,b) => a.cursor-b.cursor)[0];
    if (!failed) return;
    call = list.find(c => c.root === failed.payload.rootExecutionId);
    cursor = failed.cursor;
    filter = query = '';
  } else if (action.startsWith('event-')) {
    cursor = Number(action.slice(6));
    if (!call.steps.some((/** @type {any} */ e) => e.cursor === cursor)) return;
    if (!filtered(call.steps,old).some(e => e.cursor === cursor)) filter = query = '';
  } else if (action === 'clear') filter = query = '';
  else if (action === 'next' || action === 'previous') {
    const visible = filtered(call.steps,old), index = visible.findIndex(e => e.cursor === old.cursor);
    const step = visible[index + (action === 'next' ? 1 : -1)];
    if (!step) return;
    cursor = step.cursor;
  }
  const step = call.steps.find((/** @type {any} */ e) => e.cursor === cursor) ?? call.steps[0];
  if (!history && old && (old.root !== call.root || old.cursor !== step?.cursor)) {
    back.push(old);
    forward.length = 0;
  }
  if (!old) { back.length = 0; forward.length = 0; }
  const following = watch && !!live.pending;
  t.inspect = { root:call.root, cursor:step?.cursor, filter, query, through, following };
  t.follow = following;
  t.wait = t.notice = '';
  if (row?.root !== call.root) {
    const index = t.rows.findIndex((/** @type {any} */ r) => r.root === call.root);
    if (index >= 0) t.index = index;
  }
}

/** @param {any[]} steps @param {any} at */
function filtered(steps,at) {
  const needle = at.query.trim().toLowerCase();
  return steps.filter(e => (!at.filter || (at.filter === 'expressions' ? expression(e) :
    at.filter === 'failed' ? e.payload.disposition === 'failed' : !expression(e))) &&
    (!needle || (label(e) + ' ' + e.cursor + ' ' + e.payload.disposition).toLowerCase().includes(needle)));
}

/** @param {any} live @param {string} name @param {string} value */
export function inspectFilter(live,name,value) {
  const at = live.trace.inspect, call = callsOfTrace(live).find(c => c.root === at?.root);
  if (!at || !call) return;
  if (at.following) inspectAction(live,'hold-call');
  at[name] = value;
  const items = filtered(call.steps,at);
  if (!items.some(e => e.cursor === at.cursor)) at.cursor = items[0]?.cursor;
}

/** Show shape and safe scalars, never expand a reference, transport body,
 * credential or arbitrary free text. @param {any} shape */
export function evidenceText(shape) {
  if (!shape) return 'Unavailable';
  const ref = shape.payloadRef;
  if (ref) return 'Digest only · ' + [ref.digest, ref.byteLength != null ? ref.byteLength + ' bytes' : ''].filter(Boolean).join(' · ');
  if (!Object.hasOwn(shape,'payload')) return 'Value unavailable';
  const value = shape.payload;
  if (classifiedIn(shape)) return 'Withheld';
  const scalar = (/** @type {any} */ x, key = '') => {
    if (/credential|authorization|cookie|bearer|secret|password|token|key|binding|classified|header|signature/i.test(key)) return 'Withheld';
    if (x == null || typeof x === 'number' || typeof x === 'boolean') return x;
    if (Array.isArray(x)) return 'Array · ' + x.length + ' items';
    if (typeof x === 'object') return 'Object · ' + Object.keys(x).length + ' fields';
    if (typeof x === 'string' && /^(status|ticker|disposition|contractId|method|currency|grade)$/i.test(key) &&
        /^[a-z0-9.^=+_-]{1,80}$/i.test(x) && !holdsCredential(x)) return x;
    return 'Text · ' + String(x).length + ' characters';
  };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return String(scalar(value));
  return JSON.stringify(Object.fromEntries(Object.entries(value).filter(([k]) =>
    /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(k) && !holdsCredential(k)).map(([k,x]) => [k,scalar(x,k)])),null,2);
}

/** Rendering and dispatch both resolve the same guards on current evidence.
 * @param {any} project @param {any} live @param {any} [contract] */
export function inspectionControls(project,live,contract = W.projectBehavior) {
  const t = live.trace, at = t.inspect, position = projectAtStep(project,live);
  const {call,list,event,file,visit} = position;
  const steps = call && at ? filtered(call.steps,at) : [], index = steps.indexOf(event);
  const facts = /** @type {Record<string,any>} */ ({
    following:live.pending && at?.following, held:live.pending && !at?.following,
    past:t.back?.length, future:t.forward?.length, caller:call?.parent,
    failure:list.some(c => c.steps.some((/** @type {any} */ e) => e.payload.disposition === 'failed')),
    previous:index > 0, next:index >= 0 && index+1 < steps.length, filtered:at?.filter || at?.query,
    ended:!live.pending && !live.loading, source:index >= 0 && file,
    feature:index >= 0 && !file?.canonical?.issue && file?.canonical?.featurePath, fixture:visit
  });
  const controls = Object.entries(contract.interface.inspector).flatMap(([group,items]) =>
    items.filter((/** @type {any} */ c) => projectHandler(c,contract)).map((/** @type {any} */ c) => ({
      ...c, group, enabled:(c.requires ?? []).every((/** @type {string} */ key) => !!facts[key])
    })));
  return { controls, position, steps, index };
}

/** @param {any} project @param {any} live @param {string} scope @param {(t:any)=>string} esc @param {any} [contract] @param {string} [camera] */
export function inspectionPanel(project,live,scope,esc,contract = W.projectBehavior,camera = '') {
  const t = live.trace, at = t.inspect;
  const { controls,position,steps,index } = inspectionControls(project,live,contract);
  const { call, event, list, visit, file, step, source, pointer, issue } = position;
  const btn = (/** @type {string} */ action, /** @type {string} */ text, disabled = false) =>
    `<button type="button" class="tb" data-t="${scope}:inspect-${action}"${disabled ? ' disabled' : ''}>${esc(text)}</button>`;
  const buttons = (/** @type {string} */ group) => controls.filter(c => c.group === group)
    .map(c => btn(c.action,c.label,!c.enabled)).join('');
  if (!call) return buttons('navigation') + '<p role="alert">Invocation unavailable.</p>';
  const p = index >= 0 ? event.payload : null;
  const count = call.steps.filter(expression).length;
  const parent = list.find(c => c.root === call.parent), children = list.filter(c => c.parent === call.root);
  const trail = [call];
  for (let c = parent; c && !trail.includes(c); c = list.find(x => x.root === c.parent)) trail.unshift(c);
  const tag = (/** @type {any} */ c) => '#' + (list.indexOf(c)+1) + ' ' + c.name;
  const into = (/** @type {any} */ c) => btn('call-' + c.cursor,tag(c));
  const jump = (/** @type {any} */ e, /** @type {string} */ name) => btn('event-' + e.cursor,name);
  const code = source == null || classifiedIn(source) || holdsCredential(JSON.stringify(source)) ? '' : JSON.stringify(source,null,2);
  const origin = live.fixture ? 'Fixture replay' : live.recorded ? 'Recorded live run' : live.pending ? at.following ? 'Live' : 'Held · live run continues' : 'Live run';
  const lens = invocationDrawing(live,contract);
  const drawing = live.individual?.root === call.root ? live.individual : null;
  const state = call.end?.payload?.outcomeVariant || call.visits.at(-1)?.payload.disposition || (live.pending ? 'In progress' : 'No return');
  const links = p && call.steps.filter((/** @type {any} */ e) => e.payload.cellExecutionId === p.parentCellExecutionId);
  const callsHere = p && children.filter(c => c.caller && c.caller === p.cellExecutionId);
  const locked = !!live.pending || !!live.loading;
  const fields = (/** @type {string} */ title, /** @type {any} */ shape) =>
    `<div><strong>${title}</strong> ${esc(shape?.contractId || '')}<pre>${esc(evidenceText(shape))}</pre></div>`;
  return `<section class="sr-inspect" aria-label="SEJ inspector" data-inspection="${scope}">
    <header>${buttons('navigation')}
      <strong>${esc(origin)} · ${list.length} invocations · ${list.reduce((n,c) => n+c.steps.length,0)} observations</strong>
      </header>
    ${behaviorPanel(controls.map(c => c.scenario),esc)}
    <nav aria-label="Call stack">${trail.map(c => c === call ? `<strong>${esc(tag(c))}</strong>` : into(c)).join(' → ')}</nav>
    ${lens ? `<section class="si-circuit lens" aria-label="${esc(lens.label)}">
      <header><div role="status"><strong>${esc(tag(call))}</strong> · ${esc(state)} · ${call.steps.length-count} operations · ${count} expressions</div>${camera}</header>
      <div class="ca-circuit wb-surface sr-live-provider sr-canvas" data-drawing="${esc(call.root)}" data-invocation="${esc(call.root)}">
        ${drawing?.svg || `<p>${esc(drawing?.unavailable ? lens.unavailable : lens.waiting)}</p>`}
      </div>
    </section>` : ''}
    <div class="si-grid">
      <section><h3>Invocations</h3><div class="si-list" aria-label="Invocations">
        ${list.map(c => `<button type="button" data-t="${scope}:inspect-call-${c.cursor}" aria-current="${c===call}">
          <b>${esc(tag(c))}</b><small>Cursor ${c.cursor} · ${esc(c.end?.payload?.outcomeVariant || c.visits.at(-1)?.payload.disposition || (live.pending ? 'In progress' : 'No return'))}</small></button>`).join('')}
      </div></section>
      <section><h3>${call.steps.length-count} operations · ${count} expressions</h3>
        <div class="si-filter"><input type="search" aria-label="Search SEJ" placeholder="Find a step or cursor" value="${esc(at.query)}" data-inspect-filter="query">
        <select aria-label="Observation type" data-inspect-filter="filter">${[['','All'],['operations','Operations'],['expressions','Expressions'],['failed','Failed']].map(([v,text]) =>
          `<option value="${v}"${v===at.filter ? ' selected' : ''}>${text}</option>`).join('')}</select></div>
        <div class="si-actions">${buttons('steps')}</div>
        <div class="si-list" aria-label="Executed SEJ">${steps.map(e =>
          `<button type="button" aria-current="${e===event}" data-t="${scope}:inspect-event-${e.cursor}"><small>${e.cursor} · ${expression(e) ? 'Expression' : 'Operation'} · ${esc(e.payload.disposition)}</small>
          ${esc(label(e).replace(call.name+'.',''))}</button>`).join('') || '<p>No matching observations.</p>'}</div>
      </section>
      <section class="si-detail" aria-label="Step evidence">
        ${children.length ? `<div class="si-actions">Children ${children.map(into).join('')}</div>` : ''}
        ${p ? `<h3>${esc(label(event))}</h3>
        <p>Cursor ${event.cursor} · ${esc([p.disposition,p.outcomeVariant,Number.isFinite(p.durationMilliseconds) ? p.durationMilliseconds + ' ms' : ''].filter(Boolean).join(' · '))}</p>
        <div class="si-actions">${links.map((/** @type {any} */ e) => jump(e,'Containing step')).join('')}${callsHere.map(into).join('')}</div>
        ${file ? `<div class="si-actions">${buttons('editor')}</div>
          <p>${esc(file.path)} · ${esc(step.name)} ${esc(pointer || '')}</p>
          <p>${locked ? 'The editor is available when this run ends.' : visit ? 'Source fixture · '+esc(project.origin.runId)+' · cursor '+visit.cursor :
            'No matching source fixture. Project SEJ is shown for comparison only.'}</p>
          <pre class="si-source">${esc(code || 'Source withheld')}</pre>` : `<p role="alert">${esc(issue)}</p>`}
        <div class="si-io">${fields('Input',p.inputShape)}${fields('Output',p.outcomeShape)}</div>
        <p>${esc(p.semanticAddress || '')}</p>
        <p>Run ${esc(live.id)}<br>Execution ${esc(call.root)}<br>Cell ${esc(p.cellExecutionId || 'Unavailable')}<br>Graph ${esc(call.graph || 'Unavailable')}</p>` :
          `<p role="status">${call.steps.length ? 'No matching observations.' : live.pending ? 'Waiting for operation evidence…' : 'Operation evidence unavailable.'}</p>`}
        ${t.notice ? `<p role="alert">${esc(t.notice)}</p>` : ''}
      </section>
    </div>
  </section>`;
}
