import {writeFileSync} from 'node:fs';
const id={type:'string',pattern:'^[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$'};
const text={type:'string',maxLength:8192},pin={type:'string',pattern:'^(sha256:)?[0-9a-f]{64}$'};
const object=(properties,required=Object.keys(properties))=>({type:'object',properties,required,additionalProperties:false});
const msg=(type,props={})=>object({type:{const:type},...props});
const event={type:'object',required:['runId','eventId','cursor','kind','payload'],properties:{runId:id,eventId:{type:'string',pattern:'^urn:(sfx|sda)-api:run-event:'},cursor:{type:'integer',minimum:1},kind:text,payload:{type:'object'}},additionalProperties:true};
const schema={$schema:'https://json-schema.org/draft/2020-12/schema',$id:'https://sidefx.dev/contracts/sidefx-page-bridge.v1.schema.json',title:'sidefx-page-bridge.v1',description:'Typed messages over a host-created MessageChannel to a sandbox allow-scripts opaque-origin page. Connect carries exactly one transferred port. No child message is an admission request.',oneOf:[
 object({contractId:{const:'sidefx-page-bridge.v1'},type:{const:'connect'}}),
 msg('ready',{capabilityId:{type:'string',minLength:1,maxLength:240},snapshotDigest:pin}),
 msg('prepare-input',{requestId:id}),msg('prepared-input',{requestId:id,input:{}}),msg('prepared-input',{requestId:id,error:text}),
 msg('admitted',{runId:id}),msg('record',{event,graph:{type:['object','null']}}),msg('held',{message:text}),
 msg('result',{runId:id,state:{type:'object',required:['runId','state'],properties:{runId:id,state:{enum:['completed','failed']}},additionalProperties:true},output:{}}),msg('reset')
]};
writeFileSync(new URL('../../docs/contracts/sidefx-page-bridge.v1.schema.json',import.meta.url),JSON.stringify(schema,null,2)+'\n');
