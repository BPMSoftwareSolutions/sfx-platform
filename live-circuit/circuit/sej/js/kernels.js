// @ts-check
/**
 * The runtime kernel that runs each provider, and how every circuit stands it (the shared plan's decision 11): one rule, the rule a fixture
 * run's resolution follows (from-sej.js fixtureRunOf), so what a page draws and what runs never disagree.
 *
 *   kernelOfProvider(KS, provider, run?)   the kernel its profile names, else the run's kernel (given, else the first the host keeps), which
 *                                          invokes it through the generic capability invocation → { kernel, through } (null with no kernels)
 *   kernelsOfProvider(KS, provider, run?)  every kernel it stands under: each its profile names in `kernels` that the host keeps (a provider
 *                                          bound under several kernels, the first resolving it), else the one kernelOfProvider names → [{ kernel, through }]
 *   kernelsOf(ports?, K?)                  the kernels a circuit is drawn with: sej/data/kernels.json, and for every provider whose port declares
 *                                          an entry in a language, a profile naming that language's kernel (its first entry's)
 *   kernelPicSvg(k, x, y, size)            a kernel's language mark in a drawing (sej/data/art.json), on its plate; else its glyph's place
 *   kernelPicHtml(k, cls?)                 the same mark in a lens, a tile or a popup
 *   KERNELS                                sej/data/kernels.json, held to its contract here (so the console reads its kernels without
 *                                          loading the whole engine)
 *   KERNEL_MARKS                           each kernel mark's address, by its asset id (sej/data/art.json)
 *
 * Every provider has a kernel, so every circuit stands at least one. The estate's capabilities have no profiles today, so their providers stand
 * under Node, which is true: the estate's runs execute on ScenarioKernel.NodePlatform.
 */
import kernels from '../data/kernels.json' with { type: 'json' };
import art from '../data/art.json' with { type: 'json' };
import kernelsContract from '../contracts/kernels.schema.json' with { type: 'json' };
import artContract from '../contracts/art.schema.json' with { type: 'json' };
import { problems } from '../../contract-check.js';
import { live } from './model.js';
import { esc } from './draw.js';

const departures = [...problems(kernelsContract, kernels).map((p) => `sej/data/kernels.json ${p}`), ...problems(artContract, art).map((p) => `sej/data/art.json ${p}`)];
if (departures.length) throw new Error(`The engine's kernels depart from their contracts:\n${departures.join('\n')}`);

export const KERNELS = kernels;
/** @type {Record<string, string>} */
export const KERNEL_MARKS = Object.fromEntries(Object.entries(art.pictures).map(([id, p]) => [id, new URL(`../${p.file}`, import.meta.url).pathname]));

/**
 * @param {{ kernels?: any[], profiles?: Record<string, any> } | null | undefined} KS the kernels and each provider's profile
 * @param {string} id the provider @param {string | null} [run] the run's kernel
 * @returns {{ kernel: string, through: 'profile' | 'generic-capability-invocation' } | null}
 */
export function kernelOfProvider(KS, id, run) {
  const has = (/** @type {any} */ k) => !!k && (KS?.kernels ?? []).some((/** @type {any} */ x) => x.id === k);
  const own = KS?.profiles?.[id]?.kernel;
  if (has(own)) return { kernel: own, through: 'profile' };
  const r = has(run) ? run : KS?.kernels?.[0]?.id;
  return r ? { kernel: r, through: 'generic-capability-invocation' } : null;
}

/**
 * Every kernel a provider stands under: a profile that names several (`kernels`, a provider bound under each) stands it under every one the
 * host keeps, in the profile's order; any other stands it under the one kernelOfProvider names.
 * @param {{ kernels?: any[], profiles?: Record<string, any> } | null | undefined} KS @param {string} id @param {string | null} [run]
 * @returns {{ kernel: string, through: 'profile' | 'generic-capability-invocation' }[]}
 */
export function kernelsOfProvider(KS, id, run) {
  const named = KS?.profiles?.[id]?.kernels;
  const held = Array.isArray(named) ? [...new Set(named)].filter((k) => (KS?.kernels ?? []).some((/** @type {any} */ x) => x.id === k)) : [];
  if (held.length > 1) return held.map((kernel) => ({ kernel, through: /** @type {'profile'} */ ('profile') }));
  const one = kernelOfProvider(KS, id, run);
  return one ? [one] : [];
}

/** @param {any[]} [ports] the providers' ports, each with its provider and its entries @param {any} [K] sej/data/kernels.json */
export function kernelsOf(ports = [], K = KERNELS) {
  const profiles = { ...(K.profiles ?? {}) };
  for (const p of (ports ?? []).filter(live)) {
    const e = (p.entries ?? [])[0], k = e && K.kernels.find((/** @type {any} */ x) => x.language === e.language);
    if (k && !profiles[p.provider]) profiles[p.provider] = { kernel: k.id, entry: e };
  }
  return { ...K, profiles };
}

/** @param {string | undefined} id */
const artOf = (id) => { const p = id ? /** @type {any} */ (art.pictures)[id] : null; return p ? { ...p, url: KERNEL_MARKS[id] } : null; };

/** @param {any} k a kernel @param {number} x @param {number} y @param {number} size */
export function kernelPicSvg(k, x, y, size) {
  const A = artOf(k?.art);
  if (!A) return '';
  return `<rect class="art-plate p-${A.plate ?? 'light'}" x="${x - 3}" y="${y - 3}" width="${size + 6}" height="${size + 6}" rx="7"/><image class="art-img" href="${esc(A.url)}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
}

/** @param {any} k a kernel @param {string} [cls] */
export function kernelPicHtml(k, cls = '') {
  const A = artOf(k?.art);
  return A ? `<img class="art-pic a-mark p-${A.plate ?? 'light'}${cls ? ` ${cls}` : ''}" alt="" src="${esc(A.url)}">` : '';
}
