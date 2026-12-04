// Exercise the capability experience in sandboxed Electron over kept evidence only: each kept run's retained reads
// (live-circuit/circuit/experience-kept.mjs), answered as the client's workspace adapter answers them. Reads the
// kept folders do not hold answer unavailable.
// Each kept run opens on its run page in each of the page's themes. At the end of its clock, and in its middle, what
// the stage shows (experience-observe.mjs) is held to the playback the kept export carries: every schedule it plays
// is one of the playback's, every appearance and light stands as that schedule says for the moment, and each value's
// panel says the value the export carries, as the page says it. The theme carries across the experience switch both
// ways: chosen on the experience it is the console's, and chosen on the console it is the experience's.
// What it expects comes from the kept export and the experience's own data, never typed here.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {_electron as electron} from 'playwright';
import {desktopRoot} from '../src/paths.mjs';
import {RUNS,keptReads,maybe} from '../../live-circuit/circuit/experience-kept.mjs';
import {observeExperience,schedulesOf,due,textOf} from '../../live-circuit/circuit/experience-observe.mjs';
import {W,fill} from '../../live-circuit/circuit/experience-data.js';
import {said} from '../../live-circuit/circuit/experience-values.js';

const kept=await Promise.all(RUNS.map(async R=>({R,read:await keptReads(R),exported:await maybe(new URL('export.json',R.kept))})));
for(const {R,exported} of kept) assert(exported,'Run '+R.id+' keeps its export');
const absent=v=>v==null || v==='' || v===false;
const key=s=>s.values+'\n'+s.keyTimes;
const count=list=>list.reduce((m,s)=>m.set(key(s),(m.get(key(s)) ?? 0)+1),new Map());

const profile=await mkdtemp(join(tmpdir(),'sfx-experience-'));
const env={...process.env,SFX_DESKTOP_USER_DATA:profile,SFX_SESSION_HOME:join(profile,'empty'),SFX_API_CONFIG:join(profile,'empty.json')};
delete env.ELECTRON_RUN_AS_NODE;
delete env.ELECTRON_DISABLE_SANDBOX;
delete env.SFX_API_ENDPOINT;
const app=await electron.launch({args:[desktopRoot],env,chromiumSandbox:true,timeout:60000});
try {
  const page=await app.firstWindow(),errors=[],writes=[],heard=[];
  page.setDefaultTimeout(30000);
  let reading=kept[0].read,watching=true;
  page.on('pageerror',e=>{ if(watching) errors.push(e.message); });
  await page.route('**/workspace/**',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(req.method()!=='GET') { writes.push(req.method()+' '+url.pathname); return route.fulfill({status:405,json:{error:'NOT_KEPT'}}); }
    // Each read that reaches the network, its query in one order, with how it was answered.
    const asked=new URL(url); asked.searchParams.sort();
    try { const json=await reading(url.pathname+url.search); heard.push({path:asked.pathname+asked.search,status:200}); return route.fulfill({status:200,json}); }
    catch(e) { heard.push({path:asked.pathname+asked.search,status:e.status ?? 500}); return route.fulfill({status:e.status ?? 500,json:e.body ?? {error:String(e.message)}}); }
  });
  await page.waitForURL(url=>url.protocol==='http:',{waitUntil:'load'});
  const origin=new URL(page.url()).origin;
  const open=async R=>{
    await page.goto(new URL(fill(W.runPage,{run:R.id}),origin).href);
    await page.locator('main[data-slot=page][aria-busy=false] svg.cx-svg').waitFor();
  };
  const themeNow=()=>page.evaluate(()=>[document.documentElement.dataset.theme,document.querySelector('meta[name=color-scheme]')?.content]);
  const choose=async id=>{ await page.locator(`[data-slot=top] [data-theme-choice="${id}"]`).click(); assert.deepEqual(await themeNow(),[id,id],'The page wears the theme chosen'); };
  // The stage held, at a moment of its clock, to the playback and values the kept export carries.
  const holds=async (exported,fraction,label)=>{
    const P=exported.layers.playback,dur=Number.parseFloat(P.dur),t=Math.min(fraction*dur,dur-1e-3);
    const o=await page.evaluate(`new Promise(resolve=>{ const svg=document.querySelector('svg.cx-svg'); svg.pauseAnimations(); svg.setCurrentTime(${t});
      requestAnimationFrame(()=>requestAnimationFrame(()=>resolve((${observeExperience})(svg)))); })`);
    assert(o.paused && Math.abs(o.at-t)<1e-3,label+': the stage holds the moment asked of it');
    assert.deepEqual(count(o.animations),count(schedulesOf(P)),label+': every schedule the stage plays is one the playback names, and every one it names is played');
    const off=o.animations.filter(a=>a.calcMode==='discrete' && a.now!==due(a,t/dur));
    assert.deepEqual(off.slice(0,5).map(a=>a.name+' '+a.now+' for '+due(a,t/dur)),[],label+': every appearance and light stands as its schedule says');
    assert.equal(o.values.length,P.values.length,label+': a panel for every value the playback names');
    const V=exported.layers.values.values;
    P.values.forEach((slot,i)=>{
      const v=V[slot.id],shows=o.values[i];
      if(absent(v)) return assert(shows.none,label+' '+slot.id+': a value the export lacks is said to be absent');
      assert(!shows.none,label+' '+slot.id+': the value the export carries is shown');
      assert.equal(shows.text,textOf(v,said),label+' '+slot.id+': its panel says the value the export carries');
    });
  };
  const themes=new Set();
  for(const {R,read,exported} of kept) {
    reading=read;
    await open(R);
    const ids=await page.locator('[data-slot=top] [data-theme-choice]').evaluateAll(a=>a.map(x=>x.dataset.themeChoice));
    assert(ids.length>1,'The page offers its themes');
    for(const id of ids) {
      themes.add(id);
      await choose(id);
      await holds(exported,1,`Run ${R.id.slice(0,8)} in ${id}, at the end of its clock`);
      await holds(exported,0.5,`Run ${R.id.slice(0,8)} in ${id}, in the middle of its clock`);
    }
  }
  assert.deepEqual(errors,[]);
  // The theme across the switch, both ways: chosen on the experience, the console wears it; chosen on the console,
  // the experience does. The desktop keeps its window on its shell and lets only the console's frame navigate, so,
  // as the console's check does, this opens each page at the window and follows each switch by the address it links.
  const {R,read}=kept.at(-1);
  reading=read;
  await open(R);
  const [was]=await themeNow(),other=[...themes].find(id=>id!==was);
  await choose(other);
  const toConsole=await page.locator('[data-slot=top]').getByRole('link',{name:W.switch.live,exact:true}).getAttribute('href');
  const run=await read('/workspace/runs/'+encodeURIComponent(R.id));
  assert.equal(toConsole,fill(W.switch.consoleRun,{run:R.id,capability:run.capability.subject,namespace:run.capability.namespace}),'The switch opens the run on the console');
  watching=false;
  await page.goto(new URL(toConsole,origin).href);
  await page.locator('#cm-bar').getByRole('link',{name:W.switch.experience,exact:true}).waitFor();
  const consoleTheme=()=>page.evaluate(()=>document.querySelector('#cm-map').closest('[data-theme]')?.dataset.theme);
  assert.equal(await consoleTheme(),other,'Chosen on the experience, the theme is the console\'s');
  await page.locator('[data-slot="run-strip"] [data-strip-act="theme"]').click();
  const back=await consoleTheme();
  assert.notEqual(back,other,'The console changes its theme');
  // Once the console has read its run, its switch opens that run on the experience.
  const toExperience=fill(W.runPage,{run:R.id});
  await page.locator('#cm-bar').getByRole('link',{name:W.switch.experience,exact:true}).and(page.locator(`[href="${toExperience}"]`)).waitFor()
    .catch(async()=>assert.fail('The console\'s switch opens '+await page.locator('#cm-bar').getByRole('link',{name:W.switch.experience,exact:true}).getAttribute('href')+', not the run on the experience'));
  watching=true;
  await open(R);
  assert.deepEqual(await themeNow(),[back,back],'Chosen on the console, the theme is the experience\'s');
  // A read is read once. What the console has received, the experience does not ask again, and an ended run opened
  // again on the experience asks nothing: the kept run has ended, so each of its reads is one that cannot change. The
  // browser's kept reads are cleared first, so the console reads its run afresh.
  const quiet=async()=>{ for(let seen=-1;seen!==heard.length;) { seen=heard.length; await page.waitForTimeout(1500); } };
  await page.evaluate(()=>caches.keys().then(names=>Promise.all(names.map(name=>caches.delete(name)))));
  heard.length=0; watching=false;
  await page.goto(new URL(toConsole,origin).href);
  await page.locator('#cm-bar').getByRole('link',{name:W.switch.experience,exact:true}).and(page.locator(`[href="${toExperience}"]`)).waitFor();
  await quiet();
  const byConsole=new Set(heard.filter(h=>h.status===200).map(h=>h.path));
  assert(byConsole.size>0,'The console reads its run');
  heard.length=0; watching=true;
  await open(R); await quiet();
  assert.deepEqual(heard.map(h=>h.path).filter(path=>byConsole.has(path)),[],'The experience asks nothing the console has read');
  heard.length=0;
  await open(R); await quiet();
  assert.deepEqual(heard.map(h=>h.path),[],'An ended run opened again on the experience asks nothing');
  assert.deepEqual(errors,[]);
  assert.deepEqual(writes,[]);
  console.log('PASS Electron capability experience · '+kept.length+' kept runs over their retained reads only, each in '+themes.size+' themes, at the end and the middle of its clock: every schedule the playback names played and standing as it says, every value the export carries said in its panel; the theme carried across the experience switch both ways; no read the console received asked again, and an ended run opened again asking nothing; zero workspace writes');
} finally {
  const child=app.process();
  if(child.exitCode===null && !child.signalCode) {
    const exited=new Promise(resolve=>child.once('exit',resolve));
    await app.evaluate(({app})=>{setImmediate(()=>app.exit(0));});
    await exited;
  }
  await rm(profile,{recursive:true,force:true});
}
