import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {desktopRoot} from '../src/paths.mjs';
import {createProjectService} from '../src/project-service.mjs';
import {fixture,authorityFixture} from './project-fixture.mjs';
import {projectFields,taskFields} from '../../live-circuit/circuit/places/project-model.mjs';
import {verifiedSession} from './session-fixture.mjs';

const principalA='11111111-1111-4111-8111-111111111111',principalB='22222222-2222-4222-8222-222222222222';

// Only this test intercepts the local adapter. No fixture mode ships in the app.
let document=fixture(),writes=0,reads=0,admissions=0;
const runs=new Map(),authority=authorityFixture();
const response=value=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});
const request=async(url,init)=>{
  const route=new URL(url).pathname;
  if(route.endsWith('/circuits'))return response({capabilities:[{capabilityId:'read-project-tracker'}]});
  if(init.method==='POST'){
    const {subject,input}=JSON.parse(init.body),runId=crypto.randomUUID();let output;
    if(subject==='read-project-tracker'){reads++;output=structuredClone(document);if(input?.projectId){output.projects=output.projects.filter(p=>p.project_id===input.projectId);output.tasks=output.tasks.filter(t=>t.project_id===input.projectId);output.status=output.projects.length?'READ':'NO_MATCH';}}
    else if(subject==='read-harness-authoring-state')output=structuredClone(authority);
    else if(subject==='apply-declared-change'){
      writes++;const p=input.payload;let project=document.projects.find(x=>x.project_id===p.project.projectId);
      if(!project){project={project_id:p.project.projectId};document.projects.push(project);document.summary.projects++;}
      for(const [k,v] of Object.entries(p.project))project[projectFields[k]]=v;
      for(const t of p.tasks){let task=document.tasks.find(x=>x.project_task_id===t.projectTaskId);if(!task){task={project_id:p.project.projectId};document.tasks.push(task);document.summary.tasks++;}for(const [k,v] of Object.entries(t))task[taskFields[k]]=v;}
      project.task_count=document.tasks.filter(t=>t.project_id===project.project_id).length;
      output={contractId:'declared-change-receipt.v1',changeKind:'project-tracking',mode:'install',disposition:'COMMITTED',authorityDigest:authority.authorityContentDigest,parametersDigest:'sha256:fixture'};
    }else throw new Error('Unexpected fixture capability '+subject);
    admissions++;runs.set(runId,{subject,output});return response({runId,state:'executing'});
  }
  const runId=route.split('/')[3],r=runs.get(runId);assert(r,'Unknown fixture run');
  return response(route.endsWith('/output')?r.output:{runId,state:'completed',exitCode:0,capability:{subject:r.subject},output:{available:true}});
};
const service=await createProjectService({getConnection:()=>({endpoint:'https://fixture.invalid',token:'test'}),request,pollMs:0});
const output=path.join(desktopRoot,'.test-output');await mkdir(output,{recursive:true});
const profile=await mkdtemp(path.join(os.tmpdir(),'sfx-projects-'));
const env={...process.env,SFX_DESKTOP_USER_DATA:profile,SFX_SESSION_HOME:path.join(profile,'empty'),SFX_API_CONFIG:path.join(profile,'empty.json')};
delete env.ELECTRON_RUN_AS_NODE;delete env.ELECTRON_DISABLE_SANDBOX;delete env.SFX_API_ENDPOINT;
const executablePath=process.env.SFX_DESKTOP_EXECUTABLE;
const app=await electron.launch({...(executablePath?{executablePath}:{}),args:executablePath?[]:[desktopRoot],env,chromiumSandbox:true});
const errors=[];let page;
try{
  page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));
  // Projects at its address under the one shell, the session answered as a verified one by the test's own IPC fixture.
  await page.waitForURL(u=>u.protocol==='http:',{waitUntil:'load'});
  await verifiedSession(app,{principalId:principalA});
  await page.route('**/api/desktop/projects/**',async route=>{
    const req=route.request();let status,body;
    try{({status,body}=await service.handle(req.method(),new URL(req.url()),req.method()==='POST'?req.postDataJSON():undefined));}
    catch(e){status=e.status||500;body={error:e.message,detail:e.detail};}
    await route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  });
  const pm=page.locator('#projects');
  await page.goto(new URL('/circuit/projects/portfolio',page.url()).href);
  // Opening the page reads nothing: the tracker's reader is a capability run, admitted only when the person asks.
  await pm.getByRole('button',{name:'Refresh live',exact:true}).waitFor();
  assert.equal(admissions,0,'Opening Projects admits no reader run');
  await pm.getByRole('button',{name:'Refresh live',exact:true}).click();
  await pm.locator('.pm-metric strong').filter({hasText:/^23$/}).waitFor();
  assert.deepEqual(await pm.locator('.pm-metric strong').allTextContents(),['3','23','8','3']);
  assert.match(await pm.locator('.pm-legend').innerText(),/IN PROGRESS 4/);
  await page.screenshot({path:path.join(output,'projects-portfolio.png')});
  await pm.getByRole('button',{name:'Objective-agent full reliance',exact:true}).first().click();
  await pm.getByRole('button',{name:'Tasks & blockers',exact:true}).click();
  assert.equal(await pm.locator('.pm-task-card').count(),10);
  await page.screenshot({path:path.join(output,'projects-board.png')});
  await pm.getByRole('button',{name:'oa-tracker-loop-proven',exact:true}).click();
  const admissionsBefore=admissions;
  await pm.getByRole('button',{name:'Resolve recorded run',exact:true}).click();
  await pm.getByRole('heading',{name:'RUN_REFERENCE_NOT_RESOLVED'}).waitFor();
  assert.equal(admissions,admissionsBefore,'Historical idempotency reference must not start a run');
  await pm.getByText('Exact recorded evidence',{exact:true}).click();
  assert.match(await pm.innerText(),/childStatus NO_MATCH/);
  assert.equal(await pm.locator('.pm-field').filter({has:page.locator('dt',{hasText:'Assigned task actor'})}).locator('dd').innerText(),'Not supplied');
  await page.screenshot({path:path.join(output,'projects-task-evidence.png')});
  // A task's attempt opens its run in Explorer, in a new window at the run's address.
  const opened=app.waitForEvent('window');
  await pm.getByRole('button',{name:'Run task attempt',exact:true}).click();
  const runWindow=await opened;
  await runWindow.waitForURL(u=>new URL(u).pathname==='/circuit/explorer' && new URL(u).searchParams.has('run'));
  const attempted=new URL(runWindow.url()).searchParams;
  assert(runs.has(attempted.get('run')),'The window opens the run the attempt admitted');
  assert.equal(attempted.get('capability'),runs.get(attempted.get('run')).subject,'at its capability');
  await runWindow.close();
  await pm.getByRole('button',{name:'← Objective-agent full reliance',exact:true}).click();
  await pm.getByRole('button',{name:'oa-u4',exact:true}).click();
  await pm.getByRole('button',{name:'Edit task',exact:true}).click();
  await pm.getByLabel('Description',{exact:true}).fill('Reviewed desktop fixture change');
  await pm.getByRole('button',{name:'Review changes',exact:true}).click();
  await pm.getByRole('heading',{name:'Review semantic change'}).waitFor();
  assert.match(await pm.locator('.diff').innerText(),/Reviewed desktop fixture change/);
  document.tasks.find(t=>t.project_task_id==='oa-u4').modified_date='concurrent-change';
  await pm.locator('#pm-accept-limits').check();
  await pm.getByRole('button',{name:'Submit reviewed change'}).click();
  await pm.getByRole('heading',{name:'PROJECT_STALE_BASIS'}).waitFor();
  assert.equal(writes,0);
  await pm.getByRole('button',{name:'Back to draft'}).click();
  assert.equal(await pm.getByLabel('Description',{exact:true}).inputValue(),'Reviewed desktop fixture change');
  await pm.getByRole('button',{name:'Refresh live',exact:true}).click();
  await pm.getByRole('button',{name:'Rebase draft on current reading'}).click();
  await pm.getByRole('button',{name:'Review changes',exact:true}).click();
  await pm.locator('#pm-accept-limits').check();
  await page.screenshot({path:path.join(output,'projects-review.png')});
  await pm.getByRole('button',{name:'Submit reviewed change'}).click();
  await pm.getByRole('heading',{name:'Command receipt and readback'}).waitFor();
  assert.equal(writes,1);
  await pm.getByText('Command evidence',{exact:true}).click();
  assert.match(await pm.innerText(),/COMMITTED_AND_READ_BACK/);
  const receiptFile=path.join(output,'project-fixture-receipt.json');
  await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},receiptFile);
  await pm.getByRole('button',{name:'Export receipt…',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#projects .primary')?.disabled);
  // Wait for the native write, not a presumed filesystem delay.
  for(let n=0;;n++){try{assert.equal(JSON.parse(await readFile(receiptFile,'utf8')).receipt.disposition,'COMMITTED');break;}catch(e){if(n>50)throw e;await new Promise(r=>setTimeout(r,50));}}
  await pm.getByRole('button',{name:'Refresh live projects',exact:true}).click();
  await pm.getByRole('button',{name:'+ New project',exact:true}).click();
  await pm.getByLabel('Project ID',{exact:true}).fill('desktop-fixture-project');
  await pm.getByLabel('Project name',{exact:true}).fill('Desktop fixture project');
  await pm.getByRole('button',{name:'+ Initial task',exact:true}).click();
  await pm.getByLabel('Task ID',{exact:true}).fill('desktop-fixture-task');
  await pm.getByLabel('Description',{exact:true}).fill('Initial test task');
  await pm.getByRole('button',{name:'Review changes',exact:true}).click();
  await pm.locator('#pm-accept-limits').check();
  await pm.getByRole('button',{name:'Submit reviewed change'}).click();
  await pm.getByRole('heading',{name:'Command receipt and readback'}).waitFor();
  assert.equal(writes,2);
  assert.equal(document.tasks.at(-1).project_task_status,'OPEN');
  const snapshotFile=process.env.SFX_PROJECT_SNAPSHOT || path.join(output,'import-projects.json');
  if(!process.env.SFX_PROJECT_SNAPSHOT)await writeFile(snapshotFile,JSON.stringify({contract:'sidefx.project-snapshot.v1',document:fixture(),source:{kind:'live',runId:'unverified-imported-reference',readAt:'2026-10-13T12:00:00Z'}}));
  await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},snapshotFile);
  await pm.getByRole('button',{name:'Open snapshot…',exact:true}).click();
  await pm.locator('.pm-source').filter({hasText:'Imported snapshot'}).waitFor();
  assert.deepEqual(await pm.locator('.pm-metric strong').allTextContents(),['3','23','8','3']);
  if(!process.env.SFX_PROJECT_SNAPSHOT){await pm.getByText('Read provenance',{exact:true}).click();assert.match(await pm.innerText(),/unverified-imported-reference/);}
  await pm.getByRole('button',{name:'+ New project',exact:true}).click();
  assert.equal(await pm.getByRole('button',{name:'Review changes',exact:true}).isDisabled(),true);

  // The session ends while the person drafts: the shell's sign-in sheet stands over the page, which keeps the draft.
  // A sign-in of the same principal keeps the page and the draft, reading and writing nothing until the person reads
  // the tracker again; a sign-in of another principal loads the page again, the draft gone. Sign-in is answered by
  // the test's own IPC fixture: no credentials, no remote writes.
  await pm.getByRole('button',{name:'Refresh live',exact:true}).click();
  await pm.getByRole('button',{name:'Objective-agent full reliance',exact:true}).first().click();
  await pm.getByRole('button',{name:'Edit project',exact:true}).click();
  await pm.getByLabel('Goal',{exact:true}).fill('Keep this local draft through verification');
  const signIn=async principalId=>{
    await app.evaluate(({ipcMain,app:electronApp},principalId)=>{ ipcMain.removeHandler('desktop:login');
      ipcMain.handle('desktop:login',async()=>({ok:true,value:{state:'session-available',endpoint:'https://api-staging.sidefx.io',principalId,verified:true,
        expiresAt:new Date(Date.now()+3600000).toISOString(),platform:process.platform,release:electronApp.getVersion()}})); },principalId);
    await app.evaluate(({BrowserWindow})=>{ for(const w of BrowserWindow.getAllWindows()) w.webContents.send('desktop:session-required',{state:'session-expired',reason:'SESSION_EXPIRED'}); });
    const sheet=page.locator('[data-pp-form="sign-in"]');
    await sheet.waitFor();
    await sheet.locator('[name=username]').fill('fixture-person');
    await sheet.locator('[name=password]').fill('fixture-only');
    await sheet.locator('button[type=submit]').click();
  };
  const readsBeforePause=reads,writesBeforePause=writes;
  await page.evaluate(()=>{ window.keptPage=true; });
  await signIn(principalA);
  await page.locator('[data-pp-form="sign-in"]').waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>window.keptPage),true,'A sign-in of the same principal keeps the page');
  await pm.getByRole('heading',{name:'Reopen your projects',exact:true}).waitFor();
  assert.equal(reads,readsBeforePause,'Reauthentication cannot automatically invoke the project reader');
  assert.equal(writes,writesBeforePause,'Reauthentication cannot replay a write');
  assert.equal(await pm.getByRole('button',{name:'Objective-agent full reliance',exact:true}).count(),0,'Protected project names stay hidden until an access recheck');
  await pm.getByRole('button',{name:'Refresh live',exact:true}).click();
  await pm.getByLabel('Goal',{exact:true}).waitFor();
  assert.equal(await pm.getByLabel('Goal',{exact:true}).inputValue(),'Keep this local draft through verification');
  await signIn(principalB);
  await page.waitForFunction(()=>window.keptPage!==true);
  await pm.getByRole('button',{name:'Refresh live',exact:true}).waitFor();
  assert.equal(await pm.getByLabel('Goal',{exact:true}).count(),0,'A sign-in of another principal leaves none of the draft');
  assert.equal(reads,readsBeforePause+1,'and reads nothing until the person asks');
  assert.deepEqual(errors,[]);
  const result={result:'PASS',platform:process.platform,packaged:!!executablePath,fixtureWrites:writes,liveEstateWrites:0,reads,checks:['portfolio counts','board','canonical evidence and null actor','unresolved run without admission','no reader run on opening','task attempt opening its run in a new window','stale draft and explicit rebase','semantic receipt/readback and export','create project with initial OPEN task','native snapshot import without write authority','same-principal sign-in keeps the draft without reads or writes','a sign-in of another principal loads the page again']};
  await writeFile(path.join(output,'projects-desktop-verification.json'),JSON.stringify(result,null,2)+'\n');console.log(result);
}catch(e){if(page){await page.screenshot({path:path.join(output,'projects-failure.png')}).catch(()=>{});await writeFile(path.join(output,'projects-failure.txt'),await page.locator('body').innerText()).catch(()=>{});}throw e;}finally{await app.close();}
