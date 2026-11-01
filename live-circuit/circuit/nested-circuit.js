import { workspaceUrl } from './workspace-url.mjs';
// A second canonical circuit surface, fed by the owning run's existing stream.
// Opening, selecting and replaying children performs reads only.
import { el, renderCircuitViewer, surface } from './circuit-viewer.js';
import { replayTimeline } from './deck-trace.js';
import { buildTraversal, traversalState, LiveMotion } from './traversal.js';
import { supportsNestedExecution, executionGraph, completeGraph, scopeExecution,
  nestedInvocations, invokingNode, createExecutionPrefix } from './nested-execution.js';

const button = (text, action) => { const node = el('button', { type: 'button', text }); node.addEventListener('click', action); return node; };
const details = (label, value) => el('details', {}, [el('summary', { text: label }), el('pre', { text: JSON.stringify(value, null, 2) })]);

// Crop only the redundant title above the authored scenario boundary. Derive
// that boundary from the scene geometry; unknown layouts retain their header.
// The whole viewer moves together, keeping image, wires and hit areas aligned.
const contentTops = new WeakMap();
function nestedContentTop(slide) {
  if (contentTops.has(slide)) return contentTops.get(slide);
  let top = 0;
  const glyphs = [...(slide.blueprint?.glyphs ?? []), ...(slide.blueprint?.boundaryGlyphs ?? [])];
  if (['scenario-linear', 'scenario-blueprint'].includes(slide.blueprint?.role) && slide.svg && glyphs.length) {
    const size = surface(slide), svg = new DOMParser().parseFromString(slide.svg, 'image/svg+xml');
    const bounds = glyphs.map(g => g.bounds).filter(Boolean);
    const containers = [...svg.querySelectorAll('svg > rect[fill="none"]')].map(rect =>
      Object.fromEntries(['x', 'y', 'width', 'height'].map(key => [key, Number(rect.getAttribute(key))])))
      .filter(rect => rect.y > 0 && rect.width > size.w * .9 && rect.height > 0 && bounds.length && bounds.every(b =>
        b.x >= rect.x && b.y >= rect.y && b.x + b.w <= rect.x + rect.width && b.y + b.h <= rect.y + rect.height))
      .sort((a, b) => a.y - b.y);
    if (containers.length) top = Math.max(0, containers[0].y - 2);
  }
  contentTops.set(slide, top); return top;
}

export function createNestedCircuit(root, hooks) {
  let input, owner, ownerRoot, selected = null, requested = null, requestedOwner = null, serial = 0, focused = false;
  let descendants;
  let viewMode, page = null, component = null, follow = true, zoom = 'fit', projection, replayId;
  const decks = new Map(), motion = new LiveMotion();
  let modelCache = {}, choiceKey = '', inspectionKey = '';
  const title = el('h3', { text: 'Nested execution' });
  const status = el('span', { class: 'nested-state', role: 'status' });
  const parent = el('p', { class: 'nested-parent' });
  const choices = el('select', { 'aria-label': 'Child invocation' });
  const pages = el('select', { 'aria-label': 'Child circuit page' });
  const zooms = el('select', { 'aria-label': 'Child circuit zoom' }, [
    el('option', { value: 'fit', text: 'Fit' }), el('option', { value: '1', text: '100%' }), el('option', { value: '1.5', text: '150%' })]);
  const focusButton = button('Focus child', () => { focused = !focused; render(); });
  const parentButton = button('Show invoking operation', () => {
    focused = false; render();
    const invocation = currentInvocation();
    const node = invokingNode(input.deck, input.parentGraph, invocation);
    if (node) hooks.focus(node);
  });
  const followInput = el('input', { type: 'checkbox', checked: '' });
  const controls = el('div', { class: 'nested-controls' }, [el('label', { text: 'Invocation ' }, [choices]),
    pages, zooms, el('label', {}, [followInput, ' Follow child']), parentButton, focusButton]);
  const message = el('p', { class: 'nested-message' });
  const retry = button('Retry child circuit read', () => { if (selected) { decks.delete(selected); render(); } });
  const viewer = el('div', { class: 'nested-viewer' });
  const viewport = el('div', { class: 'nested-viewport' }, [viewer]);
  const receipts = el('p', { class: 'nested-receipts' });
  const identity = el('details', { class: 'nested-identity' }, [el('summary', { text: 'Invocation identity and observation basis' }), el('pre')]);
  const inspection = el('section', { class: 'nested-inspection', 'aria-label': 'Child component evidence' });
  const branch = el('section', { class: 'nested-execution', hidden: '', 'aria-label': 'Further nested execution' });
  root?.replaceChildren(el('div', { class: 'nested-heading' }, [title, status]), parent, controls, message, retry, viewport, receipts, identity, inspection, branch);
  const focusSurface = () => hooks.surface ?? root?.closest('.circuit-scene');
  choices.addEventListener('change', () => select(choices.value));
  pages.addEventListener('change', () => { page = pages.value; follow = false; render(); });
  zooms.addEventListener('change', () => { zoom = zooms.value; render(); });
  followInput.addEventListener('change', () => { follow = followInput.checked; render(); });
  if (root) new ResizeObserver(() => { if (!root.hidden) hooks.schedule(); }).observe(viewport);

  function reset() {
    ++serial;
    for (const entry of decks.values()) entry.abort?.abort();
    decks.clear(); selected = null; requested = null; requestedOwner = null; owner = null; projection = null; replayId = null;
    ownerRoot = null; descendants?.reset();
    page = null; component = null; focused = false; choiceKey = ''; modelCache = {}; motion.reset();
    inspectionKey = ''; pages.dataset.deck = '';
    if (root) { root.hidden = true; focusSurface()?.classList.remove('nested-focus'); }
  }
  function select(id, push = true, runId = input?.runId) {
    requested = id || null; requestedOwner = runId ?? null; selected = requested;
    page = null; component = null; modelCache = {}; motion.reset();
    render(); if (push) hooks.location(true);
  }
  function prefixRun() {
    if (input?.observedRun) return input.observedRun;
    if (!input?.playback) return input?.source;
    if (replayId !== input.playback.id) {
      replayId = input.playback.id; projection = createExecutionPrefix(input.playback.allSource);
    }
    return projection(input.playback.timeline.start + input.playback.clock.position);
  }
  const currentInvocation = () => nestedInvocations(prefixRun(), input?.parentGraph?.rootExecutionId)
    .find(invocation => invocation.rootExecutionId === selected);

  async function load(invocation) {
    const id = invocation.rootExecutionId, generation = serial, abort = new AbortController();
    const entry = { abort, state: 'loading' }; decks.set(id, entry);
    const query = new URLSearchParams({ capabilityId: invocation.capabilityId });
    if (invocation.namespaceId) query.set('namespaceId', invocation.namespaceId);
    if (invocation.scenarioId) query.set('scenarioId', invocation.scenarioId);
    try {
      const response = await fetch(workspaceUrl('/workspace/circuits/{capabilityId}/scenario', query), { signal: abort.signal });
      const deck = await response.json();
      if (!response.ok) throw new Error(typeof deck.error === 'string' ? deck.error : `Circuit read failed (${response.status})`);
      if (deck.capabilityId !== invocation.capabilityId ||
          (invocation.namespaceId && deck.namespaceId !== invocation.namespaceId) ||
          (invocation.scenarioId && deck.scenarioId !== invocation.scenarioId) || !deck.slides?.length)
        throw new Error('The requested child circuit is not available');
      if (generation !== serial || decks.get(id) !== entry) return;
      Object.assign(entry, { state: 'ready', deck });
    } catch (error) {
      if (generation !== serial || decks.get(id) !== entry || error.name === 'AbortError') return;
      Object.assign(entry, { state: 'error', error: error.message });
    }
    hooks.schedule();
  }

  function render() {
    if (!root || !input) return;
    const run = prefixRun(), invocations = nestedInvocations(run, input.parentGraph?.rootExecutionId);
    // Declaration provides an early placeholder; actual invocation testimony is
    // sufficient for any provider. Never hide an observed child by provider kind.
    // While the parent circuit is being read there is no parent to name, so the
    // surface waits for it; its run keeps streaming and the children return with it.
    const eligible = Boolean(input.deck) && (supportsNestedExecution(input.deck) || invocations.length > 0);
    root.hidden = !eligible;
    const combined = input.layout !== 'separate';
    root.dataset.layout = combined ? 'combined' : 'separate';
    if (combined) focused = false;
    focusSurface()?.classList.toggle('nested-focus', eligible && focused);
    branch.hidden = true;
    if (!eligible) { descendants?.reset(); return; }
    const closed = input.playback ? input.playback.clock.done : input.source?.ended;
    parent.textContent = `Parent · ${input.deck.capabilityId} · ${input.parentTerminal?.kind === 'variant' ? 'returned' : input.parentTerminal ? 'outcome evidence gap' : closed ? 'run ended' : input.source ? 'in progress' : 'awaiting run'} · ${input.source?.id ?? 'no run selected'}`;
    if (!invocations.some(item => item.rootExecutionId === selected)) {
      selected = invocations.find(item => item.rootExecutionId === requested)?.rootExecutionId ?? invocations[0]?.rootExecutionId ?? null;
      page = null; component = null; modelCache = {}; motion.reset();
    } else if (requested && requested !== selected && invocations.some(item => item.rootExecutionId === requested)) {
      selected = requested; page = null; component = null; modelCache = {}; motion.reset();
    }
    const key = invocations.map(item => item.rootExecutionId).join('|');
    if (key !== choiceKey) {
      choiceKey = key;
      choices.replaceChildren(...invocations.map((item, index) => new Option(
        `${index + 1} · ${item.capabilityId} · ${item.invokingCellExecutionId}`, item.rootExecutionId)));
    }
    choices.value = selected ?? ''; choices.disabled = invocations.length < 2;
    const invocation = invocations.find(item => item.rootExecutionId === selected);
    Object.assign(root.dataset, { childRoot: selected ?? '', parentRoot: input.parentGraph?.rootExecutionId ?? '', mode: input.playback ? 'replay' : 'live' });
    title.textContent = invocation ? `Invoked capability · ${invocation.capabilityId}` : 'Nested execution';
    controls.hidden = !invocation; identity.hidden = !invocation;
    viewport.hidden = true; receipts.hidden = true; inspection.hidden = true; retry.hidden = true;
    message.hidden = false;
    focusButton.textContent = focused ? 'Show both circuits' : 'Focus child';
    focusButton.setAttribute('aria-pressed', String(focused));
    if (!invocation) {
      descendants?.reset();
      root.dataset.state = 'waiting'; root.dataset.variant = ''; root.dataset.classification = '';
      status.textContent = run?.ambiguous ? 'Observation held' : closed ? 'No child observed' : 'Awaiting invocation';
      message.textContent = run?.ambiguous ? 'The retained run has an observation gap; nested identity is held.'
        : closed ? 'No nested invocation was observed in this run. The provider declaration does not establish child execution.'
        : 'ScenarioKernel.NodePlatform is declared. The child circuit appears when its invocation is observed.';
      return;
    }
    const ancestry = [...(input.ancestry ?? []), input.parentGraph.rootExecutionId];
    if (ancestry.includes(invocation.rootExecutionId)) {
      descendants?.reset(); root.dataset.state = 'held'; root.dataset.variant = ''; root.dataset.classification = '';
      status.textContent = 'Invocation lineage held';
      message.textContent = 'The child execution identity repeats an ancestor. Its circuit cannot be attributed safely.';
      return;
    }
    parentButton.disabled = !invokingNode(input.deck, input.parentGraph, invocation);
    identity.querySelector('pre').textContent = JSON.stringify({ runId: input.source.id, ...invocation,
      basis: 'Invocation and graph observed in this run; circuit layout read from current database declarations.' }, null, 2);
    if (!decks.has(selected)) load(invocation);
    const entry = decks.get(selected), graph = executionGraph(run, invocation.capabilityId, selected);
    if (entry.state !== 'ready' || !completeGraph(graph)) {
      root.dataset.state = entry.state === 'error' ? 'unavailable' : 'loading'; root.dataset.variant = ''; root.dataset.classification = '';
      status.textContent = entry.state === 'error' ? 'Circuit unavailable' : !completeGraph(graph) ? 'Awaiting child graph' : 'Loading circuit';
      message.textContent = entry.state === 'error' ? `Child circuit read failed: ${entry.error}`
        : !completeGraph(graph) ? closed ? 'The invocation was observed, but its complete graph was not retained. Child overlays are held.'
          : 'The child invocation is observed. Waiting for its captured execution graph.' : 'Reading the invoked capability’s circuit…';
      retry.hidden = entry.state !== 'error';
      pages.disabled = zooms.disabled = focusButton.disabled = true;
      return;
    }
    pages.disabled = zooms.disabled = focusButton.disabled = false;
    const linear = input.view === 'linear' && entry.deck.slides.some(slide => slide.blueprint?.role === 'scenario-linear');
    if (viewMode !== linear) { viewMode = linear; page = null; modelCache = {}; }
    if (entry.view?.linear !== linear) entry.view = { ...entry.deck, linear, slides: entry.deck.slides.filter(slide =>
      slide.blueprint?.role !== (linear ? 'scenario-blueprint' : 'scenario-linear')) };
    const deck = entry.view, scoped = scopeExecution(run, graph), playback = input.playback;
    const modelKey = `${selected}|${playback?.id ?? 'live'}|${playback ? '' : scoped.events.length}|${scoped.ended}`;
    if (modelCache.key !== modelKey || modelCache.deck !== deck) {
      modelCache = { key: modelKey, deck };
      try {
        const full = playback ? scopeExecution(playback.allSource, executionGraph(playback.allSource, invocation.capabilityId, selected)) : scoped;
        modelCache.timeline = playback ? replayTimeline(deck, full) : null;
        modelCache.model = buildTraversal(deck, full, modelCache.timeline);
      } catch (error) { modelCache.error = error.message; }
    }
    if (modelCache.error) {
      root.dataset.state = 'held'; root.dataset.variant = ''; root.dataset.classification = '';
      status.textContent = 'Replay held'; message.textContent = modelCache.error; return;
    }
    let view = traversalState(modelCache.model, { run: scoped,
      ...(playback ? { position: playback.timeline.start + playback.clock.position - modelCache.timeline.start } : {}) });
    if (!playback) {
      view = motion.update(modelCache.model, view, performance.now(), matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (motion.moving) hooks.schedule();
    } else motion.reset();
    const terminal = view.terminal;
    status.textContent = terminal?.kind === 'variant' ? `Child returned · ${terminal.variantId}` : terminal ? 'Child outcome evidence gap'
      : closed ? 'Child return not observed' : 'Child in progress';
    root.dataset.state = terminal?.kind ?? (closed ? 'missing-return' : 'running');
    root.dataset.variant = terminal?.variantId ?? '';
    root.dataset.classification = terminal?.classification ?? '';
    message.hidden = !terminal || terminal.kind === 'variant';
    if (!message.hidden) message.textContent = terminal.detail ?? terminal.code;
    if (follow && view.sceneId) page = view.sceneId;
    const slide = deck.slides.find(item => item.id === page) ?? deck.slides.find(item => ['scenario-linear', 'scenario-blueprint'].includes(item.blueprint?.role)) ?? deck.slides[0];
    page = slide.id;
    if (pages.dataset.deck !== `${selected}|${linear}`) {
      pages.dataset.deck = `${selected}|${linear}`;
      pages.replaceChildren(...deck.slides.map(item => new Option(item.title, item.id)));
    }
    pages.value = page; followInput.checked = follow;
    viewport.hidden = false; receipts.hidden = false;
    const size = surface(slide), width = viewport.clientWidth || 900;
    const scale = combined || zoom === 'fit' ? width / size.w : Math.max(width / size.w, width / 960 * Number(zoom));
    const top = combined ? nestedContentTop(slide) : 0;
    Object.assign(viewer.style, { width: `${size.w * scale}px`, height: `${size.h * scale}px`, marginTop: `${-top * scale}px` });
    viewer.dataset.contentTop = String(top);
    renderCircuitViewer(viewer, deck, slide, view, { run: scoped, overlay: input.overlay,
      selectedNode: component, selectNode: id => { component = id; render(); },
      selectSlide: id => { page = id; follow = false; render(); },
      selectTarget: target => { if (target.kind === 'slide') { page = target.id; follow = false; }
        else component = target.kind === 'scenario' ? `scenario-call:${target.id}` : target.id; render(); },
      mode: playback ? `Replay ${playback.clock.rate}×` : 'Live', paused: playback?.clock.paused,
      executionState: terminal?.kind === 'variant' ? 'Child returned' : terminal ? 'Outcome evidence gap' : closed ? 'Return not observed' : 'Child running', playbackId: playback?.id });
    receipts.textContent = `${playback ? 'Captured replay' : closed ? 'Retained receipts' : 'Live receipts'} · ${scoped.cells.size} cell / ${scoped.edges.size} edge observations · ${status.textContent}`;
    // The same live renderer continues down each observed invocation. Every
    // level consumes the owning run and keeps its immediate parent/call site.
    if (supportsNestedExecution(entry.deck) || nestedInvocations(run, graph.rootExecutionId).length) {
      descendants ??= createNestedCircuit(branch, { schedule: hooks.schedule, location: hooks.location, surface: root,
        focus(id) { component = id; follow = false;
          page = modelCache.deck.slides.find(item => [...(item.blueprint?.glyphs ?? []), ...(item.blueprint?.boundaryGlyphs ?? [])]
            .some(glyph => glyph.nodeId === id))?.id ?? page;
          render(); } });
      descendants.update({ ...input, deck: entry.deck, parentGraph: graph, parentTerminal: terminal, observedRun: run, ancestry });
    } else descendants?.reset();
    if (component) {
      inspection.hidden = false;
      const facts = view.evidence.nodes.get(component) ?? [], activity = view.phases.get(component);
      const signature = `${selected}|${component}|${scoped.events.length}|${activity?.phase}`;
      if (inspectionKey !== signature) {
        inspectionKey = signature;
        const node = deck.nodes.find(item => item.id === component) ?? { id: component };
        inspection.replaceChildren(el('h4', { text: node.label ?? component }),
          el('p', { text: `${activity?.phase ?? 'unobserved'} · ${activity?.basis ?? 'No matching child receipt'}` }),
          details('Own child cell testimony', facts), details('Declared child component', node));
      }
    }
  }

  return {
    update(next) {
      if (owner && (owner !== next.runId || ownerRoot !== next.parentGraph?.rootExecutionId)) {
        const pending = requestedOwner && requestedOwner === next.runId ? requested : null;
        reset(); requested = pending; requestedOwner = pending ? next.runId : null;
      }
      input = next; owner = next.runId; ownerRoot = next.parentGraph?.rootExecutionId; render();
    },
    reset,
    observed: prefixRun,
    request(id, runId) { requested = id || null; requestedOwner = runId ?? null; },
    select,
    show(id) { select(id); root?.scrollIntoView({ block: 'start', behavior: 'smooth' }); },
    selection: () => requested ?? selected
  };
}
