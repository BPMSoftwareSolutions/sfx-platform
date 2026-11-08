-- Q10: sidefx. Exact record identities, original obligations and untimed precedents.
SET NOCOUNT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,'INSPECTION_REQUIRES_SIDEFX',1;
SELECT 'Q10.1' query_id,a.content_artifact_pk,a.artifact_kind,a.registered_date,
 'sha256:'+LOWER(CONVERT(varchar(64),a.content_digest,2)) digest,
 CASE WHEN HASHBYTES('SHA2_256',c.content_bytes)=a.content_digest THEN 'MATCH' ELSE 'MISMATCH' END byte_check,
 CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body
FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
WHERE a.artifact_kind IN(N'objective-pursuit:348deb16-9c0a-4c7a-8c3a-3d8cf210f6c3',N'objective-pursuit:c49db847-14d0-4170-b681-c989c678d704') ORDER BY a.content_artifact_pk;
-- Every retained registration is shown. No latest-only selection hides corrections/revisions.
SELECT 'Q10.2' query_id,a.content_artifact_pk,a.artifact_kind,a.registered_date,
 CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) step_body
FROM model.content_artifact a JOIN source.content_object c ON c.content_digest=a.content_digest
WHERE a.artifact_kind LIKE N'flight-step:b956330c-25f2-480f-ae2b-6fe8fa3296b4#%'
 OR a.artifact_kind LIKE N'flight-step:ded3071f-78d4-4cdf-85ce-2b0b110ad8e4#%'
ORDER BY a.artifact_kind,a.registered_date,a.content_artifact_pk;
-- NOT_RUN has no proof of invocation even if the report's missing-attempt-array fallback says 1.
SELECT 'Q10.3' query_id,JSON_VALUE(x.body,'$.flightId') flight_id,JSON_VALUE(j.value,'$.stepId') step_id,JSON_VALUE(j.value,'$.status') status,
 JSON_QUERY(j.value,'$.result') exact_result,JSON_QUERY(j.value,'$.attempts') attempts
FROM source.content_object c CROSS APPLY(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body)x
CROSS APPLY OPENJSON(x.body,'$.steps')j
WHERE c.content_digest=0x8a8e5d018af031be1c36b0f3f90734cf05d1c77dfa0095c390f7a71cdef4b909;
