-- A claim's identifier is the run that kept it. Its subject and each finding's subject
-- can be different runs. Only the caller's completed occurrences contribute.
SET NOCOUNT ON;
DECLARE @me uniqueidentifier = TRY_CONVERT(uniqueidentifier, JSON_VALUE(@input,'$.principalId'));
DECLARE @id nvarchar(4000) = JSON_VALUE(@input,'$.id');
IF @me IS NULL OR @id IS NULL OR LEN(@id) NOT BETWEEN 1 AND 80
 OR @id COLLATE Latin1_General_100_BIN2 LIKE N'%[^a-zA-Z0-9-]%'
BEGIN
 SELECT N'{"status":"INVALID"}' AS value;
 RETURN;
END;
DECLARE @claim nvarchar(max);
SELECT @claim = (SELECT r.run_id AS id, JSON_VALUE(c.output_json,'$.run') AS run,
 x.[text], x.speaker, x.model, x.session, x.round, x.harness, x.version,
 COALESCE(x.saidAt,CONVERT(nvarchar(40),r.admitted_at,127)) AS [at],
 JSON_QUERY(x.refs) AS [references] FOR JSON PATH, WITHOUT_ARRAY_WRAPPER)
FROM evidence.run r JOIN evidence.run_completion c ON c.run_id=r.run_id
CROSS APPLY OPENJSON(c.output_json) WITH (
 [text] nvarchar(max), speaker nvarchar(400), model nvarchar(400), session nvarchar(400),
 round int, harness nvarchar(400), version nvarchar(400), saidAt nvarchar(80) '$.at',
 refs nvarchar(max) '$.references' AS JSON) x
WHERE r.run_id=CONVERT(varchar(80),@id) AND r.principal_id=@me AND r.capability_id=N'keep-run-claim'
 AND JSON_VALUE(c.output_json,'$.contractId')=N'run-claim-occurrence.v1'
 AND JSON_VALUE(c.output_json,'$.status')=N'KEPT';
IF @claim IS NULL
BEGIN
 SELECT N'{"status":"NOT_FOUND"}' AS value;
 RETURN;
END;
SELECT (SELECT N'OK' AS status, JSON_QUERY(@claim) AS claim, JSON_QUERY(COALESCE((
 SELECT r.run_id AS findingId, f.proposition, f.run, f.finding, f.why, f.missing, f.[by],
 CONVERT(nvarchar(40),r.admitted_at,127) AS [at], JSON_QUERY(f.evidence) AS evidence
 FROM evidence.run r JOIN evidence.run_completion c ON c.run_id=r.run_id
 CROSS APPLY OPENJSON(c.output_json) WITH (
   claimId nvarchar(80), proposition nvarchar(max), run nvarchar(80), finding nvarchar(20),
   why nvarchar(max), missing nvarchar(max), [by] nvarchar(400), evidence nvarchar(max) AS JSON) f
 WHERE r.principal_id=@me AND r.capability_id=N'keep-run-claim-finding'
   AND JSON_VALUE(c.output_json,'$.contractId')=N'run-claim-finding-occurrence.v1'
   AND JSON_VALUE(c.output_json,'$.status')=N'KEPT'
   AND f.claimId COLLATE Latin1_General_100_BIN2=@id
 ORDER BY r.admitted_at,r.run_id FOR JSON PATH),N'[]')) AS findings
 FOR JSON PATH, WITHOUT_ARRAY_WRAPPER) AS value;
