// Web and desktop share the same client-owned landmarks and controls. Explorer
// is the capability console: its trail and toolbar, the run strip, the circuit
// and the lens that opens beneath it. The run strip is the console's page
// (pages/run-strip.json), drawn into its landmark by the console before any read:
// it always offers the two ways to start a run, this capability from its input
// contract or an objective the universal capability routes. Panels with their own
// controllers (Observe, the objective run, captured evidence and declared detail)
// are mounted once in the dock. The lens shows each one at the level it belongs
// to and returns it to the dock when that level closes.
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
// A panel the lens can show: a heading glyph and words, and its body.
const panel = (name, label, glyph, body) => el('section', { class: 'cm-panel', 'data-panel': name, 'aria-label': label },
  [el('h3', { class: 'cm-set-head cm-panel-head' }, [icon(glyph), el('span', { text: label })]), ...body]);

// The run strip first, under the shell's trail row, as it stands over the experience too; then the console's toolbar.
export function consoleSlots() {
  return {
    'run-strip': () => [],
    'console-bar': () => [el('div', { id: 'cm-bar' })],
    // The canvas, which takes focus for the camera's keys, and the camera's controls over its lower right, on the
    // stage that full screen puts on the whole screen.
    circuit: () => [el('div', { id: 'cm-stage' }, [el('div', { id: 'cm-map', 'aria-live': 'off', tabindex: '-1' }),
      el('div', { id: 'cm-camera', 'data-camera': '', hidden: '' })])],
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

  const evidence = panel('component-evidence', 'Captured evidence', 'eye', [
    el('section', { id: 'inspector', 'aria-label': 'Observed component', hidden: '' }),
    el('section', { id: 'component-evidence', 'aria-label': 'Captured component evidence' })]);
  const declaration = panel('declaration', 'Declaration', 'database', [
    el('section', { id: 'declaration-detail', 'aria-label': 'Component authority' })]);

  const requested = panel('requested', 'Objective run', 'target', [
    el('section', { id: 'requested-capabilities', class: 'requested-strip', 'aria-label': 'Requested capabilities', hidden: '' }),
    el('div', { class: 'summary-strip', id: 'summary-strip', hidden: '' })]);
  return [requested, observe, evidence, declaration];
}

export function headerSlots() {
  const brand = el('a', { class: 'brand', href: '/circuit/home', 'aria-label': 'SFX Live Circuit Platform home' });
  brand.append(el('img', { src: '/circuit/assets/sfx-logo-wordmark.png', alt: 'SFX' }), el('span', { class: 'divider' }), el('span', { class: 'label', text: 'Live Circuit Platform' }));
  const nav = el('span', { class: 'site-nav' }, [el('a', { href: '/circuit/home', text: 'Home' })]);
  nav.append(el('a', { href: '/circuit/explorer', text: 'Explorer', 'aria-current': 'page' }),
    el('a', { href: '/circuit/ontology/findings', text: 'Ontology' }));
  return {
    brand: () => [brand],
    'primary-navigation': () => [nav],
    'environment-label': () => [el('span', { class: 'env', id: 'env', hidden: '' })],
    'identity-session-mount': () => [el('span', { id: 'identity' })]
  };
}
