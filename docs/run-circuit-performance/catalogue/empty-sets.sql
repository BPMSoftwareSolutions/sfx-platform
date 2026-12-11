-- Forward update for the first installation. A capability can have no named
-- dispatch, providers or coverage. Represent each empty result as a JSON array.
DECLARE @s nvarchar(max)=OBJECT_DEFINITION(OBJECT_ID('analysis.circuit_detail_sets'))
IF @s IS NULL OR HASHBYTES('SHA2_256',@s)<>0xae94267272eb4913b63e52d05089c0df38e644aa18d7ec4674116243f3bdbe22
 THROW 50001,'DRAWING_SETS_CHANGED',1;
SET @s=STUFF(@s,1,6,N'ALTER')
SET @s=REPLACE(@s,N',@rd_json,0)',N',COALESCE(@rd_json,N''[]''),0)')
EXEC sys.sp_executesql @s
