// Exercise the capability console in sandboxed Electron over retained evidence
// only: one retained scenario read and its retained observer capture. The test
// also checks a simulated API envelope around that capture. Other reads answer unavailable,
// so the console's explicit unavailability is exercised alongside the five
// looks, the run's route and lights, replay controls, a restored component level and Runs.
// What it expects comes from the console's engine and data over the same retained read.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {_electron as electron} from 'playwright';
import {desktopRoot} from '../src/paths.mjs';
import {scenarioConsole} from '../../live-circuit/circuit/console-scene.js';
import {components} from '../../live-circuit/circuit/console-layout.js';
import {runsDocument,workDocument} from '../../live-circuit/circuit/console-documents.js';
import {V,C} from '../../live-circuit/circuit/console-data.js';
import {observeCircuit} from '../../live-circuit/circuit/console-observe.mjs';

const retained=new URL('../../docs/replay-timing-fidelity/',import.meta.url);
const deck=JSON.parse(await readFile(new URL('scene.json',retained)));
const capture=await readFile(new URL('capture.sse',retained));
const {capabilityId,namespaceId}=deck;
// The console's own reading of the retained read: each component it draws, and which one each published node is.
const scene=scenarioConsole(deck),levelOf=id=>[...scene.scenes].find(([,node])=>node===id)?.[0];
const levels=components(scene.cap,runsDocument(scene.cap.id,[]),workDocument(scene.cap.id,[],C.words['change-note']));
// A word of the console's data (views.json words, else console.json words) as the page says it: each {value} filled where given, any text where not.
const said=(word,values={})=>new RegExp('^'+(V.words[word] ?? C.words[word]).replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace(/\{(\w+)\}/g,(_,k)=>k in values ? String(values[k]) : '.+?')+'$');
// The catalogue lists only the retained read's own identity. The execution read
// describes this environment: no admission, and an observer stream that carries
// the retained capture.
const data=new Map([
  ['/workspace/circuits/'+capabilityId+'/scenario',deck],
  ['/workspace/circuits',{capabilities:[{capabilityId,namespaceId}]}],
  ['/workspace/execution',{configured:false,globalObserver:true}]
]);

const profile=await mkdtemp(join(tmpdir(),'sfx-maintenance-'));
const env={...process.env,SFX_DESKTOP_USER_DATA:profile,SFX_SESSION_HOME:join(profile,'empty'),
  SFX_API_CONFIG:join(profile,'empty.json')};
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_DISABLE_SANDBOX;
delete env.SFX_API_ENDPOINT;
const app=await electron.launch({args:[desktopRoot],env,chromiumSandbox:true,timeout:60000});
try {
  const page=await app.firstWindow(),errors=[],writes=[];
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/workspace/**',route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()!=='GET') writes.push(req.method()+' '+url.pathname);
    const body=data.get(url.pathname);
    return route.fulfill({status:body?200:404,json:body ?? {error:'NOT_RETAINED'}});
  });
  await page.route('**/events',route=>route.fulfill({status:200,contentType:'text/event-stream',body:capture}));
  await page.waitForURL(url=>url.protocol==='http:',{waitUntil:'load'});
  const url=new URL('/circuit/explorer',page.url());
  url.search=new URLSearchParams({capability:capabilityId,namespace:namespaceId}).toString();
  await page.goto(url.href);
  // Retained evidence draws the run's route and lights as soon as the console mounts: the run clock
  // places the dot, and each light shows its class at that moment. The console redraws the circuit as
  // reads arrive, so each look at it finds the circuit and reads it in one task of the page.
  const circuit=page.locator('#cm-map svg.cm-circuit');
  const seen=async()=>{ await page.locator('#cm-map svg.cm-circuit[data-placed]').waitFor({state:'attached'});
    return page.evaluate(`(${observeCircuit})(document.querySelector('#cm-map svg.cm-circuit'))`); };
  const routed=(o,label)=>{
    assert(o.paused && o.dot && o.route?.startsWith('M') && o.lights.length>0,label+' draws the run\'s route with the dot placed on it');
    assert.equal(o.apart,0,label+': every animation stands at the run clock\'s moment, a nested chip\'s too');
    assert(o.cut.route && o.cut.dot && o.cut.of>0 && o.cut.parts===o.cut.of,label+': the route and the dot are cut from every part\'s box');
  };
  routed(await seen(),'The console');
  // The details read was not retained: the console says so instead of inventing it.
  await page.locator('#status .error').filter({hasText:'Details:'}).waitFor();
  // Both ways to start a run are on screen as soon as the console opens.
  assert(await page.getByRole('button',{name:'Run this capability',exact:true}).isVisible(),'Run this capability is in the run strip');
  assert(await page.getByRole('textbox',{name:'Objective',exact:true}).isVisible(),'The objective composer is in the run strip');
  // The retained run returned its capability's success variant: that outcome and the scenario's event end lit done.
  const boundary=deck.observationMap.boundaries.find(b=>b.scenarioId===deck.scenarioId);
  const success=scene.cap.then.variants.find(v=>v.classification==='success').id;
  const returned=levelOf(boundary.variants.find(v=>v.variantId===success).nodeId),event=levelOf(boundary.eventNodeId);
  // Check nested drawings and individual strokes as well as their groups.
  // Hover popups are intentionally hidden until opened.
  const fullBrightness=async label=>{
    await circuit.waitFor({state:'attached'});
    const faded=await page.evaluate(()=>{ const svg=document.querySelector('#cm-map svg.cm-circuit'); return [svg,...svg.querySelectorAll('*')].filter(n=>{
        if(n.closest('defs,.cm-pop-g')) return false;
        const s=getComputedStyle(n);
        return [s.opacity,s.strokeOpacity,s.fillOpacity].some(v=>Number(v)<1);
      }).slice(0,5).map(n=>{ const s=getComputedStyle(n); return `opacity ${s.opacity}, stroke ${s.strokeOpacity}, fill ${s.fillOpacity}: `+n.outerHTML.slice(0,140); }); });
    assert.deepEqual(faded,[],label);
  };
  for(const [name,look] of [['Capability node','node'],['SideFX node language','language'],
    ['In the estate','estate'],['Circuit in rows','blueprint'],['Scenario circuit blueprint','wide']]) {
    await page.getByRole('link',{name,exact:true}).click();
    await page.locator('#cm-map .cm-circuit').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('look'),look);
    await fullBrightness(look);
    const o=await seen();
    routed(o,look);
    assert(o.lights.some(l=>l.component===returned && l.state==='done' && l.stroked),look+' lights the outcome the run returned');
    assert(o.lights.some(l=>l.component===event && l.state==='done'),look+' lights the event the run observed');
  }
  // The run strip replays the retained run in place and returns to live receipts.
  // Its slider sits beside the controls and spans the same replay clock.
  const slider=page.locator('.cm-run-play #replay-seek');
  assert.equal(await slider.count(),1,'The replay slider is in the run strip');
  await page.locator('#replay').click();
  await page.waitForFunction(()=>document.querySelector('#mode').textContent.startsWith('Replay'));
  assert.equal(await slider.isDisabled(),false,'The slider seeks a replay');
  const clock=await page.locator('#mode').textContent();
  assert.equal(Number(await slider.getAttribute('max'))/1000,Number(/\/ ([\d.]+) s/.exec(clock)[1]),'The slider spans the replay clock');
  await page.locator('#pause').click();
  await page.locator('#pause[aria-pressed=true]').waitFor();
  await page.waitForFunction(()=>/paused/.test(document.querySelector('#mode').textContent));
  await page.locator('#step').click();
  // Seek into the run: the dot stands on the step under way, lit current and highlighted.
  const seekTo=ms=>slider.evaluate((s,value)=>{s.value=String(value);s.dispatchEvent(new Event('input',{bubbles:true}));},ms);
  await seekTo(Math.round(Number(await slider.getAttribute('max'))/2));
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('#cm-map .cm-lights .cm-lt')).some(l=>l.className.animVal.includes('cm-lt-current')));
  const under=(await seen()).lights.filter(l=>l.state==='current');
  assert(under.length>0 && under.every(l=>l.stroked && l.glow),'The step under way is highlighted');
  assert(under.some(l=>/^(operation|provider)-/.test(l.component)),'The dot stands on a step\'s operation or its provider');
  await slider.press('End');
  await page.waitForFunction(()=>document.querySelector('#mode').textContent.includes('finished'));
  assert.match(await page.locator('#mode').textContent(), /partial timing/);
  await slider.press('Home');
  await page.waitForFunction(()=>document.querySelector('#mode').textContent.includes('0.000 /'));
  assert.match(await page.locator('#cursor').textContent(), /Startup/);
  await page.locator('#live').click();
  await page.waitForFunction(()=>document.querySelector('#mode').textContent==='Live receipts');
  // A component opens one level beneath the circuit and survives a reload: the
  // operation level the engine draws from the scenario read, its port among its facts.
  const operation=page.locator('#cm-map a.cm-hit[href*="at=operation&n=1"]').first();
  await operation.locator('.cm-hit-shape').first().click();
  await page.locator('#cm-lens [data-panel=component-evidence]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('at'),'operation');
  const opened=levels['operation-1'];
  await page.locator('#cm-lens').getByText(opened.title,{exact:true}).first().waitFor();
  await page.locator('#cm-lens').getByText(opened.facts.find(f=>f.glyph==='plug').value,{exact:true}).first().waitFor();
  await page.reload();
  await page.locator('#cm-lens [data-panel=component-evidence]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('at'),'operation');
  await fullBrightness('Inspecting an operation preserves the entire drawing');
  assert(await page.locator('#cm-map .cm-hit.cm-at .cm-hit-shape').first().evaluate(n=>{
    const s=getComputedStyle(n);
    return s.stroke!=='none' && s.strokeDasharray!=='none' && s.filter!=='none';
  }),'Selection has a distinct dashed outline and glow');
  // The Runs level carries the run's lines, report, timing and history.
  const runs=new URL(page.url());runs.searchParams.set('at','observe');runs.searchParams.set('n','1');
  await page.goto(runs.href);
  for(const panel of ['run-lines','run-report','timing','runs-history']) await page.locator(`#cm-lens [data-panel=${panel}]`).waitFor();
  assert.equal(await page.locator('#cm-lens input[type=range]').count(),0,'No second replay slider below the circuit');
  assert.match(await page.locator('#run').innerText(),/Run ended|Run in progress/);
  await fullBrightness('Runs');
  // Run this capability opens its input contract with the form focused.
  await page.getByRole('button',{name:'Run this capability',exact:true}).click();
  await page.locator('#cm-lens [data-panel=observe]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('at'),'given');
  assert(await page.evaluate(()=>!!document.activeElement?.closest('#cm-lens [data-panel=observe]')),'The input form has focus');
  // The catalogue filter matches words in any order; the composer stays in the strip.
  await page.locator('#cm-bar a[href*="catalogue"]').first().click();
  // The catalogue page says how many the read lists, and says unread what it does not carry.
  await page.locator('#cm-lens .cm-vital').filter({hasText:C.words.declared}).locator('.cm-vital-value strong').getByText('1',{exact:true}).waitFor();
  assert(await page.locator('#cm-lens .cm-vital-note').filter({hasText:C.unread.unpublished.label}).count()>0,'The catalogue says what its read does not carry');
  const filter=page.locator('[data-search=filter]');
  await filter.fill('objective request');
  await page.locator('#cm-lens').getByText(capabilityId,{exact:true}).waitFor();
  await filter.fill('no such capability words');
  await page.locator('#cm-lens').getByText(said('catalogue-count',{n:0,of:1})).waitFor();
  assert.equal(await page.locator('#cm-lens #objective-form').count(),0,'The catalogue does not repeat the composer');
  // The estate home: no capability is selected or preselected. It draws the
  // newest run the live channel carried, whatever its capability, and lists
  // every run beneath it: the capture's runs from the live channel, and a page
  // of retained runs in the API host's list shape (transport fixture only).
  data.set('/workspace/retained-runs',{contractId:'retained-run-list.v1',status:'READ',before:'2026-10-06T04:50:00.0000000Z',
    runs:[{runId:'retained-fixture',capabilityId,namespaceId,admittedAt:'2026-10-06T04:55:00.0000000Z',
      completedAt:'2026-10-06T04:55:20.0000000Z',state:'completed',exitCode:0,captureStatus:'complete'}]});
  const listReads=[];
  page.on('request',r=>{ const u=new URL(r.url()); if(u.pathname==='/workspace/retained-runs') listReads.push(Object.fromEntries(u.searchParams)); });
  await page.goto(new URL('/circuit/explorer',page.url()).href);
  await page.locator('#cm-lens [data-panel=runs-history]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('capability'),null,'Explorer preselects no capability');
  await page.locator('#status').getByText('Estate home',{exact:false}).waitFor();
  await page.locator('#cm-map').getByText(said('estate-head-one')).waitFor();
  await circuit.waitFor({state:'attached'});
  await page.locator('#runs-storage').getByText('Retained: your newest 1 run.',{exact:false}).waitFor();
  const kept=page.locator('#runs-list .run-row[data-run-source=retained]');
  assert.deepEqual([await kept.count(),await kept.locator('strong').innerText(),await kept.locator('.run-action').innerText()],[1,capabilityId,'Replay']);
  assert.deepEqual(listReads[0],{limit:'50'},'The estate home lists retained runs of every capability');
  await page.getByRole('button',{name:'Show earlier runs',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#runs-storage').textContent.includes('Retained:'));
  assert.deepEqual(listReads.at(-1),{limit:'50',before:'2026-10-06T04:50:00.0000000Z'});
  data.delete('/workspace/retained-runs');
  const liveRows=page.locator('#runs-list .run-row[data-run-source=live]');
  await page.waitForFunction(()=>document.querySelectorAll('#runs-list .run-row[data-run-source=live]').length===3);
  assert.deepEqual(await liveRows.locator('strong').allInnerTexts(),
    ['request-capability-from-objective-v3','authenticate-ide-user','authenticate-ide-user'],'Every run, newest first, named by the capability it executed');
  assert.equal(await page.getByRole('button',{name:'Run this capability',exact:true}).isDisabled(),true);
  await fullBrightness('Estate home');
  // Replay opens the run on the capability it executed, in the estate look,
  // from the records this page holds.
  await liveRows.first().click();
  await page.waitForURL(u=>new URL(u).searchParams.get('capability')===capabilityId);
  assert.equal(new URL(page.url()).searchParams.get('look'),'estate');
  await page.waitForFunction(()=>document.querySelector('#mode').textContent.startsWith('Replay'));
  await page.locator('#live').click();
  // Transport fixture only. Keep every recorded operation timestamp. Supply
  // fractional lifecycle boundaries to exercise the API path and final tick.
  const records=capture.toString().split(/\r?\n/).filter(l=>l.startsWith('data: ')).map(l=>JSON.parse(l.slice(6)));
  const trace=records.slice(records.findLastIndex(r=>r.kind==='run-start'));
  const runId='timing-fixture',base='/workspace/runs/'+runId;
  // Synthetic parent/child linkage for the redraw regression. The original
  // capture predates root IDs. Only the local transport fixture gets these.
  const child=JSON.parse(await readFile(new URL('../ui-landing-acceptance/scene.json',retained)));
  let releaseChild;
  const waiting=new Promise(resolve=>{releaseChild=resolve;});
  await page.route('**/workspace/circuits/'+child.capabilityId+'/scenario*',async route=>{
    await waiting;
    await route.fulfill({json:child});
  });
  for(const {payload:p} of trace) if(p?.testimonyType || p?.graphId) p.rootExecutionId='fixture-parent';
  const graph=trace.find(r=>r.payload?.graphId).payload;
  const call=graph.cells.find(c=>deck.observationMap.bindings.some(b=>b.semanticAddress===c.semanticAddress &&
    b.altitude===c.altitude && deck.nodes.some(n=>n.id===b.nodeId && n.kind==='operation')));
  const observedAt='2026-10-06T04:57:20.000Z';
  trace.splice(-1,0,{kind:'observation',receivedAt:observedAt,payload:{
    observationType:'nested-capability-invocation.v1',parentRootExecutionId:'fixture-parent',
    rootExecutionId:'fixture-child',invokingCellId:call.cellId,invokingCellExecutionId:'fixture-call',
    capabilityId:child.capabilityId,scenarioId:child.scenarioId,namespaceId:child.namespaceId,observedAt}});
  const stream=trace.map(({kind,payload,receivedAt},i)=>{
    const event=kind==='run-start'?'run.started':kind==='run-end'?'run.exited':'observation';
    const row={kind:event,payload,at:payload?.at ?? receivedAt,runId,cursor:i+1,eventId:'urn:sfx-api:run-event:'+runId+':'+(i+1)};
    return 'event: '+event+'\ndata: '+JSON.stringify(row)+'\n\n';
  }).join('')+'event: end\ndata: '+JSON.stringify({runId})+'\n\n';
  const state={runId,state:'completed',startedAt:trace[0].payload.at,endedAt:trace.at(-1).payload.at,
    admittedAt:'2026-10-06T04:57:11.1234567Z',completedAt:'2026-10-06T04:57:32.2605103Z'};
  data.set(base,state); data.set(base+'/output',{});
  await page.route('**'+base+'/events/stream?*',route=>route.fulfill({contentType:'text/event-stream',body:stream}));
  runs.searchParams.set('run',runId); runs.searchParams.set('look','estate');
  await page.goto(runs.href);
  await page.locator('#invocation-timeline').getByText(/Admission to completion/).waitFor();
  assert.equal(await slider.getAttribute('max'),'21137');
  const nested=page.locator('#cm-map').getByText(said('estate-head',{x:2,c:2}));
  await page.locator('#replay').click();
  await page.locator('#cursor').filter({hasText:'before playback'}).waitFor();
  assert.equal(await slider.inputValue(),'0');
  releaseChild();
  await nested.waitFor({timeout:18000});
  await fullBrightness('Nested circuits during replay');
  routed(await seen(),'Nested circuits during replay');
  await slider.press('End');
  await page.waitForFunction(()=>document.querySelector('#mode').textContent.includes('finished'));
  assert.equal(await page.locator('#cursor').textContent(),'Run complete');
  await slider.press('Home');
  await page.waitForFunction(()=>document.querySelector('#cursor').textContent.includes('before observer start'));
  assert.equal(await page.locator('#invocation-playhead').evaluate(n=>n.style.left),'0%');
  await page.locator('#cm-map').getByText(said('estate-head-none')).waitFor();
  assert.equal(await nested.count(),0);
  // Seek into the run, without changing view or waiting for another read.
  await seekTo(12000);
  await nested.waitFor();
  await seekTo(7000);
  await page.locator('#cm-map').getByText(said('estate-head-one')).waitFor();
  await slider.press('Home');
  await page.locator('#cm-map').getByText(said('estate-head-none')).waitFor();
  await slider.press('End');
  await nested.waitFor();
  // An older API publishes admission only in the retained envelope. The
  // observer end remains the last known instant, even for a completed run.
  const {admittedAt,startedAt,endedAt}=state;
  const legacy={runId,state:state.state,startedAt,endedAt};
  data.set(base,legacy);
  data.set('/workspace/retained-runs/'+runId,{status:'READ',runId,capabilityId,namespaceId,admittedAt,run:legacy});
  await page.reload();
  await page.locator('#run-report').getByText(/^Stored completion time unavailable/).waitFor();
  assert.equal(await slider.getAttribute('max'),'18392');
  await slider.press('End');
  await page.waitForFunction(()=>document.querySelector('#cursor').textContent.includes('stored completion unavailable'));
  // A run ID alone, entered in the estate home, opens on the capability its
  // retained record names and replays from admission.
  await page.goto(new URL('/circuit/explorer',page.url()).href);
  await page.locator('#recorded-run-id').fill(runId);
  await page.getByRole('button',{name:'Open run',exact:true}).click();
  await page.waitForURL(u=>new URL(u).searchParams.get('capability')===capabilityId && new URL(u).searchParams.get('run')===runId);
  await page.waitForFunction(()=>document.querySelector('#mode').textContent.startsWith('Replay'));
  assert.equal(new URL(page.url()).searchParams.get('look'),'estate');
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
  console.log('PASS Electron capability console · five looks over retained reads only, each run\'s route and lights placed by the run clock, explicit details unavailability, full and partial run clocks, delayed nested reads, child redraw after rewind, operation level restored, Runs level, run strip start controls, catalogue filter, estate home with no capability, live and retained runs of every capability, earlier retained runs by page, replay on the run\'s own capability, a run opened by its ID alone, zero workspace writes');
} finally {
  // End this isolated test process even on macOS where closing hides the window.
  const child=app.process();
  if(child.exitCode===null && !child.signalCode) {
    const exited=new Promise(resolve=>child.once('exit',resolve));
    await app.evaluate(({app})=>{setImmediate(()=>app.exit(0));});
    await exited;
  }
  await rm(profile,{recursive:true,force:true});
}
