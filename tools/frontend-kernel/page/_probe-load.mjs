const t = Date.now();
const B = await import('./consumer-bases.mjs');
console.log('loaded', Date.now() - t, 'ms', B.agent);
console.log(Object.keys(B.D).join(','));
console.log(Object.keys(B.D.scenes), Object.keys(B.D.language ?? {}), Object.keys(B.D.build ?? {}));
