 IF @installed IS NULL OR @installed NOT IN ('a5c9a6dd5ac9fbf8d14c634cda484663ac9569bb1b7daf610071cdeecb3fbad3',@expectedDocument)
  THROW 51000,N'LOOP_REPAIR_CAPABILITY_REVISION_CHANGED_PRESERVE_CURRENT_WORK',1;
 IF @installed<>@expectedDocument AND EXISTS(
  SELECT 1 FROM OPENJSON(@preserved) WITH(kind nvarchar(64),namespace nvarchar(400),id nvarchar(400),digest varchar(64)) p
  OUTER APPLY(SELECT COUNT_BIG(*) n,MIN(LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),CONVERT(varchar(max),d.definition_json COLLATE Latin1_General_100_BIN2_UTF8))),2))) digest
   FROM analysis.v_selected_semantic_definition d WHERE d.estate_model_pk=@estate AND d.object_kind=p.kind COLLATE Latin1_General_100_BIN2
    AND d.namespace_id=p.namespace COLLATE Latin1_General_100_BIN2 AND d.declared_id=p.id COLLATE Latin1_General_100_BIN2) live
  WHERE live.n<>1 OR live.digest<>p.digest)
  THROW 51000,N'LOOP_REPAIR_LIVE_BINDING_CHANGED_REFRESH_CANDIDATE_PRESERVE_WORK',1;
