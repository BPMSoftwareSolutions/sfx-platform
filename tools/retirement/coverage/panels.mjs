// @ts-check
/**
 * Where the platform holds a design's panel: the panel of the page's own look it stands as, or the shell's panel where the platform's rules
 * put it in the shell. The capture tool probes each map panel where it stands (capture.mjs), and the gate reads the variable it is sized by
 * from here (coverage.mjs), so a panel is always held to the variable that sizes it in the platform and never to one nothing writes.
 *
 * Only the platform's governing rules move a panel (AGENTS.md; the shell's panels are shell/data/panels.json), each then sized by the shell's
 * variable whatever the design's surface named its own: the repair agent's dock is the shell's panel `agent` beside every page, never the
 * page's own; a page never draws a left nav or a section panel of its own, so a design's rail is the shell's rail, and the coding agent's
 * conversations are its place's list in the shell.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHELL = JSON.parse(readFileSync(path.join(ROOT, 'live-circuit/circuit/shell/data/panels.json'), 'utf8'));

/** The design's panels the shell holds in the platform, each with the shell's panel it stands as and why. */
export const SHELL_PANELS = [
  { from: /\.ag-dock\b/, panel: 'agent', why: "the repair agent's dock is the shell's panel agent beside every page (AGENTS.md), sized by the shell's variable" },
  { from: /^\.ca-agent$/, panel: 'agent', why: "the coding agent's repair agent is the shell's panel agent, never the page's own; the page draws .ca-agent as the dock's content" },
  { from: /^\.wb-rail$/, panel: 'rail', why: "a page never draws a left nav of its own: the coding agent design's rail is the shell's rail" },
  { from: /^\.wb-side$/, panel: 'sections', why: "the person's conversations are the coding agent's place's list in the shell, its section panel" },
];

/**
 * The shell's panel a design's panel stands as, where the platform's rules put it in the shell; null where the page holds it.
 * @param {{ selector: string }} p the map's panel
 * @returns {{ id: string, selector: string, edge: string, variable: string, min: number, max: number, why: string } | null}
 */
export function shellPanelOf(p) {
  const t = SHELL_PANELS.find((x) => x.from.test(p.selector));
  const q = t && SHELL.panels.find((/** @type {any} */ x) => x.id === t.panel);
  return t && q ? { id: q.id, selector: q.selector, edge: q.edge, variable: q.variable, min: q.min, max: q.max, why: t.why } : null;
}

/** The variable that sizes a map's panel in the platform: the shell's where the shell holds it, else the design's own. @param {any} p */
export const variableOf = (p) => shellPanelOf(p)?.variable ?? p.variable;
