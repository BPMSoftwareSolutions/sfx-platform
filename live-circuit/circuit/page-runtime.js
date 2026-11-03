import { workspaceUrl } from './workspace-url.mjs';
// The declarative-page runtime for the Live Circuit shell.
//
// Adapter context contract (page-runtime -> ui-components, one shape for every
// UI_COMPONENTS entry):
//   { sources, document, resolve(binding), dispatch(actionId, scope), safeUrl, icon? }
//   sources   resolved source records keyed by sourceId: { ok, status, body, error }
//   document  the served ui-page.v1 declaration
//   resolve   a component binding (literal | read | session | release | route) to its value;
//             a read binding may project its value through a declared `map`
//   dispatch  an action id and resolution scope; the runtime resolves the action's
//             input bindings and performs the admitted dispatch
//   safeUrl   admits a same-origin path or an http/https absolute URL, else null
//   icon      optional inline SVG helper; the shell does not provide one at v1
//
// An action input may nest bindings inside plain objects, so an observe input can
// carry the signed-in caller from the session source beside form values. Inside a
// nested object only a record made of binding keys is a binding; any other record
// is data. An observe action that names a `result` slot follows the run it admitted
// on its event stream and reads its output once; sections read that output through
// the page-local `run` source and may be gated on it with `when.result`. Opening or
// re-rendering a page never admits a run and never polls.
//
// A declaration never executes: text renders through textContent, URLs through
// safeUrl, and a local action never fetches. A failure renders content, never a
// blank section.
import { UI_COMPONENTS } from './ui-components.js';
import { json, signOut } from './site.js';
import { readEventStream } from './observe-panel.js';

// The deployed shell registry (the client copy of the observer's uiRegistry
// manifest). Kinds, actions, sources and limits change only with a shell deploy.
const UI_REGISTRY = {
  contractId: 'ui-registry.v1',
  shell: { routeHostVersion: '1', pageContractVersions: ['ui-page.v1', 'ui-page-definition.v1', 'ui-layout.v1', 'ui-component.v1'] },
  components: [
    { kind: 'hero', version: 1 }, { kind: 'section', version: 1 }, { kind: 'text', version: 1 },
    { kind: 'heading', version: 1 }, { kind: 'stat', version: 1 }, { kind: 'card', version: 1 },
    { kind: 'card-list', version: 1 }, { kind: 'list', version: 1 }, { kind: 'media.figure', version: 1 },
    { kind: 'notice', version: 1 }, { kind: 'table', version: 1 }, { kind: 'field-list', version: 1 },
    { kind: 'disclosure', version: 1 }, { kind: 'badge', version: 1 }, { kind: 'status-chip', version: 1 },
    { kind: 'tabs', version: 1 }, { kind: 'timeline', version: 1 }, { kind: 'form', version: 1 },
    { kind: 'media.gallery', version: 1 }, { kind: 'code', version: 1 }, { kind: 'chart', version: 1 }
  ],
  actions: [
    { kind: 'navigate', dispatchClass: 'local', inputs: [] },
    { kind: 'select', dispatchClass: 'local', inputs: [] },
    { kind: 'session', dispatchClass: 'session-post', inputs: ['intent', 'return'] },
    { kind: 'observe', dispatchClass: 'session-post', inputs: ['subject', 'namespace', 'input'] },
    { kind: 'objective', dispatchClass: 'session-post', inputs: ['objective'] },
    { kind: 'playback', dispatchClass: 'local', inputs: [] },
    { kind: 'view', dispatchClass: 'local', inputs: [] },
    { kind: 'toggle', dispatchClass: 'local', inputs: [] },
    { kind: 'pane', dispatchClass: 'local', inputs: [] },
    { kind: 'copy/download', dispatchClass: 'local', inputs: [] },
    { kind: 'stage-change', dispatchClass: 'local', inputs: [] },
    { kind: 'refresh', dispatchClass: 'read', inputs: [] }
  ],
  sources: [
    { sourceId: 'catalog', reader: 'catalog', route: '/workspace/circuits' },
    { sourceId: 'scenario', reader: 'scenario', route: '/workspace/circuits/{capabilityId}/scenario' },
    { sourceId: 'details', reader: 'details', route: '/workspace/circuits/{capabilityId}/details' },
    { sourceId: 'provider-inspection', reader: 'provider-inspection', route: '/workspace/provider-inspection' },
    { sourceId: 'session', reader: 'session', route: '/workspace/session' },
    { sourceId: 'release', reader: 'release', route: '/healthz' },
    { sourceId: 'crosswalk', reader: 'crosswalk', route: '/workspace/crosswalks/{crosswalkId}' },
    // The output of a run an observe action on this page admitted, by its result slot.
    // It has no route: nothing reads it when the page opens.
    { sourceId: 'run', reader: 'run', route: null }
  ],
  limits: { maximumSources: 8 }
};

const COMPONENT_BINDINGS = new Set(['literal', 'read', 'session', 'release', 'route']);
const SCOPE_BINDINGS = new Set(['literal', 'route', 'event', 'form', 'row', 'source']);
const EVENT_NAMES = new Set(['load', 'click', 'submit', 'change', 'select', 'seek', 'toggle']);
const WHEN_STATES = new Set(['signed-in', 'signed-out', 'any']);
const LOCAL_KINDS = new Set(['navigate', 'select', 'playback', 'view', 'toggle', 'pane', 'copy/download', 'stage-change']);
const UNRESOLVED = Symbol('unresolved');
// Inside a nested input object only a record made of these keys is a binding, so a
// data member such as { source: 'manual', description: '…' } stays data. Wrap a
// data record that consists of binding keys alone in { literal }.
const BINDING_KEYS = new Set(['kind', 'literal', 'value', 'route', 'name', 'param', 'key', 'event', 'form', 'as', 'optional',
  'row', 'source', 'reader', 'sourceId', 'pointer', 'input', 'result']);
const FORM_VALUE_KINDS = new Set(['text', 'number', 'list', 'json', 'base64', 'file-name', 'media-type']);
const WHEN_KEYS = new Set(['session', 'result', 'pointer', 'equals', 'oneOf']);
const MAX_INPUT_DEPTH = 8;
const MAX_FILE_BYTES = 8 * 1024 * 1024;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// A binding is an object naming exactly one admitted scope or component kind; a
// plain value (or an object of literals) passes through untouched. An explicit
// `reader` without a kind is the read binding's authoring shorthand.
function declarationBinding(value) {
  if (!isRecord(value)) return null;
  if (typeof value.kind === 'string') return value.kind;
  const names = [];
  for (const key of Object.keys(value)) if (SCOPE_BINDINGS.has(key) || COMPONENT_BINDINGS.has(key)) names.push(key);
  if (typeof value.reader === 'string' && !names.length) names.push('read');
  return names.length === 1 ? names[0] : null;
}

// The rendering-safety URL gate: a same-origin relative path or an http/https
// absolute URL passes unchanged, everything else (javascript:, data:, any other
// scheme, protocol-relative or backslash paths, control characters) is refused.
export function safeUrl(value) {
  if (typeof value !== 'string') return null;
  const candidate = value.trim();
  if (!candidate || /[\u0000-\u001f\u007f]/.test(candidate)) return null;
  if (candidate.includes('\\') || candidate.startsWith('//')) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    if (!/^https?:\/\//i.test(candidate)) return null;
    try {
      const url = new URL(candidate);
      if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname) return null;
      return candidate;
    } catch { return null; }
  }
  return candidate;
}

function pointerValue(value, pointer) {
  if (pointer == null || pointer === '') return { found: true, value };
  if (typeof pointer !== 'string' || !pointer.startsWith('/')) return { found: false };
  let current = value;
  for (const part of pointer.slice(1).split('/')) {
    const segment = part.replace(/~1/g, '/').replace(/~0/g, '~');
    if (Array.isArray(current)) {
      if (!/^(0|[1-9][0-9]*)$/.test(segment) || Number(segment) >= current.length) return { found: false };
      current = current[Number(segment)];
    } else if (isRecord(current) && Object.prototype.hasOwnProperty.call(current, segment)) {
      current = current[segment];
    } else return { found: false };
  }
  return { found: true, value: current };
}

// A binding at the top of an action input keeps its authoring shorthand; inside a
// nested object a record is a binding only when every key is a binding key.
function inputBinding(value, depth) {
  if (!isRecord(value)) return null;
  const name = declarationBinding(value);
  if (name == null || depth === 0) return name;
  return Object.keys(value).every(key => BINDING_KEYS.has(key)) ? name : null;
}

// Every binding in one action input member, with its path, depth first.
function inputBindings(value, path, depth = 0, found = []) {
  if (depth > MAX_INPUT_DEPTH) { found.push({ path, tooDeep: true }); return found; }
  if (Array.isArray(value)) {
    value.forEach((item, index) => inputBindings(item, `${path}[${index}]`, depth + 1, found));
    return found;
  }
  if (!isRecord(value)) return found;
  const name = inputBinding(value, depth);
  if (name != null) { found.push({ path, name, binding: value }); return found; }
  for (const [key, item] of Object.entries(value)) inputBindings(item, `${path}.${key}`, depth + 1, found);
  return found;
}

// A submitted form field as its declared value kind. A file field reads the chosen
// file as base64, its name or its media type; an empty optional field is omitted.
export async function formValue(raw, as = 'text', optional = false) {
  if (as === 'base64' || as === 'file-name' || as === 'media-type') {
    const file = raw !== null && typeof raw === 'object' && typeof raw.arrayBuffer === 'function' ? raw : null;
    if (!file || !file.size) return optional ? undefined : UNRESOLVED;
    if (as === 'file-name') return String(file.name ?? '');
    if (as === 'media-type') return String(file.type || 'application/octet-stream');
    if (file.size > MAX_FILE_BYTES) return UNRESOLVED;
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    return btoa(binary);
  }
  const text = raw === undefined || raw === null ? '' : String(raw);
  if (text.trim() === '' && optional) return undefined;
  if (as === 'number') {
    const number = text.trim() === '' ? NaN : Number(text);
    return Number.isFinite(number) ? number : UNRESOLVED;
  }
  if (as === 'json') { try { return JSON.parse(text); } catch { return UNRESOLVED; } }
  return text;
}

// A read value projected through a declared map. The template is built from
// pointers ('/a/b'), plain text, literals ({ literal }), lists ({ pointer, field?,
// join?, default?, encode? }), concatenations ({ concat: [template, ...] }) and
// nested records. An array maps element by element. encode: 'uri' encodes a text
// or number value as a URI component; a concatenation is text only when every
// part is text or a number, so a missing part never yields a partial link.
export function projectMap(value, template) {
  if (Array.isArray(value)) return value.map(item => projectTemplate(item, template, 0));
  return projectTemplate(value, template, 0);
}

function projectTemplate(item, template, depth) {
  if (depth > MAX_INPUT_DEPTH) return undefined;
  if (typeof template === 'string') {
    if (!template.startsWith('/')) return template;
    const found = pointerValue(item, template);
    return found.found ? found.value : undefined;
  }
  if (Array.isArray(template)) return template.map(entry => projectTemplate(item, entry, depth + 1));
  if (!isRecord(template)) return template;
  const keys = Object.keys(template);
  if (keys.length === 1 && keys[0] === 'literal') return template.literal;
  if (keys.length === 1 && keys[0] === 'concat' && Array.isArray(template.concat)) {
    const parts = template.concat.map(entry => projectTemplate(item, entry, depth + 1));
    return parts.every(part => typeof part === 'string' || typeof part === 'number') ? parts.join('') : undefined;
  }
  if (typeof template.pointer === 'string' && keys.every(key => ['pointer', 'field', 'join', 'default', 'encode'].includes(key))) {
    const found = pointerValue(item, template.pointer);
    let value = found.found && found.value !== null ? found.value : template.default;
    if (Array.isArray(value) && typeof template.field === 'string') value = value.map(entry => isRecord(entry) ? entry[template.field] : entry);
    if (Array.isArray(value) && typeof template.join === 'string')
      value = value.filter(entry => entry !== undefined && entry !== null && entry !== '').map(String).join(template.join);
    if (template.encode === 'uri' && (typeof value === 'string' || typeof value === 'number')) value = encodeURIComponent(String(value));
    return value;
  }
  return Object.fromEntries(keys.map(key => [key, projectTemplate(item, template[key], depth + 1)]));
}

// Whether a declaration value reads the run result in the given slot.
function readsSlot(value, slot, depth = 0) {
  if (depth > 16 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(item => readsSlot(item, slot, depth + 1));
  if ((value.reader === 'run' || value.source === 'run') && value.result === slot) return true;
  return Object.values(value).some(item => readsSlot(item, slot, depth + 1));
}

function validateInputBindings(input, sectionId, sources, refuse) {
  if (input == null) return;
  if (!isRecord(input)) { refuse('UI_DECLARATION_INVALID', sectionId, 'action.input must be an object.'); return; }
  for (const [member, root] of Object.entries(input)) {
    for (const { path: name, name: binding, binding: value, tooDeep } of inputBindings(root, member)) {
      if (tooDeep) { refuse('UI_DECLARATION_INVALID', sectionId, `The ${name} input nests deeper than ${MAX_INPUT_DEPTH} levels.`); continue; }
      if (!SCOPE_BINDINGS.has(binding)) { refuse('UI_DECLARATION_INVALID', sectionId, `The ${name} binding names the undeclared scope ${binding}.`); continue; }
      if (binding === 'source' && (typeof value.source !== 'string' || !sources.has(value.source)))
        refuse('UI_SOURCE_NOT_SUPPORTED', sectionId, `The ${name} binding names the undeclared source ${value.source ?? '(missing)'}.`);
      if (binding === 'source' && value.source === 'run' && (typeof value.result !== 'string' || !value.result))
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${name} binding reads a run result without naming its result slot.`);
      if (binding === 'route' && typeof (value.name ?? value.param ?? value.key) !== 'string')
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${name} route binding needs a param name.`);
      if (binding === 'form' && typeof value.form !== 'string')
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${name} form binding needs a field name.`);
      if (binding === 'form' && value.as != null && !FORM_VALUE_KINDS.has(value.as))
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${name} form binding declares the unknown value kind ${value.as}.`);
      if (binding === 'row' && typeof value.row !== 'string')
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${name} row binding needs a field name.`);
      if (binding === 'event' && typeof value.event !== 'string')
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${name} event binding needs a property name.`);
    }
  }
}

function hasScopeInput(action) {
  if (!isRecord(action.input)) return false;
  return Object.entries(action.input).some(([member, root]) => inputBindings(root, member)
    .some(found => found.name === 'event' || found.name === 'form' || found.name === 'row'));
}

function validateRoles(section, sectionId, adapter, sources, readers, refuse) {
  if (section.props != null && !isRecord(section.props)) { refuse('UI_DECLARATION_INVALID', sectionId, 'section.props must be an object.'); return; }
  if (section.bindings != null && !isRecord(section.bindings)) { refuse('UI_DECLARATION_INVALID', sectionId, 'section.bindings must be an object.'); return; }
  const roles = Array.isArray(adapter.supportedRoles) ? new Set(adapter.supportedRoles) : null;
  for (const role of Object.keys(section.props ?? {})) {
    if (roles && role !== 'id' && !roles.has(role))
      refuse('UI_COMPONENT_ROLE_UNSUPPORTED', sectionId, `The ${section.component?.kind ?? 'declared'} component does not support the ${role} role.`);
  }
  for (const [role, binding] of Object.entries(section.bindings ?? {})) {
    if (roles && role !== 'id' && !roles.has(role)) {
      refuse('UI_COMPONENT_ROLE_UNSUPPORTED', sectionId, `The ${section.component?.kind ?? 'declared'} component does not support the ${role} role.`);
      continue;
    }
    const name = declarationBinding(binding);
    if (name == null) continue;
    if (!COMPONENT_BINDINGS.has(name)) { refuse('UI_DECLARATION_INVALID', sectionId, `The ${role} binding kind ${name} is not admitted.`); continue; }
    if (name === 'read') {
      const reader = binding.reader ?? binding.source;
      if (typeof reader !== 'string' || (!readers.has(reader) && !sources.has(reader)))
        refuse('UI_SOURCE_NOT_SUPPORTED', sectionId, `The ${role} binding names the undeclared reader ${reader ?? '(missing)'}.`);
      if (binding.pointer != null && typeof binding.pointer !== 'string')
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${role} binding pointer must be a string.`);
      if (reader === 'run' && (typeof binding.result !== 'string' || !binding.result))
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${role} binding reads a run result without naming its result slot.`);
      if (binding.map != null && typeof binding.map !== 'string' && !isRecord(binding.map) && !Array.isArray(binding.map))
        refuse('UI_DECLARATION_INVALID', sectionId, `The ${role} binding map must be a record, a list or a pointer.`);
    }
    if (name === 'route') {
      const param = binding.name ?? binding.param ?? binding.key;
      if (typeof param !== 'string' || !param) refuse('UI_DECLARATION_INVALID', sectionId, `The ${role} route binding needs a param name.`);
    }
  }
}
// Validate one served page declaration against the deployed registry. Refusals
// are named and section-scoped where possible; rendering continues around them.
export function validatePage(declared, registry = UI_REGISTRY) {
  const refusals = [];
  const refuse = (code, sectionId, detail) => {
    const refusal = { code, detail };
    if (sectionId) refusal.sectionId = sectionId;
    refusals.push(refusal);
  };
  const finish = () => ({ ok: refusals.length === 0, refusals });
  if (!isRecord(declared)) { refuse('UI_DECLARATION_INVALID', null, 'The page declaration must be an object.'); return finish(); }

  const components = new Map((registry?.components ?? []).map(component => [component?.kind, component?.version]));
  const actions = new Map((registry?.actions ?? []).map(action => [action?.kind, action?.dispatchClass]));
  const sources = new Map((registry?.sources ?? []).map(source => [source?.sourceId, source]));
  const readers = new Set((registry?.sources ?? []).map(source => source?.reader));
  const maximumSources = Number.isFinite(registry?.limits?.maximumSources) ? registry.limits.maximumSources : 8;

  if (declared.sources != null && !Array.isArray(declared.sources)) refuse('UI_DECLARATION_INVALID', null, 'sources must be an array.');
  const declaredSources = Array.isArray(declared.sources) ? declared.sources : [];
  if (declaredSources.length > maximumSources) refuse('UI_DECLARATION_INVALID', null, `The page declares ${declaredSources.length} sources; the maximum is ${maximumSources}.`);
  for (const source of declaredSources) {
    if (!isRecord(source) || typeof source.sourceId !== 'string' || !source.sourceId) { refuse('UI_DECLARATION_INVALID', null, 'Every source needs a sourceId.'); continue; }
    const reader = source.reader ?? source.source ?? source.sourceId;
    if (!sources.has(source.sourceId) || !readers.has(reader)) refuse('UI_SOURCE_NOT_SUPPORTED', null, `The source ${source.sourceId} names an undeclared reader.`);
  }

  if (!Array.isArray(declared.sections)) { refuse('UI_DECLARATION_INVALID', null, 'The page declaration must carry a sections array.'); return finish(); }
  const sections = declared.sections;
  if (!sections.length && (declared.status === 'READ' || declared.status == null)) refuse('UI_DECLARATION_INVALID', null, 'A READ page must declare at least one section.');

  const actionsById = new Map();
  for (const section of sections) {
    if (!isRecord(section)) { refuse('UI_DECLARATION_INVALID', null, 'Every section must be an object.'); continue; }
    const sectionId = typeof section.sectionId === 'string' && section.sectionId ? section.sectionId : null;
    if (!sectionId) { refuse('UI_DECLARATION_INVALID', null, 'Every section needs a sectionId.'); continue; }
    if (section.actions != null && !Array.isArray(section.actions)) { refuse('UI_DECLARATION_INVALID', sectionId, 'section.actions must be an array.'); continue; }
    for (const action of section.actions ?? []) {
      if (!isRecord(action) || typeof action.actionId !== 'string' || !action.actionId) { refuse('UI_DECLARATION_INVALID', sectionId, 'Every action needs an actionId.'); continue; }
      if (actionsById.has(action.actionId)) { refuse('UI_DECLARATION_INVALID', sectionId, `The actionId ${action.actionId} is declared twice.`); continue; }
      const dispatchClass = actions.get(action.kind);
      if (!dispatchClass) refuse('UI_DECLARATION_INVALID', sectionId, `The action kind ${action.kind} is not deployed.`);
      else if (action.dispatchClass && action.dispatchClass !== dispatchClass) refuse('UI_DECLARATION_INVALID', sectionId, `The ${action.kind} action declares dispatchClass ${action.dispatchClass}; it must be ${dispatchClass}.`);
      if (action.result != null && (action.kind !== 'observe' || typeof action.result !== 'string' || !action.result))
        refuse('UI_DECLARATION_INVALID', sectionId, `Only an observe action names a result slot, as a non-empty string (${action.actionId}).`);
      validateInputBindings(action.input, sectionId, sources, refuse);
      actionsById.set(action.actionId, action);
    }
  }

  for (const section of sections) {
    if (!isRecord(section)) continue;
    const sectionId = typeof section.sectionId === 'string' && section.sectionId ? section.sectionId : null;
    if (!sectionId) continue;
    const kind = section.component?.kind;
    const deployedVersion = components.get(kind);
    const adapter = typeof kind === 'string' ? UI_COMPONENTS[kind] : null;
    if (typeof kind !== 'string' || deployedVersion == null || !adapter) {
      refuse('UI_COMPONENT_NOT_SUPPORTED', sectionId, `The component ${kind ?? '(missing)'} is not supported by the deployed shell.`);
    } else {
      if (section.component.version !== deployedVersion || (adapter.version != null && adapter.version !== deployedVersion))
        refuse('UI_COMPONENT_NOT_SUPPORTED', sectionId, `The component ${kind} declares version ${section.component.version}; the deployed version is ${deployedVersion}.`);
      validateRoles(section, sectionId, adapter, sources, readers, refuse);
    }
    if (section.when != null && (!isRecord(section.when) || (section.when.session != null && !WHEN_STATES.has(section.when.session))))
      refuse('UI_DECLARATION_INVALID', sectionId, 'when.session must be signed-in, signed-out or any.');
    else if (isRecord(section.when)) {
      const when = section.when;
      if (Object.keys(when).some(key => !WHEN_KEYS.has(key)))
        refuse('UI_DECLARATION_INVALID', sectionId, `when admits only ${[...WHEN_KEYS].join(', ')}.`);
      if (when.result != null && (typeof when.result !== 'string' || !when.result))
        refuse('UI_DECLARATION_INVALID', sectionId, 'when.result must name a result slot.');
      if (when.pointer != null && (typeof when.pointer !== 'string' || !when.pointer.startsWith('/') || when.result == null))
        refuse('UI_DECLARATION_INVALID', sectionId, 'when.pointer must be a JSON pointer into a named when.result.');
      if (when.oneOf != null && !Array.isArray(when.oneOf))
        refuse('UI_DECLARATION_INVALID', sectionId, 'when.oneOf must be a list.');
    }
    if (section.events != null && !Array.isArray(section.events)) { refuse('UI_DECLARATION_INVALID', sectionId, 'section.events must be an array.'); continue; }
    for (const event of section.events ?? []) {
      if (!isRecord(event) || !EVENT_NAMES.has(event.on)) { refuse('UI_DECLARATION_INVALID', sectionId, 'Every event needs an admitted on kind.'); continue; }
      const action = actionsById.get(event.actionId);
      if (!action) { refuse('UI_DECLARATION_INVALID', sectionId, `The event names the undeclared action ${event.actionId ?? '(missing)'}.`); continue; }
      if (event.on === 'load') {
        if (actions.get(action.kind) !== 'read') refuse('UI_DECLARATION_INVALID', sectionId, 'A load event may only emit a read action.');
        else if (hasScopeInput(action)) refuse('UI_ACTION_BINDING_UNRESOLVED', sectionId, `The load action ${action.actionId} reads a scope a load event never carries.`);
      }
    }
  }
  return finish();
}

function readRouteParams() {
  const params = new URLSearchParams();
  if (typeof location === 'undefined') return params;
  for (const [key, value] of new URLSearchParams(location.search ?? '')) params.set(key, value);
  const pathname = location.pathname ?? '';
  const segments = pathname.split('/').filter(Boolean);
  const slug = segments.length > 1 && segments[0] === 'circuit' ? segments[1] : segments[segments.length - 1];
  if (slug && !params.has('slug')) params.set('slug', slug);
  if (!params.has('path')) params.set('path', pathname);
  return params;
}

// Bind a page declaration to a root element. render() resolves the declared
// sources once (deduplicated, capped), paints content inside the client's root,
// attaches the declared events and fires load events once.
export async function createPageRuntime({ root, document: declared, navigate }) {
  const page = isRecord(declared) ? declared : {};
  const go = typeof navigate === 'function' ? navigate : url => { if (typeof location !== 'undefined') location.assign(url); };
  let records = new Map();
  let groups = new Map();
  let actionsById = new Map();
  let refusalsBySection = new Map();
  let loadFired = false;
  // Outputs of the runs this page's observe actions admitted, by result slot. They
  // live with the page; reopening the page starts without them.
  const runResults = new Map();
  const runGenerations = new Map();
  const statusLines = new Map();

  const context = {
    sources: {},
    document: page,
    resolve: binding => {
      const value = resolveComponentBinding(binding);
      return value === UNRESOLVED ? undefined : value;
    },
    dispatch: (actionId, scope) => dispatch(actionId, scope),
    safeUrl
  };

  const sectionsOf = () => (Array.isArray(page.sections) ? page.sections.filter(isRecord) : []);

  function stableInput(input) {
    if (input == null) return '';
    if (!isRecord(input)) return JSON.stringify(input);
    return JSON.stringify(Object.fromEntries(Object.keys(input).sort().map(key => [key, input[key]])));
  }

  function sourceUrl(route, input) {
    if (!isRecord(input)) return route;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(input)) {
      if (value == null) continue;
      params.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
    }
    return workspaceUrl(route, params);
  }

  function collectSourceRequests() {
    const plan = [];
    const byKey = new Map();
    const add = (sourceId, reader, input) => {
      const known = UI_REGISTRY.sources.find(source => source.sourceId === sourceId) ?? UI_REGISTRY.sources.find(source => source.sourceId === reader || source.reader === reader);
      if (!known?.route) return null;
      const key = `${known.sourceId}\u0000${stableInput(input)}`;
      if (byKey.has(key)) return byKey.get(key);
      const request = { sourceId: known.sourceId, reader: known.reader, route: known.route, input: input ?? null, key };
      byKey.set(key, request);
      plan.push(request);
      return request;
    };
    const addBinding = binding => {
      const name = declarationBinding(binding);
      if (name === 'read' || name === 'source') add(binding.source ?? binding.reader, binding.reader ?? binding.source, binding.input ?? null);
      else if (name === 'session') add('session', 'session', null);
      else if (name === 'release') add('release', 'release', null);
    };
    for (const source of Array.isArray(page.sources) ? page.sources : []) {
      if (!isRecord(source)) continue;
      add(source.sourceId, source.reader ?? source.source ?? source.sourceId, source.input ?? null);
    }
    for (const section of sectionsOf()) {
      for (const binding of Object.values(isRecord(section.bindings) ? section.bindings : {})) addBinding(binding);
      for (const action of Array.isArray(section.actions) ? section.actions : []) {
        if (!isRecord(action) || !isRecord(action.input)) continue;
        for (const [member, root] of Object.entries(action.input)) {
          for (const found of inputBindings(root, member)) if (found.binding) addBinding(found.binding);
        }
      }
    }
    if (sectionsOf().some(section => section.when?.session && section.when.session !== 'any')) add('session', 'session', null);
    return plan;
  }

  async function loadSources() {
    const plan = collectSourceRequests();
    const maximum = UI_REGISTRY.limits.maximumSources;
    records = new Map();
    await Promise.all(plan.slice(0, maximum).map(async request => {
      let record;
      try {
        const response = await json(sourceUrl(request.route, request.input));
        record = { ok: response.ok, status: response.status, body: response.body, error: response.ok ? null : `HTTP ${response.status}` };
      } catch (error) {
        record = { ok: false, status: 0, body: null, error: error?.message ?? 'The source could not be read.' };
      }
      records.set(request.key, { ...request, ...record });
    }));
    for (const request of plan.slice(maximum)) {
      records.set(request.key, { ...request, ok: false, status: 0, body: null, error: `The page declares more than ${maximum} sources.` });
    }
    context.sources = Object.fromEntries([...records.values()].map(record => [record.sourceId, { ok: record.ok, status: record.status, body: record.body, error: record.error }]));
  }

  function findRecord(binding) {
    const sourceId = binding?.source ?? binding?.reader ?? binding?.sourceId;
    if (typeof sourceId !== 'string' || !sourceId) return null;
    const wanted = stableInput(binding?.input ?? null);
    const candidates = [...records.values()].filter(record => record.sourceId === sourceId || record.reader === sourceId);
    return candidates.find(record => stableInput(record.input) === wanted) ?? candidates[0] ?? null;
  }

  function sessionState() {
    const candidates = [...records.values()].filter(record => record.sourceId === 'session');
    const record = candidates.find(candidate => candidate.ok) ?? candidates[0];
    return record?.ok ? record.body : null;
  }

  function resolveComponentBinding(binding) {
    if (!isRecord(binding)) return binding;
    const name = declarationBinding(binding);
    if (name == null) return binding;
    switch (name) {
      case 'literal': return 'value' in binding ? binding.value : binding.literal;
      case 'read': {
        let value;
        if ((binding.reader ?? binding.source) === 'run') {
          const result = runResults.get(binding.result);
          if (!result?.ok) return UNRESOLVED;
          value = result.body;
        } else {
          const record = findRecord(binding);
          if (!record?.ok) return UNRESOLVED;
          value = record.body;
        }
        if (binding.pointer != null) {
          const result = pointerValue(value, binding.pointer);
          if (!result.found) return UNRESOLVED;
          value = result.value;
        }
        return binding.map != null ? projectMap(value, binding.map) : value;
      }
      case 'session': {
        const record = findRecord({ source: 'session' });
        return record?.ok ? record.body : UNRESOLVED;
      }
      case 'release': {
        const record = findRecord({ source: 'release' });
        return record?.ok ? record.body : UNRESOLVED;
      }
      case 'route': {
        const param = binding.name ?? binding.param ?? binding.key;
        const params = readRouteParams();
        return typeof param === 'string' && params.has(param) ? params.get(param) : UNRESOLVED;
      }
      default: return UNRESOLVED;
    }
  }
  // A variant shows when its session state matches and, for when.result, once that
  // slot holds a run output (and the pointed value equals or is one of the given).
  function whenMatches(when, session) {
    if (!isRecord(when)) return true;
    const state = when.session ?? 'any';
    if (state === 'signed-in' && session?.authenticated !== true) return false;
    if (state === 'signed-out' && session?.authenticated !== false) return false;
    if (!WHEN_STATES.has(state)) return false;
    if (typeof when.result !== 'string') return true;
    const result = runResults.get(when.result);
    if (!result?.ok) return false;
    if (typeof when.pointer !== 'string') return true;
    const found = pointerValue(result.body, when.pointer);
    if (!found.found) return false;
    if (Object.prototype.hasOwnProperty.call(when, 'equals')) return found.value === when.equals;
    if (Array.isArray(when.oneOf)) return when.oneOf.includes(found.value);
    return found.value !== null && found.value !== undefined;
  }

  function failedDependencies(section) {
    const failed = [];
    const seen = new Set();
    for (const binding of Object.values(isRecord(section.bindings) ? section.bindings : {})) {
      const name = declarationBinding(binding);
      if (name !== 'read' && name !== 'session' && name !== 'release') continue;
      // A run output is absent until its action runs; that is not a failed read.
      if (name === 'read' && (binding.reader ?? binding.source) === 'run') continue;
      const record = name === 'read' ? findRecord(binding) : findRecord({ source: name });
      const sourceId = record?.sourceId ?? binding.source ?? binding.reader ?? name;
      if (record?.ok || seen.has(sourceId)) continue;
      seen.add(sourceId);
      failed.push(record ?? { sourceId, status: 0, error: 'not read' });
    }
    return failed;
  }

  function refusalNotice(refusal) {
    const node = document.createElement('p');
    node.className = 'panel';
    node.dataset.refusal = refusal.code;
    node.textContent = refusal.detail || refusal.code;
    return node;
  }

  function stateNotice(state, text) {
    const node = document.createElement('p');
    node.className = 'panel';
    node.dataset.state = state;
    node.textContent = text;
    return node;
  }

  function sourceNotice(record) {
    const code = typeof record.body?.error === 'string' && record.body.error ? ` ${record.body.error}` : '';
    return stateNotice('source-error', `The ${record.sourceId} source could not be read${record.status ? ` (HTTP ${record.status})` : ''}.${code}`);
  }

  function eventScope(domEvent) {
    const target = domEvent?.target;
    const scope = { event: domEvent ?? null, value: target?.value, form: null, row: null };
    const form = target?.form ?? (typeof target?.closest === 'function' ? target.closest('form') : null);
    if (form && typeof FormData !== 'undefined') scope.form = new FormData(form);
    const rowNode = typeof target?.closest === 'function' ? target.closest('[data-row]') : null;
    if (rowNode?.dataset?.row) {
      try { scope.row = JSON.parse(rowNode.dataset.row); } catch { scope.row = rowNode.dataset.row; }
    }
    return scope;
  }

  function findById(scopeNode, id) {
    for (const node of scopeNode.querySelectorAll('[id]')) if (node.id === id) return node;
    return null;
  }

  // A declared event without a target, or whose target is not rendered, listens on
  // its section; one listener per kind serves whichever variant is shown. A targeted
  // event listens on its element, attached again after each render of the section.
  function eventTarget(group, event) {
    return typeof event.target === 'string' ? findById(group.element, event.target) : null;
  }

  function fire(event, domEvent) {
    if (event.on === 'submit' && typeof domEvent.preventDefault === 'function') domEvent.preventDefault();
    void dispatch(event.actionId, eventScope(domEvent));
  }

  function attachSectionEvents(group) {
    for (const kind of EVENT_NAMES) {
      if (kind === 'load') continue;
      group.element.addEventListener(kind, domEvent => {
        for (const event of Array.isArray(group.current?.events) ? group.current.events : []) {
          if (isRecord(event) && event.on === kind && !eventTarget(group, event)) fire(event, domEvent);
        }
      });
    }
  }

  function attachTargetedEvents(group) {
    for (const event of Array.isArray(group.current?.events) ? group.current.events : []) {
      if (!isRecord(event) || event.on === 'load' || !EVENT_NAMES.has(event.on)) continue;
      const node = eventTarget(group, event);
      if (node) node.addEventListener(event.on, domEvent => fire(event, domEvent));
    }
  }

  function fireLoadEvents(sections) {
    for (const section of sections) {
      for (const event of Array.isArray(section.events) ? section.events : []) {
        if (isRecord(event) && event.on === 'load') void dispatch(event.actionId, null);
      }
    }
  }

  function resolveScopeBinding(binding, scope) {
    if (!isRecord(binding)) return binding;
    const name = declarationBinding(binding);
    if (name == null) return binding;
    switch (name) {
      case 'literal': return 'value' in binding ? binding.value : binding.literal;
      case 'route': {
        const param = binding.name ?? binding.param ?? binding.key;
        const params = readRouteParams();
        return typeof param === 'string' && params.has(param) ? params.get(param) : UNRESOLVED;
      }
      case 'event': {
        const field = binding.event;
        const target = scope?.event?.target;
        if (scope?.value !== undefined) return scope.value;
        if (field === 'value' && target?.value !== undefined) return target.value;
        if (target && field && target[field] !== undefined) return target[field];
        if (field && scope?.event && scope.event[field] !== undefined) return scope.event[field];
        return UNRESOLVED;
      }
      case 'form': {
        const form = scope?.form;
        if (!form) return UNRESOLVED;
        const field = String(binding.form);
        const isFormData = typeof FormData !== 'undefined' && form instanceof FormData;
        if (binding.as === 'list') return (isFormData ? form.getAll(field) : [].concat(form[field] ?? [])).map(String);
        const present = isFormData ? form.has(field) : Object.prototype.hasOwnProperty.call(form, field);
        if (!present) return binding.optional === true ? undefined : UNRESOLVED;
        return formValue(isFormData ? form.get(field) : form[field], binding.as ?? 'text', binding.optional === true);
      }
      case 'row': {
        const row = scope?.row;
        if (!isRecord(row)) return UNRESOLVED;
        const field = String(binding.row);
        return Object.prototype.hasOwnProperty.call(row, field) ? row[field] : UNRESOLVED;
      }
      case 'source': {
        // A run source reads an output this page already holds, such as a revision a
        // later step must present; an optional one is omitted while it is absent.
        const missing = binding.optional === true ? undefined : UNRESOLVED;
        const record = binding.source === 'run' ? runResults.get(binding.result) : findRecord(binding);
        if (!record?.ok) return missing;
        if (binding.pointer == null) return record.body;
        const result = pointerValue(record.body, binding.pointer);
        return result.found ? result.value : missing;
      }
      default: return UNRESOLVED;
    }
  }

  // A binding resolves in place; a plain record or list resolves member by member,
  // and a member an optional binding left empty is omitted.
  async function resolveInputValue(value, scope, depth) {
    if (Array.isArray(value)) {
      const items = [];
      for (const item of value) {
        const resolved = await resolveInputValue(item, scope, depth + 1);
        if (resolved === UNRESOLVED) return UNRESOLVED;
        if (resolved !== undefined) items.push(resolved);
      }
      return items;
    }
    if (!isRecord(value)) return value;
    if (inputBinding(value, depth) != null) return await resolveScopeBinding(value, scope);
    const record = {};
    for (const [key, item] of Object.entries(value)) {
      const resolved = await resolveInputValue(item, scope, depth + 1);
      if (resolved === UNRESOLVED) return UNRESOLVED;
      if (resolved !== undefined) record[key] = resolved;
    }
    return record;
  }

  async function resolveActionInputs(action, scope) {
    const inputs = {};
    for (const [name, value] of Object.entries(isRecord(action.input) ? action.input : {})) {
      const resolved = await resolveInputValue(value, scope, 0);
      if (resolved === UNRESOLVED) return UNRESOLVED;
      inputs[name] = resolved;
    }
    return inputs;
  }

  function currentPath() {
    if (typeof location === 'undefined') return '/circuit/home';
    return `${location.pathname ?? '/circuit/home'}${location.search ?? ''}`;
  }

  async function postRun(body, target) {
    try {
      const response = await fetch('/workspace/runs', {
        method: 'POST',
        credentials: 'same-origin',
        redirect: 'error',
        headers: { 'content-type': 'application/json',
          'idempotency-key': typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) },
        body: JSON.stringify(body)
      });
      if (!response.ok) {
        let detail = `The run was refused (HTTP ${response.status}).`;
        try { const parsed = await response.json(); if (typeof parsed?.error === 'string') detail = parsed.error; } catch { /* keep the status text */ }
        target.append(stateNotice('action-refused', detail));
        return null;
      }
      try { return await response.json(); } catch { return {}; }
    } catch (error) {
      target.append(stateNotice('action-refused', error?.message ?? 'The run could not be submitted.'));
      return null;
    }
  }

  function runHref(subject, namespace, runId) {
    const query = new URLSearchParams({ capability: subject, namespace: namespace ?? 'sidefx:capabilities', run: runId });
    return `/circuit/explorer?${query}`;
  }

  // One status line per result slot, kept with the section that started the run.
  function showRunStatus(slot, target, state, text, href) {
    let node = statusLines.get(slot)?.node;
    if (!node) { node = document.createElement('p'); node.className = 'panel run-status'; }
    node.dataset.state = state;
    node.replaceChildren(document.createTextNode(text));
    if (href) {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = 'Open this run on the circuit';
      node.append(' ', link);
    }
    statusLines.set(slot, { node, target });
    if (node.parentNode !== target) target.append(node);
  }

  function clearRunStatus(slot) {
    statusLines.get(slot)?.node.remove();
    statusLines.delete(slot);
  }

  // Follow the admitted run on its event stream to its end, then read its state and
  // output once. The latest run of a slot wins; nothing here polls.
  async function followRun(slot, runId, subject, namespace, target) {
    const generation = (runGenerations.get(slot) ?? 0) + 1;
    runGenerations.set(slot, generation);
    const current = () => runGenerations.get(slot) === generation;
    const href = runHref(subject, namespace, runId);
    const short = runId.slice(0, 8);
    showRunStatus(slot, target, 'running', `Running ${subject} · run ${short}`, href);
    try {
      const prefix = `/workspace/runs/${encodeURIComponent(runId)}`;
      const stream = await fetch(`${prefix}/events/stream?after=0`, { credentials: 'same-origin', redirect: 'error' });
      let ended = false;
      await readEventStream(stream, async kind => { if (kind === 'end') ended = true; });
      if (!current()) return;
      const run = await json(prefix);
      const output = await json(`${prefix}/output`);
      if (!current()) return;
      const state = run.ok ? run.body?.state : undefined;
      let body = output.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { /* the output is text */ } }
      runResults.set(slot, { ok: output.ok, status: output.status, body, runId, state });
      const outcome = output.ok && isRecord(body) && typeof body.status === 'string' ? ` · ${body.status}` : '';
      const unavailable = output.ok ? '' : ` · output unavailable (HTTP ${output.status})`;
      showRunStatus(slot, target, !output.ok || state === 'failed' ? 'failed' : 'completed',
        `${subject}${outcome} · ${state ?? (ended ? 'ended' : 'state unknown')} · run ${short}${unavailable}`, href);
      await rerenderSlot(slot);
    } catch (error) {
      if (!current()) return;
      showRunStatus(slot, target, 'failed', `${error?.message ?? 'The run could not be followed.'} Run ${short}.`, href);
    }
  }

  async function rerenderSlot(slot) {
    for (const group of groups.values()) {
      if (group.variants.some(section => section.when?.result === slot || readsSlot(section.bindings, slot) || readsSlot(section.props, slot)))
        await renderGroup(group);
    }
  }

  function bindingRefusal(target, action, field) {
    target.append(refusalNotice({ code: 'UI_ACTION_BINDING_UNRESOLVED', detail: `The ${action.kind} action ${action.actionId ?? ''} cannot resolve its ${field} binding.` }));
  }

  async function dispatchAction(action, inputs, target) {
    const pick = key => inputs[key] !== undefined ? inputs[key] : action[key];
    if (action.kind === 'navigate') {
      const url = safeUrl(pick('to'));
      if (!url) { bindingRefusal(target, action, 'to'); return; }
      go(url);
      return;
    }
    if (action.kind === 'session') {
      const intent = typeof pick('intent') === 'string' ? pick('intent') : 'sign-in';
      if (intent === 'sign-out') {
        await signOut();
        if (typeof location !== 'undefined') location.reload();
        return;
      }
      if (intent === 'continue') {
        const url = safeUrl(pick('return'));
        if (!url) { bindingRefusal(target, action, 'return'); return; }
        go(url);
        return;
      }
      go(`/circuit/login?return=${encodeURIComponent(currentPath())}`);
      return;
    }
    if (action.kind === 'refresh') { await render(); return; }
    if (action.kind === 'observe') {
      const subject = pick('subject');
      if (typeof subject !== 'string' || !subject) { bindingRefusal(target, action, 'subject'); return; }
      const body = { object: 'capability', operation: 'observe', subject };
      if (pick('namespace') != null) body.namespace = pick('namespace');
      if (pick('input') != null) body.input = pick('input');
      const slot = typeof action.result === 'string' && action.result ? action.result : null;
      if (slot) showRunStatus(slot, target, 'admitting', `Submitting ${subject}`);
      const admitted = await postRun(body, target);
      if (!slot) return;
      if (typeof admitted?.runId === 'string' && admitted.runId) await followRun(slot, admitted.runId, subject, body.namespace, target);
      else clearRunStatus(slot);
      return;
    }
    if (action.kind === 'objective') {
      const objective = pick('objective');
      if (typeof objective !== 'string' || !objective.trim()) { bindingRefusal(target, action, 'objective'); return; }
      // The same admission body objective-run.js sends for the universal capability.
      await postRun({ object: 'capability', operation: 'observe', subject: 'request-capability-from-objective-v3',
        namespace: 'sidefx:capabilities', input: { contractId: 'agent-objective-request.v1', payload: { objective: objective.trim() } } }, target);
      return;
    }
    if (action.kind === 'copy/download') {
      const documentValue = pick('document');
      if (documentValue == null) { bindingRefusal(target, action, 'document'); return; }
      const text = typeof documentValue === 'string' ? documentValue : JSON.stringify(documentValue, null, 2);
      if (pick('intent') === 'copy' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text).catch(() => {});
        return;
      }
      if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof document === 'undefined') return;
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = String(pick('filename') ?? 'document.json');
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    if (LOCAL_KINDS.has(action.kind) && typeof target.dispatchEvent === 'function' && typeof CustomEvent !== 'undefined') {
      target.dispatchEvent(new CustomEvent('page-action', { detail: { actionId: action.actionId, kind: action.kind, input: inputs }, bubbles: true }));
    }
  }
  async function dispatch(actionId, scope) {
    const found = actionsById.get(actionId);
    if (!found) { root.append(refusalNotice({ code: 'UI_ACTION_BINDING_UNRESOLVED', detail: `No action named ${actionId} is declared.` })); return; }
    const inputs = await resolveActionInputs(found.action, isRecord(scope) ? scope : {});
    if (inputs === UNRESOLVED) {
      found.element.append(refusalNotice({ code: 'UI_ACTION_BINDING_UNRESOLVED', detail: `The action ${actionId} has an input binding that cannot resolve.` }));
      return;
    }
    await dispatchAction(found.action, inputs, found.element);
  }

  // One element per sectionId keeps its place on the page. It shows the first
  // variant whose `when` matches, and stays hidden while none does.
  async function renderGroup(group) {
    const { element } = group;
    const variant = group.variants.find(section => whenMatches(section.when, sessionState())) ?? null;
    group.current = variant;
    element.replaceChildren();
    element.hidden = !variant;
    element.style.display = variant ? '' : 'none';
    element.dataset.component = variant?.component?.kind ?? '';
    if (variant) {
      const failures = refusalsBySection.get(group.sectionId);
      if (failures?.length) for (const refusal of failures) element.append(refusalNotice(refusal));
      else {
        for (const dependency of failedDependencies(variant)) element.append(sourceNotice(dependency));
        const adapter = UI_COMPONENTS[variant.component?.kind];
        if (!adapter || typeof adapter.render !== 'function') {
          element.append(refusalNotice({ code: 'UI_COMPONENT_NOT_SUPPORTED', sectionId: group.sectionId, detail: `No adapter renders the ${variant.component?.kind} component.` }));
        } else {
          try { await adapter.render(element, variant, context); }
          catch { element.append(stateNotice('adapter-error', `The ${variant.component.kind} section could not be rendered.`)); }
          if (!element.hasChildNodes()) element.append(stateNotice('empty-state', 'This section has no content to show.'));
          attachTargetedEvents(group);
        }
      }
    }
    for (const { node, target } of statusLines.values()) if (target === element) element.append(node);
  }

  async function render() {
    if (!root) return;
    const { refusals } = validatePage(page, UI_REGISTRY);
    await loadSources();
    root.replaceChildren();
    groups = new Map();
    actionsById = new Map();
    for (const refusal of refusals) if (!refusal.sectionId) root.append(refusalNotice(refusal));
    refusalsBySection = new Map();
    for (const refusal of refusals) {
      if (!refusal.sectionId) continue;
      if (!refusalsBySection.has(refusal.sectionId)) refusalsBySection.set(refusal.sectionId, []);
      refusalsBySection.get(refusal.sectionId).push(refusal);
    }
    for (const section of sectionsOf()) {
      if (typeof section.sectionId !== 'string' || !section.sectionId) continue;
      let group = groups.get(section.sectionId);
      if (!group) {
        const element = document.createElement('section');
        element.id = section.sectionId;
        root.append(element);
        group = { sectionId: section.sectionId, variants: [], element, current: null };
        groups.set(section.sectionId, group);
        attachSectionEvents(group);
      }
      group.variants.push(section);
      for (const action of Array.isArray(section.actions) ? section.actions : []) {
        if (isRecord(action) && typeof action.actionId === 'string' && action.actionId && !actionsById.has(action.actionId))
          actionsById.set(action.actionId, { action, section, element: group.element });
      }
    }
    for (const group of groups.values()) await renderGroup(group);
    if (!loadFired) { loadFired = true; fireLoadEvents([...groups.values()].map(group => group.current).filter(Boolean)); }
  }

  return { render };
}


