CREATE PROCEDURE analysis.objective_loop_state_put_v1
 @key nvarchar(400),@value nvarchar(max)
WITH EXECUTE AS OWNER
AS
BEGIN
 SET NOCOUNT ON;
 SET XACT_ABORT ON;
 IF @key IS NULL OR DATALENGTH(@key)>240 OR @key NOT LIKE N'oag[_]%'
  THROW 51000,N'LOOP_STATE_KEY_OUTSIDE_CONTROLLER_FRAME',1;
 DECLARE @raw sql_variant=SESSION_CONTEXT(N'ov3-loop-state-v1'),@session uniqueidentifier;
 IF @raw IS NOT NULL AND SQL_VARIANT_PROPERTY(@raw,'BaseType')<>N'uniqueidentifier'
  THROW 51000,N'LOOP_STATE_SESSION_ID_INVALID',1;
 SET @session=CONVERT(uniqueidentifier,@raw);
 IF @session IS NULL
 BEGIN
  SET @session=NEWID();
  EXEC sys.sp_set_session_context @key=N'ov3-loop-state-v1',@value=@session;
 END;
 -- The nonce never changes during a frame. References and payloads participate
 -- in the same database transaction, so rollback restores prior references.
 -- INSERT EXEC is supported; this helper never commits or rolls back its caller.
 DECLARE @own bit=IIF(@@TRANCOUNT=0,1,0),@bytes varbinary(max)=CONVERT(varbinary(max),@value);
 DECLARE @digest binary(32)=HASHBYTES('SHA2_256',@bytes),@count bigint;
 BEGIN TRY
  IF @own=1 BEGIN TRANSACTION;
  IF @value IS NULL
   DELETE analysis.objective_loop_state_reference_v1 WHERE session_id=@session AND state_key=@key COLLATE Latin1_General_100_BIN2;
  ELSE
  BEGIN
   SELECT @count=COUNT_BIG(*) FROM source.content_object WITH(UPDLOCK,HOLDLOCK) WHERE content_digest=@digest;
   IF @count>1 OR EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@digest
    AND (content_bytes IS NULL OR content_bytes<>@bytes OR byte_length<>DATALENGTH(@bytes)))
    THROW 51000,N'LOOP_STATE_CONTENT_ADDRESS_CONFLICT',1;
   IF @count=0 INSERT source.content_object(content_digest,content_bytes,byte_length)
    VALUES(@digest,@bytes,DATALENGTH(@bytes));
   IF NOT EXISTS(SELECT 1 FROM source.content_object WHERE content_digest=@digest
    AND content_bytes=@bytes AND byte_length=DATALENGTH(@bytes))
    THROW 51000,N'LOOP_STATE_PAYLOAD_READBACK_MISMATCH',1;
   UPDATE analysis.objective_loop_state_reference_v1 WITH(UPDLOCK,HOLDLOCK)
    SET content_digest=@digest WHERE session_id=@session AND state_key=@key COLLATE Latin1_General_100_BIN2;
   IF @@ROWCOUNT=0 INSERT analysis.objective_loop_state_reference_v1(session_id,state_key,content_digest)
    VALUES(@session,@key,@digest);
  END;
  IF @own=1 COMMIT TRANSACTION;
 END TRY
 BEGIN CATCH
  IF @own=1 AND XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
 END CATCH;
END;
