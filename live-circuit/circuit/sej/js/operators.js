/**
 * The engine's declared operators: what the shared repairs write that the kernels don't evaluate yet, declared once with the evaluator
 * (js/sej.js `declare`) so every design that previews or runs a fixture meets them the same way. Each is a need on the kernels, recorded where
 * it is drawn (api-catalogue-maintenance data/security.json `classified.needs`).
 *
 * redact: the operator a classified free text is sent to a model through (js/repair.js, kind `redact`, when the field's schema says
 * `x-redact: "mask"`). Each class it names (an email address, a phone number, a person's name) is masked where it stands, so the rest of the
 * text still reads. A value that isn't text is refused.
 */
import { declare } from './sej.js';

const MASKS = /** @type {Record<string, (t: string) => string>} */ ({
  email: (t) => t.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[email]'),
  phone: (t) => t.replace(/\+?\d[\d ().-]{6,}\d/g, '[phone]'),
  name: (t) => t.replace(/\b(I'm|I’m|I am|my name is|This is|Thanks,|Regards,)\s+[A-Z][a-z]+(\s[A-Z][a-z]+)?/g, '$1 [name]'),
});

declare({
  redact: (/** @type {any} */ x, /** @type {any} */ ev) => {
    const v = ev(x.value);
    if (typeof v !== 'string') { const e = /** @type {any} */ (new Error('OPERAND_NOT_TEXT')); e.code = 'OPERAND_NOT_TEXT'; throw e; }
    return (x.classes ?? []).reduce((/** @type {string} */ t, /** @type {string} */ c) => (MASKS[c] ? MASKS[c](t) : t), v);
  },
});
