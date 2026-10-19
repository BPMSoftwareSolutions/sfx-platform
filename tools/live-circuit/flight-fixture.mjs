// Isolated qualification owner. Never imported by production or called live evidence.
import http from 'node:http';
import { estateFixture } from '../../live-circuit/circuit/estate-fixture.mjs';
import { projectEstate } from '../../live-circuit/circuit/estate-model.mjs';
export async function startFlightFixture(identity) {
  const fixture = await estateFixture(), executions = projectEstate(fixture.template).executions;
  const start = new Date(fixture.start - 1000).toISOString();
  const plan = { planId: 'qualification-plan', agentId: 'frontier-fixture', revision: 7, digest: 'sha256:qualification-plan-7', objective: 'Review, correct and verify the scenario', savedAt: start, savedBy: 'Fixture agent', permittedActions: ['flight.record'], steps: [
    { occurrenceId: '01', capabilityId: 'fixture-objective', namespaceId: 'sidefx:capabilities', purpose: 'Inspect the result', allowedChildren: [{ capabilityId: 'fixture-evidence', namespaceId: 'sidefx:capabilities' }] },
    { occurrenceId: '02', capabilityId: 'fixture-evidence', namespaceId: 'sidefx:capabilities', purpose: 'Apply correction' },
    { occurrenceId: '03', capabilityId: 'fixture-objective', namespaceId: 'sidefx:capabilities', purpose: 'Verify after-state', repeat: 'Repeat if needed' }] };
  let flight, observed = false, revisions = 0, reviewRevision = 0;
  const receipts = new Map(), reviews = [], requests = [];
  const member = e => ({ flightId: 'qualification-flight', runId: e.runId, rootExecutionId: e.rootExecutionId, receiptId: 'association:' + e.key, recordedAt: start, ...(e.runId === fixture.runId && !e.parent ? { stepOccurrenceId: '01' } : {}) });
  function detail() {
    return { ...structuredClone(flight), memberships: observed ? executions.filter(e => !e.parent).slice(0,3).map(member) : [],
      coverage: { complete: false, through: fixture.template.asOf, gaps: [{ start, end: new Date(fixture.start + 100).toISOString(), reason: 'Known synthetic gap' }] },
      claim: observed ? { text: 'MSFT evidence resolved', recordedAt: fixture.template.asOf } : null,
      outputs: observed ? [{ runId: fixture.runId, rootExecutionId: fixture.root, observedAt: fixture.template.asOf, output: { objectiveFulfillment: 'NOT_ESTABLISHED', childDisposition: 'EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED' } }] : [] };
  }
  const server = http.createServer(async (req,res) => {
    const url = new URL(req.url,'http://fixture');
    if (!url.pathname.startsWith('/evidence/v1/flights/')) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const response = await fetch(identity.endpoint + req.url, { method:req.method, headers:{authorization:req.headers.authorization ?? '', 'content-type':'application/json'}, ...(req.method !== 'GET' ? {body:Buffer.concat(chunks)} : {}) });
      res.writeHead(response.status,{'content-type':'application/json',...(response.headers.get('x-sfx-identity-realm') ? {'x-sfx-identity-realm':response.headers.get('x-sfx-identity-realm')} : {})}); res.end(await response.text()); return;
    }
    const session = identity.sessions.get(req.headers['x-sfx-session']);
    const operation = url.pathname.split('/').at(-1);
    const send = (status,data) => { res.writeHead(status,{'content-type':'application/json'}); res.end(JSON.stringify(status === 200 ? {contractId:'flight-service.v1',principalId:session.principalId,operation,data} : {error:data})); };
    if (!session) return send(401,'UNAUTHORIZED');
    let body; if(req.method==='POST') { const chunks=[]; for await(const c of req)chunks.push(c); body=JSON.parse(Buffer.concat(chunks)); }
    requests.push({operation,method:req.method,body});
    if (operation === 'capabilities') return send(200,{reviewFixture:true,operations:['plan.current','plan.revisions','flight.list','flight.detail','flight.observe','flight.record','review.history','review.save','evaluation.read','task.linkEvidence','write.status']});
    if (operation === 'plan.current') return send(200,{...plan,revision:plan.revision+revisions});
    if (operation === 'plan.revisions') return send(200,{revisions:[plan]});
    if (operation === 'flight.list') return send(200,{flights:flight ? [{...detail(),objective:plan.objective,planRevision:7}] : [],nextCursor:null});
    if (operation === 'write.status') { const receipt=receipts.get(url.searchParams.get('idempotencyKey')); return send(200,receipt ? {status:'committed',receipt} : {status:'unknown'}); }
    if (req.method==='POST') {
      const key=body.idempotencyKey;
      if (receipts.has(key)) return send(200,receipts.get(key));
      if (operation==='flight.record') {
        if (body.reviewedPlanRevision!==plan.revision+revisions || body.reviewedPlanDigest!==plan.digest) return send(409,'STALE_PLAN');
        flight={flightId:'qualification-flight',planSnapshot:structuredClone(plan),startedAt:start,recordedBy:session.principalId};
      }
      if (operation==='review.save') { if(body.expectedRevision!==reviewRevision)return send(409,'STALE_REVIEW'); reviewRevision++; reviews.push({...body,reviewer:session.principalId,revision:reviewRevision}); }
      const receipt={operation,idempotencyKey:key,status:'committed',receiptId:'receipt:'+key,...(operation==='flight.record' ? {flightId:flight.flightId,snapshotRevision:plan.revision,snapshotDigest:plan.digest,agentId:plan.agentId,planId:plan.planId} : {})};
      receipts.set(key,receipt); return send(200,receipt);
    }
    if (!flight || url.searchParams.get('flightId')!==flight.flightId) return send(404,'NOT_FOUND');
    if (operation==='flight.detail') return send(200,detail());
    if (operation==='flight.observe') return send(200,{snapshot:{...fixture.template,authorization:{...fixture.template.authorization,principalId:session.principalId},events:observed ? fixture.template.events : []}});
    if (operation==='evaluation.read') return send(200,{revision:1,ruleVersion:'synthetic-rule-1',assessments:[{claim:'Objective fulfilled',verdict:'Unsubstantiated',basis:'Outer objectiveFulfillment is NOT_ESTABLISHED; child resolved.'}],beforeRefs:[{runId:fixture.runId,rootExecutionId:fixture.root,label:'Before-state inspection'}],afterRefs:[]});
    if (operation==='review.history') return send(200,{revision:reviewRevision,reviews,taskLinks:[]});
    send(404,'NOT_FOUND');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {fixture,plan,requests,receipts,endpoint:`http://127.0.0.1:${server.address().port}`,advance(){observed=true;},stale(){revisions++;},stop(){server.closeAllConnections();server.close();}};
}
