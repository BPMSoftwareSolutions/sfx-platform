/* 05 Inspect retained diagnostics without admitting a run. Estate database sidefx. ov3-entry-recovery-20261108.1.
Execute each file separately; completed earlier units remain committed. */
SET NOCOUNT ON; SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'ENTRY_REPAIR_REQUIRES_SIDEFX',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),@repair nvarchar(200)=N'ov3-entry-recovery-20261108.1';
IF @estate IS NULL THROW 51000,N'ENTRY_REPAIR_ESTATE_REQUIRED',1;
EXEC analysis.read_objective_contract_indicators_v1 @conversation_id=N'c70a85e0-72a4-4980-8cb7-f5f74b7fb640';
EXEC analysis.read_objective_contract_indicators_v1 @conversation_id=N'e80a7608-df81-4020-bbc9-9cd85711a06c';
SELECT a.artifact_kind,JSON_VALUE(d.j,'$.control.controllerRevision') controller_revision,JSON_QUERY(d.j,'$.control.transitionReceipt') deterministic_transition,JSON_QUERY(d.j,'$.control.selectorReceipt') model_selection,JSON_VALUE(d.j,'$.control.objectiveState.attempt') attempt,JSON_VALUE(d.j,'$.control.recoveryReason') recovery_reason FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(t) CROSS APPLY(SELECT CASE WHEN ISJSON(x.t)=1 THEN x.t ELSE N'{}' END) d(j) WHERE a.artifact_kind LIKE N'objective-pursuit:%#%' AND JSON_VALUE(d.j,'$.control.entryTransition.policyRevision')=@repair AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest ORDER BY a.content_artifact_pk;
