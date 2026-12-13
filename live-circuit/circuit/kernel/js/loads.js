// @ts-check
// What a converted file's document is checked by as it loads. The boot (boot.js) and the document's screen (agent/js/frontend.js) both work
// each check out here, from what the document holds, so the screen can never say a check holds that the boot would refuse. Each check keeps
// what the document pins beside what is worked out again, so a screen can show both ends.
//   pinsOf(manifest, written, parity, sources)   each source's pins beside what they pin, worked out again
//   loadedOf({ text, code, contract, schema })   a whole document: its seven checks, its findings, and what its screen draws
import { canonical, sha256 } from '../../sej/js/declaration.js';

const lf = (/** @type {string} */ text) => text.replace(/\r\n/g, '\n');

/**
 * Every source a writing names, its pin beside what it pins: the source by its expressions, the boundary, the writing parity ran and the
 * original it retired. Null where the manifest pins no such source, or pins it twice.
 * @param {any} manifest @param {any} written @param {any} parity @param {Record<string, any>} sources
 */
export function pinsOf(manifest, written, parity, sources) {
  const boundary = sha256(canonical(written));
  const pins = manifest.sources.filter((/** @type {any} */ p) => p.module === written.module);
  const ran = parity.revisions.find((/** @type {any} */ r) => r.n === written.revision.n && r.digest === written.revision.digest) ?? null;
  const checked = /** @type {Record<string, any>} */ (Object.create(null));
  for (const id of written.sources) {
    const mine = pins.filter((/** @type {any} */ p) => p.id === id), pin = mine.length === 1 ? mine[0] : null, src = Object.hasOwn(sources, id) ? sources[id] : null;
    checked[id] = {
      pin: { pinned: pin?.digest ?? null, computed: src?.id === id ? sha256(canonical(src)) : null },
      boundary: { pinned: pin?.boundary ?? null, computed: boundary },
      written: { now: written.revision.digest, ran: pin?.parity ?? null },
      original: { pinned: pin?.original ?? null, computed: parity.copy.digest },
      // Where the original went: the file it was, or its place in retirement.
      at: !!pin && (pin.retired ?? pin.file) === parity.copy.path && (!pin.retired || pin.retired === 'retirement/' + pin.file),
    };
  }
  const each = Object.values(checked), one = new Set(written.sources).size === written.sources.length && pins.length === written.sources.length && pins.length > 0;
  return { boundary, ran, checked,
    holds: {
      boundary: one && each.every((c) => c.boundary.pinned === boundary),
      sources: one && each.every((c) => c.pin.pinned !== null && c.pin.pinned === c.pin.computed),
      parity: parity.module === written.module && !!ran?.holds && each.every((c) => c.written.ran === written.revision.digest),
      original: one && each.every((c) => c.at && c.original.pinned === parity.copy.digest),
    } };
}

/** A departure as the contract says it, with the source (or the member of the document) it is in and its place. @param {string} said */
export function findingOf(said) {
  const at = /^\$[^\s:]*/.exec(said)?.[0] ?? '$', [, member, source] = /^\$\.?([^.[]*)(?:\.([^.[]+))?/.exec(at) ?? [];
  return { source: member === 'sources' && source ? source : member || 'document', at, says: said.slice(at.length).replace(/^:?\s*/, '') };
}

/**
 * A document loaded as the page boots it: its seven checks, each with the value worked out again, and what its screen draws. The contract is
 * the one its $schema names (contract.js over .sej.schema.json), and schema that text's digest.
 * @param {{ text: string, code: string, contract: (document: any) => string[], schema: string }} o the document's and its original's text
 */
export function loadedOf({ text, code, contract, schema }) {
  const body = lf(text), document = JSON.parse(body), { file, written, parity, manifest, boundary, sources, proof = null } = document;
  const { holds, checked, boundary: computed } = pinsOf(manifest, written, parity, sources);
  const original = sha256(lf(code)), approved = boundary.approval ?? {}, evidence = document.evidence ?? {};
  for (const c of Object.values(checked)) c.original.computed = original;
  const findings = contract(document).map(findingOf);
  const now = { original, writing: written.revision.digest, boundary: computed };
  const named = { original: approved.original ?? null, writing: approved.writing ?? null, boundary: approved.boundary ?? null };
  return {
    id: file.replace(/\.js$/, ''), path: file.replace(/\.js$/, '.sej.json'), file, bytes: new TextEncoder().encode(body).length,
    kind: written.original.kind, module: written.module, revision: written.revision, order: written.sources, sources, ports: written.app.ports, views: written.app.views, original: written.original,
    loads: [
      { id: 'seal', holds: true, value: sha256(body) },
      { id: 'boundary', holds: holds.boundary, value: computed },
      { id: 'sources', holds: holds.sources, value: written.sources.length },
      { id: 'parity', holds: holds.parity, value: written.revision.digest },
      { id: 'original', holds: holds.original && original === parity.copy.digest, value: original },
      { id: 'approved', holds: canonical(named) === canonical(now), value: named.writing },
      { id: 'contract', holds: !findings.length, value: schema },
    ],
    findings, checked, approval: { approved: named, holds: now },
    retired: parity.copy.path, digest: original, code: lf(code), callers: boundary.callers ?? {}, checks: boundary.checks ?? [], proof,
    trace: evidence.trace ?? {}, examples: evidence.examples ?? [], fixtures: evidence.fixtures ?? [], retained: evidence.retained ?? [], writer: evidence.writer ?? null, holes: evidence.holes ?? [],
  };
}
