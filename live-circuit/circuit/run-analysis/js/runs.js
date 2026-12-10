// @ts-check
/**
 * The grain model, over what read-run-grain answers. Every grain (runs, requests, attempts, calls, events, sessions, claims) is listed by the
 * API capability catalogue's command from the whole identity database, with no owner predicate, hidden limit or sampling: the query is data,
 * sent whole, and the command parses it, binds every predicate as a parameter and answers the page, the exact count and the statement it
 * ran. So the page composes no SQL to read with, and filters, bounds and rewrites nothing; this module only says which read a query is,
 * and turns the answer's rows into what the views draw (the database's instants as ticks).
 *
 *   queryOf(D, scope)        the query an Explorer opens on: the runs grain, all history or the person's own
 *   readOf(D, q, o)          the read-run-grain request a query is: { key, id, path }, its instants as the database's text; with
 *                            o.suggest, the search box's suggestions for the text typed (the column, the text, how many to list)
 *   searchOf(text)           what a search names: ids (whole, or eight hex characters on), digests, and words
 *   pageOf(D, answer)        the answer with its rows' instants as ticks, and its continuation as the next query's
 *   intervalOf(t, now)       the interval a time filter names, inclusive from, exclusive to
 *   ROLLING                  the quick ranges, in milliseconds
 *
 * Adopted from the run analysis design's js/runs.js as the platform's own. Its departure: the design answers a query in the page, from its
 * own world, and writes its SQL there; the platform's answer and statement are the catalogue command's (read-run-grain).
 */
import { PER_MS, PER_H, PER_DAY, iso7, ticksOf } from './time.js';

/** Quick ranges as rolling milliseconds. */
export const ROLLING = { hour: PER_H / PER_MS, day: PER_DAY / PER_MS, week: (7 * PER_DAY) / PER_MS };

/** The query an Explorer opens on. @param {any} D @param {string} scope */
export const queryOf = (D, scope) => ({ grain: 'runs', scope, search: '', time: null, where: [], sort: [], page: { size: D.look.explorer.page, pages: 1, after: null }, membership: 'live', frozenAt: null, group: null });

/**
 * The interval a time filter names, as exact instants: inclusive from, exclusive to; a rolling one frozen at `now`.
 * @param {any} t the time filter @param {number} now
 * @returns {{ from: number | null, to: number | null }}
 */
export function intervalOf(t, now) {
  if (!t) return { from: null, to: null };
  if (t.rolling) return { from: now - t.rolling * PER_MS, to: now };
  return { from: t.from ?? null, to: t.to ?? null };
}

/** An instant in a query as the database's text; anything else as it is. @param {any} v */
const instant = (v) => (typeof v === 'number' && Number.isFinite(v) ? iso7(v) : v);

/**
 * The query as it is sent: every instant as the database's text (the time filter's ends, and each time column a continuation continues
 * after), nothing the command does not read.
 * @param {any} D @param {any} q @param {{ zone?: string, chart?: boolean, suggest?: { field: string, text: string, max: number } }} o
 */
export function wireOf(D, q, o = {}) {
  const tc = timeCols(D, q.grain);
  const t = q.time ? Object.fromEntries(Object.entries(q.time).filter(([k]) => k !== 'typed').map(([k, v]) => [k, k === 'from' || k === 'to' ? instant(v) : v])) : null;
  const after = q.page?.after ? Object.fromEntries(Object.entries(q.page.after).map(([k, v]) => [k, tc.includes(k) ? instant(v) : v])) : null;
  return {
    scope: q.scope, search: q.search ?? '', time: t, where: q.where ?? [], sort: q.sort ?? [],
    page: { size: q.page?.size ?? D.look.explorer.page, pages: q.page?.pages ?? 1, after },
    membership: q.membership ?? 'live', frozenAt: q.membership === 'frozen' ? instant(q.frozenAt) : null, group: q.group ?? null,
    zone: o.zone ?? 'utc', ...(o.chart ? { chart: { days: D.look.explorer.chartsDays } } : {}), ...(o.suggest ? { suggest: o.suggest } : {}),
  };
}

/** A catalogue read by what the page calls on it for (commands.json catalogue `as`), so no code names the command. @param {any} D @param {string} as */
export const catalogueRead = (D, as) => D.commands.catalogue.reads.find((/** @type {any} */ r) => r.as === as);

/** The read a query is: its key (the path, so the same query is read once), the command and the workspace route. @param {any} D @param {any} q @param {{ zone?: string, chart?: boolean, suggest?: any }} [o] */
export function readOf(D, q, o = {}) {
  const r = catalogueRead(D, 'grain');
  const path = `${r.route.replace('{grain}', encodeURIComponent(q.grain))}?query=${encodeURIComponent(JSON.stringify(wireOf(D, q, o)))}`;
  return { key: path, id: r.id, path };
}

/** The columns of a grain whose values are instants. @param {any} D @param {string} grain */
const timeCols = (D, grain) => (D.grains.grains[grain]?.columns ?? []).filter((/** @type {any} */ c) => c.kind === 'time').map((/** @type {any} */ c) => c.id);

/**
 * An answer as the views draw it: each row's instants as ticks, the instant it stands at as ticks, and its continuation with its instant as
 * ticks, so the next page's query continues after it exactly.
 * @param {any} D @param {any} a the answer, held to contracts/grain-answer.schema.json
 */
export function pageOf(D, a) {
  const tc = timeCols(D, a.grain);
  const ticks = (/** @type {any} */ v) => (typeof v === 'string' ? ticksOf(v) : v);
  const rows = a.rows.map((/** @type {any} */ r) => ({ ...r, ...Object.fromEntries(tc.filter((k) => r[k] != null).map((k) => [k, ticks(r[k])])) }));
  const continuation = a.continuation ? Object.fromEntries(Object.entries(a.continuation).map(([k, v]) => [k, tc.includes(k) ? ticks(v) : v])) : null;
  return { ...a, rows, at: ticks(a.at), continuation, counted: typeof a.matched === 'number' };
}

/**
 * What a search names: ids (a whole id, or its first eight hex characters and on), digests (SHA-256, bare or prefixed), and the rest as
 * words. The command parses the search itself; the page reads it only to know when text names ids or a digest, for which the search box
 * asks for no suggestions.
 * @param {string} text
 */
export function searchOf(text) {
  const parts = String(text ?? '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean);
  const ids = parts.filter((p) => /^[0-9a-f]{8}(-[0-9a-f]{4}){0,3}(-[0-9a-f]{0,12})?$/i.test(p)).map((p) => p.toLowerCase());
  const digests = parts.filter((p) => /^(sha256:|0x)?[0-9a-f]{64}$/i.test(p)).map((p) => p.replace(/^(sha256:|0x)/i, '').toLowerCase());
  const words = parts.filter((p) => !ids.includes(p.toLowerCase()) && !digests.includes(p.replace(/^(sha256:|0x)/i, '').toLowerCase())).map((p) => p.toLowerCase());
  return { ids, digests, words };
}
