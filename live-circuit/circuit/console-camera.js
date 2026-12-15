// The person's camera over the circuit shown, for a view that declares one (views.json camera,
// contracts/views.schema.json $defs/camera): a view box in the drawing's own units, its zoom a share of the
// drawing as the canvas fitted it when the person took it (1), zoomed about a point that stays where it stood,
// and panned. Until the person moves it the canvas fits the drawing itself (the estate's viewBox animation, the
// blueprint's whole box); once moved it holds across every redraw of the same circuit, and the canvas no longer
// fits itself, until Fit gives the canvas its own fit back. The camera block (blocks/camera.json) draws its controls.
// Every look, camera or none, the estate home's included, may stand on the whole screen: the canvas and its controls
// alone there, every circuit held to the screen's room, until the person leaves it.
import {C} from './console-data.js';

const round=v=>Math.round(v*1000)/1000;
const fill=(word,values)=>word.replace(/\{(\w+)\}/g,(_,k)=>String(values[k]));

// A view box as the svg says it ("x y w h"), or null where it says none.
export function boxOf(text) {
  const n=String(text ?? '').trim().split(/[\s,]+/).map(Number);
  return n.length===4 && n.every(Number.isFinite) && n[2]>0 && n[3]>0 ? {x:n[0],y:n[1],w:n[2],h:n[3]} : null;
}
// The camera taken over the box the canvas shows: zoom 1, the fitted drawing.
export const cameraOf=box=>({base:{...box},x:box.x,y:box.y,w:box.w,h:box.h});
export const zoomOf=c=>c.base.w/c.w;
export const viewBox=c=>[c.x,c.y,c.w,c.h].map(round).join(' ');
// Zoomed by a factor about a point of the drawing, held within the view's least and most.
export function zoomed(c,by,at,P) {
  const z=Math.min(P.most,Math.max(P.least,zoomOf(c)*by)),k=z/zoomOf(c);
  return {base:c.base,x:at.x-(at.x-c.x)/k,y:at.y-(at.y-c.y)/k,w:c.w/k,h:c.h/k};
}
// Moved by the drawing's units: the view goes that way.
export const panned=(c,dx,dy)=>({...c,x:c.x+dx,y:c.y+dy});
// The zoom a wheel turn makes: turned up (deltaY < 0) zooms in.
export const wheel=(deltaY,P)=>Math.exp(-deltaY*P.wheel);

// The camera block's slots, in the console's words: where the view holds a camera (P), zoom out, the zoom, zoom in and
// fit; in every look, last, full screen, or on the screen leaving it. screen says what the window allows: able, full
// (the canvas is on the screen) and refused (why the window last refused it). Full screen waits for no drawing: the
// estate home may stand on the screen before its first run arrives. A control that cannot act says why: nothing drawn
// yet, zoomed as far as the view goes, already fitted, or a window that does not allow full screen or refused it.
export function cameraSlots(c,P,{drawn,screen}) {
  const W=C.words,z=c ? zoomOf(c) : 1,eps=1e-9;
  const why=name=>name==='screen' ? (!screen.able ? W['camera-screen-unavailable'] : screen.refused ? fill(W['camera-screen-refused'],{reason:screen.refused}) : undefined)
    : name==='windowed' ? undefined
    : !drawn ? W['camera-waiting']
    : name==='out' && z<=P.least*(1+eps) ? W['camera-least']
    : name==='in' && z>=P.most*(1-eps) ? W['camera-most']
    : name==='fit' && !c ? W['camera-fitted'] : undefined;
  const act=(name,glyph,worded=false)=>{
    const w=why(name);
    return {name,glyph,text:W['camera-'+name],about:W['camera-'+name+'-about'],...(worded ? {word:W['camera-'+name]} : {}),...(w ? {why:w} : {})};
  };
  const last=screen.full ? act('windowed','collapse') : act('screen','expand');
  if(!P) return {label:W['camera-label-screen'],controls:[last]};
  return {label:W['camera-label'],hint:W['camera-hint'],controls:[act('out','zoom-out'),
    {name:'zoom',readout:true,text:fill(W['camera-zoom'],{n:Math.round(z*100)}),about:W['camera-zoom-about']},
    act('in','zoom-in'),act('fit','fit',true),last]};
}

// The camera on the canvas. The canvas stands whole in the window below where it starts and above foot (the console's
// status line, which stays at the window's foot): the room left there (--cm-room) bounds every circuit, and the estate's
// canvas is that tall. On the screen, the room is the screen's below the canvas's top, within the stage's padding.
// map: the console's circuit host, persistent while the circuit in it is drawn again; host: the camera's controls,
// persistent; stage: the persistent element around both that goes on the screen; draw(host, slots): the camera block
// drawn into it, patched so a pressed control keeps focus. show(view, key) after every draw: view the look shown (its
// camera, or none), key the circuit it is (a look, capability, child and run newly drawn opens fitted). full() says
// whether the canvas is on the screen; windowed() returns it to the console, settled when it has.
// Leave the zoom and full-screen controls in reach when the run strip and
// fixtures wrap. On very short windows the stage itself still scrolls.
const FLOOR=120;
export function mountCamera({map,host,stage,draw,foot=null}) {
  let P=null,key=null,cam=null,drag=null,swallow=false,said='',refused='';
  const svg=()=>map.querySelector('svg.cm-circuit');
  const full=()=>Boolean(stage) && document.fullscreenElement===stage;
  const screenNow=()=>({able:Boolean(stage?.requestFullscreen && document.fullscreenEnabled),full:full(),...(refused ? {refused} : {})});
  // Each drawing's own fit while the camera holds it: its view box and its viewBox animation, given back on Fit.
  const own=new WeakMap();
  function hold(s) {
    const v=viewBox(cam);
    if(!own.has(s)) {
      const glide=s.querySelector(':scope > animate[attributeName=viewBox]');
      own.set(s,{box:s.getAttribute('viewBox'),glide,next:glide?.nextSibling ?? null});
      glide?.remove();
    }
    if(s.getAttribute('viewBox')!==v) s.setAttribute('viewBox',v);
  }
  function release(s) {
    const was=own.get(s);
    if(!was) return;
    own.delete(s);
    if(was.box) s.setAttribute('viewBox',was.box);
    if(was.glide) {
      s.insertBefore(was.glide,was.next?.parentNode===s ? was.next : s.firstChild);
      // The drawing's clock stands where the run clock put it: sample the glide again there.
      s.setCurrentTime?.(s.getCurrentTime?.() ?? 0);
    }
  }
  function paint() {
    const s=svg();
    if(s && P) { if(cam) hold(s); else release(s); }
    host.hidden=false;
    const slots=cameraSlots(cam,P,{drawn:Boolean(s),screen:screenNow()}),next=JSON.stringify(slots);
    if(next!==said) { said=next; draw(host,slots); }
  }
  // Full screen: the stage, the canvas and its controls, alone on the screen; asked again, or on the screen, it
  // returns them to the console. A window that refuses it is said on the control.
  function screen() {
    if(full()) return void windowed();
    if(!screenNow().able) return;
    stage.requestFullscreen({navigationUI:'hide'}).then(()=>{ refused=''; },e=>{ refused=e?.message || String(e); paint(); });
  }
  function windowed() {
    return full() ? document.exitFullscreen().catch(()=>{}) : Promise.resolve();
  }
  // The camera taken over the box the canvas shows now, mid-glide or whole.
  function take() {
    if(cam) return cam;
    const v=svg()?.viewBox.animVal;
    if(!v || !(v.width>0 && v.height>0)) return null;
    return cam=cameraOf({x:v.x,y:v.y,w:v.width,h:v.height});
  }
  const pointAt=(s,x,y)=>{ const m=s.getScreenCTM(); if(!m) return null; const p=new DOMPoint(x,y).matrixTransform(m.inverse()); return {x:p.x,y:p.y}; };
  // Zoomed about a place on the page, the canvas's middle where none is given.
  function zoomBy(by,x,y) {
    const s=svg();
    if(!s || !P) return;
    const r=s.getBoundingClientRect(),at=pointAt(s,x ?? r.left+r.width/2,y ?? r.top+r.height/2);
    if(!at || !take()) return;
    cam=zoomed(cam,by,at,P);paint();
  }
  // The view moved by the page's pixels.
  function panBy(dx,dy) {
    const s=svg();
    if(!s || !P || !take()) return;
    const a=s.getScreenCTM()?.a || 1;
    cam=panned(cam,dx/a,dy/a);paint();
  }
  // Fit: the whole drawing on the canvas, and the whole canvas in view.
  function fit() { cam=null;paint();if(!full()) map.scrollIntoView?.({block:'nearest'}); }
  let room=0;
  // What scrolls the page the canvas stands on: the nearest ancestor that scrolls (the shell's page pane, between the
  // shell's bar and its status bar), else the window.
  const scroller=()=>{ for(let n=map.parentElement;n && n!==document.body && n!==document.documentElement;n=n.parentElement) {
    const y=getComputedStyle(n).overflowY; if(y==='auto' || y==='scroll') return n; } return null; };
  // The room every circuit is held to: in the console, what the window shows of the page (in a pane, the pane's client
  // area, its scrollbars apart) below the canvas's top at the top of the page and above the status line; on the
  // screen, the screen's below the canvas's top and within the stage's padding. Each less the canvas's frame, and
  // never under FLOOR, below which a circuit is too small to read and the page scrolls instead.
  // Measured again when the window, the page, the status line or the stage changes size; and, in a pane, when what
  // the pane holds does, which moves the canvas's top.
  const seen=typeof ResizeObserver==='function' ? new ResizeObserver(()=>measure()) : null;
  let held=null;
  function measure() {
    const view=document.documentElement.clientHeight,top=map.getBoundingClientRect().top,pane=full() ? null : scroller();
    if(pane && pane!==held && seen) { held=pane; for(const n of pane.children) seen.observe(n); }
    const shows=pane ? Math.min(view,pane.getBoundingClientRect().top+pane.clientTop+pane.clientHeight) : view,scrolled=pane ? pane.scrollTop : scrollY;
    const below=full() ? 0 : foot && getComputedStyle(foot).position==='sticky' ? foot.offsetHeight : 0;
    const available=full() ? view-top-(parseFloat(getComputedStyle(stage).paddingBottom) || 0)-2 : shows-below-(top+scrolled)-12;
    const next=Math.max(FLOOR,Math.floor(available-host.offsetHeight));
    if(next!==room) { room=next; map.style.setProperty('--cm-room',next+'px'); map.style.scrollMarginBottom=(below+12)+'px'; }
  }
  measure();
  map.addEventListener('fixture-layout',measure);
  addEventListener('resize',measure);
  if(seen) { seen.observe(document.documentElement); seen.observe(host); if(foot) seen.observe(foot); if(stage) seen.observe(stage); }
  // On the screen and off it, by the control, F, Esc or the window: the room and the control follow.
  document.addEventListener('fullscreenchange',()=>{ measure(); paint(); });
  // Esc leaves the screen. A browser takes Esc for itself there; a window that hands it to the page (the desktop's)
  // leaves it here.
  document.addEventListener('keydown',e=>{ if(e.key==='Escape' && full()) { e.preventDefault(); windowed(); } });
  function keys(e) {
    if(e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input,textarea,select')) return;
    const k=e.key;
    if(k==='f' || k==='F') screen();
    else if(!P) return;
    else if(k==='+' || k==='=') zoomBy(P.step);
    else if(k==='-' || k==='_') zoomBy(1/P.step);
    else if(k==='0') fit();
    else if(k==='ArrowLeft' || k==='ArrowRight') panBy(k==='ArrowLeft' ? -P.pan : P.pan,0);
    else if(k==='ArrowUp' || k==='ArrowDown') panBy(0,k==='ArrowUp' ? -P.pan : P.pan);
    else return;
    e.preventDefault();
  }
  // Ctrl (or ⌘) with the wheel, or a pinch, zooms about the pointer; the wheel alone scrolls the page.
  map.addEventListener('wheel',e=>{
    if(!P || !(e.ctrlKey || e.metaKey) || !svg()) return;
    e.preventDefault();
    zoomBy(wheel(e.deltaY*(e.deltaMode===1 ? 16 : e.deltaMode===2 ? 400 : 1),P),e.clientX,e.clientY);
  },{passive:false});
  // A drag pans, from a part's link too, and opens nothing: past a few pixels it moves the drawing with the pointer,
  // and the click that ends it is swallowed.
  map.addEventListener('pointerdown',e=>{
    swallow=false;
    if(!P || (e.button!==0 && e.button!==1) || !svg()?.contains(e.target)) return;
    if(e.button===1) e.preventDefault();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  });
  map.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved) {
      if(Math.hypot(dx,dy)<4) return;
      drag.moved=true;
      map.setPointerCapture?.(e.pointerId);
      map.classList.add('cm-panning');
      getSelection()?.removeAllRanges();
    }
    drag.x=e.clientX;drag.y=e.clientY;
    panBy(-dx,-dy);
  });
  const end=e=>{ if(!drag || e.pointerId!==drag.id) return; swallow=drag.moved; drag=null; map.classList.remove('cm-panning'); };
  map.addEventListener('pointerup',end);
  map.addEventListener('pointercancel',end);
  map.addEventListener('click',e=>{ if(swallow) { swallow=false; e.preventDefault(); e.stopPropagation(); } },true);
  map.addEventListener('dragstart',e=>{ if(P && svg()?.contains(e.target)) e.preventDefault(); });
  map.addEventListener('keydown',keys);
  host.addEventListener('keydown',keys);
  host.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-camera-act]');
    if(!b || b.disabled) return;
    const name=b.dataset.cameraAct;
    if(name==='screen' || name==='windowed') return screen();
    if(!P) return;
    if(name==='in') zoomBy(P.step);
    else if(name==='out') zoomBy(1/P.step);
    else if(name==='fit') fit();
  });
  return {
    show(view,k) {
      P=view?.camera ?? null;
      if(k!==key) { key=k; cam=null; }
      paint(); measure();
    },
    full,
    windowed
  };
}
