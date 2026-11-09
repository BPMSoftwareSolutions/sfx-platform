CREATE OR ALTER PROCEDURE analysis.read_objective_loop_indicators_v1
 @since datetime2(7)=NULL,@conversation_id nvarchar(64)=NULL
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 IF @since IS NULL SET @since=DATEADD(day,-30,SYSUTCDATETIME());
 ;WITH rows AS (
  SELECT a.artifact_kind,a.content_artifact_pk,a.registered_date,co.content_digest,
   CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) j,
   ROW_NUMBER() OVER(PARTITION BY a.artifact_kind ORDER BY a.content_artifact_pk) first_observation
  FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest
  WHERE a.artifact_kind LIKE N'objective-pursuit:%#%'
 ), observations AS (
  SELECT *,TRY_CONVERT(datetime2(7),JSON_VALUE(j,'$.control.startedAt')) started_at,
   TRY_CONVERT(datetime2(7),JSON_VALUE(j,'$.control.observedAt')) observed_at
  FROM rows WHERE first_observation=1 AND ISJSON(j)=1 AND JSON_VALUE(j,'$.control.contractId')=N'objective-loop-control.v1'
 )
 SELECT JSON_VALUE(j,'$.control.controllerRevision') controller_revision,
  JSON_VALUE(j,'$.control.selectorReceipt.model') selector_model,
  COUNT_BIG(*) observed_turns,
  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,'$.action')=N'CALL' AND JSON_VALUE(j,'$.blocked') IS NULL,1,0))) issued_business_calls,
  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,'$.blocked') IN (N'REPEATED_CALL',N'COMPLETED_ACTION_ALREADY_RETAINED'),1,0))) rejected_repeats,
  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,'$.blocked')=N'PROCEDURE_IDENTITY_KIND_MISMATCH',1,0))) rejected_identity_mismatches,
  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,'$.blocked')=N'PRIOR_EFFECT_RECONCILIATION_REQUIRED',1,0))) uncertain_effects_not_reissued,
  SUM(CONVERT(bigint,IIF(JSON_QUERY(j,'$.control.continuation') IS NOT NULL,1,0))) retained_continuations,
  SUM(CONVERT(bigint,IIF(observed_at>=started_at,1,0))) timed_turns,
  AVG(CASE WHEN observed_at>=started_at THEN CONVERT(decimal(20,3),DATEDIFF_BIG(millisecond,started_at,observed_at))/1000 END) mean_disposed_turn_seconds,
  SUM(TRY_CONVERT(bigint,JSON_VALUE(j,'$.control.selectorReceipt.usage.input_tokens'))) observed_selector_input_tokens,
  SUM(TRY_CONVERT(bigint,JSON_VALUE(j,'$.control.selectorReceipt.usage.output_tokens'))) observed_selector_output_tokens,
  SUM(CONVERT(bigint,IIF(JSON_VALUE(j,'$.control.selectorReceipt.usage.input_tokens') IS NULL,1,0))) missing_selector_usage,
  N'UNVERIFIED: diagnostic projection; complete admitted-attempt population, exact identity-role binding joins and qualified progress assessments remain required for SLO attainment.' attainment
 FROM observations
 WHERE started_at>=@since AND (@conversation_id IS NULL OR JSON_VALUE(j,'$.control.originalRequestId')=@conversation_id COLLATE Latin1_General_100_BIN2)
 GROUP BY JSON_VALUE(j,'$.control.controllerRevision'),JSON_VALUE(j,'$.control.selectorReceipt.model');
END;
