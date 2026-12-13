// Forward amendment of exact retained estate source; offline text tooling only.
import assert from 'node:assert/strict';
export function composeController(prior){
 let s=prior.replace(/\r\n/g,'\n');
 const replace=(a,b)=>{assert.equal(s.split(a).length,2,'Source anchor: '+a.slice(0,80));s=s.replace(a,b);};
 replace("  DECLARE @directHandled bit;\n  EXEC analysis.objective_tool_selection_v1",`  DECLARE @directHandled bit=0;
  -- Reuse an exact retained whole-request outcome before any selection or inference.
  IF JSON_VALUE(@priorControl,'$.objectiveState.contract.body.entryKind')=N'ATOMIC_TOOL_REQUEST'
  BEGIN
   DECLARE @outcomeRow nvarchar(max),@outcomeRowDigest nvarchar(71),@outcomeBinding nvarchar(max),@outcomeReceipt nvarchar(max),@outcomeReason nvarchar(200),@outcomeCandidate nvarchar(max);
   SELECT TOP(1) @outcomeRow=x.j,@outcomeRowDigest=N'sha256:'+LOWER(CONVERT(varchar(64),c.content_digest,2))
    FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
    CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)) x(j)
    WHERE a.artifact_kind LIKE N'objective-pursuit:'+@conv+N'#%' AND HASHBYTES('SHA2_256',c.content_bytes)=c.content_digest
     AND ISJSON(x.j)=1 AND JSON_VALUE(x.j,'$.action')=N'CALL' AND JSON_VALUE(x.j,'$.blocked') IS NULL
     AND JSON_VALUE(x.j,'$.capability')=JSON_VALUE(@priorControl,'$.objectiveState.contract.body.initialTool.capabilityId') COLLATE Latin1_General_100_BIN2
     AND JSON_VALUE(x.j,'$.control.objectiveState.contract.revisionDigest')=JSON_VALUE(@priorControl,'$.objectiveState.contract.revisionDigest') COLLATE Latin1_General_100_BIN2
    ORDER BY a.content_artifact_pk DESC;
   IF @outcomeRow IS NOT NULL
   BEGIN
    EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@priorControl,@handled=@entryHandled OUTPUT;
    SET @outcomeCandidate=JSON_QUERY(@outcomeRow,'$.control.selected');
    SET @outcomeBinding=JSON_QUERY(@outcomeCandidate,'$.outcomeBinding');
    IF @outcomeBinding IS NULL EXEC analysis.objective_outcome_contract_v1 @phase=N'bind',@candidate=@outcomeCandidate,@binding=@outcomeBinding OUTPUT,@reason=@outcomeReason OUTPUT;
    DECLARE @retainedOutcome nvarchar(max)=JSON_QUERY(@outcomeRow,'$.result'),@retainedDisposition nvarchar(40)=JSON_VALUE(@outcomeRow,'$.disposition');
    IF @outcomeReason IS NULL EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@outcomeCandidate,@binding=@outcomeBinding OUTPUT,
     @result=@retainedOutcome,@disposition=@retainedDisposition,@receipt=@outcomeReceipt OUTPUT,@reason=@outcomeReason OUTPUT;
    SET @ctl=JSON_MODIFY(@ctl,'$.toolSelection',JSON_QUERY((SELECT N'OUTCOME' mode,JSON_VALUE(@outcomeRow,'$.turn') resultTurn,
     @outcomeRowDigest resultDigest,JSON_QUERY(@retainedOutcome) result,@outcomeReason validationFailure,JSON_QUERY(@outcomeReceipt) outcomeReceipt FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
    SET @ctl=JSON_MODIFY(@ctl,'$.handoffs',JSON_QUERY(JSON_QUERY(@outcomeRow,'$.control.handoffs')));
    SET @ctl=JSON_MODIFY(@ctl,'$.toolQuestions',JSON_QUERY(N'{}'));
    SET @ctl=JSON_MODIFY(@ctl,'$.admissibleChoices',JSON_QUERY(N'{}'));
    SET @ctl=JSON_MODIFY(@ctl,'$.state',JSON_QUERY((SELECT N'objective-outcome-return-state.v1' contractId,
     @conv conversationId,@outcomeRowDigest resultReceiptDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
    IF @outcomeReason IS NULL
     SET @ctl=JSON_MODIFY(@ctl,'$.toolVerification',JSON_QUERY((SELECT N'objective-verification.v1' contractId,@conv conversationId,N'FULFILLED' status,
      JSON_VALUE(@ctl,'$.objectiveState.contract.body.originalObjectiveDigest') objectiveHash,
      JSON_VALUE(@ctl,'$.objectiveState.contract.revisionDigest') objectiveRevision,
      JSON_VALUE(@outcomeRow,'$.turn') resultTurn,@outcomeRowDigest resultReceiptDigest,JSON_QUERY(@outcomeReceipt) outcomeReceipt,
      N'OUTCOME_CONTRACT' successAuthority FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));
    SET @directHandled=1;
   END;
  END;
  IF @directHandled=0 EXEC analysis.objective_tool_selection_v1`);
 // Post-result consumption is a fixed edge, not another System One decision.
 replace("  IF JSON_QUERY(@ctl,'$.entryTransition') IS NOT NULL OR JSON_VALUE(@ctl,'$.selectorBudgetExceeded')=N'true'", "  IF JSON_VALUE(@ctl,'$.toolSelection.mode')=N'OUTCOME' OR JSON_QUERY(@ctl,'$.entryTransition') IS NOT NULL OR JSON_VALUE(@ctl,'$.selectorBudgetExceeded')=N'true'");
 replace("  IF JSON_VALUE(@entryFrameControl,'$.entrySelectionPending')=N'true' OR JSON_VALUE(@entryFrameControl,'$.selectorBudgetExceeded')=N'true'", "  IF JSON_VALUE(@entryFrameControl,'$.toolSelection.mode')=N'OUTCOME' OR JSON_VALUE(@entryFrameControl,'$.entrySelectionPending')=N'true' OR JSON_VALUE(@entryFrameControl,'$.selectorBudgetExceeded')=N'true'");
 replace("  ELSE IF JSON_QUERY(@selectedControl,'$.toolSelection') IS NOT NULL", "  ELSE IF JSON_QUERY(@selectedControl,'$.toolSelection') IS NOT NULL AND JSON_VALUE(@selectedControl,'$.toolSelection.mode')<>N'OUTCOME'");
 replace("  EXEC analysis.objective_contract_entry_v1 @phase=N'select',@control=@selectedControl OUTPUT,@input=@input,@request=@entrySelectionRequest OUTPUT,@handled=@entrySelectionHandled OUTPUT;", "  SET @entrySelectionHandled=0;\n  IF JSON_VALUE(@selectedControl,'$.toolSelection.mode')<>N'OUTCOME' OR JSON_VALUE(@selectedControl,'$.toolSelection.mode') IS NULL\n   EXEC analysis.objective_contract_entry_v1 @phase=N'select',@control=@selectedControl OUTPUT,@input=@input,@request=@entrySelectionRequest OUTPUT,@handled=@entrySelectionHandled OUTPUT;");
 replace("  IF ISNULL(JSON_VALUE(@input,'$.disposition'),N'')<>N'terminated' OR ISNULL(JSON_VALUE(@selectionResult,'$.status'),N'')<>N'ANSWERED'",`  IF JSON_VALUE(@selectedControl,'$.toolSelection.mode')=N'OUTCOME'
   SELECT @selection=N'RETURN_OUTCOME',@selectionReason=JSON_VALUE(@selectedControl,'$.toolSelection.validationFailure');
  ELSE IF ISNULL(JSON_VALUE(@input,'$.disposition'),N'')<>N'terminated' OR ISNULL(JSON_VALUE(@selectionResult,'$.status'),N'')<>N'ANSWERED'`);
 replace("  ELSE IF @selectionConfidence IS NULL OR @selectionConfidence<0.8 OR @selectionConfidence>1\n   SET @selectionReason=N'SELECTION_CONFIDENCE_UNQUALIFIED';\n",'');
 replace("  IF TRY_CONVERT(int,JSON_VALUE(@selectedControl,'$.turnId'))-TRY_CONVERT(int,JSON_VALUE(@selectedControl,'$.segmentStart'))>=31", "  IF ISNULL(JSON_VALUE(@selectedControl,'$.toolSelection.mode'),N'')<>N'OUTCOME' AND TRY_CONVERT(int,JSON_VALUE(@selectedControl,'$.turnId'))-TRY_CONVERT(int,JSON_VALUE(@selectedControl,'$.segmentStart'))>=31");
 s=s.replaceAll("IN(N'BOUND',N'REVIEW')","IN(N'BOUND',N'OUTCOME')").replaceAll("=N'REVIEW'","=N'OUTCOME'");
 // Remove the generic model-controlled result-review option; success comes from the child contract.
 const start=s.indexOf('  IF @latestBusiness IS NOT NULL AND NOT EXISTS('),end=s.indexOf("  SET @criteria=JSON_MODIFY(@criteria,'$.RETAIN_CONTINUATION'",start);
 assert.ok(start>0&&end>start);s=s.slice(0,start)+s.slice(end);
 s=s.replaceAll("N'REVIEW_RESULT'","N'RETURN_OUTCOME'");
 replace("  IF @selectionReason IS NULL AND (@selectedCandidate IS NOT NULL OR @selection=N'RETURN_OUTCOME')", "  IF @selectionReason IS NULL AND @selectedCandidate IS NOT NULL");
 replace("  ELSE IF @selection=N'RETURN_OUTCOME' AND @selectionReason IS NULL\n  BEGIN",`  ELSE IF @selection=N'RETURN_OUTCOME' AND @selectionReason IS NULL
  BEGIN
   SELECT (SELECT N'objective-control-transition' requestId,N'estate/rendered-reply' modelProvider,
    JSON_QUERY(@selectionContext) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value; RETURN;`);
 replace("   IF @fixedControl IS NULL OR (JSON_VALUE(@fixedControl,'$.recoveryReason') IS NULL", "   IF @fixedControl IS NULL OR (ISNULL(JSON_VALUE(@fixedControl,'$.toolSelection.mode'),N'')<>N'OUTCOME' AND JSON_VALUE(@fixedControl,'$.recoveryReason') IS NULL");
 replace("  DECLARE @variationCandidate nvarchar(max)=JSON_QUERY(@input,'$.response.structuredValue');",`  DECLARE @variationCandidate nvarchar(max)=JSON_QUERY(@input,'$.response.structuredValue');
  IF JSON_VALUE(@boundControl,'$.toolSelection.mode')=N'OUTCOME'
  BEGIN
   DECLARE @fixedOutcomeReply nvarchar(max)=JSON_QUERY(@boundControl,'$.toolSelection.result');
   SET @variationCandidate=(SELECT @fixedOutcomeReply reply FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  END;`);
 // An outcome is already fully bound. Formatting returns the exact payload, with no model.
 replace("  IF @entryPlanHandled=0 AND @dblock IS NULL AND @dec IN(N'CALL',N'ANSWER')", "  IF @entryPlanHandled=0 AND @dblock IS NULL AND @dec=N'CALL'");
 replace("   IF JSON_VALUE(@pubRow,'$.disposition')='terminated' AND JSON_VALUE(@pubRow,'$.result.contractId') IS NOT NULL", "   IF JSON_QUERY(@boundControl,'$.toolVerification') IS NULL AND JSON_VALUE(@pubRow,'$.disposition')='terminated' AND JSON_VALUE(@pubRow,'$.result.contractId') IS NOT NULL");
 // Pin the child outcome boundary before its effect, alongside its selected input contract.
 replace("   DECLARE @canonicalArgs nvarchar(max)=analysis.objective_loop_canonical_json_v1(@djson,0);",`   DECLARE @callOutcomeBinding nvarchar(max),@callOutcomeReason nvarchar(200),@callCandidate nvarchar(max)=JSON_QUERY(@boundControl,'$.selected');
   IF @dblock IS NULL
   BEGIN
    EXEC analysis.objective_outcome_contract_v1 @phase=N'bind',@candidate=@callCandidate,@binding=@callOutcomeBinding OUTPUT,@reason=@callOutcomeReason OUTPUT;
    IF @callOutcomeReason IS NOT NULL SET @dblock=@callOutcomeReason;
    ELSE SET @boundControl=JSON_MODIFY(@boundControl,'$.selected.outcomeBinding',JSON_QUERY(@callOutcomeBinding));
   END;
   DECLARE @canonicalArgs nvarchar(max)=analysis.objective_loop_canonical_json_v1(@djson,0);`);
 // New calls consume success immediately; retained calls use the fixed path above.
 replace("  SET @opend=JSON_MODIFY(@opend,'$.control.observedAt'",`  IF JSON_VALUE(@opend,'$.action')=N'CALL' AND JSON_VALUE(@opend,'$.blocked') IS NULL
  BEGIN
   DECLARE @observedCandidate nvarchar(max)=JSON_QUERY(@opend,'$.control.selected'),@observedBinding nvarchar(max)=JSON_QUERY(@opend,'$.control.selected.outcomeBinding'),
    @observedResult nvarchar(max)=JSON_QUERY(@opend,'$.result'),@observedDisposition nvarchar(40)=JSON_VALUE(@opend,'$.disposition'),@observedReceipt nvarchar(max),@observedReason nvarchar(200);
   EXEC analysis.objective_outcome_contract_v1 @phase=N'assess',@candidate=@observedCandidate,@binding=@observedBinding OUTPUT,
    @result=@observedResult,@disposition=@observedDisposition,@receipt=@observedReceipt OUTPUT,@reason=@observedReason OUTPUT;
   SET @opend=JSON_MODIFY(@opend,'$.outcomeReceipt',JSON_QUERY(@observedReceipt));
   SET @opend=JSON_MODIFY(@opend,'$.outcomeReason',@observedReason);
   IF @observedReason IS NULL AND JSON_VALUE(@opend,'$.control.objectiveState.contract.body.entryKind')=N'ATOMIC_TOOL_REQUEST'
    AND JSON_VALUE(@opend,'$.capability')=JSON_VALUE(@opend,'$.control.objectiveState.contract.body.initialTool.capabilityId') COLLATE Latin1_General_100_BIN2
   BEGIN
    DECLARE @completedOutcome nvarchar(max)=(SELECT N'objective-verification.v1' contractId,N'FULFILLED' status,@conv conversationId,
     JSON_VALUE(@opend,'$.control.objectiveState.contract.body.originalObjectiveDigest') objectiveHash,
     JSON_VALUE(@opend,'$.control.objectiveState.contract.revisionDigest') objectiveRevision,JSON_VALUE(@opend,'$.turn') resultTurn,
     JSON_QUERY(@observedReceipt) outcomeReceipt,N'OUTCOME_CONTRACT' successAuthority FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
    SET @opend=JSON_MODIFY(@opend,'$.verification',JSON_QUERY(@completedOutcome));
    SET @nk=@pk+N'verification'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=@completedOutcome;
    SET @nk=@pk+N'reply'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=@observedResult;
    SET @nk=@pk+N'disp'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=N'ANSWERED';
   END;
  END;
  SET @opend=JSON_MODIFY(@opend,'$.control.observedAt'`);
 return s.replace(/\n/g,'\r\n');
}
