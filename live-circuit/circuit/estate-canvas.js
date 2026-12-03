import { el } from './circuit-viewer.js';
import { createEstateCircuit, createEstateDeclaration } from './estate-evidence.js';
import { executionPhase } from './estate-live.mjs';

// One persistent canvas: live receipts never reset its camera or chip choices.
export function createEstateCanvas({ inspect, initialView = {}, changed = () => {}, readScene }) {
  const cards = new Map(), choices = new Map(initialView.choices ?? []);
  let input, scale = initialView.camera?.scale ?? 1, x = initialView.camera?.x ?? 16, y = initialView.camera?.y ?? 24,
    fitted = initialView.camera?.fitted !== false, drag, suppressClick = false;
  let defaultView = initialView.defaultView === 'trace' ? 'trace' : 'compact';
  const expandedView = choice => choice?.expanded ?? (defaultView === 'trace');
  const view = () => ({ defaultView, camera: fitted ? { fitted: true } : { fitted, scale, x, y }, choices: [...choices] });
  const world = el('div', { class: 'topology-world', id: 'topology' });
  const nodes = el('div', { class: 'topology-nodes' }); world.append(nodes);
  const viewport = el('div', { class: 'estate-canvas', tabindex: '0', role: 'region', 'aria-label': 'Session canvas' }, [world]);
  const percent = el('output', { 'aria-label': 'Canvas zoom' });
  const control = (label, text, action) => el('button', { type: 'button', 'aria-label': label, text, onclick: action });
  const viewOptions = [['compact', 'Input / Event / Outcome'], ['trace', 'Execution trace']].map(([value, label]) =>
    el('button', { type: 'button', text: label, 'aria-pressed': String(defaultView === value), 'data-default-view': value,
      onclick: () => {
        defaultView = value;
        // The default applies to existing and future chips. A later chip click
        // overrides only that chip.
        for (const choice of choices.values()) delete choice.expanded;
        for (const option of viewOptions) option.setAttribute('aria-pressed', String(option.dataset.defaultView === value));
        changed(view()); if (input) update(input);
      } }));
  const defaults = el('div', { class: 'canvas-default-view', role: 'group', 'aria-label': 'Default view for this session' },
    [el('span', { text: 'Default view', class: 'canvas-default-label' }), ...viewOptions]);
  const controls = el('div', { class: 'canvas-controls' }, [
    control('Zoom out on canvas', '−', () => zoom(scale / 1.25)), percent,
    control('Zoom in on canvas', '+', () => zoom(scale * 1.25)),
    control('Fit session canvas', 'Fit', () => { fitted = true; fit(); }),
    control('Reset canvas zoom', '100%', () => { fitted = false; scale = 1; x = 16; y = 24; paint(); }),
    defaults, el('span', { class: 'subtle', text: 'Click a chip to switch views · scroll to zoom · drag the background to pan' })]);
  const element = el('section', { class: 'estate-canvas-section', 'aria-label': 'Estate circuit canvas' }, [controls, viewport]);
  const fullscreenStatus = el('span', { class: 'canvas-fullscreen-status', role: 'status' });
  const expand = control('Expand canvas to full screen', '⛶', async () => {
    fullscreenStatus.textContent = '';
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else await element.requestFullscreen();
    } catch { fullscreenStatus.textContent = 'Full screen is unavailable in this window.'; }
  });
  expand.className = 'canvas-expand'; expand.title = 'Expand canvas · Escape to return';
  expand.setAttribute('aria-pressed', 'false');
  viewport.append(expand); controls.append(fullscreenStatus);
  const fullscreenChanged = () => {
    const expanded = document.fullscreenElement === element;
    expand.setAttribute('aria-pressed', String(expanded));
    expand.setAttribute('aria-label', expanded ? 'Exit canvas full screen' : 'Expand canvas to full screen');
    expand.title = expanded ? 'Exit full screen · Escape' : 'Expand canvas · Escape to return';
    element.dataset.fullscreen = String(expanded);
    if (!expanded && element.isConnected) expand.focus({ preventScroll: true });
  };
  document.addEventListener('fullscreenchange', fullscreenChanged);
  const escapeFullscreen = event => {
    if (event.key === 'Escape' && document.fullscreenElement === element) {
      event.preventDefault(); void document.exitFullscreen().catch(() => {});
    }
  };
  document.addEventListener('keydown', escapeFullscreen);
  function paint() {
    world.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
    viewport.dataset.zoom = String(scale); viewport.dataset.pan = JSON.stringify({ x, y });
    percent.textContent = `${Math.round(scale * 100)}%`;
    changed(view());
  }
  function arrange() {
    const count = Math.max(1,cards.size);
    const aspect = viewport.clientWidth / (viewport.clientHeight || 1);
    const columns = Math.max(1,Math.min(count,Math.round(Math.sqrt(count * (aspect || 1) * 0.72))));
    world.style.width = (columns * 380 + 40) + 'px';
    nodes.style.gridTemplateColumns = 'repeat(' + columns + ', minmax(0,1fr))';
  }
  function fit() {
    if (!viewport.clientWidth) return;
    scale = Math.min(1, (viewport.clientWidth - 32) / world.offsetWidth, (viewport.clientHeight - 48) / world.offsetHeight);
    scale = Math.max(.05, scale); x = (viewport.clientWidth - world.offsetWidth * scale) / 2; y = 24; paint();
  }
  function zoom(next, px = viewport.clientWidth / 2, py = viewport.clientHeight / 2) {
    next = Math.max(.05, Math.min(8, next));
    x = px - (px - x) * next / scale; y = py - (py - y) * next / scale;
    scale = next; fitted = false; paint();
  }
  viewport.addEventListener('wheel', event => {
    event.preventDefault(); const rect = viewport.getBoundingClientRect();
    zoom(scale * Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * .003), event.clientX - rect.left, event.clientY - rect.top);
  }, { passive: false });
  viewport.addEventListener('pointerdown', event => {
    if (event.target.closest('button') || event.button !== 1 && (event.button !== 0 || event.target.closest('.cap-card'))) return;
    event.preventDefault(); fitted = false; suppressClick = false;
    drag = { id: event.pointerId, cx: event.clientX, cy: event.clientY, x, y };
    viewport.setPointerCapture(event.pointerId); viewport.classList.add('panning');
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.cx, dy = event.clientY - drag.cy;
    suppressClick ||= Math.hypot(dx, dy) > 4; x = drag.x + dx; y = drag.y + dy; paint();
  });
  const release = () => { drag = null; viewport.classList.remove('panning'); };
  viewport.addEventListener('pointerup', release); viewport.addEventListener('pointercancel', release);
  viewport.addEventListener('click', event => { if (suppressClick) { event.stopPropagation(); suppressClick = false; } }, true);
  viewport.addEventListener('keydown', event => {
    if (event.target !== viewport) return;
    if (['+', '=', '-'].includes(event.key)) zoom(scale * (event.key === '-' ? .8 : 1.25));
    else if (event.key === '0') { fitted = true; fit(); }
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      fitted = false; x += event.key === 'ArrowLeft' ? 60 : event.key === 'ArrowRight' ? -60 : 0;
      y += event.key === 'ArrowUp' ? 60 : event.key === 'ArrowDown' ? -60 : 0; paint();
    } else return;
    event.preventDefault();
  });
  function makeCard(cap) {
    const label = cap.label ?? cap.capabilityId;
    const title = el('span', { class: 'cap-label', text: label });
    const inspectButton = control(`Inspect ${label}`, 'Inspect ↗', () => inspect(cap)); inspectButton.className = 'cap-inspect';
    const compact = el('div', { class: 'mini-circuit' }, ['input', 'event', 'outcome'].map(phase =>
      el('span', { 'data-phase': phase, text: phase[0].toUpperCase() + phase.slice(1) })));
    const trace = el('div', { class: 'cap-trace', inert: '' });
    const count = el('span', { class: 'cap-count' }), status = el('span', { class: 'cap-phase' });
    const select = el('select', { class: 'cap-executions', 'aria-label': `Execution for ${label}` });
    const node = el('article', { class: 'cap-card', 'data-capability': cap.key }, [
      el('div', { class: 'cap-heading' }, [title, inspectButton]), ...(cap.annotation ? [el('small', { class: 'subtle', text: cap.annotation })] : []), select]);
    // Native button supplies keyboard activation without nesting trace controls.
    // The inert trace is a visual preview; Inspect opens its interactive evidence.
    const toggle = control(`Toggle execution trace for ${label}`, '', () => {
      const choice = choices.get(cap.key) ?? {}; choice.expanded = !expandedView(choice); choices.set(cap.key, choice); update(input);
    });
    toggle.className = 'cap-toggle'; toggle.append(compact, trace, status);
    node.append(toggle, count);
    select.onchange = () => { const choice = choices.get(cap.key) ?? {}; choice.execution = select.value; choices.set(cap.key, choice); update(input); };
    // The chip body also toggles; explicit inspection and instance selection stay separate.
    node.onclick = event => { if (!event.target.closest('button,select,option,a')) toggle.click(); };
    return { node, toggle, compact, trace, count, status, select, inspectButton, renderer: null, preview: null, revision: null };
  }
  function update(next) {
    input = next;
    const visible = new Set(next.capabilities.map(c => c.key));
    for (const [key, card] of cards) if (!visible.has(key)) { card.renderer?.destroy(); card.preview?.destroy(); card.node.remove(); cards.delete(key); }
    for (const cap of next.capabilities) {
      let card = cards.get(cap.key);
      if (!card) { card = makeCard(cap); cards.set(cap.key, card); nodes.append(card.node); }
      const choice = choices.get(cap.key) ?? {};
      const execution = cap.executions.find(e => e.key === choice.execution) ?? cap.executions.findLast(e => !e.terminal && !e.ownerOutcome && !e.runEnd) ?? cap.executions.at(-1);
      card.inspectButton.onclick = () => inspect({ ...cap, executions: execution ? [execution, ...cap.executions.filter(e => e !== execution)] : [] });
      const phase = executionPhase(execution), expanded = expandedView(choice);
      card.node.dataset.executions = JSON.stringify(cap.executions.map(({ runId, rootExecutionId, capabilityId, state, parent }) => ({ runId, rootExecutionId, capabilityId, state, parent })));
      card.node.dataset.phase = phase ?? 'unknown'; card.node.dataset.view = expanded ? 'trace' : 'compact';
      card.toggle.setAttribute('aria-expanded', String(expanded));
      card.toggle.title = expanded ? 'Show Input, Event, Outcome' : 'Show execution trace';
      card.compact.hidden = expanded; card.trace.hidden = !expanded;
      for (const node of card.compact.children) node.classList.toggle('phase-current', node.dataset.phase === (phase === 'failed' ? 'outcome' : phase));
      card.status.textContent = phase === 'input' ? 'Input received' : phase === 'event' ? 'Event observed · outcome pending' : phase === 'outcome' ? 'Outcome returned' : phase === 'failed' ? 'Failure received' : 'No phase evidence';
      if (execution?.runEnd && !execution.terminal) card.status.textContent = 'Run ended · capability outcome unconfirmed';
      card.count.textContent = `${cap.executions.length} distinct execution${cap.executions.length === 1 ? '' : 's'}`;
      card.select.hidden = cap.executions.length < 2;
      if (card.select.dataset.keys !== JSON.stringify(cap.executions.map(e => [e.key, e.state]))) {
        card.select.replaceChildren(...cap.executions.map(e => new Option(`${e.runId} · ${e.rootExecutionId} · ${e.state}`, e.key)));
        card.select.dataset.keys = JSON.stringify(cap.executions.map(e => [e.key, e.state]));
      }
      card.select.value = execution?.key ?? '';
      if (expanded && execution) {
        if (card.preview) { card.preview.destroy(); card.preview = null; card.trace.replaceChildren(); }
        if (!card.renderer) card.renderer = createEstateCircuit(card.trace, () => {}, { compact: true, readScene });
        const traceCapture = next.live?.trace(execution.runId);
        const streamCapture = next.retainedEvidence && traceCapture?.gap ? undefined : traceCapture;
        const revision = JSON.stringify([cap.revision, execution.key, execution.state, streamCapture?.version, next.mode, next.mode === 'retained' || !next.live ? next.at : null, next.replay?.paused, next.replay?.rate]);
        if (revision !== card.revision) {
          card.revision = revision;
          card.renderer.update({ execution, sceneRevision: cap.revision, at: next.at, mode: next.mode, view: 'linear', layout: 'separate', snapshotId: next.snapshotId, streamCapture, replay: next.replay });
        }
      } else if (!execution && card.renderer) { card.renderer.destroy(); card.renderer = null; card.revision = null; card.trace.replaceChildren(); }
      if (expanded && !execution && cap.declaration) {
        card.preview ??= createEstateDeclaration(card.trace, { compact: true, readScene }); card.preview.update(cap);
      } else if (expanded && !execution) card.trace.textContent = 'No captured execution to display.';
      if (!execution && cap.declaration) card.status.textContent = 'Planned · not invoked';
    }
    arrange();
    viewport.classList.toggle('canvas-empty', !next.capabilities.length);
    if (fitted) fit(); else paint();
  }
  const resize = new ResizeObserver(entries => { if (entries.some(e => e.target === viewport)) arrange(); if (fitted) fit(); input?.layoutChanged?.(); }); resize.observe(viewport); resize.observe(world);
  return { element, world, update, view, destroy() { document.removeEventListener('fullscreenchange', fullscreenChanged); document.removeEventListener('keydown', escapeFullscreen); if (document.fullscreenElement === element) void document.exitFullscreen().catch(() => {}); for (const card of cards.values()) { card.renderer?.destroy(); card.preview?.destroy(); } resize.disconnect(); } };
}
