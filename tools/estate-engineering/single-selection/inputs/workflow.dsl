capability request-capability-from-objective-v3
intent: Pursue the unchanged objective: one System One selection per needed action, bounded generative arguments, direct capability invocation and outcome-driven completion. Retain actual results and resume completed work.
outcome: objective-pursuit.v1 with the actual capability result, retained request and turns, and an answer or continuation. No repeated initial ranking, pre-dispatch artifact call or post-outcome confidence vote.
inquiry: Fly the current flight plan of my agent.
inquiry: What happened with my last flight, and what should I do next?
inquiry: Look this up for me and tell me what you found.
input contract objective-pursuit-request.v1 {"type":"object","additionalProperties":true,"properties":{"objective":{"type":"string","minLength":1},"principalId":{"type":"string","minLength":1},"conversationId":{"type":"string","minLength":1,"maxLength":64},"contractId":{"type":"string"},"payload":{"type":"object"}}}
output contract objective-pursuit.v1 {"type":"object","additionalProperties":true}
scenario request-capability-from-objective-v3 root input=objective-pursuit-request.v1 output=objective-pursuit-request.v1
given: a person's objective, before any model turn
when: the estate orders existing candidates deterministically and carries the original request into the turn loop
then: the unchanged objective and supplied context reach the single System One selector; preparation makes no inference call
variants: LOOP:success
operation request-capability-from-objective-v3.prepare-catalogue kind invoke-port port request-capability-from-objective-v3-prepare-catalogue
platform bind request-capability-from-objective-v3-prepare-catalogue
platform: sda-embodiment-plan-port.v1
config: {"statement":"-- Deterministic catalogue preparation; the turn selector is the only inference entry.\nSET NOCOUNT ON;\nDECLARE @obj nvarchar(max)=COALESCE((SELECT [value] FROM OPENJSON(@input) WHERE [key]=N'objective' AND [type]=1),\n (SELECT [value] FROM OPENJSON(@input,N'$.payload') WHERE [key]=N'objective' AND [type]=1),N'');\nDECLARE @e bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);\nDECLARE @words TABLE(w nvarchar(100) COLLATE DATABASE_DEFAULT PRIMARY KEY);\nINSERT @words(w)\nSELECT DISTINCT x.w FROM (SELECT LOWER(TRIM(N'?.,!:;()' FROM s.value)) AS w FROM STRING_SPLIT(REPLACE(REPLACE(@obj,NCHAR(10),N' '),NCHAR(13),N' '),N' ') s) y\nCROSS APPLY (VALUES(y.w),(CASE WHEN LEN(y.w)>4 AND RIGHT(y.w,1)=N's' THEN LEFT(y.w,LEN(y.w)-1) END)) x(w)\nWHERE x.w IS NOT NULL AND LEN(x.w)>=3 AND DATALENGTH(x.w)<=200 AND x.w NOT LIKE N'%''%' AND x.w NOT IN (N'what',N'the',N'and',N'for',N'with',N'from',N'this',N'that',N'about',\n N'how',N'can',N'you',N'show',N'give',N'get',N'tell',N'today',N'please',N'are',N'was',N'does',N'did',N'its',N'our',N'all',N'any',N'list',N'now',N'current');\nDECLARE @catalog TABLE(id nvarchar(400) COLLATE DATABASE_DEFAULT,intent nvarchar(max) COLLATE DATABASE_DEFAULT,haystack nvarchar(max) COLLATE DATABASE_DEFAULT);\nINSERT @catalog(id,intent,haystack)\nSELECT CONVERT(nvarchar(400),c.capability_id) COLLATE DATABASE_DEFAULT,COALESCE(a.intent,a.promise,a.name) COLLATE DATABASE_DEFAULT,\n LOWER(CONCAT(CONVERT(nvarchar(400),c.capability_id) COLLATE DATABASE_DEFAULT,N' ',COALESCE(a.intent,a.promise,a.name) COLLATE DATABASE_DEFAULT,N' ',CONVERT(nvarchar(max),c.relevant_inquery_1) COLLATE DATABASE_DEFAULT,N' ',CONVERT(nvarchar(max),c.relevant_inquery_2) COLLATE DATABASE_DEFAULT,N' ',CONVERT(nvarchar(max),c.relevant_inquery_3) COLLATE DATABASE_DEFAULT))\nFROM model.estate_capability ec JOIN model.capability c ON c.capability_pk=ec.capability_pk\nJOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk\nJOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=ec.semantic_object_definition_pk\nJOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk\nOUTER APPLY OPENJSON(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N'$.semantics.authority')\n WITH (intent nvarchar(max) N'$.userStory.intent',promise nvarchar(max) N'$.experience.promise',name nvarchar(max) N'$.name') a\nWHERE ec.estate_model_pk=@e AND n.namespace_id=N'sidefx:capabilities' AND c.is_mcp_tooling=1\n AND c.capability_id NOT LIKE N'request-capability-from-objective%' AND c.capability_id NOT LIKE N'objective-specialist-lane%'\n AND c.capability_id NOT IN (N'pursue-objective',N'objective-agent-loop',N'fulfill-flight-objective');\n\nDECLARE @rank nvarchar(max)=(SELECT N'['+STRING_AGG(CONVERT(nvarchar(max),N'\"'+STRING_ESCAPE(t.id,'json')+N'\"'),N',') WITHIN GROUP(ORDER BY t.hits DESC,t.id)+N']'\n FROM (SELECT TOP(40) k.id,m.hits FROM @catalog k\n CROSS APPLY(SELECT COUNT(*) hits FROM @words w WHERE k.haystack LIKE N'%'+w.w+N'%') m\n WHERE m.hits>0 ORDER BY m.hits DESC,k.id) t);\nDECLARE @out nvarchar(max)=@input;\nIF JSON_QUERY(@out,'$.visibleCapabilities') IS NULL AND JSON_QUERY(@out,'$.payload.visibleCapabilities') IS NULL\n AND JSON_QUERY(@out,'$.rankedCapabilities') IS NULL AND @rank IS NOT NULL\n SET @out=JSON_MODIFY(@out,'$.rankedCapabilities',JSON_QUERY(@rank));\nSET @out=JSON_MODIFY(JSON_MODIFY(@out,'$.route',N'LOOP'),'$.status',N'LOOP');\nSELECT @out value;\n","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
scenario request-capability-from-objective-v3-turn input=objective-pursuit-request.v1 output=objective-pursuit-request.v1
given: a person's objective, or the carrier of the previous turn
when: System One selects the capability once, bounded argument variation supplies its input, and the selected capability executes directly
then: the actual outcome determines success; retain the result and original request, or continue unfinished work without repeating completed effects
variants: CONTINUE:success, STOP:success
operation request-capability-from-objective-v3.compose kind invoke-port port request-capability-from-objective-v3-compose-port
operation request-capability-from-objective-v3.select kind invoke-port port request-capability-from-objective-v3-dispatch-port
operation request-capability-from-objective-v3.prepare-variation kind invoke-port port request-capability-from-objective-v3-prepare-variation-port
operation request-capability-from-objective-v3.compose-model kind invoke-port port request-capability-from-objective-v3-compose-model-port
operation request-capability-from-objective-v3.model kind invoke-port port request-capability-from-objective-v3-model-port
operation request-capability-from-objective-v3.decide kind invoke-port port request-capability-from-objective-v3-decide-port
operation request-capability-from-objective-v3.act kind invoke-port port request-capability-from-objective-v3-dispatch-port
operation request-capability-from-objective-v3.observe kind invoke-port port request-capability-from-objective-v3-observe-port
operation request-capability-from-objective-v3.retain kind invoke-port port request-capability-from-objective-v3-dispatch-port
operation request-capability-from-objective-v3.route kind invoke-port port request-capability-from-objective-v3-route-port
platform bind request-capability-from-objective-v3-compose-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N'turn-compose';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
platform bind request-capability-from-objective-v3-compose-model-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N'turn-variation';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
platform bind request-capability-from-objective-v3-model-port
platform: generic-capability-invocation.v1
config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}
platform bind request-capability-from-objective-v3-decide-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"DECLARE @i nvarchar(max)=COALESCE(JSON_QUERY(@input,N'$.result'),@input); EXEC analysis.objective_agent_step_typed_v1 @input=@i,@estate_model_pk=@estate_model_pk,@step=N'turn-plan';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
platform bind request-capability-from-objective-v3-dispatch-port
platform: generic-capability-invocation.v1
config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}
platform bind request-capability-from-objective-v3-observe-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N'turn-observe';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
platform bind request-capability-from-objective-v3-route-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N'turn-route';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
platform bind request-capability-from-objective-v3-prepare-variation-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N'turn-select';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
scenario request-capability-from-objective-v3-finish terminal input=objective-pursuit-request.v1 output=objective-pursuit.v1
given: the last turn of the conversation
when: what the model learned is remembered for the person and the conversation is retained
then: the reply to the person with the last call and every turn
operation request-capability-from-objective-v3.remember-prepare kind invoke-port port request-capability-from-objective-v3-remember-port
operation request-capability-from-objective-v3.remember kind invoke-port port request-capability-from-objective-v3-finish-dispatch-port
operation request-capability-from-objective-v3.record-prepare kind invoke-port port request-capability-from-objective-v3-record-port
operation request-capability-from-objective-v3.record kind invoke-port port request-capability-from-objective-v3-finish-dispatch-port
operation request-capability-from-objective-v3.return kind invoke-port port request-capability-from-objective-v3-return-port
platform bind request-capability-from-objective-v3-remember-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N'finish-remember';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
platform bind request-capability-from-objective-v3-finish-dispatch-port
platform: generic-capability-invocation.v1
config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}
platform bind request-capability-from-objective-v3-record-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N'finish-record';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
platform bind request-capability-from-objective-v3-return-port
platform: sda-embodiment-plan-port.v1
config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N'finish-return';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}
scenario request-capability-from-objective-v3-routed terminal input=objective-pursuit-request.v1 output=objective-pursuit.v1
given: the carrier of an objective System One routed to fly-flight-plan
when: the current flight plan of the named agent is flown with no model turn
then: the reply to the person with the flight result
operation request-capability-from-objective-v3.routed-fly kind invoke-port port request-capability-from-objective-v3-routed-fly
operation request-capability-from-objective-v3.routed-vault kind invoke-port port request-capability-from-objective-v3-routed-vault
operation request-capability-from-objective-v3.routed-credential kind invoke-port port request-capability-from-objective-v3-routed-credential
operation request-capability-from-objective-v3.routed-open kind invoke-port port request-capability-from-objective-v3-routed-open
operation request-capability-from-objective-v3.routed-reply kind invoke-port port request-capability-from-objective-v3-routed-reply
platform bind request-capability-from-objective-v3-routed-fly
platform: generic-capability-invocation.v1
config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}
platform bind request-capability-from-objective-v3-routed-vault
platform: sfx-vault-host-read-port.v1
config: {"providerId":"sfx-vault-file-host","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-file"}}
platform bind request-capability-from-objective-v3-routed-credential
platform: sfx-estate-credential-port.v1
config: {"providerId":"sfx-estate-database-credential","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"}}
platform bind request-capability-from-objective-v3-routed-open
platform: sfx-vault-reference-carry-port.v1
config: {"providerId":"sfx-vault-secret-service-reference-carry","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-secret-service"}}
platform bind request-capability-from-objective-v3-routed-reply
platform: sfx-estate-run-statement-port.v1
config: {"providerId":"sfx-estate-database-run-statement","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"},"statement":"-- 04-reply-routed-flight: OV3's reply when System One routed the objective straight to fly-flight-plan, with no model\n-- turn (omc-typesafe-intent-routing). It reads the flight-execution.v1 result under result and answers in the\n-- objective-pursuit.v1 fields callers read: reply and summary (the agent, the flight status, steps passed of planned, the\n-- recording), capabilityId fly-flight-plan, childStatus, childDisposition, invocationResult, lastCall, principalId,\n-- calls 1, turnCount 0 and routedBy system-one. Read-only; the statement of the routed-reply step of\n-- request-capability-from-objective-v3, run by sfx-estate-database run-statement.\nSET NOCOUNT ON;\nDECLARE @r nvarchar(max)=ISNULL(JSON_QUERY(@input,N'$.result'),N'{}');\nDECLARE @st nvarchar(40)=JSON_VALUE(@r,N'$.status'),@agent nvarchar(255)=JSON_VALUE(@r,N'$.agentId'),@principal nvarchar(100)=JSON_VALUE(@r,N'$.principalId');\nDECLARE @planned int=(SELECT COUNT(*) FROM OPENJSON(@r,N'$.planSteps')),@ran int=(SELECT COUNT(*) FROM OPENJSON(@r,N'$.steps')),\n @passed int=(SELECT COUNT(*) FROM OPENJSON(@r,N'$.steps') s WHERE JSON_VALUE(s.[value],N'$.status')=N'PASSED');\nDECLARE @firstBad nvarchar(400)=(SELECT TOP (1) JSON_VALUE(s.[value],N'$.stepId')+N' '+ISNULL(JSON_VALUE(s.[value],N'$.status'),N'') FROM OPENJSON(@r,N'$.steps') s\n WHERE ISNULL(JSON_VALUE(s.[value],N'$.status'),N'')<>N'PASSED' ORDER BY CONVERT(int,s.[key]));\nDECLARE @reply nvarchar(2000)=CONCAT(N'Flew the current flight plan of agent ',ISNULL(@agent,N'(unknown)'),N': ',ISNULL(@st,N'no flight result'),\n CASE WHEN @planned>0 OR @ran>0 THEN CONCAT(N', ',@passed,N' of ',CASE WHEN @planned>0 THEN @planned ELSE @ran END,N' steps passed') ELSE N'' END,\n CASE WHEN @firstBad IS NOT NULL THEN N'; first not passed: '+@firstBad ELSE N'' END,\n CASE WHEN JSON_VALUE(@r,N'$.flightRecordingId') IS NOT NULL THEN N' (recording '+JSON_VALUE(@r,N'$.flightRecordingId')+N')' ELSE N'' END,N'.');\nSELECT (SELECT N'objective-pursuit.v1' AS contractId,N'RETURNED' AS status,N'RETURNED' AS disposition,@reply AS reply,@reply AS summary,N'fly-flight-plan' AS capabilityId,\n  @st AS childStatus,CASE WHEN @st=N'COMPLETE' THEN N'completed' WHEN @st IS NULL THEN N'failed' ELSE LOWER(@st) END AS childDisposition,\n  JSON_QUERY(@r) AS invocationResult,JSON_QUERY((SELECT N'fly-flight-plan' AS capabilityId,@principal AS principalId,@agent AS agentId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS lastCall,\n  @principal AS principalId,1 AS calls,0 AS turnCount,N'system-one' AS routedBy\n FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) AS value;\n","resultColumn":"value","commandTimeout":30}
route request-capability-from-objective-v3-turn STOP to request-capability-from-objective-v3-finish
route request-capability-from-objective-v3 LOOP to request-capability-from-objective-v3-turn
recur request-capability-from-objective-v3-turn while CONTINUE until STOP max 2147483647
