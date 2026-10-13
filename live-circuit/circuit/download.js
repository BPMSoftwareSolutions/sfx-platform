import { detectPlatform, validateCatalog, selectedArtifact, selectRelease, availabilityText, FORMATS } from './download-catalog.mjs';
const params = new URLSearchParams(location.search);
const status = document.getElementById('download-status');
const dialog = document.getElementById('download-picker');
let opener;
function showPicker(source) { opener = source; dialog.showModal(); }
document.querySelectorAll('[data-picker]').forEach(link => link.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault(); showPicker(link);
}));
dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => opener?.focus());
dialog.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const controls = [...dialog.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
    .filter(node => node.getClientRects().length && node.tabIndex >= 0);
  const first = controls[0], last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
});

const catalogRead = fetch('/api/desktop/releases', { cache: 'no-store' }).then(response => {
  if (!response.ok) throw new Error('Catalogue unavailable');
  return response.json();
}).then(validateCatalog).catch(() => null);
for (const form of document.querySelectorAll('[data-selection]')) {
  const os = form.elements.os, format = form.elements.format;
  const updateFormats = () => {
    const allowed = { windows: ['nsis-exe'], linux: ['deb', 'appimage'], macos: ['dmg'] }[os.value];
    for (const option of format.options) option.disabled = Boolean(option.value && allowed && !allowed.includes(option.value));
    if (allowed && !allowed.includes(format.value)) format.value = allowed.length === 1 ? allowed[0] : '';
  };
  let revision = 0;
  const updateSummary = async () => {
    const current = ++revision, catalog = await catalogRead;
    if (current !== revision) return;
    const holder = form.querySelector('[data-picker-summary]');
    const selection = new URLSearchParams(new FormData(form));
    const release = catalog && selectRelease(catalog, selection);
    const artifact = selectedArtifact(release, selection);
    holder.replaceChildren();
    if (!catalog) { holder.textContent = 'Catalogue unavailable. Try again or open web Explorer.'; return; }
    if (!os.value || !form.elements.arch.value || !format.value) { holder.textContent = 'Choose the operating system, architecture and package for your computer.'; return; }
    const title = document.createElement('strong'); title.textContent = artifact ? `${FORMATS[artifact.packageFormat]} · ${release.version}` : 'No build available'; holder.append(title);
    if (artifact?.fileName) { const name = document.createElement('p'); name.className = 'meta'; name.textContent = `${artifact.fileName} · ${(artifact.bytes / 1000000).toFixed(1)} MB`; holder.append(name); }
    const availability = document.createElement('p'); availability.className = 'meta'; availability.textContent = availabilityText(release, artifact); holder.append(availability);
  };
  form.addEventListener('change', () => { updateFormats(); updateSummary(); }); updateFormats(); updateSummary();
}
async function copy(value, button) {
  const holder = button.parentElement.querySelector('[data-copy-fallback]');
  holder.setAttribute('role', 'status');
  try { await navigator.clipboard.writeText(value); holder.textContent = button.hasAttribute('data-copy-page') ? 'Download page link copied.' : 'Full SHA-256 checksum copied.'; }
  catch {
    const label = document.createElement('label'); label.textContent = 'Clipboard unavailable. Select and copy:';
    const input = document.createElement('input'); input.className = 'copy-fallback'; input.readOnly = true; input.value = value;
    label.append(input); holder.replaceChildren(label); input.focus(); input.select();
  }
}
document.querySelector('[data-copy-page]')?.addEventListener('click', event => copy(new URL('/download', location.origin).href, event.currentTarget));
document.querySelector('[data-copy-checksum]')?.addEventListener('click', event => copy(document.querySelector('[data-sha]').dataset.sha, event.currentTarget));

document.querySelectorAll('[data-download]').forEach(link => link.addEventListener('click', async event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.dataset.pending) return;
  if (document.body.dataset.page === 'download') {
    const selection = new URL(link.dataset.recovery, location.origin); selection.searchParams.delete('state');
    history.replaceState(null, '', selection);
    const card = link.closest('.package');
    if (card) document.querySelectorAll('.package').forEach(node => node.classList.toggle('selected', node === card));
  }
  link.dataset.pending = '1'; link.setAttribute('aria-busy', 'true'); status.textContent = 'Checking this exact package…';
  try {
    const response = await fetch(link.href, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(190000) });
    if (!response.ok) { location.assign(link.dataset.recovery); return; }
    // A native link preserves browser download behavior. No transfer-complete
    // or installation result is inferred from this intentional handoff.
    const native = document.createElement('a'); native.href = link.href; native.download = link.download;
    document.body.append(native); native.click(); native.remove();
    status.textContent = 'Download requested. Check your browser downloads.';
    // Keep this document alive: do not cancel the native request by navigating
    // immediately. The user deliberately opens the guide.
    const guide = document.createElement('a'); guide.href = link.dataset.guide; guide.textContent = ' Open installation guide →';
    status.append(guide); guide.focus();
  } catch {
    // An observed network error belongs in this document. Query parameters alone
    // are never evidence that the service failed.
    status.replaceChildren(document.createTextNode('Could not contact the download service. Your selection is unchanged. '));
    const retry = document.createElement('button'); retry.textContent = 'Try again'; retry.addEventListener('click', () => link.click()); status.append(retry);
  } finally { delete link.dataset.pending; link.removeAttribute('aria-busy'); }
}));

// Advisory detection runs only on an unselected landing page. Any explicit
// target, picker, release, recovery or guide takes precedence.
if (document.body.dataset.page === 'download' && !['os', 'platform', 'arch', 'format', 'artifact', 'choose', 'device', 'state'].some(key => params.has(key))) {
  let entropy = {};
  try {
    entropy = await Promise.race([navigator.userAgentData?.getHighEntropyValues(['architecture', 'bitness']),
      new Promise(resolve => setTimeout(() => resolve({}), 1500))]) || {};
  } catch { /* privacy-restricted browser */ }
  const detected = detectPlatform(navigator, entropy);
  const next = new URLSearchParams(params);
  if (detected.mobile) next.set('device', 'mobile');
  else {
    if (detected.os) next.set('os', detected.os);
    if (detected.architecture) next.set('arch', detected.architecture);
    next.set('hint', '1');
    if (!detected.os || !detected.architecture) next.set('choose', 'platform');
    else if (detected.os !== 'linux') next.set('format', detected.os === 'windows' ? 'nsis-exe' : 'dmg');
  }
  location.replace(`/download?${next}`);
}
