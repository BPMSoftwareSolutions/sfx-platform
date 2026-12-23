import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import { CIRCUIT_FILES, HELD } from '../../live-circuit/circuit/web-assets.mjs';
import { prepare } from './prepare.mjs';

test('the image ships exactly the registered browser assets and their local module dependencies', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'sfx-frontend-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const context = path.join(root, 'image');
  await prepare(context);
  const packaged = await import(pathToFileURL(path.join(context, 'live-circuit/circuit/web-assets.mjs')).href);
  assert.deepEqual(packaged.CIRCUIT_FILES, CIRCUIT_FILES, 'packaged imports resolve exactly as in the checkout');
  const resources = JSON.parse(packaged.CIRCUIT_FILES.get('/circuit/api-catalogue/resources.json')[2]);
  for (const [route, content] of Object.entries(resources)) {
    const [file] = CIRCUIT_FILES.get(route);
    assert.equal(route, '/circuit/' + file);
    const source = await readFile(path.join(context, 'public', file), 'utf8');
    assert.deepEqual(content, file.endsWith('.json') ? JSON.parse(source) : source, route);
  }
  for (const area of ['api-catalogue', 'sej', 'workbench']) {
    const base = '/circuit/' + area + '/';
    const registry = resources[base + 'registry.json'];
    for (const file of [...registry.contracts, ...registry.documents.map(d => d.file), ...(registry.features ?? [])]) {
      assert.ok(Object.hasOwn(resources, new URL(base + file, 'https://local.invalid').pathname), file);
    }
  }
  // The image starts from what was held when it was made. A document changed since is held again, and refused when the schema refuses it.
  const record = JSON.parse(await readFile(path.join(context, 'live-circuit/circuit/sej-held.json'), 'utf8'));
  assert.deepEqual(record, HELD);
  assert.deepEqual(Object.keys(record.documents).sort(), [...CIRCUIT_FILES.values()].map(([name]) => name).filter(name => name.endsWith('.sej.json')).filter((n, i, all) => all.indexOf(n) === i).map(name => name.replace(/\.sej\.json$/, '.js')).sort());
  const subject = path.join(context, 'public', Object.keys(record.documents)[0].replace(/\.js$/, '.sej.json')), sound = await readFile(subject, 'utf8');
  const broken = JSON.parse(sound);
  Object.values(broken.sources)[0].steps[0].expression = { op: 'no-such-operator' };
  await writeFile(subject, JSON.stringify(broken));
  await assert.rejects(import(pathToFileURL(path.join(context, 'live-circuit/circuit/web-assets.mjs')).href + '?broken'), /Refused by \.sej\.schema\.json/);
  await writeFile(subject, sound);
  const files = new Set([...CIRCUIT_FILES.values()].map(([name]) => name));
  const entries = await readdir(path.join(context, 'public'), { withFileTypes: true, recursive: true });
  const shipped = entries.filter(e => e.isFile()).map(e => path.relative(path.join(context, 'public'), path.join(e.parentPath, e.name)).split(path.sep).join('/'));
  assert.deepEqual(new Set(shipped), files);
  for (const file of files) {
    if (!/\.m?js$/.test(file)) continue;
    const module = await readFile(path.join(context, 'public', file), 'utf8');
    // Resolve the same relative URL the browser uses. A retired view can
    // reach a still-live helper through a second route to its one shipped file.
    for (const match of module.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const route = path.posix.join('/circuit', path.posix.dirname(file), match[1]);
      const dependency = CIRCUIT_FILES.get(route);
      assert(dependency && files.has(dependency[0]), file + ' imports unpackaged ' + match[1]);
    }
  }
  assert(!files.has('run-api.mjs'));
  assert.match(await readFile(path.join(context, 'public/explorer.html'), 'utf8'), /src="\/circuit\/session-guard.js"/);
  // Maintenance and the API catalogue ship in the browser image as they do in the desktop, behind the same sign-in.
  for (const page of ['workbench.html', 'api-catalogue.html'])
    assert.match(await readFile(path.join(context, 'public', page), 'utf8'), /src="\/circuit\/session-guard.js"/, page);
  assert.doesNotMatch(await readFile(path.join(context, 'public/login.html'), 'utf8'), /src="\/circuit\/session-guard.js"/);
  // The gateway's own modules ship with every file they import, JSON included: the image starts from them alone.
  const outside = (await readdir(context, { withFileTypes: true, recursive: true }))
    .filter(e => e.isFile() && /\.mjs$/.test(e.name) && !path.relative(context, e.parentPath).split(path.sep).includes('public'));
  for (const e of outside) {
    const file = path.join(e.parentPath, e.name), module = await readFile(file, 'utf8');
    for (const match of module.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.\.?\/[^'"]+)['"]/g))
      await assert.doesNotReject(readFile(path.join(path.dirname(file), match[1])), path.relative(context, file) + ' imports unpackaged ' + match[1]);
  }
  await assert.rejects(prepare(context), { code: 'EEXIST' });
});

test('frontend inputs cannot trigger automatic legacy deployment, including mixed UI and CI edits', async () => {
  const workflow = name => readFile(new URL('../../.github/workflows/' + name, import.meta.url), 'utf8');
  const pushPaths = text => text.replaceAll('\r\n', '\n').split('  push:\n')[1].split(/^  (?:pull_request|workflow_dispatch):/m)[0]
    .split('\n').map(line => /^      - '([^']+)'/.exec(line)?.[1]).filter(Boolean);
  const matches = (file, patterns) => patterns.reduce((matched, rule) =>
    path.posix.matchesGlob(file, rule.replace(/^!/, '')) ? !rule.startsWith('!') : matched, false);
  const frontend = pushPaths(await workflow('frontend.yml'));
  await assert.rejects(workflow('staging-checks.yml'), { code: 'ENOENT' });
  for (const [asset] of CIRCUIT_FILES.values()) {
    const file = 'live-circuit/circuit/' + asset;
    assert(matches(file, frontend), 'Frontend publication misses ' + file);
  }
  // Native installers cost about 190 billed minutes per release: no push starts one.
  const release = (await workflow('desktop-release.yml')).replaceAll('\r\n', '\n');
  assert.doesNotMatch(release, /^  (?:push|pull_request|schedule):/m, 'Desktop release is dispatched only');
  assert.match(release, /^  workflow_dispatch:/m);
});

test('checks run on pull requests; a push to main starts only the frontend deploy', async () => {
  const workflow = name => readFile(new URL('../../.github/workflows/' + name, import.meta.url), 'utf8');
  for (const name of ['client-checks.yml', 'slo.yml', 'desktop.yml'])
    assert.doesNotMatch(await workflow(name), /^  push:/m, name + ' must not run on push');
  // Nothing spends Actions minutes on a timer.
  for (const name of await readdir(new URL('../../.github/workflows/', import.meta.url)))
    assert.doesNotMatch(await workflow(name), /^\s*schedule:/m, name + ' must not run on a schedule');
  // Pull requests qualify the Linux desktop package; Windows and both Macs run for releases.
  const packages = await workflow('desktop.yml');
  assert.match(packages, /^    if: github\.event_name != 'pull_request'$/m, 'Mac packaging is skipped on pull requests');
  assert.match(packages, /github\.event_name == 'pull_request' && '\["ubuntu-24\.04"\]'/, 'Pull requests run the Linux package only');
});

// Ship nothing synthetic: a contract's examples are design sample data, kept in docs/coverage/design and never served.
test('no served contract carries examples', async () => {
  const MAPS = ['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas'];
  const NODES = ['allOf', 'anyOf', 'oneOf', 'prefixItems', 'items', 'not', 'if', 'then', 'else', 'additionalProperties', 'propertyNames', 'contains', 'unevaluatedProperties', 'unevaluatedItems'];
  const holding = (node, at) => !node || typeof node !== 'object' ? []
    : Array.isArray(node) ? node.flatMap((s, i) => holding(s, `${at}/${i}`))
    : [...('examples' in node ? [at || '/'] : []),
       ...MAPS.flatMap(k => Object.entries(node[k] ?? {}).flatMap(([n, s]) => holding(s, `${at}/${k}/${n}`))),
       ...NODES.flatMap(k => holding(node[k], `${at}/${k}`))];
  const shipped = [];
  for (const [route, [file]] of CIRCUIT_FILES) {
    if (!file.endsWith('.json')) continue;
    const doc = JSON.parse(await readFile(new URL('../../live-circuit/circuit/' + file, import.meta.url), 'utf8'));
    if (String(doc.$schema ?? '').includes('json-schema.org')) shipped.push(...holding(doc, '').map(at => route + '#' + at));
  }
  assert.deepEqual(shipped, []);
});
