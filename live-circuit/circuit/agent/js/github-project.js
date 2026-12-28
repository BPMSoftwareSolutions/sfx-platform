// Source selection is shared with Foundry. No remote URL, script, package or
// credential is passed to the browser as an executable or a request target.
import { requestOf, sourceOf, fileOf, fileRequestOf } from '../../estate-foundry/js/sources.js';
import accounting from '../../estate-foundry/data/accounting.json' with { type: 'json' };
import { catalogueIndex, INDEX } from '../../api-catalogue/js/publication.js';
import { hostAdmissionOf, RUNS } from '../../workbench/js/runs.js';
import { slugOf } from './project.js';

export function githubRequest(url) {
  const match = /^https:\/\/github\.com\/([a-z0-9-]+)\/([a-z0-9_.-]+)(?:\/(?:tree|commit)\/([a-f0-9]{40}))?\/?$/i.exec(url.trim());
  if (!match) throw Error('GITHUB_URL');
  const name = match[2].replace(/\.git$/i, '');
  if (name.length > 100) throw Error('GITHUB_URL');
  try { return requestOf('publicRead', match[1], name, match[3]?.toLowerCase()); }
  catch { throw Error('GITHUB_URL'); }
}

const sourcePath = p => /\.m?[jt]s$/.test(p) &&
  !/(^|\/)(?:\.|node_modules\/|vendor\/|dist\/|build\/|coverage\/|__tests__\/|tests?\/|spec\/)|\.(?:config|test|spec|d)\.m?[jt]s$/.test(p);
const safe = p => p.length <= 200 && /^(?:[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*\.m?[jt]s$/.test(p);

export function entryOf(files, requested) {
  if (requested) {
    if (!safe(requested) || !Object.hasOwn(files, requested)) throw Error('GITHUB_ENTRY');
    return requested;
  }
  for (const stem of ['src/main','main','src/app','app','src/index','index']) {
    const names = Object.keys(files).filter(path => path.replace(/\.m?[jt]s$/, '') === stem);
    if (names.length === 1) return names[0];
    if (names.length > 1) break;
  }
  if (Object.keys(files).length === 1) return Object.keys(files)[0];
  throw Error('GITHUB_ENTRY');
}

// Reuse only the caller of an identical library. Never replace a file in the
// snapshot, import unrelated files or inherit a project's fixtures or grants.
export function matchingPage(saved, files, paths) {
  if (!saved) return null;
  let p;
  try { p = JSON.parse(saved['project.json']); } catch { return null; }
  const entry = p?.entry;
  if (p?.page !== true || typeof entry !== 'string' || !safe(entry) || paths.includes(entry) ||
      !saved[entry] || Object.keys(saved).length !== Object.keys(files).length + 2 ||
      Object.entries(files).some(([name,text]) => saved[name] !== text)) return null;
  return entry;
}

const size = s => new TextEncoder().encode(s).length;
const message = response => response.code ?? response.body?.code ?? ('HTTP_' + response.status);
async function get(call, path) {
  const r = await call(path);
  if (r.status !== 200 || !r.body) throw Error(message(r));
  return r.body;
}

// No draft is created until the complete selection has been verified.
export async function githubSnapshot({ url, entry, call, run, savedPage, progress, current }) {
  const request = githubRequest(url);
  const { organization, repository } = request.input;
  const active = catalogueIndex(await get(call, INDEX));
  for (const id of [request.subject, 'read-public-source-file', 'arrange-agent-conversation', 'send-agent-message', 'parse-frontend-syntax']) {
    if (!active.commands.some(c => c.id === id)) throw Error('UNPUBLISHED ' + id);
  }
  current();
  const { output, runId, code } = await run(request);
  if (!runId || !output || output.status === 'REFUSED') throw Error(output?.code ?? code ?? 'INVALID_SOURCE_RESULT');
  const repo = sourceOf(request, output, null, accounting);
  if (repo.by !== 'github-git-trees') throw Error('INVALID_SOURCE_RESULT');
  const paths = repo.paths.filter(sourcePath).sort();
  if (!paths.length) throw Error('GITHUB_EMPTY');
  if (paths.length > 98) throw Error('GITHUB_LIMIT');
  for (const path of paths) if (!safe(path)) throw Error('GITHUB_PATH ' + path);
  const files = {}, sources = [];
  let bytes = 0;
  const read = async path => {
    const file = fileRequestOf(organization, repo, path);
    const answer = await get(call, file.url);
    const result = await fileOf(file, answer);
    if ((bytes += size(answer.text)) > 950000) throw Error('GITHUB_LIMIT');
    return { text: answer.text, digest: result.digest };
  };
  let declared;
  if (!entry && repo.paths.includes('project.json')) {
    current();
    const { text } = await read('project.json');
    try { declared = JSON.parse(text)?.entry; } catch { throw Error('GITHUB_ENTRY'); }
    if (typeof declared !== 'string' || !declared) throw Error('GITHUB_ENTRY');
  }
  for (const path of paths) {
    current();
    progress({ path, index: sources.length + 1, total: paths.length, commit: repo.commit });
    const { text, digest } = await read(path);
    files[path] = text;
    sources.push({ path, digest });
  }
  current();
  const github = { organization, repository, commit: repo.commit, inventory: runId, sources };
  let selected;
  if (!entry && !declared && savedPage && !paths.some(p => /^(?:src\/)?(?:main|app)\.m?[jt]s$/.test(p))) {
    const saved = await savedPage(repository);
    selected = matchingPage(saved?.files, files, repo.paths);
    if (selected) {
      files[selected] = saved.files[selected];
      github.pageFrom = saved.id;
    }
  }
  selected ??= entryOf(files, entry || declared);
  const declaration = { id: slugOf(repository).slice(0,80), entry: selected, page: true, examples: {}, github };
  files['project.json'] = JSON.stringify(declaration, null, 2) + '\n';
  if (Object.values(files).reduce((n,text) => n + size(text), 0) > 1000000 ||
      Object.values(files).some(text => text.split('\n').some(line => line.length > 100000))) throw Error('GITHUB_LIMIT');
  return { files, github, entry: selected, name: repository.slice(0,48) + ' · ' + repo.commit.slice(0,8) };
}

// A save takes a hundred files and a million characters. A larger project is
// kept in several, each into the conversation the first one opened.
function savesOf(edits) {
  const saves = [[]];
  let length = 0;
  for (const edit of edits) {
    const more = edit.write.reduce((n, line) => n + line.length + 1, 0);
    if (saves.at(-1).length === 100 || (saves.at(-1).length && length + more > 1000000)) { saves.push([]); length = 0; }
    saves.at(-1).push(edit);
    length += more;
  }
  return saves;
}

// Persist a single set of ordinary edit lines. The IDE checks the reloaded draft
// against the snapshot before admitting any conversion.
export async function saveSnapshot(snapshot, { color, run, current, progress }) {
  const { name } = snapshot;
  current();
  const made = await run(hostAdmissionOf('arrange-agent-conversation', RUNS.namespace, { project: { name, color } }));
  const id = made.runId;
  if (!id || made.output?.status !== 'KEPT' || made.output.command !== 'arrange-agent-conversation' ||
      made.output.project?.name !== name || (made.output.projectId && made.output.projectId !== id))
    throw Error(made.output?.code ?? made.code ?? 'PROJECT_NOT_CREATED');
  current();
  progress(id);
  // A run with a UI keeps Build's manifest in this same edit history. Only identity can supply its project ID.
  const files = snapshot.filesForProject ? snapshot.filesForProject(id) : snapshot.files;
  const edits = Object.entries(files).map(([file,text]) => ({ file, write: text.replace(/\n$/, '').split('\n') }));
  const saves = savesOf(edits);
  let into = null;
  for (const [i, edit] of saves.entries()) {
    current();
    const kept = await run(hostAdmissionOf('send-agent-message', RUNS.namespace, {
      conversationId: into, messageId: crypto.randomUUID(), text: snapshot.message ?? ('Import ' + snapshot.github.organization + '/' +
        snapshot.github.repository + ' at ' + snapshot.github.commit), attach: null, as: 'edit', about: null, ...(into ? {} : { project: id }), edit,
    }));
    if (!kept.runId || kept.output?.status !== 'KEPT' || kept.output.command !== 'send-agent-message' ||
        (kept.output.projectId && kept.output.projectId !== id) || (into && kept.output.conversationId !== into))
      throw Error(kept.output?.code ?? kept.code ?? 'NOT_KEPT');
    into ??= kept.output.conversationId ?? null;
    if (!into && i < saves.length - 1) throw Error('NOT_KEPT');
  }
  return id;
}

export function checkSnapshot(snapshot, project, files) {
  if (!project?.page || project.entry !== snapshot.entry || Object.keys(files).length !== Object.keys(snapshot.files).length ||
      Object.entries(snapshot.files).some(([path,text]) => files[path] !== text)) throw Error('GITHUB_CHANGED');
}
