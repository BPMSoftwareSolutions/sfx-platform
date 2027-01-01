/* One-time estate installation in sidefx. Removes runtime work; adds none.
   Prior completed requests and source revisions remain retained. */
SET NOCOUNT ON; SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'REMOVE_STATE_REVALIDATION_REQUIRES_SIDEFX',1;
DECLARE @source nvarchar(max)=CASE WHEN LEFT(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),5)=N'ALTER' THEN STUFF(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),1,5,N'CREATE') ELSE OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) END;
DECLARE @current binary(32)=HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source));
IF @current=0x235a9001644f1bfa8b72a645e0f7b0a3508a6fee39a9bf8f48caec0ccb47ec31 BEGIN SELECT N'ALREADY_APPLIED' status; RETURN; END;
IF @current IS NULL OR @current<>0xb6a1c167b724165cc8744c41c6ebf6dedd80b0cf85ae42070ab8affc45cfa08a THROW 51000,N'REMOVE_STATE_REVALIDATION_SOURCE_REVISION_DIFFERS',1;
SET @source=REPLACE(@source,N' EXEC analysis.objective_loop_state_assert_v1 @keys=N''["oag_stack"]'';
',N'');
SET @source=REPLACE(@source,N' DECLARE @frameKeys nvarchar(max)=(SELECT N''[''+ISNULL(STRING_AGG(CONVERT(nvarchar(max),N''"''+STRING_ESCAPE(N''oag_''+s.value+N''_''+n.n,''json'')+N''"''),N'',''),N'''')+N'']''
  FROM OPENJSON(@stack) s CROSS JOIN @names n);
 EXEC analysis.objective_loop_state_assert_v1 @keys=@frameKeys;
',N'');
DECLARE @bytes varbinary(max)=CONVERT(varbinary(max),CONVERT(varchar(max),@source COLLATE Latin1_General_100_BIN2_UTF8));
DECLARE @digest binary(32)=HASHBYTES('SHA2_256',@bytes);
BEGIN TRY
 BEGIN TRANSACTION;
 IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@digest)
  INSERT source.content_object(content_digest,content_bytes,byte_length) VALUES(@digest,@bytes,DATALENGTH(@bytes));
 SET @source=STUFF(@source,1,6,N'ALTER');
 EXEC sys.sp_executesql @source;
 DECLARE @profile nvarchar(max);
 SELECT @profile=JSON_QUERY(definition_json,'$.semantics') FROM analysis.v_selected_semantic_definition
 WHERE estate_model_pk=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1)
  AND object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE' AND namespace_id=N'sidefx:objective-control'
  AND declared_id=N'ov3-typed-loop-20261108.1.activation.1';
 IF @profile IS NOT NULL
 BEGIN
  SET @profile=JSON_MODIFY(@profile,'$.stateStorage.readIntegrity',N'Per-phase state assertion removed by owner instruction; existing state storage is unchanged.');
  EXEC model.declare_semantic_object @object_kind=N'OBJECTIVE_LOOP_CONTROL_PROFILE',@namespace_id=N'sidefx:objective-control',
   @declared_id=N'ov3-typed-loop-20261108.1.activation.1',@semantics_json=@profile;
 END;
 INSERT model.engineering_change(change_id,change_kind,mode,disposition,source_digest,note,object_name,object_type,after_digest,capability_id,evidence_kind,evidence_ref,changed_at)
 VALUES(NEWID(),N'engineering-change',N'commit',N'COMMITTED',@digest,N'Remove added per-phase state revalidation; no replacement runtime policy.',
 N'analysis.objective_agent_step_typed_v1',N'PROCEDURE',0x235a9001644f1bfa8b72a645e0f7b0a3508a6fee39a9bf8f48caec0ccb47ec31,N'request-capability-from-objective-v3',N'writer',N'ov3-remove-state-revalidation-20261109.1',SYSUTCDATETIME());
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
SELECT N'STATE_REVALIDATION_REMOVED' status,N'02-readback.sql' next_script;
