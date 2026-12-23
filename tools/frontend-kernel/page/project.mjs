// Qualification material only. Never packaged into the web client.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { attachmentOf, linkedReader } from '../writing/linked.mjs';
import { CIRCUIT, ROOT, mine } from '../compose.mjs';
import { sejProblems } from '../validate-sej.mjs';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { readPageProject } from '../../../live-circuit/circuit/agent/js/page-project.js';

export const commit = 'fe49bb40c12d551e304fd48560f25be55365f81c';
export const entry = 'src/main.js';
export const library = 'src/index.ts';
export const out = resolve(ROOT, 'artifacts/frontend-kernel/tiny-svg-editor');
export async function filesOf() {
  const response = await fetch('https://raw.githubusercontent.com/BPMSoftwareSolutions/tiny-svg-editor/' + commit + '/' + library,
    { redirect: 'error' });
  assert.equal(response.status, 200);
  const source = await response.text();
  assert.equal(sha256(source), 'sha256:eb56798122534f4c78c3ec5b8e8787cad39275f68b954020f28caa2936512539');
  const declaration = { id: 'tiny-svg-editor', entry, page: true, examples: {} };
  return { [entry]: await readFile(new URL('main.js', import.meta.url), 'utf8'), [library]: source,
    'project.json': JSON.stringify(declaration, null, 1) + '\n' };
}
export const attach = (path, source) => attachmentOf({ path, name: path, source });
export async function parameters() {
  const files = await filesOf(), reader = await linkedReader();
  const code = await readFile(resolve(CIRCUIT, 'kernel/js/controller.js'), 'utf8');
  const invoke = async request => ({ output: reader.read(request), runId: 'local-' + request.file.path });
  const { languages } = JSON.parse(await readFile(resolve(CIRCUIT, 'agent/data/languages.json'), 'utf8'));
  return { entry, files, attach, invoke, contract: sejProblems, kernel: mine('data/kernel.json'), languages,
    controllerDigest: sha256(code.replaceAll('\r\n', '\n')) };
}

if (fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const options = await parameters();
  const { readings } = await readPageProject(options);
  await mkdir(resolve(out, 'src'), { recursive: true });
  for (const [file, text] of Object.entries(options.files)) await writeFile(resolve(out, file), text);
  console.log({ out, readings });
}
