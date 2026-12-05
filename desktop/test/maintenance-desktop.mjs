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
  // The person's camera (views.json camera, blocks/camera.json): the view box the circuit shows, whether the canvas
  // still fits itself to the chips shown (its viewBox animation), the zoom it says, and the drawing's point under a
  // place on the page.
  const cameraBar=page.locator('[data-camera]'),readout=cameraBar.locator('output[data-camera-zoom]');
  const cameraAct=name=>cameraBar.locator('[data-camera-act="'+name+'"]');
  const shown=()=>page.evaluate(()=>{ const s=document.querySelector('#cm-map svg.cm-circuit'),v=s.viewBox.animVal;
    return {x:v.x,y:v.y,w:v.width,h:v.height,glides:Boolean(s.querySelector(':scope > animate[attributeName=viewBox]')),scale:s.getScreenCTM().a,box:s.getAttribute('viewBox')}; });
  // At the top of the page, where the circuit, every chip of it and the camera's controls stand against the window
  // above the console's status line, which stays at the window's foot.
  const atTop=()=>page.evaluate(()=>{ scrollTo(0,0);
    const s=document.querySelector('#cm-map svg.cm-circuit').getBoundingClientRect(),bar=document.querySelector('[data-camera]');
    const c=bar && !bar.hidden ? bar.getBoundingClientRect() : null,status=document.querySelector('#status').getBoundingClientRect();
    const out=[...document.querySelectorAll('#cm-map svg.cm-circuit .cm-f-chip')].map(f=>f.getBoundingClientRect())
      .filter(f=>f.left<s.left-0.5 || f.top<s.top-0.5 || f.right>s.right+0.5 || f.bottom>s.bottom+0.5).length;
    return {circuit:Math.round(s.bottom),camera:c ? Math.round(c.bottom) : null,view:Math.round(Math.min(document.documentElement.clientHeight,status.top)),out}; });
  const seenWhole=async label=>{ const w=await atTop();
    assert(w.circuit<=w.view,label+': at the top of the page the whole circuit stands in the window, above its status line ('+w.circuit+' of '+w.view+'px)');
    assert(w.camera===null || w.camera<=w.view,label+': and so does its camera ('+w.camera+' of '+w.view+'px)');
    assert.equal(w.out,0,label+': every chip stands on the canvas'); };
  const pointOf=(x,y)=>page.evaluate(([x,y])=>{ const s=document.querySelector('#cm-map svg.cm-circuit');
    const p=new DOMPoint(x,y).matrixTransform(s.getScreenCTM().inverse()); return {x:p.x,y:p.y}; },[x,y]);
  const close=(a,b,label,eps=0.01)=>assert(Math.abs(a-b)<=eps*Math.max(1,Math.abs(b)),label+': '+a+' is not '+b);
  const zoomSays=async n=>assert.match(await readout.textContent(),said('camera-zoom',{n}),'The camera says '+n+'%');
  const changed=async (was,label)=>{ await page.waitForFunction(w=>{ const v=document.querySelector('#cm-map svg.cm-circuit')?.viewBox.animVal;
    return v && [v.x,v.y,v.width,v.height].join(' ')!==w; },[was.x,was.y,was.w,was.h].join(' '),{timeout:3000}).catch(()=>assert.fail(label)); return shown(); };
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
    const P=V.views[look].camera;
    // Every look offers full screen; a look that holds a camera offers its zoom besides.
    assert(await cameraAct('screen').isVisible(),look+' offers full screen');
    assert.equal(await readout.isVisible(),Boolean(P),look+(P ? ' offers' : ' offers no')+' camera');
    // A look newly drawn opens fitted, whatever the last one was zoomed to, and every circuit is seen whole.
    if(P) await zoomSays(100);
    await seenWhole(look);
    if(look==='estate') {
      const fitted=await shown();
      assert(fitted.glides,'Fitted, the estate glides out to take in each chip as it appears');
      // At rest, every chip shown, the fitted canvas holds the whole drawing.
      fitted.box.split(' ').map(Number).forEach((v,i)=>close([fitted.x,fitted.y,fitted.w,fitted.h][i],v,'Fitted at rest, the estate shows its whole drawing'));
      await cameraAct('in').click();
      let b=await changed(fitted,'Zoom in moves the camera');
      close(fitted.w/b.w,P.step,'Zoom in multiplies the zoom by the view\'s step');
      assert(!b.glides,'Held, the camera stops the canvas fitting itself');
      await zoomSays(Math.round(P.step*100));
      // Ctrl and the wheel, or a pinch, zoom about the pointer: the drawing's point under it stays under it.
      const r=await circuit.boundingBox(),px=r.x+r.width*0.3,py=r.y+r.height*0.4,before=await pointOf(px,py);
      await page.mouse.move(px,py);
      await page.keyboard.down('Control');await page.mouse.wheel(0,-100);await page.keyboard.up('Control');
      const wheeled=await changed(b,'Ctrl and the wheel zoom');
      close(b.w/wheeled.w,Math.exp(P.wheel*100),'The wheel turned up zooms in at the view\'s rate');
      const after=await pointOf(px,py);
      close(after.x,before.x,'The point under the pointer stays across');close(after.y,before.y,'The point under the pointer stays down');
      // The wheel alone scrolls the page and leaves the camera where it is.
      await page.mouse.wheel(0,40);await page.waitForTimeout(150);
      const scrolled=await shown();
      assert.deepEqual([scrolled.x,scrolled.y,scrolled.w],[wheeled.x,wheeled.y,wheeled.w],'The wheel alone does not zoom');
      await page.evaluate(()=>scrollTo(0,0));
      // A drag pans the drawing, from a part's link too, and opens nothing.
      const from=await page.evaluate(()=>{ const s=document.querySelector('#cm-map svg.cm-circuit').getBoundingClientRect();
        for(const a of document.querySelectorAll('#cm-map svg.cm-circuit a.cm-hit')) { const h=a.getBoundingClientRect(),x=h.x+h.width/2,y=h.y+h.height/2;
          if(h.width>8 && x>s.left+150 && x<s.right-150 && y>s.top+100 && y<s.bottom-100) return {x,y}; } return null; });
      assert(from,'A part of the zoomed estate stands on the canvas');
      const at=page.url(),panFrom=await shown();
      await page.mouse.move(from.x,from.y);await page.mouse.down();await page.mouse.move(from.x+120,from.y+60,{steps:6});await page.mouse.up();
      const panned=await changed(panFrom,'A drag pans');
      close(panned.x,panFrom.x-120/panFrom.scale,'The drag moves the drawing across with the pointer');
      close(panned.y,panFrom.y-60/panFrom.scale,'The drag moves the drawing down with the pointer');
      close(panned.w,panFrom.w,'A drag keeps the zoom');
      await page.waitForTimeout(200);
      assert.equal(page.url(),at,'A drag opens nothing');
      // From the keyboard, on the canvas: an arrow moves the view that way, - zooms out, 0 fits, + zooms in.
      await page.locator('#cm-map').focus();
      await page.keyboard.press('ArrowLeft');
      const left=await changed(panned,'An arrow pans');
      close(left.x,panned.x-P.pan/panned.scale,'ArrowLeft shows what is to the left, by the view\'s pan');
      await page.keyboard.press('-');
      const out=await changed(left,'- zooms out');
      close(left.w/out.w,1/P.step,'- divides the zoom by the step');
      // Fit brings the whole canvas back into view from wherever the page was scrolled.
      await page.evaluate(()=>scrollTo(0,400));
      await page.keyboard.press('0');
      await zoomSays(100);
      const inView=await page.evaluate(()=>{ const r=document.querySelector('#cm-map svg.cm-circuit').getBoundingClientRect(); return [r.top,r.bottom,Math.min(document.documentElement.clientHeight,document.querySelector('#status').getBoundingClientRect().top)]; });
      assert(inView[0]>=0 && inView[1]<=inView[2],'Fit brings the whole canvas into view ('+inView.map(Math.round).join(', ')+')');
      const again=await shown();
      assert(again.glides,'Fit gives the canvas its own fit back');
      assert.deepEqual([again.x,again.y,again.w,again.h],[fitted.x,fitted.y,fitted.w,fitted.h],'Fit shows the drawing as the canvas fitted it');
      assert(await cameraAct('fit').isDisabled(),'Fitted, Fit cannot act');
      assert.equal(await cameraAct('fit').getAttribute('title'),C.words['camera-fitted'],'and says why');
      await page.keyboard.press('+');
      await zoomSays(Math.round(P.step*100));
    }
    // The scenario circuit blueprint stands at one scale at most: on a canvas narrower than that, it is drawn smaller
    // to fit, whole, and nothing scrolls across.
    if(look==='wide') {
      await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1100,800));
      await page.waitForFunction(()=>innerWidth<1100);
      const fit=await page.evaluate(()=>{ const map=document.querySelector('#cm-map'),f=map.querySelector('.cm-circuit-frame'),s=f.querySelector('svg.cm-circuit');
        const r=s.getBoundingClientRect(),fr=f.getBoundingClientRect();
        return {display:Number(s.getAttribute('width')),frame:f.clientWidth,across:[map.scrollWidth-map.clientWidth,f.scrollWidth-f.clientWidth],
          left:r.left-fr.left,right:fr.right-r.right,height:r.height,view:innerHeight}; });
      assert(fit.display>fit.frame,'At its one scale the drawing ('+fit.display+'px) is wider than this canvas ('+fit.frame+'px)');
      assert.deepEqual(fit.across,[0,0],'The scenario circuit blueprint fits its canvas: nothing scrolls across');
      assert(fit.left>=-0.5 && fit.right>=-0.5,'The whole circuit stands inside its frame');
      await seenWhole('The scenario circuit blueprint on a narrow canvas');
      // Its camera zooms into the fitted blueprint, and Fit gives its whole box back.
      const whole=await shown();
      await cameraAct('in').click();
      const closer=await changed(whole,'Zoom in on the scenario circuit blueprint');
      close(whole.w/closer.w,P.step,'Zoom in multiplies the blueprint\'s zoom by its step');
      await cameraAct('fit').click();
      await zoomSays(100);
      const back=await shown();
      assert.deepEqual([back.x,back.y,back.w,back.h],[whole.x,whole.y,whole.w,whole.h],'Fit shows the whole blueprint again');
      await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1600,1000));
      await page.waitForFunction(()=>innerWidth>=1500);
    }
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
  // Seek into the run, without changing view or waiting for another read. The camera holds while the estate is
  // drawn again: a chip appearing changes the drawing, not where the person is looking.
  const unheld=await shown();
  await cameraAct('in').click();
  const held=await changed(unheld,'Zoom in before the estate is drawn again');
  const drawnBefore=await circuit.elementHandle();
  await seekTo(12000);
  await nested.waitFor();
  assert(await drawnBefore.evaluate(s=>!s.isConnected),'The estate was drawn again');
  const holding=await shown();
  assert.deepEqual([holding.x,holding.y,holding.w,holding.h,holding.glides],[held.x,held.y,held.w,held.h,false],'The camera holds across a redraw');
  await cameraAct('fit').click();
  await zoomSays(100);
  assert((await shown()).glides,'Fit gives the redrawn estate its own fit back');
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
  // Full screen, in every look and in the estate home, as the shell holds the console: in its frame, which may put
  // the canvas on the whole screen and gains nothing else by it. The canvas and its controls stand alone on the
  // window, the canvas filling it and every circuit whole on it, until the control, F or Esc returns them to the
  // console. A part opened from the canvas returns them too, and its level opens beneath the circuit.
  await page.goto(new URL('/',page.url()).href);
  await page.locator('#auth-local').click();
  await page.locator('#workspace-status').filter({hasText:'Disconnected'}).waitFor();
  await page.locator('[data-view=explorer]').click();
  const holder=page.locator('#explorer-frame');
  assert.equal(await holder.getAttribute('allow'),'fullscreen','The console\'s frame may put its canvas on the whole screen, and gains nothing else');
  const framed=async query=>{
    const f=await (await holder.elementHandle()).contentFrame(),went=page.waitForEvent('framenavigated',x=>x===f);
    await holder.evaluate((n,src)=>{ n.src=src; },'/circuit/explorer'+query);
    await went;
    await f.waitForLoadState('load');
    await f.locator('#cm-map .cm-circuit-frame, #cm-map .cm-empty').first().waitFor();
    return f;
  };
  const screenAct=(f,name)=>f.locator('[data-camera] [data-camera-act="'+name+'"]');
  // Where the canvas and its controls stand: on the screen or not, the window the frame's document has, the canvas
  // (the circuit's frame, or what it says while nothing is drawn), the circuit and its chips, the controls, the status line.
  const screenOf=f=>f.evaluate(()=>{
    const box=n=>{ const r=n.getBoundingClientRect(); return {l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height}; };
    const stage=document.fullscreenElement,map=document.querySelector('#cm-map'),bar=document.querySelector('[data-camera]');
    const canvas=map.querySelector('.cm-circuit-frame, .cm-empty'),s=map.querySelector('svg.cm-circuit'),c=s ? box(s) : null;
    return {holds:Boolean(stage?.contains(map) && stage.contains(bar)),stage:stage ? box(stage) : null,
      view:{w:document.documentElement.clientWidth,h:document.documentElement.clientHeight},canvas:canvas ? box(canvas) : null,circuit:c,camera:box(bar),
      status:document.querySelector('#status').getBoundingClientRect().top,
      out:c ? [...s.querySelectorAll('.cm-f-chip')].map(box).filter(x=>x.l<c.l-0.5 || x.t<c.t-0.5 || x.r>c.r+0.5 || x.b>c.b+0.5).length : 0};
  });
  const shellOf=()=>page.evaluate(()=>{ const r=document.querySelector('#explorer-frame').getBoundingClientRect();
    return {full:document.fullscreenElement?.id ?? null,w:innerWidth,h:innerHeight,frame:[r.width,r.height]}; });
  const settled=()=>page.waitForTimeout(500);
  const enter=async (f,label,how='control')=>{
    if(how==='F') { await f.locator('#cm-map').focus(); await page.keyboard.press('f'); }
    else await screenAct(f,'screen').click();
    await f.waitForFunction(()=>Boolean(document.fullscreenElement),null,{timeout:5000}).catch(()=>assert.fail(label+': the canvas goes on the screen'));
    await settled();
    const shell=await shellOf(),o=await screenOf(f),c=o.canvas;
    assert.equal(shell.full,'explorer-frame',label+': the shell puts the console\'s frame on the screen');
    assert(Math.abs(shell.frame[0]-shell.w)<1 && Math.abs(shell.frame[1]-shell.h)<1,label+': the frame fills the window');
    assert(o.holds,label+': the canvas and its controls are what stands on the screen');
    assert(Math.abs(o.stage.w-o.view.w)<1 && Math.abs(o.stage.h-o.view.h)<1,label+': and they fill it');
    assert(c.l>=0 && c.t>=0 && c.r<=o.view.w+0.5 && c.b<=o.view.h+0.5,label+': the canvas stands whole on the screen');
    assert(c.w>=o.view.w-40 && c.h>=o.view.h-40,label+': and fills it ('+Math.round(c.w)+'×'+Math.round(c.h)+' of '+o.view.w+'×'+o.view.h+')');
    if(o.circuit) {
      assert(o.circuit.l>=c.l-0.5 && o.circuit.t>=c.t-0.5 && o.circuit.r<=c.r+0.5 && o.circuit.b<=c.b+0.5,label+': the whole circuit stands on the canvas');
      assert.equal(o.out,0,label+': every chip stands on the canvas');
    }
    assert(o.camera.t>=c.t && o.camera.b<=c.b && o.camera.r<=c.r,label+': its controls stand on the canvas');
    assert(await screenAct(f,'windowed').isVisible(),label+': its control now leaves full screen');
    assert.equal(await screenAct(f,'screen').count(),0,label+': and offers it no longer');
    return o;
  };
  const leave=async (f,label,how='control')=>{
    if(how==='Esc') await page.keyboard.press('Escape');
    else if(how==='F') await page.keyboard.press('f');
    else await screenAct(f,'windowed').click();
    await f.waitForFunction(()=>!document.fullscreenElement,null,{timeout:5000}).catch(()=>assert.fail(label+': '+how+' returns the canvas to the console'));
    await page.waitForFunction(()=>!document.fullscreenElement);
    await settled();
    const o=await screenOf(f);
    assert(await screenAct(f,'screen').isVisible(),label+': back in the console, its control offers full screen again');
    if(o.circuit) assert(o.circuit.b<=Math.min(o.view.h,o.status)+0.5,label+': and the circuit stands whole above the status line again');
  };
  let f=await framed('?'+new URLSearchParams({capability:capabilityId,namespace:namespaceId}));
  for(const [name,look,ways] of [['Capability node','node',['control','control']],['SideFX node language','language',['F','F']],
    ['In the estate','estate',['control','Esc']],['Circuit in rows','blueprint',['control','control']],['Scenario circuit blueprint','wide',['F','Esc']]]) {
    await f.getByRole('link',{name,exact:true}).click();
    await f.waitForURL(u=>u.searchParams.get('look')===look);
    await f.locator('#cm-map .cm-circuit').waitFor();
    await enter(f,'Full screen, '+look,ways[0]);
    if(V.views[look].camera) {
      // Its camera moves on the screen as it does in the console.
      await screenAct(f,'in').click();
      await f.locator('[data-camera] output[data-camera-zoom]').getByText(said('camera-zoom',{n:Math.round(V.views[look].camera.step*100)})).waitFor();
      await screenAct(f,'fit').click();
    }
    await leave(f,'Full screen, '+look,ways[1]);
  }
  await enter(f,'A part opened from the canvas on the screen');
  await f.locator('#cm-map a.cm-hit[href*="at=operation&n=1"]').first().locator('.cm-hit-shape').first().click();
  await f.waitForFunction(()=>!document.fullscreenElement,null,{timeout:5000}).catch(()=>assert.fail('A part opened from the canvas returns it to the console'));
  await f.locator('#cm-lens [data-panel=component-evidence]').waitFor();
  assert.equal(new URL(f.url()).searchParams.get('at'),'operation','A part opened from the canvas on the screen opens its level');
  assert(await f.locator('#cm-lens').evaluate(n=>n.getBoundingClientRect().top<innerHeight),'and its level is in view beneath the circuit');
  f=await framed('');
  await enter(f,'Full screen, the estate home');
  await leave(f,'Full screen, the estate home','Esc');
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
  console.log('PASS Electron capability console · five looks over retained reads only, the scenario circuit blueprint fitted whole to a narrow canvas, the estate camera (zoom by button, Ctrl and the wheel about the pointer, drag and keys, Fit, held across a redraw), full screen in every look and the estate home from the shell\'s frame (by its control, F and Esc, a part opened from it returning to the console), each run\'s route and lights placed by the run clock, the dot travelling the route as a replay plays, explicit details unavailability, the run strip page (modes, marks, seek, pause, step, live, each control saying why it cannot act, typing kept across redraws), full and partial run clocks, delayed nested reads, child redraw after rewind, operation level restored, the Runs page, its estate playback exported and verified again from its sources, catalogue filter, the estate home page with no capability, live and retained runs of every capability, earlier retained runs by page, replay on the run\'s own capability, a run opened by its ID alone, zero workspace writes');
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
