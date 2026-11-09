-- Database: sidefx (estate). Read-only. Exact conversation from script 01.
-- The dispatch artifact digest joins to script 03, @view='writes'.
SET NOCOUNT ON;
DECLARE @conversation nvarchar(64)=N'be78cfa1-b4cb-4884-a6e9-be68d85a443e';
SELECT a.artifact_kind,a.registered_date,
 N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2)) AS artifact_digest,
 c.byte_length,CASE WHEN HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest THEN 1 ELSE 0 END AS retained_bytes_match_digest,
 JSON_VALUE(x.j,'$.contractId') AS record_contract,JSON_VALUE(x.j,'$.objective') AS original_objective,
 JSON_VALUE(x.j,'$.dispatch.executionTarget') AS intended_target,
 JSON_QUERY(x.j,'$.dispatch.dispatchRequest') AS intended_arguments,
 JSON_VALUE(x.j,'$.pending.control.selected.capabilityId') AS selected_capability,
 JSON_VALUE(x.j,'$.pending.control.selected.capabilityVersionPk') AS selected_capability_version,
 JSON_VALUE(x.j,'$.pending.control.controllerRevision') AS controller_revision_at_dispatch,
 JSON_QUERY(x.j,'$.pending.control.selectorReceipt.answers') AS selector_answers,
 JSON_VALUE(x.j,'$.action') AS turn_action,JSON_VALUE(x.j,'$.capability') AS executed_capability,
 JSON_VALUE(x.j,'$.disposition') AS invocation_disposition,
 JSON_QUERY(x.j,'$.result') AS actual_result,
 JSON_QUERY(x.j,'$.outcomeReceipt') AS consumed_outcome_receipt
FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
WHERE a.artifact_kind IN(N'objective-dispatch:'+@conversation+N'#1',N'objective-pursuit:'+@conversation+N'#1')
ORDER BY a.content_artifact_pk;
