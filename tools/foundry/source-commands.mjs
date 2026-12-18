// The Foundry's GitHub source commands (estate-foundry/data/commands.json) and their fixture twins, as the API catalogue's New command
// form takes them (Declare the steps): an id, a meaning, a response contract, a telemetry name, its route where it has one, and its steps.
//
// Each command reads the estate's date. All public reads use http-exchange-public. For http-exchange the vault reference the Foundry
// derives from the owner (vault:github-<owner>) is released in the host vault and sent as `Authorization: Bearer`, never seen by a step.
// GitHub's answers are shaped into the Foundry's contracts (estate-foundry/contracts/org, repo and file). A twin keeps every step of its
// command but its data steps, each a declared read that answers what the estate answered for that call (recorded/), so its fixture runs on
// the kernel with only its data mocked and ends in its command's success.
//
// node tools/foundry/source-commands.mjs [out.json]   writes the commands and fixture twins
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { evaluate } from '../../live-circuit/circuit/sej/js/sej.js';

const provider = JSON.parse(readFileSync(new URL('./declared-read-provider.json', import.meta.url), 'utf8'));
/** The date the twins' clock answers: the day their answers were recorded. */
export const TAKEN = '2026-12-17';
const OWNER = '^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$';
const NAME = '^(?!\\.\\.?$)[A-Za-z0-9_.-]+$';
const SHA = '^[0-9a-f]{40}$';
const PATH = '^(?!(?:.*/)?\\.\\.?(?:/|$))[A-Za-z0-9_.@+-]+(?:/[A-Za-z0-9_.@+-]+)*$';
const LIST = 'query($org:String!,$after:String){repositoryOwner(login:$org){repositories(first:100,after:$after,ownerAffiliations:[OWNER],orderBy:{field:NAME,direction:ASC}){pageInfo{hasNextPage endCursor}nodes{name isPrivate isArchived isFork diskUsage pushedAt primaryLanguage{name}}}}}';
const RESOLVE = 'query($org:String!,$repo:String!,$at:String!){repository(owner:$org,name:$repo){head:defaultBranchRef{target{oid}}at:object(expression:$at){oid}}}';

// ------------------------------------------------------------------ SEJ, as the kernels' evaluator reads it
const L = (/** @type {any} */ value) => ({ op: 'literal', value });
const P = (/** @type {string} */ path, /** @type {string} [from] */ from) => (from ? { op: 'path', path, from } : { op: 'path', path });
const R = (/** @type {string} */ path) => P(path, 'root');
const O = (/** @type {Record<string, any>} */ fields) => ({ op: 'object', fields });
const A = (/** @type {any[]} */ items) => ({ op: 'array', items });
const IF = (/** @type {any} */ when, /** @type {any} */ then, /** @type {any} */ otherwise) => ({ op: 'if', when, then, else: otherwise });
const SAME = (/** @type {any} */ left, /** @type {any} */ right) => ({ op: 'structural-equals', left, right });
const TYPE = (/** @type {any} */ value) => ({ op: 'type', value });
const LET = (/** @type {Record<string, any>} */ bindings, /** @type {any} */ value) => ({ op: 'let', bindings, value });
const REFUSE = (/** @type {string} */ code) => ({ op: 'refuse', code });
const ALL = (/** @type {any[]} */ xs) => xs.reduceRight((acc, x) => IF(x, acc, L(false)));
/** A text that matches a pattern whole; anything else is false. @param {any} value @param {string} pattern */
const FITS = (value, pattern) => IF(SAME(TYPE(value), L('string')), { op: 'matches', value, pattern }, L(false));
const FORMAT = (/** @type {string} */ template, /** @type {Record<string, any>} */ values) => ({ op: 'format', template, values });
/** The lists given, one after another. @param {any[]} lists */
const CONCAT = (lists) => ({ op: 'flat-map', from: A(lists), as: 'part', value: P('', 'part') });
/** GitHub's JSON answer, from http-exchange's result on the step before. @param {string} path */
const BODY = (path) => ({ op: 'lookup', value: { op: 'lookup', value: { op: 'try-parse-json', value: P('result.responseBodyText'), stripBom: true }, path: L('value') }, path: L(path) });
const DONE = SAME(P('result.disposition'), L('completed'));

// The request is one the Foundry would send: an owner GitHub accepts, and the vault reference it derives for that owner, so no other
// secret of the vault is ever sent to GitHub.
const CREDENTIAL = FORMAT('vault:github-{owner}', { owner: { op: 'lower-case', value: R('organization') } });
const OWNED = ALL([FITS(R('organization'), OWNER), SAME(R('credentialRef'), CREDENTIAL)]);

/** The call of http-exchange: its request, the credential by reference only, and what the steps after it need carried through its context.
 * @param {string} method @param {any} url @param {any} body @param {Record<string, any>} carry */
const exchange = (method, url, body, carry) => O({
  executionTarget: L('http-exchange'), executionNamespace: L('sidefx:capabilities'), executionScenario: L('http-exchange'), inputType: L('json'),
  dispatchRequest: O({
    method: L(method), url, body, credentialReference: CREDENTIAL, credentialHeader: L('Authorization'), credentialPrefix: L('Bearer '),
    safeHeaderName: L('User-Agent'), safeHeaderValue: L('SideFX-Foundry'), mediaType: L('application/json'), context: O({ carry: O(carry) }),
  }),
});
const graphql = (/** @type {string} */ query, /** @type {Record<string, any>} */ variables) => ({ op: 'json-stringify', value: O({ query: L(query), variables: O(variables) }) });

// ------------------------------------------------------------------ steps
const transform = (/** @type {string} */ name, /** @type {any} */ expression) => ({ name, platform: 'sda-authority-transformation-port.v1', configuration: { expression } });
const call = (/** @type {string} */ name) => ({ name, platform: 'generic-capability-invocation.v1', configuration: {
  providerId: 'generic-capability-invocation', authoritySource: 'DATABASE', capabilityIdPath: 'executionTarget', namespacePath: 'executionNamespace',
  scenarioPath: 'executionScenario', requestPath: 'dispatchRequest', resultPath: 'result', lineageMode: 'retain-nested-execution' } });
const read = (/** @type {string} */ name, /** @type {string} */ statement) => ({ name, platform: 'sda-embodiment-plan-port.v1', configuration: {
  statement, resultColumn: 'value', providerId: provider.providerId, estateProvider: provider } });
/** The estate's date: the day the listing or reading is taken. */
const clock = read('clock', 'SELECT (SELECT CONVERT(char(10),SYSUTCDATETIME(),23) AS taken FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;');

// GitHub's users endpoint covers both personal and organization owners. Only the two validated path/query
// parameters cross this boundary. Never take a URL, headers, a credential or a continuation URL from the caller.
const publicId = 'list-public-source-repositories';
const publicUrl = 'https://api.github.com/users/{owner}/repos?type=owner&sort=full_name&direction=asc&per_page=100&page={page}';
const publicRequest = transform('ask', IF(ALL([
  FITS(R('organization'), OWNER), SAME(TYPE(R('page')), L('number')),
  FITS(FORMAT('{n}', { n: R('page') }), '^[1-9][0-9]*$'),
  SAME({ op: 'length', value: { op: 'object-entries', value: R('') } }, L(2)),
]), O({
  executionTarget: L('http-exchange-public'), executionNamespace: L('sidefx:capabilities'), executionScenario: L('http-exchange-public'), inputType: L('json'),
  dispatchRequest: O({ method: L('GET'), url: FORMAT(publicUrl, { owner: R('organization'), page: R('page') }),
    accept: L('application/vnd.github+json'), context: O({ carry: O({ taken: P('taken') }) }) }),
}), REFUSE('SOURCE_REQUEST_INVALID')));

const lower = value => ({ op: 'lower-case', value });
const publicAnswer = transform('answer', IF(ALL([DONE, SAME(P('result.httpStatus'), L(200))]),
  LET({ rows: BODY('') }, IF(ALL([
    SAME(TYPE(P('', 'rows')), L('array')),
    { op: 'every', from: P('', 'rows'), as: 'repo', where: ALL([
      SAME(P('private', 'repo'), L(false)), SAME(P('visibility', 'repo'), L('public')),
      SAME(lower(P('owner.login', 'repo')), lower(R('organization'))), FITS(P('name', 'repo'), NAME),
    ]) },
  ]), O({
    capability: L(publicId), id: R('organization'), provider: L('github'), by: L('github-rest-public'), taken: P('result.carry.taken'),
    page: R('page'), nextPage: IF(SAME({ op: 'length', value: P('', 'rows') }, L(100)), { op: 'add', left: R('page'), right: L(1) }, L(null)),
    repositories: { op: 'map', from: P('', 'rows'), as: 'repo', value: { op: 'merge', values: [
      O({ name: P('name', 'repo'), private: P('private', 'repo'), language: P('language', 'repo'), kb: P('size', 'repo'), pushed: P('pushed_at', 'repo') }),
      IF(P('archived', 'repo'), L({ archived: true }), L({})), IF(P('fork', 'repo'), L({ fork: true }), L({})),
    ] } },
  }), REFUSE('SOURCE_LIST_INVALID'))), REFUSE('SOURCE_LIST_FAILED')));

/** One page of an owner's repositories asked for: the first, or the one after the page the step before read. @param {number} n */
const askPage = (n) => transform(`ask-${n}`, n === 1
  ? IF(OWNED, exchange('POST', L('https://api.github.com/graphql'), graphql(LIST, { org: R('organization'), after: L(null) }), { taken: P('taken'), pages: L([]) }), REFUSE('SOURCE_REQUEST_INVALID'))
  : LET({ page: BODY('data.repositoryOwner.repositories') },
    IF(DONE, IF(SAME(TYPE(P('', 'page')), L('object')),
      exchange('POST', L('https://api.github.com/graphql'), graphql(LIST, { org: R('organization'), after: P('pageInfo.endCursor', 'page') }),
        { taken: P('result.carry.taken'), pages: CONCAT([P('result.carry.pages'), A([P('', 'page')])]) }),
      REFUSE('SOURCE_OWNER_NOT_FOUND')), REFUSE('SOURCE_LIST_FAILED'))));

const listAnswer = transform('answer', LET({ page: BODY('data.repositoryOwner.repositories') },
  IF(DONE, IF(SAME(TYPE(P('', 'page')), L('object')), LET({
    pages: CONCAT([P('result.carry.pages'), A([P('', 'page')])]),
    // A page is taken only where the page before it said there is another: past the last, GitHub answers its first page again.
    second: P('0.pageInfo.hasNextPage', 'pages'),
    third: ALL([P('0.pageInfo.hasNextPage', 'pages'), P('1.pageInfo.hasNextPage', 'pages')]),
    more: ALL([P('0.pageInfo.hasNextPage', 'pages'), P('1.pageInfo.hasNextPage', 'pages'), P('2.pageInfo.hasNextPage', 'pages')]),
    nodes: CONCAT([P('0.nodes', 'pages'), IF(P('', 'second'), P('1.nodes', 'pages'), L([])), IF(P('', 'third'), P('2.nodes', 'pages'), L([]))]),
  }, IF(P('', 'more'), REFUSE('SOURCE_LISTING_INCOMPLETE'), O({
    id: R('organization'), provider: L('github'), taken: P('result.carry.taken'), by: L('github-graphql'),
    repositories: { op: 'map', from: P('', 'nodes'), as: 'n', value: { op: 'merge', values: [
      O({ name: P('name', 'n'), private: P('isPrivate', 'n'), language: { op: 'lookup', value: P('', 'n'), path: L('primaryLanguage.name') },
        kb: IF(SAME(TYPE(P('diskUsage', 'n')), L('number')), P('diskUsage', 'n'), L(0)), pushed: P('pushedAt', 'n') }),
      IF(P('isArchived', 'n'), L({ archived: true }), L({})),
      IF(P('isFork', 'n'), L({ fork: true }), L({})),
    ] } },
    capability: L('list-source-repositories'),
  }))), REFUSE('SOURCE_OWNER_NOT_FOUND')), REFUSE('SOURCE_LIST_FAILED'))));

const GIVEN = SAME(TYPE(R('commit')), L('string'));
const askResolve = transform('ask-commit', IF(ALL([OWNED, FITS(R('repository'), NAME), IF(GIVEN, FITS(R('commit'), SHA), L(true))]),
  exchange('POST', L('https://api.github.com/graphql'), graphql(RESOLVE, { org: R('organization'), repo: R('repository'), at: IF(GIVEN, R('commit'), L('HEAD')) }), { taken: P('taken') }),
  REFUSE('SOURCE_REQUEST_INVALID')));
const askTree = transform('ask-tree', LET({ repo: BODY('data.repository') },
  IF(DONE, IF(SAME(TYPE(P('', 'repo')), L('object')), LET({ commit: P('at.oid', 'repo') },
    IF(FITS(P('', 'commit'), SHA), IF(IF(GIVEN, SAME(P('', 'commit'), R('commit')), L(true)),
      exchange('GET', FORMAT('https://api.github.com/repos/{owner}/{repo}/git/trees/{commit}?recursive=1', { owner: R('organization'), repo: R('repository'), commit: P('', 'commit') }), L(''),
        { taken: P('result.carry.taken'), commit: P('', 'commit') }),
      REFUSE('SOURCE_REVISION_CHANGED')), REFUSE('SOURCE_REVISION_NOT_FOUND'))), REFUSE('SOURCE_REPOSITORY_NOT_FOUND')), REFUSE('SOURCE_READ_FAILED'))));
const inventory = id => transform('answer', LET({ tree: BODY('') },
  IF(DONE, IF(P('truncated', 'tree'), REFUSE('SOURCE_TREE_TRUNCATED'), O({
    id: R('repository'), commit: P('result.carry.commit'), taken: P('result.carry.taken'), by: L('github-git-trees'),
    files: { op: 'map', from: { op: 'filter', from: P('tree', 'tree'), as: 't', where: SAME(P('type', 't'), L('blob')) }, as: 't', value: P('path', 't') },
    copied: L([]), types: L({}), operations: L([]), sites: L([]), capability: L(id),
  })), REFUSE('SOURCE_READ_FAILED'))));

const askFile = transform('ask-file', IF(ALL([OWNED, FITS(R('repository'), NAME), FITS(R('commit'), SHA), FITS(R('path'), PATH)]),
  exchange('GET', FORMAT('https://raw.githubusercontent.com/{owner}/{repo}/{commit}/{path}', { owner: R('organization'), repo: R('repository'), commit: R('commit'), path: R('path') }), L(''), { taken: P('taken') }),
  REFUSE('SOURCE_REQUEST_INVALID')));
const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };
const fileResult = id => transform('answer', IF(DONE, O({
  contractId: L('api-response.v1'), status: L(200), headers: L(HEADERS),
  body: O({ capability: L(id), repository: R('repository'), commit: R('commit'), path: R('path'), digest: P('result.responseBodyHash'), text: P('result.responseBodyText'), taken: P('result.carry.taken') }),
}), O({
  contractId: L('api-response.v1'), status: IF(SAME(P('result.httpStatus'), L(404)), L(404), L(502)), headers: L(HEADERS),
  body: O({ error: O({ code: IF(SAME(P('result.httpStatus'), L(404)), L('SOURCE_FILE_NOT_FOUND'), L('SOURCE_FILE_UNAVAILABLE')), httpStatus: P('result.httpStatus') }) }),
})));

// Resolve to an immutable commit before reading the tree. The SHA media type keeps the
// commit message, author data and patch out of the retained exchange.
const publicRead = 'read-public-source-repository', publicFile = 'read-public-source-file';
const publicGet = (url, accept, carry) => O({
  executionTarget: L('http-exchange-public'), executionNamespace: L('sidefx:capabilities'), executionScenario: L('http-exchange-public'), inputType: L('json'),
  dispatchRequest: O({ method: L('GET'), url, accept: L(accept), context: O({ carry: O(carry) }) }),
});
const address = { owner: R('organization'), repo: R('repository') };
const validAddress = [FITS(address.owner, OWNER), FITS(address.repo, NAME)];
const fields = n => SAME({ op: 'length', value: { op: 'object-entries', value: R('') } }, L(n));
const ok = ALL([DONE, SAME(P('result.httpStatus'), L(200))]);
const resolvePublic = transform('ask-commit', IF(ALL([...validAddress, IF(GIVEN, ALL([fields(3), FITS(R('commit'), SHA)]), fields(2))]),
  publicGet(FORMAT('https://api.github.com/repos/{owner}/{repo}/commits/{at}', { ...address, at: IF(GIVEN, R('commit'), L('HEAD')) }),
    'application/vnd.github.sha', { taken: P('taken') }), REFUSE('SOURCE_REQUEST_INVALID')));
const resolved = P('result.responseBodyText');
const treePublic = transform('ask-tree', IF(ok, IF(FITS(resolved, SHA), IF(IF(GIVEN, SAME(resolved, R('commit')), L(true)),
  publicGet(FORMAT('https://api.github.com/repos/{owner}/{repo}/git/trees/{commit}?recursive=1', { ...address, commit: resolved }),
    'application/vnd.github+json', { taken: P('result.carry.taken'), commit: resolved }),
  REFUSE('SOURCE_REVISION_CHANGED')), REFUSE('SOURCE_REVISION_NOT_FOUND')), REFUSE('SOURCE_READ_FAILED')));
const readPublic = transform('answer', IF(ALL([ok, SAME(BODY('truncated'), L(false)), SAME(TYPE(BODY('tree')), L('array'))]),
  inventory(publicRead).configuration.expression, REFUSE('SOURCE_INCOMPLETE_TREE')));
const filePublic = transform('ask-file', IF(ALL([...validAddress, fields(4), FITS(R('commit'), SHA), FITS(R('path'), PATH)]),
  publicGet(FORMAT('https://raw.githubusercontent.com/{owner}/{repo}/{commit}/{path}', { ...address, commit: R('commit'), path: R('path') }),
    'text/plain', { taken: P('taken') }), REFUSE('SOURCE_REQUEST_INVALID')));

// ------------------------------------------------------------------ what the estate answers, and the twins that hold it
/**
 * What http-exchange's invocation hands the step after it, for a recorded answer to the request sent: its return step's result (status,
 * the body as text, bytes and SHA-256, the allowed headers) with the request's context members beside it, in the envelope the generic
 * invocation answers. @param {any} r a recording @param {any} q the request sent
 */
export function envelopeOf(r, q) {
  const ok = r.status >= 200 && r.status <= 299, bytes = Buffer.from(r.text, 'utf8');
  return { executionTarget: q.credentialReference ? 'http-exchange' : 'http-exchange-public', result: {
    status: ok ? 'EXCHANGED' : 'HTTP_ERROR', disposition: ok ? 'completed' : 'http-error', httpStatus: r.status, contentType: r.contentType,
    responseBodyText: r.text, responseBodyBytes: bytes.toString('base64'), responseBodyHash: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
    allowedResponseHeaders: { 'content-type': r.contentType, 'retry-after': null, location: null }, ...(q.context ?? {}),
  } };
}
/** A declared read answering one literal: the value a data step's call gave. @param {string} name @param {any} value */
const mock = (name, value) => read(name, `SELECT N'${JSON.stringify(value).replaceAll("'", "''")}' AS value;`);

/** The Foundry's source commands and their twins. @param {Record<string, any>} recorded the answers recorded (recorded/*.json) */
export function sourceCommands(recorded) {
  const commands = [
    { id: 'list-source-repositories', output: 'foundry-source-organization.v1', telemetry: 'foundry.source.list',
      meaning: 'List every repository a GitHub owner holds, as SideFX Foundry accounts for it: each with its name, whether it is private, archived or a fork, its language, its size and when it was last pushed, read through the estate\'s http-exchange with the GitHub token the vault holds under vault:github-<owner>. Nothing is written.',
      ports: [clock, askPage(1), call('call-1'), askPage(2), call('call-2'), askPage(3), call('call-3'), listAnswer],
      fixtureInput: { organization: 'octocat', credentialRef: 'vault:github-octocat' } },
    { id: 'read-source-repository', output: 'foundry-source-repository.v1', telemetry: 'foundry.source.read',
      meaning: 'Read a GitHub repository at a full commit SHA, or at the head of its default branch when none is given, and answer the commit read and every file it holds, as SideFX Foundry accounts for them, through the estate\'s http-exchange with the GitHub token the vault holds under vault:github-<owner>. Nothing is written.',
      ports: [clock, askResolve, call('call-commit'), askTree, call('call-tree'), inventory('read-source-repository')],
      fixtureInput: { organization: 'BPMSoftwareSolutions', credentialRef: 'vault:github-bpmsoftwaresolutions', repository: 'tiny-svg-editor', commit: 'fe49bb40c12d551e304fd48560f25be55365f81c' } },
    { id: 'read-source-file', output: 'api-response.v1', telemetry: 'foundry.source.file', method: 'GET', path: '/source-files',
      routeMeaning: 'One file of a GitHub repository at a commit, its text whole with the SHA-256 of its bytes, for SideFX Foundry\'s editor. A read: it admits no run of its own and writes nothing.',
      routeInput: { organization: '$query.organization', credentialRef: '$query.credentialRef', repository: '$query.repository', commit: '$query.commit', path: '$query.path' },
      meaning: 'Read one file of a GitHub repository at a full commit SHA, raw, and answer its text whole with the SHA-256 of its bytes, through the estate\'s http-exchange with the GitHub token the vault holds under vault:github-<owner>. Nothing is written.',
      ports: [clock, askFile, call('call-file'), fileResult('read-source-file')],
      fixtureInput: { organization: 'BPMSoftwareSolutions', credentialRef: 'vault:github-bpmsoftwaresolutions', repository: 'tiny-svg-editor', commit: 'fe49bb40c12d551e304fd48560f25be55365f81c', path: 'src/index.ts' } },
    { id: publicId, output: 'foundry-public-repository-page.v1', telemetry: 'foundry.source.public',
      meaning: 'List one page of public repositories owned by a GitHub user or organization. Only the owner and page number are sent to GitHub through http-exchange-public. No credential is used. A full page names the next page.',
      ports: [clock, publicRequest, call('fetch'), publicAnswer], fixtureInput: { organization: 'octocat', page: 1 } },
    { id: publicRead, output: 'foundry-source-repository.v1', telemetry: 'foundry.public.repository',
      meaning: 'Resolve a public GitHub repository at HEAD or a full commit SHA and return its pinned file inventory through http-exchange-public without a credential. Refuse an incomplete tree or a different commit.',
      ports: [clock, resolvePublic, call('call-commit'), treePublic, call('call-tree'), readPublic],
      fixtureInput: { organization: 'BPMSoftwareSolutions', repository: 'tiny-svg-editor' } },
    { id: publicFile, output: 'api-response.v1', telemetry: 'foundry.public.file', method: 'GET', path: '/public-source-files',
      routeMeaning: 'Read one public source file at an immutable commit with its SHA-256 digest for the Foundry editor.',
      routeInput: { organization: '$query.organization', repository: '$query.repository', commit: '$query.commit', path: '$query.path' },
      meaning: 'Read the requested file at the specified full commit SHA of a public GitHub repository without a credential. Return its UTF-8 text and the SHA-256 of the response bytes.',
      ports: [clock, filePublic, call('call-file'), fileResult(publicFile)],
      fixtureInput: { organization: 'BPMSoftwareSolutions', repository: 'tiny-svg-editor', commit: 'fe49bb40c12d551e304fd48560f25be55365f81c', path: 'src/index.ts' } },
  ];
  const twins = commands.map((cmd) => {
    // The command run once on the recorded answers: each data step's value as the estate gave it, and the answer they come to.
    const taken = cmd.id === publicId ? recorded['public-octo'].recorded : TAKEN;
    let state = cmd.fixtureInput;
    const ports = cmd.ports.map((p) => {
      if (p.platform === 'sda-authority-transformation-port.v1') { state = evaluateStep(p, state, cmd.fixtureInput); return p; }
      if (p.name === 'clock') { state = { taken }; return mock(p.name, state); }
      const q = state.dispatchRequest, hit = Object.values(recorded).find((r) => r.method === q.method && r.url === q.url && (r.body ?? '') === (q.body ?? ''));
      if (!hit) throw Error(`NOT_RECORDED: ${q.method} ${q.url}`);
      state = envelopeOf(hit, q);
      return mock(p.name, state);
    });
    return { id: cmd.id + '-fixture', output: cmd.output, telemetry: cmd.telemetry + '.fixture', ports, fixtures: [{ input: cmd.fixtureInput, expected: state }],
      meaning: `The fixture twin of ${cmd.id}: its steps as the command declares them, and its estate date and each GitHub call answered by a declared read of what the estate answered on ${taken}, so its fixture runs on the kernel with only its data mocked and ends in the command's success.` };
  });
  return { commands, twins };
}

/** One transformation step, as the kernels evaluate it. @param {any} p @param {any} input @param {any} root */
const evaluateStep = (p, input, root) => evaluate(p.configuration.expression, { input, root });

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const dir = new URL('./recorded/', import.meta.url);
  const recorded = Object.fromEntries(readdirSync(dir).map((f) => [f.replace(/\.json$/, ''), JSON.parse(readFileSync(new URL(f, dir), 'utf8'))]));
  const { commands, twins } = sourceCommands(recorded);
  const out = process.argv[2];
  const text = JSON.stringify({ commands, twins }, null, 1) + '\n';
  if (out) writeFileSync(out, text); else process.stdout.write(text);
}
