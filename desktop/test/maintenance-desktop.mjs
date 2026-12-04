// Exercise the capability console in sandboxed Electron over retained evidence
// only: one retained scenario read and its retained observer capture. The test
// also checks a simulated API envelope around that capture. Other reads answer unavailable,
// so the console's explicit unavailability is exercised alongside the five
// looks, the run's route and lights, the run strip, a restored component level and Runs.
// What it expects comes from the console's engine, data and contracts over the same retained read: the
// run strip, the Runs level and the estate home are the console's pages, read by their data attributes.
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readdir,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {_electron as electron} from 'playwright';
import {desktopRoot} from '../src/paths.mjs';
import {scenarioConsole} from '../../live-circuit/circuit/console-scene.js';
import {components} from '../../live-circuit/circuit/console-layout.js';
import {runsDocument,workDocument} from '../../live-circuit/circuit/console-documents.js';
import {V,C} from '../../live-circuit/circuit/console-data.js';
import {observeCircuit} from '../../live-circuit/circuit/console-observe.mjs';
import {observeRecord,capturedTimestamp} from '../../live-circuit/circuit/deck-trace.js';
import {liveRow,mergeRuns} from '../../live-circuit/circuit/estate-runs.mjs';
import {verifyExport,FORMAT} from '../../live-circuit/circuit/estate-export.js';

const retained=new URL('../../docs/replay-timing-fidelity/',import.meta.url);
const deck=JSON.parse(await readFile(new URL('scene.json',retained)));
const capture=await readFile(new URL('capture.sse',retained));
const {capabilityId,namespaceId}=deck;
// The console's own reading of the retained read: each component it draws, and which one each published node is.
const scene=scenarioConsole(deck),levelOf=id=>[...scene.scenes].find(([,node])=>node===id)?.[0];
const levels=components(scene.cap,runsDocument(scene.cap.id,[]),workDocument(scene.cap.id,[],C.words['change-note']));
// A word of the console's data (views.json words, else console.json words) as the page says it: each {value} filled where given, any text where not.
const said=(word,values={})=>new RegExp('^'+(V.words[word] ?? C.words[word]).replace(/[.*+?^$()|[\]\\]/g,'\\$&').replace(/\{(\w+)\}/g,(_,k)=>k in values ? String(values[k]) : '.+?')+'$');
// The run surfaces' keyed words (console.json runs): every reason a control gives for not acting is one of them.
const W=C.runs,why=new Set(Object.values(W.why).map(w=>w.label));
// The capture's runs as the live channel carries them, newest first: the estate home lists each by its capability.
const records=capture.toString().split(/\r?\n/).filter(l=>l.startsWith('data: ')).map(l=>JSON.parse(l.slice(6)));
const carried=[];
for(const r of records) observeRecord(carried,r);
const liveCapabilities=mergeRuns(carried.map(liveRow),[]).map(r=>r.capabilityId ?? C.words['list-capability-unnamed']);
// The catalogue lists only the retained read's own identity. The execution read
// describes this environment: no admission, and an observer stream that carries
// the retained capture.
const data=new Map([
  ['/workspace/circuits/'+capabilityId+'/scenario',deck],
  ['/workspace/circuits',{capabilities:[{capabilityId,namespaceId}]}],
  ['/workspace/execution',{configured:false,globalObserver:true}]
]);

const profile=await mkdtemp(join(tmpdir(),'sfx-maintenance-'));
const saved=join(profile,'downloads');await mkdir(saved);
const env={...process.env,SFX_DESKTOP_USER_DATA:profile,SFX_DESKTOP_DOWNLOADS:saved,SFX_SESSION_HOME:join(profile,'empty'),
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
  // The shell holds the console in a sandboxed frame that may save what the console makes (its exports).
  const sandbox=(await page.locator('#explorer-frame').getAttribute('sandbox')).split(/\s+/);
  assert.deepEqual(sandbox.sort(),['allow-downloads','allow-forms','allow-same-origin','allow-scripts'],'The console\'s frame saves its exports, and gains nothing else');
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
  // The run strip (pages/run-strip.json), by the attributes its blocks carry.
  const strip='[data-slot="run-strip"] ';
  const act=name=>page.locator(strip+'[data-strip-act="'+name+'"]');
  const slider=page.locator(strip+'[data-strip-input=seek]');
  const mode=m=>page.locator(strip+'section[data-strip].cm-strip-'+m).waitFor();
  const at=()=>page.locator(strip+'output.cm-strip-at-word').textContent();
  const duration=async()=>Number(await page.locator('#cm-map').getAttribute('data-replay-duration'));
  const seekTo=async ms=>{ const d=await duration(); await slider.evaluate((s,v)=>{s.value=String(v);s.dispatchEvent(new Event('input',{bubbles:true}));},Math.round(ms/d*1000)); };
  // Every control that cannot act says why, in the console's words.
  const saysWhy=async (label,some=true)=>{
    const titles=await page.locator(strip+'[data-strip-act][disabled]').evaluateAll(b=>b.map(x=>x.title));
    assert((titles.length>0 || !some) && titles.every(t=>why.has(t)),label+': each control that cannot act says why ('+titles.join(' | ')+')');
  };
  await saysWhy('The console as it opens');
  // The details read was not retained: the console says so instead of inventing it.
  await page.locator('#status .error').filter({hasText:'Details:'}).waitFor();
  // Both ways to start a run are on screen as soon as the console opens.
  assert(await page.getByRole('button',{name:W.controls.run.label,exact:true}).isVisible(),'Run it is in the run strip');
  assert(await page.locator(strip).getByRole('textbox',{name:C.words['objective-label'],exact:true}).isVisible(),'The objective composer is in the run strip');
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
  // The run strip replays the retained run in place and returns to live. Its track is the run's clock, a mark
  // for each step, and the range over it seeks that clock.
  assert.equal(await slider.count(),1,'The seek track is in the run strip');
  await act('replay').click();
  await mode('replay');
  // As the replay plays, the dot travels the route, lighting each part as it passes: the drawing's clock moves
  // through the places between the steps, and the parts it has passed stay lit behind it.
  const travelled=new Set();let passed=0;
  for(let i=0;i<80 && travelled.size<4;i++) {
    await page.waitForTimeout(100);
    const o=await page.evaluate(`(${observeCircuit})(document.querySelector('#cm-map svg.cm-circuit'))`);
    if(o.placed===null && o.at>0) { travelled.add(Math.round(o.at*100)); passed=Math.max(passed,o.lights.filter(l=>l.state==='done' || l.state==='visited').length); }
  }
  assert(travelled.size>=4 && passed>0,'The dot travels the route as the replay plays, and what it passed stays lit');
  await page.locator(strip+'.cm-strip-mode').getByText(W.modes.replay.label,{exact:true}).waitFor();
  assert.equal(await slider.isDisabled(),false,'The track seeks a replay');
  assert.match(await at(),said('strip-at',{length:Math.round(await duration()/100)/10}),'The track spans the replay clock');
  const marks=page.locator(strip+'a[data-strip-step]');
  assert.equal(await marks.count(),scene.cap.authority.operations.length,'Each operation of the run is a mark on the track');
  // Typing an objective survives the strip drawing itself again as the clock moves.
  const objective=page.locator(strip+'[data-objective-input]');
  await objective.fill('typed while the clock runs');
  await page.waitForTimeout(600);
  assert.equal(await objective.inputValue(),'typed while the clock runs','What is typed stays while the strip is drawn again');
  assert(await objective.evaluate(n=>n===document.activeElement),'The composer keeps focus while the strip is drawn again');
  await objective.fill('');
  await act('pause').click();
  await page.locator(strip+'[data-strip-act=pause][aria-pressed=true]').waitFor();
  await mode('paused');
  await act('step').click();
  await saysWhy('A paused replay',false);
  // Seek into the run: the dot stands on the step under way, lit current and highlighted.
  await seekTo(await duration()/2);
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('#cm-map .cm-lights .cm-lt')).some(l=>l.className.animVal.includes('cm-lt-current')));
  const under=(await seen()).lights.filter(l=>l.state==='current');
  assert(under.length>0 && under.every(l=>l.stroked && l.glow),'The step under way is highlighted');
  assert(under.some(l=>/^(operation|provider)-/.test(l.component)),'The dot stands on a step\'s operation or its provider');
  assert(await page.locator(strip+'a[data-strip-step].cm-strip-mark-current').count()>0,'The track marks the step under way');
  await slider.press('End');
  await mode('ended');
  await slider.press('Home');
  await page.locator(strip+'output.cm-strip-at-word').getByText(said('strip-at',{at:0})).waitFor();
  // A step's mark opens its level with the clock where the step began. Steps that begin together share the
  // pointer's band on the track; each is a link, reached from the keyboard.
  const second=scene.cap.authority.operations[1].ordinal;
  await page.locator(strip+'a[data-strip-step="'+second+'"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(u=>new URL(u).searchParams.get('at')==='operation' && new URL(u).searchParams.get('n')===String(second));
  await act('live').click();
  await mode('live');
  await saysWhy('Following live');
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
  // The Runs level is the runs page: the run held, its facts, its time and its testimony, and its runs.
  const runs=new URL(page.url());runs.searchParams.set('at','observe');runs.searchParams.set('n','1');
  await page.goto(runs.href);
  const runsPage=page.locator('#cm-lens [data-panel=runs-page]');
  await runsPage.locator('.cm-run-head').waitFor();
  await runsPage.locator('[data-run-list]').waitFor();
  assert.equal(await page.locator('#cm-lens input[type=range]').count(),0,'No second seek track below the circuit');
  const kicker=await runsPage.locator('.cm-run-head small').first().textContent();
  assert(Object.values(W.states).some(s=>s.label===kicker),'The run head says the run\'s state');
  await runsPage.locator('.cm-timeline-scope').getByText(new RegExp('^'+W.scopes.captured.label)).waitFor();
  assert(await runsPage.locator('.cm-span').count()>0,'Its time is drawn');
  assert.equal(await runsPage.locator('[data-run-act]').count(),4,'Its actions: replay, copy its link, download its evidence, export its estate playback');
  // The ended run's estate playback exports: its sources and every layer drawn from them, tied out, saved as a file
  // that verifies again from its sources alone. Exporting reads, and writes nothing to the workspace.
  const exporting=runsPage.locator('[data-run-act=export]');
  assert.equal(await exporting.isDisabled(),false,'The ended run exports its estate playback');
  await exporting.click();
  await runsPage.locator('.cm-run-said').filter({hasText:/^Estate playback exported/}).waitFor({timeout:60000});
  // The download saves after the console says so: wait for the whole file.
  let exported=[],doc=null;
  for(let i=0;i<100 && !doc;i++) {
    exported=(await readdir(saved)).filter(f=>/^estate-playback-.+\.json$/.test(f));
    if(exported.length) try { doc=JSON.parse(await readFile(join(saved,exported[0]),'utf8')); } catch { doc=null; }
    if(!doc) await page.waitForTimeout(100);
  }
  assert.equal(exported.length,1,'One export is saved');
  const again=verifyExport(doc);
  assert.equal(doc.format,FORMAT,'The export is made in the current format');
  const departs=again.tieOut.findings.filter(f=>f.rule==='export-reproduces' || f.rule==='export-contract').map(f=>f.said);
  assert(again.reproduces && again.recorded,'The saved export verifies again from its sources, to the tie-out it records: '+
    JSON.stringify({reproduces:again.reproduces,recorded:again.recorded,departs:departs.slice(0,8)}));
  assert.deepEqual(writes,[],'Exporting writes nothing to the workspace');
  await fullBrightness('Runs');
  // Run this capability opens its input contract with the form focused.
  await act('run').click();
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
  assert.equal(await page.locator('#cm-lens [data-objective]').count(),0,'The catalogue does not repeat the composer');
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
  const estatePage=page.locator('#cm-lens [data-panel=estate-page]');
  await estatePage.locator('[data-run-list]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('capability'),null,'Explorer preselects no capability');
  await page.locator('#status').getByText('Estate home',{exact:false}).waitFor();
  await page.locator('#cm-map').getByText(said('estate-head-one')).waitFor();
  await circuit.waitFor({state:'attached'});
  await estatePage.locator('.cm-runs-count-retained').getByText(said('list-retained',{n:1})).waitFor();
  const kept=estatePage.locator('a.cm-runrow[data-run-source=retained]');
  assert.deepEqual([await kept.count(),await kept.locator('.cm-runrow-cap').innerText(),await kept.locator('.cm-runrow-open span').innerText()],[1,capabilityId,W.opens.replay.label]);
  assert.deepEqual(listReads[0],{limit:'50'},'The estate home lists retained runs of every capability');
  await estatePage.locator('[data-run-list-act=earlier]').click();
  await estatePage.locator('.cm-runs-count-retained').getByText(said('list-retained',{n:2})).waitFor();
  assert.deepEqual(listReads.at(-1),{limit:'50',before:'2026-10-06T04:50:00.0000000Z'});
  data.delete('/workspace/retained-runs');
  const liveRows=estatePage.locator('a.cm-runrow[data-run-source=live]');
  await page.waitForFunction(n=>document.querySelectorAll('#cm-lens [data-panel=estate-page] a.cm-runrow[data-run-source=live]').length===n,liveCapabilities.length);
  assert.deepEqual(await liveRows.locator('.cm-runrow-cap').allInnerTexts(),liveCapabilities,'Every run, newest first, named by the capability it executed');
  assert.equal(await act('run').isDisabled(),true);
  assert.equal(await act('run').getAttribute('title'),W.why['no-capability'].label,'Run it says why it cannot act in the estate home');
  await saysWhy('The estate home');
  await fullBrightness('Estate home');
  // Replay opens the run on the capability it executed, in the estate look,
  // from the records this page holds.
  await liveRows.first().click();
  await page.waitForURL(u=>new URL(u).searchParams.get('capability')===capabilityId);
  assert.equal(new URL(page.url()).searchParams.get('look'),'estate');
  await mode('replay');
  await act('live').click();
  // Transport fixture only. Keep every recorded operation timestamp. Supply
  // fractional lifecycle boundaries to exercise the API path and final tick.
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
  await runsPage.locator('.cm-timeline-scope').getByText(new RegExp('^'+W.scopes['whole-run'].label)).waitFor();
  const whole=capturedTimestamp(state.completedAt)-capturedTimestamp(state.admittedAt);
  assert.match(await at(),said('strip-at',{length:Math.round(whole/100)/10}),'The clock spans admission to completion');
  const nested=page.locator('#cm-map').getByText(said('estate-head',{x:2,c:2}));
  await act('replay').click();
  await mode('replay');
  assert.equal(await slider.inputValue(),'0');
  assert.equal(Math.round(await duration()),Math.round(whole),'The replay clock is the run\'s admission to completion');
  releaseChild();
  await nested.waitFor({timeout:18000});
  await fullBrightness('Nested circuits during replay');
  routed(await seen(),'Nested circuits during replay');
  await slider.press('End');
  await mode('ended');
  await slider.press('Home');
  await page.waitForFunction(()=>document.querySelector('#cm-lens [data-panel=runs-page] .cm-timeline-at')?.getAttribute('x1')==='0');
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
  // The strip holds the run opened by its ID once its records arrive.
  await page.locator(strip+'.cm-strip-chip-id').getByText(runId.slice(0,8),{exact:true}).waitFor();
  await runsPage.locator('.cm-run-notes').getByText(W.notes['completion-unread'].label,{exact:true}).waitFor();
  const observed=capturedTimestamp(endedAt)-capturedTimestamp(admittedAt);
  await page.locator(strip+'output.cm-strip-at-word').getByText(said('strip-at',{length:Math.round(observed/100)/10})).waitFor();
  // Live, the track stands at the run's end: seeking to admission replays it there, and to the end finishes it.
  await slider.press('Home');
  await page.locator(strip+'output.cm-strip-at-word').getByText(said('strip-at',{at:0})).waitFor();
  await slider.press('End');
  await mode('ended');
  // A run ID alone, entered in the estate home, opens on the capability its
  // retained record names and replays from admission.
  await page.goto(new URL('/circuit/explorer',page.url()).href);
  const opener=page.locator('#cm-lens [data-panel=estate-page] [data-run-list-open]');
  await opener.locator('input[name=run]').fill(runId);
  await opener.locator('button[type=submit]').click();
  await page.waitForURL(u=>new URL(u).searchParams.get('capability')===capabilityId && new URL(u).searchParams.get('run')===runId);
  await mode('replay');
  assert.equal(new URL(page.url()).searchParams.get('look'),'estate');
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
  console.log('PASS Electron capability console · five looks over retained reads only, each run\'s route and lights placed by the run clock, the dot travelling the route as a replay plays, explicit details unavailability, the run strip page (modes, marks, seek, pause, step, live, each control saying why it cannot act, typing kept across redraws), full and partial run clocks, delayed nested reads, child redraw after rewind, operation level restored, the Runs page, its estate playback exported and verified again from its sources, catalogue filter, the estate home page with no capability, live and retained runs of every capability, earlier retained runs by page, replay on the run\'s own capability, a run opened by its ID alone, zero workspace writes');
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
