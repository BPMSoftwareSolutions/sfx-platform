// Exercise the capability experience in sandboxed Electron over kept evidence only: each kept run's retained reads
// (live-circuit/circuit/experience-kept.mjs), answered as the client's workspace adapter answers them. Reads the
// kept folders do not hold answer unavailable.
// Each kept run opens on its run page in each of the page's themes. At the end of its clock, and in its middle, what
// the stage shows (experience-observe.mjs) is held to the playback the kept export carries: every schedule it plays
// is one of the playback's, every appearance and light stands as that schedule says for the moment, and each value's
// panel says the value the export carries, as the page says it. At the end of its clock every word a tile or an end
// panel holds stands inside it, as rendered, and on no other word it holds, and every value stands whole: no value box
// clips its label or its value. The page stands at its address in the window, under the one shell both apps draw, with
// the desktop's session answered as a verified one (session-fixture.mjs). The theme is the shell bar's and carries
// across the trail's views both ways: chosen on the experience it is the console's, and chosen on the console it is
// the experience's. It walks the repair dock on each kept run's run page and on the alignment page of each capability
// the run executed, through every state of the walk (experience/data/repair/walk.json) by the dock's own links: the
// shell bar's Agent button opens it, its links lead to the states they name, and a state no link leads to is reached
// by its address. What the page shows in each state is held to experience-dock.js's view data for the state, laid out
// over the kept run's documents and drawn by console-blocks.js as the page draws it: the dock hidden only while closed,
// the Agent button on each, Repair across the estate only where the state has across. The person's two approvals
// are never pressed: an address naming one draws the dock open, and nothing is admitted. Each panel each page declares
// (experience/data/panels.json) is dragged by its handle and by the arrow keys, hidden and brought back by Enter and
// by a double click, and holds its size across a reload. What it expects comes from the kept export, the experience's
// own data and the shell's navigation, never typed here.
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {mkdtemp,rm,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {_electron as electron} from 'playwright';
import {desktopRoot} from '../src/paths.mjs';
import {RUNS,keptReads,maybe} from '../../live-circuit/circuit/experience-kept.mjs';
import {observeExperience,schedulesOf,due,textOf} from '../../live-circuit/circuit/experience-observe.mjs';
import {K,W,fill,walk,panels,pages,blocks,sizes} from '../../live-circuit/circuit/experience-data.js';
import {worldOf,dockFor} from '../../live-circuit/circuit/experience-dock.js';
import {withBlocks,workspaceBlock} from '../../live-circuit/circuit/console-blocks.js';
import {verifyExport} from '../../live-circuit/circuit/experience-export.js';
import {said} from '../../live-circuit/circuit/experience-values.js';
import {capturedTimestamp} from '../../live-circuit/circuit/deck-trace.js';
import {verifiedSession} from './session-fixture.mjs';

// The trail's views of Explorer, by the labels the shell's navigation gives them.
const nav=JSON.parse(await readFile(new URL('../../live-circuit/circuit/shell/data/navigation.json',import.meta.url),'utf8'));
const views=Object.fromEntries(nav.places.find(p=>p.views?.items.some(v=>v.id==='experience')).views.items.map(v=>[v.id,v.label]));

const kept=await Promise.all(RUNS.map(async R=>({R,read:await keptReads(R),exported:await maybe(new URL('export.json',R.kept))})));
for(const {R,exported} of kept) assert(exported,'Run '+R.id+' keeps its export');
const absent=v=>v==null || v==='' || v===false;
const [CLOSED,OPEN,,APPROVED,,DONE]=walk.states.map(s=>s.id);

// The dock's part of a page as console-blocks.js draws it, drawn here from experience-dock.js's view data: elements with
// their attributes, children and text, as far as the blocks draw them.
class Element {
  constructor(tag) { this.tag=tag; this.attrs=new Map(); this.kids=[]; }
  setAttribute(k,v) { this.attrs.set(k,String(v)); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  hasAttribute(k) { return this.attrs.has(k); }
  set className(v) { this.attrs.set('class',String(v)); }
  get className() { return this.attrs.get('class') ?? ''; }
  append(...xs) { this.kids.push(...xs); }
  set textContent(v) { this.kids=[String(v)]; }
  get textContent() { return this.kids.map(k=>typeof k==='string' ? k : k.textContent).join(''); }
  *all() { yield this; for(const k of this.kids) if(typeof k!=='string') yield* k.all(); }
}
// Each block of the page that draws the agent's part of its scope (the dock, and Repair across the estate), by the hook
// its root carries: what a person sees of it, its words and the addresses of its links, or nothing where it is not
// drawn or hidden.
const agentBlocks=kind=>pages[kind].blocks.filter(b=>JSON.stringify(b).includes('"@agent/'));
function expected(kind,agent) {
  const saved=globalThis.document;
  globalThis.document={createElement:tag=>new Element(tag),createElementNS:(ns,tag)=>new Element(tag)};
  try {
    return agentBlocks(kind).map(b=>{
      const hook=blocks[b.block].parts[0].attrs['data-t'],host=new Element('div');
      withBlocks({blocks,sizes},()=>workspaceBlock(host,b,{words:W,kinds:K,notes:{},agent}));
      const el=[...host.all()].find(e=>e.getAttribute('data-t')===hook);
      const seen=el && !el.hasAttribute('hidden') ? [{text:el.textContent,links:[...el.all()].filter(e=>e.tag==='a' && e.hasAttribute('href')).map(e=>e.getAttribute('href'))}] : [];
      return {hook,seen};
    });
  } finally { if(saved===undefined) delete globalThis.document; else globalThis.document=saved; }
}
const key=s=>s.values+'\n'+s.keyTimes;
const count=list=>list.reduce((m,s)=>m.set(key(s),(m.get(key(s)) ?? 0)+1),new Map());

const profile=await mkdtemp(join(tmpdir(),'sfx-experience-'));
const env={...process.env,SFX_DESKTOP_USER_DATA:profile,SFX_DESKTOP_DOWNLOADS:profile,SFX_SESSION_HOME:join(profile,'empty'),SFX_API_CONFIG:join(profile,'empty.json')};
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_DISABLE_SANDBOX;
delete env.SFX_API_ENDPOINT;
const app=await electron.launch({args:[desktopRoot],env,chromiumSandbox:true,timeout:60000});
try {
  const page=await app.firstWindow(),errors=[],writes=[],heard=[];
  page.setDefaultTimeout(30000);
  let reading=kept[0].read;
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/workspace/**',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()!=='GET') { writes.push(req.method()+' '+url.pathname); return route.fulfill({status:405,json:{error:'NOT_KEPT'}}); }
    // Each read that reaches the network, its query in one order, with how it was answered.
    const asked=new URL(url); asked.searchParams.sort();
    try {
      let json;
      try { json=await reading(url.pathname+url.search); }
      catch(error) {
        // The retained root reads omit the namespace selector. Serve the identical projection only
        // when its returned namespace matches the one the run explicitly selected.
        if (!url.pathname.startsWith('/workspace/circuits/') || !url.searchParams.has('namespaceId')) throw error;
        const namespace=url.searchParams.get('namespaceId');
        url.searchParams.delete('namespaceId');
        json=await reading(url.pathname+url.search);
        if (json.namespaceId!==namespace) throw error;
      }
      heard.push({path:asked.pathname+asked.search,status:200}); return route.fulfill({status:200,json});
    }
    catch(e) { heard.push({path:asked.pathname+asked.search,status:e.status ?? 500}); return route.fulfill({status:e.status ?? 500,json:e.body ?? {error:String(e.message)}}); }
  });
  await page.waitForURL(url=>url.protocol==='http:',{waitUntil:'load'});
  await verifiedSession(app);
  const origin=new URL(page.url()).origin;
  const strip=page.locator('[data-slot=run-strip]');
  const control=name=>strip.locator(`[data-strip-act="${name}"]`);
  const position=()=>page.locator('#cm-map').evaluate(el=>Number(el.dataset.replayPosition));
  const open=async (R,exported)=>{
    await page.goto(new URL(fill(W.runPage,{run:R.id}),origin).href);
    await page.getByRole('link',{name:W.export.action}).waitFor();
    await page.locator('[data-slot=page][aria-busy=false] svg.cx-svg').waitFor();
    await page.waitForFunction(expected=>{
      const svg=document.querySelector('#experience-body svg.cx-svg');
      return svg && [...svg.querySelectorAll('animate')].filter(a=>!a.closest('.cx-ch')).length===expected;
    },schedulesOf(exported.layers.playback).length);
  };
  const themeNow=()=>page.evaluate(()=>[document.querySelector('#experience-body').dataset.theme,document.querySelector('#region-console').dataset.theme]);
  // The shell bar's theme, as a person picks it.
  const pick=id=>page.locator(`[data-pp-bar=theme] a[href="#theme-${id}"]`).click();
  const choose=async id=>{ await pick(id); assert.deepEqual(await themeNow(),[id,id],'The page wears the theme chosen'); };
  const view=id=>page.locator(`a[data-pp-view="${views[id]}"]`);
  // The stage held, at a moment of its clock, to the playback and values the kept export carries.
  const holds=async (exported,ms,label)=>{
    const P=exported.layers.playback,dur=Number.parseFloat(P.dur);
    const o=await page.locator('#experience-body svg.cx-svg').evaluate(observeExperience);
    assert(o.paused && Math.abs(o.at-ms/1000)<1e-3,label+': the stage holds the shared playhead');
    assert.deepEqual(count(o.animations),count(schedulesOf(P)),label+': every schedule the stage plays is one the playback names, and every one it names is played');
    const off=o.animations.filter(a=>a.calcMode==='discrete' && a.now!==due(a,o.at/dur));
    assert.deepEqual(off.slice(0,5).map(a=>a.name+' '+a.now+' for '+due(a,o.at/dur)),[],label+': every appearance and light stands as its schedule says');
    assert.equal(o.values.length,P.values.length,label+': a panel for every value the playback names');
    const V=exported.layers.values.values;
    P.values.forEach((slot,i)=>{
      const v=V[slot.id],shows=o.values[i];
      if(absent(v)) return assert(shows.none,label+' '+slot.id+': a value the export lacks is said to be absent');
      assert(!shows.none,label+' '+slot.id+': the value the export carries is shown');
      assert.equal(shows.text,textOf(v,said),label+' '+slot.id+': its panel says the value the export carries');
    });
  };
  // Every word a tile or an end panel holds stands inside it as the page renders it, and on no other word it holds:
  // across, the extent Chromium renders; up and down, four fifths of its size above its line and the last fifth below.
  const fits=async label=>{
    const crowded=await page.locator('#experience-body svg.cx-svg').evaluate(svg=>{
      const out=[];
      for(const f of svg.querySelectorAll('g.cx-frames > rect.cx-tile, g.cx-frames > rect.cx-end')) {
        const [x,y,w,h]=['x','y','width','height'].map(a=>Number(f.getAttribute(a)));
        const held=[...svg.querySelectorAll('g.cx-words > text')].filter(t=>{ const tx=Number(t.getAttribute('x')),ty=Number(t.getAttribute('y')); return tx>=x && tx<=x+w && ty>=y && ty<=y+h; }).map(t=>{
          const b=t.getBBox(),size=Number(t.getAttribute('font-size')),line=Number(t.getAttribute('y'));
          return {what:t.textContent,x:b.x,y:line-size*0.8,w:b.width,h:size};
        });
        const at=`${f.getAttribute('class').split(' ')[0]} at ${x},${y}`;
        for(const a of held) if(a.x<x-0.5 || a.y<y-0.5 || a.x+a.w>x+w+0.5 || a.y+a.h>y+h+0.5) out.push(`${at}: "${a.what}" stands outside it`);
        held.forEach((a,i)=>held.slice(i+1).forEach(b=>{ if(a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h) out.push(`${at}: "${a.what}" stands on "${b.what}"`); }));
      }
      return out;
    });
    assert.deepEqual(crowded,[],label+': every tile and end panel holds its words as the page renders them');
  };
  // Every value stands whole: no box of a kind with a value line (kinds.json) clips its label or its value, across with
  // "…" or below its edge, as the page renders it.
  const whole=async label=>{
    const kinds=K.shows.filter(k=>k.line!=null).map(k=>k.id);
    const clipped=await page.locator('#experience-body svg.cx-svg').evaluate((svg,kinds)=>{
      const out=[],scale=svg.getScreenCTM().a;
      for(const box of svg.querySelectorAll('.cx-val')) {
        if(!kinds.some(id=>box.classList.contains('cx-as-'+id))) continue;
        const b=box.getBoundingClientRect(),edge=parseFloat(getComputedStyle(box).borderTopWidth)*scale;
        const name=box.querySelector('.cx-val-label>span')?.textContent;
        for(const part of box.querySelectorAll('.cx-val-label>span, .cx-val-v')) {
          const r=part.getBoundingClientRect(),what=`${name}: "${part.textContent}"`;
          if(part.scrollWidth>part.clientWidth || part.scrollHeight>part.clientHeight) out.push(what+' is cut short');
          if(r.left<b.left+edge-0.5 || r.right>b.right-edge+0.5 || r.bottom>b.bottom-edge+0.5) out.push(what+' stands past its box');
        }
      }
      return out;
    },kinds);
    assert.deepEqual(clipped,[],label+': every value stands whole as the page renders it');
  };
  const themes=new Set();
  for(const {R,read,exported} of kept) {
    reading=read;
    await open(R,exported);
    const events=await read('/workspace/runs/'+R.id+'/events?after=0');
    const lead=capturedTimestamp(exported.sources.records[0].payload.at)-capturedTimestamp(events.events.find(e=>e.kind==='run.admitted').payload.admittedAt);
    const ids=await page.locator('[data-pp-bar=theme] a[href^="#theme-"]').evaluateAll(a=>a.map(x=>x.getAttribute('href').slice('#theme-'.length)));
    assert(ids.length>1,'The page offers its themes');
    for(const id of ids) {
      themes.add(id);
      await choose(id);
      await holds(exported,exported.layers.evidence.ms,`Run ${R.id.slice(0,8)} in ${id}, at completion`);
      await fits(`Run ${R.id.slice(0,8)} in ${id}`);
      await whole(`Run ${R.id.slice(0,8)} in ${id}`);
      await control('replay').click();
      const seek=strip.locator('[data-strip-input=seek]');
      await seek.fill('500'); await seek.dispatchEvent('input');
      await holds(exported,await position()-lead,`Run ${R.id.slice(0,8)} in ${id}, at the midpoint`);
      await control('live').click();
    }
  }
  assert.deepEqual(errors,[]);
  // The repair dock, walked on each kept run's run page and on the alignment page of each capability it executed.
  const agentButton=page.locator(`[data-pp-where=bar][data-pp-command="${nav.dock.panel}"]`);
  const settled=()=>page.locator('[data-slot=page][aria-busy=false] svg.cx-svg').first().waitFor();
  const visit=async address=>{ await page.goto(new URL(address,origin).href); await settled(); };
  // What the page shows of each of the agent's blocks: every one a person sees, its words and its links' addresses.
  const shown=hook=>page.evaluate(hook=>[...document.querySelectorAll(`[data-t="${hook}"]`)].filter(e=>e.checkVisibility())
    .map(e=>({text:e.textContent,links:[...e.querySelectorAll('a[href]')].map(a=>a.getAttribute('href'))})),hook);
  let walked=0;
  for(const {R,read,exported} of kept) {
    reading=read;
    const documents=exported.layers.circuits.map(c=>c.document);
    const {world,unread}=worldOf(documents,{});
    // The catalogue's entries as Explorer reads them, or none where the kept reads do not answer it.
    const entries=await read('/workspace/circuits').then(c=>Array.isArray(c?.capabilities) ? c.capabilities.length : null,()=>null);
    const executed=[...new Set(exported.layers.evidence.executions.map(x=>x.capability))];
    const subjects=Object.keys(pages).flatMap(kind=>(kind==='run' ? [exported.run.capability] : executed).map(cap=>({kind,cap})));
    for(const {kind,cap} of subjects) {
      const d=dockFor(world,cap,{unread,entries});
      const base=fill(kind==='run' ? W.dock.run : W.dock.cap,{run:R.id,capability:cap});
      const holds=async (state,label)=>{
        const want=expected(kind,{view:d.state(state),codes:d.codes,walk:walk.words,base});
        let got;
        for(let i=0;i<300;i++) { got=await Promise.all(want.map(w=>shown(w.hook))); if(isDeepStrictEqual(got,want.map(w=>w.seen))) break; await page.waitForTimeout(100); }
        assert.deepEqual(got,want.map(w=>w.seen),`${label}: the page shows the dock experience-dock.js lays out for ${state}`);
        assert.equal(new URL(page.url()).searchParams.get(W.dock.param),state===CLOSED ? null : state,`${label}: the address carries the dock's state`);
        assert(await agentButton.isVisible(),`${label}: the shell bar's Agent button stands`);
      };
      // A state the dock links to is reached by its link; one it does not is reached by its address. The person's
      // approvals are never pressed: an address naming one draws the dock open.
      const go=async state=>{
        const link=page.locator(`a[href="${base+state}"]`).filter({visible:true});
        if(state!==APPROVED && state!==DONE && await link.count()) await link.first().click();
        else await visit(base+state);
      };
      const label=`Run ${R.id.slice(0,8)} ${kind} ${cap}`;
      await visit(base+CLOSED);
      await holds(CLOSED,label+' '+CLOSED);
      await agentButton.click();
      await holds(OPEN,label+' '+OPEN+' by the Agent button');
      for(const {id} of walk.states.filter(s=>s.id!==CLOSED && s.id!==OPEN)) { await go(id); await holds(id===APPROVED || id===DONE ? OPEN : id,`${label} ${id}`); }
      await go(CLOSED);
      await holds(CLOSED,label+' '+CLOSED+' by its link');
      walked+=1;
    }
  }
  assert.deepEqual(errors,[]); assert.deepEqual(writes,[],'Walking the dock admits nothing');
  console.log(`PASS the repair dock walked through ${walk.states.length} states on ${walked} pages, held to experience-dock.js's view data, admitting nothing`);
  // Every panel each page declares: dragged by its handle and by the arrow keys, hidden and brought back, and kept.
  {
    const {R,exported}=kept[0],cap=exported.layers.evidence.executions[0].capability;
    for(const kind of Object.keys(pages)) {
      const address=kind==='run' ? fill(W.runPage,{run:R.id}) : fill(W.opens,{run:R.id,capability:cap});
      reading=kept[0].read; await visit(address);
      for(const p of panels.pages[kind] ?? []) {
        const el=page.locator(p.selector).first(),handle=el.locator(`:scope > [role=separator][data-panel="${p.id}"]`);
        const at=`The ${kind} page's ${p.id} panel`;
        const size=()=>el.evaluate((e,v)=>parseFloat(getComputedStyle(e).getPropertyValue(v)),p.variable);
        const width=()=>el.evaluate(e=>e.getBoundingClientRect().width);
        const clamp=v=>Math.max(p.min,Math.min(p.max,Math.round(v)));
        // While the page's reads land, a redraw can draw a new frame in the old one's place (console-blocks.js patches by
        // position): the panel is worked once its frame has stood as the same element, with its handle, for a moment.
        const steady=()=>page.waitForFunction(([sel,id])=>{
          const e=document.querySelector(sel);
          if(!e?.querySelector(`:scope > [role=separator][data-panel="${id}"]`)) return false;
          if(window.__frame?.e!==e) { window.__frame={e,t:performance.now()}; return false; }
          return performance.now()-window.__frame.t>1500;
        },[p.selector,p.id],{polling:100,timeout:30000});
        // The frame drawn at its variable's size, once the page has laid it out.
        const drawnAt=async (px,label)=>{
          let w;
          for(let i=0;i<50;i++) { w=await width(); if(Math.abs(w-px)<=1) return; await page.waitForTimeout(100); }
          assert.fail(`${label}: drawn ${w} px wide for ${px}`);
        };
        await steady();
        await drawnAt(await size(),at+' takes its size from its variable');
        // By the arrow keys: one step out, one back.
        await handle.focus();
        const k0=await size();
        await page.keyboard.press('ArrowRight');
        const k1=await size();
        assert(k1>k0 || k0===p.max,at+' grows by the arrow key');
        assert.equal(Number(await handle.getAttribute('aria-valuenow')),k1,at+'\'s handle says its size');
        await page.keyboard.press('ArrowLeft');
        assert((await size())<k1 || k1===p.min,at+' shrinks by the arrow key');
        // By its handle: taken where a person can reach it (in the window, on top) and dragged half way toward its least size.
        await handle.scrollIntoViewIfNeeded();
        const grip=await handle.evaluate(h=>{
          const r=h.getBoundingClientRect(),x=r.left+r.width/2;
          for(let y=Math.max(r.top,0)+1;y<Math.min(r.bottom,innerHeight);y+=8) if(h.contains(document.elementFromPoint(x,y))) return {x,y};
          return null;
        });
        assert(grip,at+'\'s handle can be reached in the window');
        const from=await width(),dx=-Math.round((from-p.min)/2),{x,y}=grip;
        await page.mouse.move(x,y); await page.mouse.down(); await page.mouse.move(x+dx,y,{steps:5}); await page.mouse.up();
        const dragged=await size();
        assert(Math.abs(dragged-clamp(from+dx))<=1,`${at} follows its handle: ${dragged} for ${clamp(from+dx)}`);
        // Hidden and brought back, by Enter and by a double click, to the size it had.
        await handle.focus();
        await page.keyboard.press('Enter'); assert.equal(await size(),0,at+' hides by Enter');
        await page.keyboard.press('Enter'); assert.equal(await size(),dragged,at+' comes back by Enter');
        await handle.dblclick(); assert.equal(await size(),0,at+' hides by a double click');
        await handle.dblclick(); assert.equal(await size(),dragged,at+' comes back by a double click');
        // Kept across a reload.
        await page.reload(); await settled(); await steady();
        assert.equal(await size(),dragged,at+' keeps its size across a reload');
        await drawnAt(dragged,at+' is drawn at the size it kept');
      }
    }
  }
  assert.deepEqual(errors,[]); assert.deepEqual(writes,[]);
  console.log('PASS every panel of both pages resized by its handle and its keys, hidden and brought back, and kept across a reload');
  // Exercise the actual switch in both directions, using the same DOM controls as a signed-in user.
  const {R,read,exported}=kept[0];
  const reads=()=>heard.filter(h=>h.path.startsWith('/workspace/runs/')).length;
  const beforeReopen=reads();
  // A tab opened before babb3ec has the old vocabulary in its module map.
  // Serve that shape on the shell's first import, then serve the installed
  // assets on the recovery read. All run evidence is still the retained run.
  const kindsRoute='**/circuit/experience/data/kinds.json';
  let kindsRequests=0, persist=false;
  await page.route(kindsRoute,async route=>{
    if (++kindsRequests!==1 && !persist) return route.continue();
    const res=await route.fetch(), previous=await res.json();
    delete previous.stage.advance; previous.stage.charW=8.2;
    await route.fulfill({response:res,json:previous});
  });
  reading=read; await open(R,exported);
  assert.equal(kindsRequests,2,'A mixed release recovers once in the same document');
  assert.equal(reads(),beforeReopen,'Reopening a retained run reuses its completed reads');
  const links=name=>page.getByRole('link',{name,exact:true});
  const draft=strip.locator('[data-objective-input]');
  await draft.fill('Generate a financial performance report for AVGO');
  const entered=await draft.inputValue();
  const [,currentTheme]=await themeNow(),other=[...themes].find(id=>id!==currentTheme);
  await choose(other);
  const prior=reads(),originTime=await page.evaluate(()=>performance.timeOrigin);
  await control('replay').click();
  await control('pause').click();
  const paused=await position();
  await view('circuit').click();
  assert.equal(await page.locator('#region-console').getAttribute('data-theme'),other,'The theme chosen on the experience is the console\'s');
  assert.equal(await position(),paused);
  assert.equal(await draft.inputValue(),entered);
  await pick(currentTheme);
  await page.waitForFunction(t=>document.querySelector('#region-console').dataset.theme===t,currentTheme);
  await view('experience').click();
  assert.deepEqual(await themeNow(),[currentTheme,currentTheme],'The theme chosen on the console is the experience\'s');
  assert.equal(await position(),paused);
  assert.equal(await draft.inputValue(),entered);
  await control('step').click();
  await page.waitForFunction(at=>Number(document.querySelector('#cm-map').dataset.replayPosition)>at,paused);
  const speed=strip.locator('[data-strip-input=speed]');
  const rates=await speed.locator('option').evaluateAll(options=>options.map(o=>o.value));
  await speed.selectOption(rates.at(-1));
  const seek=strip.locator('[data-strip-input=seek]');
  await seek.fill('500');
  await seek.dispatchEvent('input');
  const midpoint=await position();
  const stageTime=()=>page.locator('svg.cx-svg').first().evaluate(svg=>svg.getCurrentTime());
  const stageAt=await stageTime();
  assert(stageAt>0 && midpoint>paused);
  await page.goBack(); await page.goForward();
  assert.equal(await position(),midpoint);
  assert.equal(await stageTime(),stageAt);
  assert.equal(await speed.inputValue(),rates.at(-1));
  await control('pause').click();
  await view('circuit').click(); await view('experience').click();
  await page.waitForFunction(at=>Number(document.querySelector('#cm-map').dataset.replayPosition)>at,midpoint);
  await control('pause').click();
  await links(W.export.action).click();
  const file=fill(W.export.file,{short:R.id.slice(0,8)});
  let saved;
  for(let i=0;i<100 && !saved;i++) {
    if((await readdir(profile)).includes(file)) try { saved=JSON.parse(await readFile(join(profile,file),'utf8')); } catch {}
    if(!saved) await page.waitForTimeout(100);
  }
  assert.equal(saved?.run.id,R.id);
  const verified=await verifyExport(saved);
  assert(verified.reproduces && verified.recorded);
  const held=await position();
  const pdf=join(profile,fill(W.export.pdfFile,{short:R.id.slice(0,8)}));
  async function checkPdf() {
    let bytes;
    for(let i=0;i<1200;i++) {
      bytes=await readFile(pdf).catch(()=>null);
      if(bytes?.includes('%%EOF')) break;
      await page.waitForTimeout(100);
    }
    assert.equal(bytes?.subarray(0,5).toString(),'%PDF-');
    assert(bytes.includes('PdfCraft'));
    assert(bytes.includes('/Outlines'));
    assert(bytes.includes('/ToUnicode'));
    assert(bytes.includes('%%EOF'));
  }
  await links(W.export.pdf).click();
  await checkPdf();
  assert.equal(await page.locator('.xp-paper').count(),0);
  await rm(pdf);
  assert.equal(await position(),held);
  await control('live').click();
  assert.equal(await page.evaluate(()=>performance.timeOrigin),originTime);
  assert.equal(reads(),prior,'Switching, playing and exporting issued no further run reads');
  assert.deepEqual(errors,[]); assert.deepEqual(writes,[]);
  console.log('PASS shared run, objective draft, replay, pause, step, seek, speed, history, themes, verified export and its PDF through the window\'s download');
  // A consistently broken release must still fail validation and leave Live circuit usable.
  persist=true; kindsRequests=0;
  await page.goto(new URL(W.switch.home,origin).href);
  const alert=page.locator('#experience-body [role=alert]');
  await alert.waitFor();
  assert.match(await alert.innerText(),/\$\.stage: advance is missing/);
  assert.match(await alert.innerText(),/\$\.stage\.charW:/);
  assert.equal(await page.locator('body > [role=alert]').count(),0);
  assert.equal(kindsRequests,2,'Persistent inconsistency stops after one fresh read');
  await view('circuit').click();
  assert.equal(await alert.isVisible(),false);
  console.log('PASS mixed-release recovery and explicit failure for invalid assets');
} finally {
  const child=app.process();
  if(child.exitCode===null && !child.signalCode) {
    const exited=new Promise(resolve=>child.once('exit',resolve));
    await app.evaluate(({app})=>{setImmediate(()=>app.exit(0));});
    await exited;
  }
  await rm(profile,{recursive:true,force:true});
}
