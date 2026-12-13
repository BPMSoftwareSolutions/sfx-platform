// A retired tool, started from its document. A tool's address under tools/ whose module is gone and whose adjacent
// <name>.sej.json is installed resolves to a module that starts the document's writing on the node-tool profile, at
// the original's address, with the process's own arguments. Its original stays under tools/retirement/ unchanged,
// and its digest must be the one the document names. Registered by tools/frontend-kernel/register.mjs, so
//
//   node --import ./tools/frontend-kernel/register.mjs tools/<path>.mjs [args...]
//
// starts a retired tool as the original started, and an import of one resolves the same way. A retired library
// resolves to a module exporting what the original exported, each export answered by the document's writing.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

// A Windows drive letter in either case names the same file.
const same = (/** @type {string} */ href) => href.replace(/^file:\/\/\/([A-Z]):/, (_, d) => 'file:///' + d.toLowerCase() + ':');
const tools = new URL(same(new URL('../', import.meta.url).href));
const start = new URL('./start.mjs', import.meta.url).href;
const generated = new Map();
const quoted = JSON.stringify;
const digest = (/** @type {URL} */ url) => 'sha256:' + createHash('sha256').update(readFileSync(url, 'utf8').replaceAll('\r\n', '\n')).digest('hex');

/** @param {URL} url @param {URL} location */
function startOf(url, location) {
  const document = JSON.parse(readFileSync(location, 'utf8'));
  const retired = new URL('retirement/' + url.href.slice(tools.href.length), tools);
  const kind = document.written?.original?.kind;
  if (!['tool', 'library'].includes(kind) || !existsSync(retired) || digest(retired) !== document.original)
    throw Error('Not a verified tool document: ' + location.pathname);
  if (kind === 'library') return [
    "import {readFileSync} from 'node:fs';",
    `import {startLibrary} from ${quoted(start)};`,
    `const library = startLibrary(JSON.parse(readFileSync(new URL(${quoted(location.href)}), 'utf8')).written, { url: ${quoted(url.href)} });`,
    ...Object.keys(document.written.original.out).map(name => name === 'default' ? 'export default library.default;'
      : /^[A-Za-z_$][\w$]*$/.test(name) ? `export const ${name} = library[${quoted(name)}];` : ''),
  ].join('\n');
  return [
    "import {readFileSync} from 'node:fs';",
    `import {startTool} from ${quoted(start)};`,
    `const document = JSON.parse(readFileSync(new URL(${quoted(location.href)}), 'utf8'));`,
    `await startTool(document.written, ${quoted(url.href)});`,
  ].join('\n');
}

/** @param {string} specifier @param {any} context @param {Function} nextResolve */
export async function resolve(specifier, context, nextResolve) {
  const relative = specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('/');
  if (specifier.startsWith('file:') || (relative && context.parentURL?.startsWith('file:'))) {
    const requested = new URL(specifier, context.parentURL);
    requested.search = requested.hash = '';
    const url = new URL(same(requested.href));
    if (generated.has(url.href)) return { url: url.href, shortCircuit: true };
    if (url.href.startsWith(tools.href) && !url.href.startsWith(tools.href + 'retirement/') && /\.m?js$/.test(url.pathname) && !existsSync(url)) {
      const location = new URL(url.href.replace(/\.m?js$/, '.sej.json'));
      if (existsSync(location)) {
        generated.set(url.href, startOf(requested, location));
        return { url: url.href, shortCircuit: true };
      }
    }
  }
  return nextResolve(specifier, context);
}

/** @param {string} url @param {any} context @param {Function} nextLoad */
export function load(url, context, nextLoad) {
  const source = generated.get(url);
  if (source) return { source, format: 'module', shortCircuit: true };
  return nextLoad(url, context);
}
