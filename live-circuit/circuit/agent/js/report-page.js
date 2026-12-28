// @ts-check
// The page belongs to the project. Select its presentation by compiled
// contracts, never by project name, company, ticker or a particular run.
import { problems } from '../../contract-check.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { verificationSteps } from '../../sej/js/inspection.js';
import { validate } from '../../sej/js/schema.js';
import { runSource } from '../../kernel/js/kernel.js';
import { whole } from '../../experience-document.js';
import { contracts } from './data.js';
import { observeProvider, traceOf } from './transform-debug.js';

/** @param {any} spec @param {any} source */
export function reportInterface(spec, source) {
  const schema = contracts.get('frontend/contracts/executive-report-page.schema.json');
  if (spec?.input?.contract !== schema.properties.request.const) return null;
  const [provider] = spec.providers, [step] = source?.steps ?? [], [field] = source?.given ?? [];
  const port = source?.providers?.find((/** @type {any} */ p) => p.id === provider?.id);
  const consumer = {
    request:spec.input.contract, result:spec.outcomeContract, action:spec.event.responsibility.replace(/^I press /,''),
    fields:source?.given?.map((/** @type {any} */ f) => f.name), step:step?.name,
    providerInput:port?.inputContract, answer:port?.resultContract,
    outcomes:Object.fromEntries(spec.outcomes.map((/** @type {any} */ o) => [o.id,o.classification])),
    scenarios:spec.scenarios.filter((/** @type {any} */ s) => s.providers?.includes(provider?.id))
      .map((/** @type {any} */ s) => s.id)
  };
  if (problems(schema,consumer).length || source.steps.length !== 1 || spec.providers.length !== 1 ||
      provider.kind !== 'capability' || step.provider !== provider.id || step.name !== provider.step || step.each ||
      field.type !== 'string' || !port.definitionDigest || !port.request || !port.answer)
    return { issue:'Check the executive report feature, scenarios and provider binding.' };
  return { title:spec.title, label:field.schema?.title || 'Ticker', action:consumer.action, field, port, outcomes:spec.outcomes };
}

/** @param {any} p @param {string} ticker @param {string} mode */
export function changeReport(p,ticker,mode) {
  if (!p?.report || p.pending || !['fixtures','live'].includes(mode)) return;
  Object.assign(p,{ ticker, mode, token:null, failure:'', calls:[], trace:null, result:null, document:null,
    text:JSON.stringify({ ticker:ticker.trim().toUpperCase() }) });
}

/** @param {any} p */
export function reportInput(p) {
  const value = p.ticker.trim(), ticker = value.toUpperCase();
  if (!value || !/^[\x21-\x7e]+$/.test(value) || validate(p.report.field.schema,ticker).length ||
      validate(p.report.port.request,{ ticker }).length)
    throw Error('Enter a valid ticker using letters, numbers or . ^ = - (up to 24 characters).');
  return { ticker };
}

/** @param {any} project @param {any} port */
export function reportFixtures(project,port) {
  return project?.suite?.visits.filter((/** @type {any} */ v) => v.entry && v.capability === port.id &&
    project.files[v.path]?.estate?.definitionDigest === 'sha256:' + port.definitionDigest.replace(/^sha256:/,'') &&
    v.example?.evidence?.id === project.origin.runId) ?? [];
}

/** Reconcile the actual linked kernel invocation with its source admission
 * before advancing the observer. Only the selected report's descendants are
 * visible. Repeated calls keep their own root, parent and cursor.
 * @param {any} suite @param {any} visit @param {any} program @param {any} io */
async function linkedReport(suite,visit,program,io) {
  const root = visit.example.evidence.rootExecutionId, roots = new Set([root]);
  const live = /** @type {any} */ ({ request:true, recorded:true, fixture:true, trace:traceOf(),
    provider:visit.capability, id:suite.runId, pending:true, phase:'Replaying linked fixtures' });
  const events = suite.events.filter((/** @type {any} */ e) => {
    const p = e.payload;
    if (e.kind === 'nested-capability-invocation.v1' && p.kind === 'admission' && roots.has(p.parentRootExecutionId))
      roots.add(p.rootExecutionId);
    return roots.has(p?.rootExecutionId) && (e.kind === 'execution-outcome-returned.v1' || p?.cellAltitude === 'scenario' ||
      (e.kind === 'nested-capability-invocation.v1' && p.kind === 'admission' && p.rootExecutionId !== root));
  });
  const evidence = suite.events.filter((/** @type {any} */ e) => e.cursor <= visit.cursor);
  io.open(live,evidence);
  let cursor = 0;
  const mismatch = () => Error('The linked fixture does not match the recorded report calls.');
  const advance = () => {
    while (cursor < events.length && events[cursor].kind !== 'nested-capability-invocation.v1')
      observeProvider(live,events[cursor++]);
  };
  try {
    const seen = new Set(), execution = verificationSteps(program,visit.example);
    for (;;) {
      if (!io.current()) throw Error('Request closed');
      const next = execution.next();
      if (next.done) {
        const check = next.value;
        if (check.state !== 'success') throw Error(check.reason || check.cause || check.state);
        advance();
        if (cursor !== events.length || seen.size !== roots.size ||
            !live.trace.rows.some((/** @type {any} */ r) => r.cursor === visit.cursor && r.root === root)) throw mismatch();
        live.phase = 'Fixture replay complete';
        return check.run.result;
      }
      const step = next.value;
      if (seen.has(step.invocation)) continue;
      if (seen.size) {
        advance();
        const call = events[cursor++];
        if (!call || call.payload.capabilityId !== step.capability) throw mismatch();
        observeProvider(live,call);
        await io.progress(live);
      }
      seen.add(step.invocation);
    }
  } finally {
    live.pending = false;
    live.trace.ended = true;
    live.trace.wait = '';
    if (live.phase !== 'Fixture replay complete') live.phase = 'Fixture replay stopped';
    if (io.current()) void live.render?.();
  }
}

/** No admission, delivery or write adapter exists on this path. Even the
 * request to the recorded provider must come from evaluating the page SEJ.
 * @param {any} project @param {any} ide @param {any} p @param {any} io */
export async function replayReport(project,ide,p,io) {
  const given = reportInput(p), { port } = p.report, { suite } = project;
  if (p.mode !== 'fixtures' || !suite || suite.runId !== project.origin.runId || suite.issue || !suite.events ||
      Object.keys(ide?.edits ?? {}).length) throw Error(suite?.issue || 'Open the saved source circuits and fixtures before replay.');
  const matches = reportFixtures(project,port).filter((/** @type {any} */ v) => canonical(v.example.given) === canonical(given));
  if (matches.length !== 1) throw Error(matches.length ? 'More than one fixture matches this ticker.' : 'No fixture matches ' + given.ticker + '.');
  const [visit] = matches;
  if (visit.issue || !visit.example.circuit) throw Error(visit.issue || 'The linked report fixture is unavailable.');
  const run = await runSource(p.page.source,given,{
    contractsOf:id => id === port.id ? port : null,
    async resolve(step,request) {
      if (step.provider !== port.id || canonical(request) !== canonical(given)) throw Error('The fixture request differs from the page request.');
      const answer = await linkedReport(suite,visit,project.files[visit.path].program,io);
      if (suite !== project.suite || validate(port.answer,answer).length) throw Error('The recorded answer or source revision changed.');
      return { mocked:true, answer };
    }
  });
  if (run.caught || !run.outcome || run.outcome !== run.result?.status) throw Error('The fixture did not reach its report outcome.');
  return { ...run, given, kernel:'node-page' };
}

/** The provider owns the figures and every finding. Never turn success at
 * delivery into a clean validation, or substitute a report for another ticker.
 * @param {any} p @param {any} run */
export function reportDocument(p,run) {
  const a = run.result;
  if (a?.contractId !== p.report.port.resultContract || a.ticker !== run.given.ticker || a.status !== run.outcome)
    throw Error('The report does not match the requested ticker or outcome.');
  const content = a.delivery?.content;
  let issue = typeof content !== 'string' || !content.trim() ? 'Report content unavailable.' : '';
  if (!issue) {
    const digest = sha256(content);
    if ([a.report?.contentDigest,a.delivery?.readbackDigest].some(d => d && digest !== d))
      issue = 'Report content does not match the delivery digest.';
  }
  return { answer:a, issue, blocks:issue ? [] : whole(content).blocks,
    outcome:p.report.outcomes.find((/** @type {any} */ o) => o.id === run.outcome) };
}

/** @param {any} doc @param {(v:any)=>string} esc */
function documentHtml(doc,esc) {
  const { answer:a, outcome, issue, blocks } = doc;
  const validation = a.validation, findings = validation?.checks?.filter((/** @type {any} */ c) => c.passed === false) ?? [];
  const stats = [['FPA score',a.fpaScore],['Grade',a.fpaGrade],['Save',a.retentionDisposition],['Delivery',a.deliveryDisposition]];
  const inline = (/** @type {any[]} */ runs) => runs.map(r => {
    const text = esc(r.t);
    if (r.m === 'bi') return `<b><i>${text}</i></b>`;
    const tag = /** @type {Record<string,string>} */ ({ c:'code', i:'i', b:'b' })[r.m];
    return tag ? `<${tag}>${text}</${tag}>` : text;
  }).join('');
  const sections = [], body = [];
  let list = false;
  for (const b of blocks) {
    if (b.li) {
      if (!list) body.push('<ul>');
      list = true;
      body.push(`<li>${inline(b.li)}</li>`);
      continue;
    }
    if (list) { body.push('</ul>'); list = false; }
    if (b.h) {
      const level = Math.min(6,b.level + 1);
      const jump = b.level === 2 ? ` data-section="${sections.length}" tabindex="-1"` : '';
      if (jump) sections.push(`<option value="${sections.length}">${b.h.map((/** @type {any} */ r) => esc(r.t)).join('')}</option>`);
      body.push(`<h${level}${jump}>${inline(b.h)}</h${level}>`);
    } else if (b.p) body.push(`<p>${inline(b.p)}</p>`);
    else if (b.table) {
      const head = b.table.head.map((/** @type {any} */ c) => `<th scope="col">${inline(c.runs)}</th>`).join('');
      const rows = b.table.rows.map((/** @type {any} */ r) =>
        `<tr>${r.cells.map((/** @type {any} */ c) => `<td>${inline(c.runs)}</td>`).join('')}</tr>`).join('');
      body.push(`<div class="rp-table" tabindex="0"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`);
    }
  }
  if (list) body.push('</ul>');
  return `<div class="rp-company"><h2>${esc(a.companyName || a.ticker)}</h2>${esc(a.ticker)} · ${esc(a.status)} ${esc(a.generatedAt || '')}</div>
    <p role="${outcome.classification === 'failure' ? 'alert' : 'status'}">${esc(outcome.says)}</p>
    <dl>${stats.map(([key,value]) => `<div><dt>${key}</dt><dd>${esc(String(value ?? 'Unavailable'))}</dd></div>`).join('')}</dl>
    <details class="rp-validation${findings.length || validation?.errors || validation?.warnings ? ' rp-review' : ''}"${doc.expanded ? ' open' : ''}>
      <summary>Validation findings · ${esc(a.validationStatus || validation?.status || 'Unavailable')}${validation ?
        ` · ${esc(String(validation.errors ?? '—'))} errors · ${esc(String(validation.warnings ?? '—'))} warnings` : ''}</summary>
      ${findings.map((/** @type {any} */ c) => `<p><b>${esc(c.severity)} · ${esc(c.id)}</b><br>${esc(c.detail ?? 'Detail unavailable')}</p>`).join('') || '<p>No failed checks supplied.</p>'}
    </details>
    ${issue ? `<p role="alert">${esc(issue)}</p>` : `<div class="rp-tools">${sections.length ?
      `<select data-report-section aria-label="Report section"><option value="">Jump to section</option>${sections.join('')}</select>` : ''}
      <button class="tb" type="button" data-t="report:download">Download Markdown</button></div>
      <article>${body.join('')}</article>`}`;
}

/** @param {any} p @param {any} project @param {string} trace @param {(v:any)=>string} esc */
export function reportPanel(p,project,trace,esc) {
  const { report, pending, mode, ticker, failure, document:doc } = p;
  if (p.problem) return `<div class="sr-request"><p role="alert">${esc(p.problem)}</p></div>`;
  const fixtures = mode === 'fixtures', disabled = pending ? ' disabled' : '';
  const tickers = [...new Set(reportFixtures(project,report.port).map((/** @type {any} */ v) => v.example.given.ticker))];
  const hint = fixtures ? `Fixture replay · ${tickers.length ? esc(tickers.join(', ')) : 'No recorded ticker available'} · No live requests, saves or deliveries.`
    : 'Live data · Generate report requests, saves and delivers a fresh report.';
  const status = pending ? fixtures ? 'Running linked fixtures…' : 'Generating report…' : report.action;
  return `<section class="rp-page" aria-label="Executive report">
    <div class="rp-controls">
      <h2>${esc(report.title)}</h2>
      <div class="rp-form">
        <label>${esc(report.label)} <input data-report-ticker value="${esc(ticker)}" autocomplete="off" spellcheck="false" autocapitalize="characters"${disabled}></label>
        <div role="group" aria-label="Data source">${['fixtures','live'].map(m =>
          `<button type="button" data-t="report:${m}" aria-pressed="${m === mode}"${disabled}>${m === 'live' ? 'Live' : 'Fixtures'}</button>`).join('')}</div>
        <button type="button" class="rp-submit" data-t="build:send-request"${disabled}>${esc(status)}</button>
      </div>
      <div class="rp-hint">${hint}</div>
      ${failure ? `<p role="alert">${esc(failure)}</p>` : ''}
    </div>
    <div class="rp-result${doc && trace ? ' rp-split' : ''}">
      ${doc ? `<section class="rp-paper" aria-label="Financial performance"><strong class="rp-origin">${fixtures ? 'Fixture replay · Recorded results' : 'Live data'}</strong>
        ${documentHtml(doc,esc)}</section>` : ''}
      ${trace ? `<section class="rp-monitor" aria-label="Report circuits">${trace}</section>` :
        !doc ? `<p class="rp-empty" role="status">${pending ? esc(p.trace?.text || status) : 'Enter a ticker to read the report and follow its child circuits.'}</p>` : ''}
    </div>
  </section>`;
}
