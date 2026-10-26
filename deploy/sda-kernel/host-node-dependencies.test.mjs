import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mergeHostNodeDependencies } from './host-node-dependencies.mjs';
test('identical SDA dependency bytes are reused; scoped and nested host dependencies are copied; conflicts never overwrite', () => {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'sfx-dependencies-')),from=path.join(root,'host'),to=path.join(root,'sda');
 const write=(base,name,content)=>{const p=path.join(base,name);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,content);};
 try {
  write(from,'semver/index.js','same');write(to,'semver/index.js','same');
  write(from,'@scope/package/node_modules/child/index.js','child');write(from,'validator/index.js','validator');
  mergeHostNodeDependencies(from,to);
  assert.equal(fs.readFileSync(path.join(to,'@scope/package/node_modules/child/index.js'),'utf8'),'child');
  assert.equal(fs.readFileSync(path.join(to,'validator/index.js'),'utf8'),'validator');
  write(from,'new-package/index.js','new');write(from,'semver/index.js','conflict');
  assert.throws(()=>mergeHostNodeDependencies(from,to),/HOST_DEPENDENCY_COLLISION/);
  assert.equal(fs.readFileSync(path.join(to,'semver/index.js'),'utf8'),'same');
  assert.equal(fs.existsSync(path.join(to,'new-package')),false);
 } finally {assert.equal(path.dirname(root),path.resolve(os.tmpdir()));fs.rmSync(root,{recursive:true,force:true});}
});
