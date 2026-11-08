-- F05: objects explicitly referenced by the 11 retained capability documents in F01.2.
-- Database: sidefx. Inspection only; no procedure is executed.
SET NOCOUNT ON;
IF DB_NAME() <> N'sidefx' THROW 51000, 'INSPECTION_REQUIRES_SIDEFX', 1;
DECLARE @objects TABLE
(
    capability_id nvarchar(400),
    object_name nvarchar(400) COLLATE Latin1_General_100_CI_AS
);
INSERT INTO @objects (capability_id, object_name)
VALUES
    (N'analyze-financial-position', N'analysis.finance_position_analysis_step'),
    (N'analyze-financial-position-modules', N'analysis.finance_build_sim_model_request'),
    (N'analyze-financial-position-modules', N'analysis.finance_model_snapshot'),
    (N'analyze-financial-position-modules', N'analysis.finance_normalize_modules'),
    (N'analyze-financial-position-simulation', N'analysis.finance_fixture_fetch_fin15'),
    (N'analyze-financial-position-simulation', N'analysis.finance_fixture_fetch_rt1'),
    (N'analyze-financial-position-simulation', N'analysis.finance_fixture_fetch_166'),
    (N'analyze-financial-position-simulation', N'analysis.finance_normalize_modules'),
    (N'analyze-financial-position-simulation', N'analysis.finance_validate_from_evidence'),
    (N'fetch-financial-fundamentals', N'analysis.finance_fundamentals_fetch_step'),
    (N'generate-executive-financial-report', N'analysis.finance_executive_report_step'),
    (N'generate-executive-financial-report', N'analysis.finance_executive_report_review'),
    (N'generate-executive-financial-report', N'analysis.finance_executive_report_render'),
    (N'generate-executive-financial-report', N'analysis.finance_executive_report_validate'),
    (N'generate-executive-financial-report', N'analysis.finance_executive_report_validate_rules'),
    (N'generate-executive-financial-report', N'analysis.finance_executive_report_finish'),
    (N'normalize-financial-position', N'analysis.finance_position_normalize_step'),
    (N'read-financial-circuit-fanout', N'analysis.read_financial_circuit_fanout'),
    (N'read-yahoo-financial-statements', N'analysis.finance_statements_scrape_step'),
    (N'score-financial-performance', N'analysis.finance_fpa_score_step');

-- F05.1: independent source readback and source-history dates (not authoring durations).
SELECT
    'F05.1' AS query_id,
    target.capability_id,
    target.object_name,
    object.create_date,
    object.modify_date,
    'sha256:' + LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256',
        CONVERT(varbinary(max), CONVERT(varchar(max),
            module.definition COLLATE Latin1_General_100_BIN2_UTF8))), 2)) AS current_definition_digest,
    module.definition
FROM @objects AS target
LEFT JOIN sys.objects AS object ON object.object_id = OBJECT_ID(target.object_name)
LEFT JOIN sys.sql_modules AS module ON module.object_id = object.object_id
ORDER BY target.capability_id, target.object_name;

-- F05.2: object-linked changes, with exact capability-to-object association from the declaration.
-- A shared object can support more than one capability: deduplicate engineering_change_pk globally.
SELECT
    'F05.2' AS query_id,
    target.capability_id AS referencing_capability,
    change.engineering_change_pk,
    change.change_id,
    change.change_kind,
    change.object_name,
    change.mode,
    change.disposition,
    change.changed_at,
    change.note,
    change.flight_id,
    change.step_id,
    'sha256:' + LOWER(CONVERT(varchar(64), change.source_digest, 2)) AS source_digest,
    'sha256:' + LOWER(CONVERT(varchar(64), change.before_digest, 2)) AS before_digest,
    'sha256:' + LOWER(CONVERT(varchar(64), change.after_digest, 2)) AS after_digest
FROM @objects AS target
JOIN model.engineering_change AS change
    ON change.object_name COLLATE Latin1_General_100_CI_AS = target.object_name
ORDER BY target.capability_id, change.changed_at, change.engineering_change_pk;
