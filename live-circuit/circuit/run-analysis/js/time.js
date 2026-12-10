// @ts-check
/**
 * Time as the identity database keeps it: datetimeoffset(7), one tick every 100 ns. An instant is an integer count of ticks since a fixed
 * epoch (2025-12-08T00:00:00Z), so years of them stay exact in a JS number. Pure: the page, the scene replays and the tests share it.
 *
 *   iso7(t)        '2026-12-08T14:07:41.1234567Z', the database's own precision
 *   iso3(t)        '2026-12-08T14:07:41.123Z', the facade's receive time
 *   ticksOf(s)     an instant from any ISO text with Z or an offset, kept to the tick
 *   wall(t, zone)  how a zone's clock shows an instant, with its offset ('−05:00')
 *   fromWall(…)    the instants a zone's wall time names: none in a skipped hour, two in a repeated one
 */
export const EPOCH_MS = Date.UTC(2025, 11, 8);
export const PER_MS = 10_000;
export const PER_S = 10_000_000;
export const PER_MIN = 60 * PER_S;
export const PER_H = 60 * PER_MIN;
export const PER_DAY = 24 * PER_H;

const pad = (/** @type {number} */ n, w = 2) => String(n).padStart(w, '0');

/** @param {number} t ticks @returns {{ y: number, mo: number, d: number, h: number, mi: number, s: number, frac: number, dow: number }} */
function parts(t) {
  const ms = Math.floor(t / PER_MS);
  const frac = t - ms * PER_MS;
  const dt = new Date(EPOCH_MS + ms);
  return { y: dt.getUTCFullYear(), mo: dt.getUTCMonth() + 1, d: dt.getUTCDate(), h: dt.getUTCHours(), mi: dt.getUTCMinutes(), s: dt.getUTCSeconds(), frac: dt.getUTCMilliseconds() * PER_MS + frac, dow: dt.getUTCDay() };
}
/** @param {number} t */
export function iso7(t) { const p = parts(t); return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}.${pad(p.frac, 7)}Z`; }
/** @param {number} t */
export function iso3(t) { const p = parts(t); return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}.${pad(Math.floor(p.frac / PER_MS), 3)}Z`; }
/** @param {string} s @returns {number} */
export function ticksOf(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,7}))?)?\s*(Z|[+-]\d{2}:\d{2})?$/.exec(String(s).trim());
  if (!m) return NaN;
  const off = !m[8] || m[8] === 'Z' ? 0 : (m[8][0] === '-' ? -1 : 1) * (Number(m[8].slice(1, 3)) * 60 + Number(m[8].slice(4, 6)));
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] ?? 0)) - off * 60_000;
  return (ms - EPOCH_MS) * PER_MS + Number((m[7] ?? '').padEnd(7, '0'));
}

/**
 * A zone's offset in minutes at an instant. A zone is data (look.json zones): a fixed offset, or a standard and a daylight offset with the
 * United States rule (daylight from 2:00 local on the second Sunday of March to 2:00 local on the first Sunday of November).
 * @param {any} zone @param {number} t
 */
export function offsetAt(zone, t) {
  if (!zone || zone.fixed != null) return zone?.fixed ?? 0;
  const y = parts(t).y;
  const sunday = (/** @type {number} */ mo, /** @type {number} */ nth) => { const first = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(); return 1 + ((7 - first) % 7) + (nth - 1) * 7; };
  const start = (Date.UTC(y, 2, sunday(3, 2), 2) - zone.standard * 60_000 - EPOCH_MS) * PER_MS;
  const end = (Date.UTC(y, 10, sunday(11, 1), 2) - zone.daylight * 60_000 - EPOCH_MS) * PER_MS;
  return t >= start && t < end ? zone.daylight : zone.standard;
}
/** '−05:00' with a true minus sign, or 'Z' style '+00:00'. @param {number} m */
export const offsetText = (m) => `${m < 0 ? '−' : '+'}${pad(Math.floor(Math.abs(m) / 60))}:${pad(Math.abs(m) % 60)}`;
/** An instant on a zone's clock: the wall time to the tick and the offset it was read at. @param {number} t @param {any} zone */
export function wall(t, zone) {
  const off = offsetAt(zone, t);
  const p = parts(t + off * PER_MIN);
  return { date: `${p.y}-${pad(p.mo)}-${pad(p.d)}`, time: `${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}.${pad(p.frac, 7)}`, offset: off, text: offsetText(off), dow: p.dow, hour: p.h };
}
/** The instants a wall time names in a zone: one, none (a skipped hour) or two (a repeated hour). @param {string} s 'YYYY-MM-DDTHH:MM[:SS[.f]]' @param {any} zone */
export function fromWall(s, zone) {
  const naive = ticksOf(String(s).replace(/(Z|[+-]\d{2}:\d{2})$/, ''));
  if (Number.isNaN(naive)) return [];
  const offs = zone?.fixed != null ? [zone.fixed] : [zone.standard, zone.daylight];
  return [...new Set(offs)].map((o) => naive - o * PER_MIN).filter((t) => offsetAt(zone, t) * PER_MIN === naive - t || zone?.fixed != null).sort((a, b) => a - b);
}
/** A span in words a person reads: 382 ms, 4.21 s, 3 min 12 s, 2 h 5 min, 3 d. @param {number} ticks */
export function span(ticks) {
  if (ticks == null || Number.isNaN(ticks)) return '';
  const ms = ticks / PER_MS;
  if (Math.abs(ms) < 1) return `${(ticks / 10).toFixed(1)} µs`;
  if (Math.abs(ms) < 1000) return `${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms`;
  const s = ms / 1000;
  if (Math.abs(s) < 60) return `${s.toFixed(2)} s`;
  if (Math.abs(s) < 3600) return `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
  if (Math.abs(s) < 86400) return `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;
  return `${Math.round(s / 86400)} d`;
}
