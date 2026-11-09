/* 08 Read retained structural indicators; no run admission
Estate database sidefx. Execute separately; never wrap the packet in an outer transaction.
ov3-structured-objective-20261108.1. Previously committed work remains intact. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'sidefx' THROW 51000,N'OBJECTIVE_REPAIR_REQUIRES_SIDEFX',1;
DECLARE @estate bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1);
IF @estate IS NULL THROW 51000,N'OBJECTIVE_REPAIR_ESTATE_REQUIRED',1;
DECLARE @repair nvarchar(200)=N'ov3-structured-objective-20261108.1',@profileId nvarchar(400)=N'ov3-typed-loop-20261108.1.activation.1';
DECLARE @conversation nvarchar(64)=N'c70a85e0-72a4-4980-8cb7-f5f74b7fb640';
EXEC analysis.read_objective_contract_indicators_v1 @conversation_id=@conversation;
