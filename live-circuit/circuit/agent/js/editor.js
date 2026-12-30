// @ts-check
import { icon } from '../../workbench/js/lens.js';
import { debugInput, runsOnKernel } from './estate-project.js';
import { answerText } from './transform-debug.js';
import { linesOf, valuesOf } from './syntax.js';
import GL from '../frontend/data/resolution/glyphs.json' with { type: 'json' };
import { basename, bufferOf, projectFiles, stepLines, conditionOf, pointsOf, fileSource, sejOutline, selectedFixture } from './project-files.js';

/** @param {any} x */
const esc = x => String(x ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
/** @param {string} command @param {string} label @param {string} [cls] @param {string} [title] */
const button = (command,label,cls='',title='') => `<button type="button" data-t="ide:${esc(command)}" class="ed-button ${cls}"${title ? ' title="'+esc(title)+'" aria-label="'+esc(title)+'"' : ''}>${label}</button>`;
/** The original run, independent of the runs that converted its capabilities. @param {any} origin */
function sourceRun(origin) {
  if (!origin) return '';
  const query = new URLSearchParams({ run: origin.runId });
  if (origin.capabilityId) query.set('capability', origin.capabilityId);
  if (origin.namespaceId) query.set('namespace', origin.namespaceId);
  query.set('at', 'observe');
  query.set('look', 'estate');
  return `<p><a href="/circuit/explorer?${esc(query)}" target="_blank" rel="noopener">Source run · ${esc(origin.runId.slice(0, 8))}</a></p>`;
}
/** @param {any} estate @param {any} replay */
function sourceFixtures(estate, replay) {
  if (!estate.origin) return '';
  const suite = estate.suite;
  if (!suite) return '<p role="status">Reading source run…</p>';
  const fixtures = suite.visits.filter((/** @type {any} */ v) => v.example).length;
  const issue = replay?.issue || suite.issue;
  if (replay?.pending) return '<p role="status">Running source run fixtures…</p>';
  const rows = suite.visits.map((/** @type {any} */ v) => {
    const title = esc([v.cursor, v.capability, v.scenario].filter(Boolean).join(' · '));
    const result = v.issue || replay?.results.get(v.cursor) || (!v.entry && v.invocation ? 'Invocation at ' + v.invocation : '');
    return `<li>${v.path ? button('visit:' + v.cursor, title, 'ed-action') : title} ${esc(result)}</li>`;
  });
  return `<p role="status">${fixtures} fixtures · ${suite.visits.length} scenario visits${replay ? ' · ' + esc(replay.summary) : ''}</p>
    ${issue ? '<p role="alert">' + esc(issue) + '</p>' : ''}
    <details open><summary>Source run fixtures</summary><ol>${rows.join('')}</ol></details>`;
}
/** An imported file's language by its shortest fence, every other file by its glyph. @param {any} D @param {any} f */
function badge(D, f) {
  if (f.kind === 'import') return '<b class="ed-lang">' + esc(([...(D.languages[f.language]?.fences ?? [])].sort((a, b) => a.length - b.length)[0] ?? f.language).toUpperCase()) + '</b>';
  return icon(f.kind === 'feature' ? GL.serves : f.kind === 'cases' || f.kind === 'fixtures' ? GL.fixture : f.kind === 'manifest' ? GL.files : GL.code);
}

/** @param {any} D @param {any} ide @param {any} files @param {{ title?: string, pending?: string, framed?: boolean, scenarios?: any }} [o] a project of its own: its name, and what stands before it has files; scenarios: its feature's, each with its status (scenario-evidence.js scenarioList); framed: the workspace's window gives it its title and its commands */
export function explorerHtml(D, ide, files, o = {}) {
  if (ide.hidden) return '';
  if (!ide.enabled) ide = {...ide, file:ide.tracked};
  const {words:W,paths:P}=D.surface.workspace;
  const active=files[ide.file];
  const disclosure = (/** @type {string} */ id, /** @type {string} */ name) =>
    `<button type="button" class="ed-button ed-disclose" data-t="ide:folder:${esc(id)}" aria-expanded="${ide.expanded.includes(id)}" aria-label="${esc(name)}" title="${esc(name)}">${icon(GL.trail)}</button>`;
  const outline = (/** @type {any} */ f, scenario = 0, scope = '') => {
    if (f.error) return '<p>' + esc(f.error) + '</p>';
    const list = f.value?.scenarios;
    if (!scope && Array.isArray(list) && list.length > 1) return list.map((x, i) =>
      '<div class="ed-sub">' + esc(x?.scenarioId ?? String(i + 1)) + '</div>' + outline(f, i, i + '/')).join('');
    const at = fileSource(ide, f), path = f.path, { sections } = sejOutline(D, f, scenario);
    const jump = (/** @type {any} */ entry, /** @type {string} */ glyph, count = 0) =>
      button('locate:' + encodeURIComponent(path) + ':' + scope + entry.part,
        icon(glyph) + '<span>' + esc(entry.label) + '</span>' + (count ? '<small>' + count + '</small>' : ''),
        'ed-symbol' + (at?.part === entry.part && at.scenario === scenario ? ' on' : ''), entry.label + ' · ' + path);
    const local = (/** @type {any} */ provider) => {
      const ids = new Set([provider.label]);
      for (const step of Array.isArray(f.value?.steps) ? f.value.steps : []) {
        if (step?.provider !== provider.label) continue;
        const ranges = step.expression?.fields?.at?.value;
        if (Array.isArray(ranges)) for (const range of ranges) if (range?.circuit) ids.add(range.circuit);
      }
      return Object.values(files).filter(x => x.path !== path && ids.has(x.value?.id ?? x.value?.capabilityId) &&
        (x.path.endsWith(P.sej) || x.kind === 'binding')).map(x =>
        button('open:' + x.path, icon(GL.call) + '<span>' + esc(x.path) + '</span>', 'ed-symbol ed-local', W.open + ' · ' + x.path)).join('');
    };
    return '<div class="ed-outline">' + sections.map(section => {
      const { part, label, items } = section, id = path + '#' + scope + part;
      const providers = part === 'legend-provider';
      const glyph = providers ? GL.member : part === 'given' ? GL.serves : part === 'event' ? GL.circuit : GL.ok;
      const children = ide.expanded.includes(id) ? items.map((/** @type {any} */ x) =>
        jump(x, providers ? GL.member : GL.code, x.uses.length > 1 ? x.uses.length : 0) + (providers ? local(x) : '')).join('') : '';
      return '<div class="ed-branch">' + (items.length ? disclosure(id, W.outline + ' · ' + label + ' · ' + path) : '')
        + jump(section, glyph, items.length) + '</div>' + (children ? '<div class="ed-outline">' + children + '</div>' : '');
    }).join('') + '</div>';
  };
  const item=(/** @type {any} */ f, display='')=>{
    const on=f.path===ide.file;
    const label=f.kind === 'import' ? f.name : display || basename(f.path);
    const open=button('open:'+f.path, badge(D,f)+'<span>'+esc(label)+'</span>'+(ide.edits[f.path]!=null?' ●':''),'ed-file'+(on?(ide.enabled?' seg-b on':' on'):''),f.path);
    // A feature opens to its scenarios, each with what its evidence says of it.
    const own = o.scenarios?.path === f.path ? o.scenarios : null;
    const line = own ? '<div class="ed-branch">' + disclosure(f.path, 'Scenarios · ' + f.path) + open + '</div>'
      + (ide.expanded.includes(f.path) ? '<div class="ed-outline">' + own.scenarios.map((/** @type {any} */ x) =>
        '<button type="button" class="ed-button ed-symbol ed-scenario' + (own.on === x.id ? ' on' : '') + '" data-t="build:scenario:' + esc(x.id) + '" data-status="' + x.status + '" title="' + esc(x.word + ' · ' + x.title + ' · ' + x.why) + '"><span>' + esc(x.title) + '</span><small>' + esc(x.word) + '</small></button>').join('') + '</div>' : '')
      : f.path.endsWith(P.sej)
      ? '<div class="ed-branch">' + disclosure(f.path, W.outline + ' · ' + f.path) + open + '</div>'
        + (ide.expanded.includes(f.path) ? outline(bufferOf(D, files, ide, f.path)) : '') : open;
    const links=on && f.calls?.length ? f.calls.map((/** @type {any} */ e)=>e.target ?
      button('follow:'+e.operation, icon(GL.trail)+esc(e.operation)+' → '+esc(basename(e.target).replace(P.sej,'')), 'ed-link',e.target) : '').join('') : '';
    const callers=on && f.sc ? Object.values(files).filter(k=>k.calls?.some((/** @type {any} */ e)=>e.target===f.path)).map(k=>
      button('open:'+k.path,icon(GL.back)+esc(basename(k.path)),'ed-link',W.caller+' · '+k.name)).join('') : '';
    return line+(links||callers?'<div class="ed-links">'+links+callers+'</div>':'');
  };
  const group=(/** @type {string} */ dir, title=dir)=>{
    const expanded=ide.expanded.includes(dir), entries=Object.values(files).filter(f=>f.path.startsWith(dir+'/')).sort((a,b)=>Number(!!a.origin?.origin)-Number(!!b.origin?.origin));
    return button('folder:'+dir,icon(GL.trail)+esc(title)+'<small>'+entries.length+'</small>','ed-folder'+(expanded?' expanded':''))+
      (expanded?entries.map((f,i)=>(f.origin?.origin && !entries[i-1]?.origin?.origin?'<div class="ed-sub">'+esc(W.runtime)+'</div>':'')+item(f,f.path.slice(dir.length+1))).join(''):'');
  };
  const folders = [P.features,P.circuits,P.fixtures,P.bindings];
  const extra = new Set(Object.keys(files).filter(p => p.includes('/') && !p.startsWith(P.repository+'/')).map(p => p.split('/')[0]));
  // What Build keeps for itself, its manifest, its document and its stages, is no file of the engineer's.
  const bare = !Object.keys(files).some(p => p !== P.manifest && p !== P.project && !p.startsWith(P.edits+'/'));
  if (bare) extra.delete(P.edits);
  const roots = Object.values(files).filter(f => !f.path.includes('/') && (f.kind === 'saved' || f.path.endsWith(P.sej)));
  return `<aside id="project-explorer" class="ed-layout ed-explorer" aria-label="${esc(W.explorer)}">
    ${o.framed ? '' : `<header><span>${esc(W.explorer)}</span><button class="ed-button" data-t="explorer" type="button" title="${esc(W.collapseExplorer)} · ${esc(W.sidebarKey)}" aria-label="${esc(W.collapseExplorer)}">${icon(GL.close)}</button></header>`}
    <div class="ed-tree">${Object.values(files).some(f=>f.path.startsWith(P.repository+'/')) ? group(P.repository,W.imported) : ''}
      <h3>${esc(o.title ?? (!files[P.manifest] && extra.size ? 'Transform draft' : W.project))}</h3>
      ${files[P.manifest]? item(files[P.manifest])+roots.map(f=>item(f)).join('')+[...new Set([...folders,...extra])].map(x=>group(x)).join('')+(bare?'<p>'+esc(W.emptyProject)+'</p>':''):extra.size?[...extra].map(x=>group(x)).join(''):'<p>'+esc(o.pending ?? (Object.keys(files).length ? W.pending : W.emptyProject))+'</p>'}
    </div>
    ${active?.feature?'<footer>'+button('open:'+active.feature,icon(GL.serves)+esc(basename(active.feature)),'',active.feature)+'</footer>':''}
  </aside>`;
}

/** Native scrolling belongs to the textarea. Its two painted siblings have no
 * scrollbars, so match the usable viewport before copying the offsets at the
 * last line or column. Each pane, including a comparison, owns its layers.
 * @param {HTMLTextAreaElement} input */
export function syncEditorScroll(input) {
  const text = input.parentElement, paint = /** @type {HTMLElement} */ (input.previousElementSibling);
  const gutter = /** @type {HTMLElement} */ (text?.previousElementSibling);
  if (!paint?.classList.contains('ed-paint') || !gutter?.classList.contains('ed-gutter')) return;
  const { clientWidth, clientHeight, scrollTop, scrollLeft } = input;
  if (!clientWidth || !clientHeight) return;
  const width = clientWidth + 'px', height = clientHeight + 'px';
  if (paint.style.width !== width) paint.style.width = width;
  if (paint.style.height !== height) paint.style.height = gutter.style.height = height;
  paint.scrollLeft = scrollLeft;
  paint.scrollTop = gutter.scrollTop = scrollTop;
}

/** Line numbers and highlighted code scroll together. The real textarea keeps
 * native selection, clipboard, caret and undo when the shell is morphed.
 * @param {any} D @param {any} f @param {any} ide @param {any} [span] */
function code(D,f,ide,span=null) {
  const W=D.surface.workspace.words;
  const text=f.text, first=f.origin?.origin?.first ?? 1;
  const site = !span && fileSource(ide, f)?.site;
  const lines=linesOf(D.languages, f.language,text,site);
  const step = ide.focus || (f.sc && !f.error ? f.value.steps[0]?.name : '');
  const at=span?{}:stepLines(f);
  const line=span ? span.lines[0]-first : at[step] ?? -1;
  const selected=ide.suggestions[0], point=selected? text.slice(0,selected.start).split('\n').length-1 : -1;
  const pos=point>=0 ? point : site?.line ?? ide.highlight ?? line;
  const active=(/** @type {number} */ i)=>span ? i+first>=span.lines[0] && i+first<=span.lines[1] : pos===i;
  // A breakpoint can stand on each step's line of a circuit file; the paused step and the cursor are marked beside it.
  const onLine=Object.fromEntries(Object.entries(at).map(([k,v])=>[v,k])), points=ide.points[f.path]??{};
  const top=ide.frames.at(-1), paused=top?.path===f.path ? top.events[top.index]?.name : null;
  const mark=(/** @type {number} */ i)=>{
    const t=onLine[i];
    if (!t) return '';
    const p=points[t], label=`${p?W.removeBreakpoint:W.breakpoint} · ${t}${p?.condition?' · '+W.condition+' '+p.condition:''}`;
    return `<button type="button" class="ed-bp${p?' on':''}${p?.condition?' cond':''}" data-t="ide:point:${esc(t)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${!!p}"></button>`;
  };
  const numbers=lines.map((_,i)=>`<span class="${[active(i)?'ed-here':'',onLine[i]&&onLine[i]===paused?'ed-pc':'',onLine[i]&&onLine[i]===ide.cursor?'ed-cursor':''].filter(Boolean).join(' ')}">${mark(i)}${first+i}</span>`).join('');
  const body=lines.map((l,i)=>`<div class="ed-line${active(i)?' ed-here':''}${onLine[i]&&onLine[i]===paused?' ed-pc':''}">${l||' '}</div>`).join('');
  const readonly=!(f.editable || (f.estate && ide.repairPath === f.path)) || ide.frames.length;
  const options=selected? `<div class="ed-complete" role="listbox" aria-label="${esc(W.suggest)}">
      ${ide.suggestions.map((/** @type {any} */ o,/** @type {number} */ i)=>button('accept:'+i, icon(GL.code)+'<b>'+esc(o.value)+'</b><small>'+esc(o.from)+'</small>',i===ide.pick?'picked':'')).join('')}</div>`:'';
  return `<div class="ed-code" data-path="${esc(f.path)}" data-line="${pos}" data-position="${esc(ide.focus)}"${site ? ` data-offset="${site.offset}"` : ''}>
    <div class="ed-gutter">${numbers}</div>
    <div class="ed-text"><pre class="ed-paint" aria-hidden="true">${body}</pre>
    <textarea wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="${esc(f.path)}" data-t="input:sej" ${readonly?'readonly':''}>${esc(text)}</textarea>${options}</div>
  </div>`;
}

/** @param {any} D @param {any} ide @param {any} f @param {any} api */
function flow(D,ide,f,api) {
  if (!f.value?.steps || !Array.isArray(f.value.steps) || f.error) return '';
  const W=D.surface.workspace.words;
  const frame=ide.frames.at(-1);
  const source = fileSource(ide, f);
  const current = source ? source.site.step : ide.focus || (f.sc && f.value.steps[0]?.name);
  const parts=f.value.steps.map((/** @type {any} */ step)=>{
    const t=step.name, op=f.sc?.operations.find((/** @type {any} */ x)=>x.id===t);
    const part=!ide.frames.length && op && api.issue && api.spec.obligation===f.sc.obligation;
    const reached=frame?.events.slice(0,frame.index).some((/** @type {any} */ e)=>e.name===t);
    const label=op?.label??t, point=ide.points[f.path]?.[t];
    const cls=(t===current?' on seg-b':reached?' done':'')+(point?' has-bp':'')+(t===ide.cursor?' at-cursor':'');
    const press=frame && frame.path===f.path ? 'ide:cursor:' : part ? 'part:operation:' : 'ide:line:';
    return `<button class="ed-button${cls}" data-t="${press}${esc(t)}" title="${esc(t)} · ${esc(step.provider??'')}${point?' · '+esc(W.breakpoint):''}">${point?icon(point.condition?GL.condition:GL.breakpoint):''}${esc(label)}</button>`;
  });
  return `<nav class="ed-flow" aria-label="${esc(W.position)}">${parts.join(icon(GL.trail))}</nav>`;
}

/** A value as the Variables pane shows it: a list by its length, anything else as JSON. @param {any} v */
const shown=(v)=>Array.isArray(v)?`[${v.length}]`:JSON.stringify(v??null);
/** A request or an answer in one line: each field as the Variables pane shows it. @param {any} v */
const brief=(v)=>v && typeof v==='object' && !Array.isArray(v)?`{${Object.entries(v).map(([k,x])=>`${k}: ${shown(x)}`).join(', ')}}`:typeof v==='string'?v:shown(v);

/** @param {any} D @param {any} ide @param {any} file */
export function consoleHtml(D,ide,file) {
  const W=D.surface.workspace.words;
  const frame=ide.frames.at(-1), result=ide.result;
  if (file.error || ide.message) return `<div class="ed-message" role="status">${esc(file.error || ide.message)}</div>`;
  if (!frame && !result) return '';
  const ev=frame?.events[frame.index], last=ide.last;
  const row=(/** @type {string} */ key,/** @type {string} */ value,cls='')=>`<div${cls?` class="${cls}"`:''}><span>${esc(key)}</span> <code>${esc(value)}</code></div>`;
  const results=ide.results.length?`<strong>${icon(GL.fixture)}${esc(W.fixtures)}</strong>${ide.results.map((/** @type {any} */ r)=>row(r.label,`${r.outcome}${r.holds || r.trial?'':' ≠ '+r.expected}`,r.trial?'':r.holds?'ed-pass':'ed-fail')).join('')}`:'';
  const skipped=ide.skipped.length?`<strong>${icon(GL.condition)}${esc(W.passed)}</strong>${ide.skipped.map((/** @type {any} */ k)=>row(k.label,`${k.step} · ${W.condition} ${JSON.stringify(k.value)}`)).join('')}`:'';
  if (frame) {
    const hit=ide.hit?`<div class="ed-hit">${icon(ide.hit.condition?GL.condition:GL.breakpoint)}<b>${esc(W.hit)} · ${esc(ide.hit.step)}</b>${ide.hit.condition?`<code>${esc(W.condition)} ${esc(ide.hit.refused??JSON.stringify(ide.hit.value))}</code>`:''}</div>`:'';
    const vars=Object.entries(ev.scope??{}).map(([k,v])=>row(k,shown(v))).join('');
    // Two columns: where it is (the stack and the scope), and what it runs (the fixture, the call, what it passed and what ended).
    return `<section class="ed-inspect">${hit}${ev.fault ? '<strong class="ed-fail" role="alert">' + esc(ev.fault) + '</strong>' : ''}<div><strong>${esc(W.stack)}</strong>
    ${[...ide.frames].reverse().map((/** @type {any} */ x)=>row(basename(x.path),x.events[x.index].name)).join('')}
    <strong>${esc(W.variables)}</strong>${vars||`<em>${esc(W.noVariables)}</em>`}</div>
    <div><strong>${esc(frame.fixture)} · ${esc(frame.kernel)}${ide.queue.length||ide.results.length?` · ${ide.results.length+1} ${esc(W.of)} ${ide.results.length+1+ide.queue.length}`:''}</strong>
    ${last?row(W.returned,last.name+' → '+brief(last.value)):''}
    ${row(W.provider,ev.provider)}
    ${row(W.request,brief(ev.input ?? frame.input))}${skipped}${results}</div></section>`;
  }
  if (result.trial || result.detail) return `<section class="ed-result" role="status"><strong>${esc(result.fixture)}</strong>
    <b class="${result.detail ? 'ed-fail' : ''}">${esc(result.detail || result.outcome)}</b>
    <code>${esc(result.kernel)} · ${esc(result.digest)}</code></section>
    ${result.response != null ? '<section class="ed-inspect"><code>' + esc(JSON.stringify(result.response)) + '</code></section>' : ''}`;
  return `<section class="ed-result" role="status"><strong>${esc(W.scope)} ${ide.runNumber??1} · ${esc(result.fixture)}</strong>
    <b class="${result.holds?'ed-pass':'ed-fail'}">${esc(result.holds ? W.match : W.different)} · ${esc(result.outcome)}</b>
    <code>${esc(result.kernel)} · ${esc(result.digest)}</code></section>${skipped||results?`<section class="ed-inspect"><div>${skipped}</div><div>${results}</div></section>`:''}`;
}

/** Every breakpoint the editor holds, by file and step, each condition shown in colour, each editable and removable; and the condition being
 * written, checked by rule as it is typed. @param {any} D @param {any} ide @param {any} files */
export function pointsHtml(D,ide,files) {
  const W=D.surface.workspace.words;
  const all=pointsOf(ide);
  if (!all.length && !ide.editing) return '';
  const paint=(/** @type {string} */ text)=>linesOf(D.languages,valuesOf(D.languages),text).join('');
  const e=ide.editing, check=e && conditionOf(D,bufferOf(D,files,ide,e.path),e.step,e.text);
  const editor=e?`<div class="ed-condition" data-point="${esc(e.path)}#${esc(e.step)}">
      <b>${icon(GL.condition)}${esc(W.condition)} · ${esc(basename(e.path))} · ${esc(e.step)}</b>
      <div class="ed-cond-field"><pre aria-hidden="true">${paint(e.text)||' '}</pre><input data-form="condition" data-t="input:condition" value="${esc(e.text)}" spellcheck="false" autocomplete="off" placeholder="${esc(W.conditionHint)}" aria-label="${esc(W.condition)}" aria-invalid="${!!(e.text.trim()&&check.error)}"></div>
      <small>${e.text.trim()?esc(check.error||`${W.reads} ${check.reads.join(' · ')}`):esc(W.conditionHint)}</small>
      ${!e.text.trim()||!check.error?button('keep',icon(GL.accept)+'<span>'+esc(W.keep)+'</span>','ed-action',W.keep):''}${button('cancel','<span>'+esc(W.cancel)+'</span>','ed-action',W.cancel)}</div>`:'';
  const list=all.map(p=>`<div class="ed-point">${icon(p.condition?GL.condition:GL.breakpoint)}<span>${esc(basename(p.path))} · ${esc(p.step)}${p.condition?` <small>${esc(W.reads)} ${esc(conditionOf(D,bufferOf(D,files,ide,p.path),p.step,p.condition).reads.join(' · '))}</small>`:''}</span>
      ${button('condition:'+p.path+'#'+p.step,icon(GL.edit),'ed-x',W.editCondition)}${button('unpoint:'+p.path+'#'+p.step,icon(GL.close),'ed-x',W.removeBreakpoint)}
      ${p.condition?`<code>${paint(p.condition)}</code>`:''}</div>`).join('');
  return `<section class="ed-points" aria-label="${esc(W.breakpoints)}"><strong>${icon(GL.breakpoint)}${esc(W.breakpoints)} · ${all.length}</strong>${list}${editor}</section>`;
}

/** The project editor on one file: the open one, or o.path, a window of its own in the workspace, whose tabs are the workspace's (o.tabs
 * false). A window on a file other than the open one is passive: its code, editable, and nothing that acts on the open file.
 * @param {any} D @param {any} s @param {any} api @param {string} diagnostic @param {{ path?: string, tabs?: boolean, fileViews?: (D:any,s:any,f:any,text:string)=>string }} [o] */
export function editorHtml(D,s,api,diagnostic,o={}) {
  const ide=s.ide, files=projectFiles(D,api), passive=!!o.path && o.path!==ide.file, f=bufferOf(D,files,ide,o.path ?? ide.file);
  const {words:W,paths:P}=D.surface.workspace;
  const dirty=ide.edits[f.path]!=null, frame=ide.frames.at(-1);
  const tabs=ide.tabs.filter((/** @type {string} */ p)=>files[p]).map((/** @type {string} */ p)=>
    `<span class="ed-tab${p===f.path?' active':''}">${button('open:'+p,badge(D,files[p])+esc(basename(p))+(ide.edits[p]!=null && ide.saved[p]!==bufferOf(D,files,ide,p).digest?' ●':''),p===f.path?'seg-b on':'',p)}
     ${ide.tabs.length>1?button('close:'+p,icon(GL.close),'ed-x',W.close):''}</span>`).join('');
  const handle=(/** @type {string} */ cmd,/** @type {string} */ text, key='', glyph='')=>button(cmd,(glyph?icon(glyph):'')+'<span>'+esc(text)+'</span>'+(key?'<kbd>'+esc(key)+'</kbd>':''),'ed-action',text);
  let actions='';
  if (passive) actions='';
  else if (frame) actions=debugActions(D,s,f);
  else if (f.estate) actions=debugActions(D,s,f);
  else if(f.editable){
    actions=handle('suggest',W.suggest,W.help,GL.agent);
    if(dirty)actions+=(!f.error && ide.saved[f.path]!==f.digest?handle('save',W.save,'',GL.saveFile):'')+handle('revert',W.revert);
    if(f.sc && !f.error){
      actions+=debugActions(D,s,f);
      if(api.span(f.sc,ide.focus))actions+=handle('compare',W.compare,'',GL.compare);
    }
    if(api.issue?.proposed && !api.issue.applied && f.sc)actions+=handle('binding',W.binding,'',GL.call);
  }
  const compact = frame || (f.kind==='binding' && !api.issue?.applied) || api.issue?.checked;
  const history = diagnostic && compact ? '<details class="ed-history"><summary>'+esc(api.issue.status)+' · '+esc(api.issue.operation)+' · '+esc(api.issue.path)+' L'+esc(api.issue.line)+'</summary>'+diagnostic+'</details>' : diagnostic;
  const filePane = (/** @type {any} */ file, /** @type {any} */ range=null) => {
    const text = code(D,file,passive?{...ide,suggestions:[],focus:'',highlight:null,cursor:null}:ide,range);
    if (!range && file.path.endsWith(P.sej) && o.fileViews) return `<div class="ed-pane">${o.fileViews(D,s,file,text)}</div>`;
    return `<div class="ed-pane">
    <div class="ed-crumb">${range?'<a title="'+esc(range.link)+'" target="_blank" rel="noopener" href="'+esc(range.link)+'">'+esc(file.path.split('/').join('  /  '))+'</a>':esc(file.path.split('/').join('  /  '))}<small>${range?esc(range.lines.join('–')):esc(file.digest.slice(7,19))}</small></div>
    ${text}</div>`;
  };
  const span=ide.compare && ide.span;
  const comparison=span?filePane(files[P.repository+'/'+span.path],span):'';
  const estate = D.estateProject;
  if (f.estate && !passive && !frame) {
    if (ide.repairPath !== f.path && f.value?.steps?.some((/** @type {any} */ step) => step.expression && !step.provider))
      actions += button('repair','Edit repair','ed-action');
    if (ide.repairPath === f.path) {
      actions += '<span>' + (ide.saved[f.path] === f.digest ? 'Draft saved in project' : 'Local repair draft') + '</span>';
      if (dirty) actions += button('revert','Revert','ed-action');
      if (dirty && !f.error && f.digest !== ide.saved[f.path]) actions += D.savingRepair ? 'Saving…' : button('save-repair','Save repair draft','ed-action');
      if (D.repair?.proposal && f.program.inputSchema?.properties?.request && D.repair.step === f.program.source.steps[0]?.name)
        actions += button('compare-proposal','Compare proposal','ed-action');
    }
  }
  if (f.canonical && !frame && !passive) {
    const link = f.canonical, feature = f.kind === 'feature';
    const other = feature ? link.circuitPath : link.featurePath;
    if (files[other]) actions += button('open:' + other, feature ? 'Open circuit' : 'Canonical feature', 'ed-action');
    actions += '<span class="ed-note">' + esc(link.issue ? 'Compile blocked · ' + link.issue :
      (link.scaffold ? (files[link.circuitPath] ? 'Unbound scaffold · ' : 'Saved Gherkin · ') : 'Feature revision ') + link.revision) + '</span>';
  }
  const local = f.estate && !frame && !passive && selectedFixture(f, ide) === 'input';
  const repair = !passive && !frame && D.repair?.path === f.path ? D.repair : null;
  const saved = repair?.input && !f.error && ide.saved[f.path] === f.digest;
  const result = saved && ide.repairResult?.digest === f.digest ? ide.repairResult : null;
  const successes = saved ? f.program.source.outcomes.filter((/** @type {any} */ o) => o.classification === 'success') : [];
  const expected = successes.length > 1 ? `<select data-repair-outcome aria-label="Expected success">
    <option value="">Expected success</option>${successes.map((/** @type {any} */ o) =>
      `<option value="${esc(o.id)}"${ide.repairExpected === o.id ? ' selected' : ''}>${esc(o.id)}</option>`).join('')}</select>` : '';
  const providers = local ? f.value.steps.filter((/** @type {any} */ step) => step.provider).map((/** @type {any} */ step) => step.name) : [];
  const kernel = local && runsOnKernel(estate, f);
  const input = local ? `<details class="ed-estate-input" open><summary>My debug input · ${esc(f.program.doc.given.contract)} · ${f.cases.length - 1} saved fixtures</summary>
    <small>${kernel ? 'Run input stays in this session. Run on the kernel sends given to the estate.' : 'Use test data only. Nothing leaves this session.'}${providers.length ? ' Supply answers by step name · ' + esc(providers.join(', ')) : ''}</small>
    ${kernel ? kernelHtml(D, f) : ''}<textarea data-estate-input="${esc(f.path)}" aria-label="My debug input" spellcheck="false" autocomplete="off">${esc(ide.estateInputs?.[f.path] ?? debugInput(f))}</textarea>
    <details><summary>Input schema</summary><pre>${esc(JSON.stringify(f.program.inputSchema, null, 2))}</pre></details></details>` : '';
  const manifest=f.kind==='manifest'?`<div class="ed-manifest"><h3>${esc(W.manifest)} · ${f.value.files.length}</h3>
    ${estate ? `<section class="ed-members"><h3>Estate capabilities · ${estate.pins.length}</h3>
      ${sourceRun(f.value.origin)}
      ${sourceFixtures(estate, estate.replay)}
      ${estate.pins.map((/** @type {any} */ p) => `<p><b>${esc(p.capabilityId)}</b> · ${esc(p.namespaceId)}${p.calledBy?.length ? ' · Called by ' + esc(p.calledBy.join(', ')) : ''}<br><code>${esc(p.definitionDigest)}</code></p>`).join('')}
      ${estate.loading ? '<p role="status">Reading canonical features, declarations and fixtures…</p>' :
        estate.blocked ? `<p role="alert">${estate.converted ? 'Compile blocked · ' + estate.blocked + ' of ' + estate.pins.length + ' capabilities need canonical Gherkin of their own.' : `Compile blocked · ${estate.blocked} capabilities need canonical Gherkin for this revision.`}</p>` : ''}
      ${estate.notes.map((/** @type {string} */ note) => `<p role="status">${esc(note)}</p>`).join('')}</section>` : ''}
    ${f.value.files.map((/** @type {any} */ v)=>button('open:'+v.path,badge(D,files[v.path])+'<span>'+esc(v.path)+'</span><code>'+esc(v.digest.slice(7,19))+'</code>','ed-entry',v.digest)).join('')}</div>`:'';
  return `<div class="ed-layout${frame?' debugging':''}${passive?' passive':''}">
    <div class="ed-main">${o.tabs===false?'':`<div class="ed-tabs">${tabs}</div>`}
      ${actions?'<div class="ed-actions">'+actions+'</div>':''}
      ${repair?.evidence ? `<div class="ed-actions">${esc(repair.evidence)}
        ${repair.input && ide.estateInputs?.[f.path] !== repair.input ? button('recorded-input','Use recorded input','ed-action') : ''}
        ${saved ? expected + button('rerun-repair','Rerun repair','ed-action') : ''}</div>` : ''}
      ${result ? `<div class="ed-actions" role="status"><strong class="${result.passed?'ed-pass':'ed-fail'}">Local repair · ${esc(result.passed ? W.match : W.different)}</strong>
        <span>${esc(repair.original)} → ${esc(result.actual)} · Expected ${esc(result.expected)}</span>
        <span>${esc(result.operations.join(' → '))} · ${esc(result.kernel)} · ${esc(result.digest.slice(7,19))}</span></div>` : ''}
      ${!passive && ide.comparison?.digest === f.digest ? `<div class="ed-actions" role="status">Local expression · ${ide.comparison.size} characters · Published ${esc(ide.comparison.original)} → Draft ${esc(ide.comparison.draft)}</div>` : ''}
      ${!passive && f.estate && f.error ? `<p role="alert" class="ed-note">${esc(f.error)}</p>` : ''}
      ${!passive && f.estate && D.repairError ? `<p role="alert" class="ed-note">${esc(D.repairError)}</p>` : ''}
      ${input}
      ${!passive && f.port ? `<div class="ed-actions">Debug through a caller · ${f.callers?.length ? f.callers.map((/** @type {any} */ c) =>
        button('locate:' + encodeURIComponent(c.path) + ':operation:' + c.step, esc(c.path + ' → ' + c.step), 'ed-action')).join('') : 'No caller in this project'}</div>` : ''}
      ${passive?'':history}
      ${passive?'':`<div class="ed-path">${flow(D,ide,f,api)}</div>`}
      <div class="ed-panes">${manifest||filePane(f)}${passive?'':comparison}</div>
      ${passive?'':pointsHtml(D,ide,files)}
      ${passive?'':consoleHtml(D,ide,f)}
      <footer><span>${esc(frame?W.paused:dirty?W.working:f.editable||ide.repairPath===f.path?W.editable:W.readOnly)}</span>
       ${ide.calledFrom?'<span>'+esc(W.caller)+' '+esc(basename(ide.calledFrom))+' · '+esc(ide.via)+'</span>':''}
       <span>${esc(api.world.label)} · ${esc(f.digest.slice(7,19))}</span>
       ${manifest||passive||ide.diagram===f.path?'':'<span data-editor-line>'+esc(W.line)+' 1</span>'}<span>${esc(ide.diagram===f.path&&!passive?W.circuitView:f.language.toUpperCase())}</span></footer>
    </div></div>`;
}

/** A converted capability's run through the kernel: its press, then its run, the outcome it reached and its answer. @param {any} D @param {any} f */
function kernelHtml(D, f) {
  const r = D.kernelRun?.path === f.path ? D.kernelRun : null;
  const run = r?.run ? `<a href="/circuit/run-analysis?run=${encodeURIComponent(r.run)}">Run ${esc(r.run.slice(0, 8))}</a>` : '';
  const said = !r ? '' : r.pending ? `<span role="status">${run || 'Checking the estate’s SEJ…'}${run ? ' · Running…' : ''}</span>`
    : r.failure ? `<span role="alert" class="ed-fail">${esc(r.failure)}</span>${run}`
    : `<span role="status"><strong class="${r.classification === 'failure' ? 'ed-fail' : 'ed-pass'}">${esc(r.outcome ?? r.says ?? 'No declared outcome')}</strong></span>${run}`;
  return `<div class="ed-actions">${r?.pending ? '' : button('run-kernel', icon(GL.run) + '<span>Run on the kernel</span>', 'ed-action', 'Run on the kernel')}${said}</div>${
    r && Object.hasOwn(r, 'answer') ? `<details open><summary>Its answer</summary><pre>${esc(answerText(r.answer))}</pre></details>` : ''}`;
}

/** @param {any} D @param {any} s @param {any} f */
export function debugActions(D,s,f) {
  const W = D.surface.workspace.words, ide = s.ide;
  const handle = (/** @type {string} */ cmd, /** @type {string} */ label, key='', glyph='') =>
    button(cmd,(glyph?icon(glyph):'')+'<span>'+esc(label)+'</span>'+(key?'<kbd>'+esc(key)+'</kbd>':''),'ed-action',label);
  if (ide.frames.length) return handle('resume',W.resume,'F5',GL.run)+handle('over',W.over,'F10')+handle('into',W.into,'F11')+
    (ide.frames.length>1?handle('out',W.out,'⇧F11'):'')+(ide.cursor?handle('to-cursor',W.toCursor,W.cursorKey,GL.cursor):'')+handle('stop',W.stop,'⇧F5',GL.stop);
  if (!f.cases?.length) return '';
  const id = selectedFixture(f,ide,s.build?.fixture);
  return `<select aria-label="${esc(W.fixture)}" data-editor-fixture>${f.cases.map((/** @type {any} */ c)=>`<option value="${esc(c.id)}"${c.id===id?' selected':''}>${esc(c.label)}</option>`).join('')}</select>`+
    handle('run',f.estate && id === 'input' ? 'Run input' : W.run,'',GL.run)+handle('debug',W.debug,'F5',GL.debug)+(f.cases.length>(f.estate?2:1)?handle('every',W.every,'',GL.fixture):'');
}

/** Convert a point on the painted SEJ to an offset in the unwrapped
 * buffer. A textarea's caret can still be on another line on right-click.
 * @param {HTMLElement} code @param {MouseEvent | KeyboardEvent} e */
export function editorPoint(code, e) {
  if (code.matches('.sr-bfeature')) {
    const input = code.querySelector('textarea');
    if (!input) return null;
    const rect = input.getBoundingClientRect(), style = getComputedStyle(input);
    const height = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
    const mouse = e instanceof MouseEvent && e.button === 2;
    const line = mouse ? Math.max(0, Math.floor((e.clientY - rect.top - parseFloat(style.paddingTop) + input.scrollTop) / height))
      : input.value.slice(0, input.selectionStart).split('\n').length - 1;
    const offset = input.value.split('\n').slice(0, line).reduce((n, l) => n + l.length + 1, 0);
    return offset > input.value.length ? null : { offset, x: mouse ? e.clientX : rect.left, y: mouse ? e.clientY : rect.top + (line + 1) * height };
  }
  const paint = code.querySelector('.ed-paint'), rows = paint?.children;
  if (!rows?.length) return null;
  const input = code.querySelector('textarea'), first = rows[0].getBoundingClientRect();
  if (!first.height) return null;
  const mouse = e instanceof MouseEvent && e.button === 2;
  const target = /** @type {Element} */ (e.target);
  const gutter = target.closest('.ed-gutter span');
  const selected = target.closest('.ed-line') ?? (!input && code.contains(getSelection()?.anchorNode ?? null) ?
    getSelection()?.anchorNode?.parentElement?.closest('.ed-line') : null);
  const caret = input?.value.slice(0, input.selectionStart);
  const line = gutter ? Array.prototype.indexOf.call(gutter.parentElement?.children,gutter)
    : mouse ? Math.floor((e.clientY - first.top) / first.height) : selected ? Array.prototype.indexOf.call(rows,selected)
    : caret != null ? caret.split('\n').length - 1 : Number(code.dataset.line ?? 0);
  const row = rows[line];
  if (!row) return null;
  const rect = row.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(row);
  const text = row.textContent ?? '', width = range.getBoundingClientRect().width / (text.length || 1);
  const col = mouse && !gutter && width ? Math.max(0,Math.floor((e.clientX - rect.left) / width))
    : !mouse && !gutter && caret != null ? caret.length - caret.lastIndexOf('\n') - 1 : 0;
  const start = input ? input.value.split('\n').slice(0,line).reduce((n,l) => n + l.length + 1,0) : Number(row.getAttribute('data-start'));
  return { offset: start + Math.min(text.length,col), x: mouse ? e.clientX : rect.left + col * width, y: mouse ? e.clientY : rect.bottom };
}

/** @param {any} items */
export function shortcutsHtml(items) {
  return items.map((/** @type {any} */ item, /** @type {number} */ i) =>
    (i && item.group !== items[i-1].group ? '<hr role="separator">' : '') +
    `<button type="button" role="menuitem" tabindex="-1" data-index="${i}" aria-label="${esc(item.label)}"${item.action ? '' : ' disabled'}>${icon(item.glyph)}<span>${esc(item.label)}</span><kbd>${esc(item.key)}</kbd></button>`).join('');
}

/** One transient menu for all editor windows, mounted outside the
 * document panes so an overflow boundary cannot crop it.
 * @param {HTMLElement} host @param {any} model @param {{x:number,y:number}} at
 * @param {(action:string)=>void} choose @param {boolean} [references] */
export function shortcutPopup(host, model, at, choose, references=false) {
  const menu = document.createElement('div'), title = document.createElement('strong');
  const focus = /** @type {HTMLElement | null} */ (document.activeElement);
  const life = new AbortController(), options = { signal: life.signal };
  menu.className = 'ed-shortcuts';
  menu.setAttribute('role','menu');
  menu.setAttribute('aria-label', model.label);
  menu.popover = 'manual';
  host.append(menu);
  menu.showPopover();
  const close = (restore=true) => {
    if (life.signal.aborted) return;
    life.abort();
    menu.remove();
    if (restore && focus?.isConnected) focus.focus({preventScroll:true});
  };
  const buttons = () => Array.from(menu.querySelectorAll('button:enabled')).map(b => /** @type {HTMLButtonElement} */ (b));
  function draw() {
    const items = references ? model.uses : model.commands;
    menu.innerHTML = shortcutsHtml(items);
    title.textContent = [model.step, model.label !== model.step && model.label].filter(Boolean).join(' · ');
    menu.prepend(title);
    menu.style.left = Math.max(6, Math.min(at.x, innerWidth - menu.offsetWidth - 8)) + 'px';
    menu.style.top = Math.max(6, Math.min(at.y, innerHeight - menu.offsetHeight - 8)) + 'px';
    buttons()[0]?.focus({preventScroll:true});
  }
  function activate(/** @type {any} */ item) {
    if (!item?.action) return;
    if (!references && item.action.startsWith('ide:jump:references:')) { references = true; draw(); return; }
    close();
    choose(item.action);
  }
  menu.addEventListener('click', e => {
    e.stopPropagation();
    const key = /** @type {HTMLElement} */ (e.target).closest('button')?.dataset.index;
    if (key !== undefined) activate((references ? model.uses : model.commands)[Number(key)]);
  });
  menu.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === ' ') return;
    e.preventDefault();
    if (e.key === 'Escape' || e.key === 'Tab') return close();
    if (e.key === 'ArrowLeft' && references) { references = false; draw(); return; }
    const list = buttons(), i = list.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    if (e.key === 'Home' || e.key === 'End') list[e.key === 'Home' ? 0 : list.length - 1]?.focus();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
    else activate(model.commands.find((/** @type {any} */ x) => x.key === (e.ctrlKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + e.key));
  });
  document.addEventListener('pointerdown', e => { if (!menu.contains(/** @type {Node} */ (e.target))) close(false); }, { ...options, capture:true });
  window.addEventListener('resize', () => close(), options);
  window.addEventListener('blur', () => close(false), options);
  draw();
  return close;
}
