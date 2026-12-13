// Offline source amendment. Every anchor is asserted; prior packet bytes remain untouched.
import assert from 'node:assert/strict';
export function composeController(prior){
 let s=prior;
 const replace=(a,b)=>{assert.equal(s.split(a).length,2,'Source anchor changed: '+a.slice(0,90));s=s.replace(a,b);};
 // SQL may evaluate JSON expressions before relational filters over the mixed content store.
 replace("JSON_VALUE(def.body,'$.semantics.schema_digest')","JSON_VALUE(CASE WHEN ISJSON(def.body)=1 THEN def.body ELSE N'{}' END,'$.semantics.schema_digest')");
 replace("IF JSON_VALUE(@input,'$.disposition')<>N'terminated' OR ISNULL(JSON_VALUE(@selectionResult,'$.status'),N'')<>N'ANSWERED'", "IF ISNULL(JSON_VALUE(@input,'$.disposition'),N'')<>N'terminated' OR ISNULL(JSON_VALUE(@selectionResult,'$.status'),N'')<>N'ANSWERED'");
 replace("   DECLARE @originalObjective nvarchar(max)=(SELECT value FROM OPENJSON(@rootDoc) WHERE [key]=N'objective');",
 "   DECLARE @originalObjective nvarchar(max)=(SELECT value FROM OPENJSON(@rootDoc) WHERE [key]=N'objective');\n"+
 "   IF HASHBYTES('SHA2_256',CONVERT(varbinary(max),@originalObjective))<>HASHBYTES('SHA2_256',CONVERT(varbinary(max),analysis.objective_loop_state_get_v1(@pk+N'obj'))) THROW 51000,N'OBJECTIVE_CHANGED_REQUEST_REQUIRES_EXPLICIT_FORWARD_AMENDMENT',1;");
 replace("  DECLARE @loopPage int=ISNULL", "  IF @intentMax>(SELECT ISNULL(MAX(turn),0) FROM @rows) AND JSON_QUERY(@retainedIntent,'$.pending.control.objectiveState') IS NOT NULL\n   SET @priorControl=JSON_QUERY(@retainedIntent,'$.pending.control');\n  DECLARE @loopPage int=ISNULL");
 replace("  SET @nk=@pk+N'ctl'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=@ctl;",`  DECLARE @entryHandled bit,@entryRequest nvarchar(max),@obligationChoices nvarchar(max),@typedQuestions nvarchar(max);
  EXEC analysis.objective_contract_entry_v1 @phase=N'compose',@control=@ctl OUTPUT,@prior=@priorControl,@handled=@entryHandled OUTPUT;
  SET @loopState=JSON_QUERY(@ctl,'$.state');
  SET @criteria=JSON_QUERY(@ctl,'$.admissibleChoices');
  SET @choices=JSON_MODIFY(@choices,'$.criteria',JSON_QUERY(@criteria));
  IF @entryHandled=1
  BEGIN
   SET @choices=JSON_MODIFY(@choices,'$.instructions',N'Review the entry interpretation against the exact source. Choose only the declared entry transition. Do not select a business capability.');
   SET @typedQuestions=(SELECT JSON_QUERY(@choices) next FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  END
  ELSE
  BEGIN
   SELECT @obligationChoices=N'{'+STRING_AGG(CONVERT(nvarchar(max),N'"'+STRING_ESCAPE(JSON_VALUE(value,'$.id'),'json')+N'":"'+STRING_ESCAPE(JSON_VALUE(value,'$.outcome'),'json')+N'"'),N',')+N'}' FROM OPENJSON(@ctl,'$.objectiveState.contract.body.meaning.obligations');
   SET @evidenceCriteria=JSON_MODIFY(JSON_MODIFY(@evidenceCriteria,'$.ORIGINAL_REQUEST',NULL),'$.STRUCTURED_OBJECTIVE',N'Accepted objective, attachment references, grounded constraints and acceptance; no fresh interpretation.');
   SET @evidenceQuestion=JSON_MODIFY(@evidenceQuestion,'$.criteria',JSON_QUERY(@evidenceCriteria));
   SET @typedQuestions=(SELECT JSON_QUERY(@choices) next,JSON_QUERY(@evidenceQuestion) evidence,
    JSON_QUERY((SELECT N'choice' type,N'Which one retained obligation does the chosen action advance? Do not invent or rewrite obligations.' instructions,JSON_QUERY(@obligationChoices) criteria FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) obligation
    FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
  END;
  SET @stateHash='sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@loopState)),2));
  SET @ctl=JSON_MODIFY(@ctl,'$.stateDigest',@stateHash);
  SET @nk=@pk+N'ctl'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=@ctl;`);
 replace("JSON_QUERY((SELECT JSON_QUERY(@choices) next,JSON_QUERY(@evidenceQuestion) evidence FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) questions", "JSON_QUERY(@typedQuestions) questions");
 replace("  DECLARE @selection nvarchar(100)=",`  DECLARE @entrySelectionHandled bit,@entrySelectionRequest nvarchar(max);
  EXEC analysis.objective_contract_entry_v1 @phase=N'select',@control=@selectedControl OUTPUT,@input=@input,@request=@entrySelectionRequest OUTPUT,@handled=@entrySelectionHandled OUTPUT;
  IF @entrySelectionHandled=1
  BEGIN
   SET @nk=@pk+N'ctl'; EXEC analysis.objective_loop_state_put_v1 @key=@nk,@value=@selectedControl;
   SELECT @entrySelectionRequest value; RETURN;
  END;
  DECLARE @selection nvarchar(100)=`);
 replace("  IF JSON_VALUE(@selectionResult,'$.answers.evidence.choice')=N'ORIGINAL_REQUEST'\n   SET @selectedEvidence=(SELECT N'originalRequest' retainedRef,\n     LEFT(JSON_QUERY(@selectedControl,'$.state.originalRequest'),4000) excerpt,CONVERT(bit,1) projectionOnly FOR JSON PATH);",
 `  DECLARE @selectedObligation nvarchar(max)=(SELECT value FROM OPENJSON(@selectedControl,'$.objectiveState.contract.body.meaning.obligations') WHERE JSON_VALUE(value,'$.id')=JSON_VALUE(@selectionResult,'$.answers.obligation.choice') COLLATE Latin1_General_100_BIN2);
  IF @selectedObligation IS NULL SET @selectionReason=N'OBJECTIVE_OBLIGATION_NOT_ADMITTED';
  SET @selectedControl=JSON_MODIFY(@selectedControl,'$.selectedObligation',JSON_QUERY(@selectedObligation));
  IF JSON_VALUE(@selectionResult,'$.answers.evidence.choice')=N'STRUCTURED_OBJECTIVE'
   SET @selectedEvidence=JSON_QUERY(@selectedControl,'$.objectiveState.contract.body.sourceReferences');`);
 replace("   (SELECT value FROM OPENJSON(@selectedControl,'$.state') WHERE [key]=N'objective') objective,",`   JSON_VALUE(@selectedControl,'$.objectiveState.contract.revisionDigest') objectiveRevision,
   JSON_QUERY(@selectedControl,'$.objectiveState.contract.body.meaning.intendedOutcome') intendedOutcome,
   JSON_QUERY(@selectedObligation) selectedObligation,
   JSON_QUERY(@selectedControl,'$.objectiveState.contract.body.meaning.constraints') constraints,
   JSON_QUERY(@selectedControl,'$.objectiveState.contract.body.meaning.unknowns') unresolvedFacts,
   JSON_QUERY(@selectedControl,'$.objectiveState.contract.body.attachmentReferences') attachmentReferences,
   JSON_QUERY(@selectedControl,'$.objectiveState.contract.body.sourceReferences') sourceReferences,`);
 replace("  SET @selectedControl=JSON_MODIFY(@selectedControl,'$.selectorReceipt',JSON_QUERY(@selectionResult));",`  IF @selectionReason IS NULL AND (@selectedCandidate IS NOT NULL OR @selection=N'REVIEW_RESULT')
  BEGIN
   DECLARE @scopeBefore nvarchar(max)=JSON_QUERY(@selectedControl,'$.handoffs[0]'),@scopeAfter nvarchar(max);
   SET @scopeAfter=JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(@scopeBefore,'$.fixed.obligation',JSON_VALUE(@selectedObligation,'$.id')),'$.fixed.action',@selection),'$.remaining',JSON_QUERY(N'["arguments"]'));
   EXEC analysis.objective_handoff_assert_v1 @prior=@scopeBefore,@next=@scopeAfter;
   SET @selectedControl=JSON_MODIFY(@selectedControl,'append $.handoffs',JSON_QUERY(@scopeAfter));
  END;
  SET @selectedControl=JSON_MODIFY(@selectedControl,'$.selectorReceipt',JSON_QUERY(@selectionResult));`);
 s=s.replace('Use the original objective and retained facts.','Use only the accepted structured objective, selected obligation, unchanged constraints and retained facts.');
 s=s.replace("(N'objective-argument-variation',N'objective-reply-variation')","(N'objective-entry-variation',N'objective-argument-variation',N'objective-reply-variation')");
 replace("  DECLARE @controlDecision nvarchar(20)=N'CONTROL';",`  DECLARE @entryPlanHandled bit;
  EXEC analysis.objective_contract_entry_v1 @phase=N'plan',@control=@boundControl OUTPUT,@input=@variationCandidate,@handled=@entryPlanHandled OUTPUT;
  SET @boundAction=JSON_VALUE(@boundControl,'$.selectedAction');
  IF @entryPlanHandled=0
  BEGIN
   IF JSON_QUERY(@boundControl,'$.objectiveState.contract') IS NULL THROW 51000,N'OBJECTIVE_CONTRACT_REQUIRED_BEFORE_BUSINESS_ACTION',1;
   IF @boundCapability IS NOT NULL AND EXISTS(SELECT 1 FROM OPENJSON(ISNULL(@variationCandidate,N'{}')) WHERE [key] NOT IN(N'status',N'arguments',N'reason'))
    SET @boundControl=JSON_MODIFY(@boundControl,'$.recoveryReason',N'OBJECTIVE_VARIATION_EXPANDED_FIELDS');
   IF @boundAction=N'REVIEW_RESULT' AND EXISTS(SELECT 1 FROM OPENJSON(ISNULL(@variationCandidate,N'{}')) WHERE [key]<>N'reply')
    SET @boundControl=JSON_MODIFY(@boundControl,'$.recoveryReason',N'OBJECTIVE_REPLY_EXPANDED_FIELDS');
  END;
  DECLARE @controlDecision nvarchar(20)=N'CONTROL';`);
 replace("  IF @boundAction=N'RETAIN_CONTINUATION'",`  IF @entryPlanHandled=0 AND @dblock IS NULL AND @dec IN(N'CALL',N'ANSWER')
  BEGIN
   DECLARE @dispatchScope nvarchar(max)=JSON_QUERY(@boundControl,'$.handoffs[1]'),@resolvedScope nvarchar(max);
   IF @dispatchScope IS NULL THROW 51000,N'OBJECTIVE_SELECTION_HANDOFF_REQUIRED',1;
   DECLARE @argumentsIdentity nvarchar(max)=CASE WHEN @dec=N'CALL' THEN analysis.objective_loop_canonical_json_v1(@djson,0) ELSE @dreply END;
   IF @argumentsIdentity IS NULL THROW 51000,N'OBJECTIVE_ARGUMENT_IDENTITY_INVALID',1;
   SET @resolvedScope=JSON_MODIFY(JSON_MODIFY(@dispatchScope,'$.fixed.arguments',N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@argumentsIdentity)),2))),'$.remaining',JSON_QUERY(N'[]'));
   EXEC analysis.objective_handoff_assert_v1 @prior=@dispatchScope,@next=@resolvedScope;
   SET @boundControl=JSON_MODIFY(@boundControl,'append $.handoffs',JSON_QUERY(@resolvedScope));
  END;
  IF @boundAction=N'RETAIN_CONTINUATION'`);
 return s;
}
