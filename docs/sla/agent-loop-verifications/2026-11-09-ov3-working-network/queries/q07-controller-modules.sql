-- Q07 Inventory of the OV3 controller modules: size, hard-stop count and runtime references to
-- governance records, for every analysis.objective* module in the estate copy.
-- Database: estate copy. Run against sidefx-v75-working and sidefx-v76-broken.
-- A count is the number of literal occurrences in OBJECT_DEFINITION (comments included).
-- Read-only.
SET NOCOUNT ON;
WITH m AS (
  SELECT s.name + N'.' + o.name AS module_name, o.type_desc,
         OBJECT_DEFINITION(o.object_id) AS def
  FROM sys.objects o JOIN sys.schemas s ON s.schema_id = o.schema_id
  WHERE s.name = N'analysis' AND (o.name LIKE N'objective[_]%' OR o.name LIKE N'read[_]objective[_]%')
    AND o.type IN ('P', 'FN', 'IF', 'TF', 'U'))
SELECT module_name, type_desc,
       LEN(def) AS definition_chars,
       LEN(def) - LEN(REPLACE(def, NCHAR(10), N'')) + 1 AS definition_lines,
       (LEN(def) - LEN(REPLACE(def, N'THROW', N''))) / 5 AS throw_count,
       (LEN(def) - LEN(REPLACE(def, N'HASHBYTES', N''))) / 9 AS hashbytes_count,
       (LEN(def) - LEN(REPLACE(def, N'OBJECTIVE_LOOP_CONTROL_PROFILE', N''))) / 30 AS control_profile_refs,
       (LEN(def) - LEN(REPLACE(def, N'OBJECTIVE_CONTRACT_SCHEMA', N''))) / 25 AS contract_schema_refs,
       (LEN(def) - LEN(REPLACE(def, N'MODEL_SELECTION', N''))) / 15 AS model_selection_refs,
       (LEN(def) - LEN(REPLACE(def, N'REPAIR_CANDIDATE', N''))) / 16 AS repair_candidate_refs,
       (LEN(def) - LEN(REPLACE(def, N'_REPAIR''', N''))) / 8 AS repair_record_kind_refs,
       (LEN(def) - LEN(REPLACE(def, N'sidefx:objective-control', N''))) / 24 AS objective_control_namespace_refs,
       (LEN(def) - LEN(REPLACE(def, N'minimumConfidence', N''))) / 17 AS minimum_confidence_refs,
       (LEN(def) - LEN(REPLACE(def, N'ask-system-one', N''))) / 14 AS ask_system_one_refs,
       (LEN(def) - LEN(REPLACE(def, N'ask-model', N''))) / 9 AS ask_model_refs,
       LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', CONVERT(varbinary(max), def)), 2)) AS definition_sha256_utf16le
FROM m
ORDER BY module_name;
