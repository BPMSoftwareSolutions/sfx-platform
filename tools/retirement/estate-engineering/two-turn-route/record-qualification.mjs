// Import isolated SQL testimony. Does not connect, execute SQL, or issue estate acceptance.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),source=process.argv[2];
if(!source)throw Error('Usage: record-qualification.mjs <fixture-results.txt>');
const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')),text=fs.readFileSync(source,'utf8');
const passedChecks=text.split(/\r?\n/).filter(s=>s.startsWith('PASS '));
if(/^Msg \d+/m.test(text)||passedChecks.length!==9||!text.includes('EXACT_READBACK_PASSED_OV3_RESUME_PENDING '+m.candidateDigest))throw Error('Complete successful SQL testimony for this exact candidate is required');
fs.writeFileSync(path.join(dir,'qualification/fixture-results.txt'),text);
const q={document:'objective-tool-selection-qualification.v1',repairId:m.repairId,candidateDigest:m.candidateDigest,recordedAt:new Date().toISOString(),environment:'isolated LocalDB SfxTypedLoopFixture; not staging',localSqlQualification:'PASSED',passedChecks,
 fixtureDoubles:['System One selections and model responses','tool results and artifact writer','selected definitions and feature conformance','model request composer and operator bindings'],
 actualModules:m.modules.map(x=>({name:x.name,definitionDigestUtf16le:x.definitionDigestUtf16le})),
 nativeFailureInputs:['retained EV2 declared input schema (regression fixture)','original MSFT wording; actual result values in this test are synthetic'],
 preservation:'Earlier packet bytes unchanged; exact replay adds no installation effects; later activation conflict preserves earlier committed units.',
 evidence:{file:'qualification/fixture-results.txt',sha256:crypto.createHash('sha256').update(text).digest('hex')},nativeQualification:'PENDING_OWNER_INSTALL_AND_OV3_RESUME',sloAttainment:'NOT_ESTABLISHED',
 nextProof:['exact staging readback','resume original verification and MSFT conversations without resetting historical turns','actual System One selection/review and bounded DeepSeek variation','native provider budget conformance and selected input-schema admission','original objective fulfillment and retained decreasing-variability handoffs','actual diagnosis of any recurring compose lock timeout']};
fs.writeFileSync(path.join(dir,'qualification.json'),JSON.stringify(q,null,2)+'\n');
console.log('Recorded isolated qualification for '+m.candidateDigest+'; native acceptance remains open.');
