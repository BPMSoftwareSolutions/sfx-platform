-- The 50 tables enrolled at version 7337 all retained changes since 7086.
-- Recheck coverage and retention before using this dated query for another interval.
SELECT CHANGE_TRACKING_CURRENT_VERSION() AS ver,COUNT(*) AS tracked,
 MAX(CHANGE_TRACKING_MIN_VALID_VERSION(object_id)) AS oldest_required FROM sys.change_tracking_tables
GO
SELECT 'model.capability' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[capability],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.capability_root_scenario' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[capability_root_scenario],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.capability_scenario' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[capability_scenario],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.capability_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[capability_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.contract' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[contract],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.contract_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[contract_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.estate_capability' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[estate_capability],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.estate_definition' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[estate_definition],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.execution_authority' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[execution_authority],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.execution_authority_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[execution_authority_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.execution_operation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[execution_operation],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.feature_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[feature_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.fixture' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[fixture],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.identity_namespace' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[identity_namespace],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.mechanic_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[mechanic_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.operation_mechanic' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[operation_mechanic],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.operation_port_invocation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[operation_port_invocation],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.operation_scenario_invocation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[operation_scenario_invocation],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.operation_state_projection' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[operation_state_projection],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.operation_transformation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[operation_transformation],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.outcome_variant' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[outcome_variant],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.port' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[port],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.port_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[port_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.provider' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[provider],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.provider_capability_implementation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[provider_capability_implementation],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.provider_definition' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[provider_definition],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.provider_mechanic_implementation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[provider_mechanic_implementation],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.provider_profile' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[provider_profile],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.provider_profile_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[provider_profile_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.provider_slot' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[provider_slot],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.provider_slot_operation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[provider_slot_operation],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.scenario' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[scenario],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.scenario_event' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[scenario_event],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.scenario_input' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[scenario_input],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.scenario_outcome' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[scenario_outcome],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.scenario_outcome_contract' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[scenario_outcome_contract],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.scenario_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[scenario_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.schema_object' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[schema_object],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.semantic_object' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[semantic_object],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.semantic_object_definition' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[semantic_object_definition],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.transformation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[transformation],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.transformation_expression_child' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[transformation_expression_child],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.transformation_expression_node' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[transformation_expression_node],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.transformation_root' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[transformation_root],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'model.transformation_version' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [model].[transformation_version],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'source.content_object' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [source].[content_object],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'source.estate_model' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [source].[estate_model],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'source.source_appearance' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [source].[source_appearance],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'source.source_lineage' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [source].[source_lineage],7304) c HAVING COUNT_BIG(*)>0
UNION ALL
SELECT 'source.source_observation' AS table_name,COUNT_BIG(*) AS changed_keys,MAX(SYS_CHANGE_VERSION) AS latest
FROM CHANGETABLE(CHANGES [source].[source_observation],7304) c HAVING COUNT_BIG(*)>0
