-- The catalogue SQL command captures result sets. Use OUTPUT to avoid nested INSERT EXEC.
DECLARE @model bigint=(SELECT estate_model_pk FROM source.current_model WHERE singleton_id=1),
 @stamp varchar(64),@version bigint,@a nvarchar(max),@b nvarchar(max),@c nvarchar(max),
 @cap nvarchar(400)='request-capability-from-objective-v3',@ns nvarchar(400)='sidefx:capabilities'
EXEC analysis.circuit_projection_stamp @model,@stamp OUTPUT,@version OUTPUT
EXEC analysis.circuit_projection_part @model,@stamp,@cap,@ns,NULL,0,0,@a OUTPUT
EXEC analysis.circuit_projection_part @model,@stamp,@cap,@ns,NULL,1,0,@b OUTPUT
EXEC analysis.circuit_projection_part @model,@stamp,@cap,@ns,NULL,1,1,@c OUTPUT
SELECT @version AS change_version,JSON_VALUE(@a,'$.scenarioId') AS entry_id,LEN(@a) AS drawing_chars,
 LEN(@b) AS details_chars,CASE WHEN @b=@c THEN 1 ELSE 0 END AS reused
