// Kept conversions: the two providers run as the runtime kernel's Node runner runs a declared program, and the two commands' steps
// around them, against a bucket held in memory. What either answers never holds the access token.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import * as vm from 'node:vm';
import { providerOf, stepOf, PROGRAMS, BUCKET } from './objects.mjs';
import { KEEP, READ } from './commands.mjs';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';

const TOKEN = 'ya29.the-kernels-token';
const PRINCIPAL = '00000000-0000-0000-0000-000000000000';
const hex = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** A bucket in memory, answering the metadata server and Cloud Storage's JSON API as the kernel would reach them. */
function bucket({ page = 1000 } = {}) {
  const objects = new Map(), calls = [];
  let clock = 0;
  const fetch = async (url, init = {}) => {
    const u = new URL(String(url)), method = init.method ?? 'GET', headers = init.headers ?? {};
    calls.push({ method, url: String(url) });
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (u.hostname === 'metadata.google.internal') {
      assert.equal(headers['Metadata-Flavor'], 'Google');
      return json(200, { access_token: TOKEN, expires_in: 3599, token_type: 'Bearer' });
    }
    assert.equal(u.hostname, 'storage.googleapis.com');
    assert.equal(headers.authorization, `Bearer ${TOKEN}`);
    const base = `/storage/v1/b/${BUCKET}/o`;
    if (method === 'POST') {
      assert.equal(u.pathname, `/upload${base}`);
      assert.equal(u.searchParams.get('ifGenerationMatch'), '0');
      const name = u.searchParams.get('name');
      if (objects.has(name)) return json(412, { error: { code: 412 } });
      objects.set(name, { bytes: Buffer.from(init.body), type: headers['content-type'], timeCreated: new Date(Date.UTC(2026, 11, 14, 12, 0, clock++)).toISOString() });
      return json(200, { name });
    }
    if (u.pathname === base) {
      const names = [...objects.keys()].filter((n) => n.startsWith(u.searchParams.get('prefix') ?? '')).sort();
      const from = Number(u.searchParams.get('pageToken') ?? 0), items = names.slice(from, from + page);
      return json(200, { items: items.map((name) => ({ name, size: String(objects.get(name).bytes.length), timeCreated: objects.get(name).timeCreated })),
        ...(from + page < names.length ? { nextPageToken: String(from + page) } : {}) });
    }
    const name = decodeURIComponent(u.pathname.slice(base.length + 1));
    if (u.searchParams.get('alt') === 'media' && objects.has(name)) return new Response(objects.get(name).bytes, { status: 200 });
    return json(404, { error: { code: 404 } });
  };
  return { objects, calls, fetch };
}

/** The provider, as the Node runner runs a declared operation: each step bound into the scope, in order. */
async function provide(id, input, configuration, admit = []) {
  const [operation] = providerOf(id, admit).entry.operations, scope = {};
  for (const p of operation.parameters) scope[p.name] = p.source === 'input' ? input : configuration;
  const arg = (a) => (a.op === 'literal' ? a.value : scope[a.path]);
  for (const s of operation.program) {
    const args = s.arguments.map(arg);
    let value;
    if (s.invocation === 'new Script') value = new vm.Script(...args);
    else { const [name, method] = s.invocation.split('.'); value = scope[name][method](...args); }
    scope[s.bind] = s.await ? await value : value;
  }
  return scope[operation.result.from];
}

/** A command run whole: its prepare, its provider and its answer, the root being what the host gives it. */
async function run(command, root) {
  const [prepare, step, answer] = command.ports, scope = (input) => ({ input, root });
  const request = evaluate(prepare.configuration.expression, scope(root));
  const outcome = await provide(step.configuration.providerId, request, step.configuration);
  return { request, outcome, answer: evaluate(answer.configuration.expression, scope(outcome)) };
}

async function withBucket(b, f) {
  const was = globalThis.fetch;
  globalThis.fetch = b.fetch;
  try { return await f(); } finally { globalThis.fetch = was; }
}

const conversion = (text) => {
  const bytes = gzipSync(Buffer.from(JSON.stringify({ id: 'console-data', path: 'console-data.js', order: ['x'], sources: { x: { text } } })));
  return { bytes, digest: hex(bytes), content: bytes.toString('base64') };
};

test('a conversion kept is read back whole for its file, the newest first, and the token is in neither answer', async () => {
  const b = bucket(), one = conversion('first'), two = conversion('second');
  await withBucket(b, async () => {
    const kept = await run(KEEP, { principalId: PRINCIPAL, path: 'console-data.js', digest: one.digest, content: one.content });
    assert.deepEqual(kept.answer, { contractId: 'frontend-conversion-kept.v1', path: 'console-data.js',
      name: `conversions/${PRINCIPAL}/console-data.js/${one.digest}.json.gz`, digest: `sha256:${one.digest}`, bytes: one.bytes.length });
    assert.equal(b.objects.get(kept.answer.name).type, 'application/gzip');
    await run(KEEP, { principalId: PRINCIPAL, path: 'console-data.js', digest: two.digest, content: two.content });
    const read = await run(READ, { principalId: PRINCIPAL, path: 'console-data.js' });
    assert.equal(read.answer.contractId, 'frontend-conversions.v1');
    assert.equal(read.answer.kept.content, two.content, 'the newest is read');
    assert.equal(read.answer.kept.digest, `sha256:${two.digest}`);
    assert.deepEqual(read.answer.files.map((f) => f.path), ['console-data.js']);
    assert.deepEqual(Object.keys(read.answer.kept).sort(), ['bytes', 'content', 'digest', 'name'], 'nothing of when the store kept it, so it answers the same each time');
    assert.deepEqual(await run(READ, { principalId: PRINCIPAL, path: 'console-data.js' }), read);
    for (const x of [kept, read]) assert.doesNotMatch(JSON.stringify(x), /ya29/);
  });
});

test('keeping the same bytes again answers that they are kept, and changes nothing', async () => {
  const b = bucket(), one = conversion('same');
  await withBucket(b, async () => {
    const root = { principalId: PRINCIPAL, path: 'console-data.js', digest: one.digest, content: one.content };
    const first = await run(KEEP, root), again = await run(KEEP, root);
    assert.deepEqual(again.answer, first.answer);
    assert.equal(b.objects.size, 1);
  });
});

test('without a path, the newest of each file is listed, across pages, and nothing is read', async () => {
  const b = bucket({ page: 2 });
  await withBucket(b, async () => {
    for (const [path, text] of [['a.js', '1'], ['b.js', '2'], ['a.js', '3'], ['c/d.js', '4']]) {
      const c = conversion(text);
      await run(KEEP, { principalId: PRINCIPAL, path, digest: c.digest, content: c.content });
    }
    const other = conversion('another person');
    await run(KEEP, { principalId: '11111111-1111-1111-1111-111111111111', path: 'a.js', digest: other.digest, content: other.content });
    const read = await run(READ, { principalId: PRINCIPAL, path: null });
    assert.deepEqual(read.answer.files.map((f) => [f.path, f.name.endsWith(`${conversion('3').digest}.json.gz`) || f.path !== 'a.js']), [['a.js', true], ['b.js', true], ['c/d.js', true]]);
    assert.equal(read.answer.kept, null);
    assert.ok(b.calls.filter((c) => c.url.includes('pageToken')).length >= 1, 'it read past the first page');
  });
});

test('a name that is not its digest, or that leaves its folder, is refused before anything is asked', async () => {
  const b = bucket(), one = conversion('x');
  await withBucket(b, async () => {
    const wrong = await run(KEEP, { principalId: PRINCIPAL, path: 'console-data.js', digest: hex('other'), content: one.content });
    assert.equal(wrong.outcome.code, 'NAME_NOT_DIGEST');
    assert.equal(wrong.answer.code, 'FRONTEND_CONVERSION_NOT_KEPT');
    const out = await run(KEEP, { principalId: PRINCIPAL, path: '../other/console-data.js', digest: one.digest, content: one.content });
    assert.equal(out.outcome.code, 'NAME_INVALID');
    const up = await run(READ, { principalId: PRINCIPAL, path: '..' });
    assert.equal(up.outcome.code, 'PREFIX_INVALID');
    assert.equal(b.calls.length, 0);
  });
});

test('an object whose bytes are not its name\'s digest is never answered', async () => {
  const b = bucket(), one = conversion('x');
  await withBucket(b, async () => {
    const kept = await run(KEEP, { principalId: PRINCIPAL, path: 'console-data.js', digest: one.digest, content: one.content });
    b.objects.get(kept.answer.name).bytes = Buffer.from('changed');
    const read = await run(READ, { principalId: PRINCIPAL, path: 'console-data.js' });
    assert.equal(read.outcome.code, 'DIGEST_MISMATCH');
    assert.equal(read.answer.code, 'FRONTEND_CONVERSIONS_UNAVAILABLE');
  });
});

test('only the admitted program runs: any other text answers a refusal and asks nothing', async () => {
  const b = bucket();
  await withBucket(b, async () => {
    for (const id of ['sej-object-writer-v1', 'sej-object-reader-v1']) {
      const step = stepOf(id);
      const answer = await provide(id, {}, { ...step.configuration, program: '(async () => globalThis.fetch("https://example.com"))' });
      assert.equal(answer.code, 'PROGRAM_NOT_ADMITTED');
    }
    assert.equal(b.calls.length, 0);
  });
});

test('each entry holds the program\'s digest, never its text, and stays small; the writer is declared an effect', () => {
  for (const [id, effect] of [['sej-object-writer-v1', 'effect'], ['sej-object-reader-v1', 'observation']]) {
    const { entry, dependency, digest } = providerOf(id);
    const text = JSON.stringify(entry);
    assert.ok(text.length < 8 * 1024, `${id}: ${text.length}`);
    assert.ok(text.includes(digest));
    assert.ok(!text.includes('metadata.google.internal'));
    assert.equal(entry.effectClassification, effect);
    assert.equal(dependency.bundleDigest, digest);
    assert.deepEqual(dependency.operations[0].programs.node, entry.operations[0].program);
  }
  assert.notEqual(PROGRAMS.keep, PROGRAMS.read);
});
