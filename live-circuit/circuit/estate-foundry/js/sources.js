import { problems } from '../../contract-check.js';
import { RUNS, hostAdmissionOf } from '../../workbench/js/runs.js';
import orgSchema from '../contracts/org.schema.json' with {type:'json'};
import repoSchema from '../contracts/repo.schema.json' with {type:'json'};
import commands from '../data/commands.json' with {type:'json'};

export function lanesOf(org, rules) {
  // A language is read by rule where a profile reads it (data/rules.json profiles, each with the language it reads).
  const readsOf = (/** @type {string | null} */ language) => { const ps = rules.profiles.filter((/** @type {any} */ p) => p.language === language).map((/** @type {any} */ p) => p.word); return ps.length ? ps : null; };
  const lanes = [...new Set(org.repositories.map((/** @type {any} */ r) => r.language ?? null))]
    // Each repository keeps its place in the listing (at), so a selection shows the very record it is drawn from.
    .map((language) => ({ language, repositories: org.repositories.map((/** @type {any} */ r, /** @type {number} */ at) => ({ ...r, at })).filter((/** @type {any} */ r) => (r.language ?? null) === language), reads: readsOf(language), profiles: rules.profiles.map((/** @type {any} */ p, /** @type {number} */ at) => ({ ...p, at })).filter((/** @type {any} */ p) => p.language === language) }))
    .sort((a, b) => b.repositories.length - a.repositories.length || String(a.language).localeCompare(String(b.language)));
  return lanes;
}

export function areasOf(paths, accounting) {
  if (!paths.length || new Set(paths).size !== paths.length) throw Error('INVALID_FILE_LIST');
  const areas = accounting.areas.map((a, at) => ({ ...a, at, files: [] }));
  const patterns = areas.map(a => new RegExp(a.match));
  for (const file of paths) {
    const area = areas[patterns.findIndex(r => r.test(file))];
    if (!area) throw Error('UNACCOUNTED_FILE');
    area.files.push(file);
  }
  return areas.map(a => ({ ...a, count: a.files.length }));
}

export function requestOf(action, organization, repository, commit) {
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(organization)) throw Error('INVALID_ORGANIZATION');
  const input = { organization, credentialRef: 'vault://github/' + organization.toLowerCase() };
  if (action === 'read') {
    if (!/^[a-f0-9]{40}$/.test(commit) || !/^[a-zA-Z0-9_.-]+$/.test(repository)) throw Error('INVALID_REVISION');
    Object.assign(input, { repository, commit });
  } else if (action !== 'list') throw Error('UNKNOWN_ACTION');
  return hostAdmissionOf(commands[action], RUNS.namespace, input);
}

// Never accept another request's evidence, an unnamed entry, or a partial listing as a successful read.
export function sourceOf(request, answer, rules, accounting) {
  const { organization, repository, commit } = request.input;
  const list = request.subject === commands.list;
  if (problems(list ? orgSchema : repoSchema, answer).length || answer.capability !== request.subject ||
      answer.id !== (list ? organization : repository)) throw Error('INVALID_SOURCE_RESULT');
  if (list) {
    const names = answer.repositories.map(r => r.name);
    if (names.some(n => !n || !/^[a-zA-Z0-9_.-]+$/.test(n)) || new Set(names).size !== names.length) throw Error('INVALID_SOURCE_LIST');
    return { ...answer, lanes: lanesOf(answer, rules) };
  }
  if (answer.commit !== commit) throw Error('REVISION_CHANGED');
  return { ...answer, paths: answer.files, files: answer.files.length, areas: areasOf(answer.files, accounting), kept: answer.copied };
}
