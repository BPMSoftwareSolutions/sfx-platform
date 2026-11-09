-- Q12 Declared outcome in the model tables, per selected capability version: root scenario,
-- outcome contract and outcome_variant rows by classification. bind_precheck applies the
-- count rules of the in-progress analysis.objective_outcome_contract_v1 'bind' phase
-- (tools/estate-engineering/outcome-contract/inputs/outcome.sql): one root scenario, one
-- outcome contract, at least one outcome_variant row. It does not repeat the schema-digest check.
-- Database: estate copy or live sidefx. Read-only.
SET NOCOUNT ON;
DECLARE @estate bigint = (SELECT estate_model_pk FROM source.current_model WHERE singleton_id = 1);
WITH cap AS (
  SELECT cv.capability_version_pk, c.capability_id
  FROM analysis.v_selected_semantic_definition v
  JOIN model.capability_version cv ON cv.semantic_object_definition_pk = v.semantic_object_definition_pk
  JOIN model.capability c ON c.capability_pk = cv.capability_pk
  WHERE v.estate_model_pk = @estate
),
root AS (
  SELECT r.capability_version_pk, COUNT(*) AS roots, MAX(cs.scenario_version_pk) AS scenario_version_pk
  FROM model.capability_root_scenario r
  JOIN model.capability_scenario cs ON cs.capability_version_pk = r.capability_version_pk AND cs.scenario_pk = r.scenario_pk
  GROUP BY r.capability_version_pk
)
SELECT cap.capability_id, cap.capability_version_pk,
       ISNULL(root.roots, 0) AS root_scenarios,
       root.scenario_version_pk,
       oc.outcome_contracts, oc.contract_id,
       ov.variant_rows, ov.success_rows, ov.failure_rows, ov.other_rows, ov.unclassified_rows, ov.success_variant_ids,
       CASE WHEN ISNULL(root.roots, 0) <> 1 THEN 'OUTCOME_ROOT_CONTRACT_NOT_UNIQUE'
            WHEN oc.outcome_contracts <> 1 THEN 'OUTCOME_CONTRACT_NOT_UNIQUE'
            WHEN oc.contract_id IS NULL OR ov.variant_rows = 0 THEN 'OUTCOME_DECLARATION_INCOMPLETE'
            WHEN ov.success_rows = 0 THEN 'NO_SUCCESS_VARIANT'
            ELSE 'BINDABLE' END AS bind_precheck
FROM cap
LEFT JOIN root ON root.capability_version_pk = cap.capability_version_pk
OUTER APPLY (
  SELECT COUNT(*) AS outcome_contracts, MAX(c.contract_id) AS contract_id
  FROM model.scenario_outcome_contract soc
  JOIN model.contract_version cv ON cv.contract_version_pk = soc.contract_version_pk
  JOIN model.contract c ON c.contract_pk = cv.contract_pk
  WHERE soc.scenario_version_pk = root.scenario_version_pk
) oc
OUTER APPLY (
  SELECT COUNT(*) AS variant_rows,
         SUM(CASE WHEN o.classification = 'success' THEN 1 ELSE 0 END) AS success_rows,
         SUM(CASE WHEN o.classification = 'failure' THEN 1 ELSE 0 END) AS failure_rows,
         SUM(CASE WHEN o.classification NOT IN ('success', 'failure') THEN 1 ELSE 0 END) AS other_rows,
         SUM(CASE WHEN o.classification IS NULL THEN 1 ELSE 0 END) AS unclassified_rows,
         STRING_AGG(CASE WHEN o.classification = 'success' THEN o.variant_id END, N',') AS success_variant_ids
  FROM model.outcome_variant o
  WHERE o.scenario_version_pk = root.scenario_version_pk
) ov
ORDER BY cap.capability_id;
