// @ts-check
// The cases a feature's text holds, how each is reached, and the text with one more kept. Nothing is decided here: agent/js/keep-run-as-case.sej.json
// says whether a run becomes a case, and agent/js/prove-cases-live.sej.json which case is run. A case's row in the Examples table names it. A
// line under the table says how it is reached: # <case>: in <test project>, press <what is pressed>. No compiler reads that line.
import { featureOfGherkin, formatGherkin } from '../../sej/js/feature.js';

const CASE = '#@case ', cellsOf = (/** @type {string} */ row) => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|'));
const told = (/** @type {string} */ label) => label.replace(/’/g, "'").replace(/\s+/g, ' ').trim();
/** A feature's lines from one scenario's tag to its last line. @param {string[]} lines @param {string} scenario */
function within(lines, scenario) {
  const from = lines.findIndex((l) => l.trim().split(' ')[0] === '@scenario:' + scenario);
  let to = lines.findIndex((l, i) => i > from && /^\s*(@|#@)/.test(l));
  if (to < 0) to = lines.length;
  while (!lines[to - 1].trim()) to--;
  return { from, to };
}

/** Every case the text holds. @param {string} text @returns {any[]} */
export const casesIn = (text) => text.split('\n').map((l) => l.trim()).filter((l) => l.startsWith(CASE)).map((l) => JSON.parse(l.slice(CASE.length)));

/** Each case a scenario names, with where it opens and what is pressed; empty where no line says. @param {string} text */
export function waysIn(text) {
  const lines = text.split('\n'), { spec } = featureOfGherkin(text);
  return (spec?.scenarios ?? []).flatMap((/** @type {any} */ s) => {
    const { from, to } = within(lines, s.id), at = lines.findIndex((l, i) => i > from && i < to && l.trim().startsWith('Examples:'));
    if (at < 0) return [];
    const under = lines.slice(at + 1, to).map((l) => l.trim()), [, ...rows] = under.filter((l) => l.startsWith('|')).map(cellsOf);
    return rows.map(([label]) => {
      const start = `# ${label}: in `, [, opens = '', pressed = ''] = under.find((l) => l.startsWith(start))?.slice(start.length).match(/^(.+?), press (.+)$/) ?? [];
      return { scenario: s.id, label, opens, pressed };
    });
  });
}

/** The text with a case kept, and named once under the scenario it proves. One of the same name gives it its place. @param {string} text
 * @param {string} scenario @param {any} row */
export function withCase(text, scenario, row) {
  const lines = text.split('\n'), { from, to } = within(lines, scenario), cell = '      | ' + row.label.replaceAll('|', '\\|') + ' |', line = '    ' + CASE + JSON.stringify(row);
  const named = lines.findIndex((l, i) => i > from && i < to && l.trim().startsWith('|') && told(cellsOf(l)[0]) === told(row.label)), last = lines.findLastIndex((l, i) => i > from && i < to && l.trim().startsWith('|'));
  if (named >= 0) lines[named] = cell;
  else if (last >= 0) lines.splice(last + 1, 0, cell);
  else lines.splice(to, 0, '', '    Examples: the fixtures that prove it', '      | fixture |', cell);
  const was = lines.findIndex((l) => l.trim().startsWith(CASE) && JSON.parse(l.trim().slice(CASE.length)).label === row.label);
  if (was < 0) lines.splice(lines.findLastIndex((l) => /^\s*#@/.test(l)) + 1, 0, line); else lines[was] = line;
  return formatGherkin(lines.join('\n'));
}
