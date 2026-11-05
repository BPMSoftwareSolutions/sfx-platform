import { createContentClient, contentFailure, filteredPages, pageStatus, verifyDownload, ContentReadError } from './content-client.mjs';
import { createPublicationUI } from './content-publication.js';

const $ = id => document.getElementById(id);
const client = createContentClient();
const state = { items: [], selected: null, cursor: null, coverage: 'partial', filter: '', loaded: false, listBusy: false, selectBusy: false, downloadBusy: false };
let listRead, selectionRead, downloadRead, selectionEpoch = 0, retry = () => loadLibrary();
const blobs = new Set();
let nativeRequest;
let sessionExpiry;
let previewRead, previewExpiry;
const fullPages = new Set();
function resetPreview() {
  previewRead?.abort(); clearTimeout(previewExpiry);
  $('document-frame').src = 'about:blank'; $('document-frame').hidden = true;
  $('preview-placeholder').hidden = false; $('document-surface').classList.remove('has-document');
}
function submitView(view, target) {
  const form = document.createElement('form'); form.method = 'POST'; form.action = view.action; form.target = target;
  const ticket = document.createElement('input'); ticket.type = 'hidden'; ticket.name = 'ticket'; ticket.value = view.ticket;
  form.append(ticket); document.body.append(form); form.submit(); form.remove();
}
const publicationUI = createPublicationUI({ client, selected: () => state.selected, submitView,
  onSessionDenied: error => showError(error, start),
  openPublic: publicationId => new Promise((resolve, reject) => {
    if (nativeRequest) { reject(new ContentReadError('CONTENT_WINDOW_BUSY')); return; }
    const id = crypto.randomUUID(); nativeRequest = { id, resolve, reject };
    window.parent.postMessage({ type: 'sidefx.content.full-page', requestId: id, selection: { publicationId } }, location.origin);
  }),
  onChanged: () => { renderRows(); renderDetails(); },
  openRevision: item => selectReference(item.sourceReference.kind, item.sourceReference.artifactId || item.sourceReference.contentDigest, item.contentRevision) });
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== window.parent || !['sidefx.content.download-result', 'sidefx.content.full-page-result'].includes(event.data?.type) ||
      event.data.requestId !== nativeRequest?.id) return;
  const pending = nativeRequest; nativeRequest = null;
  event.data.result?.error ? pending.reject(new ContentReadError(event.data.result.error)) : pending.resolve(event.data.result);
});
const text = (tag, value, className) => { const node = document.createElement(tag); node.textContent = value; if (className) node.className = className; return node; };
const key = item => JSON.stringify([item.sourceReference, item.contentRevision]);
const date = value => Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not reported';
const notice = message => { $('content-notice').textContent = message; };

function libraryView() {
  $('library-view').hidden = false; $('library-toolbar').hidden = false; $('content-coverage').hidden = false;
  $('preview-view').hidden = true; $('content-title').textContent = 'Your pages';
}
function renderRows() {
  for (const item of state.items) item.publicationState = publicationUI.status(item) ?? item.reportedPublicationState;
  const statusesKnown = state.loaded && state.items.length > 0 && state.items.every(item => ['private', 'published'].includes(item.publicationState));
  for (const button of document.querySelectorAll('[data-status]:not([data-status=""])')) {
    button.disabled = !statusesKnown;
    button.title = statusesKnown ? '' : 'Page status is not available for all loaded pages.';
  }
  const items = filteredPages(state.items, { search: $('content-search').value, status: state.filter, collection: $('content-collection').value, order: $('content-order').value });
  $('content-rows').replaceChildren();
  for (const item of items) {
    const row = document.createElement('tr');
    row.classList.toggle('selected', !!state.selected && key(item) === key(state.selected));
    const title = document.createElement('td'), button = text('button', item.title || item.filename);
    button.type = 'button'; button.onclick = () => selectReference(item.sourceReference.kind, item.sourceReference.artifactId || item.sourceReference.contentDigest, item.contentRevision);
    title.append(button, text('small', item.filename));
    const status = document.createElement('td'); status.append(text('span', pageStatus(item), 'status-chip ' + (['private', 'published'].includes(item.publicationState) ? item.publicationState : '')));
    row.append(title, text('td', item.collectionName || 'Not reported'), status, text('td', date(item.updatedAt)));
    $('content-rows').append(row);
  }
  $('library-empty').hidden = !state.loaded || !!items.length || !$('content-error').hidden;
  $('library-empty').textContent = state.items.length ? 'No loaded pages match these filters.' : 'No HTML pages were returned. Open a reference to review an existing page.';
  $('content-coverage').textContent = state.loaded ? `${state.items.length} loaded page${state.items.length === 1 ? '' : 's'} · ${state.coverage === 'complete' && !state.cursor ? 'Complete reading' : 'Partial reading'} · Search and filters apply to loaded pages.` : 'Search and filters apply to loaded pages.';
  $('load-more').hidden = !state.cursor; $('load-more').disabled = state.listBusy;
  $('refresh-content').disabled = state.listBusy;
}
function renderDetails() {
  const item = state.selected;
  if (item) item.publicationState = publicationUI.status(item) ?? item.reportedPublicationState;
  $('inspector-title').textContent = item ? item.title || item.filename : state.selectBusy ? 'Reading page…' : 'Select a page';
  $('inspector-summary').textContent = item ? pageStatus(item) + ' · Revision ' + item.contentRevision : 'Choose a page from your library or open an artifact reference.';
  $('page-details').replaceChildren();
  if (item) for (const [name, value] of Object.entries({ Revision: item.contentRevision, Type: 'HTML document', Collection: item.collectionName || 'Not reported', Updated: date(item.updatedAt), Size: new Intl.NumberFormat().format(item.byteLength) + ' bytes', Assets: item.dependencyManifest.entries.length }))
    $('page-details').append(text('dt', name), text('dd', value));
  $('open-preview').disabled = !item || state.selectBusy;
  $('full-page').disabled = !item || state.selectBusy || item.availability?.preview?.available !== true;
  $('download-content').disabled = !item || state.selectBusy || state.downloadBusy;
  $('download-content').textContent = state.downloadBusy ? 'Verifying original…' : 'Download original';
  $('download-note').textContent = 'Downloads preserve the original HTML. Linked files are not bundled.';
  $('source-details').hidden = !item;
  $('source-json').textContent = item ? JSON.stringify({ reference: item.sourceReference, contentRevision: item.contentRevision, contentDigest: item.contentDigest, manifestDigest: item.dependencyManifest.manifestDigest }, null, 2) : '';
  publicationUI.render();
}
function clearProtected() {
  publicationUI.clear();
  clearTimeout(sessionExpiry);
  resetPreview(); for (const page of fullPages) page.close(); fullPages.clear();
  nativeRequest?.reject(new ContentReadError('SIGN_IN_REQUIRED', 401)); nativeRequest = null;
  selectionEpoch++; listRead?.abort(); selectionRead?.abort(); downloadRead?.abort();
  state.items = []; state.selected = null; state.cursor = null; state.loaded = false;
  state.listBusy = false; state.selectBusy = false; state.downloadBusy = false;
  for (const url of blobs) URL.revokeObjectURL(url); blobs.clear();
  $('content-collection').replaceChildren(new Option('All collections', ''));
  libraryView(); renderRows(); renderDetails();
}
function showError(error, again) {
  if (error.name === 'AbortError') return;
  if ([401, 403].includes(error.status)) clearProtected();
  const copy = contentFailure(error);
  $('content-error-title').textContent = copy.title; $('content-error-message').textContent = copy.message;
  $('content-error-code').textContent = error.code || 'CONTENT_READ_UNAVAILABLE';
  $('content-error').hidden = false; $('content-signin').hidden = error.status !== 401;
  $('library-empty').hidden = true;
  notice(copy.title); retry = again;
}
function clearError() { $('content-error').hidden = true; }

async function loadLibrary(append = false) {
  listRead?.abort(); const controller = new AbortController(); listRead = controller;
  state.listBusy = true; clearError(); renderRows(); notice(append ? 'Reading more pages…' : 'Reading your content library…');
  try {
    const result = await client.list(append ? state.cursor : null, controller.signal);
    if (controller.signal.aborted) return;
    if (result?.contractId !== 'content-library.v1' || !Array.isArray(result.items)) throw new ContentReadError('CONTENT_CONTRACT_NOT_BOUND');
    if (append && result.nextCursor && result.nextCursor === state.cursor) throw new ContentReadError('CONTENT_PAGINATION_INVALID');
    const fresh = result.items.map(item => ({ ...item, reportedPublicationState: item.publicationState }));
    const combined = append ? [...state.items, ...fresh] : fresh;
    state.items = [...new Map(combined.map(item => [key(item), item])).values()];
    state.cursor = result.nextCursor; state.coverage = result.coverage; state.loaded = true;
    const selectedCollection = $('content-collection').value;
    const collections = new Map(state.items.filter(x => x.collectionId && x.collectionName).map(x => [x.collectionId, x.collectionName]));
    $('content-collection').replaceChildren(new Option('All collections', ''), ...[...collections].map(([id, label]) => new Option(label, id)));
    if (collections.has(selectedCollection)) $('content-collection').value = selectedCollection;
    notice('Library read. Opening and refreshing pages does not run a capability.');
  } catch (error) { if (!controller.signal.aborted) showError(error, () => loadLibrary(append)); }
  finally { if (listRead === controller) { state.listBusy = false; renderRows(); if (!$('content-error').hidden) $('library-empty').hidden = true; } }
}
async function selectReference(kind, value, revision) {
  resetPreview();
  selectionRead?.abort(); downloadRead?.abort();
  const controller = new AbortController(); selectionRead = controller; const epoch = ++selectionEpoch;
  state.selected = null; state.selectBusy = true; state.downloadBusy = false; clearError(); libraryView(); renderDetails(); renderRows(); notice('Reading the selected page revision…');
  try {
    const item = await client.resolve(kind, value, revision, controller.signal);
    if (controller.signal.aborted || epoch !== selectionEpoch) return;
    if (item?.contractId !== 'content-revision.v1') throw new ContentReadError('CONTENT_CONTRACT_NOT_BOUND');
    state.selected = { ...item, reportedPublicationState: item.publicationState };
    notice('Page details read. Preview and publishing availability are checked separately.');
    const url = new URL(location.href); url.search = '';
    url.searchParams.set(kind === 'retained-digest' ? 'contentDigest' : 'artifactId', value);
    url.searchParams.set('revision', item.contentRevision); history.replaceState(null, '', url);
  } catch (error) { if (!controller.signal.aborted) showError(error, () => selectReference(kind, value, revision)); }
  finally { if (epoch === selectionEpoch) { state.selectBusy = false; renderDetails(); renderRows(); } }
}
async function downloadOriginal() {
  const selected = state.selected, epoch = selectionEpoch;
  if (!selected || state.downloadBusy) return;
  downloadRead?.abort(); const controller = new AbortController(); downloadRead = controller;
  state.downloadBusy = true; clearError(); renderDetails(); notice('Reading and verifying the original HTML…');
  try {
    if (document.body.dataset.desktop === 'true') {
      if (window.parent === window) throw new ContentReadError('CONTENT_NATIVE_DOWNLOAD_UNAVAILABLE');
      const result = await new Promise((resolve, reject) => {
        const id = crypto.randomUUID(); nativeRequest = { id, resolve, reject };
        window.parent.postMessage({ type: 'sidefx.content.download', requestId: id,
          selection: { sourceReference: selected.sourceReference, contentRevision: selected.contentRevision, contentDigest: selected.contentDigest } }, location.origin);
      });
      if (epoch === selectionEpoch) notice(result.saved ? 'Verified original HTML saved.' : 'Download canceled.');
      return;
    }
    const response = await client.download(selected, controller.signal);
    const bytes = await verifyDownload(response, selected);
    if (controller.signal.aborted || epoch !== selectionEpoch) return;
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' })); blobs.add(url);
    const anchor = document.createElement('a'); anchor.href = url;
    anchor.download = selected.filename.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_');
    document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => { URL.revokeObjectURL(url); blobs.delete(url); }, 1000);
    notice('Original HTML verified. Download requested.');
  } catch (error) { if (!controller.signal.aborted) showError(error, downloadOriginal); }
  finally { if (epoch === selectionEpoch) { state.downloadBusy = false; renderDetails(); } }
}

$('refresh-content').onclick = () => Promise.all([loadLibrary(), publicationUI.refresh()]);
$('load-more').onclick = () => loadLibrary(true);
$('retry-content').onclick = () => retry();
for (const id of ['content-search', 'content-order', 'content-collection']) $(id).addEventListener(id === 'content-search' ? 'input' : 'change', renderRows);
for (const button of document.querySelectorAll('[data-status]')) button.onclick = () => {
  state.filter = button.dataset.status;
  for (const node of document.querySelectorAll('[data-status]')) node.setAttribute('aria-pressed', String(node === button));
  renderRows();
};
async function openPreview() {
  if (!state.selected) return;
  clearError(); $('library-view').hidden = true; $('library-toolbar').hidden = true; $('content-coverage').hidden = true;
  $('preview-view').hidden = false; $('content-title').textContent = state.selected.title || state.selected.filename;
  resetPreview(); $('back-content').focus();
  const item = state.selected, epoch = selectionEpoch, controller = new AbortController(); previewRead = controller;
  $('preview-reason').textContent = item.interactionStatus === 'scripts-disabled' ? 'Static preview. This page’s scripts are disabled.' : item.renderingProfileId === 'interactive-document' ? 'Private interactive document · local selection, zoom and fit' : 'Private original · selected revision';
  if (item.availability?.preview?.available !== true) {
    $('preview-message').textContent = 'This page has unavailable dependencies or interactions. Download the original or choose another revision.';
    notice('Full preview is unavailable for this revision.'); return;
  }
  $('preview-message').textContent = 'Opening the selected private revision…'; notice('Opening private preview…');
  try {
    const view = await client.view(item, controller.signal);
    if (controller.signal.aborted || epoch !== selectionEpoch) return;
    const frame = $('document-frame'); frame.setAttribute('sandbox', view.interactive ? 'allow-scripts' : view.sameOrigin ? 'allow-same-origin' : '');
    frame.title = 'Private preview: ' + (item.title || item.filename);
    frame.hidden = false; $('preview-placeholder').hidden = true; $('document-surface').classList.add('has-document');
    submitView(view, frame.name);
    notice('Private view requested for the selected revision.');
    previewExpiry = setTimeout(() => { resetPreview(); $('preview-message').textContent = 'This private view has expired. Open preview again to recheck access.'; }, Math.max(1, Date.parse(view.expiresAt) - Date.now()));
  } catch (error) { if (!controller.signal.aborted) { resetPreview(); showError(error, openPreview); } }
}
$('open-preview').onclick = openPreview;
$('full-page').onclick = async () => {
  const item = state.selected, epoch = selectionEpoch; if (!item) return;
  if (document.body.dataset.desktop === 'true') {
    if (nativeRequest) return;
    try {
      await new Promise((resolve, reject) => {
        const id = crypto.randomUUID(); nativeRequest = { id, resolve, reject };
        window.parent.postMessage({ type: 'sidefx.content.full-page', requestId: id, selection: { sourceReference: item.sourceReference,
          contentRevision: item.contentRevision, contentDigest: item.contentDigest, manifestDigest: item.dependencyManifest.manifestDigest } }, location.origin);
      });
      notice('Private page opened in a separate document window.');
    } catch (error) { showError(error, () => $('full-page').click()); }
    return;
  }
  const target = 'sidefx-content-' + crypto.randomUUID();
  const page = window.open('about:blank', target);
  if (!page) { showError(new ContentReadError('CONTENT_POPUP_BLOCKED'), () => $('full-page').click()); return; }
  page.opener = null; fullPages.add(page);
  try {
    const view = await client.view(item);
    if (epoch !== selectionEpoch) { page.close(); fullPages.delete(page); return; }
    submitView(view, target);
  } catch (error) { page.close(); fullPages.delete(page); showError(error, () => $('full-page').click()); }
};
$('back-content').onclick = () => { libraryView(); $('open-preview').focus(); };
for (const viewport of ['desktop', 'mobile']) $('preview-' + viewport).onclick = () => {
  $('document-surface').classList.toggle('mobile', viewport === 'mobile');
  for (const name of ['desktop', 'mobile']) $('preview-' + name).setAttribute('aria-pressed', String(name === viewport));
};
$('download-content').onclick = downloadOriginal;
$('open-reference').onclick = () => { $('reference-error').textContent = ''; $('reference-dialog').showModal(); };
$('cancel-reference').onclick = () => $('reference-dialog').close();
$('reference-dialog').addEventListener('close', () => $('open-reference').focus());
$('reference-kind').onchange = () => { $('revision-label').hidden = $('reference-kind').value === 'retained-digest'; };
$('reference-form').onsubmit = event => {
  event.preventDefault();
  const kind = $('reference-kind').value, value = $('reference-value').value.trim(), revision = kind === 'owned-artifact' ? $('reference-revision').value.trim() : '';
  const segment = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/;
  if (!(kind === 'retained-digest' ? /^sha256:[a-f0-9]{64}$/.test(value) : segment.test(value)) || revision && !segment.test(revision)) {
    $('reference-error').textContent = 'Enter a valid artifact ID or a sha256: digest with 64 lowercase hexadecimal characters.'; return;
  }
  $('reference-dialog').close(); void selectReference(kind, value, revision);
};
window.addEventListener('pagehide', clearProtected);
window.addEventListener('pageshow', event => { if (event.persisted) void start(); });

async function start() {
  // All landmarks and controls are already mounted by content.html.
  try {
    const response = await fetch('/workspace/session', { credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
    const session = await response.json();
    if (response.status === 401 || session.authenticated === false) throw new ContentReadError('SIGN_IN_REQUIRED', 401);
    if (!response.ok || session.authenticated !== true) throw new ContentReadError('SESSION_CHECK_UNAVAILABLE', response.status);
    const remaining = Date.parse(session.expiresAt) - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) throw new ContentReadError('SIGN_IN_REQUIRED', 401);
    clearTimeout(sessionExpiry);
    sessionExpiry = setTimeout(() => showError(new ContentReadError('SIGN_IN_REQUIRED', 401), start), Math.min(remaining, 2147483647));
    $('content-identity').textContent = 'Signed-in workspace';
    publicationUI.identify(session.principalId);
    const query = new URLSearchParams(location.search);
    await Promise.all([loadLibrary(), publicationUI.refresh()]);
    if (query.has('contentDigest') || query.has('artifactId')) await selectReference(query.has('contentDigest') ? 'retained-digest' : 'owned-artifact', query.get('contentDigest') || query.get('artifactId'), query.get('revision'));
  } catch (error) { showError(error, start); }
}
renderRows(); renderDetails();
await start();
