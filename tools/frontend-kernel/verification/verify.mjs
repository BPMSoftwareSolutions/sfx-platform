// Read-only local comparison. Only the CLI sees the API session. The isolated
// browser gets a verified writing and packaged modules, never live API routes.
import http from 'node:http';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { readFileSync, createReadStream } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { CIRCUIT_FILES } from '../../../live-circuit/circuit/web-assets.mjs';
import { kept } from '../../../live-circuit/circuit/run-analysis/replay-inputs.mjs';
import { CIRCUIT } from '../compose.mjs';
import { hash } from '../mapping.mjs';
import { candidateFor } from './candidate.mjs';
import { casesFor } from './run-analysis.mjs';
import { beginLocal } from '../../verification/attempt-log.mjs';

const read = name => readFileSync(new URL(name,import.meta.url),'utf8');
const contract = JSON.parse(read('run-analysis.json'));
const [file,mode,run,...extra] = process.argv.slice(2);
if (file !== contract.file || extra.length || !(mode === '--candidate' && !run || mode === '--saved' && run))
  throw Error('Usage: verify.mjs '+contract.file+' (--candidate | --saved <reader-run-id>)');

const ids = casesFor(contract).map(c=>c.id);
if (contract.version !== 1 || !contract.bounds.length || !contract.selections.length || !contract.sequences.length ||
    !contract.tabKinds.length || !contract.interactions.length || contract.sequences.some(s=>!s.commands.length) ||
    new Set(ids).size !== ids.length || !isDeepStrictEqual([...contract.scenarios].sort(),Object.keys(kept.scenes).sort()))
  throw Error('Incomplete comparison contract');
const finish = beginLocal('comparison',file);
const data = await candidateFor(file,run).catch(error=>{ finish('failed'); throw error; });
data.identity.contract = hash(contract);
data.identity.scenarios = hash(kept);
const {root} = data.identity;

// Static imports let the browser resolve circular dependencies within each
// graph. The adapter supplies the actual SEJ to callers of the converted file.
function moduleSource() {
  const names = Object.keys(data.written.original.out);
  if (names.some(name=>!/^[A-Za-z_$][\w$]*$/.test(name))) throw Error('Unsupported module export');
  return [
    "import {controllerFactory} from '/circuit/kernel/js/controller.js';",
    "import {subject,coverage} from '/subject.mjs';",
    ...data.imports.map((name,i)=>'import * as m'+i+' from '+JSON.stringify('/candidate/circuit/'+name)+';'),
    'const modules = new Map(['+data.imports.map((name,i)=>'['+JSON.stringify(name)+',m'+i+']').join(',')+']);',
    'const api = controllerFactory(subject.written,{...subject,modules,window,url:import.meta.url,observe:coverage.observe})();',
    ...names.map((name,i)=>'const value'+i+'=api['+JSON.stringify(name)+'];export {value'+i+' as '+name+'};')
  ].join('\n');
}

const scripts = new Map([
  ['/subject.mjs', "import {coverageOf} from '/comparison.mjs';\n"+
    "export const {subject,contract}=await (await fetch('/input')).json();\n"+
    'export const identity=subject.identity,coverage=coverageOf(subject.written);'],
  ['/browser.mjs', read('browser.mjs')],
  ['/comparison.mjs', read('comparison.mjs')],
  ['/suite.mjs', read('run-analysis.mjs')],
  ['/interactions.mjs', read('interactions.mjs')],
  ['/hooks.mjs', read('../../coverage/hooks.mjs')],
  ['/candidate/circuit/'+root,moduleSource()],
  ['/circuit/kernel/js/controller.js',read('../../../live-circuit/circuit/kernel/js/controller.js')],
  ['/circuit/run-analysis/replay.mjs',read('../../../live-circuit/circuit/run-analysis/replay.mjs')],
  ['/circuit/run-analysis/replay-inputs.mjs',
    "export {hooksOf} from '/hooks.mjs'; export {sha256 as viewDigest} from '/circuit/sej/js/declaration.js';"+
    "export const kept=await (await fetch('/scenes')).json();"]
]);
const html = '<!doctype html><meta charset="utf-8"><title>SEJ comparison</title>'+
  '<style>body{max-width:95ch;margin:3em auto;padding:0 2em;background:#0a1120;color:#eaf2ff;font:16px system-ui}'+
  'pre{white-space:pre-wrap;overflow-wrap:anywhere;color:#a6ead8;line-height:1.5}summary{cursor:pointer}</style>'+
  '<h1>Original and SEJ</h1><p>Isolated browser comparison using retained data.</p><pre></pre>'+
  '<details><summary>Evidence and uncovered operations</summary><pre></pre></details><script type="module" src="/browser.mjs"></script>';

const ticket = randomUUID(), secret = randomUUID();
let origin, cookie;
const statuses = new Map([['MATCHED',0],['DIFFERENT',1],['INCOMPLETE',2]]);
const server = http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Cross-Origin-Resource-Policy','same-origin');
  const send = (body,type='text/javascript')=>res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(body);
  if ('http://'+req.headers.host !== origin) return res.writeHead(403).end();
  if (req.method === 'GET' && req.url === '/'+ticket) {
    res.setHeader('Set-Cookie',cookie+'; Path=/; SameSite=Strict; HttpOnly; Max-Age=900');
    res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    return send(html,'text/html');
  }
  if (!req.headers.cookie?.split('; ').includes(cookie)) return res.writeHead(403).end();
  if (req.method === 'POST' && req.headers.origin === origin && req.url.startsWith('/finish/')) {
    const status = req.url.slice('/finish/'.length);
    if (statuses.has(status)) {
      finish(status.toLowerCase(),{inputs:hash([data.identity.inputs,data.identity.contract,data.identity.scenarios]),
        candidate:data.identity.writing,points:status==='MATCHED' ? ids.length : null});
      process.exitCode = statuses.get(status);
      console.log(status);
      res.writeHead(204).end();
      server.close();
      return;
    }
  }
  if (req.method !== 'GET') return res.writeHead(405).end();
  const url = req.url;
  if (url === '/input') return send(JSON.stringify({subject:data,contract}),'application/json');
  if (url === '/scenes') return send(JSON.stringify(kept),'application/json');
  if (scripts.has(url)) return send(scripts.get(url));
  const key = url.replace(/^\/(original|candidate)\//,'/');
  if (key !== url && !key.startsWith('/circuit/run-analysis/') && (scripts.has(key) || CIRCUIT_FILES.has(key)))
    return res.writeHead(302,{location:key}).end();
  if (scripts.has(key)) return send(scripts.get(key));
  const asset = CIRCUIT_FILES.get(key);
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':asset[1]});
  if (asset[2]) return res.end(asset[2]);
  createReadStream(path.join(CIRCUIT,asset[0])).pipe(res);
});

process.exitCode = 2;
server.listen(0,'127.0.0.1',()=>{
  const {port} = server.address();
  origin = 'http://127.0.0.1:'+port;
  cookie = 'verify'+port+'='+secret;
  console.log('Open in Chrome',origin+'/'+ticket);
});
setTimeout(()=>server.close(),900000).unref();
