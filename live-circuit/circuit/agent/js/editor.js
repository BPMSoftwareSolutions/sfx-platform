// @ts-check
import { icon } from '../../workbench/js/lens.js';
import { linesOf } from './syntax.js';
import GL from '../frontend/data/resolution/glyphs.json' with { type: 'json' };
import { basename, bufferOf, projectFiles } from './project-files.js';

/** @param {any} x */
const esc = x => String(x ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
/** @param {string} command @param {string} label @param {string} [cls] @param {string} [title] */
const button = (command,label,cls='',title='') => `<button type="button" data-t="ide:${esc(command)}" class="ed-button ${cls}"${title ? ' title="'+esc(title)+'" aria-label="'+esc(title)+'"' : ''}>${label}</button>`;
/** An imported file's language by its shortest fence, every other file by its glyph. @param {any} D @param {any} f */
function badge(D, f) {
  if (f.kind === 'import') return '<b class="ed-lang">' + esc(([...(D.languages[f.language]?.fences ?? [])].sort((a, b) => a.length - b.length)[0] ?? f.language).toUpperCase()) + '</b>';
  return icon(f.kind === 'feature' ? GL.serves : f.kind === 'cases' ? GL.fixture : f.kind === 'manifest' ? GL.files : GL.code);
}

/** @param {any} D @param {any} ide @param {any} files */
export function explorerHtml(D, ide, files) {
  if (ide.hidden) return '';
  if (!ide.enabled) ide = {...ide, file:ide.tracked};
  const {words:W,paths:P}=D.surface.workspace;
  const active=files[ide.file];
  const item=(/** @type {any} */ f)=>{
    const on=f.path===ide.file;
    const label=f.kind === 'import' ? f.name : basename(f.path);
    const line=button('open:'+f.path, badge(D,f)+'<span>'+esc(label)+'</span>'+(ide.edits[f.path]!=null?' ●':''),'ed-file'+(on?(ide.enabled?' seg-b on':' on'):''),f.path);
    const links=on && f.calls?.length ? f.calls.map((/** @type {any} */ e)=>e.target ?
      button('follow:'+e.operation, icon(GL.trail)+esc(e.operation)+' → '+esc(basename(e.target).replace(P.sej,'')), 'ed-link',e.target) : '').join('') : '';
    const callers=on && f.sc ? Object.values(files).filter(k=>k.calls?.some((/** @type {any} */ e)=>e.target===f.path)).map(k=>
      button('open:'+k.path,icon(GL.back)+esc(basename(k.path)),'ed-link',W.caller+' · '+k.name)).join('') : '';
    return line+(links||callers?'<div class="ed-links">'+links+callers+'</div>':'');
  };
  const group=(/** @type {string} */ dir, title=dir)=>{
    const expanded=ide.expanded.includes(dir), entries=Object.values(files).filter(f=>f.path.startsWith(dir+'/')).sort((a,b)=>Number(!!a.origin?.origin)-Number(!!b.origin?.origin));
    return button('folder:'+dir,icon(GL.trail)+esc(title)+'<small>'+entries.length+'</small>','ed-folder'+(expanded?' expanded':''))+
      (expanded?entries.map((f,i)=>(f.origin?.origin && !entries[i-1]?.origin?.origin?'<div class="ed-sub">'+esc(W.runtime)+'</div>':'')+item(f)).join(''):'');
  };
  return `<aside id="project-explorer" class="ed-layout ed-explorer" aria-label="${esc(W.explorer)}">
    <header><span>${esc(W.explorer)}</span><button class="ed-button" data-t="explorer" type="button" title="${esc(W.collapseExplorer)} · ${esc(W.sidebarKey)}" aria-label="${esc(W.collapseExplorer)}">${icon(GL.close)}</button></header>
    <div class="ed-tree">${group(P.repository,W.imported)}
      <h3>${esc(W.project)}</h3>
      ${files[P.manifest]? item(files[P.manifest])+[P.features,P.circuits,P.fixtures,P.bindings].map(x=>group(x)).join(''):'<p>'+esc(W.pending)+'</p>'}
    </div>
    ${active?.feature?'<footer>'+button('open:'+active.feature,icon(GL.serves)+esc(basename(active.feature)),'',active.feature)+'</footer>':''}
  </aside>`;
}

/** Line numbers and highlighted code scroll together. The real textarea keeps
 * native selection, clipboard, caret and undo when the shell is morphed.
 * @param {any} D @param {any} f @param {any} ide @param {any} [span] */
function code(D,f,ide,span=null) {
  const W=D.surface.workspace.words;
  const text=f.text, first=f.origin?.origin?.first ?? 1;
  const lines=linesOf(D.languages, f.language,text), source=text.split('\n');
  const start=source.findIndex((/** @type {string} */ l)=>/^\s*"steps"\s*:/.test(l));
  const step = ide.focus || (f.sc && !f.error ? f.value.steps[0]?.name : '');
  const line=span ? span.lines[0]-first : step && start!==-1 ? source.findIndex((/** @type {string} */ l,/** @type {number} */ i)=>i>start && l.includes('"name": "'+step+'"')) : -1;
  const selected=ide.suggestions[0], point=selected? text.slice(0,selected.start).split('\n').length-1 : -1;
  const pos=point>=0 ? point : ide.highlight ?? line;
  const active=(/** @type {number} */ i)=>span ? i+first>=span.lines[0] && i+first<=span.lines[1] : pos===i;
  const numbers=lines.map((_,i)=>`<span class="${active(i)?'ed-here':''}">${first+i}</span>`).join('');
  const body=lines.map((l,i)=>`<div class="ed-line${active(i)?' ed-here':''}">${l||' '}</div>`).join('');
  const readonly=!f.editable || ide.frames.length;
  const options=selected? `<div class="ed-complete" role="listbox" aria-label="${esc(W.suggest)}">
      ${ide.suggestions.map((/** @type {any} */ o,/** @type {number} */ i)=>button('accept:'+i, icon(GL.code)+'<b>'+esc(o.value)+'</b><small>'+esc(o.from)+'</small>',i===ide.pick?'picked':'')).join('')}</div>`:'';
  return `<div class="ed-code" data-path="${esc(f.path)}" data-line="${pos}" data-position="${esc(ide.focus)}">
    <div class="ed-gutter" aria-hidden="true">${numbers}</div>
    <div class="ed-text"><pre class="ed-paint" aria-hidden="true">${body}</pre>
    <textarea wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${esc(f.path)}" data-t="input:sej" ${readonly?'readonly':''}>${esc(text)}</textarea>${options}</div>
  </div>`;
}

/** @param {any} D @param {any} ide @param {any} f @param {any} api */
function flow(D,ide,f,api) {
  if (!f.value?.steps || !Array.isArray(f.value.steps) || f.error) return '';
  const W=D.surface.workspace.words;
  const frame=ide.frames.at(-1);
  const parts=f.value.steps.map((/** @type {any} */ step)=>{
    const t=step.name, op=f.sc?.operations.find((/** @type {any} */ x)=>x.id===t);
    const part=!ide.frames.length && op && api.issue && api.spec.obligation===f.sc.obligation;
    const reached=frame?.events.slice(0,frame.index).some((/** @type {any} */ e)=>e.name===t);
    const label=op?.label??t;
    const cls=t===(ide.focus || (f.sc && f.value.steps[0]?.name))?' on seg-b':reached?' done':'';
    return `<button class="ed-button${cls}" data-t="${part?'part:operation:':'ide:line:'}${esc(t)}" title="${esc(t)} · ${esc(step.provider??'')}">${esc(label)}</button>`;
  });
  return `<nav class="ed-flow" aria-label="${esc(W.position)}">${parts.join(icon(GL.trail))}</nav>`;
}

/** @param {any} D @param {any} ide @param {any} file */
function consoleHtml(D,ide,file) {
  const W=D.surface.workspace.words;
  const frame=ide.frames.at(-1), result=ide.result;
  if (file.error || ide.message) return `<div class="ed-message" role="status">${esc(file.error || ide.message)}</div>`;
  if (!frame && !result) return '';
  const ev=frame?.events[frame.index], last=ide.last;
  const row=(/** @type {string} */ key,/** @type {string} */ value)=>`<div><span>${esc(key)}</span> <code>${esc(value)}</code></div>`;
  if (frame) return `<section class="ed-inspect"><div><strong>${esc(W.stack)}</strong>
    ${[...ide.frames].reverse().map((/** @type {any} */ x)=>row(basename(x.path),x.events[x.index].name)).join('')}</div>
    <div><strong>${esc(frame.fixture)} · ${esc(frame.kernel)}</strong>
    ${last?row(W.returned,last.name+' → '+last.value):''}
    ${row(W.provider,ev.provider)}
    ${row(W.request,ev.input ? JSON.stringify(ev.input) : frame.input)}</div></section>`;
  return `<section class="ed-result" role="status"><strong>${esc(W.scope)} ${ide.runNumber??1} · ${esc(result.fixture)}</strong>
    <b class="${result.holds?'ed-pass':'ed-fail'}">${esc(result.holds ? W.match : W.different)} · ${esc(result.outcome)}</b>
    <code>${esc(result.kernel)} · ${esc(result.digest)}</code></section>`;
}

/** @param {any} D @param {any} s @param {any} api @param {string} diagnostic */
export function editorHtml(D,s,api,diagnostic) {
  const ide=s.ide, files=projectFiles(D,api), f=bufferOf(D,files,ide,ide.file);
  const {words:W,paths:P}=D.surface.workspace;
  const dirty=ide.edits[f.path]!=null, frame=ide.frames.at(-1);
  const tabs=ide.tabs.filter((/** @type {string} */ p)=>files[p]).map((/** @type {string} */ p)=>
    `<span class="ed-tab${p===f.path?' active':''}">${button('open:'+p,badge(D,files[p])+esc(basename(p))+(ide.edits[p]!=null && ide.saved[p]!==bufferOf(D,files,ide,p).digest?' ●':''),p===f.path?'seg-b on':'',p)}
     ${ide.tabs.length>1?button('close:'+p,icon(GL.close),'ed-x',W.close):''}</span>`).join('');
  const handle=(/** @type {string} */ cmd,/** @type {string} */ text, key='', glyph='')=>button(cmd,(glyph?icon(glyph):'')+'<span>'+esc(text)+'</span>'+(key?'<kbd>'+esc(key)+'</kbd>':''),'ed-action',text);
  let actions='';
  if (frame) actions=handle('resume',W.resume,'F5',GL.run)+handle('over',W.over,'F10')+handle('into',W.into,'F11')+
    (ide.frames.length>1?handle('out',W.out,'⇧F11'):'')+handle('stop',W.stop,'',GL.close);
  else if(f.editable){
    actions=handle('suggest',W.suggest,W.help,GL.agent);
    if(dirty)actions+=(!f.error && ide.saved[f.path]!==f.digest?handle('save',W.save,'',GL.saveFile):'')+handle('revert',W.revert);
    if(f.sc && !f.error){
      const id=ide.fixture??f.cases[0]?.id;
      actions+=`<select aria-label="${esc(W.fixture)}" data-editor-fixture>${f.cases.map((/** @type {any} */ c)=>`<option value="${esc(c.id)}"${c.id===id?' selected':''}>${esc(c.label)}</option>`).join('')}</select>`;
      actions+=handle('run',W.run,'',GL.run)+handle('debug',W.debug,'',GL.debug);
      if(api.span(f.sc,ide.focus))actions+=handle('compare',W.compare,'',GL.compare);
    }
    if(api.issue?.proposed && !api.issue.applied && f.sc)actions+=handle('binding',W.binding,'',GL.call);
  }
  const compact = frame || (f.kind==='binding' && !api.issue?.applied) || api.issue?.checked;
  const history = diagnostic && compact ? '<details class="ed-history"><summary>'+esc(api.issue.status)+' · '+esc(api.issue.operation)+' · '+esc(api.issue.path)+' L'+esc(api.issue.line)+'</summary>'+diagnostic+'</details>' : diagnostic;
  const filePane = (/** @type {any} */ file, /** @type {any} */ range=null) => `<div class="ed-pane">
    <div class="ed-crumb">${range?'<a title="'+esc(range.link)+'" target="_blank" rel="noopener" href="'+esc(range.link)+'">'+esc(file.path.split('/').join('  /  '))+'</a>':esc(file.path.split('/').join('  /  '))}<small>${range?esc(range.lines.join('–')):esc(file.digest.slice(7,19))}</small></div>
    ${code(D,file,ide,range)}</div>`;
  const span=ide.compare && ide.span;
  const comparison=span?filePane(files[P.repository+'/'+span.path],span):'';
  const manifest=f.kind==='manifest'?`<div class="ed-manifest"><h3>${esc(W.manifest)} · ${f.value.files.length}</h3>
    ${f.value.files.map((/** @type {any} */ v)=>button('open:'+v.path,badge(D,files[v.path])+'<span>'+esc(v.path)+'</span><code>'+esc(v.digest.slice(7,19))+'</code>','ed-entry',v.digest)).join('')}</div>`:'';
  return `<div class="ed-layout${frame?' debugging':''}">
    <div class="ed-main"><div class="ed-tabs">${tabs}</div>
      ${actions?'<div class="ed-actions">'+actions+'</div>':''}
      ${history}
      <div class="ed-path">${flow(D,ide,f,api)}</div>
      <div class="ed-panes">${manifest||filePane(f)}${comparison}</div>
      ${consoleHtml(D,ide,f)}
      <footer><span>${esc(frame?W.paused:dirty?W.working:f.editable?W.editable:W.readOnly)}</span>
       ${ide.caller?'<span>'+esc(W.caller)+' '+esc(basename(ide.caller))+' · '+esc(ide.via)+'</span>':''}
       <span>${esc(api.world.label)} · ${esc(f.digest.slice(7,19))}</span>
       ${manifest?'':'<span data-editor-line>'+esc(W.line)+' 1</span>'}<span>${esc(f.language.toUpperCase())}</span></footer>
    </div></div>`;
}
