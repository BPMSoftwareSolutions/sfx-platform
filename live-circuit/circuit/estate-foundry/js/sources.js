import { problems } from '../../contract-check.js';
import { RUNS, hostAdmissionOf } from '../../workbench/js/runs.js';
import orgSchema from '../contracts/org.schema.json' with {type:'json'};
import repoSchema from '../contracts/repo.schema.json' with {type:'json'};
import fileSchema from '../contracts/file.schema.json' with {type:'json'};
import commands from '../data/commands.json' with {type:'json'};

const command = Object.fromEntries(commands.commands.map(c => [c.action, c.id]));
const fileRead = commands.commands.find(c => c.action === 'file');
const SHA = /^[a-f0-9]{40}$/;

export function lanesOf(org, rules) {
  // A language is read by rule where a profile reads it (data/rules.json profiles, each with the language it reads).
  const readsOf = (/** @type {string | null} */ language) => { const ps = rules.profiles.filter((/** @type {any} */ p) => p.language === language).map((/** @type {any} */ p) => p.word); return ps.length ? ps : null; };
  const lanes = [...new Set(org.repositories.map((/** @type {any} */ r) => r.language ?? null))]
    // Each repository keeps its place in the listing (at), so a selection shows the very record it is drawn from.
    .map((language) => ({ language, repositories: org.repositories.map((/** @type {any} */ r, /** @type {number} */ at) => ({ ...r, at })).filter((/** @type {any} */ r) => (r.language ?? null) === language), reads: readsOf(language), profiles: rules.profiles.map((/** @type {any} */ p, /** @type {number} */ at) => ({ ...p, at })).filter((/** @type {any} */ p) => p.language === language) }))
    .sort((a, b) => b.repositories.length - a.repositories.length || String(a.language).localeCompare(String(b.language)));
  return lanes;
}

const repositoryName = value => typeof value === 'string' && /^[a-zA-Z0-9_.-]+$/.test(value) && !['.', '..'].includes(value);

export function areasOf(paths, accounting) {
  if (!paths.length || new Set(paths).size !== paths.length) throw Error('INVALID_FILE_LIST');
  const areas = accounting.areas.map((a, at) => ({ ...a, at, files: [] }));
  const patterns = areas.map(a => new RegExp(a.match));
  for (const file of paths) {
    if (file.includes('\\') || file.split('/').some(part => !part || part === '.' || part === '..')) throw Error('INVALID_FILE_PATH');
    const area = areas[patterns.findIndex(r => r.test(file))];
    if (!area) throw Error('UNACCOUNTED_FILE');
    area.files.push(file);
  }
  return areas.map(a => ({ ...a, count: a.files.length }));
}

export const validOrganization = name => typeof name === 'string' && /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(name);

// The vault reference for an organization, in the form the security vault seals and grants (data/commands.json credential).
export function credentialOf(organization) {
  if (!validOrganization(organization)) throw Error('INVALID_ORGANIZATION');
  return commands.credential.replace('{org}', organization.toLowerCase());
}

// A read names a full commit, or none: then the source reads the repository's current head and answers the commit it read.
export function requestOf(action, organization, repository, commit) {
  const input = { organization, credentialRef: credentialOf(organization) };
  if (action === 'read') {
    if ((commit != null && !SHA.test(commit)) || !repositoryName(repository)) throw Error('INVALID_REVISION');
    Object.assign(input, { repository }, commit == null ? {} : { commit });
  } else if (action !== 'list') throw Error('UNKNOWN_ACTION');
  return hostAdmissionOf(command[action], RUNS.namespace, input);
}

// A file of a repository read, at the commit its listing was read at, by the declared read: a GET of a published read, never a run.
export function fileRequestOf(organization, repository, path) {
  if (!SHA.test(repository?.commit) || !repositoryName(repository?.id) || !repository.paths?.includes(path)) throw Error('INVALID_FILE');
  const input = { organization, credentialRef: credentialOf(organization), repository: repository.id, commit: repository.commit, path };
  return { subject: fileRead.id, input, url: fileRead.route + '?' + new URLSearchParams(input) };
}

// A text's lines as an editor counts them: each ends at its newline, either kind, so a closing newline ends the last line and an empty text
// has none.
export function linesIn(text) {
  const lines = text.split(/\r?\n/);
  return lines.at(-1) === '' ? lines.slice(0, -1) : lines;
}

const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
// Only the file asked for, at the commit asked for, whose text gives the digest it is answered with, is taken as read.
export async function fileOf(request, answer) {
  const { repository, commit, path } = request.input;
  if (problems(fileSchema, answer).length || answer.capability !== request.subject || answer.repository !== repository || answer.commit !== commit ||
      answer.path !== path) throw Error('INVALID_FILE_RESULT');
  const digest = 'sha256:' + hex(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(answer.text)));
  if (digest !== answer.digest) throw Error('DIGEST_MISMATCH');
  return { path, commit, digest, lines: linesIn(answer.text), by: answer.capability, taken: answer.taken ?? null, runId: answer.runId ?? null };
}

// Never accept another request's evidence, an unnamed entry, or a partial listing as a successful read.
export function sourceOf(request, answer, rules, accounting) {
  const { organization, repository, commit } = request.input;
  const list = request.subject === command.list;
  if ((!list && request.subject !== command.read) || problems(list ? orgSchema : repoSchema, answer).length || answer.capability !== request.subject ||
      answer.id !== (list ? organization : repository)) throw Error('INVALID_SOURCE_RESULT');
  if (list) {
    const names = answer.repositories.map(r => r.name);
    if (names.some(n => !repositoryName(n)) || new Set(names.map(n => n.toLowerCase())).size !== names.length) throw Error('INVALID_SOURCE_LIST');
    return { ...answer, lanes: lanesOf(answer, rules) };
  }
  if (commit == null ? !SHA.test(answer.commit) : answer.commit !== commit) throw Error('REVISION_CHANGED');
  return { ...answer, paths: answer.files, files: answer.files.length, areas: areasOf(answer.files, accounting), kept: answer.copied };
}
