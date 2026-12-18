import { problems } from '../../contract-check.js';
import { RUNS, hostAdmissionOf } from '../../workbench/js/runs.js';
import orgSchema from '../contracts/org.schema.json' with {type:'json'};
import repoSchema from '../contracts/repo.schema.json' with {type:'json'};
import fileSchema from '../contracts/file.schema.json' with {type:'json'};
import commands from '../data/commands.json' with {type:'json'};

const command = Object.fromEntries(commands.commands.map(c => [c.action, c.id]));
export const readAction = org => org.capability === command.public ? 'publicRead' : 'read';
export const fileReadOf = repository => commands.commands.find(c => c.action ===
  (repository?.capability === command.publicRead ? 'publicFile' : 'file'));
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
  if (action === 'public') {
    if (!validOrganization(organization)) throw Error('INVALID_ORGANIZATION');
    return hostAdmissionOf(command.public, RUNS.namespace, { organization, page: 1 });
  }
  if (!validOrganization(organization)) throw Error('INVALID_ORGANIZATION');
  const input = { organization, ...(action !== 'publicRead' && {credentialRef: credentialOf(organization)}) };
  if (action === 'read' || action === 'publicRead') {
    if ((commit != null && !SHA.test(commit)) || !repositoryName(repository)) throw Error('INVALID_REVISION');
    Object.assign(input, { repository }, commit == null ? {} : { commit });
  } else if (action !== 'list') throw Error('UNKNOWN_ACTION');
  return hostAdmissionOf(command[action], RUNS.namespace, input);
}

// A page can be empty. The assembled organization still requires at least one repository.
const pageSchema = { ...orgSchema, properties: { ...orgSchema.properties,
  repositories: { ...orgSchema.properties.repositories, minItems: 0 } } };

// Each run returns one page. Only expose the assembled list after the last page has been
// verified, including the empty trailing page for an exact multiple of the page size.
export async function publicListing(request, run, rules) {
  const repositories = [], runIds = [], names = new Set();
  const { organization } = request.input;
  let first;
  for (let page = 1; ; page++) {
    const { runId, output } = await run({ ...request, input: { organization, page } });
    const { page: received, nextPage, ...org } = output;
    const rows = org.repositories;
    if (!runId || runIds.includes(runId) || received !== page || org.id !== organization || org.capability !== command.public ||
        org.provider !== 'github' || org.by !== 'github-rest-public' || !Array.isArray(rows) || rows.length > 100 ||
        nextPage !== (rows.length === 100 ? page + 1 : null)) throw Error('INVALID_SOURCE_PAGE');
    if (problems(pageSchema, org).length) throw Error('INVALID_SOURCE_RESULT');
    if (!rows.length && !first) throw Error('NO_PUBLIC_REPOSITORIES');
    for (const row of rows) {
      if (row.private !== false || !repositoryName(row.name) || names.has(row.name.toLowerCase())) throw Error('INVALID_SOURCE_LIST');
      names.add(row.name.toLowerCase());
      repositories.push(row);
    }
    first ??= org;
    runIds.push(runId);
    if (nextPage == null) break;
  }
  const org = { ...first, repositories, runIds, runId: runIds[0] };
  return { ...org, lanes: lanesOf(org, rules) };
}

// A file of a repository read, at the commit its listing was read at, by the declared read: a GET of a published read, never a run.
export function fileRequestOf(organization, repository, path) {
  if (!SHA.test(repository?.commit) || !repositoryName(repository?.id) || !repository.paths?.includes(path)) throw Error('INVALID_FILE');
  if (!validOrganization(organization)) throw Error('INVALID_ORGANIZATION');
  const fileRead = fileReadOf(repository);
  const input = { organization, ...(fileRead.action === 'file' && {credentialRef: credentialOf(organization)}), repository: repository.id, commit: repository.commit, path };
  return { subject: fileRead.id, input, url: fileRead.route + '?' + new URLSearchParams(input) };
}

// A text's lines as an editor counts them: each ends at its newline, either kind, so a closing newline ends the last line and an empty text
// has none.
export function linesIn(text) {
  const lines = text.split(/\r?\n/);
  return lines.at(-1) === '' ? lines.slice(0, -1) : lines;
}

const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
const digestOf = async text => 'sha256:' + hex(await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
// The retained run hashes canonical JSON. Both source inputs are flat records of
// scalars. In particular, a supplied commit sorts before organization.
const sourceDigest = input => digestOf(JSON.stringify(input, Object.keys(input).sort()));

// A link identifies retained runs, never their answers. Bind each output to the exact
// public admission, including the owner (which the tree itself does not repeat).
export async function retainedSnapshot(query, call, rules, accounting) {
  const ids = query.getAll('listing'), inventory = query.get('inventory');
  const all = inventory === null ? ids : [...ids, inventory];
  if (!ids.length || query.getAll('inventory').length > 1 || new Set(all).size !== all.length ||
      !all.every(id => /^[a-zA-Z0-9-]{1,128}$/.test(id))) throw Error('INVALID_SOURCE_LINK');
  async function retained(runId, subject) {
    const path = '/workspace/runs/' + runId;
    const answer = await call(path);
    const run = answer.body, cap = run?.capability;
    if (answer.status !== 200 || run?.runId !== runId || run.state !== 'completed' || run.partial !== false ||
        cap?.subject !== subject || cap.namespace !== RUNS.namespace || !cap.inputDigest) throw Error('INVALID_SOURCE_RUN');
    const { status, body } = await call(path + '/output');
    if (status !== 200 || !body) throw Error('MISSING_SOURCE_OUTPUT');
    return { output:body, runId, digest:cap.inputDigest };
  }
  const first = await retained(ids[0], command.public);
  const request = requestOf('public', first.output.id);
  const org = await publicListing(request, async ({ input }) => {
    if (input.page > ids.length) throw Error('MISSING_SOURCE_PAGE');
    const page = input.page === 1 ? first : await retained(ids[input.page - 1], command.public);
    if (page.digest !== await sourceDigest(input)) throw Error('INVALID_SOURCE_INPUT');
    return page;
  }, rules);
  if (ids.length !== org.runIds.length) throw Error('EXTRA_SOURCE_PAGE');
  if (!inventory) return { org };
  const result = await retained(inventory, command.publicRead);
  const { id, commit } = result.output;
  if (!org.repositories.some(row => row.name === id)) throw Error('UNKNOWN_REPOSITORY');
  const pinned = requestOf('publicRead', org.id, id, commit);
  const head = requestOf('publicRead', org.id, id);
  if (result.digest !== await sourceDigest(pinned.input) &&
      result.digest !== await sourceDigest(head.input)) throw Error('INVALID_SOURCE_INPUT');
  const repo = sourceOf(pinned, result.output, rules, accounting);
  return { org, repo: { ...repo, runId: inventory } };
}
// Only the file asked for, at the commit asked for, whose text gives the digest it is answered with, is taken as read.
export async function fileOf(request, answer) {
  const { repository, commit, path } = request.input;
  if (problems(fileSchema, answer).length || answer.capability !== request.subject || answer.repository !== repository || answer.commit !== commit ||
      answer.path !== path) throw Error('INVALID_FILE_RESULT');
  const digest = await digestOf(answer.text);
  if (digest !== answer.digest) throw Error('DIGEST_MISMATCH');
  return { path, commit, digest, lines: linesIn(answer.text), by: answer.capability, taken: answer.taken ?? null, runId: answer.runId ?? null };
}

// Never accept another request's evidence, an unnamed entry, or a partial listing as a successful read.
export function sourceOf(request, answer, rules, accounting) {
  const { organization, repository, commit } = request.input;
  const list = request.subject === command.list;
  if ((!list && ![command.read, command.publicRead].includes(request.subject)) || problems(list ? orgSchema : repoSchema, answer).length || answer.capability !== request.subject ||
      answer.id !== (list ? organization : repository)) throw Error('INVALID_SOURCE_RESULT');
  if (list) {
    const names = answer.repositories.map(r => r.name);
    if (names.some(n => !repositoryName(n)) || new Set(names.map(n => n.toLowerCase())).size !== names.length) throw Error('INVALID_SOURCE_LIST');
    return { ...answer, lanes: lanesOf(answer, rules) };
  }
  if (commit == null ? !SHA.test(answer.commit) : answer.commit !== commit) throw Error('REVISION_CHANGED');
  return { ...answer, paths: answer.files, files: answer.files.length, areas: areasOf(answer.files, accounting), kept: answer.copied };
}
