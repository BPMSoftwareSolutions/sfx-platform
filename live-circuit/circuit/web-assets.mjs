// Browser files shared by the web image and the legacy same-origin observer.
import consoleRegistry from './console/registry.json' with { type: 'json' };
import experienceRegistry from './experience/registry.json' with { type: 'json' };
import ontologyRegistry from './ontology/registry.json' with { type: 'json' };
import shellRegistry from './shell/registry.json' with { type: 'json' };
import navigation from './shell/data/navigation.json' with { type: 'json' };
const consoleType = { json: 'application/json; charset=utf-8', png: 'image/png' };
// The console's own files, exactly as its registry lists them.
const consoleFiles = ['registry.json', ...consoleRegistry.documents.map(d => d.file), ...consoleRegistry.contracts, ...Object.values(consoleRegistry.emblems)];
// The capability experience's own files, exactly as its registry lists them.
const experienceFiles = ['registry.json', ...experienceRegistry.documents.map(d => d.file), ...experienceRegistry.contracts];
// The ontology maintenance surface's own files, exactly as its registry lists them, and its screens, one address each.
const ontologyFiles = ['registry.json', ...ontologyRegistry.documents.map(d => d.file), ...ontologyRegistry.contracts];
const ontologyScreens = ontologyRegistry.documents.filter(d => d.as === 'page').map(d => d.file.replace(/^data\/pages\/|\.json$/g, ''));
// The one shell's own files, exactly as its registry lists them.
const shellFiles = ['registry.json', ...shellRegistry.documents.map(d => d.file), ...shellRegistry.contracts];
// The navigation's other places, each at its address (and each section's), on the one place page (place.html).
const placeAddresses = navigation.places.filter(p => !['explorer', 'ontology'].includes(p.id))
  .flatMap(p => p.sections ? p.sections.map(s => p.address.replace('{section}', s.id)) : [p.address]);
export const CIRCUIT_FILES = new Map([
  // The one shell both apps draw (shell.js), its engine and its own data.
  ['/circuit/shell.css', ['shell.css', 'text/css; charset=utf-8']],
  ...['shell.js','shell-data.js'].map(name => ['/circuit/' + name, [name, 'text/javascript; charset=utf-8']]),
  ...shellFiles.map(file => ['/circuit/shell/' + file, ['shell/' + file, 'application/json; charset=utf-8']]),
  ...placeAddresses.map(address => [address, ['place.html', 'text/html; charset=utf-8']]),
  ['/circuit/place.js', ['place.js', 'text/javascript; charset=utf-8']],
  ['/circuit/assets/pdfcraft.js', ['assets/pdfcraft.js','text/javascript']],
  ['/circuit/assets/pdfcraft-licenses.txt', ['assets/pdfcraft-licenses.txt','text/plain']],
  ['/circuit/assets/pdfcraft_bg.wasm', ['assets/pdfcraft_bg.wasm','application/wasm']],
  ...consoleFiles.map(file => ['/circuit/console/' + file, ['console/' + file, consoleType[file.split('.').pop()]]]),
  ...['console-design.css','console-theme.css'].map(name=>['/circuit/'+name,[name,'text/css; charset=utf-8']]),
  ...['console-data.js','contract-check.js','console-documents.js','console-layout.js','console-blocks.js','console-view.js','console-scene.js','console-camera.js'].map(name=>['/circuit/'+name,[name,'text/javascript; charset=utf-8']]),
  ['/circuit/maintenance.css', ['maintenance.css','text/css; charset=utf-8']],
  ...['maintenance.js','live-watch.js','maintenance-model.mjs','workspace-url.mjs','estate-export.js'].map(name => ['/circuit/' + name, [name,'text/javascript; charset=utf-8']]),
  // The capability experience (/circuit/experience): its page, its engine and its own data.
  ['/circuit/experience', ['explorer.html', 'text/html; charset=utf-8']],
  ['/circuit/experience.css', ['experience.css', 'text/css; charset=utf-8']],
  ...['experience.js','experience-print.js','experience-pdf.js','experience-fill.js','experience-data.js','experience-derive.js','experience-align.js','experience-timeline.js','experience-stage.js','experience-document.js','experience-chart.js','experience-values.js','experience-export.js'].map(name => ['/circuit/' + name, [name, 'text/javascript; charset=utf-8']]),
  ...experienceFiles.map(file => ['/circuit/experience/' + file, ['experience/' + file, 'application/json; charset=utf-8']]),
  // The ontology maintenance surface (/circuit/ontology/<screen>): its page at every screen, its engine and its own data.
  ...['', ...ontologyScreens.map(s => '/' + s)].map(s => ['/circuit/ontology' + s, ['ontology.html', 'text/html; charset=utf-8']]),
  ['/circuit/ontology.css', ['ontology.css', 'text/css; charset=utf-8']],
  ...['ontology.js','ontology-data.js','ontology-review.js','ontology-scope.js'].map(name => ['/circuit/' + name, [name, 'text/javascript; charset=utf-8']]),
  ...ontologyFiles.map(file => ['/circuit/ontology/' + file, ['ontology/' + file, 'application/json; charset=utf-8']]),
  ['/', ['home.html', 'text/html; charset=utf-8']],
  ['/index.html', ['home.html', 'text/html; charset=utf-8']],
  ['/get-started', ['get-started.html', 'text/html; charset=utf-8']],
  ['/operator', ['operator.html', 'text/html; charset=utf-8']],
  ['/operator/enrollment', ['enrollment.html', 'text/html; charset=utf-8']],
  ['/circuit/website.css', ['website.css', 'text/css; charset=utf-8']],
  ['/circuit/website.js', ['website.js', 'text/javascript; charset=utf-8']],
  ['/circuit/access-policy.mjs', ['access-policy.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/session-guard.js', ['session-guard.js', 'text/javascript; charset=utf-8']],
  ['/circuit/operator.js', ['operator.js', 'text/javascript; charset=utf-8']],
  ['/circuit/enrollment.js', ['enrollment.js', 'text/javascript; charset=utf-8']],
  ['/circuit/assets/sfx-logo-original.png', ['assets/sfx-logo-original.png', 'image/png']],
  ['/circuit/download.js', ['download.js', 'text/javascript; charset=utf-8']],
  ['/circuit/download-catalog.mjs', ['download-catalog.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/download.css', ['download.css', 'text/css; charset=utf-8']],
  ['/circuit/assets/desktop-projects.png', ['assets/desktop-projects.png', 'image/png']],
  ['/circuit/run-context.js', ['run-context.js', 'text/javascript; charset=utf-8']],
  ['/circuit/run-evidence.mjs', ['run-evidence.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/estate-runs.mjs', ['estate-runs.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/run-evidence.css', ['run-evidence.css', 'text/css; charset=utf-8']],
  ['/circuit/observe-panel.js', ['observe-panel.js', 'text/javascript; charset=utf-8']],
  ['/circuit/workspace-reads.js', ['workspace-reads.js', 'text/javascript; charset=utf-8']],
  ['/circuit/dom.js', ['dom.js', 'text/javascript; charset=utf-8']],
  ['/circuit/navigation.js', ['navigation.js', 'text/javascript; charset=utf-8']],
  ['/circuit/deck-trace.js', ['deck-trace.js', 'text/javascript; charset=utf-8']],
  ['/circuit/execution-cursor.js', ['execution-cursor.js', 'text/javascript; charset=utf-8']],
  ['/circuit/traversal.js', ['traversal.js', 'text/javascript; charset=utf-8']],
  ['/circuit/playback-clock.js', ['playback-clock.js', 'text/javascript; charset=utf-8']],
  ['/circuit/login', ['login.html', 'text/html; charset=utf-8']],
  ['/circuit/login.js', ['login.js', 'text/javascript; charset=utf-8']],
  ['/circuit/home', ['home.html', 'text/html; charset=utf-8']],
  ['/circuit/home.js', ['home.js', 'text/javascript; charset=utf-8']],
  ['/circuit/explorer', ['explorer.html', 'text/html; charset=utf-8']],
  ['/circuit/explorer.js', ['explorer.js', 'text/javascript; charset=utf-8']],
  ['/circuit/page.html', ['page.html', 'text/html; charset=utf-8']],
  ['/circuit/page.js', ['page.js', 'text/javascript; charset=utf-8']],
  ['/circuit/generated', ['generated-page.html', 'text/html; charset=utf-8']],
  ['/circuit/generated-page.js', ['generated-page.js', 'text/javascript; charset=utf-8']],
  ['/circuit/generated-page-session.mjs', ['generated-page-session.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/generated-page.css', ['generated-page.css', 'text/css; charset=utf-8']],
  ['/circuit/page-runtime.js', ['page-runtime.js', 'text/javascript; charset=utf-8']],
  ['/circuit/ui-components.js', ['ui-components.js', 'text/javascript; charset=utf-8']],
  // The declared-view host has no standalone page: views mount only in an
  // Explorer component level, through view-runtime.js. `view` stays reserved so a
  // declared page can never shadow that drill-down route space.
  ['/circuit/view-runtime.js', ['view-runtime.js', 'text/javascript; charset=utf-8']],
  // The declared-region host projects provider-owned region content in the
  // shell (the header and the shared footer); the providers themselves are
  // loaded server-side from SFX_UI_PROVIDER_DIR and never reach the browser.
  ['/circuit/region-runtime.js', ['region-runtime.js', 'text/javascript; charset=utf-8']],
  ['/circuit/explorer-shell.js', ['explorer-shell.js', 'text/javascript; charset=utf-8']],
  ['/circuit/footer.js', ['footer.js', 'text/javascript; charset=utf-8']],
  ['/circuit/circuit-runtime.js', ['circuit-runtime.js', 'text/javascript; charset=utf-8']],
  ['/circuit/nested-execution.js', ['nested-execution.js', 'text/javascript; charset=utf-8']],
  ['/circuit/explorer-model.mjs', ['explorer-model.mjs', 'text/javascript; charset=utf-8']],
  ['/circuit/objective-run.js', ['objective-run.js', 'text/javascript; charset=utf-8']],
  ['/circuit/run-surfaces.js', ['run-surfaces.js', 'text/javascript; charset=utf-8']],
  ['/circuit/site.js', ['site.js', 'text/javascript; charset=utf-8']],
  ['/circuit/site.css', ['site.css', 'text/css; charset=utf-8']],
  ['/circuit/assets/optical-architecture.webp', ['assets/optical-architecture.webp', 'image/webp']],
  ['/circuit/assets/optical-architecture-900.webp', ['assets/optical-architecture-900.webp', 'image/webp']],
  ['/circuit/assets/optical-flow.webp', ['assets/optical-flow.webp', 'image/webp']],
  ['/circuit/assets/optical-flow-900.webp', ['assets/optical-flow-900.webp', 'image/webp']],
  ['/circuit/assets/sfx-logo-wordmark.png', ['assets/sfx-logo-wordmark.png', 'image/png']],
  ['/circuit/assets/sfx-emblem.png', ['assets/sfx-emblem.png', 'image/png']],
]);
// Declared pages share one generic shell under /circuit/<slug>. Exact map
// entries always win; these slugs stay reserved so a declaration can never
// shadow login, the Explorer, a deck route or a client module.
export const reservedCircuitSlugs = new Set(['console', 'generated', 'login', 'home', 'explorer', 'experience', 'ontology', 'estate', 'deck', 'decks', 'deck-slide',
  'projects', 'providers', 'build', 'services', 'workspace', 'shell', 'place.html', 'place.js',
  'assets', 'page.html', 'page.js', 'page-runtime.js', 'ui-components.js',
  'view', 'view.html', 'view-runtime.js', 'region-runtime.js', 'explorer-shell.js', 'footer.js']);
