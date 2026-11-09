/* 05 Inspect actual turns without admitting a run. Estate database sidefx. ov3-outcome-contract-20261109.1.
Run separately. Earlier successful units stay committed; no whole-packet transaction. */
SET NOCOUNT ON; SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'OUTCOME_REPAIR_REQUIRES_SIDEFX',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),@repair nvarchar(200)=N'ov3-outcome-contract-20261109.1';
IF @estate IS NULL THROW 51000,N'OUTCOME_REPAIR_ESTATE_REQUIRED',1;
EXEC analysis.read_objective_contract_indicators_v1 @conversation_id=N'e80a7608-df81-4020-bbc9-9cd85711a06c';
EXEC analysis.read_objective_contract_indicators_v1 @conversation_id=N'e80a7608-df81-4020-bbc9-9cd85711a06c';
SELECT TOP(30) a.artifact_kind,JSON_VALUE(x.j,'$.action') action,JSON_VALUE(x.j,'$.capability') capability,JSON_VALUE(x.j,'$.control.controllerRevision') controller_revision,JSON_QUERY(x.j,'$.control.selectorReceipt') selector_receipt,JSON_QUERY(x.j,'$.verification') verification,JSON_QUERY(x.j,'$.control.handoffs') handoffs FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j) WHERE a.artifact_kind LIKE N'objective-pursuit:e80a7608-df81-4020-bbc9-9cd85711a06c#%' AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest ORDER BY a.content_artifact_pk DESC;
