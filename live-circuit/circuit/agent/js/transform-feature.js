// @ts-check
// A project-owned working feature survives an interrupted Transform. The
// source pin, working file and scaffold live outside the imported file set.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { specificationOf } from './syntax.js';
import { compileTransformFeature } from './build.js';

const root = 'scenarios/transform-features/';
/** @param {any} D */
const featureExtension = D => D.languages[specificationOf(D.languages)].extensions[0];
/** @param {any} D @param {any} binding */
const scope = (D,{ decisions, ...binding }) => ({project:D.project.id,source:D.project.revisions[0].id,
  commit:D.project.from.commit, binding:sha256(canonical(binding))});
/** @param {any} pin */
const folder = pin => root + sha256(canonical(pin)).slice(7) + '/';
/** @param {any} D @param {any} binding */
export const featureIndex = (D,binding) => folder(scope(D,binding)) + 'index.json';
/** @param {string} text */
const lineFile = text => text.endsWith('\n') ? text : text + '\n';
/** @param {string} text */
const slug = text => text.toLowerCase().replace(/[^a-z0-9.]+/g,'-').replace(/^-|-$/g,'').slice(0,80);
const identifier = /^[a-z][a-z0-9.-]{0,119}$/;

/** @param {string} file @param {string} text */
const edit = (file,text) => ({file,write:text.replace(/\n$/,'').split('\n')});
/** @param {any} D @param {any} binding @param {boolean} [compile] */
export function readTransformFeatures(D,binding,compile = true) {
  const pin = scope(D,binding), dir = folder(pin), files = D.snapshot.files;
  const index = files[dir+'index.json'];
  if (!index) return null;
  const doc = JSON.parse(index);
  if (canonical(doc.scope) !== canonical(pin) || !Array.isArray(doc.features) || !doc.features.length)
    throw Error('Transform feature revision changed');
  const project = /** @type {Record<string,any>} */ ({});
  const P = D.surface.workspace.paths;
  const issues = /** @type {string[]} */ ([]);
  for (const ref of doc.features) {
    const {name,digest} = ref;
    if (typeof name !== 'string' || !identifier.test(name) || typeof ref.source?.path !== 'string')
      throw Error('Invalid Transform feature source');
    const featurePath = P.features + '/' + name + featureExtension(D), circuitPath = P.circuits + '/' + name + P.sej;
    const text = files[dir+featurePath];
    if (typeof text !== 'string' || sha256(text) !== digest || project[featurePath] ||
        sha256(ref.source.addedLF ? text.slice(0,-1) : text) !== ref.source.digest)
      throw Error('Changed feature · ' + featurePath);
    const link = {featurePath,circuitPath,revision:digest.slice(7,19),issue:'',scaffold:true};
    project[featurePath] = {kind:'feature',text,language:specificationOf(D.languages),canonical:link};
    if (!compile) continue;
    try {
      const value = compileTransformFeature(D,text);
      if (value.id !== name) throw Error('Capability identity changed');
      project[circuitPath] = {kind:'circuit',value,feature:featurePath,canonical:link};
      project[featurePath].forCircuit = circuitPath;
    } catch (error) {
      link.issue = /** @type {Error} */ (error).message;
      issues.push(featurePath + ' · ' + link.issue);
    }
  }
  return {files:project,issues,doc};
}

/** Save once, then display the server readback before invoking Build. The
 * circuit is a pure projection of that revision, also on a fresh page.
 * @param {any} D @param {any} binding @param {any[]} sources @param {any} io */
export async function prepareTransformFeatures(D,binding,sources,io) {
  const pin = scope(D,binding), dir = folder(pin), extension = featureExtension(D);
  const refs = sources.map(({path,text,digest}) => {
    if (typeof path !== 'string' || !path.endsWith(extension) || typeof text !== 'string' ||
        sha256(text) !== digest) throw Error('Missing or changed feature · ' + path);
    return {path,digest,addedLF:!text.endsWith('\n')};
  });
  let saved = readTransformFeatures(D,binding,false);
  if (!saved) {
    if (!sources.length) throw Error('Canonical Gherkin required for this revision');
    const edits = /** @type {any[]} */ ([]), names = new Set();
    const features = sources.map(({path,text},i) => {
      const name = text.match(/^\s*@capability:([^\s]+)/m)?.[1] ?? slug(path.split('/').at(-1).slice(0,-extension.length));
      if (!identifier.test(name) || names.has(name)) throw Error('Ambiguous feature · ' + path);
      names.add(name);
      const feature = lineFile(text);
      edits.push(edit(dir+D.surface.workspace.paths.features+'/'+name+extension,feature));
      return {source:refs[i],name,digest:sha256(feature)};
    });
    const index = JSON.stringify({scope:pin,features},null,2)+'\n';
    edits.push(edit(dir+'index.json',index));
    await io.keep(edits);
    if (D.snapshot.files[dir+'index.json'] !== index) throw Error('Transform feature readback failed');
    saved = readTransformFeatures(D,binding,false);
  }
  if (!saved || sources.length && canonical(saved.doc.features.map((/** @type {any} */ r) => r.source)) !== canonical(refs))
    throw Error('Transform feature source changed');
  await io.open(saved);
  const built = readTransformFeatures(D,binding);
  if (!built) throw Error('Missing Transform feature');
  await io.open(built);
  if (built.issues.length) throw Error(built.issues.join(' · '));
  return built;
}
