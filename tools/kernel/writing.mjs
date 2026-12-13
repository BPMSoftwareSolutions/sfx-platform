// Local qualification of the tools revision: the module rules at the revision
// tools.json pins, and the tools rules above them, read by the trusted,
// digest-checked parser program with the tools writing composed into its
// module writer. A tool file is always an input string to Acorn. Nothing here
// publishes or activates a declaration or installs a migration.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { CIRCUIT } from '../frontend-kernel/compose.mjs';
import { foundation, hash } from '../frontend-kernel/mapping.mjs';
import { buildParserDeclaration } from '../frontend-kernel/parser/declaration.mjs';
import { moduleProposal } from '../frontend-kernel/writing/modules.mjs';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const text = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const writing = path.join(ROOT, 'docs/frontend-kernel/writing');
export const change = json(path.join(writing, 'tools.json'));
const latest = change.revisions.at(-1);
const schema = json(path.join(CIRCUIT, 'sej/contracts/sej-source.schema.json'));
// The module writer's dispatch: the tools boundary is decided before it.
const ANCHOR = 'const selected = ruleFor(syntax);';

export function toolProposal() {
  const candidate = moduleProposal(change.modules);
  const frontend = candidate.definition.semantics.frontend;
  assert.equal(frontend.writes.revisions.at(-1).n, change.modules);
  assert.ok(change.revisions[0].n > change.modules, 'A tools revision follows the module revision it builds on');
  frontend.writes.revisions.push(...change.revisions);
  frontend.writes.rules.push(...structuredClone(change.rules));
  const contract = json(path.join(CIRCUIT, 'agent/frontend/contracts/mechanics.schema.json'));
  const { authority: id, basis } = foundation.addition;
  const authority = { id, revision: basis.revision + 1, digest: hash(candidate.definition) };
  assert.deepEqual(problems(contract, { $schema: 'frontend/contracts/mechanics.schema.json', ...frontend,
    parser: { ...frontend.parser, authority } }), []);
  return candidate;
}

function noDynamicSyntax(label, source) {
  if (/\b(?:eval|Function)\s*\(/.test(source) || /\bimport\s*\(/.test(source) || /^\s*(?:import|export)\b/m.test(source))
    throw Error(label + ' must be a classic script without a dynamic execution or import form');
}

/** The tools writing composed into the pinned module bundle, by its one anchor. */
export async function toolProgram() {
  const { entry, dependency } = await buildParserDeclaration({ moduleBindings: change.modules });
  const [compile, run] = entry.operations[0].program;
  const tools = text(path.join(writing, 'tools.js'));
  noDynamicSyntax('writing/tools.js', tools);
  const base = compile.arguments[0].value;
  assert.equal(base.split(ANCHOR).length, 2, 'The module dispatch changed');
  const bundle = base.replace(ANCHOR, () => tools + '\n' + ANCHOR);
  return { bundle, bundleDigest: sha256(bundle), toolsDigest: sha256(tools),
    options: run.arguments[1].value, archive: dependency.artifacts[0] };
}

/** Whether a source and every source it runs make no host call. @param {Record<string, any>} sources @param {string} id */
function pureOf(sources, id, seen = new Set()) {
  if (seen.has(id)) return true;
  seen.add(id);
  return (sources[id]?.steps ?? []).every((/** @type {any} */ st) => !st.provider && (!st.runs || pureOf(sources, st.runs, seen)));
}

/**
 * The retired libraries a tools file imports: each a <name>.sej.json beside it whose original has left. Each export is
 * linked by its port's source, parameters, type and purity, and the written run enters it as a scenario of its own
 * document.
 * @param {string} file a repository-relative path @param {string} source
 */
export function linksOf(file, source) {
  /** @type {Record<string, any>} */
  const links = Object.create(null), documents = Object.create(null);
  for (const [, specifier] of source.matchAll(/\bfrom\s*['"](\.{1,2}\/[^'"]+\.mjs)['"]/g)) {
    const target = path.join(ROOT, path.dirname(file), specifier), document = target.replace(/\.mjs$/, '.sej.json');
    if (specifier in links || fs.existsSync(target) || !fs.existsSync(document)) continue;
    const text = fs.readFileSync(document, 'utf8'), written = JSON.parse(text).written;
    if (written?.original?.kind !== 'library') continue;
    const init = written.original.initialize;
    const sourceInfo = (/** @type {string} */ id) => ({ source: id, pure: pureOf(written.sources, id),
      canFail: written.sources[id].outcomes.some((/** @type {any} */ outcome) => outcome.classification === 'failure') });
    const initialize = init && { ...sourceInfo(written.app.ports[init.port].source), url: init.url, bindings: init.bindings };
    // Exported RegExp objects belong to the Node boundary. A source link can
    // only pass JSON, so leave those imports to the loader.
    links[specifier] = Object.fromEntries(Object.entries(/** @type {Record<string, string>} */ (written.original.out))
      .filter(([, port]) => !init?.patterns[port]).map(([name, port]) => {
        const entry = written.original.construct.find((/** @type {any} */ e) => e.port === port), id = written.app.ports[port].source;
        return [name, { ...sourceInfo(id), params: entry.params.map((/** @type {any} */ p) => p.name), type: entry.type,
          ...(initialize ? { initialize } : {}) }];
      }));
    documents[specifier] = { written, document: path.relative(ROOT, document).replaceAll(path.sep, '/'), digest: sha256(text) };
  }
  return { links, documents };
}

/** Joins into a written document every linked source its runs enter, and names each library it entered. @param {any} written @param {Record<string, any>} documents */
function join(written, documents) {
  /** @type {Record<string, any>} */
  const entered = {};
  const visit = (/** @type {any} */ sources) => {
    for (const src of Object.values(sources)) for (const st of src.steps ?? []) {
      if (!st.runs || written.sources[st.runs]) continue;
      const [specifier, d] = Object.entries(documents).find(([, x]) => x.written.sources[st.runs]) ?? [];
      if (!d) continue;
      entered[specifier] = { document: d.document, digest: d.digest };
      written.sources[st.runs] = d.written.sources[st.runs];
      if (d.written.trace?.[st.runs]) written.trace[st.runs] = d.written.trace[st.runs];
      visit({ [st.runs]: written.sources[st.runs] });
    }
  };
  visit(written.sources);
  if (Object.keys(entered).length) written.original.linked = entered;
  return written;
}

export async function qualifyTools() {
  const { bundle, bundleDigest, toolsDigest, options, archive } = await toolProgram();
  const program = new Script(bundle);
  const { definition } = toolProposal();
  const mapping = definition.semantics.frontend;
  const { authority: id, basis } = foundation.addition;
  const authority = { id, revision: basis.revision + 1, canonical: hash(definition) };
  function read(file, source, frontend = {
    revision: latest.n, includeSource: false, model: { names: {}, failures: [], types: {} },
  }, links) {
    const linking = links ? { links, documents: {} } : linksOf(file, source);
    const request = { file, source, digest: sha256(source), bytes: Buffer.byteLength(source), mapping, authority,
      frontend, links: linking.links, status: 'READY', memberDigest: archive.member.digest, archiveDigest: archive.digest };
    const result = JSON.parse(JSON.stringify(program.runInNewContext({ request }, options)));
    if (result.written) join(result.written, linking.documents);
    for (const s of Object.values(result.written?.sources ?? {})) assert.deepEqual(problems(schema, s), [], s.id);
    return result;
  }
  return { read, authority, bundleDigest, toolsDigest, revision: latest.n };
}

/** A tool file's text as the reader sees it. @param {string} file a repository-relative path */
export const toolSource = file => text(path.join(ROOT, file));

async function main(args) {
  const { read } = await qualifyTools();
  for (const file of args.filter(a => !a.startsWith('--'))) {
    const answer = read(file, toolSource(file));
    const w = answer.written;
    if (!w) { console.log(file, answer.status, answer.code ?? ''); continue; }
    if (args.includes('--json')) { console.log(JSON.stringify(answer, null, 2)); continue; }
    console.log(file, 'revision', w.n, w.original.kind, 'holes', w.holes.length);
    for (const h of w.holes) console.log('  ', h.line, h.node, h.text);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main(process.argv.slice(2));
