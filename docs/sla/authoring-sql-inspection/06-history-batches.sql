-- Q06: sidefx. Pin the original 29-slot manifest and its 17 retained batch revisions.
SET NOCOUNT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,'INSPECTION_REQUIRES_SIDEFX',1;
DROP TABLE IF EXISTS #batch;
DECLARE @manifest nvarchar(max)=(SELECT CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) FROM source.content_object WHERE content_digest=0x1d3ccfbd54ee5e24f7119dba427bcdd6c90a48fe7cad90ea2fd338d56ef01e30);
IF ISNULL(ISJSON(@manifest),0)<>1 THROW 51000,'HISTORY_MANIFEST_UNAVAILABLE',1;
SELECT 'Q06.1' query_id,(SELECT COUNT(*) FROM OPENJSON(@manifest,'$.batches')) planned_batches,JSON_QUERY(@manifest,'$.request') original_request,@manifest manifest;
DECLARE @expected TABLE(sheet nvarchar(20),batch_key nvarchar(12),digest binary(32),expected_rows int,PRIMARY KEY(sheet,batch_key));
INSERT @expected VALUES
(N'admissions',N'0001',0xc1208daa4ce6b562106ee08f328515fb92fc1ea69909bbd78ebb6bcd09d7edfc,500),
(N'admissions',N'0002',0x1d472e895fd112ca16a42c125bdc0accdb87654a3d9412036d78b353236b8c4d,313),
(N'lineage',N'0001',0xe249af6ffbd57bfa06a7d637fbe3e999e70318acafb9e0fa4bd7c1b6f2e3db4f,647),
(N'ops',N'0001',0xa0db28b0d9c00451625edf024904ec4ef2e292b6b1d7712cc5926b3dc699af44,1322),
(N'ops',N'0002',0x5f6edc0df279e1e594086c1dbe937d88ead7a8f68ad3bbce0207d478abe93d23,685),
(N'outcome',N'0001',NULL,NULL),
(N'runs',N'20261014',0xe291a20080a5e0a4c68c3c22e8581bbbf8df55bf96f1d7ef50b8ecc027f5a33d,3),
(N'runs',N'20261015',0x286ec43b9e30b2d5556a5741e0ecb0f1ec7dc0bbaadbbd8cae4e6a9e609ff08b,7),
(N'runs',N'20261016',0xae87288a07d9a64e6f401382c1dbe9162607c7cbf55cc70b9d72f17558367188,152),
(N'runs',N'20261017',0xf27213360135bd8288245041ff828af1819563451ddf6a2f03576a332218e9bd,16),
(N'runs',N'20261018',0x7576261ada892992896b0fcc2055ac4f7443f239b2301c0c6d0167e6a4dcfb41,49),
(N'runs',N'20261019',0x3e85bf7e3b481fb399e2efa4b6217bdce81d74980e5ebbd265364cbdb43c7c61,1586),
(N'runs',N'20261020',0x5dd8122ba736a4711a9441e1046bff2d52ecdd9651cab7aabbffd41a4abe76fd,2210),
(N'runs',N'20261021',0xcc89b76ac9bf0aed4eec4ba4c495769edb7b257ae750ceba746808ce8bc73dc0,451),
(N'runs',N'20261022',0xa776aa540530540bc16514bf4f91ae8fc2363a1966545c1e39958090dc02861d,1843),
(N'runs',N'20261023',0x09293ab9a63e690f0ed5175ffb1dd322f7b4e08fb6a1164d2e5d59aaffa259d3,1934),
(N'runs',N'20261024',NULL,NULL),
(N'runs',N'20261025',NULL,NULL),
(N'runs',N'20261026',0x18fac2432c1f039029851e117e2b1ef316f8753d4084da84c18758400486635d,4597),
(N'runs',N'20261027',0xf1a2e1ff6efdc7a39c67010641a1471e66c7b684979786657326c8877075cea9,2414),
(N'runs',N'20261028',NULL,NULL),
(N'runs',N'20261029',NULL,NULL),
(N'runs',N'20261030',NULL,NULL),
(N'runs',N'20261031',NULL,NULL),
(N'runs',N'20261103',NULL,NULL),
(N'runs',N'20261104',NULL,NULL),
(N'runs',N'20261105',NULL,NULL),
(N'runs',N'20261106',NULL,NULL),
(N'runs',N'20261107',NULL,NULL);
SELECT e.*,CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) body,
 CASE WHEN e.digest IS NULL THEN 'MISSING_AT_ORIGINAL_READ_SEE_Q08' WHEN c.content_object_pk IS NULL THEN 'SOURCE_MISSING' WHEN HASHBYTES('SHA2_256',c.content_bytes)=e.digest THEN 'MATCH' ELSE 'HASH_MISMATCH' END byte_check
INTO #batch FROM @expected e LEFT JOIN source.content_object c ON c.content_digest=e.digest;
SELECT 'Q06.2' query_id,b.sheet,b.batch_key,b.expected_rows,b.byte_check,JSON_VALUE(body,'$.rowCount') declared_rows,
 (SELECT COUNT(*) FROM OPENJSON(body,'$.rows')) actual_rows,JSON_VALUE(body,'$.builtAt') built_at,
 CASE WHEN b.digest IS NULL THEN 'HISTORICAL_MISSING' WHEN TRY_CONVERT(int,JSON_VALUE(body,'$.rowCount'))=expected_rows AND (SELECT COUNT(*) FROM OPENJSON(body,'$.rows'))=expected_rows THEN 'MATCH' ELSE 'ROW_COUNT_MISMATCH' END comparison
FROM #batch b ORDER BY sheet,batch_key;
SELECT 'Q06.3' query_id,COUNT(*) planned,COUNT(digest) pinned_retained,SUM(CASE WHEN digest IS NULL THEN 1 ELSE 0 END) missing_at_original_read,
 SUM(TRY_CONVERT(int,JSON_VALUE(body,'$.rowCount'))) declared_rows,SUM((SELECT_COUNT.n)) actual_rows
FROM #batch b CROSS APPLY(SELECT COUNT(*) n FROM OPENJSON(b.body,'$.rows')) SELECT_COUNT;
SELECT 'Q06.4' query_id,sheet,COUNT(*) retained_batches,SUM(TRY_CONVERT(int,JSON_VALUE(body,'$.rowCount'))) rows FROM #batch WHERE digest IS NOT NULL GROUP BY sheet;
SELECT 'Q06.5' query_id,j.value fixture_row FROM #batch b CROSS APPLY OPENJSON(b.body,'$.rows')j WHERE b.sheet=N'runs' AND b.batch_key=N'20261014';
SELECT 'Q06.6' query_id,JSON_VALUE(j.value,'$.compile_disposition') compile_disposition,COUNT(*) rows
FROM #batch b CROSS APPLY OPENJSON(b.body,'$.rows')j WHERE sheet=N'lineage' GROUP BY JSON_VALUE(j.value,'$.compile_disposition');
SELECT 'Q06.7' query_id,e.sheet,e.batch_key,CASE WHEN e.digest IS NULL THEN 'ORIGINALLY_MISSING' ELSE 'ORIGINALLY_RETAINED' END historical_status,
 a.registered_date current_registered_at,'sha256:'+LOWER(CONVERT(varchar(64),a.content_digest,2)) current_digest
FROM @expected e OUTER APPLY(SELECT TOP(1) content_digest,registered_date FROM model.content_artifact WHERE artifact_kind=(N'report-batch:ov3-authoring-insights-20261107:'+e.sheet+N':'+e.batch_key) COLLATE Latin1_General_100_BIN2 ORDER BY registered_date DESC,content_artifact_pk DESC)a;
DROP TABLE #batch;
