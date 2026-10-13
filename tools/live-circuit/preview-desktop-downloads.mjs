// Run the actual dependency-free host on an isolated local port, with the
// checked-in (truthful) catalogue. No synthetic publication or credentials.
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
const observer = await startFixtureObserver();
console.log(`DOWNLOAD_PREVIEW ${observer.base}/download?os=windows&arch=x64`);
console.log('Other screens: /download?os=linux, /download?os=macos, /download?choose=platform, /releases/desktop/0.2.0, /download?device=mobile');
console.log('Windows/Linux packages are unpublished; Mac packages are planned. Ctrl+C stops this preview.');
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { observer.stop(); process.exit(0); });
await new Promise(() => {});
