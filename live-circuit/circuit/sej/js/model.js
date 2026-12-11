// @ts-check
/**
 * The circuit maintenance design's js/model.js helpers the engine's strip and dock read, and their one home in sfx-platform: a value at a
 * dotted path, whether a part is still there, and words filled from values. Anything else that needs them imports them from here.
 */

/** @param {any} o @param {string} p */
export const get = (o, p) => (!p ? o : p.split('.').reduce((a, k) => (a == null ? a : a[k]), o));
/** A part that is still there (a removed part stays drawn until the change set is submitted). @param {any} i */
export const live = (i) => !!i && i._state !== 'removed';
/** Fill `{name}` from values. @param {string} s @param {Record<string, any>} v */
export const fill = (s, v) => String(s).replace(/\{([a-zA-Z][a-zA-Z0-9.]*)\}/g, (_, k) => String(get(v, k) ?? ''));
