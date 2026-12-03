// Exercise the capability console in sandboxed Electron with isolated scenario
// reads and the retained observer capture: the five looks, live lights, the run
// strip's replay controls, a component level restored on reload, and the Runs level.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {_electron as electron} from 'playwright';
import {desktopRoot} from '../src/paths.mjs';
import {estateFixture} from '../../live-circuit/circuit/estate-fixture.mjs';
import {data,capture} from '../../tools/live-circuit/maintenance-preview.mjs';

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
    return route.fulfill({status:body?200:404,json:body ?? {error:'FIXTURE_UNAVAILABLE'}});
  });
  await page.route('**/events',route=>route.fulfill({status:200,contentType:'text/event-stream',body:capture}));
  const {capabilityId,namespaceId}=data.get('/workspace/home').hero;
  const url=new URL('/circuit/explorer',page.url());
  url.search=new URLSearchParams({capability:capabilityId,namespace:namespaceId}).toString();
  await page.goto(url.href);
  // Retained evidence lights the circuit as soon as the console mounts.
  await page.locator('#cm-map .cm-live .cm-lt-done').first().waitFor({state:'attached'});
  assert(await page.locator('#cm-map .cm-live [data-current=true]').count()>0,'The run\'s current location is lit');
  // Both ways to start a run are on screen as soon as the console opens.
  assert(await page.getByRole('button',{name:'Run this capability',exact:true}).isVisible(),'Run this capability is in the run strip');
  assert(await page.getByRole('textbox',{name:'Objective',exact:true}).isVisible(),'The objective composer is in the run strip');
  const deck=data.get('/workspace/circuits/'+capabilityId+'/scenario');
  const boundary=deck.observationMap.boundaries.find(b=>b.scenarioId===deck.scenarioId);
  const admitted=boundary.variants.find(v=>v.variantId==='ADMITTED').nodeId;
  const lights=()=>page.locator('#cm-map .cm-live [data-node-id]').evaluateAll(nodes=>
    nodes.map(n=>({id:n.dataset.nodeId,phase:n.dataset.phase,current:n.dataset.current,busy:n.dataset.busy,style:n.getAttribute('class')})));
  const wide=await lights();
  const expected=new Map(wide.map(light=>[light.id,light]));
  assert.equal(expected.get(admitted)?.current,'true');
  for(const [name,look] of [['Capability node','node'],['SideFX node language','language'],
    ['In the estate','estate'],['Circuit in rows','blueprint'],['Scenario circuit blueprint','wide']]) {
    await page.getByRole('link',{name,exact:true}).click();
    await page.locator('#cm-map .cm-circuit').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('look'),look);
    const actual=await lights();
    assert(actual.some(l=>l.id===admitted && l.current==='true' && l.style.includes('cm-lt-current')),look+' lights the admitted variant');
    assert(actual.some(l=>l.id===boundary.eventNodeId && l.phase),look+' carries event evidence');
    for(const light of actual) assert.deepEqual(light,expected.get(light.id),look+' '+light.id);
    if(['wide','blueprint','estate'].includes(look)) assert.deepEqual(new Set(actual.map(l=>l.id)),new Set(expected.keys()));
  }
  // The run strip replays the retained run in place and returns to live receipts.
  await page.locator('#replay').click();
  await page.waitForFunction(()=>document.querySelector('#mode').textContent.startsWith('Replay'));
  await page.locator('#pause').click();
  await page.locator('#pause[aria-pressed=true]').waitFor();
  await page.waitForFunction(()=>/paused/.test(document.querySelector('#mode').textContent));
  await page.locator('#step').click();
  await page.locator('#live').click();
  await page.waitForFunction(()=>document.querySelector('#mode').textContent==='Live receipts');
  // A component opens one level beneath the circuit and survives a reload.
  const operation=page.locator('#cm-map a.cm-hit[href*="at=operation&n=1"]').first();
  await operation.locator('.cm-hit-shape').first().click();
  await page.getByRole('button',{name:'Change provider'}).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('at'),'operation');
  await page.locator('#cm-lens [data-panel=component-evidence]').waitFor();
  await page.reload();
  await page.getByRole('button',{name:'Change provider'}).waitFor();
  // The Runs level carries the run's lines, report, timing and history.
  const runs=new URL(page.url());runs.searchParams.set('at','observe');runs.searchParams.set('n','1');
  await page.goto(runs.href);
  for(const panel of ['run-lines','run-report','timing','runs-history']) await page.locator(`#cm-lens [data-panel=${panel}]`).waitFor();
  assert.match(await page.locator('#run').innerText(),/Run ended|Run in progress/);
  // Two invocations of the same capability have distinct roots. Only the
  // first has a grandchild. Exercise the API stream adapter and parent links.
  const fixture=await estateFixture();
  const prefix='/workspace/runs/'+fixture.runId;
  const stream=fixture.apiEvents.map(event=>'data: '+JSON.stringify(event)+'\n\n').join('')+
    'event: end\ndata: '+JSON.stringify({runId:fixture.runId})+'\n\n';
  await page.route('**/workspace/**',route=>{
    const req=route.request(),path=new URL(req.url()).pathname;
    if(req.method()!=='GET') writes.push(req.method()+' '+path);
    if(path===prefix+'/events/stream') return route.fulfill({contentType:'text/event-stream',body:stream});
    if(path===prefix) return route.fulfill({json:{state:'completed'}});
    if(path===prefix+'/output') return route.fulfill({json:{}});
    if(path==='/workspace/execution') return route.fulfill({json:{configured:true,globalObserver:false}});
    for(const d of [fixture.parent,fixture.child]) if(path==='/workspace/circuits/'+d.capabilityId+'/scenario')
      return route.fulfill({json:d});
    return route.fallback();
  });
  const parent=new URL('/circuit/explorer',page.url());
  parent.search=new URLSearchParams({capability:fixture.parent.capabilityId,run:fixture.runId,at:'observe'}).toString();
  const entry=new URL(parent);
  entry.searchParams.delete('run');
  await page.goto(entry.href);
  await page.getByLabel('Run ID',{exact:true}).fill(fixture.runId);
  await page.getByRole('button',{name:'Open recorded run'}).click();
  const invocations=page.locator('#cm-invocations a');
  const children=invocations.filter({hasText:fixture.child.capabilityId});
  const inRuns=async()=>{
    const target=new URL(page.url());
    assert.equal(target.searchParams.get('run'),fixture.runId);
    target.searchParams.set('at','observe');
    await page.goto(target.href);
    await invocations.filter({hasText:'Invoked by'}).waitFor();
    await page.getByText('Owning run output',{exact:true}).waitFor();
  };
  await children.nth(1).waitFor();
  // Hold the first child scene until its address has been checked. Reloading
  // before any testimony arrives must still reopen the intended execution.
  let releaseScene;
  const held=new Promise(resolve=>{releaseScene=resolve;});
  await page.route('**/workspace/circuits/'+fixture.child.capabilityId+'/scenario*',async route=>{
    await held;
    await route.fallback();
  },{times:1});
  await children.first().click();
  const loading=new URL(page.url());
  releaseScene();
  assert.equal(loading.searchParams.get('run'),fixture.runId);
  assert.equal(loading.searchParams.get('child'),'fixture:child:1');
  await page.waitForURL(u=>u.searchParams.get('child')==='fixture:child:1' && u.searchParams.has('run'));
  await inRuns();
  await children.first().waitFor();
  await invocations.filter({hasText:'Invoked by'}).click();
  await page.waitForURL(u=>u.searchParams.get('capability')===fixture.parent.capabilityId && !u.searchParams.has('child'));
  await page.goto(parent.href);
  await children.nth(1).click();
  await page.waitForURL(u=>u.searchParams.get('child')==='fixture:child:2' && u.searchParams.has('run'));
  await inRuns();
  assert.equal(await children.count(),0,'Sibling executions do not share descendants');
  const missing=new URL(page.url());
  missing.searchParams.set('child','fixture:absent');
  await page.goto(missing.href);
  await page.getByText(/selected child execution graph is unavailable/).waitFor();
  assert.equal((await lights()).some(l=>l.current==='true' || l.busy==='true' || l.phase),false,
    'A missing child graph cannot borrow parent testimony');
  // Run this capability opens its input contract with the form focused.
  await page.getByRole('button',{name:'Run this capability',exact:true}).click();
  await page.locator('#cm-lens [data-panel=observe]').waitFor();
  assert.equal(new URL(page.url()).searchParams.get('at'),'given');
  assert(await page.evaluate(()=>!!document.activeElement?.closest('#cm-lens [data-panel=observe]')),'The input form has focus');
  // The catalogue filter matches words in any order; the composer stays in the strip.
  await page.locator('#cm-bar a[href*="catalogue"]').first().click();
  const filter=page.locator('[data-catalogue-search]');
  await filter.fill('objective request');
  await page.locator('#cm-lens').getByText(capabilityId,{exact:true}).waitFor();
  await filter.fill('no such capability words');
  await page.locator('#cm-lens').getByText('0 of 1 capabilities',{exact:false}).waitFor();
  assert.equal(await page.locator('#cm-lens #objective-form').count(),0,'The catalogue does not repeat the composer');
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
  console.log('PASS Electron capability console · five looks, live lights, replay strip, operation restore, Runs level, scoped child navigation, run strip start controls, catalogue filter, zero workspace writes');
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
