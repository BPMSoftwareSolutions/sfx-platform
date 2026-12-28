// @ts-check
// A conversion starts only on a press. The reader owns every form. System
// One can propose a value for a missing type slot, or leave it open.
import { problems } from '../../contract-check.js';
import { contracts as sejContracts } from '../../sej/js/data.js';
import { takesOf } from '../../sej/js/from-sej.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { fill } from '../../sej/js/model.js';
import { hostAdmissionOf } from '../../workbench/js/runs.js';
import { W, contracts } from './data.js';
import { convertedOf } from './converted.js';
import { attachMount, replayMount } from './remaining.js';
import { checkDecision, checkRepair } from './qualification.js';
import { originalsOf, privateQuestion, validSources } from './frontend-loop.js';

const policy = W.frontend.convert.inference;
const input = sejContracts.get('contracts/sej-source.schema.json').properties.given.items;
const turn = contracts.get('frontend/contracts/frontend-turn.schema.json').$defs.types.additionalProperties.additionalProperties;
// The SEJ source accepts a type label. The turn restricts that label to
// the input types the writer accepts. The descriptions belong to the view.
const types = turn.enum.filter((/** @type {string} */ type) => !problems(input.properties.type, type).length);
const criteria = Object.fromEntries([...types, policy.abstain].map(type => [type, policy.criteria[type]]));
const same = (/** @type {any} */ a, /** @type {any} */ b) => canonical(a) === canonical(b);
const nameOf = (/** @type {any} */ value) => typeof value === 'string' && /^[a-zA-Z_$][\w$]*$/.test(value);

/** One batch. Index the source excerpts so a function with several inputs
 * sends its lines only once. Never include examples, run data or hole text.
 * @param {any} answer @param {string} code @param {string[]} ids */
export function typeQuestions(answer, code, ids) {
  const { written, reading } = answer;
  if (sha256(code) !== reading.digest) throw Error('READING_MISMATCH');
  // A nested callback has its own span. Expanding through the enclosing
  // factory would repeat the whole file for each parameter.
  const spans = new Map(Object.entries(written.controller?.entries ?? {}).map(([port, span]) => [written.app.ports[port].source, span]));
  const originals = spans.size ? {} : originalsOf(code, written.locals ? Object.values(written.locals) : reading.members,
    Object.fromEntries(ids.map(id => [id, written.trace[id]])));
  /** @type {Record<string,any>} */
  const state = {}, questions = {}, slots = {};
  const pieces = new Map();
  let total = 0, size = 0;
  for (const id of ids) {
    const source = written.sources[id];
    const fields = source.given.filter((/** @type {any} */ g) => !Object.hasOwn(g, 'type') && !Object.hasOwn(g, 'schema') && nameOf(g.name));
    if (!fields.length) continue;
    const original = spans.size ? originalsOf(code, [spans.get(id)], { [id]: written.trace[id] })[id] : originals[id];
    if (!original.lines.length) continue;
    total += fields.length;
    if (privateQuestion(source, {}, { original }) ||
        /(?:passw(?:or)?d|secret|credential|authorization|api[-_]?key|classification|classified|token)/i.test(original.text))
      return { reason: 'private' };
    let piece = pieces.get(original.text);
    if (size + (piece ? 0 : original.text.length) > policy.maxCharacters || Object.keys(slots).length + fields.length > policy.maxQuestions) continue;
    if (!piece) {
      piece = 's' + pieces.size;
      pieces.set(original.text, piece);
      state[piece] = original.text;
      size += original.text.length;
    }
    for (const { name } of fields) {
      const key = 'q' + Object.keys(slots).length;
      slots[key] = { id, name };
      questions[key] = { type: policy.type, instructions: fill(policy.instruction, { piece, input: name }), criteria };
    }
  }
  if (!Object.keys(slots).length) return { reason: total ? 'limited' : null };
  const context = { requestId: sha256(canonical({ digest: reading.digest, authority: answer.authority, revision: written.n, slots, state, questions })) };
  return { slots, total, admission: hostAdmissionOf(policy.capability, W.commands.namespace, { state, questions, context }) };
}

/** A choice is evidence for exactly one slot. No text, executable fields,
 * fallback provider or confidence score can create another one.
 * @param {any} plan @param {any} output */
export function selectedTypes(plan, output) {
  if (!plan.admission || output?.contractId !== policy.outcome || output.status !== policy.answered ||
      output.httpStatus !== 200 || !same(output.context, plan.admission.input.context) ||
      !output.answers || !same(Object.keys(output.answers).sort(), Object.keys(plan.slots).sort())) throw Error('UNVERIFIED_TYPES');
  /** @type {Record<string,Record<string,string>>} */
  const selected = Object.create(null);
  for (const [key, field] of Object.entries(plan.slots)) {
    const answer = output.answers[key];
    if (answer?.type !== policy.type || typeof answer.choice !== 'string' || !Object.hasOwn(plan.admission.input.questions[key].criteria, answer.choice))
      throw Error('UNVERIFIED_CHOICE');
    if (answer.choice === policy.abstain) continue;
    if (!types.includes(answer.choice)) throw Error('UNVERIFIED_TYPE');
    (selected[field.id] ??= Object.create(null))[field.name] = answer.choice;
  }
  return selected;
}

/** Verify the qualified reader's second answer including every step, input,
 * outcome and credited form. An independent local has no links. Recheck
 * those sources alone and keep all export and link evidence from the first read.
 * @param {any} before @param {any} after @param {any} selected */
export function checkedTypes(before, after, selected) {
  const expected = structuredClone(before.written);
  for (const [id, fields] of Object.entries(selected)) {
    const applied = takesOf(after.written.sources[id]).properties;
    if (Object.entries(fields).some(([name, type]) => applied[name]?.type !== type)) throw Error('TYPE_NOT_APPLIED');
    for (const g of expected.sources[id].given) {
      if (!Object.hasOwn(fields, g.name)) continue;
      if (Object.hasOwn(g, 'type') || Object.hasOwn(g, 'schema')) throw Error('BOUND_TYPE');
      g.type = fields[g.name];
      expected.trace[id].push({ form: 'type:' + g.name, by: 'model', at: 'given' });
    }
  }
  if (after.file !== before.file || !same(after.reading, before.reading) || !same(after.authority, before.authority))
    throw Error('WRITING_CHANGED');
  if (expected.locals) {
    const { sources, trace, locals, n } = after.written;
    if (expected.n !== n || !same(expected.locals, locals) || !same(expected.sources, sources) || !same(expected.trace, trace))
      throw Error('WRITING_CHANGED');
    return { ...before.written, sources, trace };
  }
  if (!same(expected, after.written) || !same(after.links, before.links) || !same(after.linked, before.linked))
    throw Error('WRITING_CHANGED');
  return after.written;
}

/** Only an otherwise empty module needs the additional boundary. Use the
 * reader's own top-level names. Append one export list in memory, preserving
 * every original line. This inspection has its own digest and admits no imports.
 * @param {any} answer */
export function independentNames(answer) {
  const { written, reading } = answer;
  if (written.n >= policy.localRevision || written.original.kind !== 'library' || Object.keys(written.sources).length || !written.holes.length) return [];
  return [...new Set(reading.members.filter((/** @type {any} */ m) => m.kind === policy.member && nameOf(m.name) &&
    m.effects?.length === 0 && !Object.hasOwn(written.original.out, m.name)).map((/** @type {any} */ m) => m.name))];
}

/** @param {any} answer @param {string[]} names */
function independentSources(answer, names) {
  const { sources, original, app, holes } = answer.written;
  return names.flatMap(name => {
    const id = app.ports[original.out[name]]?.source, source = sources[id];
    return source?.id === id && source && !holes.some((/** @type {any} */ h) => h.source === id) &&
      source.steps.every((/** @type {any} */ s) => s.expression && !s.provider && !s.statement && !s.runs) ? [[id, name]] : [];
  });
}

/** @param {{file:any,links:any[],code:string,previous?:any,attach:(text:string)=>Promise<any>,current:()=>boolean,
 * contract:((source:any,profile:string)=>string[]) & {conversion:any,forRevision?:(revision:number)=>any},schema:string,
 * preview?:(doc:any)=>void, invoke:(request:any,step:string,count:number)=>Promise<any>}} o */
export async function convertModule({ file, links, code, previous, attach, current, invoke, preview, contract, schema }) {
  if (!contract || !schema) throw Error('SEJ_SCHEMA_UNAVAILABLE');
  let profile = contract.conversion;
  if (!profile) throw Error('CONVERSION_PROFILE');
  if (file.digest !== sha256(code)) throw Error('READING_MISMATCH');
  /** @type {Record<string,string>} */
  const runs = {};
  /** @param {string} step @param {any} request @param {number} count */
  const ask = async (step, request, count) => {
    if (!current()) throw Error('CANCELLED');
    const { output, runId, code } = await invoke(request, step, count);
    if (runId) runs[step] = runId;
    if (!output || !runId) throw Error(code ?? 'NOT_WRITTEN');
    return output;
  };
  /** @param {string} step @param {any} input @param {any[]} linked @param {any} [types] @param {number} [revision] */
  const write = async (step, input, linked, types = {}, revision) => {
    const frontend = { includeSource: false, model: { names: {}, types, failures: [] }, ...(step === 'rules' && profile.typescript ? {} : { revision: revision ?? profile.revision }) };
    const request = hostAdmissionOf(policy.reader, W.commands.namespace, { file: input, links: linked, frontend });
    const result = await ask(step, request, linked.length + 1);
    if (result.contractId !== policy.readContract || result.command !== policy.command || result.status !== policy.written ||
        result.code !== null || !result.authority?.canonical || !result.written || result.file !== file.name || result.reading?.digest !== input.digest ||
        result.authority.revision !== result.written.n || Object.hasOwn(result, 'source') ||
        (revision && result.written.n !== revision)) throw Error(result.code ?? 'NOT_WRITTEN');
    // A client release may precede reader activation. Follow the selected
    // authority for the first conversion, then pin every continuation to it.
    // Whatever revision the reader answered, not one written in here: forRevision
    // keeps the current profile when the schema carries no def for it, so a
    // revision this client has never heard of is still refused.
    if (step === 'rules' && profile.typescript && result.written.n !== profile.revision && contract.forRevision) {
      contract = contract.forRevision(result.written.n);
      profile = contract.conversion;
    }
    // Only a bound, canonical initial answer can supply this diagnostic.
    // Never keep its rejected forms or replace an earlier usable writing.
    const invalid = () => {
      const err = Error('INVALID_SEJ_SOURCE');
      if (step !== 'rules' || !Number.isInteger(result.written.n) ||
          !(previous?.kept?.state === 'none' ||
            (previous?.failed === err.message && !previous.order?.length && previous.digest === file.digest &&
             ['opened','kept'].includes(previous.kept?.state)))) return err;
      return Object.assign(err, { diagnostic: {
        path:file.path, file:file.name, digest:file.digest, run:runs.rules, revision:result.written.n,
        failed:err.message, order:[], sources:{}, callers:{}, holes:[], unresolved:[], review:{ runs:{ rules:runs.rules } }
      } });
    };
    if (!validSources(result.written, types, contract) || (result.linked && !validSources(result.linked, {}, contract)))
      throw invalid();
    const { controller, app, original, trace, sources } = result.written;
    if (controller) {
      // A controller also needs a complete port table and the very same
      // dependencies that accompanied this read (a whole module may have none). No port may disappear
      // into a callback or borrow a different member's source lines.
      const ports = Object.keys(app?.ports ?? {});
      const measured = new Map(linked.map(link => [link.path, link.digest]));
      const lineCount = code.split('\n').length;
      if (contract(app, 'app').length || contract(original, 'shape').length || contract(trace, 'trace').length ||
          !Object.hasOwn(app.ports, original.call) || !Array.isArray(controller.bindings) ||
          (!controller.module && !controller.bindings.length) || controller.bindings.some((/** @type {any} */ b) =>
            !measured.has(b.path) || measured.get(b.path) !== b.digest) ||
          !same(ports.sort(), Object.keys(controller.entries ?? {}).sort()) ||
          !same(ports.map(port => app.ports[port].source).sort(), Object.keys(sources).sort()) ||
          ports.some(port => {
            const entry = controller.entries[port];
            return !entry || !Number.isInteger(entry.line) || !Number.isInteger(entry.end) ||
              entry.line < 1 || entry.end < entry.line || entry.end > lineCount ||
              trace[app.ports[port].source].some((/** @type {any} */ t) => t.by === 'rule' &&
                (!Number.isInteger(t.line) || t.line < entry.line || t.line > entry.end));
          })) throw invalid();
    }
    if (profile.revision>=38) {
      checkDecision(contract,result.written.decision,result.written.n,result.authority);
      if (result.written.controller?.module && profile.learning.probes &&
          !same(result.written.controller.probes,profile.learning.probes)) throw Error('CONVERSION_PROBES');
      if (result.written.repair) {
        checkRepair(contract,result.written.repair);
        await replayMount(result.written.repair);
      }
    }
    return result;
  };
  const base = await write('rules', file, links);
  const doc = convertedOf({ answer: base, code, path: file.path, run: runs.rules });
  if (base.written.decision) {
    doc.decision = base.written.decision;
    doc.authority = base.authority;
    doc.requirement = checkDecision(contract,doc.decision,doc.revision,doc.authority)?.requires;
  }
  // Preserve the previous finding if qualification fails. A retry may
  // replace it with another incomplete reading or a verified repair.
  if (profile.repairs && previous?.digest===doc.digest && previous?.decision?.finding &&
      !doc.decision?.finding && !doc.unresolved.length && !doc.holes.length)
    doc.repairOf=previous.run;
  if (base.written.repair) {
    if (contract(base.written.repair.source,'source').length) throw Error('INVALID_MOUNT_SOURCE');
    attachMount(doc,base,links);
  }
  // Recheck the current authority on every press. Reuse a successful
  // inference only for the same in-memory board and identical writing.
  const key = sha256(canonical({ schema, file: file.name, path: file.path, digest: file.digest, authority: base.authority, policy,
    linked: links.map(({ name, path, digest }) => [name, path, digest]), written: base.written }));
  if (previous?.review?.key === key && previous.review.reason === 'applied') {
    return { ...previous, run: runs.rules, review: { ...previous.review, reused: true, runs: { ...previous.review.runs, ...runs } } };
  }
  const names = independentNames(base);
  let text = code, input = file, answer = base, ids = doc.order;
  const review = /** @type {any} */ ({ runs, key });
  if (base.written.locals) {
    review.names = Object.fromEntries(ids.map((/** @type {string} */ id) => [id, base.written.locals[id].name]));
    review.helpers = ids;
  }
  if (names.length) {
    try {
      preview?.({ ...doc, review: { runs: { ...runs } } });
      text = code + '\nexport { ' + names.join(', ') + ' };\n';
      input = await attach(text);
      answer = await write('helpers', input, [], {}, base.written.n);
      if (!same(base.authority, answer.authority)) throw Error('REVISION_CHANGED');
      review.names = Object.fromEntries(independentSources(answer, names));
      ids = Object.keys(review.names);
      review.helpers = ids;
      review.digest = input.digest;
    } catch { return { ...doc, review: { runs, reason: 'unread' } }; }
  }
  let writing = answer.written;
  // Preserve the original boundary and every outstanding gap. The rule
  // reading is usable as soon as it arrives, even during a slow review.
  const pick = (/** @type {any} */ all) => Object.fromEntries(ids.map(id => [id, all[id]]));
  const document = () => ({ ...doc, order: ids, sources: pick(writing.sources), trace: pick(writing.trace),
    review: { ...review, runs: { ...runs } } });
  try {
    const plan = typeQuestions(answer, text, ids);
    review.reason = plan.reason;
    if (plan.admission) {
      preview?.(document());
      const amount = Object.keys(plan.slots).length;
      const selected = selectedTypes(plan, await ask('types', plan.admission, amount));
      review.total = plan.total;
      review.asked = amount;
      review.limited = amount < plan.total;
      review.count = Object.values(selected).reduce((sum, fields) => sum + Object.keys(fields).length, 0);
      if (review.count) {
        const typed = await write('checked', input, review.helpers?.length ? [] : links, selected, writing.n);
        writing = checkedTypes(answer, typed, selected);
        review.choices = Object.entries(selected).flatMap(([id, fields]) =>
          Object.entries(fields).map(([name, type]) => (review.names?.[id] ?? id) + '.' + name + ' → ' + type));
        review.reason = 'applied';
      } else review.reason = 'declined';
    }
  } catch { review.reason = 'unavailable'; }
  return document();
}
