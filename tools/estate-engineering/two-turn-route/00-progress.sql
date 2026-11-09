/* 00 Read independently committed progress. Estate database sidefx. ov3-two-turn-route-20261108.1.
Run separately. Earlier successful units stay committed; no whole-packet transaction. */
SET NOCOUNT ON; SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'TWO_TURN_REQUIRES_SIDEFX',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),@repair nvarchar(200)=N'ov3-two-turn-route-20261108.1';
IF @estate IS NULL THROW 51000,N'TWO_TURN_ESTATE_REQUIRED',1;
SELECT N'02-install-tool-selection.sql' script,N'analysis.objective_tool_selection_v1' object_name,CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),CASE WHEN LEFT(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_tool_selection_v1')),5)=N'ALTER' THEN STUFF(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_tool_selection_v1')),1,5,N'CREATE') ELSE OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_tool_selection_v1')) END))=0xe55ebff633e3e3527e4569574ea3a9837a863aa57d87f85d08b668b7b0c6b920 THEN N'EXACT_MODULE_PRESENT' ELSE N'INSTALL_OR_REVIEW' END status;
SELECT N'03-activate-controller.sql' script,N'analysis.objective_agent_step_typed_v1' object_name,CASE WHEN HASHBYTES('SHA2_256',CONVERT(varbinary(max),CASE WHEN LEFT(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),5)=N'ALTER' THEN STUFF(OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')),1,5,N'CREATE') ELSE OBJECT_DEFINITION(OBJECT_ID(N'analysis.objective_agent_step_typed_v1')) END))=0xb6507cf735ed8ab32864f295339e1bd128ecdf64b242edfe6a22092ec74f8534 THEN N'EXACT_MODULE_PRESENT' ELSE N'INSTALL_OR_REVIEW' END status;
SELECT N'No operational acceptance claimed' qualification;
