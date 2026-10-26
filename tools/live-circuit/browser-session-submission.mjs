// Observe a single UI submission without retaining credentials, headers, bodies,
// or URLs. A failed transport must not become a 145-second response timeout.
export async function submitBrowserSession(page, origin, {
  phase, submit = () => page.locator('#submit').click(),
  requestTimeout = 30000, responseTimeout = 145000, onProgress = () => {},
} = {}) {
  const started = Date.now();
  const evidence = { phase, requestSent: false, responseStatus: null, failure: null };
  let request, timer, resolve, reject;
  const pending = new Promise((yes, no) => { resolve = yes; reject = no; });
  const report = () => onProgress({ ...evidence, elapsedMilliseconds: Date.now() - started });
  const fail = (code, classification = 'unclassified') => {
    evidence.failure = code; report();
    reject(Object.assign(new Error(code), { classification, code, authentication: { ...evidence } }));
  };
  const matches = candidate => candidate.method() === 'POST' && candidate.url() === new URL('/api/circuit/v1/session', origin).href;
  const onRequest = candidate => {
    if (request || !matches(candidate)) return;
    request = candidate; evidence.requestSent = true; report();
    clearTimeout(timer);
    timer = setTimeout(() => fail('SIGN_IN_RESPONSE_TIMEOUT'), responseTimeout);
  };
  const onResponse = response => {
    if (response.request() !== request) return;
    evidence.responseStatus = response.status(); report();
    clearTimeout(timer); resolve(response);
  };
  const onFailed = candidate => {
    if (candidate !== request) return;
    const code = candidate.failure()?.errorText;
    // Chromium network codes are safe evidence; arbitrary failure text is not.
    evidence.networkError = /^net::ERR_[A-Z0-9_]+$/.test(code ?? '') ? code : 'NETWORK_FAILURE';
    fail('SIGN_IN_REQUEST_FAILED');
  };
  const onPageError = () => fail('SIGN_IN_PAGE_ERROR', 'product');
  const onClose = () => fail('SIGN_IN_PAGE_CLOSED');
  page.on('request', onRequest); page.on('response', onResponse);
  page.on('requestfailed', onFailed); page.on('pageerror', onPageError); page.on('close', onClose);
  timer = setTimeout(() => fail('SIGN_IN_REQUEST_NOT_SENT'), requestTimeout);
  report();
  try {
    // Observe rejection before starting the click: failed clicks cannot leave an
    // unhandled response waiter behind. The response belongs to this exact POST.
    const [, response] = await Promise.all([Promise.resolve().then(submit), pending]);
    return response;
  } finally {
    clearTimeout(timer);
    page.off('request', onRequest); page.off('response', onResponse);
    page.off('requestfailed', onFailed); page.off('pageerror', onPageError); page.off('close', onClose);
  }
}
