// Published isolated document origin. Application credentials travel only in
// server-to-server authorization headers and are never returned to the page.
export const contentOrigin = 'https://sidefx-content-staging.azurewebsites.net';
const digest = /^sha256:[a-f0-9]{64}$/;
export async function createPrivateContentView(selection, { token, request = fetch, signal }) {
  if (!selection || !digest.test(selection.contentDigest ?? '') || selection.contentRevision !== selection.contentDigest ||
      !digest.test(selection.manifestDigest ?? '') || !['owned-artifact', 'retained-digest'].includes(selection.sourceReference?.kind))
    return Response.json({ error: 'INVALID_CONTENT_SELECTION' }, { status: 400 });
  const response = await request(contentOrigin + '/views', { method: 'POST', redirect: 'error', signal,
    headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(selection) });
  let length = 0; const chunks = [];
  for await (const chunk of response.body) { length += chunk.length; if (length > 8192) throw new Error('CONTENT_VIEW_RESPONSE_INVALID'); chunks.push(chunk); }
  let body; try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new Error('CONTENT_VIEW_RESPONSE_INVALID'); }
  if (!response.ok) {
    const code = /^[A-Z][A-Z0-9_]{0,79}$/.test(body?.error ?? '') ? body.error : 'CONTENT_VIEW_UNAVAILABLE';
    return Response.json({ error: code }, { status: response.status >= 400 && response.status <= 599 ? response.status : 502 });
  }
  if (body?.contractId !== 'content-private-view.v1' || body.action !== contentOrigin + '/open' ||
      !/^[A-Za-z0-9_-]{32}$/.test(body.ticket ?? '') || body.contentDigest !== selection.contentDigest ||
      body.manifestDigest !== selection.manifestDigest || typeof body.interactive !== 'boolean' ||
      body.sameOrigin != null && typeof body.sameOrigin !== 'boolean' || body.sameOrigin === true && body.interactive ||
      !(Date.parse(body.expiresAt) > Date.now())) throw new Error('CONTENT_VIEW_RESPONSE_INVALID');
  return Response.json(body, { status: 201, headers: { 'cache-control': 'no-store' } });
}
