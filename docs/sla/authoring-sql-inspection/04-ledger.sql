-- Q04: sidefx. Original filter is changed_at >= from AND changed_at < to; NOT recorded_at.
SET NOCOUNT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,'INSPECTION_REQUIRES_SIDEFX',1;
DECLARE @from datetime2(7)='2026-10-07T00:00:00',@to datetime2(7)='2026-11-07T21:22:00';
SELECT 'Q04.1' query_id,COUNT(*) records,790 expected_records FROM model.engineering_change WHERE changed_at>=@from AND changed_at<@to;
WITH expected AS(SELECT * FROM(VALUES(N'capability-from-dsl',498),(N'engineering-change',262),(N'engineering-revision',26),(N'owner-sql',4))x(change_kind,expected)),actual AS(
 SELECT change_kind,COUNT(*) actual FROM model.engineering_change WHERE changed_at>=@from AND changed_at<@to GROUP BY change_kind)
SELECT 'Q04.2' query_id,COALESCE(e.change_kind,a.change_kind) change_kind,e.expected,a.actual,CASE WHEN e.expected=a.actual THEN 'MATCH' ELSE 'DIFFERENT_RECONCILE_HISTORICAL_Q08' END comparison FROM expected e FULL JOIN actual a ON a.change_kind=e.change_kind COLLATE DATABASE_DEFAULT;
SELECT 'Q04.3' query_id,engineering_change_pk,change_id,change_kind,mode,disposition,object_name,object_type,capability_id,flight_id,step_id,changed_at,recorded_at,
 'sha256:'+LOWER(CONVERT(varchar(64),source_digest,2)) source_digest,'sha256:'+LOWER(CONVERT(varchar(64),before_digest,2)) before_digest,'sha256:'+LOWER(CONVERT(varchar(64),after_digest,2)) after_digest,evidence_kind,evidence_ref,note
FROM model.engineering_change WHERE changed_at>=@from AND changed_at<@to ORDER BY changed_at DESC,engineering_change_pk DESC;
-- The original response (including installedNow as observed THEN) is in sfx-identity Q08.
-- Never recompute installedNow from today's modules and call it the historical observation.
