// Generic transport for a sandboxed generated page. The host owns all requests.
import {graphsRead} from './observe-panel.js';
export const BRIDGE='sidefx-page-bridge.v1';
export const validRun=id=>typeof id==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
export function eventIdentity(e,runId){return (!e?.runId||e.runId===runId)&&Number.isSafeInteger(e?.cursor)&&e.cursor>0&&['sfx','sda'].some(prefix=>e.eventId===`urn:${prefix}-api:run-event:${runId}:${e.cursor}`);}
export async function readFrames(response,receive){
  if(!response.ok||!response.headers.get('content-type')?.startsWith('text/event-stream'))throw Object.assign(Error('Event stream unavailable'),{status:response.status});
  const reader=response.body.getReader(),decoder=new TextDecoder();let pending='';
  try{for(;;){const {done,value}=await reader.read();pending+=decoder.decode(value,{stream:!done});
    if(pending.length>8*1024*1024)throw Error('Event frame exceeds limit');
    pending=pending.replace(/\r\n/g,'\n');let at;
    while((at=pending.indexOf('\n\n'))>=0){const lines=pending.slice(0,at).split('\n');pending=pending.slice(at+2);
      const data=lines.filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
      if(data)await receive(lines.find(l=>l.startsWith('event:'))?.slice(6).trim()||'message',JSON.parse(data));}
    if(done){if(pending.trim()&&!pending.trim().startsWith(':'))throw Error('Incomplete event frame');return;}
  }}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export class PageRun {
  constructor({request=(...args)=>fetch(...args),send=()=>{},changed=()=>{},capabilityId,namespaceId,snapshotDigest}){
    Object.assign(this,{request,send,changed,capabilityId,namespaceId,snapshotDigest});this.id=null;this.cursor=0;this.seen=new Map();this.ended=false;this.pending=null;this.busy=false;this.held=false;
  }
  async json(path,init={}){
    const response=await this.request(path,{credentials:'same-origin',redirect:'error',cache:'no-store',...init});let value;
    try{value=await response.json();}catch{throw Error('Invalid API response');}
    if(!response.ok)throw Object.assign(Error(value?.error?.message||value?.error||`API request failed (${response.status})`),{status:response.status});return value;
  }
  async invoke(input){
    if(this.busy||this.id&&!this.ended)throw Error('Resume the admitted run before starting another');
    this.busy=true;this.changed();
    try{
      if(!this.pending){
        const query=new URLSearchParams({namespaceId:this.namespaceId,expectedSnapshotDigest:this.snapshotDigest});
        const scene=await this.json('/workspace/circuits/'+encodeURIComponent(this.capabilityId)+'/scenario?'+query);
        if(scene.capabilityId!==this.capabilityId||scene.snapshotDigest!==this.snapshotDigest)throw Error('Circuit snapshot changed; generate a new page');
        this.pending={key:crypto.randomUUID(),body:JSON.stringify({object:'capability',operation:'observe',subject:this.capabilityId,namespace:this.namespaceId,input})};
      }
      const admitted=await this.json('/workspace/runs',{method:'POST',headers:{'content-type':'application/json','idempotency-key':this.pending.key},body:this.pending.body});
      if(!validRun(admitted.runId))throw Error('Admission did not return a run identity');
      this.id=admitted.runId;this.pending=null;this.cursor=0;this.seen.clear();this.evidenceBytes=0;this.exit=null;this.ended=false;this.held=false;
      this.send({type:'admitted',runId:this.id});this.changed();
    }catch(error){
      // A definitive admission refusal permits corrected input. An uncertain
      // transport/server answer retains the exact key and payload for retry.
      if(error.status>=400&&error.status<500&&![408,429].includes(error.status))this.pending=null;
      throw error;
    }finally{this.busy=false;this.changed();}
    return this.follow();
  }
  async receive(e){
    if(!eventIdentity(e,this.id))throw Error('Run event identity mismatch');
    const serialized=JSON.stringify(e);
    if(this.seen.has(e.cursor)){if(this.seen.get(e.cursor)!==serialized)throw Error('Conflicting duplicate receipt');return;}
    if(e.cursor!==this.cursor+1||e.truncated||e.payload?.truncated)throw Error('Execution evidence has a cursor gap or truncation');
    if(this.seen.size>=100000||(this.evidenceBytes||0)+serialized.length>32*1024*1024)throw Error('Execution evidence exceeds the page capture bound');
    let graph=null;
    if(e.kind==='graph.captured'||e.kind==='execution-graph-captured.v1'||e.payload?.observationType==='execution-graph-captured.v1'){
      graph=e.payload;
      if(!Array.isArray(graph?.cells)||!Array.isArray(graph?.edges)){
        const root=graph?.rootExecutionId;
        // One graph read answers every graph the run captured, each under its own root (observe-panel.js graphsRead).
        this.graphs??=new Map();
        if(!this.graphs.has(root))for(const[r,g]of graphsRead(await this.json(`/workspace/runs/${this.id}/graph${root?'?rootExecutionId='+encodeURIComponent(root):''}`)))this.graphs.set(r,g);
        graph=root?this.graphs.get(root)??null:this.graphs.size===1?[...this.graphs.values()][0]:null;
        if(root&&!graph&&this.graphs.size)throw Error('Captured graph root mismatch');
      }
      if(graph?.observationType!=='execution-graph-captured.v1'||!Array.isArray(graph.cells)||!Array.isArray(graph.edges))throw Error('Captured execution graph unavailable');
    }
    this.seen.set(e.cursor,serialized);this.evidenceBytes=(this.evidenceBytes||0)+serialized.length;this.cursor=e.cursor;this.send({type:'record',event:{...e,runId:this.id},graph});
    if(e.kind==='run.exited')this.exit=e.payload;
  }
  async follow(){
    if(!validRun(this.id)||this.busy)throw Error('No resumable run selected');this.busy=true;this.changed();this.controller?.abort();this.controller=new AbortController();
    if(this.held){this.cursor=0;this.seen.clear();this.evidenceBytes=0;this.exit=null;this.held=false;this.send({type:'admitted',runId:this.id});}
    try{
      let terminal=false;
      const response=await this.request(`/workspace/runs/${this.id}/events/stream?after=${this.cursor}`,{credentials:'same-origin',redirect:'error',signal:this.controller.signal});
      await readFrames(response,async(kind,e)=>{
        if(kind==='session-ended')throw Error('Observation session check ended the stream. Resume this run.');
        if(kind==='gap')throw Error('Live evidence gap');
        if(kind==='end'){if(e.runId!==this.id||!Number.isSafeInteger(e.cursor)||e.cursor!==this.cursor)throw Error('End frame run or cursor mismatch');terminal=true;return;}
        await this.receive(e);
      });
      if(!terminal)throw Error('Stream disconnected before the terminal frame');
      if(!this.exit){let page;do{
        const before=this.cursor;page=await this.json(`/workspace/runs/${this.id}/events?after=${before}`);
        if(page.runId!==this.id||!Array.isArray(page.events))throw Error('Retained evidence identity mismatch');
        for(const e of page.events)await this.receive(e);
        if(page.hasMore&&this.cursor<=before)throw Error('Retained cursor did not advance');
      }while(page.hasMore);}
      if(!this.exit)throw Error('Run exit receipt missing');
      const state=await this.json('/workspace/runs/'+this.id);
      if(state.runId!==this.id||!['completed','failed'].includes(state.state))throw Error('Stored terminal run state unavailable; resume observation');
      const output=state.output?.available?await this.json(`/workspace/runs/${this.id}/output`):null;
      this.ended=true;this.send({type:'result',runId:this.id,state,output});return {state,output};
    }catch(error){
      if(error.status===401||error.status===403){this.held=true;this.seen.clear();this.evidenceBytes=0;this.send({type:'reset'});this.changed('Sign in to resume the existing run.');}
      else{this.held=true;this.send({type:'held',message:error.message});}
      throw error;
    }finally{this.busy=false;this.changed();}
  }
  dispose(){this.controller?.abort();}
}
export async function verifyPage(page){
  if(page?.contractId!=='invocable-scenario-page.v1'||page.status!=='RENDERED'||page.bridgeContract!==BRIDGE||
    typeof page.html!=='string'||page.html.length>4194304||!page.capabilityId||!/^sha256:[0-9a-f]{64}$/.test(page.rendererDigest||''))throw Error('Invocable page contract required');
  const bytes=new TextEncoder().encode(page.html);if(bytes.length>4194304)throw Error('Page exceeds 4 MiB');
  const digest='sha256:'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==page.contentDigest)throw Error('Page byte digest mismatch');return page;
}
