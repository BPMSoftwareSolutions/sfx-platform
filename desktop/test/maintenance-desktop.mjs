// Exercise the capability console in sandboxed Electron with isolated scenario
// reads and the retained observer capture: the five looks, live lights, the run
// strip's replay controls, a component level restored on reload, and the Runs level.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {_electron as electron} from 'playwright';
import {desktopRoot} from '../src/paths.mjs';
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
  for(const [name,look] of [['Capability node','node'],['SideFX node language','language'],
    ['In the estate','estate'],['Circuit in rows','blueprint'],['Scenario circuit blueprint','wide']]) {
    await page.getByRole('link',{name,exact:true}).click();
    await page.locator('#cm-map .cm-circuit').waitFor();
    assert.equal(new URL(page.url()).searchParams.get('look'),look);
    assert(await page.locator('#cm-map .cm-nodes > .cm-n').count()>0);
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
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
  console.log('PASS Electron capability console · five looks, live lights, replay strip, operation restore, Runs level, zero workspace writes');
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
