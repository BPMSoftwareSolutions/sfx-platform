import {pathToFileURL} from 'node:url';
// node tools/live-circuit/console-parity.mjs /path/to/sfx-website/designs/capability-maintenance
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {projectConsole} from '../../live-circuit/circuit/console-projection.js';
export function examples(dir) {
  const read=file=>JSON.parse(fs.readFileSync(path.join(dir,'data',file),'utf8'));
  const folder=k=>Object.fromEntries(fs.readdirSync(path.join(dir,'data',k)).filter(f=>f.endsWith('.json')).map(f=>[f.slice(0,-5),read(k+'/'+f)]));
  return {capabilities:folder('capabilities'),estate:folder('estate'),runs:folder('runs'),work:folder('work'),catalogue:read('catalogue/catalogue.json')};
}
export function compare(dir) {
  const source=examples(dir);
  for(const id of Object.keys(source.capabilities)) {
    const expected=JSON.parse(fs.readFileSync(path.join(dir,'data/circuits',id+'.json'),'utf8'));
    const actual=JSON.parse(JSON.stringify(projectConsole(source,id)));
    for(const view of Object.keys(expected.views)) assert.deepEqual(actual.views[view],expected.views[view],id+' '+view);
    assert.deepEqual(actual.components,expected.components,id+' levels');
    console.log(id,Object.keys(actual.views).length,'views,',Object.keys(actual.components).length,'levels match');
  }
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) compare(process.argv[2]);
