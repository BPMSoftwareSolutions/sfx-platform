CREATE PROCEDURE analysis.objective_loop_state_assert_v1 @keys nvarchar(max)
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 IF ISNULL(ISJSON(@keys),0)<>1 OR LEFT(LTRIM(@keys),1)<>N'['
  THROW 51000,N'LOOP_STATE_KEY_LIST_INVALID',1;
 IF EXISTS(SELECT 1 FROM OPENJSON(@keys) WHERE type<>1 OR DATALENGTH(value)>240 OR value NOT LIKE N'oag[_]%')
  THROW 51000,N'LOOP_STATE_KEY_OUTSIDE_CONTROLLER_FRAME',1;
 DECLARE @raw sql_variant=SESSION_CONTEXT(N'ov3-loop-state-v1');
 IF @raw IS NULL RETURN;
 IF SQL_VARIANT_PROPERTY(@raw,'BaseType')<>N'uniqueidentifier'
  THROW 51000,N'LOOP_STATE_SESSION_ID_INVALID',1;
 DECLARE @session uniqueidentifier=CONVERT(uniqueidentifier,@raw);
 -- Missing optional keys are allowed. Existing references must resolve exactly.
 IF EXISTS(SELECT 1 FROM OPENJSON(@keys) k
  JOIN analysis.objective_loop_state_reference_v1 r ON r.session_id=@session AND r.state_key=k.value COLLATE Latin1_General_100_BIN2
  WHERE (SELECT COUNT_BIG(*) FROM source.content_object co WHERE co.content_digest=r.content_digest
   AND co.content_bytes IS NOT NULL AND co.byte_length=DATALENGTH(co.content_bytes)
   AND HASHBYTES('SHA2_256',co.content_bytes)=r.content_digest)<>1)
  THROW 51000,N'LOOP_STATE_REFERENCED_BYTES_MISSING_OR_CORRUPT',1;
END;
