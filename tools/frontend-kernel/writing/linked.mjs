// The converter's program on this machine, given the request the catalogue's command gives it: a file with the files it links to, each
// attached as the app attaches it, read and written by the newest rules. Every attached file is parser data.
import { Script } from 'node:vm';
import { hash } from '../mapping.mjs';
import { buildParserDeclaration } from '../parser/declaration.mjs';
import { slim } from '../parser/held.mjs';
import { latest, moduleProposal } from './modules.mjs';

export { attachmentOf } from './attachment.mjs';

/** The rules for whole modules, as the command declares them, and what its answers cite. */
export const AUTHORITY = 'node-module-mappings.v1';

/** @param {{ revision?: number, fetchImpl?: typeof fetch, admit?: string[] }} [options] admit: the digest of the program the active generation serves, while a release moves from it */
export async function linkedReader({ revision = latest, fetchImpl = fetch, admit = [] } = {}) {
  const mapping = moduleProposal(revision).definition.semantics.frontend;
  const built = await buildParserDeclaration({ moduleBindings: revision, links: true, fetchImpl });
  const run = built.entry.operations[0].program.at(-1), [archive] = built.dependency.artifacts;
  // The entry stands in the binding every run reads, so it holds a guard and the program's digest. The command's own step holds the program.
  const held = slim(built, admit), step = { providerId: built.entry.providerProfileId, dependency: { objectKind: 'DEPENDENCY', namespace: 'sidefx:dependencies', id: built.dependency.dependencyId }, program: held.program };
  const script = new Script(held.program);
  // What the command declares beside the caller's request. A caller supplies none of it.
  const declared = { mapping, authority: { id: AUTHORITY, revision, canonical: hash(mapping) }, status: 'READY',
    memberDigest: archive.member.digest, archiveDigest: archive.digest };
  const readPrepared = request => JSON.parse(JSON.stringify(script.runInNewContext({ request }, run.arguments[1].value)));
  return { ...built, ...held, step, declared, readPrepared, read: ({ file, links, frontend, project, declared: other }) =>
    readPrepared({ file, links, frontend, ...(project ? { project } : {}), ...structuredClone(other ? { ...declared, ...other } : declared) }) };
}
