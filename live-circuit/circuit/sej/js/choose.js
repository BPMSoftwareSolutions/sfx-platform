// @ts-check
/**
 * A choice the structure of a circuit leaves open, put to TypeSafe System One as a typed question: which capability a step names for the
 * next one to call, chosen from the ids its own statement gives. The question carries the statement and the choices; the answer counts only
 * where it is this question's own and one of its choices. Nothing is asked where the statement names none.
 *
 *   targetQuestion(source, open)   → { admission, slots } or null
 *   targetsChosen(plan, output)    → { [step]: { id, p } } , or a throw that says why it can't be taken
 */
import { hostAdmissionOf, RUNS } from '../../workbench/js/runs.js';
import { canonical, sha256 } from './declaration.js';
import { fill } from './model.js';
import { holdsCredential } from './ask-model.js';
import WORDS from '../data/inspect.json' with { type: 'json' };

const C = WORDS.author.structure.choose, ID = /\b[a-z][a-z0-9]*(?:-[a-z0-9]+)+\b/g;

/** @param {any} source @param {{ step: string, caller: string, scope: string, at?: string }[]} open */
export function targetQuestion(source, open) {
  /** @type {Record<string, string>} */ const state = {};
  /** @type {Record<string, any>} */ const questions = {};
  /** @type {Record<string, string>} */ const slots = {};
  for (const [i, o] of open.entries()) {
    const caller = source.steps.find((/** @type {any} */ s) => s.name === o.caller), text = String(caller?.about?.statement ?? '');
    const ids = [...new Set(text.match(ID) ?? [])].filter((x) => x.length > 3).slice(0, C.most);
    if (!ids.length || holdsCredential(text)) continue;
    const piece = `s${i}`, key = `q${i}`;
    state[piece] = text.slice(0, C.characters);
    questions[key] = { type: 'choice', instructions: fill(C.instruction, { piece, caller: o.caller, step: o.step, at: o.at ?? 'executionTarget' }),
      criteria: { ...Object.fromEntries(ids.map((id) => [id, fill(C.criteria, { id, at: o.at ?? 'executionTarget' })])), unknown: C.abstain } };
    slots[key] = o.step;
  }
  if (!Object.keys(slots).length) return null;
  const context = { requestId: sha256(canonical({ circuit: source.id, state, questions })) };
  return { slots, admission: hostAdmissionOf(C.command, RUNS.namespace, { state, questions, context }) };
}

/** @param {{ slots: Record<string, string>, admission: any }} plan @param {any} output */
export function targetsChosen(plan, output) {
  const asked = plan.admission.input;
  if (output?.contractId !== C.outcome || output.status !== C.answered || canonical(output.context) !== canonical(asked.context) || !output.answers) throw Error(output?.status ?? output?.code ?? 'UNANSWERED');
  /** @type {Record<string, { id: string, p: number | null }>} */ const out = {};
  for (const [key, step] of Object.entries(plan.slots)) {
    const a = output.answers[key];
    if (a?.type !== 'choice' || typeof a.choice !== 'string' || !Object.hasOwn(asked.questions[key].criteria, a.choice)) throw Error('UNVERIFIED_CHOICE');
    if (a.choice === 'unknown') continue;
    const p = Number(a.probabilities?.[a.choice] ?? a.confidence);
    out[step] = { id: a.choice, p: Number.isFinite(p) ? p : null };
  }
  return out;
}
