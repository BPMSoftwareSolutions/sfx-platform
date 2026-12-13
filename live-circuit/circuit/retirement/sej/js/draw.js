// @ts-check
/**
 * The circuit maintenance design's js/draw.js escape, which the engine's dock draws with, and its one home in sfx-platform: anything else
 * that needs it imports it from here.
 */

/** Text made safe to stand in HTML, in an attribute or between tags. @param {any} s */
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
