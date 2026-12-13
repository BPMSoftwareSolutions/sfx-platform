// Offline generation of the estate binding amendment. The existing append call stays one call.
import fs from 'node:fs';
import crypto from 'node:crypto';
const dir=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,dir),'utf8'),hash=s=>crypto.createHash('sha256').update(s).digest('hex'),lit=s=>"N'"+s.replace(/'/g,"''")+"'";
const base=JSON.parse(read('inputs/trace-append-port.json')).semantics,next=structuredClone(base);
const fields=next.configuration.expression.fields.dispatchRequest.fields;
fields.statement.value=fields.statement.value.replace(' SELECT (SELECT N\'APPENDED\'',` DECLARE @events nvarchar(max)=(SELECT value FROM OPENJSON(@input) WHERE [key]=N'nativeEvents'); EXEC evidence.index_run_call_chain_chunk @run_id=@run_id,@first_cursor=@first,@last_cursor=@last,@record_count=@count,@source_digest=@digest,@events_json=@events; SELECT (SELECT N'APPENDED'`);
if(!fields.statement.value.includes('EXEC evidence.index_run_call_chain_chunk'))throw Error('Append statement amendment missing');
const sql=`-- 02: Execute in sidefx AFTER completing 01 in sfx-identity.
-- The original trace chunk append and its outcome are unchanged.
-- Carry the encoder's actual source events in its result, then project in the SAME SQL call.
SET NOCOUNT ON;
DECLARE @dependency nvarchar(max),@programPath nvarchar(400);
SELECT @dependency=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)
 AND object_kind=N'DEPENDENCY' AND namespace_id=N'sidefx:dependencies' AND declared_id=N'sfx-api-run-trace';
SELECT @programPath=N'$.operations['+[key]+N'].programs.csharp' FROM OPENJSON(@dependency,'$.operations')
 WHERE JSON_VALUE(value,'$.operationId')=N'encode-chunk';
IF NOT EXISTS(SELECT 1 FROM OPENJSON(@dependency,@programPath) WHERE JSON_VALUE(value,'$.arguments[0].value')=N'nativeEvents')
BEGIN
 DECLARE @appendPath nvarchar(400)=N'append '+@programPath;
 SET @dependency=JSON_MODIFY(@dependency,@appendPath,JSON_QUERY(N'{"invocation":"value.Add","arguments":[{"op":"literal","value":"nativeEvents"},{"op":"path","from":"scope","path":"events"}]}'));
 DECLARE @dependencyChange nvarchar(max)=(SELECT N'declared-change.v1' contractId,N'model-declare-semantic-object' changeKind,
  JSON_QUERY((SELECT N'model-declare-semantic-object-change.v1' contractId,N'DEPENDENCY' object_kind,N'sidefx:dependencies' namespace_id,
   N'sfx-api-run-trace' declared_id,JSON_QUERY(@dependency) semantics_json,N'read-harness-authoring-state' verificationCapabilityId,
   JSON_QUERY(N'{"input":{"changeKind":"model-declare-semantic-object"},"expected":{"status":"READ","matchingKindCount":1}}') preflight,
   JSON_QUERY(N'{"resolvedDisposition":"DECLARED"}') route FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 EXEC model.apply_declared_change @input=@dependencyChange;
END;
-- The executable provider carries a pinned copy of the dependency program.
-- Advance that copy and its normalized provider binding with the existing writer.
DECLARE @provider nvarchar(max)=analysis.fn_estate_provider_semantics(N'sfx-api-run-trace-encode'),@dependencyDigest nvarchar(80),@providerDigest varchar(64);
SELECT @dependencyDigest=N'sha256:'+LOWER(CONVERT(varchar(64),definition_digest,2)) FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)
 AND object_kind=N'DEPENDENCY' AND namespace_id=N'sidefx:dependencies' AND declared_id=N'sfx-api-run-trace';
SELECT TOP(1) @providerDigest=LOWER(CONVERT(varchar(64),pd.definition_digest,2))
 FROM model.provider_definition pd JOIN model.provider p ON p.provider_pk=pd.provider_pk
 WHERE p.provider_id=N'sfx-api-run-trace-encode' ORDER BY pd.provider_definition_pk DESC;
IF JSON_VALUE(@provider,'$.dependency.definitionDigest')<>@dependencyDigest
 OR NOT EXISTS(SELECT 1 FROM OPENJSON(@provider,'$.providerProfiles[0].operations[0].program') WHERE JSON_VALUE(value,'$.arguments[0].value')=N'nativeEvents')
BEGIN
 SET @provider=JSON_MODIFY(@provider,'$.dependency.definitionDigest',@dependencyDigest);
 SET @provider=JSON_MODIFY(@provider,'$.profile.sourceAuthorityDigest',@dependencyDigest);
 SET @provider=JSON_MODIFY(@provider,'$.providerProfiles[0].operations[0].program',JSON_QUERY(@dependency,@programPath));
 DECLARE @profiles nvarchar(max)=JSON_QUERY(@provider,'$.providerProfiles');
 DECLARE @profileDigest nvarchar(80)=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),@profiles COLLATE Latin1_General_100_BIN2_UTF8))),2));
 SET @provider=JSON_MODIFY(@provider,'$.profile.profileDigest',@profileDigest);
 DECLARE @providerChange nvarchar(max)=(SELECT N'declared-change.v1' contractId,N'model-declare-provider-identity' changeKind,
  JSON_QUERY((SELECT N'model-declare-provider-identity-change.v1' contractId,N'sfx-api-run-trace-encode' provider_id,
   JSON_QUERY(@provider) catalog_json,@providerDigest expected_digest,N'read-harness-authoring-state' verificationCapabilityId,
   JSON_QUERY(N'{"input":{"changeKind":"model-declare-provider-identity"},"expected":{"status":"READ","matchingKindCount":1}}') preflight,
   JSON_QUERY(N'{"resolvedDisposition":"DECLARED"}') route FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 EXEC model.apply_declared_change @input=@providerChange;
END;
DECLARE @base nvarchar(max)=${lit(JSON.stringify(base))},@next nvarchar(max)=${lit(JSON.stringify(next))},@current nvarchar(max);
SELECT @current=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)
 AND object_kind=N'PORT' AND namespace_id=N'sidefx:capability:append-api-run-trace' AND declared_id=N'append-api-run-trace-append-prepare';
IF JSON_VALUE(@current,'$.configuration.expression.fields.dispatchRequest.fields.statement.value')=JSON_VALUE(@next,'$.configuration.expression.fields.dispatchRequest.fields.statement.value')
 AND JSON_VALUE(@current,'$.configuration.expression.fields.dispatchRequest.fields.input.op')=N'path'
 AND JSON_VALUE(@current,'$.configuration.expression.fields.dispatchRequest.fields.input.path')=N'' BEGIN SELECT N'ALREADY_APPLIED' status; RETURN; END;
IF @current IS NULL OR (JSON_VALUE(@current,'$.configuration.expression.fields.dispatchRequest.fields.statement.value') NOT IN(JSON_VALUE(@base,'$.configuration.expression.fields.dispatchRequest.fields.statement.value'),JSON_VALUE(@next,'$.configuration.expression.fields.dispatchRequest.fields.statement.value'))
 AND JSON_VALUE(@current,'$.configuration.expression.fields.dispatchRequest.fields.statement.value')<>${lit(fields.statement.value.replace('FROM OPENJSON(@input)',"FROM OPENJSON(@input,N'$.encoded')").replace("DECLARE @events nvarchar(max)=(SELECT value FROM OPENJSON(@input) WHERE [key]=N'nativeEvents');","DECLARE @native nvarchar(max)=JSON_QUERY(@input,N'$.native');").replace('@events_json=@events','@source_input=@native'))})
 THROW 51000,N'TRACE_APPEND_BINDING_CHANGED_PRESERVE_CURRENT_WORK',1;
SET @current=JSON_MODIFY(@current,'$.configuration.expression.fields.dispatchRequest.fields.statement.value',JSON_VALUE(@next,'$.configuration.expression.fields.dispatchRequest.fields.statement.value'));
SET @next=JSON_MODIFY(@current,'$.configuration.expression.fields.dispatchRequest.fields.input',JSON_QUERY(@next,'$.configuration.expression.fields.dispatchRequest.fields.input'));
DECLARE @portChange nvarchar(max)=(SELECT N'declared-change.v1' contractId,N'model-replace-port-configuration' changeKind,
 JSON_QUERY((SELECT N'model-replace-port-configuration-change.v1' contractId,N'sidefx:capability:append-api-run-trace' namespace,
 N'append-api-run-trace-append-prepare' port,JSON_QUERY(@next,'$.configuration') configuration_json,N'read-harness-authoring-state' verificationCapabilityId,
 JSON_QUERY(N'{"input":{"changeKind":"model-replace-port-configuration"},"expected":{"status":"READ","matchingKindCount":1}}') preflight,
 JSON_QUERY(N'{"resolvedDisposition":"DECLARED"}') route FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) payload FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
EXEC model.apply_declared_change @input=@portChange;
SELECT N'TRACE_CALL_CHAIN_PROJECTION_BOUND' status;
`;
fs.writeFileSync(new URL('02-bind-trace-projection.sql',dir),sql);
fs.writeFileSync(new URL('inputs/trace-append-port-amended.json',dir),JSON.stringify(next,null,2)+'\n');
const files=['01-install-identity.sql','02-bind-trace-projection.sql','03-activate-trace-projection.sql'].map(file=>({file,sha256:hash(read(file))}));
fs.writeFileSync(new URL('manifest.json',dir),JSON.stringify({format:'run-call-chain-inspection.v1',reader:'evidence.inspect_run_call_chain',parameters:['run_id'],columns:['source_snapshot_matches','cursor_id','event_at','capability_id','position','enclosing_ov3_stage','root_execution_id'],installationOrder:files,hotPathAdditionalCapabilityInvocations:0,modelInvocations:0},null,2)+'\n');
