SET NOCOUNT ON;
-- The estate's scenario graphs, a page of capabilities at a time (read-estate-scenario-graphs, estate-scenario-graphs.v1): every
-- capability of the current model, by its ID, after the cursor; its namespace and definition digest; every scenario its current
-- version lists, with its definition digest, whether it has an event, and how many input contracts or execution authorities it
-- leaves unresolved; and each operation of the scenario's execution authority in order, by its ID, kind, the port it is bound
-- through and the scenario it runs. Identity and digest only. The page's keys are found first, into a narrow table, and only then
-- are their scenarios and operations drawn, so no wide join waits on a memory grant.
DECLARE @after nvarchar(200) = JSON_VALUE(@input, '$.after');
DECLARE @page int = 100;
DECLARE @model bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
DECLARE @caps TABLE(
    capability_pk bigint NOT NULL PRIMARY KEY,
    capability_id nvarchar(200) COLLATE Latin1_General_100_BIN2 NOT NULL UNIQUE,
    namespace_id nvarchar(200) COLLATE Latin1_General_100_BIN2 NOT NULL,
    version_pk bigint NOT NULL,
    digest varbinary(32) NULL);
INSERT @caps(capability_pk, capability_id, namespace_id, version_pk, digest)
SELECT TOP (@page + 1) c.capability_pk, c.capability_id, n.namespace_id, ec.capability_version_pk, CONVERT(varbinary(32), v.definition_digest)
FROM model.estate_capability ec
JOIN model.capability c ON c.capability_pk = ec.capability_pk
JOIN model.identity_namespace n ON n.namespace_pk = c.namespace_pk
JOIN model.capability_version v ON v.capability_version_pk = ec.capability_version_pk
WHERE ec.estate_model_pk = @model AND (@after IS NULL OR c.capability_id > @after COLLATE Latin1_General_100_BIN2)
ORDER BY c.capability_id;
DECLARE @more bit = CASE WHEN (SELECT COUNT(*) FROM @caps) > @page THEN 1 ELSE 0 END;
IF @more = 1 DELETE FROM @caps WHERE capability_id = (SELECT MAX(capability_id) FROM @caps);
DECLARE @last nvarchar(200) = (SELECT MAX(capability_id) FROM @caps);
DECLARE @scenarios TABLE(
    capability_pk bigint NOT NULL,
    scenario_version_pk bigint NOT NULL,
    scenario_id nvarchar(200) COLLATE Latin1_General_100_BIN2 NOT NULL,
    digest varbinary(32) NULL,
    authority_version_pk bigint NULL,
    has_event bit NOT NULL,
    unresolved int NOT NULL,
    PRIMARY KEY(capability_pk, scenario_version_pk));
INSERT @scenarios(capability_pk, scenario_version_pk, scenario_id, digest, authority_version_pk, has_event, unresolved)
SELECT k.capability_pk, cs.scenario_version_pk, s.scenario_id, CONVERT(varbinary(32), sv.definition_digest), e.execution_authority_version_pk,
    CASE WHEN e.execution_authority_version_pk IS NULL THEN 0 ELSE 1 END,
    (SELECT COUNT(*) FROM model.scenario_input si WHERE si.scenario_version_pk = cs.scenario_version_pk AND si.contract_reference_state = N'UNRESOLVED')
      + CASE WHEN e.authority_reference_state = N'UNRESOLVED' THEN 1 ELSE 0 END
FROM @caps k
JOIN model.capability_scenario cs ON cs.capability_version_pk = k.version_pk
JOIN model.scenario s ON s.scenario_pk = cs.scenario_pk
JOIN model.scenario_version sv ON sv.scenario_version_pk = cs.scenario_version_pk
OUTER APPLY (SELECT TOP (1) x.execution_authority_version_pk, x.authority_reference_state FROM model.scenario_event x
             WHERE x.scenario_version_pk = cs.scenario_version_pk ORDER BY x.execution_authority_version_pk) e;
DECLARE @operations TABLE(
    authority_version_pk bigint NOT NULL,
    ordinal int NOT NULL,
    operation_id nvarchar(400) COLLATE Latin1_General_100_BIN2 NOT NULL,
    operation_kind nvarchar(60) COLLATE Latin1_General_100_BIN2 NOT NULL,
    port_id nvarchar(400) COLLATE Latin1_General_100_BIN2 NULL,
    target_id nvarchar(200) COLLATE Latin1_General_100_BIN2 NULL);
INSERT @operations(authority_version_pk, ordinal, operation_id, operation_kind, port_id, target_id)
SELECT eo.execution_authority_version_pk, eo.ordinal, eo.operation_id, eo.operation_kind,
    (SELECT TOP (1) p.port_id FROM model.operation_port_invocation opi
       JOIN model.port_version pv ON pv.port_version_pk = opi.port_version_pk JOIN model.port p ON p.port_pk = pv.port_pk
     WHERE opi.execution_operation_pk = eo.execution_operation_pk ORDER BY opi.port_version_pk),
    (SELECT TOP (1) ts.scenario_id FROM model.operation_scenario_invocation osi
       JOIN model.scenario_version tv ON tv.scenario_version_pk = osi.target_scenario_version_pk JOIN model.scenario ts ON ts.scenario_pk = tv.scenario_pk
     WHERE osi.execution_operation_pk = eo.execution_operation_pk ORDER BY osi.target_scenario_version_pk)
FROM model.execution_operation eo
WHERE eo.execution_authority_version_pk IN (SELECT DISTINCT authority_version_pk FROM @scenarios WHERE authority_version_pk IS NOT NULL);
SELECT (SELECT CASE WHEN @more = 1 THEN @last END AS next, @model AS model,
    JSON_QUERY(COALESCE((
        SELECT k.capability_id AS id, k.namespace_id AS namespace, LOWER(CONVERT(varchar(64), k.digest, 2)) AS digest,
            JSON_QUERY(COALESCE((
                SELECT x.scenario_id AS id, LOWER(CONVERT(varchar(64), x.digest, 2)) AS digest, x.has_event AS event, x.unresolved,
                    JSON_QUERY(COALESCE((
                        SELECT o.operation_id AS id, o.operation_kind AS kind, o.port_id AS port, o.target_id AS target
                        FROM @operations o WHERE o.authority_version_pk = x.authority_version_pk
                        ORDER BY o.ordinal FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS operations
                FROM @scenarios x WHERE x.capability_pk = k.capability_pk
                ORDER BY x.scenario_id FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS scenarios
        FROM @caps k ORDER BY k.capability_id
        FOR JSON PATH, INCLUDE_NULL_VALUES), N'[]')) AS capabilities
    FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) AS value;
