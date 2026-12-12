// @ts-check
/**
 * Where the platform draws a design's surface in another form, the selectors its stylesheet stands as (tools/coverage/styles.mjs reads them).
 * Each translation is the design's selector rewritten in order, with why: the values still stand value for value under the selector it
 * becomes, and a class it needs must still be drawn. A translation only names where a rule lands; it never excuses a value.
 *
 * @type {Record<string, { from: RegExp, to: string, why: string }[]>}
 */
export const TRANSLATIONS = {};
