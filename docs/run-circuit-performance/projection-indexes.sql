-- Estate only. Live inventory 2cb9e95d already showed IX_model_sod_version_desc
-- covering the latest-definition lookup. Add the three missing leading keys only.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('model.identity_namespace')
 AND type IN (1,2) AND is_disabled=0 AND has_filter=0 AND is_hypothetical=0
 AND INDEX_COL('model.identity_namespace',index_id,1)='namespace_id')
 CREATE INDEX IX_projection_namespace ON model.identity_namespace(namespace_id)
 WITH (ONLINE=ON (WAIT_AT_LOW_PRIORITY (MAX_DURATION=1 MINUTES, ABORT_AFTER_WAIT=SELF)), MAXDOP=1)
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('model.semantic_object')
 AND type IN (1,2) AND is_disabled=0 AND has_filter=0 AND is_hypothetical=0
 AND INDEX_COL('model.semantic_object',index_id,1)='declared_id')
 CREATE INDEX IX_projection_declared_kind ON model.semantic_object(declared_id,object_kind)
 WITH (ONLINE=ON (WAIT_AT_LOW_PRIORITY (MAX_DURATION=1 MINUTES, ABORT_AFTER_WAIT=SELF)), MAXDOP=1)
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('model.semantic_object_definition')
 AND type IN (1,2) AND is_disabled=0 AND has_filter=0 AND is_hypothetical=0
 AND INDEX_COL('model.semantic_object_definition',index_id,1)='object_kind')
 CREATE INDEX IX_projection_definition_kind ON model.semantic_object_definition(object_kind) INCLUDE(semantic_object_pk,canonical_content_pk)
 WITH (ONLINE=ON (WAIT_AT_LOW_PRIORITY (MAX_DURATION=1 MINUTES, ABORT_AFTER_WAIT=SELF)), MAXDOP=1)
GO
SELECT OBJECT_NAME(i.object_id) table_name,i.name,INDEX_COL('model.'+OBJECT_NAME(i.object_id),i.index_id,1) first_key,
 INDEX_COL('model.'+OBJECT_NAME(i.object_id),i.index_id,2) second_key
FROM sys.indexes i WHERE i.object_id IN (OBJECT_ID('model.identity_namespace'),OBJECT_ID('model.semantic_object'),OBJECT_ID('model.semantic_object_definition'))
 AND i.type IN (1,2) ORDER BY table_name,i.name
