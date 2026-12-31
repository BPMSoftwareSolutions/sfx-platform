// Presses one of the page tools in this checkout. The tool is SEJ (./<tool>.sej.json), run on the frontend kernel. ./files.mjs answers what it asks.
//   node --import ./tools/frontend-kernel/register.mjs tools/page-circuits/press.mjs <tool> <request.json> [ran.json]
// The request is a file, or the JSON itself. It prints what the tool answers. With a third file, the run is kept there as keep-run-as-case takes it.
//   … press.mjs --write [feature]   writes the circuit of one feature, or of each tool, from the feature. The page loads a circuit before it is
//                                   replaced, so this comes first.
import fs from 'node:fs';
import { openSej } from '../../live-circuit/circuit/kernel/js/open-sej.js';
import { answers, circuitOf } from './files.mjs';

const [tool, request, ran] = process.argv.slice(2), here = new URL('./', import.meta.url);
if (tool === '--write') {
  for (const id of request ? [request] : fs.readdirSync(new URL('features/', here)).map((f) => f.replace(/\.feature$/, ''))) { const { refused, file, text } = circuitOf(id); if (refused) throw Error(id + ': ' + refused); fs.writeFileSync(new URL('../../' + file, here), text); console.log(file); }
} else {
  // A tool the page calls too stands with the page.
  const own = `tools/page-circuits/${tool}.sej.json`, file = fs.existsSync(new URL('../../' + own, here)) ? own : `live-circuit/circuit/agent/js/${tool}.sej.json`, doc = JSON.parse(fs.readFileSync(new URL('../../' + file, here), 'utf8')), { call, construct } = doc.module.original, given = JSON.parse(request.startsWith('{') ? request : fs.readFileSync(request, 'utf8'));
  if (ran) globalThis.sejRan = (r) => fs.writeFileSync(ran, JSON.stringify(r.ran));
  const said = await (await openSej('../../' + file))[call](...construct[0].params.map((p) => given[p.name]), answers(tool));
  console.log(JSON.stringify(said, null, 1));
  if (['STOPPED', 'NOT_KEPT', 'UNMAPPED', 'FAILED', 'NOT_READ'].includes(said.status)) process.exitCode = 1;
}
