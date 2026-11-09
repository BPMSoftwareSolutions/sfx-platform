CREATE PROCEDURE analysis.objective_entry_transition_v1
 @objective nvarchar(max),@state nvarchar(max),@transition nvarchar(max) OUTPUT
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 SET @transition=NULL;
 IF ISNULL(JSON_VALUE(@state,'$.stage'),N'')<>N'ENTRY' RETURN;
 DECLARE @attempt int=TRY_CONVERT(int,JSON_VALUE(@state,'$.attempt')),
  @candidate nvarchar(max)=JSON_QUERY(@state,'$.candidate'),@why nvarchar(200),
  @savedReason nvarchar(200)=JSON_VALUE(@state,'$.reason'),@rule nvarchar(100),
  @action nvarchar(100)=N'RETAIN_CONTINUATION',@reason nvarchar(200)=N'OBJECTIVE_ENTRY_RECOVERY_NOT_QUALIFIED';
 DECLARE @sourceDigest nvarchar(71)=N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@objective)),2)),
  @candidateDigest nvarchar(71)=CASE WHEN @candidate IS NOT NULL THEN N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@candidate)),2)) END;
 IF @sourceDigest IS NULL THROW 51000,N'OBJECTIVE_ENTRY_SOURCE_REQUIRED',1;
 IF JSON_VALUE(@state,'$.sourceObjectiveDigest') IS NOT NULL AND JSON_VALUE(@state,'$.sourceObjectiveDigest')<>@sourceDigest
  THROW 51000,N'OBJECTIVE_ENTRY_SOURCE_REVISION_CHANGED',1;
 IF JSON_VALUE(@state,'$.candidateDigest') IS NOT NULL AND ISNULL(@candidateDigest,N'')<>JSON_VALUE(@state,'$.candidateDigest')
  THROW 51000,N'OBJECTIVE_ENTRY_CANDIDATE_REVISION_CHANGED',1;
 IF @attempt=0 AND @candidate IS NULL AND @savedReason IS NULL
  SELECT @rule=N'INITIAL_INTERPRETATION_REQUIRED',@action=N'INTERPRET_OBJECTIVE',@reason=NULL;
 ELSE IF @attempt>=3
  SELECT @rule=N'INTERPRETATION_BUDGET_EXHAUSTED',@reason=N'OBJECTIVE_INTERPRETATION_REQUIRES_REVIEW_RETAIN_CANDIDATES';
 ELSE IF @attempt BETWEEN 1 AND 2
 BEGIN
  EXEC analysis.objective_contract_validate_v1 @candidate=@candidate,@objective=@objective,@reason=@why OUTPUT;
  -- Only a freshly reproduced, declared failure can take this deterministic retry edge.
  IF @why=@savedReason AND @why IN(N'OBJECTIVE_CANDIDATE_NOT_UNIQUE_JSON_OBJECT',N'OBJECTIVE_CANDIDATE_SCHEMA',
    N'OBJECTIVE_ITEMS_REQUIRED',N'OBJECTIVE_ITEM_SCHEMA',N'OBJECTIVE_ITEM_VALUE',N'OBJECTIVE_IDENTITY_INVALID',
    N'OBJECTIVE_ACCEPTANCE_SCHEMA',N'OBJECTIVE_UNGROUNDED_QUOTE',N'OBJECTIVE_UNKNOWN_OBLIGATION')
   SELECT @rule=N'VALIDATION_CORRECTION_REQUIRED',@action=N'INTERPRET_OBJECTIVE',@reason=NULL;
  ELSE IF @why IS NULL AND @savedReason=N'SEMANTIC_REVIEW_REJECTED'
   AND JSON_VALUE(@state,'$.revisionReview.status')=N'ANSWERED'
   AND JSON_VALUE(@state,'$.revisionReview.answers.next.choice')=N'REVISE_OBJECTIVE'
   AND TRY_CONVERT(float,JSON_VALUE(@state,'$.revisionReview.answers.next.confidence')) BETWEEN 0.8 AND 1
   SELECT @rule=N'REVIEWED_CORRECTION_REQUIRED',@action=N'INTERPRET_OBJECTIVE',@reason=NULL;
 END;
 SET @rule=COALESCE(@rule,N'RECOVERY_EVIDENCE_REQUIRED');
 DECLARE @quotes TABLE(path nvarchar(400),quote nvarchar(4000));
 IF @why=N'OBJECTIVE_UNGROUNDED_QUOTE'
 BEGIN
  INSERT @quotes VALUES(N'$.intendedOutcome.sourceQuote',JSON_VALUE(@candidate,'$.intendedOutcome.sourceQuote'));
  INSERT @quotes SELECT N'$.obligations['+[key]+N'].sourceQuote',JSON_VALUE(value,'$.sourceQuote') FROM OPENJSON(@candidate,'$.obligations');
  INSERT @quotes SELECT N'$.constraints['+[key]+N'].sourceQuote',JSON_VALUE(value,'$.sourceQuote') FROM OPENJSON(@candidate,'$.constraints');
  INSERT @quotes SELECT N'$.obligations['+o.[key]+N'].acceptance['+a.[key]+N'].sourceQuote',JSON_VALUE(a.value,'$.sourceQuote')
   FROM OPENJSON(@candidate,'$.obligations') o CROSS APPLY OPENJSON(o.value,'$.acceptance') a;
 END;
 DECLARE @diagnostics nvarchar(max)=(SELECT path,quote rejectedQuote,N'OBJECTIVE_UNGROUNDED_QUOTE' code
  FROM @quotes WHERE NULLIF(quote,N'') IS NULL OR CHARINDEX(quote COLLATE Latin1_General_100_BIN2,@objective COLLATE Latin1_General_100_BIN2)=0
  ORDER BY path COLLATE Latin1_General_100_BIN2 FOR JSON PATH);
 SET @transition=(SELECT N'objective-entry-transition.v1' contractId,N'ov3-entry-recovery-20261108.1' policyRevision,
  @rule ruleId,@action action,@reason reason,@attempt completedAttempts,3 maximumAttempts,
  @sourceDigest sourceObjectiveDigest,@candidateDigest candidateDigest,@savedReason retainedFailure,@why reproducedFailure,
  JSON_QUERY(@diagnostics) diagnostics,CONVERT(bit,0) inferenceRequired,CONVERT(bit,0) businessAuthority
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
END;
