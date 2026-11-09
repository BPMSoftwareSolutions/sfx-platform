CREATE OR ALTER PROCEDURE analysis.capability_composition_scaffold
 @input nvarchar(max),@estate_model_pk bigint=NULL,@result nvarchar(max)=NULL OUTPUT,@emit bit=1
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 -- Capability composition, executable scaffold. Input capability-scaffold-request.v1:
 -- {capabilityId, feature, contracts, sampleInput?, procedureName?}.
 -- Composes a new capability whose mechanic is the executable scaffold: it returns the declared outcome contract
 -- (and success variant) and echoes its input. Its proof is the outcome envelope: called with sampleInput (default {})
 -- the outcome carries contractId equal to the outcome contract. The scaffold is ready to build and to answer its
 -- first call before any domain logic exists; each later customization replaces one altitude and assembles again,
 -- so a failure names the altitude that introduced it. Output capability-candidate.v1. Reads; writes nothing.
 DECLARE @estate bigint=COALESCE(@estate_model_pk,(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1));
 DECLARE @ok bit=CASE WHEN @input IS NOT NULL AND ISJSON(@input)=1 AND LEFT(LTRIM(@input),1)=N'{' THEN 1 ELSE 0 END;
 DECLARE @cap nvarchar(400)=CASE WHEN @ok=1 THEN NULLIF(LTRIM(RTRIM(JSON_VALUE(@input,'$.capabilityId'))),N'') END;
 DECLARE @outId nvarchar(400)=CASE WHEN @ok=1 THEN ISNULL(NULLIF(JSON_VALUE(@input,'$.contracts.output.contractId'),N''),@cap+N'.v1') END;
 DECLARE @sample nvarchar(max)=CASE WHEN @ok=1 THEN ISNULL(JSON_QUERY(@input,'$.sampleInput'),N'{}') END;
 DECLARE @req nvarchar(max)=(SELECT @cap AS capabilityId,JSON_QUERY(CASE WHEN @ok=1 THEN JSON_QUERY(@input,'$.feature') END) AS feature,
   JSON_QUERY(CASE WHEN @ok=1 THEN JSON_QUERY(@input,'$.contracts') END) AS contracts,
   JSON_QUERY((SELECT CASE WHEN @ok=1 THEN NULLIF(JSON_VALUE(@input,'$.procedureName'),N'') END AS procedureName FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS mechanic,
   JSON_QUERY((SELECT JSON_QUERY((SELECT N'scaffold-envelope' AS name,JSON_QUERY(@sample) AS [input],N'$.contractId' AS expectPath,@outId AS expectEquals
     FOR JSON PATH)) AS cases FOR JSON PATH,WITHOUT_ARRAY_WRAPPER)) AS proof
  FOR JSON PATH,WITHOUT_ARRAY_WRAPPER);
 IF @ok=0 SET @req=N'{}';
 EXEC analysis.capability_composition_assemble @input=@req,@estate_model_pk=@estate,@result=@result OUTPUT,@emit=0;
 SET @result=JSON_MODIFY(JSON_MODIFY(@result,'$.contractId',N'capability-candidate.v1'),'$.scaffoldOrigin',N'executable-scaffold');
 IF @emit=1 SELECT @result AS value;
END;
