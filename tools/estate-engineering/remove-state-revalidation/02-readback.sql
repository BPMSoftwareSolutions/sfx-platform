-- Independent one-time installation readback. No objective request is admitted.
SET NOCOUNT ON;
DECLARE @source nvarchar(max)=CASE WHEN LEFT(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),5)=N'ALTER' THEN STUFF(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),1,5,N'CREATE') ELSE OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) END;
SELECT CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source))=0x235a9001644f1bfa8b72a645e0f7b0a3508a6fee39a9bf8f48caec0ccb47ec31
 THEN N'EXACT_READBACK_PASSED_NATIVE_LATENCY_PENDING' ELSE N'REVISION_DIFFERS' END status,
 N'sha256:'+LOWER(CONVERT(varchar(64),HASHBYTES('SHA2_256',CONVERT(varbinary(max),@source)),2)) definition_digest,
 CASE WHEN CHARINDEX(N'objective_loop_state_assert_v1',@source)=0 THEN 0 ELSE 1 END contains_state_assertion_call;
