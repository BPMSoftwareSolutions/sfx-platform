// compile-gherkin's one leaf, on sej-expression-language-v1: taking the feature's text apart. Its program is the engine's own
// featureOfGherkin and the decision it reads (live-circuit/circuit/sej/js/feature.js), read from its source so it never drifts from what the
// page compiles with, then rule.js: Gherkin's table rule and what a feature must name to compile, as Build's compileOf works them out.
// gherkin.js holds the program as admitted, by its digest; compile-gherkin.test.mjs holds it to this composition.
import { readFileSync } from 'node:fs';
import { programAt } from '../verify-circuit-coverage/leaf.mjs';

const text = (/** @type {string} */ path) => readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
/** The function's source, as the engine's module writes it, its export word taken off. @param {string} source @param {string} name */
function functionIn(source, name) {
  const start = source.search(new RegExp(`^(export )?function ${name}\\(`, 'm'));
  if (start < 0) throw Error('FUNCTION_MISSING: ' + name);
  let depth = 0, i = source.indexOf('{', start);
  for (; i < source.length; i++) { if (source[i] === '{') depth++; else if (source[i] === '}' && --depth === 0) break; }
  return source.slice(start, i + 1).replace(/^export /, '');
}
/** The leaf's program, composed from the engine's source and the rule. */
export function composed() {
  const feature = text('../../../live-circuit/circuit/sej/js/feature.js');
  const optional = /^const OPTIONAL = .*$/m.exec(feature)?.[0];
  if (!optional) throw Error('OPTIONAL_MISSING');
  return `// compile-gherkin's leaf: the engine's featureOfGherkin (sej/js/feature.js), then rule.js. Composed by parse.mjs; never edited by hand.\n${optional}\n${functionIn(feature, 'decisionIn')}\n${functionIn(feature, 'featureOfGherkin')}\n${text('./rule.js')}`;
}
/** The program as kept beside the command, the one admitted by its digest. */
export const program = () => programAt(new URL('./gherkin.js', import.meta.url));
