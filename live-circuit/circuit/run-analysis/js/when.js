// @ts-check
/**
 * The date and time picker's arithmetic, pure. The From and To fields' text stays the one truth: the picker reads it as a wall date and time
 * in the zone shown, and writes it back when a day is picked, a part of the time is typed or stepped, or a preset is chosen. A month is laid
 * out as six weeks from the week's first day (look.json explorer.pick.weekStart). Nothing here reads: the day counts the calendar marks are
 * read-run-grain's answer, grouped by day (app.js daysRead).
 *
 *   partsOf(text)                  { date, h, m, s, f, suffix } of a field's text, or null when it isn't a date
 *   textOf(parts)                  the form the field holds and the explorer reads: 'YYYY-MM-DD hh:mm:ss[.fffffff][offset]'
 *   typedPart(text, part, typed, date)   the text with one part of its time typed (two digits, the last kept; a fraction up to seven)
 *   steppedPart(text, part, by, date)    the text with one part of its time stepped, wrapping within its range
 *   weeksOf(month, weekStart)      six weeks of dates covering a month, each a 'YYYY-MM-DD'
 *   lengthOf(ticks)                a window's length, its days and the rest both said
 *
 * Adopted from the run analysis design's js/when.js as the platform's own, unchanged in what it does.
 */
import { span, PER_DAY } from './time.js';

/** @typedef {{ date: string, h: number, m: number, s: number, f: string, suffix: string }} Parts */

const pad = (/** @type {number} */ n) => String(n).padStart(2, '0');
/** How many values each part of the time takes. */
export const PARTS = /** @type {const} */ ({ h: 24, m: 60, s: 60 });

/** A field's text as its parts, or null. @param {string | null | undefined} text @returns {Parts | null} */
export function partsOf(text) {
  const x = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{1,2})(?::(\d{1,2})(?::(\d{1,2})(?:\.(\d{1,7}))?)?)?)?\s*(Z|[+-]\d{2}:\d{2})?$/.exec(String(text ?? '').trim());
  if (!x) return null;
  return { date: x[1], h: Number(x[2] ?? 0), m: Number(x[3] ?? 0), s: Number(x[4] ?? 0), f: x[5] ?? '', suffix: x[6] ?? '' };
}
/** Parts as the field's text. @param {Parts} p */
export const textOf = (p) => `${p.date} ${pad(p.h)}:${pad(p.m)}:${pad(p.s)}${p.f ? `.${p.f}` : ''}${p.suffix}`;
/** Midnight of a date. @param {string} date @returns {Parts} */
export const midnight = (date) => ({ date, h: 0, m: 0, s: 0, f: '', suffix: '' });

/** A date moved by days. @param {string} date @param {number} n */
export function addDays(date, n) {
  const [y, mo, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d + n)).toISOString().slice(0, 10);
}
/** A month ('YYYY-MM') moved by months. @param {string} month @param {number} n */
export function addMonths(month, n) {
  const [y, mo] = month.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7);
}
/** Six weeks of dates covering a month, from the week's first day (0 Sunday … 6 Saturday). @param {string} month @param {number} weekStart */
export function weeksOf(month, weekStart) {
  const [y, mo] = month.split('-').map(Number);
  const lead = (new Date(Date.UTC(y, mo - 1, 1)).getUTCDay() - weekStart + 7) % 7;
  const first = addDays(`${month}-01`, -lead);
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
}

/**
 * The text with one part of its time typed. Hours, minutes and seconds keep the last two digits typed (the last one alone when two would
 * pass the part's range), so typing over a part reads as a person expects; the fraction keeps up to seven digits, the database's tick.
 * @param {string} text @param {'h' | 'm' | 's' | 'f'} part @param {string} typed @param {string} date the date when the text has none
 */
export function typedPart(text, part, typed, date) {
  const p = partsOf(text) ?? midnight(date);
  const digits = String(typed ?? '').replace(/\D/g, '');
  if (part === 'f') return textOf({ ...p, f: digits.slice(0, 7) });
  const two = digits === '' ? 0 : Number(digits.slice(-2));
  return textOf({ ...p, [part]: two < PARTS[part] ? two : Number(digits.slice(-1)) });
}
/** The text with one part of its time stepped, wrapping within its range. @param {string} text @param {'h' | 'm' | 's'} part @param {number} by @param {string} date */
export function steppedPart(text, part, by, date) {
  const p = partsOf(text) ?? midnight(date);
  return textOf({ ...p, [part]: (((p[part] + by) % PARTS[part]) + PARTS[part]) % PARTS[part] });
}

/** A window's length as a person reads it, its days and the rest both said, so nine days and eighteen hours never reads as ten. @param {number} ticks */
export function lengthOf(ticks) {
  if (ticks < PER_DAY) return span(ticks);
  const d = Math.floor(ticks / PER_DAY);
  const rest = ticks - d * PER_DAY;
  return rest ? `${d} d ${span(rest)}` : `${d} d`;
}
