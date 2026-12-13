// The converter's program on this machine, given the request the catalogue's command gives it: a file with the files it links to, each
// attached as the app attaches it, read and written by the newest rules. Every attached file is parser data.
import { Script } from 'node:vm';
import { hash } from '../mapping.mjs';
import { buildParserDeclaration } from '../parser/declaration.mjs';
import { latest, moduleProposal } from './modules.mjs';

export { attachmentOf } from './attachment.mjs';

/** The rules for whole modules, as the command declares them, and what its answers cite. */
export const AUTHORITY = 'node-module-mappings.v1';

export async function linkedReader({ revision = latest, fetchImpl = fetch } = {}) {
  const mapping = moduleProposal(revision).definition.semantics.frontend;
  const built = await buildParserDeclaration({ moduleBindings: revision, links: true, fetchImpl });
  const [compile, run] = built.entry.operations[0].program, [archive] = built.dependency.artifacts;
  const script = new Script(compile.arguments[0].value);
  // What the command declares beside the caller's request. A caller supplies none of it.
  const declared = { mapping, authority: { id: AUTHORITY, revision, canonical: hash(mapping) }, status: 'READY',
    memberDigest: archive.member.digest, archiveDigest: archive.digest };
  return { ...built, declared, read: ({ file, links, frontend, project, declared: other }) =>
    JSON.parse(JSON.stringify(script.runInNewContext({ request: { file, links, frontend, ...(project ? { project } : {}), ...structuredClone(other ? { ...declared, ...other } : declared) } }, run.arguments[1].value))) };
}
