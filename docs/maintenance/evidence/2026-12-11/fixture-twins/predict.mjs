// node predict.mjs: evaluates the twin's answer step with the SEJ engine on the fixture's input and the mock's value, before
// anything is published. The kernel's own run is the proof (activate-receipt-f761c6aa.json.gz); this only says whether the plan
// can hold.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { evaluate } from '../../../../../live-circuit/circuit/sej/js/sej.js';
import '../../../../../live-circuit/circuit/sej/js/operators.js';
const plan = JSON.parse(gunzipSync(readFileSync(new URL('./plan.json.gz', import.meta.url))).toString('utf8'))['read-estate-sql-object-fixture'];
const ports = JSON.parse(plan.new.ports), fx = plan.fixtures[0];
const value = JSON.parse(/N'([\s\S]*)' AS value;$/.exec(ports[1].configuration.statement)[1].replace(/''/g, "'"));
const out = evaluate(ports[2].configuration.expression, { root: fx.input, input: value });
console.log(JSON.stringify(out) === JSON.stringify(fx.expected) ? 'MATCHES expected' : 'DIFFERS', Object.keys(out ?? {}).join(','));
if (JSON.stringify(out) !== JSON.stringify(fx.expected)) console.log(JSON.stringify(out).slice(0, 400));
