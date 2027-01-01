CREATE FUNCTION analysis.objective_loop_state_get_v1(@key nvarchar(400))
RETURNS nvarchar(max)
AS
BEGIN
 -- One 16-byte nonce in session context; frame data remains in SQL.
 -- Codec is exact SQL nvarchar / UTF-16LE, including trailing whitespace.
 IF @key IS NULL OR DATALENGTH(@key)>240 OR @key NOT LIKE N'oag[_]%' RETURN NULL;
 DECLARE @raw sql_variant=SESSION_CONTEXT(N'ov3-loop-state-v1');
 IF @raw IS NULL OR SQL_VARIANT_PROPERTY(@raw,'BaseType')<>N'uniqueidentifier' RETURN NULL;
 DECLARE @session uniqueidentifier=CONVERT(uniqueidentifier,@raw),@bytes varbinary(max);
 SELECT @bytes=co.content_bytes FROM analysis.objective_loop_state_reference_v1 r
  JOIN source.content_object co ON co.content_digest=r.content_digest
  WHERE r.session_id=@session AND r.state_key=@key COLLATE Latin1_General_100_BIN2
   AND co.byte_length=DATALENGTH(co.content_bytes) AND HASHBYTES('SHA2_256',co.content_bytes)=co.content_digest;
 RETURN CONVERT(nvarchar(max),@bytes);
END;
