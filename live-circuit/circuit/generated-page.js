import {PageRun,BRIDGE,verifyPage,validRun} from './generated-page-session.mjs';
const $=id=>document.getElementById(id);let page=null,port=null,run=null,ready=false,preparing=false,pendingInput=null,generation=0;
const status=text=>{$('status').textContent=text;};
function buttons(){const active=preparing||run?.busy;$('invoke').disabled=!ready||active||Boolean(run?.id&&!run.ended&&!run.pending);$('resume').disabled=!run?.id||active||run.ended;$('open').disabled=active;$('file').disabled=active;}
const send=m=>port?.postMessage(m);
async function get(path){const r=await fetch(path,{credentials:'same-origin',redirect:'error',cache:'no-store'});if(r.status===401){$('sign-in').hidden=false;throw Error('Sign in to open this page.');}if(!r.ok)throw Error('Read unavailable ('+r.status+')');return r.json();}
async function open(value){
  const serial=++generation;value=await verifyPage(value);if(serial!==generation)return;
  const parsed=new DOMParser().parseFromString(value.html,'text/html');const scene=JSON.parse(parsed.getElementById('scene-data')?.textContent||'null');
  if(scene?.capabilityId!==value.capabilityId||scene.snapshotDigest!==value.snapshotDigest||scene.presentationDigest!==value.presentationDigest||scene.namespaceId!=='sidefx:capabilities')throw Error('Page selection identity mismatch');
  run?.dispose();port?.close();page=value;ready=false;pendingInput=null;delete document.body.dataset.runId;buttons();
  $('selected').textContent=value.capabilityId;status('Opening verified page · '+value.contentDigest);
  const iframe=$('page');
  iframe.onload=()=>{
    if(serial!==generation)return;
    const channel=new MessageChannel();port=channel.port1;
    port.onmessage=({data:m})=>{
      if(serial!==generation)return;
      if(m?.type==='ready'&&m.capabilityId===page.capabilityId&&m.snapshotDigest===page.snapshotDigest){ready=true;status('Ready. Invoke submits exactly this capability using your signed-in session.');buttons();}
      if(m?.type==='prepared-input'&&pendingInput&&m.requestId===pendingInput.id){const pending=pendingInput;pendingInput=null;clearTimeout(pending.timer);m.error?pending.reject(Error(m.error)):pending.resolve(m.input);}
      // No child message can admit, select or read a run. Host controls own those actions.
    };port.start();iframe.contentWindow.postMessage({contractId:BRIDGE,type:'connect'},'*',[channel.port2]);
  };
  run=new PageRun({capabilityId:value.capabilityId,namespaceId:scene.namespaceId,snapshotDigest:value.snapshotDigest,send,
    changed:message=>{if(message)status(message);if(run?.id)document.body.dataset.runId=run.id;buttons();}});
  // Enforce the network boundary even for a locally supplied receipt. The original
  // bytes were verified above; this host-owned policy only narrows execution rights.
  iframe.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data: blob:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'; frame-src \'none\'">'+value.html;
}
async function openRun(id){if(!validRun(id))throw Error('Enter a valid page-generation run ID');const state=await get('/workspace/runs/'+id);if(state.state!=='completed'||!state.output?.available)throw Error('Page generation has not completed');await open(await get('/workspace/runs/'+id+'/output'));const u=new URL(location.href);u.searchParams.set('run',id);history.replaceState(null,'',u);}
$('open').onclick=()=>openRun($('render-run').value.trim()).catch(e=>status(e.message));
$('file').onchange=async()=>{try{const file=$('file').files[0];if(!file||file.size>6*1024*1024)throw Error('A page receipt under 6 MiB is required');await open(JSON.parse(await file.text()));}catch(e){status(e.message);}};
$('invoke').onclick=async()=>{
  if(!ready||preparing||run.busy)return;preparing=true;buttons();
  try{
    const input=run.pending?undefined:await new Promise((resolve,reject)=>{const id=crypto.randomUUID();pendingInput={id,resolve,reject,timer:setTimeout(()=>{pendingInput=null;reject(Error('Page input did not answer'));},10000)};send({type:'prepare-input',requestId:id});});
    status('Checking the selected circuit and submitting your input…');await run.invoke(input);status('Run '+run.id+' completed. The page shows its actual result and retained replay.');
  }catch(e){status(e.message+(run.id?' Run '+run.id+'; use Resume observation.':run.pending?' Admission response uncertain. Invoke again to reuse the same admission key.':''));if(e.status===401)$('sign-in').hidden=false;}
  finally{preparing=false;buttons();}
};
$('resume').onclick=async()=>{try{status('Resuming run '+run.id);await run.follow();status('Run '+run.id+' observed.');}catch(e){status(e.message);}finally{buttons();}};
const initial=new URL(location.href).searchParams.get('run');if(initial){$('render-run').value=initial;openRun(initial).catch(e=>status(e.message));}
window.addEventListener('pagehide',()=>{run?.dispose();port?.close();});
