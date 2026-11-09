CREATE PROCEDURE analysis.objective_handoff_assert_v1
 @prior nvarchar(max),@next nvarchar(max)
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 IF analysis.objective_loop_canonical_json_v1(@prior,0) IS NULL OR analysis.objective_loop_canonical_json_v1(@next,0) IS NULL
  THROW 51000,N'OBJECTIVE_HANDOFF_INVALID_JSON',1;
 IF EXISTS(SELECT 1 FROM (VALUES(@prior),(@next)) d(j) WHERE LEFT(LTRIM(j),1)<>N'{' OR (SELECT COUNT(*) FROM OPENJSON(j))<>4
  OR EXISTS(SELECT 1 FROM OPENJSON(j) WHERE NOT (([key] IN(N'requestId',N'contractRevision') AND type=1 AND NULLIF(value,N'') IS NOT NULL)
   OR ([key]=N'fixed' AND type=5) OR ([key]=N'remaining' AND type=4))))
  THROW 51000,N'OBJECTIVE_HANDOFF_SCHEMA_INVALID',1;
 IF ISNULL(JSON_VALUE(@prior,'$.contractRevision'),N'')=N'' OR ISNULL(JSON_VALUE(@prior,'$.contractRevision'),N'')<>ISNULL(JSON_VALUE(@next,'$.contractRevision'),N'')
  OR ISNULL(JSON_VALUE(@prior,'$.requestId'),N'')<>ISNULL(JSON_VALUE(@next,'$.requestId'),N'')
  THROW 51000,N'OBJECTIVE_HANDOFF_REVISION_DRIFT',1;
 IF JSON_QUERY(@prior,'$.fixed') IS NULL OR JSON_QUERY(@next,'$.fixed') IS NULL OR JSON_QUERY(@prior,'$.remaining') IS NULL OR JSON_QUERY(@next,'$.remaining') IS NULL
  THROW 51000,N'OBJECTIVE_HANDOFF_SCOPE_REQUIRED',1;
 IF EXISTS(SELECT 1 FROM OPENJSON(@prior,'$.fixed') p WHERE NOT EXISTS(SELECT 1 FROM OPENJSON(@next,'$.fixed') n WHERE n.[key]=p.[key] COLLATE Latin1_General_100_BIN2 AND n.type=p.type AND n.value=p.value COLLATE Latin1_General_100_BIN2))
  THROW 51000,N'OBJECTIVE_HANDOFF_INVARIANT_CHANGED',1;
 IF EXISTS(SELECT 1 FROM OPENJSON(@next,'$.fixed') n WHERE NOT EXISTS(SELECT 1 FROM OPENJSON(@prior,'$.fixed') p WHERE p.[key]=n.[key] COLLATE Latin1_General_100_BIN2)
  AND NOT EXISTS(SELECT 1 FROM OPENJSON(@prior,'$.remaining') p WHERE p.type=1 AND p.value=n.[key] COLLATE Latin1_General_100_BIN2))
  THROW 51000,N'OBJECTIVE_HANDOFF_UNDECLARED_INVARIANT',1;
 IF EXISTS(SELECT 1 FROM OPENJSON(@next,'$.remaining') n WHERE n.type<>1 OR NOT EXISTS(SELECT 1 FROM OPENJSON(@prior,'$.remaining') p WHERE p.type=1 AND p.value=n.value COLLATE Latin1_General_100_BIN2))
  OR EXISTS(SELECT value COLLATE Latin1_General_100_BIN2 FROM OPENJSON(@next,'$.remaining') GROUP BY value COLLATE Latin1_General_100_BIN2 HAVING COUNT(*)>1)
  THROW 51000,N'OBJECTIVE_HANDOFF_VARIABILITY_EXPANDED',1;
 -- Removed decisions must be resolved, not merely omitted to make the metric look better.
 IF EXISTS(SELECT 1 FROM OPENJSON(@prior,'$.remaining') p WHERE NOT EXISTS(SELECT 1 FROM OPENJSON(@next,'$.remaining') n WHERE n.value=p.value COLLATE Latin1_General_100_BIN2)
  AND NOT EXISTS(SELECT 1 FROM OPENJSON(@next,'$.fixed') f WHERE f.[key]=p.value COLLATE Latin1_General_100_BIN2 AND f.type<>0 AND NULLIF(f.value,N'') IS NOT NULL))
  THROW 51000,N'OBJECTIVE_HANDOFF_UNRESOLVED_DECISION_DROPPED',1;
END;
