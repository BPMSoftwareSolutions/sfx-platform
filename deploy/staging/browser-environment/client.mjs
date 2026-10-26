// The tests still run on the host. Only Chromium runs in the prepared container.
// Use the Playwright protocol, preserving normal contexts, cookies and events.
import assert from 'node:assert/strict';
import { chromium as installedChromium } from './node_modules/playwright/index.mjs';

export const chromium = {
  async launch(options = {}) {
    assert(options.headless === true && !options.executablePath && !options.channel,
      'PREPARED_BROWSER_REQUIRES_PINNED_HEADLESS_SHELL');
    assert(Object.keys(options).every(key => ['headless', 'executablePath', 'channel'].includes(key)),
      'PREPARED_BROWSER_UNSUPPORTED_LAUNCH_OPTION');
    const endpoint = new URL(process.env.SFX_BROWSER_WS_ENDPOINT);
    assert(endpoint.protocol === 'ws:' && endpoint.hostname === '127.0.0.1' && !endpoint.username && !endpoint.password,
      'LOCAL_PREPARED_BROWSER_ENDPOINT_REQUIRED');
    return installedChromium.connect(endpoint.href, { timeout: 30000 });
  },
};
