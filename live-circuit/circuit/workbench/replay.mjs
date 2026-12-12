// @ts-check
// For the tests only, never served (web-assets.mjs lists what Maintenance serves): what is on the screen while a scene of the design is
// replayed on the page's own step. The repair agent's dock is the shell's panel `agent` (shell.js mountShell dock), not drawn in the page,
// so the screen is the page's drawing and, while the dock is open, the dock's (js/repairs.js dockHtmlOf): a beat that clicks or hovers in
// the dock finds what it acts on, as it does in the API catalogue's replay (api-catalogue/replay.mjs).
import { view } from './js/app.js';
import { dockHtmlOf } from './js/repairs.js';

/** What the screen draws: the page, and the shell's dock beside it while it is open. @param {any} S @param {any} D */
export const screenOf = (S, D) => view(S, D) + (S.repair?.open ? dockHtmlOf(S, D) : '');
