-- Q12: sfx-identity. Parameters come directly from claim-map.json -> originalReadback.
-- Read exactly one historical field or its containing object. No procedure execution.
SET NOCOUNT ON;
IF DB_NAME()<>N'sfx-identity' THROW 51000,'INSPECTION_REQUIRES_SFX_IDENTITY',1;
DECLARE @run_id varchar(200)='1119410f-ded7-2de1-ae9c-6bb1f339e8dd';
DECLARE @parent_path nvarchar(4000)=N'$."counts"';
DECLARE @member nvarchar(4000)=N'admittedInstances'; -- NULL returns every direct child.
DECLARE @embedded_json_field nvarchar(4000)=NULL; -- e.g. N'text' for retained-artifact output.
DECLARE @body nvarchar(max)=(SELECT output_json FROM evidence.run_completion WHERE run_id=@run_id);
IF @body IS NULL THROW 51000,'INSPECTION_RUN_OUTPUT_NOT_RETAINED',1;
IF @embedded_json_field IS NOT NULL
 SET @body=(SELECT j.value FROM OPENJSON(@body)j WHERE j.[key]=@embedded_json_field COLLATE Latin1_General_100_BIN2);
IF ISNULL(ISJSON(@body),0)<>1 THROW 51000,'INSPECTION_RUN_OUTPUT_NOT_JSON',1;
SELECT 'Q12.1' query_id,@run_id run_id,@parent_path parent_path,j.[key],j.[type],j.value
FROM OPENJSON(@body,@parent_path) j WHERE @member IS NULL OR j.[key]=@member COLLATE Latin1_General_100_BIN2;
-- Empty result means path/member absent, never a successful check of zero/null.
SELECT 'Q12.2' query_id,r.run_id,r.capability_id,r.admitted_at,c.completed_at,c.trace_complete,c.run_json,c.output_json
FROM evidence.run r JOIN evidence.run_completion c ON c.run_id=r.run_id WHERE r.run_id=@run_id;
