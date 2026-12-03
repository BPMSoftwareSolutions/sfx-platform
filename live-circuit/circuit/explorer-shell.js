// Web and desktop share the same client-owned landmarks and controls. Explorer
// is the capability console: its trail and toolbar, the run strip, the circuit
// and the lens that opens beneath it. The run strip always offers the two ways
// to start a run: this capability from its input contract, or an objective the
// universal capability routes. Panels with their own controllers (Observe, the
// run report, run history, evidence and declared detail) are mounted once in
// the dock. The lens shows each one at the level it belongs to and returns it
// to the dock when that level closes.
import { el } from './dom.js';

export function mountPane(root, landmark, slots) {
  const pane = el(landmark, { class: 'region region-' + root.dataset.region });
  const hosts = new Map();
  for (const [name, controls] of Object.entries(slots)) {
    const host = el('div', { class: 'region-slot', 'data-slot': name }, controls());
    pane.append(host);
    hosts.set(name, host);
  }
  root.replaceChildren(pane);
  return hosts;
}

const svg = 'http://www.w3.org/2000/svg';
export function icon(name) {
  const node = document.createElementNS(svg, 'svg'), use = document.createElementNS(svg, 'use');
  node.setAttribute('class', 'wb-i wb-i-sm'); node.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#i-' + name); node.append(use);
  return node;
}
const runButton = (id, glyph, label) => el('button', { id, type: 'button', class: 'cm-run-act', disabled: '', title: label },
  [icon(glyph), el('span', { class: 'cm-run-label', text: label })]);
// A panel the lens can show: a heading glyph and words, and its body.
const panel = (name, label, glyph, body) => el('section', { class: 'cm-panel', 'data-panel': name, 'aria-label': label },
  [el('h3', { class: 'cm-set-head cm-panel-head' }, [icon(glyph), el('span', { text: label })]), ...body]);

export function consoleSlots() {
  const scenario = el('label', { class: 'cm-scenario', id: 'scenario-choice', hidden: '' }, [icon('route'),
    el('span', { class: 'cm-visually-hidden', text: 'Scenario' }), el('select', { id: 'scenario', 'aria-label': 'Scenario' })]);
  // Start a run: the open capability from its input, or the universal
  // capability's objective composer (typed or dictated), which Explorer follows.
  const objectiveInput = el('textarea', { id: 'objective-input', rows: '1', spellcheck: 'true', autocomplete: 'off', 'aria-label': 'Objective',
    placeholder: 'Or describe an objective: the universal capability picks a capability and runs it' });
  const mic = el('button', { class: 'objective-mic', id: 'objective-mic', type: 'button', 'aria-pressed': 'false', title: 'Start dictation', 'aria-label': 'Start dictation' }, [icon('mic')]);
  const start = el('div', { class: 'cm-run-start', role: 'group', 'aria-label': 'Start a run' }, [
    el('button', { id: 'run-capability', type: 'button', class: 'cm-btn cm-btn-primary cm-run-capability', disabled: '',
      title: 'Open this capability’s input and run it' }, [icon('play'), el('span', { text: 'Run this capability' })]),
    el('form', { class: 'objective-row', id: 'objective-form', 'aria-label': 'Start from an objective' }, [
      el('span', { class: 'objective-glyph', title: 'Objective' }, [icon('target')]),
      el('div', { class: 'objective-field' }, [objectiveInput, el('span', { class: 'voice-status', id: 'objective-voice-status', 'aria-live': 'polite', text: 'Voice ready' })]),
      mic, el('button', { class: 'cm-btn cm-btn-primary objective-run', id: 'objective-run', type: 'submit', text: 'Run' })]),
    el('div', { class: 'objective-status', id: 'objective-run-status', role: 'status', 'aria-live': 'polite' })]);
  const playback = el('div', { class: 'cm-run-play', role: 'group', 'aria-label': 'Playback' }, [
    scenario,
    el('strong', { id: 'mode', class: 'mode live', text: 'Live receipts' }),
    runButton('replay', 'replay', 'Replay latest run'),
    runButton('pause', 'pause', 'Pause'),
    runButton('step', 'step-fwd', 'Step'),
    // The replay slider sits with the controls it drives, mounted before any run.
    el('input', { id: 'replay-seek', class: 'cm-run-seek', type: 'range', min: '0', max: '0', step: '1', value: '0', disabled: '', 'aria-label': 'Seek replay' }),
    el('label', { class: 'cm-run-speed' }, [icon('stopwatch'), el('span', { class: 'cm-visually-hidden', text: 'Speed' }), el('select', { id: 'speed', 'aria-label': 'Replay speed' })]),
    runButton('live', 'signal', 'Return to live'),
    el('span', { id: 'cursor', class: 'cm-run-cursor', role: 'status' }),
    el('button', { id: 'cm-theme', type: 'button', class: 'cm-run-act', title: 'Light / dark', 'aria-label': 'Light / dark' }, [icon('eye')])]);
  const run = el('div', { class: 'cm-run' }, [start, playback]);
  return {
    'console-bar': () => [el('div', { id: 'cm-bar' })],
    'run-strip': () => [run],
    circuit: () => [el('div', { id: 'cm-map', 'aria-live': 'off' })],
    lens: () => [el('section', { id: 'cm-lens', tabindex: '-1', 'aria-label': 'Component' })],
    dock: () => [el('div', { id: 'cm-dock', hidden: '' }, dockPanels())],
    'status-bar': () => [el('footer', { class: 'cm-status', id: 'status', role: 'status', text: 'Ready to read a capability.' })]
  };
}

function dockPanels() {
  // Observe: the declared input contract writes the JSON that is submitted.
  const observe = panel('observe', 'Run with this input', 'play', [
    el('p', { id: 'payload-contract', class: 'cm-note', text: 'Select a capability to load its input contract.' }),
    el('div', { id: 'payload-fields', class: 'input-fields' }),
    el('label', { class: 'json-label', for: 'payload', text: 'Input JSON · submitted as written; the fields above edit it' }),
    el('textarea', { id: 'payload', class: 'cm-input', spellcheck: 'false', placeholder: 'Enter the capability’s JSON input' }),
    el('div', { class: 'cm-actions' }, [
      el('button', { id: 'observe', class: 'cm-btn cm-btn-primary', type: 'button', disabled: '', text: 'Observe' }),
      el('button', { id: 'payload-template', class: 'cm-btn', type: 'button', disabled: '', text: 'Reset to contract template' })]),
    el('div', { id: 'observe-status', role: 'status', 'aria-live': 'polite' }),
    el('div', { class: 'cm-actions' }, [
      el('a', { id: 'observe-sign-in', class: 'cm-btn', hidden: '', text: 'Sign in' }),
      el('button', { id: 'observe-resume', class: 'cm-btn', type: 'button', hidden: '', text: 'Resume observation' }),
      el('button', { id: 'observe-external', class: 'cm-btn', type: 'button', hidden: '', text: 'Follow external runs' })]),
    el('details', { id: 'observe-result', hidden: '' }, [el('summary', { text: 'API result' }), el('pre', { id: 'observe-output' })]),
    el('details', {}, [el('summary', { text: 'Declared input schema' }), el('pre', { id: 'payload-schema' })])]);

  const lines = panel('run-lines', 'Observer', 'signal', [el('div', { class: 'run-lines' }, [
    el('span', {}, [el('span', { id: 'observer-status', text: 'Observer connecting' }), ' · ', el('span', { id: 'run' })]),
    el('span', { id: 'flow-basis' })])]);
  const report = panel('run-report', 'Last run', 'receipt', [el('section', { id: 'run-report', 'aria-label': 'Run report' })]);
  const timing = panel('timing', 'Where its time went', 'timeline', [
    el('section', { id: 'invocation-timeline', 'aria-label': 'Invocation timing', hidden: '' }),
    el('section', { id: 'run-steps', 'aria-label': 'Execution steps' })]);
  const invoked = panel('invocations', 'Capabilities it invoked', 'nest', [el('div', { id: 'cm-invocations' })]);
  // Runs across the estate, of any capability: open one by its ID, or pick it
  // from the live channel or the estate's retained activity.
  const history = panel('runs-history', 'Runs across the estate', 'history', [
    el('form', { id:'open-recorded-run', class:'cm-actions' }, [
      el('label', { for:'recorded-run-id', text:'Run ID' }),
      el('input', { id:'recorded-run-id', class:'cm-input', required:'', pattern:'[a-zA-Z0-9\\-]+', autocomplete:'off', placeholder:'Any run, of any capability' }),
      el('button', { type:'submit', class:'cm-btn', text:'Open run' })]),
    el('p', { class: 'cm-note', id: 'recorded-run-status', role: 'status', 'aria-live': 'polite' }),
    el('p', { class: 'cm-note', id: 'runs-storage' }),
    el('div', { class: 'cm-actions' }, [
      el('label', { class: 'check' }, [el('input', { type: 'checkbox', id: 'runs-all' }), 'All capabilities']),
      el('button', { id: 'runs-earlier', class: 'cm-btn', type: 'button', text: 'Earlier 24 hours' }),
      el('button', { id: 'runs-later', class: 'cm-btn', type: 'button', text: 'Later 24 hours', disabled: '' }),
      el('button', { id: 'runs-refresh', class: 'cm-btn', type: 'button', text: 'Refresh runs' })]),
    el('div', { id: 'runs-list' })]);
  const testimony = panel('testimony', 'Verification and testimony', 'verified', [
    el('div', { class: 'evidence-grid' }, [el('section', { id: 'verification' }), el('section', { id: 'inventory' })])]);
  const evidence = panel('component-evidence', 'Captured evidence', 'eye', [
    el('section', { id: 'inspector', 'aria-label': 'Observed component', hidden: '' }),
    el('section', { id: 'component-evidence', 'aria-label': 'Captured component evidence' })]);
  const declaration = panel('declaration', 'Declaration', 'database', [
    el('section', { id: 'declaration-detail', 'aria-label': 'Component authority' })]);

  const requested = panel('requested', 'Objective run', 'target', [
    el('section', { id: 'requested-capabilities', class: 'requested-strip', 'aria-label': 'Requested capabilities', hidden: '' }),
    el('div', { class: 'summary-strip', id: 'summary-strip', hidden: '' })]);
  return [requested, observe, lines, report, timing, invoked, history, testimony, evidence, declaration];
}

export function headerSlots() {
  const brand = el('a', { class: 'brand', href: '/circuit/home', 'aria-label': 'SFX Live Circuit Platform home' });
  brand.append(el('img', { src: '/circuit/assets/sfx-logo-wordmark.png', alt: 'SFX' }), el('span', { class: 'divider' }), el('span', { class: 'label', text: 'Live Circuit Platform' }));
  const nav = el('span', { class: 'site-nav' }, [el('a', { href: '/circuit/home', text: 'Home' })]);
  nav.append(el('a', { href: '/circuit/explorer', text: 'Explorer', 'aria-current': 'page' }));
  return {
    brand: () => [brand],
    'primary-navigation': () => [nav],
    'environment-label': () => [el('span', { class: 'env', id: 'env', hidden: '' })],
    'identity-session-mount': () => [el('span', { id: 'identity' })]
  };
}
