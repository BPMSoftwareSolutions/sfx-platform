// Retain isolated SQL evidence. No database/API client or acceptance authority.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),source=process.argv[2];
if(!source)throw Error('Usage: record-qualification.mjs <fixture-results.txt>');
const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')),text=fs.readFileSync(source,'utf8');
const passedChecks=text.split(/\r?\n/).filter(s=>s.startsWith('PASS '));
if(/^Msg \d+/m.test(text)||passedChecks.length!==9||!text.includes('EXACT_READBACK_PASSED_OV3_RESUME_PENDING '+m.candidateDigest))throw Error('Complete successful SQL evidence for this exact candidate is required');
fs.writeFileSync(path.join(dir,'qualification/fixture-results.txt'),text);
const q={document:'objective-outcome-contract-qualification.v1',repairId:m.repairId,candidateDigest:m.candidateDigest,recordedAt:new Date().toISOString(),environment:'isolated LocalDB SfxTypedLoopFixture; not staging',localSqlQualification:'PASSED',passedChecks,
 fixtureDoubles:['System One choice and bounded model arguments','business result payloads and artifact writer','selected definitions, model request composer, feature conformance and operator bindings'],
 actualModules:m.modules.map(x=>({name:x.name,definitionDigestUtf16le:x.definitionDigestUtf16le})),
 evidence:{file:'qualification/fixture-results.txt',sha256:crypto.createHash('sha256').update(text).digest('hex')},
 nativeQualification:'PENDING_OWNER_INSTALL_AND_OV3_RESUME',sloAttainment:'NOT_ESTABLISHED',
 limits:['Native invocation owns full JSON Schema conformance; boundary tests do not replace it','No live nested orchestration or provider execution in fixtures','A contract success closes its delegated scope; does not silently satisfy unrelated obligations','Original oversized verification projection remains unresolved'],
 nextProof:['exact staging module/profile readback','resume retained MSFT outcome without another business effect or completion model','retain actual ordinary-entry model-call and result-delivery evidence']};
fs.writeFileSync(path.join(dir,'qualification.json'),JSON.stringify(q,null,2)+'\n');
console.log('Recorded isolated SQL qualification; native acceptance remains open.');
