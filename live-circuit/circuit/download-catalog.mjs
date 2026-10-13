// Public, read-only desktop release contract. Shared by host, browser and gates.
export const OS = { windows: 'Windows', linux: 'Linux', macos: 'macOS' };
export const FORMATS = { 'nsis-exe': 'Windows installer (.exe)', deb: '.deb', appimage: 'AppImage', dmg: '.dmg' };
export const CHANNELS = { preview: 'Development preview', beta: 'Beta', stable: 'Stable' };
const tuples = { windows: ['nsis-exe'], linux: ['deb', 'appimage'], macos: ['dmg'] };
const states = ['planned', 'unpublished', 'available', 'temporarilyUnavailable', 'withdrawn'];
export function downloadPath(artifact) {
  return `/download/files/${artifact.sha256}/${encodeURIComponent(artifact.fileName)}`;
}
export function validateCatalog(catalog) {
  const fail = message => { throw new Error(`DESKTOP_CATALOG_INVALID: ${message}`); };
  if (catalog?.schema !== 'desktop-release-catalog.v1' || !Array.isArray(catalog.releases)) fail('schema');
  const ids = new Set(), versions = new Set(), artifacts = new Set(), deliveries = new Set();
  for (const r of catalog.releases) {
    if (!/^[a-z0-9][a-z0-9.-]+$/.test(r.releaseId ?? '') || ids.has(r.releaseId)) fail('release identity');
    ids.add(r.releaseId);
    if (!/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/.test(r.version ?? '') || versions.has(`${r.channel}/${r.version}`)) fail('version');
    versions.add(`${r.channel}/${r.version}`);
    if (!CHANNELS[r.channel] || !['unpublished', 'published', 'withdrawn'].includes(r.publicationState) || !Array.isArray(r.artifacts)) fail('release');
    if (r.publicationState === 'published' && !Number.isFinite(Date.parse(r.publishedAt))) fail('publication date');
    if (!Array.isArray(r.releaseNotes) || r.releaseNotes.some(x => typeof x !== 'string')) fail('notes');
    const combinations = new Set();
    for (const a of r.artifacts) {
      if (!/^[a-z0-9][a-z0-9.-]+$/.test(a.artifactId ?? '') || artifacts.has(a.artifactId)) fail('artifact identity');
      artifacts.add(a.artifactId);
      const tuple = `${a.os}/${a.architecture}/${a.packageFormat}`;
      if (!tuples[a.os]?.includes(a.packageFormat) || !['x64', 'arm64'].includes(a.architecture) || combinations.has(tuple)) fail('artifact tuple');
      combinations.add(tuple);
      if (!states.includes(a.availability) || typeof a.availabilityReason !== 'string') fail('availability');
      if (!['unsigned', 'ad-hoc', 'signed', 'unknown'].includes(a.signatureStatus) || !['not-applicable', 'notarized', 'not-notarized', 'unknown'].includes(a.notarizationStatus)) fail('signature');
      if (a.signatureStatus === 'ad-hoc' && (a.os !== 'macos' || a.notarizationStatus !== 'not-notarized')) fail('ad-hoc signing');
      for (const key of ['qualifiedEnvironments', 'systemRequirements']) if (!Array.isArray(a[key]) || a[key].some(x => typeof x !== 'string')) fail(key);
      if (a.availability === 'planned') {
        if ([a.fileName, a.bytes, a.sha256, a.immutableDownloadUrl, a.sourceUrl].some(v => v != null)) fail('planned binary identity');
        continue;
      }
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/.test(a.fileName ?? '') || !Number.isSafeInteger(a.bytes) || a.bytes <= 0 || !/^[a-f0-9]{64}$/.test(a.sha256 ?? '')) fail('binary identity');
      const extension = { 'nsis-exe': '.exe', deb: '.deb', appimage: '.AppImage', dmg: '.dmg' }[a.packageFormat];
      if (!a.fileName.endsWith(extension)) fail('package extension');
      if (a.immutableDownloadUrl != null && a.immutableDownloadUrl !== downloadPath(a)) fail('immutable URL');
      if (a.sourceUrl != null) {
        let u; try { u = new URL(a.sourceUrl); } catch { fail('source URL'); }
        if (u.protocol !== 'https:' || u.username || u.password || u.hash) fail('public HTTPS source required');
      }
      if (a.availability === 'available') {
        if (r.publicationState !== 'published' || !a.sourceUrl || a.immutableDownloadUrl !== downloadPath(a) || !a.qualifiedEnvironments.length || !a.systemRequirements.length || !Number.isFinite(Date.parse(r.qualificationDate))) fail('publication evidence');
        const proof = a.publicationVerification;
        if (!proof || proof.sha256 !== a.sha256 || proof.bytes !== a.bytes || proof.url !== a.sourceUrl || !Number.isFinite(Date.parse(proof.checkedAt))) fail('delivery evidence');
        if (a.signatureStatus === 'unknown' || (a.os === 'macos' && a.notarizationStatus === 'unknown')) fail('signing evidence');
        if (r.channel === 'stable' && (a.signatureStatus !== 'signed' || (a.os === 'macos' && a.notarizationStatus !== 'notarized'))) fail('stable signing');
      }
      if (a.immutableDownloadUrl) {
        if (deliveries.has(a.immutableDownloadUrl)) fail('ambiguous delivery URL');
        deliveries.add(a.immutableDownloadUrl);
      }
    }
  }
  for (const [channel, id] of Object.entries(catalog.defaultReleases ?? {})) {
    if (!catalog.releases.some(r => r.releaseId === id && r.channel === channel)) fail('default release');
  }
  for (const [channel, platforms] of Object.entries(catalog.defaultPlatformReleases ?? {})) {
    for (const [os, id] of Object.entries(platforms)) {
      if (!OS[os] || !catalog.releases.some(r => r.releaseId === id && r.channel === channel && r.artifacts.some(a => a.os === os))) fail('default platform release');
    }
  }
  return catalog;
}
export function eligible(release, artifact) {
  return release?.publicationState === 'published' && artifact?.availability === 'available';
}
export function availabilityText(release, artifact) {
  if (!artifact) return 'No build is recorded for this selection. Choose another package or use web Explorer.';
  if (release.publicationState === 'withdrawn') return 'This release has been withdrawn. Select another release explicitly.';
  return artifact.availabilityReason || (eligible(release, artifact) ? 'Published and available.' : 'This download is not available.');
}
export function selectRelease(catalog, params) {
  const id = params.get('release');
  const version = params.get('version');
  const channel = params.get('channel');
  if (id) return catalog.releases.find(r => r.releaseId === id && (!channel || channel === r.channel) && (!version || version === r.version));
  if (version) return catalog.releases.find(r => r.version === version && (!channel || channel === r.channel));
  const os = params.get('os') || params.get('platform');
  const defaultId = catalog.defaultPlatformReleases?.[channel || 'preview']?.[os] || catalog.defaultReleases[channel || 'preview'];
  return catalog.releases.find(r => r.releaseId === defaultId);
}
export function selectedArtifact(release, params) {
  const os = params.get('os') || params.get('platform'), arch = params.get('arch'), format = params.get('format');
  if (params.has('artifact')) return release?.artifacts.find(a => a.artifactId === params.get('artifact') && (!os || a.os === os) && (!arch || a.architecture === arch) && (!format || a.packageFormat === format));
  const matches = release?.artifacts.filter(a => a.os === os && a.architecture === arch && (!format || a.packageFormat === format)) || [];
  return matches.length === 1 ? matches[0] : undefined;
}
export function detectPlatform({ userAgent = '', platform = '', maxTouchPoints = 0, userAgentData }, entropy = {}) {
  const hint = `${userAgentData?.platform || platform} ${userAgent}`;
  // iPad desktop mode says Mac; Android says Linux. Mobile takes precedence.
  if (userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(hint) || (/Mac/i.test(hint) && maxTouchPoints > 1)) return { mobile: true, os: null, architecture: null };
  const os = /Windows|Win32/i.test(hint) ? 'windows' : /Mac/i.test(hint) ? 'macos' : /Linux/i.test(hint) ? 'linux' : null;
  let architecture = null;
  if (entropy.bitness === '64') {
    if (/^(arm|arm64)$/i.test(entropy.architecture || '')) architecture = 'arm64';
    if (/^(x86|x86_64|x64)$/i.test(entropy.architecture || '')) architecture = 'x64';
  }
  // Legacy Intel Mac and Windows UA tokens may be compatibility masks.
  // Without high-entropy hints, require an explicit architecture choice.
  return { mobile: false, os, architecture };
}
