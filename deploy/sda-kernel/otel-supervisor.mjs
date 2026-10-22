// Telemetry failure must not terminate or delay the API. The collector receives
// only its backend configuration, never the host's SQL, vault or session keys.
import { spawn } from 'node:child_process';
export function startOtelCollector(connectionString, { launch = spawn, report = code => console.error(code) } = {}) {
  if (!connectionString) return () => {};
  let child, timer, stopped = false, retry = 1000, lastWarning = 0;
  function start() {
    child = launch('/opt/sfx/otel/otelcol-contrib', ['--config', '/opt/sfx/host/otel-collector.yaml'], {
      env: { PATH: process.env.PATH, HOME: process.env.HOME, APPLICATIONINSIGHTS_CONNECTION_STRING: connectionString },
      windowsHide: true, stdio: ['ignore', 'ignore', 'pipe']
    });
    child.stderr?.on('data', () => {
      if (Date.now() - lastWarning > 60000) { lastWarning = Date.now(); report('OTEL_COLLECTOR_WARNING'); }
    });
    let closed = false;
    const again = () => {
      if (closed || stopped) return; closed = true;
      report('OTEL_COLLECTOR_UNAVAILABLE');
      timer = setTimeout(start, retry); timer.unref(); retry = Math.min(retry * 2, 60000);
    };
    child.once('error', again); child.once('exit', again);
  }
  start();
  return () => { stopped = true; clearTimeout(timer); child?.kill('SIGTERM'); };
}
