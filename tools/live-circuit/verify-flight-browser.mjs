// Synthetic capability responses; actual Circuit Host, desktop proxy and shared UI.
// Synthetic qualification, never a claim of deployed owner/live acceptance.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { startIdentityFixture } from '../../live-circuit/circuit/identity-fixture.mjs';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { startFlightFixture } from './flight-fixture.mjs';
import { flightCapabilities } from '../../live-circuit/circuit/flight-client.mjs';
import { routeDeclaredReads } from './declared-reads-fixture.mjs';
const desktop = process.argv.includes('--desktop'), output=path.resolve(process.env.SFX_FLIGHT_EVIDENCE_DIR ?? 'artifacts/flight-qualification/'+(desktop?'desktop':'web'));
await fs.mkdir(output,{recursive:true});
const playwright=await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE || fileURLToPath(new URL('../../desktop/node_modules/playwright/index.mjs',import.meta.url))).href);
const identity=await startIdentityFixture(), session=identity.issue(), owner=await startFlightFixture(identity);
identity.accounts.set('fixture-user','fixture-password');
const observer=await startFixtureObserver({SFX_IDENTITY_ENDPOINT:identity.endpoint,SFX_LOCAL_DESKTOP_AUTH:'1',SDA_API_ENDPOINT:'http://127.0.0.1:1',SDA_API_TOKEN:'synthetic-no-invocation'});
let browser,app,page,estate; const errors=[],invocations=[];
try {
  if(desktop){
    const profile=await fs.mkdtemp(path.join(os.tmpdir(),'sfx-flight-test-'));
    const env={...process.env,SFX_DESKTOP_USER_DATA:profile,SFX_SESSION_HOME:path.join(profile,'sessions'),SFX_API_CONFIG:path.join(profile,'empty.json')};
    delete env.ELECTRON_RUN_AS_NODE;delete env.ELECTRON_DISABLE_SANDBOX;delete env.SFX_API_ENDPOINT;
    app=await playwright._electron.launch({args:[path.resolve(fileURLToPath(new URL('../../desktop/',import.meta.url))),'--endpoint='+observer.base],env,chromiumSandbox:true,timeout:60000});
    page=await app.firstWindow();
    await routeDeclaredReads(page);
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
    await routeDeclaredReads(page);
  }
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/api/circuit/v1/runs')invocations.push(r.url());});
  // Existing declaration/run readers have separately qualified contracts. Their
  // synthetic read material comes from the same canonical Estate fixture.
  await page.route('**/api/circuit/v1/scenario?**',route=>{
    const id=new URL(route.request().url()).searchParams.get('capabilityId');const scene=[owner.fixture.parent,owner.fixture.child].find(d=>d.capabilityId===id);
    return route.fulfill({status:scene?200:404,json:scene??{error:'Synthetic declaration unavailable'}});
  });
  await page.route('**/api/circuit/v1/runs**',route=>{
    const request=route.request(), result=owner.handle(request.url(),{method:request.method(),body:request.postData()},[...identity.sessions.values()].at(-1).principalId);
    return route.fulfill({status:result.status,json:result.body});
  });
  if(desktop){await page.locator('[data-view="estate"]').click();}
  else await page.goto(observer.base+'/circuit/estate');
  await estate.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Flight plans',exact:true}).click();
  await estate.getByLabel('Stable agent ID',{exact:true}).fill('frontier-fixture');await estate.getByRole('button',{name:'Load saved plan',exact:true}).click();
  await estate.getByRole('button',{name:'Record',exact:true}).waitFor();
  assert(owner.requests.every(r=>r.operation==='plan.current'),'Opening the plan invokes only its reader');
  assert.equal(await estate.locator('.cap-card').count(),3);
  assert(await estate.getByText('inspect-result',{exact:true}).isVisible(),'Show the owner step label');
  await estate.getByText('Saved plan metadata',{exact:true}).click();
  assert(await estate.getByText(/"promiseId": "fixture-promise"/).isVisible(),'Retain the header outside executable steps');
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
  assert.equal(await estate.locator('.phase-current').count(),0);
  await page.screenshot({path:path.join(output,'02-recording-ready.png'),fullPage:true});
  await estate.getByRole('button',{name:'Expand canvas to full screen',exact:true}).click();
  await estate.locator('[data-fullscreen="true"]').waitFor();
  owner.advance();
  const association = await fetch(observer.base+'/events/batch',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify([{kind:'run-end',api:{runId:'attachment-fixture',eventId:'urn:sda-api:run-event:attachment-fixture:1',cursor:1,subject:{capabilityId:'attach-run-to-recording'}},payload:{}}])});
  assert.equal(association.status,202);
  assert.equal((await association.json()).accepted,1);
  await estate.getByText('Plan differences are advisory; recording continues.',{exact:true}).waitFor();
  assert.equal(await estate.locator('[data-fullscreen="true"]').count(),1,'Membership receipt keeps the canvas in fullscreen');
  await page.keyboard.press('Escape');
  await estate.locator('[data-fullscreen="false"]').waitFor();
  await estate.getByRole('button',{name:'Input / Event / Outcome',exact:true}).click();
  await page.screenshot({path:path.join(output,'03-flight-monitor.png'),fullPage:true});
  await estate.locator('.cap-card').filter({hasText:'unmapped'}).getByRole('button',{name:'Inspect fixture-objective',exact:true}).first().click();
  await estate.getByRole('button',{name:'Back to flight',exact:true}).waitFor();
  await estate.locator('.estate-circuit-viewer .deck-image').waitFor();
  await estate.getByRole('button',{name:'Back to flight',exact:true}).click();
  const slider=estate.getByLabel('Flight playback position',{exact:true});
  await estate.getByRole('button',{name:'Execution trace',exact:true}).click();
  const traceFor=root=>estate.locator('.cap-card[data-executions*="'+root+'"]').locator('.cap-trace');
  const tokens=trace=>trace.locator('[data-flow-token]').evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('cx'),n.getAttribute('cy')]));
  const seekAt=async at=>{await slider.evaluate((node,value)=>{node.value=String(value);node.dispatchEvent(new Event('input',{bubbles:true}));},at);await traceFor(owner.fixture.root).locator('[data-flow-token]').first().waitFor();await traceFor('fixture:child:1').locator('[data-flow-token]').first().waitFor();};
  const early=owner.fixture.start+owner.fixture.nested.timeline.duration*.2;
  await seekAt(early);
  const first=await Promise.all([tokens(traceFor(owner.fixture.root)),tokens(traceFor('fixture:child:1'))]);
  await seekAt(owner.fixture.start+owner.fixture.nested.timeline.duration*.24);
  const second=await Promise.all([tokens(traceFor(owner.fixture.root)),tokens(traceFor('fixture:child:1'))]);
  first.forEach((value,i)=>assert.notDeepEqual(value,second[i],'Flight replay moves parent and child traversal markers'));
  await page.screenshot({path:path.join(output,'04a-replay-moving-circuits.png'),fullPage:true});
  await seekAt(early);
  assert.deepEqual(await tokens(traceFor(owner.fixture.root)),first[0],'Seeking backwards restores the earlier traversal position');
  const parentDot=traceFor(owner.fixture.root).locator('[data-flow-token]').first();
  const dot=await parentDot.elementHandle();
  const y=await parentDot.getAttribute('cy'), frame=await dot.ownerFrame();
  await estate.getByRole('button',{name:'Replay flight',exact:true}).click();
  await frame.waitForFunction(({node,y})=>node.isConnected && node.getAttribute('cy')!==y,{node:dot,y});
  assert(await dot.evaluate(n=>n.isConnected),'Playback updates the existing circuit instead of recreating it every frame');
  await estate.getByRole('button',{name:'Pause flight replay',exact:true}).click();
  const paused=await tokens(traceFor(owner.fixture.root));
  await page.waitForTimeout(220);
  assert.deepEqual(await tokens(traceFor(owner.fixture.root)),paused,'Paused replay keeps circuit traversal still');
  await estate.locator('.cap-card[data-executions*="'+owner.fixture.root+'"]').getByRole('button',{name:'Inspect fixture-objective',exact:true}).click();
  await estate.locator('.estate-circuit-viewer .deck-image').first().waitFor();
  assert(await estate.getByLabel('Whole flight playback',{exact:true}).isVisible(),'Drill-down keeps the flight clock controls');
  assert(!await estate.getByLabel('Execution playback',{exact:true}).isVisible(),'Drill-down does not expose a conflicting circuit clock');
  await estate.getByRole('button',{name:'Back to flight',exact:true}).click();
  // The canvas restores each trace as its circuit is read again; compare once every paused token is back.
  await traceFor(owner.fixture.root).locator('[data-flow-token]').nth(Math.max(0,paused.length-1)).waitFor();
  assert.deepEqual(await tokens(traceFor(owner.fixture.root)),paused,'Returning to the canvas preserves the paused flight instant');
  await estate.getByRole('button',{name:'Input / Event / Outcome',exact:true}).click();
  await slider.fill(String(owner.fixture.start-500));
  await slider.focus();await slider.press('ArrowLeft');
  assert(await slider.evaluate(node=>document.activeElement===node),'Replay updates preserve the focused slider');
  assert.equal(await estate.locator('.phase-current').count(),0,'No later activity at the pre-admission cursor');
  assert.equal(await estate.locator('.graph-lines path').count(),0,'No future child arrows');
  await page.screenshot({path:path.join(output,'04-prefix-and-gap.png'),fullPage:true});
  await estate.getByRole('button',{name:'Return to latest receipts',exact:true}).click();
  await estate.getByRole('button',{name:'Evaluation',exact:true}).click();
  assert(await estate.getByRole('button',{name:'Save review',exact:true}).isDisabled(),'Optional review is not a prerequisite');
  await estate.getByText('Retained agent response',{exact:true}).click();
  await estate.getByText(/Captured output ·/).first().click();
  await page.screenshot({path:path.join(output,'05-evaluation.png'),fullPage:true});
  await estate.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Recordings',exact:true}).click();
  await estate.getByRole('button',{name:owner.flightId,exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'06-recordings.png'),fullPage:true});
  await estate.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:'Flight plans',exact:true}).click();
  await estate.getByRole('button',{name:'Record',exact:true}).waitFor();
  owner.stale();
  await estate.getByRole('button',{name:'Record',exact:true}).click();
  await estate.getByText('Waiting for associated admissions. Planned circuits have not been invoked.',{exact:true}).waitFor();
  assert.equal(owner.receipts.size,2,'Existing writer records the current revision');
  assert.deepEqual(errors,[]);
  assert(owner.requests.every(r=>Object.values(flightCapabilities).includes(r.capability)));
  const result={result:'PASS',desktop,basis:'Synthetic capability runtime with generated-DAL shapes; actual shared UI; not live acceptance',checks:['DAL plan preload','manual Record once','actual snapshot revision','zero planned execution before admission','ambiguous repeated steps','explicit attached runs','observed nested calls','retained playback','parent and child moving traversal markers','shared clock, pause and rewind','stable circuit DOM while playing','intended/observed/claimed','optional reviews do not gate','fullscreen, Escape and zoom preservation','fullscreen survives refresh','replay focus'],humanLiveAcceptance:'pending'};
  await fs.writeFile(path.join(output,'result.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
} catch(error) { if(page) { await page.screenshot({path:path.join(output,'failure.png'),fullPage:true}).catch(()=>{}); console.error(JSON.stringify({errors,requests:owner.requests.map(r=>({operation:r.operation,method:r.method})),ui:await (estate ?? page).locator('body').innerText().catch(()=> 'unavailable')})); } throw error; } finally {await app?.close();await browser?.close();observer.stop();owner.stop();identity.stop();}
