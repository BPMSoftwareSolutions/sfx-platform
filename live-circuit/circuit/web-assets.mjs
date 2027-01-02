// Browser files shared by the web image and the legacy same-origin observer.
import consoleRegistry from './console/registry.json' with { type: 'json' };
import experienceRegistry from './experience/registry.json' with { type: 'json' };
import workbenchRegistry from './workbench/registry.json' with { type: 'json' };
import apiCatalogueRegistry from './api-catalogue/registry.json' with { type: 'json' };
import apiCatalogueArt from './api-catalogue/data/art.json' with { type: 'json' };
import sejRegistry from './sej/registry.json' with { type: 'json' };
import sejArt from './sej/data/art.json' with { type: 'json' };
import foundryRegistry from './estate-foundry/registry.json' with { type: 'json' };
import verificationRegistry from './verification/registry.json' with { type: 'json' };
import agentRegistry from './agent/registry.json' with { type: 'json' };
import runAnalysisRegistry from './run-analysis/registry.json' with { type: 'json' };
import kernelRegistry from './kernel/registry.json' with { type: 'json' };
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { contractOf, wholeOf } from './kernel/js/contract.js';
import shellRegistry from './shell/registry.json' with { type: 'json' };
import navigation from './shell/data/navigation.json' with { type: 'json' };
const consoleType = { json: 'application/json; charset=utf-8', png: 'image/png' };
// The console's own files, exactly as its registry lists them.
const consoleFiles = ['registry.json', ...consoleRegistry.documents.map(d => d.file), ...consoleRegistry.contracts, ...Object.values(consoleRegistry.emblems)];
// The capability experience's own files, exactly as its registry lists them.
const experienceFiles = ['registry.json', ...experienceRegistry.documents.map(d => d.file), ...experienceRegistry.contracts];
// Maintenance's own files (the circuit maintenance workbench), exactly as its registry lists them, and the modules its page reaches.
const workbenchFiles = ['registry.json', ...workbenchRegistry.documents.map(d => d.file), ...workbenchRegistry.contracts];
const workbenchModules = ['registry','scene','page','fixtures','data','app','camera','morph','draw','layout','lens','lights','estate','ontology','mcp','experience','panels','model','reads','runs','circuit-of','run-of','run-circuits','live-command','mcp-of','review-of','models-of','evidence-of','submission','repairs','engine','graph-of','sweep-of','declaration','components','needs','providers','raw','sejed','source','strip','trial','agentview','blueprint'];
// The API catalogue's own files, exactly as its registry lists them (a contract it names in another folder is that folder's, served there),
// and the modules of its own its page reaches (the rest are Maintenance's).
const apiCatalogueFiles = ['registry.json', ...[...apiCatalogueRegistry.documents, ...apiCatalogueRegistry.later].map(d => d.file), ...apiCatalogueRegistry.contracts.filter(f => !f.startsWith('../'))];
const apiCatalogueModules = ['scene','start','page','data','app','canvas','lens','model','catalogue-of','host-of','run-circuit-of','sha256','areas','engineering','engineering-of','engineering-runs','declaration','publication','gcp','gcp-draw','art','bill','estimate-draw','consumer','reader-review','sej-view','declare','declare-draw','vault','dock','lifecycle','lifecycle-fold','lifecycle-draw','publishing','publishing-draw','publishing-of','readiness','readiness-draw','readiness-of'];
// The one SQL workspace (sql/), shared by the API catalogue's SQL view and Run analysis's SQL Studio.
const sqlModules = ['sql','sql-text','sql-grid','sql-draw','sql-studio','sql-agent'];
// Its own contract its modules import: the SQL agent's draft, which every reply is held to.
const sqlFiles = ['contracts/sql-draft.schema.json'];
// The one SEJ engine (sej/), that creates every circuit the API catalogue draws from SEJ: its own files, exactly as its registry lists them, and its modules.
const sejFiles = ['registry.json', ...sejRegistry.documents.map(d => d.file), ...sejRegistry.contracts];
const sejModules = ['wide-chip','explorer','workspace','windows','arranging','coverage','expression','data','declaration','model','draw','schema','operators','sej','from-sej','feature','feature-rules','sej-strip','repair','dock','splitter','kernels','published','declared','from-run','from-structure','choose','ask-model','fixture-author','fixture-watch','inspect','inspection','fixture-drafts','fixture-controls','fixture-store','fixture-records','fixture-circuits','fixture-trace','estate-grid','fixture-estate','fixture-agent','estate-fixtures','provider-evidence','answer-chunks','circuit-fixture','verify','verify-reader','verify-circuit','verify-scenario','experience','visual','paths','adapter','fit','glyph-guard'];
// Its pictures: each runtime kernel's language mark, the file data/art.json names.
const sejArtFiles = Object.values(sejArt.pictures).map(p => p.file);
// Its pictures, each the file data/art.json names (a logo's tile, an emblem or a crafted tile).
const apiCatalogueArtFiles = Object.values(apiCatalogueArt.pictures).map(p => p.file);
const artType = { png: 'image/png', svg: 'image/svg+xml' };
// The coding agent's own files, exactly as its registry lists them, and its own modules (it reaches the shell's, the stream reader and Maintenance's morph and runs).
// A contract of the shared engine's its registry names (../sej/contracts/) is the engine's, served at the engine's address.
const agentFiles = ['registry.json', ...agentRegistry.documents.map(d => d.file), ...agentRegistry.contracts.filter(f => !f.startsWith('../'))];
const agentModules = ['data','app','syntax','source-syntax','profiles','program','parts','repo','group','reuse','inspection','links','operators','repairs','frontend','frontend-loop','frontend-reading','ties','board','converted','convert-module','infer-meaning','qualification','remaining','kept','boardcam','review','inspect','decompose','relations','meaning','map','ide','project','page-project','page-frame','page-runs','project-start','project-list','project-draft','project-versions','contract-uses','project-release','feature-cases','app-frame','live-cases','project-place','project-file-presses','github-project','estate-project','run-project','run-experience','application-source','application','report-page','request-debug','transform-debug','transform-checkpoint','transform-feature','scenarios','resolution','resolution-view','build','page-provider','project-verbs','language','prove','native','native-walk','native-draw','native-project','served','project-experience','resolution-camera','resolution-trials','conversion-candidate','step-decisions','project-files','editor','scenario-evidence','invocation-join','contract-holding','project-builds','native-search'];
const sejParts = ['address','admit-capability-run','arrange-projects','arrange-workspace','build-native-project','build-projects','compare-native-results','export-walkthrough-video','find-capability','find-project','generate-capability-binding','guide-walkthrough','held-document','hold-project-list','hold-project-versions','hold-recording','keep-run-as-case','open-project-in-language','open-saved-project','opening','page','place-code-steps','prepare-capability-declaration','prepare-conversion-candidate','prove-cases-live','read-answer','read-native-rule','relate-project-files','release-project','resolve-language-service','review-contract','run-page','start-project','try-draft','view-project-file','walk-a-page','walk-one-step','walk-page','work-in-project'].map(name => 'agent/js/' + name + '.sej.json');
// Run analysis's own files, exactly as its registry lists them, and its own modules (it reaches the shell's, the one SQL workspace and Maintenance's morph and reads).
const runAnalysisFiles = ['registry.json', ...runAnalysisRegistry.documents.map(d => d.file), ...runAnalysisRegistry.contracts];
const runAnalysisModules = ['page','data','app','runs','time','when','ui','views/frame','views/absence','views/explorer','views/tree','views/inspector','inspect','views/run','dock','views/compare','views/analyze','views/newrun','claims','views/claim','investigation','views/package','views/session','views/object','views/sql','views/sqlagent'];
// The frontend kernel's own files, exactly as its registry lists them, and its modules (it reaches the one SEJ engine's evaluator and the
// coding agent's declared operators).
const kernelFiles = ['registry.json', ...kernelRegistry.documents.map(d => d.file), ...kernelRegistry.contracts];
// Only fixed platform modules can be loaded cross-origin by the sandboxed preview.
export const previewScripts = new Set([
  'kernel/js/build-page', 'kernel/js/hosts',
  'kernel/js/project-page', 'kernel/js/page-policy', 'kernel/js/controller', 'kernel/js/kernel', 'kernel/js/operators',
  'agent/js/operators', 'sej/js/sej', 'sej/js/declaration', 'sej/js/schema', 'sej/js/model',
].map(file => '/circuit/' + file + '.js'));
const previewDeclaration = '/circuit/kernel/data/kernel.json';
previewScripts.add(previewDeclaration);
// Chromium checks JSON module imports against connect-src. Only a Build page
// needs the host declaration. Use the configured origin and fixed asset path,
// never a URL from the project, request headers or query string.
export function previewDocument(html, origin, prefix, build) {
  const page = html.replace('./js/project-page.js', prefix + '/circuit/kernel/js/project-page.js');
  if (!build) return page;
  const declaration = new URL(prefix + previewDeclaration, origin).href;
  return page.replace("default-src 'none';", "default-src 'none'; connect-src " + declaration + ";");
}
const kernelModules = ['open-sej','kernel','hosts','browser','capture','operators','parity','live','boot','stand-in','loads','contract','controller','project-page','build-page','page-policy','run-scenario-circuit','debug-session'];
// The one shell's own files, exactly as its registry lists them.
const shellFiles = ['registry.json', ...shellRegistry.documents.map(d => d.file), ...shellRegistry.contracts];
// The navigation's other places, each at its address (and each section's), on the one place page (place.html).
const placeAddresses = navigation.places.filter(p => !['explorer', 'maintenance', 'api-catalogue', 'agent', 'estate-foundry', 'run-analysis'].includes(p.id))
  .flatMap(p => p.sections ? p.sections.map(s => p.address.replace('{section}', s.id)) : [p.address]);
export const CIRCUIT_FILES = new Map([
  // The one shell both apps draw (shell.js), its engine and its own data.
  ['/circuit/shell.css', ['shell.css', 'text/css; charset=utf-8']],
  ...['shell.js','shell-data.js'].map(name => ['/circuit/' + name, [name, 'text/javascript; charset=utf-8']]),
  ...shellFiles.map(file => ['/circuit/shell/' + file, ['shell/' + file, 'application/json; charset=utf-8']]),
  // Its interface decisions, each the Gherkin feature written before it was built, read as text.
  ...(shellRegistry.features ?? []).map(file => ['/circuit/shell/' + file, ['shell/' + file, 'text/plain; charset=utf-8']]),
  ...placeAddresses.map(address => [address, ['place.html', 'text/html; charset=utf-8']]),
  ['/circuit/place.js', ['place.js', 'text/javascript; charset=utf-8']],
  // The places' bodies under the place page's head (Projects, Providers, Build, Services), the same in both apps.
  ...['places','contracts','drafts','service-map','project-model','projects'].map(name => ['/circuit/places/' + name + '.mjs', ['places/' + name + '.mjs', 'text/javascript; charset=utf-8']]),
  ...['places','projects'].map(name => ['/circuit/places/' + name + '.css', ['places/' + name + '.css', 'text/css; charset=utf-8']]),
  ['/circuit/assets/pdfcraft.js', ['assets/pdfcraft.js','text/javascript']],
  ['/circuit/assets/pdfcraft-licenses.txt', ['assets/pdfcraft-licenses.txt','text/plain']],
  ['/circuit/assets/pdfcraft_bg.wasm', ['assets/pdfcraft_bg.wasm','application/wasm']],
  ...consoleFiles.map(file => ['/circuit/console/' + file, ['console/' + file, consoleType[file.split('.').pop()]]]),
  ...['console-design.css','console-theme.css'].map(name=>['/circuit/'+name,[name,'text/css; charset=utf-8']]),
  ...['console-projection.js','console-data.js','contract-check.js','console-documents.js','console-layout.js','console-blocks.js','console-view.js','console-scene.js','console-camera.js','console-dock.js'].map(name=>['/circuit/'+name,[name,'text/javascript; charset=utf-8']]),
  ['/circuit/maintenance.css', ['maintenance.css','text/css; charset=utf-8']],
  ...['maintenance.js','live-watch.js','maintenance-model.mjs','workspace-url.mjs','estate-export.js'].map(name => ['/circuit/' + name, [name,'text/javascript; charset=utf-8']]),
  // The capability experience (/circuit/experience): its page, its engine and its own data.
  ['/circuit/experience', ['explorer.html', 'text/html; charset=utf-8']],
  ['/circuit/experience.css', ['experience.css', 'text/css; charset=utf-8']],
  ...['experience.js','experience-print.js','experience-pdf.js','experience-fill.js','experience-data.js','experience-derive.js','experience-align.js','experience-timeline.js','experience-stage.js','experience-document.js','experience-chart.js','experience-values.js','experience-export.js','experience-dock.js'].map(name => ['/circuit/' + name, [name, 'text/javascript; charset=utf-8']]),
  ...experienceFiles.map(file => ['/circuit/experience/' + file, ['experience/' + file, 'application/json; charset=utf-8']]),
  // Maintenance: one page at each of its views' addresses (In the estate, Ontology review, MCP catalogue), its engine and its own data.
  ...navigation.places.find(p => p.id === 'maintenance').views.items.map(v => [v.address, ['workbench.html', 'text/html; charset=utf-8']]),
  ['/circuit/workbench.css', ['workbench.css', 'text/css; charset=utf-8']],
  ...workbenchModules.map(name => ['/circuit/workbench/js/' + name + '.js', ['workbench/js/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...workbenchFiles.map(file => ['/circuit/workbench/' + file, ['workbench/' + file, 'application/json; charset=utf-8']]),
  // The API catalogue (/circuit/api-catalogue): its page, its engine and its own data, drawn by Maintenance's engine.
  ['/circuit/api-catalogue', ['api-catalogue.html', 'text/html; charset=utf-8']],
  ['/circuit/api-catalogue.css', ['api-catalogue.css', 'text/css; charset=utf-8']],
  ...apiCatalogueModules.map(name => ['/circuit/api-catalogue/js/' + name + '.js', ['api-catalogue/js/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...apiCatalogueFiles.map(file => ['/circuit/api-catalogue/' + file, ['api-catalogue/' + file, 'application/json; charset=utf-8']]),
  // Its feature specs, each the Gherkin the registry lists (data/features), read as text and parsed by the one SEJ engine.
  ...apiCatalogueRegistry.features.map(file => ['/circuit/api-catalogue/' + file, ['api-catalogue/' + file, 'text/plain; charset=utf-8']]),
  ...apiCatalogueArtFiles.map(file => ['/circuit/api-catalogue/' + file, ['api-catalogue/' + file, artType[file.split('.').pop()]]]),
  // The one SQL workspace, at one address for every page that opens it.
  ...sqlModules.map(name => ['/circuit/sql/' + name + '.js', ['sql/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...sqlFiles.map(file => ['/circuit/sql/' + file, ['sql/' + file, 'application/json; charset=utf-8']]),
  // The one SEJ engine, at one address for every page that creates a circuit from SEJ.
  ...sejModules.map(name => ['/circuit/sej/js/' + name + '.js', ['sej/js/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...sejFiles.map(file => ['/circuit/sej/' + file, ['sej/' + file, 'application/json; charset=utf-8']]),
  ...sejArtFiles.map(file => ['/circuit/sej/' + file, ['sej/' + file, artType[file.split('.').pop()]]]),
  ['/circuit/sej/sej.css', ['sej/sej.css', 'text/css; charset=utf-8']],
  // The coding agent (/circuit/agent): its page, its look and its own data.
  ['/circuit/agent/application.html', ['agent/application.html','text/html; charset=utf-8']],
  ['/circuit/agent', ['agent.html', 'text/html; charset=utf-8']],
  ['/circuit/agent.css', ['agent.css', 'text/css; charset=utf-8']],
  // Frontend kernel, a view of the coding agent's place: its look, under the view's surface.
  ['/circuit/agent/frontend.css', ['agent/frontend.css', 'text/css; charset=utf-8']],
  ...agentModules.map(name => ['/circuit/agent/js/' + name + '.js', ['agent/js/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...agentFiles.map(file => ['/circuit/agent/' + file, ['agent/' + file, 'application/json; charset=utf-8']]),
  // The parts of its page that stand as SEJ, each opened on the frontend kernel (kernel/js/open-sej.js).
  ...sejParts.map(file => ['/circuit/' + file, [file, 'application/json; charset=utf-8']]),
  // Each scene's canonical feature, the Gherkin its step captions are read from.
  ...agentRegistry.features.map(file => ['/circuit/agent/' + file, ['agent/' + file, 'text/plain; charset=utf-8']]),
  // Its interface decisions outside the scenes, each the Gherkin feature written before it was built.
  ...(agentRegistry.interface ?? []).map(file => ['/circuit/agent/' + file, ['agent/' + file, 'text/plain; charset=utf-8']]),
  // The contracts that bind those features and the page, and each schema they name that is the interface's own: served, loaded by no page.
  ...[...agentRegistry.interfaceBindings, ...Object.values(agentRegistry.interfaceContracts).filter(file => !file.startsWith('../') && !agentRegistry.contracts.includes(file))]
    .map(file => ['/circuit/agent/' + file, ['agent/' + file, 'application/json; charset=utf-8']]),
  ['/circuit/estate-foundry', ['estate-foundry.html', 'text/html; charset=utf-8']],
  ['/circuit/estate-foundry/foundry.css', ['estate-foundry/foundry.css', 'text/css; charset=utf-8']],
  ...['page', 'view', 'work', 'camera', 'sources'].map(name => ['/circuit/estate-foundry/js/' + name + '.js', ['estate-foundry/js/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...['registry.json', ...foundryRegistry.documents.map(d => d.file), ...foundryRegistry.contracts].map(file => ['/circuit/estate-foundry/' + file, ['estate-foundry/' + file, 'application/json; charset=utf-8']]),
  // Formal verification: Explorer's views Verify and Ledger, one page at each of their addresses, its look, its modules and its own data.
  ...navigation.places.find(p => p.id === 'explorer').views.items.filter(v => !['circuit', 'experience'].includes(v.id)).map(v => [v.address, ['verification.html', 'text/html; charset=utf-8']]),
  ['/circuit/verification/verification.css', ['verification/verification.css', 'text/css; charset=utf-8']],
  ...['page', 'view', 'camera', 'live', 'attempts'].map(name => ['/circuit/verification/js/' + name + '.js', ['verification/js/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...['registry.json', ...verificationRegistry.documents.map(d => d.file), ...verificationRegistry.contracts].map(file => ['/circuit/verification/' + file, ['verification/' + file, 'application/json; charset=utf-8']]),
  // Run analysis (/circuit/run-analysis): its page, its look and its own data.
  ['/circuit/run-analysis', ['run-analysis.html', 'text/html; charset=utf-8']],
  ['/circuit/run-analysis.css', ['run-analysis.css', 'text/css; charset=utf-8']],
  ...runAnalysisModules.map(name => ['/circuit/run-analysis/js/' + name + '.js', ['run-analysis/js/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...runAnalysisFiles.map(file => ['/circuit/run-analysis/' + file, ['run-analysis/' + file, 'application/json; charset=utf-8']]),
  // The frontend kernel (kernel/): node-page, its hosts and operators, its own data and the parity bench.
  ...kernelModules.map(name => ['/circuit/kernel/js/' + name + '.js', ['kernel/js/' + name + '.js', 'text/javascript; charset=utf-8']]),
  ...kernelFiles.map(file => ['/circuit/kernel/' + file, ['kernel/' + file, 'application/json; charset=utf-8']]),
  ['/circuit/kernel/parity.html', ['kernel/parity.html', 'text/html; charset=utf-8']],
  // Try it: a converted file live beside its sources, kept by the Frontend kernel view in a frame over a file page's live pane.
  ['/circuit/kernel/live.html', ['kernel/live.html', 'text/html; charset=utf-8']],
  ['/circuit/kernel/project.html', ['kernel/project.html', 'text/html; charset=utf-8']],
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
  ['/circuit/playback-clock.js', ['playback-clock.js', 'text/javascript; charset=utf-8']],
  ['/circuit/navigation.js', ['navigation.js', 'text/javascript; charset=utf-8']],
  ['/circuit/deck-trace.js', ['deck-trace.js', 'text/javascript; charset=utf-8']],
  ['/circuit/execution-cursor.js', ['execution-cursor.js', 'text/javascript; charset=utf-8']],
  ['/circuit/traversal.js', ['traversal.js', 'text/javascript; charset=utf-8']],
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
  ['/circuit/console-sources.js', ['console-sources.js', 'text/javascript; charset=utf-8']],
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
// Keep the original ESM address. Only registered modules can acquire a SEJ
// replacement. The generated module contains import wiring, never feature code.
const assetRoot = new URL(existsSync(new URL('./kernel/js/kernel.js', import.meta.url)) ? './' : '../../public/', import.meta.url);
const sha = value => 'sha256:' + createHash('sha256').update(value).digest('hex');
const codeDigest = (root, file) => sha(readFileSync(new URL(file, root), 'utf8').replace(/\r\n/g, '\n'));

export function moduleScript(url, bundle, seal, root = assetRoot) {
  const { file, written, boundary } = bundle;
  const names = ['script', 'library'].includes(written.original.kind) ? Object.keys(written.original.out) :
    [written.original.call, ...Object.keys(boundary.parts ?? {}), ...Object.keys(boundary.mount?.values ?? {})];
  if (new Set(names).size !== names.length || names.some(n => !/^[a-zA-Z_$][\w$]*$/.test(n)))
    throw Error('Invalid export: ' + file);
  const synchronous = written.original.kind === 'script' && !written.original.async;
  if (synchronous && (bundle.parity.kernel !== codeDigest(root, 'kernel/js/kernel.js') ||
      bundle.parity.hosts !== codeDigest(root, 'kernel/js/hosts.js'))) throw Error('Changed frontend kernel: ' + file);
  const setup = synchronous ? [
    "import { startDocument } from '/circuit/kernel/js/boot.js';",
    "import { standIn } from '/circuit/kernel/js/stand-in.js';",
    "import { createKernel } from '/circuit/kernel/js/kernel.js';",
    "import { hostsOf } from '/circuit/kernel/js/hosts.js';",
    "import spec from '/circuit/kernel/data/kernel.json' with { type: 'json' };",
    "import profiles from '/circuit/sej/data/kernels.json' with { type: 'json' };",
    "import bundle from " + JSON.stringify(url) + " with { type: 'json' };",
    "const api = startDocument(bundle, " + JSON.stringify(sha(JSON.stringify(bundle))) +
      ", spec, profiles, { standIn, createKernel, hostsOf });",
  ] : [
    "import { bootDocument } from '/circuit/kernel/js/boot.js';",
    `const api = await bootDocument(${JSON.stringify(url)}, ${JSON.stringify(seal)});`,
  ];
  const code = [
    ...setup,
    ...names.map((key, i) => `const e${i} = api[${JSON.stringify(key)}]; export { e${i} as ${key} };`),
  ].join('\n');
  return Buffer.from(code);
}

// The contract every SEJ document is held to, at the repository's root in a checkout and beside the packaged client in both apps.
const schemaText = readFileSync(new URL('../../.sej.schema.json', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const contract = contractOf(JSON.parse(schemaText));
// Holding every document takes most of a second, so each packager writes down what it held here, by digest: the schema's, and each document's
// seal. A packaged app doesn't hold the same document to the same schema again. One whose bytes or schema differ is held as in a checkout.
const heldFile = new URL('./sej-held.json', import.meta.url);
const heldBefore = existsSync(heldFile) ? JSON.parse(readFileSync(heldFile, 'utf8')) : null;
export const HELD = { schema: sha(schemaText), documents: {} };
const jsonType = 'application/json; charset=utf-8';

export function resolveModules(routes, root) {
  const digest = file => codeDigest(root, file);
  const dependencies = new Set(), documents = [];
  for (const [route, [file, type]] of [...routes]) {
    if (!file.endsWith('.js') || route !== '/circuit/' + file) continue;
    const name = file.slice(0, -3) + '.sej.json', copy = 'retirement/' + file;
    const exists = path => existsSync(new URL(path, root));
    if (!exists(name) && !exists(copy)) continue;
    if (exists(file) || !exists(name) || !exists(copy)) throw Error('Incomplete migration: ' + file);
    const bundle = JSON.parse(readFileSync(new URL(name, root), 'utf8'));
    const { written, parity, boundary, imports, manifest, proof, file: subject } = bundle;
    const approval = boundary.approval;
    if (subject !== file || !proof?.fingerprint || proof.original !== approval.original || proof.writing !== approval.writing ||
        proof.boundary !== approval.boundary || proof.revision !== written.revision.n || proof.sources !== written.sources.length ||
        !(proof.fixtures > 0) || !proof.passed?.length || JSON.stringify(proof.passed) !== JSON.stringify(boundary.checks) ||
        parity.copy.path !== copy || parity.copy.digest !== digest(copy) || approval.original !== parity.copy.digest ||
        approval.writing !== written.revision.digest || !manifest.sources.length || manifest.sources.some(p =>
          p.file !== file || p.retired !== copy || p.boundary !== approval.boundary)) throw Error('Invalid migration: ' + file);
    // The seal is given only to a document its schema holds, and the boot runs nothing else (kernel/js/boot.js bootDocument).
    const seal = digest(name), before = heldBefore?.schema === HELD.schema && heldBefore.documents[file] === seal;
    const refused = before ? [] : contract(bundle);
    if (refused.length) throw Error('Refused by .sej.schema.json: ' + file + '\n' + refused.slice(0, 6).join('\n'));
    HELD.documents[file] = seal;
    const url = '/circuit/' + name;
    routes.set(route, [name, type, moduleScript(url, bundle, seal, root)]);
    routes.set(url, [name, jsonType]);
    documents.push({ file, kind: written.original.kind, revision: written.revision.n });
    routes.set('/circuit/' + copy, [copy, type]);
    for (const dependency of imports) dependencies.add(dependency);
  }
  // The comparison copy resolves relative imports against other originals.
  for (const file of dependencies) {
    const alias = '/circuit/retirement/' + file;
    const asset = routes.get('/circuit/' + file);
    if (!asset) throw Error('Missing dependency: ' + file);
    // Keep a named import's own module-relative dependencies and JSON
    // registry URLs anchored in the active module's directory.
    if (!routes.has(alias)) routes.set(alias, [asset[0], asset[1],
      Buffer.from('export * from ' + JSON.stringify('/circuit/' + file) + ';')]);
  }
  // What the Frontend kernel view lists and opens: every document standing in this build (kernel/contracts/documents.schema.json), and the
  // schema each one names. Both are made here, so each stands behind a file the client already ships.
  const stand = (route, backing, text) => routes.set(route, [backing, jsonType, Buffer.from(text)]);
  stand('/circuit/kernel/documents.json', 'kernel/registry.json', JSON.stringify({ $schema: 'contracts/documents.schema.json', documents: documents.sort((a, b) => a.file < b.file ? -1 : 1) }));
  stand('/circuit/.sej.schema.json', 'sej/contracts/sej-source.schema.json', schemaText);
}
resolveModules(CIRCUIT_FILES, assetRoot);
/** A document that stands as SEJ, held to the same schema before it is served. */
function heldPart(file) {
  const doc = JSON.parse(readFileSync(new URL(file, assetRoot), 'utf8'));
  const js = file.replace('.sej.json', '.js'), seal = codeDigest(assetRoot, file), before = heldBefore?.schema === HELD.schema && heldBefore.documents[js] === seal;
  const refused = before ? [] : contract(doc);
  if (refused.length) throw Error('Refused by .sej.schema.json: ' + file + '\n' + refused.slice(0, 6).join('\n'));
  HELD.documents[js] = seal;
  return doc;
}
// Another part calls one at its module's own address. A page kept in parts is served with each of them, once they join.
for (const file of sejParts) {
  const doc = heldPart(file), js = file.replace('.sej.json', '.js');
  if (doc.parts) wholeOf(doc, doc.parts.map(heldPart));
  for (const part of doc.parts ?? []) CIRCUIT_FILES.set('/circuit/' + part, [part, jsonType]);
  CIRCUIT_FILES.set('/circuit/' + js, [file, 'text/javascript; charset=utf-8', Buffer.from([
    "import { openSej } from '/circuit/kernel/js/open-sej.js';", `const api = await openSej('${file}');`,
    ...Object.keys(doc.module.original.out).map(name => `export const ${name} = api.${name};`)].join('\n'))]);
}

// The download is built from the same registered, immutable browser assets
// that serve the application. No workspace URL, run, session or local path
// is a source. Include the data registries read through computed URLs.
function applicationLibrary() {
  const files = new Map();
  function include(route) {
    if (files.has(route)) return;
    const entry = CIRCUIT_FILES.get(route);
    if (!entry) throw Error('Unregistered application dependency · '+route);
    const [file,type,generated] = entry;
    if (!/\.(js|mjs|css|json|feature|html)$/.test(route)) throw Error('Invalid application dependency · '+route);
    let text = (generated ?? readFileSync(new URL(file,assetRoot))).toString('utf8').replace(/\r\n/g,'\n');
    // The packaged browser image already adds its session check to protected HTML.
    if (type.startsWith('text/html') && !text.includes('/circuit/session-guard.js'))
      text = text.replace('</head>','<script type="module" src="/circuit/session-guard.js"></script></head>');
    files.set(route,text);
    if (type.includes('javascript')) {
      for (const match of text.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"]((?:\.{1,2}\/|\/circuit\/)[^'"]+)['"]/g))
        include(new URL(match[1],'https://local.invalid'+route).pathname);
      // A converted module reads its document by registered URL at startup.
      if (file.endsWith('.sej.json')) include('/circuit/'+file);
    }
  }
  include('/circuit/agent/application.html');
  for (const match of files.get('/circuit/agent/application.html').matchAll(/(?:src|href)="(\/circuit\/[^"]+)"/g)) include(match[1]);
  for (const route of CIRCUIT_FILES.keys()) {
    if (/^\/circuit\/(?:agent|console|experience|kernel|sej|shell|workbench|verification)\/.+\.(?:json|feature)$/.test(route)) include(route);
  }
  return Buffer.from(JSON.stringify(Object.fromEntries(files)));
}
CIRCUIT_FILES.set('/circuit/agent/application-library.json',['agent/registry.json',jsonType,applicationLibrary()]);
// Serve the catalogue's static design inputs together. Only group files already
// shipped by both clients, resolving cross-registry references at their own URL.
// No workspace, operator or active catalogue data belongs in this asset.
function catalogueResources() {
  const files = new Map();
  for (const [area, registry] of [['api-catalogue', apiCatalogueRegistry], ['sej', sejRegistry], ['workbench', workbenchRegistry]]) {
    const base = new URL(area + '/', assetRoot);
    for (const file of ['registry.json', ...registry.contracts, ...registry.documents.map(d => d.file), ...(registry.features ?? [])]) {
      const path = new URL(file, base);
      const route = '/circuit/' + path.href.slice(assetRoot.href.length);
      if (files.has(route)) continue;
      const [source, type] = CIRCUIT_FILES.get(route) ?? [];
      if (!source || route !== '/circuit/' + source || !/^(application\/json|text\/plain);/.test(type))
        throw Error('Not a static catalogue resource: ' + file);
      const text = readFileSync(new URL(source, assetRoot), 'utf8');
      files.set(route, file.endsWith('.json') ? JSON.parse(text) : text);
    }
  }
  return Buffer.from(JSON.stringify(Object.fromEntries(files)));
}
CIRCUIT_FILES.set('/circuit/api-catalogue/resources.json', ['api-catalogue/registry.json', jsonType, catalogueResources()]);
// The screens and services Services maps (docs/desktop-ide-api-catalog.json), behind the module that reads them.
CIRCUIT_FILES.set('/circuit/places/catalog.json', ['places/service-map.mjs', jsonType, readFileSync(new URL('../../docs/desktop-ide-api-catalog.json', import.meta.url))]);
// Declared pages share one generic shell under /circuit/<slug>. Exact map
// entries always win; these slugs stay reserved so a declaration can never
// shadow login, the Explorer, a deck route or a client module.
export const reservedCircuitSlugs = new Set(['console', 'generated', 'login', 'home', 'explorer', 'experience', 'ontology', 'maintenance', 'mcp', 'workbench', 'workbench.html', 'workbench.css', 'api-catalogue', 'api-catalogue.html', 'api-catalogue.css', 'agent', 'agent.html', 'agent.css', 'estate-foundry', 'estate-foundry.html', 'verification', 'verification.html', 'ledger', 'run-analysis', 'run-analysis.html', 'run-analysis.css', 'sql', 'sej', 'kernel', 'retirement', 'estate', 'deck', 'decks', 'deck-slide',
  'projects', 'providers', 'build', 'services', 'workspace', 'shell', 'place.html', 'place.js', 'places',
  'assets', 'page.html', 'page.js', 'page-runtime.js', 'ui-components.js',
  'view', 'view.html', 'view-runtime.js', 'region-runtime.js', 'explorer-shell.js', 'footer.js']);
