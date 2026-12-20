import test from 'node:test';
import assert from 'node:assert/strict';
import { drawingFiles, drawingPath, saveDrawing, checkedRows, readDrawing, askDrawing } from '../../../live-circuit/circuit/agent/js/drawings.js';
import { foldEdits } from '../../../live-circuit/circuit/agent/js/ide.js';

const rows = [
  ['Container', 'Container 2', '', 400, 180, '#deebfb', false],
  ['Container', 'Container 1', 'Container 2', 6, 13, '#deebfb', false],
  ['Circle', 'Circle 1', 'Container 1', 1.25, -12.5, 'red', true],
];
const name = 'My drawing_1', file = 'drawings/My.drawing_1.drawing.json';
const line = JSON.stringify({ version:1, rows }) + '\n';
test('a named project drawing round trips through a single edit independent of the draft', async () => {
  assert.equal(drawingPath(name), file);
  const original = { 'src/main.js':'// user text\n', 'project.json':'{}\n' };
  const edits = [];
  const read = async path => foldEdits(original, edits)[path];
  const write = async edit => { edits.push(edit); return {status:'KEPT'}; };
  const args = { name, rows, read, write, current:()=>true };
  const saved = await saveDrawing(args);
  assert.equal(saved,line);
  assert.deepEqual(edits,[{file,write:[line.trim()]}]);
  assert.deepEqual(foldEdits(original,edits), {...original,[file]:line});
  const copy = await saveDrawing({...args,name:'My copy'});
  const changed = structuredClone(rows);
  changed[2][4] = 30;
  await saveDrawing({...args,known:saved,rows:changed});
  const reopened = drawingFiles(foldEdits(original,edits));
  assert.deepEqual([...reopened.keys()],[name,'My copy']);
  assert.equal(reopened.get('My copy'),copy);
  assert.deepEqual(readDrawing(reopened.get(name)),changed);
});
test('drawing names cannot select a path or overwrite program files', () => {
  for (const bad of ['','../src/main.js','.','a/b',' test','x\n','a'.repeat(49),'x"','project.json','a.b']) {
    assert.throws(()=>drawingPath(bad), /invalidName/);
  }
  assert.equal(drawingFiles({'project.json':'','drawings/a/b.drawing.json':'','drawings/a.json':''}).size,0);
});
test('invalid geometry, order, selection, identity, colors and nesting are rejected before restore', () => {
  for (const [index, value] of [[0,'script'],[1,'Triangle 1'],[1,'Circle 2'],[2,'Container 3'],[3,Infinity],[4,NaN],
    [5,'url(example)'],[6,false],[6,1]]) {
    const bad = structuredClone(rows);
    bad[2][index] = value;
    assert.throws(()=>checkedRows(bad),/invalidData/);
  }
  assert.throws(()=>checkedRows(rows.slice().reverse()),/invalidData/);
  assert.throws(()=>checkedRows([...rows,rows[0]]),/invalidData/);
  const levels = Array.from({length:5},(_,i)=>['Container','Container '+(i+1),i?'Container '+i:'',0,0,'blue',i===0]);
  assert.deepEqual(checkedRows(levels.slice(0,4)),levels.slice(0,4));
  assert.throws(()=>checkedRows(levels),/invalidData/);
  assert.throws(()=>checkedRows(Array(65).fill(rows[0])),/invalidData/);
  for (const text of ['', '{}', 'null', '<svg/>', JSON.stringify({version:2,rows})]) assert.throws(()=>readDrawing(text),/invalidData/);
});
test('a stale preview, concurrent edit, refused save and mismatched readback never report success', async () => {
  const args = {name,rows,read:async()=>undefined,write:async()=>assert.fail('unexpected save'),current:()=>true};
  await assert.rejects(saveDrawing({...args,current:()=>false}),/stale/);
  await assert.rejects(saveDrawing({...args,read:async()=>line}),/changed/);
  await assert.rejects(saveDrawing({...args,write:async()=>({status:'REFUSED'})}),/failed/);
  await assert.rejects(saveDrawing({...args,write:async()=>({status:'KEPT'})}),/unverified/);
});
test('only a correlated response on the private channel can complete a request', async () => {
  const {port1,port2} = new MessageChannel();
  try {
    port1.start();
    port2.onmessage = ({data}) => {
      port2.postMessage({drawing:'wrong',result:false});
      port2.postMessage({drawing:data.id,result:data.action==='save'?rows:false});
    };
    assert.deepEqual(await askDrawing(port1,'save',undefined,1000),rows);
    await assert.rejects(askDrawing(port1,'open',rows,1000),/frameFailed/);
    port2.close();
    await assert.rejects(askDrawing(port1,'open',rows,10),/frameFailed/);
  } finally { port1.close(); port2.close(); }
});
