// Browser observations live in the verifier process, so navigation cannot erase
// them. Only status/disposition/path are retained for session requests.
export function recordSessionChecks(page, evidence) {
  const records = [], pending = new Map(); let closed = false;
  const save = record => {
    if (closed) return;
    if (records.length < 200) records.push({ at: new Date().toISOString(), ...record });
    evidence.write('session-checks.json', records);
  };
  const matches = request => request.method() === 'GET' && new URL(request.url()).pathname === '/workspace/session';
  const request = value => { if (matches(value)) save({ kind: 'request', path: '/workspace/session' }); };
  const response = value => {
    if (!matches(value.request())) return;
    const record = { kind: 'response', status: value.status() }; save(record);
    const task = value.json().then(body => save({ ...record, authenticated: typeof body.authenticated === 'boolean' ? body.authenticated : null,
      disposition: /^[A-Z_]+$/.test(body.disposition ?? '') ? body.disposition : null }))
      .catch(() => save({ ...record, bodyUnavailable: true })).finally(() => pending.delete(task));
    pending.set(task, record);
  };
  const failed = value => { if (matches(value)) save({ kind: 'request-failed' }); };
  const navigated = frame => { if (frame === page.mainFrame()) save({ kind: 'navigation', path: new URL(frame.url()).pathname }); };
  page.on('request', request); page.on('response', response); page.on('requestfailed', failed); page.on('framenavigated', navigated);
  return {
    records,
    async close() {
      page.off('request', request); page.off('response', response); page.off('requestfailed', failed); page.off('framenavigated', navigated);
      let timer;
      try { await Promise.race([Promise.allSettled([...pending.keys()]), new Promise(resolve => { timer = setTimeout(resolve, 2000); })]); }
      finally { clearTimeout(timer); }
      for (const record of pending.values()) save({ ...record, bodyUnavailable: true });
      closed = true;
      evidence.write('session-checks.json', records);
    },
  };
}

export async function sampleBrowserFrames(page, evidence, { graph } = {}) {
  const frames = [], waiters = new Set(); let detached = false, overflow = false;
  await page.exposeBinding('__acceptanceSample', (_, frame) => {
    if (frame.detached) detached = true;
    else if (frames.length < 50000) frames.push(frame);
    else overflow = true;
    for (const notify of waiters) notify();
  });
  await page.evaluate(graph => {
    const runs = new Map(); let selected, source;
    if (graph) {
      source = new EventSource('/events');
      source.onmessage = event => {
        const record = JSON.parse(event.data);
        if (record.kind === 'run-start') runs.set(record.runId, { id: record.runId, open: true });
        const run = runs.get(record.runId); if (!run) return;
        if (record.kind === 'run-end') run.open = false;
        if (record.payload?.graphId === graph) { run.graph = graph; selected = run; }
      };
    }
    const sample = () => {
      const mode = document.querySelector('#mode'), map = document.querySelector('#cm-map'), status = document.querySelector('#observe-status');
      if (!mode || !map || !status) { source?.close(); void window.__acceptanceSample({ detached: true }); return; }
      const frame = { at: Date.now(), mode: mode.textContent, scenario: document.querySelector('#scenario')?.value ?? '', status: status.textContent,
        renderedRun: document.querySelector('#run')?.textContent ?? '',
        ...(graph ? { runId: selected?.id, open: selected?.open, graph: selected?.graph } : {}),
        current: [...map.querySelectorAll('.cm-live [data-current=true]')].map(n => ({ id: n.dataset.nodeId, kind: n.dataset.kind, phase: n.dataset.phase })),
        busy: [...map.querySelectorAll('.cm-live [data-busy=true]')].map(n => n.dataset.nodeId) };
      window.__acceptanceLastFrame = frame;
      void window.__acceptanceSample(frame);
      window.__acceptanceFrame = requestAnimationFrame(sample);
    };
    window.__stopAcceptanceFrames = () => { cancelAnimationFrame(window.__acceptanceFrame); source?.close(); };
    window.__acceptanceFrame = requestAnimationFrame(sample);
    if (source) return new Promise((resolve, reject) => { source.onopen = resolve; source.onerror = () => reject(new Error('BROWSER_DELIVERY_STREAM_FAILED')); });
  }, graph);
  const sampler = {
    frames,
    assertMounted() {
      const pathname = new URL(page.url()).pathname;
      if (page.isClosed() || detached || pathname !== '/circuit/explorer') throw Object.assign(new Error('ACCEPTANCE_VIEW_UNAVAILABLE: ' + pathname),
        { boundary: pathname === '/circuit/login' ? 'session' : 'ui' });
      if (overflow) throw Object.assign(new Error('BROWSER_SAMPLE_LIMIT'), { boundary: 'ui', classification: 'harness' });
    },
    async stop() {
      await page.evaluate(() => window.__stopAcceptanceFrames?.()).catch(() => {});
      evidence.write('frames.json', frames);
    },
    async waitFor(predicate, timeout = 90000) {
      await new Promise((resolve, reject) => {
        let timer;
        const finish = error => { clearTimeout(timer); waiters.delete(check); page.off('framenavigated', check); page.off('close', check); error ? reject(error) : resolve(); };
        const check = () => {
          try { sampler.assertMounted(); if (predicate(frames)) finish(); }
          catch (error) { finish(error); }
        };
        timer = setTimeout(() => finish(Object.assign(new Error('UI_EXECUTION_VISIBILITY_MISSING'), { boundary: 'ui' })), timeout);
        waiters.add(check); page.on('framenavigated', check); page.on('close', check); check();
      });
    },
  };
  return sampler;
}
