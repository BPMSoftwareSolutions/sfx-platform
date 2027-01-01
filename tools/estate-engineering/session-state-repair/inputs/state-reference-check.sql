IF OBJECT_ID(N'analysis.objective_loop_state_reference_v1',N'U') IS NULL
 THROW 51000,N'LOOP_STATE_REPAIR_RUN_02_CREATE_STATE_REFERENCE',1;
DECLARE @tableId int=OBJECT_ID(N'analysis.objective_loop_state_reference_v1');
IF (SELECT COUNT(*) FROM sys.columns WHERE object_id=@tableId)<>3
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=@tableId AND name=N'session_id' AND TYPE_NAME(user_type_id)=N'uniqueidentifier' AND is_nullable=0 AND is_computed=0)
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=@tableId AND name=N'state_key' AND TYPE_NAME(user_type_id)=N'nvarchar' AND max_length=240 AND collation_name=N'Latin1_General_100_BIN2' AND is_nullable=0 AND is_computed=0)
 OR NOT EXISTS(SELECT 1 FROM sys.columns WHERE object_id=@tableId AND name=N'content_digest' AND TYPE_NAME(user_type_id)=N'binary' AND max_length=32 AND is_nullable=0 AND is_computed=0)
 OR NOT EXISTS(SELECT 1 FROM sys.indexes i WHERE i.object_id=@tableId AND i.is_primary_key=1 AND i.type=1 AND i.is_disabled=0
  AND INDEX_COL(N'analysis.objective_loop_state_reference_v1',i.index_id,1)=N'session_id'
  AND INDEX_COL(N'analysis.objective_loop_state_reference_v1',i.index_id,2)=N'state_key'
  AND INDEX_COL(N'analysis.objective_loop_state_reference_v1',i.index_id,3) IS NULL)
 THROW 51000,N'LOOP_STATE_REPAIR_STATE_REFERENCE_SCHEMA_CONFLICT',1;
