// @ts-check
// Download is a projection of saved, assembled sources. Never traverse
// arbitrary workspace files, browser storage, authentication or evidence.
import { experience, boundComponents } from './run-experience.js';
import { projectHandler } from './run-project.js';
import { ESTATE_FILE, exact } from './estate-project.js';
import { sha256 } from '../../sej/js/declaration.js';

/** @param {string} path */
function safePath(path) {
  if (typeof path !== 'string' || !path.split('/').every(p=>/^[a-z0-9_.-]+$/i.test(p) && !/^\.+$/.test(p)))
    throw Error('Invalid source path.');
  return path;
}

/** @param {string} path */
export function projectPath(path) {
  if (!/^(?:project\.json|build-project\.json|scenarios\/estate\.json|(?:edits|features|bindings|circuits|fixtures|experience)\/.+)$/.test(path))
    throw Error('Unexpected project source · '+path);
  return 'project/'+safePath(path);
}

/** @param {string} id @param {Record<string,string>} files @param {any} project
 * @param {Record<string,string>} library */
export async function applicationSource(id,files,project,library) {
  const rule = experience.download;
  if (projectHandler(rule) !== 'application-source.js#applicationSource') throw Error('Unbound source download.');
  const manifest = JSON.parse(files['project.json']);
  if (manifest.project !== id || manifest.entry?.kind !== 'page' || !manifest.files?.length || !project?.origin)
    throw Error('Save and assemble the application before downloading its sources.');
  await boundComponents(project);
  const tree = new Map();
  for (const [path,text] of Object.entries(library)) {
    if (!path.startsWith('/circuit/') || typeof text !== 'string') throw Error('Invalid browser dependency.');
    tree.set(safePath(path.slice(1)),text);
  }
  const entry = library[experience.application.path];
  if (!entry?.includes('id="standalone-application"') || !tree.has('circuit/agent/js/application.js'))
    throw Error('Application entry unavailable.');
  tree.set('index.html',entry.replace('id="standalone-application"','id="standalone-application" data-source-tree'));
  const paths = new Set(['project.json',ESTATE_FILE,experience.file]);
  const binding = JSON.parse(files[experience.file]);
  for (const {file} of binding.source) paths.add(file);
  for (const component of binding.components) if (component.path) paths.add(component.path);
  for (const pin of project.pins) for (const key of ['feature','sej','fixtures']) if (pin[key]) {
    if (exact(files[pin[key]],pin[key+'Digest']) === null) throw Error('Changed circuit source · '+pin[key]);
    paths.add(pin[key]);
  }
  for (const file of manifest.files) {
    if (!files[file.path] || sha256(files[file.path]) !== file.digest) throw Error('Unassembled source · '+file.path);
    paths.add(file.path);
  }
  for (const path of ['build-project.json','edits/bind.json','edits/complete.json','edits/conditions.json','edits/fixtures.json','edits/repair.json'])
    if (Object.hasOwn(files,path)) paths.add(path);
  const rows = [];
  for (const path of [...paths].sort()) {
    const source = files[path];
    if (!source || (path.startsWith('experience/') && source !== project.files[path]?.text))
      throw Error('Missing or changed project source · '+path);
    tree.set(projectPath(path),source);
    rows.push({path,digest:sha256(source)});
  }
  tree.set(rule.index,JSON.stringify({project:id,files:rows},null,2)+'\n');
  tree.set('README.md',[
    '# Executive report application','',
    'Serve this directory as the site root of a static HTTPS server. Open /index.html. Serve JavaScript as text/javascript and JSON as application/json. Use a browser that supports JSON modules.',
    '',
    'Use an isolated development origin. Route /workspace/ and the published run and event endpoints through your authenticated SideFX gateway on that origin. Keep credentials at the gateway. Do not embed them in source. The application reads the retained evidence for run '+project.origin.runId+' under your own access. Fixtures requires this read and sends no live request. Live admits a fresh request only when you press Generate report.',
    '',
    'Start with project/features, project/circuits, project/fixtures and project/bindings. The source run and its child circuits are listed in project/scenarios/estate.json. The component declarations are in project/experience/components. Project code compiles and checks changes to these inputs. Reassemble and download after editing them to refresh the checked digests in project/files.json.',
    '',
    'For local UI development edit index.html, circuit/agent/js/application.js, circuit/agent/js/report-page.js, circuit/experience.js, circuit/experience-stage.js, circuit/experience-chart.js and circuit/experience.css. Reload to test your changes. The browser modules and their registries are included under circuit. The generation-time source copies under project/experience/source are retained for comparison.',
    '',
    'Check the rendered report against the source run before using Live. Enter the recorded ticker in Fixtures and review Validation findings. Unknown tickers must fail without sending a live request. Review the behavior and checks in circuit/agent/frontend/data/project-behavior.json.',
    ''
  ].join('\n'));
  return tree;
}

/** POSIX ustar with regular files only. Source names are ASCII and the
 * archive contains no absolute paths, traversal, links or executable bits.
 * @param {Map<string,string>} files */
export function sourceArchive(files) {
  const encoder = new TextEncoder(), parts = [];
  for (const [name,source] of files) {
    safePath(name);
    const bytes = encoder.encode(source), header = new Uint8Array(512);
    const split = name.length <= 100 ? -1 : name.lastIndexOf('/');
    const base = name.slice(split+1);
    if (base.length > 100 || split > 155) throw Error('Source path too long · '+name);
    const write = (/** @type {number} */ pos,/** @type {string} */ value)=>header.set(encoder.encode(value),pos);
    write(0,base);
    if (split > 0) write(345,name.slice(0,split));
    write(100,'0000644'); write(108,'0000000'); write(116,'0000000');
    write(124,bytes.length.toString(8).padStart(11,'0')); write(136,'00000000000');
    write(148,'        0'); write(257,'ustar'); write(263,'00');
    write(148,header.reduce((a,b)=>a+b,0).toString(8).padStart(6,'0')+'\0 ');
    parts.push(header,bytes,new Uint8Array((512-bytes.length%512)%512));
  }
  return new Blob([...parts,new Uint8Array(1024)],{type:'application/x-tar'});
}
