/* 02 — Scenario/contracts source and DSL twin
Estate database [sidefx]. Execute this file separately; do not wrap the packet
in an outer transaction. Previously committed altitudes remain intact on failure.
Candidate ov3-typed-loop-20261108.1. No consumer, API host, kernel or identity schema changes.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'LOOP_REPAIR_REQUIRES_SIDEFX_ESTATE_DATABASE',1;
IF @@TRANCOUNT<>0 THROW 51000,N'LOOP_ALTITUDE_REQUIRES_OWN_TRANSACTION',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'LOOP_REPAIR_CURRENT_ESTATE_REQUIRED',1;
DECLARE @cap nvarchar(400)=N'request-capability-from-objective-v3',@candidate nvarchar(200)=N'ov3-typed-loop-20261108.1';
DECLARE @candidateNs nvarchar(400)=N'sidefx:objective-control-candidates';
DECLARE @featureHex varchar(64)='06f70f69e39795d9e8ade49bc1811cc6d962f8f4d0ab429f9cd01c264437f1c6',@dslHex varchar(64)='6e6bbae1b204e51924dd097f13381ac37215d6bf59f63f4e636a11758475b6fb';
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @lock int;
 EXEC @lock=sys.sp_getapplock @Resource=N'sidefx:model-write',@LockMode=N'Exclusive',@LockOwner=N'Transaction',@LockTimeout=15000;
 IF @lock<0 THROW 51000,N'LOOP_ALTITUDE_WRITER_BUSY_RETRY_THIS_FILE',1;

DECLARE @featureCandidate nvarchar(max),@featureCandidateRef nvarchar(71);
SELECT @featureCandidateRef=JSON_VALUE(definition_json,'$.semantics.payloadDigest') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@candidate+N'.feature' COLLATE Latin1_General_100_BIN2;
SELECT @featureCandidate=CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM source.content_object WHERE content_digest=TRY_CONVERT(binary(32),SUBSTRING(@featureCandidateRef,8,64),2) AND HASHBYTES('SHA2_256',content_bytes)=content_digest;
IF @featureCandidate IS NULL THROW 51000,N'LOOP_ALTITUDE_FEATURE_NOT_RETAINED_RUN_ITS_SCRIPT',1;

IF ISNULL(JSON_VALUE(@featureCandidate,'$.featureDigest'),N'')<>N'sha256:'+@featureHex THROW 51000,N'LOOP_ALTITUDE_FEATURE_REVISION_DIFFERS',1;
DECLARE @dsl nvarchar(max)=CONVERT(nvarchar(max),N'')
 +N'capability request-capability-from-objective-v3'
 +NCHAR(10)
 +N'intent: Pursue the original objective through deterministic estate control: System One selects a revision-bound admissible action and retained evidence; generative inference supplies only bounded argument or reply variation. Retain dispatch intent before effects, observe and retain each result, recover completed work on resume, and close only with independent fulfillment evidence.'
 +NCHAR(10)
 +N'outcome: objective-pursuit.v1 with retained turns, actual result, verified fulfillment or an explicit retained continuation for unfinished work. No model-supplied tool identity or completion hint grants control authority.'
 +NCHAR(10)
 +N'inquiry: Fly the current flight plan of my agent.'
 +NCHAR(10)
 +N'inquiry: What happened with my last flight, and what should I do next?'
 +NCHAR(10)
 +N'inquiry: Look this up for me and tell me what you found.'
 +NCHAR(10)
 +N'input contract objective-pursuit-request.v1 {"type":"object","additionalProperties":true,"properties":{"objective":{"type":"string","minLength":1},"principalId":{"type":"string","minLength":1},"conversationId":{"type":"string","minLength":1,"maxLength":64},"contractId":{"type":"string"},"payload":{"type":"object"}}}'
 +NCHAR(10)
 +N'output contract objective-pursuit.v1 {"type":"object","additionalProperties":true}'
 +NCHAR(10)
 +N'cli display outcome as json'
 +NCHAR(10)
 +N'scenario request-capability-from-objective-v3 root input=objective-pursuit-request.v1 output=objective-pursuit-request.v1'
 +NCHAR(10)
 +N'given: a person''s objective, before any model turn'
 +NCHAR(10)
 +N'when: TypeSafe System One (ask-system-one) judges whether the objective only asks to fly the current flight plan of one named agent, with the objective carried through as context'
 +NCHAR(10)
 +N'then: the carrier with route ROUTED and the fly-flight-plan call when the judgment is confident and the objective names an agent, else route LOOP with the original objective for the model turns'
 +NCHAR(10)
 +N'variants: ROUTED:success, LOOP:success'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-vault kind invoke-port port request-capability-from-objective-v3-intent-vault'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-credential kind invoke-port port request-capability-from-objective-v3-intent-credential'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-open kind invoke-port port request-capability-from-objective-v3-intent-open'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-compose kind invoke-port port request-capability-from-objective-v3-intent-compose'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-ask kind invoke-port port request-capability-from-objective-v3-intent-ask'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-decide-vault kind invoke-port port request-capability-from-objective-v3-intent-decide-vault'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-decide-credential kind invoke-port port request-capability-from-objective-v3-intent-decide-credential'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-decide-open kind invoke-port port request-capability-from-objective-v3-intent-decide-open'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.intent-decide kind invoke-port port request-capability-from-objective-v3-intent-decide'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-vault'
 +NCHAR(10)
 +N'platform: sfx-vault-host-read-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-vault-file-host","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-file"}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-credential'
 +NCHAR(10)
 +N'platform: sfx-estate-credential-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-estate-database-credential","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-open'
 +NCHAR(10)
 +N'platform: sfx-vault-reference-carry-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-vault-secret-service-reference-carry","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-secret-service"}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-compose'
 +NCHAR(10)
 +N'platform: sfx-estate-run-statement-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-estate-database-run-statement","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"},"statement":"-- 02-compose-intent-request: the ask-system-one request that routes one OV3 objective before any model turn\n-- (omc-typesafe-intent-routing) and ranks its tools (omc-typesafe-tool-shortlist). The state is the objective (objective,\n-- or payload.objective); three questions: route, a choice between fly-flight-plan (fly, resume or re-fly the current\n-- flight plan of one named agent, nothing else asked) and agent-loop (anything else); is_flight, a noul on the same\n-- reading; and tools, a choice over the agent''s tools that share a word with the objective (the MCP capabilities of\n-- sidefx:capabilities that are not objective orchestrators, the catalog turn-compose reads; matched on identity, intent\n-- and example inquiries, at most 40, each described by its intent), so the decision step can hand the turn loop the\n-- best-ranked few instead of the whole catalog. Ranking every tool cost 8 s and 14K tokens on 2026-11-02; with no word\n-- in common the question is not asked and the turn keeps the whole catalog. The whole OV3 input rides along as the caller context, so the\n-- decision step gets it back with the answers. The result is the dispatch envelope of generic-capability-invocation.v1\n-- (executionTarget ask-system-one). Read-only; the statement of the intent-compose step of\n-- request-capability-from-objective-v3, run by sfx-estate-database run-statement.\nSET NOCOUNT ON;\nDECLARE @obj nvarchar(max)=COALESCE((SELECT [value] FROM OPENJSON(@input) WHERE [key]=N''objective'' AND [type]=1),\n (SELECT [value] FROM OPENJSON(@input,N''$.payload'') WHERE [key]=N''objective'' AND [type]=1),N'''');\nDECLARE @e bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);\nDECLARE @words TABLE(w nvarchar(100) COLLATE DATABASE_DEFAULT PRIMARY KEY);\nINSERT @words(w)\nSELECT DISTINCT x.w FROM (SELECT LOWER(TRIM(N''?.,!:;()'' FROM s.value)) AS w FROM STRING_SPLIT(REPLACE(REPLACE(@obj,NCHAR(10),N'' ''),NCHAR(13),N'' ''),N'' '') s) y\nCROSS APPLY (VALUES(y.w),(CASE WHEN LEN(y.w)>4 AND RIGHT(y.w,1)=N''s'' THEN LEFT(y.w,LEN(y.w)-1) END)) x(w)\nWHERE x.w IS NOT NULL AND LEN(x.w)>=3 AND DATALENGTH(x.w)<=200 AND x.w NOT LIKE N''%''''%'' AND x.w NOT IN (N''what'',N''the'',N''and'',N''for'',N''with'',N''from'',N''this'',N''that'',N''about'',\n N''how'',N''can'',N''you'',N''show'',N''give'',N''get'',N''tell'',N''today'',N''please'',N''are'',N''was'',N''does'',N''did'',N''its'',N''our'',N''all'',N''any'',N''list'',N''now'',N''current'');\nDECLARE @catalog TABLE(id nvarchar(400) COLLATE DATABASE_DEFAULT,intent nvarchar(max) COLLATE DATABASE_DEFAULT,haystack nvarchar(max) COLLATE DATABASE_DEFAULT);\nINSERT @catalog(id,intent,haystack)\nSELECT CONVERT(nvarchar(400),c.capability_id) COLLATE DATABASE_DEFAULT,COALESCE(a.intent,a.promise,a.name) COLLATE DATABASE_DEFAULT,\n LOWER(CONCAT(CONVERT(nvarchar(400),c.capability_id) COLLATE DATABASE_DEFAULT,N'' '',COALES'
 +N'CE(a.intent,a.promise,a.name) COLLATE DATABASE_DEFAULT,N'' '',CONVERT(nvarchar(max),c.relevant_inquery_1) COLLATE DATABASE_DEFAULT,N'' '',CONVERT(nvarchar(max),c.relevant_inquery_2) COLLATE DATABASE_DEFAULT,N'' '',CONVERT(nvarchar(max),c.relevant_inquery_3) COLLATE DATABASE_DEFAULT))\nFROM model.estate_capability ec JOIN model.capability c ON c.capability_pk=ec.capability_pk\nJOIN model.identity_namespace n ON n.namespace_pk=c.namespace_pk\nJOIN model.semantic_object_definition d ON d.semantic_object_definition_pk=ec.semantic_object_definition_pk\nJOIN source.content_object co ON co.content_object_pk=d.canonical_content_pk\nOUTER APPLY OPENJSON(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N''$.semantics.authority'')\n WITH (intent nvarchar(max) N''$.userStory.intent'',promise nvarchar(max) N''$.experience.promise'',name nvarchar(max) N''$.name'') a\nWHERE ec.estate_model_pk=@e AND n.namespace_id=N''sidefx:capabilities'' AND c.is_mcp_tooling=1\n AND c.capability_id NOT LIKE N''request-capability-from-objective%'' AND c.capability_id NOT LIKE N''objective-specialist-lane%''\n AND c.capability_id NOT IN (N''pursue-objective'',N''objective-agent-loop'',N''fulfill-flight-objective'');\nDECLARE @tools nvarchar(max)=(SELECT N''{''+STRING_AGG(CONVERT(nvarchar(max),N''\"''+STRING_ESCAPE(t.id,''json'')+N''\":\"''\n  +STRING_ESCAPE(LEFT(ISNULL(NULLIF(TRIM(t.intent),N''''),t.id),160),''json'')+N''\"''),N'','') WITHIN GROUP (ORDER BY t.id)+N''}''\n FROM (SELECT TOP (40) k.id,k.intent FROM @catalog k\n  CROSS APPLY (SELECT COUNT(*) AS hits FROM @words w WHERE k.haystack LIKE N''%''+w.w+N''%'') m\n  WHERE m.hits>0 ORDER BY m.hits DESC,k.id) t);\nDECLARE @questions nvarchar(max)=N''{\"route\":{\"type\":\"choice\",\"instructions\":\"Which route serves this objective?\",\"criteria\":{\"fly-flight-plan\":\"Fly, resume or re-fly the current flight plan of one named agent, with nothing else asked.\",\"agent-loop\":\"Anything else: a question, a lookup, a report, several actions, or a flight request that asks for more than flying the plan.\"}},\"is_flight\":{\"type\":\"noul\",\"instructions\":\"The objective only asks to fly the current flight plan of one named agent.\"}}'';\nIF @tools IS NOT NULL\n SET @questions=JSON_MODIFY(@questions,N''$.tools'',JSON_QUERY(N''{\"type\":\"choice\",\"instructions\":\"Which capability would serve this objective first?\",\"criteria\":''+@tools+N''}''));\n-- The memory gate (omc-typesafe-memory-gates): the person''s remembered facts (agent-memory of the input principal, else\n-- the estate owner) that share a word with the objective, at most 30, newest first among equals, become a memory choice;\n-- the candidates ride in the context as memoryCandidates {m<index>: fact} so the decision step returns the chosen ones.\nDECLARE @principal nvarchar(100)=LOWER(COALESCE(NULLIF(JSON_VALUE(@input,N''$.principalId''),N''''),\n (SELECT TOP (1) JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N'
 +N'''$.principalId'')\n  FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest\n  WHERE a.artifact_kind=N''estate-owner-principal'' ORDER BY a.registered_date DESC,a.content_artifact_pk DESC)));\nDECLARE @mem nvarchar(max)=(SELECT TOP (1) CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)\n FROM model.content_artifact a JOIN source.content_object co ON co.content_digest=a.content_digest\n WHERE a.artifact_kind=N''agent-memory:''+@principal ORDER BY a.registered_date DESC,a.content_artifact_pk DESC);\nDECLARE @facts TABLE(k int PRIMARY KEY,fact nvarchar(max) COLLATE DATABASE_DEFAULT,doc nvarchar(max));\nIF ISJSON(@mem)=1\n INSERT @facts(k,fact,doc) SELECT CONVERT(int,m.[key]),f.fact,m.[value]\n FROM OPENJSON(@mem,N''$.facts'') m CROSS APPLY OPENJSON(m.[value]) WITH (fact nvarchar(max) N''$.fact'') f WHERE m.[type]=5 AND f.fact IS NOT NULL;\nDECLARE @cand TABLE(k int PRIMARY KEY,fact nvarchar(max),doc nvarchar(max));\nINSERT @cand(k,fact,doc) SELECT TOP (30) x.k,x.fact,x.doc FROM @facts x\n CROSS APPLY (SELECT COUNT(*) AS hits FROM @words w WHERE LOWER(x.fact) LIKE N''%''+w.w+N''%'') h WHERE h.hits>0 ORDER BY h.hits DESC,x.k DESC;\nDECLARE @context nvarchar(max)=@input;\n-- Preserve candidates for rare, explicit terms in a multi-operation objective.\n-- The existing catalog has already been limited to public, selectable MCP tools.\nDECLARE @coverage nvarchar(max);\nIF JSON_QUERY(@input,''$.visibleCapabilities'') IS NULL AND JSON_QUERY(@input,''$.payload.visibleCapabilities'') IS NULL\nBEGIN\n ;WITH hits AS (\n    SELECT w.w,k.id,COUNT(*) OVER(PARTITION BY w.w) AS frequency\n    FROM @words w JOIN @catalog k ON CHARINDEX(N'' ''+w.w+N'' '',N'' ''+TRANSLATE(k.haystack,N''.,;:()[]/?!'',N''           '')+N'' '')>0\n    WHERE LEN(w.w)>=4 AND w.w COLLATE Latin1_General_100_BIN2 NOT LIKE N''%[^a-z0-9-]%''\n ), chosen AS (\n    SELECT TOP(8) id,MAX(IIF(w LIKE ''%[0-9]%'',1,0)) AS technical,MIN(frequency) rarity,COUNT(*) matches\n    FROM hits WHERE frequency<=5 GROUP BY id ORDER BY technical DESC,rarity,matches DESC,id\n )\n SELECT @coverage=N''[''+STRING_AGG(CONVERT(nvarchar(max),N''\"''+STRING_ESCAPE(id,''json'')+N''\"''),N'','')\n    WITHIN GROUP(ORDER BY technical DESC,rarity,matches DESC,id)+N'']'' FROM chosen;\nEND;\nSET @context=JSON_MODIFY(@context,N''$.routingCoverageCandidates'',JSON_QUERY(ISNULL(@coverage,N''[]'')));\n\nIF EXISTS(SELECT 1 FROM @cand)\nBEGIN\n SET @questions=JSON_MODIFY(@questions,N''$.memory'',JSON_QUERY(N''{\"type\":\"choice\",\"instructions\":\"Which remembered fact matters most for this objective?\",\"criteria\":{''\n  +(SELECT STRING_AGG(CONVERT(nvarchar(max),N''\"m''+CONVERT(nvarchar(10),c.k)+N''\":\"''+STRING_ESCAPE(LEFT(c.fact,200),''json'')+N''\"''),N'','') FROM @cand c)+N''}}''));\n SET @context=JSON_MODIFY(@context,N''$.memoryCandidates'',JSON_QUERY(N''{''\n  +(SELECT STRING_AGG(CONVERT(nvarchar(max),N''\"m''+CONVERT(nvarchar(10),c.k)+N''\":''+c.doc),N'','') FROM @cand c)+N''}''));\nEND\nELSE IF ISJSON(@mem)='
 +N'1\n SET @context=JSON_MODIFY(@context,N''$.memoryCandidates'',JSON_QUERY(N''{}''));\nSELECT (SELECT N''ask-system-one'' AS executionTarget,N''sidefx:capabilities'' AS executionNamespace,N''ask-system-one'' AS executionScenario,N''json'' AS inputType,\n  JSON_QUERY((SELECT @obj AS state,JSON_QUERY(@questions) AS questions,JSON_QUERY(@context) AS context\n   FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS dispatchRequest\n FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;\n","resultColumn":"value","commandTimeout":30}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-ask'
 +NCHAR(10)
 +N'platform: generic-capability-invocation.v1'
 +NCHAR(10)
 +N'config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-decide-vault'
 +NCHAR(10)
 +N'platform: sfx-vault-host-read-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-vault-file-host","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-file"}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-decide-credential'
 +NCHAR(10)
 +N'platform: sda-authority-transformation-port.v1'
 +NCHAR(10)
 +N'config: {"expression":{"op":"object","fields":{"vault":{"op":"path","from":"input","path":"vault"},"keyReference":{"op":"path","from":"input","path":"keyReference"},"keyService":{"op":"path","from":"input","path":"keyService"},"credentialReference":{"op":"literal","value":"SFX_ESTATE_DATABASE"},"context":{"op":"object","fields":{"vault":{"op":"path","from":"input","path":"vault"},"keyReference":{"op":"path","from":"input","path":"keyReference"},"keyService":{"op":"path","from":"input","path":"keyService"},"request":{"op":"object","fields":{"executionTarget":{"op":"path","from":"input","path":"context.executionTarget"},"disposition":{"op":"path","from":"input","path":"context.disposition"},"result":{"op":"path","from":"input","path":"context.result"},"objectiveInput":{"op":"path","from":"root","path":""}}}}}}}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-decide-open'
 +NCHAR(10)
 +N'platform: sfx-vault-reference-carry-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-vault-secret-service-reference-carry","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-secret-service"}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-intent-decide'
 +NCHAR(10)
 +N'platform: sfx-estate-run-statement-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-estate-database-run-statement","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"},"statement":"-- 03-decide-intent: the routing decision of one OV3 objective from the ask-system-one answers (omc-typesafe-intent-routing).\n-- ROUTED when System One ANSWERED, chose fly-flight-plan with confidence at least 0.9, judged the objective a flight\n-- request with noul at least 0.7, the objective names an agent (the token after \"agent \", trailing punctuation removed)\n-- and a principal is known (the input principalId, else the estate owner as in the turn loop): the carrier then holds the fly-flight-plan dispatch {principalId, agentId}. Otherwise\n-- LOOP: the carrier is the original OV3 input, so the turn loop starts as if no routing step ran. Both carry route and\n-- intent {status, choice, confidence, noul, agentId, usage}. Thresholds are constants of this statement (data). Read-only;\n-- the statement of the intent-decide step of request-capability-from-objective-v3, run by sfx-estate-database run-statement.\nSET NOCOUNT ON;\nDECLARE @r nvarchar(max)=JSON_QUERY(@input,N''$.result'');\nDECLARE @ctx nvarchar(max)=ISNULL(JSON_QUERY(@r,N''$.context''),N''{}'');\n-- When System One could not be reached (a vault or transport failure before the exchange) its answer carries no context;\n-- the objective input the decide-credential step carried from the scenario root (objectiveInput) takes its place, so the\n-- objective still reaches the turn loop with its whole catalog and memory.\nIF JSON_VALUE(@ctx,N''$.objective'') IS NULL AND JSON_VALUE(@ctx,N''$.payload.objective'') IS NULL AND JSON_QUERY(@input,N''$.objectiveInput'') IS NOT NULL\n SET @ctx=JSON_QUERY(@input,N''$.objectiveInput'');\nDECLARE @obj nvarchar(max)=COALESCE((SELECT [value] FROM OPENJSON(@ctx) WHERE [key]=N''objective'' AND [type]=1),\n (SELECT [value] FROM OPENJSON(@ctx,N''$.payload'') WHERE [key]=N''objective'' AND [type]=1),N'''');\n-- The person defaults to the estate owner (estate-owner-principal), as in the turn loop: the web app sends no principal.\nDECLARE @principal nvarchar(100)=COALESCE(NULLIF(JSON_VALUE(@ctx,N''$.principalId''),N''''),\n (SELECT TOP (1) JSON_VALUE(CONVERT(nvarchar(max),CONVERT(varchar(max),co.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),N''$.principalId'')\n  FROM model.content_artifact a WITH (NOLOCK) JOIN source.content_object co WITH (NOLOCK) ON co.content_digest=a.content_digest\n  WHERE a.artifact_kind=N''estate-owner-principal'' ORDER BY a.registered_date DESC,a.content_artifact_pk DESC));\nDECLARE @st nvarchar(40)=JSON_VALUE(@r,N''$.status''),@choice nvarchar(100)=JSON_VALUE(@r,N''$.answers.route.choice'');\nDECLARE @conf float=TRY_CONVERT(float,JSON_VALUE(@r,N''$.answers.route.confidence'')),@noul float=TRY_CONVERT(float,JSON_VALUE(@r,N''$.answers.is_flight.noul''));\nDECLARE @agent nvarchar(255)=NULL,@pos int=CHARINDEX(N'' agent '',LOWER(@obj));\nIF @pos>0\nBEGIN\n DECLARE @rest nvarchar(400)=LTRIM(SUBSTRING(@'
 +N'obj,@pos+7,400));\n SET @agent=LEFT(@rest,CHARINDEX(N'' '',@rest+N'' '')-1);\n WHILE LEN(@agent)>0 AND RIGHT(@agent,1) IN (N''.'',N'','',N'';'',N''\"'',N'''''''',N'')'') SET @agent=LEFT(@agent,LEN(@agent)-1);\n SET @agent=NULLIF(@agent,N'''');\nEND;\nDECLARE @routed bit=CASE WHEN @st=N''ANSWERED'' AND @choice=N''fly-flight-plan'' AND @conf>=0.9 AND @noul>=0.7 AND @agent IS NOT NULL AND @principal IS NOT NULL THEN 1 ELSE 0 END;\nDECLARE @intent nvarchar(max)=(SELECT @st AS status,@choice AS choice,@conf AS confidence,@noul AS noul,@agent AS agentId,\n JSON_QUERY(@r,N''$.usage'') AS usage,JSON_VALUE(@r,N''$.model'') AS model FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES);\nDECLARE @out nvarchar(max)=JSON_MODIFY(JSON_MODIFY(@ctx,N''$.route'',CASE WHEN @routed=1 THEN N''ROUTED'' ELSE N''LOOP'' END),N''$.intent'',JSON_QUERY(@intent));\n-- The tool shortlist (omc-typesafe-tool-shortlist): the twelve best-ranked tools become the conversation''s suggested\n-- capabilities, so turn-compose sends the model those instead of the whole catalog. An objective that already names its\n-- visible capabilities keeps them; without a ranking the turn keeps the whole catalog.\nDECLARE @short nvarchar(max)=(SELECT N''[''+STRING_AGG(CONVERT(nvarchar(max),N''\"''+STRING_ESCAPE(x.k,''json'')+N''\"''),N'','')+N'']''\n FROM (SELECT TOP (12) p.[key] AS k FROM OPENJSON(@r,N''$.answers.tools.probabilities'') p ORDER BY TRY_CONVERT(float,p.[value]) DESC,p.[key]) x);\nIF @routed=0 AND @short IS NOT NULL AND JSON_QUERY(@out,N''$.visibleCapabilities'') IS NULL AND JSON_QUERY(@out,N''$.payload.visibleCapabilities'') IS NULL\nBEGIN\n -- Keep the ranked shortlist in its original order. Append public coverage\n -- candidates once, without turning the model''s first action into an exclusion.\n ;WITH combined AS (\n   SELECT j.value COLLATE DATABASE_DEFAULT AS id,CONVERT(int,j.[key]) AS ord FROM OPENJSON(@short) j\n   UNION ALL\n   SELECT j.value COLLATE DATABASE_DEFAULT,12+CONVERT(int,j.[key])\n   FROM OPENJSON(@ctx,''$.routingCoverageCandidates'') j\n   JOIN model.capability ca ON ca.capability_id=j.value COLLATE Latin1_General_100_BIN2 AND ca.is_mcp_tooling=1\n   JOIN model.identity_namespace n ON n.namespace_pk=ca.namespace_pk AND n.namespace_id=N''sidefx:capabilities''\n   JOIN model.estate_capability ec ON ec.capability_pk=ca.capability_pk AND ec.estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)\n   WHERE j.type=1 AND CONVERT(int,j.[key]) BETWEEN 0 AND 7\n ), ids AS (SELECT id,MIN(ord) ord FROM combined GROUP BY id)\n SELECT @short=N''[''+STRING_AGG(CONVERT(nvarchar(max),N''\"''+STRING_ESCAPE(id,''json'')+N''\"''),N'','') WITHIN GROUP(ORDER BY ord,id)+N'']'' FROM ids;\n SET @out=JSON_MODIFY(@out,N''$.rankedCapabilities'',JSON_QUERY(@short));\nEND;\nSET @out=JSON_MODIFY(@out,N''$.routingCoverageCandidates'',NULL);\n\n-- The memory gate (omc-typesafe-memory-gates): the remembered facts System One ranked for this objective (probability at\n-- least 0.05, else the best three, at most ten) become memoryFacts, so '
 +N'turn-compose sends the model those instead of the\n-- whole memory; with no matching fact the objective carries none. Without an answer the turn keeps the whole memory.\nDECLARE @msel nvarchar(max)=NULL;\nIF @st=N''ANSWERED'' AND JSON_QUERY(@ctx,N''$.memoryCandidates'') IS NOT NULL\n SET @msel=ISNULL((SELECT N''[''+STRING_AGG(CONVERT(nvarchar(max),c.[value]),N'','')+N'']'' FROM OPENJSON(@ctx,N''$.memoryCandidates'') c\n  WHERE c.[key] IN (SELECT q.k FROM (SELECT p.[key] AS k,TRY_CONVERT(float,p.[value]) AS pr,ROW_NUMBER() OVER (ORDER BY TRY_CONVERT(float,p.[value]) DESC,p.[key]) AS rn\n    FROM OPENJSON(@r,N''$.answers.memory.probabilities'') p) q WHERE q.rn<=10 AND (q.pr>=0.05 OR q.rn<=3))),N''[]'');\nSET @out=JSON_MODIFY(@out,N''$.memoryCandidates'',NULL);\nIF @routed=0 AND @msel IS NOT NULL AND JSON_QUERY(@out,N''$.memoryFacts'') IS NULL\n SET @out=JSON_MODIFY(@out,N''$.memoryFacts'',JSON_QUERY(@msel));\nIF @routed=1\n SET @out=JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(JSON_MODIFY(@out,N''$.executionTarget'',N''fly-flight-plan''),N''$.executionNamespace'',N''sidefx:capabilities''),\n  N''$.executionScenario'',N''fly-flight-plan''),N''$.inputType'',N''json''),N''$.dispatchRequest'',JSON_QUERY((SELECT @principal AS principalId,@agent AS agentId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)));\nSET @out=JSON_MODIFY(@out,''$.status'',JSON_VALUE(@out,''$.route''));\nSELECT @out AS value;\n","resultColumn":"value","commandTimeout":30}'
 +NCHAR(10)
 +N'scenario request-capability-from-objective-v3-turn input=objective-pursuit-request.v1 output=objective-pursuit-request.v1'
 +NCHAR(10)
 +N'given: a person''s objective, or the carrier of the previous turn'
 +NCHAR(10)
 +N'when: System One selects a typed action and evidence, bounded variation supplies its arguments, the dispatch intent is durably retained, and the exact admitted action executes with observed result retention'
 +NCHAR(10)
 +N'then: CONTINUE from retained evidence, or STOP with independently verified fulfillment or a retained continuation; no completed effect is blindly repeated'
 +NCHAR(10)
 +N'variants: CONTINUE:success, STOP:success'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.compose kind invoke-port port request-capability-from-objective-v3-compose-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.select kind invoke-port port request-capability-from-objective-v3-dispatch-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.prepare-variation kind invoke-port port request-capability-from-objective-v3-prepare-variation-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.compose-model kind invoke-port port request-capability-from-objective-v3-compose-model-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.model kind invoke-port port request-capability-from-objective-v3-model-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.decide kind invoke-port port request-capability-from-objective-v3-decide-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.retain-intent kind invoke-port port request-capability-from-objective-v3-dispatch-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.issue kind invoke-port port request-capability-from-objective-v3-issue-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.act kind invoke-port port request-capability-from-objective-v3-dispatch-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.observe kind invoke-port port request-capability-from-objective-v3-observe-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.retain kind invoke-port port request-capability-from-objective-v3-dispatch-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.route kind invoke-port port request-capability-from-objective-v3-route-port'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-compose-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''turn-compose'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-compose-model-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''turn-variation'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-model-port'
 +NCHAR(10)
 +N'platform: generic-capability-invocation.v1'
 +NCHAR(10)
 +N'config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-decide-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"DECLARE @i nvarchar(max)=COALESCE(JSON_QUERY(@input,N''$.result''),@input); EXEC analysis.objective_agent_step_typed_v1 @input=@i,@estate_model_pk=@estate_model_pk,@step=N''turn-plan'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-dispatch-port'
 +NCHAR(10)
 +N'platform: generic-capability-invocation.v1'
 +NCHAR(10)
 +N'config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-observe-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''turn-observe'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-route-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''turn-route'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-prepare-variation-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''turn-select'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-issue-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''turn-issue'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'scenario request-capability-from-objective-v3-finish terminal input=objective-pursuit-request.v1 output=objective-pursuit.v1'
 +NCHAR(10)
 +N'given: the last turn of the conversation'
 +NCHAR(10)
 +N'when: what the model learned is remembered for the person and the conversation is retained'
 +NCHAR(10)
 +N'then: the reply to the person with the last call and every turn'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.remember-prepare kind invoke-port port request-capability-from-objective-v3-remember-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.remember kind invoke-port port request-capability-from-objective-v3-finish-dispatch-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.record-prepare kind invoke-port port request-capability-from-objective-v3-record-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.record kind invoke-port port request-capability-from-objective-v3-finish-dispatch-port'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.return kind invoke-port port request-capability-from-objective-v3-return-port'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-remember-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''finish-remember'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-finish-dispatch-port'
 +NCHAR(10)
 +N'platform: generic-capability-invocation.v1'
 +NCHAR(10)
 +N'config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-record-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''finish-record'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-return-port'
 +NCHAR(10)
 +N'platform: sda-embodiment-plan-port.v1'
 +NCHAR(10)
 +N'config: {"statement":"EXEC analysis.objective_agent_step_typed_v1 @input=@input,@estate_model_pk=@estate_model_pk,@step=N''finish-return'';","resultColumn":"value","providerId":"sda-declared-read-graph-provider.v1"}'
 +NCHAR(10)
 +N'scenario request-capability-from-objective-v3-routed terminal input=objective-pursuit-request.v1 output=objective-pursuit.v1'
 +NCHAR(10)
 +N'given: the carrier of an objective System One routed to fly-flight-plan'
 +NCHAR(10)
 +N'when: the current flight plan of the named agent is flown with no model turn'
 +NCHAR(10)
 +N'then: the reply to the person with the flight result'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.routed-fly kind invoke-port port request-capability-from-objective-v3-routed-fly'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.routed-vault kind invoke-port port request-capability-from-objective-v3-routed-vault'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.routed-credential kind invoke-port port request-capability-from-objective-v3-routed-credential'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.routed-open kind invoke-port port request-capability-from-objective-v3-routed-open'
 +NCHAR(10)
 +N'operation request-capability-from-objective-v3.routed-reply kind invoke-port port request-capability-from-objective-v3-routed-reply'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-routed-fly'
 +NCHAR(10)
 +N'platform: generic-capability-invocation.v1'
 +NCHAR(10)
 +N'config: {"authoritySource":"DATABASE","capabilityIdPath":"executionTarget","requestPath":"dispatchRequest","namespacePath":"executionNamespace","scenarioPath":"executionScenario","resultPath":"result","lineageMode":"retain-nested-execution","providerId":"ScenarioKernel.NodePlatform"}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-routed-vault'
 +NCHAR(10)
 +N'platform: sfx-vault-host-read-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-vault-file-host","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-file"}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-routed-credential'
 +NCHAR(10)
 +N'platform: sfx-estate-credential-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-estate-database-credential","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-routed-open'
 +NCHAR(10)
 +N'platform: sfx-vault-reference-carry-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-vault-secret-service-reference-carry","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-vault-secret-service"}}'
 +NCHAR(10)
 +N'platform bind request-capability-from-objective-v3-routed-reply'
 +NCHAR(10)
 +N'platform: sfx-estate-run-statement-port.v1'
 +NCHAR(10)
 +N'config: {"providerId":"sfx-estate-database-run-statement","dependency":{"objectKind":"DEPENDENCY","namespace":"sidefx:dependencies","id":"sfx-estate-database"},"statement":"-- 04-reply-routed-flight: OV3''s reply when System One routed the objective straight to fly-flight-plan, with no model\n-- turn (omc-typesafe-intent-routing). It reads the flight-execution.v1 result under result and answers in the\n-- objective-pursuit.v1 fields callers read: reply and summary (the agent, the flight status, steps passed of planned, the\n-- recording), capabilityId fly-flight-plan, childStatus, childDisposition, invocationResult, lastCall, principalId,\n-- calls 1, turnCount 0 and routedBy system-one. Read-only; the statement of the routed-reply step of\n-- request-capability-from-objective-v3, run by sfx-estate-database run-statement.\nSET NOCOUNT ON;\nDECLARE @r nvarchar(max)=ISNULL(JSON_QUERY(@input,N''$.result''),N''{}'');\nDECLARE @st nvarchar(40)=JSON_VALUE(@r,N''$.status''),@agent nvarchar(255)=JSON_VALUE(@r,N''$.agentId''),@principal nvarchar(100)=JSON_VALUE(@r,N''$.principalId'');\nDECLARE @planned int=(SELECT COUNT(*) FROM OPENJSON(@r,N''$.planSteps'')),@ran int=(SELECT COUNT(*) FROM OPENJSON(@r,N''$.steps'')),\n @passed int=(SELECT COUNT(*) FROM OPENJSON(@r,N''$.steps'') s WHERE JSON_VALUE(s.[value],N''$.status'')=N''PASSED'');\nDECLARE @firstBad nvarchar(400)=(SELECT TOP (1) JSON_VALUE(s.[value],N''$.stepId'')+N'' ''+ISNULL(JSON_VALUE(s.[value],N''$.status''),N'''') FROM OPENJSON(@r,N''$.steps'') s\n WHERE ISNULL(JSON_VALUE(s.[value],N''$.status''),N'''')<>N''PASSED'' ORDER BY CONVERT(int,s.[key]));\nDECLARE @reply nvarchar(2000)=CONCAT(N''Flew the current flight plan of agent '',ISNULL(@agent,N''(unknown)''),N'': '',ISNULL(@st,N''no flight result''),\n CASE WHEN @planned>0 OR @ran>0 THEN CONCAT(N'', '',@passed,N'' of '',CASE WHEN @planned>0 THEN @planned ELSE @ran END,N'' steps passed'') ELSE N'''' END,\n CASE WHEN @firstBad IS NOT NULL THEN N''; first not passed: ''+@firstBad ELSE N'''' END,\n CASE WHEN JSON_VALUE(@r,N''$.flightRecordingId'') IS NOT NULL THEN N'' (recording ''+JSON_VALUE(@r,N''$.flightRecordingId'')+N'')'' ELSE N'''' END,N''.'');\nSELECT (SELECT N''objective-pursuit.v1'' AS contractId,N''RETURNED'' AS status,N''RETURNED'' AS disposition,@reply AS reply,@reply AS summary,N''fly-flight-plan'' AS capabilityId,\n  @st AS childStatus,CASE WHEN @st=N''COMPLETE'' THEN N''completed'' WHEN @st IS NULL THEN N''failed'' ELSE LOWER(@st) END AS childDisposition,\n  JSON_QUERY(@r) AS invocationResult,JSON_QUERY((SELECT N''fly-flight-plan'' AS capabilityId,@principal AS principalId,@agent AS agentId FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS lastCall,\n  @principal AS principalId,1 AS calls,0 AS turnCount,N''system-one'' AS routedBy\n FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) AS value;\n","resultColumn":"value","commandTimeout":30}'
 +NCHAR(10)
 +N'route request-capability-from-objective-v3-turn STOP to request-capability-from-objective-v3-finish'
 +NCHAR(10)
 +N'route request-capability-from-objective-v3 ROUTED to request-capability-from-objective-v3-routed'
 +NCHAR(10)
 +N'route request-capability-from-objective-v3 LOOP to request-capability-from-objective-v3-turn'
 +NCHAR(10)
 +N'recur request-capability-from-objective-v3-turn while CONTINUE until STOP max 2147483647'
 +NCHAR(10)
 +N'feature request-capability-from-objective-v3 sha256:06f70f69e39795d9e8ade49bc1811cc6d962f8f4d0ab429f9cd01c264437f1c6'
 +NCHAR(10);
DECLARE @preserved nvarchar(max)=CONVERT(nvarchar(max),N'')
 +N'['
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-vault",'
 +NCHAR(10)
 +N'    "digest": "f7b988c7386127ff274848cd9386a2311832a596ab94858139c09b8f4b6543ca"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-credential",'
 +NCHAR(10)
 +N'    "digest": "7ef57c469fcf4590c32bc6d569c93e3e90c2f0f1b4a182084b22a77dfce5379f"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-open",'
 +NCHAR(10)
 +N'    "digest": "0dc80c2abf86a4b3502a9565c4458631dc2ae9c49170895fc90450b805bedb8b"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-compose",'
 +NCHAR(10)
 +N'    "digest": "4b816b23fe67bac7e7f9cdcca7a7d510c0cedd045a9611442a66d074038ec617"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-ask",'
 +NCHAR(10)
 +N'    "digest": "67949f984eaf86ea8a61cf01efae87c81b30b541c7872a2578003c8a106733a7"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-decide-vault",'
 +NCHAR(10)
 +N'    "digest": "4739521745557f0c1dc6ac6b0f6a948edcb7be8a8767f9837777c5feb363dda7"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-decide-credential",'
 +NCHAR(10)
 +N'    "digest": "95fb4162417129956a37bd780ab4f266e2b38806ada96cdaf5d904dae8185ace"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-decide-open",'
 +NCHAR(10)
 +N'    "digest": "0d9364fa92da4149a9ceab9e0069e9910d227b018c49a1d398dc1775c64cdcda"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-intent-decide",'
 +NCHAR(10)
 +N'    "digest": "f40cbed0788e423da350b4919b3229781eeb65784bed22e8db6ce9828207f886"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-compose-port",'
 +NCHAR(10)
 +N'    "digest": "cf7beaf467b1315425ee108c04e11e78e47eec6e1a21d57ff7cf72ee2b329dac"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-compose-model-port",'
 +NCHAR(10)
 +N'    "digest": "a61bf7736bd981a16af632ca17d9363bda95494c06547e607fc5afe1190defcd"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-model-port",'
 +NCHAR(10)
 +N'    "digest": "794710972f63eff69535ee2225d093eb14b7316648dccce2b2513c0a8fca2dee"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-decide-port",'
 +NCHAR(10)
 +N'    "digest": "4b4b65257a1eb7477349cb1f8cceba37982aad9c07bbe10c5ec46b79034603e3"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-dispatch-port",'
 +NCHAR(10)
 +N'    "digest": "3a898feb4aae4bc681622c26b603725d7ad05122f5657daf03af778c2d2bc5bf"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-observe-port",'
 +NCHAR(10)
 +N'    "digest": "2c1237af127e2c79fe253fa51b67cb3db27726a8e97df8281f40044bdec70740"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-route-port",'
 +NCHAR(10)
 +N'    "digest": "85e5d685a30d93fa42d6a4079e8f10686f84d8e9e925ed0761d7224f250bfac5"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "SCENARIO",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-turn",'
 +NCHAR(10)
 +N'    "digest": "d1642a1563b1ddf96fa735ffed18e55a3be8a293170c0b89ea9ed0a39f5063ce"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-remember-port",'
 +NCHAR(10)
 +N'    "digest": "236a2f063f8ea2cda9683c049a7c27c52fe58282a71df3142dd6cbc9de066f9b"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-finish-dispatch-port",'
 +NCHAR(10)
 +N'    "digest": "7cea1c3621a156c3237f2cc88cd1ac11ebd71125f05f1518cf97996d450b8bcf"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-record-port",'
 +NCHAR(10)
 +N'    "digest": "eef3eb7546c2a27de6721bb04fa48f1a0721608dcc83fa4e70ebf6bdc10e7815"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-return-port",'
 +NCHAR(10)
 +N'    "digest": "13eb3eec215aa1dffd1b3b11163aa3f6b63522360195f252d53e6f6f7f445281"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "SCENARIO",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-finish",'
 +NCHAR(10)
 +N'    "digest": "fbd09f449275698597126e9e64b26b4815a646a04246f07a1caa3ce8ea96e24b"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-routed-fly",'
 +NCHAR(10)
 +N'    "digest": "ed2936a0a601c434c198dff69cf67f4f57786e30504053e53a94b05c01781242"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-routed-vault",'
 +NCHAR(10)
 +N'    "digest": "57fae939237cd21ae254d3ca4b32a8683391e7e682d5befdf98f27113821299a"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-routed-credential",'
 +NCHAR(10)
 +N'    "digest": "14ce1a5991d35973b888289b16ca9bc9261b014445d7438439e4f3a509d43f70"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-routed-open",'
 +NCHAR(10)
 +N'    "digest": "d62a0c9913e0f9fc906223368ab08163b06c93b3c14120c89f61e4f96336ff73"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "PORT",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-routed-reply",'
 +NCHAR(10)
 +N'    "digest": "971fe072139cafcd83242e5e6c3c12cae64c37e42e73c07e6afc6fb3ef4917d4"'
 +NCHAR(10)
 +N'  },'
 +NCHAR(10)
 +N'  {'
 +NCHAR(10)
 +N'    "kind": "SCENARIO",'
 +NCHAR(10)
 +N'    "namespace": "sidefx:capability:request-capability-from-objective-v3",'
 +NCHAR(10)
 +N'    "id": "request-capability-from-objective-v3-routed",'
 +NCHAR(10)
 +N'    "digest": "52740bc10019b24035ad2540fc8e7ed17036f8d11b5b21a59fbd3d3fbf0f6745"'
 +NCHAR(10)
 +N'  }'
 +NCHAR(10)
 +N']';

DECLARE @dslBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@dsl COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @dslHash binary(32)=HASHBYTES('SHA2_256',@dslBytes);
IF @dslHash<>0x6e6bbae1b204e51924dd097f13381ac37215d6bf59f63f4e636a11758475b6fb THROW 51000,N'LOOP_ALTITUDE_SOURCE_HASH_MISMATCH',1;
IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@dslHash AND content_bytes<>@dslBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@dslHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@dslHash,@dslBytes,DATALENGTH(@dslBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@dslHash AND content_bytes=@dslBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

DECLARE @preservedBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@preserved COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @preservedHash binary(32)=HASHBYTES('SHA2_256',@preservedBytes);
IF @preservedHash<>0x45b028db2d7548d21b42045eb643e5ce4f3b3f25be7248d5c4fda7de1d710b31 THROW 51000,N'LOOP_ALTITUDE_SOURCE_HASH_MISMATCH',1;
IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@preservedHash AND content_bytes<>@preservedBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@preservedHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@preservedHash,@preservedBytes,DATALENGTH(@preservedBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@preservedHash AND content_bytes=@preservedBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

DECLARE @source nvarchar(max)=(SELECT N'objective-loop-source-candidate.v1' contractId,@candidate candidateId,@cap capabilityId,
 N'sha256:'+@featureHex featureDigest,N'sha256:'+@dslHex dslDigest,N'sha256:'+LOWER(CONVERT(varchar(64),@preservedHash,2)) preservedBindingsDigest
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);

DECLARE @sourceBytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@source COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @sourceHash binary(32)=HASHBYTES('SHA2_256',@sourceBytes);

IF EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@sourceHash AND content_bytes<>@sourceBytes)
 THROW 51000,N'LOOP_ALTITUDE_RETAINED_BYTES_CONFLICT',1;
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@sourceHash)
 INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@sourceHash,@sourceBytes,DATALENGTH(@sourceBytes));
IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@sourceHash AND content_bytes=@sourceBytes)
 THROW 51000,N'LOOP_ALTITUDE_CONTENT_READBACK_MISSING',1;

DECLARE @checkpointId nvarchar(400)=@candidate+N'.source';
DECLARE @checkpoint nvarchar(max)=(SELECT N'objective-loop-candidate-altitude.v1' contractId,@candidate candidateId,@cap capabilityId,
 N'source' altitude,N'sha256:'+LOWER(CONVERT(varchar(64),@sourceHash,2)) payloadDigest FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
DECLARE @prior nvarchar(max);
SELECT @prior=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=@estate AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@checkpointId COLLATE Latin1_General_100_BIN2;
IF @prior IS NOT NULL AND (ISNULL(JSON_VALUE(@prior,'$.payloadDigest'),N'')<>JSON_VALUE(@checkpoint,'$.payloadDigest')
 OR ISNULL(JSON_VALUE(@prior,'$.candidateId'),N'')<>@candidate COLLATE Latin1_General_100_BIN2
 OR ISNULL(JSON_VALUE(@prior,'$.capabilityId'),N'')<>@cap COLLATE Latin1_General_100_BIN2)
 THROW 51000,N'LOOP_ALTITUDE_CANDIDATE_DIFFERS_PRESERVE_COMPLETED_REVISION',1;
IF @prior IS NULL EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE',@namespace_id=@candidateNs,@declared_id=@checkpointId,@semantics_json=@checkpoint;
IF NOT EXISTS(SELECT 1 FROM analysis.v_selected_semantic_definition WHERE estate_model_pk=@estate
 AND object_kind=N'OBJECTIVE_LOOP_REPAIR_CANDIDATE' AND namespace_id=@candidateNs COLLATE Latin1_General_100_BIN2 AND declared_id=@checkpointId COLLATE Latin1_General_100_BIN2
 AND JSON_VALUE(definition_json,'$.semantics.payloadDigest')=JSON_VALUE(@checkpoint,'$.payloadDigest'))
 THROW 51000,N'LOOP_ALTITUDE_DECLARATION_READBACK_MISSING',1;
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;

SELECT N'SCENARIOS_CONTRACTS_DSL_RETAINED' status,@checkpointId candidate_reference,N'03-compile-workflow.sql' next_script;
