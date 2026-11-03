// Verifies the declared-page extensions that let a page run a capability with the
// signed-in caller and show its result: nested input bindings, form value kinds,
// read-binding maps, observe result slots and when.result gating. Pure checks run
// here; tools/live-circuit/verify-observe-results-browser.mjs drives the DOM path.
//
// usage: node live-circuit/circuit/verify-observe-results.mjs   (exits 1 on a failure)
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { validatePage, formValue, projectMap } = await import(pathToFileURL(path.join(here, 'page-runtime.js')).href);

let failures = 0;
const check = (name, pass, detail = '') => {
  if (!pass) failures += 1;
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`);
};
const codes = result => result.refusals.map(refusal => refusal.code);
const page = (section) => ({ sources: [{ sourceId: 'session', reader: 'session' }], sections: [section] });
const observe = (input, extra = {}) => page({
  sectionId: 'run', component: { kind: 'form', version: 1 }, props: { fields: [{ name: 'search' }] },
  actions: [{ actionId: 'go', kind: 'observe', subject: 'demo', namespace: 'sidefx:capabilities', input: { input }, ...extra }],
  events: [{ on: 'submit', actionId: 'go' }]
});
const caller = { principalId: { source: 'session', pointer: '/principalId' }, sessionId: { source: 'session', pointer: '/sessionId' } };

// Nested bindings and data records.
{
  const result = validatePage(observe({ caller, request: { search: { form: 'search', optional: true } } }, { result: 'browse' }));
  check('nested-session-and-form-bindings', result.ok, codes(result).join(',') || 'admitted');
}
{
  const result = validatePage(observe({ request: { location: { source: 'manual', description: 'north path' } } }));
  check('nested-data-record-stays-data', result.ok, codes(result).join(',') || 'a record with data keys is not a binding');
}
{
  const result = validatePage(observe({ request: { location: { source: 'manual' } } }));
  check('nested-binding-shaped-record-is-a-binding', codes(result).includes('UI_SOURCE_NOT_SUPPORTED'), 'wrap it in { literal } to send it as data');
}
{
  const result = validatePage(observe({ request: { location: { literal: { source: 'manual' } } } }));
  check('nested-literal-wraps-binding-shaped-data', result.ok, codes(result).join(',') || 'admitted');
}
{
  const result = validatePage(observe({ request: { count: { form: 'n', as: 'integer' } } }));
  check('form-value-kind-is-declared', codes(result).includes('UI_DECLARATION_INVALID'));
}
{
  let deep = { form: 'search' };
  for (let level = 0; level < 10; level += 1) deep = { nested: deep };
  check('nesting-is-bounded', codes(validatePage(observe(deep))).includes('UI_DECLARATION_INVALID'));
}

// Result slots, run reads and when gating.
{
  const declared = page({ sectionId: 'go', component: { kind: 'notice', version: 1 }, props: { tone: 'info', title: 'x' },
    actions: [{ actionId: 'nav', kind: 'navigate', to: '/circuit/home', result: 'slot' }] });
  check('only-observe-names-a-result-slot', codes(validatePage(declared)).includes('UI_DECLARATION_INVALID'));
}
{
  const declared = page({ sectionId: 'rows', component: { kind: 'table', version: 1 }, props: { columns: ['name'] },
    bindings: { rows: { kind: 'read', reader: 'run', pointer: '/items' } } });
  check('run-read-names-its-slot', codes(validatePage(declared)).includes('UI_DECLARATION_INVALID'));
}
{
  const declared = page({ sectionId: 'rows', component: { kind: 'table', version: 1 }, props: { columns: ['name'] },
    when: { result: 'browse', pointer: '/status', equals: 'LISTED' },
    bindings: { rows: { kind: 'read', reader: 'run', result: 'browse', pointer: '/items', map: { name: '/animal/commonName' } } } });
  const result = validatePage(declared);
  check('run-read-with-map-and-when-result', result.ok, codes(result).join(',') || 'admitted');
}
{
  const declared = page({ sectionId: 'x', component: { kind: 'notice', version: 1 }, props: { tone: 'info', title: 'x' }, when: { pointer: '/status' } });
  check('when-pointer-needs-a-result', codes(validatePage(declared)).includes('UI_DECLARATION_INVALID'));
}
{
  const declared = page({ sectionId: 'x', component: { kind: 'notice', version: 1 }, props: { tone: 'info', title: 'x' }, when: { result: 'a', status: 'x' } });
  check('when-admits-only-its-keys', codes(validatePage(declared)).includes('UI_DECLARATION_INVALID'));
}

// Form value kinds.
check('form-text', await formValue('abc') === 'abc');
check('form-number', await formValue('42', 'number') === 42);
check('form-number-invalid', typeof await formValue('forty', 'number') === 'symbol', 'unresolved');
check('form-optional-empty-is-omitted', await formValue('  ', 'text', true) === undefined);
check('form-json', JSON.stringify(await formValue('{"a":[1,2]}', 'json')) === '{"a":[1,2]}');
{
  const file = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
  check('form-file-base64', await formValue(file, 'base64') === 'iVBORw==');
  check('form-file-media-type', await formValue(file, 'media-type') === 'image/png');
  check('form-empty-file-is-unresolved', typeof await formValue(new Blob([]), 'base64') === 'symbol');
}

// Read-binding maps.
{
  const items = [
    { encounterId: 'enc-1', displayName: 'Reed', animal: { commonName: 'Demo Heron', types: ['Flying', 'Aquatic'], range: ['county-a'] } },
    { encounterId: 'enc-2', displayName: null, animal: { commonName: 'Demo Fox', types: [], range: [] } }
  ];
  const rows = projectMap(items, { id: '/encounterId', name: { pointer: '/displayName', default: '(no nickname)' }, kind: 'checkbox',
    types: { pointer: '/animal/types', join: ', ' }, chip: { label: '/animal/commonName', state: { literal: 'mapped' } } });
  check('map-pointer-and-text', rows[0].id === 'enc-1' && rows[0].kind === 'checkbox');
  check('map-default-for-null', rows[1].name === '(no nickname)');
  check('map-join', rows[0].types === 'Flying, Aquatic' && rows[1].types === '');
  check('map-nested-record', rows[0].chip.label === 'Demo Heron' && rows[0].chip.state === 'mapped');
  const one = projectMap({ attributeDetails: [{ name: 'Diet', selectedValues: [{ label: 'Fish' }, { label: 'Plants' }] }] },
    { diet: { pointer: '/attributeDetails/0/selectedValues', field: 'label', join: ' / ' } });
  check('map-field-of-list', one.diet === 'Fish / Plants');
}
{
  const animal = { encounterId: 'enc a&b', photo: { mediaType: 'image/png', contentBase64: 'iVBORw==', byteLength: 4 } };
  const link = projectMap(animal, { concat: [{ literal: '/circuit/wildlife-individual?encounter=' }, { pointer: '/encounterId', encode: 'uri' }] });
  check('map-concat-link-with-encoded-value', link === '/circuit/wildlife-individual?encounter=enc%20a%26b', link);
  const src = projectMap(animal, { concat: ['data:', '/photo/mediaType', ';base64,', '/photo/contentBase64'] });
  check('map-concat-data-url', src === 'data:image/png;base64,iVBORw==', src);
  check('map-concat-number-part', projectMap(animal, { concat: ['/photo/byteLength', ' bytes'] }) === '4 bytes');
  check('map-concat-missing-part-is-absent', projectMap({ photo: {} }, { concat: ['data:', '/photo/mediaType'] }) === undefined);
  check('map-encode-leaves-other-values', projectMap({ ids: ['a b'] }, { ids: { pointer: '/ids', encode: 'uri' } }).ids[0] === 'a b');
}

console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
