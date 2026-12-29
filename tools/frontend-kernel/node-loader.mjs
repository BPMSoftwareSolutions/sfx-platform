import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

const circuit = new URL('../../live-circuit/circuit/', import.meta.url);
const boot = new URL('kernel/js/boot.js', circuit).href;
const record = new URL('record.mjs', import.meta.url).href;
const generated = new Map(), observed = new Map();
const adapters = new Map();
const quoted = JSON.stringify;
const archive = new URL('retirement/', circuit).href;
let assets;

/** The clients' files, each SEJ document held to its schema. What was held is kept by digest beside them, as a packaged client keeps it, so the
 * next run in this checkout holds only a document that changed, or all of them when the schema did. Nothing keeps it in the repository. */
async function assetsOf() {
  const loaded = await import('../../live-circuit/circuit/web-assets.mjs'), record = new URL('sej-held.json', circuit), text = JSON.stringify(loaded.HELD);
  if (!existsSync(record) || readFileSync(record, 'utf8') !== text) {
    const next = new URL(`sej-held.${process.pid}.json`, circuit);
    writeFileSync(next, text);
    renameSync(next, record);
  }
  return loaded;
}

function exportsOf(names, expression) {
  return names.map((name, index) => `const e${index} = ${expression(name)}; export { e${index} as ${name} };`);
}

async function libraryOf(file, document) {
  const { CIRCUIT_FILES, moduleScript } = await (assets ??= assetsOf());
  const name = file.slice(0, -3) + '.sej.json', route = '/circuit/' + file;
  const [registered, , adapter] = CIRCUIT_FILES.get(route) ?? [];
  if (registered !== name || !adapter) return;
  const body = readFileSync(document, 'utf8').replace(/\r\n/g, '\n');
  const bundle = JSON.parse(body);
  // A page's part stands as SEJ alone, with no original: it opens on the frontend kernel, as its address does in both clients.
  if (bundle.module) return adapter.toString().replaceAll("'/circuit/", `'${circuit.href}`);
  if (bundle.written.original.kind !== 'library') return;
  const seal = 'sha256:' + createHash('sha256').update(body).digest('hex');
  if (!adapter.equals(moduleScript('/circuit/' + name, bundle, seal, circuit)))
    throw Error('Changed registered library: ' + route);
  return [
    "import {readFile} from 'node:fs/promises';",
    `import {bootDocument} from ${quoted(boot)};`,
    `const library = await bootDocument(${quoted(document.href)}, ${quoted(seal)}, url => readFile(url, 'utf8'));`,
    ...exportsOf(Object.keys(bundle.written.original.out), name => `library[${quoted(name)}]`),
  ].join('\n');
}

export function initialize({ targets = [] } = {}) {
  for (const { file, names, hasDefault } of targets) {
    const original = new URL(file, circuit);
    if (!existsSync(original) || existsSync(new URL(file.slice(0, -3) + '.sej.json', circuit)))
      throw Error('Recording requires an original module: ' + file);
    const adapter = new URL('?sfx-frontend-record', original).href;
    observed.set(original.href, adapter);
    adapters.set(adapter, [
      `import * as original from ${quoted(original.href)};`,
      `import {recordExport} from ${quoted(record)};`,
      `export * from ${quoted(original.href)};`,
      ...(hasDefault && !names.includes('default') ? [`export {default} from ${quoted(original.href)};`] : []),
      ...exportsOf(names, name => `recordExport(${quoted(file)}, ${quoted(name)}, original[${quoted(name)}])`),
    ].join('\n'));
  }
}

export async function resolve(specifier, context, nextResolve) {
  const relative = specifier.startsWith('./') || specifier.startsWith('../') || specifier.startsWith('/');
  if (specifier.startsWith('file:') || (relative && context.parentURL?.startsWith('file:'))) {
    const url = new URL(specifier, context.parentURL).href;
    // A retired original reaches a helper that has no retired copy where it stands, as the asset map sends it in both clients.
    if (url.startsWith(archive) && !existsSync(new URL(url))) {
      const standing = circuit.href + url.slice(archive.length);
      if (existsSync(new URL(standing)) || existsSync(new URL(standing.replace(/\.js$/, '.sej.json')))) return resolve(standing, context, nextResolve);
    }
    if (generated.has(url)) return { url, shortCircuit: true };
    const adapter = observed.get(url);
    if (adapter && context.parentURL !== adapter) return { url: adapter, shortCircuit: true };
    if (url.startsWith(circuit.href) && url.endsWith('.js')) {
      const file = url.slice(circuit.href.length);
      const document = new URL(file.slice(0, -3) + '.sej.json', circuit);
      if (!file.startsWith('retirement/') && existsSync(document)) {
        const source = await libraryOf(file, document);
        if (source) {
          generated.set(url, source);
          return { url, shortCircuit: true };
        }
      }
    }
  }
  return nextResolve(specifier, context);
}

export function load(url, context, nextLoad) {
  const source = generated.get(url) ?? adapters.get(url);
  if (source) return { source, format: 'module', shortCircuit: true };
  return nextLoad(url, context);
}
