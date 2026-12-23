const B = await import('./_probe-bases.mjs');
const fx = JSON.parse((await import('node:fs')).readFileSync('tools/frontend-kernel/page/fixtures/consumers/transformation-agent.json','utf8')).fixtures;
for (const f of fx.filter(x => x.scene === 'transform' && x.subject === 'turn')) {
  const t = Date.now(); const got = await B.outcomeOf(f);
  console.log((got.ended === f.expect ? 'ok  ' : 'BAD ') + f.id, got.ended, got.reason, Date.now() - t, 'ms', got.ended !== f.expect ? got.error?.stack?.split('\n').slice(0,3).join(' | ') : '');
  if (got.answer?.coverage) console.log('    coverage', JSON.stringify(got.answer.coverage));
}
