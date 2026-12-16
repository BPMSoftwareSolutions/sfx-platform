// @ts-check
// Console files share the single-file conversion and the caller's kept documents.
// Only an explicit action starts a queue. No browser checkpoint decides completion.
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { runSource } from '../../kernel/js/kernel.js';
import { unpackOf } from './kept.js';
import { linksIn, linkedPath } from './converted.js';
import { activeContract, checkDecision, checkRepair, checkLearning, evidenceOf, validTransition, transitionOf } from './qualification.js';

/** @param {any} value */
const fingerprint = value => sha256(canonical(value));
/** @param {any} d @param {any} answer @param {any[]} links */
export function attachMount(d, answer, links) {
  const p = answer.written?.repair;
  if (!p) return;
  if (answer.authority?.revision !== d.revision || !answer.authority.canonical ||
      !links.some(l=>l.path===p.rule.shell && l.digest===p.shellDigest) ||
      p.finding.owner !== p.source.id || p.finding.code !== p.rule.code) throw Error('MOUNT_AUTHORITY');
  d.mount = { ...p, authority:answer.authority, imports:fingerprint(links.map(l=>[l.path,l.digest]).sort()) };
}

// The fixture has an independent oracle. Its receiver identities and call
// order come from the measured layout. Only the data in replies is mocked.
// No HTML is evaluated and no browser object is given to the circuit.
/** @param {any} m */
export async function replayMount(m) {
  const { source, input, rule, children, className, finding } = m;
  if (rule.id !== 'static-page-mount.v1' || rule.provider !== 'embody' || rule.guard !== 'empty-div-children.v1' ||
      finding.operation !== 'innerHTML' || !children.length || children.length > 8 ||
      source.unread?.length || !source.outcomes.some((/** @type {any} */ o)=>o.id==='RETURNED' && o.classification==='success'))
    throw Error('MOUNT_CONTRACT');
  const given = { [input]:{[rule.destination]:'target'} }, expected = /** @type {any[]} */ ([]);
  /** @param {any} request @param {any} item */
  const call = (request,item) => expected.push({request,answer:{value:{item}}});
  /** @param {string} receiver @param {string} name @param {string[]} args @param {any} item */
  const method = (receiver,name,args,item) => call({action:'method',receiver,name,optional:false,args:args.map(item=>({item}))},item);
  const div = (/** @type {string} */ item) => method('document','createElement',['div'],item);
  const doc = () => call({action:'global',name:'document'},'document');
  const absent = {absent:true};
  const name = source.steps.find((/** @type {any} */ s)=>s.expression?.fields?.action==='keep')?.expression.fields.name;
  if (!name || typeof name !== 'string') throw Error('MOUNT_RECEIVER');
  const take = () => call({action:'take',name},'root');
  doc(); div('root'); call({action:'keep',name,value:'root'},'root'); take();
  call({action:'write',name:'className',receiver:'root',value:className},className);
  take(); doc();
  // Preserve the order of optional flags in the literal across transports
  // that sort object keys. Only use the instruction sequence for ordering.
  // The measured tree supplies the required keys, values and receivers.
  const keys = source.steps.filter((/** @type {any} */ s)=>s.expression?.fields?.name==='setAttribute')
    .map((/** @type {any} */ s)=>s.expression.fields.args?.items?.[0]?.fields?.item);
  for (const [i,attrs] of children.entries()) {
    const id = 'child-'+i;
    div(id);
    const required = new Set(Object.keys(attrs));
    if (!required.size || keys[0]!=='class') throw Error('MOUNT_CLASS');
    while (required.size) {
      const key = keys.shift(), value = attrs[key];
      if (!required.delete(key) || !['class','role','hidden','aria-busy'].includes(key) ||
          typeof value !== 'string' || (key!=='class' && !rule.attributes[key].includes(value))) throw Error('MOUNT_ATTRIBUTE');
      method(id,'setAttribute',[key,value],absent);
    }
    method('root','append',[id],absent);
  }
  call({action:'read',receiver:given[input],name:rule.destination},'target');
  take(); method('target','append',['root'],absent); take();
  const answers = /** @type {Record<string,any>} */ ({});
  let at = 0;
  const run = await runSource(source,given,{resolve(step,request) {
    const row = expected[at++];
    if (!row || step.provider !== rule.provider || canonical(request)!==canonical(row.request) ||
        Object.hasOwn(answers,step.name)) throw Error('MOUNT_CALL_ORDER');
    answers[step.name] = row.answer;
    return {answer:row.answer,mocked:true};
  }});
  const expect = {outcome:'RETURNED',response:{failed:false,value:'root'}};
  if (run.caught || run.outcome!==expect.outcome || canonical(run.result)!==canonical(expect.response) ||
      at!==expected.length) throw Error('MOUNT_INCOMPLETE');
  return {given,answers,expect,calls:at,trace:fingerprint(expected)};
}

/** @param {any} m */
const ruleKey = m => fingerprint([m.rule,m.authority,m.shellDigest]);
/** @param {any} d */
const identity = d => ({file:d.file,path:d.path,digest:d.digest,run:d.run,revision:d.revision});
/** @param {any} d */
const seal = d => {
  const {attempt,proof,...evidence}=d.mount;
  return fingerprint({identity:identity(d),evidence,attempt});
};
/** A finding from a different source or an unchecked save teaches nothing.
 * @param {any} d */
export function mountLesson(d) {
  const m=d?.mount, a=m?.attempt;
  if (a?.status!=='passed' || !['kept','opened'].includes(d.kept?.state) || d.stale ||
      d.failed || !a.before?.run || !d.run || a.before.digest!==d.digest || a.before.file!==d.file ||
      a.before.path!==d.path || a.before.run===d.run || a.key!==ruleKey(m) ||
      !a.origin?.run || !d.order?.includes(m.source?.id) || !d.sources?.[m.source.id] ||
      canonical(d.sources[m.source.id])!==canonical(m.source) || m.proof!==seal(d)) return null;
  return a;
}

/** Historical diagnostics only select candidates. The declaration must
 * independently bind each receiver, literal, import and destination.
 * @param {any} d @param {string} operation @param {number} [line] */
function reported(d,operation,line) {
  return d.holes?.some((/** @type {any} */ h)=>h.node==='ExpressionStatement' &&
    (!line || h.line===line) && h.source?.endsWith('-initialize') && h.text?.includes('.'+operation));
}

/** @param {Record<string,any>} docs */
export function mountPlan(docs) {
  const verified=Object.values(docs).filter(d=>mountLesson(d));
  const seed=verified.find(d=>d.mount.attempt.origin.file===d.file && d.mount.attempt.origin.digest===d.digest);
  const transfers=seed ? verified.filter(d=>d.file!==seed.file &&
    d.mount.attempt.origin.run===seed.mount.attempt.origin.run &&
    // Each record was checked under its own authority. A revision can
    // preserve a specific rule and its measured shell across a release.
    d.mount.shellDigest===seed.mount.shellDigest &&
    canonical(d.mount.rule)===canonical(seed.mount.rule)) : [];
  const eligible=(/** @type {any} */ d)=>!!seed && ['failed','partial'].includes(statusOf(d)) &&
    !!d.run && Number.isInteger(d.revision) && d.revision<seed.revision &&
    reported(d,seed.mount.finding.operation) && d.mount?.attempt?.key!==ruleKey(seed.mount);
  return { seed, transfers, eligible, ids:Object.keys(docs).filter(id=>eligible(docs[id])) };
}

/** @param {Record<string,any>} docs @param {any} previous @param {any} d */
export async function checkMount(docs,previous,d) {
  const m=d.mount;
  if (!m) return;
  const key=ruleKey(m), prior=mountLesson(previous), before=prior?.before ?? (previous && identity(previous));
  const {seed,eligible}=mountPlan(docs);
  const renewed=prior && previous.mount.shellDigest===m.shellDigest &&
    canonical(previous.mount.rule)===canonical(m.rule) && previous.mount.finding.line===m.finding.line;
  const origin=renewed ? prior.origin :
    seed && eligible(previous) && ruleKey(seed.mount)===key ? seed.mount.attempt.origin : identity(d);
  if (previous?.mount?.attempt && previous.digest===d.digest)
    m.history=[...(previous.mount.history ?? []),{...previous.mount.attempt,after:identity(previous),
      finding:previous.mount.finding,next:previous.mount.next,proof:previous.mount.proof ?? null}];
  m.attempt={status:'failed',before,key,origin};
  try {
    if (!previous?.run || !d.run || previous.run===d.run || previous.file!==d.file ||
        previous.path!==d.path || previous.code!==d.code || d.digest!==sha256(d.code) || previous.digest!==d.digest ||
        previous.revision>d.revision || !prior && (!['failed','partial'].includes(statusOf(previous)) ||
        !reported(previous,m.finding.operation,m.finding.line))) throw Error('MOUNT_BASELINE');
    const contract=d.revision>=38 ? await activeContract(d.revision) : null;
    if (contract) {
      checkDecision(contract,d.decision,d.revision,d.authority);
      checkRepair(contract,m);
    }
    m.fixture=await replayMount(m);
    if (contract) m.learning=checkLearning(contract,d,1,1);
    m.attempt.status='passed';
    m.proof=seal(d);
    const id=m.source.id;
    if (!d.order.includes(id)) d.order.push(id);
    d.sources[id]=m.source;
    d.trace[id]=m.trace;
    // The plain reading keeps its own unresolved imports and all other gaps.
    const covered=d.holes.filter((/** @type {any} */ h)=>!h.file && h.line>=m.start && h.line<=m.end &&
      h.source?.endsWith('-initialize'));
    const coverage=contract?.conversion.learning.coverage ?? ['VariableDeclarator','ExpressionStatement','ExpressionStatement','ExpressionStatement'];
    if (canonical(covered.map((/** @type {any} */ h)=>h.node))===canonical(coverage))
      d.holes=d.holes.filter((/** @type {any} */ h)=>!covered.includes(h));
  } catch (e) {
    m.attempt.status='failed';
    m.attempt.reason=String(/** @type {any} */ (e)?.message ?? 'MOUNT_PROOF');
  }
}

/** A gap in the module can coexist with a working helper. A diagnostic with no
 * usable circuit is a failed conversion, even when it was saved. @param {any} doc */
export function writingOf(doc) {
  const usable = (/** @type {string} */ id) => {
    const src = doc.sources?.[id];
    return src?.id === id && src.steps?.length && !src.unread?.length &&
      src.outcomes?.some((/** @type {any} */ o) => o.classification === 'success') &&
      !doc.holes?.some((/** @type {any} */ h) => h.source === id);
  };
  if (!Array.isArray(doc.order) || !doc.order.some(usable)) return 'failed';
  if (doc.holes?.length !== 0 || doc.unresolved?.length !== 0 || doc.whole !== doc.functions ||
      !doc.order.every(usable) || Object.values(doc.ports ?? {}).some(p => p.source && !usable(p.source))) return 'partial';
  return 'converted';
}

/** State of a rule writing, independent of installation and parity. @param {any} doc */
export function statusOf(doc) {
  if (doc?.running) return 'running';
  const state = doc?.kept?.state;
  if (doc?.failed || state === 'refused') return 'failed';
  if (state === 'unread' || state === 'absent') return 'unread';
  if (state === 'reading' || state === 'keeping') return state;
  if (doc?.stale) return 'stale';
  if (!doc?.sources) return 'code';
  if (state !== 'opened' && state !== 'kept') return 'failed';
  return writingOf(doc);
}

/** Prefer a named dependency to the many downstream expressions that went
 * unread. For a standalone failure group by syntax, never by source text.
 * @param {any} doc @returns {string[]} */
export function patternKeys(doc) {
  if (doc?.failed === 'INVALID_SEJ_SOURCE' && doc.run && !doc.order?.length &&
      ['opened','kept'].includes(doc.kept?.state)) return [doc.failed];
  if (!doc?.sources || !['partial','failed'].includes(statusOf(doc)) ||
      !['opened','kept'].includes(doc.kept?.state) || doc.failed) return [];
  if (doc.decision?.finding) return [doc.decision.finding.rule];
  const keys = new Set();
  for (const { dependency, reason } of doc.unresolved ?? []) {
    if (typeof dependency === 'string' && /^[\w./-]+$/.test(dependency) &&
        typeof reason === 'string' && /^[a-z ]+$/.test(reason)) keys.add(reason + ' · ' + dependency);
  }
  if (!keys.size) for (const { node } of doc.holes ?? [])
    if (typeof node === 'string' && /^[A-Za-z]+$/.test(node)) keys.add(node);
  return [...keys].sort();
}

/** A lesson is only valid for the complete reading that passed its checks.
 * @param {any} doc */
export function lessonOf(doc) {
  const saved = doc?.lesson, before = saved?.before, after = saved?.after;
  if (doc?.revision>=38 && (!saved?.learning || saved.learning.digest!==doc.decision?.digest ||
      saved.evidence!==evidenceOf(doc))) return null;
  if (doc?.revision>=39 && (!Array.isArray(doc.fixtures) || doc.fixtures.length!==saved?.fixtures ||
      new Set(doc.fixtures.map((/** @type {any} */ f)=>f.source)).size!==saved?.circuits ||
      !doc.fixtures.every((/** @type {any} */ f)=>doc.sources?.[f.source]?.outcomes?.some(
        (/** @type {any} */ o)=>o.id===f.expect?.outcome && o.classification==='success')))) return null;
  if (doc?.revision>=39 && before?.revision>=38 && (!saved?.transition || !validTransition(doc,saved))) return null;
  if (statusOf(doc) !== 'converted' || !before?.run || !after?.run || before.run === after.run ||
      !['failed','partial'].includes(before.state) || !Number.isInteger(before.revision) ||
      !Number.isInteger(after.revision) || before.revision > after.revision ||
      after.run !== doc.run || after.revision !== doc.revision || saved.digest !== doc.digest ||
      !Number.isInteger(saved.fixtures) || saved.circuits !== doc.order.length ||
      saved.fixtures < saved.circuits || !Array.isArray(saved.patterns)) return null;
  return saved;
}

/** The only memory is in caller-owned conversions. Examples rank retries,
 * never supply forms, change a rule or establish another file's result.
 * @param {{id:string}[]} files @param {any} documents @param {typeof lessonOf} example */
export function repairGroups(files, documents, example=lessonOf) {
  /** @type {Map<string,{key:string,ids:string[],failed:number,partial:number,examples:string[]}>} */
  const groups = new Map();
  const group = (/** @type {string} */ key) => {
    if (!groups.has(key)) groups.set(key, { key, ids: [], failed: 0, partial: 0, examples: [] });
    return /** @type {NonNullable<ReturnType<typeof groups.get>>} */ (groups.get(key));
  };
  for (const { id } of files) {
    const doc = documents[id], state = statusOf(doc);
    if (state === 'converted') {
      const saved = example(doc);
      if (!saved) continue;
      for (const key of new Set(saved.patterns)) if (typeof key === 'string') group(key).examples.push(id);
    } else for (const key of patternKeys(doc)) {
      const g = group(key);
      g.ids.push(id);
      if (state === 'failed') g.failed++;
      else g.partial++;
    }
  }
  return [...groups.values()].filter(g => g.ids.length > 1 || g.examples.length)
    .sort((a,b) => Number(!!b.examples.length && !!b.ids.length) - Number(!!a.examples.length && !!a.ids.length)
      || b.ids.length - a.ids.length || a.key.localeCompare(b.key));
}

/** Never replace a saved answer on a transport or integrity failure.
 * @param {string} path @param {(url:string)=>Promise<any>} get
 * @param {(path:string)=>Promise<string|null>} source @param {(code:string)=>boolean} [absent] */
export async function readConversion(path, get, source, absent = () => false) {
  let received = false;
  try {
    const { status, body, code } = await get('/workspace/sej-conversions?' + new URLSearchParams({ path }));
    received = true;
    if (status !== 200 || body?.contractId !== 'sej-conversion.v1' || body.path !== path)
      return { kept: { state: absent(code) ? 'absent' : 'unread', code: code ?? (status === 200 ? 'INVALID_RESPONSE' : 'HTTP_' + status),
        unavailable: absent(code) || !status || [401,403,429].includes(status) || status >= 500 } };
    if (body.kept === null) return { kept: { state: 'none' } };
    const doc = await unpackOf(body.kept, path);
    const diagnostic = doc.failed === 'INVALID_SEJ_SOURCE' && doc.run && doc.run === doc.review?.runs?.rules &&
      !doc.order.length && !Object.keys(doc.sources).length && Number.isInteger(doc.revision) && doc.code === undefined;
    if ((!diagnostic && (typeof doc.code !== 'string' || doc.digest !== sha256(doc.code))) ||
        !Array.isArray(doc.holes) || !Array.isArray(doc.unresolved)) throw Error('KEPT_CONVERSION_INVALID');
    const codeNow = await source(path);
    if (codeNow == null) throw Error('FILE_UNREADABLE');
    if (diagnostic && sha256(codeNow) === doc.digest) doc.code = codeNow;
    if (codeNow !== doc.code) return { stale: true, kept: { state: 'stale', at: doc.keptAt } };
    if (!diagnostic && (doc.revision>=38 || doc.decision)) {
      const contract=await activeContract(doc.revision);
      if (doc.decision?.digest!==fingerprint(contract.conversion)) return {stale:true,kept:{state:'stale',at:doc.keptAt}};
      if (doc.revision>=39 && doc.entries && canonical(doc.probes??[])!==canonical(contract.conversion.learning.probes))
        throw Error('CONVERSION_PROBES');
      doc.requirement=checkDecision(contract,doc.decision,doc.revision,doc.authority)?.requires;
      if (doc.repairOf && doc.lesson?.transition?.beforeRun!==doc.repairOf) throw Error('UNVERIFIED_REPAIR');
      if (doc.lesson?.transition) {
        const prior=await activeContract(doc.lesson.before.revision);
        if (fingerprint(prior.conversion)!==doc.lesson.transition.from || canonical(doc.lesson.transition)!==
            canonical(transitionOf(contract,doc.lesson.transition,doc,doc.lesson))) throw Error('CONVERSION_TRANSITION');
      }
      if (doc.lesson && (!lessonOf({...doc,kept:{state:'opened'}}) || canonical(doc.lesson.learning)!==
          canonical(checkLearning(contract,doc,doc.lesson.circuits,doc.lesson.fixtures)))) throw Error('CONVERSION_LEARNING');
      if (doc.mount?.attempt?.status==='passed') {
        checkRepair(contract,doc.mount);
        if (canonical(doc.mount.learning)!==canonical(checkLearning(contract,doc,1,1))) throw Error('MOUNT_PROOF_CHANGED');
      }
    }
    if (doc.mount?.attempt?.status==='passed') {
      const m=doc.mount;
      if (!mountLesson({...doc,kept:{state:'opened'}}) ||
          !linksIn(doc.code).some(link=>linkedPath(path,link)===m.rule.shell)) throw Error('MOUNT_PROOF_CHANGED');
      const shell=await source(m.rule.shell);
      if (shell==null) throw Error('FILE_UNREADABLE');
      if (sha256(shell)!==m.shellDigest) return {stale:true,kept:{state:'stale',at:doc.keptAt}};
      if (canonical(await replayMount(m))!==canonical(m.fixture)) throw Error('MOUNT_PROOF_CHANGED');
    }
    return { ...doc, kept: { state: 'opened', at: doc.keptAt ?? null } };
  } catch (err) {
    return { kept: { state: 'unread', code: /** @type {Error} */ (err).message, unavailable: !received } };
  }
}

/** Drain admitted files on stop. Recheck identity after the read, before any run.
 * @param {any} state @param {{id:string}[]} files
 * @param {{current:()=>boolean, change:()=>void, read:(id:string)=>Promise<any>, convert:(id:string)=>Promise<void>, pattern?:string, eligible?:(doc:any)=>boolean}} actions */
export async function runBatch(state, files, { current, change, read, convert, pattern, eligible }) {
  if (state.running || !files.length) return;
  Object.assign(state, { running: true, stop: false, paused: null, total: files.length, done: 0, active: [], errors: {} });
  let next = 0;
  const proceed = () => !state.stop && current();
  async function worker() {
    while (next < files.length && proceed()) {
      const { id } = files[next++];
      state.active.push(id);
      change();
      try {
        const doc = await read(id);
        if (!proceed()) return;
        const status = statusOf(doc);
        if (status === 'unread') {
          state.errors[id] = doc.kept.code;
          if (doc.kept.unavailable) {
            state.paused = doc.kept.code;
            state.stop = true;
          }
        }
        else if (!['converted', 'running', 'keeping'].includes(status) &&
            (!pattern || patternKeys(doc).includes(pattern)) && (!eligible || eligible(doc))) await convert(id);
        state.done++;
      } catch (err) {
        state.errors[id] = /** @type {Error} */ (err).message;
        state.done++;
      } finally {
        state.active.splice(state.active.indexOf(id), 1);
        change();
      }
    }
  }
  try { await Promise.all(Array.from({ length: Math.min(3, files.length) }, worker)); }
  finally { state.running = false; change(); }
}
