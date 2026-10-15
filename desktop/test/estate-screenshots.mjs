// Capture actual application pixels and the assertion context beside them.
// No annotations are injected into the app and no screenshot pixels are edited.
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
export function estateScreenshots({ page, estate, output, basis }) {
  const screenshots = [];
  return { screenshots, async capture(name, expectation, anchor = '#screen') {
    await estate.locator(anchor).evaluate(node => node.scrollIntoView({ block: 'start' }));
    const filename = name + '.png';
    await page.screenshot({ path: path.join(output, filename) });
    screenshots.push({ filename, capturedAt: new Date().toISOString(), basis, expectation,
      selectedFilter: await estate.locator('.activity-filter').count() ? await estate.locator('.activity-filter button[aria-pressed=true]').textContent() : null,
      summary: await estate.locator('.activity-summary').count() ? await estate.locator('.activity-summary').textContent() : null,
      renderedCapabilityNodes: await estate.locator('.cap-card').count(),
      renderedExecutionTracks: await estate.locator('.time-track').count(),
      status: await estate.locator('#connection').textContent() });
    await writeFile(path.join(output, 'screenshots.json'), JSON.stringify(screenshots, null, 2) + '\n');
  } };
}
