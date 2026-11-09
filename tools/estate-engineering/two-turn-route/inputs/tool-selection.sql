CREATE PROCEDURE analysis.objective_tool_selection_v1
 @phase nvarchar(20),@estate_model_pk bigint,@control nvarchar(max) OUTPUT,
 @prior nvarchar(max)=NULL,@entries nvarchar(max)=NULL,@input nvarchar(max)=NULL,@handled bit OUTPUT
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON; SET @handled=0;
 DECLARE @conv nvarchar(64)=JSON_VALUE(@control,'$.originalRequestId'),@objective nvarchar(max),@original nvarchar(max),@why nvarchar(200);
 SET @objective=analysis.objective_loop_state_get_v1(N'oag_'+@conv+N'_obj');
 SET @original=analysis.objective_loop_state_get_v1(N'oag_'+@conv+N'_original');
 DECLARE @body nvarchar(max),@revision nvarchar(71),@meaning nvarchar(max),@questions nvarchar(max),@state nvarchar(max);
 IF @phase=N'compose'
 BEGIN
  -- A reviewed multi-obligation contract or an unfinished interpretation is never reinterpreted.
  IF JSON_QUERY(@prior,'$.objectiveState') IS NOT NULL
   AND ISNULL(JSON_VALUE(@prior,'$.objectiveState.contract.body.entryKind'),N'')<>N'ATOMIC_TOOL_REQUEST'
   AND NOT(ISNULL(JSON_VALUE(@prior,'$.objectiveState.stage'),N'')=N'ENTRY'
    AND ISNULL(TRY_CONVERT(int,JSON_VALUE(@prior,'$.objectiveState.attempt')),-1)=0
    AND JSON_QUERY(@prior,'$.objectiveState.candidate') IS NULL AND JSON_QUERY(@prior,'$.objectiveState.contract') IS NULL) RETURN;
  IF JSON_VALUE(@prior,'$.objectiveState.contract.body.entryKind')=N'ATOMIC_TOOL_REQUEST'
  BEGIN
   DECLARE @entryHandled bit;
   EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@control OUTPUT,@prior=@prior,@handled=@entryHandled OUTPUT;
   SET @body=JSON_QUERY(@control,'$.objectiveState.contract.body');
   SET @revision=JSON_VALUE(@control,'$.objectiveState.contract.revisionDigest');
   DECLARE @row nvarchar(max),@resultDigest nvarchar(71),@result nvarchar(max),@resultTurn int;
   SELECT TOP(1) @row=x.j,@resultDigest=N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2))
    FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
    CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
    WHERE a.artifact_kind LIKE N'objective-pursuit:'+@conv+N'#%' AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest
     AND ISJSON(x.j)=1 AND JSON_VALUE(x.j,'$.action')=N'CALL' AND JSON_VALUE(x.j,'$.blocked') IS NULL
     AND JSON_VALUE(x.j,'$.capability')=JSON_VALUE(@body,'$.initialTool.capabilityId') COLLATE Latin1_General_100_BIN2
     AND JSON_VALUE(x.j,'$.control.objectiveState.contract.revisionDigest')=@revision COLLATE Latin1_General_100_BIN2
    ORDER BY a.content_artifact_pk DESC;
   IF @row IS NULL RETURN; -- Existing recovery handles unresolved intents/failed arguments without redispatching effects.
   SET @result=JSON_QUERY(@row,'$.result'); SET @resultTurn=TRY_CONVERT(int,JSON_VALUE(@row,'$.turn'));
   IF ISNULL(JSON_VALUE(@row,'$.disposition'),N'')<>N'terminated' OR @result IS NULL
    OR EXISTS(SELECT 1 FROM OPENJSON(COALESCE(@result,N'{}')) r WHERE r.[key] IN(N'status',N'disposition',N'pursuitDisposition',N'code')
     AND (UPPER(r.value) IN(N'FAILED',N'ERROR',N'REFUSED',N'REJECTED',N'UNAVAILABLE',N'RUN_TIMEOUT',N'CELL_EXECUTION_FAILED',N'CONTINUATION_REQUIRED',N'UNVERIFIED',N'NO_PROGRESS')
      OR UPPER(r.value) LIKE N'%[_]FAILED' OR UPPER(r.value) LIKE N'%[_]UNAVAILABLE' OR UPPER(r.value) LIKE N'%[_]REJECTED'))
    SET @why=N'TOOL_RESULT_NOT_SUCCESSFUL';
   IF LEN(@result)>12000 BEGIN SET @why=N'TOOL_RESULT_REQUIRES_NARROWER_EVIDENCE'; SET @result=NULL; END;
   SET @control=JSON_MODIFY(@control,'$.toolSelection',JSON_QUERY((SELECT N'REVIEW' mode,@resultTurn resultTurn,@resultDigest resultDigest,@why validationFailure,JSON_QUERY(@result) result FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
   SET @state=(SELECT N'objective-tool-result-state.v1' contractId,JSON_VALUE(@body,'$.principalId') principalId,@revision objectiveRevision,
    JSON_QUERY(@body,'$.meaning') requestedOutcome,JSON_QUERY(@body,'$.initialTool') selectedCapability,
    JSON_QUERY((SELECT value FROM OPENJSON(@row) WHERE [key]=N'inputText')) admittedArguments,
    JSON_QUERY(@result) result,@resultDigest retainedResultDigest,@why validationFailure FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
   SET @questions=N'{"next":{"type":"choice","instructions":"Review the entire requested outcome and every constraint against the actual retained result and admitted arguments. Transport success is not fulfillment. Reject missing, stale, contradictory, failed or truncated evidence. A requested artifact must also pass the existing independent delivery verifier. You cannot change the request or grant authority.","criteria":{"REVIEW_RESULT":"Actual evidence satisfies the entire atomic requested outcome; draft a grounded reply.","RETAIN_CONTINUATION":"The result does not establish the whole requested outcome; retain the unmet obligation."}}}';
   SET @control=JSON_MODIFY(@control,'$.admissibleChoices',JSON_QUERY(JSON_QUERY(@questions,'$.next.criteria')));
  END
  ELSE
  BEGIN
   -- Larger/composite/attachment requests use the existing structured-entry workflow.
   IF @objective IS NULL OR LEN(@objective)>4000 OR EXISTS(SELECT 1 FROM OPENJSON(COALESCE(JSON_QUERY(@original,'$.attachments'),JSON_QUERY(@original,'$.payload.attachments'),N'[]'))) RETURN;
   IF NOT EXISTS(SELECT 1 FROM OPENJSON(@control,'$.actions')) RETURN;
   DECLARE @criteria nvarchar(max)=JSON_QUERY(@control,'$.admissibleChoices');
   SET @criteria=JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(@criteria,'$.NEXT_CATALOGUE_PAGE',NULL),'$.RETAIN_CONTINUATION',NULL),'$.REVIEW_RESULT',NULL);
   SET @criteria=JSON_MODIFY(@criteria,'$.GENERAL_WORKFLOW',N'No single listed tool is sufficient; use the existing structured workflow and catalogue continuation. This is not evidence of a missing tool.');
   SET @questions=(SELECT JSON_QUERY((SELECT N'choice' type,
    N'Select one admitted tool only if it can fulfill the whole original request, including every condition, without planning additional work. No domain special cases. Otherwise select GENERAL_WORKFLOW. Tool identity/revision is fixed after selection; argument variation cannot change it.' instructions,JSON_QUERY(@criteria) criteria FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) next,
    JSON_QUERY(N'{"type":"choice","instructions":"Does the entire unchanged source request fit one atomic tool operation, with no omitted constraints or separate obligations?","criteria":{"ATOMIC":"One tool can fulfill the entire unchanged request.","COMPOSITE":"Requires decomposition, additional workflow or unresolved interpretation."}}') coverage FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
   SET @state=JSON_MODIFY(JSON_MODIFY(JSON_QUERY(@control,'$.state'),'$.originalRequest',NULL),'$.contractId',N'objective-tool-selection-state.v1');
   SET @control=JSON_MODIFY(@control,'$.toolSelection',JSON_QUERY(N'{"mode":"PROBE"}'));
  END;
  SET @control=JSON_MODIFY(@control,'$.state',JSON_QUERY(@state));
  SET @control=JSON_MODIFY(@control,'$.toolQuestions',JSON_QUERY(@questions));
  SET @handled=1; RETURN;
 END;
 IF @phase<>N'select' THROW 51000,N'TOOL_SELECTION_PHASE_UNKNOWN',1;
 DECLARE @mode nvarchar(20)=JSON_VALUE(@control,'$.toolSelection.mode'),@r nvarchar(max)=JSON_QUERY(@input,'$.result'),@choice nvarchar(100)=JSON_VALUE(@input,'$.result.answers.next.choice');
 DECLARE @confidence float=TRY_CONVERT(float,JSON_VALUE(@r,'$.answers.next.confidence')),@coverage float=TRY_CONVERT(float,JSON_VALUE(@r,'$.answers.coverage.confidence'));
 IF ISNULL(@mode,N'') NOT IN(N'PROBE',N'REVIEW') THROW 51000,N'TOOL_SELECTION_MODE_UNKNOWN',1;
 IF ISNULL(JSON_VALUE(@input,'$.disposition'),N'')<>N'terminated' OR ISNULL(JSON_VALUE(@r,'$.status'),N'')<>N'ANSWERED'
  SET @why=COALESCE(JSON_VALUE(@r,'$.status'),N'SELECTOR_UNAVAILABLE');
 ELSE IF @confidence IS NULL OR @confidence<0.8 OR @confidence>1 SET @why=N'SELECTION_CONFIDENCE_UNQUALIFIED';
 IF @why IS NULL AND @mode=N'PROBE' AND (@choice=N'GENERAL_WORKFLOW' OR JSON_VALUE(@r,'$.answers.coverage.choice')=N'COMPOSITE')
 BEGIN
  SET @control=JSON_MODIFY(JSON_MODIFY(@control,'$.toolSelection',NULL),'$.toolQuestions',NULL); RETURN;
 END;
 IF @mode=N'PROBE' AND @why IS NULL
 BEGIN
  DECLARE @candidate nvarchar(max)=(SELECT JSON_QUERY(value,'$.candidate') FROM OPENJSON(@control,'$.actions') WHERE JSON_VALUE(value,'$.candidate.actionRef')=@choice COLLATE Latin1_General_100_BIN2);
  IF @candidate IS NULL SET @why=N'SELECTION_OUTSIDE_ADMISSIBLE_SET';
  ELSE IF ISNULL(JSON_VALUE(@r,'$.answers.coverage.choice'),N'')<>N'ATOMIC' OR @coverage IS NULL OR @coverage<0.8 OR @coverage>1 SET @why=N'WHOLE_REQUEST_COVERAGE_UNQUALIFIED';
  IF @why IS NULL
  BEGIN
   -- Lossless structural binding: no inferred rewrite or dropped constraint. The whole source is one obligation.
   SET @meaning=(SELECT JSON_QUERY((SELECT @objective statement,@objective sourceQuote FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) intendedOutcome,
    JSON_QUERY((SELECT N'request' id,@objective outcome,@objective sourceQuote,JSON_QUERY((SELECT N'request' id,@objective predicate,@objective sourceQuote FOR JSON PATH)) acceptance FOR JSON PATH)) obligations,
    JSON_QUERY(N'[]') constraints,JSON_QUERY(N'[]') unknowns FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
   EXEC analysis.objective_contract_validate_v1 @candidate=@meaning,@objective=@objective,@reason=@why OUTPUT;
   IF @why IS NOT NULL THROW 51000,N'TOOL_SELECTION_SOURCE_CONTRACT_INVALID',1;
   SET @body=(SELECT N'structured-objective.v1' contractId,N'ATOMIC_TOOL_REQUEST' entryKind,@conv requestId,
    analysis.objective_loop_state_get_v1(N'oag_'+@conv+N'_principal') principalId,1 revision,
    N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@objective)),2)) originalObjectiveDigest,
    N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@original)),2)) originalRequestDigest,
    JSON_QUERY(@meaning) meaning,JSON_QUERY(@candidate) initialTool,
    JSON_QUERY((SELECT N'objective-dispatch:'+@conv+N'#'+JSON_VALUE(@control,'$.turnId') retainedRef,N'$.originalRequest' path FOR JSON PATH)) sourceReferences,
    JSON_QUERY(N'[]') attachmentReferences FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
   SET @revision=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),analysis.objective_loop_canonical_json_v1(@body,0))),2));
   SET @control=JSON_MODIFY(@control,'$.objectiveState',JSON_QUERY((SELECT N'ACTIVE' stage,JSON_QUERY((SELECT JSON_QUERY(@body) body,@revision revisionDigest,JSON_QUERY(@r) semanticReview FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) contract FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
   SET @control=JSON_MODIFY(@control,'$.toolSelection.mode',N'BOUND');
  END;
 END;
 IF @mode=N'REVIEW' AND @why IS NULL
 BEGIN
  SET @why=JSON_VALUE(@control,'$.toolSelection.validationFailure');
  IF @why IS NULL AND ISNULL(@choice,N'')<>N'REVIEW_RESULT' SET @why=N'TOOL_RESULT_NOT_FULFILLED';
  IF @why IS NULL AND JSON_VALUE(@control,'$.toolSelection.result.contentDigest') IS NULL
   SET @control=JSON_MODIFY(@control,'$.toolVerification',JSON_QUERY((SELECT N'objective-verification.v1' contractId,@conv conversationId,N'FULFILLED' status,
    JSON_VALUE(@control,'$.objectiveState.contract.body.originalObjectiveDigest') objectiveHash,
    JSON_VALUE(@control,'$.objectiveState.contract.revisionDigest') objectiveRevision,
    JSON_VALUE(@control,'$.toolSelection.resultTurn') resultTurn,JSON_VALUE(@control,'$.toolSelection.resultDigest') resultReceiptDigest,
    JSON_QUERY(@r) semanticReview FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
 END;
 IF @why IS NOT NULL
 BEGIN
  SET @control=JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(@control,'$.selectedAction',N'RETAIN_CONTINUATION'),'$.selected',NULL),'$.recoveryReason',@why);
  SET @control=JSON_MODIFY(@control,'$.selectorReceipt',JSON_QUERY(@r)); SET @handled=1; RETURN;
 END;
 SET @revision=JSON_VALUE(@control,'$.objectiveState.contract.revisionDigest');
 DECLARE @scope nvarchar(max)=(SELECT @conv requestId,@revision contractRevision,
  JSON_QUERY((SELECT JSON_VALUE(@control,'$.objectiveState.contract.body.principalId') principalId,@revision meaning FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) fixed,
  JSON_QUERY(N'["obligation","action","arguments"]') remaining FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 SET @control=JSON_MODIFY(@control,'$.handoffs',JSON_QUERY(N'['+@scope+N']'));
 -- Existing controller admits the exact tool/schema, bounded arguments, retained intent and native effect.
END;
