// Client-owned content reads. No capability admissions or write fallbacks.
export class ContentReadError extends Error {
  constructor(code, status = 0) { super(code); this.code = code; this.status = status; }
}
export function createContentClient(request = fetch) {
  const read = async (path, signal) => {
    let response;
    try { response = await request('/workspace/content/' + path, { method: 'GET', credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal }); }
    catch (error) { if (error.name === 'AbortError') throw error; throw new ContentReadError('CONTENT_READ_UNAVAILABLE'); }
    let body;
    try { body = await response.json(); } catch { throw new ContentReadError('CONTENT_RESPONSE_INVALID', response.status); }
    if (!response.ok) throw new ContentReadError(typeof body?.error === 'string' ? body.error : 'CONTENT_READ_UNAVAILABLE', response.status);
    return body;
  };
  return {
    sites: signal => read('sites', signal),
    publications: (offset = 0, signal) => read('publications?' + new URLSearchParams({ offset, limit: 100 }), signal),
    publication: (id, signal) => read('publications/' + encodeURIComponent(id), signal),
    publicationHistory: (id, offset = 0, signal) => read('publications/' + encodeURIComponent(id) + '/history?' + new URLSearchParams({ offset, limit: 100 }), signal),
    publicationOutcome: (key, signal) => read('publication-requests/' + encodeURIComponent(key), signal),
    publicDelivery: (id, signal) => read('publications/' + encodeURIComponent(id) + '/delivery', signal),
    publish: async (action, input, id, signal) => {
      let response;
      try { response = await request('/workspace/content/publications' + (action === 'publish' ? '' : '/' + encodeURIComponent(id) + '/' + action), {
        method: 'POST', credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(input)
      }); } catch (error) { if (error.name === 'AbortError') throw error; throw new ContentReadError('CONTENT_WRITE_UNCERTAIN'); }
      const value = await response.json().catch(() => null);
      if (!response.ok) throw new ContentReadError(typeof value?.error === 'string' ? value.error : 'CONTENT_WRITE_UNCERTAIN', response.status);
      if (value?.contractId !== 'content-write-outcome.v1' || !value.publicationId || !value.publicationRevision || !value.receiptId || value.idempotencyKey !== input.idempotencyKey)
        throw new ContentReadError('CONTENT_WRITE_UNCERTAIN');
      return value;
    },
    view: async (item, signal) => {
      const response = await request('/workspace/content/views', { method: 'POST', credentials: 'same-origin', redirect: 'error', cache: 'no-store', signal,
        headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sourceReference: item.sourceReference, contentRevision: item.contentRevision,
          contentDigest: item.contentDigest, manifestDigest: item.dependencyManifest.manifestDigest }) });
      const value = await response.json();
      if (!response.ok) throw new ContentReadError(typeof value?.error === 'string' ? value.error : 'CONTENT_VIEW_UNAVAILABLE', response.status);
      if (value.contractId !== 'content-private-view.v1' || value.action !== 'https://sidefx-content-staging.azurewebsites.net/open' ||
          !/^[A-Za-z0-9_-]{32}$/.test(value.ticket ?? '') || value.contentDigest !== item.contentDigest ||
          value.manifestDigest !== item.dependencyManifest.manifestDigest || typeof value.interactive !== 'boolean' ||
          value.sameOrigin === true && (value.interactive || item.renderingProfileId !== 'article' || item.renderingProfileVersion !== '2') || !(Date.parse(value.expiresAt) > Date.now()))
        throw new ContentReadError('CONTENT_VIEW_RESPONSE_INVALID');
      return value;
    },
    list: (cursor, signal) => read('artifacts?' + new URLSearchParams({ mediaType: 'text/html', limit: '100', ...(cursor ? { cursor } : {}) }), signal),
    resolve: (kind, value, revision, signal) => kind === 'retained-digest'
      ? read('resolve?' + new URLSearchParams({ contentDigest: value }), signal)
      : read('artifacts/' + encodeURIComponent(value) + (revision ? '?' + new URLSearchParams({ revision }) : ''), signal),
    download: (item, signal) => read((item.sourceReference.kind === 'retained-digest'
      ? 'retained/' + encodeURIComponent(item.sourceReference.contentDigest)
      : 'artifacts/' + encodeURIComponent(item.sourceReference.artifactId)) + '/revisions/' + encodeURIComponent(item.contentRevision) + '/download', signal)
  };
}
export function contentFailure(error) {
  if (error.status === 409) return { title: 'Publication needs another review', message: 'The path or live revision changed, or delivery has not yet been confirmed. Refresh publication details before continuing.' };
  if (error.status === 422 || error.code === 'CONTENT_PREVIEW_UNAVAILABLE') return { title: 'This page needs additional support', message: 'Some page dependencies or interactions are unavailable. You can still download the original HTML.' };
  if (error.code === 'CONTENT_POPUP_BLOCKED') return { title: 'Allow the full-page window', message: 'Your browser blocked the new window. Allow popups for this workspace, then try again.' };
  if (error.status === 401) return { title: 'Sign in to read your pages', message: 'Your session needs to be verified again.' };
  if (['OPERATION_NOT_DECLARED', 'CONTENT_CONTRACT_NOT_BOUND'].includes(error.code)) return {
    title: 'Content service is not available yet', message: 'Your workspace does not yet provide the content reading service. You can try again when it becomes available.' };
  if (error.status === 403 || error.status === 404) return { title: 'Page not available', message: 'The page may be missing or your account may not have access.' };
  if (error.code === 'CONTENT_INTEGRITY_FAILURE' || error.code === 'CONTENT_REFERENCE_MISMATCH') return {
    title: 'This revision could not be verified', message: 'The returned content does not match the selected revision. Try reading it again.' };
  if (error.status === 413) return { title: 'This page exceeds the delivery limit', message: 'The page cannot be delivered by this version of the content service.' };
  return { title: 'We could not read this page', message: 'Check your connection and try again. Your selection has not changed.' };
}

export function pageStatus(item) {
  return ({ private: 'Private', published: 'Published' })[item.publicationState] ?? 'Status unavailable';
}
export function filteredPages(items, { search = '', status = '', collection = '', order = 'newest' } = {}) {
  const query = search.trim().toLocaleLowerCase();
  return items.filter(item => (!status || item.publicationState === status) && (!collection || item.collectionId === collection) &&
    (!query || [item.title, item.filename, item.collectionName].some(x => typeof x === 'string' && x.toLocaleLowerCase().includes(query))))
    .sort((a, b) => order === 'title' ? (a.title || a.filename).localeCompare(b.title || b.filename) :
      (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
}

export async function verifyDownload(value, selected) {
  if (value?.contractId !== 'content-download.v1' || value.contentRevision !== selected.contentRevision ||
      value.contentDigest !== selected.contentDigest || value.byteLength !== selected.byteLength ||
      typeof value.base64 !== 'string' || value.base64.length > 12 * 1024 * 1024)
    throw new ContentReadError('CONTENT_REFERENCE_MISMATCH');
  const binary = atob(value.base64), bytes = Uint8Array.from(binary, x => x.charCodeAt(0));
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), x => x.toString(16).padStart(2, '0')).join('');
  if (bytes.length !== selected.byteLength || 'sha256:' + hash !== selected.contentDigest) throw new ContentReadError('CONTENT_INTEGRITY_FAILURE');
  return bytes;
}
