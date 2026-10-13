// Explicit opt-in only: creates an audit record, executes its read-only task,
// verifies governed write/readback, then retires the project. Never run in CI.
import assert from 'node:assert/strict';
import {_electron as electron} from 'playwright';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {desktopRoot} from '../src/paths.mjs';
if(!process.argv.includes('--write-verification'))throw new Error('Explicit --write-verification authorization required; this leaves an estate audit record.');
const output=path.join(desktopRoot,'.test-output');await mkdir(output,{recursive:true});
const env={...process.env,SFX_DESKTOP_USER_DATA:await mkdtemp(path.join(os.tmpdir(),'sfx-project-live-'))};
delete env.ELECTRON_RUN_AS_NODE;delete env.ELECTRON_DISABLE_SANDBOX;
const executablePath=process.env.SFX_DESKTOP_EXECUTABLE;
const app=await electron.launch({...(executablePath?{executablePath}:{}),args:executablePath?[]:[desktopRoot],env,chromiumSandbox:true,timeout:30000});
const receipts=[],reads=[],errors=[];let taskRun;
const projectId='desktop-projects-verification-'+new Date().toISOString().replace(/\D/g,'').slice(0,14),taskId=projectId+'-read';
try{
  const page=await app.firstWindow();page.on('pageerror',e=>errors.push(e.message));
  page.on('response',async res=>{
    if(res.url().includes('/api/desktop/projects/jobs/')){
      const job=await res.json().catch(()=>null);if(!job)return;
      if(job.state==='failed')console.log('PROJECT_JOB_FAILURE',JSON.stringify(job));
      if(job.result?.receipt&&!receipts.some(r=>r.writeRunId===job.result.writeRunId)){receipts.push(job.result);await writeFile(path.join(output,'projects-live-receipts.json'),JSON.stringify({projectId,taskId,receipts},null,2));}
      if(job.result?.source&&!reads.some(r=>r.source.runId===job.result.source.runId))reads.push(job.result);
    }
  });
  page.setDefaultTimeout(150000);
  page.on('response',async res=>{if(res.url().includes('/api/desktop/projects/') && res.status()>=400)console.log('PROJECT_HTTP_REFUSAL',res.status(),await res.text());});
  await page.locator('#workspace-status').filter({hasText:'User session available'}).waitFor();
  await page.locator('[data-view=projects]').click();
  const pm=page.locator('#projects');
  await pm.getByRole('button',{name:'+ New project',exact:true}).waitFor();
  await page.screenshot({path:path.join(output,'projects-live-portfolio.png')});
  await pm.getByRole('button',{name:'+ New project',exact:true}).click();
  await pm.getByLabel('Project ID',{exact:true}).fill(projectId);
  await pm.getByLabel('Project name',{exact:true}).fill('Desktop Projects verification');
  await pm.getByLabel('Workflow status',{exact:true}).selectOption('ACTIVE');
  await pm.getByLabel('Goal',{exact:true}).fill('User-authorized verification of the desktop project writer, receipt and readback. Retire after verification; retain this audit record.');
  await pm.getByRole('button',{name:'+ Initial task',exact:true}).click();
  await pm.getByLabel('Task ID',{exact:true}).fill(taskId);
  await pm.getByLabel('Description',{exact:true}).fill('Read current tracker from the desktop without changing task completion status.');
  await pm.getByLabel('Required outcome',{exact:true}).fill('Return project-tracker-result.v1 from a recorded owning run. This verification task remains OPEN.');
  await pm.getByLabel('Capability reference(s)',{exact:true}).fill('read-project-tracker');
  await pm.getByRole('button',{name:'Review changes',exact:true}).click();
  await pm.getByRole('heading',{name:'Review semantic change'}).waitFor();
  await page.screenshot({path:path.join(output,'projects-live-create-review.png')});
  await pm.locator('#pm-accept-limits').check();
  await pm.getByRole('button',{name:'Submit reviewed change'}).click();
  await pm.getByRole('heading',{name:'Command receipt and readback'}).waitFor();
  await pm.getByText('Command evidence',{exact:true}).click();
  await page.screenshot({path:path.join(output,'projects-live-create-receipt.png')});
  assert.equal(receipts.length,1);
  assert.equal(receipts[0].readback.tasks.find(t=>t.project_task_id===taskId).project_task_status,'OPEN');
  await pm.getByRole('button',{name:'Refresh live projects',exact:true}).click();
  await pm.getByRole('button',{name:'Desktop Projects verification',exact:true}).first().click();
  await pm.getByRole('button',{name:'Tasks & blockers',exact:true}).click();
  await pm.getByRole('button',{name:taskId,exact:true}).click();
  const admission=page.waitForResponse(r=>r.url().endsWith('/api/desktop/projects/attempt'));
  await pm.getByLabel('Task invocation JSON').fill(JSON.stringify({projectId,includeTasks:true}));
  await pm.getByRole('button',{name:'Run task attempt',exact:true}).click();
  const attempt=await (await admission).json();taskRun=attempt.run?.runId;assert(taskRun,JSON.stringify(attempt));
  await page.locator('#explorer iframe[id^=project-circuit]').waitFor();
  const frameId=await page.locator('#explorer iframe[id^=project-circuit]').getAttribute('id');
  const run=await page.evaluate(async id=>{
    for(let i=0;i<180;i++){const r=await fetch('/api/circuit/v1/runs/'+id);const state=await r.json();if(['completed','failed'].includes(state.state))return state;await new Promise(r=>setTimeout(r,500));}throw new Error('Owning task run did not complete');
  },taskRun);
  assert.equal(run.state,'completed');assert.equal(run.exitCode,0);
  const frame=page.locator('#'+frameId).contentFrame();
  await frame.locator('#capability').waitFor();
  await page.screenshot({path:path.join(output,'projects-live-task-circuit.png')});
  await page.locator('[data-view=projects]').click();
  await pm.getByRole('button',{name:'← Desktop Projects verification',exact:true}).click();
  await pm.getByRole('button',{name:'Overview',exact:true}).click();
  await pm.getByRole('button',{name:'Edit project',exact:true}).click();
  await pm.getByLabel('Workflow status',{exact:true}).selectOption('RETIRED');
  await pm.getByRole('button',{name:'Review changes',exact:true}).click();
  await pm.locator('#pm-accept-limits').check();
  await pm.getByRole('button',{name:'Submit reviewed change'}).click();
  await pm.getByRole('heading',{name:'Command receipt and readback'}).waitFor();
  assert.equal(receipts.length,2);
  const retired=receipts[1].readback;
  assert.equal(retired.projects.find(p=>p.project_id===projectId).project_status,'RETIRED');
  assert.equal(retired.tasks.find(t=>t.project_task_id===taskId).project_task_status,'OPEN');
  await page.locator('[data-view=explorer]').click();
  assert.equal(await page.locator('#'+frameId).count(),1,'Task circuit remains mounted across writer workflow');
  assert.deepEqual(errors,[]);
  const result={result:'PASS',projectId,taskId,retired:true,taskStatus:'OPEN',taskRun,writeRuns:receipts.map(r=>r.writeRunId),readbackRuns:receipts.map(r=>r.readbackRunId),initialCounts:reads[0]?.view.counts,initialProjectCount:reads[0]?.view.projects.length,initialTaskCount:reads[0]?.view.tasks.length,platform:process.platform,packaged:!!executablePath};
  await writeFile(path.join(output,'projects-live-verification.json'),JSON.stringify(result,null,2)+'\n');console.log(result);
}finally{await app.close();}
