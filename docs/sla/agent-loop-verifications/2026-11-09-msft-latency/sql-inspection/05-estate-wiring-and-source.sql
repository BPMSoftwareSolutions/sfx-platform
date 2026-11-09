-- Database: sidefx (estate). Read-only CURRENT declarations; script 03 proves actual execution.
-- Set @view: operations, contracts, source, or history. No dynamic execution.
SET NOCOUNT ON;
DECLARE @view nvarchar(20)=N'operations';
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
DECLARE @docs TABLE(capability_id nvarchar(400) COLLATE Latin1_General_100_BIN2,document_digest varchar(64),body nvarchar(max));
INSERT @docs
 SELECT v.declared_id,LOWER(CONVERT(varchar(64),c.content_digest,2)),
 CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8)
 FROM analysis.v_selected_semantic_definition v JOIN source.content_object c
 ON c.content_digest=TRY_CONVERT(binary(32),JSON_VALUE(v.definition_json,'$.semantics.document_digest'),2)
 WHERE v.estate_model_pk=@estate AND v.object_kind=N'CAPABILITY_DOCUMENT' AND v.namespace_id=N'sidefx:capability-documents'
 AND v.declared_id IN(N'request-capability-from-objective-v3',N'resolve-equity-market-price-evidence-v2');

IF @view=N'operations'
 SELECT d.capability_id,d.document_digest,JSON_VALUE(s.value,'$.scenarioId') AS scenario_id,
 JSON_VALUE(o.value,'$.operationId') AS operation_id,JSON_VALUE(o.value,'$.kind') AS operation_kind,
 JSON_VALUE(o.value,'$.portId') AS port_id,
 COALESCE(JSON_VALUE(p.definition_json,'$.semantics.platformCapabilityId'),JSON_VALUE(b.value,'$.platformCapabilityId')) AS selected_platform_capability,
 JSON_QUERY(COALESCE(JSON_QUERY(p.definition_json,'$.semantics.configuration'),JSON_QUERY(b.value,'$.configuration'))) AS effective_configuration,
 CASE WHEN p.definition_json IS NULL THEN N'DOCUMENT_BINDING' ELSE N'SELECTED_PORT' END AS binding_source
 FROM @docs d CROSS APPLY OPENJSON(d.body,'$.scenarios') s CROSS APPLY OPENJSON(s.value,'$.operations') o
 OUTER APPLY(SELECT value FROM OPENJSON(s.value,'$.portBindings') b WHERE JSON_VALUE(b.value,'$.portId')=JSON_VALUE(o.value,'$.portId') COLLATE Latin1_General_100_BIN2) b
 LEFT JOIN analysis.v_selected_semantic_definition p ON p.estate_model_pk=@estate AND p.object_kind=N'PORT'
 AND p.namespace_id=(N'sidefx:capability:'+d.capability_id) COLLATE Latin1_General_100_BIN2
 AND p.declared_id=JSON_VALUE(o.value,'$.portId') COLLATE Latin1_General_100_BIN2
 WHERE d.capability_id=N'resolve-equity-market-price-evidence-v2' OR JSON_VALUE(o.value,'$.operationId') IN(
 N'request-capability-from-objective-v3.intent-compose',N'request-capability-from-objective-v3.intent-ask',
 N'request-capability-from-objective-v3.intent-decide',N'request-capability-from-objective-v3.compose',
 N'request-capability-from-objective-v3.select',N'request-capability-from-objective-v3.model',
 N'request-capability-from-objective-v3.decide',N'request-capability-from-objective-v3.retain-intent',
 N'request-capability-from-objective-v3.issue',N'request-capability-from-objective-v3.act')
 ORDER BY d.capability_id,TRY_CONVERT(int,s.[key]),TRY_CONVERT(int,o.[key]);

IF @view=N'contracts'
 SELECT d.capability_id,d.document_digest,JSON_VALUE(s.value,'$.scenarioId') AS scenario_id,
 JSON_VALUE(s.value,'$.root') AS is_root,JSON_VALUE(s.value,'$.inputContract') AS input_contract,
 JSON_VALUE(s.value,'$.outcomeContract') AS outcome_contract,JSON_VALUE(s.value,'$.given') AS given_condition,
 JSON_VALUE(s.value,'$.when') AS event_description,JSON_VALUE(s.value,'$.then') AS expected_outcome,
 JSON_QUERY(s.value,'$.variants') AS declared_variants
 FROM @docs d CROSS APPLY OPENJSON(d.body,'$.scenarios') s ORDER BY d.capability_id,TRY_CONVERT(int,s.[key]);

IF @view=N'source'
 SELECT m.name AS module_name,l.ordinal AS line_number,l.value AS source_line
 FROM (VALUES(N'analysis.objective_agent_step_typed_v1'),(N'analysis.objective_tool_selection_v1')) m(name)
 CROSS APPLY STRING_SPLIT(REPLACE(OBJECT_DEFINITION(OBJECT_ID(m.name)),CHAR(13),N''),CHAR(10),1) l
 WHERE l.value LIKE N'%turn-select%' OR l.value LIKE N'%ask-system-one%' OR l.value LIKE N'%toolQuestions%'
 OR l.value LIKE N'%objective-argument-variation%' OR l.value LIKE N'%objective-dispatch%'
 OR l.value LIKE N'%content-artifact-change%' OR l.value LIKE N'%turn-issue%' OR l.value LIKE N'%INTENT_NOT_COMMITTED%'
 ORDER BY m.name,l.ordinal;

IF @view=N'history'
 SELECT changed_at,change_kind,mode,disposition,object_name,capability_id,note,
 N'sha256:'+LOWER(CONVERT(varchar(64),source_digest,2)) AS source_digest,
 N'sha256:'+LOWER(CONVERT(varchar(64),after_digest,2)) AS after_definition_digest,evidence_ref
 FROM model.engineering_change
 WHERE object_name IN(N'analysis.objective_agent_step',N'analysis.objective_agent_step_typed_v1',N'analysis.objective_tool_selection_v1')
 ORDER BY changed_at,change_id;
