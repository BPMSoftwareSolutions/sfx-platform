SELECT USER_NAME() AS operator_name, CHANGE_TRACKING_CURRENT_VERSION() AS version,
 HAS_PERMS_BY_NAME(DB_NAME(),'DATABASE','VIEW DATABASE STATE') AS can_measure
GO
SELECT SCHEMA_NAME(t.schema_id) AS schema_name,t.name FROM sys.change_tracking_tables c JOIN sys.tables t ON t.object_id=c.object_id
GO
SELECT p.name,dp.permission_name,dp.state_desc,OBJECT_NAME(dp.major_id) AS object_name
FROM sys.database_permissions dp JOIN sys.database_principals p ON p.principal_id=dp.grantee_principal_id
WHERE dp.major_id IN (OBJECT_ID('analysis.read_live_scenario_circuit'),OBJECT_ID('analysis.read_capability_details_document'))
GO
SELECT name,type_desc FROM sys.database_principals WHERE name LIKE '%read%' OR name LIKE '%kernel%'
GO
SELECT name FROM sys.objects WHERE name LIKE '%drawing%' OR name LIKE '%declaration_generation%' OR name LIKE '%circuit_cache%'
