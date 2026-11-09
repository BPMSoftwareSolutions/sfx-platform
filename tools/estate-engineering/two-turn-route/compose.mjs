// A forward patch of the exact retained controller. No runtime implementation in platform.
import assert from 'node:assert/strict';
export function composeController(prior) {
 let s=prior.replace(/\r\n/g,'\n');
 const replace=(a,b)=>{assert.equal(s.split(a).length,2,'Expected one source anchor: '+a.slice(0,100));s=s.replace(a,b);};
 replace("CASE WHEN EXISTS(SELECT 1 FROM OPENJSON(ISNULL(@rank,N'[]')) r WHERE r.value=JSON_VALUE(e.value,'$.capabilityId') COLLATE Latin1_General_100_BIN2) THEN 0 ELSE 1 END,",
  "COALESCE((SELECT MIN(TRY_CONVERT(int,r.[key])) FROM OPENJSON(ISNULL(@rank,N'[]')) r WHERE r.value=JSON_VALUE(e.value,'$.capabilityId') COLLATE Latin1_General_100_BIN2),2147483647),");
 replace('LEFT(CONVERT(nvarchar(max),r.v),12000) excerpt,',`LEFT(COALESCE(JSON_QUERY(CONVERT(nvarchar(max),r.v),'$.result'),JSON_VALUE(CONVERT(nvarchar(max),r.v),'$.detail'),N''),1200) excerpt,`);
 replace("CONVERT(bit,IIF(LEN(CONVERT(nvarchar(max),r.v))>12000,1,0)) excerptTruncated",`CONVERT(bit,IIF(LEN(COALESCE(JSON_QUERY(CONVERT(nvarchar(max),r.v),'$.result'),JSON_VALUE(CONVERT(nvarchar(max),r.v),'$.detail'),N''))>1200,1,0)) excerptTruncated`);
 replace("JSON_VALUE(value,'$.candidate.intent')),'json')", "LEFT(JSON_VALUE(value,'$.candidate.intent'),160)),'json')");
 replace("  EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@priorControl,@handled=@entryHandled OUTPUT;",`  DECLARE @directHandled bit;
  EXEC analysis.objective_tool_selection_v1 @phase=N'compose',@estate_model_pk=@estate_model_pk,@control=@ctl OUTPUT,@prior=@priorControl,@entries=@entries,@handled=@directHandled OUTPUT;
  IF @directHandled=0
   EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@priorControl,@handled=@entryHandled OUTPUT;
  ELSE SET @entryHandled=0;`);
 replace('  IF @entryHandled=1\n',`  IF JSON_QUERY(@ctl,'$.toolQuestions') IS NOT NULL
   SET @typedQuestions=JSON_QUERY(@ctl,'$.toolQuestions');
  ELSE IF @entryHandled=1
`);
 replace("  SET @stateHash='sha256:'+LOWER",`  -- Semantic content is unchanged; repeated provenance quotations stay in retained references.
  IF JSON_QUERY(@ctl,'$.toolQuestions') IS NULL AND JSON_VALUE(@ctl,'$.objectiveState.stage')=N'ACTIVE'
  BEGIN
   DECLARE @meaning nvarchar(max)=JSON_QUERY(@ctl,'$.objectiveState.contract.body.meaning'),@meaningProjection nvarchar(max);
   SET @meaningProjection=(SELECT JSON_VALUE(@ctl,'$.objectiveState.contract.revisionDigest') revisionDigest,
    JSON_VALUE(@meaning,'$.intendedOutcome.statement') intendedOutcome,
    JSON_QUERY((SELECT JSON_VALUE(o.value,'$.id') id,JSON_VALUE(o.value,'$.outcome') outcome,
     JSON_QUERY((SELECT JSON_VALUE(a.value,'$.id') id,JSON_VALUE(a.value,'$.predicate') predicate FROM OPENJSON(o.value,'$.acceptance') a FOR JSON PATH)) acceptance
     FROM OPENJSON(@meaning,'$.obligations') o FOR JSON PATH)) obligations,
    JSON_QUERY((SELECT JSON_VALUE(value,'$.id') id,JSON_VALUE(value,'$.statement') statement FROM OPENJSON(@meaning,'$.constraints') FOR JSON PATH)) constraints,
    JSON_QUERY(@meaning,'$.unknowns') unknowns FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
   SET @loopState=JSON_MODIFY(@loopState,'$.structuredObjective',JSON_QUERY(@meaningProjection));
   SET @ctl=JSON_MODIFY(@ctl,'$.state',JSON_QUERY(@loopState));
  END;
  DECLARE @selectorCharacters int=LEN(@loopState)+LEN(@typedQuestions);
  IF @selectorCharacters>24000
  BEGIN
   SET @loopState=JSON_MODIFY(@loopState,'$.retainedEvidence',JSON_QUERY((SELECT JSON_VALUE(value,'$.retainedRef') retainedRef,
    JSON_VALUE(value,'$.capability') capability,JSON_VALUE(value,'$.recoveryReason') recoveryReason,
    N'Projection omitted to fit selector budget; read retained reference before binding missing arguments.' excerpt
    FROM OPENJSON(@loopState,'$.retainedEvidence') FOR JSON PATH)));
   SET @ctl=JSON_MODIFY(@ctl,'$.state',JSON_QUERY(@loopState));
   SET @selectorCharacters=LEN(@loopState)+LEN(@typedQuestions);
  END;
  SET @ctl=JSON_MODIFY(@ctl,'$.selectorCharacters',@selectorCharacters);
  SET @ctl=JSON_MODIFY(@ctl,'$.selectorBudgetExceeded',CONVERT(bit,IIF(@selectorCharacters>24000,1,0)));
  SET @stateHash='sha256:'+LOWER`);
 replace("  IF JSON_QUERY(@ctl,'$.entryTransition') IS NOT NULL\n", "  IF JSON_QUERY(@ctl,'$.entryTransition') IS NOT NULL OR JSON_VALUE(@ctl,'$.selectorBudgetExceeded')=N'true'\n");
 replace("  IF JSON_VALUE(@entryFrameControl,'$.entrySelectionPending')=N'true'", "  IF JSON_VALUE(@entryFrameControl,'$.entrySelectionPending')=N'true' OR JSON_VALUE(@entryFrameControl,'$.selectorBudgetExceeded')=N'true'");
 replace('  DECLARE @entrySelectionHandled bit,@entrySelectionRequest nvarchar(max);',`  DECLARE @entrySelectionHandled bit,@entrySelectionRequest nvarchar(max),@directSelected bit=0;
  IF JSON_VALUE(@selectedControl,'$.selectorBudgetExceeded')=N'true'
  BEGIN
   SET @selectedControl=JSON_MODIFY(@selectedControl,'$.selectedAction',N'RETAIN_CONTINUATION');
   SET @selectedControl=JSON_MODIFY(@selectedControl,'$.recoveryReason',N'SELECTOR_PROJECTION_BUDGET_EXCEEDED');
   SET @directSelected=1;
  END
  ELSE IF JSON_QUERY(@selectedControl,'$.toolSelection') IS NOT NULL
  BEGIN
   DECLARE @directPrior nvarchar(max)=JSON_QUERY(@selectedControl,'$.toolSelection.priorControl');
   EXEC analysis.objective_tool_selection_v1 @phase=N'select',@estate_model_pk=@estate_model_pk,@control=@selectedControl OUTPUT,@input=@input,@handled=@directSelected OUTPUT;
   IF @directSelected=0 AND JSON_VALUE(@selectedControl,'$.toolSelection.mode') IS NULL
   BEGIN
    EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@selectedControl OUTPUT,@prior=@directPrior,@handled=@entrySelectionHandled OUTPUT;
    -- The existing deterministic entry transition admits interpretation; retain the actual selector receipt.
   END;
  END;
  IF @directSelected=1
  BEGIN
   SET @nk=@pk+N'ctl'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=@selectedControl;
   SELECT (SELECT N'objective-control-transition' requestId,N'estate/rendered-reply' modelProvider,
    JSON_QUERY(@selectionContext) context FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) value; RETURN;
  END;`);
 replace("   SET @selectionReason=N'SELECTOR_UNAVAILABLE';", "   SET @selectionReason=COALESCE(JSON_VALUE(@selectionResult,'$.status'),N'SELECTOR_UNAVAILABLE');");
 replace("  IF @selectedObligation IS NULL SET @selectionReason=N'OBJECTIVE_OBLIGATION_NOT_ADMITTED';", `  IF JSON_VALUE(@selectedControl,'$.toolSelection.mode') IN(N'BOUND',N'REVIEW')
   SET @selectedObligation=JSON_QUERY(@selectedControl,'$.objectiveState.contract.body.meaning.obligations[0]');
  IF JSON_VALUE(@selectedControl,'$.toolSelection.mode')=N'REVIEW'
   SET @selectedEvidence=(SELECT JSON_QUERY(@selectedControl,'$.toolSelection.result') result,
    JSON_VALUE(@selectedControl,'$.toolSelection.resultDigest') retainedResultDigest,
    JSON_VALUE(@selectedControl,'$.toolSelection.resultTurn') resultTurn FOR JSON PATH);
  IF @selectionReason IS NULL AND @selectedObligation IS NULL SET @selectionReason=N'OBJECTIVE_OBLIGATION_NOT_ADMITTED';`);
 replace("  SET @selectedControl=JSON_MODIFY(@selectedControl,'$.selectorReceipt',JSON_QUERY(@selectionResult));",`  IF @selectionReason IS NOT NULL
   SELECT @selection=N'RETAIN_CONTINUATION',@selectedCandidate=NULL;
  SET @selectedControl=JSON_MODIFY(@selectedControl,'$.selectorReceipt',JSON_QUERY(@selectionResult));`);
 replace("   SET @pubHash=JSON_VALUE(@pubRow,'$.result.contentDigest');",`   IF JSON_QUERY(@boundControl,'$.toolVerification') IS NOT NULL
   BEGIN
    IF ISNULL(JSON_VALUE(@boundControl,'$.toolVerification.resultReceiptDigest'),N'')<>ISNULL(@pubTurnHash,N'')
     THROW 51000,N'TOOL_RESULT_RESULT_CHANGED_BEFORE_ANSWER',1;
    SET @dpend=JSON_MODIFY(@dpend,'$.toolVerification',JSON_QUERY(@boundControl,'$.toolVerification'));
   END;
   SET @pubHash=JSON_VALUE(@pubRow,'$.result.contentDigest');`);
 replace("  IF JSON_VALUE(@opend,'$.action')=N'CALL' AND JSON_VALUE(@opend,'$.blocked') IS NULL",`  IF JSON_VALUE(@opend,'$.action')=N'ANSWER' AND JSON_QUERY(@opend,'$.toolVerification') IS NOT NULL
  BEGIN
   IF @otarget<>N'read-dsl-authoring-fingerprint' OR JSON_VALUE(@input,'$.disposition')<>N'terminated'
    THROW 51000,N'TOOL_RESULT_ANSWER_TRANSPORT_FAILED',1;
   DECLARE @routeVerification nvarchar(max)=JSON_QUERY(@opend,'$.toolVerification');
   IF JSON_VALUE(@routeVerification,'$.conversationId')<>@conv COLLATE Latin1_General_100_BIN2
    OR JSON_VALUE(@routeVerification,'$.objectiveHash')<>N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),analysis.objective_loop_state_get_v1(@pk+N'obj'))),2))
    THROW 51000,N'TOOL_RESULT_VERIFICATION_IDENTITY_MISMATCH',1;
   SET @nk=@pk+N'verification'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=@routeVerification;
   SET @nk=@pk+N'disp'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=N'ANSWERED';
   SET @opend=JSON_MODIFY(@opend,'$.verification',JSON_QUERY(@routeVerification));
  END;
  IF JSON_VALUE(@opend,'$.action')=N'CALL' AND JSON_VALUE(@opend,'$.blocked') IS NULL`);
 return s.replace(/\n/g,'\r\n');
}
