// Public editorial page. Only the public download catalogue is requested.
import { selectRelease, eligible } from './download-catalog.mjs';
const summary = document.querySelector('[data-download-summary]');
try {
  const response = await fetch('/api/desktop/releases', { credentials: 'omit', redirect: 'error' });
  if (response.ok) {
    const catalog = await response.json();
    const names = [['windows','Windows'],['macos','macOS'],['linux','Linux']].filter(([platform]) => {
      const release = selectRelease(catalog, new URLSearchParams({ platform }));
      return release?.artifacts.some(artifact => artifact.os === platform && eligible(release, artifact));
    }).map(([,label]) => label);
    if (names.length) summary.textContent = names.join(' · ') + ' — check packages and requirements.';
  }
} catch { /* The download page provides availability and recovery details. */ }
