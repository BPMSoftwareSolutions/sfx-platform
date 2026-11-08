-- Q07: sidefx. Retained contract bytes, authority and CURRENT source comparison.
SET NOCOUNT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,'INSPECTION_REQUIRES_SIDEFX',1;
DECLARE @docs TABLE(capability_id nvarchar(400),digest binary(32));
INSERT @docs VALUES
(N'promote-stored-procedure-capability',0x805050d0e0d666972b3305c9b192e886ff907cb541e4392f2b87b61537077122),
(N'compile-capability-dsl',0x55ccc6fe391ea30301ab0dc1c04972139658a7631071f004bd52051c623d2a3f),
(N'apply-declared-change',0x271e57192201a0030e9a73ed3e60e2adf1843d3fbd1429ed1f07fec487c65255),
(N'start-workflow-run',0x87fdd47818cb5ffd23e3a705a00d561d9b07f0b310bd0a5f885fdac0b1d87f03),
(N'model-declare-semantic-object',0x257d028f9fe5bec09e1009f6abe0239db9b50ee5c2dead57231060bab9a51b87),
(N'read-harness-authoring-state',0xafaad11c348acfda726f0c5b31a4b40cbc895ee132a02a3551357292f266ff82),
(N'read-flight-closure',0x00cee44345b8b6514b8775f0c006fa62f1677b86175cd6c6d6b026b00c030258),
(N'plan-capability-flight',0xd0e3f28b757b0c2c7eaa7398e52c0e503b199e09d3b196d23ddc434164835e20);
SELECT 'Q07.1' query_id,e.capability_id,'sha256:'+LOWER(CONVERT(varchar(64),e.digest,2)) expected_digest,
 CASE WHEN c.content_object_pk IS NULL THEN 'MISSING' WHEN HASHBYTES('SHA2_256',c.content_bytes)=e.digest THEN 'MATCH' ELSE 'MISMATCH' END byte_check,
 CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) document
FROM @docs e LEFT JOIN source.content_object c ON c.content_digest=e.digest;
SELECT 'Q07.2' query_id,e.capability_id,JSON_VALUE(j.value,'$.id') contract_id,JSON_QUERY(j.value,'$.schema') schema_json
FROM @docs e JOIN source.content_object c ON c.content_digest=e.digest CROSS APPLY OPENJSON(CONVERT(nvarchar(max),CONVERT(varchar(max),c.content_bytes) COLLATE Latin1_General_100_BIN2_UTF8),'$.contracts')j;
SELECT 'Q07.3' query_id,'sha256:721bd89b7e131994839b36a884d82053e4c0049f4ec5e96c1a8aaa7783d99e04' authority_digest,
 CASE WHEN HASHBYTES('SHA2_256',content_bytes)=content_digest THEN 'MATCH' ELSE 'MISMATCH' END byte_check,
 CONVERT(nvarchar(max),CONVERT(varchar(max),content_bytes) COLLATE Latin1_General_100_BIN2_UTF8) authority
FROM source.content_object WHERE content_digest=0x721bd89b7e131994839b36a884d82053e4c0049f4ec5e96c1a8aaa7783d99e04;
-- These source hashes use UTF-8, as defined by analysis.fv_object_definition_digest.
DECLARE @modules TABLE(object_name nvarchar(400),expected_digest binary(32));
INSERT @modules VALUES(N'analysis.capability_draft_compose',0x36d486fc8259cfff4ced99178acdd288bc36fb07df4b213596e5cb441be912ad),(N'analysis.perform_stored_procedure_promotion',0xf650fd388f4de4f5d6cfade9274e19408e35d8bfd8640ce04cd8d0092f8e1bae);
SELECT 'Q07.4' query_id,e.object_name,'sha256:'+LOWER(CONVERT(varchar(64),e.expected_digest,2)) expected_digest,
 'sha256:'+LOWER(CONVERT(varchar(64),h.digest,2)) current_digest,
 CASE WHEN m.definition IS NULL THEN 'UNAVAILABLE' WHEN h.digest=e.expected_digest THEN 'MATCH' ELSE 'CURRENT_REVISION_DIFFERS_USE_HISTORICAL_RUN_BODY_Q08' END comparison,m.definition current_definition
FROM @modules e LEFT JOIN sys.sql_modules m ON m.object_id=OBJECT_ID(e.object_name)
CROSS APPLY(SELECT HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),m.definition COLLATE Latin1_General_100_BIN2_UTF8))) digest)h;
-- Inspect actual text: drafter reads base tables/does not change estate; promoter prepare/register/
-- author/prove/return, resultSets ordinal=1, proof input presence label versus actual nested proof.
-- SQL text inspection establishes implementation semantics, not execution of every branch.
