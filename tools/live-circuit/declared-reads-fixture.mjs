// The pages read circuits from the declared API (/sfx/v1). A verification
// fixture that answers the circuit host's read routes answers the declared
// reads too: each /sfx/v1 read is asked of the page's own route for it, so the
// fixture's answers, refusals and read counts stand unchanged. A declared read
// with no fixture route is refused, never invented.
const withParam = (query, name, value) => { const params = new URLSearchParams(query); params.set(name, value); return params.toString(); };
const reads = [
  [/^\/sfx\/v1\/circuits$/, (match, query) => `/api/circuit/v1/capabilities?${query}`, body => body.capabilities],
  [/^\/sfx\/v1\/circuits\/([^/]+)\/scenario$/, (match, query) => `/api/circuit/v1/scenario?${withParam(query, 'capabilityId', decodeURIComponent(match[1]))}`, body => body],
  [/^\/sfx\/v1\/circuits\/([^/]+)\/details$/, (match, query) => `/api/circuit/v1/capability-details?${withParam(query, 'capabilityId', decodeURIComponent(match[1]))}`, body => body],
  [/^\/sfx\/v1\/pages$/, (match, query) => `/api/circuit/v1/page?${query}`, body => body],
  [/^\/sfx\/v1\/crosswalks\/([^/]+)$/, (match, query) => `/api/circuit/v1/crosswalk?${withParam(query, 'crosswalkId', decodeURIComponent(match[1]))}`, body => body]
];

export async function routeDeclaredReads(page) {
  await page.route('**/sfx/v1/**', async route => {
    const url = new URL(route.request().url());
    const read = reads.map(([pattern, path, declared]) => [pattern.exec(url.pathname), path, declared]).find(([match]) => match);
    if (!read) return route.fulfill({ status: 404, json: { error: { code: 'OPERATION_NOT_DECLARED', message: 'The fixture declares no answer for ' + url.pathname } } });
    const [match, path, declared] = read;
    const answer = await page.evaluate(async target => {
      const response = await fetch(target, { credentials: 'same-origin', cache: 'no-store' });
      return { status: response.status, text: await response.text() };
    }, path(match, url.searchParams.toString()));
    let body = null;
    try { body = JSON.parse(answer.text); } catch { /* answered below */ }
    if (answer.status >= 400 || body === null)
      return route.fulfill({ status: answer.status >= 400 ? answer.status : 502,
        json: { error: { code: typeof body?.error === 'string' ? body.error : 'FIXTURE_READ_FAILED', message: 'Fixture refusal' } } });
    return route.fulfill({ status: 200, json: declared(body) });
  });
}
