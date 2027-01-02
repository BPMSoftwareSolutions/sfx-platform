// What answers register-feature.sej.json in this checkout: it reads each feature into its parts, with the contracts and lists the repository
// holds, and writes back the documents the circuit worked out. Nothing is decided here.
//   registerAnswers({ featureFiles, compiled, circuitOf }) → { files }
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registry } from '../../live-circuit/circuit/agent/frontend/interface-binding.mjs';
import { casesIn } from '../../live-circuit/circuit/agent/js/feature-cases.js';
import { WORKED_OUT } from '../../live-circuit/circuit/sej/js/feature.js';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), AGENT = 'live-circuit/circuit/agent/', INTERFACE = AGENT + 'frontend/data/interface/', TOOLS = 'tools/page-circuits/features/';
const APP = 'https://sidefx-web-staging.azurewebsites.net/circuit/', at = (/** @type {string} */ file) => path.join(ROOT, file), has = (/** @type {string} */ file) => fs.existsSync(at(file));
const read = (/** @type {string} */ file) => fs.readFileSync(at(file), 'utf8').replaceAll('\r\n', '\n'), upper = (/** @type {string} */ s) => s.slice(0, 1).toUpperCase() + s.slice(1);
const DERIVED = 'as its recorded cases show it.';

/** The shape every one of these values has. @param {any[]} values @returns {any} */
function shapeOf(values) {
  const typeOf = (/** @type {any} */ v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v), types = [...new Set(values.map(typeOf))].sort(), objects = values.filter((v) => typeOf(v) === 'object'), lists = values.filter(Array.isArray);
  const keys = [...new Set(objects.flatMap((o) => Object.keys(o)))], items = lists.flat();
  return { type: types.length === 1 ? types[0] : types, ...(objects.length ? { additionalProperties: false, required: keys.filter((k) => objects.every((o) => k in o)), properties: Object.fromEntries(keys.map((k) => [k, shapeOf(objects.filter((o) => k in o).map((o) => o[k]))])) } : {}),
    ...(items.length ? { items: shapeOf(items) } : {}) };
}
/** Where a feature's text stands: beside the page's, or with the page tools. @param {string} id */
const standing = (id) => [INTERFACE, TOOLS].map((dir) => dir + id + '.feature').find(has);

/** @param {{ compiled: (text: string) => any, circuitOf: (id: string, file?: string) => any }} own */
export function registerAnswers({ compiled, circuitOf }) {
  const files = {
    /** @param {{ features: string[] }} asked */
    reads({ features }) {
      return {
        features: features.map((id) => {
          const file = standing(id), text = file ? read(file) : '', { refused, spec } = file ? compiled(text) : { refused: 'no feature has that name' };
          if (refused) return { id, refused };
          const page = /** @type {string} */ (file).startsWith(INTERFACE), cases = casesIn(text), asked = spec.providers.filter((/** @type {any} */ p) => p.id !== WORKED_OUT), circuit = path.basename(circuitOf(id, file).file, '.sej.json');
          return { id, refused: null, file, within: /** @type {string} */ (file).replace(AGENT, ''), contract: /** @type {string} */ (file).replace(/\.feature$/, '.contract.json'), place: page ? 'page' : 'tool', circuit, title: spec.title, who: upper(spec.story.as), goal: upper(spec.story.soThat), about: spec.purpose || spec.title,
            asked: `What is given when ${spec.event.responsibility}.`, input: spec.input.contract, fields: spec.input.fields.map((/** @type {any} */ f) => ({ name: f.name, says: f.says, required: f.required !== false, schema: f.schema })), result: spec.outcomeContract,
            answer: JSON.parse(spec.ruleRows.find((/** @type {string} */ r) => r.startsWith('#@answer ')).slice(9)), providers: [...new Set(asked.map((/** @type {any} */ p) => p.id))].map((p) => { const steps = asked.filter((/** @type {any} */ x) => x.id === p); return { id: p, kind: steps[0].kind, says: steps.map((/** @type {any} */ x) => x.says) }; }),
            own: { id: circuit, kind: 'module', says: spec.providers.filter((/** @type {any} */ p) => p.id === WORKED_OUT).map((/** @type {any} */ p) => p.says) },
            scenarios: spec.scenarios.map((/** @type {any} */ s) => ({ id: s.id, given: s.given, when: s.when, providers: (s.providers ?? []).map((/** @type {string} */ p) => (p === WORKED_OUT ? circuit : p)), cases: s.fixtures?.length ?? 0 })), cases: cases.length,
            lines: text.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('# ')).map((l) => l.slice(2)),
            shapes: [...new Set(asked.map((/** @type {any} */ p) => p.id))].flatMap((p) => { const said = cases.flatMap((c) => asked.filter((/** @type {any} */ x) => x.id === p && x.step in (c.answers ?? {})).map((/** @type {any} */ x) => c.answers[x.step])); return said.length ? [{ provider: p, schema: shapeOf(said) }] : []; }),
            modules: page ? fs.readdirSync(at(AGENT + 'js')).filter((f) => f.endsWith('.js') && !CIRCUIT_FILES.has('/circuit/agent/js/' + f) && read(AGENT + 'js/' + f).includes('@capability:' + id)).map((f) => f.slice(0, -3)) : [] };
        }),
        contracts: Object.entries(registry.interfaceContracts).map(([id, file]) => ({ id, derived: JSON.parse(read(AGENT + file)).description?.endsWith(DERIVED) ?? false })),
      };
    },
    /** @param {any} asked */
    writes({ features, documents, contracts, bindings, modules, record }) {
      const out = new Map(documents.map((/** @type {any} */ d) => [d.file.startsWith('frontend/') ? AGENT + d.file : d.file, JSON.stringify(d.json, null, 1) + '\n']));
      for (const id of features) { const { file, text } = circuitOf(id, standing(id)); out.set(file, text); }
      if (bindings.length) {
        const said = JSON.parse(read(AGENT + 'registry.json')), add = (/** @type {string[]} */ list, /** @type {string} */ one) => { if (!list.includes(one)) list.splice(list.at(-1)?.endsWith('page.binding.json') ? -1 : list.length, 0, one); };
        for (const b of bindings) { add(said.interface, b.feature); add(said.interfaceBindings, b.contract.replace(AGENT, '')); }
        for (const c of contracts) said.interfaceContracts[c.id] ??= c.file.replace(AGENT, '');
        out.set(AGENT + 'registry.json', JSON.stringify(said, null, 1) + '\n');
        const list = (/** @type {string} */ text, /** @type {string} */ name, /** @type {string[]} */ more, sorted = false) => text.replace(new RegExp(`(const ${name} = \\[)([^\\]]*)(\\])`), (_, a, held, z) => { const was = held.split(',').map((/** @type {string} */ x) => x.trim().slice(1, -1)), all = [...was, ...more.filter((m) => !was.includes(m))]; return all.length === was.length ? a + held + z : a + (sorted ? all.sort() : all).map((x) => `'${x}'`).join(',') + z; });
        out.set('live-circuit/circuit/web-assets.mjs', list(list(read('live-circuit/circuit/web-assets.mjs'), 'agentModules', modules), 'sejParts', bindings.map((/** @type {any} */ b) => b.circuit), true));
        let listed = read('docs/features.md').split('\n');
        for (const b of bindings) { const link = `](../${AGENT}${b.feature})`; if (listed.some((l) => l.includes(link))) continue; const end = listed.findIndex((l) => l.startsWith('## Conversion')); listed.splice(listed.findLastIndex((l, i) => i < end && l.startsWith('- [')) + 1, 0, `- [${b.title}${link}`); }
        out.set('docs/features.md', listed.join('\n'));
      }
      if (record) {
        const name = `docs/maintenance/${record.name}-${record.on}.md`, link = (/** @type {string} */ says, /** @type {string} */ to) => `[${says}](${to})`, project = (/** @type {any} */ r) => APP + 'agent?frontend=project&project=' + r.project + '&view=assembly', run = (/** @type {string} */ id) => link(id.slice(0, 8), APP + 'run-analysis?run=' + id);
        const table = ['| Feature | Its scenarios | Compiled in | Cases held in Project code |', '| --- | --- | --- | --- |', ...record.rows.map((/** @type {any} */ r) => `| ${link(r.title, '../../' + r.file)} | ${r.proved} of ${r.scenarios} have a case | ${r.run ? run(r.run) : 'Not compiled in the estate yet'} | ${r.of === null ? `Not run in Project code yet. It holds ${r.cases}` : `${r.held} of ${r.of}, in ${link('its project', project(r))}`} |`)].join('\n');
        const HEAD = '## What each feature came to', was = has(name) ? read(name) : `# ${record.title}\n\n**${record.day} · Project code**\n\n${record.says}\n\n${HEAD}\n\n`, from = was.indexOf(HEAD), next = was.indexOf('\n## ', from + 1);
        out.set(name, was.slice(0, from) + HEAD + '\n\n' + table + '\n' + (next < 0 ? '' : was.slice(next)));
        const newest = (/** @type {string[]} */ rows, /** @type {string} */ start) => { const dated = rows.map((l, i) => ({ i, on: l.startsWith(start) ? /maintenance\/[a-z0-9-]+?-(\d{4}-\d{2}-\d{2})\.md/.exec(l)?.[1] ?? '' : '' })).filter((x) => x.on); const top = dated.map((x) => x.on).sort().at(-1); let i = dated.findLast((x) => x.on === top)?.i ?? rows.length - 1; while (start === '- ' && rows[i + 1]?.startsWith('  ')) i++; return i + 1; };
        for (const [file, start, row] of /** @type {[string, string, string][]} */ ([['docs/README.md', '- ', `- ${link(record.title, name.slice(5))} ${record.says[0].toLowerCase() === record.says[0] ? record.says : 'says how each was made and proved. ' + record.says}`], ['docs/evidence/README.md', '| ', `| ${record.title} | ${link(`${record.title}, ${record.on}`, '../' + name.slice(5))} connects ${record.rows.length} feature${record.rows.length === 1 ? '' : 's'} to the compile run and the cases of each. |`]])) {
          const rows = read(file).split('\n'); if (!rows.some((l) => l.includes(path.basename(name)))) rows.splice(newest(rows, start), 0, row); out.set(file, rows.join('\n'));
        }
      }
      const changed = [...out].filter(([file, text]) => !has(file) || read(file) !== text);
      for (const [file, text] of changed) { fs.mkdirSync(path.dirname(at(file)), { recursive: true }); fs.writeFileSync(at(file), text); }
      return { changed: changed.map(([file]) => file).sort() };
    },
  };
  return { files: ({ asks, ...request }) => files[asks](request) };
}
