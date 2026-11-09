// Emit a syntax-only SQL batch for an operator's isolated SQL Server.
// This script has no database connection and executes no SQL.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const target=process.argv[2];
if(!target)throw new Error('Usage: node prepare-tests.mjs <output-sql-path>');
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
const sections=manifest.executionOrder.map(file=>fs.readFileSync(path.join(dir,file),'utf8').replace(/^\uFEFF/,''));
fs.writeFileSync(path.resolve(target),'SET PARSEONLY ON;\nGO\n'+sections.join('\nGO\n')+'\nGO\nSET PARSEONLY OFF;\nGO\n');
console.log('Wrote syntax-only input. No SQL executed: '+path.resolve(target));
