// Generate syntax-only SQL for an existing local SQL parser; no connection or installation.
import fs from 'node:fs';
const dir=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,dir),'utf8');
const m=JSON.parse(read('manifest.json')),target=process.argv[2];
if(!target)throw Error('Usage: prepare-parse.mjs <output.sql>');
let s='SET PARSEONLY ON;\nGO\n';
for(const f of [...m.executionOrder,...m.modules.map(m=>m.source)])s+=read(f)+'\nGO\n';
s+="DECLARE @input nvarchar(max)=N'{}';\n"+read('inputs/catalogue.sql')+'\nGO\nSET PARSEONLY OFF;\nGO\n';
fs.writeFileSync(target,'\uFEFF'+s);
