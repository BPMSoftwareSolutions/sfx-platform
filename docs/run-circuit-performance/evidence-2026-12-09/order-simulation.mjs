// Run 1ff23d6a's 18 circuit reads, each taking the time the load balancer logged for it, replayed through two lanes under
// two orders: as asked (the page today) and every scenario read before any details read. Seconds after admission.
const admitted = Date.parse('2026-12-09T13:28:40.956Z');
const at = (t) => (Date.parse('2026-12-09T' + t + 'Z') - admitted) / 1000;
const reached = { rc: 7.508, aso: 9.335, he: 10.771, am: 12.194, re: 28.287, sp: 30.168, ad: 31.895, rd: 34.847 };
// [capability, kind, logged start, logged end]
const logged = [
  ['rc', 'entry', '13:28:53.967', '13:29:00.634'], ['aso', 'entry', '13:28:53.971', '13:29:03.510'],
  ['he', 'entry', '13:29:00.756', '13:29:06.061'], ['am', 'entry', '13:29:03.631', '13:29:09.361'],
  ['rc', 'details', '13:29:06.167', '13:29:43.456'], ['rc', 'ran', '13:29:09.406', '13:29:18.726'],
  ['rc', 'ran', '13:29:18.768', '13:29:37.008'], ['aso', 'details', '13:29:37.046', '13:29:57.359'],
  ['he', 'details', '13:29:43.562', '13:30:07.571'], ['am', 'details', '13:29:57.406', '13:30:26.722'],
  ['re', 'entry', '13:30:07.620', '13:30:19.681'], ['sp', 'entry', '13:30:19.734', '13:30:27.966'],
  ['ad', 'entry', '13:30:26.837', '13:30:30.137'], ['rd', 'entry', '13:30:28.010', '13:30:31.168'],
  ['re', 'details', '13:30:31.207', '13:30:51.853'], ['sp', 'details', '13:30:33.970', '13:30:50.127'],
  ['ad', 'details', '13:30:50.195', '13:31:04.567'], ['rd', 'details', '13:30:51.912', '13:31:06.633'],
].map(([cap, kind, s, e], i) => ({ i, cap, kind, took: at(e) - at(s), loggedEnd: at(e) }));

// The page's first read went out 13.0 s after admission: the engine loads when the circuit is first opened.
const firstAsk = at('13:28:53.967');
function simulate(rank) {
  const done = new Map(), lanes = [firstAsk, firstAsk], out = [];
  const askable = (r) => {
    const t = Math.max(firstAsk, reached[r.cap]);
    if (r.kind === 'entry') return t;
    const entry = out.find((x) => x.cap === r.cap && x.kind === 'entry');
    return entry ? Math.max(t, entry.end) : Infinity;
  };
  const left = [...logged];
  while (left.length) {
    const lane = lanes[0] <= lanes[1] ? 0 : 1, free = lanes[lane];
    const ready = left.filter((r) => askable(r) <= free);
    let pick;
    if (ready.length) pick = ready.sort((a, b) => rank(a) - rank(b) || askable(a) - askable(b) || a.i - b.i)[0];
    else { pick = left.filter((r) => askable(r) < Infinity).sort((a, b) => askable(a) - askable(b) || rank(a) - rank(b))[0]; }
    const start = Math.max(free, askable(pick));
    const r = { ...pick, start, end: start + pick.took };
    out.push(r); lanes[lane] = r.end; left.splice(left.indexOf(pick), 1);
  }
  const caps = Object.keys(reached).map((cap) => {
    const mine = out.filter((r) => r.cap === cap);
    const layout = Math.max(...mine.filter((r) => r.kind !== 'details').map((r) => r.end));
    const filled = Math.max(...mine.map((r) => r.end));
    return { cap, reached: reached[cap], layout: +layout.toFixed(1), filled: +filled.toFixed(1) };
  });
  return caps;
}
const asAsked = simulate((r) => 0);                       // first come, first served (the page today)
const scenariosFirst = simulate((r) => ({ entry: 0, ran: 1, details: 2 })[r.kind]);
const loggedFill = Object.keys(reached).map((cap) => ({ cap, filled: +Math.max(...logged.filter((r) => r.cap === cap).map((r) => r.loggedEnd)).toFixed(1) }));
console.log('cap   reached  logged-filled  sim-as-asked(layout/filled)  scenarios-first(layout/filled)');
for (const [k, c] of Object.entries(reached).map(([k]) => [k])) {
  const a = asAsked.find((x) => x.cap === k), b = scenariosFirst.find((x) => x.cap === k), l = loggedFill.find((x) => x.cap === k);
  console.log(k.padEnd(5), String(reached[k]).padEnd(8), String(l.filled).padEnd(14), `${a.layout}/${a.filled}`.padEnd(28), `${b.layout}/${b.filled}`);
}
console.log('run exited at 64.1 s; its turn answered at', at('13:30:14.019').toFixed(1), 's');
