// Offline evidence calculation. Reads receipts only; does not execute OV3 or accept changes.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('.', import.meta.url));
const read = name => JSON.parse(fs.readFileSync(dir + name, 'utf8').replace(/^\uFEFF/, ''));
const rows = read('03-readback.json').value;
const simple = rows.filter(r => /^what/i.test(r.objective) && /MSFT/i.test(r.objective) && /price today/i.test(r.objective));
const success = simple.filter(r => r.pursuitDisposition === 'ANSWERED' && r.run?.state === 'completed' &&
  r.turns?.length === 2 && r.turns[0].capability === 'resolve-equity-market-price-evidence-v2' &&
  r.turns[0].status === 'EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED' && r.turns[1].action === 'ANSWER');
const seconds = success.map(r => (Date.parse(r.run.endedAt) - Date.parse(r.run.startedAt)) / 1000).sort((a,b) => a-b);
const failures = read('06-output.json').value;
const excerpt = read('09-output.json').value;
const stats = {
  schema: 'sidefx.msft-route-diagnostic.v1',
  scope: 'Selected retained outputs, not all admitted runs or SLA attainment. Failed/no-output runs are not selected by Q03.',
  queryRows: rows.length,
  priceQuestionRows: simple.length,
  historicalSuccessfulPriceLookups: success.length,
  exactPriorWordingSuccesses: success.filter(r => r.objective === "What's MSFT price today?").length,
  exactMarketWordingRows: rows.filter(r => r.objective === "What's MSFT market price today?").length,
  historicalTurnCounts: [...new Set(success.map(r => r.turns.length))],
  durationSeconds: {
    basis: 'Native run.startedAt to run.endedAt; not admission-to-readback or local CLI wait',
    min: seconds[0], median: (seconds[Math.floor((seconds.length-1)/2)] + seconds[Math.ceil((seconds.length-1)/2)]) / 2,
    mean: seconds.reduce((a,b)=>a+b,0)/seconds.length,
    p95NearestRank: seconds[Math.ceil(seconds.length*.95)-1], max: seconds.at(-1)
  },
  historicalRunIds: success.map(r => r.runId),
  excludedObjectives: rows.filter(r=>!simple.includes(r)).map(r=>({runId:r.runId,objective:r.objective})),
  currentUnfulfilledRunIds: simple.filter(r=>!success.includes(r)).map(r=>r.runId),
  separateVerification: {
    runId: 'f1ce05ef-5047-40a2-9768-204db8bd6d3d',
    observedTurns: failures.map(r=>Number(r.turnId)),
    rejectedSelections: failures.filter(r=>r.selectorReceipt?.status==='CONTEXT_EXCEEDED').length,
    maskedFailures: failures.filter(r=>r.selectorReceipt?.status==='CONTEXT_EXCEEDED'&&r.recoveryReason==='OBJECTIVE_OBLIGATION_NOT_ADMITTED').length,
    cataloguePages: [...new Set(failures.map(r=>Number(r.cataloguePage)))],
    excerptCharactersAtTurn38: excerpt.reduce((s,r)=>s+r.selectedExcerptCharacters,0),
    excerptsRepeatingChoiceLists: excerpt.filter(r=>r.repeatsChoicesInExcerpt===1).length,
    runSeconds: (Date.parse(read('verification--state.json').endedAt)-Date.parse(read('verification--state.json').startedAt))/1000
  }
};
process.stdout.write(JSON.stringify(stats,null,2)+'\n');
