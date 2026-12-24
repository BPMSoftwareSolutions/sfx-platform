// A Build entry is a single SEJ source. Unlike an imported page it needs no
// module loader, controller, fixture answers or access to the parent document.
import { runSource } from './kernel.js';
import { hostsOf } from './hosts.js';
import { sha256 } from '../../sej/js/declaration.js';
import { validate } from '../../sej/js/schema.js';
import K from '../data/kernel.json' with { type: 'json' };

// Only the declarative view port is available here. A project's binding can
// narrow that contract, but it cannot grant browser actions or executable markup.
const host = K.hosts.find(h => h.effect === 'draws' && h.api === 'document');
const tags = new Set('main header footer section article aside nav div span h1 h2 h3 h4 h5 h6 p br hr strong b em i small code pre blockquote ul ol li dl dt dd table thead tbody tfoot tr th td caption details summary time mark'.split(' '));
/** @param {any} nodes @param {number} [depth] @returns {boolean} */
function safeView(nodes, depth = 0) {
  return depth < 64 && Array.isArray(nodes) && nodes.every(n => typeof n === 'string' || (
    n && tags.has(n.tag) && Object.keys(n).every(k => ['tag', 'text', 'children', 'attrs'].includes(k))
    && Object.keys(n.attrs ?? {}).every(k => /^(class|title|role|lang|dir|aria-[a-z-]+)$/.test(k))
    && (n.children == null || safeView(n.children, depth + 1))));
}

/** Run the assembled entry against the actual document of the opaque frame.
 * @param {any} page @param {Document} doc @param {(event: any) => Promise<void>} [observe]
 * @param {(call: any) => Promise<any>} [invoke] */
export async function openBuildPage({ entry, source, bindings, given, lookup }, doc, observe, invoke) {
  const [binding] = bindings;
  if (!host || entry.kind !== 'page' || entry.kernel !== K.kernel.id || bindings.length !== 1
    || binding.kernel !== entry.kernel || binding.port?.id !== binding.provider
    || !binding.port?.request || !binding.port.answer) return { unsupported: true };
  if (lookup ? !invoke || !given || binding.through !== 'generic-capability-invocation'
    : binding.provider !== host.id || binding.profile?.host !== host.id || binding.profile.kernel !== entry.kernel)
    return { unsupported: true };
  if (sha256(source) !== entry.circuit) throw Error('Entry digest mismatch');
  const src = JSON.parse(source);
  if ((lookup && (src.steps.length !== 1 || !src.steps[0].provider || src.steps[0].each))
    || src.steps.some((/** @type {any} */ st) => st.runs || (st.provider && st.provider !== binding.provider))
    || src.given.some((/** @type {any} */ field) => field.schema && validate(field.schema, given[field.name]).length))
    throw Error('Invalid page entry');
  const hosts = hostsOf(doc), regions = new Map();
  let returned;
  await observe?.({ phase: 'input' });
  const run = await runSource(src, given, {
    contractsOf: () => binding.port,
    resolutionOf: () => binding.profile ?? { kernel: binding.kernel, through: binding.through },
    async resolve(/** @type {any} */ step, /** @type {any} */ request) {
      const call = { name: step.name, provider: step.provider };
      await observe?.({ phase: 'call', ...call });
      if (lookup && invoke) {
        returned = await invoke({ ...call, request });
        if (validate(binding.port.answer, returned).length) throw Error('Invalid provider answer');
        await observe?.({ phase: 'answer', ...call });
        return { answer: returned };
      }
      if (step.provider !== host.id || !request || 'action' in request || !safeView(request.view)
        || validate(host.request, request).length) throw Error('Invalid view');
      if (!regions.has(request.region)) {
        const root = doc.createElement('div');
        regions.set(request.region, root);
        doc.body.append(root);
      }
      const answer = hosts.embody(request, { region: (/** @type {string} */ id) => regions.get(id) });
      if (validate(host.answer, answer).length) throw Error('Invalid drawing answer');
      await observe?.({ phase: 'answer', ...call });
      return { answer };
    },
  });
  if (run.caught || !run.outcome || (lookup ? !returned || run.result !== returned : !regions.size)) throw Error('Page did not complete');
  // The rendered page remains in the frame. Send only the steps taken and the outcome.
  return { kernel: entry.kernel, outcome: run.outcome, steps: run.steps.map(({ name, skipped }) => ({ name, skipped })) };
}
