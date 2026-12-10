-- Keep the existing result set for callers of the map. The scenario reader takes the same
-- JSON through an output parameter so a caller can capture its own result with INSERT EXEC.
-- Require the exact reviewed definitions. The hashes are over SQL Server's UTF-16 bytes.
DECLARE @map nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_deck_observation_map')),
        @scene nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID(N'analysis.read_live_scenario_circuit'))
IF @map IS NULL OR HASHBYTES('SHA2_256',@map)<>0x9e1e16db6c43f8c50e0741201e86d4c8ad15dbc82f4cfef6b136bee6252c6276
 THROW 50001,'MAP_DEFINITION_CHANGED',1;
IF @scene IS NULL OR HASHBYTES('SHA2_256',@scene)<>0xc267dce70195e3f7f1d2d2d41f27f125786b7ea2ccd669502a7ed5e6edd40750
 THROW 50001,'SCENARIO_DEFINITION_CHANGED',1;
SET @map=STUFF(@map,1,6,N'ALTER')
SET @map=REPLACE(@map,N'@input nvarchar(max), @estate_model_pk bigint',
 N'@input nvarchar(max), @estate_model_pk bigint, @map_json nvarchar(max)=NULL OUTPUT, @emit_result bit=1')
SET @map=REPLACE(@map,N'SELECT (SELECT N''deck-observation-map.v1''',N'SET @map_json=(SELECT N''deck-observation-map.v1''')
SET @map=REPLACE(@map,N'FOR JSON PATH,WITHOUT_ARRAY_WRAPPER) AS value;',
 N'FOR JSON PATH,WITHOUT_ARRAY_WRAPPER); IF @emit_result=1 SELECT @map_json AS value;')
SET @scene=STUFF(@scene,1,6,N'ALTER')
DECLARE @start int=CHARINDEX(N'DECLARE @reading TABLE(value nvarchar(max));',@scene),
        @last nvarchar(100)=N'SELECT @map=value FROM @reading;'
IF @start=0 OR CHARINDEX(@last,@scene,@start)=0 OR CHARINDEX(N'SET @map_json=',@map)=0
 THROW 50001,'PROJECTION_SOURCE_MISMATCH',1;
SET @scene=STUFF(@scene,@start,CHARINDEX(@last,@scene,@start)+LEN(@last)-@start,
 N'EXEC analysis.read_deck_observation_map @input=@mapInput,@estate_model_pk=@estate_model_pk,@map_json=@map OUTPUT,@emit_result=0;')
BEGIN TRANSACTION
BEGIN TRY
 EXEC sys.sp_executesql @map
 EXEC sys.sp_executesql @scene
 COMMIT
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK;
 THROW;
END CATCH
