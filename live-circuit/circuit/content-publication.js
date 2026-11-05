import { ContentReadError } from './content-client.mjs';
const $ = id => document.getElementById(id);
const text = (tag, value) => { const node = document.createElement(tag); node.textContent = value; return node; };
const selectedFields = item => ({ sourceReference: item.sourceReference, contentRevision: item.contentRevision, contentDigest: item.contentDigest, manifestDigest: item.dependencyManifest.manifestDigest });
const short = digest => digest?.slice(7, 19) ?? 'Unavailable';
const pathValid = path => /^[a-z0-9][a-z0-9/._-]{0,511}$/.test(path) && !path.includes('..') && !path.includes('//') && !path.includes('/.') && !/[/.]$/.test(path);
const publicUrl = value => { const url = new URL(value); if (url.origin !== 'https://sidefx-content-staging.azurewebsites.net' || !url.pathname.startsWith('/sites/') || url.search || url.hash) throw new ContentReadError('CONTENT_RESPONSE_INVALID'); return url.href; };

export function createPublicationUI({ client, selected, onChanged, openRevision, submitView, openPublic, onSessionDenied }) {
  let publications = [], sites = [], complete = false, available = false, epoch = 0, reading, review, pending, busy = false, storageKey, confirmedPublicationId;
  let listedCount = 0, matchingCount = 0, loading = false, historyState;
  function setPending(value) { pending = value; if (storageKey) { try { value ? sessionStorage.setItem(storageKey, JSON.stringify(value)) : sessionStorage.removeItem(storageKey); } catch { /* The durable receipt remains readable even if local persistence is unavailable. */ } } }
  const current = () => publications.find(x => x.publicationId === $('publication-select').value);
  const feedback = message => { $('publication-feedback').textContent = message; };
  const errorText = error => error.status === 409 ? 'The publication changed or the path is already used. Refresh and review the current publication before trying again.'
    : error.status === 401 ? 'Sign in again to continue. Your publication request can be checked afterward.'
    : error.status === 422 ? 'This page or path is not eligible for publication. Review the page details and choose a valid path.'
    : 'The publication service could not complete this step. Your private source is retained.';
  function render() {
    const item = selected(), publication = current();
    $('check-pending-publication').hidden = !pending;
    $('retry-pending-publication').disabled = busy || !pending?.action;
    $('load-more-publications').hidden = !available || listedCount >= matchingCount;
    $('load-more-publications').disabled = loading || busy;
    const ready = item?.dependencyStatus === 'COMPLETE' && item?.availability?.publish?.available === true;
    $('publish-content').disabled = !available || !sites.length || busy || !!pending || !ready;
    $('publish-reason').textContent = pending ? 'A publication result needs to be checked before another write.'
      : !available ? 'Publication service is unavailable. Refresh to check again.' : !item ? 'Choose a private page to review for publication.'
      : item.dependencyStatus !== 'COMPLETE' ? 'Resolve this page’s missing dependencies before publishing.'
      : !ready ? 'This page is not ready for publication. Review its rendering and availability details.'
      : !sites.length ? 'No publication destination is available to this account.' : 'Review the selected revision and its public address before publishing.';
    $('publication-details').hidden = !publication;
    if (publication) {
      $('publication-state').textContent = (publication.state === 'published' ? 'Live' : 'Unpublished') + ' · ' + (publication.descriptor.title || publication.descriptor.filename) + ' · ' + short(publication.descriptor.contentDigest);
      $('publication-url').href = publicUrl(publication.canonicalUrl); $('publication-url').hidden = publication.state !== 'published';
    }
    $('compare-publication').disabled = !item || !publication || busy;
    $('update-publication').disabled = !ready || !publication || busy || !!pending;
    $('withdraw-publication').disabled = !publication || publication.state !== 'published' || busy || !!pending;
    $('read-publication-history').disabled = !publication || busy;
  }
  function status(item) {
    if (!available) return undefined;
    return publications.some(x => x.state === 'published' && x.descriptor.contentDigest === item.contentDigest && JSON.stringify(x.descriptor.sourceReference) === JSON.stringify(item.sourceReference)) ? 'published' : complete ? 'private' : undefined;
  }
  async function refresh(more = false) {
    reading?.abort(); const controller = new AbortController(); reading = controller; const generation = epoch;
    loading = true; const offset = more ? listedCount : 0;
    $('publication-status').textContent = 'Reading publication state…';
    try {
      const [destinations, result] = await Promise.all([client.sites(controller.signal), client.publications(offset, controller.signal)]);
      if (generation !== epoch || controller.signal.aborted) return;
      if (destinations.contractId !== 'content-sites.v1' || result.contractId !== 'content-publications.v1') throw new ContentReadError('CONTENT_CONTRACT_NOT_BOUND');
      sites = destinations.items; publications = [...new Map([...(more ? publications : []), ...result.items].map(x => [x.publicationId, x])).values()];
      listedCount = offset + result.items.length; matchingCount = result.matchingCount; complete = matchingCount === publications.length; available = true;
      const previous = $('publication-select').value;
      $('publication-select').replaceChildren(new Option('Choose a publication', ''), ...publications.map(x => new Option((x.state === 'published' ? 'Live · ' : 'Unpublished · ') + x.normalizedPath, x.publicationId)));
      if (publications.some(x => x.publicationId === previous)) $('publication-select').value = previous;
      $('publication-site').replaceChildren(...sites.map(x => new Option(x.title, x.siteId)));
      $('publication-status').textContent = `${publications.length} of ${result.matchingCount} publications · ${sites.length} available site${sites.length === 1 ? '' : 's'}.`;
      onChanged(); render();
    } catch (error) { if (!controller.signal.aborted) { if (error.status === 401) { onSessionDenied(error); return; } available = false; complete = false; $('publication-status').textContent = errorText(error); onChanged(); render(); } }
    finally { if (generation === epoch && reading === controller) { loading = false; render(); } }
  }
  function previewAddress() {
    if (!review) return;
    const site = sites.find(x => x.siteId === $('publication-site').value), path = $('publication-path').value.trim();
    $('publication-preview-url').textContent = review.publication?.canonicalUrl || (site ? site.baseUrl + path + '/' + encodeURIComponent(review.item.filename) : 'No available site');
    $('confirm-publication').disabled = busy || !!pending || review.action === 'publish' && (!site || !pathValid(path));
  }
  function openReview(action, publication) {
    if (pending) { $('publication-dialog').showModal(); return; }
    const item = action === 'withdraw' ? publication.descriptor : selected(); if (!item) return;
    review = { action, publication, item: structuredClone(item), generation: epoch };
    $('publication-review-title').textContent = ({ publish: 'Review publication', update: 'Update the live page', withdraw: 'Unpublish this page?' })[action];
    $('publication-review-copy').textContent = action === 'withdraw' ? 'The public address will stop serving this page and its assets. Your private original and revision history remain available.'
      : action === 'update' ? 'The selected revision will replace the live page at the same address. The current version stays live until the update is committed.' : 'Publish this selected revision so anyone with the address can read it.';
    $('publication-page-title').textContent = item.title || item.filename;
    $('publication-page-revision').textContent = 'Selected revision · ' + short(item.contentDigest) + ' · ' + item.byteLength.toLocaleString() + ' bytes';
    $('publication-destination').hidden = action !== 'publish'; $('publication-site').required = action === 'publish'; $('publication-path').required = action === 'publish';
    $('publication-path').value = (item.title || item.filename).toLowerCase().replace(/\.html?$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100) || 'page';
    $('publication-scope-copy').textContent = action === 'withdraw' ? 'Public access will be withdrawn. Private access is retained.' : `Only this HTML page and its ${item.dependencyManifest.entries.length} declared asset${item.dependencyManifest.entries.length === 1 ? '' : 's'} will be published. Other pages in the collection stay private.`;
    $('publication-review-fields').hidden = false; $('publication-success').hidden = true; $('confirm-publication').hidden = false;
    $('reconcile-publication').hidden = true; $('retry-pending-publication').hidden = true; $('cancel-publication').textContent = 'Cancel'; feedback('');
    $('confirm-publication').textContent = ({ publish: 'Publish page', update: 'Update live page', withdraw: 'Unpublish page' })[action];
    if (action === 'update' && publication.state === 'withdrawn') {
      $('publication-review-title').textContent = 'Republish this page'; $('confirm-publication').textContent = 'Republish page';
      $('publication-review-copy').textContent = 'The selected revision will become public again at this address. Review it before confirming.';
    }
    previewAddress(); $('publication-dialog').showModal();
  }
  async function confirmDelivery(outcome, generation) {
    const delivery = await client.publicDelivery(outcome.publicationId);
    if (generation !== epoch) return;
    if (delivery.publicationRevision !== outcome.publicationRevision || delivery.state !== outcome.state || delivery.contentDigest !== outcome.contentDigest) throw new ContentReadError('CONTENT_PUBLICATION_CHANGED', 409);
    setPending(null); busy = false; confirmedPublicationId = outcome.publicationId;
    $('publication-review-title').textContent = outcome.state === 'withdrawn' ? 'Page unpublished' : 'Your page is live';
    $('publication-review-copy').textContent = outcome.state === 'withdrawn' ? 'Anonymous access now returns page unavailable. Your private source remains in your library.' : 'The public page was read without signing in and matches the revision you reviewed.';
    $('publication-review-fields').hidden = true; $('publication-success').hidden = outcome.state === 'withdrawn';
    $('publication-success-copy').textContent = 'Share this address with your readers.';
    $('publication-success-url').value = publicUrl(outcome.canonicalUrl); $('open-publication-url').href = publicUrl(outcome.canonicalUrl);
    $('confirm-publication').hidden = true; $('reconcile-publication').hidden = true; $('retry-pending-publication').hidden = true; $('cancel-publication').textContent = 'Done'; feedback('');
    await refresh(); if (generation !== epoch) return; $('publication-select').value = outcome.publicationId; render();
  }
  async function reconcile() {
    if (!pending || busy) return; const generation = epoch; busy = true; render(); feedback('Checking the durable publication result…');
    try { const outcome = await client.publicationOutcome(pending.input.idempotencyKey); await confirmDelivery(outcome, generation); }
    catch (error) {
      if (generation !== epoch) return; if (error.status === 401) { onSessionDenied(error); return; }
      if (error.status >= 400 && error.status < 500 && error.status !== 404) setPending(null);
      feedback(error.status === 404 ? 'No completed result is available yet. Check again or retry the same request using its original key.' : errorText(error));
      $('reconcile-publication').hidden = !pending; $('retry-pending-publication').hidden = error.status !== 404 || !pending?.action;
    }
    finally { if (generation === epoch) { busy = false; render(); } }
  }
  $('publication-form').onsubmit = async event => {
    event.preventDefault(); if (!review || busy || pending) return;
    if (review.action === 'publish' && !pathValid($('publication-path').value.trim())) return;
    const input = { idempotencyKey: crypto.randomUUID(), ...(review.action !== 'withdraw' && selectedFields(review.item)),
      ...(review.action === 'publish' ? { siteId: $('publication-site').value, normalizedPath: $('publication-path').value.trim(), audience: 'public' }
        : { expectedPublicationRevision: review.publication.publicationRevision }) };
    setPending({ input, action: review.action, publicationId: review.publication?.publicationId }); await sendPending();
  };
  async function sendPending() {
    if (!pending || busy || !['publish', 'update', 'withdraw'].includes(pending.action)) return;
    const generation = epoch, choice = structuredClone(pending); busy = true; render(); previewAddress(); feedback('Saving your publication choice…');
    $('retry-pending-publication').hidden = true;
    try {
      const outcome = await client.publish(choice.action, choice.input, choice.publicationId);
      if (generation !== epoch) return;
      feedback('Saved. Checking anonymous delivery…'); await confirmDelivery(outcome, generation);
    } catch (error) {
      if (generation !== epoch) return;
      if (error.status === 401) { onSessionDenied(error); return; }
      if (error.status >= 400 && error.status < 500 && error.status !== 409 || error.status === 409 && error.code !== 'CONTENT_PUBLIC_DELIVERY_UNCONFIRMED' && error.code !== 'CONTENT_WITHDRAWAL_UNCONFIRMED') {
        setPending(null); feedback(errorText(error));
      } else { feedback('The final result is not confirmed. Check the durable result before trying another publication.'); $('reconcile-publication').hidden = false; }
    } finally { if (generation === epoch) { busy = false; render(); previewAddress(); } }
  }
  $('publish-content').onclick = () => openReview('publish'); $('update-publication').onclick = () => openReview('update', current());
  $('withdraw-publication').onclick = () => openReview('withdraw', current());
  $('publication-select').onchange = () => { historyState = undefined; $('publication-history').replaceChildren(); $('load-more-history').hidden = true; render(); };
  $('load-more-publications').onclick = () => { void refresh(true); };
  $('publication-site').onchange = previewAddress; $('publication-path').oninput = previewAddress;
  $('cancel-publication').onclick = () => $('publication-dialog').close(); $('reconcile-publication').onclick = reconcile;
  $('retry-pending-publication').onclick = () => { void sendPending(); };
  $('check-pending-publication').onclick = () => {
    $('publication-review-title').textContent = 'Check publication result'; $('publication-review-copy').textContent = 'A prior publication choice needs confirmation before another write.';
    $('publication-review-fields').hidden = true; $('publication-success').hidden = true; $('confirm-publication').hidden = true;
    $('reconcile-publication').hidden = false; $('retry-pending-publication').hidden = true; $('cancel-publication').textContent = 'Close'; $('publication-dialog').showModal(); void reconcile();
  };
  $('publication-dialog').addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  for (const id of ['publication-url', 'open-publication-url']) $(id).onclick = async event => {
    if (document.body.dataset.desktop !== 'true') return;
    event.preventDefault(); const publicationId = id === 'open-publication-url' ? confirmedPublicationId : current()?.publicationId; if (!publicationId) return;
    try { await openPublic(publicationId); } catch (error) { $('publication-status').textContent = errorText(error); }
  };
  $('copy-publication-url').onclick = async () => { try { await navigator.clipboard.writeText($('publication-success-url').value); feedback('Public address copied.'); } catch { $('publication-success-url').select(); feedback('Select and copy the public address above.'); } };
  async function readHistory(more = false) {
    const publication = current(), generation = epoch; if (!publication) return;
    const prior = more && historyState?.publicationId === publication.publicationId ? historyState : { publicationId: publication.publicationId, offset: 0, items: [] };
    if (!more) $('publication-history').replaceChildren(text('li', 'Reading revision history…')); $('load-more-history').disabled = true;
    try {
      const history = await client.publicationHistory(publication.publicationId, prior.offset);
      if (generation !== epoch || current()?.publicationId !== publication.publicationId) return;
      historyState = { publicationId: publication.publicationId, offset: prior.offset + history.items.length, items: [...new Map([...prior.items, ...history.items].map(x => [x.publicationRevision, x])).values()] };
      $('publication-history').replaceChildren(...historyState.items.map(item => {
        const entry = text('li', `${item.state === 'published' ? 'Published' : 'Unpublished'} · ${new Date(item.createdAt).toLocaleString()} · ${short(item.descriptor.contentDigest)}`);
        const button = text('button', 'Review this revision'); button.onclick = () => openRevision(item.descriptor); entry.append(button); return entry;
      }));
      $('load-more-history').hidden = historyState.offset >= history.matchingCount;
      if (!$('load-more-history').hidden) $('publication-history').append(text('li', `Showing ${historyState.items.length} of ${history.matchingCount} revisions.`));
    } catch (error) { if (generation === epoch) $('publication-history').replaceChildren(text('li', errorText(error))); }
    finally { if (generation === epoch) $('load-more-history').disabled = false; }
  }
  $('read-publication-history').onclick = () => { void readHistory(); }; $('load-more-history').onclick = () => { void readHistory(true); };
  $('compare-publication').onclick = async () => {
    const item = selected(), publication = current(), generation = epoch; if (!item || !publication) return;
    $('comparison-selected').textContent = short(item.contentDigest); $('comparison-live').textContent = short(publication.descriptor.contentDigest);
    $('comparison-live-heading').textContent = publication.state === 'published' ? 'Current live revision' : 'Last published revision';
    $('comparison-status').textContent = item.contentDigest === publication.descriptor.contentDigest ? 'These revisions contain identical HTML.' : 'Review both original documents before updating the live page.';
    $('comparison-dialog').showModal();
    try {
      for (const [side, descriptor] of [['selected', item], ['live', publication.descriptor]]) {
        const view = await client.view(descriptor); if (generation !== epoch || !$('comparison-dialog').open) return;
        const frame = $('comparison-' + side + '-frame'); frame.setAttribute('sandbox', view.interactive ? 'allow-scripts' : view.sameOrigin ? 'allow-same-origin' : ''); submitView(view, frame.name);
      }
    } catch (error) { $('comparison-status').textContent = errorText(error); }
  };
  $('close-comparison').onclick = () => $('comparison-dialog').close();
  $('comparison-dialog').addEventListener('close', () => { for (const side of ['selected', 'live']) $('comparison-' + side + '-frame').src = 'about:blank'; });
  return { refresh, render, status, identify(principalId) {
    storageKey = typeof principalId === 'string' && /^[a-f0-9-]{36}$/.test(principalId) ? 'sidefx.content.pending.' + principalId : undefined;
    if (storageKey) { try { const saved = JSON.parse(sessionStorage.getItem(storageKey)); if (/^[A-Za-z0-9_-]{16,100}$/.test(saved?.input?.idempotencyKey ?? '') && ['publish', 'update', 'withdraw'].includes(saved.action) &&
      (saved.action === 'publish' || /^[a-f0-9-]{36}$/.test(saved.publicationId ?? ''))) pending = saved; } catch { /* Malformed local state is not authority. */ } }
    render();
  }, clear() {
    epoch++; reading?.abort(); publications = []; sites = []; complete = available = busy = false; pending = review = null; storageKey = confirmedPublicationId = undefined;
    listedCount = matchingCount = 0; loading = false; historyState = undefined; $('load-more-history').hidden = true;
    $('publication-dialog').close(); $('comparison-dialog').close(); $('publication-select').replaceChildren(new Option('Choose a publication', '')); $('publication-history').replaceChildren();
    for (const id of ['publication-page-title','publication-page-revision','publication-state','publication-preview-url','comparison-selected','comparison-live','publication-feedback']) $(id).textContent = '';
    $('publication-success-url').value = ''; $('publication-url').removeAttribute('href'); $('open-publication-url').removeAttribute('href'); render();
  } };
}
