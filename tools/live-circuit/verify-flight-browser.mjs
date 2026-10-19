// Test owner is isolated HTTP; real Circuit Host, desktop proxy and shared UI.
// Synthetic qualification, never a claim of deployed owner/live acceptance.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { startIdentityFixture } from '../../live-circuit/circuit/identity-fixture.mjs';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { startFlightFixture } from './flight-fixture.mjs';
const desktop = process.argv.includes('--desktop'), output=path.resolve(process.env.SFX_FLIGHT_EVIDENCE_DIR ?? 'artifacts/flight-qualification/'+(desktop?'desktop':'web'));
await fs.mkdir(output,{recursive:true});
const playwright=await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE || fileURLToPath(new URL('../../desktop/node_modules/playwright/index.mjs',import.meta.url))).href);
const identity=await startIdentityFixture(), session=identity.issue(), owner=await startFlightFixture(identity);
identity.accounts.set('fixture-user','fixture-password');
const observer=await startFixtureObserver({SFX_IDENTITY_ENDPOINT:owner.endpoint,SFX_EVIDENCE_SERVICE_KEY:'synthetic-service-key',SFX_LOCAL_DESKTOP_AUTH:'1',SDA_API_ENDPOINT:'http://127.0.0.1:1',SDA_API_TOKEN:'synthetic-no-invocation'});
let browser,app,page,estate; const errors=[],invocations=[];
try {
  if(desktop){
    const profile=await fs.mkdtemp(path.join(os.tmpdir(),'sfx-flight-test-'));
    const env={...process.env,SFX_DESKTOP_USER_DATA:profile,SFX_SESSION_HOME:path.join(profile,'sessions'),SFX_API_CONFIG:path.join(profile,'empty.json')};
    delete env.ELECTRON_RUN_AS_NODE;delete env.ELECTRON_DISABLE_SANDBOX;delete env.SFX_API_ENDPOINT;
    app=await playwright._electron.launch({args:[path.resolve(fileURLToPath(new URL('../../desktop/',import.meta.url))),'--endpoint='+observer.base],env,chromiumSandbox:true,timeout:60000});
    page=await app.firstWindow();
    await app.evaluate(({ safeStorage }) => {
      if (process.platform === 'win32' || (safeStorage.isEncryptionAvailable() && safeStorage.getSelectedStorageBackend?.() !== 'basic_text')) return;
      // Isolated synthetic fixture only: no machine credential or production
      // identity. Native production secret-store refusal is checked separately.
      const values = new Map(), { randomUUID } = process.getBuiltinModule('node:crypto');
      safeStorage.isEncryptionAvailable = () => true; safeStorage.getSelectedStorageBackend = () => 'test-memory';
      safeStorage.encryptString = value => { const key = randomUUID(); values.set(key,value); return Buffer.from(key); };
      safeStorage.decryptString = value => { if (!values.has(value.toString())) throw Error('FIXTURE_SESSION_NOT_FOUND'); return values.get(value.toString()); };
    });
    await page.locator('#username').fill('fixture-user');await page.locator('#password').fill('fixture-password');await page.locator('#auth-submit').click();
    await page.locator('#workspace-status').filter({hasText:'Session verified'}).waitFor({timeout:30000});
    estate=page.frameLocator('#estate-frame');
  } else {
    browser=await playwright.chromium.launch({headless:true,executablePath:process.env.SFX_BROWSER_EXECUTABLE});
    const context=await browser.newContext({viewport:{width:1500,height:1050},reducedMotion:'reduce'});
    await context.addCookies([{name:'__Host-sfx-session',value:session.token,domain:'localhost',path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);
    page=await context.newPage();estate=page;
  }
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/api/circuit/v1/runs')invocations.push(r.url());});
  // Existing declaration/run readers have separately qualified contracts. Their
  // synthetic read material comes from the same canonical Estate fixture.
  await page.route('**/api/circuit/v1/scenario?**',route=>{
    const id=new URL(route.request().url()).searchParams.get('capabilityId');const scene=[owner.fixture.parent,owner.fixture.child].find(d=>d.capabilityId===id);
    return route.fulfill({status:scene?200:404,json:scene??{error:'Synthetic declaration unavailable'}});
  });
  await page.route('**/api/circuit/v1/runs/**',route=>{
    const u=new URL(route.request().url()),f=owner.fixture;
    if(u.pathname.endsWith('/events'))return route.fulfill({json:{runId:f.runId,events:f.apiEvents.filter(e=>e.cursor>Number(u.searchParams.get('after')??0)).slice(0,128),latestCursor:f.apiEvents.length,gap:null}});
    const graph=f.graphs.get(u.searchParams.get('rootExecutionId'));return route.fulfill({status:graph?200:409,json:graph??{error:'Synthetic graph unavailable'}});
  });
  if(desktop){await page.locator('[data-view="estate"]').click();}
  else await page.goto(observer.base+'/circuit/estate');
  await estate.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Flight plans',exact:true}).click();
  await estate.getByLabel('Stable agent ID',{exact:true}).fill('frontier-fixture');await estate.getByRole('button',{name:'Load saved plan',exact:true}).click();
  await estate.getByRole('button',{name:'Record',exact:true}).waitFor();
  assert.equal(owner.requests.filter(r=>r.method==='POST').length,0);assert.equal(invocations.length,0);
  assert.equal(await estate.locator('.cap-card').count(),3);
  assert.equal(await estate.locator('.phase-current').count(),0);
  await estate.getByRole('button',{name:'Execution trace',exact:true}).click();
  await estate.locator('.cap-trace .deck-image').first().waitFor();
  assert.equal(await estate.locator('.cap-card').first().getAttribute('data-phase'),'unknown');
  await page.screenshot({path:path.join(output,'01-plan-review.png'),fullPage:true});
  await estate.getByRole('button',{name:'Zoom in on canvas',exact:true}).click();
  const zoom=await estate.getByLabel('Canvas zoom',{exact:true}).textContent();
  await estate.getByRole('button',{name:'Expand canvas to full screen',exact:true}).click();
  await estate.locator('[data-fullscreen="true"]').waitFor();
  assert(await estate.getByRole('button',{name:'Fit session canvas',exact:true}).isVisible());
  await estate.getByRole('button',{name:'Exit canvas full screen',exact:true}).click();
  await estate.locator('[data-fullscreen="false"]').waitFor();
  assert.equal(await estate.getByLabel('Canvas zoom',{exact:true}).textContent(),zoom);
  await estate.getByRole('button',{name:'Expand canvas to full screen',exact:true}).click();
  await estate.locator('[data-fullscreen="true"]').waitFor();
  await estate.getByRole('button',{name:'Fit session canvas',exact:true}).click();
  await page.screenshot({path:path.join(output,'01b-fullscreen.png'),fullPage:true});
  await page.keyboard.press('Escape');
  await estate.locator('[data-fullscreen="false"]').waitFor();
  await estate.getByRole('button',{name:'Record',exact:true}).click({clickCount:2});
  await estate.getByText('Waiting for associated admissions. Planned circuits have not been invoked.',{exact:true}).waitFor();
  assert.equal(owner.requests.filter(r=>r.operation==='flight.record').length,1);
  assert.equal(await estate.locator('.phase-current').count(),0);assert.equal(invocations.length,0);
  await page.screenshot({path:path.join(output,'02-recording-ready.png'),fullPage:true});
  await estate.getByRole('button',{name:'Expand canvas to full screen',exact:true}).click();
  await estate.locator('[data-fullscreen="true"]').waitFor();
  owner.advance();
  const association = await fetch(observer.base+'/events/batch',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify([{kind:'observation',payload:{observationType:'flight-membership.v1',flightId:'qualification-flight'}}])});
  assert.equal(association.status,202);
  assert.equal((await association.json()).accepted,1);
  await estate.getByText('Plan differences are advisory; recording continues.',{exact:true}).waitFor();
  assert.equal(await estate.locator('[data-fullscreen="true"]').count(),1,'Membership receipt keeps the canvas in fullscreen');
  await page.keyboard.press('Escape');
  await estate.locator('[data-fullscreen="false"]').waitFor();
  await estate.getByRole('button',{name:'Input / Event / Outcome',exact:true}).click();
  await page.screenshot({path:path.join(output,'03-flight-monitor.png'),fullPage:true});
  await estate.locator('.cap-card').first().getByRole('button',{name:'Inspect fixture-objective',exact:true}).click();
  await estate.getByRole('button',{name:'Back to flight',exact:true}).waitFor();
  await estate.locator('.estate-circuit-viewer .deck-image').waitFor();
  await estate.getByRole('button',{name:'Back to flight',exact:true}).click();
  const slider=estate.getByLabel('Flight playback position',{exact:true});
  await slider.fill(String(owner.fixture.start-500));
  await slider.focus();await slider.press('ArrowRight');
  assert(await slider.evaluate(node=>document.activeElement===node),'Replay updates preserve the focused slider');
  assert.equal(await estate.locator('.phase-current').count(),0,'No later activity at the pre-admission cursor');
  assert.equal(await estate.locator('.graph-lines path').count(),0,'No future child arrows');
  await page.screenshot({path:path.join(output,'04-prefix-and-gap.png'),fullPage:true});
  await estate.getByRole('button',{name:'Return to latest receipts',exact:true}).click();
  await estate.getByRole('button',{name:'Evaluation',exact:true}).click();
  await estate.getByLabel('Review reason',{exact:true}).fill('Outer objective is NOT_ESTABLISHED; a resolved child does not verify it.');
  await estate.getByRole('button',{name:'Save review',exact:true}).click();
  await estate.getByText(/Saved · receipt/).waitFor();
  assert.equal(owner.requests.filter(r=>r.operation==='review.save').length,1);
  await estate.getByRole('button',{name:'Link evidence to task',exact:true}).waitFor({state:'visible'});
  await estate.getByLabel('Project task ID',{exact:true}).fill('qualification-task');
  await Promise.all([page.waitForResponse(r=>r.url().includes('/flights/task.linkEvidence')&&r.request().method()==='POST'),estate.getByRole('button',{name:'Link evidence to task',exact:true}).click()]);
  await estate.getByText(/Saved · receipt/).waitFor();
  const taskWrite=owner.requests.find(r=>r.operation==='task.linkEvidence');assert(taskWrite);assert(!('status' in taskWrite.body));assert(!('done' in taskWrite.body));
  await estate.getByRole('button',{name:'Refresh flight data',exact:true}).waitFor();
  await estate.getByText('Retained agent response',{exact:true}).click();
  await estate.getByText(/Captured output ·/).click();
  await page.screenshot({path:path.join(output,'05-evaluation.png'),fullPage:true});
  await estate.getByRole('button',{name:'Before-state inspection',exact:true}).click();
  await estate.locator('.estate-circuit-viewer .deck-image').waitFor();
  assert(await estate.getByRole('button',{name:'Back to flight',exact:true}).isVisible());
  await page.screenshot({path:path.join(output,'05b-canonical-evidence.png'),fullPage:true});
  await estate.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Recordings',exact:true}).click();
  await estate.getByRole('button',{name:'qualification-flight',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'06-recordings.png'),fullPage:true});
  await estate.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Flight plans',exact:true}).click();
  await estate.getByRole('button',{name:'Record',exact:true}).waitFor();
  owner.stale();
  await estate.getByRole('button',{name:'Record',exact:true}).click();
  await estate.getByText('The owner refused this operation. Refresh the saved revision before retrying.',{exact:true}).waitFor();
  assert.equal([...owner.receipts.values()].filter(r=>r.operation==='flight.record').length,1,'Stale plan cannot create another recording');
  assert.equal(invocations.length,0);assert.deepEqual(errors,[]);
  const result={result:'PASS',desktop,basis:'Synthetic owner over HTTP; actual Circuit Host and shared UI; no live acceptance',checks:['read-only plan preload','manual Record once','stale Record refusal','zero execution before admission','distinct repeated steps','independent roots and observed nested calls','advisory difference','whole-flight prefix and gap','review readback','canonical evidence drilldown','separate evidence links without DONE','shared default-view controls','fullscreen, Escape and zoom preservation','fullscreen survives membership receipt','replay slider retains focus'],humanLiveAcceptance:'pending'};
  await fs.writeFile(path.join(output,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
} catch(error) { if(page) { await page.screenshot({path:path.join(output,'failure.png'),fullPage:true}).catch(()=>{}); console.error(JSON.stringify({errors,requests:owner.requests.map(r=>({operation:r.operation,method:r.method})),ui:await (estate ?? page).locator('body').innerText().catch(()=> 'unavailable')})); } throw error; } finally {await app?.close();await browser?.close();observer.stop();owner.stop();identity.stop();}
