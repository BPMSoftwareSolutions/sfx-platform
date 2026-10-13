// After uploading exact qualified packages to public HTTPS hosting, verify them
// anonymously and produce a reviewable candidate catalogue. Never uploads,
// signs, invents qualifications or edits the deployed catalogue in place.
// node ... <catalog.json> <release-id> <artifact-urls.json> <fresh-output.json>
import { readFile, writeFile } from 'node:fs/promises';
import { validateCatalog, downloadPath } from '../../live-circuit/circuit/download-catalog.mjs';
import { verifySource } from '../../live-circuit/circuit/download-delivery.mjs';
const [file, id, sourcesFile, output, extra] = process.argv.slice(2);
if (!file || !id || !sourcesFile || !output || extra) throw new Error('Expected catalog.json release-id artifact-urls.json fresh-output.json');
const catalog = validateCatalog(JSON.parse(await readFile(file, 'utf8')));
const release = catalog.releases.find(r => r.releaseId === id);
if (!release || release.publicationState === 'withdrawn') throw new Error('RELEASE_NOT_ELIGIBLE');
const sources = JSON.parse(await readFile(sourcesFile, 'utf8'));
if (!sources || !Object.keys(sources).length) throw new Error('PUBLIC_ARTIFACT_URLS_REQUIRED');
for (const [artifactId, sourceUrl] of Object.entries(sources)) {
  const artifact = release.artifacts.find(a => a.artifactId === artifactId);
  if (!artifact || !['unpublished', 'available', 'temporarilyUnavailable'].includes(artifact.availability)) throw new Error(`QUALIFIED_BINARY_REQUIRED: ${artifactId}`);
  artifact.sourceUrl = sourceUrl;
  artifact.publicationVerification = await verifySource(artifact);
  artifact.immutableDownloadUrl = downloadPath(artifact);
  artifact.availability = 'available';
  artifact.availabilityReason = 'Published package. Review signing and qualification before installing.';
  console.log(`Verified ${artifact.artifactId}: ${artifact.bytes} bytes, SHA-256 ${artifact.sha256}`);
}
release.publicationState = 'published';
release.publishedAt ||= new Date().toISOString();
validateCatalog(catalog);
await writeFile(output, JSON.stringify(catalog, null, 2) + '\n', { flag: 'wx' });
console.log(`Candidate catalogue written to ${output}; review and release through the normal staging pipeline.`);
